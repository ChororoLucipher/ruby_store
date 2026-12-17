import { useCallback, useState } from 'react';
import useLoader from '../../hooks/useLoader.js';
import * as saleService from '../../services/saleService.js';
import { METHOD_LABELS } from '../../utils/checkout.js';
import { formatCents, formatWholePesos } from '../../utils/money.js';
import { chartBars } from '../../utils/periods.js';
import LoadState from '../ui/LoadState.jsx';
import SummarySkeleton from './SummarySkeleton.jsx';

const METHOD_COLORS = {
  cash: 'bg-ruby-500',
  bank_ewallet: 'bg-gold-500',
  credit: 'bg-cocoa',
};

const plural = (count, word) => `${count.toLocaleString('en-PH')} ${word}${count === 1 ? '' : 's'}`;

function Card({ label, value, note, valueClass = 'text-gray-900', noteClass = 'text-gray-600' }) {
  return (
    <div className="rounded-2xl border border-sand bg-white p-4">
      <p className="text-sm text-cocoa">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${valueClass}`}>{value}</p>
      {note && <p className={`mt-0.5 text-xs ${noteClass}`}>{note}</p>}
    </div>
  );
}

function SummaryCards({ summary }) {
  const { saleCount, voidedCount, revenueCents, profitCents, itemsSold, missingCostItems } =
    summary;
  const margin = revenueCents > 0 ? Math.round((profitCents / revenueCents) * 100) : null;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card
        label="Sales"
        value={saleCount.toLocaleString('en-PH')}
        note={voidedCount > 0 ? `${plural(voidedCount, 'voided sale')}, not counted` : null}
      />
      <Card
        label="Revenue"
        value={formatCents(revenueCents)}
        note={
          saleCount > 0 ? `avg ${formatCents(Math.round(revenueCents / saleCount))} per sale` : null
        }
      />
      <Card
        label="Profit"
        value={formatCents(profitCents)}
        valueClass={profitCents < 0 ? 'text-ruby-700' : 'text-green-700'}
        note={margin === null ? null : `${margin}% of revenue`}
      />
      <Card
        label="Items sold"
        value={itemsSold.toLocaleString('en-PH')}
        note={
          missingCostItems > 0
            ? `${plural(missingCostItems, 'item')} without a cost, left out of profit`
            : null
        }
        noteClass="text-amber-700"
      />
    </div>
  );
}

function DailyChart({ byDay }) {
  const bars = chartBars(byDay);
  const max = Math.max(...bars.map((bar) => bar.revenueCents), 1);
  const showAmounts = bars.length <= 7;
  return (
    <section
      aria-labelledby="chart-heading"
      className="rounded-2xl border border-sand bg-white p-4"
    >
      <h2 id="chart-heading" className="mb-3 font-semibold text-gray-900">
        {byDay.length > 31 ? 'Sales per week' : 'Sales per day'}
      </h2>
      <ul className="flex h-44 items-end gap-1 border-b border-sand sm:gap-2">
        {bars.map((bar) => {
          const text = `${bar.title}: ${formatCents(bar.revenueCents)}, ${plural(bar.saleCount, 'sale')}, profit ${formatCents(bar.profitCents)}`;
          return (
            <li
              key={bar.key}
              title={text}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              <span className="sr-only">{text}</span>
              {showAmounts && bar.revenueCents > 0 && (
                <span aria-hidden="true" className="mb-1 text-[11px] text-cocoa">
                  {formatWholePesos(bar.revenueCents)}
                </span>
              )}
              <span
                aria-hidden="true"
                className={`w-full max-w-12 rounded-t ${bar.revenueCents > 0 ? 'bg-ruby-500 hover:bg-ruby-700' : 'bg-sand'}`}
                style={{
                  height:
                    bar.revenueCents > 0 ? `${Math.max((bar.revenueCents / max) * 75, 2)}%` : '2px',
                }}
              />
            </li>
          );
        })}
      </ul>
      <ul aria-hidden="true" className="mt-1 flex gap-1 sm:gap-2">
        {bars.map((bar, index) => (
          <li key={bar.key} className="min-w-0 flex-1 truncate text-center text-[11px] text-cocoa">
            {bars.length > 16 && index % 2 === 1 ? '' : bar.label}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-gray-500">Hover or tap a bar to see its sales and profit.</p>
    </section>
  );
}

function MethodTotals({ byMethod, revenueCents }) {
  return (
    <section
      aria-labelledby="methods-heading"
      className="rounded-2xl border border-sand bg-white p-4"
    >
      <h2 id="methods-heading" className="mb-3 font-semibold text-gray-900">
        By payment method
      </h2>
      <ul className="space-y-3">
        {byMethod.map((entry) => {
          const share = revenueCents > 0 ? (entry.revenueCents / revenueCents) * 100 : 0;
          return (
            <li key={entry.method} className="text-sm">
              <div className="flex justify-between gap-3">
                <span>
                  {METHOD_LABELS[entry.method]} · {entry.saleCount}
                </span>
                <span className="font-medium">{formatCents(entry.revenueCents)}</span>
              </div>
              <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-cream">
                <div
                  className={`h-1.5 rounded-full ${METHOD_COLORS[entry.method]}`}
                  style={{ width: `${share}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function itemName(item) {
  return item.variantName ? `${item.productName} · ${item.variantName}` : item.productName;
}

function profitCell(item) {
  if (!item.missingCost) return formatCents(item.profitCents);
  if (item.profitCents === null) return <span className="text-amber-700">no cost</span>;
  return (
    <span title="Some of these were sold without a cost, so profit is only partly counted">
      {formatCents(item.profitCents)} <span className="text-amber-700">(part)</span>
    </span>
  );
}

function BestSellers({ report }) {
  const [sortBy, setSortBy] = useState('quantity');
  const items = sortBy === 'quantity' ? report.bestByQuantity : report.bestByRevenue;
  const chip = (id, label) => (
    <button
      type="button"
      aria-pressed={sortBy === id}
      onClick={() => setSortBy(id)}
      className={`rounded-full border px-3 py-1 text-xs font-medium ${
        sortBy === id
          ? 'border-ruby-700 bg-ruby-700 text-white'
          : 'border-sand bg-white text-cocoa hover:border-ruby-600'
      }`}
    >
      {label}
    </button>
  );
  return (
    <section aria-labelledby="best-heading" className="rounded-2xl border border-sand bg-white p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 id="best-heading" className="font-semibold text-gray-900">
          Best sellers
        </h2>
        <div className="flex gap-2">
          {chip('quantity', 'By quantity')}
          {chip('revenue', 'By revenue')}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-sand text-left text-cocoa">
              <th scope="col" className="w-8 py-2 font-medium">
                #
              </th>
              <th scope="col" className="py-2 font-medium">
                Item
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Qty sold
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Revenue
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                Profit
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {items.map((item, index) => (
              <tr key={item.variantId}>
                <td className="py-2 text-gray-500">{index + 1}</td>
                <td className="py-2 pr-3">{itemName(item)}</td>
                <td className="py-2 text-right">{item.quantity.toLocaleString('en-PH')}</td>
                <td className="py-2 text-right">{formatCents(item.revenueCents)}</td>
                <td className="py-2 pl-3 text-right whitespace-nowrap">{profitCell(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-500">Top 10. Each size is its own row.</p>
    </section>
  );
}

export default function SummaryTab({ from, to, version }) {
  const load = useCallback(() => saleService.getSalesReport(from, to), [from, to]);
  const { data, status, error, reload } = useLoader(load, version, `report:${from}:${to}`);

  if (!data) {
    return (
      <LoadState
        status={status}
        error={error}
        what="the sales summary"
        onRetry={reload}
        skeleton={<SummarySkeleton />}
      />
    );
  }

  return (
    <div className="space-y-4">
      {status === 'error' && (
        <LoadState status={status} error={error} what="the sales summary" onRetry={reload} />
      )}
      <SummaryCards summary={data.summary} />
      {data.summary.saleCount === 0 ? (
        <p className="rounded-2xl border border-dashed border-sand bg-white px-6 py-12 text-center text-gray-700">
          No sales in this period.
        </p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <DailyChart byDay={data.byDay} />
            <MethodTotals byMethod={data.byMethod} revenueCents={data.summary.revenueCents} />
          </div>
          <BestSellers report={data} />
        </>
      )}
    </div>
  );
}
