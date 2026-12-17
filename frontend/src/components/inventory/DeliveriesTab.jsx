import { useCallback, useState } from 'react';
import useLoader from '../../hooks/useLoader.js';
import * as inventoryService from '../../services/inventoryService.js';
import { formatDay } from '../../utils/dates.js';
import { formatCents } from '../../utils/money.js';
import { ChevronDownIcon } from '../ui/icons.jsx';
import ListSkeleton from '../ui/ListSkeleton.jsx';
import LoadState from '../ui/LoadState.jsx';

const inputClass =
  'h-11 w-full rounded-xl border border-sand bg-white px-3 text-sm focus:border-ruby-600 focus:ring-4 focus:ring-ruby-600/15 focus:outline-none';

export default function DeliveriesTab({ suppliers, version }) {
  const [supplierId, setSupplierId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [openId, setOpenId] = useState(null);

  const load = useCallback(
    () => inventoryService.listDeliveries({ supplierId, from, to }),
    [supplierId, from, to],
  );
  const { data, status, error, reload } = useLoader(
    load,
    version,
    `deliveries:${supplierId}:${from}:${to}`,
  );
  const deliveries = data?.deliveries ?? [];

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="delivery-supplier" className="mb-1 block text-xs font-medium text-cocoa">
            Supplier
          </label>
          <select
            id="delivery-supplier"
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
            className={inputClass}
          >
            <option value="">All suppliers</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="delivery-from" className="mb-1 block text-xs font-medium text-cocoa">
            From
          </label>
          <input
            id="delivery-from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="delivery-to" className="mb-1 block text-xs font-medium text-cocoa">
            To
          </label>
          <input
            id="delivery-to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {data && (
        <p className="mb-3 text-sm text-gray-600">
          {formatDay(data.from, { withYear: true })} – {formatDay(data.to, { withYear: true })}
          {!from && !to && ' (last 30 days)'}
        </p>
      )}

      <LoadState
        status={status}
        error={error}
        what="deliveries"
        onRetry={reload}
        skeleton={<ListSkeleton rows={5} />}
      />

      {status === 'ready' && deliveries.length === 0 && (
        <p className="rounded-2xl border border-dashed border-sand bg-white px-6 py-12 text-center text-gray-700">
          No deliveries in this period.
        </p>
      )}

      {status === 'ready' && deliveries.length > 0 && (
        <ul className="divide-y divide-sand/70 overflow-hidden rounded-2xl border border-sand bg-white">
          {deliveries.map((delivery) => {
            const open = openId === delivery.id;
            return (
              <li key={delivery.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : delivery.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-ruby-50/50"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-gray-900">
                      {formatDay(delivery.receivedOn)} · {delivery.supplier?.name}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {delivery.itemCount} {delivery.itemCount === 1 ? 'item' : 'items'}
                      {delivery.reference && ` · ${delivery.reference}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-sm font-medium">
                    {formatCents(delivery.totalCents)}
                    <ChevronDownIcon className={`size-4 transition ${open ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {open && (
                  <div className="space-y-1 bg-cream/70 px-4 py-3 text-sm">
                    <ul>
                      {delivery.items.map((item) => (
                        <li key={item.id} className="flex justify-between gap-3 py-0.5">
                          <span>
                            {item.quantity} × {item.name} @ {formatCents(item.unitCostCents)}
                          </span>
                          <span>{formatCents(item.lineTotalCents)}</span>
                        </li>
                      ))}
                    </ul>
                    {delivery.note && <p className="text-gray-600">Note: {delivery.note}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
