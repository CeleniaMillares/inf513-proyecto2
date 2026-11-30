import { useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { urlConToken } from '../../services/api';
import {
  buscarExpediente,
  getUbicacion,
  registrarDevolucion,
  registrarPrestamo,
  registrarUbicacion,
} from '../../services/archivoService';
import { formatearFecha } from '../../utils/fechas';

const ubicacionVacia = { gabinete: '', cajon: '', posicion: '' };

function mensajeError(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function classEstado(estado) {
  if (estado === 'EN_ARCHIVO') return 'bg-green-100 text-green-700';
  if (estado === 'DEVUELTO') return 'bg-slate-200 text-slate-700';
  return 'bg-amber-100 text-amber-700';
}

export default function ArchivoFisico() {
  const [termino, setTermino] = useState('');
  const [expediente, setExpediente] = useState(null);
  const [ubicacion, setUbicacion] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [formUbicacion, setFormUbicacion] = useState(ubicacionVacia);

  const [buscando, setBuscando] = useState(false);
  const [cargandoUbicacion, setCargandoUbicacion] = useState(false);
  const [guardandoUbicacion, setGuardandoUbicacion] = useState(false);
  const [registrandoPrestamo, setRegistrandoPrestamo] = useState(false);
  const [devolviendo, setDevolviendo] = useState(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [formPrestamo, setFormPrestamo] = useState({ prestado_a: '', motivo: '' });

  const [errorBusqueda, setErrorBusqueda] = useState('');
  const [sinUbicacion, setSinUbicacion] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const cargarUbicacion = async (idExpediente) => {
    setCargandoUbicacion(true);
    setError('');
    setSinUbicacion(false);

    try {
      const datos = await getUbicacion(idExpediente);

      setUbicacion(datos.ubicacion);
      setHistorial(datos.historial_prestamos ?? []);
      setFormUbicacion({
        gabinete: datos.ubicacion?.gabinete ?? '',
        cajon: datos.ubicacion?.cajon ?? '',
        posicion: datos.ubicacion?.posicion ?? '',
      });
    } catch (err) {
      if (err?.response?.status === 404) {
        setUbicacion(null);
        setHistorial([]);
        setFormUbicacion(ubicacionVacia);
        setSinUbicacion(true);
      } else {
        setError(mensajeError(err, 'No se pudo cargar la ubicación del expediente.'));
      }
    } finally {
      setCargandoUbicacion(false);
    }
  };

  const handleBuscar = async (evento) => {
    evento.preventDefault();

    if (!termino.trim()) return;

    setBuscando(true);
    setErrorBusqueda('');
    setMensaje('');
    setError('');
    setExpediente(null);
    setUbicacion(null);
    setHistorial([]);
    setSinUbicacion(false);

    try {
      const encontrado = await buscarExpediente(termino);

      if (!encontrado) {
        setErrorBusqueda('No se encontró un expediente para el valor ingresado.');
        return;
      }

      setExpediente(encontrado);
      await cargarUbicacion(encontrado.id_expediente);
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

  const handleGuardarUbicacion = async (evento) => {
    evento.preventDefault();

    if (!expediente) return;

    setGuardandoUbicacion(true);
    setMensaje('');
    setError('');

    try {
      await registrarUbicacion({
        id_expediente: expediente.id_expediente,
        ...formUbicacion,
      });

      setMensaje('Ubicación guardada correctamente.');
      await cargarUbicacion(expediente.id_expediente);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo guardar la ubicación.'));
    } finally {
      setGuardandoUbicacion(false);
    }
  };

  const handleRegistrarPrestamo = async (evento) => {
    evento.preventDefault();

    if (!expediente) return;

    setRegistrandoPrestamo(true);
    setMensaje('');
    setError('');

    try {
      await registrarPrestamo({
        id_expediente: expediente.id_expediente,
        prestado_a: formPrestamo.prestado_a,
        motivo: formPrestamo.motivo,
      });

      setModalAbierto(false);
      setFormPrestamo({ prestado_a: '', motivo: '' });
      setMensaje('Préstamo registrado correctamente.');
      await cargarUbicacion(expediente.id_expediente);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo registrar el préstamo.'));
    } finally {
      setRegistrandoPrestamo(false);
    }
  };

  const handleRegistrarDevolucion = async (idPrestamo) => {
    setDevolviendo(idPrestamo);
    setMensaje('');
    setError('');

    try {
      await registrarDevolucion(idPrestamo);
      setMensaje('Devolución registrada correctamente.');
      await cargarUbicacion(expediente.id_expediente);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo registrar la devolución.'));
    } finally {
      setDevolviendo(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <header>
          <h1 className="text-2xl font-bold text-slate-800">Archivo Físico</h1>
          <p className="mt-1 text-sm text-slate-600">
            Registro de ubicación, préstamos y devoluciones de expedientes.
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
              <p className="text-slate-600">Estado del expediente: {expediente.estado}</p>
            </div>
          )}
        </section>

        {expediente && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-xl bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-800">
                Registrar / actualizar ubicación
              </h2>

              {cargandoUbicacion ? (
                <p className="mt-4 text-sm text-slate-500">Cargando ubicación…</p>
              ) : (
                <form onSubmit={handleGuardarUbicacion} className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
                  <label className="text-sm">
                    <span className="block text-slate-600">Gabinete</span>
                    <input
                      type="text"
                      maxLength="20"
                      value={formUbicacion.gabinete}
                      onChange={(evento) =>
                        setFormUbicacion((actual) => ({
                          ...actual,
                          gabinete: evento.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      required
                    />
                  </label>

                  <label className="text-sm">
                    <span className="block text-slate-600">Cajón</span>
                    <input
                      type="text"
                      maxLength="20"
                      value={formUbicacion.cajon}
                      onChange={(evento) =>
                        setFormUbicacion((actual) => ({
                          ...actual,
                          cajon: evento.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      required
                    />
                  </label>

                  <label className="text-sm">
                    <span className="block text-slate-600">Posición</span>
                    <input
                      type="text"
                      maxLength="20"
                      value={formUbicacion.posicion}
                      onChange={(evento) =>
                        setFormUbicacion((actual) => ({
                          ...actual,
                          posicion: evento.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      required
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={guardandoUbicacion}
                    className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 xl:col-span-3 xl:w-auto xl:justify-self-start"
                  >
                    {guardandoUbicacion ? 'Guardando…' : 'Guardar Ubicación'}
                  </button>
                </form>
              )}
            </section>

            <section className="min-w-0 rounded-xl bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-800">Ubicación actual</h2>

              {cargandoUbicacion && <p className="mt-4 text-sm text-slate-500">Cargando…</p>}

              {!cargandoUbicacion && sinUbicacion && (
                <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
                  El expediente aún no tiene una ubicación registrada.
                </p>
              )}

              {!cargandoUbicacion && ubicacion && (
                <div className="mt-4 space-y-2 text-sm">
                  <p className="text-slate-600">
                    Gabinete: <span className="font-medium text-slate-800">{ubicacion.gabinete}</span>
                  </p>
                  <p className="text-slate-600">
                    Cajón: <span className="font-medium text-slate-800">{ubicacion.cajon}</span>
                  </p>
                  <p className="text-slate-600">
                    Posición:{' '}
                    <span className="font-medium text-slate-800">{ubicacion.posicion}</span>
                  </p>
                  <span
                    className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${classEstado(
                      ubicacion.estado
                    )}`}
                  >
                    {ubicacion.estado}
                  </span>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        window.open(
                          urlConToken(`/archivo/etiqueta/${expediente.id_expediente}`),
                          '_blank',
                          'noopener,noreferrer'
                        )
                      }
                      className="mt-3 w-full rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 sm:w-auto"
                    >
                      Imprimir Etiqueta
                    </button>
                    <button
                      type="button"
                      disabled={ubicacion.estado === 'PRESTADO'}
                      onClick={() => setModalAbierto(true)}
                      className="mt-3 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                    >
                      Registrar Préstamo
                    </button>
                    {ubicacion.estado === 'PRESTADO' && (
                      <p className="mt-2 text-xs text-amber-700">
                        El expediente está prestado; registre la devolución en el historial.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {expediente && (
          <section className="rounded-xl bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 md:px-6">
              <h2 className="text-lg font-semibold text-slate-800">Historial de préstamos</h2>
              <button
                type="button"
                disabled={!ubicacion || ubicacion.estado === 'PRESTADO'}
                onClick={() => setModalAbierto(true)}
                className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                Registrar Préstamo
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Responsable</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Fecha préstamo</th>
                  <th className="px-4 py-3">Fecha devolución</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargandoUbicacion && (
                  <tr>
                    <td colSpan="6" className="px-4 py-6 text-center text-slate-500">
                      Cargando historial…
                    </td>
                  </tr>
                )}

                {!cargandoUbicacion && historial.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-4 py-6 text-center text-slate-500">
                      No hay préstamos registrados.
                    </td>
                  </tr>
                )}

                {!cargandoUbicacion &&
                  historial.map((prestamo) => (
                    <tr key={prestamo.id_prestamo}>
                      <td className="px-4 py-3 font-medium text-slate-800">{prestamo.prestado_a}</td>
                      <td className="px-4 py-3 text-slate-600">{prestamo.motivo || '—'}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatearFecha(prestamo.fecha_prestamo)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatearFecha(prestamo.fecha_devolucion)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${classEstado(
                            prestamo.estado
                          )}`}
                        >
                          {prestamo.estado}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {prestamo.estado === 'PRESTADO' ? (
                          <button
                            type="button"
                            disabled={devolviendo === prestamo.id_prestamo}
                            onClick={() => handleRegistrarDevolucion(prestamo.id_prestamo)}
                            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {devolviendo === prestamo.id_prestamo
                              ? 'Registrando…'
                              : 'Registrar Devolución'}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {modalAbierto && (
        <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-xl font-bold text-slate-800">Registrar Préstamo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Expediente: {expediente?.codigo_expediente ?? '—'}
            </p>

            <form onSubmit={handleRegistrarPrestamo} className="mt-4 space-y-4">
              <label className="block text-sm">
                <span className="block text-slate-600">Responsable</span>
                <input
                  type="text"
                  maxLength="150"
                  value={formPrestamo.prestado_a}
                  onChange={(evento) =>
                    setFormPrestamo((actual) => ({
                      ...actual,
                      prestado_a: evento.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </label>

              <label className="block text-sm">
                <span className="block text-slate-600">Motivo</span>
                <textarea
                  rows="3"
                  value={formPrestamo.motivo}
                  onChange={(evento) =>
                    setFormPrestamo((actual) => ({
                      ...actual,
                      motivo: evento.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-full rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={registrandoPrestamo}
                  className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                >
                  {registrandoPrestamo ? 'Registrando…' : 'Registrar Préstamo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
