function formatearTamano(bytes) {
  const num = Number(bytes) || 0;
  if (num >= 1024 * 1024) {
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(num / 1024))} KB`;
}

export default function ModalConfirmacionPreRegistro({
  abierto,
  enviando = false,
  nombreCompleto = '',
  ci = '',
  carreraNombre = '—',
  gestionEtiqueta = '—',
  tramite = 'Trámite Oficial de Ingreso Libre',
  documentosAdjuntos = [],
  onCancelar,
  onConfirmar,
}) {
  if (!abierto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-confirmacion-preregistro"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="border-b border-slate-200 pb-3">
          <h2
            id="titulo-confirmacion-preregistro"
            className="text-lg font-bold text-slate-900 sm:text-xl"
          >
            Confirmar pre-registro
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Verifica que todos tus datos sean correctos. Después de registrar, recibirás un código de pre-registro.
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nombre completo
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{nombreCompleto || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Número de carnet de identidad
            </dt>
            <dd translate="no" className="notranslate mt-0.5 font-mono font-semibold text-slate-900">
              {ci || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Carrera
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{carreraNombre || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Gestión académica
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{gestionEtiqueta || '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Trámite
            </dt>
            <dd className="mt-0.5 font-medium text-slate-900">{tramite}</dd>
          </div>
        </dl>

        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-800">
            Documentos adjuntos ({documentosAdjuntos.length})
          </h3>
          {documentosAdjuntos.length === 0 ? (
            <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
              No se adjuntaron documentos digitales.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {documentosAdjuntos.map((doc) => (
                <li
                  key={doc.id_requisito}
                  className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-950"
                >
                  <span aria-hidden="true" className="mt-0.5 font-bold text-emerald-700">
                    ✓
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{doc.nombreRequisito}</p>
                    <p className="break-all text-slate-600">
                      {doc.nombreArchivo} ({formatearTamano(doc.tamano)})
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={enviando}
            onClick={onCancelar}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            Volver a revisar
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={onConfirmar}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {enviando ? 'Registrando…' : 'Confirmar y enviar'}
          </button>
        </div>
      </div>
    </div>
  );
}
