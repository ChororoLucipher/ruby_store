import CardsSkeleton from '../ui/CardsSkeleton.jsx';
import Skeleton from '../ui/Skeleton.jsx';

const BAR_HEIGHTS = ['h-[40%]', 'h-[65%]', 'h-[50%]', 'h-[80%]', 'h-[60%]', 'h-[30%]', 'h-[45%]'];

// Placeholder in the shape of the sales summary: cards, the daily chart,
// payment methods and best sellers.
export default function SummarySkeleton() {
  return (
    <div className="space-y-4">
      <CardsSkeleton count={4} className="grid grid-cols-2 gap-3 lg:grid-cols-4" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-sand bg-white p-4">
          <Skeleton className="mb-4 h-4 w-28" />
          <div className="flex h-44 items-end gap-2 border-b border-sand">
            {BAR_HEIGHTS.map((height, index) => (
              <Skeleton key={index} className={`flex-1 rounded-b-none ${height}`} />
            ))}
          </div>
        </div>
        <div className="space-y-4 rounded-2xl border border-sand bg-white p-4">
          <Skeleton className="h-4 w-36" />
          {[0, 1, 2].map((row) => (
            <div key={row}>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="mt-2 h-1.5 w-2/3 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-sand bg-white p-4">
        <Skeleton className="mb-4 h-4 w-24" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex gap-4 border-t border-sand/70 py-3">
            <Skeleton className={`h-3.5 ${row % 2 ? 'w-1/3' : 'w-2/5'}`} />
            <span className="flex-1" />
            <Skeleton className="h-3.5 w-10" />
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-14" />
          </div>
        ))}
      </div>
    </div>
  );
}
