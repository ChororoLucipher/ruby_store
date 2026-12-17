import { movementRef } from './movements.js';

describe('movementRef', () => {
  it('names the cause of a stock change', () => {
    expect(movementRef({ type: 'sale', saleNumber: 12 })).toBe('Sale #0012');
    expect(movementRef({ type: 'sale_void', saleNumber: 12 })).toBe('Void sale #0012');
    expect(movementRef({ type: 'stock_in', supplierName: 'Coke Dist' })).toBe('Coke Dist');
    expect(movementRef({ type: 'opening', note: null })).toBe('—');
  });
});
