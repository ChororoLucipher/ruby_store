import { db } from './db.js';
import { mapDbError } from './dbErrors.js';

const PRODUCT_COLUMNS = `
  id, name, unit, has_variants, archived_at, created_at, updated_at,
  category:categories (id, name),
  variants:product_variants (
    id, name, price_cents, cost_cents, stock_quantity, low_stock_threshold, sort_order
  )
`;

const MAX_PRODUCTS = 1000;

function unwrap({ data, error }) {
  if (error) throw mapDbError(error);
  return data;
}

// Escapes LIKE wildcards so a search for "50%" matches the literal text.
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listProducts({ search, categoryId, archived }) {
  let query = db()
    .from('products')
    .select(PRODUCT_COLUMNS)
    .order('name')
    .order('sort_order', { referencedTable: 'product_variants' })
    .limit(MAX_PRODUCTS);

  if (search) query = query.ilike('name', `%${escapeLike(search)}%`);
  if (categoryId) query = query.eq('category_id', categoryId);
  if (archived === 'exclude') query = query.is('archived_at', null);
  if (archived === 'only') query = query.not('archived_at', 'is', null);

  return unwrap(await query);
}

export async function getProduct(id) {
  return unwrap(
    await db()
      .from('products')
      .select(PRODUCT_COLUMNS)
      .eq('id', id)
      .order('sort_order', { referencedTable: 'product_variants' })
      .maybeSingle(),
  );
}

export async function listCategories() {
  return unwrap(await db().from('categories').select('id, name').order('name'));
}

// Payload fields match the create_product / update_product SQL functions.
export async function createProduct(payload) {
  return unwrap(await db().rpc('create_product', payload));
}

export async function updateProduct(payload) {
  return unwrap(await db().rpc('update_product', payload));
}

// Returns the number of rows changed (0 when the product doesn't exist).
export async function setArchived(id, archived) {
  const rows = unwrap(
    await db()
      .from('products')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id)
      .select('id'),
  );
  return rows.length;
}
