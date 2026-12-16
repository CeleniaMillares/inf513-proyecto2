import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import BotonVolver from '../../components/layout/BotonVolver';
import FichaPostulanteForm, { crearFichaInicial } from '../../components/formularios/FichaPostulanteForm';
import SelectorArchivoDoble from '../../components/formularios/SelectorArchivoDoble';
import { useAuth } from '../../context/AuthContext';
import {
  descargarArchivoAutenticado,
  obtenerBlobAutenticado,
} from '../../services/api';
import { getSeguimiento } from '../../services/seguimientoService';
import { prepararArchivoSubida } from '../../utils/archivoSubida';
import {
  aprobarFormulario,
  actualizarFormulario,
  getDocumentos,
  getExpedientes,
  marcarDocumentoRecibido,
  observarFormulario,
  validarDocumento,
  observarDocumento,
  adjuntarDocumento,
  crearDocumentoAdicional,
} from '../../services/expedienteService';

const TAMANO_MAXIMO_ARCHIVO = 5 * 1024 * 1024;
const RESUMEN_VACIO = { total: 0, pendientes: 0, recibidos: 0, validados: 0, observados: 0 };
const ETIQUETAS_RESUMEN = {
  total: 'Total documentos',
  pendientes: 'Pendientes',
  recibidos: 'Recibidos',
  validados: 'Aprobados',
  observados: 'Observados',
};
const TABS_REVISION = [
  { id: 'ingreso_carrera', label: '1. Ingreso y Carrera', tipo: 'datos', sections: [1, 2] },
  { id: 'personal_seguro', label: '2. Datos Personales y Seguro', tipo: 'datos', sections: [3] },
  { id: 'identidad_nacimiento', label: '3. Identidad y Nacimiento', tipo: 'datos', sections: [4] },
  { id: 'direccion', label: '4. Dirección Actual', tipo: 'datos', sections: [5] },
  { id: 'unidad_educativa', label: '5. Unidad Educativa', tipo: 'datos', sections: [6] },
  { id: 'documentos_recepcion', label: '6. Documentos y Recepción Física', tipo: 'documentos', sections: [] },
];
const INDICE_TAB_DOCUMENTOS = TABS_REVISION.length - 1;
const OBSERVACIONES_RAPIDAS_DOCUMENTO = [
  'Falta documento en carpeta física (entregar en ventanilla)',
  'Documento físico incompleto o sin legalizar',
  'Archivo digital borroso o ilegible',
];
const estadoFormularioConfig = {
  APROBADO: { texto: 'Formulario Aprobado', clase: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300' },
  OBSERVADO: { texto: 'Formulario: Observado', clase: 'bg-rose-100 text-rose-800 ring-1 ring-rose-300' },
  PENDIENTE: { texto: 'Formulario: Pendiente de Revisión', clase: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300' },
};
const etiquetaEstadoDoc = {
  PENDIENTE: 'Pendiente',
  RECIBIDO: 'Recibido',
  VALIDADO: 'Validado',
  OBSERVADO: 'Observado',
};
const estadoClase = {
  PENDIENTE: 'bg-slate-100 text-slate-700',
  RECIBIDO: 'bg-blue-100 text-blue-800',
  VALIDADO: 'bg-emerald-100 text-emerald-800',
  OBSERVADO: 'bg-rose-100 text-rose-800',
};

function calcularResumenDocumentos(lista = []) {
  return {
    total: lista.length,
    pendientes: lista.filter((doc) => doc.estado === 'PENDIENTE').length,
    recibidos: lista.filter((doc) => doc.estado === 'RECIBIDO').length,
    validados: lista.filter((doc) => doc.estado === 'VALIDADO').length,
    observados: lista.filter((doc) => doc.estado === 'OBSERVADO').length,
  };
}
const estadoExpedienteClase = {
  PRE_REGISTRADO: 'bg-blue-100 text-blue-800',
  OBSERVADO: 'bg-rose-100 text-rose-800',
  APROBADO: 'bg-emerald-100 text-emerald-800',
  LISTO_REGISTRO: 'bg-slate-800 text-white',
};
const estadoExpedienteLegible = {
  PRE_REGISTRADO: 'En revisión',
  OBSERVADO: 'Observado',
  APROBADO: 'Documentos Aprobados',
  LISTO_REGISTRO: 'Listo para Registro',
};

function extraerMensaje(error) {
  const datos = error?.response?.data;
  if (typeof datos === 'string') return datos;
  if (datos?.errors && typeof datos.errors === 'object') {
    const lista = Object.values(datos.errors).flat().filter(Boolean);
    if (lista.length > 0) return lista.join(' ');
  }
  return datos?.mensaje || datos?.message || 'No se pudo completar la operación.';
}

function nombreValidador(documento) {
  const nombres = documento?.validador?.nombres ?? '';
  const apellidos = documento?.validador?.apellidos ?? '';
  return `${nombres} ${apellidos}`.trim() || '—';
}

function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? String(valor) : fecha.toLocaleString('es-BO');
}

function nombreArchivo(ruta) {
  return String(ruta).split('/').pop();
}

function esPdfDocumento(tipoMime = '', nombre = '') {
  const mime = String(tipoMime).toLowerCase();
  const archivo = String(nombre).toLowerCase();
  return mime.includes('pdf') || archivo.endsWith('.pdf');
}

function esImagenDocumento(tipoMime = '', nombre = '') {
  const mime = String(tipoMime).toLowerCase();
  const archivo = String(nombre).toLowerCase();
  return (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(archivo)
  );
}

function ToggleRecepcionFisica({ documento, onToggle, disabled, mostrarAyuda = false }) {
  const activo = Boolean(documento?.recibido_fisico);

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={activo}
          aria-label={`¿Entregó documento físico? ${documento?.nombre_requisito ?? ''}`}
          disabled={disabled}
          onClick={() => onToggle(documento)}
          title="Marque cuando el postulante entregue el documento físico en ventanilla."
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
            activo ? 'bg-blue-600' : 'bg-slate-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
              activo ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
        <span className="text-xs font-medium text-slate-700">
          ¿Entregó documento físico?{' '}
          <strong className={activo ? 'text-blue-700' : 'text-slate-500'}>
            {activo ? 'Sí' : 'No'}
          </strong>
        </span>
      </div>
      {mostrarAyuda && (
        <p className="text-[11px] text-slate-500">
          Marque cuando el postulante entregue el documento físico en ventanilla.
        </p>
      )}
    </div>
  );
}

function SelectorExpedienteRevision() {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const [terminoAplicado, setTerminoAplicado] = useState('');
  const [expedientes, setExpedientes] = useState([]);
  const [resumenKpis, setResumenKpis] = useState(null);
  const [filtroActivo, setFiltroActivo] = useState('');
  const [metaPaginacion, setMetaPaginacion] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 12,
    total: 0,
    from: 0,
    to: 0,
  });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async (q = '', page = 1, estado = '') => {
    setCargando(true);
    setError('');
    try {
      const data = await getExpedientes({ q, page, estado });
      const items = data.data ?? data.expedientes ?? [];
      setExpedientes(items);
      setResumenKpis(data.resumen ?? null);
      setMetaPaginacion(
        data.meta ?? {
          current_page: page,
          last_page: 1,
          per_page: 12,
          total: items.length,
          from: items.length ? 1 : 0,
          to: items.length,
        }
      );
    } catch (err) {
      setError(extraerMensaje(err));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar('', 1, '');
  }, [cargar]);

  const buscar = (evento) => {
    evento.preventDefault();
    const valor = busqueda.trim();
    setTerminoAplicado(valor);
    cargar(valor, 1, filtroActivo);
  };

  const limpiar = () => {
    setBusqueda('');
    setTerminoAplicado('');
    setFiltroActivo('');
    cargar('', 1, '');
  };

  const cambiarPagina = (nuevaPagina) => {
    if (cargando) return;
    if (nuevaPagina < 1 || nuevaPagina > (metaPaginacion.last_page || 1)) return;
    cargar(terminoAplicado, nuevaPagina, filtroActivo);
  };

  const aplicarFiltroKpi = (estadoObjetivo) => {
    const siguiente = filtroActivo === estadoObjetivo ? '' : estadoObjetivo;
    setFiltroActivo(siguiente);
    cargar(terminoAplicado, 1, siguiente);
  };

  const limpiarFiltroKpi = () => {
    setFiltroActivo('');
    cargar(terminoAplicado, 1, '');
  };

  const etiquetaFiltro = (estado) => {
    if (estado === 'PRE_REGISTRADO') return 'En Proceso';
    if (estado === 'OBSERVADO') return 'Observados';
    if (estado === 'APROBADO') return 'Aprobados';
    if (estado === 'LISTO_REGISTRO') return 'Cerrados';
    return estado;
  };

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 overflow-y-auto p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <div className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <h1 className="text-2xl font-bold text-slate-900">Revisión de Documentos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Seleccione uno de los últimos expedientes registrados o busque por C.I., código <span translate="no" className="notranslate">EXP-...</span>, código <span translate="no" className="notranslate">PRE-...</span> o nombre para revisar su ficha y requisitos.
          </p>
        </div>

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <form onSubmit={buscar} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="Buscar por C.I., código EXP-..., PRE-... o nombre..."
              className="min-h-11 w-full min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto"
            >
              Buscar
            </button>
            {terminoAplicado && (
              <button
                type="button"
                onClick={limpiar}
                className="min-h-11 w-full rounded-md border-2 border-slate-400 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 sm:w-auto"
              >
                Limpiar búsqueda
              </button>
            )}
          </form>
        </section>

        <section aria-label="Resumen de revisión documental" className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => aplicarFiltroKpi('PRE_REGISTRADO')}
            aria-pressed={filtroActivo === 'PRE_REGISTRADO'}
            className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              filtroActivo === 'PRE_REGISTRADO'
                ? 'border-blue-500 ring-2 ring-blue-200'
                : 'border-blue-100 hover:border-blue-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">En Proceso</p>
              <p className="mt-1.5 text-3xl font-bold text-blue-700">{resumenKpis?.en_proceso ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">Pendientes de validar</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
              </svg>
            </div>
          </button>

          <button
            type="button"
            onClick={() => aplicarFiltroKpi('OBSERVADO')}
            aria-pressed={filtroActivo === 'OBSERVADO'}
            className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              filtroActivo === 'OBSERVADO'
                ? 'border-rose-500 ring-2 ring-rose-200'
                : 'border-rose-100 hover:border-rose-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Observados</p>
              <p className="mt-1.5 text-3xl font-bold text-rose-600">{resumenKpis?.observados ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">Con documentos observados</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
              </svg>
            </div>
          </button>

          <button
            type="button"
            onClick={() => aplicarFiltroKpi('APROBADO')}
            aria-pressed={filtroActivo === 'APROBADO'}
            className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              filtroActivo === 'APROBADO'
                ? 'border-emerald-500 ring-2 ring-emerald-200'
                : 'border-emerald-100 hover:border-emerald-300'
            }`}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Listos para Cierre</p>
              <p className="mt-1.5 text-3xl font-bold text-emerald-700">{resumenKpis?.listos_cierre ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">Requisitos aprobados</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
            </div>
          </button>

          <button
            type="button"
            onClick={() => aplicarFiltroKpi('LISTO_REGISTRO')}
            aria-pressed={filtroActivo === 'LISTO_REGISTRO'}
            className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              filtroActivo === 'LISTO_REGISTRO'
                ? 'border-slate-600 ring-2 ring-slate-300'
                : 'border-slate-200 hover:border-slate-400'
            }`}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cerrados</p>
              <p className="mt-1.5 text-3xl font-bold text-slate-800">{resumenKpis?.cerrados ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">Expedientes finalizados</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <rect x="4" y="10" width="16" height="10" rx="2" />
                <path strokeLinecap="round" d="M8 10V7a4 4 0 1 1 8 0v3" />
              </svg>
            </div>
          </button>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        <section className="w-full overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-800">
                {terminoAplicado ? 'Resultados de búsqueda' : 'Expedientes Registrados'}
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {metaPaginacion.total ?? expedientes.length}
              </span>
              {filtroActivo && (
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                  Estado: {etiquetaFiltro(filtroActivo)}
                </span>
              )}
            </div>
            {filtroActivo && (
              <button
                type="button"
                onClick={limpiarFiltroKpi}
                disabled={cargando}
                className="min-h-9 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
              >
                Limpiar filtros · Ver Todos
              </button>
            )}
          </div>

          <div className="space-y-3 p-4 md:hidden">
            {cargando ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <div key={`skeleton-rev-card-${idx}`} className="animate-pulse rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="h-4 w-28 rounded bg-slate-200" />
                    <div className="h-5 w-20 rounded-full bg-slate-200" />
                  </div>
                  <div className="mt-2.5 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="h-3 w-1/2 rounded bg-slate-200" />
                  </div>
                  <div className="mt-3 h-9 w-full rounded-md bg-slate-200" />
                </div>
              ))
            ) : !expedientes.length ? (
              <p className="py-6 text-center text-sm text-slate-500">No se encontraron expedientes.</p>
            ) : (
              expedientes.map((exp) => (
                <article
                  key={exp.id_expediente}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <span translate="no" className="notranslate rounded bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                      {exp.codigo_expediente || exp.codigo_preregistro || '—'}
                    </span>
                    <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                      {exp.estado_legible || exp.estado}
                    </span>
                  </div>
                  <dl className="mt-2.5 space-y-1.5 text-xs">
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">Postulante</dt>
                      <dd className="break-words text-sm font-semibold text-slate-800">{exp.nombre_completo}</dd>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">C.I.</dt>
                        <dd translate="no" className="notranslate font-mono text-slate-700">{exp.ci}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Carrera</dt>
                        <dd className="break-words text-slate-600">{exp.carrera?.etiqueta}</dd>
                      </div>
                    </div>
                  </dl>
                  <div className="mt-3 border-t border-slate-200 pt-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/admin/revision-documentos?expediente=${encodeURIComponent(exp.id_expediente)}`)
                      }
                      className="min-h-10 w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Revisar Documentos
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
                  <th className="whitespace-nowrap px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargando &&
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={`skeleton-rev-row-${idx}`} className="animate-pulse">
                      <td className="px-4 py-3.5"><div className="h-5 w-28 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-20 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-44 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-4 w-48 rounded bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-5 w-24 rounded-full bg-slate-200" /></td>
                      <td className="px-4 py-3.5"><div className="h-9 w-36 rounded-md bg-slate-200" /></td>
                    </tr>
                  ))}
                {!cargando && !expedientes.length && (
                  <tr>
                    <td colSpan="6" className="px-4 py-6 text-center text-slate-500">
                      No se encontraron expedientes.
                    </td>
                  </tr>
                )}
                {!cargando &&
                  expedientes.map((exp) => (
                    <tr key={exp.id_expediente} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3">
                        <span translate="no" className="notranslate inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                          {exp.codigo_expediente || exp.codigo_preregistro || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span translate="no" className="notranslate font-mono text-xs font-medium">
                          {exp.ci}
                        </span>
                      </td>
                      <td className="break-words px-4 py-3 font-medium text-slate-800">{exp.nombre_completo}</td>
                      <td className="break-words px-4 py-3 text-slate-600">{exp.carrera?.etiqueta}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                          {exp.estado_legible || exp.estado}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/admin/revision-documentos?expediente=${encodeURIComponent(exp.id_expediente)}`)
                          }
                          className="min-h-10 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          Revisar Documentos
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 text-xs text-slate-600 sm:px-6">
            <p>
              Página <span className="font-semibold text-slate-800">{metaPaginacion.current_page}</span> de{' '}
              <span className="font-semibold text-slate-800">{metaPaginacion.last_page}</span>
              {metaPaginacion.total > 0 && (
                <> · Mostrando {metaPaginacion.from}–{metaPaginacion.to} de {metaPaginacion.total} registros</>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cambiarPagina((metaPaginacion.current_page || 1) - 1)}
                disabled={cargando || (metaPaginacion.current_page || 1) <= 1}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => cambiarPagina((metaPaginacion.current_page || 1) + 1)}
                disabled={cargando || (metaPaginacion.current_page || 1) >= (metaPaginacion.last_page || 1)}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        </section>
        </div>
      </main>
    </div>
  );
}

export default function RevisionDocumentos() {
  const { id: idParam } = useParams();
  const [searchParams] = useSearchParams();
  const id = idParam || searchParams.get('expediente') || '';
  const location = useLocation();
  const { hasPermiso } = useAuth();
  const puedeValidar = hasPermiso('validar_documentos');
  const [expediente, setExpediente] = useState(location.state?.expediente ?? null);
  const [ficha, setFicha] = useState(() => crearFichaInicial(
    location.state?.expediente?.postulante,
    location.state?.expediente?.formulario?.datos_json
  ));
  const [documentos, setDocumentos] = useState([]);
  const [resumen, setResumen] = useState(RESUMEN_VACIO);
  const [cargando, setCargando] = useState(Boolean(id));
  const [error, setError] = useState('');
  const [errorModal, setErrorModal] = useState('');
  const [erroresPorDocumento, setErroresPorDocumento] = useState({});
  const [mensaje, setMensaje] = useState('');
  const [toast, setToast] = useState(null);
  const [procesando, setProcesando] = useState('');
  const [modalObservacion, setModalObservacion] = useState({ abierto: false, documento: null, motivo: '' });
  const [modalObservarFicha, setModalObservarFicha] = useState({ abierto: false, motivo: '' });
  const [modalArchivo, setModalArchivo] = useState({ abierto: false, documento: null, archivo: null });
  const [modalExtra, setModalExtra] = useState({ abierto: false, nombre: '', archivo: null });
  const [modalFichaCompleta, setModalFichaCompleta] = useState(false);
  const [optimizandoArchivo, setOptimizandoArchivo] = useState(false);
  const [pestanaActiva, setPestanaActiva] = useState(0);
  const [subTabDocumentos, setSubTabDocumentos] = useState('pendientes');
  const [editandoFicha, setEditandoFicha] = useState(false);
  const [fichaSnapshot, setFichaSnapshot] = useState(null);
  const [seguimiento, setSeguimiento] = useState(null);
  const [vistaPreviaDoc, setVistaPreviaDoc] = useState({
    abierto: false,
    cargando: false,
    documento: null,
    url: '',
    tipoMime: '',
    nombre: '',
    error: '',
  });
  const urlVistaPreviaRef = useRef('');

  const documentosPendientes = useMemo(
    () => documentos.filter((doc) => doc.estado !== 'VALIDADO'),
    [documentos]
  );

  const documentosAprobados = useMemo(
    () => documentos.filter((doc) => doc.estado === 'VALIDADO'),
    [documentos]
  );

  const totalesProgreso = useMemo(() => {
    const hayDocs = documentos.length > 0;
    const total = hayDocs ? documentos.length : resumen.total;
    const validados = hayDocs
      ? documentos.filter((doc) => doc.estado === 'VALIDADO').length
      : resumen.validados;
    const observados = hayDocs
      ? documentos.filter((doc) => doc.estado === 'OBSERVADO').length
      : resumen.observados;
    const porcentaje = total > 0 ? Math.min(100, Math.round((validados / total) * 100)) : 0;

    return { total, validados, observados, porcentaje };
  }, [documentos, resumen.total, resumen.validados, resumen.observados]);

  const refrescarSeguimiento = useCallback(async () => {
    if (!id) return;
    try {
      const datos = await getSeguimiento(id);
      setSeguimiento(datos);
      if (datos?.estado_expediente) {
        setExpediente((actual) => (actual ? { ...actual, estado: datos.estado_expediente } : actual));
      }
    } catch (err) {
      setError(err?.response?.data?.mensaje || err?.message || 'No se pudo actualizar el estado de seguimiento del expediente.');
    }
  }, [id]);

  const cargar = useCallback(async () => {
    if (!id) return;
    setError('');
    try {
      const [docsRes, segRes] = await Promise.allSettled([
        getDocumentos(id),
        getSeguimiento(id),
      ]);

      if (docsRes.status === 'rejected') {
        throw docsRes.reason;
      }

      const data = docsRes.value;
      const fichaCargada = crearFichaInicial(data.expediente?.postulante, data.expediente?.formulario?.datos_json);
      setExpediente(data.expediente);
      setFicha(fichaCargada);
      setFichaSnapshot(fichaCargada);
      setEditandoFicha(false);
      setDocumentos(data.documentos ?? []);
      setResumen(data.resumen ?? RESUMEN_VACIO);

      if (segRes.status === 'fulfilled') {
        setSeguimiento(segRes.value);
      }
    } catch (errorCarga) {
      setError(extraerMensaje(errorCarga));
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    setSubTabDocumentos('pendientes');
    if (urlVistaPreviaRef.current) {
      URL.revokeObjectURL(urlVistaPreviaRef.current);
      urlVistaPreviaRef.current = '';
    }
    setVistaPreviaDoc({
      abierto: false,
      cargando: false,
      documento: null,
      url: '',
      tipoMime: '',
      nombre: '',
      error: '',
    });
  }, [id]);

  useEffect(() => () => {
    if (urlVistaPreviaRef.current) {
      URL.revokeObjectURL(urlVistaPreviaRef.current);
      urlVistaPreviaRef.current = '';
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!toast || toast.tipo !== 'exito') return undefined;
    const temporizador = setTimeout(() => {
      setToast(null);
    }, 4500);
    return () => clearTimeout(temporizador);
  }, [toast]);

  const limpiarErrorDocumento = (idDocumento) => {
    if (!idDocumento) return;
    setErroresPorDocumento((actual) => {
      if (!actual[idDocumento]) return actual;
      const copia = { ...actual };
      delete copia[idDocumento];
      return copia;
    });
  };

  const registrarErrorDocumento = (idDocumento, texto) => {
    setError(texto);
    setToast({ tipo: 'error', texto });
    if (idDocumento) {
      setErroresPorDocumento((actual) => ({ ...actual, [idDocumento]: texto }));
    }
  };

  const aplicarCambio = (actualizado, estadoExpediente = null) => {
    if (!actualizado) return;
    setDocumentos((actuales) => {
      const siguiente = actuales.map((documento) => {
        if (documento.id_documento !== actualizado.id_documento) {
          return documento;
        }
        return {
          ...documento,
          ...actualizado,
          nombre_requisito:
            actualizado.nombre_requisito
            ?? actualizado.nombre_requisito_historico
            ?? documento.nombre_requisito,
          obligatorio_requisito:
            actualizado.obligatorio_requisito
            ?? actualizado.obligatorio_requisito_historico
            ?? documento.obligatorio_requisito,
        };
      });
      setResumen(calcularResumenDocumentos(siguiente));
      return siguiente;
    });
    if (estadoExpediente) {
      setExpediente((actual) => (actual ? { ...actual, estado: estadoExpediente } : actual));
    }
  };

  const marcarRecibido = async (documento) => {
    setError('');
    setMensaje('');
    setToast(null);
    limpiarErrorDocumento(documento.id_documento);
    setProcesando(documento.id_documento);
    try {
      const nuevoEstadoFisico = !documento.recibido_fisico;
      const respuesta = await marcarDocumentoRecibido(documento.id_documento, nuevoEstadoFisico);
      aplicarCambio(respuesta.documento, respuesta.expediente_estado);
      const textoExito = respuesta.mensaje ?? (nuevoEstadoFisico ? 'Documento recibido físicamente.' : 'Documento marcado como pendiente físico.');
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      void refrescarSeguimiento();
    } catch (errorOperacion) {
      registrarErrorDocumento(documento.id_documento, extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const validar = async (documento, opciones = {}) => {
    setError('');
    setMensaje('');
    setToast(null);
    limpiarErrorDocumento(documento.id_documento);

    const recibirFisico = Boolean(opciones.recibir_fisico || opciones.recibido_fisico || opciones.presentado_fisico);
    if (!recibirFisico && documento.recibido_fisico !== true && documento.estado !== 'RECIBIDO') {
      registrarErrorDocumento(documento.id_documento, 'Marque recibido físico primero antes de aprobar este documento.');
      return;
    }

    setProcesando(documento.id_documento);
    try {
      const respuesta = await validarDocumento(documento.id_documento, opciones);
      aplicarCambio(respuesta.documento, respuesta.expediente_estado);
      const textoExito = respuesta.mensaje ?? 'Documento aprobado correctamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      void refrescarSeguimiento();
    } catch (errorOperacion) {
      registrarErrorDocumento(documento.id_documento, extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const abrirObservacion = (documento) => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalObservacion({ abierto: true, documento, motivo: '' });
  };

  const cerrarObservacion = () => {
    setErrorModal('');
    setModalObservacion({ abierto: false, documento: null, motivo: '' });
  };

  const confirmarObservacion = async () => {
    const motivo = modalObservacion.motivo.trim();
    if (!motivo) {
      setErrorModal('Debe indicar el motivo de la observación.');
      return;
    }

    setErrorModal('');
    setProcesando(modalObservacion.documento.id_documento);
    try {
      const respuesta = await observarDocumento(modalObservacion.documento.id_documento, motivo);
      aplicarCambio(respuesta.documento, respuesta.expediente_estado);
      limpiarErrorDocumento(modalObservacion.documento.id_documento);
      const textoExito = respuesta.mensaje ?? 'Documento observado correctamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      cerrarObservacion();
      void refrescarSeguimiento();
    } catch (errorOperacion) {
      setErrorModal(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const abrirArchivo = (documento) => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalArchivo({ abierto: true, documento, archivo: null });
  };

  const cerrarArchivo = () => {
    setErrorModal('');
    setModalArchivo({ abierto: false, documento: null, archivo: null });
  };

  const seleccionarArchivoModal = async (archivo) => {
    setErrorModal('');
    if (!archivo) {
      setModalArchivo((actual) => ({ ...actual, archivo: null }));
      return;
    }

    setOptimizandoArchivo(true);
    try {
      const optimizado = await prepararArchivoSubida(archivo, { maxBytes: TAMANO_MAXIMO_ARCHIVO });
      setModalArchivo((actual) => ({ ...actual, archivo: optimizado }));
    } catch (errorArchivo) {
      setModalArchivo((actual) => ({ ...actual, archivo: null }));
      setErrorModal(errorArchivo.message || 'No se pudo preparar el archivo seleccionado.');
    } finally {
      setOptimizandoArchivo(false);
    }
  };

  const seleccionarArchivoExtra = async (archivo) => {
    setErrorModal('');
    if (!archivo) {
      setModalExtra((actual) => ({ ...actual, archivo: null }));
      return;
    }

    setOptimizandoArchivo(true);
    try {
      const optimizado = await prepararArchivoSubida(archivo, { maxBytes: TAMANO_MAXIMO_ARCHIVO });
      setModalExtra((actual) => ({ ...actual, archivo: optimizado }));
    } catch (errorArchivo) {
      setModalExtra((actual) => ({ ...actual, archivo: null }));
      setErrorModal(errorArchivo.message || 'No se pudo preparar el archivo seleccionado.');
    } finally {
      setOptimizandoArchivo(false);
    }
  };

  const confirmarArchivo = async () => {
    if (!modalArchivo.archivo) {
      setErrorModal('Debe seleccionar un archivo PDF, JPG o PNG.');
      return;
    }

    setErrorModal('');
    setProcesando(modalArchivo.documento.id_documento);
    try {
      const respuesta = await adjuntarDocumento(modalArchivo.documento.id_documento, modalArchivo.archivo);
      aplicarCambio(respuesta.documento, respuesta.expediente_estado);
      limpiarErrorDocumento(modalArchivo.documento.id_documento);
      const textoExito = respuesta.mensaje ?? 'Archivo adjuntado correctamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      cerrarArchivo();
      void refrescarSeguimiento();
    } catch (errorOperacion) {
      setErrorModal(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const abrirExtra = () => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalExtra({ abierto: true, nombre: '', archivo: null });
  };

  const cerrarExtra = () => {
    setErrorModal('');
    setModalExtra({ abierto: false, nombre: '', archivo: null });
  };

  const confirmarExtra = async () => {
    const nombre = modalExtra.nombre.trim();
    if (!nombre) {
      setErrorModal('Debe indicar el nombre del documento adicional.');
      return;
    }

    setErrorModal('');
    setProcesando('extra');
    try {
      const respuesta = await crearDocumentoAdicional(id, { nombre, archivo: modalExtra.archivo });
      cerrarExtra();
      setPestanaActiva(INDICE_TAB_DOCUMENTOS);
      const textoExito = respuesta.mensaje ?? 'Documento adicional agregado correctamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      await cargar();
    } catch (errorOperacion) {
      setErrorModal(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const aprobar = async () => {
    setError('');
    setMensaje('');
    setProcesando('formulario');
    try {
      const respuesta = await aprobarFormulario(id);
      const textoExito = respuesta.mensaje ?? 'Formulario aprobado correctamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      await cargar();
    } catch (errorOperacion) {
      const msg = extraerMensaje(errorOperacion);
      setError(msg);
      setToast({ tipo: 'error', texto: msg });
    } finally {
      setProcesando('');
    }
  };

  const iniciarEdicionFicha = () => {
    setError('');
    setMensaje('');
    setFichaSnapshot(ficha);
    setEditandoFicha(true);
    if (pestanaActiva === INDICE_TAB_DOCUMENTOS) {
      setPestanaActiva(0);
    }
  };

  const cerrarVistaPreviaDoc = useCallback(() => {
    if (urlVistaPreviaRef.current) {
      URL.revokeObjectURL(urlVistaPreviaRef.current);
      urlVistaPreviaRef.current = '';
    }
    setVistaPreviaDoc({
      abierto: false,
      cargando: false,
      documento: null,
      url: '',
      tipoMime: '',
      nombre: '',
      error: '',
    });
  }, []);

  useEffect(() => {
    if (!vistaPreviaDoc.abierto) return undefined;
    const onKeyDown = (evento) => {
      if (evento.key === 'Escape') {
        cerrarVistaPreviaDoc();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [vistaPreviaDoc.abierto, cerrarVistaPreviaDoc]);

  const abrirDocumentoPrivado = async (documento) => {
    if (!documento?.id_documento) return;
    const nombreDoc = nombreArchivo(documento.archivo_digital) || documento.nombre_requisito || 'documento';

    if (urlVistaPreviaRef.current) {
      URL.revokeObjectURL(urlVistaPreviaRef.current);
      urlVistaPreviaRef.current = '';
    }

    setVistaPreviaDoc({
      abierto: true,
      cargando: true,
      documento,
      url: '',
      tipoMime: '',
      nombre: nombreDoc,
      error: '',
    });

    try {
      const blob = await obtenerBlobAutenticado(`/documentos/${documento.id_documento}/archivo`, '');
      const url = URL.createObjectURL(blob);
      urlVistaPreviaRef.current = url;
      setVistaPreviaDoc({
        abierto: true,
        cargando: false,
        documento,
        url,
        tipoMime: blob.type || '',
        nombre: nombreDoc,
        error: '',
      });
    } catch (err) {
      setVistaPreviaDoc((actual) => ({
        ...actual,
        cargando: false,
        error: err?.message || 'No se pudo cargar la vista previa del documento digital.',
      }));
    }
  };

  const descargarDocumentoPrivado = async (documento) => {
    if (!documento?.id_documento) return;
    const nombreDoc = nombreArchivo(documento.archivo_digital) || 'documento';
    try {
      await descargarArchivoAutenticado(`/documentos/${documento.id_documento}/archivo`, nombreDoc);
    } catch (err) {
      setToast({
        tipo: 'error',
        texto: err?.message || 'No se pudo descargar el documento digital.',
      });
    }
  };

  const cancelarEdicionFicha = () => {
    setError('');
    if (fichaSnapshot) {
      setFicha(fichaSnapshot);
    }
    setEditandoFicha(false);
  };

  const guardarFicha = async () => {
    setError('');
    setMensaje('');
    setProcesando('ficha');
    try {
      const respuesta = await actualizarFormulario(id, ficha);
      setEditandoFicha(false);
      const textoExito = respuesta.mensaje ?? 'Datos actualizados correctamente. Debe aprobar el formulario nuevamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      await cargar();
    } catch (errorOperacion) {
      const msg = extraerMensaje(errorOperacion);
      setError(msg);
      setToast({ tipo: 'error', texto: msg });
    } finally {
      setProcesando('');
    }
  };

  const abrirObservarFicha = () => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalObservarFicha({
      abierto: true,
      motivo: expediente?.formulario?.observacion ?? expediente?.formulario?.datos_json?.observacion_formulario ?? '',
    });
  };

  const cerrarObservarFicha = () => {
    setErrorModal('');
    setModalObservarFicha({ abierto: false, motivo: '' });
  };

  const confirmarObservarFicha = async () => {
    const motivo = modalObservarFicha.motivo.trim();
    if (!motivo) {
      setErrorModal('Debe anotar qué dato de la ficha debe corregirse.');
      return;
    }

    setErrorModal('');
    setProcesando('observar_ficha');
    try {
      const respuesta = await observarFormulario(id, motivo);
      cerrarObservarFicha();
      const textoExito = respuesta.mensaje ?? 'Formulario observado correctamente.';
      setMensaje(textoExito);
      setToast({ tipo: 'exito', texto: textoExito });
      await cargar();
    } catch (errorOperacion) {
      setErrorModal(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const cerrado = expediente?.estado === 'LISTO_REGISTRO';
  const estadoFormularioActual = expediente?.formulario?.estado ?? 'PENDIENTE';
  const badgeFormulario = estadoFormularioConfig[estadoFormularioActual] ?? estadoFormularioConfig.PENDIENTE;
  const observacionFormulario = expediente?.formulario?.observacion
    ?? expediente?.formulario?.datos_json?.observacion_formulario
    ?? '';
  const tabActual = TABS_REVISION[pestanaActiva] ?? TABS_REVISION[0];
  const esTabDocumentos = tabActual.tipo === 'documentos';

  const estadoMacro = useMemo(() => {
    const docsObligatorios = documentos.filter((doc) => !doc.es_adicional && doc.obligatorio_requisito);
    const faltanDocs = docsObligatorios.filter((doc) => doc.estado !== 'VALIDADO').length;
    const docsObservados = documentos.filter((doc) => doc.estado === 'OBSERVADO').length;

    const formularioOk = estadoFormularioActual === 'APROBADO';
    const documentosOk = docsObligatorios.length === 0 ? true : faltanDocs === 0;
    const sinObsOk = docsObservados === 0;
    const pagosOk = seguimiento ? Boolean(seguimiento.pagos) : null;
    const archivoOk = seguimiento ? Boolean(seguimiento.archivo) : null;
    const alertasOk = seguimiento ? Boolean(seguimiento.alertas) : null;

    const cumplidas = [
      formularioOk,
      documentosOk,
      sinObsOk,
      pagosOk === true,
      archivoOk === true,
      alertasOk === true,
    ].filter(Boolean).length;

    const faltantes = [];
    if (docsObservados > 0) {
      faltantes.push(
        docsObservados === 1
          ? 'Hay 1 documento observado'
          : `Hay ${docsObservados} documentos observados`
      );
    }
    if (faltanDocs > 0) {
      faltantes.push(
        faltanDocs === 1
          ? 'Falta 1 documento por validar'
          : `Faltan ${faltanDocs} documentos por validar`
      );
    }
    if (!formularioOk) {
      faltantes.push(
        estadoFormularioActual === 'OBSERVADO'
          ? 'El formulario tiene observaciones'
          : 'El formulario está pendiente de aprobación'
      );
    }
    if (pagosOk === false) {
      faltantes.push('El pago está pendiente');
    }
    if (archivoOk === false) {
      faltantes.push('Falta ubicar el expediente en archivo físico');
    }
    if (alertasOk === false && docsObservados === 0) {
      faltantes.push('Hay alertas administrativas abiertas');
    }

    if (cerrado) {
      return {
        color: 'verde',
        titulo: 'Expediente Cerrado (Listo para Registro)',
        detalle: 'Todas las condiciones cumplidas. Expediente listo para registro institucional.',
        cumplidas: 6,
        todoListo: false,
      };
    }

    if (seguimiento && faltantes.length === 0) {
      return {
        color: 'verde',
        titulo: 'Listo para cerrar',
        detalle: 'Todo listo, vaya a Seguimiento para cerrar.',
        cumplidas,
        todoListo: true,
      };
    }

    if (docsObservados > 0 || estadoFormularioActual === 'OBSERVADO' || expediente?.estado === 'OBSERVADO') {
      return {
        color: 'rojo',
        titulo: 'Observado',
        detalle: faltantes.length > 0 ? faltantes.join(' · ') : 'El expediente presenta observaciones pendientes.',
        cumplidas,
        todoListo: false,
      };
    }

    return {
      color: 'amarillo',
      titulo: 'En revisión',
      detalle: faltantes.length > 0 ? faltantes.join(' · ') : 'Verificando condiciones de cierre…',
      cumplidas,
      todoListo: false,
    };
  }, [cerrado, documentos, estadoFormularioActual, expediente?.estado, seguimiento]);

  if (!id) {
    return <SelectorExpedienteRevision />;
  }

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 overflow-y-auto p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-5">
          <header className="sticky top-0 z-20 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <BotonVolver to="/admin/revision" />
                  <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Revisión de Documentos</h1>
                  {expediente?.postulante && (
                    <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                      {`${expediente.postulante.nombres ?? ''} ${expediente.postulante.apellidos ?? ''}`.trim()}
                      {expediente.postulante.ci ? ` · C.I. ${expediente.postulante.ci}` : ''}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <span>
                    Expediente <span translate="no" className="notranslate font-mono font-semibold">{expediente?.codigo_expediente ?? id}</span>
                  </span>
                  {expediente?.carrera?.nombre && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {expediente.carrera.codigo && expediente.carrera.plan ? (
                        <>
                          <span translate="no" className="notranslate font-mono font-semibold">
                            {expediente.carrera.codigo}-{expediente.carrera.plan}
                          </span>{' '}
                          · {expediente.carrera.nombre}
                        </>
                      ) : (
                        expediente.carrera.nombre
                      )}
                    </span>
                  )}
                  {expediente?.gestion?.nombre && (
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">
                      Gestión:{' '}
                      <span translate="no" className="notranslate font-mono">
                        {expediente.gestion.nombre}
                      </span>
                    </span>
                  )}
                  {expediente?.estado && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        estadoExpedienteClase[expediente.estado] ?? 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {estadoExpedienteLegible[expediente.estado] ?? expediente.estado}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => setModalFichaCompleta(true)}
                  className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
                >
                  Ver Ficha Completa
                </button>
                {!cerrado && (
                  <button
                    type="button"
                    onClick={abrirExtra}
                    className="min-h-10 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 sm:w-auto"
                  >
                    + Agregar Documento Extra
                  </button>
                )}
              </div>
            </div>

            <div className={`mt-3 flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
              estadoMacro.color === 'verde'
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                : estadoMacro.color === 'rojo'
                  ? 'border-rose-200 bg-rose-50/80 text-rose-950'
                  : 'border-amber-200 bg-amber-50/80 text-amber-950'
            }`}>
              <div className="flex min-w-0 items-start gap-3 sm:items-center">
                <div
                  aria-label={`Semáforo del expediente: ${estadoMacro.titulo}`}
                  className="flex shrink-0 items-center gap-1 rounded-full border border-slate-300/80 bg-white px-2 py-1 shadow-2xs"
                >
                  <span
                    title="Observado"
                    className={`h-3 w-3 rounded-full transition ${
                      estadoMacro.color === 'rojo'
                        ? 'bg-rose-600 ring-2 ring-rose-300'
                        : 'bg-rose-200/60'
                    }`}
                  />
                  <span
                    title="En revisión"
                    className={`h-3 w-3 rounded-full transition ${
                      estadoMacro.color === 'amarillo'
                        ? 'bg-amber-500 ring-2 ring-amber-200'
                        : 'bg-amber-200/60'
                    }`}
                  />
                  <span
                    title="Listo para cerrar"
                    className={`h-3 w-3 rounded-full transition ${
                      estadoMacro.color === 'verde'
                        ? 'bg-emerald-600 ring-2 ring-emerald-200'
                        : 'bg-emerald-200/60'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide">
                      Estado macro: {estadoMacro.titulo}
                    </span>
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                      {estadoMacro.cumplidas}/6 condiciones
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-xs font-medium opacity-90">
                    {estadoMacro.detalle}
                  </p>
                </div>
              </div>
              {estadoMacro.todoListo && expediente?.id_expediente && (
                <Link
                  to={`/admin/seguimiento?expediente=${encodeURIComponent(expediente.id_expediente)}`}
                  className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Ir a Seguimiento →
                </Link>
              )}
            </div>

            <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badgeFormulario.clase}`}>
                  {badgeFormulario.texto}
                </span>
                {editandoFicha && (
                  <span className="text-xs font-medium text-blue-700">
                    Editando ficha: guarde los cambios para continuar.
                  </span>
                )}
                {estadoFormularioActual === 'OBSERVADO' && observacionFormulario && !editandoFicha && (
                  <span className="break-words text-xs text-rose-700">
                    Motivo: {observacionFormulario}
                  </span>
                )}
              </div>

              {!cerrado && estadoFormularioActual !== 'APROBADO' && (
                <div className="flex flex-wrap items-center gap-2">
                  {!editandoFicha ? (
                    <>
                      <button
                        type="button"
                        onClick={iniciarEdicionFicha}
                        disabled={cargando || Boolean(procesando)}
                        className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Editar Datos
                      </button>
                      {puedeValidar && (
                        <>
                          <button
                            type="button"
                            onClick={aprobar}
                            disabled={cargando || procesando === 'formulario'}
                            className="min-h-10 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {procesando === 'formulario' ? 'Aprobando…' : 'Aprobar Formulario'}
                          </button>
                          <button
                            type="button"
                            onClick={abrirObservarFicha}
                            disabled={cargando || Boolean(procesando)}
                            className="min-h-10 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            Observar Formulario
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={cancelarEdicionFicha}
                        disabled={procesando === 'ficha'}
                        className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={guardarFicha}
                        disabled={cargando || procesando === 'ficha'}
                        className="min-h-10 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {procesando === 'ficha' ? 'Guardando datos…' : 'Guardar Datos'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </header>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {error}
            </div>
          )}
          {mensaje && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {mensaje}
            </div>
          )}

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 pt-3 pb-3 sm:px-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span className="font-semibold uppercase tracking-wide text-slate-500">
                  {esTabDocumentos
                    ? 'Parte 2 · Revisión de Documentos y Recepción Física'
                    : 'Parte 1 · Revisión de Datos (Ficha Oficial UAGRM)'}
                </span>
                <span className="text-slate-500">
                  Paso {pestanaActiva + 1} de {TABS_REVISION.length}
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Secciones de revisión del expediente"
                className="flex flex-wrap items-center gap-1.5"
              >
                {TABS_REVISION.map((tabItem, indice) => {
                  const activa = pestanaActiva === indice;
                  const esDocs = tabItem.tipo === 'documentos';

                  return (
                    <button
                      key={tabItem.id}
                      type="button"
                      role="tab"
                      aria-selected={activa}
                      onClick={() => setPestanaActiva(indice)}
                      className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        activa
                          ? esDocs
                            ? 'bg-emerald-700 text-white shadow-xs'
                            : 'bg-blue-600 text-white shadow-xs'
                          : esDocs
                            ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{tabItem.label}</span>
                      {esDocs && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            activa
                              ? 'bg-white/20 text-white'
                              : totalesProgreso.total > 0 && totalesProgreso.validados === totalesProgreso.total
                                ? 'bg-emerald-200 text-emerald-900'
                                : totalesProgreso.observados > 0
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-white text-emerald-800'
                          }`}
                        >
                          {totalesProgreso.validados}/{totalesProgreso.total}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {!esTabDocumentos ? (
              <div className="p-4 sm:p-5">
                <div className="border-b border-slate-200 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      {tabActual.label} · Ficha Oficial UAGRM
                    </h2>
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeFormulario.clase}`}>
                      {badgeFormulario.texto}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {editandoFicha
                      ? 'Modo edición activo. Al guardar los datos, la ficha deberá aprobarse nuevamente.'
                      : 'Vista de solo lectura para verificar con los papeles físicos. Use "Editar Datos" en la barra superior si detecta un error.'}
                  </p>
                </div>

                {estadoFormularioActual === 'OBSERVADO' && observacionFormulario && (
                  <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <span className="font-semibold">Observación en ficha:</span> {observacionFormulario}
                  </div>
                )}

                <div className="mt-4 space-y-4">
                  {tabActual.sections.map((numeroSeccion) => (
                    <FichaPostulanteForm
                      key={numeroSeccion}
                      section={numeroSeccion}
                      value={ficha}
                      onChange={setFicha}
                      disabled={cerrado || cargando || !editandoFicha}
                    />
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setPestanaActiva((actual) => Math.max(0, actual - 1))}
                    disabled={pestanaActiva === 0}
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    ← Sección anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => setPestanaActiva((actual) => Math.min(INDICE_TAB_DOCUMENTOS, actual + 1))}
                    className={`min-h-10 rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                      pestanaActiva === INDICE_TAB_DOCUMENTOS - 1
                        ? 'bg-emerald-700 hover:bg-emerald-800'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {pestanaActiva === INDICE_TAB_DOCUMENTOS - 1
                      ? 'Ir a Documentos y Recepción Física →'
                      : 'Siguiente sección →'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Documentos y Recepción Física</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Los requisitos físicos se reciben ordenados en folder amarillo en Ventanilla de la FICH.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalFichaCompleta(true)}
                      className="min-h-9 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Ver Ficha Completa
                    </button>
                    <span className="text-xs font-medium text-slate-500">{totalesProgreso.total} en total</span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Progreso: {totalesProgreso.validados}/{totalesProgreso.total} documentos validados
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {totalesProgreso.total > 0 && totalesProgreso.validados === totalesProgreso.total
                          ? 'Todos los requisitos documentales han sido aprobados.'
                          : `${totalesProgreso.observados} observados · ${resumen.recibidos} recibidos en físico · ${resumen.pendientes} pendientes`}
                      </p>
                    </div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        totalesProgreso.total > 0 && totalesProgreso.validados === totalesProgreso.total
                          ? 'bg-emerald-100 text-emerald-800'
                          : totalesProgreso.observados > 0
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {totalesProgreso.porcentaje}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Progreso de validación documental"
                    aria-valuenow={totalesProgreso.porcentaje}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        totalesProgreso.total > 0 && totalesProgreso.validados === totalesProgreso.total
                          ? 'bg-emerald-600'
                          : totalesProgreso.observados > 0
                            ? 'bg-rose-500'
                            : 'bg-blue-600'
                      }`}
                      style={{ width: `${totalesProgreso.porcentaje}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {Object.entries(resumen).map(([clave, valor]) => (
                    <div key={clave} className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {ETIQUETAS_RESUMEN[clave] ?? clave}
                      </p>
                      <p className="mt-1 text-lg font-semibold text-slate-900">{valor}</p>
                    </div>
                  ))}
                </div>

                {cargando ? (
                  <p className="p-6 text-sm text-slate-500">Cargando documentos…</p>
                ) : documentos.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                    No hay documentos registrados para este expediente.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                      <div role="tablist" aria-label="Subsecciones de revisión documental" className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={subTabDocumentos === 'pendientes'}
                          onClick={() => setSubTabDocumentos('pendientes')}
                          className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                            subTabDocumentos === 'pendientes'
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Pendientes de revisión ({documentosPendientes.length})
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={subTabDocumentos === 'aprobados'}
                          onClick={() => setSubTabDocumentos('aprobados')}
                          className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                            subTabDocumentos === 'aprobados'
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          Aprobados ({documentosAprobados.length})
                        </button>
                      </div>
                      <p className="text-xs text-slate-500">
                        Marque cuando el postulante entregue el documento físico en ventanilla.
                      </p>
                    </div>

                    {subTabDocumentos === 'pendientes' ? (
                      documentosPendientes.length === 0 ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
                          <p className="text-sm font-semibold text-emerald-900">
                            Todos los documentos han sido validados y movidos a &quot;Aprobados&quot;.
                          </p>
                          <p className="mt-1 text-xs text-emerald-800">
                            Progreso actual: {totalesProgreso.validados}/{totalesProgreso.total} documentos validados.
                          </p>
                          <button
                            type="button"
                            onClick={() => setSubTabDocumentos('aprobados')}
                            className="mt-3 min-h-9 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            Ver documentos aprobados ({documentosAprobados.length})
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3 md:hidden">
                            {documentosPendientes.map((documento) => {
                              const puedeAprobarDoc = documento.recibido_fisico === true || documento.estado === 'RECIBIDO';
                              const mostrarBotonAprobar =
                                puedeValidar && documento.estado !== 'OBSERVADO' && documento.estado !== 'VALIDADO';
                              const errorDoc = erroresPorDocumento[documento.id_documento] ?? '';

                              return (
                                <article
                                  key={documento.id_documento}
                                  className={`rounded-xl border p-3.5 text-sm shadow-xs transition-colors duration-200 ${
                                    documento.estado === 'OBSERVADO'
                                      ? 'border-rose-200 bg-rose-50/40'
                                      : documento.recibido_fisico
                                        ? 'border-blue-200 bg-blue-50/40'
                                        : 'border-slate-200 bg-slate-50/70'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
                                    <div className="min-w-0 flex-1">
                                      <p className="break-words font-semibold text-slate-900">
                                        {documento.nombre_requisito ?? 'Documento'}
                                      </p>
                                      <p className="mt-0.5 text-xs text-slate-500">
                                        {documento.es_adicional
                                          ? 'Adicional'
                                          : documento.obligatorio_requisito
                                            ? 'Obligatorio'
                                            : 'Opcional'}
                                      </p>
                                    </div>
                                    <span
                                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-200 ${estadoClase[documento.estado] ?? 'bg-slate-100 text-slate-700'}`}
                                    >
                                      {etiquetaEstadoDoc[documento.estado] ?? documento.estado}
                                    </span>
                                  </div>

                                  <dl className="mt-2.5 space-y-2.5 text-xs">
                                    <div>
                                      <dt className="mb-1 font-semibold uppercase tracking-wide text-slate-500">
                                        Recepción física
                                      </dt>
                                      <dd>
                                        <ToggleRecepcionFisica
                                          documento={documento}
                                          onToggle={marcarRecibido}
                                          disabled={cerrado || procesando === documento.id_documento}
                                          mostrarAyuda
                                        />
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="font-semibold uppercase tracking-wide text-slate-500">Archivo digital</dt>
                                      <dd className="mt-1">
                                        {documento.archivo_digital ? (
                                          <div className="flex flex-wrap items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => abrirDocumentoPrivado(documento)}
                                              className="inline-flex min-h-8 items-center rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                            >
                                              Ver documento
                                            </button>
                                            <span className="break-all text-slate-600">
                                              {nombreArchivo(documento.archivo_digital)}
                                            </span>
                                          </div>
                                        ) : (
                                          <span className="text-slate-400">Sin archivo</span>
                                        )}
                                      </dd>
                                    </div>
                                    {documento.observacion && (
                                      <div>
                                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Observación</dt>
                                        <dd className="break-words text-slate-700">{documento.observacion}</dd>
                                      </div>
                                    )}
                                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                      <div>
                                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Revisado por</dt>
                                        <dd className="break-words text-slate-700">{nombreValidador(documento)}</dd>
                                      </div>
                                      <div>
                                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Fecha</dt>
                                        <dd translate="no" className="notranslate text-slate-700">
                                          {formatearFecha(documento.fecha_validacion)}
                                        </dd>
                                      </div>
                                    </div>
                                  </dl>

                                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                                    <button
                                      type="button"
                                      onClick={() => abrirArchivo(documento)}
                                      disabled={cerrado || procesando === documento.id_documento}
                                      className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                    >
                                      Adjuntar
                                    </button>
                                    {puedeValidar && documento.estado === 'OBSERVADO' && (
                                      <button
                                        type="button"
                                        onClick={() => validar(documento, { recibir_fisico: true })}
                                        disabled={cerrado || procesando === documento.id_documento}
                                        className="col-span-2 min-h-10 w-full rounded-md bg-green-600 px-2.5 py-2 text-xs font-semibold text-white shadow-xs ring-1 ring-green-700/20 hover:bg-green-700 disabled:opacity-50"
                                      >
                                        Recibir documento físico y Aprobar
                                      </button>
                                    )}
                                    {mostrarBotonAprobar && (
                                      <button
                                        type="button"
                                        onClick={() => validar(documento)}
                                        disabled={cerrado || procesando === documento.id_documento || !puedeAprobarDoc}
                                        title={!puedeAprobarDoc ? 'Marque recibido físico primero' : 'Aprobar documento'}
                                        className={`min-h-10 w-full rounded-md px-2.5 py-2 text-xs font-semibold text-white ${
                                          puedeAprobarDoc
                                            ? 'bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50'
                                            : 'cursor-not-allowed bg-slate-300 text-slate-600'
                                        }`}
                                      >
                                        Aprobar
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => abrirObservacion(documento)}
                                      disabled={cerrado || procesando === documento.id_documento}
                                      className="min-h-10 w-full rounded-md bg-rose-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                                    >
                                      Observar
                                    </button>
                                    {mostrarBotonAprobar && !puedeAprobarDoc && !cerrado && (
                                      <p className="col-span-2 text-[11px] font-medium text-amber-700">
                                        Active &quot;¿Entregó documento físico?&quot; primero para poder aprobar.
                                      </p>
                                    )}
                                    {errorDoc && (
                                      <p
                                        role="alert"
                                        className="col-span-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700"
                                      >
                                        {errorDoc}
                                      </p>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                          </div>

                          <div className="hidden w-full overflow-x-auto rounded-xl border border-slate-200 md:block">
                            <table className="w-full text-left text-sm">
                              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                  <th className="px-4 py-3">Requisito y Estado</th>
                                  <th className="px-4 py-3">¿Entregó documento físico?</th>
                                  <th className="px-4 py-3">Archivo digital</th>
                                  <th className="px-4 py-3">Observación</th>
                                  <th className="px-4 py-3">Revisado por</th>
                                  <th className="whitespace-nowrap px-4 py-3">Fecha</th>
                                  <th className="px-4 py-3">Acciones</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {documentosPendientes.map((documento) => {
                                  const puedeAprobarDoc = documento.recibido_fisico === true || documento.estado === 'RECIBIDO';
                                  const mostrarBotonAprobar =
                                    puedeValidar && documento.estado !== 'OBSERVADO' && documento.estado !== 'VALIDADO';
                                  const errorDoc = erroresPorDocumento[documento.id_documento] ?? '';

                                  return (
                                    <tr
                                      key={documento.id_documento}
                                      className={`align-top transition-colors duration-200 ${
                                        documento.estado === 'OBSERVADO'
                                          ? 'bg-rose-50/35'
                                          : documento.recibido_fisico
                                            ? 'bg-blue-50/35'
                                            : 'bg-white'
                                      }`}
                                    >
                                      <td className="break-words px-4 py-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <p className="font-medium text-slate-900">
                                            {documento.nombre_requisito ?? 'Documento'}
                                          </p>
                                          <span
                                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors duration-200 ${estadoClase[documento.estado] ?? 'bg-slate-100 text-slate-700'}`}
                                          >
                                            {etiquetaEstadoDoc[documento.estado] ?? documento.estado}
                                          </span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                          {documento.es_adicional
                                            ? 'Adicional'
                                            : documento.obligatorio_requisito
                                              ? 'Obligatorio'
                                              : 'Opcional'}
                                        </p>
                                      </td>
                                      <td className="px-4 py-3">
                                        <ToggleRecepcionFisica
                                          documento={documento}
                                          onToggle={marcarRecibido}
                                          disabled={cerrado || procesando === documento.id_documento}
                                        />
                                      </td>
                                      <td className="max-w-xs px-4 py-3">
                                        {documento.archivo_digital ? (
                                          <div className="space-y-1">
                                            <button
                                              type="button"
                                              onClick={() => abrirDocumentoPrivado(documento)}
                                              className="inline-flex min-h-8 items-center rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                            >
                                              Ver documento
                                            </button>
                                            <p className="break-all text-[11px] text-slate-500">
                                              {nombreArchivo(documento.archivo_digital)}
                                            </p>
                                          </div>
                                        ) : (
                                          <span className="text-xs text-slate-400">Sin archivo</span>
                                        )}
                                      </td>
                                      <td className="max-w-xs break-words px-4 py-3 text-xs text-slate-700">
                                        {documento.observacion ?? '—'}
                                      </td>
                                      <td className="break-words px-4 py-3 text-xs text-slate-700">
                                        {nombreValidador(documento)}
                                      </td>
                                      <td translate="no" className="notranslate whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                        {formatearFecha(documento.fecha_validacion)}
                                      </td>
                                      <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-2">
                                          <button
                                            type="button"
                                            onClick={() => abrirArchivo(documento)}
                                            disabled={cerrado || procesando === documento.id_documento}
                                            className="min-h-9 whitespace-nowrap rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                          >
                                            Adjuntar
                                          </button>
                                          {puedeValidar && documento.estado === 'OBSERVADO' && (
                                            <button
                                              type="button"
                                              onClick={() => validar(documento, { recibir_fisico: true })}
                                              disabled={cerrado || procesando === documento.id_documento}
                                              className="min-h-9 whitespace-nowrap rounded-md bg-green-600 px-2.5 py-1 text-xs font-semibold text-white shadow-xs ring-1 ring-green-700/20 hover:bg-green-700 disabled:opacity-50"
                                            >
                                              Recibir documento físico y Aprobar
                                            </button>
                                          )}
                                          {mostrarBotonAprobar && (
                                            <button
                                              type="button"
                                              onClick={() => validar(documento)}
                                              disabled={cerrado || procesando === documento.id_documento || !puedeAprobarDoc}
                                              title={!puedeAprobarDoc ? 'Marque recibido físico primero' : 'Aprobar documento'}
                                              className={`min-h-9 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                                                puedeAprobarDoc
                                                  ? 'bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50'
                                                  : 'cursor-not-allowed bg-slate-200 text-slate-500'
                                              }`}
                                            >
                                              Aprobar
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => abrirObservacion(documento)}
                                            disabled={cerrado || procesando === documento.id_documento}
                                            className="min-h-9 whitespace-nowrap rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                                          >
                                            Observar
                                          </button>
                                        </div>
                                        {mostrarBotonAprobar && !puedeAprobarDoc && !cerrado && (
                                          <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                                            Active &quot;¿Entregó documento físico?&quot; primero
                                          </p>
                                        )}
                                        {errorDoc && (
                                          <p
                                            role="alert"
                                            className="mt-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700"
                                          >
                                            {errorDoc}
                                          </p>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )
                    ) : documentosAprobados.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                        Aún no hay documentos aprobados. Al validar un documento en &quot;Pendientes de revisión&quot;, se moverá automáticamente aquí.
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3 md:hidden">
                          {documentosAprobados.map((documento) => (
                            <article
                              key={documento.id_documento}
                              className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-sm shadow-xs"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-emerald-200 pb-2">
                                <div className="min-w-0 flex-1">
                                  <p className="break-words font-semibold text-slate-900">
                                    {documento.nombre_requisito ?? 'Documento'}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {documento.es_adicional
                                      ? 'Adicional'
                                      : documento.obligatorio_requisito
                                        ? 'Obligatorio'
                                        : 'Opcional'} · Físico recibido: Sí
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${estadoClase.VALIDADO}`}
                                >
                                  {etiquetaEstadoDoc.VALIDADO}
                                </span>
                              </div>

                              <dl className="mt-2.5 space-y-2 text-xs">
                                <div>
                                  <dt className="font-semibold uppercase tracking-wide text-slate-500">Archivo digital</dt>
                                  <dd className="mt-1">
                                    {documento.archivo_digital ? (
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => abrirDocumentoPrivado(documento)}
                                          className="min-h-8 rounded-md border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                        >
                                          Ver documento
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => descargarDocumentoPrivado(documento)}
                                          className="min-h-8 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                          Descargar
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-slate-400">Sin archivo digital (validado en físico)</span>
                                    )}
                                  </dd>
                                </div>
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  <div>
                                    <dt className="font-semibold uppercase tracking-wide text-slate-500">Validado por</dt>
                                    <dd className="break-words text-slate-700">{nombreValidador(documento)}</dd>
                                  </div>
                                  <div>
                                    <dt className="font-semibold uppercase tracking-wide text-slate-500">Fecha</dt>
                                    <dd translate="no" className="notranslate text-slate-700">
                                      {formatearFecha(documento.fecha_validacion)}
                                    </dd>
                                  </div>
                                </div>
                              </dl>

                              {!cerrado && (
                                <div className="mt-3 border-t border-emerald-200 pt-2.5">
                                  <button
                                    type="button"
                                    onClick={() => abrirObservacion(documento)}
                                    disabled={procesando === documento.id_documento}
                                    className="min-h-9 w-full rounded-md bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                                  >
                                    Observar
                                  </button>
                                </div>
                              )}
                            </article>
                          ))}
                        </div>

                        <div className="hidden w-full overflow-x-auto rounded-xl border border-emerald-200 md:block">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-emerald-50/70 text-xs uppercase tracking-wide text-emerald-900">
                              <tr>
                                <th className="px-4 py-3">Requisito y Estado</th>
                                <th className="whitespace-nowrap px-4 py-3">Físico</th>
                                <th className="px-4 py-3">Archivo digital</th>
                                <th className="px-4 py-3">Validado por</th>
                                <th className="whitespace-nowrap px-4 py-3">Fecha</th>
                                <th className="px-4 py-3">Acciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-100 bg-white">
                              {documentosAprobados.map((documento) => (
                                <tr key={documento.id_documento} className="align-top bg-emerald-50/20">
                                  <td className="break-words px-4 py-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="font-medium text-slate-900">
                                        {documento.nombre_requisito ?? 'Documento'}
                                      </p>
                                      <span
                                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${estadoClase.VALIDADO}`}
                                      >
                                        {etiquetaEstadoDoc.VALIDADO}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                      {documento.es_adicional
                                        ? 'Adicional'
                                        : documento.obligatorio_requisito
                                          ? 'Obligatorio'
                                          : 'Opcional'}
                                    </p>
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-emerald-800">
                                    Entregado
                                  </td>
                                  <td className="max-w-xs px-4 py-3">
                                    {documento.archivo_digital ? (
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => abrirDocumentoPrivado(documento)}
                                          className="min-h-8 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                        >
                                          Ver documento
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => descargarDocumentoPrivado(documento)}
                                          className="min-h-8 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                          Descargar
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-slate-400">Sin archivo (validado en físico)</span>
                                    )}
                                  </td>
                                  <td className="break-words px-4 py-3 text-xs text-slate-700">
                                    {nombreValidador(documento)}
                                  </td>
                                  <td translate="no" className="notranslate whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                                    {formatearFecha(documento.fecha_validacion)}
                                  </td>
                                  <td className="px-4 py-3">
                                    {!cerrado ? (
                                      <button
                                        type="button"
                                        onClick={() => abrirObservacion(documento)}
                                        disabled={procesando === documento.id_documento}
                                        className="min-h-9 whitespace-nowrap rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                                      >
                                        Observar
                                      </button>
                                    ) : (
                                      <span className="text-xs text-slate-400">Cerrado</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={() => setPestanaActiva(INDICE_TAB_DOCUMENTOS - 1)}
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    ← Volver a Unidad Educativa
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {modalObservarFicha.abierto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-3 sm:p-4">
            <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
              <h3 className="text-lg font-semibold text-slate-900">Observar formulario</h3>
              <p className="mt-1 text-xs text-slate-500">
                Anota qué dato de la ficha debe corregirse o confirmarse.
              </p>
              {errorModal && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {errorModal}
                </div>
              )}
              <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="motivo-observacion-ficha">
                Detalle de la observación
              </label>
              <textarea
                id="motivo-observacion-ficha"
                rows={4}
                value={modalObservarFicha.motivo}
                onChange={(evento) => {
                  setErrorModal('');
                  setModalObservarFicha((actual) => ({ ...actual, motivo: evento.target.value }));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Ej. Verificar fecha de nacimiento o corregir número de celular"
              />
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarObservarFicha}
                  className="min-h-10 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmarObservarFicha}
                  disabled={procesando === 'observar_ficha'}
                  className="min-h-10 w-full rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 sm:w-auto"
                >
                  {procesando === 'observar_ficha' ? 'Guardando…' : 'Guardar observación'}
                </button>
              </div>
            </div>
          </div>
        )}

        {modalObservacion.abierto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-3 sm:p-4">
            <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
              <h3 className="text-lg font-semibold text-slate-900">Observar documento</h3>
              <p className="mt-1 break-words text-xs text-slate-500">
                {modalObservacion.documento?.nombre_requisito ?? 'Documento'}
              </p>
              {errorModal && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {errorModal}
                </div>
              )}
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Opciones rápidas
                </p>
                <div className="flex flex-wrap gap-2">
                  {OBSERVACIONES_RAPIDAS_DOCUMENTO.map((opcion) => (
                    <button
                      key={opcion}
                      type="button"
                      onClick={() => {
                        setErrorModal('');
                        setModalObservacion((actual) => ({ ...actual, motivo: opcion }));
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                        modalObservacion.motivo === opcion
                          ? 'border-rose-500 bg-rose-50 text-rose-800'
                          : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opcion}
                    </button>
                  ))}
                </div>
              </div>
              <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="motivo-observacion">
                Motivo de la observación
              </label>
              <textarea
                id="motivo-observacion"
                rows={4}
                value={modalObservacion.motivo}
                onChange={(evento) => {
                  setErrorModal('');
                  setModalObservacion((actual) => ({ ...actual, motivo: evento.target.value }));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Indique qué falta o qué debe corregirse"
              />
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarObservacion}
                  className="min-h-10 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmarObservacion}
                  disabled={procesando === modalObservacion.documento?.id_documento}
                  className="min-h-10 w-full rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
                >
                  Guardar observación
                </button>
              </div>
            </div>
          </div>
        )}

        {modalArchivo.abierto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-3 sm:p-4">
            <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
              <h3 className="text-lg font-semibold text-slate-900">Adjuntar archivo</h3>
              <p className="mt-1 break-words text-xs text-slate-500">
                {modalArchivo.documento?.nombre_requisito ?? 'Documento'}
              </p>
              {errorModal && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {errorModal}
                </div>
              )}
              <p className="mt-4 mb-2 block text-sm font-medium text-slate-700">
                Archivo PDF o foto del documento (máximo 5 MB)
              </p>
              <SelectorArchivoDoble
                archivo={modalArchivo.archivo}
                optimizando={optimizandoArchivo}
                disabled={procesando === modalArchivo.documento?.id_documento}
                textoAyuda="PDF máx. 5 MB · imágenes optimizadas hasta 1400 px"
                onSeleccionarArchivo={(file) => {
                  void seleccionarArchivoModal(file);
                }}
              />
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarArchivo}
                  className="min-h-10 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmarArchivo}
                  disabled={optimizandoArchivo || procesando === modalArchivo.documento?.id_documento}
                  className="min-h-10 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
                >
                  Adjuntar
                </button>
              </div>
            </div>
          </div>
        )}

        {modalExtra.abierto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-3 sm:p-4">
            <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
              <h3 className="text-lg font-semibold text-slate-900">Agregar documento extra</h3>
              {errorModal && (
                <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {errorModal}
                </div>
              )}
              <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="nombre-extra">
                Nombre del documento
              </label>
              <input
                id="nombre-extra"
                type="text"
                value={modalExtra.nombre}
                onChange={(evento) => {
                  setErrorModal('');
                  setModalExtra((actual) => ({ ...actual, nombre: evento.target.value }));
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Ej. Certificado de nacimiento"
              />
              <p className="mt-3 mb-2 block text-sm font-medium text-slate-700">
                Archivo PDF o foto del documento (opcional, máximo 5 MB)
              </p>
              <SelectorArchivoDoble
                archivo={modalExtra.archivo}
                optimizando={optimizandoArchivo}
                disabled={procesando === 'extra'}
                textoAyuda="PDF máx. 5 MB · imágenes optimizadas hasta 1400 px"
                onSeleccionarArchivo={(file) => {
                  void seleccionarArchivoExtra(file);
                }}
              />
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarExtra}
                  className="min-h-10 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={confirmarExtra}
                  disabled={optimizandoArchivo || procesando === 'extra'}
                  className="min-h-10 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
                >
                  Agregar
                </button>
              </div>
            </div>
          </div>
        )}

        {modalFichaCompleta && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-900/50 p-3 sm:p-4">
            <div className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-xl">
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900 sm:text-lg">
                      Ficha Oficial UAGRM — Solo Lectura
                    </h3>
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeFormulario.clase}`}>
                      {badgeFormulario.texto}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-xs text-slate-500">
                    Expediente {expediente?.codigo_expediente ?? id}
                    {expediente?.postulante
                      ? ` · ${expediente.postulante.nombres ?? ''} ${expediente.postulante.apellidos ?? ''} (C.I. ${expediente.postulante.ci ?? '—'})`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalFichaCompleta(false)}
                  className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>
              <div className="space-y-4 p-4 sm:p-6">
                {[1, 2, 3, 4, 5, 6].map((numeroSeccion) => (
                  <FichaPostulanteForm
                    key={numeroSeccion}
                    section={numeroSeccion}
                    value={ficha}
                    onChange={() => {}}
                    disabled
                  />
                ))}
              </div>
              <div className="flex justify-end border-t border-slate-200 px-4 py-3 sm:px-6">
                <button
                  type="button"
                  onClick={() => setModalFichaCompleta(false)}
                  className="min-h-10 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 sm:w-auto"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {vistaPreviaDoc.abierto && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-2 sm:p-4"
            onClick={(evento) => {
              if (evento.target === evento.currentTarget) {
                cerrarVistaPreviaDoc();
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Vista previa de ${vistaPreviaDoc.documento?.nombre_requisito ?? 'documento'}`}
              className="flex h-[90vh] w-[96vw] max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-slate-900">
                    {vistaPreviaDoc.documento?.nombre_requisito ?? 'Vista previa de documento'}
                  </h3>
                  <p className="truncate text-xs text-slate-500">{vistaPreviaDoc.nombre}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {vistaPreviaDoc.documento && (
                    <button
                      type="button"
                      onClick={() => descargarDocumentoPrivado(vistaPreviaDoc.documento)}
                      className="min-h-9 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Descargar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={cerrarVistaPreviaDoc}
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cerrar
                  </button>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-100 p-2 sm:p-4">
                {vistaPreviaDoc.cargando ? (
                  <p className="text-sm font-medium text-slate-600">Cargando documento…</p>
                ) : vistaPreviaDoc.error ? (
                  <div className="max-w-md space-y-3 rounded-xl border border-rose-200 bg-white p-5 text-center shadow-xs">
                    <p role="alert" className="text-sm font-medium text-rose-700">
                      {vistaPreviaDoc.error}
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => vistaPreviaDoc.documento && abrirDocumentoPrivado(vistaPreviaDoc.documento)}
                        className="min-h-9 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Reintentar
                      </button>
                      <button
                        type="button"
                        onClick={cerrarVistaPreviaDoc}
                        className="min-h-9 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Cerrar
                      </button>
                    </div>
                  </div>
                ) : esPdfDocumento(vistaPreviaDoc.tipoMime, vistaPreviaDoc.nombre) ? (
                  <iframe
                    title={`Vista previa PDF: ${vistaPreviaDoc.nombre}`}
                    src={vistaPreviaDoc.url}
                    className="h-full w-full rounded-lg border border-slate-300 bg-white"
                  />
                ) : esImagenDocumento(vistaPreviaDoc.tipoMime, vistaPreviaDoc.nombre) ? (
                  <img
                    src={vistaPreviaDoc.url}
                    alt={vistaPreviaDoc.nombre}
                    className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
                  />
                ) : (
                  <div className="max-w-md space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-center shadow-xs">
                    <p className="text-sm text-slate-700">
                      Este formato no se puede previsualizar directamente en el navegador.
                    </p>
                    <button
                      type="button"
                      onClick={() => vistaPreviaDoc.documento && descargarDocumentoPrivado(vistaPreviaDoc.documento)}
                      className="min-h-9 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Descargar archivo
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div
            role={toast.tipo === 'error' ? 'alert' : 'status'}
            className={`fixed right-4 bottom-4 z-50 flex max-w-md items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.tipo === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-900'
                : 'border-emerald-300 bg-emerald-50 text-emerald-900'
            }`}
          >
            <p className="min-w-0 flex-1 font-medium">{toast.texto}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar notificación"
              className="shrink-0 rounded px-1.5 py-0.5 text-xs font-bold opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
