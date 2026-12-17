import { formatDay } from '../../utils/dates.js';
import { formatCents } from '../../utils/money.js';
import StockBadge from '../products/StockBadge.jsx';
import Panel from './Panel.jsx';

const itemName = (item) =>
  item.variantName ? `${item.productName} · ${item.variantName}` : item.productName;

// Items that are out or running low, and the latest deliveries.
export default function StockPanel({ stockAlerts, latestDeliveries }) {
  const more = stockAlerts.total - stockAlerts.items.length;
  return (
    <Panel id="stock-heading" title="Stock alerts" link="/inventory" linkText="View inventory">
      {stockAlerts.items.length === 0 ? (
        <p className="text-sm text-gray-600">Nothing is low or out of stock.</p>
      ) : (
        <ul className="divide-y divide-sand/70 text-sm">
          {stockAlerts.items.map((item) => (
            <li key={item.variantId} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate">{itemName(item)}</span>
              <StockBadge status={item.status} quantity={item.stockQuantity} />
            </li>
          ))}
        </ul>
      )}
      {more > 0 && <p className="mt-1 text-xs text-gray-600">+{more} more in Inventory</p>}

      <h3 className="mt-5 mb-1 text-sm font-semibold text-gray-900">Latest deliveries</h3>
      {latestDeliveries.length === 0 ? (
        <p className="text-sm text-gray-600">No deliveries yet.</p>
      ) : (
        <ul className="divide-y divide-sand/70 text-sm">
          {latestDeliveries.map((delivery) => (
            <li key={delivery.id} className="flex justify-between gap-3 py-2">
              <span className="min-w-0 truncate">
                {formatDay(delivery.receivedOn)} · {delivery.supplierName}
              </span>
              <span className="font-medium">{formatCents(delivery.totalCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
