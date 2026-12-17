-- Products, categories, variants and the stock movement log.
-- Money is stored as integer centavos. Stock only changes through
-- stock_movements (opening stock, stock-in, sales, adjustments).
-- All tables have RLS enabled with no policies: only the backend's secret
-- key (service_role) can read or write them.

-- ---------------------------------------------------------------- tables

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create unique index categories_name_key on public.categories (lower(btrim(name)));

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  category_id uuid references public.categories (id) on delete set null,
  unit text not null default 'piece' check (char_length(btrim(unit)) between 1 and 30),
  has_variants boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Two active products can't share a name; archived ones don't count.
create unique index products_active_name_key on public.products (lower(btrim(name)))
  where archived_at is null;
create index products_category_id_idx on public.products (category_id);

-- Every product has at least one variant. A product without sizes has a
-- single variant whose name is null.
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text check (name is null or char_length(btrim(name)) between 1 and 60),
  price_cents integer not null check (price_cents >= 0),
  cost_cents integer check (cost_cents >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 0 check (low_stock_threshold >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index product_variants_name_key
  on public.product_variants (product_id, lower(coalesce(btrim(name), '')));
create index product_variants_product_id_idx on public.product_variants (product_id);

create type public.stock_movement_type as enum ('opening', 'stock_in', 'sale', 'adjustment');

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  movement_type public.stock_movement_type not null,
  quantity integer not null check (quantity <> 0),
  unit_cost_cents integer check (unit_cost_cents >= 0),
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index stock_movements_variant_id_idx on public.stock_movements (variant_id, created_at desc);

-- ------------------------------------------------------------- security

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.stock_movements enable row level security;

revoke all on public.categories, public.products, public.product_variants, public.stock_movements
  from anon, authenticated;

-- ------------------------------------------------------------ updated_at

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger product_variants_set_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------- functions
-- Errors raised here use SQLSTATE 22023 (bad input) or P0002 (not found);
-- the backend turns them into 400 / 404 responses.

-- Returns the category id to use: the given id, or the id of the category
-- with the given name (created if it doesn't exist yet), or null.
create function public.resolve_category(p_category_id uuid, p_category_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(p_category_name), '');
  v_id uuid;
begin
  if p_category_id is not null then
    if not exists (select 1 from public.categories where id = p_category_id) then
      raise exception 'That category no longer exists.' using errcode = 'P0002';
    end if;
    return p_category_id;
  end if;

  if v_name is null then
    return null;
  end if;

  select id into v_id from public.categories where lower(btrim(name)) = lower(v_name);
  if v_id is null then
    insert into public.categories (name) values (v_name)
      on conflict ((lower(btrim(name)))) do nothing
      returning id into v_id;
    if v_id is null then
      select id into v_id from public.categories where lower(btrim(name)) = lower(v_name);
    end if;
  end if;
  return v_id;
end;
$$;

-- Checks the variants payload: a JSON array of
-- { id?, name, price_cents, cost_cents, opening_stock, low_stock_threshold }.
create function public.validate_variants(p_has_variants boolean, p_variants jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_variants is null or jsonb_typeof(p_variants) <> 'array' then
    raise exception 'Variants must be a list.' using errcode = '22023';
  end if;

  v_count := jsonb_array_length(p_variants);
  if v_count = 0 then
    raise exception 'A product needs at least one price.' using errcode = '22023';
  end if;

  if not p_has_variants then
    if v_count <> 1 then
      raise exception 'A product without sizes has exactly one price.' using errcode = '22023';
    end if;
    if nullif(btrim(p_variants -> 0 ->> 'name'), '') is not null then
      raise exception 'A product without sizes has no size name.' using errcode = '22023';
    end if;
  elsif exists (
    select 1 from jsonb_array_elements(p_variants) v
    where nullif(btrim(v ->> 'name'), '') is null
  ) then
    raise exception 'Every size needs a name.' using errcode = '22023';
  end if;
end;
$$;

-- Inserts one variant and, if it has opening stock, the matching movement.
create function public.insert_variant(
  p_product_id uuid,
  p_variant jsonb,
  p_sort_order integer,
  p_user_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_opening integer := coalesce((p_variant ->> 'opening_stock')::integer, 0);
  v_cost integer := (p_variant ->> 'cost_cents')::integer;
begin
  if v_opening < 0 then
    raise exception 'Opening stock can''t be negative.' using errcode = '22023';
  end if;

  insert into public.product_variants
    (product_id, name, price_cents, cost_cents, stock_quantity, low_stock_threshold, sort_order)
  values (
    p_product_id,
    nullif(btrim(p_variant ->> 'name'), ''),
    (p_variant ->> 'price_cents')::integer,
    v_cost,
    v_opening,
    coalesce((p_variant ->> 'low_stock_threshold')::integer, 0),
    p_sort_order
  )
  returning id into v_id;

  if v_opening > 0 then
    insert into public.stock_movements
      (variant_id, movement_type, quantity, unit_cost_cents, note, created_by)
    values (v_id, 'opening', v_opening, v_cost, 'Opening stock', p_user_id);
  end if;

  return v_id;
end;
$$;

-- Creates a product with its variants and opening stock in one transaction.
create function public.create_product(
  p_name text,
  p_category_id uuid,
  p_category_name text,
  p_unit text,
  p_has_variants boolean,
  p_variants jsonb,
  p_user_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_product_id uuid;
  v_variant jsonb;
  v_index bigint;
begin
  perform public.validate_variants(p_has_variants, p_variants);

  insert into public.products (name, category_id, unit, has_variants)
  values (
    btrim(p_name),
    public.resolve_category(p_category_id, p_category_name),
    btrim(p_unit),
    p_has_variants
  )
  returning id into v_product_id;

  for v_variant, v_index in
    select value, ordinality from jsonb_array_elements(p_variants) with ordinality
  loop
    perform public.insert_variant(v_product_id, v_variant, v_index::integer, p_user_id);
  end loop;

  return v_product_id;
end;
$$;

-- Updates a product and its variants in one transaction. Stock of existing
-- variants is never changed here; new variants may have opening stock.
-- Variants left out of p_variants are removed, which fails for variants that
-- already have stock history.
create function public.update_product(
  p_product_id uuid,
  p_name text,
  p_category_id uuid,
  p_category_name text,
  p_unit text,
  p_has_variants boolean,
  p_variants jsonb,
  p_user_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_variant jsonb;
  v_index bigint;
  v_variant_id uuid;
  v_kept uuid[];
begin
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found.' using errcode = 'P0002';
  end if;

  perform public.validate_variants(p_has_variants, p_variants);

  select coalesce(array_agg((v ->> 'id')::uuid), '{}')
    into v_kept
    from jsonb_array_elements(p_variants) v
    where v ? 'id' and v ->> 'id' is not null;

  if exists (
    select 1 from unnest(v_kept) kept_id
    where not exists (
      select 1 from public.product_variants
      where id = kept_id and product_id = p_product_id
    )
  ) then
    raise exception 'A size doesn''t belong to this product.' using errcode = '22023';
  end if;

  delete from public.product_variants
    where product_id = p_product_id and not (id = any (v_kept));

  update public.products
    set name = btrim(p_name),
        category_id = public.resolve_category(p_category_id, p_category_name),
        unit = btrim(p_unit),
        has_variants = p_has_variants
    where id = p_product_id;

  for v_variant, v_index in
    select value, ordinality from jsonb_array_elements(p_variants) with ordinality
  loop
    v_variant_id := (v_variant ->> 'id')::uuid;
    if v_variant_id is null then
      perform public.insert_variant(p_product_id, v_variant, v_index::integer, p_user_id);
    else
      update public.product_variants
        set name = nullif(btrim(v_variant ->> 'name'), ''),
            price_cents = (v_variant ->> 'price_cents')::integer,
            cost_cents = (v_variant ->> 'cost_cents')::integer,
            low_stock_threshold = coalesce((v_variant ->> 'low_stock_threshold')::integer, 0),
            sort_order = v_index::integer
        where id = v_variant_id;
    end if;
  end loop;

  return p_product_id;
end;
$$;

-- Only the backend (service_role) may call these.
revoke execute on function
  public.set_updated_at(),
  public.resolve_category(uuid, text),
  public.validate_variants(boolean, jsonb),
  public.insert_variant(uuid, jsonb, integer, uuid),
  public.create_product(text, uuid, text, text, boolean, jsonb, uuid),
  public.update_product(uuid, text, uuid, text, text, boolean, jsonb, uuid)
  from public, anon, authenticated;

grant execute on function
  public.set_updated_at(),
  public.resolve_category(uuid, text),
  public.validate_variants(boolean, jsonb),
  public.insert_variant(uuid, jsonb, integer, uuid),
  public.create_product(text, uuid, text, text, boolean, jsonb, uuid),
  public.update_product(uuid, text, uuid, text, text, boolean, jsonb, uuid)
  to service_role;
