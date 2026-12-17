-- Everything the Dashboard shows, in one call. Days and hours are Manila time.
-- p_now is the current time (a parameter so it can be tested).
--   periods.today / periods.yesterday_so_far: sales, revenue and profit
--     today, and yesterday up to the same time of day.
--   stock: value at cost and number of items in stock (active products).
--   days: revenue and sale count for each of the last 60 days, today last
--     (the page compares the last 7 or 30 days with the ones before).
--   stock_alerts: out-of-stock items first, then low ones by stock (up to 6),
--     with the total count.
--   latest_deliveries: the 3 most recent deliveries.
--   top_sellers: top 5 items by quantity over the last 7 days.
--   recent_sales: the 5 most recent sales, voided ones included.
--   busiest_hours: revenue and sale count per hour of day, last 30 days.
-- Voided sales are left out of every total. Profit leaves out items sold
-- without a cost.

create function public.dashboard_summary(p_now timestamptz default now())
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Asia/Manila';
  v_today date := v_local::date;
  v_today_start timestamptz := v_today::timestamp at time zone 'Asia/Manila';
  v_result jsonb;
begin
  with done as (
    select s.id, s.total_cents, s.created_at,
           (s.created_at at time zone 'Asia/Manila') as local_at
    from public.sales s
    where s.status = 'completed'
      and s.created_at >= v_today_start - interval '60 days'
      and s.created_at <= p_now
  ),
  profit as (
    select i.sale_id,
           sum(i.line_total_cents::bigint - i.unit_cost_cents::bigint * i.quantity)
             filter (where i.unit_cost_cents is not null) as profit_cents
    from public.sale_items i
    join done d on d.id = i.sale_id
    where d.created_at >= v_today_start - interval '1 day'
    group by i.sale_id
  ),
  period(name, from_at, to_at) as (
    values
      ('today', v_today_start, p_now),
      ('yesterday_so_far', v_today_start - interval '1 day', p_now - interval '1 day')
  ),
  alerts as (
    select v.id as variant_id, p.name as product_name, v.name as variant_name,
           v.stock_quantity,
           case when v.stock_quantity = 0 then 'out' else 'low' end as status
    from public.product_variants v
    join public.products p on p.id = v.product_id
    where p.archived_at is null
      and (v.stock_quantity = 0 or v.stock_quantity <= v.low_stock_threshold)
  )
  select jsonb_build_object(
    'now', p_now,
    'today_date', v_today,
    'periods', (
      select jsonb_object_agg(pr.name, jsonb_build_object(
        'sale_count', (select count(*) from done d where d.created_at >= pr.from_at and d.created_at <= pr.to_at),
        'revenue_cents', (select coalesce(sum(d.total_cents), 0) from done d where d.created_at >= pr.from_at and d.created_at <= pr.to_at),
        'profit_cents', (
          select coalesce(sum(pf.profit_cents), 0)
          from profit pf join done d on d.id = pf.sale_id
          where d.created_at >= pr.from_at and d.created_at <= pr.to_at
        )
      ))
      from period pr
    ),
    'stock', (
      select jsonb_build_object(
        'value_cents', coalesce(sum(v.stock_quantity::bigint * v.cost_cents) filter (where v.cost_cents is not null), 0),
        'items_in_stock', count(*) filter (where v.stock_quantity > 0),
        'missing_cost_count', count(*) filter (where v.stock_quantity > 0 and v.cost_cents is null)
      )
      from public.product_variants v
      join public.products p on p.id = v.product_id
      where p.archived_at is null
    ),
    'days', (
      select jsonb_agg(jsonb_build_object(
        'day', g.day::date,
        'sale_count', coalesce(x.sale_count, 0),
        'revenue_cents', coalesce(x.revenue_cents, 0)
      ) order by g.day)
      from generate_series(v_today - 59, v_today, interval '1 day') as g(day)
      left join (
        select d.local_at::date as day, count(*) as sale_count, sum(d.total_cents)::bigint as revenue_cents
        from done d group by 1
      ) x on x.day = g.day::date
    ),
    'stock_alerts', jsonb_build_object(
      'total', (select count(*) from alerts),
      'items', (
        select coalesce(jsonb_agg(to_jsonb(a) order by a.stock_quantity, a.product_name, a.variant_name), '[]'::jsonb)
        from (select * from alerts order by stock_quantity, product_name, variant_name limit 6) a
      )
    ),
    'latest_deliveries', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.received_on desc, x.created_at desc), '[]'::jsonb)
      from (
        select d.id, d.received_on, d.created_at, d.total_cents, s.name as supplier_name
        from public.deliveries d
        join public.suppliers s on s.id = d.supplier_id
        order by d.received_on desc, d.created_at desc
        limit 3
      ) x
    ),
    'top_sellers', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.quantity desc, t.revenue_cents desc, t.product_name), '[]'::jsonb)
      from (
        select i.variant_id, p.name as product_name, v.name as variant_name,
               sum(i.quantity)::bigint as quantity, sum(i.line_total_cents)::bigint as revenue_cents
        from public.sale_items i
        join done d on d.id = i.sale_id
        join public.product_variants v on v.id = i.variant_id
        join public.products p on p.id = v.product_id
        where d.local_at::date > v_today - 7
        group by i.variant_id, p.name, v.name
        order by quantity desc, revenue_cents desc, p.name
        limit 5
      ) t
    ),
    'recent_sales', (
      select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc, r.number desc), '[]'::jsonb)
      from (
        select s.id, s.number, s.status, s.payment_method, s.payment_provider,
               s.total_cents, s.created_at, c.name as customer_name
        from public.sales s
        left join public.customers c on c.id = s.customer_id
        where s.created_at <= p_now
        order by s.created_at desc, s.number desc
        limit 5
      ) r
    ),
    'busiest_hours', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'hour', h.hour, 'sale_count', h.sale_count, 'revenue_cents', h.revenue_cents
      ) order by h.hour), '[]'::jsonb)
      from (
        select extract(hour from d.local_at)::int as hour, count(*) as sale_count,
               sum(d.total_cents)::bigint as revenue_cents
        from done d
        where d.local_at::date > v_today - 30
        group by 1
      ) h
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.dashboard_summary(timestamptz) from public, anon, authenticated;
grant execute on function public.dashboard_summary(timestamptz) to service_role;
