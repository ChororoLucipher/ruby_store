import { TrashIcon } from '../ui/icons.jsx';
import FormField from './FormField.jsx';

// One price row: a size (when the product has sizes) or the single price.
export default function VariantRow({ row, index, hasVariants, unit, errors, onChange, onRemove }) {
  const error = (field) => errors[`${row.key}.${field}`];
  const set = (field) => (event) => onChange(row.key, field, event.target.value);
  const isExisting = Boolean(row.id);

  return (
    <fieldset className={hasVariants ? 'rounded-xl border border-sand bg-cream/60 p-3' : ''}>
      <legend className="sr-only">{hasVariants ? `Size ${index + 1}` : 'Price and stock'}</legend>

      {hasVariants && (
        <div className="mb-3 flex items-end gap-2">
          <FormField
            label="Size name"
            placeholder="250ml"
            value={row.name}
            onChange={set('name')}
            error={error('name')}
            className="flex-1"
          />
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(row.key)}
              aria-label={`Remove size ${row.name || index + 1}`}
              className="mb-0.5 rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-700"
            >
              <TrashIcon className="size-5" />
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Selling price"
          prefix="₱"
          inputMode="decimal"
          placeholder="0.00"
          value={row.price}
          onChange={set('price')}
          error={error('price')}
        />
        <FormField
          label="Cost price"
          prefix="₱"
          inputMode="decimal"
          placeholder="Optional"
          value={row.cost}
          onChange={set('cost')}
          error={error('cost')}
        />
        {isExisting ? (
          <div>
            <p className="mb-1 text-sm font-medium text-cocoa">Current stock</p>
            <p className="flex h-10 items-center rounded-lg bg-cream px-3 text-sm font-semibold text-gray-900">
              {row.stockQuantity} {unit}
            </p>
          </div>
        ) : (
          <FormField
            label="Opening stock"
            inputMode="numeric"
            placeholder="0"
            value={row.openingStock}
            onChange={set('openingStock')}
            error={error('openingStock')}
          />
        )}
        <FormField
          label="Low-stock alert at"
          inputMode="numeric"
          placeholder="0"
          value={row.lowStockThreshold}
          onChange={set('lowStockThreshold')}
          error={error('lowStockThreshold')}
        />
      </div>
    </fieldset>
  );
}
