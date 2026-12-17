import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import AuthProvider from '../context/AuthProvider.jsx';

const v = (id, name, priceCents, stockQuantity, lowStockThreshold = 3) => ({
  id,
  name,
  priceCents,
  costCents: null,
  stockQuantity,
  lowStockThreshold,
  stockStatus: stockQuantity === 0 ? 'out' : stockQuantity <= lowStockThreshold ? 'low' : 'ok',
});

const COKE = {
  id: 'p1',
  name: 'Coca-Cola',
  unit: 'bottle',
  hasVariants: true,
  archived: false,
  category: { id: 'c1', name: 'Drinks' },
  totalStock: 12,
  stockStatus: 'ok',
  variants: [v('v1', '250ml', 1500, 10), v('v2', '1L', 4500, 2), v('v3', '2L', 7500, 0)],
};
const CANTON = {
  id: 'p2',
  name: 'Pancit Canton',
  unit: 'pack',
  hasVariants: false,
  archived: false,
  category: { id: 'c2', name: 'Noodles' },
  totalStock: 3,
  stockStatus: 'low',
  variants: [v('v4', null, 1800, 3)],
};
const KOPIKO = {
  id: 'p3',
  name: 'Kopiko',
  unit: 'sachet',
  hasVariants: false,
  archived: false,
  category: null,
  totalStock: 0,
  stockStatus: 'out',
  variants: [v('v5', null, 1000, 0)],
};

const respond = (status, body) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

const emptySales = {
  date: '2026-12-17',
  sales: [],
  summary: {
    count: 0,
    totalCents: 0,
    byMethod: { cash: 0, bank_ewallet: 0, credit: 0 },
    voidedCount: 0,
  },
};

function sale(overrides = {}) {
  return {
    id: 's1',
    number: 12,
    status: 'completed',
    paymentMethod: 'cash',
    paymentProvider: null,
    paymentReference: null,
    totalCents: 5400,
    amountTenderedCents: 10000,
    changeCents: 4600,
    note: null,
    createdAt: '2026-12-17T07:42:00Z',
    voidReason: null,
    customer: null,
    itemCount: 3,
    items: [
      {
        id: 'i1',
        productName: 'Pancit Canton',
        variantName: null,
        unit: 'pack',
        quantity: 3,
        unitPriceCents: 1800,
        lineTotalCents: 5400,
      },
    ],
    ...overrides,
  };
}

function mockApi(handlers = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    const path = url.replace('/api', '');
    const key = `${options.method ?? 'GET'} ${path.split('?')[0]}`;
    const handlers_ = {
      'GET /auth/me': () =>
        respond(200, { data: { user: { id: 'u1', email: 'owner@ruby.test' } } }),
      'GET /products': () => respond(200, { data: { products: [COKE, CANTON, KOPIKO] } }),
      'GET /categories': () =>
        respond(200, {
          data: {
            categories: [
              { id: 'c1', name: 'Drinks' },
              { id: 'c2', name: 'Noodles' },
            ],
          },
        }),
      'GET /sales': () => respond(200, { data: emptySales }),
      'GET /customers': () =>
        respond(200, {
          data: {
            customers: [{ id: 'cu1', name: 'Aling Nena', phone: null, balanceCents: 25000 }],
          },
        }),
      ...handlers,
    };
    const handler = handlers_[key];
    return handler
      ? handler(path, options)
      : respond(404, { error: { message: `not mocked: ${key}` } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPos() {
  return render(
    <MemoryRouter initialEntries={['/pos']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const cartPanel = () => within(screen.getByRole('region', { name: 'Current sale' }));

afterEach(() => vi.unstubAllGlobals());

describe('POS page', () => {
  it('shows product tiles with stock state and disables sold-out ones', async () => {
    mockApi();
    renderPos();

    expect(await screen.findByRole('button', { name: 'Add Pancit Canton' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Add Kopiko' })).toBeDisabled();
    expect(screen.getByText('Low · 3')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
  });

  it('adds products to the cart, asks for the size, and caps at stock', async () => {
    mockApi();
    renderPos();

    await userEvent.click(await screen.findByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add Pancit Canton' }));
    expect(cartPanel().getByLabelText('Pancit Canton quantity')).toHaveTextContent('2');

    await userEvent.click(screen.getByRole('button', { name: 'Add Coca-Cola' }));
    const picker = within(screen.getByRole('dialog', { name: 'Coca-Cola' }));
    expect(picker.getByRole('button', { name: /2L/ })).toBeDisabled();
    await userEvent.click(picker.getByRole('button', { name: /1L/ }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cartPanel().getByText('Coca-Cola 1L')).toBeInTheDocument();
    expect(cartPanel().getByText('₱81.00')).toBeInTheDocument();

    await userEvent.click(cartPanel().getByRole('button', { name: 'More Pancit Canton' }));
    expect(cartPanel().getByRole('button', { name: 'More Pancit Canton' })).toBeDisabled();

    await userEvent.click(cartPanel().getByRole('button', { name: 'Remove Coca-Cola 1L' }));
    expect(cartPanel().queryByText('Coca-Cola 1L')).not.toBeInTheDocument();
  });

  it('completes a cash sale and shows the change', async () => {
    let posted;
    mockApi({
      'POST /sales': (_path, options) => {
        posted = JSON.parse(options.body);
        return respond(201, { data: { sale: sale() } });
      },
    });
    renderPos();

    await userEvent.click(await screen.findByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.type(cartPanel().getByLabelText('Note (optional)'), 'for Nena');
    await userEvent.click(cartPanel().getByRole('button', { name: 'Charge ₱36.00' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Checkout' }));
    await userEvent.type(dialog.getByLabelText('Amount received'), '100');
    expect(dialog.getByText('₱64.00')).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Complete sale' }));

    expect(await screen.findByText(/Sale #12 recorded/)).toHaveTextContent('Change: ₱46.00');
    expect(posted).toEqual({
      items: [{ variantId: 'v4', quantity: 2 }],
      paymentMethod: 'cash',
      expectedTotalCents: 3600,
      note: 'for Nena',
      amountTenderedCents: 10000,
    });
    expect(cartPanel().getByText('Tap a product to add it to the sale.')).toBeInTheDocument();
  });

  it('will not complete a cash sale when the amount is short', async () => {
    const fetchMock = mockApi();
    renderPos();

    await userEvent.click(await screen.findByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.click(cartPanel().getByRole('button', { name: /Charge/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Amount received'), '10');
    await userEvent.click(dialog.getByRole('button', { name: 'Complete sale' }));

    expect(dialog.getByText('That is less than the total')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false);
  });

  it('records a credit sale for an existing customer and shows the balance change', async () => {
    let posted;
    mockApi({
      'POST /sales': (_path, options) => {
        posted = JSON.parse(options.body);
        return respond(201, {
          data: {
            sale: sale({ paymentMethod: 'credit', customer: { id: 'cu1', name: 'Aling Nena' } }),
          },
        });
      },
    });
    renderPos();

    await userEvent.click(await screen.findByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.click(cartPanel().getByRole('button', { name: /Charge/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('radio', { name: 'Credit' }));
    await userEvent.type(dialog.getByLabelText('Customer'), 'aling nena');

    expect(await dialog.findByText('₱250.00 → ₱268.00')).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Record on credit' }));

    expect(await screen.findByText(/Sale #12 recorded/)).toBeInTheDocument();
    expect(posted.paymentMethod).toBe('credit');
    expect(posted.customerId).toBe('cu1');
  });

  it('needs a reference for e-wallet payments', async () => {
    mockApi();
    renderPos();

    await userEvent.click(await screen.findByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.click(cartPanel().getByRole('button', { name: /Charge/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('radio', { name: 'Bank / e-wallet' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Complete sale' }));

    expect(dialog.getByText('Enter the reference number')).toBeInTheDocument();
  });

  it('shows the server error and keeps the cart when stock ran out', async () => {
    mockApi({
      'POST /sales': () =>
        respond(409, {
          error: { message: 'Only 1 left of Pancit Canton.', code: 'INSUFFICIENT_STOCK' },
        }),
    });
    renderPos();

    await userEvent.click(await screen.findByRole('button', { name: 'Add Pancit Canton' }));
    await userEvent.click(cartPanel().getByRole('button', { name: /Charge/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Amount received'), '100');
    await userEvent.click(dialog.getByRole('button', { name: 'Complete sale' }));

    expect(await dialog.findByText('Only 1 left of Pancit Canton.')).toBeInTheDocument();
    expect(cartPanel().getByText('Pancit Canton')).toBeInTheDocument();
  });

  it("lists today's sales and voids one with a reason", async () => {
    const voided = sale({ status: 'voided', voidReason: 'Wrong item' });
    let voidBody;
    mockApi({
      'GET /sales': () =>
        respond(200, {
          data: {
            ...emptySales,
            sales: [sale()],
            summary: {
              count: 1,
              totalCents: 5400,
              byMethod: { cash: 5400, bank_ewallet: 0, credit: 0 },
              voidedCount: 0,
            },
          },
        }),
      'POST /sales/s1/void': (_path, options) => {
        voidBody = JSON.parse(options.body);
        return respond(200, { data: { sale: voided } });
      },
    });
    renderPos();

    const row = await screen.findByRole('button', { name: /#0012/ });
    expect(screen.getByText('1 sale', { exact: false })).toBeInTheDocument();
    await userEvent.click(row);
    expect(screen.getByText('3 × Pancit Canton')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Void sale' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm void' }));
    expect(screen.getByText('Enter a reason for voiding this sale.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Reason for voiding'), 'Wrong item');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm void' }));

    expect(
      await screen.findByText('Sale #12 voided. The items are back in stock.'),
    ).toBeInTheDocument();
    expect(voidBody).toEqual({ reason: 'Wrong item' });
  });

  it("shows empty and error states for today's sales", async () => {
    mockApi();
    const { unmount } = renderPos();
    expect(await screen.findByText('No sales yet today.')).toBeInTheDocument();
    unmount();

    mockApi({ 'GET /sales': () => respond(500, { error: { message: 'Boom' } }) });
    renderPos();
    expect(await screen.findByText(/Couldn't load today's sales/)).toBeInTheDocument();
  });
});
