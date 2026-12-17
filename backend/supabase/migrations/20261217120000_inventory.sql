-- Inventory: suppliers, deliveries (stock-in) and read views for the
-- Inventory tab. Money is integer centavos. RLS is on with no policies: only
-- the backend (service_role) has access.

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);
create unique index suppliers_name_key on public.suppliers (lower(btrim(name)));

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  received_on date not null,
  reference text check (reference is null or char_length(btrim(reference)) between 1 and 80),
  note text check (note is null or char_length(note) <= 200),
  total_cents bigint not null check (total_cents >= 0),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index deliveries_received_on_idx on public.deliveries (received_on desc, created_at desc);
create index deliveries_supplier_id_idx on public.deliveries (supplier_id);

-- Snapshot of the item name at delivery time, like sale_items.
create table public.delivery_items (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.deliveries (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  product_name text not null,
  variant_name text,
  unit text not null,
  quantity integer not null check (quantity > 0),
  unit_cost_cents integer not null check (unit_cost_cents >= 0),
  line_total_cents bigint not null check (line_total_cents >= 0)
);
create index delivery_items_delivery_id_idx on public.delivery_items (delivery_id);
create index delivery_items_variant_id_idx on public.delivery_items (variant_id);

alter table public.stock_movements
  add column delivery_id uuid references public.deliveries (id) on delete restrict;
create index stock_movements_delivery_id_idx on public.stock_movements (delivery_id);
create index stock_movements_variant_time_idx on public.stock_movements (variant_id, created_at, id);

-- One row per product size, with the latest stock-in (date and supplier).
create view public.inventory_items with (security_invoker = true) as
select
  v.id as variant_id,
  p.id as product_id,
  p.name as product_name,
  v.name as variant_name,
  p.unit,
  c.id as category_id,
  c.name as category_name,
  v.stock_quantity,
  v.low_stock_threshold,
  v.cost_cents,
  v.price_cents,
  v.sort_order,
  p.archived_at,
  last_in.received_on as last_stock_in_on,
  last_in.supplier_name as last_supplier_name
from public.product_variants v
join public.products p on p.id = v.product_id
left join public.categories c on c.id = p.category_id
left join lateral (
  select d.received_on, s.name as supplier_name
  from public.delivery_items di
  join public.deliveries d on d.id = di.delivery_id
  join public.suppliers s on s.id = d.supplier_id
  where di.variant_id = v.id
  order by d.received_on desc, d.created_at desc
  limit 1
) last_in on true;

-- Every stock change with the stock level right after it. Every change to
-- stock_quantity is written as a movement, so the running total per variant
-- is the stock after that movement.
create view public.stock_movement_history with (security_invoker = true) as
select
  m.id,
  m.variant_id,
  m.movement_type,
  m.quantity,
  m.unit_cost_cents,
  m.note,
  m.created_at,
  m.sale_id,
  m.delivery_id,
  sum(m.quantity) over (
    partition by m.variant_id order by m.created_at, m.id
    rows between unbounded preceding and current row
  ) as stock_after,
  p.name as product_name,
  v.name as variant_name,
  p.unit,
  s.number as sale_number,
  sup.name as supplier_name
from public.stock_movements m
join public.product_variants v on v.id = m.variant_id
join public.products p on p.id = v.product_id
left join public.sales s on s.id = m.sale_id
left join public.deliveries d on d.id = m.delivery_id
left join public.suppliers sup on sup.id = d.supplier_id;

alter table public.suppliers enable row level security;
alter table public.deliveries enable row level security;
alter table public.delivery_items enable row level security;

revoke all on public.suppliers, public.deliveries, public.delivery_items,
  public.inventory_items, public.stock_movement_history
  from anon, authenticated;

grant select, insert, update, delete
  on public.suppliers, public.deliveries, public.delivery_items
  to service_role;
grant select on public.inventory_items, public.stock_movement_history to service_role;

-- Records a delivery: adds stock, logs a stock_in movement per item and sets
-- each item's cost to this delivery's unit cost (latest cost wins).
-- p_items: [{ "variant_id": uuid, "quantity": int, "unit_cost_cents": int }]
-- Errors: 22023 bad input, P0002 not found.
create function public.create_delivery(
  p_supplier_id uuid,
  p_supplier_name text,
  p_received_on date,
  p_reference text,
  p_note text,
  p_items jsonb,
  p_user_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_supplier_id uuid;
  v_supplier_name text := nullif(btrim(p_supplier_name), '');
  v_line record;
  v_variant record;
  v_total bigint := 0;
  v_delivery_id uuid;
  v_today date := (now() at time zone 'Asia/Manila')::date;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one item to the delivery.' using errcode = '22023';
  end if;
  if (select count(distinct i ->> 'variant_id') from jsonb_array_elements(p_items) i)
     <> jsonb_array_length(p_items) then
    raise exception 'Each item can appear only once in a delivery.' using errcode = '22023';
  end if;
  if p_received_on is null or p_received_on > v_today then
    raise exception 'The date received can''t be in the future.' using errcode = '22023';
  end if;

  -- Supplier: the given id, or find / create one by name.
  if p_supplier_id is not null then
    select id, name into v_supplier_id, v_supplier_name from public.suppliers where id = p_supplier_id;
    if v_supplier_id is null then
      raise exception 'That supplier no longer exists.' using errcode = 'P0002';
    end if;
  elsif v_supplier_name is not null then
    select id into v_supplier_id from public.suppliers where lower(btrim(name)) = lower(v_supplier_name);
    if v_supplier_id is null then
      insert into public.suppliers (name) values (v_supplier_name)
        on conflict ((lower(btrim(name)))) do nothing
        returning id into v_supplier_id;
      if v_supplier_id is null then
        select id into v_supplier_id from public.suppliers where lower(btrim(name)) = lower(v_supplier_name);
      end if;
    end if;
  else
    raise exception 'Choose or type a supplier.' using errcode = '22023';
  end if;
  select name into v_supplier_name from public.suppliers where id = v_supplier_id;

  insert into public.deliveries (supplier_id, received_on, reference, note, total_cents, created_by)
  values (
    v_supplier_id, p_received_on, nullif(btrim(p_reference), ''), nullif(btrim(p_note), ''),
    0, p_user_id
  )
  returning id into v_delivery_id;

  -- Lock variants in id order so concurrent sales/deliveries can't deadlock.
  for v_line in
    select (i ->> 'variant_id')::uuid as variant_id,
           (i ->> 'quantity')::integer as quantity,
           (i ->> 'unit_cost_cents')::integer as unit_cost_cents
    from jsonb_array_elements(p_items) i
    order by 1
  loop
    if v_line.quantity is null or v_line.quantity <= 0 then
      raise exception 'Quantities must be at least 1.' using errcode = '22023';
    end if;
    if v_line.unit_cost_cents is null or v_line.unit_cost_cents < 0 then
      raise exception 'Enter a unit cost for every item.' using errcode = '22023';
    end if;

    select v.id, v.name as variant_name, p.name as product_name, p.unit, p.archived_at
      into v_variant
      from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.id = v_line.variant_id
      for update of v;

    if not found then
      raise exception 'An item in this delivery no longer exists.' using errcode = 'P0002';
    end if;
    if v_variant.archived_at is not null then
      raise exception '% is archived. Restore it before adding stock.', v_variant.product_name
        using errcode = '22023';
    end if;

    insert into public.delivery_items (
      delivery_id, variant_id, product_name, variant_name, unit, quantity,
      unit_cost_cents, line_total_cents
    )
    values (
      v_delivery_id, v_line.variant_id, v_variant.product_name, v_variant.variant_name,
      v_variant.unit, v_line.quantity, v_line.unit_cost_cents,
      v_line.unit_cost_cents::bigint * v_line.quantity
    );

    update public.product_variants
      set stock_quantity = stock_quantity + v_line.quantity,
          cost_cents = v_line.unit_cost_cents
      where id = v_line.variant_id;

    insert into public.stock_movements
      (variant_id, movement_type, quantity, unit_cost_cents, note, created_by, delivery_id)
    values (
      v_line.variant_id, 'stock_in', v_line.quantity, v_line.unit_cost_cents,
      'Delivery from ' || v_supplier_name, p_user_id, v_delivery_id
    );

    v_total := v_total + v_line.unit_cost_cents::bigint * v_line.quantity;
  end loop;

  update public.deliveries set total_cents = v_total where id = v_delivery_id;
  return v_delivery_id;
end;
$$;

revoke execute on function
  public.create_delivery(uuid, text, date, text, text, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function
  public.create_delivery(uuid, text, date, text, text, jsonb, uuid)
  to service_role;
