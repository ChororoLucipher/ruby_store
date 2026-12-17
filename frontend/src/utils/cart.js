// Cart lines: { variantId, name, unit, priceCents, stock, quantity }.
// Pure helpers; the server re-checks prices and stock when the sale is saved.

export function lineName(product, variant) {
  return variant.name ? `${product.name} ${variant.name}` : product.name;
}

export function toCartItem(product, variant) {
  return {
    variantId: variant.id,
    name: lineName(product, variant),
    unit: product.unit,
    priceCents: variant.priceCents,
    stock: variant.stockQuantity,
  };
}

export function addItem(lines, item) {
  const existing = lines.find((line) => line.variantId === item.variantId);
  if (!existing) {
    return item.stock >= 1 ? [...lines, { ...item, quantity: 1 }] : lines;
  }
  return lines.map((line) =>
    line.variantId === item.variantId
      ? { ...line, quantity: Math.min(line.quantity + 1, line.stock) }
      : line,
  );
}

export function changeQuantity(lines, variantId, delta) {
  return lines
    .map((line) =>
      line.variantId === variantId
        ? { ...line, quantity: Math.min(line.quantity + delta, line.stock) }
        : line,
    )
    .filter((line) => line.quantity > 0);
}

export function removeLine(lines, variantId) {
  return lines.filter((line) => line.variantId !== variantId);
}

// Updates prices and stock from fresh product data; drops lines that are gone
// or sold out and caps quantities to the stock on hand.
export function refreshLines(lines, products) {
  const fresh = new Map();
  for (const product of products) {
    for (const variant of product.variants) {
      fresh.set(variant.id, toCartItem(product, variant));
    }
  }
  return lines
    .map((line) => {
      const item = fresh.get(line.variantId);
      if (!item) return null;
      return { ...line, ...item, quantity: Math.min(line.quantity, item.stock) };
    })
    .filter((line) => line && line.quantity > 0);
}

export function cartTotal(lines) {
  return lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
}

export function cartCount(lines) {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
