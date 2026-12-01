import { useEffect, useState } from 'react';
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
import { getCarrerasAdmin, getGestionesAdmin } from '../../services/catalogoService';
import { getDashboard } from '../../services/dashboardService';

const COLORES = ['#2563eb', '#f59e0b', '#16a34a', '#dc2626'];
const ESTADOS_EXPEDIENTE = [
  { value: 'PRE_REGISTRADO', label: 'En revisión' },
  { value: 'OBSERVADO', label: 'Observado' },
  { value: 'APROBADO', label: 'Aprobados' },
  { value: 'LISTO_REGISTRO', label: 'Listos para Registro' },
];
const ETIQUETAS_ESTADO = Object.fromEntries(ESTADOS_EXPEDIENTE.map((e) => [e.value, e.label]));
const FILTROS_VACIOS = {
  id_gestion: '',
  id_carrera: '',
  estado: '',
  fecha_inicio: '',
  fecha_fin: '',
};

function Tarjeta({ titulo, valor, subtitulo = '' }) {
  return (
    <div className="theme-surface rounded-xl border p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{titulo}</p>
      <p className="mt-2 text-3xl font-bold text-slate-800">{valor ?? '—'}</p>
      {subtitulo && <p className="mt-1 text-xs text-slate-500">{subtitulo}</p>}
    </div>
  );
}

function aArreglo(objeto) {
  return Object.entries(objeto ?? {}).map(([name, value]) => ({ name, value: Number(value) }));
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
  const { user, role } = useAuth();
  const [datos, setDatos] = useState(null);
  const [gestiones, setGestiones] = useState([]);
  const [carreras, setCarreras] = useState([]);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_VACIOS);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = (params) => {
    setCargando(true);
    setError('');

    return getDashboard(params)
      .then((respuesta) => setDatos(respuesta))
      .catch((err) => setError(mensajeError(err, 'No se pudieron cargar las estadísticas del dashboard.')))
      .finally(() => setCargando(false));
  };

  useEffect(() => {
    let activo = true;

    getDashboard()
      .then((respuesta) => {
        if (activo) setDatos(respuesta);
      })
      .catch((err) => {
        if (activo) {
          setError(mensajeError(err, 'No se pudieron cargar las estadísticas del dashboard.'));
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    getGestionesAdmin()
      .then((lista) => {
        if (activo) setGestiones(lista);
      })
      .catch((err) => {
        console.error('[Dashboard] No se pudo cargar el catálogo de gestiones', err);
      });

    getCarrerasAdmin()
      .then((lista) => {
        if (activo) setCarreras(lista);
      })
      .catch((err) => {
        console.error('[Dashboard] No se pudo cargar el catálogo de carreras', err);
      });

    return () => {
      activo = false;
    };
  }, []);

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

  const estados = aArreglo(datos?.expedientes_por_estado).map((item) => ({
    name: ETIQUETAS_ESTADO[item.name] ?? item.name,
    value: item.value,
  }));
  const origenes = aArreglo(datos?.expedientes_por_origen).filter((dato) => dato.value > 0);
  const carrerasReporte = (datos?.expedientes_por_carrera ?? []).map((fila) => ({
    name: fila.carrera,
    value: Number(fila.total),
  }));

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <div className="theme-surface rounded-xl border p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Bienvenido al Dashboard</h1>
              <p className="mt-2 text-slate-600">
                Hola, {user?.nombres} {user?.apellidos}. Tu rol actual es:{' '}
                <span className="font-semibold">{role?.nombre}</span>.
              </p>
            </div>
            {datos?.gestion_vigente_etiqueta && (
              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
                Alcance:{' '}
                <span translate="no" className="notranslate">
                  {datos.gestion_vigente_etiqueta}
                </span>
              </span>
            )}
          </div>
        </div>

        <section className="theme-surface rounded-xl border p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-800">Filtros del dashboard</h2>
          <form onSubmit={handleAplicar} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-7">
            <label className="text-sm md:col-span-1">
              <span className="block text-slate-600">Gestión</span>
              <select
                value={filtros.id_gestion}
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, id_gestion: evento.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Gestión vigente (actual)</option>
                <option value="TODAS">Todas las gestiones</option>
                {gestiones.map((gestion) => (
                  <option key={gestion.id_gestion} value={gestion.id_gestion}>
                    {gestion.nombre}{gestion.tipo ? ` (${gestion.tipo === 'ANUAL' ? 'Anual' : 'Semestral'})` : ''}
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
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-2 lg:flex-row lg:items-end">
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Tarjeta
                titulo="Pre-Registros"
                valor={Number(datos.pre_registros ?? datos.expedientes_total ?? 0).toLocaleString('es-BO')}
              />
              <Tarjeta
                titulo="En Revisión"
                valor={Number(datos.en_revision ?? datos.expedientes_por_estado?.PRE_REGISTRADO ?? 0).toLocaleString('es-BO')}
              />
              <Tarjeta
                titulo="Observados"
                valor={Number(datos.expedientes_observados ?? 0).toLocaleString('es-BO')}
              />
              <Tarjeta
                titulo="Aprobados / Expedientes"
                valor={Number(datos.aprobados ?? datos.expedientes_por_estado?.APROBADO ?? 0).toLocaleString('es-BO')}
              />
              <Tarjeta
                titulo="Órdenes Pagadas"
                valor={Number(datos.ordenes_pagadas ?? datos.pagos_validados ?? 0).toLocaleString('es-BO')}
              />
              <Tarjeta
                titulo="Listos para Registro"
                valor={Number(datos.listos_registro ?? datos.expedientes_por_estado?.LISTO_REGISTRO ?? 0).toLocaleString('es-BO')}
              />
              <Tarjeta
                titulo="Recaudación validada"
                valor={`${Number(datos.recaudacion_validada ?? 0).toLocaleString('es-BO', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })} Bs`}
              />
              <Tarjeta
                titulo="Visitas del período"
                valor={Number(datos.total_visitas ?? 0).toLocaleString('es-BO')}
                subtitulo={
                  datos.visitas_historicas !== undefined
                    ? `Total acumulado: ${Number(datos.visitas_historicas).toLocaleString('es-BO')}`
                    : ''
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:p-6">
                <h2 className="mb-4 text-lg font-semibold text-slate-800">Expedientes por estado</h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={estados} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-muted)' }} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--color-muted)' }} />
                      <Tooltip />
                      <Bar dataKey="value" name="Total" fill="var(--color-primary)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:p-6">
                <h2 className="mb-4 text-lg font-semibold text-slate-800">Expedientes por origen</h2>
                <div className="h-72 w-full">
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
                </div>
              </section>
            </div>

            <section className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:p-6">
              <h2 className="mb-4 text-lg font-semibold text-slate-800">Expedientes por carrera</h2>
              <div className="h-72 w-full">
                {carrerasReporte.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={carrerasReporte} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-muted)' }} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--color-muted)' }} />
                      <Tooltip />
                      <Bar dataKey="value" name="Total" fill="var(--color-accent)" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="pt-24 text-center text-sm text-slate-500">Sin datos para graficar.</p>
                )}
              </div>
            </section>

            <section className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:p-6">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold text-slate-800">Visitas por día</h2>
                <span className="text-xs text-slate-500">
                  {datos.visitas_por_dia?.length ?? 0} días
                </span>
              </div>
              <div className="h-72 w-full">
                {datos.visitas_por_dia?.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={datos.visitas_por_dia} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="etiqueta" tick={{ fill: 'var(--color-muted)' }} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--color-muted)' }} />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="visitas"
                        name="Visitas"
                        stroke="var(--color-primary)"
                        strokeWidth={3}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="pt-24 text-center text-sm text-slate-500">No hay visitas en el período seleccionado.</p>
                )}
              </div>
            </section>

            <section className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Estadísticas de Acceso y Tráfico Web</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Métricas persistentes de visitas por página, recursos con mayor índice de acceso y control de inicios de sesión.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Tarjeta
                  titulo="Inicios de sesión exitosos"
                  valor={Number(datos.accesos_resumen?.logins_exitosos ?? 0).toLocaleString('es-BO')}
                />
                <Tarjeta
                  titulo="Intentos de login fallidos"
                  valor={Number(datos.accesos_resumen?.logins_fallidos ?? 0).toLocaleString('es-BO')}
                />
                <Tarjeta
                  titulo="Direcciones IP únicas"
                  valor={Number(datos.accesos_resumen?.ips_unicas ?? 0).toLocaleString('es-BO')}
                  subtitulo={`Total eventos bitácora: ${Number(datos.accesos_resumen?.total_eventos ?? 0).toLocaleString('es-BO')}`}
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:p-6">
                  <h3 className="mb-4 text-lg font-semibold text-slate-800">Páginas con más visitas</h3>
                  <div className="h-72 w-full">
                    {(datos.paginas_mas_visitadas ?? []).length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={datos.paginas_mas_visitadas.map((p) => ({
                            name: p.pagina,
                            value: p.visitas,
                          }))}
                          margin={{ top: 8, right: 8, bottom: 8, left: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-muted)' }} />
                          <YAxis allowDecimals={false} tick={{ fill: 'var(--color-muted)' }} />
                          <Tooltip />
                          <Bar dataKey="value" name="Visitas" fill="var(--color-primary)" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="pt-24 text-center text-sm text-slate-500">Sin datos de páginas visitadas.</p>
                    )}
                  </div>
                </div>

                <div className="theme-surface min-w-0 rounded-xl border p-4 shadow-sm md:p-6">
                  <h3 className="mb-3 text-lg font-semibold text-slate-800">
                    Recursos con mayor índice de acceso
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Recurso / Endpoint</th>
                          <th className="px-3 py-2 text-right">Accesos</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(datos.recursos_mas_accedidos ?? []).length === 0 ? (
                          <tr>
                            <td colSpan="3" className="px-3 py-6 text-center text-slate-500">
                              Sin accesos registrados en bitácora.
                            </td>
                          </tr>
                        ) : (
                          datos.recursos_mas_accedidos.map((item, idx) => (
                            <tr key={item.recurso}>
                              <td className="px-3 py-2 font-semibold text-slate-500">{idx + 1}</td>
                              <td translate="no" className="notranslate px-3 py-2 font-mono text-slate-800">
                                {item.recurso}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-blue-700">
                                {Number(item.accesos).toLocaleString('es-BO')}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
