export default function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream" role="status">
      <span className="size-10 animate-spin rounded-full border-4 border-ruby-700 border-t-transparent" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
