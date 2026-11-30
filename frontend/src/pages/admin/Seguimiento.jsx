import { useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';
import {
  buscarExpediente,
  cerrarExpediente,
  getSeguimiento,
} from '../../services/seguimientoService';

const tarjetas = [
  { clave: 'formulario', titulo: 'Formulario', detalle: 'Formulario aprobado' },
  { clave: 'documentos', titulo: 'Documentos', detalle: 'Documentos requeridos validados' },
  { clave: 'pagos', titulo: 'Pagos', detalle: 'Recibo de pago validado' },
  { clave: 'archivo', titulo: 'Archivo', detalle: 'Ubicación registrada en el archivo físico' },
];

function mensajeError(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

export default function Seguimiento() {
  const { hasPermiso } = useAuth();
  const puedeCerrar = hasPermiso('cerrar_expedientes');

  const [termino, setTermino] = useState('');
  const [expediente, setExpediente] = useState(null);
  const [seguimiento, setSeguimiento] = useState(null);

  const [buscando, setBuscando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [cerrado, setCerrado] = useState(false);

  const [errorBusqueda, setErrorBusqueda] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarSeguimiento = async (idExpediente) => {
    setCargando(true);
    setError('');
    setMensaje('');
    setSeguimiento(null);
    setCerrado(false);

    try {
      const datos = await getSeguimiento(idExpediente);
      setSeguimiento(datos);
      setCerrado(datos.estado_expediente === 'LISTO_REGISTRO');
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cargar el seguimiento del expediente.'));
    } finally {
      setCargando(false);
    }
  };

  const handleBuscar = async (evento) => {
    evento.preventDefault();

    if (!termino.trim()) return;

    setBuscando(true);
    setErrorBusqueda('');
    setError('');
    setMensaje('');
    setExpediente(null);
    setSeguimiento(null);
    setCerrado(false);

    try {
      const encontrado = await buscarExpediente(termino);

      if (!encontrado) {
        setErrorBusqueda('No se encontró un expediente para el valor ingresado.');
        return;
      }

      setExpediente(encontrado);
      await cargarSeguimiento(encontrado.id_expediente);
    } catch (err) {
      if (err?.response?.status === 404) {
        setErrorBusqueda('No se encontró un expediente para el valor ingresado.');
      } else {
        setErrorBusqueda(mensajeError(err, 'No se pudo realizar la búsqueda.'));
      }
    } finally {
      setBuscando(false);
    }
  };

  const handleCerrar = async () => {
    if (!expediente) return;

    setCerrando(true);
    setError('');
    setMensaje('');

    try {
      const datos = await cerrarExpediente(expediente.id_expediente);

      setMensaje(datos.mensaje);
      setCerrado(true);
      setSeguimiento((actual) =>
        actual
          ? {
              ...actual,
              estado_expediente: datos.expediente?.estado ?? 'LISTO_REGISTRO',
              puede_cerrar: true,
            }
          : actual
      );
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cerrar el expediente.'));

      const faltantes = err?.response?.data?.faltantes;
      if (Array.isArray(faltantes)) {
        setSeguimiento((actual) => (actual ? { ...actual, faltantes } : actual));
      }
    } finally {
      setCerrando(false);
    }
  };

  const todoEnVerde = Boolean(
    seguimiento && tarjetas.every((tarjeta) => seguimiento[tarjeta.clave] === true)
  );

  const faltantes = seguimiento?.faltantes?.length
    ? seguimiento.faltantes
    : tarjetas
        .filter((tarjeta) => seguimiento && seguimiento[tarjeta.clave] !== true)
        .map((tarjeta) => tarjeta.detalle);

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-800">Seguimiento y Cierre</h1>
          <p className="mt-1 text-sm text-slate-600">
            Verificación de requisitos antes del registro institucional.
          </p>
        </header>

        {mensaje && (
          <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {mensaje}
          </div>
        )}

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-800">Buscar expediente</h2>
          <form onSubmit={handleBuscar} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={termino}
              onChange={(evento) => setTermino(evento.target.value)}
              placeholder="C.I. o código EXP"
              className="w-full min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={buscando}
              className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
            >
              {buscando ? 'Buscando…' : 'Buscar'}
            </button>
          </form>

          {errorBusqueda && <p className="mt-3 text-sm text-red-600">{errorBusqueda}</p>}

          {expediente && (
            <div className="mt-4 rounded-lg border border-slate-200 p-4 text-sm">
              <p className="font-semibold text-slate-800">{expediente.codigo_expediente}</p>
              <p className="text-slate-600">
                {expediente.postulante?.nombres} {expediente.postulante?.apellidos} · C.I.{' '}
                {expediente.postulante?.ci ?? '—'}
              </p>
              <p className="text-slate-600">
                Estado actual:{' '}
                <span className="font-medium text-slate-800">
                  {seguimiento?.estado_expediente ?? expediente.estado}
                </span>
              </p>
            </div>
          )}
        </section>

        {expediente && cargando && (
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Cargando semáforo de seguimiento…</p>
          </section>
        )}

        {expediente && !cargando && seguimiento && (
          <>
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {tarjetas.map((tarjeta) => {
                const cumple = seguimiento[tarjeta.clave] === true;

                return (
                  <article
                    key={tarjeta.clave}
                    className={`rounded-xl border p-5 shadow-sm ${
                      cumple
                        ? 'border-green-200 bg-green-50'
                        : 'border-red-200 bg-red-50'
                    }`}
                  >
                    <div className="text-3xl" aria-hidden="true">
                      {cumple ? '✅' : '❌'}
                    </div>
                    <h3 className="mt-3 font-semibold text-slate-800">{tarjeta.titulo}</h3>
                    <p className="mt-1 break-words text-sm text-slate-600">{tarjeta.detalle}</p>
                    <p
                      className={`mt-3 text-xs font-medium ${
                        cumple ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {cumple ? 'Completado' : 'Pendiente'}
                    </p>
                  </article>
                );
              })}
            </section>

            {cerrado && (
              <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                Este expediente ya está listo para registro institucional. La vista quedó bloqueada.
              </div>
            )}

            {!cerrado && !todoEnVerde && (
              <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <p className="font-semibold">Faltan requisitos para el cierre:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {faltantes.map((faltante) => (
                    <li key={faltante}>{faltante}</li>
                  ))}
                </ul>
              </div>
            )}

            {!cerrado && todoEnVerde && (
              <div className="rounded-xl bg-white p-6 shadow-sm">
                {puedeCerrar ? (
                  <button
                    type="button"
                    disabled={cerrando}
                    onClick={handleCerrar}
                    className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-left text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto sm:text-center"
                  >
                    {cerrando
                      ? 'Cerrando…'
                      : 'Marcar como Listo para Registro Institucional'}
                  </button>
                ) : (
                  <p className="text-sm text-slate-600">
                    Todos los requisitos están completos. Solo Encargado y Secretaria pueden cerrar
                    el expediente.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
