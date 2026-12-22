import { useToast, useToastState } from '../../context/ToastContext';

const ESTILOS_POR_TIPO = {
  success: {
    bg: 'bg-emerald-600 text-white',
    role: 'status',
    icono: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
      </svg>
    ),
  },
  error: {
    bg: 'bg-red-600 text-white',
    role: 'alert',
    icono: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
      </svg>
    ),
  },
  warning: {
    bg: 'bg-amber-600 text-white',
    role: 'alert',
    icono: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008ZM10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      </svg>
    ),
  },
  info: {
    bg: 'bg-blue-600 text-white',
    role: 'status',
    icono: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
      </svg>
    ),
  },
};

export default function ToastContainer() {
  const toasts = useToastState();
  const { dismiss } = useToast();

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-4 right-4 z-[70] flex flex-col gap-2.5 sm:bottom-auto sm:left-auto sm:right-4 sm:top-4 sm:w-full sm:max-w-sm"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {toasts.map((item) => {
        const config = ESTILOS_POR_TIPO[item.tipo] ?? ESTILOS_POR_TIPO.info;
        return (
          <div
            key={item.id}
            role={config.role}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 shadow-lg ring-1 ring-black/10 ${config.bg} ${item.saliendo ? 'toast-exit' : 'toast-enter'}`}
          >
            {config.icono}
            <p className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">
              {item.mensaje}
            </p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Cerrar notificación"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/90 transition hover:bg-white/20 hover:text-white focus-visible:outline-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );
}
