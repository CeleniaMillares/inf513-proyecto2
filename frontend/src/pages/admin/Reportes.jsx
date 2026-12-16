import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';
import {
  exportarExpedientesExcel,
  exportarReporteExcel,
  exportarReportePdf,
  getReporteAccesos,
  getReporteFinancieros,
  getReporteOperativos,
} from '../../services/reporteService';
import {
  getCarreras,
  getCarrerasAdmin,
  getGestiones,
  getGestionesAdmin,
} from '../../services/catalogoService';
import {
  etiquetaGestionFiltro,
  PERMISOS_CONSULTA_GESTIONES,
} from '../../utils/gestionCalendario';

const COLORES = ['#2563eb', '#f59e0b', '#16a34a', '#dc2626'];

const PESTANAS = [
  { clave: 'operativos', etiqueta: 'Operativos', permiso: 'ver_reportes_operativos' },
  { clave: 'financieros', etiqueta: 'Financieros', permiso: 'ver_reportes_financieros' },
  { clave: 'accesos', etiqueta: 'Accesos', permiso: 'ver_reportes_accesos' },
];

const ESTADOS_EXPEDIENTE = ['PRE_REGISTRADO', 'OBSERVADO', 'APROBADO', 'LISTO_REGISTRO'];
const ESTADOS_EXPORTACION = [
  { value: '', label: 'Todos' },
  { value: 'EN_REVISION', label: 'En Revisión' },
  { value: 'OBSERVADO', label: 'Observado' },
  { value: 'APROBADO', label: 'Aprobado' },
  { value: 'PAGADO', label: 'Pagado' },
  { value: 'LISTO_REGISTRO', label: 'Registrado en la U' },
];
const EXPORT_FILTROS_VACIOS = {
  gestion_id: '',
  fecha_desde: '',
  fecha_hasta: '',
  carrera_id: '',
  estado: '',
};
const FILTROS_VACIOS = {
  id_gestion: '',
  id_carrera: '',
  estado: '',
  fecha_inicio: '',
  fecha_fin: '',
};

function paramsLimpios(filtros) {
  return Object.fromEntries(Object.entries(filtros).filter(([, valor]) => Boolean(valor)));
}

function aArreglo(objeto) {
  return Object.entries(objeto ?? {}).map(([name, value]) => ({ name, value: Number(value) }));
}

function formatearMonto(monto) {
  return Number(monto ?? 0).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function mensajeError(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

const COLUMNAS_NOTRANSLATE = new Set(['Código', 'C.I.', 'Fecha', 'Orden', 'Expediente', 'Recibo', 'IP']);
const COLUMNAS_CORTAS = new Set([
  'Código',
  'C.I.',
  'Fecha',
  'Orden',
  'Expediente',
  'Recibo',
  'IP',
  'Estado',
  'Estado recibo',
  'Total',
  'Cantidad',
  'Monto',
  'Recaudación',
  'Visitas',
  'Resultado',
  'Origen',
]);
const COLUMNAS_BREAK_ALL = new Set(['User-Agent', 'Recurso', 'Conceptos']);

function Tabla({ titulo, columnas, filas }) {
  return (
    <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm md:p-6">
      <h3 className="mb-4 text-base font-semibold text-slate-800">{titulo}</h3>

      <div className="space-y-3 md:hidden">
        {filas.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            Sin datos disponibles.
          </p>
        ) : (
          filas.map((fila, indice) => (
            <article
              key={fila.id ?? indice}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
            >
              <dl className="space-y-2">
                {columnas.map((columna) => {
                  const valor = fila[columna] ?? '—';
                  const noTraducir = COLUMNAS_NOTRANSLATE.has(columna);
                  const cortarTodo = COLUMNAS_BREAK_ALL.has(columna);
                  const esResultado = columna === 'Resultado' && (valor === 'EXITO' || valor === 'FALLO');

                  return (
                    <div
                      key={columna}
                      className="flex flex-col gap-0.5 border-b border-slate-200/70 pb-1.5 last:border-b-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3"
                    >
                      <dt className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {columna}
                      </dt>
                      <dd
                        translate={noTraducir ? 'no' : undefined}
                        className={`text-slate-800 ${noTraducir ? 'notranslate font-mono text-xs' : ''} ${
                          cortarTodo ? 'break-all text-xs' : 'break-words'
                        }`}
                      >
                        {esResultado ? (
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                              valor === 'EXITO' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {valor}
                          </span>
                        ) : (
                          valor
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </article>
          ))
        )}
      </div>

      <div className="hidden w-full overflow-x-auto rounded-xl border border-slate-100 md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              {columnas.map((columna) => (
                <th key={columna} className="whitespace-nowrap px-3 py-2.5">
                  {columna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filas.length === 0 && (
              <tr>
                <td colSpan={columnas.length} className="px-3 py-4 text-center text-slate-500">
                  Sin datos disponibles.
                </td>
              </tr>
            )}
            {filas.map((fila, indice) => (
              <tr key={fila.id ?? indice} className="hover:bg-slate-50/60">
                {columnas.map((columna) => {
                  const noTraducir = COLUMNAS_NOTRANSLATE.has(columna);
                  const esCorta = COLUMNAS_CORTAS.has(columna);
                  const cortarTodo = COLUMNAS_BREAK_ALL.has(columna);
                  return (
                    <td
                      key={columna}
                      translate={noTraducir ? 'no' : undefined}
                      className={`px-3 py-2 align-top text-slate-700 ${noTraducir ? 'notranslate' : ''} ${
                        esCorta ? 'whitespace-nowrap' : cortarTodo ? 'max-w-xs break-all text-xs' : 'break-words'
                      }`}
                    >
                      {fila[columna] ?? '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function TarjetaGrafico({ titulo, children }) {
  return (
    <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm md:p-6">
      <h3 className="mb-4 text-base font-semibold text-slate-800">{titulo}</h3>
      <div className="h-72 w-full">{children}</div>
    </section>
  );
}

export default function Reportes() {
  const { authLoading, hasPermiso } = useAuth();
  const puedeOperativos = hasPermiso('ver_reportes_operativos');
  const puedeFinancieros = hasPermiso('ver_reportes_financieros');
  const puedeAccesos = hasPermiso('ver_reportes_accesos');
  const pestanasDisponibles = useMemo(
    () => PESTANAS.filter((pestanaActual) => hasPermiso(pestanaActual.permiso)),
    [hasPermiso]
  );
  const soloAccesos = pestanasDisponibles.length === 1 && pestanasDisponibles[0].clave === 'accesos';
  const [pestana, setPestana] = useState(
    () => PESTANAS.find((pestanaActual) => hasPermiso(pestanaActual.permiso))?.clave ?? ''
  );
  const mostrarFiltrosAcademicos = pestana !== 'accesos' && (puedeOperativos || puedeFinancieros);
  const [datos, setDatos] = useState({});
  const [gestiones, setGestiones] = useState([]);
  const [carreras, setCarreras] = useState([]);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_VACIOS);
  const [exportFiltros, setExportFiltros] = useState(EXPORT_FILTROS_VACIOS);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [exportando, setExportando] = useState('');
  const [mensajeExportacion, setMensajeExportacion] = useState('');

  useEffect(() => {
    if (authLoading) {
      return undefined;
    }

    let activo = true;

    const cargar = async () => {
      setCargando(true);
      const solicitudes = [];
      const paramsGenerales = paramsLimpios(filtrosAplicados);
      const paramsAccesos = paramsLimpios({
        fecha_inicio: filtrosAplicados.fecha_inicio,
        fecha_fin: filtrosAplicados.fecha_fin,
      });
      if (puedeOperativos) solicitudes.push(['operativos', () => getReporteOperativos(paramsGenerales)]);
      if (puedeFinancieros) solicitudes.push(['financieros', () => getReporteFinancieros(paramsGenerales)]);
      if (puedeAccesos) solicitudes.push(['accesos', () => getReporteAccesos(paramsAccesos)]);

      if (solicitudes.length === 0) {
        if (activo) {
          setDatos({});
          setError('');
        }
        return;
      }

      const resultados = await Promise.allSettled(solicitudes.map(([, solicitar]) => solicitar()));
      const cargados = {};
      const errores = [];

      resultados.forEach((resultado, indice) => {
        const clave = solicitudes[indice][0];
        if (resultado.status === 'fulfilled') {
          cargados[clave] = resultado.value ?? {};
        } else {
          const reason = resultado.reason;
          const status = reason?.response?.status;
          if (import.meta.env.DEV) {
            console.error('[Reportes] Error al cargar', {
              reporte: clave,
              status,
              message: reason?.message,
            });
          }
          if (status !== 403) {
            errores.push(`${clave}: ${mensajeError(reason, 'No se pudo cargar el reporte.')}`);
          }
        }
      });

      if (activo) {
        setDatos(cargados);
        setError(errores.join(' | '));
      }
    };

    cargar()
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('[Reportes] Error inesperado al cargar', err?.response?.status ?? err?.message);
        }
        if (activo) setError(mensajeError(err, 'No se pudieron cargar los reportes.'));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [authLoading, puedeOperativos, puedeFinancieros, puedeAccesos, filtrosAplicados]);

  useEffect(() => {
    if (!puedeOperativos && !puedeFinancieros) {
      return undefined;
    }

    let activo = true;
    const puedeCatalogo = hasPermiso('ver_catalogo');
    const puedeConsultarGestiones = hasPermiso(PERMISOS_CONSULTA_GESTIONES);
    Promise.allSettled([
      puedeConsultarGestiones ? getGestionesAdmin() : getGestiones(),
      puedeCatalogo ? getCarrerasAdmin() : getCarreras(),
    ]).then(([gestionesResult, carrerasResult]) => {
      if (!activo) return;
      if (gestionesResult.status === 'fulfilled') setGestiones(gestionesResult.value ?? []);
      else if (import.meta.env.DEV) {
        console.error('[Reportes] No se pudo cargar el catálogo de gestiones', gestionesResult.reason?.message);
      }
      if (carrerasResult.status === 'fulfilled') setCarreras(carrerasResult.value ?? []);
      else if (import.meta.env.DEV) {
        console.error('[Reportes] No se pudo cargar el catálogo de carreras', carrerasResult.reason?.message);
      }
    });
    return () => {
      activo = false;
    };
  }, [hasPermiso, puedeOperativos, puedeFinancieros]);

  useEffect(() => {
    if (!pestanasDisponibles.some((item) => item.clave === pestana)) {
      setPestana(pestanasDisponibles[0]?.clave ?? '');
    }
  }, [pestana, pestanasDisponibles]);

  const handleExportar = async (tipo, formato) => {
    const clave = `${tipo}-${formato}`;
    setExportando(clave);
    setMensajeExportacion('');
    setError('');

    try {
      const params = paramsLimpios(filtrosAplicados);
      if (formato === 'excel') await exportarReporteExcel(tipo, params);
      else await exportarReportePdf(tipo, params);
      setMensajeExportacion(`Reporte ${tipo} ${formato.toUpperCase()} descargado correctamente.`);
    } catch (err) {
      setError(mensajeError(err, `No se pudo exportar el reporte ${tipo} en ${formato.toUpperCase()}.`));
    } finally {
      setExportando('');
    }
  };

  const handleExportarExpedientesCompleto = async (evento) => {
    evento.preventDefault();
    if (
      exportFiltros.fecha_desde &&
      exportFiltros.fecha_hasta &&
      exportFiltros.fecha_desde > exportFiltros.fecha_hasta
    ) {
      setError('La fecha desde no puede ser posterior a la fecha hasta.');
      return;
    }

    setExportando('expedientes-completo');
    setMensajeExportacion('');
    setError('');
    try {
      const gestionObj = gestiones.find((g) => g.id_gestion === exportFiltros.gestion_id);
      const nombreArchivo = await exportarExpedientesExcel(exportFiltros, gestionObj?.nombre ?? '');
      setMensajeExportacion(`Base de datos de expedientes descargada (${nombreArchivo}).`);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo exportar la base de datos de expedientes a Excel.'));
    } finally {
      setExportando('');
    }
  };

  const handleAplicarFiltros = (evento) => {
    evento.preventDefault();
    if (filtros.fecha_inicio && filtros.fecha_fin && filtros.fecha_inicio > filtros.fecha_fin) {
      setError('La fecha de inicio no puede ser posterior a la fecha de fin.');
      return;
    }
    setError('');
    setFiltrosAplicados({ ...filtros });
  };

  const handleLimpiarFiltros = () => {
    setFiltros(FILTROS_VACIOS);
    setFiltrosAplicados(FILTROS_VACIOS);
    setError('');
  };

  const estados = aArreglo(datos?.operativos?.expedientes_por_estado);
  const origenes = aArreglo(datos?.operativos?.expedientes_por_origen).filter(
    (dato) => dato.value > 0
  );
  const carrerasReporte = datos?.operativos?.expedientes_por_carrera ?? [];
  const expedientesReporte = datos?.operativos?.expedientes ?? [];
  const financieros = datos?.financieros ?? {};
  const accesos = datos?.accesos ?? {};
  const visitasPorDia = (accesos?.visitas_por_dia ?? []).map((fila) => ({
    name: fila.fecha,
    value: Number(fila.total),
  }));
  const recibosPorEstado = financieros?.recibos_por_estado ?? {};
  const pagosGrafico = Object.entries(recibosPorEstado).map(([name, resumen]) => ({
    name,
    value: Number(resumen.cantidad ?? 0),
  }));
  const ordenesTabla = Object.entries(financieros?.ordenes_por_estado ?? {}).map(([estado, resumen]) => ({
    id: estado,
    Estado: estado,
    Cantidad: resumen.cantidad,
    Monto: formatearMonto(resumen.monto),
  }));
  const recibosTabla = Object.entries(recibosPorEstado).map(([estado, resumen]) => ({
    id: estado,
    Estado: estado,
    Cantidad: resumen.cantidad,
    Monto: formatearMonto(resumen.monto),
  }));
  const recaudacionConceptos = (financieros?.recaudacion_por_concepto ?? []).map((fila) => ({
    id: fila.id_concepto,
    Concepto: fila.concepto,
    Cantidad: fila.cantidad,
    Recaudación: formatearMonto(fila.monto),
  }));
  const detalleOrdenes = (financieros?.detalle_ordenes ?? []).map((fila, indice) => ({
    id: fila.orden ?? indice,
    Orden: fila.orden,
    Expediente: fila.expediente,
    Postulante: fila.postulante,
    Carrera: fila.carrera,
    Estado: fila.estado_orden,
    Monto: formatearMonto(fila.monto_orden),
    Recibo: fila.recibo,
    'Estado recibo': fila.estado_recibo,
    Conceptos: fila.conceptos,
  }));
  const eventosAuditoria = (accesos?.auditoria_reciente ?? []).map((evento, indice) => ({
    id: `${evento.accion}-${evento.created_at}-${indice}`,
    Acción: evento.accion,
    Recurso: evento.recurso,
    Resultado: evento.resultado,
    IP: evento.ip,
    'User-Agent': evento.user_agent,
    Usuario: evento.usuario,
    Fecha: evento.created_at,
  }));

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />

      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Reportes</h1>
            <p className="mt-1 text-sm text-slate-600">
              Indicadores operativos, financieros y de accesos al sistema.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            {puedeOperativos && ['pdf', 'excel'].map((formato) => (
              <button
                key={`operativos-${formato}`}
                type="button"
                disabled={Boolean(exportando)}
                onClick={() => handleExportar('operativos', formato)}
                className="min-h-11 w-full rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto sm:px-4"
              >
                {exportando === `operativos-${formato}`
                  ? `Generando ${formato.toUpperCase()}…`
                  : `Operativos ${formato.toUpperCase()}`}
              </button>
            ))}
            {puedeFinancieros && ['pdf', 'excel'].map((formato) => (
              <button
                key={`financieros-${formato}`}
                type="button"
                disabled={Boolean(exportando)}
                onClick={() => handleExportar('financieros', formato)}
                className="min-h-11 w-full rounded-md bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 sm:w-auto sm:px-4"
              >
                {exportando === `financieros-${formato}`
                  ? `Generando ${formato.toUpperCase()}…`
                  : `Financieros ${formato.toUpperCase()}`}
              </button>
            ))}
          </div>
        </header>

        <form
          onSubmit={handleAplicarFiltros}
          className={`grid grid-cols-1 gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 ${
            mostrarFiltrosAcademicos ? 'lg:grid-cols-5' : 'lg:grid-cols-3'
          }`}
        >
          {mostrarFiltrosAcademicos && (
            <>
              <label className="text-sm">
                <span className="block text-slate-600">Gestión</span>
                <select
                  value={filtros.id_gestion}
                  onChange={(evento) => setFiltros((actual) => ({ ...actual, id_gestion: evento.target.value }))}
                  className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Todas</option>
                  {gestiones.map((gestion) => (
                    <option key={gestion.id_gestion} value={gestion.id_gestion}>
                      {etiquetaGestionFiltro(gestion)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Carrera</span>
                <select
                  value={filtros.id_carrera}
                  onChange={(evento) => setFiltros((actual) => ({ ...actual, id_carrera: evento.target.value }))}
                  className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Todas</option>
                  {carreras.map((carrera) => (
                    <option key={carrera.id_carrera} value={carrera.id_carrera}>{carrera.nombre}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Estado</span>
                <select
                  value={filtros.estado}
                  onChange={(evento) => setFiltros((actual) => ({ ...actual, estado: evento.target.value }))}
                  className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Todos</option>
                  {ESTADOS_EXPEDIENTE.map((estado) => (
                    <option key={estado} value={estado}>{estado.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label className="text-sm">
            <span className="block text-slate-600">Fecha inicio</span>
            <input
              type="date"
              value={filtros.fecha_inicio}
              onChange={(evento) => setFiltros((actual) => ({ ...actual, fecha_inicio: evento.target.value }))}
              className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="block text-slate-600">Fecha fin</span>
            <input
              type="date"
              value={filtros.fecha_fin}
              onChange={(evento) => setFiltros((actual) => ({ ...actual, fecha_fin: evento.target.value }))}
              className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </label>
          <div className={`flex flex-col gap-2 sm:flex-row sm:items-end ${
            mostrarFiltrosAcademicos ? 'sm:col-span-2 lg:col-span-5' : ''
          }`}>
            <button type="submit" className="min-h-10 w-full rounded-md bg-slate-800 px-4 text-sm font-medium text-white sm:w-auto">
              Aplicar
            </button>
            <button
              type="button"
              onClick={handleLimpiarFiltros}
              className="min-h-10 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-700 sm:w-auto"
            >
              Limpiar
            </button>
          </div>
        </form>

        {mensajeExportacion && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">
            {mensajeExportacion}
          </div>
        )}

        {puedeOperativos && (
          <section className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Exportar Base de Datos de Expedientes a Excel
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Descargue el archivo <span translate="no" className="notranslate font-mono font-semibold">.xlsx</span> completo con los 28 campos oficiales del postulante, carrera, órdenes de pago y ubicación física en gabinete.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleExportarExpedientesCompleto}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <label className="text-sm">
                <span className="block font-medium text-slate-700">Gestión Académica</span>
                <select
                  value={exportFiltros.gestion_id}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, gestion_id: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Todas las gestiones</option>
                  {gestiones.map((gestion) => (
                    <option key={gestion.id_gestion} value={gestion.id_gestion}>
                      {etiquetaGestionFiltro(gestion)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm">
                <span className="block font-medium text-slate-700">Desde Fecha</span>
                <input
                  type="date"
                  value={exportFiltros.fecha_desde}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, fecha_desde: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="text-sm">
                <span className="block font-medium text-slate-700">Hasta Fecha</span>
                <input
                  type="date"
                  value={exportFiltros.fecha_hasta}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, fecha_hasta: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="text-sm">
                <span className="block font-medium text-slate-700">Carrera</span>
                <select
                  value={exportFiltros.carrera_id}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, carrera_id: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Todas las carreras</option>
                  {carreras.map((carrera) => (
                    <option key={carrera.id_carrera} value={carrera.id_carrera}>
                      {carrera.codigo && carrera.plan
                        ? `${carrera.codigo}-${carrera.plan} · ${carrera.nombre}`
                        : carrera.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm">
                <span className="block font-medium text-slate-700">Estado del Trámite</span>
                <select
                  value={exportFiltros.estado}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, estado: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  {ESTADOS_EXPORTACION.map((opcion) => (
                    <option key={opcion.value || 'TODOS'} value={opcion.value}>
                      {opcion.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end sm:col-span-2 lg:col-span-5">
                <button
                  type="submit"
                  disabled={Boolean(exportando)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50 sm:w-auto"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M8 13l3 4m0-4-3 4m5-2h3" />
                  </svg>
                  <span>
                    {exportando === 'expedientes-completo'
                      ? 'Generando Excel…'
                      : 'Descargar Excel (.xlsx)'}
                  </span>
                </button>
              </div>
            </form>
          </section>
        )}

        {cargando && (
          <div className="rounded-xl bg-white p-6 text-sm text-slate-500">Cargando reportes…</div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
          </div>
        )}

        {datos && !cargando && Object.keys(datos).length > 0 && (
          <>
            {soloAccesos ? (
              <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-sm">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#1E3A5F]/10 px-3 py-1 text-xs font-semibold text-[#1E3A5F]">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3Z" />
                  </svg>
                  Reporte de Accesos y Tráfico Web
                </span>
                <span className="text-xs text-slate-500">Bitácora de seguridad y visitas del período</span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 rounded-xl bg-white p-2 shadow-sm">
                {pestanasDisponibles.map((pestanaActual) => (
                  <button
                    key={pestanaActual.clave}
                    type="button"
                    onClick={() => setPestana(pestanaActual.clave)}
                    aria-pressed={pestana === pestanaActual.clave}
                    className={`min-h-11 rounded-md px-4 py-2 text-sm font-medium transition ${
                      pestana === pestanaActual.clave
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pestanaActual.etiqueta}
                  </button>
                ))}
              </div>
            )}

            {pestana === 'operativos' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <Tabla
                    titulo="Expedientes por estado"
                    columnas={['Estado', 'Total']}
                    filas={estados.map((fila) => ({ id: fila.name, Estado: fila.name, Total: fila.value }))}
                  />
                  <Tabla
                    titulo="Expedientes por origen"
                    columnas={['Origen', 'Total']}
                    filas={origenes.map((fila) => ({ id: fila.name, Origen: fila.name, Total: fila.value }))}
                  />
                </div>

                <Tabla
                  titulo="Expedientes por carrera"
                  columnas={['Carrera', 'Total']}
                  filas={carrerasReporte.map((fila) => ({
                    id: fila.id_carrera,
                    Carrera: fila.carrera,
                    Total: fila.total,
                  }))}
                />

                <Tabla
                  titulo={`Expedientes filtrados (${datos?.operativos?.total_expedientes ?? 0})`}
                  columnas={['Código', 'C.I.', 'Nombre', 'Carrera', 'Gestión', 'Estado', 'Origen', 'Fecha']}
                  filas={expedientesReporte.map((fila) => ({
                    id: fila.codigo,
                    Código: fila.codigo,
                    'C.I.': fila.ci,
                    Nombre: fila.nombre,
                    Carrera: fila.carrera,
                    Gestión: fila.gestion,
                    Estado: fila.estado,
                    Origen: fila.origen,
                    Fecha: fila.fecha,
                  }))}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <TarjetaGrafico titulo="Expedientes por estado">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={estados} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="value" name="Total" fill="#2563eb" />
                      </BarChart>
                    </ResponsiveContainer>
                  </TarjetaGrafico>

                  <TarjetaGrafico titulo="Expedientes por origen">
                    {origenes.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={origenes}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={55}
                            outerRadius={90}
                            label
                          >
                            {origenes.map((entrada, indice) => (
                              <Cell key={entrada.name} fill={COLORES[indice % COLORES.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="pt-24 text-center text-sm text-slate-500">Sin datos para graficar.</p>
                    )}
                  </TarjetaGrafico>
                </div>
              </div>
            )}

            {pestana === 'financieros' && (
              <div className="space-y-6">
                <Tabla
                  titulo="Órdenes por estado"
                  columnas={['Estado', 'Cantidad', 'Monto']}
                  filas={ordenesTabla}
                />

                <Tabla
                  titulo="Recibos por estado"
                  columnas={['Estado', 'Cantidad', 'Monto']}
                  filas={recibosTabla}
                />

                <Tabla
                  titulo="Recaudación por concepto (órdenes pagadas)"
                  columnas={['Concepto', 'Cantidad', 'Recaudación']}
                  filas={recaudacionConceptos}
                />

                <Tabla
                  titulo="Detalle de órdenes"
                  columnas={[
                    'Orden',
                    'Expediente',
                    'Postulante',
                    'Carrera',
                    'Estado',
                    'Monto',
                    'Recibo',
                    'Estado recibo',
                    'Conceptos',
                  ]}
                  filas={detalleOrdenes}
                />

                <TarjetaGrafico titulo="Estado de los pagos">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pagosGrafico} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="value" name="Cantidad" fill="#16a34a" />
                    </BarChart>
                  </ResponsiveContainer>
                </TarjetaGrafico>
              </div>
            )}

            {pestana === 'accesos' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Visitas del período</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                      {accesos?.total_visitas_periodo ?? accesos?.total_visitas_ultimos_7_dias ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Logins exitosos del período</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                      {accesos?.logins_exitosos ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Logins fallidos del período</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                      {accesos?.logins_fallidos ?? accesos?.total_logins_fallidos ?? 0}
                    </p>
                  </div>
                </div>

                <Tabla
                  titulo="Visitas por día"
                  columnas={['Fecha', 'Visitas']}
                  filas={(accesos?.visitas_por_dia ?? []).map((fila) => ({
                    id: fila.fecha,
                    Fecha: fila.fecha,
                    Visitas: fila.total,
                  }))}
                />

                <Tabla
                  titulo="Eventos recientes de auditoría"
                  columnas={['Acción', 'Recurso', 'Resultado', 'IP', 'User-Agent', 'Usuario', 'Fecha']}
                  filas={eventosAuditoria}
                />

                <TarjetaGrafico titulo="Visitas por día">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={visitasPorDia} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Line type="monotone" dataKey="value" name="Visitas" stroke="#2563eb" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </TarjetaGrafico>
              </div>
            )}
          </>
        )}
        </div>
      </main>
    </div>
  );
}
