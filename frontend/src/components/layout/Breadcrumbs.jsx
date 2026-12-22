import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export default function Breadcrumbs({ items = [], className = '' }) {
  if (!Array.isArray(items) || items.length === 0) return null;

  return (
    <nav
      aria-label="Ruta de navegación"
      className={`flex flex-wrap items-center gap-1.5 text-xs text-slate-500 ${className}`.trim()}
    >
      {items.map((item, idx) => {
        const esUltimo = idx === items.length - 1;
        return (
          <Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && (
              <span aria-hidden="true" className="select-none text-slate-400">
                ›
              </span>
            )}
            {esUltimo ? (
              <span
                aria-current="page"
                translate={item.noTranslate ? 'no' : undefined}
                className={`font-semibold text-slate-800 ${item.noTranslate ? 'notranslate' : ''}`.trim()}
              >
                {item.label}
              </span>
            ) : item.to ? (
              <Link
                to={item.to}
                className="font-medium text-slate-600 transition hover:text-blue-700 hover:underline"
              >
                {item.label}
              </Link>
            ) : item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                className="font-medium text-slate-600 transition hover:text-blue-700 hover:underline"
              >
                {item.label}
              </button>
            ) : (
              <span className="font-medium text-slate-600">{item.label}</span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
