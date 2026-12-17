-- POS: customers (for credit sales), sales and their items.
-- Money is integer centavos. Sale items keep a snapshot of name, price and
-- cost so later product edits never change past sales.
-- RLS is on with no policies: only the backend (service_role) has access.

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  phone text check (phone is null or char_length(btrim(phone)) between 1 and 30),
  created_at timestamptz not null default now()
);
create unique index customers_name_key on public.customers (lower(btrim(name)));

create type public.payment_method as enum ('cash', 'bank_ewallet', 'credit');
create type public.sale_status as enum ('completed', 'voided');

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity,
  status public.sale_status not null default 'completed',
  payment_method public.payment_method not null,
  payment_provider text check (payment_provider is null or char_length(btrim(payment_provider)) between 1 and 40),
  payment_reference text check (payment_reference is null or char_length(btrim(payment_reference)) between 1 and 80),
  total_cents integer not null check (total_cents >= 0),
  amount_tendered_cents integer check (amount_tendered_cents >= 0),
  change_cents integer check (change_cents >= 0),
  customer_id uuid references public.customers (id) on delete restrict,
  note text check (note is null or char_length(note) <= 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  void_reason text,
  voided_by uuid,
  constraint sales_credit_needs_customer check (payment_method <> 'credit' or customer_id is not null),
  constraint sales_void_consistency check ((status = 'voided') = (voided_at is not null))
);
create unique index sales_number_key on public.sales (number);
create index sales_created_at_idx on public.sales (created_at desc);
create index sales_customer_id_idx on public.sales (customer_id);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  product_name text not null,
  variant_name text,
  unit text not null,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  unit_cost_cents integer check (unit_cost_cents >= 0),
  line_total_cents integer not null check (line_total_cents >= 0)
);
create index sale_items_sale_id_idx on public.sale_items (sale_id);
create index sale_items_variant_id_idx on public.sale_items (variant_id);

alter table public.stock_movements
  add column sale_id uuid references public.sales (id) on delete restrict;
create index stock_movements_sale_id_idx on public.stock_movements (sale_id);

-- Unpaid credit per customer: the total of their completed (not voided)
-- credit sales. Payments against the balance come in a later version.
create view public.customer_balances with (security_invoker = true) as
select
  c.id,
  c.name,
  c.phone,
  c.created_at,
  coalesce(
    sum(s.total_cents) filter (where s.status = 'completed' and s.payment_method = 'credit'),
    0
  ) as balance_cents
from public.customers c
left join public.sales s on s.customer_id = c.id
group by c.id;

alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;

revoke all on public.customers, public.sales, public.sale_items, public.customer_balances
  from anon, authenticated;

grant select, insert, update, delete
  on public.customers, public.sales, public.sale_items
  to service_role;
grant select on public.customer_balances to service_role;
