import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import AuthProvider from '../context/AuthProvider.jsx';

// 60 days ending Dec 17 (a Thursday); revenue grows by ₱1 a day.
const DAYS = Array.from({ length: 60 }, (_, index) => ({
  day: new Date(Date.UTC(2026, 9, 19) + index * 86400000).toISOString().slice(0, 10),
  saleCount: 1,
  revenueCents: (index + 1) * 100,
}));

const DASHBOARD = {
  now: '2026-12-17T07:42:00Z',
  today: '2026-12-17',
  periods: {
    today: { saleCount: 14, revenueCents: 184500, profitCents: 40200 },
    yesterdaySoFar: { saleCount: 11, revenueCents: 164700, profitCents: 41900 },
  },
  stock: { valueCents: 1824000, itemsInStock: 212, missingCostCount: 0 },
  days: DAYS,
  stockAlerts: {
    total: 8,
    items: [
      {
        variantId: 'v1',
        productName: 'Bear Brand',
        variantName: null,
        stockQuantity: 0,
        status: 'out',
      },
      {
        variantId: 'v2',
        productName: 'T-shirt',
        variantName: 'Large',
        stockQuantity: 2,
        status: 'low',
      },
    ],
  },
  latestDeliveries: [
    { id: 'd1', receivedOn: '2026-12-15', supplierName: 'Coke Dist', totalCents: 128000 },
  ],
  topSellers: [
    {
      variantId: 'v3',
      productName: 'Pancit Canton',
      variantName: null,
      quantity: 62,
      revenueCents: 155000,
    },
  ],
  recentSales: [
    {
      id: 's48',
      number: 48,
      status: 'completed',
      paymentMethod: 'credit',
      paymentProvider: null,
      totalCents: 21000,
      createdAt: '2026-12-17T06:10:00Z',
      customerName: 'Aling Nena',
    },
    {
      id: 's47',
      number: 47,
      status: 'voided',
      paymentMethod: 'cash',
      paymentProvider: null,
      totalCents: 9500,
      createdAt: '2026-12-16T10:30:00Z',
      customerName: null,
    },
  ],
  busiestHours: [
    { hour: 9, saleCount: 10, revenueCents: 300000 },
    { hour: 17, saleCount: 40, revenueCents: 1230000 },
  ],
};

const respond = (status, body) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );

function mockApi(dashboard = () => respond(200, { data: DASHBOARD })) {
  const fetchMock = vi.fn((url) => {
    const path = url.replace('/api', '').split('?')[0];
    if (path === '/auth/me')
      return respond(200, { data: { user: { id: 'u1', email: 'owner@ruby.test' } } });
    if (path === '/dashboard') return dashboard();
    return respond(404, { error: { message: `not mocked: ${path}` } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Dashboard', () => {
  it('shows today against yesterday and the stock value', async () => {
    mockApi();
    renderDashboard();

    expect(await screen.findByRole('heading', { name: 'Magandang hapon!' })).toBeInTheDocument();
    expect(
      screen.getByText(/Thursday, Dec 17, 2026 · compared with yesterday until 3:42/),
    ).toBeInTheDocument();
    expect(screen.getByText('₱1,845.00')).toBeInTheDocument();
    expect(screen.getByText(/3 more vs yesterday/)).toBeInTheDocument();
    expect(screen.getByText(/12% vs yesterday/)).toBeInTheDocument();
    expect(screen.getByText(/4% vs yesterday/)).toHaveTextContent('Down');
    expect(screen.getByText('₱18,240.00')).toBeInTheDocument();
    expect(screen.getByText('212 items in stock')).toBeInTheDocument();
    expect(screen.queryByText(/Backend status/)).not.toBeInTheDocument();
  });

  it('switches the revenue trend between 7 and 30 days', async () => {
    mockApi();
    renderDashboard();

    const trend = (await screen.findByRole('heading', { name: 'Revenue trend' })).closest(
      'section',
    );
    // Last 7 days: ₱54..₱60 = ₱399; the 7 before: ₱47..₱53 = ₱350.
    expect(within(trend).getByText('₱399.00')).toBeInTheDocument();
    expect(within(trend).getByText(/14% vs previous 7 days \(₱350.00\)/)).toBeInTheDocument();
    expect(
      within(trend)
        .getAllByRole('listitem')
        .filter((item) => item.title),
    ).toHaveLength(7);

    await userEvent.click(within(trend).getByRole('button', { name: '30 days' }));
    // Last 30 days: ₱31..₱60 = ₱1,365; the 30 before: ₱1..₱30 = ₱465.
    expect(within(trend).getByText('₱1,365.00')).toBeInTheDocument();
    expect(
      within(trend)
        .getAllByRole('listitem')
        .filter((item) => item.title),
    ).toHaveLength(5);
    expect(within(trend).getByRole('button', { name: '30 days' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('lists stock alerts, top sellers, recent sales and the busiest hour', async () => {
    mockApi();
    renderDashboard();

    const stock = (await screen.findByRole('heading', { name: 'Stock alerts' })).closest('section');
    expect(within(stock).getByText('Bear Brand')).toBeInTheDocument();
    expect(within(stock).getByText('Out of stock')).toBeInTheDocument();
    expect(within(stock).getByText('Low · 2')).toBeInTheDocument();
    expect(within(stock).getByText('+6 more in Inventory')).toBeInTheDocument();
    expect(within(stock).getByText('Dec 15 · Coke Dist')).toBeInTheDocument();
    expect(within(stock).getByRole('link', { name: /View inventory/ })).toHaveAttribute(
      'href',
      '/inventory',
    );

    expect(screen.getByText('62 sold')).toBeInTheDocument();

    const recent = screen.getByRole('heading', { name: 'Recent sales' }).closest('section');
    expect(within(recent).getByText('#0048 · 2:10 PM · Credit · Aling Nena')).toBeInTheDocument();
    expect(within(recent).getByText('#0047 · Yesterday 6:30 PM · Cash')).toBeInTheDocument();
    expect(within(recent).getByText('Voided')).toBeInTheDocument();
    expect(within(recent).queryByText('₱95.00')).not.toBeInTheDocument();

    const hours = screen.getByRole('heading', { name: /Busiest hours/ }).closest('section');
    expect(within(hours).getByText('5–6 PM')).toBeInTheDocument();
    expect(within(hours).getByText(/avg ₱410 a day/)).toBeInTheDocument();
  });

  it('shows a skeleton while loading and lets you retry after an error', async () => {
    let fail = true;
    mockApi(() =>
      fail
        ? respond(500, { error: { message: 'Server is down' } })
        : respond(200, { data: DASHBOARD }),
    );
    renderDashboard();

    expect(await screen.findByText('Loading the dashboard…')).toBeInTheDocument();
    expect(
      await screen.findByText(/Couldn't load the dashboard: Server is down/),
    ).toBeInTheDocument();

    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Magandang hapon!' })).toBeInTheDocument();
  });
});
