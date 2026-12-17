import { formatCents } from '../../utils/money.js';
import Modal from './Modal.jsx';

// Asks which size to add when a product has several.
export default function VariantPicker({ product, onPick, onClose }) {
  return (
    <Modal title={product.name} onClose={onClose}>
      <ul className="divide-y divide-sand/70 px-2 py-2">
        {product.variants.map((variant) => {
          const soldOut = variant.stockQuantity === 0;
          return (
            <li key={variant.id}>
              <button
                type="button"
                disabled={soldOut}
                onClick={() => onPick(product, variant)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left enabled:hover:bg-ruby-50 disabled:opacity-55"
              >
                <span className="font-medium text-gray-900">{variant.name}</span>
                <span className="text-sm text-gray-600">
                  {formatCents(variant.priceCents)} ·{' '}
                  {soldOut ? 'Out of stock' : `${variant.stockQuantity} left`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
