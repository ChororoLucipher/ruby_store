import Skeleton from './Skeleton.jsx';

const WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'];

// Tailwind needs whole class names, so each breakpoint is spelled out.
const SWITCH = {
  sm: { table: 'hidden sm:block', cards: 'sm:hidden' },
  md: { table: 'hidden md:block', cards: 'md:hidden' },
  lg: { table: 'hidden lg:block', cards: 'lg:hidden' },
};

// Placeholder for a table: rows of bars from the breakpoint up, stacked cards
// below it (the same switch the real tables make).
export default function TableSkeleton({ columns = 4, rows = 5, breakpoint = 'md' }) {
  const columnList = Array.from({ length: columns }, (_, index) => index);
  const rowList = Array.from({ length: rows }, (_, index) => index);
  return (
    <>
      <div
        className={`${SWITCH[breakpoint].table} overflow-hidden rounded-2xl border border-sand bg-white`}
      >
        <div className="flex gap-6 bg-cream px-4 py-3.5">
          {columnList.map((column) => (
            <div key={column} className="flex-1">
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
        {rowList.map((row) => (
          <div key={row} className="flex gap-6 border-t border-sand/70 px-4 py-4">
            {columnList.map((column) => (
              <div key={column} className="flex-1">
                <Skeleton className={`h-3.5 ${WIDTHS[(row + column) % WIDTHS.length]}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <ul className={`${SWITCH[breakpoint].cards} space-y-3`}>
        {rowList.slice(0, 4).map((row) => (
          <li key={row} className="rounded-2xl border border-sand bg-white p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="mt-2 h-3 w-1/2" />
            <Skeleton className="mt-4 h-3 w-1/3" />
          </li>
        ))}
      </ul>
    </>
  );
}
