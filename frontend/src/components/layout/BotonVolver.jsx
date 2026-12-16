import { useNavigate } from 'react-router-dom';

/**
 * Botón consistente de navegación hacia atrás o cierre de subvista de detalle.
 */
export default function BotonVolver({ onClick, to = '/admin', label = 'Volver', className = '' }) {
  const navigate = useNavigate();

  const manejarClick = () => {
    if (typeof onClick === 'function') {
      onClick();
      return;
    }

    if (window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }

    navigate(to);
  };

  return (
    <button
      type="button"
      onClick={manejarClick}
      className={`inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 ${className}`.trim()}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-4 w-4 shrink-0"
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
      <span>{label}</span>
    </button>
  );
}
