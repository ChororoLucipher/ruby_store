import {
  addLine,
  buildDeliveryPayload,
  deliveryTotal,
  emptyDeliveryForm,
  lineTotal,
  toDeliveryLine,
} from './deliveryForm.js';

const ITEM = {
  variantId: 'v1',
  name: 'Coke 250ml',
  unit: 'bottle',
  stockQuantity: 30,
  costCents: 1200,
};
const SUPPLIERS = [{ id: 's1', name: 'Coke Dist' }];
const TODAY = '2026-12-17';

function form(overrides = {}) {
  return { ...emptyDeliveryForm(TODAY), ...overrides };
}

describe('delivery form', () => {
  it('starts a line at the current cost and never adds an item twice', () => {
    const lines = addLine(addLine([], ITEM), ITEM);
    expect(lines).toEqual([
      {
        variantId: 'v1',
        name: 'Coke 250ml',
        unit: 'bottle',
        stockQuantity: 30,
        quantity: '',
        cost: '12.00',
      },
    ]);
    expect(toDeliveryLine({ ...ITEM, costCents: null }).cost).toBe('');
  });

  it('totals lines in centavos, ignoring incomplete ones', () => {
    const lines = [
      { ...toDeliveryLine(ITEM), quantity: '24', cost: '12.50' },
      { ...toDeliveryLine({ ...ITEM, variantId: 'v2' }), quantity: '', cost: '38' },
    ];
    expect(lineTotal(lines[0])).toBe(30000);
    expect(lineTotal(lines[1])).toBeNull();
    expect(deliveryTotal(lines)).toBe(30000);
  });

  it('builds the payload with an existing supplier (any case)', () => {
    const { errors, payload } = buildDeliveryPayload(
      form({
        supplierInput: ' coke dist ',
        reference: ' INV-1 ',
        lines: [{ ...toDeliveryLine(ITEM), quantity: '24', cost: '12.50' }],
      }),
      { suppliers: SUPPLIERS, today: TODAY },
    );
    expect(errors).toEqual({});
    expect(payload).toEqual({
      supplierId: 's1',
      receivedOn: TODAY,
      reference: 'INV-1',
      note: null,
      items: [{ variantId: 'v1', quantity: 24, unitCostCents: 1250 }],
    });
  });

  it('sends a new supplier by name', () => {
    const { payload } = buildDeliveryPayload(
      form({
        supplierInput: 'Puregold',
        lines: [{ ...toDeliveryLine(ITEM), quantity: '1', cost: '0' }],
      }),
      { suppliers: SUPPLIERS, today: TODAY },
    );
    expect(payload.supplierName).toBe('Puregold');
    expect(payload.supplierId).toBeUndefined();
    expect(payload.items[0].unitCostCents).toBe(0);
  });

  it('flags a missing supplier, future date, no items and bad lines', () => {
    expect(
      buildDeliveryPayload(form({ receivedOn: '2026-12-18' }), {
        suppliers: SUPPLIERS,
        today: TODAY,
      }).errors,
    ).toMatchObject({
      supplier: expect.any(String),
      receivedOn: "Can't be in the future",
      lines: expect.any(String),
    });
    const { errors } = buildDeliveryPayload(
      form({
        supplierInput: 'X',
        lines: [{ ...toDeliveryLine(ITEM), quantity: '0', cost: 'abc' }],
      }),
      { suppliers: SUPPLIERS, today: TODAY },
    );
    expect(errors['v1.quantity']).toBeDefined();
    expect(errors['v1.cost']).toBeDefined();
  });
});
