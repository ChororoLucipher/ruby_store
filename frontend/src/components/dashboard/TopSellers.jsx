import Panel from './Panel.jsx';

// The 5 items sold most in the last 7 days.
export default function TopSellers({ items }) {
  return (
    <Panel id="top-heading" title="Top sellers, last 7 days" link="/sales" linkText="Sales">
      {items.length === 0 ? (
        <p className="text-sm text-gray-600">No sales in the last 7 days.</p>
      ) : (
        <ol className="divide-y divide-sand/70 text-sm">
          {items.map((item, index) => (
            <li key={item.variantId} className="flex justify-between gap-3 py-2">
              <span className="min-w-0 truncate">
                <span className="mr-2 text-cocoa">{index + 1}</span>
                {item.productName}
                {item.variantName && <span className="text-gray-500"> · {item.variantName}</span>}
              </span>
              <span className="whitespace-nowrap">
                {item.quantity.toLocaleString('en-PH')} sold
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
