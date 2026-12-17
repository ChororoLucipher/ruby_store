-- Stock put back by voiding a sale. Kept in its own migration because a new
-- enum value can't be used in the same transaction that adds it.
alter type public.stock_movement_type add value if not exists 'sale_void';
