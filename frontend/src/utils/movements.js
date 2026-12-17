export const MOVEMENT_LABELS = {
  opening: 'Opening',
  stock_in: 'Stock-in',
  sale: 'Sale',
  sale_void: 'Void',
  adjustment: 'Adjustment',
};

function saleRef(number) {
  return `#${String(number).padStart(4, '0')}`;
}

// What caused a stock change: the sale, the supplier, or the note.
export function movementRef(movement) {
  if (movement.type === 'sale' && movement.saleNumber)
    return `Sale ${saleRef(movement.saleNumber)}`;
  if (movement.type === 'sale_void' && movement.saleNumber) {
    return `Void sale ${saleRef(movement.saleNumber)}`;
  }
  if (movement.type === 'stock_in' && movement.supplierName) return movement.supplierName;
  return movement.note || '—';
}
