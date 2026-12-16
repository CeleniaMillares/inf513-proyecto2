import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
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
  getCarreras,
  getCarrerasAdmin,
  getGestiones,
  getGestionesAdmin,
  getVigenteCalendario,
} from '../../services/catalogoService';
import { getDashboard } from '../../services/dashboardService';
import { getExpedientes } from '../../services/expedienteService';
import {
  etiquetaGestionFiltro,
  formatearFechaCorta,
  PERMISOS_CONSULTA_GESTIONES,
} from '../../utils/gestionCalendario';

const COLORES_ESTADO = {
  PRE_REGISTRADO: '#2563eb',
  OBSERVADO: '#f59e0b',
  APROBADO: '#0ea5e9',
  LISTO_REGISTRO: '#16a34a',
};
const ESTADOS_EXPEDIENTE = [
  { value: 'PRE_REGISTRADO', label: 'En revisión' },
  { value: 'OBSERVADO', label: 'Observado' },
  { value: 'APROBADO', label: 'Aprobados' },
  { value: 'LISTO_REGISTRO', label: 'Listos para Registro' },
];
const ETIQUETAS_ESTADO = Object.fromEntries(ESTADOS_EXPEDIENTE.map((e) => [e.value, e.label]));
const CLASES_BADGE_ESTADO = {
  PRE_REGISTRADO: 'bg-blue-100 text-blue-800',
  OBSERVADO: 'bg-amber-100 text-amber-800',
  APROBADO: 'bg-sky-100 text-sky-800',
  LISTO_REGISTRO: 'bg-emerald-100 text-emerald-800',
};
const PERFILES_DASHBOARD = {
  AUTORIDAD: {
    etiqueta: 'Supervisión Ejecutiva (Decanato / Vicedecanato)',
    descripcion: 'Supervisión académica, financiera, reportes ejecutivos y auditoría del sistema.',
  },
  ENCARGADO: {
    etiqueta: 'Supervisión Integral (Encargado)',
    descripcion: 'Seguimiento operativo y financiero, control de usuarios, cierre de expedientes y auditoría.',
  },
  APOYO_FINANCIERO: {
    etiqueta: 'Operación de Ventanilla y Caja',
    descripcion: 'Pre-registros pendientes, órdenes de pago emitidas/cobradas, archivo físico y recaudación.',
  },
  APOYO_OPERATIVO: {
    etiqueta: 'Operación de Ventanilla (Apoyo Técnico)',
    descripcion: 'Pre-registros, validación documental, registro de recibos, archivo físico y reportes operativos.',
  },
};
const FILTROS_VACIOS = {
  id_gestion: '',
  id_carrera: '',
  estado: '',
  fecha_inicio: '',
  fecha_fin: '',
};

function formatearNumero(valor) {
  return Number(valor ?? 0).toLocaleString('es-BO');
}

function formatearBs(valor) {
  return `${Number(valor ?? 0).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Bs`;
}

function Tarjeta({ titulo, valor, subtitulo = '', acento = '', borde = 'border-slate-200', fondoIcono = 'bg-slate-100 text-slate-700', icono = null }) {
  return (
    <article className={`theme-surface flex items-center justify-between gap-3 rounded-2xl border ${borde} p-5 shadow-sm`}>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
        <p className={`mt-1.5 text-3xl font-bold ${acento || 'text-slate-800'}`}>{valor ?? '—'}</p>
        {subtitulo && <p className="mt-1 truncate text-xs text-slate-500">{subtitulo}</p>}
      </div>
      {icono && (
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${fondoIcono}`}>
          {icono}
        </div>
      )}
    </article>
  );
}

function mensajeError(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function paramsLimpios(filtros) {
  return Object.fromEntries(Object.entries(filtros).filter(([, valor]) => Boolean(valor)));
}

export default function Dashboard() {
  const { user, role, hasPermiso } = useAuth();
  const puedeVerCatalogo = hasPermiso('ver_catalogo');
  const puedeConsultarGestiones = hasPermiso(PERMISOS_CONSULTA_GESTIONES);
  const puedeVerVentanilla = hasPermiso('ver_ventanilla');
  const puedeVerReportes = hasPermiso([
    'ver_reportes_operativos',
    'ver_reportes_financieros',
    'ver_reportes_accesos',
  ]);
  const puedeVerAuditoria = hasPermiso('ver_auditoria');
  const puedeGestionarUsuarios = hasPermiso('gestionar_usuarios');

  const [datos, setDatos] = useState(null);
  const [vigenteCalendario, setVigenteCalendario] = useState(null);
  const [gestiones, setGestiones] = useState([]);
  const [carreras, setCarreras] = useState([]);
  const [ultimosExpedientes, setUltimosExpedientes] = useState([]);
  const [cargandoExpedientes, setCargandoExpedientes] = useState(false);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_VACIOS);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = (params) => {
    setCargando(true);
    setError('');

    return getDashboard(params)
      .then((respuesta) => setDatos(respuesta))
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('[Dashboard] Error al cargar estadísticas:', err?.response?.status ?? err?.message);
        }
        setError(mensajeError(err, 'No se pudieron cargar las estadísticas del dashboard.'));
      })
      .finally(() => setCargando(false));
  };

  useEffect(() => {
    let activo = true;

    getDashboard()
      .then((respuesta) => {
        if (activo) setDatos(respuesta);
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('[Dashboard] Error al cargar estadísticas:', err?.response?.status ?? err?.message);
        }
        if (activo) {
          setError(mensajeError(err, 'No se pudieron cargar las estadísticas del dashboard.'));
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    (puedeConsultarGestiones ? getGestionesAdmin() : getGestiones())
      .then((lista) => {
        if (activo) setGestiones(lista);
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('[Dashboard] No se pudo cargar el catálogo de gestiones', err?.response?.status ?? err?.message);
        }
      });

    getVigenteCalendario()
      .then((info) => {
        if (activo) setVigenteCalendario(info);
      })
      .catch(() => {});

    (puedeVerCatalogo ? getCarrerasAdmin() : getCarreras())
      .then((lista) => {
        if (activo) setCarreras(lista);
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('[Dashboard] No se pudo cargar el catálogo de carreras', err?.response?.status ?? err?.message);
        }
      });

    if (puedeVerVentanilla) {
      setCargandoExpedientes(true);
      getExpedientes({ per_page: 5 })
        .then((res) => {
          if (activo) setUltimosExpedientes(res?.data ?? res?.expedientes ?? []);
        })
        .catch(() => {
          // Silencioso para no bloquear las métricas principales
        })
        .finally(() => {
          if (activo) setCargandoExpedientes(false);
        });
    }

    return () => {
      activo = false;
    };
  }, [puedeVerCatalogo, puedeConsultarGestiones, puedeVerVentanilla]);

  const handleAplicar = (evento) => {
    evento.preventDefault();

    if (
      filtros.fecha_inicio &&
      filtros.fecha_fin &&
      filtros.fecha_inicio > filtros.fecha_fin
    ) {
      setError('La fecha de fin debe ser posterior o igual a la fecha de inicio.');
      return;
    }

    setFiltrosAplicados(filtros);
    cargar(paramsLimpios(filtros)).catch(() => {});
  };

  const handleLimpiar = () => {
    setFiltros(FILTROS_VACIOS);
    setFiltrosAplicados(FILTROS_VACIOS);
    cargar({}).catch(() => {});
  };

  const nombreGestion =
    filtrosAplicados.id_gestion === 'TODAS'
      ? 'Todas las gestiones'
      : gestiones.find((gestion) => gestion.id_gestion === filtrosAplicados.id_gestion)?.nombre;
  const nombreCarrera = carreras.find(
    (carrera) => carrera.id_carrera === filtrosAplicados.id_carrera
  )?.nombre;

  const hayFiltros = Boolean(
    filtrosAplicados.id_gestion ||
    filtrosAplicados.id_carrera ||
    filtrosAplicados.estado ||
    filtrosAplicados.fecha_inicio ||
    filtrosAplicados.fecha_fin
  );

  const perfilDashboard = datos?.perfil_dashboard ?? 'ENCARGADO';
  const infoPerfil = PERFILES_DASHBOARD[perfilDashboard] ?? PERFILES_DASHBOARD.ENCARGADO;
  const secciones = datos?.secciones_habilitadas ?? {
    actividad_negocio: true,
    financiero: hasPermiso('ver_reportes_financieros'),
    accesos_trafico: hasPermiso(['ver_reportes_accesos', 'ver_auditoria']),
    usuarios_por_rol: hasPermiso('gestionar_usuarios'),
    alertas_operativas: hasPermiso('reabrir_expedientes'),
    archivo_ventanilla: hasPermiso('ver_ventanilla'),
  };

  const estados = Object.entries(datos?.expedientes_por_estado ?? {})
    .map(([clave, total]) => ({
      key: clave,
      name: ETIQUETAS_ESTADO[clave] ?? clave,
      value: Number(total ?? 0),
      color: COLORES_ESTADO[clave] ?? '#2563eb',
    }))
    .filter((item) => item.value > 0);

  const carrerasReporte = (datos?.expedientes_por_carrera ?? [])
    .map((fila) => ({
      name: fila.carrera,
      value: Number(fila.total ?? 0),
    }))
    .filter((fila) => fila.value > 0);

  const totalExpedientes = Number(datos?.expedientes_total ?? datos?.pre_registros ?? 0);
  const enProceso = Number(datos?.en_revision ?? datos?.expedientes_por_estado?.PRE_REGISTRADO ?? 0);
  const observados = Number(datos?.expedientes_observados ?? datos?.expedientes_por_estado?.OBSERVADO ?? 0);
  const aprobados = Number(datos?.aprobados ?? datos?.expedientes_por_estado?.APROBADO ?? 0);
  const listosRegistro = Number(datos?.listos_registro ?? datos?.expedientes_por_estado?.LISTO_REGISTRO ?? 0);

  const tarjetasPrincipales = [
    {
      titulo: 'Total Expedientes',
      valor: formatearNumero(totalExpedientes),
      subtitulo: `Observados: ${formatearNumero(observados)}`,
      acento: 'text-slate-900',
      borde: 'border-slate-200',
      fondoIcono: 'bg-slate-100 text-slate-700',
      icono: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
        </svg>
      ),
    },
    {
      titulo: 'En Proceso',
      valor: formatearNumero(enProceso),
      subtitulo: `Aprobados en revisión: ${formatearNumero(aprobados)}`,
      acento: 'text-blue-700',
      borde: 'border-blue-100',
      fondoIcono: 'bg-blue-50 text-blue-600',
      icono: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
        </svg>
      ),
    },
    {
      titulo: 'Listos para Registro',
      valor: formatearNumero(listosRegistro),
      subtitulo: 'Expedientes cerrados',
      acento: 'text-indigo-700',
      borde: 'border-indigo-100',
      fondoIcono: 'bg-indigo-50 text-indigo-600',
      icono: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        </svg>
      ),
    },
    secciones.financiero
      ? {
          titulo: 'Recaudación',
          valor: formatearBs(datos?.recaudacion_validada),
          subtitulo: `Pagadas: ${formatearNumero(datos?.ordenes_pagadas)} · Pendientes: ${formatearNumero(datos?.ordenes_pendientes)}`,
          acento: 'text-emerald-700',
          borde: 'border-emerald-100',
          fondoIcono: 'bg-emerald-50 text-emerald-600',
          icono: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-4-8.5c0-1.38 1.79-2.5 4-2.5s4 1.12 4 2.5S14.21 12 12 12s-4 1.12-4 2.5 1.79 2.5 4 2.5 4-1.12 4-2.5" />
            </svg>
          ),
        }
      : {
          titulo: 'Carpetas en Archivo',
          valor: formatearNumero(datos?.operacion_resumen?.carpetas_en_archivo),
          subtitulo: `Prestadas: ${formatearNumero(datos?.operacion_resumen?.carpetas_prestadas)} · Órdenes pend.: ${formatearNumero(datos?.ordenes_pendientes)}`,
          acento: 'text-emerald-700',
          borde: 'border-emerald-100',
          fondoIcono: 'bg-emerald-50 text-emerald-600',
          icono: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
              <rect x="3" y="4" width="18" height="4" rx="1" />
              <path strokeLinecap="round" d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
            </svg>
          ),
        },
  ];

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <div className="theme-surface rounded-xl border p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-800">Bienvenido al Dashboard</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {infoPerfil.etiqueta}
                </span>
              </div>
              <p className="mt-2 text-slate-600">
                Hola, {user?.nombres} {user?.apellidos}. Tu rol actual es:{' '}
                <span className="font-semibold">{role?.nombre}</span>.
              </p>
              <p className="mt-1 text-xs text-slate-500">{infoPerfil.descripcion}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {vigenteCalendario ? (
                vigenteCalendario.tiene_vigente ? (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Gestión vigente:{' '}
                    <span translate="no" className="notranslate">
                      {vigenteCalendario.etiqueta}
                    </span>
                    {vigenteCalendario.gestion_vigente?.fecha_inicio &&
                      vigenteCalendario.gestion_vigente?.fecha_fin && (
                        <span className="ml-1 font-normal opacity-80">
                          ({formatearFechaCorta(vigenteCalendario.gestion_vigente.fecha_inicio)} –{' '}
                          {formatearFechaCorta(vigenteCalendario.gestion_vigente.fecha_fin)})
                        </span>
                      )}
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                    Sin gestión vigente
                  </span>
                )
              ) : (
                datos?.gestion_vigente_etiqueta && (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      datos.gestion_vigente_etiqueta === 'Sin gestión vigente'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {datos.gestion_vigente_etiqueta === 'Sin gestión vigente' ? (
                      'Sin gestión vigente'
                    ) : (
                      <>
                        Gestión vigente:{' '}
                        <span translate="no" className="notranslate">
                          {datos.gestion_vigente_etiqueta}
                        </span>
                      </>
                    )}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        <section className="theme-surface rounded-xl border p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-slate-800">Filtros del dashboard</h2>
          <form onSubmit={handleAplicar} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm">
              <span className="block text-slate-600">Gestión</span>
              <select
                value={filtros.id_gestion}
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, id_gestion: evento.target.value }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Gestión vigente (actual)</option>
                <option value="TODAS">Todas las gestiones</option>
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
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, id_carrera: evento.target.value }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Todas</option>
                {carreras.map((carrera) => (
                  <option key={carrera.id_carrera} value={carrera.id_carrera}>
                    {carrera.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm">
              <span className="block text-slate-600">Estado</span>
              <select
                value={filtros.estado}
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, estado: evento.target.value }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Todos</option>
                {ESTADOS_EXPEDIENTE.map((estado) => (
                  <option key={estado.value} value={estado.value}>
                    {estado.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm">
              <span className="block text-slate-600">Desde</span>
              <input
                type="date"
                value={filtros.fecha_inicio}
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, fecha_inicio: evento.target.value }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <label className="text-sm">
              <span className="block text-slate-600">Hasta</span>
              <input
                type="date"
                value={filtros.fecha_fin}
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, fecha_fin: evento.target.value }))
                }
                className="mt-1 min-h-10 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-end lg:col-span-5">
              <button
                type="submit"
                disabled={cargando}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                {cargando ? 'Aplicando…' : 'Aplicar filtros'}
              </button>
              <button
                type="button"
                onClick={handleLimpiar}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Limpiar
              </button>
            </div>
          </form>

          {hayFiltros && (
            <p className="mt-3 text-xs text-slate-500">
              Filtros activos: {nombreGestion ?? '—'} · {nombreCarrera ?? 'Todas las carreras'} ·{' '}
              {filtrosAplicados.estado || 'Todos los estados'} ·{' '}
              {filtrosAplicados.fecha_inicio || 'sin fecha inicio'} ·{' '}
              {filtrosAplicados.fecha_fin || 'sin fecha fin'}
            </p>
          )}
        </section>

        {cargando && (
          <div className="theme-surface rounded-xl border p-6 text-sm text-slate-500">Cargando estadísticas…</div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        {datos && !cargando && !error && (
          <>
            <section aria-label="Indicadores principales" className="space-y-3">
              <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {tarjetasPrincipales.map((tarjeta) => (
                  <Tarjeta
                    key={tarjeta.titulo}
                    titulo={tarjeta.titulo}
                    valor={tarjeta.valor}
                    subtitulo={tarjeta.subtitulo}
                    acento={tarjeta.acento}
                    borde={tarjeta.borde}
                    fondoIcono={tarjeta.fondoIcono}
                    icono={tarjeta.icono}
                  />
                ))}
              </div>

              {(secciones.accesos_trafico || secciones.usuarios_por_rol || Number(datos.alertas_pendientes ?? 0) > 0) && (
                <div className="theme-surface flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {secciones.accesos_trafico && (
                      <>
                        <span>
                          Visitas: <strong className="text-slate-800">{formatearNumero(datos.total_visitas)}</strong>{' '}
                          (histórico: {formatearNumero(datos.visitas_historicas)})
                        </span>
                        <span>
                          Logins: <strong className="text-emerald-700">{formatearNumero(datos.accesos_resumen?.logins_exitosos)}</strong> exitosos ·{' '}
                          <strong className={Number(datos.accesos_resumen?.logins_fallidos ?? 0) > 0 ? 'text-rose-600' : 'text-slate-800'}>
                            {formatearNumero(datos.accesos_resumen?.logins_fallidos)}
                          </strong>{' '}
                          fallidos
                        </span>
                      </>
                    )}
                    {secciones.usuarios_por_rol && (
                      <span>
                        Usuarios activos: <strong className="text-slate-800">{formatearNumero(datos.usuarios_activos_total)}</strong>
                      </span>
                    )}
                    {secciones.alertas_operativas && (
                      <span>
                        Alertas abiertas:{' '}
                        <strong className={Number(datos.alertas_pendientes ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                          {formatearNumero(datos.alertas_pendientes)}
                        </strong>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {puedeVerReportes && (
                      <Link to="/admin/reportes" className="font-semibold text-blue-700 hover:underline">
                        Ver detalle en Reportes →
                      </Link>
                    )}
                    {puedeVerAuditoria && (
                      <Link to="/admin/auditoria" className="font-semibold text-slate-700 hover:underline">
                        Auditoría →
                      </Link>
                    )}
                    {puedeGestionarUsuarios && (
                      <Link to="/admin/usuarios" className="font-semibold text-slate-700 hover:underline">
                        Usuarios →
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </section>

            <section
              aria-label="Gráficos operativos principales"
              className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              <article className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:col-span-1 md:p-6">
                <h2 className="mb-4 text-lg font-semibold text-slate-800">Expedientes por Estado</h2>
                <div className="flex h-80 w-full items-center justify-center">
                  {estados.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={estados}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="46%"
                          innerRadius={56}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {estados.map((entrada) => (
                            <Cell key={entrada.key} fill={entrada.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(valor) => [formatearNumero(valor), 'Expedientes']} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-center text-sm text-slate-500">Sin datos disponibles</p>
                  )}
                </div>
              </article>

              <article className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:col-span-1 lg:col-span-2 md:p-6">
                <h2 className="mb-4 text-lg font-semibold text-slate-800">Postulantes por Carrera</h2>
                <div className="flex h-80 w-full items-center justify-center">
                  {carrerasReporte.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={carrerasReporte} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-muted)' }} />
                        <YAxis allowDecimals={false} tick={{ fill: 'var(--color-muted)' }} />
                        <Tooltip formatter={(valor) => [formatearNumero(valor), 'Postulantes']} />
                        <Bar dataKey="value" name="Postulantes" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-center text-sm text-slate-500">Sin datos disponibles</p>
                  )}
                </div>
              </article>
            </section>

            {puedeVerVentanilla && (
              <section className="theme-surface w-full overflow-hidden rounded-xl border border-slate-200 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-6">
                  <div>
                    <h2 className="text-base font-semibold text-slate-800">Últimos Expedientes Registrados</h2>
                    <p className="text-xs text-slate-500">Acceso rápido al flujo operativo reciente.</p>
                  </div>
                  <Link
                    to="/admin/expedientes"
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Ver todos los expedientes →
                  </Link>
                </div>

                {cargandoExpedientes ? (
                  <div className="space-y-2 p-4">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div key={`skeleton-dash-exp-${idx}`} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                    ))}
                  </div>
                ) : ultimosExpedientes.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-500">Sin datos disponibles</p>
                ) : (
                  <>
                    <div className="space-y-3 p-4 md:hidden">
                      {ultimosExpedientes.map((exp) => (
                        <article key={exp.id_expediente} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span translate="no" className="notranslate font-mono font-bold text-slate-800">
                              {exp.codigo_expediente || exp.codigo_preregistro || '—'}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CLASES_BADGE_ESTADO[exp.estado] ?? 'bg-slate-100 text-slate-700'}`}>
                              {exp.estado_legible || ETIQUETAS_ESTADO[exp.estado] || exp.estado}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-slate-900">{exp.nombre_completo}</p>
                          <p className="mt-0.5 text-slate-600">{exp.carrera?.etiqueta || 'Sin carrera'}</p>
                          <Link
                            to={`/admin/revision-documentos?expediente=${encodeURIComponent(exp.id_expediente)}`}
                            className="mt-2.5 inline-flex min-h-9 w-full items-center justify-center rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
                          >
                            Revisar
                          </Link>
                        </article>
                      ))}
                    </div>

                    <div className="hidden w-full overflow-x-auto md:block">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                          <tr>
                            <th className="whitespace-nowrap px-4 py-3">Código</th>
                            <th className="px-4 py-3">Postulante</th>
                            <th className="px-4 py-3">Carrera</th>
                            <th className="whitespace-nowrap px-4 py-3">Estado</th>
                            <th className="whitespace-nowrap px-4 py-3 text-right">Acción</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ultimosExpedientes.map((exp) => (
                            <tr key={exp.id_expediente} className="hover:bg-slate-50">
                              <td className="whitespace-nowrap px-4 py-2.5">
                                <span translate="no" className="notranslate rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                                  {exp.codigo_expediente || exp.codigo_preregistro || '—'}
                                </span>
                              </td>
                              <td className="px-4 py-2.5">
                                <p className="font-medium text-slate-900">{exp.nombre_completo}</p>
                                <p className="text-xs text-slate-500">C.I. {exp.ci}</p>
                              </td>
                              <td className="px-4 py-2.5 text-slate-700">{exp.carrera?.etiqueta || 'Sin carrera'}</td>
                              <td className="whitespace-nowrap px-4 py-2.5">
                                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${CLASES_BADGE_ESTADO[exp.estado] ?? 'bg-slate-100 text-slate-700'}`}>
                                  {exp.estado_legible || ETIQUETAS_ESTADO[exp.estado] || exp.estado}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                <Link
                                  to={`/admin/revision-documentos?expediente=${encodeURIComponent(exp.id_expediente)}`}
                                  className="inline-flex min-h-9 items-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                                >
                                  Revisar
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        )}
        </div>
      </main>
    </div>
  );
}
