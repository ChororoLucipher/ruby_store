import { useState } from 'react';
import * as saleService from '../../services/saleService.js';
import { paymentText } from '../../utils/checkout.js';
import { formatCents } from '../../utils/money.js';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';

// Items, payment and note of one sale, with "Void sale" (asks for a reason).
export default function SaleDetails({ sale, onVoided }) {
  const [reason, setReason] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function confirmVoid(event) {
    event.preventDefault();
    if (!reason.trim()) {
      setError('Enter a reason for voiding this sale.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saleService.voidSale(sale.id, reason.trim());
      onVoided(sale);
    } catch (voidError) {
      setError(voidError.message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 bg-cream/70 px-4 py-3 text-sm">
      <ul>
        {sale.items.map((item) => (
          <li key={item.id} className="flex justify-between py-0.5">
            <span>
              {item.quantity} × {item.productName}
              {item.variantName ? ` ${item.variantName}` : ''}
            </span>
            <span>{formatCents(item.lineTotalCents)}</span>
          </li>
        ))}
      </ul>
      <p className="text-gray-600">
        {paymentText(sale)}
        {sale.paymentMethod === 'cash' &&
          ` · received ${formatCents(sale.amountTenderedCents)}, change ${formatCents(sale.changeCents)}`}
      </p>
      {sale.note && <p className="text-gray-600">Note: {sale.note}</p>}
      {sale.status === 'voided' && <p className="text-gray-600">Voided: {sale.voidReason}</p>}

      {sale.status === 'completed' && !asking && (
        <Button
          variant="outline"
          fullWidth={false}
          className="h-9 px-4 text-sm"
          onClick={() => setAsking(true)}
        >
          Void sale
        </Button>
      )}
      {sale.status === 'completed' && asking && (
        <form onSubmit={confirmVoid} className="space-y-2">
          {error && <Alert>{error}</Alert>}
          <label htmlFor={`void-${sale.id}`} className="block text-sm font-medium text-cocoa">
            Reason for voiding
          </label>
          <input
            id={`void-${sale.id}`}
            value={reason}
            maxLength={200}
            onChange={(event) => setReason(event.target.value)}
            className="h-10 w-full rounded-lg border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
          />
          <p className="text-xs text-gray-500">
            The items go back in stock and any credit from this sale is removed.
          </p>
          <div className="flex gap-2">
            <Button type="submit" fullWidth={false} loading={busy} className="h-9 px-4 text-sm">
              Confirm void
            </Button>
            <Button
              type="button"
              variant="outline"
              fullWidth={false}
              disabled={busy}
              className="h-9 px-4 text-sm"
              onClick={() => setAsking(false)}
            >
              Keep sale
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
