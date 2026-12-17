import * as productModel from '../models/productModel.js';
import AppError from '../utils/AppError.js';

export function variantStatus(variant) {
  if (variant.stock_quantity === 0) return 'out';
  if (variant.stock_quantity <= variant.low_stock_threshold) return 'low';
  return 'ok';
}

// "out" when nothing is left at all; "low" when any size is low or sold out.
function productStatus(statuses) {
  if (statuses.every((status) => status === 'out')) return 'out';
  if (statuses.some((status) => status !== 'ok')) return 'low';
  return 'ok';
}

// Shapes a database row (snake_case) for the API (camelCase).
export function toProductDto(row) {
  const variants = [...(row.variants ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((variant) => ({
      id: variant.id,
      name: variant.name,
      priceCents: variant.price_cents,
      costCents: variant.cost_cents,
      stockQuantity: variant.stock_quantity,
      lowStockThreshold: variant.low_stock_threshold,
      stockStatus: variantStatus(variant),
    }));

  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    hasVariants: row.has_variants,
    archived: row.archived_at !== null,
    archivedAt: row.archived_at,
    category: row.category ? { id: row.category.id, name: row.category.name } : null,
    variants,
    totalStock: variants.reduce((sum, variant) => sum + variant.stockQuantity, 0),
    stockStatus: productStatus(variants.map((variant) => variant.stockStatus)),
    updatedAt: row.updated_at,
  };
}

function toRpcPayload(input, userId) {
  return {
    p_name: input.name,
    p_category_id: input.categoryId ?? null,
    p_category_name: input.categoryId ? null : (input.categoryName ?? null),
    p_unit: input.unit,
    p_has_variants: input.hasVariants,
    p_variants: input.variants.map((variant) => ({
      id: variant.id ?? null,
      name: input.hasVariants ? variant.name : null,
      price_cents: variant.priceCents,
      cost_cents: variant.costCents ?? null,
      opening_stock: variant.openingStock ?? 0,
      low_stock_threshold: variant.lowStockThreshold ?? 0,
    })),
    p_user_id: userId,
  };
}

export async function listProducts(filters) {
  const rows = await productModel.listProducts(filters);
  return rows.map(toProductDto);
}

export async function getProduct(id) {
  const row = await productModel.getProduct(id);
  if (!row) throw new AppError('Product not found.', 404, 'NOT_FOUND');
  return toProductDto(row);
}

export async function createProduct(input, userId) {
  const id = await productModel.createProduct(toRpcPayload(input, userId));
  return getProduct(id);
}

export async function updateProduct(id, input, userId) {
  await productModel.updateProduct({ p_product_id: id, ...toRpcPayload(input, userId) });
  return getProduct(id);
}

export async function setArchived(id, archived) {
  const changed = await productModel.setArchived(id, archived);
  if (!changed) throw new AppError('Product not found.', 404, 'NOT_FOUND');
  return getProduct(id);
}

export async function listCategories() {
  return productModel.listCategories();
}
