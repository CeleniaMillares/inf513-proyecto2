import { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';
import {
  aprobarFormulario,
  getDocumentos,
  marcarDocumentoRecibido,
  validarDocumento,
  observarDocumento,
  adjuntarDocumento,
  crearDocumentoAdicional,
} from '../../services/expedienteService';

const STORAGE_BASE_URL = 'http://127.0.0.1:8001/storage/';
const RESUMEN_VACIO = { total: 0, pendientes: 0, recibidos: 0, validados: 0, observados: 0 };
const ETIQUETAS_RESUMEN = {
  total: 'Total documentos',
  pendientes: 'Pendientes',
  recibidos: 'Recibidos',
  validados: 'Validados',
  observados: 'Observados',
};
const estadoClase = {
  PENDIENTE: 'bg-amber-100 text-amber-800',
  RECIBIDO: 'bg-blue-100 text-blue-800',
  VALIDADO: 'bg-emerald-100 text-emerald-800',
  OBSERVADO: 'bg-rose-100 text-rose-800',
};

function extraerMensaje(error) {
  const datos = error?.response?.data;
  if (typeof datos === 'string') return datos;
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

export default function CotejoDocumentos() {
  const { id } = useParams();
  const location = useLocation();
  const { hasRole } = useAuth();
  const puedeValidar = hasRole(['Encargado', 'Secretaria']);
  const [expediente, setExpediente] = useState(location.state?.expediente ?? null);
  const [documentos, setDocumentos] = useState([]);
  const [resumen, setResumen] = useState(RESUMEN_VACIO);
  const [cargando, setCargando] = useState(Boolean(id));
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [procesando, setProcesando] = useState('');
  const [modalObservacion, setModalObservacion] = useState({ abierto: false, documento: null, motivo: '' });
  const [modalArchivo, setModalArchivo] = useState({ abierto: false, documento: null, archivo: null });
  const [modalExtra, setModalExtra] = useState({ abierto: false, nombre: '', archivo: null });

  const cargar = useCallback(async () => {
    if (!id) return;
    setError('');
    try {
      const data = await getDocumentos(id);
      setExpediente(data.expediente);
      setDocumentos(data.documentos ?? []);
      setResumen(data.resumen ?? RESUMEN_VACIO);
    } catch (errorCarga) {
      setError(extraerMensaje(errorCarga));
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const aplicarCambio = (actualizado) => {
    if (!actualizado) return;
    setDocumentos((actuales) =>
      actuales.map((documento) =>
        documento.id_documento === actualizado.id_documento ? actualizado : documento
      )
    );
  };

  const marcarRecibido = async (documento) => {
    setError('');
    setMensaje('');
    setProcesando(documento.id_documento);
    try {
      const respuesta = await marcarDocumentoRecibido(documento.id_documento, !documento.recibido_fisico);
      aplicarCambio(respuesta.documento);
      await cargar();
    } catch (errorOperacion) {
      setError(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const validar = async (documento) => {
    setError('');
    setMensaje('');
    setProcesando(documento.id_documento);
    try {
      const respuesta = await validarDocumento(documento.id_documento);
      aplicarCambio(respuesta.documento);
      setMensaje(respuesta.mensaje ?? 'Documento validado correctamente.');
      await cargar();
    } catch (errorOperacion) {
      setError(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const abrirObservacion = (documento) => {
    setError('');
    setMensaje('');
    setModalObservacion({ abierto: true, documento, motivo: '' });
  };

  const cerrarObservacion = () => {
    setModalObservacion({ abierto: false, documento: null, motivo: '' });
  };

  const confirmarObservacion = async () => {
    const motivo = modalObservacion.motivo.trim();
    if (!motivo) {
      setError('Debe indicar el motivo de la observación.');
      return;
    }

    setError('');
    setProcesando(modalObservacion.documento.id_documento);
    try {
      const respuesta = await observarDocumento(modalObservacion.documento.id_documento, motivo);
      aplicarCambio(respuesta.documento);
      cerrarObservacion();
      await cargar();
    } catch (errorOperacion) {
      setError(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const abrirArchivo = (documento) => {
    setError('');
    setMensaje('');
    setModalArchivo({ abierto: true, documento, archivo: null });
  };

  const cerrarArchivo = () => {
    setModalArchivo({ abierto: false, documento: null, archivo: null });
  };

  const confirmarArchivo = async () => {
    if (!modalArchivo.archivo) {
      setError('Debe seleccionar un archivo PDF, JPG o PNG.');
      return;
    }

    setError('');
    setProcesando(modalArchivo.documento.id_documento);
    try {
      const respuesta = await adjuntarDocumento(modalArchivo.documento.id_documento, modalArchivo.archivo);
      aplicarCambio(respuesta.documento);
      setMensaje(respuesta.mensaje ?? 'Archivo adjuntado correctamente.');
      cerrarArchivo();
    } catch (errorOperacion) {
      setError(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  const abrirExtra = () => {
    setError('');
    setMensaje('');
    setModalExtra({ abierto: true, nombre: '', archivo: null });
  };

  const cerrarExtra = () => {
    setModalExtra({ abierto: false, nombre: '', archivo: null });
  };

  const confirmarExtra = async () => {
    const nombre = modalExtra.nombre.trim();
    if (!nombre) {
      setError('Debe indicar el nombre del documento adicional.');
      return;
    }

    setError('');
    setProcesando('extra');
    try {
      const respuesta = await crearDocumentoAdicional(id, { nombre, archivo: modalExtra.archivo });
      cerrarExtra();
      setMensaje(respuesta.mensaje ?? 'Documento adicional agregado correctamente.');
      await cargar();
    } catch (errorOperacion) {
      setError(extraerMensaje(errorOperacion));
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
      setMensaje(respuesta.mensaje ?? 'Formulario aprobado correctamente.');
    } catch (errorOperacion) {
      setError(extraerMensaje(errorOperacion));
    } finally {
      setProcesando('');
    }
  };

  if (!id) {
    return (
      <Sidebar>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          No se indicó un expediente para cotejar.
        </div>
      </Sidebar>
    );
  }

  return (
    <Sidebar>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Cotejo de documentos</h1>
            <p className="mt-1 text-sm text-slate-600">
              Expediente {expediente?.codigo_expediente ?? id}
            </p>
          </div>
          <button
            type="button"
            onClick={abrirExtra}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            + Agregar Documento Extra
          </button>
        </div>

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

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(resumen).map(([clave, valor]) => (
            <div key={clave} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {ETIQUETAS_RESUMEN[clave] ?? clave}
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{valor}</p>
            </div>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Documentos recibidos</h2>
            <span className="text-xs text-slate-500">{resumen.total} en total</span>
          </div>

          {cargando ? (
            <p className="p-6 text-sm text-slate-500">Cargando documentos…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Requisito</th>
                    <th className="px-4 py-3">Físico</th>
                    <th className="px-4 py-3">Digital</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Observación</th>
                    <th className="px-4 py-3">Validado por</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documentos.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                        No hay documentos registrados para este expediente.
                      </td>
                    </tr>
                  ) : (
                    documentos.map((documento) => (
                      <tr key={documento.id_documento} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {documento.nombre_requisito ?? 'Documento'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {documento.es_adicional
                              ? 'Adicional'
                              : documento.obligatorio_requisito
                                ? 'Obligatorio'
                                : 'Opcional'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={documento.recibido_fisico}
                              onChange={() => marcarRecibido(documento)}
                              disabled={procesando === documento.id_documento}
                              className="h-4 w-4 rounded border-slate-300"
                            />
                            {documento.recibido_fisico ? 'Recibido' : 'Pendiente'}
                          </label>
                        </td>
                        <td className="px-4 py-3">
                          {documento.archivo_digital ? (
                            <a
                              href={`${STORAGE_BASE_URL}${documento.archivo_digital}`}
                              target="_blank"
                              rel="noreferrer"
                              className="break-all text-blue-700 underline decoration-blue-300"
                            >
                              {nombreArchivo(documento.archivo_digital)}
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">Sin archivo</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${estadoClase[documento.estado] ?? 'bg-slate-100 text-slate-700'}`}
                          >
                            {documento.estado}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {documento.observacion ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {nombreValidador(documento)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {formatearFecha(documento.fecha_validacion)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => abrirArchivo(documento)}
                              disabled={procesando === documento.id_documento}
                              className="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              Adjuntar
                            </button>
                            {puedeValidar && (
                              <button
                                type="button"
                                onClick={() => validar(documento)}
                                disabled={procesando === documento.id_documento}
                                className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                Validar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => abrirObservacion(documento)}
                              disabled={procesando === documento.id_documento}
                              className="rounded-md bg-rose-600 px-2 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              Observar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Aprobación del formulario</h2>
            <p className="mt-1 text-xs text-slate-500">
              Disponible cuando el expediente y sus documentos estén conformes.
            </p>
          </div>
          <button
            type="button"
            onClick={aprobar}
            disabled={procesando === 'formulario'}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            Aprobar formulario
          </button>
        </div>
      </div>

      {modalObservacion.abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Observar documento</h3>
            <p className="mt-1 text-xs text-slate-500">
              {modalObservacion.documento?.nombre_requisito ?? 'Documento'}
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="motivo-observacion">
              Motivo de la observación
            </label>
            <textarea
              id="motivo-observacion"
              rows={4}
              value={modalObservacion.motivo}
              onChange={(evento) =>
                setModalObservacion((actual) => ({ ...actual, motivo: evento.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Indique qué debe corregirse"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={cerrarObservacion}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarObservacion}
                disabled={procesando === modalObservacion.documento?.id_documento}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Guardar observación
              </button>
            </div>
          </div>
        </div>
      )}

      {modalArchivo.abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Adjuntar archivo</h3>
            <p className="mt-1 text-xs text-slate-500">
              {modalArchivo.documento?.nombre_requisito ?? 'Documento'}
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="archivo-documento">
              Archivo PDF, JPG o PNG (máximo 5MB)
            </label>
            <input
              id="archivo-documento"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(evento) =>
                setModalArchivo((actual) => ({
                  ...actual,
                  archivo: evento.target.files?.[0] ?? null,
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={cerrarArchivo}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarArchivo}
                disabled={procesando === modalArchivo.documento?.id_documento}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Adjuntar
              </button>
            </div>
          </div>
        </div>
      )}

      {modalExtra.abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Agregar documento extra</h3>
            <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="nombre-extra">
              Nombre del documento
            </label>
            <input
              id="nombre-extra"
              type="text"
              value={modalExtra.nombre}
              onChange={(evento) =>
                setModalExtra((actual) => ({ ...actual, nombre: evento.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Ej. Certificado de nacimiento"
            />
            <label className="mt-3 block text-sm font-medium text-slate-700" htmlFor="archivo-extra">
              Archivo PDF, JPG o PNG (opcional, máximo 5MB)
            </label>
            <input
              id="archivo-extra"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(evento) =>
                setModalExtra((actual) => ({
                  ...actual,
                  archivo: evento.target.files?.[0] ?? null,
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={cerrarExtra}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarExtra}
                disabled={procesando === 'extra'}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}
    </Sidebar>
  );
}
