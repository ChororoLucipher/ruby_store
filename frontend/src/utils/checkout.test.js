import { buildSalePayload, changeFor, emptyCheckout, findCustomer } from './checkout.js';

const lines = [{ variantId: 'v1', name: 'Canton', priceCents: 1800, stock: 9, quantity: 3 }];
const context = {
  lines,
  totalCents: 5400,
  note: ' hi ',
  customers: [{ id: 'c1', name: 'Aling Nena', balanceCents: 250 }],
};

describe('changeFor', () => {
  it('returns the change, or null when missing or short', () => {
    expect(changeFor('100', 5400)).toBe(4600);
    expect(changeFor('54', 5400)).toBe(0);
    expect(changeFor('50', 5400)).toBeNull();
    expect(changeFor('', 5400)).toBeNull();
  });
});

describe('findCustomer', () => {
  it('matches case-insensitively and ignores spaces', () => {
    expect(findCustomer(context.customers, ' aling nena ')?.id).toBe('c1');
    expect(findCustomer(context.customers, 'Someone')).toBeNull();
    expect(findCustomer(context.customers, '')).toBeNull();
  });
});

describe('buildSalePayload', () => {
  it('builds a cash sale', () => {
    const { errors, payload } = buildSalePayload({ ...emptyCheckout, received: '100' }, context);
    expect(errors).toEqual({});
    expect(payload).toEqual({
      items: [{ variantId: 'v1', quantity: 3 }],
      paymentMethod: 'cash',
      expectedTotalCents: 5400,
      note: 'hi',
      amountTenderedCents: 10000,
    });
  });

  it('rejects short or missing cash', () => {
    expect(
      buildSalePayload({ ...emptyCheckout, received: '10' }, context).errors.received,
    ).toBeDefined();
    expect(buildSalePayload({ ...emptyCheckout }, context).errors.received).toBeDefined();
  });

  it('needs a reference for bank / e-wallet', () => {
    const form = { ...emptyCheckout, method: 'bank_ewallet', provider: 'Maya' };
    expect(buildSalePayload(form, context).errors.reference).toBeDefined();
    const { payload } = buildSalePayload({ ...form, reference: ' 123 ' }, context);
    expect(payload).toMatchObject({ paymentProvider: 'Maya', paymentReference: '123' });
  });

  it('uses an existing customer by id, or sends a new name with phone', () => {
    const credit = { ...emptyCheckout, method: 'credit' };
    expect(
      buildSalePayload({ ...credit, customerName: 'aling nena' }, context).payload.customerId,
    ).toBe('c1');

    const { payload } = buildSalePayload(
      { ...credit, customerName: 'Mang Tonyo', customerPhone: '0917' },
      context,
    );
    expect(payload).toMatchObject({ customerName: 'Mang Tonyo', customerPhone: '0917' });
    expect(payload.customerId).toBeUndefined();

    expect(buildSalePayload(credit, context).errors.customerName).toBeDefined();
  });
});
