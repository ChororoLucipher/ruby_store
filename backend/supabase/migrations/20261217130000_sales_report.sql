-- Sales report for the Sales tab: totals, sales per day, totals per payment
-- method and best sellers for a range of store days (Asia/Manila).
-- Voided sales are left out of every total except voided_count. Profit uses
-- the cost saved on each sale item; items sold without a cost are left out
-- of profit and counted in missing_cost_items instead.
--
-- Errors: 22023 bad input (backend maps it to 400).

create function public.sales_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_from timestamptz;
  v_to timestamptz;
  v_result jsonb;
begin
  if p_from is null or p_to is null then
    raise exception 'Choose a start and end date.' using errcode = '22023';
  end if;
  if p_from > p_to then
    raise exception 'The start date must be on or before the end date.' using errcode = '22023';
  end if;
  if p_to - p_from > 366 then
    raise exception 'Choose a period of at most one year.' using errcode = '22023';
  end if;

  v_from := p_from::timestamp at time zone 'Asia/Manila';
  v_to := (p_to + 1)::timestamp at time zone 'Asia/Manila';

  with period_sales as (
    select s.id, s.status, s.payment_method, s.total_cents,
           (s.created_at at time zone 'Asia/Manila')::date as day
    from public.sales s
    where s.created_at >= v_from and s.created_at < v_to
  ),
  done as (
    select * from period_sales where status = 'completed'
  ),
  items as (
    select i.variant_id, i.quantity, i.line_total_cents, d.day,
           case when i.unit_cost_cents is null then null
                else i.line_total_cents::bigint - i.unit_cost_cents::bigint * i.quantity end as profit_cents
    from public.sale_items i
    join done d on d.id = i.sale_id
  ),
  per_variant as (
    select it.variant_id,
           sum(it.quantity)::bigint as quantity,
           sum(it.line_total_cents)::bigint as revenue_cents,
           sum(it.profit_cents)::bigint as profit_cents,
           bool_or(it.profit_cents is null) as missing_cost
    from items it
    group by it.variant_id
  ),
  named as (
    select pv.*, p.name as product_name, v.name as variant_name, p.unit
    from per_variant pv
    join public.product_variants v on v.id = pv.variant_id
    join public.products p on p.id = v.product_id
  )
  select jsonb_build_object(
    'summary', (
      select jsonb_build_object(
        'sale_count', (select count(*) from done),
        'voided_count', (select count(*) from period_sales where status = 'voided'),
        'revenue_cents', (select coalesce(sum(total_cents), 0) from done),
        'items_sold', (select coalesce(sum(quantity), 0) from items),
        'profit_cents', (select coalesce(sum(profit_cents), 0) from items),
        'missing_cost_items', (select count(*) from per_variant where missing_cost)
      )
    ),
    'by_day', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', g.day,
        'sale_count', coalesce(ds.sale_count, 0),
        'revenue_cents', coalesce(ds.revenue_cents, 0),
        'profit_cents', coalesce(dp.profit_cents, 0)
      ) order by g.day), '[]'::jsonb)
      from (select generate_series(p_from, p_to, interval '1 day')::date as day) g
      left join (
        select day, count(*) as sale_count, sum(total_cents)::bigint as revenue_cents
        from done group by day
      ) ds on ds.day = g.day
      left join (
        select day, sum(profit_cents)::bigint as profit_cents from items group by day
      ) dp on dp.day = g.day
    ),
    'by_method', (
      select jsonb_agg(jsonb_build_object(
        'method', m.method,
        'sale_count', (select count(*) from done where payment_method = m.method),
        'revenue_cents', (select coalesce(sum(total_cents), 0) from done where payment_method = m.method)
      ) order by m.ord)
      from unnest(enum_range(null::public.payment_method)) with ordinality as m(method, ord)
    ),
    'best_by_quantity', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.quantity desc, t.revenue_cents desc, t.product_name), '[]'::jsonb)
      from (select * from named order by quantity desc, revenue_cents desc, product_name limit 10) t
    ),
    'best_by_revenue', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.revenue_cents desc, t.quantity desc, t.product_name), '[]'::jsonb)
      from (select * from named order by revenue_cents desc, quantity desc, product_name limit 10) t
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.sales_report(date, date) from public, anon, authenticated;
grant execute on function public.sales_report(date, date) to service_role;
