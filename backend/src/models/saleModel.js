import { db } from './db.js';
import { mapDbError } from './dbErrors.js';

const SALE_COLUMNS = `
  id, number, status, payment_method, payment_provider, payment_reference,
  total_cents, amount_tendered_cents, change_cents, note, created_at,
  voided_at, void_reason,
  customer:customers (id, name),
  items:sale_items (
    id, product_name, variant_name, unit, quantity, unit_price_cents, line_total_cents
  )
`;

const MAX_SALES = 500;

function unwrap({ data, error }) {
  if (error) throw mapDbError(error);
  return data;
}

// Saves through the SQL function and returns the saved sale with its items,
// in one database call.
function saveAndReturn(functionName, payload) {
  return db()
    .rpc(functionName, payload)
    .select(SALE_COLUMNS)
    .order('product_name', { referencedTable: 'sale_items' })
    .single();
}

// Payload fields match the create_sale SQL function.
export async function createSale(payload) {
  return unwrap(await saveAndReturn('create_sale_returning', payload));
}

export async function voidSale(payload) {
  return unwrap(await saveAndReturn('void_sale_returning', payload));
}

function salesBetween(query, fromIso, toIso) {
  return query
    .gte('created_at', fromIso)
    .lt('created_at', toIso)
    .order('created_at', { ascending: false })
    .order('number', { ascending: false })
    .order('product_name', { referencedTable: 'sale_items' });
}

// Sales created in [fromIso, toIso), newest first.
export async function listSales(fromIso, toIso) {
  return unwrap(
    await salesBetween(db().from('sales').select(SALE_COLUMNS), fromIso, toIso).limit(MAX_SALES),
  );
}

// Escapes LIKE wildcards so a search for "50%" matches the literal text.
// PostgREST also reads "*" as a wildcard, so it is dropped.
function escapeLike(text) {
  return text.replace(/\*/g, '').replace(/[\\%_]/g, (char) => `\\${char}`);
}

// Only sales whose customer's name contains the text (an inner join).
const SALE_COLUMNS_BY_CUSTOMER = SALE_COLUMNS.replace(
  'customer:customers (id, name)',
  'customer:customers!inner (id, name)',
);

// One page of sales in [fromIso, toIso), newest first, with the total count.
// Filters: a sale number, part of a customer's name, a payment method, a status.
export async function listSaleHistory({
  fromIso,
  toIso,
  number,
  customerName,
  method,
  status,
  offset,
  limit,
}) {
  const columns = customerName ? SALE_COLUMNS_BY_CUSTOMER : SALE_COLUMNS;
  let query = db().from('sales').select(columns, { count: 'exact' });
  if (number != null) query = query.eq('number', number);
  if (customerName) query = query.ilike('customer.name', `%${escapeLike(customerName)}%`);
  if (method) query = query.eq('payment_method', method);
  if (status) query = query.eq('status', status);
  const { data, error, count } = await salesBetween(query, fromIso, toIso).range(
    offset,
    offset + limit - 1,
  );
  if (error) throw mapDbError(error);
  return { rows: data, total: count ?? 0 };
}

// Totals, sales per day, payment methods and best sellers for store days
// from..to (YYYY-MM-DD, inclusive).
export async function salesReport(from, to) {
  return unwrap(await db().rpc('sales_report', { p_from: from, p_to: to }));
}

export async function listCustomers() {
  return unwrap(
    await db().from('customer_balances').select('id, name, phone, balance_cents').order('name'),
  );
}
