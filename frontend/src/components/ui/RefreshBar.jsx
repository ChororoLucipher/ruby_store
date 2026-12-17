import { useAnyRefreshing } from '../../hooks/useLoader.js';

// Thin bar across the top of the page while a screen refreshes data it
// already shows. It is only a visual hint, so screen readers skip it.
export default function RefreshBar() {
  const refreshing = useAnyRefreshing();
  if (!refreshing) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="refresh-bar"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-ruby-100"
    >
      <div className="h-full w-1/3 animate-refresh rounded-full bg-ruby-600 motion-reduce:ml-0 motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  );
}
