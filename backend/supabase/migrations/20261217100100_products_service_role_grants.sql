-- New tables in this project are not granted to service_role by default.
-- The backend (secret key = service_role) needs read/write access.
-- anon and authenticated stay without access.
grant select, insert, update, delete
  on public.categories, public.products, public.product_variants, public.stock_movements
  to service_role;
