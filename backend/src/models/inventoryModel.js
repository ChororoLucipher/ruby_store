import { db } from './db.js';
import { mapDbError } from './dbErrors.js';

const MAX_ITEMS = 5000;
const MAX_DELIVERIES = 500;

const DELIVERY_COLUMNS = `
  id, received_on, reference, note, total_cents, created_at,
  supplier:suppliers (id, name),
  items:delivery_items (
    id, variant_id, product_name, variant_name, unit, quantity, unit_cost_cents, line_total_cents
  )
`;

function unwrap({ data, error }) {
  if (error) throw mapDbError(error);
  return data;
}

// Every size of every active (not archived) product.
export async function listInventoryItems() {
  return unwrap(
    await db()
      .from('inventory_items')
      .select(
        'variant_id, product_id, product_name, variant_name, unit, category_id, category_name, stock_quantity, low_stock_threshold, cost_cents, price_cents, last_stock_in_on, last_supplier_name',
      )
      .is('archived_at', null)
      .order('product_name')
      .order('sort_order')
      .limit(MAX_ITEMS),
  );
}

export async function listMovements({ variantId, type, limit }) {
  let query = db()
    .from('stock_movement_history')
    .select(
      'id, variant_id, movement_type, quantity, unit_cost_cents, note, created_at, stock_after, product_name, variant_name, unit, sale_number, supplier_name',
    )
    .order('seq', { ascending: false })
    .limit(limit);
  if (variantId) query = query.eq('variant_id', variantId);
  if (type) query = query.eq('movement_type', type);
  return unwrap(await query);
}

// Deliveries received between two dates (inclusive), newest first.
export async function listDeliveries({ supplierId, from, to }) {
  let query = db()
    .from('deliveries')
    .select(DELIVERY_COLUMNS)
    .gte('received_on', from)
    .lte('received_on', to)
    .order('received_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(MAX_DELIVERIES);
  if (supplierId) query = query.eq('supplier_id', supplierId);
  return unwrap(await query);
}

export async function getDelivery(id) {
  return unwrap(await db().from('deliveries').select(DELIVERY_COLUMNS).eq('id', id).maybeSingle());
}

// Payload fields match the create_delivery SQL function.
export async function createDelivery(payload) {
  return unwrap(await db().rpc('create_delivery', payload));
}

export async function listSuppliers() {
  return unwrap(await db().from('suppliers').select('id, name').order('name'));
}
