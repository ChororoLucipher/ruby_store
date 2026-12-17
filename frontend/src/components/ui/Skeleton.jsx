// A grey placeholder shape that pulses while content loads. Size it with
// className (height, width, rounding). Still when the system asks for less motion.
export default function Skeleton({ className = '' }) {
  return (
    <span
      className={`block animate-pulse rounded-md bg-sand/70 motion-reduce:animate-none ${className}`}
    />
  );
}
