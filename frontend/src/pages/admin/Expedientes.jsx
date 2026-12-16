import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';
import {
  confirmarExpediente,
  getExpedientes,
  getOpcionesVentanilla,
} from '../../services/expedienteService';
import { getCarrerasAdmin, getGestionesAdmin } from '../../services/catalogoService';
import { exportarExpedientesExcel } from '../../services/reporteService';
import {
  esGestionVigente,
  esMedicinaCarrera,
  etiquetaGestionFiltro,
  filtrarGestionesCompatibles,
  formatearRangoGestion,
  PERMISOS_CONSULTA_GESTIONES,
  seleccionarGestionPreferida,
} from '../../utils/gestionCalendario';

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') {
    return Object.values(data.errors).flat().join(' ');
  }
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function classEstadoExpediente(estado) {
  if (estado === 'LISTO_REGISTRO') return 'bg-green-100 text-green-800 border border-green-200';
  if (estado === 'APROBADO') return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
  if (estado === 'OBSERVADO') return 'bg-amber-100 text-amber-800 border border-amber-200';
  return 'bg-blue-100 text-blue-800 border border-blue-200';
}

function classEstadoArchivo(estado) {
  if (estado === 'EN_ARCHIVO') return 'bg-green-100 text-green-700';
  if (estado === 'PRESTADO') return 'bg-amber-100 text-amber-700';
  return 'bg-slate-100 text-slate-600';
}

function etiquetaEstadoArchivo(estado) {
  if (estado === 'EN_ARCHIVO') return 'En archivo';
  if (estado === 'PRESTADO') return 'Prestado';
  if (estado === 'DEVUELTO') return 'Devuelto';
  return estado ?? '';
}

const formularioVacio = {
  ci: '',
  nombres: '',
  apellidos: '',
  email: '',
  telefono: '',
  colegio_procedencia: '',
  id_carrera: '',
  id_gestion: '',
};

export default function Expedientes() {
  const navigate = useNavigate();
  const { hasPermiso } = useAuth();
  const puedePagos = hasPermiso(['gestionar_pagos', 'registrar_recibos']);
  const puedeExportarExcel = hasPermiso('ver_reportes_operativos');
  const puedeVerCatalogo = hasPermiso('ver_catalogo');
  const puedeConsultarGestiones = hasPermiso(PERMISOS_CONSULTA_GESTIONES);

  const [busqueda, setBusqueda] = useState('');
  const [terminoAplicado, setTerminoAplicado] = useState('');
  const [expedientes, setExpedientes] = useState([]);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 12,
    total: 0,
    from: 0,
    to: 0,
  });
  const [modoLista, setModoLista] = useState('recientes');
  const [catalogo, setCatalogo] = useState({ carreras: [], gestiones: [] });
  const [gestionesExport, setGestionesExport] = useState([]);
  const [carrerasExport, setCarrerasExport] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [exportandoExcel, setExportandoExcel] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [codigoGenerado, setCodigoGenerado] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalExportAbierto, setModalExportAbierto] = useState(false);
  const [exportFiltros, setExportFiltros] = useState({
    gestion_id: '',
    fecha_desde: '',
    fecha_hasta: '',
    carrera_id: '',
    estado: '',
  });
  const [form, setForm] = useState(formularioVacio);
  const montajeInicialRef = useRef(true);

  const carreraModalObj = useMemo(
    () => catalogo.carreras.find((c) => c.id_carrera === form.id_carrera) ?? null,
    [catalogo.carreras, form.id_carrera]
  );
  const gestionesModalCompatibles = useMemo(
    () => filtrarGestionesCompatibles(catalogo.gestiones, carreraModalObj),
    [catalogo.gestiones, carreraModalObj]
  );
  const sinGestionCompatibleModal =
    Boolean(carreraModalObj) && gestionesModalCompatibles.length === 0;
  const esCarreraModalSoloPrimerPeriodo = Boolean(
    carreraModalObj &&
      (String(carreraModalObj.tipo ?? '').toUpperCase() === 'ANUAL' ||
        esMedicinaCarrera(carreraModalObj))
  );
  const gestionModalObj =
    gestionesModalCompatibles.find((g) => g.id_gestion === form.id_gestion) ??
    catalogo.gestiones.find((g) => g.id_gestion === form.id_gestion) ??
    null;
  const gestionModalVigente = gestionModalObj ? esGestionVigente(gestionModalObj) : true;

  const cargar = useCallback(async (q = '', page = 1) => {
    setCargando(true);
    setError('');
    try {
      const respuesta = await getExpedientes({ q, page });
      const items = respuesta.data ?? respuesta.expedientes ?? [];
      setExpedientes(items);
      setMeta(
        respuesta.meta ?? {
          current_page: page,
          last_page: 1,
          per_page: 12,
          total: items.length,
          from: items.length ? 1 : 0,
          to: items.length,
        }
      );
      setModoLista(respuesta.modo ?? (q ? 'busqueda' : 'recientes'));
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar la lista de expedientes.'));
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarCatalogo = useCallback(async () => {
    try {
      const opciones = await getOpcionesVentanilla();
      setCatalogo({
        carreras: opciones.carreras ?? [],
        gestiones: opciones.gestiones ?? [],
      });
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo cargar el catálogo de ventanilla.'));
    }
  }, []);

  useEffect(() => {
    cargar('', 1);
    cargarCatalogo();
    if (puedeConsultarGestiones || puedeVerCatalogo) {
      Promise.allSettled([
        puedeConsultarGestiones ? getGestionesAdmin() : Promise.resolve([]),
        puedeVerCatalogo ? getCarrerasAdmin() : Promise.resolve([]),
      ]).then(([gRes, cRes]) => {
        if (gRes.status === 'fulfilled' && Array.isArray(gRes.value) && gRes.value.length > 0) {
          setGestionesExport(gRes.value);
        }
        if (cRes.status === 'fulfilled' && Array.isArray(cRes.value) && cRes.value.length > 0) {
          setCarrerasExport(cRes.value);
        }
      });
    }
  }, [cargar, cargarCatalogo, puedeConsultarGestiones, puedeVerCatalogo]);

  useEffect(() => {
    if (montajeInicialRef.current) {
      montajeInicialRef.current = false;
      return undefined;
    }

    const valor = busqueda.trim();
    if (valor === terminoAplicado) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setTerminoAplicado(valor);
      cargar(valor, 1);
    }, 300);

    return () => clearTimeout(timer);
  }, [busqueda, terminoAplicado, cargar]);

  const handleBuscar = (evento) => {
    evento.preventDefault();
    const valor = busqueda.trim();
    setTerminoAplicado(valor);
    setMensaje('');
    setCodigoGenerado('');
    cargar(valor, 1);
  };

  const handleLimpiar = () => {
    setBusqueda('');
    setTerminoAplicado('');
    setMensaje('');
    setCodigoGenerado('');
    cargar('', 1);
  };

  const cambiarPagina = (nuevaPagina) => {
    if (cargando) return;
    if (nuevaPagina < 1 || nuevaPagina > (meta.last_page || 1)) return;
    cargar(terminoAplicado, nuevaPagina);
  };

  const abrirNuevo = () => {
    setForm(formularioVacio);
    setModalAbierto(true);
    setError('');
    setMensaje('');
  };

  const cerrarModal = () => setModalAbierto(false);

  const abrirModalExport = () => {
    setError('');
    setMensaje('');
    setModalExportAbierto(true);
  };

  const cerrarModalExport = () => {
    if (!exportandoExcel) setModalExportAbierto(false);
  };

  const handleDescargarExcel = async (evento) => {
    evento.preventDefault();
    if (
      exportFiltros.fecha_desde &&
      exportFiltros.fecha_hasta &&
      exportFiltros.fecha_desde > exportFiltros.fecha_hasta
    ) {
      setError('La fecha desde no puede ser posterior a la fecha hasta.');
      return;
    }

    const gestionesDisponibles = gestionesExport.length ? gestionesExport : catalogo.gestiones;
    const gestionObj = gestionesDisponibles.find((g) => g.id_gestion === exportFiltros.gestion_id);

    setExportandoExcel(true);
    setError('');
    setMensaje('');
    try {
      const nombreArchivo = await exportarExpedientesExcel(exportFiltros, gestionObj?.nombre ?? '');
      setModalExportAbierto(false);
      setMensaje(`Archivo Excel descargado correctamente (${nombreArchivo}).`);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo exportar el listado de expedientes a Excel.'));
    } finally {
      setExportandoExcel(false);
    }
  };

  const guardar = async (evento) => {
    evento.preventDefault();

    setGuardando(true);
    setError('');
    setMensaje('');
    setCodigoGenerado('');

    try {
      const respuesta = await confirmarExpediente({
        ci: form.ci,
        nombres: form.nombres,
        apellidos: form.apellidos,
        email: form.email || null,
        telefono: form.telefono || null,
        colegio_procedencia: form.colegio_procedencia || null,
        id_carrera: form.id_carrera,
        id_gestion: form.id_gestion,
      });

      setMensaje('Expediente generado correctamente.');
      setCodigoGenerado(respuesta.expediente?.codigo_expediente ?? '');
      cerrarModal();
      setBusqueda('');
      setTerminoAplicado('');
      await cargar('', 1);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo registrar el postulante y generar su expediente.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <div className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-slate-800">Expedientes / Postulantes</h1>
              <p className="mt-2 text-sm text-slate-600">
                Consulte los expedientes recientes, realice búsquedas específicas y acceda de forma directa a su revisión, pagos, archivo físico o seguimiento.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              {puedeExportarExcel && (
                <button
                  type="button"
                  onClick={abrirModalExport}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:w-auto"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6M8 13l3 4m0-4-3 4m5-2h3" />
                  </svg>
                  <span>Exportar Excel</span>
                </button>
              )}
              <button
                type="button"
                onClick={abrirNuevo}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
              >
                Nuevo Postulante
              </button>
            </div>
          </div>
        </div>

        {mensaje && (
          <div className="break-words rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {codigoGenerado && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <span className="block text-xs font-semibold uppercase tracking-wide">
              Código de expediente generado
            </span>
            <strong translate="no" className="notranslate mt-1 block break-all font-mono text-xl">
              {codigoGenerado}
            </strong>
          </div>
        )}

        {error && (
          <div className="break-words rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>
        )}

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <form onSubmit={handleBuscar} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="Buscar por C.I., código EXP-..., código PRE-... o nombre del postulante..."
              aria-label="Buscar expedientes"
              className="min-h-11 w-full min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
            >
              Buscar
            </button>
            {(terminoAplicado || modoLista === 'busqueda') && (
              <button
                type="button"
                onClick={handleLimpiar}
                className="min-h-11 w-full rounded-md border-2 border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800 sm:w-auto"
              >
                Limpiar búsqueda
              </button>
            )}
          </form>
        </section>

        <section className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-slate-800">
                {modoLista === 'busqueda' ? 'Resultados de búsqueda' : 'Expedientes Registrados'}
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {meta.total ?? expedientes.length}
              </span>
              {modoLista === 'busqueda' && terminoAplicado && (
                <span className="break-words text-xs text-slate-500">
                  para «<span translate="no" className="notranslate break-all font-medium text-slate-700">{terminoAplicado}</span>»
                </span>
              )}
            </div>
            {modoLista === 'busqueda' && (
              <button
                type="button"
                onClick={handleLimpiar}
                className="text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline"
              >
                Limpiar búsqueda
              </button>
            )}
          </div>

          <div className="space-y-3 p-4 md:hidden">
            {cargando ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={`skeleton-exp-card-${idx}`}
                  className="animate-pulse rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="h-5 w-32 rounded bg-slate-200" />
                    <div className="h-5 w-20 rounded-full bg-slate-200" />
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-slate-200" />
                    <div className="h-3 w-1/2 rounded bg-slate-200" />
                    <div className="h-3 w-2/3 rounded bg-slate-200" />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3">
                    <div className="h-9 rounded-md bg-slate-200" />
                    <div className="h-9 rounded-md bg-slate-200" />
                  </div>
                </div>
              ))
            ) : !expedientes.length ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {modoLista === 'busqueda'
                  ? 'No se encontraron expedientes que coincidan con la búsqueda.'
                  : 'Aún no hay expedientes registrados.'}
              </p>
            ) : (
              expedientes.map((exp) => (
                <article
                  key={exp.id_expediente}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="min-w-0">
                      <span
                        translate="no"
                        className="notranslate inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-800"
                      >
                        {exp.codigo_expediente || '—'}
                      </span>
                      {exp.codigo_preregistro && (
                        <span
                          translate="no"
                          className="notranslate mt-1 block font-mono text-[11px] text-slate-500"
                        >
                          {exp.codigo_preregistro}
                        </span>
                      )}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${classEstadoExpediente(exp.estado)}`}
                    >
                      {exp.estado_legible || exp.estado}
                    </span>
                  </div>

                  <dl className="mt-2.5 space-y-1.5 text-xs">
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">Postulante</dt>
                      <dd className="break-words text-sm font-semibold text-slate-800">
                        {exp.nombre_completo || '—'}
                      </dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">C.I.</dt>
                        <dd translate="no" className="notranslate font-mono text-slate-800">
                          {exp.ci || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Archivo Físico</dt>
                        <dd className="mt-0.5">
                          {exp.ubicacion_archivo ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                translate="no"
                                className="notranslate rounded bg-white px-2 py-0.5 font-semibold text-slate-800"
                              >
                                {exp.ubicacion_archivo.etiqueta_compacta || exp.ubicacion_archivo.etiqueta}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${classEstadoArchivo(exp.ubicacion_archivo.estado)}`}
                              >
                                {etiquetaEstadoArchivo(exp.ubicacion_archivo.estado)}
                              </span>
                            </div>
                          ) : (
                            <span className="italic text-slate-400">Sin ubicar</span>
                          )}
                        </dd>
                      </div>
                    </div>
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">Carrera</dt>
                      <dd className="break-words text-slate-700">
                        {exp.carrera?.codigo_plan ? (
                          <>
                            <span
                              translate="no"
                              className="notranslate mr-1.5 inline-block rounded bg-white px-1.5 py-0.5 font-mono font-semibold text-slate-700"
                            >
                              {exp.carrera.codigo_plan}
                            </span>
                            <span>{exp.carrera.nombre}</span>
                          </>
                        ) : (
                          <span>{exp.carrera?.etiqueta || 'Sin carrera'}</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/admin/revision-documentos?expediente=${encodeURIComponent(exp.id_expediente)}`)
                      }
                      className="min-h-10 w-full rounded-md bg-blue-600 px-2.5 py-2 text-center text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Editar
                    </button>
                    {puedePagos && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/admin/ordenes-pago?expediente=${encodeURIComponent(exp.id_expediente)}`)
                        }
                        className="min-h-10 w-full rounded-md bg-emerald-600 px-2.5 py-2 text-center text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        Orden de Pago
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/admin/archivo-fisico?expediente=${encodeURIComponent(exp.id_expediente)}`)
                      }
                      className="min-h-10 w-full rounded-md border-2 border-slate-400 bg-white px-2.5 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      Archivo Físico
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/admin/seguimiento?expediente=${encodeURIComponent(exp.id_expediente)}`)
                      }
                      className="min-h-10 w-full rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-2 text-center text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      Seguimiento
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          <div className="hidden w-full overflow-x-auto rounded-xl md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Código de Expediente</th>
                  <th className="whitespace-nowrap px-4 py-3">C.I.</th>
                  <th className="px-4 py-3">Postulante</th>
                  <th className="px-4 py-3">Carrera</th>
                  <th className="whitespace-nowrap px-4 py-3">Estado del Trámite</th>
                  <th className="whitespace-nowrap px-4 py-3">Archivo Físico</th>
                  <th className="px-4 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargando &&
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={`skeleton-exp-row-${idx}`} className="animate-pulse">
                      <td className="px-4 py-3.5"><div className="h-6 w-28 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-20 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-44 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-52 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-6 w-24 rounded-full bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-6 w-28 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-1.5">
                          <div className="h-8 w-14 rounded bg-slate-200" />
                          <div className="h-8 w-24 rounded bg-slate-200" />
                        </div>
                      </td>
                    </tr>
                  ))}

                {!cargando && !expedientes.length && (
                  <tr>
                    <td colSpan="7" className="px-4 py-8 text-center text-slate-500">
                      {modoLista === 'busqueda'
                        ? 'No se encontraron expedientes que coincidan con la búsqueda.'
                        : 'Aún no hay expedientes registrados.'}
                    </td>
                  </tr>
                )}

                {!cargando &&
                  expedientes.map((exp) => (
                    <tr key={exp.id_expediente} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 align-top">
                        <span
                          translate="no"
                          className="notranslate inline-block rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800"
                        >
                          {exp.codigo_expediente || '—'}
                        </span>
                        {exp.codigo_preregistro && (
                          <span
                            translate="no"
                            className="notranslate mt-1 block font-mono text-[11px] text-slate-500"
                          >
                            {exp.codigo_preregistro}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-top font-medium text-slate-800">
                        <span translate="no" className="notranslate font-mono text-xs sm:text-sm">
                          {exp.ci || '—'}
                        </span>
                      </td>
                      <td className="break-words px-4 py-3 align-top font-medium text-slate-800">
                        {exp.nombre_completo || '—'}
                      </td>
                      <td className="break-words px-4 py-3 align-top text-slate-700">
                        {exp.carrera?.codigo_plan ? (
                          <div>
                            <span
                              translate="no"
                              className="notranslate mr-1.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-700"
                            >
                              {exp.carrera.codigo_plan}
                            </span>
                            <span>{exp.carrera.nombre}</span>
                          </div>
                        ) : (
                          <span>{exp.carrera?.etiqueta || 'Sin carrera'}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-top">
                        <span
                          className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${classEstadoExpediente(exp.estado)}`}
                        >
                          {exp.estado_legible || exp.estado}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-top">
                        {exp.ubicacion_archivo ? (
                          <div className="space-y-1">
                            <span
                              translate="no"
                              title={exp.ubicacion_archivo.etiqueta}
                              className="notranslate inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800"
                            >
                              {exp.ubicacion_archivo.etiqueta_compacta || exp.ubicacion_archivo.etiqueta}
                            </span>
                            <span
                              className={`block w-fit rounded-full px-2 py-0.5 text-[11px] font-medium ${classEstadoArchivo(exp.ubicacion_archivo.estado)}`}
                            >
                              {etiquetaEstadoArchivo(exp.ubicacion_archivo.estado)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">Sin ubicar</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/revision-documentos?expediente=${encodeURIComponent(exp.id_expediente)}`)
                            }
                            title="Revisar y editar ficha y documentos del expediente"
                            className="min-h-9 whitespace-nowrap rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                          >
                            Editar
                          </button>
                          {puedePagos && (
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/admin/ordenes-pago?expediente=${encodeURIComponent(exp.id_expediente)}`)
                              }
                              title="Ir a Órdenes de Pago y Recibos para este expediente"
                              className="min-h-9 whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              Generar Orden de Pago
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/archivo-fisico?expediente=${encodeURIComponent(exp.id_expediente)}`)
                            }
                            title="Gestionar ubicación y préstamos en Archivo Físico"
                            className="min-h-9 whitespace-nowrap rounded-md border-2 border-slate-400 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:text-slate-100 dark:hover:bg-slate-800"
                          >
                            Archivo Físico
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/seguimiento?expediente=${encodeURIComponent(exp.id_expediente)}`)
                            }
                            title="Ver línea de tiempo, historial y checklist de cierre"
                            className="min-h-9 whitespace-nowrap rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                          >
                            Seguimiento
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 text-sm sm:px-6">
            <p className="text-xs text-slate-500">
              Página <span className="font-semibold text-slate-700">{meta.current_page}</span> de{' '}
              <span className="font-semibold text-slate-700">{meta.last_page}</span>
              {meta.total > 0 && (
                <> · Mostrando {meta.from}–{meta.to} de {meta.total} registros</>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cambiarPagina((meta.current_page || 1) - 1)}
                disabled={cargando || (meta.current_page || 1) <= 1}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => cambiarPagina((meta.current_page || 1) + 1)}
                disabled={cargando || (meta.current_page || 1) >= (meta.last_page || 1)}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        </section>
        </div>
      </main>

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Nuevo Postulante</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Registre los datos personales y genere su expediente.
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarModal}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <form onSubmit={guardar} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="text-sm">
                <span className="block text-slate-600">C.I. *</span>
                <input
                  required
                  value={form.ci}
                  onChange={(evento) => setForm((actual) => ({ ...actual, ci: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Nombres *</span>
                <input
                  required
                  value={form.nombres}
                  onChange={(evento) => setForm((actual) => ({ ...actual, nombres: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Apellidos *</span>
                <input
                  required
                  value={form.apellidos}
                  onChange={(evento) => setForm((actual) => ({ ...actual, apellidos: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Correo electrónico</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(evento) => setForm((actual) => ({ ...actual, email: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Teléfono</span>
                <input
                  value={form.telefono}
                  onChange={(evento) => setForm((actual) => ({ ...actual, telefono: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Colegio de procedencia</span>
                <input
                  value={form.colegio_procedencia}
                  onChange={(evento) =>
                    setForm((actual) => ({ ...actual, colegio_procedencia: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Carrera *</span>
                <select
                  required
                  value={form.id_carrera}
                  onChange={(evento) => {
                    const nuevaCarreraId = evento.target.value;
                    const carreraSel =
                      catalogo.carreras.find((c) => c.id_carrera === nuevaCarreraId) ?? null;
                    const gestionSugerida = seleccionarGestionPreferida(
                      catalogo.gestiones,
                      carreraSel
                    );
                    setForm((actual) => ({
                      ...actual,
                      id_carrera: nuevaCarreraId,
                      id_gestion: gestionSugerida?.id_gestion ?? '',
                    }));
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Seleccione una carrera</option>
                  {catalogo.carreras.map((carrera) => (
                    <option key={carrera.id_carrera} value={carrera.id_carrera}>
                      {carrera.codigo && carrera.plan ? `${carrera.codigo}-${carrera.plan} · ${carrera.nombre}` : carrera.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="block text-slate-600">Gestión *</span>
                <select
                  required
                  disabled={sinGestionCompatibleModal}
                  value={form.id_gestion}
                  onChange={(evento) => setForm((actual) => ({ ...actual, id_gestion: evento.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="">
                    {sinGestionCompatibleModal
                      ? 'Sin gestión compatible disponible'
                      : 'Seleccione una gestión'}
                  </option>
                  {gestionesModalCompatibles.map((gestion) => (
                    <option key={gestion.id_gestion} value={gestion.id_gestion}>
                      {gestion.nombre} — {String(gestion.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL' ? 'Anualizada' : 'Semestralizada'} ({formatearRangoGestion(gestion)})
                      {esGestionVigente(gestion) ? ' · Vigente' : ' · No vigente'}
                    </option>
                  ))}
                </select>
                {sinGestionCompatibleModal && (
                  <span role="alert" className="mt-1.5 block rounded border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-900">
                    {esCarreraModalSoloPrimerPeriodo
                      ? 'En el segundo semestre (2/YYYY) solo se habilitan carreras semestralizadas. No hay gestión 1/YYYY activa para carreras anualizadas o Medicina.'
                      : 'No hay una gestión académica compatible disponible para esta carrera.'}
                  </span>
                )}
                {gestionModalObj && !gestionModalVigente && (
                  <span role="alert" className="mt-1.5 block rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-950">
                    La gestión {gestionModalObj.nombre} no está vigente ({formatearRangoGestion(gestionModalObj)}).
                  </span>
                )}
              </label>
              <div className="text-sm md:col-span-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-blue-900">
                <span className="font-semibold">Trámite oficial:</span> Trámite Oficial de Ingreso Libre
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end md:col-span-2">
                <button
                  type="button"
                  onClick={cerrarModal}
                  className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    guardando ||
                    sinGestionCompatibleModal ||
                    (Boolean(carreraModalObj) && !form.id_gestion) ||
                    (Boolean(gestionModalObj) && !gestionModalVigente)
                  }
                  className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                >
                  {guardando ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {modalExportAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  Exportar Expedientes a Excel (.xlsx)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Seleccione los filtros opcionales para generar el archivo con todos los datos completos de los postulantes.
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarModalExport}
                disabled={exportandoExcel}
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleDescargarExcel} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">
                <span className="block font-medium text-slate-700">Gestión Académica</span>
                <select
                  value={exportFiltros.gestion_id}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, gestion_id: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Todas las gestiones</option>
                  {(gestionesExport.length ? gestionesExport : catalogo.gestiones).map((gestion) => (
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
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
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
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="text-sm sm:col-span-2">
                <span className="block font-medium text-slate-700">Carrera</span>
                <select
                  value={exportFiltros.carrera_id}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, carrera_id: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Todas las carreras</option>
                  {(carrerasExport.length ? carrerasExport : catalogo.carreras).map((carrera) => (
                    <option key={carrera.id_carrera} value={carrera.id_carrera}>
                      {carrera.codigo && carrera.plan
                        ? `${carrera.codigo}-${carrera.plan} · ${carrera.nombre}`
                        : carrera.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm sm:col-span-2">
                <span className="block font-medium text-slate-700">Estado del Trámite</span>
                <select
                  value={exportFiltros.estado}
                  onChange={(evento) =>
                    setExportFiltros((actual) => ({ ...actual, estado: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  <option value="">Todos</option>
                  <option value="EN_REVISION">En Revisión</option>
                  <option value="OBSERVADO">Observado</option>
                  <option value="APROBADO">Aprobado</option>
                  <option value="PAGADO">Pagado</option>
                  <option value="LISTO_REGISTRO">Registrado en la U</option>
                </select>
              </label>

              <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarModalExport}
                  disabled={exportandoExcel}
                  className="w-full min-h-11 rounded-md border-2 border-slate-400 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={exportandoExcel}
                  className="w-full min-h-11 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:w-auto"
                >
                  {exportandoExcel ? 'Generando Excel…' : 'Descargar Excel (.xlsx)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
