import { hourBars, hourLabel, hourRange } from '../../utils/dashboard.js';
import { formatCents, formatWholePesos } from '../../utils/money.js';
import Panel from './Panel.jsx';

const RANK_COLORS = { 1: 'bg-ruby-700', 2: 'bg-ruby-500', 3: 'bg-ruby-500' };
const DAYS = 30;

// Revenue per hour of the day over the last 30 days; the top 3 hours in red.
export default function BusiestHours({ hours }) {
  const bars = hourBars(hours);
  if (bars.length === 0) {
    return (
      <Panel id="hours-heading" title="Busiest hours, last 30 days">
        <p className="text-sm text-gray-600">No sales in the last 30 days.</p>
      </Panel>
    );
  }
  const max = Math.max(...bars.map((bar) => bar.revenueCents), 1);
  const best = bars.find((bar) => bar.rank === 1);
  const labelEvery = Math.ceil(bars.length / 5);

  return (
    <Panel id="hours-heading" title="Busiest hours, last 30 days">
      <ul className="flex h-28 items-end gap-0.5 border-b border-sand sm:gap-1">
        {bars.map((bar) => {
          const text = `${hourRange(bar.hour)}: ${formatCents(bar.revenueCents)}, ${bar.saleCount} ${bar.saleCount === 1 ? 'sale' : 'sales'}`;
          return (
            <li key={bar.hour} title={text} className="flex h-full min-w-0 flex-1 items-end">
              <span className="sr-only">{text}</span>
              <span
                aria-hidden="true"
                className={`w-full rounded-t ${RANK_COLORS[bar.rank] ?? 'bg-sand'}`}
                style={{
                  height:
                    bar.revenueCents > 0
                      ? `${Math.max((bar.revenueCents / max) * 100, 2)}%`
                      : '2px',
                }}
              />
            </li>
          );
        })}
      </ul>
      <ul aria-hidden="true" className="mt-1 flex gap-0.5 sm:gap-1">
        {bars.map((bar, index) => (
          <li
            key={bar.hour}
            className="min-w-0 flex-1 overflow-visible text-[11px] whitespace-nowrap text-cocoa"
          >
            {index % labelEvery === 0 ? hourLabel(bar.hour) : ''}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-gray-600">
        Busiest: <span className="font-medium text-gray-900">{hourRange(best.hour)}</span> (avg{' '}
        {formatWholePesos(Math.round(best.revenueCents / DAYS))} a day). Top 3 hours in red.
      </p>
    </Panel>
  );
}
