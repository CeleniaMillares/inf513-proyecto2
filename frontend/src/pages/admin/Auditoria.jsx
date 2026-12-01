import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { descargarAuditoriaPdf, getAuditoria } from '../../services/auditoriaService';
import { getGestiones } from '../../services/catalogoService';
import { formatearFecha } from '../../utils/fechas';

const filtrosIniciales = {
  q: '',
  accion: '',
  usuario: '',
  resultado: '',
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

function truncarUserAgent(userAgent, limite = 30) {
  if (!userAgent) return '—';
  const texto = String(userAgent).trim();
  if (!texto) return '—';
  return texto.length > limite ? `${texto.slice(0, limite)}…` : texto;
}

export default function Auditoria() {
  const [filtros, setFiltros] = useState(filtrosIniciales);
  const [pagina, setPagina] = useState(1);
  const [gestiones, setGestiones] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [paginacion, setPaginacion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async (filtrosAplicados, paginaDestino) => {
    setCargando(true);
    setError('');
    try {
      const respuesta = await getAuditoria({ ...filtrosAplicados, page: paginaDestino });
      setRegistros(respuesta.auditoria);
      setResumen(respuesta.resumen ?? null);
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

  const paginaActual = paginacion?.actual ?? paginacion?.current_page ?? pagina;
  const ultimaPagina = paginacion?.ultima ?? paginacion?.last_page ?? 1;
  const totalRegistros = paginacion?.total ?? registros.length;
  const puedeAnterior = paginaActual > 1;
  const puedeSiguiente = paginaActual < ultimaPagina;

  const cambiarPagina = (destino) => {
    if (!destino || destino < 1 || destino === paginaActual) return;
    if (paginacion && destino > ultimaPagina) return;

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

  const limpiarFiltros = () => {
    setFiltros(filtrosIniciales);
    setPagina(1);
    cargar(filtrosIniciales, 1);
  };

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
          <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700" role="alert">{error}</div>
        )}

        {resumen && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="theme-surface rounded-xl border p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Inicios de sesión exitosos</p>
                <p className="mt-1 text-2xl font-bold text-emerald-700">
                  {Number(resumen.logins_exitosos ?? 0).toLocaleString('es-BO')}
                </p>
              </div>
              <div className="theme-surface rounded-xl border p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Intentos de login fallidos</p>
                <p className="mt-1 text-2xl font-bold text-rose-700">
                  {Number(resumen.logins_fallidos ?? 0).toLocaleString('es-BO')}
                </p>
              </div>
              <div className="theme-surface rounded-xl border p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Direcciones IP únicas</p>
                <p className="mt-1 text-2xl font-bold text-blue-700">
                  {Number(resumen.ips_unicas ?? 0).toLocaleString('es-BO')}
                </p>
              </div>
              <div className="theme-surface rounded-xl border p-4 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total de eventos registrados</p>
                <p className="mt-1 text-2xl font-bold text-slate-800">
                  {Number(resumen.total_eventos ?? 0).toLocaleString('es-BO')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="theme-surface rounded-xl border p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-800">Recursos con mayor índice de acceso</h2>
                <p className="mt-0.5 text-xs text-slate-500">Ranking persistente de endpoints y recursos consultados.</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Recurso</th>
                        <th className="px-3 py-2 text-right">Accesos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(resumen.recursos_mas_accedidos ?? []).length === 0 ? (
                        <tr>
                          <td colSpan="3" className="px-3 py-4 text-center text-slate-500">Sin registros aún.</td>
                        </tr>
                      ) : (
                        resumen.recursos_mas_accedidos.map((item, idx) => (
                          <tr key={item.recurso}>
                            <td className="px-3 py-2 font-semibold text-slate-500">{idx + 1}</td>
                            <td translate="no" className="notranslate px-3 py-2 font-mono text-slate-800">{item.recurso}</td>
                            <td className="px-3 py-2 text-right font-bold text-blue-700">{Number(item.accesos).toLocaleString('es-BO')}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="theme-surface rounded-xl border p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-800">Páginas web con mayor tráfico</h2>
                <p className="mt-0.5 text-xs text-slate-500">Visitas persistentes acumuladas por ruta del sistema.</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Página / Ruta</th>
                        <th className="px-3 py-2 text-right">Visitas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(resumen.paginas_mas_visitadas ?? []).length === 0 ? (
                        <tr>
                          <td colSpan="3" className="px-3 py-4 text-center text-slate-500">Sin visitas registradas aún.</td>
                        </tr>
                      ) : (
                        resumen.paginas_mas_visitadas.map((item, idx) => (
                          <tr key={item.pagina}>
                            <td className="px-3 py-2 font-semibold text-slate-500">{idx + 1}</td>
                            <td className="px-3 py-2">
                              <span className="block font-medium text-slate-800">{item.titulo_pagina}</span>
                              <span translate="no" className="notranslate font-mono text-[11px] text-slate-500">{item.pagina}</span>
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-emerald-700">{Number(item.visitas).toLocaleString('es-BO')}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <form onSubmit={aplicarFiltros} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <label className="text-sm sm:col-span-2">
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
              <span className="block text-slate-600">Acción</span>
              <input
                type="search"
                value={filtros.accion}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, accion: evento.target.value }))}
                placeholder="Ej. login_fallido"
                className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="block text-slate-600">Usuario / C.I.</span>
              <input
                type="search"
                value={filtros.usuario}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, usuario: evento.target.value }))}
                placeholder="Nombre o C.I."
                className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="block text-slate-600">Resultado</span>
              <select
                value={filtros.resultado}
                onChange={(evento) => setFiltros((actual) => ({ ...actual, resultado: evento.target.value }))}
                className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="">Todos</option>
                <option value="EXITO">Éxito</option>
                <option value="FALLO">Fallo</option>
              </select>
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
            <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-4">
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
              <button
                type="button"
                onClick={limpiarFiltros}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Limpiar filtros
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Fecha</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Usuario</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Acción</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Recurso</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">IP</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Navegador/Dispositivo</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-8 text-center text-slate-500">
                      Cargando bitácora...
                    </td>
                  </tr>
                ) : registros.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-4 py-8 text-center text-slate-500">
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
                      <td translate="no" className="notranslate px-4 py-3 text-slate-600">{registro.recurso ?? '—'}</td>
                      <td translate="no" className="notranslate px-4 py-3 text-slate-600">{registro.ip ?? '—'}</td>
                      <td
                        className="px-4 py-3 whitespace-nowrap text-slate-600"
                        title={registro.user_agent || undefined}
                      >
                        {truncarUserAgent(registro.user_agent)}
                      </td>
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
                Mostrando {registros.length} de {totalRegistros} registros · Página{' '}
                {paginaActual} de {ultimaPagina}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => cambiarPagina(paginaActual - 1)}
                  disabled={!puedeAnterior || cargando}
                  className="min-h-10 rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-100 disabled:opacity-50"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => cambiarPagina(paginaActual + 1)}
                  disabled={!puedeSiguiente || cargando}
                  className="min-h-10 rounded-md border border-slate-300 px-3 py-1 hover:bg-slate-100 disabled:opacity-50"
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
