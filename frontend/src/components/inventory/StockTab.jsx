import { useState } from 'react';
import { formatDay } from '../../utils/dates.js';
import { filterStockItems } from '../../utils/filters.js';
import CardsSkeleton from '../ui/CardsSkeleton.jsx';
import TableSkeleton from '../ui/TableSkeleton.jsx';
import { formatCents } from '../../utils/money.js';
import StockBadge from '../products/StockBadge.jsx';
import { SearchIcon } from '../ui/icons.jsx';
import LoadState from '../ui/LoadState.jsx';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'low', label: 'Low' },
  { value: 'out', label: 'Out' },
];

function SummaryCard({ label, value, tone = 'text-gray-900', note }) {
  return (
    <div className="rounded-xl border border-sand bg-white px-4 py-3">
      <p className="text-xs text-gray-600">{label}</p>
      <p className={`text-xl font-semibold ${tone}`}>{value}</p>
      {note && <p className="text-xs text-gray-500">{note}</p>}
    </div>
  );
}

function lastStockIn(item) {
  if (!item.lastStockIn) return '—';
  return `${formatDay(item.lastStockIn.date)} · ${item.lastStockIn.supplierName}`;
}

// inventory: the useLoader result for the whole stock list (loaded once by the
// page); search and filters are applied on screen.
export default function StockTab({ categories, inventory, onShowHistory }) {
  const [searchInput, setSearchInput] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');

  const { data, status: loadStatus, error, reload } = inventory;
  const summary = data?.summary;
  const items = filterStockItems(data?.items ?? [], { search: searchInput, categoryId, status });

  return (
    <div>
      {!summary && loadStatus === 'loading' && (
        <CardsSkeleton count={3} className="mb-4 grid gap-3 sm:grid-cols-3" />
      )}
      {summary && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <SummaryCard
            label="Stock value (at cost)"
            value={formatCents(summary.valueCents)}
            note={
              summary.missingCostCount > 0
                ? `${summary.missingCostCount} in-stock ${summary.missingCostCount === 1 ? 'item has' : 'items have'} no cost yet`
                : null
            }
          />
          <SummaryCard
            label="Low stock"
            value={`${summary.lowCount} ${summary.lowCount === 1 ? 'item' : 'items'}`}
            tone="text-amber-800"
          />
          <SummaryCard
            label="Out of stock"
            value={`${summary.outCount} ${summary.outCount === 1 ? 'item' : 'items'}`}
            tone="text-red-700"
          />
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="stock-search" className="sr-only">
            Search stock
          </label>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-500" />
          <input
            id="stock-search"
            type="search"
            placeholder="Search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="h-11 w-full rounded-xl border border-sand bg-white pr-3 pl-10 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none"
          />
        </div>
        <div className="flex gap-3">
          <label htmlFor="stock-category" className="sr-only">
            Category
          </label>
          <select
            id="stock-category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none sm:w-44 sm:flex-none"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <div role="group" aria-label="Stock level" className="flex shrink-0 gap-1.5">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value || 'all'}
                type="button"
                aria-pressed={status === filter.value}
                onClick={() => setStatus(filter.value)}
                className={`h-11 rounded-full border px-3 text-sm ${
                  status === filter.value
                    ? 'border-ruby-700 bg-ruby-700 text-white'
                    : 'border-sand bg-white text-cocoa hover:border-ruby-600'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <LoadState
        status={loadStatus}
        error={error}
        what="stock"
        onRetry={reload}
        skeleton={<TableSkeleton columns={7} rows={6} />}
      />

      {loadStatus === 'ready' && items.length === 0 && (
        <p className="rounded-2xl border border-dashed border-sand bg-white px-6 py-12 text-center text-gray-700">
          {searchInput.trim() || categoryId || status
            ? 'No items match your filters.'
            : 'No products yet. Add some on the Products page.'}
        </p>
      )}

      {loadStatus === 'ready' && items.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-sand bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-cocoa">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Item
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    On hand
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Alert at
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Cost
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Value
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Last stock-in
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70">
                {items.map((item) => (
                  <tr
                    key={item.variantId}
                    onClick={() => onShowHistory(item)}
                    className="cursor-pointer hover:bg-ruby-50/50"
                  >
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onShowHistory(item);
                        }}
                        aria-label={`History of ${item.name}`}
                        className="text-left font-medium text-gray-900 hover:text-ruby-700"
                      >
                        {item.name}
                      </button>
                    </td>
                    <td className="px-4 py-3">{item.category?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <StockBadge status={item.stockStatus} quantity={item.stockQuantity} />
                    </td>
                    <td className="px-4 py-3 text-right">{item.lowStockThreshold}</td>
                    <td className="px-4 py-3 text-right">
                      {item.costCents === null ? '—' : formatCents(item.costCents)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.valueCents === null ? '—' : formatCents(item.valueCents)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600">
                      {lastStockIn(item)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden">
            {items.map((item) => (
              <li key={item.variantId}>
                <button
                  type="button"
                  onClick={() => onShowHistory(item)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-3 text-left active:bg-ruby-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-gray-900">{item.name}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {[
                        item.category?.name,
                        item.costCents !== null && `cost ${formatCents(item.costCents)}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm">
                    <StockBadge
                      status={item.stockStatus}
                      quantity={item.stockQuantity}
                      unit="on hand"
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-gray-500">
            Click an item to see its stock history. Archived products are hidden.
          </p>
        </>
      )}
    </div>
  );
}
