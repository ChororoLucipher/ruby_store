import { useState } from 'react';
import { TREND_LENGTHS, trend } from '../../utils/dashboard.js';
import { formatCents } from '../../utils/money.js';
import Panel from './Panel.jsx';

function Difference({ current, previous, length }) {
  if (current === previous) {
    return <span className="text-sm text-gray-600">Same as the previous {length} days</span>;
  }
  const up = current > previous;
  const amount =
    previous > 0 ? `${Math.round((Math.abs(current - previous) / previous) * 100)}%` : null;
  return (
    <span className={`text-sm ${up ? 'text-green-700' : 'text-ruby-700'}`}>
      <span aria-hidden="true">{up ? '▲' : '▼'} </span>
      <span className="sr-only">{up ? 'Up' : 'Down'} </span>
      {amount ? `${amount} vs` : 'Nothing in the'} previous {length} days ({formatCents(previous)})
    </span>
  );
}

const height = (cents, max) => (cents > 0 ? `${Math.max((cents / max) * 100, 2)}%` : '2px');

// Revenue over the last 7 or 30 days, each bar next to the same part of the
// period before.
export default function TrendChart({ days }) {
  const [length, setLength] = useState(7);
  const { revenueCents, previousCents, bars } = trend(days, length);
  const max = Math.max(...bars.flatMap((bar) => [bar.revenueCents, bar.previousCents]), 1);

  return (
    <Panel id="trend-heading" title="Revenue trend">
      <div className="-mt-10 mb-4 flex justify-end gap-2" role="group" aria-label="Trend length">
        {TREND_LENGTHS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={length === option}
            onClick={() => setLength(option)}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${
              length === option
                ? 'border-ruby-700 bg-ruby-700 text-white'
                : 'border-sand bg-white text-cocoa hover:bg-cream'
            }`}
          >
            {option} days
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xl font-semibold text-gray-900">{formatCents(revenueCents)}</span>
        <Difference current={revenueCents} previous={previousCents} length={length} />
      </div>
      <ul className="flex h-36 items-end gap-2 border-b border-sand sm:gap-3">
        {bars.map((bar, index) => {
          const last = index === bars.length - 1;
          return (
            <li
              key={bar.key}
              title={bar.title}
              className="flex h-full min-w-0 flex-1 items-end gap-0.5"
            >
              <span className="sr-only">
                {bar.title}: {formatCents(bar.revenueCents)}, previous period{' '}
                {formatCents(bar.previousCents)}
              </span>
              <span
                aria-hidden="true"
                className="flex-1 rounded-t bg-sand"
                style={{ height: height(bar.previousCents, max) }}
              />
              <span
                aria-hidden="true"
                className={`flex-1 rounded-t ${last ? 'bg-ruby-700' : 'bg-ruby-500'}`}
                style={{ height: height(bar.revenueCents, max) }}
              />
            </li>
          );
        })}
      </ul>
      <ul aria-hidden="true" className="mt-1 flex gap-2 sm:gap-3">
        {bars.map((bar) => (
          <li key={bar.key} className="min-w-0 flex-1 truncate text-center text-[11px] text-cocoa">
            {bar.label}
          </li>
        ))}
      </ul>
      <p aria-hidden="true" className="mt-2 flex flex-wrap gap-x-4 text-xs text-gray-600">
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-ruby-500" />
          This period
        </span>
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-sand" />
          Previous {length} days
        </span>
        {length > 7 && <span>Each bar is 6 days</span>}
      </p>
    </Panel>
  );
}
