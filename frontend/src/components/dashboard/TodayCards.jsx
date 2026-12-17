import { compare } from '../../utils/dashboard.js';
import { formatCents } from '../../utils/money.js';

const CHANGE_STYLES = { up: 'text-green-700', down: 'text-ruby-700', same: 'text-gray-600' };
const ARROWS = { up: '▲', down: '▼', same: '' };
const WORDS = { up: 'Up', down: 'Down', same: '' };

function Change({ change }) {
  return (
    <p className={`mt-0.5 text-xs ${CHANGE_STYLES[change.direction]}`}>
      {change.direction !== 'same' && (
        <>
          <span aria-hidden="true">{ARROWS[change.direction]} </span>
          <span className="sr-only">{WORDS[change.direction]} </span>
        </>
      )}
      {change.text}
      {change.direction !== 'same' && !change.text.startsWith('none') && ' vs yesterday'}
    </p>
  );
}

function StatCard({ label, value, valueClass = 'text-gray-900', children }) {
  return (
    <div className="rounded-2xl border border-sand bg-white p-4">
      <p className="text-sm text-cocoa">{label}</p>
      <p className={`mt-1 text-2xl font-semibold break-words ${valueClass}`}>{value}</p>
      {children}
    </div>
  );
}

// Today's sales, revenue and profit against yesterday at the same time, and
// what the stock on hand cost.
export default function TodayCards({ periods, stock }) {
  const { today, yesterdaySoFar } = periods;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label="Sales today" value={today.saleCount.toLocaleString('en-PH')}>
        <Change change={compare(today.saleCount, yesterdaySoFar.saleCount, { asCount: true })} />
      </StatCard>
      <StatCard label="Revenue today" value={formatCents(today.revenueCents)}>
        <Change change={compare(today.revenueCents, yesterdaySoFar.revenueCents)} />
      </StatCard>
      <StatCard
        label="Profit today"
        value={formatCents(today.profitCents)}
        valueClass={today.profitCents < 0 ? 'text-ruby-700' : 'text-green-700'}
      >
        <Change change={compare(today.profitCents, yesterdaySoFar.profitCents)} />
      </StatCard>
      <StatCard label="Stock value (at cost)" value={formatCents(stock.valueCents)}>
        <p className="mt-0.5 text-xs text-gray-600">
          {stock.itemsInStock.toLocaleString('en-PH')} {stock.itemsInStock === 1 ? 'item' : 'items'}{' '}
          in stock
        </p>
        {stock.missingCostCount > 0 && (
          <p className="text-xs text-amber-700">
            {stock.missingCostCount} without a cost, not counted
          </p>
        )}
      </StatCard>
    </div>
  );
}
