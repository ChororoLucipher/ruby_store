const VARIANTS = {
  primary:
    'bg-linear-to-b from-ruby-600 to-ruby-800 text-white shadow-md shadow-ruby-900/25 hover:from-ruby-500 hover:to-ruby-700',
  outline: 'border-2 border-ruby-700 bg-white text-ruby-700 hover:bg-ruby-50',
};

export default function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = true,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      {...props}
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition focus-visible:ring-4 focus-visible:ring-ruby-600/30 focus-visible:outline-none disabled:cursor-wait disabled:opacity-75 ${fullWidth ? 'w-full' : ''} ${VARIANTS[variant]} ${className}`}
    >
      {loading && (
        <span
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
