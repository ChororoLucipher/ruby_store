import { formatPriceRange } from '../../utils/money.js';

// One tap-to-add product. Sold-out products are shown greyed out and disabled.
export default function ProductTile({ product, inCart, onSelect }) {
  const soldOut = product.stockStatus === 'out';
  const sizes = product.hasVariants ? `${product.variants.length} sizes` : null;

  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => onSelect(product)}
      aria-label={`Add ${product.name}`}
      className="relative flex h-full w-full flex-col rounded-xl border border-sand bg-white p-3 text-left transition enabled:hover:border-ruby-600 enabled:active:bg-ruby-50 disabled:opacity-55"
    >
      {inCart > 0 && (
        <span className="absolute top-2 right-2 rounded-full bg-ruby-700 px-2 text-xs font-semibold text-white">
          {inCart}
        </span>
      )}
      <span className="pr-6 text-sm font-medium text-gray-900">{product.name}</span>
      <span className="mt-0.5 text-xs text-gray-600">
        {formatPriceRange(product.variants)}
        {sizes && ` · ${sizes}`}
      </span>
      <span className="mt-auto pt-2 text-xs">
        {soldOut && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-800">
            Out of stock
          </span>
        )}
        {product.stockStatus === 'low' && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
            Low · {product.totalStock}
          </span>
        )}
        {product.stockStatus === 'ok' && (
          <span className="text-gray-500">Stock {product.totalStock}</span>
        )}
      </span>
    </button>
  );
}
