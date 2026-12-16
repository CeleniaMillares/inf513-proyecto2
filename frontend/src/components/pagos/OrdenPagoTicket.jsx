import LogoInstitucional from '../layout/LogoInstitucional';

const ETIQUETAS_ETAPA2 = {
  'análisis de provincia - facultad chaco y otros aranceles': { label: 'Análisis Clínicos', pos: 1 },
  'servicio fotográfico': { label: 'Fotografías', pos: 2 },
  'actualización de datos personales': { label: 'Actualización de Datos Personales', pos: 3 },
  'aporte extraordinario club': { label: 'Aporte al Club "UNIVERSIDAD"', pos: 4 },
  'servicio de orientación vocacional': { label: 'Test Psicotécnico', pos: 5 },
  'matrícula universitaria': { label: 'Matrícula Universitaria', pos: 6 },
};

const VALORES_REFERENCIA_MEDICINA = [
  { label: 'Análisis Clínicos', monto: 170.0 },
  { label: 'Fotografías', monto: 12.0 },
  { label: 'Actualización de Datos Personales', monto: 25.0 },
  { label: 'Aporte al Club "UNIVERSIDAD"', monto: 20.0 },
  { label: 'Test Psicotécnico', monto: 3.0 },
  { label: 'Matrícula Universitaria', monto: 80.0 },
];

function formatearBs(valor) {
  const numero = Number(valor ?? 0);
  if (!Number.isFinite(numero)) return '0.-';
  const redondeado = Math.round(numero * 100) / 100;
  let entero = Math.floor(redondeado + 1e-9);
  let centavos = Math.round((redondeado - entero) * 100);
  if (centavos >= 100) {
    entero += 1;
    centavos = 0;
  }

  if (centavos === 0) {
    return `${entero.toLocaleString('es-BO')}.-`;
  }

  return redondeado.toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function normalizarClave(texto) {
  return String(texto ?? '').trim().toLowerCase();
}

export default function OrdenPagoTicket({ orden }) {
  const postulante = orden?.expediente?.postulante;
  const carrera = orden?.expediente?.carrera;

  const nombreCompleto = `${postulante?.apellidos ?? ''} ${postulante?.nombres ?? ''}`.trim();
  const codigoCarrera = String(carrera?.codigo ?? '').trim();
  const planCarrera = String(carrera?.plan ?? '').trim();
  const codigoPlan = codigoCarrera
    ? (planCarrera ? `${codigoCarrera} - ${planCarrera}` : codigoCarrera)
    : '—';

  const nombreCarrera = String(carrera?.nombre ?? '').trim();
  const nombreCarreraUpper = (nombreCarrera || 'NO ESPECIFICADA').toUpperCase();

  const etapa = Number(orden?.etapa_orden ?? 1);
  const esEtapa2 = etapa === 2;
  const esMedicina =
    orden?.modalidad_pago === 'MEDICINA' ||
    codigoCarrera === '129' ||
    /medicina/i.test(nombreCarrera);

  const gestionTexto = String(
    orden?.expediente?.gestion?.nombre ?? orden?.gestion_nombre ?? ''
  ).trim();
  const coincidenciaAnio = gestionTexto.match(/(20\d{2})/);
  const anioSolo = coincidenciaAnio ? coincidenciaAnio[1] : String(new Date().getFullYear());
  const modalidadIngresoTexto = gestionTexto || '—';

  const numeroRegistroRaw = esEtapa2
    ? String(
        orden?.numero_registro ??
          orden?.expediente?.formulario?.datos_json?.datos_personales?.registro ??
          ''
      ).trim()
    : '';
  const numeroRegistro =
    numeroRegistroRaw !== '' && !/^(DEMO|EXP|PRE)-/i.test(numeroRegistroRaw)
      ? numeroRegistroRaw
      : '';

  const conceptosOrdenados = [...(orden?.conceptos ?? [])].sort((a, b) => {
    if (esEtapa2) {
      const claveA = normalizarClave(a?.nombre);
      const claveB = normalizarClave(b?.nombre);
      const posA = ETIQUETAS_ETAPA2[claveA]?.pos ?? (100 + Number(a?.orden ?? 99));
      const posB = ETIQUETAS_ETAPA2[claveB]?.pos ?? (100 + Number(b?.orden ?? 99));
      if (posA !== posB) return posA - posB;
      return claveA.localeCompare(claveB, 'es');
    }

    const ordenA = Number(a?.orden ?? 99);
    const ordenB = Number(b?.orden ?? 99);
    if (ordenA !== ordenB) return ordenA - ordenB;
    return String(a?.nombre ?? '').localeCompare(String(b?.nombre ?? ''), 'es');
  });

  const mostrarValoresReferenciaMedicina =
    esEtapa2 && esMedicina && conceptosOrdenados.length <= 1;

  return (
    <section
      id="orden-pago-ticket"
      className="mx-auto mt-4 max-w-3xl rounded-lg border border-slate-300 bg-white p-4 text-slate-900 shadow-sm sm:p-8"
    >
      <style>{`@media print { @page { size: A4 portrait; margin: 18mm; } body * { visibility: hidden !important; } #orden-pago-ticket, #orden-pago-ticket * { visibility: visible !important; } #orden-pago-ticket { position: absolute; left: 0; top: 0; width: 100%; border: 0; box-shadow: none; } }`}</style>

      {/* Encabezado institucional */}
      <header className="flex items-center justify-between gap-3 pb-2">
        <div className="flex w-14 shrink-0 justify-start sm:w-16">
          <LogoInstitucional className="h-14 w-14 sm:h-16 sm:w-16" />
        </div>
        <div className="min-w-0 flex-1 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-700 sm:text-sm">
            UNIVERSIDAD AUTÓNOMA "GABRIEL RENÉ MORENO"
          </p>
          <p className="mt-0.5 text-[11px] font-bold uppercase text-blue-700 sm:text-xs">
            FACULTAD INTEGRAL DEL CHACO
          </p>
          {esEtapa2 ? (
            <p className="mt-0.5 text-[11px] font-bold uppercase text-red-600 underline sm:text-xs">
              ADMISIONES Y REGISTROS DE LA F.I.CH.
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] font-bold uppercase text-red-600 sm:text-xs">
              {esMedicina ? 'CARRERA MEDICINA F.I.CH.' : `CARRERA ${nombreCarreraUpper} F.I.CH.`}
            </p>
          )}
        </div>
        <div className="hidden w-14 shrink-0 sm:block sm:w-16" aria-hidden="true" />
      </header>

      <div className="mb-4 border-t-2 border-red-600" />

      {/* Título */}
      <div className="mb-4 text-center">
        {esEtapa2 ? (
          <h3 className="text-sm font-bold uppercase tracking-wide text-green-700 underline sm:text-base">
            ORDEN DE PAGO VALORES UNIVERSITARIOS CARRERA: "{nombreCarreraUpper}"
          </h3>
        ) : (
          <h3 className="text-base font-bold uppercase tracking-wider text-blue-900 underline sm:text-lg">
            ORDEN DE PAGO
          </h3>
        )}
      </div>

      {/* Bloque DATOS PERSONALES */}
      <div className="mb-4 w-full overflow-x-auto">
        {esEtapa2 ? (
          <table className="w-full min-w-[540px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr>
                <th
                  colSpan={4}
                  className="border border-blue-300 bg-blue-100 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wider text-blue-900"
                >
                  DATOS PERSONALES
                </th>
              </tr>
              <tr>
                <th className="w-[38%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-left text-[11px] font-bold text-blue-900">
                  Apellido (s) Nombre (s)
                </th>
                <th className="w-[22%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-center text-[11px] font-bold text-blue-900">
                  N° DE REGISTRO
                </th>
                <th className="w-[18%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-center text-[11px] font-bold text-blue-900">
                  COD. CARRERA
                </th>
                <th className="w-[22%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-center text-[11px] font-bold text-blue-900">
                  MODALIDAD INGRESO
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-400 px-3 py-2 text-slate-900">
                  {nombreCompleto || '—'}
                </td>
                <td className="border border-slate-400 px-3 py-2 text-center text-slate-900">
                  {numeroRegistro ? (
                    <span translate="no" className="notranslate font-medium">
                      {numeroRegistro}
                    </span>
                  ) : (
                    <span
                      className="inline-block w-24 border-b border-slate-900"
                      aria-label="Casilla para N° de Registro manual"
                    >
                      &nbsp;
                    </span>
                  )}
                </td>
                <td translate="no" className="notranslate border border-slate-400 px-3 py-2 text-center text-slate-900">
                  {codigoPlan}
                </td>
                <td translate="no" className="notranslate border border-slate-400 px-3 py-2 text-center text-slate-900">
                  {modalidadIngresoTexto}
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[460px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr>
                <th
                  colSpan={3}
                  className="border border-blue-300 bg-blue-100 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wider text-blue-900"
                >
                  DATOS PERSONALES
                </th>
              </tr>
              <tr>
                <th className="w-[50%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-left text-[11px] font-bold text-blue-900">
                  Apellido (s) Nombre (s)
                </th>
                <th className="w-[26%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-left text-[11px] font-bold text-blue-900">
                  Carnet Identidad
                </th>
                <th className="w-[24%] border border-blue-300 bg-blue-50 px-3 py-1.5 text-center text-[11px] font-bold text-blue-900">
                  COD. CARRERA
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-400 px-3 py-2 text-slate-900">
                  {nombreCompleto || '—'}
                </td>
                <td translate="no" className="notranslate border border-slate-400 px-3 py-2 text-slate-900">
                  {postulante?.ci ?? '—'}
                </td>
                <td translate="no" className="notranslate border border-slate-400 px-3 py-2 text-center text-slate-900">
                  {codigoPlan}
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {/* Tabla de conceptos */}
      {esEtapa2 ? (
        <>
          <p className="mb-2 text-center text-xs font-bold uppercase text-slate-900">
            SE AUTORIZA EL PAGO DE LOS SIGUIENTES VALORES UNIVERSITARIOS
          </p>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[440px] border-collapse text-xs sm:text-sm">
              <thead>
                <tr>
                  <th className="border border-blue-300 bg-blue-100 px-3 py-2 text-left text-xs font-bold uppercase text-blue-900">
                    CONCEPTO:
                  </th>
                  <th className="w-44 border border-blue-300 bg-blue-100 px-3 py-2 text-right text-xs font-bold uppercase text-blue-900">
                    MONTO A CANCELAR
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-slate-100 font-bold text-slate-900">
                  <td className="border border-slate-400 px-3 py-2">
                    APORTE FACULTATIVO A LA CARRERA
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right">
                    Bs. {formatearBs(orden?.monto_total)}
                  </td>
                </tr>
                <tr className="bg-slate-50 text-xs font-bold uppercase text-blue-900">
                  <td colSpan={2} className="border border-slate-400 px-3 py-1.5">
                    VALORES PARA CONFIRMACIÓN NÚMERO DE REGISTRO ACADÉMICO:
                  </td>
                </tr>

                {mostrarValoresReferenciaMedicina ? (
                  VALORES_REFERENCIA_MEDICINA.map((item) => (
                    <tr key={item.label}>
                      <td className="border border-slate-400 py-1.5 pl-6 pr-3 text-slate-800">
                        - {item.label}
                      </td>
                      <td className="border border-slate-400 px-3 py-1.5 text-right text-slate-800">
                        Bs. {formatearBs(item.monto)}
                      </td>
                    </tr>
                  ))
                ) : conceptosOrdenados.length > 0 ? (
                  conceptosOrdenados.map((concepto, idx) => {
                    const nombreRaw = String(concepto?.nombre ?? '—');
                    const clave = normalizarClave(nombreRaw);
                    const etiquetaConcepto = ETIQUETAS_ETAPA2[clave]?.label ?? nombreRaw;
                    const montoConcepto = concepto?.pivot?.monto ?? concepto?.monto;

                    return (
                      <tr key={concepto?.id_concepto ?? `${clave}-${idx}`}>
                        <td className="border border-slate-400 py-1.5 pl-6 pr-3 text-slate-800">
                          - {etiquetaConcepto}
                        </td>
                        <td className="border border-slate-400 px-3 py-1.5 text-right text-slate-800">
                          Bs. {formatearBs(montoConcepto)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={2} className="border border-slate-400 px-3 py-2 text-center text-slate-500">
                      Sin conceptos detallados
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-blue-700 bg-blue-50 text-sm font-bold text-blue-900">
                  <td className="border border-slate-400 px-3 py-2">MONTO A CANCELAR</td>
                  <td className="border border-slate-400 px-3 py-2 text-right">
                    {mostrarValoresReferenciaMedicina
                      ? `Bs. ${formatearBs(orden?.monto_total)} + Bs. 310.-`
                      : `Bs. ${formatearBs(orden?.monto_total)}`}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr>
                <th className="border border-blue-300 bg-blue-100 px-3 py-2 text-left text-xs font-bold uppercase text-blue-900">
                  INGRESO A {esMedicina ? 'MEDICINA' : nombreCarreraUpper}
                </th>
                <th className="w-36 border border-blue-300 bg-blue-100 px-3 py-2 text-right text-xs font-bold uppercase text-blue-900">
                  MONTO
                </th>
              </tr>
            </thead>
            <tbody>
              {conceptosOrdenados.length > 0 ? (
                conceptosOrdenados.map((concepto, idx) => {
                  const nombreConcepto = String(concepto?.nombre ?? '—').trim();
                  let etiquetaConcepto;
                  if (conceptosOrdenados.length === 1) {
                    etiquetaConcepto = `APORTE FACULTATIVO ${anioSolo}`;
                  } else if (/aporte facultativo/i.test(nombreConcepto)) {
                    etiquetaConcepto = nombreConcepto;
                  } else {
                    etiquetaConcepto = `APORTE FACULTATIVO ${anioSolo} — ${nombreConcepto}`;
                  }
                  const montoConcepto = concepto?.pivot?.monto ?? concepto?.monto;

                  return (
                    <tr key={concepto?.id_concepto ?? `etapa1-${idx}`}>
                      <td className="border border-slate-400 px-3 py-2 text-slate-900">
                        {etiquetaConcepto}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 text-right text-slate-900">
                        {formatearBs(montoConcepto)} Bs.
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={2} className="border border-slate-400 px-3 py-2 text-center text-slate-500">
                    Sin conceptos detallados
                  </td>
                </tr>
              )}
            </tbody>
            {conceptosOrdenados.length > 1 && (
              <tfoot>
                <tr className="border-t-2 border-blue-700 bg-blue-50 text-sm font-bold text-blue-900">
                  <td className="border border-slate-400 px-3 py-2">TOTAL</td>
                  <td className="border border-slate-400 px-3 py-2 text-right">
                    {formatearBs(orden?.monto_total)} Bs.
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {/* Nota legal sin firmas */}
      <p className="mt-4 text-center text-[11px] font-bold uppercase text-red-600 sm:text-xs">
        {esEtapa2
          ? 'NOTA: TODO PAGO REALIZADO EN CAJA F.I.CH, EN EFECTIVO NO SE ACEPTAN DEVOLUCIONES.'
          : 'NOTA: TODO PAGO REALIZADO EN CAJA F.I.CH, EN EFECTIVO NO SE ACEPTAN DEVOLUCIONES'}
      </p>
    </section>
  );
}
