import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const model = vi.hoisted(() => ({ dashboardSummary: vi.fn() }));
const auth = vi.hoisted(() => ({ loggedIn: true }));

vi.mock('../src/models/dashboardModel.js', () => model);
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

const ROW = {
  now: '2026-12-17T07:42:00+00:00',
  today_date: '2026-12-17',
  periods: {
    today: { sale_count: 14, revenue_cents: 184500, profit_cents: 40200 },
    yesterday_so_far: { sale_count: 11, revenue_cents: 164700, profit_cents: 41900 },
  },
  stock: { value_cents: '1824000', items_in_stock: 212, missing_cost_count: 1 },
  days: [
    { day: '2026-12-16', sale_count: 9, revenue_cents: 120000 },
    { day: '2026-12-17', sale_count: 14, revenue_cents: 184500 },
  ],
  stock_alerts: {
    total: 9,
    items: [
      {
        variant_id: 'v1',
        product_name: 'Bear Brand',
        variant_name: null,
        stock_quantity: 0,
        status: 'out',
      },
    ],
  },
  latest_deliveries: [
    {
      id: 'd1',
      received_on: '2026-12-15',
      created_at: 'x',
      total_cents: 128000,
      supplier_name: 'Coke Dist',
    },
  ],
  top_sellers: [
    {
      variant_id: 'v2',
      product_name: 'Pancit Canton',
      variant_name: null,
      quantity: '62',
      revenue_cents: '155000',
    },
  ],
  recent_sales: [
    {
      id: 's1',
      number: 48,
      status: 'voided',
      payment_method: 'credit',
      payment_provider: null,
      total_cents: 21000,
      created_at: '2026-12-17T06:10:00+00:00',
      customer_name: 'Aling Nena',
    },
  ],
  busiest_hours: [{ hour: 17, sale_count: 40, revenue_cents: '1230000' }],
};

describe('dashboard API', () => {
  let app;

  beforeEach(() => {
    vi.resetAllMocks();
    auth.loggedIn = true;
    app = createApp();
  });

  it('requires login', async () => {
    auth.loggedIn = false;
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
    expect(model.dashboardSummary).not.toHaveBeenCalled();
  });

  it('returns the dashboard in camelCase with numbers', async () => {
    model.dashboardSummary.mockResolvedValue(ROW);

    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(200);
    expect(model.dashboardSummary).toHaveBeenCalledTimes(1);
    expect(res.body.data).toMatchObject({
      today: '2026-12-17',
      periods: {
        today: { saleCount: 14, revenueCents: 184500, profitCents: 40200 },
        yesterdaySoFar: { saleCount: 11 },
      },
      stock: { valueCents: 1824000, itemsInStock: 212, missingCostCount: 1 },
      stockAlerts: { total: 9, items: [{ productName: 'Bear Brand', status: 'out' }] },
      latestDeliveries: [{ supplierName: 'Coke Dist', totalCents: 128000 }],
      topSellers: [{ productName: 'Pancit Canton', quantity: 62, revenueCents: 155000 }],
      recentSales: [{ number: 48, status: 'voided', customerName: 'Aling Nena' }],
      busiestHours: [{ hour: 17, saleCount: 40, revenueCents: 1230000 }],
    });
    expect(res.body.data.days).toHaveLength(2);
  });

  it('reports a database failure as a server error', async () => {
    model.dashboardSummary.mockRejectedValue(new Error('connection lost'));
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(500);
    expect(res.body.error).toBeDefined();
  });
});
