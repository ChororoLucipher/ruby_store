import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import AuthProvider from '../context/AuthProvider.jsx';

const ADMIN = { id: 'u1', email: 'owner@ruby.test' };

const COKE = {
  id: 'p1',
  name: 'Coca-Cola',
  unit: 'bottle',
  hasVariants: true,
  archived: false,
  category: { id: 'c1', name: 'Drinks' },
  totalStock: 42,
  stockStatus: 'ok',
  variants: [
    {
      id: 'v1',
      name: '250ml',
      priceCents: 1500,
      costCents: 1200,
      stockQuantity: 30,
      lowStockThreshold: 6,
      stockStatus: 'ok',
    },
    {
      id: 'v2',
      name: '1L',
      priceCents: 6500,
      costCents: 5000,
      stockQuantity: 12,
      lowStockThreshold: 3,
      stockStatus: 'ok',
    },
  ],
};

const CANTON = {
  id: 'p2',
  name: 'Pancit Canton',
  unit: 'pack',
  hasVariants: false,
  archived: false,
  category: { id: 'c2', name: 'Noodles' },
  totalStock: 4,
  stockStatus: 'low',
  variants: [
    {
      id: 'v3',
      name: null,
      priceCents: 1800,
      costCents: 1450,
      stockQuantity: 4,
      lowStockThreshold: 10,
      stockStatus: 'low',
    },
  ],
};

function respond(status, body) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

function mockApi(handlers) {
  const fetchMock = vi.fn((url, options = {}) => {
    const path = url.replace('/api', '');
    const key = `${options.method ?? 'GET'} ${path.split('?')[0]}`;
    const handler = handlers[key];
    if (!handler) return respond(404, { error: { message: `not mocked: ${key}` } });
    return handler(path, options);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderProducts() {
  return render(
    <MemoryRouter initialEntries={['/products']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const baseHandlers = (products = [COKE, CANTON]) => ({
  'GET /auth/me': () => respond(200, { data: { user: ADMIN } }),
  'GET /products': () => respond(200, { data: { products } }),
  'GET /categories': () =>
    respond(200, {
      data: {
        categories: [
          { id: 'c1', name: 'Drinks' },
          { id: 'c2', name: 'Noodles' },
        ],
      },
    }),
});

afterEach(() => vi.unstubAllGlobals());

describe('Products page', () => {
  it('lists products with prices, ranges and stock badges', async () => {
    mockApi(baseHandlers());
    renderProducts();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Coca-Cola')).toBeInTheDocument();
    expect(within(table).getByText('₱15.00 – ₱65.00')).toBeInTheDocument();
    expect(within(table).getByText('2 sizes · bottle')).toBeInTheDocument();
    expect(within(table).getByText('Low · 4')).toBeInTheDocument();
  });

  it('shows a skeleton while products load', async () => {
    let finish;
    mockApi({
      ...baseHandlers(),
      'GET /products': () =>
        new Promise((resolve) => {
          finish = () => resolve(respond(200, { data: { products: [COKE] } }));
        }),
    });
    renderProducts();

    const label = await screen.findByText('Loading products…');
    expect(label.closest('[role="status"]')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    finish();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByText('Loading products…')).not.toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    mockApi(baseHandlers([]));
    renderProducts();
    expect(await screen.findByText('Add your first product')).toBeInTheDocument();
  });

  it('searches and filters on screen without asking the server again', async () => {
    const OLD_COKE = { ...COKE, id: 'p9', name: 'Coca-Cola Zero', archived: true };
    const fetchMock = mockApi(baseHandlers([COKE, CANTON, OLD_COKE]));
    renderProducts();
    const table = within(await screen.findByRole('table'));
    expect(table.queryByText('Coca-Cola Zero')).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Search products'), 'coca');
    expect(table.getByText('Coca-Cola')).toBeInTheDocument();
    expect(table.queryByText('Pancit Canton')).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Show archived'));
    expect(table.getByText('Coca-Cola Zero')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Category'), 'c2');
    expect(screen.getByText('No products match your search.')).toBeInTheDocument();

    const productLoads = fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/products'));
    expect(productLoads.map(([url]) => url)).toEqual(['/api/products?archived=include']);
  });

  it('adds a product with sizes and opening stock', async () => {
    let posted;
    const fetchMock = mockApi({
      ...baseHandlers(),
      'POST /products': (_path, options) => {
        posted = JSON.parse(options.body);
        return respond(201, { data: { product: COKE } });
      },
    });
    renderProducts();
    await screen.findByRole('table');

    await userEvent.click(screen.getAllByRole('button', { name: 'Add product' })[0]);
    const dialog = screen.getByRole('dialog', { name: 'Add product' });
    const panel = within(dialog);

    await userEvent.type(panel.getByLabelText('Name'), 'Sprite');
    await userEvent.type(panel.getByLabelText('Category'), 'Softdrinks');
    await userEvent.clear(panel.getByLabelText('Unit'));
    await userEvent.type(panel.getByLabelText('Unit'), 'bottle');
    await userEvent.click(panel.getByRole('switch'));

    let sizeNames = panel.getAllByLabelText('Size name');
    await userEvent.type(sizeNames[0], '250ml');
    await userEvent.type(panel.getAllByLabelText('Selling price')[0], '15');
    await userEvent.type(panel.getAllByLabelText('Opening stock')[0], '24');

    await userEvent.click(panel.getByRole('button', { name: 'Add size' }));
    sizeNames = panel.getAllByLabelText('Size name');
    await userEvent.type(sizeNames[1], '1.5L');
    await userEvent.type(panel.getAllByLabelText('Selling price')[1], '65.50');
    await userEvent.type(panel.getAllByLabelText('Cost price')[1], '52');

    await userEvent.click(panel.getByRole('button', { name: 'Save product' }));

    expect(await screen.findByText('Product added.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(posted).toEqual({
      name: 'Sprite',
      unit: 'bottle',
      categoryId: null,
      categoryName: 'Softdrinks',
      hasVariants: true,
      variants: [
        {
          name: '250ml',
          priceCents: 1500,
          costCents: null,
          openingStock: 24,
          lowStockThreshold: 0,
        },
        { name: '1.5L', priceCents: 6550, costCents: 5200, openingStock: 0, lowStockThreshold: 0 },
      ],
    });
    const listCalls = fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/products?'));
    expect(listCalls.length).toBeGreaterThanOrEqual(2);
  });

  it('validates before saving', async () => {
    const fetchMock = mockApi(baseHandlers());
    renderProducts();
    await screen.findByRole('table');

    await userEvent.click(screen.getAllByRole('button', { name: 'Add product' })[0]);
    const panel = within(screen.getByRole('dialog'));
    await userEvent.click(panel.getByRole('button', { name: 'Save product' }));

    expect(panel.getByText('Enter a product name')).toBeInTheDocument();
    expect(panel.getByText('Enter a price, like 12.50')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);
  });

  it('edits a product: shows current stock read-only and saves changes', async () => {
    let put;
    mockApi({
      ...baseHandlers(),
      'PUT /products/p2': (_path, options) => {
        put = JSON.parse(options.body);
        return respond(200, { data: { product: CANTON } });
      },
    });
    renderProducts();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Pancit Canton' }));
    const panel = within(screen.getByRole('dialog', { name: 'Edit product' }));

    expect(panel.getByText('4 pack')).toBeInTheDocument();
    expect(panel.queryByLabelText('Opening stock')).not.toBeInTheDocument();
    expect(panel.getByLabelText('Selling price')).toHaveValue('18.00');

    await userEvent.clear(panel.getByLabelText('Selling price'));
    await userEvent.type(panel.getByLabelText('Selling price'), '19');
    await userEvent.click(panel.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Changes saved.')).toBeInTheDocument();
    expect(put.variants).toEqual([
      {
        id: 'v3',
        name: null,
        priceCents: 1900,
        costCents: 1450,
        openingStock: 0,
        lowStockThreshold: 10,
      },
    ]);
    expect(put.categoryId).toBe('c2');
  });

  it('archives a product', async () => {
    const archive = vi.fn(() => respond(200, { data: { product: { ...CANTON, archived: true } } }));
    mockApi({ ...baseHandlers(), 'POST /products/p2/archive': archive });
    renderProducts();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Pancit Canton' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Archive' }),
    );

    expect(await screen.findByText('Product archived.')).toBeInTheDocument();
    expect(archive).toHaveBeenCalled();
  });

  it('shows server errors in the panel', async () => {
    mockApi({
      ...baseHandlers(),
      'POST /products': () =>
        respond(409, { error: { message: 'A product with this name already exists.' } }),
    });
    renderProducts();
    await screen.findByRole('table');

    await userEvent.click(screen.getAllByRole('button', { name: 'Add product' })[0]);
    const panel = within(screen.getByRole('dialog'));
    await userEvent.type(panel.getByLabelText('Name'), 'Coca-Cola');
    await userEvent.type(panel.getByLabelText('Selling price'), '15');
    await userEvent.click(panel.getByRole('button', { name: 'Save product' }));

    expect(await panel.findByText('A product with this name already exists.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('does not turn sizes off while there are several', async () => {
    mockApi(baseHandlers());
    renderProducts();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Coca-Cola' }));
    const panel = within(screen.getByRole('dialog'));
    await userEvent.click(panel.getByRole('switch'));

    expect(panel.getByRole('switch')).toBeChecked();
    expect(
      panel.getByText('Remove the extra sizes first, then turn sizes off.'),
    ).toBeInTheDocument();
  });
});
