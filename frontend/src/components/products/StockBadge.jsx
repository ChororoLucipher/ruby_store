const STYLES = {
  low: 'bg-amber-100 text-amber-900',
  out: 'bg-red-100 text-red-800',
};

// Stock count with a "Low" / "Out" badge when it needs attention.
export default function StockBadge({ status, quantity, unit }) {
  if (status === 'ok') {
    return (
      <span>
        {quantity}
        {unit && <span className="text-gray-500"> {unit}</span>}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${STYLES[status]}`}
    >
      {status === 'low' ? `Low · ${quantity}` : 'Out of stock'}
    </span>
  );
}
