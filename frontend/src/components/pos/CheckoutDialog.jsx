import { useEffect, useId, useState } from 'react';
import * as saleService from '../../services/saleService.js';
import {
  buildSalePayload,
  changeFor,
  emptyCheckout,
  findCustomer,
  PAYMENT_METHODS,
  PROVIDERS,
} from '../../utils/checkout.js';
import { formatCents } from '../../utils/money.js';
import FormField from '../products/FormField.jsx';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import Modal from './Modal.jsx';

const QUICK_AMOUNTS = [100, 200, 500, 1000];

export default function CheckoutDialog({ lines, totalCents, note, onClose, onDone, onConflict }) {
  const customerListId = useId();
  const [form, setForm] = useState(emptyCheckout);
  const [customers, setCustomers] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    saleService
      .listCustomers()
      .then((list) => !cancelled && setCustomers(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));
  const setValue = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const change = form.method === 'cash' ? changeFor(form.received, totalCents) : null;
  const customer = form.method === 'credit' ? findCustomer(customers, form.customerName) : null;
  const typedNewCustomer = form.method === 'credit' && form.customerName.trim() && !customer;

  async function handleSubmit(event) {
    event.preventDefault();
    const { errors: found, payload } = buildSalePayload(form, {
      lines,
      totalCents,
      note,
      customers,
    });
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const sale = await saleService.createSale(payload);
      onDone(sale);
    } catch (error) {
      setFormError(error.message);
      setBusy(false);
      if (error.status === 409) onConflict();
    }
  }

  return (
    <Modal title="Checkout" onClose={onClose} busy={busy}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 px-5 py-5">
        {formError && <Alert>{formError}</Alert>}

        <div className="flex items-baseline justify-between rounded-xl bg-cream px-4 py-3">
          <span className="text-sm text-gray-600">Total</span>
          <span className="text-2xl font-semibold text-gray-900">{formatCents(totalCents)}</span>
        </div>

        <fieldset>
          <legend className="sr-only">Payment method</legend>
          <div className="grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.map(({ value, label }) => (
              <label
                key={value}
                className={`cursor-pointer rounded-full border px-2 py-2 text-center text-sm font-medium select-none has-focus-visible:ring-4 has-focus-visible:ring-ruby-600/25 ${
                  form.method === value
                    ? 'border-ruby-700 bg-ruby-700 text-white'
                    : 'border-sand bg-white text-cocoa hover:border-ruby-600'
                }`}
              >
                <input
                  type="radio"
                  name="payment-method"
                  value={value}
                  checked={form.method === value}
                  onChange={set('method')}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {form.method === 'cash' && (
          <div className="space-y-3">
            <FormField
              label="Amount received"
              prefix="₱"
              inputMode="decimal"
              placeholder="0.00"
              value={form.received}
              onChange={set('received')}
              error={errors.received}
              autoComplete="off"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setValue('received', (totalCents / 100).toFixed(2))}
                className="rounded-full border border-sand px-3 py-1 text-xs font-medium text-cocoa hover:border-ruby-600"
              >
                Exact
              </button>
              {QUICK_AMOUNTS.filter((amount) => amount * 100 >= totalCents).map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setValue('received', String(amount))}
                  className="rounded-full border border-sand px-3 py-1 text-xs font-medium text-cocoa hover:border-ruby-600"
                >
                  {formatCents(amount * 100)}
                </button>
              ))}
            </div>
            <div
              aria-live="polite"
              className={`flex justify-between rounded-lg px-3 py-2 text-sm font-semibold ${
                change === null ? 'bg-gray-100 text-gray-500' : 'bg-green-50 text-green-800'
              }`}
            >
              <span>Change</span>
              <span>{change === null ? '—' : formatCents(change)}</span>
            </div>
          </div>
        )}

        {form.method === 'bank_ewallet' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="provider" className="mb-1 block text-sm font-medium text-cocoa">
                Paid through
              </label>
              <select
                id="provider"
                value={form.provider}
                onChange={set('provider')}
                className="h-10 w-full rounded-lg border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
              >
                {PROVIDERS.map((provider) => (
                  <option key={provider}>{provider}</option>
                ))}
              </select>
            </div>
            <FormField
              label="Reference number"
              value={form.reference}
              onChange={set('reference')}
              error={errors.reference}
              maxLength={80}
              autoComplete="off"
            />
          </div>
        )}

        {form.method === 'credit' && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">The whole sale goes on the customer's balance.</p>
            <FormField
              label="Customer"
              list={customerListId}
              value={form.customerName}
              onChange={set('customerName')}
              error={errors.customerName}
              hint="Pick a customer, or type a new name to add one"
              maxLength={80}
              autoComplete="off"
            />
            <datalist id={customerListId}>
              {customers.map((entry) => (
                <option key={entry.id} value={entry.name} />
              ))}
            </datalist>
            {typedNewCustomer && (
              <FormField
                label="Phone (optional)"
                inputMode="tel"
                value={form.customerPhone}
                onChange={set('customerPhone')}
                maxLength={30}
                autoComplete="off"
              />
            )}
            {customer && (
              <p className="flex justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <span>Balance</span>
                <span>
                  {formatCents(customer.balanceCents)} →{' '}
                  {formatCents(customer.balanceCents + totalCents)}
                </span>
              </p>
            )}
          </div>
        )}

        <Button type="submit" loading={busy}>
          {busy ? 'Saving…' : form.method === 'credit' ? 'Record on credit' : 'Complete sale'}
        </Button>
      </form>
    </Modal>
  );
}
