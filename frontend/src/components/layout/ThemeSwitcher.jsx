import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

const TEMAS = [
  {
    value: 'adultos',
    label: 'Tema Adultos',
    descripcion: 'Azul marino institucional FICH',
    color: '#1e3a8a',
  },
  {
    value: 'jovenes',
    label: 'Tema Jóvenes',
    descripcion: 'Azul/cian universitario vibrante',
    color: '#2563eb',
  },
  {
    value: 'ninos',
    label: 'Tema Niños',
    descripcion: 'Turquesa alegre y bordes redondeados',
    color: '#0d9488',
  },
];

const MODOS = [
  { value: 'light', label: 'Día' },
  { value: 'dark', label: 'Noche' },
  { value: 'auto', label: 'Auto' },
];

function Icono({ nombre, className = 'h-5 w-5' }) {
  const trazos = {
    sol: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </>
    ),
    luna: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
    paleta: (
      <>
        <path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H18a3 3 0 0 0 3-3c0-5-4-9-9-9Z" />
        <circle cx="7.5" cy="11" r="1" />
        <circle cx="10" cy="7.5" r="1" />
        <circle cx="15" cy="8" r="1" />
      </>
    ),
    lupa: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M8.5 10.5h4m-2-2v4" strokeWidth="1.5" />
        <path d="m16 16 5 5" />
      </>
    ),
  };

  if (nombre === 'contraste') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="white" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 3a9 9 0 0 0 0 18V3Z" fill="#111827" />
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {trazos[nombre]}
    </svg>
  );
}

function BotonIcono({ label, expanded, onClick, children, pressed, variant }) {
  const estilo = variant === 'dark'
    ? 'border-white/40 text-white hover:bg-white/15 focus-visible:outline-white'
    : 'border-slate-300 text-slate-700 hover:bg-slate-100 focus-visible:outline-blue-600 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      aria-pressed={pressed}
      title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${estilo}`}
    >
      {children}
    </button>
  );
}

export default function ThemeSwitcher({ variant = 'light' }) {
  const {
    tema,
    setTema,
    modo,
    modoPreferencia,
    setModoPreferencia,
    tamanoFuente,
    setTamanoFuente,
    aumentarFuente,
    disminuirFuente,
    restablecerFuente,
    restablecer,
    altoContraste,
    setAltoContraste,
  } = useTheme();
  const [popover, setPopover] = useState(null);
  const contenedor = useRef(null);
  const esOscuro = variant === 'dark';

  useEffect(() => {
    const cerrarAlHacerClickFuera = (evento) => {
      if (contenedor.current && !contenedor.current.contains(evento.target)) {
        setPopover(null);
      }
    };
    const cerrarConEscape = (evento) => {
      if (evento.key === 'Escape') setPopover(null);
    };
    document.addEventListener('mousedown', cerrarAlHacerClickFuera);
    document.addEventListener('keydown', cerrarConEscape);
    return () => {
      document.removeEventListener('mousedown', cerrarAlHacerClickFuera);
      document.removeEventListener('keydown', cerrarConEscape);
    };
  }, []);

  const alternarPopover = (nombre) => {
    setPopover((actual) => (actual === nombre ? null : nombre));
  };

  return (
    <div ref={contenedor} className="flex flex-wrap items-center gap-1 sm:gap-1.5">
      <div
        role="group"
        aria-label="Modo de iluminación: Día, Noche o Automático"
        className={`inline-flex rounded-full border-2 p-0.5 text-xs font-semibold ${
          esOscuro
            ? 'border-white/40 bg-black/20 text-white'
            : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
        }`}
      >
        {MODOS.map((opcion) => {
          const activo = modoPreferencia === opcion.value;
          return (
            <button
              key={opcion.value}
              type="button"
              onClick={() => setModoPreferencia(opcion.value)}
              aria-pressed={activo}
              title={
                opcion.value === 'auto'
                  ? `Automático según horario (18:30–06:30 Noche · actual: ${modo === 'dark' ? 'Noche' : 'Día'})`
                  : `Modo ${opcion.label}`
              }
              className={`rounded-full px-2.5 py-1.5 transition ${
                activo
                  ? esOscuro
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'bg-blue-600 text-white shadow-xs'
                  : 'hover:bg-black/10 dark:hover:bg-white/10'
              }`}
            >
              {opcion.label}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <BotonIcono
          label="Temas (Niños, Jóvenes, Adultos)"
          expanded={popover === 'temas'}
          onClick={() => alternarPopover('temas')}
          variant={variant}
        >
          <Icono nombre="paleta" />
        </BotonIcono>
        {popover === 'temas' && (
          <section className="theme-surface fixed left-3 right-3 top-20 z-50 max-h-[75vh] w-auto overflow-y-auto rounded-xl border p-3 text-slate-800 shadow-xl xl:absolute xl:left-auto xl:right-0 xl:top-full xl:mt-2 xl:max-h-none xl:w-72">
            <h2 className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Temas por Segmento
            </h2>
            <div className="space-y-1">
              {TEMAS.map((opcion) => (
                <button
                  key={opcion.value}
                  type="button"
                  onClick={() => {
                    setTema(opcion.value);
                    setPopover(null);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-pressed={tema === opcion.value}
                >
                  <span
                    className="h-5 w-5 shrink-0 rounded-full border border-black/10"
                    style={{ backgroundColor: opcion.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{opcion.label}</span>
                    <span className="block text-[11px] text-slate-500">{opcion.descripcion}</span>
                  </span>
                  {tema === opcion.value && (
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-emerald-600" aria-label="Activo">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4 10 4 4 8-8" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                restablecer();
                setPopover(null);
              }}
              className="mt-2 min-h-9 w-full rounded-md border-2 border-slate-300 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200"
            >
              Restablecer apariencia
            </button>
          </section>
        )}
      </div>

      <div className="relative">
        <BotonIcono
          label={`Escalado tipográfico WCAG (${tamanoFuente}%)`}
          expanded={popover === 'fuente'}
          onClick={() => alternarPopover('fuente')}
          variant={variant}
        >
          <Icono nombre="lupa" />
        </BotonIcono>
        {popover === 'fuente' && (
          <section className="theme-surface fixed left-3 right-3 top-20 z-50 max-h-[75vh] w-auto overflow-y-auto rounded-xl border p-4 text-slate-800 shadow-xl xl:absolute xl:left-auto xl:right-0 xl:top-full xl:mt-2 xl:max-h-none xl:w-72">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Escalado tipográfico (WCAG)</h2>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold dark:bg-slate-800" aria-live="polite">
                {tamanoFuente}%
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={disminuirFuente}
                className="flex-1 rounded-md border-2 border-slate-300 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-600"
              >
                A-
              </button>
              <button
                type="button"
                onClick={restablecerFuente}
                className="flex-1 rounded-md border-2 border-slate-300 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-600"
              >
                A (100%)
              </button>
              <button
                type="button"
                onClick={aumentarFuente}
                className="flex-1 rounded-md border-2 border-slate-300 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-600"
              >
                A+
              </button>
            </div>
            <input
              type="range"
              min="90"
              max="125"
              step="5"
              value={tamanoFuente}
              onChange={(evento) => setTamanoFuente(Number(evento.target.value))}
              aria-label="Tamaño de letra"
              className="mt-3 w-full"
            />
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>90%</span>
              <span>125%</span>
            </div>
          </section>
        )}
      </div>

      <BotonIcono
        label={altoContraste ? 'Desactivar alto contraste (WCAG)' : 'Activar alto contraste (WCAG)'}
        pressed={altoContraste}
        onClick={() => setAltoContraste(!altoContraste)}
        variant={variant}
      >
        <Icono nombre="contraste" />
      </BotonIcono>
    </div>
  );
}
