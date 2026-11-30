import { useEffect, useState } from 'react';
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
import { getGestionesAdmin } from '../../services/catalogoService';
import { getDashboard } from '../../services/dashboardService';

const COLORES = ['#2563eb', '#f59e0b', '#16a34a', '#dc2626'];
const FILTROS_VACIOS = { id_gestion: '', fecha_inicio: '', fecha_fin: '' };

function Tarjeta({ titulo, valor }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{titulo}</p>
      <p className="mt-2 text-3xl font-bold text-slate-800">{valor ?? '—'}</p>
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

  const nombreGestion = gestiones.find(
    (gestion) => gestion.id_gestion === filtrosAplicados.id_gestion
  )?.nombre;

  const hayFiltros = Boolean(
    filtrosAplicados.id_gestion || filtrosAplicados.fecha_inicio || filtrosAplicados.fecha_fin
  );

  const estados = aArreglo(datos?.expedientes_por_estado);
  const origenes = aArreglo(datos?.expedientes_por_origen).filter((dato) => dato.value > 0);

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-800">Bienvenido al Dashboard</h1>
          <p className="mt-2 text-slate-600">
            Hola, {user?.nombres} {user?.apellidos}. Tu rol actual es:{' '}
            <span className="font-semibold">{role?.nombre}</span>.
          </p>
        </div>

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-800">Filtros del dashboard</h2>
          <form onSubmit={handleAplicar} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm md:col-span-1">
              <span className="block text-slate-600">Gestión</span>
              <select
                value={filtros.id_gestion}
                onChange={(evento) =>
                  setFiltros((actual) => ({ ...actual, id_gestion: evento.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Todas</option>
                {gestiones.map((gestion) => (
                  <option key={gestion.id_gestion} value={gestion.id_gestion}>
                    {gestion.nombre}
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

            <div className="flex flex-col gap-2 sm:col-span-2 lg:flex-row lg:items-end">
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
              Filtros activos: {nombreGestion ?? '—'} ·{' '}
              {filtrosAplicados.fecha_inicio || 'sin fecha inicio'} ·{' '}
              {filtrosAplicados.fecha_fin || 'sin fecha fin'}
            </p>
          )}
        </section>

        {cargando && (
          <div className="rounded-xl bg-white p-6 text-sm text-slate-500">Cargando estadísticas…</div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
          </div>
        )}

        {datos && !cargando && !error && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Tarjeta titulo="Pagos validados" valor={datos.pagos_validados} />
              <Tarjeta titulo="Total de visitas" valor={datos.total_visitas} />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm md:p-6">
                <h2 className="mb-4 text-lg font-semibold text-slate-800">Expedientes por estado</h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={estados} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="value" name="Total" fill="#2563eb" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm md:p-6">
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
          </>
        )}
      </main>
    </div>
  );
}
