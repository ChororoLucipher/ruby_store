import { buildProductPayload, emptyVariantRow, toFormState } from './productForm.js';

const CATEGORIES = [{ id: 'c1', name: 'Drinks' }];

function form(overrides = {}) {
  return { ...toFormState(null), ...overrides };
}

function row(values) {
  return { ...emptyVariantRow(), ...values };
}

describe('buildProductPayload', () => {
  it('builds a simple product with an existing category (any case)', () => {
    const { errors, payload } = buildProductPayload(
      form({
        name: ' Royal ',
        categoryInput: 'drinks',
        unit: 'bottle',
        variants: [row({ price: '20', cost: '16.50', openingStock: '24', lowStockThreshold: '6' })],
      }),
      CATEGORIES,
    );

    expect(errors).toEqual({});
    expect(payload).toEqual({
      name: 'Royal',
      unit: 'bottle',
      categoryId: 'c1',
      categoryName: null,
      hasVariants: false,
      variants: [
        { name: null, priceCents: 2000, costCents: 1650, openingStock: 24, lowStockThreshold: 6 },
      ],
    });
  });

  it('sends a new category by name', () => {
    const { payload } = buildProductPayload(
      form({ name: 'Safeguard', categoryInput: 'Toiletries', variants: [row({ price: '35' })] }),
      CATEGORIES,
    );
    expect(payload.categoryId).toBeNull();
    expect(payload.categoryName).toBe('Toiletries');
  });

  it('flags missing and invalid fields', () => {
    const bad = row({ price: 'abc', openingStock: '1.5' });
    const { errors } = buildProductPayload(
      form({ name: '', unit: '', variants: [bad] }),
      CATEGORIES,
    );

    expect(errors.name).toBeDefined();
    expect(errors.unit).toBeDefined();
    expect(errors[`${bad.key}.price`]).toBeDefined();
    expect(errors[`${bad.key}.openingStock`]).toBeDefined();
  });

  it('requires unique size names when the product has sizes', () => {
    const first = row({ name: '1L', price: '45' });
    const second = row({ name: '1l', price: '50' });
    const { errors } = buildProductPayload(
      form({ name: 'Coke', hasVariants: true, variants: [first, second] }),
      CATEGORIES,
    );
    expect(errors[`${second.key}.name`]).toBe('Already used');
  });

  it('keeps ids of existing sizes and never sends their opening stock', () => {
    const state = toFormState({
      name: 'Coke',
      unit: 'bottle',
      hasVariants: true,
      category: null,
      variants: [
        {
          id: 'v1',
          name: '250ml',
          priceCents: 1500,
          costCents: null,
          stockQuantity: 30,
          lowStockThreshold: 6,
        },
      ],
    });
    state.variants[0].openingStock = '99';

    const { errors, payload } = buildProductPayload(state, CATEGORIES);

    expect(errors).toEqual({});
    expect(payload.variants[0]).toEqual({
      id: 'v1',
      name: '250ml',
      priceCents: 1500,
      costCents: null,
      openingStock: 0,
      lowStockThreshold: 6,
    });
  });
});
