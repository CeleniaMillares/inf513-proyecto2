import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import { buscarPorCi, confirmarExpediente } from '../../services/expedienteService';

export default function VentanillaRapida() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [ci, setCi] = useState(params.get('ci') ?? '');
  const [expediente, setExpediente] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const buscar = async (e) => {
    e?.preventDefault();
    setError('');
    setMensaje('');
    setConfirmado(false);
    setExpediente(null);

    if (!ci.trim()) {
      setError('Ingrese un CI para buscar.');
      return;
    }

    setCargando(true);
    try {
      const data = await buscarPorCi(ci.trim());
      setExpediente(data);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo buscar el expediente.');
    } finally {
      setCargando(false);
    }
  };

  const confirmar = async () => {
    if (!expediente?.id_expediente) return;

    setConfirmando(true);
    setError('');
    setMensaje('');
    try {
      const res = await confirmarExpediente({ id_expediente: expediente.id_expediente });
      setExpediente(res.expediente);
      setConfirmado(true);
      setMensaje(`Expediente confirmado. Código: ${res.expediente.codigo_expediente}`);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo confirmar el expediente.');
    } finally {
      setConfirmando(false);
    }
  };

  const irACotejo = () => {
    navigate(`/admin/cotejo/${expediente.id_expediente}`, {
      state: { id_expediente: expediente.id_expediente },
    });
  };

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="flex-1 p-8">
        <div className="bg-white rounded-xl shadow-sm p-6 max-w-4xl">
          <h1 className="text-2xl font-bold text-slate-800 mb-4">Ventanilla Rápida</h1>

          <form onSubmit={buscar} className="flex gap-3 mb-6">
            <input
              className="flex-1 border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ingrese CI del postulante"
              value={ci}
              onChange={(e) => setCi(e.target.value)}
            />
            <button
              type="submit"
              disabled={cargando}
              className="bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 disabled:opacity-60"
            >
              {cargando ? 'Buscando...' : 'Buscar'}
            </button>
          </form>

          {error && (
            <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">
              {error.includes('cupo máximo') && (
                <strong className="mb-1 block font-semibold">Cupo lleno</strong>
              )}
              {error}
            </div>
          )}
          {mensaje && (
            <div className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 p-3 rounded">
              {mensaje}
            </div>
          )}

          {expediente && (
            <div className="border rounded-lg p-5 bg-slate-50">
              <h2 className="font-semibold text-lg text-slate-800 mb-3">Datos del postulante</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                <p>
                  <span className="font-medium">Nombres:</span>{' '}
                  {expediente.postulante?.nombres} {expediente.postulante?.apellidos}
                </p>
                <p>
                  <span className="font-medium">C.I.:</span> {expediente.postulante?.ci}
                </p>
                <p>
                  <span className="font-medium">Carrera:</span> {expediente.carrera?.nombre}
                </p>
                <p>
                  <span className="font-medium">Gestión:</span> {expediente.gestion?.nombre}
                </p>
                <p>
                  <span className="font-medium">Tipo trámite:</span> {expediente.tipoTramite?.nombre}
                </p>
                <p>
                  <span className="font-medium">Estado:</span>{' '}
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                    {expediente.estado}
                  </span>
                </p>
                <p>
                  <span className="font-medium">Código pre-registro:</span>{' '}
                  {expediente.codigo_preregistro || '-'}
                </p>
              </div>

              {confirmado && expediente.codigo_expediente && (
                <div className="mt-4 rounded-md border border-green-200 bg-green-50 p-3">
                  <span className="text-xs uppercase tracking-wide text-green-700 font-semibold">
                    Código de expediente generado
                  </span>
                  <p className="text-xl font-bold text-green-800 mt-1">
                    {expediente.codigo_expediente}
                  </p>
                </div>
              )}

              <div className="mt-4">
                <h3 className="font-medium text-slate-700 mb-1">Formulario</h3>
                <pre className="text-xs bg-white border rounded p-3 overflow-auto max-h-40">
                  {JSON.stringify(expediente.formulario?.datos_json || {}, null, 2)}
                </pre>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {expediente.estado === 'PRE_REGISTRADO' && (
                  <button
                    type="button"
                    onClick={confirmar}
                    disabled={confirmando}
                    className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-60"
                  >
                    {confirmando ? 'Confirmando...' : 'Confirmar y Generar Expediente'}
                  </button>
                )}
                {(confirmado || expediente.estado !== 'PRE_REGISTRADO') && (
                  <button
                    type="button"
                    onClick={irACotejo}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                  >
                    Ir a Cotejo de Documentos
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
