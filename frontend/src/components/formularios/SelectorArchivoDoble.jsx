import { useRef } from 'react';

export default function SelectorArchivoDoble({
  archivo = null,
  optimizando = false,
  disabled = false,
  textoAyuda = 'PDF máx. 2 MB · imágenes optimizadas hasta 1400 px',
  ocultarResumenArchivo = false,
  onSeleccionarArchivo,
}) {
  const inputArchivoRef = useRef(null);
  const inputCamaraRef = useRef(null);
  const bloqueado = Boolean(disabled || optimizando);

  const manejarCambio = (evento) => {
    const file = evento.target.files?.[0] ?? null;
    evento.target.value = '';
    onSeleccionarArchivo?.(file);
  };

  return (
    <div className="min-w-0">
      <input
        ref={inputArchivoRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={bloqueado}
        onChange={manejarCambio}
      />
      <input
        ref={inputCamaraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={bloqueado}
        onChange={manejarCambio}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          disabled={bloqueado}
          onClick={() => inputArchivoRef.current?.click()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-blue-600 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4 shrink-0"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <polyline points="9 15 12 12 15 15" />
          </svg>
          <span>{archivo ? 'Reemplazar archivo' : 'Subir archivo / PDF'}</span>
        </button>

        <button
          type="button"
          disabled={bloqueado}
          onClick={() => inputCamaraRef.current?.click()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4 shrink-0"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <span>Tomar foto</span>
        </button>
      </div>

      {(!ocultarResumenArchivo || optimizando) && (
        <p className="mt-1.5 break-all text-xs text-slate-600">
          {optimizando
            ? 'Optimizando imagen…'
            : archivo
              ? `${archivo.name} · ${(archivo.size / 1024).toFixed(0)} KB`
              : textoAyuda}
        </p>
      )}
    </div>
  );
}
