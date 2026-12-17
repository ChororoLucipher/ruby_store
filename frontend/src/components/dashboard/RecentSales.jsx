import { METHOD_LABELS } from '../../utils/checkout.js';
import { saleWhen } from '../../utils/dashboard.js';
import { formatCents } from '../../utils/money.js';
import Panel from './Panel.jsx';

function payment(sale) {
  if (sale.paymentMethod === 'bank_ewallet' && sale.paymentProvider) return sale.paymentProvider;
  if (sale.paymentMethod === 'credit' && sale.customerName) return `Credit · ${sale.customerName}`;
  return METHOD_LABELS[sale.paymentMethod];
}

// The 5 latest sales; voided ones are greyed out.
export default function RecentSales({ sales, today }) {
  return (
    <Panel id="recent-heading" title="Recent sales" link="/sales?tab=history" linkText="All sales">
      {sales.length === 0 ? (
        <p className="text-sm text-gray-600">No sales yet.</p>
      ) : (
        <ul className="divide-y divide-sand/70 text-sm">
          {sales.map((sale) => {
            const voided = sale.status === 'voided';
            return (
              <li
                key={sale.id}
                className={`flex items-center justify-between gap-3 py-2 ${voided ? 'text-gray-400' : ''}`}
              >
                <span className="min-w-0 truncate">
                  #{String(sale.number).padStart(4, '0')} · {saleWhen(sale.createdAt, today)} ·{' '}
                  {payment(sale)}
                </span>
                {voided ? (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">
                    Voided
                  </span>
                ) : (
                  <span className="font-medium whitespace-nowrap">
                    {formatCents(sale.totalCents)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
