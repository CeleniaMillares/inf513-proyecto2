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
import {
  exportarExpedientesExcel,
  exportarExpedientesPdf,
  getReporteAccesos,
  getReporteFinancieros,
  getReporteOperativos,
} from '../../services/reporteService';

const COLORES = ['#2563eb', '#f59e0b', '#16a34a', '#dc2626'];

const PESTANAS = [
  { clave: 'operativos', etiqueta: 'Operativos' },
  { clave: 'financieros', etiqueta: 'Financieros' },
  { clave: 'accesos', etiqueta: 'Accesos' },
];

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

function Tabla({ titulo, columnas, filas }) {
  return (
    <section className="min-w-0 rounded-xl bg-white p-4 shadow-sm md:p-6">
      <h3 className="mb-4 text-base font-semibold text-slate-800">{titulo}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            {columnas.map((columna) => (
              <th key={columna} className="px-3 py-2">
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
            <tr key={fila.id ?? indice}>
              {columnas.map((columna) => (
                <td key={columna} className="px-3 py-2 text-slate-700">
                  {fila[columna] ?? '—'}
                </td>
              ))}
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
  const [pestana, setPestana] = useState('operativos');
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [exportando, setExportando] = useState('');
  const [mensajeExportacion, setMensajeExportacion] = useState('');

  useEffect(() => {
    let activo = true;

    const cargar = async () => {
      const resultados = await Promise.allSettled([
        getReporteOperativos(),
        getReporteFinancieros(),
        getReporteAccesos(),
      ]);

      const cargados = {};
      const errores = [];
      const claves = ['operativos', 'financieros', 'accesos'];

      resultados.forEach((resultado, indice) => {
        if (resultado.status === 'fulfilled') {
          cargados[claves[indice]] = resultado.value ?? {};
        } else {
          const reason = resultado.reason;
          console.error('[Reportes] Error al cargar', {
            reporte: claves[indice],
            status: reason?.response?.status,
            data: reason?.response?.data,
            message: reason?.message,
          });
          errores.push(`${claves[indice]}: ${mensajeError(reason, 'No se pudo cargar el reporte.')}`);
        }
      });

      if (activo) {
        setDatos(cargados);
        setError(errores.join(' | '));
      }
    };

    cargar()
      .catch((err) => {
        console.error('[Reportes] Error inesperado al cargar', err);
        if (activo) setError(mensajeError(err, 'No se pudieron cargar los reportes.'));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  const handleExportar = async (tipo) => {
    setExportando(tipo);
    setMensajeExportacion('');
    setError('');

    try {
      if (tipo === 'excel') {
        await exportarExpedientesExcel();
        setMensajeExportacion('Archivo expedientes.xlsx descargado correctamente.');
      } else {
        await exportarExpedientesPdf();
        setMensajeExportacion('Archivo reporte-expedientes.pdf descargado correctamente.');
      }
    } catch (err) {
      setError(mensajeError(err, `No se pudo exportar el reporte en ${tipo.toUpperCase()}.`));
    } finally {
      setExportando('');
    }
  };

  const estados = aArreglo(datos?.operativos?.expedientes_por_estado);
  const origenes = aArreglo(datos?.operativos?.expedientes_por_origen).filter(
    (dato) => dato.value > 0
  );
  const financieros = datos?.financieros ?? {};
  const accesos = datos?.accesos ?? {};
  const visitasPorDia = (accesos?.visitas_por_dia ?? []).map((fila) => ({
    name: fila.fecha,
    value: Number(fila.total),
  }));
  const pagosGrafico = [
    { name: 'Validados', value: Number(financieros?.pagos_validados ?? 0) },
    { name: 'Pendientes', value: Number(financieros?.pagos_pendientes ?? 0) },
  ];

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Reportes</h1>
            <p className="mt-1 text-sm text-slate-600">
              Indicadores operativos, financieros y de accesos al sistema.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={Boolean(exportando)}
              onClick={() => handleExportar('excel')}
              className="w-full min-h-11 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 md:w-auto"
            >
              {exportando === 'excel' ? 'Generando Excel…' : 'Exportar a Excel'}
            </button>
            <button
              type="button"
              disabled={Boolean(exportando)}
              onClick={() => handleExportar('pdf')}
              className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 md:w-auto"
            >
              {exportando === 'pdf' ? 'Generando PDF…' : 'Exportar a PDF'}
            </button>
          </div>
        </header>

        {mensajeExportacion && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">
            {mensajeExportacion}
          </div>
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
            <div className="flex flex-wrap gap-2 rounded-xl bg-white p-2 shadow-sm">
              {PESTANAS.map((pestanaActual) => (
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
                  titulo="Resumen financiero"
                  columnas={['Indicador', 'Valor']}
                  filas={[
                    { id: 'validados', Indicador: 'Pagos validados', Valor: financieros?.pagos_validados ?? 0 },
                    { id: 'pendientes', Indicador: 'Pagos pendientes', Valor: financieros?.pagos_pendientes ?? 0 },
                    {
                      id: 'recaudado',
                      Indicador: 'Monto total recaudado',
                      Valor: formatearMonto(financieros?.monto_total_recaudado),
                    },
                  ]}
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
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Visitas últimos 7 días</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                      {accesos?.total_visitas_ultimos_7_dias ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">Logins fallidos</p>
                    <p className="mt-2 text-3xl font-bold text-slate-800">
                      {accesos?.total_logins_fallidos ?? 0}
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
      </main>
    </div>
  );
}
