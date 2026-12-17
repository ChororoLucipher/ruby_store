import {
  addItem,
  cartCount,
  cartTotal,
  changeQuantity,
  refreshLines,
  removeLine,
  toCartItem,
} from './cart.js';

const item = (overrides = {}) => ({
  variantId: 'v1',
  name: 'Canton',
  unit: 'pack',
  priceCents: 1800,
  stock: 3,
  ...overrides,
});

describe('cart', () => {
  it('adds a new line with quantity 1 and increments an existing one', () => {
    let lines = addItem([], item());
    expect(lines).toEqual([{ ...item(), quantity: 1 }]);
    lines = addItem(lines, item());
    expect(lines[0].quantity).toBe(2);
  });

  it('never goes above the stock on hand', () => {
    let lines = [];
    for (let i = 0; i < 10; i += 1) lines = addItem(lines, item({ stock: 3 }));
    expect(lines[0].quantity).toBe(3);
    expect(changeQuantity(lines, 'v1', 1)[0].quantity).toBe(3);
  });

  it('does not add sold-out items', () => {
    expect(addItem([], item({ stock: 0 }))).toEqual([]);
  });

  it('removes a line when the quantity reaches zero', () => {
    const lines = addItem([], item());
    expect(changeQuantity(lines, 'v1', -1)).toEqual([]);
  });

  it('removes a line', () => {
    expect(removeLine(addItem([], item()), 'v1')).toEqual([]);
  });

  it('totals in centavos and counts items', () => {
    const lines = [
      { ...item(), quantity: 3 },
      { ...item({ variantId: 'v2', priceCents: 1500 }), quantity: 2 },
    ];
    expect(cartTotal(lines)).toBe(8400);
    expect(cartCount(lines)).toBe(5);
  });

  it('names sized variants "Product Size"', () => {
    const product = { name: 'Coke', unit: 'bottle' };
    expect(
      toCartItem(product, { id: 'a', name: '1L', priceCents: 4500, stockQuantity: 2 }).name,
    ).toBe('Coke 1L');
    expect(
      toCartItem(product, { id: 'b', name: null, priceCents: 4500, stockQuantity: 2 }).name,
    ).toBe('Coke');
  });

  it('refreshes prices and stock, dropping lines that are gone or sold out', () => {
    const lines = [
      { ...item({ variantId: 'v1' }), quantity: 3 },
      { ...item({ variantId: 'v2' }), quantity: 1 },
      { ...item({ variantId: 'v3' }), quantity: 1 },
    ];
    const products = [
      {
        name: 'Canton',
        unit: 'pack',
        variants: [
          { id: 'v1', name: null, priceCents: 2000, stockQuantity: 2 },
          { id: 'v2', name: null, priceCents: 1800, stockQuantity: 0 },
        ],
      },
    ];
    expect(refreshLines(lines, products)).toEqual([
      { variantId: 'v1', name: 'Canton', unit: 'pack', priceCents: 2000, stock: 2, quantity: 2 },
    ]);
  });
});
