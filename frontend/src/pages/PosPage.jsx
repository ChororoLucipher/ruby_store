import { useCallback, useEffect, useState } from 'react';
import CartPanel from '../components/pos/CartPanel.jsx';
import CheckoutDialog from '../components/pos/CheckoutDialog.jsx';
import ProductTile from '../components/pos/ProductTile.jsx';
import TodaySales from '../components/pos/TodaySales.jsx';
import VariantPicker from '../components/pos/VariantPicker.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { SearchIcon } from '../components/ui/icons.jsx';
import useCart from '../hooks/useCart.js';
import useDebouncedValue from '../hooks/useDebouncedValue.js';
import useProducts from '../hooks/useProducts.js';
import useSales from '../hooks/useSales.js';
import * as productService from '../services/productService.js';
import { cartCount, cartTotal, toCartItem } from '../utils/cart.js';
import { formatCents } from '../utils/money.js';

export default function PosPage() {
  const [searchInput, setSearchInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(null); // product whose size is being chosen
  const [checkingOut, setCheckingOut] = useState(false);
  const [cartOpen, setCartOpen] = useState(false); // full-screen cart on phones
  const [notice, setNotice] = useState(null);

  const search = useDebouncedValue(searchInput.trim());
  const { products, categories, status, error, reload } = useProducts({
    search,
    categoryId,
    showArchived: false,
  });
  const sales = useSales();
  const cart = useCart();

  const total = cartTotal(cart.lines);
  const count = cartCount(cart.lines);
  const inCart = useCallback(
    (product) =>
      cart.lines
        .filter((line) => product.variants.some((variant) => variant.id === line.variantId))
        .reduce((sum, line) => sum + line.quantity, 0),
    [cart.lines],
  );

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  function selectProduct(product) {
    if (product.hasVariants) {
      setPicking(product);
      return;
    }
    cart.add(toCartItem(product, product.variants[0]));
  }

  function pickVariant(product, variant) {
    cart.add(toCartItem(product, variant));
    setPicking(null);
  }

  function handleSold(sale) {
    cart.clear();
    setNote('');
    setCheckingOut(false);
    setCartOpen(false);
    const change =
      sale.paymentMethod === 'cash' ? ` Change: ${formatCents(sale.changeCents)}.` : '';
    setNotice(`Sale #${sale.number} recorded: ${formatCents(sale.totalCents)}.${change}`);
    reload();
    sales.reload();
  }

  // Prices or stock changed under the cart: reload everything and fix the lines.
  async function handleConflict() {
    reload();
    try {
      cart.refresh(await productService.listProducts());
    } catch {
      // The sale error already on screen explains what happened.
    }
  }

  function handleVoided(sale) {
    setNotice(`Sale #${sale.number} voided. The items are back in stock.`);
    reload();
    sales.reload();
  }

  const cartPanel = (onClose) => (
    <CartPanel
      lines={cart.lines}
      totalCents={total}
      note={note}
      onNoteChange={setNote}
      onChange={cart.change}
      onRemove={cart.remove}
      onClear={cart.clear}
      onCharge={() => setCheckingOut(true)}
      onClose={onClose}
    />
  );

  return (
    <section className="mx-auto max-w-7xl pb-20 lg:pb-0">
      <h1 className="mb-5 font-display text-3xl text-ruby-800">POS</h1>

      <div aria-live="polite" className="mb-4 empty:hidden">
        {notice && <Alert type="success">{notice}</Alert>}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <div className="mb-3 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="pos-search" className="sr-only">
                Search products
              </label>
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-500" />
              <input
                id="pos-search"
                type="search"
                placeholder="Search products"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="h-11 w-full rounded-xl border border-sand bg-white pr-3 pl-10 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
              />
            </div>
          </div>

          <div role="group" aria-label="Category" className="mb-4 flex flex-wrap gap-2">
            {[{ id: '', name: 'All' }, ...categories].map((category) => (
              <button
                key={category.id || 'all'}
                type="button"
                aria-pressed={categoryId === category.id}
                onClick={() => setCategoryId(category.id)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  categoryId === category.id
                    ? 'border-ruby-700 bg-ruby-700 text-white'
                    : 'border-sand bg-white text-cocoa hover:border-ruby-600'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>

          {status === 'loading' && (
            <p role="status" className="py-16 text-center text-gray-600">
              Loading products…
            </p>
          )}
          {status === 'error' && (
            <div className="space-y-3">
              <Alert>Couldn't load products: {error.message}</Alert>
              <Button variant="outline" onClick={reload} fullWidth={false}>
                Try again
              </Button>
            </div>
          )}
          {status === 'ready' && products.length === 0 && (
            <p className="rounded-2xl border border-dashed border-sand bg-white px-6 py-14 text-center text-gray-700">
              {search || categoryId
                ? 'No products match your search.'
                : 'No products yet. Add some on the Products page.'}
            </p>
          )}
          {status === 'ready' && products.length > 0 && (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
              {products.map((product) => (
                <li key={product.id}>
                  <ProductTile
                    product={product}
                    inCart={inCart(product)}
                    onSelect={selectProduct}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-6 h-[calc(100vh-6rem)] overflow-hidden rounded-2xl border-2 border-ruby-700">
            {cartPanel(null)}
          </div>
        </aside>
      </div>

      <TodaySales
        data={sales.data}
        status={sales.status}
        error={sales.error}
        onRetry={sales.reload}
        onVoided={handleVoided}
      />

      <div className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex w-full items-center justify-between bg-ruby-700 px-5 py-4 text-white"
        >
          <span>
            {count} {count === 1 ? 'item' : 'items'}
          </span>
          <span className="font-semibold">View cart · {formatCents(total)}</span>
        </button>
      </div>

      {cartOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">{cartPanel(() => setCartOpen(false))}</div>
      )}

      {picking && (
        <VariantPicker product={picking} onPick={pickVariant} onClose={() => setPicking(null)} />
      )}

      {checkingOut && (
        <CheckoutDialog
          lines={cart.lines}
          totalCents={total}
          note={note}
          onClose={() => setCheckingOut(false)}
          onDone={handleSold}
          onConflict={handleConflict}
        />
      )}
    </section>
  );
}
