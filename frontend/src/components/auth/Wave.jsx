// Decorative red band with a gold ribbon, as in the approved mockup.
// position="top" curves down from the top edge; "bottom" curves up from the bottom.
export default function Wave({ position = 'top', className = '' }) {
  const flip = position === 'bottom' ? 'rotate-180' : '';
  return (
    <svg
      viewBox="0 0 400 80"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none block w-full ${flip} ${className}`}
    >
      <path d="M0 0H400V34C300 70 150 18 0 58Z" className="fill-ruby-700" />
      <path d="M0 0H400V22C300 54 150 6 0 42Z" className="fill-ruby-800" />
      <path
        d="M0 58C150 18 300 70 400 34"
        fill="none"
        strokeWidth="5"
        className="stroke-gold-400"
      />
      <path
        d="M0 66C140 30 290 80 400 44"
        fill="none"
        strokeWidth="1.5"
        className="stroke-gold-300"
      />
    </svg>
  );
}
