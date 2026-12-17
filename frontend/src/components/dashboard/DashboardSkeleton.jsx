import CardsSkeleton from '../ui/CardsSkeleton.jsx';
import ListSkeleton from '../ui/ListSkeleton.jsx';
import Skeleton from '../ui/Skeleton.jsx';

const BAR_HEIGHTS = ['h-[45%]', 'h-[70%]', 'h-[50%]', 'h-[65%]', 'h-[90%]', 'h-[85%]', 'h-[40%]'];

function PanelSkeleton() {
  return (
    <div className="rounded-2xl border border-sand bg-white p-4">
      <Skeleton className="mb-3 h-4 w-32" />
      <ListSkeleton rows={4} framed={false} />
    </div>
  );
}

// Placeholder in the shape of the dashboard.
export default function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <CardsSkeleton count={4} className="grid grid-cols-2 gap-3 lg:grid-cols-4" />
      <div className="rounded-2xl border border-sand bg-white p-4">
        <Skeleton className="mb-3 h-4 w-32" />
        <Skeleton className="mb-4 h-6 w-48" />
        <div className="flex h-36 items-end gap-3 border-b border-sand">
          {BAR_HEIGHTS.map((height, index) => (
            <Skeleton key={index} className={`flex-1 rounded-b-none ${height}`} />
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((index) => (
          <PanelSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
