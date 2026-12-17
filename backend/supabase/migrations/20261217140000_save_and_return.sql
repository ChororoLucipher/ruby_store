-- Save functions that also return the saved row, so the backend gets the new
-- sale, delivery or product back in the same database call (with its items,
-- through PostgREST's select on the rpc result) instead of reading it again.
-- Each one only calls the existing function, which does all the checks and
-- writes, and then returns that row. Errors pass through unchanged.

create function public.create_sale_returning(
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
returns public.sales
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_row public.sales;
begin
  v_id := public.create_sale(
    p_items, p_payment_method, p_payment_provider, p_payment_reference,
    p_amount_tendered_cents, p_customer_id, p_customer_name, p_customer_phone,
    p_note, p_expected_total_cents, p_user_id
  );
  select * into strict v_row from public.sales where id = v_id;
  return v_row;
end;
$$;

create function public.void_sale_returning(p_sale_id uuid, p_reason text, p_user_id uuid)
returns public.sales
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_row public.sales;
begin
  v_id := public.void_sale(p_sale_id, p_reason, p_user_id);
  select * into strict v_row from public.sales where id = v_id;
  return v_row;
end;
$$;

create function public.create_delivery_returning(
  p_supplier_id uuid,
  p_supplier_name text,
  p_received_on date,
  p_reference text,
  p_note text,
  p_items jsonb,
  p_user_id uuid
)
returns public.deliveries
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_row public.deliveries;
begin
  v_id := public.create_delivery(
    p_supplier_id, p_supplier_name, p_received_on, p_reference, p_note, p_items, p_user_id
  );
  select * into strict v_row from public.deliveries where id = v_id;
  return v_row;
end;
$$;

create function public.create_product_returning(
  p_name text,
  p_category_id uuid,
  p_category_name text,
  p_unit text,
  p_has_variants boolean,
  p_variants jsonb,
  p_user_id uuid
)
returns public.products
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_row public.products;
begin
  v_id := public.create_product(
    p_name, p_category_id, p_category_name, p_unit, p_has_variants, p_variants, p_user_id
  );
  select * into strict v_row from public.products where id = v_id;
  return v_row;
end;
$$;

create function public.update_product_returning(
  p_product_id uuid,
  p_name text,
  p_category_id uuid,
  p_category_name text,
  p_unit text,
  p_has_variants boolean,
  p_variants jsonb,
  p_user_id uuid
)
returns public.products
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_row public.products;
begin
  v_id := public.update_product(
    p_product_id, p_name, p_category_id, p_category_name, p_unit, p_has_variants,
    p_variants, p_user_id
  );
  select * into strict v_row from public.products where id = v_id;
  return v_row;
end;
$$;

revoke execute on function
  public.create_sale_returning(jsonb, public.payment_method, text, text, integer, uuid, text, text, text, integer, uuid),
  public.void_sale_returning(uuid, text, uuid),
  public.create_delivery_returning(uuid, text, date, text, text, jsonb, uuid),
  public.create_product_returning(text, uuid, text, text, boolean, jsonb, uuid),
  public.update_product_returning(uuid, text, uuid, text, text, boolean, jsonb, uuid)
  from public, anon, authenticated;

grant execute on function
  public.create_sale_returning(jsonb, public.payment_method, text, text, integer, uuid, text, text, text, integer, uuid),
  public.void_sale_returning(uuid, text, uuid),
  public.create_delivery_returning(uuid, text, date, text, text, jsonb, uuid),
  public.create_product_returning(text, uuid, text, text, boolean, jsonb, uuid),
  public.update_product_returning(uuid, text, uuid, text, text, boolean, jsonb, uuid)
  to service_role;
