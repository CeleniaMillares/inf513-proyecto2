import { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import { aprobarFormulario, getDocumentos, marcarDocumentoRecibido, validarDocumento, observarDocumento } from '../../services/expedienteService';

const estadoClase = {
  PENDIENTE: 'bg-yellow-100 text-yellow-800',
  VALIDADO: 'bg-green-100 text-green-800',
  OBSERVADO: 'bg-red-100 text-red-800',
};

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

export default function CotejoDocumentos() {
  const { id: idRuta } = useParams();
  const location = useLocation();
  const id = idRuta || location.state?.id_expediente;

  const [documentos, setDocumentos] = useState([]);
  const [expediente, setExpediente] = useState(null);
  const [error, setError] = useState('');
  const [mensajeFormulario, setMensajeFormulario] = useState('');
  const [cargando, setCargando] = useState(Boolean(id));
  const [modal, setModal] = useState({ open: false, doc: null, motivo: '' });
  const [procesando, setProcesando] = useState('');

  const cargar = useCallback(async () => {
    setError('');
    try {
      const data = await getDocumentos(id);
      setDocumentos(data.documentos || []);
      setExpediente(data.expediente || null);
    } catch (error) {
      console.error('[CotejoDocumentos] Error al cargar documentos:', error);
      setError(mensajeBackend(error, 'No se pudieron cargar los documentos.'));
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) cargar();
  }, [cargar, id]);

  const aplicarCambio = (actualizado) => {
    if (!actualizado?.id_documento) return;
    setDocumentos((actuales) =>
      actuales.map((doc) => (doc.id_documento === actualizado.id_documento ? { ...doc, ...actualizado } : doc))
    );
  };

  const marcarRecibido = async (doc) => {
    setProcesando(doc.id_documento);
    setError('');
    try {
      const res = await marcarDocumentoRecibido(doc.id_documento, !doc.recibido_fisico);
      aplicarCambio(res.documento);
    } catch (e) {
      setError(mensajeBackend(e, 'No se pudo actualizar la recepción física.'));
    } finally {
      setProcesando('');
    }
  };

  const aprobar = async () => {
    if (!id) return;
    setProcesando('formulario');
    setError('');
    try {
      const res = await aprobarFormulario(id);
      setMensajeFormulario(res.mensaje ?? 'Formulario aprobado correctamente.');
    } catch (e) {
      setError(mensajeBackend(e, 'No se pudo aprobar el formulario.'));
    } finally {
      setProcesando('');
    }
  };

  const validar = async (doc) => {
    setProcesando(doc.id_documento);
    setError('');
    try {
      const res = await validarDocumento(doc.id_documento);
      aplicarCambio(res.documento);
    } catch (e) {
      setError(mensajeBackend(e, 'No se pudo validar el documento.'));
    } finally {
      setProcesando('');
    }
  };

  const abrirObservar = (doc) => setModal({ open: true, doc, motivo: '' });
  const cerrarModal = () => setModal({ open: false, doc: null, motivo: '' });

  const confirmarObservar = async () => {
    if (!modal.doc || !modal.motivo.trim()) {
      setError('El motivo de observación es obligatorio.');
      return;
    }
    setProcesando(modal.doc.id_documento);
    setError('');
    try {
      const res = await observarDocumento(modal.doc.id_documento, modal.motivo.trim());
      aplicarCambio(res.documento);
      cerrarModal();
    } catch (e) {
      setError(mensajeBackend(e, 'No se pudo observar el documento.'));
    } finally {
      setProcesando('');
    }
  };

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="flex-1 p-8">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h1 className="text-2xl font-bold text-slate-800">Cotejo de Documentos</h1>
          <p className="text-slate-500 text-sm mb-4">Expediente: {expediente?.codigo_expediente || id || '-'}</p>

          {mensajeFormulario && (
            <div className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded">
              {mensajeFormulario}
            </div>
          )}

          {id && (
            <button
              type="button"
              onClick={aprobar}
              disabled={procesando === 'formulario'}
              className="mb-4 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-60"
            >
              {procesando === 'formulario' ? 'Aprobando...' : 'Aprobar formulario'}
            </button>
          )}

          {!id && (
            <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">
              No se recibió el ID del expediente.
            </div>
          )}
          {error && (
            <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">
              {error}
            </div>
          )}

          {cargando ? (
            <p className="text-slate-500">Cargando...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b bg-slate-50">
                    <th className="p-3">Requisito</th>
                    <th className="p-3">Físico</th>
                    <th className="p-3">Digital</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3">Observación</th>
                    <th className="p-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {documentos.map((doc) => (
                    <tr key={doc.id_documento} className="border-b">
                      <td className="p-3">
                        <div className="font-medium">{doc.requisito?.nombre}</div>
                        <div className="text-xs text-slate-500">
                          {doc.requisito?.obligatorio ? 'Obligatorio' : 'Opcional'}
                        </div>
                      </td>
                      <td className="p-3">
                        <label className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={!!doc.recibido_fisico}
                            disabled={procesando === doc.id_documento}
                            onChange={() => marcarRecibido(doc)}
                          />
                          Recibido
                        </label>
                      </td>
                      <td className="p-3 text-xs">
                        {doc.archivo_digital ? (
                          <span className="text-blue-700">{doc.archivo_digital.split('/').pop()}</span>
                        ) : (
                          <span className="text-slate-400">Sin archivo</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${estadoClase[doc.estado] || 'bg-slate-100 text-slate-700'}`}
                        >
                          {doc.estado}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">{doc.observacion || '-'}</td>
                      <td className="p-3 space-x-2">
                        <button
                          type="button"
                          onClick={() => validar(doc)}
                          disabled={procesando === doc.id_documento}
                          className="px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-60"
                        >
                          Validar
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirObservar(doc)}
                          disabled={procesando === doc.id_documento}
                          className="px-3 py-1.5 bg-amber-600 text-white rounded hover:bg-amber-700 disabled:opacity-60"
                        >
                          Observar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!documentos.length && (
                    <tr>
                        <td className="p-4 text-slate-500" colSpan={6}>
                        No hay documentos/requisitos para este expediente.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {modal.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold mb-2">Observar documento</h3>
            <p className="text-sm text-slate-600 mb-3">{modal.doc?.requisito?.nombre}</p>
            <textarea
              className="w-full border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={4}
              placeholder="Ingrese el motivo de la observación"
              value={modal.motivo}
              onChange={(e) => setModal((m) => ({ ...m, motivo: e.target.value }))}
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={cerrarModal} className="px-4 py-2 border rounded-md">
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarObservar}
                disabled={procesando === modal.doc?.id_documento}
                className="px-4 py-2 bg-amber-600 text-white rounded-md disabled:opacity-60"
              >
                {procesando === modal.doc?.id_documento ? 'Guardando...' : 'Observar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
