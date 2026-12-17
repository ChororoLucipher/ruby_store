import { useState } from 'react';
import { METHOD_LABELS, paymentText } from '../../utils/checkout.js';
import { formatCents } from '../../utils/money.js';
import SaleDetails from '../sales/SaleDetails.jsx';
import ListSkeleton from '../ui/ListSkeleton.jsx';
import LoadState from '../ui/LoadState.jsx';
import Alert from '../ui/Alert.jsx';
import Button from '../ui/Button.jsx';
import { ChevronDownIcon } from '../ui/icons.jsx';

const timeFormatter = new Intl.DateTimeFormat('en-PH', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Manila',
});

export default function TodaySales({ data, status, error, onRetry, onVoided }) {
  const [openId, setOpenId] = useState(null);

  return (
    <section
      aria-labelledby="today-heading"
      className="mt-8 rounded-2xl border border-sand bg-white"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-sand px-4 py-3">
        <h2 id="today-heading" className="font-display text-xl text-ruby-800">
          Today's sales
        </h2>
        {data && (
          <p className="text-sm text-gray-600">
            {data.summary.count} {data.summary.count === 1 ? 'sale' : 'sales'} ·{' '}
            <span className="font-semibold text-gray-900">
              {formatCents(data.summary.totalCents)}
            </span>
          </p>
        )}
      </header>

      {status === 'loading' && (
        <LoadState
          status={status}
          what="today's sales"
          skeleton={<ListSkeleton rows={3} framed={false} />}
        />
      )}
      {status === 'error' && (
        <div className="space-y-3 px-4 py-4">
          <Alert>Couldn't load today's sales: {error.message}</Alert>
          <Button variant="outline" fullWidth={false} onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
      {status === 'ready' && data.sales.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-gray-500">No sales yet today.</p>
      )}
      {status === 'ready' && data.sales.length > 0 && (
        <>
          <p className="flex flex-wrap gap-x-4 gap-y-1 border-b border-sand/70 px-4 py-2 text-xs text-gray-600">
            {Object.entries(METHOD_LABELS).map(([method, label]) => (
              <span key={method}>
                {label} {formatCents(data.summary.byMethod[method])}
              </span>
            ))}
          </p>
          <ul className="divide-y divide-sand/70">
            {data.sales.map((sale) => {
              const open = openId === sale.id;
              const voided = sale.status === 'voided';
              return (
                <li key={sale.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : sale.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-ruby-50/50"
                  >
                    <span className={voided ? 'text-gray-500' : 'text-gray-900'}>
                      <span className="block text-sm font-medium">
                        #{String(sale.number).padStart(4, '0')} ·{' '}
                        {timeFormatter.format(new Date(sale.createdAt))}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'items'} ·{' '}
                        {paymentText(sale)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 text-sm">
                      {voided ? (
                        <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                          Voided
                        </span>
                      ) : (
                        formatCents(sale.totalCents)
                      )}
                      <ChevronDownIcon
                        className={`size-4 transition ${open ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>
                  {open && <SaleDetails sale={sale} onVoided={onVoided} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
