import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import AuthProvider from '../context/AuthProvider.jsx';

const COKE = {
  variantId: 'v1',
  productId: 'p1',
  name: 'Coca-Cola 250ml',
  unit: 'bottle',
  category: { id: 'c1', name: 'Drinks' },
  stockQuantity: 30,
  lowStockThreshold: 6,
  costCents: 1200,
  priceCents: 1500,
  valueCents: 36000,
  stockStatus: 'ok',
  lastStockIn: { date: '2026-12-15', supplierName: 'Coke Dist' },
};
const CANTON = {
  ...COKE,
  variantId: 'v2',
  productId: 'p2',
  name: 'Pancit Canton',
  unit: 'pack',
  category: { id: 'c2', name: 'Noodles' },
  stockQuantity: 4,
  lowStockThreshold: 10,
  costCents: null,
  valueCents: null,
  stockStatus: 'low',
  lastStockIn: null,
};
const SUMMARY = { itemCount: 2, valueCents: 36000, missingCostCount: 1, lowCount: 1, outCount: 0 };

const respond = (status, body) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

function mockApi(handlers = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    const path = url.replace('/api', '');
    const key = `${options.method ?? 'GET'} ${path.split('?')[0]}`;
    const all = {
      'GET /auth/me': () =>
        respond(200, { data: { user: { id: 'u1', email: 'owner@ruby.test' } } }),
      'GET /inventory': () => respond(200, { data: { items: [COKE, CANTON], summary: SUMMARY } }),
      'GET /categories': () =>
        respond(200, { data: { categories: [{ id: 'c1', name: 'Drinks' }] } }),
      'GET /suppliers': () =>
        respond(200, { data: { suppliers: [{ id: 's1', name: 'Coke Dist' }] } }),
      'GET /inventory/movements': () =>
        respond(200, {
          data: {
            movements: [
              {
                id: 'm2',
                variantId: 'v1',
                name: 'Coca-Cola 250ml',
                unit: 'bottle',
                type: 'sale',
                quantity: -2,
                stockAfter: 28,
                createdAt: '2026-12-17T07:42:00Z',
                saleNumber: 12,
                supplierName: null,
                note: 'Sale #12',
              },
              {
                id: 'm1',
                variantId: 'v1',
                name: 'Coca-Cola 250ml',
                unit: 'bottle',
                type: 'stock_in',
                quantity: 24,
                stockAfter: 30,
                createdAt: '2026-12-15T01:00:00Z',
                saleNumber: null,
                supplierName: 'Coke Dist',
                note: null,
              },
            ],
          },
        }),
      'GET /deliveries': () =>
        respond(200, {
          data: {
            from: '2026-11-18',
            to: '2026-12-17',
            deliveries: [
              {
                id: 'd1',
                receivedOn: '2026-12-15',
                reference: 'INV-1',
                note: null,
                totalCents: 28800,
                supplier: { id: 's1', name: 'Coke Dist' },
                itemCount: 24,
                items: [
                  {
                    id: 'i1',
                    variantId: 'v1',
                    name: 'Coca-Cola 250ml',
                    unit: 'bottle',
                    quantity: 24,
                    unitCostCents: 1200,
                    lineTotalCents: 28800,
                  },
                ],
              },
            ],
          },
        }),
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

function renderAt(path = '/inventory') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Inventory page', () => {
  it('shows totals and the stock table', async () => {
    mockApi();
    renderAt();

    const table = await screen.findByRole('table');
    expect(screen.getByText('₱360.00', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('1 in-stock item has no cost yet')).toBeInTheDocument();
    expect(within(table).getByText('Dec 15 · Coke Dist')).toBeInTheDocument();
    expect(within(table).getByText('Low · 4')).toBeInTheDocument();
  });

  it('filters stock on screen, loading the stock list once', async () => {
    const fetchMock = mockApi();
    renderAt();
    const table = within(await screen.findByRole('table'));

    await userEvent.click(screen.getByRole('button', { name: 'Low' }));
    expect(table.getByText('Pancit Canton')).toBeInTheDocument();
    expect(table.queryByText('Coca-Cola 250ml')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    await userEvent.type(screen.getByLabelText('Search stock'), 'coca');
    expect(table.getByText('Coca-Cola 250ml')).toBeInTheDocument();
    expect(table.queryByText('Pancit Canton')).not.toBeInTheDocument();

    const inventoryLoads = fetchMock.mock.calls.filter(([url]) => url === '/api/inventory');
    expect(inventoryLoads).toHaveLength(1);
  });

  it("opens an item's history from the stock list", async () => {
    const fetchMock = mockApi();
    renderAt();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'History of Coca-Cola 250ml' }));

    const table = within(await screen.findByRole('table'));
    expect(table.getByText('Sale #0012')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
    expect(
      fetchMock.mock.calls.some(([url]) => url === '/api/inventory/movements?variantId=v1'),
    ).toBe(true);
    expect(table.getByText('−2')).toBeInTheDocument();
    expect(table.getByText('+24')).toBeInTheDocument();
  });

  it('lists deliveries and expands one', async () => {
    mockApi();
    renderAt('/inventory?tab=deliveries');

    const row = await screen.findByRole('button', { name: /Dec 15 · Coke Dist/ });
    expect(screen.getByText(/last 30 days/)).toBeInTheDocument();
    await userEvent.click(row);
    expect(screen.getByText('24 × Coca-Cola 250ml @ ₱12.00')).toBeInTheDocument();
  });

  it('records a delivery', async () => {
    let posted;
    const fetchMock = mockApi({
      'POST /deliveries': (_path, options) => {
        posted = JSON.parse(options.body);
        return respond(201, {
          data: {
            delivery: {
              id: 'd2',
              supplier: { id: 's2', name: 'Puregold' },
              itemCount: 12,
              totalCents: 18000,
              items: [],
            },
          },
        });
      },
    });
    renderAt();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'Record delivery' }));
    const panel = within(screen.getByRole('dialog', { name: 'Record delivery' }));
    await userEvent.type(panel.getByLabelText('Supplier'), 'Puregold');
    await userEvent.type(await panel.findByPlaceholderText('Search product or size'), 'canton');
    await userEvent.click(panel.getByRole('button', { name: /Pancit Canton/ }));

    await userEvent.type(panel.getByLabelText('Pancit Canton quantity'), '12');
    await userEvent.type(panel.getByLabelText('Pancit Canton unit cost'), '15');
    expect(panel.getByText('now 4 → 16 pack')).toBeInTheDocument();
    expect(panel.getAllByText('₱180.00').length).toBeGreaterThan(0);

    await userEvent.click(panel.getByRole('button', { name: 'Save delivery' }));

    expect(
      await screen.findByText('Delivery from Puregold saved: 12 items, ₱180.00.'),
    ).toBeInTheDocument();
    expect(posted).toMatchObject({
      supplierName: 'Puregold',
      reference: null,
      note: null,
      items: [{ variantId: 'v2', quantity: 12, unitCostCents: 1500 }],
    });
    expect(posted.receivedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Page load; the panel shows that list at once and refreshes it; reload after the save.
    await vi.waitFor(() =>
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/inventory')).toHaveLength(3),
    );
  });

  it('validates a delivery before saving', async () => {
    const fetchMock = mockApi();
    renderAt();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'Record delivery' }));
    const panel = within(screen.getByRole('dialog'));
    await userEvent.click(panel.getByRole('button', { name: 'Save delivery' }));

    expect(panel.getByText('Choose or type a supplier')).toBeInTheDocument();
    expect(panel.getByText('Add at least one item')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);
  });

  it('shows a load error with a retry', async () => {
    mockApi({ 'GET /inventory': () => respond(500, { error: { message: 'Boom' } }) });
    renderAt();
    expect(await screen.findByText(/Couldn't load stock/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
