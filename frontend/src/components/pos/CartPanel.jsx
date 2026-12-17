import { formatCents } from '../../utils/money.js';
import Button from '../ui/Button.jsx';
import { MinusIcon, PlusIcon, TrashIcon, XIcon } from '../ui/icons.jsx';

// The current sale: lines with quantity controls, a note and the Charge button.
export default function CartPanel({
  lines,
  totalCents,
  note,
  onNoteChange,
  onChange,
  onRemove,
  onClear,
  onCharge,
  onClose,
}) {
  const empty = lines.length === 0;

  return (
    <section aria-label="Current sale" className="flex h-full flex-col bg-white">
      <header className="flex items-center justify-between border-b border-sand px-4 py-3">
        <h2 className="font-display text-xl text-ruby-800">Current sale</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="rounded-lg p-2 text-gray-600 hover:bg-ruby-50"
          >
            <XIcon className="size-6" />
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-4">
        {empty ? (
          <p className="py-10 text-center text-sm text-gray-500">
            Tap a product to add it to the sale.
          </p>
        ) : (
          <ul>
            {lines.map((line) => (
              <li
                key={line.variantId}
                className="flex items-center gap-2 border-b border-sand/70 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{line.name}</p>
                  <p className="text-xs text-gray-500">{formatCents(line.priceCents)}</p>
                </div>
                <div className="flex items-center gap-1 rounded-full border border-sand">
                  <button
                    type="button"
                    onClick={() => onChange(line.variantId, -1)}
                    aria-label={`Fewer ${line.name}`}
                    className="rounded-full p-1.5 hover:bg-ruby-50"
                  >
                    <MinusIcon className="size-4" />
                  </button>
                  <span
                    className="min-w-5 text-center text-sm"
                    aria-label={`${line.name} quantity`}
                  >
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange(line.variantId, 1)}
                    disabled={line.quantity >= line.stock}
                    aria-label={`More ${line.name}`}
                    className="rounded-full p-1.5 hover:bg-ruby-50 disabled:opacity-40"
                  >
                    <PlusIcon className="size-4" />
                  </button>
                </div>
                <p className="w-20 text-right text-sm font-medium">
                  {formatCents(line.priceCents * line.quantity)}
                </p>
                <button
                  type="button"
                  onClick={() => onRemove(line.variantId)}
                  aria-label={`Remove ${line.name}`}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-700"
                >
                  <TrashIcon className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="space-y-3 border-t border-sand px-4 py-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-gray-600">Total</span>
          <span className="text-xl font-semibold text-gray-900">{formatCents(totalCents)}</span>
        </div>
        <div>
          <label htmlFor="sale-note" className="mb-1 block text-sm font-medium text-cocoa">
            Note (optional)
          </label>
          <input
            id="sale-note"
            value={note}
            maxLength={200}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="e.g. for Aling Nena"
            className="h-10 w-full rounded-lg border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
          />
        </div>
        <div className="flex gap-3">
          <Button variant="outline" fullWidth={false} onClick={onClear} disabled={empty}>
            Clear
          </Button>
          <Button onClick={onCharge} disabled={empty}>
            {empty ? 'Charge' : `Charge ${formatCents(totalCents)}`}
          </Button>
        </div>
      </footer>
    </section>
  );
}
