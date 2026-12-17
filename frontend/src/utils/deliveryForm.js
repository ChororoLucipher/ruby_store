import { centsToInput, parsePesoToCents, parseWholeNumber } from './money.js';

export function emptyDeliveryForm(today) {
  return { supplierInput: '', receivedOn: today, reference: '', note: '', lines: [] };
}

// A delivery line from an inventory item; the cost starts at the current cost.
export function toDeliveryLine(item) {
  return {
    variantId: item.variantId,
    name: item.name,
    unit: item.unit,
    stockQuantity: item.stockQuantity,
    quantity: '',
    cost: centsToInput(item.costCents),
  };
}

export function addLine(lines, item) {
  if (lines.some((line) => line.variantId === item.variantId)) return lines;
  return [...lines, toDeliveryLine(item)];
}

// Line total in centavos, or null while the quantity or cost is not valid.
export function lineTotal(line) {
  const quantity = parseWholeNumber(line.quantity);
  const cost = parsePesoToCents(line.cost);
  if (!quantity || cost === null) return null;
  return quantity * cost;
}

export function deliveryTotal(lines) {
  return lines.reduce((sum, line) => sum + (lineTotal(line) ?? 0), 0);
}

export function findSupplier(suppliers, typedName) {
  const name = typedName.trim().toLowerCase();
  if (!name) return null;
  return suppliers.find((supplier) => supplier.name.trim().toLowerCase() === name) ?? null;
}

// Validates the delivery form and builds the API payload.
// Error keys: supplier, receivedOn, lines, `${variantId}.quantity`, `${variantId}.cost`.
export function buildDeliveryPayload(form, { suppliers, today }) {
  const errors = {};
  const payload = {
    receivedOn: form.receivedOn,
    reference: form.reference.trim() || null,
    note: form.note.trim() || null,
    items: [],
  };

  const supplierName = form.supplierInput.trim();
  const supplier = findSupplier(suppliers, supplierName);
  if (!supplierName) errors.supplier = 'Choose or type a supplier';
  else if (supplier) payload.supplierId = supplier.id;
  else payload.supplierName = supplierName;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.receivedOn)) errors.receivedOn = 'Enter the date received';
  else if (form.receivedOn > today) errors.receivedOn = "Can't be in the future";

  if (form.lines.length === 0) errors.lines = 'Add at least one item';

  for (const line of form.lines) {
    const quantity = parseWholeNumber(line.quantity);
    const cost = parsePesoToCents(line.cost);
    if (!quantity) errors[`${line.variantId}.quantity`] = 'Enter a quantity';
    if (cost === null) errors[`${line.variantId}.cost`] = 'Enter a cost, like 12.50';
    if (quantity && cost !== null) {
      payload.items.push({ variantId: line.variantId, quantity, unitCostCents: cost });
    }
  }

  return { errors, payload };
}
