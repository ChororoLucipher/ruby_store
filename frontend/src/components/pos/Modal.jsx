import { useEffect, useId, useRef } from 'react';
import { XIcon } from '../ui/icons.jsx';

// Centered dialog (full screen on phones). Escape and the backdrop close it.
export default function Modal({ title, onClose, busy = false, children }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    panelRef.current?.querySelector('input, select, button:not([data-close])')?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => !busy && onClose()}
        className="absolute inset-0 hidden cursor-default bg-gray-900/40 sm:block"
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-sand px-5 py-4">
          <h2 id={titleId} className="font-display text-xl text-ruby-800">
            {title}
          </h2>
          <button
            type="button"
            data-close
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg p-2 text-gray-600 hover:bg-ruby-50"
          >
            <XIcon className="size-6" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </section>
    </div>
  );
}
