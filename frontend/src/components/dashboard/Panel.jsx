import { Link } from 'react-router-dom';

// White card with a heading and an optional link on the right.
export default function Panel({ id, title, link, linkText, children, className = '' }) {
  return (
    <section
      aria-labelledby={id}
      className={`rounded-2xl border border-sand bg-white p-4 ${className}`}
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id} className="font-semibold text-gray-900">
          {title}
        </h2>
        {link && (
          <Link
            to={link}
            className="text-sm font-medium whitespace-nowrap text-ruby-700 hover:underline"
          >
            {linkText} <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
