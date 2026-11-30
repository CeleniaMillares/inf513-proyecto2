import { useEffect, useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import OrdenPagoTicket from '../../components/pagos/OrdenPagoTicket';
import { useAuth } from '../../context/AuthContext';
import { urlConToken } from '../../services/api';
import {
  crearConceptoPago,
  desactivarConceptoPago,
  getConceptosPagoAdmin,
} from '../../services/conceptoPagoService';
import {
  anularOrden,
  buscarExpediente,
  corregirRecibo,
  generarOrden,
  getConceptosPago,
  getOrdenesPago,
  observarRecibo,
  registrarRecibo,
  validarRecibo,
} from '../../services/pagoService';

function mensajeBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function formatearMonto(monto) {
  return Number(monto).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function classEstadoRecibo(estado) {
  if (estado === 'VALIDADO') return 'bg-green-100 text-green-700';
  if (estado === 'OBSERVADO') return 'bg-red-100 text-red-700';
  return 'bg-amber-100 text-amber-700';
}

export default function GestionPagos() {
  const { hasPermiso, hasRole } = useAuth();
  const puedeGenerarOrden = hasPermiso('gestionar_pagos');
  const puedeRegistrarRecibo = hasPermiso('registrar_recibos');
  const puedeValidar = hasRole(['Encargado', 'Secretaria']);
  const puedeAnular = hasRole(['Encargado', 'Secretaria']);
  const puedeObservar = hasRole(['Encargado', 'Secretaria']);
  const puedeCorregir = hasRole('Encargado');
  const puedeGestionarConceptos = hasPermiso('gestionar_catalogo');

  const descargarOrdenPdf = (idOrden) => {
    window.open(urlConToken(`/ordenes-pago/${idOrden}/pdf`), '_blank', 'noopener,noreferrer');
  };

  const [termino, setTermino] = useState('');
  const [expediente, setExpediente] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState('');

  const [conceptos, setConceptos] = useState([]);
  const [seleccionados, setSeleccionados] = useState([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [generando, setGenerando] = useState(false);

  const [conceptosAdmin, setConceptosAdmin] = useState([]);
  const [modalConceptosAbierto, setModalConceptosAbierto] = useState(false);
  const [formConceptoAbierto, setFormConceptoAbierto] = useState(false);
  const [formConcepto, setFormConcepto] = useState({ nombre: '', monto: '' });
  const [cargandoConceptosAdmin, setCargandoConceptosAdmin] = useState(false);
  const [guardandoConcepto, setGuardandoConcepto] = useState(false);
  const [procesandoConcepto, setProcesandoConcepto] = useState(null);
  const [errorConcepto, setErrorConcepto] = useState('');
  const [mensajeConcepto, setMensajeConcepto] = useState('');

  const [ordenes, setOrdenes] = useState([]);
  const [ordenParaImprimir, setOrdenParaImprimir] = useState(null);
  const [cargandoOrdenes, setCargandoOrdenes] = useState(true);
  const [idOrdenRecibo, setIdOrdenRecibo] = useState('');
  const [formRecibo, setFormRecibo] = useState({
    numero_recibo: '',
    fecha_recibo: '',
    monto: '',
    observar_diferencia: false,
    motivo_observacion: '',
  });
  const [registrando, setRegistrando] = useState(false);
  const [validando, setValidando] = useState(null);
  const [procesandoAccion, setProcesandoAccion] = useState('');
  const [modalAnular, setModalAnular] = useState({ abierto: false, orden: null, motivo: '' });
  const [modalObservar, setModalObservar] = useState({ abierto: false, recibo: null, motivo: '' });
  const [modalCorregir, setModalCorregir] = useState({
    abierto: false,
    recibo: null,
    numero_recibo: '',
    monto: '',
  });

  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    Promise.all([
      puedeGenerarOrden ? getConceptosPago() : Promise.resolve([]),
      getOrdenesPago(),
    ])
      .then(([listaConceptos, listaOrdenes]) => {
        if (activo) {
          setConceptos(listaConceptos);
          setOrdenes(listaOrdenes);
        }
      })
      .catch((err) => {
        if (activo) setError(mensajeBackend(err, 'No se pudieron cargar los datos de pagos.'));
      })
      .finally(() => {
        if (activo) setCargandoOrdenes(false);
      });

    return () => {
      activo = false;
    };
  }, [puedeGenerarOrden]);

  const refrescarOrdenes = async () => {
    try {
      setOrdenes(await getOrdenesPago());
      return true;
    } catch (err) {
      console.error('[GestionPagos] No se pudo actualizar la lista de órdenes', err);
      return false;
    }
  };

  const refrescarConceptos = async () => {
    setConceptos(await getConceptosPago());
  };

  const abrirModalConceptos = async () => {
    setModalConceptosAbierto(true);
    setFormConceptoAbierto(false);
    setFormConcepto({ nombre: '', monto: '' });
    setErrorConcepto('');
    setMensajeConcepto('');
    setCargandoConceptosAdmin(true);

    try {
      setConceptosAdmin(await getConceptosPagoAdmin());
    } catch (err) {
      setErrorConcepto(mensajeBackend(err, 'No se pudieron cargar los conceptos de pago.'));
    } finally {
      setCargandoConceptosAdmin(false);
    }
  };

  const handleGuardarConcepto = async (evento) => {
    evento.preventDefault();

    const nombre = formConcepto.nombre.trim();
    const monto = Number(formConcepto.monto);

    if (!nombre) {
      setErrorConcepto('El nombre del concepto es obligatorio.');
      return;
    }

    if (formConcepto.monto === '' || !Number.isFinite(monto) || monto < 0) {
      setErrorConcepto('El monto debe ser un número válido mayor o igual a 0.');
      return;
    }

    setGuardandoConcepto(true);
    setErrorConcepto('');
    setMensajeConcepto('');

    try {
      const respuesta = await crearConceptoPago({ nombre, monto, activo: true });
      setConceptosAdmin(await getConceptosPagoAdmin());
      await refrescarConceptos();
      setFormConcepto({ nombre: '', monto: '' });
      setFormConceptoAbierto(false);
      setMensajeConcepto(respuesta.mensaje ?? 'Concepto de pago creado correctamente.');
    } catch (err) {
      setErrorConcepto(mensajeBackend(err, 'No se pudo guardar el concepto de pago.'));
    } finally {
      setGuardandoConcepto(false);
    }
  };

  const handleDesactivarConcepto = async (concepto) => {
    setProcesandoConcepto(concepto.id_concepto);
    setErrorConcepto('');
    setMensajeConcepto('');

    try {
      const respuesta = await desactivarConceptoPago(concepto.id_concepto);
      setConceptosAdmin(await getConceptosPagoAdmin());
      await refrescarConceptos();
      setMensajeConcepto(respuesta.mensaje ?? 'Concepto de pago desactivado correctamente.');
    } catch (err) {
      setErrorConcepto(mensajeBackend(err, 'No se pudo desactivar el concepto de pago.'));
    } finally {
      setProcesandoConcepto(null);
    }
  };

  const seleccionarOrden = (idOrden) => {
    setIdOrdenRecibo(idOrden);
    setOrdenParaImprimir(ordenes.find((orden) => orden.id_orden_pago === idOrden) ?? null);
  };

  const handleBuscar = async (evento) => {
    evento.preventDefault();

    if (!termino.trim()) return;

    setBuscando(true);
    setErrorBusqueda('');
    setExpediente(null);
    setMensaje('');

    try {
      const encontrado = await buscarExpediente(termino);
      if (encontrado) {
        setExpediente(encontrado);
      } else {
        setErrorBusqueda('No se encontró un expediente para el valor ingresado.');
      }
    } catch (err) {
      setErrorBusqueda(mensajeBackend(err, 'No se pudo realizar la búsqueda.'));
    } finally {
      setBuscando(false);
    }
  };

  const toggleConcepto = (idConcepto) => {
    setSeleccionados((actuales) =>
      actuales.includes(idConcepto)
        ? actuales.filter((id) => id !== idConcepto)
        : [...actuales, idConcepto]
    );
  };

  const totalSeleccionado = conceptos
    .filter((concepto) => seleccionados.includes(concepto.id_concepto))
    .reduce((suma, concepto) => suma + Number(concepto.monto), 0);

  const handleGenerarOrden = async () => {
    if (!expediente || seleccionados.length === 0) {
      setError('Debe seleccionar al menos un concepto de pago.');
      return;
    }

    setGenerando(true);
    setError('');
    setMensaje('');

    try {
      const respuesta = await generarOrden({
        id_expediente: expediente.id_expediente,
        id_concepto: seleccionados,
      });

      setModalAbierto(false);
      setSeleccionados([]);
      setOrdenParaImprimir(respuesta.orden_pago ?? null);
      setIdOrdenRecibo(respuesta.orden_pago?.id_orden_pago ?? '');
      const actualizado = await refrescarOrdenes();
      setMensaje(`${respuesta.mensaje ?? 'Orden de pago generada correctamente.'}${actualizado ? '' : ' No se pudo actualizar la lista.'}`);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo generar la orden de pago.'));
    } finally {
      setGenerando(false);
    }
  };

  const handleRegistrarRecibo = async (evento) => {
    evento.preventDefault();

    if (!idOrdenRecibo) {
      setError('Debe seleccionar una orden de pago.');
      return;
    }

    setRegistrando(true);
    setError('');
    setMensaje('');

    try {
      const respuesta = await registrarRecibo(idOrdenRecibo, {
        numero_recibo: formRecibo.numero_recibo,
        fecha_recibo: formRecibo.fecha_recibo,
        monto: Number(formRecibo.monto),
        observar_diferencia: formRecibo.observar_diferencia,
        motivo_observacion: formRecibo.motivo_observacion || null,
      });

      setFormRecibo({
        numero_recibo: '',
        fecha_recibo: '',
        monto: '',
        observar_diferencia: false,
        motivo_observacion: '',
      });
      const actualizado = await refrescarOrdenes();
      setMensaje(`${respuesta.mensaje ?? 'Recibo registrado correctamente.'}${actualizado ? '' : ' No se pudo actualizar la lista.'}`);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo registrar el recibo.'));
    } finally {
      setRegistrando(false);
    }
  };

  const handleValidarRecibo = async (idRecibo) => {
    setValidando(idRecibo);
    setError('');
    setMensaje('');

    try {
      const respuesta = await validarRecibo(idRecibo);
      const actualizado = await refrescarOrdenes();
      setMensaje(`${respuesta.mensaje ?? 'Recibo validado correctamente.'}${actualizado ? '' : ' No se pudo actualizar la lista.'}`);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo validar el recibo.'));
    } finally {
      setValidando(null);
    }
  };

  const abrirAnular = (orden) => {
    setError('');
    setMensaje('');
    setModalAnular({ abierto: true, orden, motivo: '' });
  };

  const cerrarAnular = () => {
    setModalAnular({ abierto: false, orden: null, motivo: '' });
  };

  const confirmarAnular = async () => {
    const motivo = modalAnular.motivo.trim();
    if (!motivo) {
      setError('Debe indicar el motivo de la anulación.');
      return;
    }

    setError('');
    setProcesandoAccion(modalAnular.orden.id_orden_pago);
    try {
      const respuesta = await anularOrden(modalAnular.orden.id_orden_pago, motivo);
      cerrarAnular();
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? 'Orden anulada correctamente.');
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo anular la orden.'));
    } finally {
      setProcesandoAccion('');
    }
  };

  const abrirObservar = (recibo) => {
    setError('');
    setMensaje('');
    setModalObservar({ abierto: true, recibo, motivo: recibo.motivo_observacion ?? '' });
  };

  const cerrarObservar = () => {
    setModalObservar({ abierto: false, recibo: null, motivo: '' });
  };

  const confirmarObservar = async () => {
    const motivo = modalObservar.motivo.trim();
    if (!motivo) {
      setError('Debe indicar el motivo de la observación.');
      return;
    }

    setError('');
    setProcesandoAccion(modalObservar.recibo.id_recibo);
    try {
      const respuesta = await observarRecibo(modalObservar.recibo.id_recibo, motivo);
      cerrarObservar();
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? 'Recibo observado correctamente.');
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo observar el recibo.'));
    } finally {
      setProcesandoAccion('');
    }
  };

  const abrirCorregir = (recibo) => {
    setError('');
    setMensaje('');
    setModalCorregir({
      abierto: true,
      recibo,
      numero_recibo: recibo.numero_recibo ?? '',
      monto: String(recibo.monto ?? ''),
    });
  };

  const cerrarCorregir = () => {
    setModalCorregir({ abierto: false, recibo: null, numero_recibo: '', monto: '' });
  };

  const confirmarCorregir = async () => {
    const numeroRecibo = modalCorregir.numero_recibo.trim();
    const monto = Number(modalCorregir.monto);

    if (!numeroRecibo) {
      setError('El número de recibo es obligatorio.');
      return;
    }

    if (!Number.isFinite(monto) || monto < 0) {
      setError('El monto debe ser un número válido mayor o igual a 0.');
      return;
    }

    const cambios = {};
    if (numeroRecibo !== modalCorregir.recibo.numero_recibo) cambios.numero_recibo = numeroRecibo;
    if (monto !== Number(modalCorregir.recibo.monto)) cambios.monto = monto;

    if (Object.keys(cambios).length === 0) {
      setError('No hay cambios para guardar.');
      return;
    }

    setError('');
    setProcesandoAccion(modalCorregir.recibo.id_recibo);
    try {
      const respuesta = await corregirRecibo(modalCorregir.recibo.id_recibo, cambios);
      cerrarCorregir();
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? 'Recibo corregido correctamente.');
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo corregir el recibo.'));
    } finally {
      setProcesandoAccion('');
    }
  };

  return (
    <div className="flex-1 bg-slate-100 flex">
      <Sidebar />
      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-6 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Gestión de Pagos y Recibos</h1>
            <p className="mt-2 text-sm text-slate-600">
              Registro presencial de órdenes de pago, recibos y validación de recibos.
            </p>
          </div>
          {puedeGestionarConceptos && (
            <button
              type="button"
              onClick={abrirModalConceptos}
              className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
            >
              Gestionar Conceptos
            </button>
          )}
        </div>

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {error && <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>}

        {ordenParaImprimir && (
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  Orden de pago {ordenParaImprimir.numero_orden}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Ticket listo para impresión directa en ventanilla.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full min-h-11 rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 md:w-auto"
                >
                  Imprimir Orden
                </button>
                {puedeGenerarOrden && (
                  <button
                    type="button"
                    onClick={() => descargarOrdenPdf(ordenParaImprimir.id_orden_pago)}
                    className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 md:w-auto"
                  >
                    Descargar PDF
                  </button>
                )}
              </div>
            </div>

            <OrdenPagoTicket orden={ordenParaImprimir} />
          </section>
        )}

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-800">Buscar expediente</h2>
          <form onSubmit={handleBuscar} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={termino}
              onChange={(evento) => setTermino(evento.target.value)}
              placeholder="C.I. o código EXP (ej. EXP-2026-0001)"
              className="w-full min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
              aria-label="Buscar expediente"
            />
            <button
              type="submit"
              disabled={buscando}
              className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
            >
              {buscando ? 'Buscando…' : 'Buscar'}
            </button>
          </form>

          {errorBusqueda && <p className="mt-3 text-sm text-red-600">{errorBusqueda}</p>}

          {expediente && (
            <div className="mt-4 rounded-lg border border-slate-200 p-4 text-sm">
              <p className="font-semibold text-slate-800">
                {expediente.codigo_expediente}
              </p>
              <p className="text-slate-600">
                {expediente.postulante?.nombres} {expediente.postulante?.apellidos} · C.I.{' '}
                {expediente.postulante?.ci ?? '—'}
              </p>
              <p className="text-slate-600">
                {expediente.carrera?.nombre ?? '—'} · Estado: {expediente.estado}
              </p>
              {puedeGenerarOrden && (
                <button
                  type="button"
                  onClick={() => setModalAbierto(true)}
                  className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Generar Orden
                </button>
              )}
            </div>
          )}
        </section>

        {puedeRegistrarRecibo && (
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-800">Registrar Recibo</h2>
            <form onSubmit={handleRegistrarRecibo} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-sm">
                <span className="block text-slate-600">Orden de pago</span>
                <select
                  value={idOrdenRecibo}
                  onChange={(evento) => seleccionarOrden(evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Seleccione una orden</option>
                  {ordenes.map((orden) => (
                    <option key={orden.id_orden_pago} value={orden.id_orden_pago}>
                      {orden.numero_orden}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Nro. de recibo</span>
                <input
                  type="text"
                  value={formRecibo.numero_recibo}
                  onChange={(evento) =>
                    setFormRecibo((actual) => ({
                      ...actual,
                      numero_recibo: evento.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Fecha</span>
                <input
                  type="date"
                  value={formRecibo.fecha_recibo}
                  onChange={(evento) =>
                    setFormRecibo((actual) => ({
                      ...actual,
                      fecha_recibo: evento.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-600">Monto</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formRecibo.monto}
                  onChange={(evento) =>
                    setFormRecibo((actual) => ({ ...actual, monto: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </label>

              <label className="text-sm sm:col-span-2">
                <span className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={formRecibo.observar_diferencia}
                    onChange={(evento) =>
                      setFormRecibo((actual) => ({
                        ...actual,
                        observar_diferencia: evento.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Registrar como observado si hay diferencia de importe
                </span>
              </label>

              <label className="text-sm sm:col-span-2">
                <span className="block text-slate-600">Motivo de observación (opcional)</span>
                <textarea
                  rows={2}
                  value={formRecibo.motivo_observacion}
                  onChange={(evento) =>
                    setFormRecibo((actual) => ({
                      ...actual,
                      motivo_observacion: evento.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Ej. El comprobante indica un monto distinto"
                />
              </label>

              <button
                type="submit"
                disabled={registrando}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 xl:col-span-4 xl:w-auto xl:justify-self-start"
              >
                {registrando ? 'Registrando…' : 'Registrar Recibo'}
              </button>
            </form>
          </section>
        )}

        <div className="rounded-xl bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Orden</th>
                  <th className="px-4 py-3">Expediente</th>
                  <th className="px-4 py-3">Conceptos</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Estado orden</th>
                  <th className="px-4 py-3">Recibo</th>
                  <th className="px-4 py-3">Estado recibo</th>
                  <th className="px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cargandoOrdenes && (
                  <tr>
                    <td colSpan="8" className="px-4 py-6 text-center text-slate-500">
                      Cargando órdenes…
                    </td>
                  </tr>
                )}

                {!cargandoOrdenes && ordenes.length === 0 && (
                  <tr>
                    <td colSpan="8" className="px-4 py-6 text-center text-slate-500">
                      No hay órdenes de pago registradas.
                    </td>
                  </tr>
                )}

                {!cargandoOrdenes &&
                  ordenes.map((orden) => (
                    <tr key={orden.id_orden_pago}>
                      <td className="px-4 py-3 font-medium text-slate-800">{orden.numero_orden}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {orden.expediente?.codigo_expediente ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {(orden.detalles ?? [])
                          .map((detalle) => detalle.concepto?.nombre)
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatearMonto(orden.monto_total)}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                          {orden.estado}
                        </span>
                        {orden.motivo_anulacion && (
                          <span className="mt-1 block text-xs text-rose-600">
                            {orden.motivo_anulacion}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {orden.recibo?.numero_recibo ?? '—'}
                        {orden.recibo && (
                          <span className="block text-xs text-slate-500">
                            {formatearMonto(orden.recibo.monto)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${classEstadoRecibo(
                            orden.recibo?.estado ?? 'SIN_RECIBO'
                          )}`}
                        >
                          {orden.recibo?.estado ?? 'SIN RECIBO'}
                        </span>
                        {orden.recibo?.motivo_observacion && (
                          <span className="mt-1 block text-xs text-rose-600">
                            {orden.recibo.motivo_observacion}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setOrdenParaImprimir(orden)}
                            className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900"
                          >
                            Imprimir Orden
                          </button>
                          {puedeAnular && orden.estado !== 'ANULADA' && (
                            <button
                              type="button"
                              disabled={procesandoAccion === orden.id_orden_pago}
                              onClick={() => abrirAnular(orden)}
                              className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              Anular
                            </button>
                          )}
                          {puedeObservar && orden.recibo && orden.recibo.estado !== 'OBSERVADO' && (
                            <button
                              type="button"
                              disabled={procesandoAccion === orden.recibo.id_recibo}
                              onClick={() => abrirObservar(orden.recibo)}
                              className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
                            >
                              Observar
                            </button>
                          )}
                          {puedeCorregir && orden.recibo && orden.recibo.estado !== 'VALIDADO' && (
                            <button
                              type="button"
                              disabled={procesandoAccion === orden.recibo.id_recibo}
                              onClick={() => abrirCorregir(orden.recibo)}
                              className="rounded-md bg-slate-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-500 disabled:opacity-50"
                            >
                              Corregir
                            </button>
                          )}
                          {puedeValidar && orden.recibo && orden.recibo.estado !== 'VALIDADO' && (
                            <button
                              type="button"
                              disabled={validando === orden.recibo.id_recibo}
                              onClick={() => handleValidarRecibo(orden.recibo.id_recibo)}
                              className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {validando === orden.recibo.id_recibo
                                ? 'Validando…'
                                : 'Validar Recibo'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {modalConceptosAbierto && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4">
          <div className="my-auto w-full max-w-3xl rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  Gestionar Conceptos de Pago
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Crea nuevos conceptos o desactiva los que ya no se usen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalConceptosAbierto(false)}
                className="w-full min-h-11 shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Cerrar
              </button>
            </div>

            {mensajeConcepto && (
              <div className="mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-700">
                {mensajeConcepto}
              </div>
            )}

            {errorConcepto && (
              <div className="mt-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">
                {errorConcepto}
              </div>
            )}

            {!formConceptoAbierto ? (
              <>
                <div className="mt-5 flex">
                  <button
                    type="button"
                    onClick={() => {
                      setFormConcepto({ nombre: '', monto: '' });
                      setErrorConcepto('');
                      setMensajeConcepto('');
                      setFormConceptoAbierto(true);
                    }}
                    className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 sm:w-auto"
                  >
                    Nuevo Concepto
                  </button>
                </div>

                <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Nombre</th>
                        <th className="px-4 py-3">Monto</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cargandoConceptosAdmin && (
                        <tr>
                          <td colSpan="4" className="px-4 py-6 text-center text-slate-500">
                            Cargando conceptos de pago…
                          </td>
                        </tr>
                      )}
                      {!cargandoConceptosAdmin && conceptosAdmin.length === 0 && (
                        <tr>
                          <td colSpan="4" className="px-4 py-6 text-center text-slate-500">
                            No hay conceptos de pago registrados.
                          </td>
                        </tr>
                      )}
                      {!cargandoConceptosAdmin &&
                        conceptosAdmin.map((concepto) => (
                          <tr key={concepto.id_concepto}>
                            <td className="px-4 py-3 font-medium text-slate-800">
                              {concepto.nombre}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {formatearMonto(concepto.monto)} Bs
                            </td>
                            <td className="px-4 py-3">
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
                            <td className="px-4 py-3">
                              {concepto.activo ? (
                                <button
                                  type="button"
                                  disabled={procesandoConcepto === concepto.id_concepto}
                                  onClick={() => handleDesactivarConcepto(concepto)}
                                  className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-50"
                                >
                                  Desactivar
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Sin acciones</span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <form onSubmit={handleGuardarConcepto} className="mt-5 max-w-lg space-y-4">
                <label className="block text-sm">
                  <span className="block text-slate-600">Nombre</span>
                  <input
                    type="text"
                    value={formConcepto.nombre}
                    onChange={(evento) =>
                      setFormConcepto((actual) => ({
                        ...actual,
                        nombre: evento.target.value,
                      }))
                    }
                    maxLength={100}
                    autoFocus
                    placeholder="Ej. Examen de Ingreso"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-sm">
                  <span className="block text-slate-600">Monto (Bs)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formConcepto.monto}
                    onChange={(evento) =>
                      setFormConcepto((actual) => ({
                        ...actual,
                        monto: evento.target.value,
                      }))
                    }
                    placeholder="Ej. 150"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setFormConceptoAbierto(false)}
                    className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
                  >
                    Volver
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoConcepto}
                    className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                  >
                    {guardandoConcepto ? 'Guardando…' : 'Guardar'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {modalAbierto && (
        <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto overscroll-contain bg-black/40 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-xl font-bold text-slate-800">Generar Orden de Pago</h2>
            <p className="mt-1 text-sm text-slate-600">
              Expediente: {expediente?.codigo_expediente ?? '—'}
            </p>

            <div className="mt-4 space-y-2">
              {conceptos.length === 0 && (
                <p className="text-sm text-slate-500">No hay conceptos de pago activos.</p>
              )}

              {conceptos.map((concepto) => (
                <label
                  key={concepto.id_concepto}
                  className="flex min-w-0 items-start justify-between gap-3 rounded-md border border-slate-200 px-3 py-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={seleccionados.includes(concepto.id_concepto)}
                      onChange={() => toggleConcepto(concepto.id_concepto)}
                      className="shrink-0"
                    />
                    <span className="min-w-0 break-words">{concepto.nombre}</span>
                  </span>
                  <span className="shrink-0 font-medium text-slate-700">
                    {formatearMonto(concepto.monto)}
                  </span>
                </label>
              ))}
            </div>

            <p className="mt-4 text-right text-sm font-semibold text-slate-800">
              Total: {formatearMonto(totalSeleccionado)}
            </p>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={generando || seleccionados.length === 0}
                onClick={handleGenerarOrden}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
              >
                {generando ? 'Generando…' : 'Generar Orden'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalAnular.abierto && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="text-xl font-bold text-slate-800">Anular Orden de Pago</h2>
            <p className="mt-1 text-sm text-slate-600">
              Orden {modalAnular.orden?.numero_orden ?? '—'}
            </p>
            <label className="mt-4 block text-sm">
              <span className="block text-slate-600">Motivo de la anulación</span>
              <textarea
                rows={4}
                value={modalAnular.motivo}
                onChange={(evento) =>
                  setModalAnular((actual) => ({ ...actual, motivo: evento.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                placeholder="Indique el motivo de la anulación"
              />
            </label>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cerrarAnular}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={procesandoAccion === modalAnular.orden?.id_orden_pago}
                onClick={confirmarAnular}
                className="w-full min-h-11 rounded-md bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50 sm:w-auto"
              >
                Anular Orden
              </button>
            </div>
          </div>
        </div>
      )}

      {modalObservar.abierto && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="text-xl font-bold text-slate-800">Observar Recibo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Recibo {modalObservar.recibo?.numero_recibo ?? '—'}
            </p>
            <label className="mt-4 block text-sm">
              <span className="block text-slate-600">Motivo de la observación</span>
              <textarea
                rows={4}
                value={modalObservar.motivo}
                onChange={(evento) =>
                  setModalObservar((actual) => ({ ...actual, motivo: evento.target.value }))
                }
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                placeholder="Indique la diferencia o el problema encontrado"
              />
            </label>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cerrarObservar}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={procesandoAccion === modalObservar.recibo?.id_recibo}
                onClick={confirmarObservar}
                className="w-full min-h-11 rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-50 sm:w-auto"
              >
                Guardar observación
              </button>
            </div>
          </div>
        </div>
      )}

      {modalCorregir.abierto && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="text-xl font-bold text-slate-800">Corregir Recibo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Recibo {modalCorregir.recibo?.numero_recibo ?? '—'}
            </p>
            <div className="mt-4 space-y-4">
              <label className="block text-sm">
                <span className="block text-slate-600">Nro. de recibo</span>
                <input
                  type="text"
                  value={modalCorregir.numero_recibo}
                  onChange={(evento) =>
                    setModalCorregir((actual) => ({ ...actual, numero_recibo: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="block text-slate-600">Monto</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={modalCorregir.monto}
                  onChange={(evento) =>
                    setModalCorregir((actual) => ({ ...actual, monto: evento.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cerrarCorregir}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={procesandoAccion === modalCorregir.recibo?.id_recibo}
                onClick={confirmarCorregir}
                className="w-full min-h-11 rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 disabled:opacity-50 sm:w-auto"
              >
                Guardar corrección
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
