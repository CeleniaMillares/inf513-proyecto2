import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import { buscarPorCi, confirmarExpediente } from '../../services/expedienteService';

function datosEditables(expediente) {
  const postulante = expediente?.postulante ?? {};

  return {
    nombres: postulante.nombres ?? '',
    apellidos: postulante.apellidos ?? '',
    email: postulante.email ?? '',
    telefono: postulante.telefono ?? '',
    colegio_procedencia: postulante.colegio_procedencia ?? '',
  };
}

export default function VentanillaRapida() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [ci, setCi] = useState(params.get('ci') ?? '');
  const [expediente, setExpediente] = useState(null);
  const [formData, setFormData] = useState(datosEditables(null));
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
    setFormData(datosEditables(null));

    if (!ci.trim()) {
      setError('Ingrese un C.I. o código de expediente para buscar.');
      return;
    }

    setCargando(true);
    try {
      const data = await buscarPorCi(ci.trim());
      setExpediente(data);
      setFormData(datosEditables(data));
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
      const res = await confirmarExpediente({
        id_expediente: expediente.id_expediente,
        ...formData,
      });
      setExpediente(res.expediente);
      setFormData(datosEditables(res.expediente));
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

  const actualizarCampo = (campo, valor) => {
    setFormData((actual) => ({ ...actual, [campo]: valor }));
  };

  const campoClass = 'mt-1 w-full min-w-0 rounded-md border border-slate-300 px-3 py-2 text-sm';

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="max-w-4xl rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <h1 className="text-2xl font-bold text-slate-800 mb-4">Ventanilla Rápida</h1>

          <form onSubmit={buscar} className="mb-6 flex flex-col gap-3 sm:flex-row">
            <input
              className="w-full min-w-0 flex-1 border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ingrese C.I. o código EXP/PRE"
              value={ci}
              onChange={(e) => setCi(e.target.value)}
            />
            <button
              type="submit"
              disabled={cargando}
              className="w-full min-h-11 rounded-md bg-blue-600 px-5 py-2 text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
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
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <p className="text-sm">
                  <span className="font-medium">C.I.:</span> {expediente.postulante?.ci}
                </p>
                <label className="text-sm">
                  <span className="block text-slate-600">Nombres *</span>
                  <input
                    required
                    className={campoClass}
                    value={formData.nombres}
                    onChange={(evento) => actualizarCampo('nombres', evento.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="block text-slate-600">Apellidos *</span>
                  <input
                    required
                    className={campoClass}
                    value={formData.apellidos}
                    onChange={(evento) => actualizarCampo('apellidos', evento.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="block text-slate-600">Correo electrónico</span>
                  <input
                    type="email"
                    className={campoClass}
                    value={formData.email}
                    onChange={(evento) => actualizarCampo('email', evento.target.value)}
                  />
                </label>
                <label className="text-sm">
                  <span className="block text-slate-600">Teléfono</span>
                  <input
                    className={campoClass}
                    value={formData.telefono}
                    onChange={(evento) => actualizarCampo('telefono', evento.target.value)}
                  />
                </label>
                <label className="text-sm md:col-span-2">
                  <span className="block text-slate-600">Colegio de procedencia</span>
                  <input
                    className={campoClass}
                    value={formData.colegio_procedencia}
                    onChange={(evento) => actualizarCampo('colegio_procedencia', evento.target.value)}
                  />
                </label>
                <p className="text-sm">
                  <span className="font-medium">Carrera:</span> {expediente.carrera?.nombre}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Gestión:</span> {expediente.gestion?.nombre}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Tipo trámite:</span> {expediente.tipoTramite?.nombre}
                </p>
                <p className="text-sm">
                  <span className="font-medium">Estado:</span>{' '}
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                    {expediente.estado}
                  </span>
                </p>
                <p className="text-sm">
                  <span className="font-medium">Formulario:</span>{' '}
                  <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                    {expediente.formulario?.estado || '-'}
                  </span>
                </p>
                <p className="text-sm">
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
                <pre className="max-h-40 overflow-x-auto whitespace-pre-wrap break-words rounded border bg-white p-3 text-xs">
                  {JSON.stringify(expediente.formulario?.datos_json || {}, null, 2)}
                </pre>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {expediente.estado === 'PRE_REGISTRADO' && (
                  <button
                    type="button"
                    onClick={confirmar}
                    disabled={confirmando}
                    className="w-full min-h-11 rounded-md bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:opacity-60 sm:w-auto"
                  >
                    {confirmando ? 'Confirmando...' : 'Confirmar y Generar Expediente'}
                  </button>
                )}
                {(confirmado || expediente.estado !== 'PRE_REGISTRADO') && (
                  <button
                    type="button"
                    onClick={irACotejo}
                    className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 sm:w-auto"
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
