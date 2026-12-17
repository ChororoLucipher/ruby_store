import Skeleton from '../ui/Skeleton.jsx';

// Placeholder product tiles, in the same grid as the real ones.
export default function TileGridSkeleton({ count = 12 }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="rounded-xl border border-sand bg-white p-3">
          <Skeleton className={`h-3.5 ${index % 3 === 1 ? 'w-2/3' : 'w-4/5'}`} />
          <Skeleton className="mt-2 h-3 w-1/2" />
          <Skeleton className="mt-5 h-3 w-1/3" />
        </li>
      ))}
    </ul>
  );
}
