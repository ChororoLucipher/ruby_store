import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const model = vi.hoisted(() => ({
  listInventoryItems: vi.fn(),
  listMovements: vi.fn(),
  listDeliveries: vi.fn(),
  getDelivery: vi.fn(),
  createDelivery: vi.fn(),
  listSuppliers: vi.fn(),
}));
const auth = vi.hoisted(() => ({ loggedIn: true }));

vi.mock('../src/models/inventoryModel.js', () => model);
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
const { addDays, storeToday } = await import('../src/utils/storeDate.js');

const V1 = '11111111-1111-4111-8111-111111111111';
const V2 = '22222222-2222-4222-8222-222222222222';
const CAT = '33333333-3333-4333-8333-333333333333';
const SUP = '44444444-4444-4444-8444-444444444444';
const DEL = '55555555-5555-4555-8555-555555555555';

function item(overrides = {}) {
  return {
    variant_id: V1,
    product_id: 'p1',
    product_name: 'Coca-Cola',
    variant_name: '250ml',
    unit: 'bottle',
    category_id: CAT,
    category_name: 'Drinks',
    stock_quantity: 30,
    low_stock_threshold: 6,
    cost_cents: 1200,
    price_cents: 1500,
    last_stock_in_on: '2026-12-15',
    last_supplier_name: 'Coke Dist',
    ...overrides,
  };
}

function deliveryRow(overrides = {}) {
  return {
    id: DEL,
    received_on: '2026-12-17',
    reference: 'INV-1',
    note: null,
    total_cents: '75600',
    created_at: '2026-12-17T01:05:00Z',
    supplier: { id: SUP, name: 'Coke Dist' },
    items: [
      {
        id: 'i1',
        variant_id: V1,
        product_name: 'Coca-Cola',
        variant_name: '250ml',
        unit: 'bottle',
        quantity: 24,
        unit_cost_cents: 1250,
        line_total_cents: '30000',
      },
      {
        id: 'i2',
        variant_id: V2,
        product_name: 'Coca-Cola',
        variant_name: '1L',
        unit: 'bottle',
        quantity: 12,
        unit_cost_cents: 3800,
        line_total_cents: '45600',
      },
    ],
    ...overrides,
  };
}

const delivery = {
  supplierName: ' Coke Dist ',
  receivedOn: '2026-12-17',
  reference: ' INV-1 ',
  items: [
    { variantId: V1, quantity: 24, unitCostCents: 1250 },
    { variantId: V2, quantity: 12, unitCostCents: 3800 },
  ],
};

describe('inventory API', () => {
  let app;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-17T04:00:00Z'));
    auth.loggedIn = true;
    app = createApp();
  });

  afterEach(() => vi.useRealTimers());

  it('requires login', async () => {
    auth.loggedIn = false;
    for (const path of [
      '/api/inventory',
      '/api/inventory/movements',
      '/api/deliveries',
      '/api/suppliers',
    ]) {
      expect((await request(app).get(path)).status).toBe(401);
    }
    expect((await request(app).post('/api/deliveries').send(delivery)).status).toBe(401);
  });

  it('lists stock with value, status, last stock-in and store-wide totals', async () => {
    model.listInventoryItems.mockResolvedValue([
      item(),
      item({
        variant_id: V2,
        variant_name: '1L',
        stock_quantity: 3,
        low_stock_threshold: 3,
        cost_cents: 3800,
      }),
      item({
        variant_id: 'v3',
        product_name: 'Kopiko',
        variant_name: null,
        category_id: null,
        stock_quantity: 0,
        cost_cents: 800,
        last_stock_in_on: null,
      }),
      item({
        variant_id: 'v4',
        product_name: 'Candy',
        variant_name: null,
        stock_quantity: 5,
        low_stock_threshold: 1,
        cost_cents: null,
      }),
    ]);

    const res = await request(app).get('/api/inventory');

    expect(res.status).toBe(200);
    const [coke, liter, kopiko, candy] = res.body.data.items;
    expect(coke).toMatchObject({
      name: 'Coca-Cola 250ml',
      valueCents: 36000,
      stockStatus: 'ok',
      lastStockIn: { date: '2026-12-15', supplierName: 'Coke Dist' },
    });
    expect(liter.stockStatus).toBe('low');
    expect(kopiko).toMatchObject({
      name: 'Kopiko',
      stockStatus: 'out',
      category: null,
      lastStockIn: null,
      valueCents: 0,
    });
    expect(candy.valueCents).toBeNull();
    expect(res.body.data.summary).toEqual({
      itemCount: 4,
      valueCents: 36000 + 11400,
      missingCostCount: 1,
      lowCount: 1,
      outCount: 1,
    });
  });

  it('filters by search, category and status but keeps store-wide totals', async () => {
    model.listInventoryItems.mockResolvedValue([
      item(),
      item({ variant_id: V2, variant_name: '1L', stock_quantity: 2 }),
      item({
        variant_id: 'v3',
        product_name: 'Kopiko',
        variant_name: null,
        category_id: 'other',
        stock_quantity: 1,
      }),
    ]);

    const res = await request(app)
      .get('/api/inventory')
      .query({ search: 'COLA', categoryId: CAT, status: 'low' });

    expect(res.body.data.items.map((entry) => entry.name)).toEqual(['Coca-Cola 1L']);
    expect(res.body.data.summary.itemCount).toBe(3);
  });

  it('rejects a bad status filter', async () => {
    expect((await request(app).get('/api/inventory').query({ status: 'gone' })).status).toBe(400);
  });

  it('lists movements with stock after, newest first', async () => {
    model.listMovements.mockResolvedValue([
      {
        id: 'm2',
        variant_id: V1,
        movement_type: 'sale',
        quantity: -2,
        unit_cost_cents: 1200,
        note: 'Sale #12',
        created_at: '2026-12-17T07:42:00Z',
        stock_after: '52',
        product_name: 'Coca-Cola',
        variant_name: '250ml',
        unit: 'bottle',
        sale_number: 12,
        supplier_name: null,
      },
    ]);

    const res = await request(app)
      .get('/api/inventory/movements')
      .query({ variantId: V1, type: 'sale' });

    expect(model.listMovements).toHaveBeenCalledWith({ variantId: V1, type: 'sale', limit: 200 });
    expect(res.body.data.movements[0]).toMatchObject({
      name: 'Coca-Cola 250ml',
      type: 'sale',
      quantity: -2,
      stockAfter: 52,
      saleNumber: 12,
    });
  });

  it('rejects bad movement filters', async () => {
    expect(
      (await request(app).get('/api/inventory/movements').query({ type: 'theft' })).status,
    ).toBe(400);
    expect(
      (await request(app).get('/api/inventory/movements').query({ variantId: 'x' })).status,
    ).toBe(400);
    expect((await request(app).get('/api/inventory/movements').query({ limit: 9999 })).status).toBe(
      400,
    );
  });

  it('lists the last 30 days of deliveries by default', async () => {
    model.listDeliveries.mockResolvedValue([deliveryRow()]);

    const res = await request(app).get('/api/deliveries');

    expect(model.listDeliveries).toHaveBeenCalledWith({
      supplierId: undefined,
      from: '2026-11-18',
      to: '2026-12-17',
    });
    expect(res.body.data.deliveries[0]).toMatchObject({
      totalCents: 75600,
      itemCount: 36,
      supplier: { name: 'Coke Dist' },
    });
    expect(res.body.data.deliveries[0].items[1]).toMatchObject({
      name: 'Coca-Cola 1L',
      lineTotalCents: 45600,
    });
  });

  it('filters deliveries by supplier and dates', async () => {
    model.listDeliveries.mockResolvedValue([]);
    await request(app)
      .get('/api/deliveries')
      .query({ supplierId: SUP, from: '2026-12-01', to: '2026-12-10' });
    expect(model.listDeliveries).toHaveBeenCalledWith({
      supplierId: SUP,
      from: '2026-12-01',
      to: '2026-12-10',
    });

    expect(
      (await request(app).get('/api/deliveries').query({ from: '2026-12-10', to: '2026-12-01' }))
        .status,
    ).toBe(400);
    expect((await request(app).get('/api/deliveries').query({ from: '2026-02-30' })).status).toBe(
      400,
    );
  });

  it('records a delivery with a new supplier', async () => {
    model.createDelivery.mockResolvedValue(DEL);
    model.getDelivery.mockResolvedValue(deliveryRow());

    const res = await request(app).post('/api/deliveries').send(delivery);

    expect(res.status).toBe(201);
    expect(res.body.data.delivery.totalCents).toBe(75600);
    expect(model.createDelivery).toHaveBeenCalledWith({
      p_supplier_id: null,
      p_supplier_name: 'Coke Dist',
      p_received_on: '2026-12-17',
      p_reference: 'INV-1',
      p_note: null,
      p_items: [
        { variant_id: V1, quantity: 24, unit_cost_cents: 1250 },
        { variant_id: V2, quantity: 12, unit_cost_cents: 3800 },
      ],
      p_user_id: 'admin-1',
    });
  });

  it('uses the supplier id over a typed name', async () => {
    model.createDelivery.mockResolvedValue(DEL);
    model.getDelivery.mockResolvedValue(deliveryRow());
    await request(app)
      .post('/api/deliveries')
      .send({ ...delivery, supplierId: SUP });
    expect(model.createDelivery).toHaveBeenCalledWith(
      expect.objectContaining({ p_supplier_id: SUP, p_supplier_name: null }),
    );
  });

  it.each([
    ['no supplier', { ...delivery, supplierName: '  ' }],
    ['no items', { ...delivery, items: [] }],
    ['a duplicate item', { ...delivery, items: [delivery.items[0], delivery.items[0]] }],
    ['a zero quantity', { ...delivery, items: [{ ...delivery.items[0], quantity: 0 }] }],
    ['a missing cost', { ...delivery, items: [{ variantId: V1, quantity: 1 }] }],
    ['a negative cost', { ...delivery, items: [{ ...delivery.items[0], unitCostCents: -1 }] }],
    ['a bad date', { ...delivery, receivedOn: '17/12/2026' }],
    ['a future date', { ...delivery, receivedOn: '2026-12-18' }],
  ])('rejects %s', async (_label, body) => {
    const res = await request(app).post('/api/deliveries').send(body);
    expect(res.status).toBe(400);
    expect(model.createDelivery).not.toHaveBeenCalled();
  });

  it('lists suppliers', async () => {
    model.listSuppliers.mockResolvedValue([{ id: SUP, name: 'Coke Dist' }]);
    const res = await request(app).get('/api/suppliers');
    expect(res.body.data.suppliers).toEqual([{ id: SUP, name: 'Coke Dist' }]);
  });
});

describe('store dates', () => {
  it('adds days across month ends', () => {
    expect(addDays('2026-12-17', -29)).toBe('2026-11-18');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('uses Manila time for today', () => {
    expect(storeToday(new Date('2026-12-17T17:00:00Z'))).toBe('2026-12-18');
  });
});
