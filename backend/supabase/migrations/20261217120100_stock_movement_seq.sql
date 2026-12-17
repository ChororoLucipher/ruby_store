-- Movements in one transaction share created_at, so "stock after" needs a
-- strict order. seq is assigned at insert time; sales, voids and deliveries
-- lock each variant row first, so per variant seq order is the real order.
alter table public.stock_movements add column seq bigint generated always as identity;
create unique index stock_movements_seq_key on public.stock_movements (seq);
create index stock_movements_variant_seq_idx on public.stock_movements (variant_id, seq);
drop index public.stock_movements_variant_time_idx;

create or replace view public.stock_movement_history with (security_invoker = true) as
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
    partition by m.variant_id order by m.seq
    rows between unbounded preceding and current row
  ) as stock_after,
  p.name as product_name,
  v.name as variant_name,
  p.unit,
  s.number as sale_number,
  sup.name as supplier_name,
  m.seq
from public.stock_movements m
join public.product_variants v on v.id = m.variant_id
join public.products p on p.id = v.product_id
left join public.sales s on s.id = m.sale_id
left join public.deliveries d on d.id = m.delivery_id
left join public.suppliers sup on sup.id = d.supplier_id;
