import { useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import { useAuth } from '../../context/AuthContext';
import {
  actualizarConceptoPago,
  crearConceptoPago,
  desactivarConceptoPago,
  getConceptosPagoAdmin,
} from '../../services/conceptoPagoService';

const FORMULARIO_VACIO = { nombre: '', monto: '', activo: true };

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function formatearMonto(monto) {
  return Number(monto ?? 0).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function GestionConceptos() {
  const { hasPermiso } = useAuth();
  const puedeGestionar = hasPermiso('gestionar_catalogo');

  const [conceptos, setConceptos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [procesandoId, setProcesandoId] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    getConceptosPagoAdmin()
      .then((lista) => {
        if (activo) setConceptos(lista);
      })
      .catch((err) => {
        if (activo) setError(mensajeBackend(err, 'No se pudieron cargar los conceptos de pago.'));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  const recargar = async () => {
    setConceptos(await getConceptosPagoAdmin());
  };

  const abrirNuevo = () => {
    setEditando(null);
    setFormulario(FORMULARIO_VACIO);
    setMensaje('');
    setError('');
    setModalAbierto(true);
  };

  const abrirEditar = (concepto) => {
    setEditando(concepto);
    setFormulario({
      nombre: concepto.nombre,
      monto: String(concepto.monto),
      activo: concepto.activo,
    });
    setMensaje('');
    setError('');
    setModalAbierto(true);
  };

  const handleSubmit = async (evento) => {
    evento.preventDefault();

    const nombre = formulario.nombre.trim();
    const monto = Number(formulario.monto);

    if (!nombre) {
      setError('El nombre del concepto es obligatorio.');
      return;
    }

    if (formulario.monto === '' || !Number.isFinite(monto) || monto <= 0) {
      setError('El monto debe ser un número válido mayor a 0.');
      return;
    }

    setGuardando(true);
    setMensaje('');
    setError('');

    const payload = { nombre, monto, activo: formulario.activo };

    try {
      const respuesta = editando
        ? await actualizarConceptoPago(editando.id_concepto, payload)
        : await crearConceptoPago(payload);

      await recargar();
      setModalAbierto(false);
      setMensaje(respuesta.mensaje ?? 'Concepto de pago guardado correctamente.');
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo guardar el concepto de pago.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleDesactivar = async (concepto) => {
    setProcesandoId(concepto.id_concepto);
    setMensaje('');
    setError('');

    try {
      const respuesta = await desactivarConceptoPago(concepto.id_concepto);
      await recargar();
      setMensaje(respuesta.mensaje ?? 'Concepto de pago desactivado correctamente.');
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo desactivar el concepto de pago.'));
    } finally {
      setProcesandoId(null);
    }
  };

  const handleReactivar = async (concepto) => {
    setProcesandoId(concepto.id_concepto);
    setMensaje('');
    setError('');

    try {
      const respuesta = await actualizarConceptoPago(concepto.id_concepto, {
        nombre: concepto.nombre,
        monto: concepto.monto,
        activo: true,
      });
      await recargar();
      setMensaje(respuesta.mensaje ?? 'Concepto de pago reactivado correctamente.');
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo reactivar el concepto de pago.'));
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar />

      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Conceptos de Pago</h1>
            <p className="mt-1 text-sm text-slate-600">
              Mantén los conceptos y montos usados al generar órdenes de pago.
            </p>
          </div>
          {puedeGestionar && (
            <button
              type="button"
              onClick={abrirNuevo}
              className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
            >
              Nuevo concepto
            </button>
          )}
        </header>

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {error && <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>}

        <section className="overflow-hidden rounded-xl bg-white shadow-sm">
          <div className="space-y-3 p-4 md:hidden">
            {cargando ? (
              <p className="py-6 text-center text-sm text-slate-500">Cargando conceptos de pago…</p>
            ) : conceptos.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No hay conceptos de pago registrados.</p>
            ) : (
              conceptos.map((concepto) => (
                <article
                  key={concepto.id_concepto}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
                    <p className="min-w-0 flex-1 break-words font-semibold text-slate-800">
                      {concepto.nombre}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                        concepto.activo
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {concepto.activo ? 'ACTIVO' : 'INACTIVO'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    Monto: <span className="text-sm text-slate-900">{formatearMonto(concepto.monto)} Bs</span>
                  </p>
                  {puedeGestionar && (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                      <button
                        type="button"
                        onClick={() => abrirEditar(concepto)}
                        className="min-h-10 w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        Editar
                      </button>
                      {concepto.activo ? (
                        <button
                          type="button"
                          disabled={procesandoId === concepto.id_concepto}
                          onClick={() => handleDesactivar(concepto)}
                          className="min-h-10 w-full rounded-md bg-slate-800 px-3 py-2 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-50"
                        >
                          Desactivar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={procesandoId === concepto.id_concepto}
                          onClick={() => handleReactivar(concepto)}
                          className="min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          Reactivar
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>

          <div className="hidden w-full overflow-x-auto rounded-xl md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Concepto</th>
                <th className="whitespace-nowrap px-4 py-3">Monto</th>
                <th className="whitespace-nowrap px-4 py-3">Estado</th>
                {puedeGestionar && <th className="whitespace-nowrap px-4 py-3">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cargando && (
                <tr>
                  <td colSpan={puedeGestionar ? 4 : 3} className="px-4 py-6 text-center text-slate-500">
                    Cargando conceptos de pago…
                  </td>
                </tr>
              )}

              {!cargando && conceptos.length === 0 && (
                <tr>
                  <td colSpan={puedeGestionar ? 4 : 3} className="px-4 py-6 text-center text-slate-500">
                    No hay conceptos de pago registrados.
                  </td>
                </tr>
              )}

              {!cargando &&
                conceptos.map((concepto) => (
                  <tr key={concepto.id_concepto}>
                    <td className="break-words px-4 py-3 font-medium text-slate-800">{concepto.nombre}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {formatearMonto(concepto.monto)} Bs
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          concepto.activo
                            ? 'bg-green-100 text-green-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {concepto.activo ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    {puedeGestionar && (
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => abrirEditar(concepto)}
                            className="min-h-9 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                          >
                            Editar
                          </button>
                          {concepto.activo ? (
                            <button
                              type="button"
                              disabled={procesandoId === concepto.id_concepto}
                              onClick={() => handleDesactivar(concepto)}
                              className="min-h-9 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-50"
                            >
                              Desactivar
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={procesandoId === concepto.id_concepto}
                              onClick={() => handleReactivar(concepto)}
                              className="min-h-9 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            >
                              Reactivar
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
            </tbody>
            </table>
          </div>
        </section>
      </main>

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6"
          >
            <h2 className="text-xl font-bold text-slate-800">
              {editando ? 'Editar concepto de pago' : 'Nuevo concepto de pago'}
            </h2>

            <div className="mt-5 space-y-4">
              <label className="block text-sm">
                <span className="block text-slate-600">Nombre</span>
                <input
                  type="text"
                  value={formulario.nombre}
                  onChange={(evento) =>
                    setFormulario((actual) => ({ ...actual, nombre: evento.target.value }))
                  }
                  maxLength={100}
                  autoFocus
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Ej. Curso de Nivelación"
                />
              </label>

              <label className="block text-sm">
                <span className="block text-slate-600">Monto (Bs)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formulario.monto}
                  onChange={(evento) =>
                    setFormulario((actual) => ({ ...actual, monto: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Ej. 200"
                />
              </label>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={formulario.activo}
                  onChange={(evento) =>
                    setFormulario((actual) => ({ ...actual, activo: evento.target.checked }))
                  }
                />
                Concepto activo
              </label>

              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                {guardando ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
