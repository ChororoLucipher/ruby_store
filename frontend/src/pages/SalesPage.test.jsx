import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import AuthProvider from '../context/AuthProvider.jsx';

const PERIOD = '/sales?period=custom&from=2026-12-14&to=2026-12-17';

const REPORT = {
  from: '2026-12-14',
  to: '2026-12-17',
  summary: {
    saleCount: 4,
    voidedCount: 1,
    revenueCents: 29000,
    itemsSold: 12,
    profitCents: 7000,
    missingCostItems: 1,
  },
  byDay: [
    { day: '2026-12-14', saleCount: 0, revenueCents: 0, profitCents: 0 },
    { day: '2026-12-15', saleCount: 1, revenueCents: 6500, profitCents: -500 },
    { day: '2026-12-16', saleCount: 0, revenueCents: 0, profitCents: 0 },
    { day: '2026-12-17', saleCount: 3, revenueCents: 22500, profitCents: 7500 },
  ],
  byMethod: [
    { method: 'cash', saleCount: 2, revenueCents: 11500 },
    { method: 'bank_ewallet', saleCount: 1, revenueCents: 10000 },
    { method: 'credit', saleCount: 1, revenueCents: 7500 },
  ],
  bestByQuantity: [
    {
      variantId: 'v1',
      productName: 'Pancit Canton',
      variantName: null,
      unit: 'pack',
      quantity: 10,
      revenueCents: 25000,
      profitCents: 8000,
      missingCost: true,
    },
    {
      variantId: 'v2',
      productName: 'Sardines',
      variantName: null,
      unit: 'can',
      quantity: 2,
      revenueCents: 4000,
      profitCents: -1000,
      missingCost: false,
    },
  ],
  bestByRevenue: [
    {
      variantId: 'v3',
      productName: 'T-shirt',
      variantName: 'Large',
      unit: 'piece',
      quantity: 1,
      revenueCents: 99900,
      profitCents: null,
      missingCost: true,
    },
  ],
};

function sale(overrides = {}) {
  return {
    id: 's12',
    number: 12,
    status: 'completed',
    paymentMethod: 'credit',
    paymentProvider: null,
    paymentReference: null,
    totalCents: 21000,
    amountTenderedCents: null,
    changeCents: null,
    note: 'pay on Friday',
    createdAt: '2026-12-17T06:10:00Z',
    voidedAt: null,
    voidReason: null,
    customer: { id: 'c1', name: 'Aling Nena' },
    itemCount: 3,
    items: [
      {
        id: 'i1',
        productName: 'Pancit Canton',
        variantName: null,
        unit: 'pack',
        quantity: 3,
        unitPriceCents: 7000,
        lineTotalCents: 21000,
      },
    ],
    ...overrides,
  };
}

const respond = (status, body) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

function mockApi(handlers = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    const path = url.replace('/api', '');
    const key = `${options.method ?? 'GET'} ${path.split('?')[0]}`;
    const all = {
      'GET /auth/me': () =>
        respond(200, { data: { user: { id: 'u1', email: 'owner@ruby.test' } } }),
      'GET /sales/report': () => respond(200, { data: REPORT }),
      'GET /sales/history': () =>
        respond(200, { data: { sales: [sale()], total: 1, hasMore: false } }),
      ...handlers,
    };
    const handler = all[key];
    return handler
      ? handler(path, options)
      : respond(404, { error: { message: `not mocked: ${key}` } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const urls = (fetchMock, prefix) =>
  fetchMock.mock.calls.map(([url]) => url).filter((url) => url.startsWith(prefix));

afterEach(() => vi.unstubAllGlobals());

describe('Sales page', () => {
  it('shows the summary for the chosen period', async () => {
    const fetchMock = mockApi();
    renderAt(PERIOD);

    expect(await screen.findByText('₱290.00')).toBeInTheDocument();
    expect(screen.getByText('Mon, Dec 14 – Thu, Dec 17, 2026')).toBeInTheDocument();
    expect(screen.getByText('1 voided sale, not counted')).toBeInTheDocument();
    expect(screen.getByText('24% of revenue')).toBeInTheDocument();
    expect(screen.getByText('1 item without a cost, left out of profit')).toBeInTheDocument();
    expect(
      screen.getByText('Tue, Dec 15, 2026: ₱65.00, 1 sale, profit -₱5.00'),
    ).toBeInTheDocument();
    expect(urls(fetchMock, '/api/sales/report')).toEqual([
      '/api/sales/report?from=2026-12-14&to=2026-12-17',
    ]);

    const best = within(screen.getByRole('region', { name: 'Best sellers' }));
    expect(best.getByText('(part)')).toBeInTheDocument();
    await userEvent.click(best.getByRole('button', { name: 'By revenue' }));
    expect(best.getByText('T-shirt · Large')).toBeInTheDocument();
    expect(best.getByText('no cost')).toBeInTheDocument();
  });

  it('says when there are no sales', async () => {
    mockApi({
      'GET /sales/report': () =>
        respond(200, {
          data: {
            ...REPORT,
            summary: { ...REPORT.summary, saleCount: 0, voidedCount: 0, revenueCents: 0 },
          },
        }),
    });
    renderAt(PERIOD);
    expect(await screen.findByText('No sales in this period.')).toBeInTheDocument();
  });

  it('switches to a preset period', async () => {
    const fetchMock = mockApi();
    renderAt(PERIOD);
    await screen.findByText('₱290.00');

    await userEvent.click(screen.getByRole('button', { name: 'Today' }));

    await vi.waitFor(() => expect(urls(fetchMock, '/api/sales/report')).toHaveLength(2));
    expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
  });

  it('explains a reversed custom range without loading', async () => {
    const fetchMock = mockApi();
    renderAt('/sales?period=custom&from=2026-12-18&to=2026-12-17');

    expect(
      await screen.findByText('The start date must be on or before the end date.'),
    ).toBeInTheDocument();
    expect(urls(fetchMock, '/api/sales/report')).toEqual([]);
  });

  it('lists, filters and voids sales in History', async () => {
    let voided = false;
    const fetchMock = mockApi({
      'GET /sales/history': () =>
        respond(200, {
          data: {
            sales: [voided ? sale({ status: 'voided', voidReason: 'wrong item' }) : sale()],
            total: 1,
            hasMore: false,
          },
        }),
      'POST /sales/s12/void': (path, options) => {
        voided = true;
        expect(JSON.parse(options.body)).toEqual({ reason: 'wrong item' });
        return respond(200, { data: { sale: sale({ status: 'voided' }) } });
      },
    });
    renderAt(`${PERIOD}&tab=history`);

    const list = within(await screen.findByRole('list', { name: 'Sales' }));
    expect(list.getByText('#0012')).toBeInTheDocument();
    expect(list.getByText('Credit · Aling Nena')).toBeInTheDocument();
    expect(urls(fetchMock, '/api/sales/history')[0]).toBe(
      '/api/sales/history?from=2026-12-14&to=2026-12-17&status=completed&offset=0',
    );

    await userEvent.selectOptions(screen.getByLabelText('Payment'), 'credit');
    await userEvent.type(screen.getByLabelText('Search'), 'nena');
    await vi.waitFor(() =>
      expect(urls(fetchMock, '/api/sales/history').at(-1)).toBe(
        '/api/sales/history?from=2026-12-14&to=2026-12-17&search=nena&method=credit&status=completed&offset=0',
      ),
    );

    await userEvent.click(await screen.findByRole('button', { name: /#0012/ }));
    expect(screen.getByText('Note: pay on Friday')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Void sale' }));
    await userEvent.type(screen.getByLabelText('Reason for voiding'), 'wrong item');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm void' }));

    expect(
      await screen.findByText('Sale #0012 (₱210.00) was voided. Its items are back in stock.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Voided', { selector: 'span' })).toBeInTheDocument();
  });

  it('loads more sales', async () => {
    const fetchMock = mockApi({
      'GET /sales/history': (path) =>
        respond(200, {
          data: path.includes('offset=1')
            ? { sales: [sale({ id: 's11', number: 11 })], total: 2, hasMore: false }
            : { sales: [sale()], total: 2, hasMore: true },
        }),
    });
    renderAt(`${PERIOD}&tab=history`);

    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByText('#0011')).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 2 sales, newest first')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(urls(fetchMock, '/api/sales/history').at(-1)).toContain('offset=1');
  });
});
