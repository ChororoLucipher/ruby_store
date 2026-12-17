-- POS functions. A sale is one transaction: the sale, its items, the payment
-- details, the stock reduction and the stock log are saved together or not at
-- all. Variants are locked in id order, so two sales can't oversell the same
-- stock or deadlock each other.
--
-- Errors: 22023 bad input, P0002 not found, P0003 conflict (prices changed,
-- already voided), P0004 not enough stock. The backend maps them to 400, 404
-- and 409.

-- Returns the customer to use: the given id, or the customer with the given
-- name (created, with the optional phone, if it doesn't exist yet), or null.
create function public.resolve_customer(p_customer_id uuid, p_name text, p_phone text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(p_name), '');
  v_id uuid;
begin
  if p_customer_id is not null then
    if not exists (select 1 from public.customers where id = p_customer_id) then
      raise exception 'That customer no longer exists.' using errcode = 'P0002';
    end if;
    return p_customer_id;
  end if;

  if v_name is null then
    return null;
  end if;

  select id into v_id from public.customers where lower(btrim(name)) = lower(v_name);
  if v_id is null then
    insert into public.customers (name, phone)
      values (v_name, nullif(btrim(p_phone), ''))
      on conflict ((lower(btrim(name)))) do nothing
      returning id into v_id;
    if v_id is null then
      select id into v_id from public.customers where lower(btrim(name)) = lower(v_name);
    end if;
  end if;
  return v_id;
end;
$$;

-- p_items: [{ "variant_id": uuid, "quantity": int }]. Prices come from the
-- database, never from the client. p_expected_total_cents is the total the
-- cashier saw; if prices changed in the meantime the sale is refused.
create function public.create_sale(
  p_items jsonb,
  p_payment_method public.payment_method,
  p_payment_provider text,
  p_payment_reference text,
  p_amount_tendered_cents integer,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_note text,
  p_expected_total_cents integer,
  p_user_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_line record;
  v_variant record;
  v_total bigint := 0;
  v_customer_id uuid;
  v_change integer;
  v_sale_id uuid;
  v_number bigint;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one item to the sale.' using errcode = '22023';
  end if;

  -- Pass 1: lock the variants, check stock and work out the total.
  for v_line in
    select (i ->> 'variant_id')::uuid as variant_id, sum((i ->> 'quantity')::integer) as quantity
    from jsonb_array_elements(p_items) i
    group by 1
    order by 1
  loop
    if v_line.quantity <= 0 then
      raise exception 'Quantities must be at least 1.' using errcode = '22023';
    end if;

    select v.price_cents, v.stock_quantity, v.name as variant_name,
           p.name as product_name, p.archived_at
      into v_variant
      from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.id = v_line.variant_id
      for update of v;

    if not found then
      raise exception 'An item in this sale no longer exists.' using errcode = 'P0002';
    end if;
    if v_variant.archived_at is not null then
      raise exception '% is archived and can''t be sold.', v_variant.product_name
        using errcode = '22023';
    end if;
    if v_variant.stock_quantity < v_line.quantity then
      raise exception 'Only % left of %.', v_variant.stock_quantity,
        v_variant.product_name || coalesce(' ' || v_variant.variant_name, '')
        using errcode = 'P0004';
    end if;

    v_total := v_total + v_variant.price_cents::bigint * v_line.quantity;
  end loop;

  if v_total > 2000000000 then
    raise exception 'That sale is too large.' using errcode = '22023';
  end if;
  if p_expected_total_cents is not null and p_expected_total_cents <> v_total then
    raise exception 'Prices changed. Review the cart and try again.' using errcode = 'P0003';
  end if;

  -- Payment.
  if p_payment_method = 'cash' then
    if p_amount_tendered_cents is null or p_amount_tendered_cents < v_total then
      raise exception 'The amount received is less than the total.' using errcode = '22023';
    end if;
    v_change := p_amount_tendered_cents - v_total::integer;
  elsif p_payment_method = 'bank_ewallet' then
    if nullif(btrim(p_payment_provider), '') is null then
      raise exception 'Choose GCash, Maya, bank transfer or another option.' using errcode = '22023';
    end if;
    if nullif(btrim(p_payment_reference), '') is null then
      raise exception 'Enter the reference number.' using errcode = '22023';
    end if;
  else
    v_customer_id := public.resolve_customer(p_customer_id, p_customer_name, p_customer_phone);
    if v_customer_id is null then
      raise exception 'Choose a customer for a credit sale.' using errcode = '22023';
    end if;
  end if;

  insert into public.sales (
    payment_method, payment_provider, payment_reference, total_cents,
    amount_tendered_cents, change_cents, customer_id, note, created_by
  )
  values (
    p_payment_method,
    case when p_payment_method = 'bank_ewallet' then btrim(p_payment_provider) end,
    case when p_payment_method = 'bank_ewallet' then btrim(p_payment_reference) end,
    v_total::integer,
    case when p_payment_method = 'cash' then p_amount_tendered_cents end,
    v_change,
    v_customer_id,
    nullif(btrim(p_note), ''),
    p_user_id
  )
  returning id, number into v_sale_id, v_number;

  -- Pass 2: items, stock and stock log. The variants are still locked.
  for v_line in
    select (i ->> 'variant_id')::uuid as variant_id, sum((i ->> 'quantity')::integer) as quantity
    from jsonb_array_elements(p_items) i
    group by 1
    order by 1
  loop
    select v.id, v.name as variant_name, v.price_cents, v.cost_cents,
           p.name as product_name, p.unit
      into v_variant
      from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.id = v_line.variant_id;

    insert into public.sale_items (
      sale_id, variant_id, product_name, variant_name, unit, quantity,
      unit_price_cents, unit_cost_cents, line_total_cents
    )
    values (
      v_sale_id, v_line.variant_id, v_variant.product_name, v_variant.variant_name,
      v_variant.unit, v_line.quantity, v_variant.price_cents, v_variant.cost_cents,
      v_variant.price_cents * v_line.quantity
    );

    update public.product_variants
      set stock_quantity = stock_quantity - v_line.quantity
      where id = v_line.variant_id;

    insert into public.stock_movements
      (variant_id, movement_type, quantity, unit_cost_cents, note, created_by, sale_id)
    values (
      v_line.variant_id, 'sale', -v_line.quantity, v_variant.cost_cents,
      'Sale #' || v_number, p_user_id, v_sale_id
    );
  end loop;

  return v_sale_id;
end;
$$;

-- Cancels a sale: puts every item back in stock and marks the sale voided.
-- Voided credit sales no longer count toward the customer's balance.
create function public.void_sale(p_sale_id uuid, p_reason text, p_user_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_sale record;
  v_item record;
  v_reason text := nullif(btrim(p_reason), '');
begin
  select id, number, status into v_sale from public.sales where id = p_sale_id for update;
  if not found then
    raise exception 'Sale not found.' using errcode = 'P0002';
  end if;
  if v_sale.status = 'voided' then
    raise exception 'This sale is already voided.' using errcode = 'P0003';
  end if;
  if v_reason is null then
    raise exception 'Enter a reason for voiding this sale.' using errcode = '22023';
  end if;
  if char_length(v_reason) > 200 then
    raise exception 'Use at most 200 characters for the reason.' using errcode = '22023';
  end if;

  for v_item in
    select si.variant_id, si.quantity, si.unit_cost_cents
    from public.sale_items si
    where si.sale_id = p_sale_id
    order by si.variant_id
  loop
    update public.product_variants
      set stock_quantity = stock_quantity + v_item.quantity
      where id = v_item.variant_id;

    insert into public.stock_movements
      (variant_id, movement_type, quantity, unit_cost_cents, note, created_by, sale_id)
    values (
      v_item.variant_id, 'sale_void', v_item.quantity, v_item.unit_cost_cents,
      'Void sale #' || v_sale.number, p_user_id, p_sale_id
    );
  end loop;

  update public.sales
    set status = 'voided', voided_at = now(), void_reason = v_reason, voided_by = p_user_id
    where id = p_sale_id;

  return p_sale_id;
end;
$$;

revoke execute on function
  public.resolve_customer(uuid, text, text),
  public.create_sale(jsonb, public.payment_method, text, text, integer, uuid, text, text, text, integer, uuid),
  public.void_sale(uuid, text, uuid)
  from public, anon, authenticated;

grant execute on function
  public.resolve_customer(uuid, text, text),
  public.create_sale(jsonb, public.payment_method, text, text, integer, uuid, text, text, text, integer, uuid),
  public.void_sale(uuid, text, uuid)
  to service_role;
