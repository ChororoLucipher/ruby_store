// Prices are handled as integer centavos everywhere; pesos only for display/input.

const pesoFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export function formatCents(cents) {
  return pesoFormatter.format(cents / 100);
}

// "12", "12.5", "12.50", "1,250.00", "₱ 15" -> centavos. Returns null for
// anything that isn't a non-negative amount with at most 2 decimals.
export function parsePesoToCents(input) {
  const text = String(input ?? '')
    .replace(/[₱,\s]/g, '')
    .trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text) && !/^\.\d{1,2}$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  return Number(whole || 0) * 100 + Number(fraction.padEnd(2, '0'));
}

// Centavos -> "12.50" for an input field.
export function centsToInput(cents) {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2);
}

// One price, or "₱15.00 – ₱65.00" for products with sizes.
export function formatPriceRange(variants) {
  const prices = variants.map((variant) => variant.priceCents);
  if (prices.length === 0) return '';
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatCents(min) : `${formatCents(min)} – ${formatCents(max)}`;
}

// Whole number >= 0 from an input, or null.
export function parseWholeNumber(input) {
  const text = String(input ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  return Number(text);
}

// Centavos -> "₱1,420" (rounded to whole pesos) for chart labels.
export function formatWholePesos(cents) {
  return `₱${Math.round(cents / 100).toLocaleString('en-PH')}`;
}
