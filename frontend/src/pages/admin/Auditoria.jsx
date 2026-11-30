import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { descargarAuditoriaPdf, getAuditoria } from '../../services/auditoriaService';
import { getGestiones } from '../../services/catalogoService';
import { formatearFecha } from '../../utils/fechas';

const filtrosIniciales = {
  q: '',
  fecha_inicio: '',
  fecha_fin: '',
  id_gestion: '',
};

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

export default function Auditoria() {
  const [filtros, setFiltros] = useState(filtrosIniciales);
  const [pagina, setPagina] = useState(1);
  const [gestiones, setGestiones] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [paginacion, setPaginacion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async (filtrosAplicados, paginaDestino) => {
    setCargando(true);
    setError('');
    try {
      const respuesta = await getAuditoria({ ...filtrosAplicados, page: paginaDestino });
      console.log('[Auditoria] Datos recibidos de la API', {
        filtros: filtrosAplicados,
        pagina: paginaDestino,
        respuesta,
      });
      setRegistros(respuesta.auditoria);
      setPaginacion(respuesta.paginacion);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar la bitácora de auditoría.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar(filtrosIniciales, 1);
    getGestiones()
      .then(setGestiones)
      .catch(() => setError('No se pudo cargar el catálogo de gestiones académicas.'));
  }, [cargar]);

  const rangoValido = () => {
    if (filtros.fecha_inicio && filtros.fecha_fin && filtros.fecha_inicio > filtros.fecha_fin) {
      setError('La fecha Desde no puede ser posterior a la fecha Hasta.');
      return false;
    }
    return true;
  };

  const aplicarFiltros = (evento) => {
    evento.preventDefault();
    if (!rangoValido()) return;

    const aplicados = { ...filtros };
    setFiltros(aplicados);
    setPagina(1);
    cargar(aplicados, 1);
  };

  const cambiarPagina = (destino) => {
    if (!destino || destino < 1 || destino === pagina) return;
    if (paginacion && destino > paginacion.last_page) return;

    setPagina(destino);
    cargar(filtros, destino);
  };

  const descargarPdf = async () => {
    if (!rangoValido()) return;

    setDescargandoPdf(true);
    setError('');
    try {
      await descargarAuditoriaPdf(filtros);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo descargar el PDF de auditoría.'));
    } finally {
      setDescargandoPdf(false);
    }
  };

  const enlaces = paginacion?.links ?? [];
  const enlaceAnterior = enlaces.find((enlace) => String(enlace.label).includes('Anterior'))?.url;
  const enlaceSiguiente = enlaces.find((enlace) => String(enlace.label).includes('Siguiente'))?.url;

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-800">Auditoría del Sistema</h1>
          <p className="mt-2 text-sm text-slate-600">
            Consulte la bitácora por rangos de fecha y gestión, con 50 registros por página.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>
        )}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <form onSubmit={aplicarFiltros} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <label className="text-sm sm:col-span-2 lg:col-span-2">
              <span className="block text-slate-600">Buscar</span>
              <input
                type="search"
                value={filtros.q}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, q: evento.target.value }))}
                placeholder="Usuario, acción, recurso o IP"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="block text-slate-600">Desde</span>
              <input
                type="date"
                value={filtros.fecha_inicio}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, fecha_inicio: evento.target.value }))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="block text-slate-600">Hasta</span>
              <input
                type="date"
                value={filtros.fecha_fin}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, fecha_fin: evento.target.value }))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="block text-slate-600">Gestión</span>
              <select
                value={filtros.id_gestion}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, id_gestion: evento.target.value }))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">Todas</option>
                {gestiones.map((gestion) => (
                  <option key={gestion.id_gestion} value={gestion.id_gestion}>
                    {gestion.nombre}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-5">
              <button
                type="submit"
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
              >
                Filtrar
              </button>
              <button
                type="button"
                onClick={descargarPdf}
                disabled={descargandoPdf}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 sm:w-auto"
              >
                {descargandoPdf ? 'Generando PDF…' : 'Descargar PDF'}
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="overflow-x-auto">
              <table className="min-w-[720px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Fecha</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Usuario</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Acción</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Recurso</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">IP</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-8 text-center text-slate-500">
                      Cargando bitácora...
                    </td>
                  </tr>
                ) : registros.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-8 text-center text-slate-500">
                      No hay registros para mostrar.
                    </td>
                  </tr>
                ) : (
                  registros.map((registro) => (
                    <tr key={registro.id_auditoria} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {formatearFecha(registro.created_at)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {registro.usuario_nombre ?? 'Sistema'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{registro.accion}</td>
                      <td className="px-4 py-3 text-slate-600">{registro.recurso ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-600">{registro.ip ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${
                            registro.resultado === 'EXITO'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {registro.resultado}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {paginacion && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
              <span>
                Mostrando {registros.length} de {paginacion.total ?? 0} registros · Página{' '}
                {paginacion.current_page ?? 1} de {paginacion.last_page ?? 1}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => cambiarPagina((paginacion.current_page ?? 1) - 1)}
                  disabled={!enlaceAnterior}
                  className="min-h-10 rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => cambiarPagina((paginacion.current_page ?? 1) + 1)}
                  disabled={!enlaceSiguiente}
                  className="min-h-10 rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
