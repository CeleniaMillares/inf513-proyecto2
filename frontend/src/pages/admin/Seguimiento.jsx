import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import BotonVolver from '../../components/layout/BotonVolver';
import Breadcrumbs from '../../components/layout/Breadcrumbs';
import EstadoBadge from '../../components/ui/EstadoBadge';
import { TooltipAyudaInline } from '../../components/formularios/AyudaContextualPreRegistro';
import { useAuth } from '../../context/AuthContext';
import { abrirArchivoAutenticado } from '../../services/api';
import { getExpediente, getExpedientes } from '../../services/expedienteService';
import {
  buscarExpediente,
  cerrarExpediente,
  getAlertas,
  getSeguimiento,
  reabrirExpediente,
  resolverAlerta,
} from '../../services/seguimientoService';

const tarjetas = [
  { clave: 'formulario', titulo: 'Formulario', detalle: 'Formulario aprobado' },
  { clave: 'documentos', titulo: 'Requisitos', detalle: 'Todos los requisitos obligatorios validados' },
  { clave: 'documentos_sin_observaciones', titulo: 'Observaciones', detalle: 'Ningún documento observado' },
  { clave: 'pagos', titulo: 'Pagos', detalle: 'Orden pagada, recibo validado y sin pagos pendientes u observados' },
  { clave: 'archivo', titulo: 'Archivo', detalle: 'Ubicación registrada y expediente disponible en archivo' },
  { clave: 'alertas', titulo: 'Alertas', detalle: 'Ninguna alerta administrativa abierta' },
];

const ESTADOS_LEGIBLES = {
  PRE_REGISTRADO: 'En revisión',
  OBSERVADO: 'Observado',
  APROBADO: 'Documentos Aprobados',
  LISTO_REGISTRO: 'Listo para Registro',
};

const ACCIONES_HISTORIAL = {
  CAMBIO_ESTADO_EXPEDIENTE: 'Cambio de estado',
  APROBAR_FORMULARIO: 'Formulario aprobado',
  VALIDAR_DOCUMENTO: 'Documento validado',
  OBSERVAR_DOCUMENTO: 'Documento observado',
  MARCAR_DOCUMENTO_RECIBIDO: 'Documento recibido',
  MARCAR_DOCUMENTO_NO_RECIBIDO: 'Documento marcado como no recibido',
  ADJUNTAR_DOCUMENTO: 'Archivo de documento actualizado',
  CREAR_DOCUMENTO_ADICIONAL: 'Documento adicional creado',
  REGISTRAR_UBICACION_EXPEDIENTE: 'Ubicación física registrada',
  ACTUALIZAR_UBICACION_EXPEDIENTE: 'Ubicación física actualizada',
  REGISTRAR_PRESTAMO_EXPEDIENTE: 'Expediente prestado',
  REGISTRAR_DEVOLUCION_EXPEDIENTE: 'Expediente devuelto',
  CREAR_ORDEN_PAGO: 'Orden de pago generada',
  REGISTRAR_RECIBO: 'Recibo registrado',
  VALIDAR_RECIBO: 'Recibo validado',
  OBSERVAR_RECIBO: 'Recibo observado',
  CORREGIR_RECIBO: 'Recibo corregido',
  ANULAR_ORDEN_PAGO: 'Orden de pago anulada',
  CONSULTAR_SEGUIMIENTO: 'Seguimiento consultado',
  CONSULTAR_ESTADO_PUBLICO: 'Estado consultado por el postulante',
  CONSULTAR_EXPEDIENTE: 'Detalle del expediente consultado',
  BUSCAR_EXPEDIENTE_ADMIN: 'Expediente buscado por el personal',
  BUSCAR_GLOBAL: 'Búsqueda global realizada',
  DESCARGAR_RESUMEN_EXPEDIENTE_PDF: 'Resumen PDF descargado',
  DESCARGAR_ETIQUETA_EXPEDIENTE: 'Etiqueta física descargada',
  DESCARGAR_ORDEN_PAGO_PDF: 'Orden de pago PDF descargada',
};

function estadoLegible(estado) {
  return ESTADOS_LEGIBLES[estado] ?? String(estado ?? '—').replaceAll('_', ' ');
}

function classEstadoBadge(estado) {
  if (estado === 'LISTO_REGISTRO') return 'bg-emerald-100 text-emerald-800';
  if (estado === 'APROBADO') return 'bg-green-100 text-green-800';
  if (estado === 'OBSERVADO') return 'bg-rose-100 text-rose-800';
  return 'bg-blue-100 text-blue-800';
}

function accionLegible(accion) {
  return ACCIONES_HISTORIAL[accion] ?? String(accion ?? 'Evento').replaceAll('_', ' ');
}

function fechaLegible(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? String(valor) : fecha.toLocaleString('es-BO');
}

function mensajeError(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.mensaje) return data.mensaje;
  if (data?.errors && typeof data.errors === 'object') return Object.values(data.errors).flat().join(' ');
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

export default function Seguimiento() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const expedienteInicial = searchParams.get('codigo') ?? '';
  const expedienteInicialId = searchParams.get('expediente') ?? '';
  const { hasPermiso } = useAuth();
  const puedeCerrar = hasPermiso('cerrar_expedientes');
  const puedeReabrir = hasPermiso('reabrir_expedientes');

  const [termino, setTermino] = useState('');
  const [expediente, setExpediente] = useState(null);
  const [seguimiento, setSeguimiento] = useState(null);
  const [alertas, setAlertas] = useState([]);

  const [buscando, setBuscando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [cargandoRecientes, setCargandoRecientes] = useState(true);
  const [cargandoAlertas, setCargandoAlertas] = useState(false);
  const [recientes, setRecientes] = useState([]);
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
  const [cerrando, setCerrando] = useState(false);
  const [reabriendo, setReabriendo] = useState(false);
  const [alertaResolviendo, setAlertaResolviendo] = useState(null);
  const [cerrado, setCerrado] = useState(false);
  const [modalReapertura, setModalReapertura] = useState(false);
  const [motivoReapertura, setMotivoReapertura] = useState('');

  const [errorBusqueda, setErrorBusqueda] = useState('');
  const [error, setError] = useState('');
  const [errorAlertas, setErrorAlertas] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarResumenYRecientes = useCallback(async (page = 1, estado = '') => {
    setCargandoRecientes(true);
    try {
      const datos = await getExpedientes({ page, estado });
      const items = datos?.data ?? datos?.expedientes ?? [];
      setRecientes(items);
      setMetaPaginacion(
        datos?.meta ?? {
          current_page: page,
          last_page: 1,
          per_page: 12,
          total: items.length,
          from: items.length ? 1 : 0,
          to: items.length,
        }
      );
      setResumenKpis(datos?.resumen ?? null);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cargar el listado de expedientes de seguimiento.'));
    } finally {
      setCargandoRecientes(false);
    }
  }, []);

  useEffect(() => {
    void cargarResumenYRecientes(1, '');
  }, [cargarResumenYRecientes]);

  const cambiarPagina = (nuevaPagina) => {
    if (cargandoRecientes) return;
    if (nuevaPagina < 1 || nuevaPagina > (metaPaginacion.last_page || 1)) return;
    void cargarResumenYRecientes(nuevaPagina, filtroActivo);
  };

  const aplicarFiltroKpi = (estadoObjetivo) => {
    const siguiente = filtroActivo === estadoObjetivo ? '' : estadoObjetivo;
    setFiltroActivo(siguiente);
    void cargarResumenYRecientes(1, siguiente);
  };

  const limpiarFiltroKpi = () => {
    setFiltroActivo('');
    void cargarResumenYRecientes(1, '');
  };

  const handleVolver = () => {
    const vienePorUrl = Boolean(expedienteInicialId.trim() || expedienteInicial.trim());
    if (vienePorUrl && window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }
    if (vienePorUrl) {
      setSearchParams({}, { replace: true });
    }
    setExpediente(null);
    setSeguimiento(null);
    setAlertas([]);
    setCerrado(false);
    setTermino('');
    setError('');
    setErrorBusqueda('');
    setErrorAlertas('');
    setMensaje('');
  };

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

  const cargarAlertas = async (idExpediente) => {
    setCargandoAlertas(true);
    setErrorAlertas('');

    try {
      const datos = await getAlertas();
      setAlertas(
        (datos.alertas ?? []).filter(
          (alerta) => alerta.id_expediente === idExpediente
        )
      );
    } catch (err) {
      setErrorAlertas(mensajeError(err, 'No se pudieron cargar las alertas administrativas.'));
    } finally {
      setCargandoAlertas(false);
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
    setAlertas([]);
    setCerrado(false);
    setErrorAlertas('');

    try {
      const encontrado = await buscarExpediente(termino);

      if (!encontrado) {
        setErrorBusqueda('No se encontró un expediente para el valor ingresado.');
        return;
      }

      setExpediente(encontrado);
      await cargarSeguimiento(encontrado.id_expediente);
      await cargarAlertas(encontrado.id_expediente);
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

  const seleccionarExpedienteRapido = async (item) => {
    if (!item?.id_expediente) return;
    setTermino(item.codigo_expediente || item.codigo_preregistro || item.ci || '');
    setBuscando(true);
    setErrorBusqueda('');
    setError('');
    setMensaje('');
    setErrorAlertas('');

    try {
      const encontrado = await getExpediente(item.id_expediente);
      if (!encontrado) {
        setErrorBusqueda('No se encontró el expediente seleccionado.');
        return;
      }
      setExpediente(encontrado);
      await cargarSeguimiento(encontrado.id_expediente);
      await cargarAlertas(encontrado.id_expediente);
    } catch (err) {
      setErrorBusqueda(mensajeError(err, 'No se pudo cargar el expediente seleccionado.'));
    } finally {
      setBuscando(false);
    }
  };

  useEffect(() => {
    const idObjetivo = expedienteInicialId.trim();
    const codigoObjetivo = expedienteInicial.trim();
    if (!idObjetivo && !codigoObjetivo) return undefined;

    let activo = true;
    if (codigoObjetivo) {
      setTermino(codigoObjetivo);
    }
    setBuscando(true);
    setErrorBusqueda('');

    const promesa = idObjetivo ? getExpediente(idObjetivo) : buscarExpediente(codigoObjetivo);

    promesa
      .then(async (encontrado) => {
        if (!activo) return;
        if (!encontrado) {
          setErrorBusqueda('No se encontró un expediente para el valor ingresado.');
          return;
        }
        setExpediente(encontrado);
        setTermino(encontrado.codigo_expediente || encontrado.postulante?.ci || codigoObjetivo);
        await cargarSeguimiento(encontrado.id_expediente);
        if (activo) await cargarAlertas(encontrado.id_expediente);
      })
      .catch((err) => {
        if (activo) {
          setErrorBusqueda(mensajeError(err, 'No se pudo realizar la búsqueda.'));
        }
      })
      .finally(() => {
        if (activo) setBuscando(false);
      });

    return () => {
      activo = false;
    };
  }, [expedienteInicial, expedienteInicialId]);

  const handleCerrar = async () => {
    if (!expediente) return;

    setCerrando(true);
    setError('');
    setMensaje('');

    try {
      const datos = await cerrarExpediente(expediente.id_expediente);

      await cargarSeguimiento(expediente.id_expediente);
      void cargarResumenYRecientes(metaPaginacion.current_page || 1, filtroActivo);
      setMensaje(datos.mensaje);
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

  const handleResolverAlerta = async (idAlerta) => {
    if (!expediente) return;

    setAlertaResolviendo(idAlerta);
    setErrorAlertas('');
    setMensaje('');

    try {
      const datos = await resolverAlerta(idAlerta);
      await cargarAlertas(expediente.id_expediente);
      await cargarSeguimiento(expediente.id_expediente);
      void cargarResumenYRecientes(metaPaginacion.current_page || 1, filtroActivo);
      setMensaje(datos.mensaje);
    } catch (err) {
      setErrorAlertas(mensajeError(err, 'No se pudo resolver la alerta.'));
    } finally {
      setAlertaResolviendo(null);
    }
  };

  const handleReabrir = async (evento) => {
    evento.preventDefault();
    if (!expediente) return;

    setReabriendo(true);
    setError('');
    setMensaje('');

    try {
      const datos = await reabrirExpediente(expediente.id_expediente, motivoReapertura);
      await cargarSeguimiento(expediente.id_expediente);
      void cargarResumenYRecientes(metaPaginacion.current_page || 1, filtroActivo);
      setModalReapertura(false);
      setMotivoReapertura('');
      setMensaje(datos.mensaje);
    } catch (err) {
      setError(mensajeError(err, 'No se pudo reabrir el expediente.'));
    } finally {
      setReabriendo(false);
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
    <div className="flex min-h-screen w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />

      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <header className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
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

        {errorAlertas && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorAlertas}
          </div>
        )}

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-800">Buscar expediente</h2>
          <form onSubmit={handleBuscar} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={termino}
              onChange={(evento) => setTermino(evento.target.value)}
              placeholder="C.I., código EXP- o PRE-"
              className="min-h-11 w-full min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={buscando}
              className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
            >
              {buscando ? 'Buscando…' : 'Buscar'}
            </button>
          </form>

          {errorBusqueda && <p className="mt-3 text-sm text-red-600">{errorBusqueda}</p>}

          {expediente && (
            <div className="mt-4 rounded-lg border border-slate-200 p-4 text-sm">
              <Breadcrumbs
                className="mb-2"
                items={[
                  { label: 'Seguimiento y Cierre', onClick: handleVolver },
                  {
                    label: expediente.codigo_expediente ?? expediente.codigo_preregistro ?? 'Expediente',
                    noTranslate: true,
                  },
                ]}
              />
              <div className="mb-2 flex flex-wrap items-center gap-2.5">
                <BotonVolver onClick={handleVolver} />
                <p translate="no" className="notranslate font-semibold text-slate-800">
                  {expediente.codigo_expediente ?? expediente.codigo_preregistro ?? '—'}
                </p>
              </div>
              {expediente.codigo_preregistro && (
                <p className="text-slate-600">
                  Pre-registro: <span translate="no" className="notranslate">{expediente.codigo_preregistro}</span>
                </p>
              )}
              <p className="text-slate-600">
                {expediente.postulante?.nombres} {expediente.postulante?.apellidos} · C.I.{' '}
                <span translate="no" className="notranslate">{expediente.postulante?.ci ?? '—'}</span>
              </p>
              <p className="text-slate-600">
                Estado actual:{' '}
                <span className="font-medium text-slate-800">
                  {seguimiento?.estado_expediente_legible ?? estadoLegible(expediente.estado)}
                </span>
              </p>
              <button
                type="button"
                onClick={async () => {
                  setError('');
                  try {
                    await abrirArchivoAutenticado(
                      `/expedientes/${expediente.id_expediente}/pdf`,
                      `expediente-${expediente.codigo_expediente || expediente.id_expediente}.pdf`
                    );
                  } catch (err) {
                    setError(mensajeError(err, 'No se pudo descargar el resumen PDF del expediente.'));
                  }
                }}
                className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Descargar resumen PDF
              </button>
            </div>
          )}
        </section>

        <section aria-label="Resumen de seguimiento" className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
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
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Expedientes en Proceso</p>
              <p className="mt-1.5 text-3xl font-bold text-blue-700">{resumenKpis?.en_proceso ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">En revisión de datos y documentos</p>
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
              <p className="mt-1 text-xs text-slate-500">Documentos aprobados en trámite</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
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
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Documentos Observados</p>
              <p className="mt-1.5 text-3xl font-bold text-rose-600">{resumenKpis?.observados ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">Requieren subsanación</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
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
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Expedientes Cerrados</p>
              <p className="mt-1.5 text-3xl font-bold text-slate-800">{resumenKpis?.cerrados ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">Listos para registro oficial</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                <rect x="4" y="10" width="16" height="10" rx="2" />
                <path strokeLinecap="round" d="M8 10V7a4 4 0 1 1 8 0v3" />
              </svg>
            </div>
          </button>
        </section>

        <section className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-800">Atención Rápida · Expedientes</h2>
                {filtroActivo && (
                  <EstadoBadge
                    estado={filtroActivo}
                    label={`Filtro: ${estadoLegible(filtroActivo)}`}
                    size="md"
                  />
                )}
              </div>
              <p className="text-xs text-slate-500">
                Seleccione un expediente o haga clic en una tarjeta superior para filtrar por estado.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {filtroActivo && (
                <button
                  type="button"
                  onClick={limpiarFiltroKpi}
                  disabled={cargandoRecientes}
                  className="min-h-9 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                >
                  Limpiar filtros · Ver Todos
                </button>
              )}
              <button
                type="button"
                onClick={() => void cargarResumenYRecientes(metaPaginacion.current_page || 1, filtroActivo)}
                disabled={cargandoRecientes}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {cargandoRecientes ? 'Actualizando…' : 'Actualizar lista'}
              </button>
            </div>
          </div>

          {cargandoRecientes ? (
            <>
              <div className="space-y-3 p-4 md:hidden">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <div key={`skeleton-seg-card-${idx}`} className="animate-pulse rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="flex justify-between gap-2">
                      <div className="h-4 w-28 rounded bg-slate-200" />
                      <div className="h-5 w-20 rounded-full bg-slate-200" />
                    </div>
                    <div className="mt-2 h-4 w-2/3 rounded bg-slate-200" />
                    <div className="mt-1.5 h-3 w-1/2 rounded bg-slate-200" />
                    <div className="mt-3 h-9 w-full rounded-lg bg-slate-200" />
                  </div>
                ))}
              </div>
              <div className="hidden w-full overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Código (EXP)</th>
                      <th className="px-4 py-3">Postulante</th>
                      <th className="px-4 py-3">Carrera</th>
                      <th className="whitespace-nowrap px-4 py-3">Estado</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={`skeleton-seg-row-${idx}`} className="animate-pulse">
                        <td className="px-4 py-3.5"><div className="h-5 w-28 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5"><div className="h-4 w-44 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5"><div className="h-4 w-48 rounded bg-slate-200" /></td>
                        <td className="px-4 py-3.5"><div className="h-5 w-24 rounded-full bg-slate-200" /></td>
                        <td className="px-4 py-3.5 text-right"><div className="ml-auto h-8 w-20 rounded-lg bg-slate-200" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : recientes.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No hay expedientes registrados todavía.</p>
          ) : (
            <>
              <div className="space-y-3 p-4 md:hidden">
                {recientes.map((item) => (
                  <article key={item.id_expediente} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <span translate="no" className="notranslate font-mono text-xs font-bold text-slate-800">
                        {item.codigo_expediente || item.codigo_preregistro || '—'}
                      </span>
                      <EstadoBadge
                        estado={item.estado}
                        label={item.estado_legible || estadoLegible(item.estado)}
                      />
                    </div>
                    <p className="mt-1.5 font-medium text-slate-900">{item.nombre_completo}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{item.carrera?.etiqueta || 'Sin carrera'}</p>
                    <button
                      type="button"
                      onClick={() => void seleccionarExpedienteRapido(item)}
                      className="mt-3 min-h-10 w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Revisar
                    </button>
                  </article>
                ))}
              </div>

              <div className="hidden w-full overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Código (EXP)</th>
                      <th className="px-4 py-3">Postulante</th>
                      <th className="px-4 py-3">Carrera</th>
                      <th className="whitespace-nowrap px-4 py-3">Estado</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {recientes.map((item) => (
                      <tr
                        key={item.id_expediente}
                        className="odd:bg-white even:bg-slate-50/70 hover:bg-blue-50/50 transition-colors"
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <span translate="no" className="notranslate inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                            {item.codigo_expediente || item.codigo_preregistro || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{item.nombre_completo}</p>
                          <p className="text-xs text-slate-500">C.I. {item.ci}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{item.carrera?.etiqueta || 'Sin carrera'}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <EstadoBadge
                            estado={item.estado}
                            label={item.estado_legible || estadoLegible(item.estado)}
                            size="md"
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void seleccionarExpedienteRapido(item)}
                            className="min-h-9 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Revisar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:px-6">
            <p>
              Página <span className="font-semibold text-slate-800">{metaPaginacion.current_page}</span> de{' '}
              <span className="font-semibold text-slate-800">{metaPaginacion.last_page}</span>
              {metaPaginacion.total > 0 && <> · {metaPaginacion.total} registros</>}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cambiarPagina((metaPaginacion.current_page || 1) - 1)}
                disabled={cargandoRecientes || (metaPaginacion.current_page || 1) <= 1}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => cambiarPagina((metaPaginacion.current_page || 1) + 1)}
                disabled={cargandoRecientes || (metaPaginacion.current_page || 1) >= (metaPaginacion.last_page || 1)}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        </section>

        {expediente && cargando && (
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Cargando semáforo de seguimiento…</p>
          </section>
        )}

        {expediente && !cargando && seguimiento && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-800">Semáforo de cierre</h2>
              <TooltipAyudaInline
                pregunta="¿Qué exige el cierre?"
                respuesta="Se requieren las 6 condiciones en verde: formulario aprobado, documentos obligatorios validados, sin observados, pagos validados, ubicación en archivo y sin alertas."
              />
            </div>
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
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

            <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-slate-800">Alertas administrativas</h2>
              <p className="mt-1 text-sm text-slate-600">
                Alertas abiertas y resueltas asociadas a este expediente, incluidas las órdenes
                de pago pendientes.
              </p>

              {cargandoAlertas ? (
                <p className="mt-4 text-sm text-slate-500">Cargando alertas…</p>
              ) : alertas.length ? (
                <ul className="mt-4 space-y-3">
                  {alertas.map((alerta) => (
                    <li
                      key={alerta.id_alerta}
                      className={`rounded-lg border p-4 ${
                        alerta.resuelta
                          ? 'border-slate-200 bg-slate-50'
                          : 'border-amber-200 bg-amber-50'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">{alerta.tipo}</p>
                          <p className="mt-1 text-sm text-slate-700">{alerta.mensaje}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {fechaLegible(alerta.created_at)} · {alerta.resuelta ? 'Resuelta' : 'Activa'}
                          </p>
                        </div>
                        {!alerta.resuelta && puedeCerrar && (
                          <button
                            type="button"
                            disabled={alertaResolviendo === alerta.id_alerta}
                            onClick={() => handleResolverAlerta(alerta.id_alerta)}
                            className="min-h-10 rounded-md border border-amber-400 px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                          >
                            {alertaResolviendo === alerta.id_alerta
                              ? 'Resolviendo…'
                              : 'Marcar como resuelta'}
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  No hay alertas administrativas para este expediente.
                </p>
              )}
            </section>

            <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-slate-800">Historial real del expediente</h2>
              <p className="mt-1 text-sm text-slate-600">
                Eventos registrados en la bitácora: quién realizó cada acción y cuándo.
              </p>

              {seguimiento.historial?.length ? (
                <ol className="mt-4 space-y-4 border-l-2 border-blue-100 pl-5">
                  {seguimiento.historial.map((evento) => (
                    <li key={evento.id_auditoria} className="relative">
                      <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-blue-500" />
                      <p className="text-sm font-semibold text-slate-800">
                        {accionLegible(evento.accion)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {fechaLegible(evento.fecha)} · {evento.usuario} · {evento.resultado}
                      </p>
                      <p className="mt-1 break-words text-sm text-slate-600">{evento.detalle}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Todavía no hay eventos registrados para este expediente.
                </p>
              )}
            </section>

            {cerrado && (
              <div className="flex flex-col gap-3 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 sm:flex-row sm:items-center sm:justify-between">
                <span>Este expediente ya está listo para registro institucional. La vista quedó bloqueada.</span>
                {puedeReabrir && (
                  <button
                    type="button"
                    onClick={() => setModalReapertura(true)}
                    className="min-h-10 rounded-md bg-amber-700 px-4 py-2 font-medium text-white hover:bg-amber-800"
                  >
                    Reabrir Expediente
                  </button>
                )}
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

            {!cerrado && (
              <div className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
                {puedeCerrar ? (
                  <button
                    type="button"
                    disabled={cerrando || !todoEnVerde}
                    onClick={handleCerrar}
                    className="min-h-11 w-full rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                  >
                    {cerrando
                      ? 'Cerrando…'
                      : 'Cerrar Expediente (Listo para Registro)'}
                  </button>
                ) : todoEnVerde ? (
                  <p className="text-sm text-slate-600">
                    Todos los requisitos están completos. Solo el personal autorizado puede cerrar
                    el expediente.
                  </p>
                ) : null}
              </div>
            )}
          </>
        )}

        {modalReapertura && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/50 p-3 sm:p-4"
            role="presentation"
            onMouseDown={(evento) => {
              if (evento.target === evento.currentTarget && !reabriendo) setModalReapertura(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-reapertura-titulo"
              className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6"
            >
              <h2 id="modal-reapertura-titulo" className="text-lg font-semibold text-slate-800">
                Reabrir expediente
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Indique el motivo administrativo de la reapertura.
              </p>
              <form onSubmit={handleReabrir} className="mt-4 space-y-4">
                <label className="block text-sm font-medium text-slate-700">
                  Motivo
                  <textarea
                    required
                    minLength={5}
                    maxLength={500}
                    value={motivoReapertura}
                    onChange={(evento) => setMotivoReapertura(evento.target.value)}
                    className="mt-1 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2"
                    placeholder="Explique el motivo de la reapertura"
                  />
                </label>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={reabriendo}
                    onClick={() => setModalReapertura(false)}
                    className="min-h-10 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={reabriendo || motivoReapertura.trim().length < 5}
                    className="min-h-10 rounded-md bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    {reabriendo ? 'Reabriendo…' : 'Confirmar reapertura'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
        </div>
      </main>
    </div>
  );
}
