import { useCallback, useEffect, useState } from 'react';
import ProductPanel from '../components/products/ProductPanel.jsx';
import StockBadge from '../components/products/StockBadge.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { BoxIcon, EditIcon, PlusIcon, SearchIcon } from '../components/ui/icons.jsx';
import useDebouncedValue from '../hooks/useDebouncedValue.js';
import useProducts from '../hooks/useProducts.js';
import { formatPriceRange } from '../utils/money.js';

function variantSummary(product) {
  if (!product.hasVariants) return product.unit;
  const count = product.variants.length;
  return `${count} ${count === 1 ? 'size' : 'sizes'} · ${product.unit}`;
}

function ArchivedTag() {
  return (
    <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
      Archived
    </span>
  );
}

export default function ProductsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [panel, setPanel] = useState(null); // null | { product: null | Product }
  const [notice, setNotice] = useState(null);

  const search = useDebouncedValue(searchInput.trim());
  const { products, categories, status, error, reload } = useProducts({
    search,
    categoryId,
    showArchived,
  });
  const hasFilters = Boolean(search || categoryId);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const closePanel = useCallback(() => setPanel(null), []);

  const handleSaved = useCallback(
    (_product, message) => {
      setPanel(null);
      setNotice(message);
      reload();
    },
    [reload],
  );

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-ruby-800">Products</h1>
        <Button onClick={() => setPanel({ product: null })} fullWidth={false}>
          <PlusIcon className="size-5" />
          Add product
        </Button>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="product-search" className="sr-only">
            Search products
          </label>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-500" />
          <input
            id="product-search"
            type="search"
            placeholder="Search products"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="h-11 w-full rounded-xl border border-sand bg-white pr-3 pl-10 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
          />
        </div>
        <div className="flex gap-3">
          <label htmlFor="category-filter" className="sr-only">
            Category
          </label>
          <select
            id="category-filter"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none sm:w-48 sm:flex-none"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <label className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white px-3 text-sm select-none">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
              className="size-4 accent-ruby-700"
            />
            Show archived
          </label>
        </div>
      </div>

      <div aria-live="polite" className="mb-4 empty:hidden">
        {notice && <Alert type="success">{notice}</Alert>}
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
        <div className="rounded-2xl border border-dashed border-sand bg-white px-6 py-14 text-center">
          <BoxIcon className="mx-auto mb-3 size-10 text-gold-500" />
          {hasFilters || showArchived ? (
            <p className="text-gray-700">No products match your search.</p>
          ) : (
            <>
              <p className="mb-1 text-lg font-semibold text-gray-900">Add your first product</p>
              <p className="mb-5 text-sm text-gray-600">
                Products you add here can be sold and restocked later.
              </p>
              <Button onClick={() => setPanel({ product: null })} fullWidth={false}>
                <PlusIcon className="size-5" />
                Add product
              </Button>
            </>
          )}
        </div>
      )}

      {status === 'ready' && products.length > 0 && (
        <>
          {/* Desktop / tablet table */}
          <div className="hidden overflow-hidden rounded-2xl border border-sand bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-cocoa">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Stock
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className={product.archived ? 'text-gray-500' : 'text-gray-900'}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium">
                        {product.name}
                        {product.archived && <ArchivedTag />}
                      </p>
                      <p className="text-xs text-gray-500">{variantSummary(product)}</p>
                    </td>
                    <td className="px-4 py-3">{product.category?.name ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatPriceRange(product.variants)}
                    </td>
                    <td className="px-4 py-3">
                      <StockBadge status={product.stockStatus} quantity={product.totalStock} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPanel({ product })}
                        aria-label={`Edit ${product.name}`}
                        className="rounded-lg p-2 text-ruby-700 hover:bg-ruby-50"
                      >
                        <EditIcon className="size-5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-2 md:hidden">
            {products.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => setPanel({ product })}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-3 text-left active:bg-ruby-50"
                >
                  <span className="min-w-0">
                    <span
                      className={`block truncate font-medium ${product.archived ? 'text-gray-500' : 'text-gray-900'}`}
                    >
                      {product.name}
                      {product.archived && <ArchivedTag />}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {[product.category?.name, formatPriceRange(product.variants)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm">
                    <StockBadge status={product.stockStatus} quantity={product.totalStock} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {panel && (
        <ProductPanel
          product={panel.product}
          categories={categories}
          onClose={closePanel}
          onSaved={handleSaved}
        />
      )}
    </section>
  );
}
