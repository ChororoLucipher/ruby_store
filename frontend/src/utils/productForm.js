import { centsToInput, parsePesoToCents, parseWholeNumber } from './money.js';

export const COMMON_UNITS = [
  'piece',
  'pack',
  'bottle',
  'can',
  'sachet',
  'box',
  'kg',
  'liter',
  'dozen',
];

let nextKey = 0;
const newKey = () => `row-${(nextKey += 1)}`;

export function emptyVariantRow() {
  return {
    key: newKey(),
    id: null,
    name: '',
    price: '',
    cost: '',
    openingStock: '',
    lowStockThreshold: '',
    stockQuantity: null,
  };
}

export function toFormState(product) {
  if (!product) {
    return {
      name: '',
      categoryInput: '',
      unit: 'piece',
      hasVariants: false,
      variants: [emptyVariantRow()],
    };
  }
  return {
    name: product.name,
    categoryInput: product.category?.name ?? '',
    unit: product.unit,
    hasVariants: product.hasVariants,
    variants: product.variants.map((variant) => ({
      key: newKey(),
      id: variant.id,
      name: variant.name ?? '',
      price: centsToInput(variant.priceCents),
      cost: centsToInput(variant.costCents),
      openingStock: '',
      lowStockThreshold: String(variant.lowStockThreshold),
      stockQuantity: variant.stockQuantity,
    })),
  };
}

// Returns { errors, payload }. errors is {} when the form is valid.
// Error keys: name, unit, category, variants, and `${rowKey}.${field}`.
export function buildProductPayload(form, categories) {
  const errors = {};
  const name = form.name.trim();
  const unit = form.unit.trim();
  const categoryText = form.categoryInput.trim();

  if (!name) errors.name = 'Enter a product name';
  else if (name.length > 120) errors.name = 'Use at most 120 characters';
  if (!unit) errors.unit = 'Enter a unit';
  else if (unit.length > 30) errors.unit = 'Use at most 30 characters';
  if (categoryText.length > 60) errors.category = 'Use at most 60 characters';
  if (!form.hasVariants && form.variants.length > 1) {
    errors.variants = 'Remove the extra sizes before turning sizes off';
  }

  const seenNames = new Set();
  const variants = form.variants.map((row) => {
    const field = (key, message) => {
      errors[`${row.key}.${key}`] = message;
    };

    const variantName = row.name.trim();
    if (form.hasVariants) {
      if (!variantName) field('name', 'Enter a size name');
      else if (seenNames.has(variantName.toLowerCase())) field('name', 'Already used');
      seenNames.add(variantName.toLowerCase());
    }

    const priceCents = parsePesoToCents(row.price);
    if (priceCents === null) field('price', 'Enter a price, like 12.50');

    let costCents = null;
    if (row.cost.trim()) {
      costCents = parsePesoToCents(row.cost);
      if (costCents === null) field('cost', 'Enter a cost, like 9.75');
    }

    let openingStock = 0;
    if (!row.id && row.openingStock.trim()) {
      openingStock = parseWholeNumber(row.openingStock);
      if (openingStock === null) field('openingStock', 'Whole number');
    }

    let lowStockThreshold = 0;
    if (row.lowStockThreshold.trim()) {
      lowStockThreshold = parseWholeNumber(row.lowStockThreshold);
      if (lowStockThreshold === null) field('lowStockThreshold', 'Whole number');
    }

    return {
      ...(row.id ? { id: row.id } : {}),
      name: form.hasVariants ? variantName : null,
      priceCents,
      costCents,
      openingStock,
      lowStockThreshold,
    };
  });

  const match = categories.find(
    (category) => category.name.toLowerCase() === categoryText.toLowerCase(),
  );

  return {
    errors,
    payload: {
      name,
      unit,
      categoryId: match?.id ?? null,
      categoryName: match || !categoryText ? null : categoryText,
      hasVariants: form.hasVariants,
      variants,
    },
  };
}
