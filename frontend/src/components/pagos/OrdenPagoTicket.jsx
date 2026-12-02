import { formatearFecha } from '../../utils/fechas';

function formatearMonto(monto) {
  return Number(monto ?? 0).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function OrdenPagoTicket({ orden }) {
  const postulante = orden?.expediente?.postulante;

  return (
    <section
      id="orden-pago-ticket"
      className="mx-auto mt-4 max-w-2xl rounded-lg border border-slate-300 bg-white p-4 text-slate-800 shadow-sm sm:p-8"
    >
      <style>{`@media print { @page { size: A4 portrait; margin: 14mm; } body * { visibility: hidden !important; } #orden-pago-ticket, #orden-pago-ticket * { visibility: visible !important; } #orden-pago-ticket { position: absolute; left: 0; top: 0; width: 100%; border: 0; box-shadow: none; } }`}</style>

      <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-blue-700 pb-4">
        <div className="min-w-0">
          <p className="text-xl font-bold text-blue-700">FICH · UAGRM</p>
          <p className="break-words text-xs text-slate-500">
            Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones
          </p>
        </div>
        <div className="w-full text-left sm:w-auto sm:shrink-0 sm:text-right">
          <p className="text-sm font-semibold">
            ORDEN DE PAGO{orden?.etapa_orden ? ` #${orden.etapa_orden}` : ''}
          </p>
          <p translate="no" className="notranslate text-sm">{orden?.numero_orden ?? '—'}</p>
          <p className="text-xs text-slate-500">Fecha: {formatearFecha(orden?.created_at)}</p>
        </div>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Datos del postulante
          </p>
          <p className="mt-2 break-words text-sm">
            Nombre: {postulante ? `${postulante.nombres} ${postulante.apellidos}` : '—'}
          </p>
          <p className="text-sm">C.I.: <span translate="no" className="notranslate">{postulante?.ci ?? '—'}</span></p>
          <p className="text-sm">Expediente: <span translate="no" className="notranslate break-all">{orden?.expediente?.codigo_expediente ?? '—'}</span></p>
          <p className="break-words text-sm">Carrera: {orden?.expediente?.carrera?.nombre ?? '—'}</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Datos de la orden
          </p>
          <p className="mt-2 text-sm">Número: <span translate="no" className="notranslate break-all">{orden?.numero_orden ?? '—'}</span></p>
          <p className="break-words text-sm">Modalidad: {orden?.modalidad_label ?? 'Semestralizada'}</p>
          {orden?.numero_registro && (
            <p className="text-sm">
              N° de Registro: <span translate="no" className="notranslate font-medium">{orden.numero_registro}</span>
            </p>
          )}
          <p className="text-sm">Estado: {orden?.estado ?? '—'}</p>
          <p className="text-sm">Gestión presencial: pago en ventanilla</p>
        </div>
      </div>

      <h3 className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Detalle de conceptos
      </h3>
      <div className="mt-2 w-full overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border border-slate-300 bg-slate-100">
            <th className="border border-slate-300 px-3 py-2">Concepto</th>
            <th className="border border-slate-300 px-3 py-2 text-right">Monto (Bs.)</th>
          </tr>
        </thead>
        <tbody>
          {(orden?.conceptos ?? []).map((concepto) => (
            <tr key={concepto.pivot?.id_detalle ?? concepto.id_concepto}>
              <td className="border border-slate-300 px-3 py-2">
                {concepto.nombre ?? '—'}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {formatearMonto(concepto.pivot?.monto ?? concepto.monto)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-slate-50">
            <td className="border border-slate-300 px-3 py-2 font-bold">Total</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-bold">
              {formatearMonto(orden?.monto_total)}
            </td>
          </tr>
        </tfoot>
        </table>
      </div>

      <p className="mt-4 text-sm text-slate-600">
        Presente esta orden en ventanilla para realizar el pago de forma presencial.
      </p>

      <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-10">
        <div>
          <div className="border-t border-slate-500 pt-2 text-xs text-slate-600">
            Firma del postulante
          </div>
        </div>
        <div>
          <div className="border-t border-slate-500 pt-2 text-xs text-slate-600">
            Firma del encargado
          </div>
        </div>
      </div>
    </section>
  );
}
