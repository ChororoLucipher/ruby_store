import { useCallback, useMemo, useState } from 'react';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import useLoader from '../../hooks/useLoader.js';
import * as saleService from '../../services/saleService.js';
import { PAYMENT_METHODS, paymentText } from '../../utils/checkout.js';
import { formatDateTime } from '../../utils/dates.js';
import { formatCents } from '../../utils/money.js';
import LoadState from '../ui/LoadState.jsx';
import Alert from '../ui/Alert.jsx';
import ListSkeleton from '../ui/ListSkeleton.jsx';
import Button from '../ui/Button.jsx';
import { ChevronDownIcon, SearchIcon } from '../ui/icons.jsx';
import SaleDetails from './SaleDetails.jsx';

const inputClass =
  'h-11 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none';

const STATUSES = [
  { value: 'completed', label: 'Completed' },
  { value: 'voided', label: 'Voided' },
  { value: 'all', label: 'All sales' },
];

const ROW_GRID =
  'sm:grid sm:grid-cols-[4.5rem_minmax(0,1.3fr)_3.5rem_minmax(0,1.5fr)_6.5rem_1.25rem]';

function SaleRow({ sale, open, onToggle, onVoided }) {
  const voided = sale.status === 'voided';
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-ruby-50/50 sm:items-center ${ROW_GRID} ${
          open ? 'bg-ruby-50/50' : ''
        } ${voided ? 'text-gray-500' : 'text-gray-900'}`}
      >
        <span className="min-w-0 flex-1 sm:contents">
          <span className="block font-medium sm:inline">
            #{String(sale.number).padStart(4, '0')}
          </span>
          <span className="block text-xs text-gray-500 sm:inline sm:text-sm sm:text-inherit">
            {formatDateTime(sale.createdAt)}
          </span>
          <span className="hidden sm:inline">{sale.itemCount}</span>
          <span className="block truncate text-xs text-gray-500 sm:inline sm:text-sm sm:text-inherit">
            <span className="sm:hidden">
              {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'items'} ·{' '}
            </span>
            {paymentText(sale)}
          </span>
        </span>
        <span className="shrink-0 text-right">
          {voided ? (
            <>
              <span className="mr-2 text-gray-400 line-through">
                {formatCents(sale.totalCents)}
              </span>
              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                Voided
              </span>
            </>
          ) : (
            <span className="font-medium">{formatCents(sale.totalCents)}</span>
          )}
        </span>
        <ChevronDownIcon className={`size-4 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <SaleDetails sale={sale} onVoided={onVoided} />}
    </li>
  );
}

// One period + filter combination. The parent gives it a new key whenever the
// filters change or a sale is voided, so the pages loaded with "Load more"
// start over. The first page shows at once if it was loaded before.
function SaleList({ filters, onVoided }) {
  const load = useCallback(() => saleService.getSalesHistory(filters), [filters]);
  const { data, status, error, reload } = useLoader(load, 0, `history:${JSON.stringify(filters)}`);
  const [more, setMore] = useState({ sales: [], hasMore: null, loading: false, error: null });
  const [openId, setOpenId] = useState(null);

  if (!data) {
    return (
      <LoadState
        status={status}
        error={error}
        what="sales"
        onRetry={reload}
        skeleton={<ListSkeleton rows={8} />}
      />
    );
  }

  const sales = [...data.sales, ...more.sales];
  const hasMore = more.hasMore ?? data.hasMore;

  async function loadMore() {
    setMore((current) => ({ ...current, loading: true, error: null }));
    try {
      const page = await saleService.getSalesHistory({ ...filters, offset: sales.length });
      setMore((current) => ({
        sales: [...current.sales, ...page.sales],
        hasMore: page.hasMore,
        loading: false,
        error: null,
      }));
    } catch (loadError) {
      setMore((current) => ({ ...current, loading: false, error: loadError.message }));
    }
  }

  if (sales.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-sand bg-white px-6 py-12 text-center text-gray-700">
        No sales match these filters.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">
        Showing {sales.length} of {data.total} {data.total === 1 ? 'sale' : 'sales'}, newest first
      </p>
      <div className="overflow-hidden rounded-2xl border border-sand bg-white">
        <div
          aria-hidden="true"
          className={`hidden gap-3 border-b border-sand px-4 py-2 text-xs font-medium text-cocoa ${ROW_GRID}`}
        >
          <span>Sale</span>
          <span>Date and time</span>
          <span>Items</span>
          <span>Payment</span>
          <span className="text-right">Total</span>
          <span />
        </div>
        <ul aria-label="Sales" className="divide-y divide-sand/70">
          {sales.map((sale) => (
            <SaleRow
              key={sale.id}
              sale={sale}
              open={openId === sale.id}
              onToggle={() => setOpenId(openId === sale.id ? null : sale.id)}
              onVoided={onVoided}
            />
          ))}
        </ul>
      </div>
      {more.error && <Alert>Couldn't load more sales: {more.error}</Alert>}
      {hasMore && (
        <Button variant="outline" fullWidth={false} loading={more.loading} onClick={loadMore}>
          Load more
        </Button>
      )}
    </div>
  );
}

export default function HistoryTab({ from, to, version, onVoided }) {
  const [searchText, setSearchText] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('completed');
  // Search after the admin stops typing for a moment.
  const search = useDebouncedValue(searchText.trim());

  const filters = useMemo(
    () => ({ from, to, search, method, status }),
    [from, to, search, method, status],
  );

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <label htmlFor="sales-search" className="mb-1 block text-xs font-medium text-cocoa">
            Search
          </label>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-3 left-3 size-5 text-gray-400" />
            <input
              id="sales-search"
              type="search"
              value={searchText}
              maxLength={80}
              placeholder="Sale # or customer name"
              onChange={(event) => setSearchText(event.target.value)}
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>
        <div>
          <label htmlFor="sales-method" className="mb-1 block text-xs font-medium text-cocoa">
            Payment
          </label>
          <select
            id="sales-method"
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            className={inputClass}
          >
            <option value="">All methods</option>
            {PAYMENT_METHODS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sales-status" className="mb-1 block text-xs font-medium text-cocoa">
            Status
          </label>
          <select
            id="sales-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={inputClass}
          >
            {STATUSES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <SaleList
        key={`${JSON.stringify(filters)}:${version}`}
        filters={filters}
        onVoided={onVoided}
      />
    </div>
  );
}
