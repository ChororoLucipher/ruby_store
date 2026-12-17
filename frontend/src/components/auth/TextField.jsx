import { useId } from 'react';

// Input with a leading icon. The label is visually hidden (the placeholder
// shows it) but still read by screen readers.
export default function TextField({
  label,
  icon: Icon,
  error,
  trailing,
  className = '',
  ...inputProps
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-cocoa" />
        )}
        <input
          id={id}
          placeholder={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`h-12 w-full rounded-xl border bg-white pr-12 pl-12 text-base text-gray-900 shadow-sm transition placeholder:text-gray-500 focus:ring-4 focus:outline-none ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
              : 'border-sand focus:border-ruby-600 focus:ring-ruby-600/15'
          }`}
          {...inputProps}
        />
        {trailing && <div className="absolute top-1/2 right-2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 pl-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
