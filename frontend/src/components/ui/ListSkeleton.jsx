import Skeleton from './Skeleton.jsx';

// Placeholder for a list of expandable rows (sales, deliveries): two lines on
// the left and an amount on the right. framed={false} drops the card border
// for lists that already sit inside a card.
export default function ListSkeleton({ rows = 5, framed = true }) {
  return (
    <ul
      className={`divide-y divide-sand/70 ${framed ? 'overflow-hidden rounded-2xl border border-sand bg-white' : ''}`}
    >
      {Array.from({ length: rows }, (_, row) => (
        <li key={row} className="flex items-center justify-between gap-4 px-4 py-3.5">
          <span className="flex-1">
            <Skeleton className={`h-3.5 ${row % 2 ? 'w-1/3' : 'w-2/5'}`} />
            <Skeleton className="mt-2 h-3 w-1/4" />
          </span>
          <Skeleton className="h-4 w-16" />
        </li>
      ))}
    </ul>
  );
}
