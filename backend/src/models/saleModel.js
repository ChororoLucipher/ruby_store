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

// Payload fields match the create_sale SQL function.
export async function createSale(payload) {
  return unwrap(await db().rpc('create_sale', payload));
}

export async function voidSale(payload) {
  return unwrap(await db().rpc('void_sale', payload));
}

export async function getSale(id) {
  return unwrap(await db().from('sales').select(SALE_COLUMNS).eq('id', id).maybeSingle());
}

// Sales created in [fromIso, toIso), newest first.
export async function listSales(fromIso, toIso) {
  return unwrap(
    await db()
      .from('sales')
      .select(SALE_COLUMNS)
      .gte('created_at', fromIso)
      .lt('created_at', toIso)
      .order('created_at', { ascending: false })
      .order('number', { ascending: false })
      .limit(MAX_SALES)
      .order('number', { referencedTable: 'sale_items' }),
  );
}

export async function listCustomers() {
  return unwrap(
    await db().from('customer_balances').select('id, name, phone, balance_cents').order('name'),
  );
}
