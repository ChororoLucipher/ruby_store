import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const model = vi.hoisted(() => ({
  createSale: vi.fn(),
  voidSale: vi.fn(),
  listSales: vi.fn(),
  listCustomers: vi.fn(),
  listSaleHistory: vi.fn(),
  salesReport: vi.fn(),
}));
const auth = vi.hoisted(() => ({ loggedIn: true }));

vi.mock('../src/models/saleModel.js', () => model);
vi.mock('../src/middleware/requireAuth.js', () => ({
  default: (req, res, next) => {
    if (!auth.loggedIn) {
      res.status(401).json({ error: { message: 'Log in to continue.', code: 'UNAUTHENTICATED' } });
      return;
    }
    req.user = { id: 'admin-1', email: 'owner@ruby.test' };
    next();
  },
}));

const { createApp } = await import('../src/app.js');
const { mapDbError } = await import('../src/models/dbErrors.js');
const { dayRange, storeToday, summarize, toSaleDto } =
  await import('../src/services/saleService.js');

const SALE_ID = '11111111-1111-4111-8111-111111111111';
const VARIANT_ID = '22222222-2222-4222-8222-222222222222';
const CUSTOMER_ID = '33333333-3333-4333-8333-333333333333';

function row(overrides = {}) {
  return {
    id: SALE_ID,
    number: 12,
    status: 'completed',
    payment_method: 'cash',
    payment_provider: null,
    payment_reference: null,
    total_cents: 11900,
    amount_tendered_cents: 20000,
    change_cents: 8100,
    note: null,
    created_at: '2026-12-17T07:42:00Z',
    voided_at: null,
    void_reason: null,
    customer: null,
    items: [
      {
        id: 'i1',
        product_name: 'Pancit Canton',
        variant_name: null,
        unit: 'pack',
        quantity: 3,
        unit_price_cents: 1800,
        line_total_cents: 5400,
      },
      {
        id: 'i2',
        product_name: 'Coca-Cola',
        variant_name: '250ml',
        unit: 'bottle',
        quantity: 2,
        unit_price_cents: 1500,
        line_total_cents: 3000,
      },
    ],
    ...overrides,
  };
}

const cashSale = {
  items: [{ variantId: VARIANT_ID, quantity: 2 }],
  paymentMethod: 'cash',
  amountTenderedCents: 20000,
  expectedTotalCents: 11900,
  note: ' for Aling Nena ',
};

describe('sales API', () => {
  let app;

  beforeEach(() => {
    vi.resetAllMocks();
    auth.loggedIn = true;
    app = createApp();
  });

  it('requires login', async () => {
    auth.loggedIn = false;
    expect((await request(app).get('/api/sales')).status).toBe(401);
    expect((await request(app).post('/api/sales').send(cashSale)).status).toBe(401);
    expect((await request(app).get('/api/customers')).status).toBe(401);
  });

  it('creates a cash sale and returns it', async () => {
    model.createSale.mockResolvedValue(row());

    const res = await request(app).post('/api/sales').send(cashSale);

    expect(res.status).toBe(201);
    expect(res.body.data.sale).toMatchObject({
      number: 12,
      totalCents: 11900,
      changeCents: 8100,
      itemCount: 5,
    });
    expect(model.createSale).toHaveBeenCalledWith({
      p_items: [{ variant_id: VARIANT_ID, quantity: 2 }],
      p_payment_method: 'cash',
      p_payment_provider: null,
      p_payment_reference: null,
      p_amount_tendered_cents: 20000,
      p_customer_id: null,
      p_customer_name: null,
      p_customer_phone: null,
      p_note: 'for Aling Nena',
      p_expected_total_cents: 11900,
      p_user_id: 'admin-1',
    });
  });

  it('creates a credit sale for a new customer by name', async () => {
    model.createSale.mockResolvedValue(
      row({ payment_method: 'credit', customer: { id: CUSTOMER_ID, name: 'Aling Nena' } }),
    );

    const res = await request(app).post('/api/sales').send({
      items: cashSale.items,
      paymentMethod: 'credit',
      customerName: 'Aling Nena',
      customerPhone: '0917',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.sale.customer.name).toBe('Aling Nena');
    expect(model.createSale).toHaveBeenCalledWith(
      expect.objectContaining({
        p_customer_id: null,
        p_customer_name: 'Aling Nena',
        p_customer_phone: '0917',
      }),
    );
  });

  it('ignores a typed name when a customer id is given', async () => {
    model.createSale.mockResolvedValue(row());

    await request(app).post('/api/sales').send({
      items: cashSale.items,
      paymentMethod: 'credit',
      customerId: CUSTOMER_ID,
      customerName: 'Other',
    });

    expect(model.createSale).toHaveBeenCalledWith(
      expect.objectContaining({ p_customer_id: CUSTOMER_ID, p_customer_name: null }),
    );
  });

  it.each([
    ['no items', { ...cashSale, items: [] }],
    ['a zero quantity', { ...cashSale, items: [{ variantId: VARIANT_ID, quantity: 0 }] }],
    ['a fractional quantity', { ...cashSale, items: [{ variantId: VARIANT_ID, quantity: 1.5 }] }],
    ['a bad variant id', { ...cashSale, items: [{ variantId: 'nope', quantity: 1 }] }],
    ['an unknown payment method', { ...cashSale, paymentMethod: 'crypto' }],
    ['cash without an amount', { ...cashSale, amountTenderedCents: undefined }],
    [
      'e-wallet without a reference',
      { items: cashSale.items, paymentMethod: 'bank_ewallet', paymentProvider: 'GCash' },
    ],
    ['credit without a customer', { items: cashSale.items, paymentMethod: 'credit' }],
    ['a negative amount', { ...cashSale, amountTenderedCents: -5 }],
  ])('rejects %s', async (_label, body) => {
    const res = await request(app).post('/api/sales').send(body);
    expect(res.status).toBe(400);
    expect(model.createSale).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: 'P0004', message: 'Only 2 left of Pancit Canton.' }, 409, 'INSUFFICIENT_STOCK'],
    [{ code: 'P0003', message: 'Prices changed. Review the cart and try again.' }, 409, 'CONFLICT'],
    [
      { code: '22023', message: 'The amount received is less than the total.' },
      400,
      'INVALID_REQUEST',
    ],
  ])('passes database error %o through as %i', async (dbError, status, code) => {
    model.createSale.mockRejectedValue(mapDbError(dbError));

    const res = await request(app).post('/api/sales').send(cashSale);

    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
    expect(res.body.error.message).toBe(dbError.message);
  });

  it('voids a sale with a reason', async () => {
    model.voidSale.mockResolvedValue(
      row({ status: 'voided', voided_at: '2026-12-17T08:00:00Z', void_reason: 'Wrong item' }),
    );

    const res = await request(app)
      .post(`/api/sales/${SALE_ID}/void`)
      .send({ reason: ' Wrong item ' });

    expect(res.status).toBe(200);
    expect(res.body.data.sale).toMatchObject({ status: 'voided', voidReason: 'Wrong item' });
    expect(model.voidSale).toHaveBeenCalledWith({
      p_sale_id: SALE_ID,
      p_reason: 'Wrong item',
      p_user_id: 'admin-1',
    });
  });

  it('requires a reason to void', async () => {
    expect(
      (await request(app).post(`/api/sales/${SALE_ID}/void`).send({ reason: '  ' })).status,
    ).toBe(400);
    expect(
      (await request(app).post('/api/sales/not-a-uuid/void').send({ reason: 'x' })).status,
    ).toBe(400);
    expect(model.voidSale).not.toHaveBeenCalled();
  });

  it('lists sales for a day with a summary', async () => {
    model.listSales.mockResolvedValue([
      row(),
      row({ id: 's2', number: 11, payment_method: 'bank_ewallet', total_cents: 3500 }),
      row({
        id: 's3',
        number: 10,
        payment_method: 'credit',
        total_cents: 4000,
        customer: { id: CUSTOMER_ID, name: 'Aling Nena' },
      }),
      row({
        id: 's4',
        number: 9,
        status: 'voided',
        total_cents: 99900,
        voided_at: '2026-12-17T05:00:00Z',
      }),
    ]);

    const res = await request(app).get('/api/sales').query({ date: '2026-12-17' });

    expect(res.status).toBe(200);
    expect(model.listSales).toHaveBeenCalledWith(
      '2026-12-16T16:00:00.000Z',
      '2026-12-17T16:00:00.000Z',
    );
    expect(res.body.data.summary).toEqual({
      count: 3,
      totalCents: 19400,
      byMethod: { cash: 11900, bank_ewallet: 3500, credit: 4000 },
      voidedCount: 1,
    });
    expect(res.body.data.sales).toHaveLength(4);
  });

  it('rejects a malformed date', async () => {
    expect((await request(app).get('/api/sales').query({ date: '17-12-2026' })).status).toBe(400);
  });

  it('lists customers with balances', async () => {
    model.listCustomers.mockResolvedValue([
      { id: CUSTOMER_ID, name: 'Aling Nena', phone: '0917', balance_cents: '5400' },
    ]);

    const res = await request(app).get('/api/customers');

    expect(res.body.data.customers).toEqual([
      { id: CUSTOMER_ID, name: 'Aling Nena', phone: '0917', balanceCents: 5400 },
    ]);
  });
});

describe('store days', () => {
  it('uses the Philippine date, which is ahead of UTC', () => {
    expect(storeToday(new Date('2026-12-17T20:30:00Z'))).toBe('2026-12-18');
    expect(storeToday(new Date('2026-12-17T10:00:00Z'))).toBe('2026-12-17');
  });

  it('covers 24 hours from local midnight', () => {
    expect(dayRange('2026-12-17')).toEqual({
      from: '2026-12-16T16:00:00.000Z',
      to: '2026-12-17T16:00:00.000Z',
    });
  });

  it('rejects an impossible date', () => {
    expect(() => dayRange('2026-13-45')).toThrow('valid date');
  });
});

describe('summarize / toSaleDto', () => {
  it('handles an empty day', () => {
    expect(summarize([])).toEqual({
      count: 0,
      totalCents: 0,
      byMethod: { cash: 0, bank_ewallet: 0, credit: 0 },
      voidedCount: 0,
    });
  });

  it('counts items across lines', () => {
    expect(toSaleDto(row()).itemCount).toBe(5);
  });
});

const REPORT_ROW = {
  summary: {
    sale_count: 4,
    voided_count: 1,
    revenue_cents: 29000,
    items_sold: 12,
    profit_cents: 7000,
    missing_cost_items: 1,
  },
  by_day: [
    { day: '2026-12-16', sale_count: 0, revenue_cents: 0, profit_cents: 0 },
    { day: '2026-12-17', sale_count: 4, revenue_cents: 29000, profit_cents: 7000 },
  ],
  by_method: [
    { method: 'cash', sale_count: 2, revenue_cents: 11500 },
    { method: 'bank_ewallet', sale_count: 1, revenue_cents: 10000 },
    { method: 'credit', sale_count: 1, revenue_cents: 7500 },
  ],
  best_by_quantity: [
    {
      variant_id: VARIANT_ID,
      product_name: 'Pancit Canton',
      variant_name: null,
      unit: 'pack',
      quantity: 10,
      revenue_cents: 25000,
      profit_cents: 8000,
      missing_cost: true,
    },
  ],
  best_by_revenue: [],
};

describe('sales report API', () => {
  let app;

  beforeEach(() => {
    vi.resetAllMocks();
    auth.loggedIn = true;
    app = createApp();
  });

  it('requires login', async () => {
    auth.loggedIn = false;
    const res = await request(app).get('/api/sales/report?from=2026-12-16&to=2026-12-17');
    expect(res.status).toBe(401);
  });

  it('returns the report in camelCase', async () => {
    model.salesReport.mockResolvedValue(REPORT_ROW);

    const res = await request(app).get('/api/sales/report?from=2026-12-16&to=2026-12-17');

    expect(res.status).toBe(200);
    expect(model.salesReport).toHaveBeenCalledWith('2026-12-16', '2026-12-17');
    expect(res.body.data).toMatchObject({
      from: '2026-12-16',
      to: '2026-12-17',
      summary: { saleCount: 4, voidedCount: 1, profitCents: 7000, missingCostItems: 1 },
      byMethod: [{ method: 'cash', saleCount: 2, revenueCents: 11500 }, {}, {}],
      bestByQuantity: [{ productName: 'Pancit Canton', quantity: 10, missingCost: true }],
    });
    expect(res.body.data.byDay).toHaveLength(2);
  });

  it('rejects a missing, fake or reversed period', async () => {
    for (const query of [
      '',
      '?from=2026-12-16',
      '?from=2026-02-30&to=2026-03-01',
      '?from=2026-12-17&to=2026-12-16',
    ]) {
      const res = await request(app).get(`/api/sales/report${query}`);
      expect(res.status).toBe(400);
    }
    expect(model.salesReport).not.toHaveBeenCalled();
  });

  it('passes a too-long period error from the database through as 400', async () => {
    model.salesReport.mockRejectedValue(
      mapDbError({ code: '22023', message: 'Choose a period of at most one year.' }),
    );
    const res = await request(app).get('/api/sales/report?from=2025-01-01&to=2026-12-17');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Choose a period of at most one year.');
  });
});

describe('sales history API', () => {
  let app;
  const period = 'from=2026-12-14&to=2026-12-17';

  beforeEach(() => {
    vi.resetAllMocks();
    auth.loggedIn = true;
    app = createApp();
  });

  it('lists completed sales in the period, with Manila day bounds', async () => {
    model.listSaleHistory.mockResolvedValue({ rows: [row()], total: 51 });

    const res = await request(app).get(`/api/sales/history?${period}`);

    expect(res.status).toBe(200);
    expect(model.listSaleHistory).toHaveBeenCalledWith({
      fromIso: '2026-12-13T16:00:00.000Z',
      toIso: '2026-12-17T16:00:00.000Z',
      method: undefined,
      status: 'completed',
      offset: 0,
      limit: 50,
    });
    expect(res.body.data).toMatchObject({ total: 51, hasMore: true });
    expect(res.body.data.sales[0].number).toBe(12);
  });

  it('searches by sale number', async () => {
    model.listSaleHistory.mockResolvedValue({ rows: [row()], total: 1 });

    await request(app).get(`/api/sales/history?${period}&search=%2312&status=all&offset=50`);

    expect(model.listSaleHistory).toHaveBeenCalledWith(
      expect.objectContaining({ number: 12, status: undefined, offset: 50 }),
    );
    expect(model.listSaleHistory.mock.calls[0][0].customerName).toBeUndefined();
  });

  it('searches by customer name and method in one query', async () => {
    model.listSaleHistory.mockResolvedValue({ rows: [], total: 0 });

    const res = await request(app).get(`/api/sales/history?${period}&search=nena&method=credit`);

    expect(model.listSaleHistory).toHaveBeenCalledTimes(1);
    expect(model.listSaleHistory).toHaveBeenCalledWith(
      expect.objectContaining({ customerName: 'nena', method: 'credit' }),
    );
    expect(res.body.data).toEqual({ sales: [], total: 0, hasMore: false });
  });

  it('rejects bad filters', async () => {
    for (const query of [
      '',
      `${period}&method=card`,
      `${period}&status=open`,
      `${period}&offset=-1`,
    ]) {
      const res = await request(app).get(`/api/sales/history?${query}`);
      expect(res.status).toBe(400);
    }
    expect(model.listSaleHistory).not.toHaveBeenCalled();
  });
});
