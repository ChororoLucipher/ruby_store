import Skeleton from './Skeleton.jsx';

// Placeholder for a row of summary cards. Pass the grid classes the real
// cards use, so the page doesn't jump when they arrive.
export default function CardsSkeleton({ count, className }) {
  return (
    <div aria-hidden="true" className={className}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-2xl border border-sand bg-white p-4">
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="mt-3 h-6 w-3/4" />
        </div>
      ))}
    </div>
  );
}
