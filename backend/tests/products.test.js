import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const model = vi.hoisted(() => ({
  listProducts: vi.fn(),
  getProduct: vi.fn(),
  listCategories: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  setArchived: vi.fn(),
}));
const auth = vi.hoisted(() => ({ loggedIn: true }));

vi.mock('../src/models/productModel.js', () => model);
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
const { toProductDto } = await import('../src/services/productService.js');

const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const VARIANT_ID = '22222222-2222-4222-8222-222222222222';

function row(overrides = {}) {
  return {
    id: PRODUCT_ID,
    name: 'Coca-Cola',
    unit: 'bottle',
    has_variants: true,
    archived_at: null,
    updated_at: '2026-12-17T00:00:00Z',
    category: { id: 'c1', name: 'Drinks' },
    variants: [
      {
        id: 'v2',
        name: '1L',
        price_cents: 4500,
        cost_cents: 3800,
        stock_quantity: 12,
        low_stock_threshold: 3,
        sort_order: 2,
      },
      {
        id: 'v1',
        name: '250ml',
        price_cents: 1500,
        cost_cents: 1200,
        stock_quantity: 30,
        low_stock_threshold: 6,
        sort_order: 1,
      },
    ],
    ...overrides,
  };
}

const simpleInput = {
  name: ' Pancit Canton ',
  unit: 'pack',
  categoryName: 'Noodles',
  hasVariants: false,
  variants: [{ priceCents: 1800, costCents: 1450, openingStock: 48, lowStockThreshold: 10 }],
};

describe('products API', () => {
  let app;

  beforeEach(() => {
    vi.resetAllMocks();
    auth.loggedIn = true;
    app = createApp();
  });

  it('requires login', async () => {
    auth.loggedIn = false;
    expect((await request(app).get('/api/products')).status).toBe(401);
  });

  it('lists products with filters and computed stock', async () => {
    model.listProducts.mockResolvedValue([row()]);

    const res = await request(app)
      .get('/api/products')
      .query({ search: 'coke', categoryId: '33333333-3333-4333-8333-333333333333' });

    expect(res.status).toBe(200);
    expect(model.listProducts).toHaveBeenCalledWith({
      search: 'coke',
      categoryId: '33333333-3333-4333-8333-333333333333',
      archived: 'exclude',
    });
    const [product] = res.body.data.products;
    expect(product.totalStock).toBe(42);
    expect(product.variants.map((v) => v.name)).toEqual(['250ml', '1L']);
    expect(product.stockStatus).toBe('ok');
  });

  it('rejects an invalid archived filter', async () => {
    const res = await request(app).get('/api/products').query({ archived: 'everything' });
    expect(res.status).toBe(400);
  });

  it('creates a simple product and sends centavos to the database', async () => {
    model.createProduct.mockResolvedValue(row({ name: 'Pancit Canton', has_variants: false }));

    const res = await request(app).post('/api/products').send(simpleInput);

    expect(res.status).toBe(201);
    expect(res.body.data.product.name).toBe('Pancit Canton');
    expect(model.getProduct).not.toHaveBeenCalled();
    expect(model.createProduct).toHaveBeenCalledWith({
      p_name: 'Pancit Canton',
      p_category_id: null,
      p_category_name: 'Noodles',
      p_unit: 'pack',
      p_has_variants: false,
      p_variants: [
        {
          id: null,
          name: null,
          price_cents: 1800,
          cost_cents: 1450,
          opening_stock: 48,
          low_stock_threshold: 10,
        },
      ],
      p_user_id: 'admin-1',
    });
  });

  it.each([
    ['a missing name', { ...simpleInput, name: '  ' }],
    ['a negative price', { ...simpleInput, variants: [{ priceCents: -1 }] }],
    ['a fractional price', { ...simpleInput, variants: [{ priceCents: 12.5 }] }],
    [
      'two prices without sizes',
      { ...simpleInput, variants: [{ priceCents: 1 }, { priceCents: 2 }] },
    ],
    [
      'sizes without names',
      { ...simpleInput, hasVariants: true, variants: [{ name: '', priceCents: 1 }] },
    ],
    [
      'duplicate size names',
      {
        ...simpleInput,
        hasVariants: true,
        variants: [
          { name: '1L', priceCents: 1 },
          { name: '1l', priceCents: 2 },
        ],
      },
    ],
  ])('rejects %s', async (_label, body) => {
    const res = await request(app).post('/api/products').send(body);
    expect(res.status).toBe(400);
    expect(model.createProduct).not.toHaveBeenCalled();
  });

  it('updates a product', async () => {
    model.updateProduct.mockResolvedValue(row());

    const res = await request(app)
      .put(`/api/products/${PRODUCT_ID}`)
      .send({
        name: 'Coca-Cola',
        unit: 'bottle',
        categoryId: '33333333-3333-4333-8333-333333333333',
        categoryName: 'ignored when an id is given',
        hasVariants: true,
        variants: [{ id: VARIANT_ID, name: '250ml', priceCents: 1600 }],
      });

    expect(res.status).toBe(200);
    expect(res.body.data.product.id).toBe(PRODUCT_ID);
    expect(model.getProduct).not.toHaveBeenCalled();
    expect(model.updateProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        p_product_id: PRODUCT_ID,
        p_category_id: '33333333-3333-4333-8333-333333333333',
        p_category_name: null,
        p_variants: [expect.objectContaining({ id: VARIANT_ID, name: '250ml', price_cents: 1600 })],
      }),
    );
  });

  it('returns 400 for a malformed product id', async () => {
    expect((await request(app).get('/api/products/not-a-uuid')).status).toBe(400);
  });

  it('archives and restores', async () => {
    model.setArchived.mockResolvedValue(row({ archived_at: '2026-12-17T01:00:00Z' }));

    const res = await request(app).post(`/api/products/${PRODUCT_ID}/archive`);
    expect(res.status).toBe(200);
    expect(res.body.data.product.archived).toBe(true);
    expect(model.setArchived).toHaveBeenCalledWith(PRODUCT_ID, true);

    await request(app).post(`/api/products/${PRODUCT_ID}/restore`);
    expect(model.setArchived).toHaveBeenLastCalledWith(PRODUCT_ID, false);
  });

  it('returns 404 when archiving a missing product', async () => {
    model.setArchived.mockResolvedValue(null);
    expect((await request(app).post(`/api/products/${PRODUCT_ID}/archive`)).status).toBe(404);
  });

  it('passes database errors through as friendly messages', async () => {
    model.createProduct.mockRejectedValue(
      mapDbError({
        code: '23505',
        message: 'duplicate key value violates unique constraint "products_active_name_key"',
      }),
    );

    const res = await request(app).post('/api/products').send(simpleInput);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('A product with this name already exists.');
  });

  it('lists categories', async () => {
    model.listCategories.mockResolvedValue([{ id: 'c1', name: 'Drinks' }]);
    const res = await request(app).get('/api/categories');
    expect(res.body.data.categories).toEqual([{ id: 'c1', name: 'Drinks' }]);
  });
});

describe('stock status', () => {
  const variant = (stock, threshold) => ({
    id: 'v',
    name: null,
    price_cents: 100,
    cost_cents: null,
    stock_quantity: stock,
    low_stock_threshold: threshold,
    sort_order: 1,
  });

  it.each([
    [[variant(20, 5)], 'ok'],
    [[variant(5, 5)], 'low'],
    [[variant(0, 5)], 'out'],
    [[variant(20, 5), variant(0, 5)], 'low'],
    [[variant(0, 0), variant(0, 3)], 'out'],
  ])('%#: is %s', (variants, expected) => {
    expect(toProductDto(row({ variants })).stockStatus).toBe(expected);
  });
});

describe('mapDbError', () => {
  it.each([
    [{ code: '23505', message: 'violates "product_variants_name_key"' }, 400],
    [{ code: '23503', message: 'fk' }, 409],
    [{ code: '22023', message: 'Every size needs a name.' }, 400],
    [{ code: 'P0002', message: 'Product not found.' }, 404],
    [{ code: '', message: 'TypeError: fetch failed' }, 503],
  ])('maps %o to %i', (error, status) => {
    expect(mapDbError(error).status).toBe(status);
  });
});
