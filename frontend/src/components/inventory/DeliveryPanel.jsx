import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as inventoryService from '../../services/inventoryService.js';
import { storeToday } from '../../utils/dates.js';
import {
  addLine,
  buildDeliveryPayload,
  deliveryTotal,
  emptyDeliveryForm,
  lineTotal,
} from '../../utils/deliveryForm.js';
import { formatCents, parseWholeNumber } from '../../utils/money.js';
import FormField from '../products/FormField.jsx';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import { SearchIcon, TrashIcon, XIcon } from '../ui/icons.jsx';

const MAX_RESULTS = 8;

// Side panel (full screen on phones) to record a supplier delivery.
export default function DeliveryPanel({ onClose, onSaved }) {
  const today = storeToday();
  const titleId = useId();
  const supplierListId = useId();
  const firstFieldRef = useRef(null);

  const [form, setForm] = useState(() => emptyDeliveryForm(today));
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState(null); // inventory items to pick from
  const [itemsError, setItemsError] = useState(null);
  const [search, setSearch] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    firstFieldRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  useEffect(() => {
    let cancelled = false;
    inventoryService
      .listSuppliers()
      .then((list) => !cancelled && setSuppliers(list))
      .catch(() => {});
    inventoryService
      .getInventory()
      .then((result) => !cancelled && setItems(result.items))
      .catch((error) => !cancelled && setItemsError(error.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle || !items) return [];
    const added = new Set(form.lines.map((line) => line.variantId));
    return items
      .filter((item) => !added.has(item.variantId) && item.name.toLowerCase().includes(needle))
      .slice(0, MAX_RESULTS);
  }, [search, items, form.lines]);

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  function pickItem(item) {
    setForm((current) => ({ ...current, lines: addLine(current.lines, item) }));
    setSearch('');
  }

  function changeLine(variantId, field, value) {
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.variantId === variantId ? { ...line, [field]: value } : line,
      ),
    }));
  }

  function removeLine(variantId) {
    setForm((current) => ({
      ...current,
      lines: current.lines.filter((line) => line.variantId !== variantId),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { errors: found, payload } = buildDeliveryPayload(form, { suppliers, today });
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      setFormError('Check the highlighted fields.');
      return;
    }
    setBusy(true);
    try {
      const delivery = await inventoryService.createDelivery(payload);
      onSaved(delivery);
    } catch (error) {
      setFormError(error.message);
      setBusy(false);
    }
  }

  const total = deliveryTotal(form.lines);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => !busy && onClose()}
        className="absolute inset-0 hidden cursor-default bg-gray-900/40 md:block"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex h-full w-full flex-col bg-white shadow-2xl md:max-w-2xl md:border-l-4 md:border-ruby-700"
      >
        <header className="flex items-center justify-between border-b border-sand bg-ruby-700 px-5 py-4 text-white md:bg-white md:text-ruby-800">
          <h2 id={titleId} className="font-display text-xl">
            Record delivery
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg p-2 hover:bg-ruby-800 md:hover:bg-ruby-50"
          >
            <XIcon className="size-6" />
          </button>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {formError && <Alert>{formError}</Alert>}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                ref={firstFieldRef}
                label="Supplier"
                list={supplierListId}
                value={form.supplierInput}
                onChange={setField('supplierInput')}
                error={errors.supplier}
                hint="Pick a supplier or type a new name"
                maxLength={80}
                autoComplete="off"
              />
              <datalist id={supplierListId}>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.name} />
                ))}
              </datalist>
              <FormField
                label="Date received"
                type="date"
                max={today}
                value={form.receivedOn}
                onChange={setField('receivedOn')}
                error={errors.receivedOn}
              />
            </div>

            <div>
              <label
                htmlFor="delivery-item-search"
                className="mb-1 block text-sm font-medium text-cocoa"
              >
                Add item
              </label>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-500" />
                <input
                  id="delivery-item-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={items ? 'Search product or size' : 'Loading products…'}
                  disabled={!items}
                  autoComplete="off"
                  className="h-10 w-full rounded-lg border border-sand bg-white pr-3 pl-10 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
                />
              </div>
              {itemsError && (
                <p className="mt-1 text-xs text-red-700">Couldn't load products: {itemsError}</p>
              )}
              {search.trim() && items && (
                <ul
                  aria-label="Matching items"
                  className="mt-1 max-h-60 overflow-y-auto rounded-lg border border-sand bg-white shadow-sm"
                >
                  {results.length === 0 && (
                    <li className="px-3 py-2 text-sm text-gray-500">No matching items.</li>
                  )}
                  {results.map((item) => (
                    <li key={item.variantId}>
                      <button
                        type="button"
                        onClick={() => pickItem(item)}
                        className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-ruby-50"
                      >
                        <span className="font-medium text-gray-900">{item.name}</span>
                        <span className="text-gray-500">
                          {item.stockQuantity} {item.unit} on hand
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {errors.lines && <p className="mt-1 text-xs text-red-700">{errors.lines}</p>}
            </div>

            {form.lines.length > 0 && (
              <ul className="divide-y divide-sand/70 rounded-xl border border-sand">
                {form.lines.map((line) => {
                  const quantity = parseWholeNumber(line.quantity) ?? 0;
                  const lineCents = lineTotal(line);
                  return (
                    <li key={line.variantId} className="space-y-2 px-3 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{line.name}</p>
                          <p className="text-xs text-gray-500">
                            now {line.stockQuantity} → {line.stockQuantity + quantity} {line.unit}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(line.variantId)}
                          aria-label={`Remove ${line.name}`}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <TrashIcon className="size-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-[1fr_1fr_auto] items-start gap-3">
                        <FormField
                          label="Quantity"
                          aria-label={`${line.name} quantity`}
                          inputMode="numeric"
                          placeholder="0"
                          value={line.quantity}
                          onChange={(event) =>
                            changeLine(line.variantId, 'quantity', event.target.value)
                          }
                          error={errors[`${line.variantId}.quantity`]}
                        />
                        <FormField
                          label="Unit cost"
                          aria-label={`${line.name} unit cost`}
                          prefix="₱"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={line.cost}
                          onChange={(event) =>
                            changeLine(line.variantId, 'cost', event.target.value)
                          }
                          error={errors[`${line.variantId}.cost`]}
                        />
                        <div className="text-right">
                          <p className="mb-1 text-sm font-medium text-cocoa">Line</p>
                          <p className="flex h-10 items-center justify-end text-sm font-semibold">
                            {lineCents === null ? '—' : formatCents(lineCents)}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Reference / invoice no. (optional)"
                value={form.reference}
                onChange={setField('reference')}
                maxLength={80}
                autoComplete="off"
              />
              <FormField
                label="Note (optional)"
                value={form.note}
                onChange={setField('note')}
                maxLength={200}
                autoComplete="off"
              />
            </div>
          </div>

          <footer className="space-y-3 border-t border-sand bg-white px-5 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-gray-600">Delivery total</span>
              <span className="text-xl font-semibold text-gray-900">{formatCents(total)}</span>
            </div>
            <Button type="submit" loading={busy}>
              {busy ? 'Saving…' : 'Save delivery'}
            </Button>
            <p className="text-xs text-gray-500">
              Saving adds the stock and sets each item's cost to this delivery's unit cost.
            </p>
          </footer>
        </form>
      </section>
    </div>
  );
}
