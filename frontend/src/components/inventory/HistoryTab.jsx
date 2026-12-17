import { useCallback } from 'react';
import useLoader from '../../hooks/useLoader.js';
import * as inventoryService from '../../services/inventoryService.js';
import { formatDateTime } from '../../utils/dates.js';
import { MOVEMENT_LABELS, movementRef } from '../../utils/movements.js';
import TableSkeleton from '../ui/TableSkeleton.jsx';
import LoadState from '../ui/LoadState.jsx';

const inputClass =
  'h-11 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none';

function Change({ quantity }) {
  return (
    <span className={quantity > 0 ? 'text-green-700' : 'text-red-700'}>
      {quantity > 0 ? `+${quantity}` : `−${Math.abs(quantity)}`}
    </span>
  );
}

export default function HistoryTab({ items, variantId, type, onFilterChange, version }) {
  const load = useCallback(
    () => inventoryService.listMovements({ variantId, type }),
    [variantId, type],
  );
  const {
    data: movements,
    status,
    error,
    reload,
  } = useLoader(load, version, `movements:${variantId}:${type}`);

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="history-item" className="mb-1 block text-xs font-medium text-cocoa">
            Item
          </label>
          <select
            id="history-item"
            value={variantId}
            onChange={(event) => onFilterChange({ item: event.target.value, type })}
            className={inputClass}
          >
            <option value="">All items</option>
            {items.map((item) => (
              <option key={item.variantId} value={item.variantId}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="history-type" className="mb-1 block text-xs font-medium text-cocoa">
            Type
          </label>
          <select
            id="history-type"
            value={type}
            onChange={(event) => onFilterChange({ item: variantId, type: event.target.value })}
            className={inputClass}
          >
            <option value="">All types</option>
            {Object.entries(MOVEMENT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <LoadState
        status={status}
        error={error}
        what="stock history"
        onRetry={reload}
        skeleton={<TableSkeleton columns={6} rows={8} />}
      />

      {status === 'ready' && movements.length === 0 && (
        <p className="rounded-2xl border border-dashed border-sand bg-white px-6 py-12 text-center text-gray-700">
          No stock changes yet.
        </p>
      )}

      {status === 'ready' && movements.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-sand bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-cocoa">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    When
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Item
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Change
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    After
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Reference
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70">
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDateTime(movement.createdAt)}
                    </td>
                    <td className="px-4 py-3">{movement.name}</td>
                    <td className="px-4 py-3">{MOVEMENT_LABELS[movement.type]}</td>
                    <td className="px-4 py-3 text-right font-medium">
                      <Change quantity={movement.quantity} />
                    </td>
                    <td className="px-4 py-3 text-right">{movement.stockAfter}</td>
                    <td className="px-4 py-3 text-gray-600">{movementRef(movement)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden">
            {movements.map((movement) => (
              <li
                key={movement.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-gray-900">
                    {movement.name}
                  </span>
                  <span className="block truncate text-xs text-gray-500">
                    {MOVEMENT_LABELS[movement.type]} · {formatDateTime(movement.createdAt)} ·{' '}
                    {movementRef(movement)}
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <Change quantity={movement.quantity} />
                  <span className="block text-xs text-gray-500">→ {movement.stockAfter}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-gray-500">Showing the latest 200 changes.</p>
        </>
      )}
    </div>
  );
}
