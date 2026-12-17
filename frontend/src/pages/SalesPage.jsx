import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import HistoryTab from '../components/sales/HistoryTab.jsx';
import SummaryTab from '../components/sales/SummaryTab.jsx';
import Alert from '../components/ui/Alert.jsx';
import { storeToday } from '../utils/dates.js';
import { formatCents } from '../utils/money.js';
import { customRangeError, formatRange, PERIODS, presetRange } from '../utils/periods.js';

const TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'history', label: 'History' },
];

const dateInputClass =
  'h-10 rounded-xl border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none';

export default function SalesPage() {
  const [params, setParams] = useSearchParams();
  const today = storeToday();
  const tab = TABS.some((entry) => entry.id === params.get('tab')) ? params.get('tab') : 'summary';
  const period = PERIODS.some((entry) => entry.id === params.get('period'))
    ? params.get('period')
    : 'today';
  const custom = period === 'custom';
  const range = custom
    ? { from: params.get('from') ?? '', to: params.get('to') ?? '' }
    : presetRange(period, today);
  const rangeError = custom ? customRangeError(range.from, range.to) : null;

  const [version, setVersion] = useState(0); // bumps after a void
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const update = (changes) => {
    const next = { tab, period, ...(custom ? range : {}), ...changes };
    if (next.period !== 'custom') {
      delete next.from;
      delete next.to;
    }
    if (next.tab === 'summary') delete next.tab;
    if (next.period === 'today') delete next.period;
    setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)));
  };

  const choosePeriod = (id) =>
    update(
      id === 'custom'
        ? { period: id, ...(custom ? range : presetRange(period, today)) }
        : { period: id },
    );

  const handleVoided = useCallback((sale) => {
    setNotice(
      `Sale #${String(sale.number).padStart(4, '0')} (${formatCents(sale.totalCents)}) was voided. Its items are back in stock.`,
    );
    setVersion((value) => value + 1);
  }, []);

  return (
    <section className="mx-auto max-w-6xl">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-ruby-800">Sales</h1>
        <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
          {PERIODS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={period === entry.id}
              onClick={() => choosePeriod(entry.id)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                period === entry.id
                  ? 'border-ruby-700 bg-ruby-700 text-white'
                  : 'border-sand bg-white text-cocoa hover:border-ruby-600'
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      {custom && (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="period-from" className="mb-1 block text-xs font-medium text-cocoa">
              From
            </label>
            <input
              id="period-from"
              type="date"
              value={range.from}
              onChange={(event) => update({ from: event.target.value })}
              className={dateInputClass}
            />
          </div>
          <div>
            <label htmlFor="period-to" className="mb-1 block text-xs font-medium text-cocoa">
              To
            </label>
            <input
              id="period-to"
              type="date"
              value={range.to}
              onChange={(event) => update({ to: event.target.value })}
              className={dateInputClass}
            />
          </div>
        </div>
      )}

      <p className="mt-2 text-sm text-gray-600">
        {rangeError ? '' : formatRange(range.from, range.to)}
      </p>

      <div
        role="tablist"
        aria-label="Sales sections"
        className="mt-4 mb-5 flex gap-1 border-b border-sand"
      >
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            id={`tab-${entry.id}`}
            aria-selected={tab === entry.id}
            aria-controls={`panel-${entry.id}`}
            onClick={() => update({ tab: entry.id })}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === entry.id
                ? 'border-ruby-700 text-ruby-700'
                : 'border-transparent text-cocoa hover:text-ruby-700'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mb-4 empty:hidden">
        {notice && <Alert type="success">{notice}</Alert>}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {rangeError && <Alert>{rangeError}</Alert>}
        {!rangeError && tab === 'summary' && (
          <SummaryTab from={range.from} to={range.to} version={version} />
        )}
        {!rangeError && tab === 'history' && (
          <HistoryTab from={range.from} to={range.to} version={version} onVoided={handleVoided} />
        )}
      </div>
    </section>
  );
}
