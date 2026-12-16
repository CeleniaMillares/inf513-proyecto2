import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import BotonVolver from '../../components/layout/BotonVolver';
import OrdenPagoTicket from '../../components/pagos/OrdenPagoTicket';
import { useAuth } from '../../context/AuthContext';
import { descargarArchivoAutenticado, obtenerBlobAutenticado } from '../../services/api';
import { getExpediente } from '../../services/expedienteService';
import {
  actualizarConceptoPago,
  crearConceptoPago,
  desactivarConceptoPago,
} from '../../services/conceptoPagoService';
import {
  anularOrden,
  buscarExpediente,
  confirmarPagoOrden,
  corregirRecibo,
  generarOrden,
  getConceptosPago,
  getConfiguracionOrdenes,
  getOrdenesPago,
  observarRecibo,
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

function fechaLocalHoyIso() {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function esFechaDeHoy(valor, hoyIso) {
  if (!valor) return false;
  const texto = String(valor).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return texto === hoyIso;
  }
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) {
    return texto.slice(0, 10) === hoyIso;
  }
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` === hoyIso;
}

function classEstadoRecibo(estado) {
  if (estado === 'VALIDADO') return 'bg-green-100 text-green-700';
  if (estado === 'OBSERVADO') return 'bg-red-100 text-red-700';
  return 'bg-amber-100 text-amber-700';
}

const ETIQUETAS_MODALIDAD = {
  SEMESTRALIZADA: 'Semestralizada',
  ANUALIZADA: 'Anualizada',
  MEDICINA: 'Medicina (CUP)',
};

const ETIQUETAS_MODALIDAD_CONCEPTO = {
  SEMESTRALIZADA: 'Semestralizada',
  ANUALIZADA: 'Anualizada',
  MEDICINA: 'Medicina CUP',
  COMUN: 'Común',
};

function etiquetaContextoConcepto(concepto) {
  const etapa = concepto?.etapa ? `Etapa ${concepto.etapa}` : '';
  const modKey = String(concepto?.modalidad ?? '').trim().toUpperCase();
  const modalidad = modKey ? (ETIQUETAS_MODALIDAD_CONCEPTO[modKey] ?? concepto.modalidad) : '';

  if (etapa && modalidad) return `(${etapa} · ${modalidad})`;
  if (etapa) return `(${etapa})`;
  if (modalidad) return `(${modalidad})`;
  return '(Concepto libre)';
}

const ORDEN_MODALIDADES = ['SEMESTRALIZADA', 'ANUALIZADA', 'MEDICINA'];

const MODALIDAD_VACIA = {
  label: 'Semestralizada',
  etapa1: [],
  total_etapa1: 0,
  etapa2: [],
  total_etapa2: 0,
};

function construirMapaConceptos(modalidades) {
  const mapa = {};
  Object.values(modalidades ?? {}).forEach((mod) => {
    [...(mod?.etapa1 ?? []), ...(mod?.etapa2 ?? [])].forEach((concepto) => {
      if (concepto?.id_concepto) {
        mapa[concepto.id_concepto] = {
          nombre: String(concepto.nombre ?? ''),
          monto: String(Number(concepto.monto ?? 0)),
        };
      }
    });
  });
  return mapa;
}

function carreraTieneModalidadDefinida(carrera) {
  if (!carrera) return false;
  if (
    String(carrera.codigo ?? '').trim() === '129' ||
    /medicina/i.test(String(carrera.nombre ?? ''))
  ) {
    return true;
  }
  const tipo = String(carrera.tipo ?? '').trim().toUpperCase();
  return tipo === 'SEMESTRAL' || tipo === 'ANUAL';
}

function detectarModalidadCarrera(carrera) {
  if (!carrera) return 'SEMESTRALIZADA';
  if (String(carrera.codigo ?? '').trim() === '129' || /medicina/i.test(carrera.nombre ?? '')) {
    return 'MEDICINA';
  }
  if (String(carrera.tipo ?? '').toUpperCase() === 'ANUAL') {
    return 'ANUALIZADA';
  }
  return 'SEMESTRALIZADA';
}

function obtenerOrdenesSecuenciales(listaOrdenes, expediente) {
  if (!expediente?.id_expediente) {
    return { orden1: null, orden2: null, orden1Aceptada: false, orden2Aceptada: false };
  }

  const activas = (listaOrdenes ?? [])
    .filter((o) => o.id_expediente === expediente.id_expediente && o.estado !== 'ANULADA')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  let orden1 = activas.find((o) => Number(o.etapa_orden) === 1) ?? null;
  let orden2 = activas.find((o) => Number(o.etapa_orden) === 2) ?? null;

  const sinEtapa = activas.filter((o) => !o.etapa_orden);
  if (!orden1 && sinEtapa.length > 0) orden1 = sinEtapa.shift();
  if (!orden2 && sinEtapa.length > 0) orden2 = sinEtapa.shift();

  const esAceptada = (orden) => Boolean(orden && (orden.estado === 'PAGADA' || orden.recibo?.estado === 'VALIDADO'));

  return {
    orden1,
    orden2,
    orden1Aceptada: esAceptada(orden1),
    orden2Aceptada: esAceptada(orden2),
  };
}

function IconoImpresora({ className = 'h-3.5 w-3.5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9V2h12v7" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  );
}

function IconoDescarga({ className = 'h-3.5 w-3.5 shrink-0' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export default function OrdenesPago() {
  const { user, hasPermiso } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const numeroOrdenInicial = searchParams.get('numero_orden') ?? '';
  const expedienteInicialId = searchParams.get('expediente') ?? '';
  const expedienteAutoCargadoRef = useRef('');
  const puedeGenerarOrden = hasPermiso('gestionar_pagos');
  const puedeRegistrarRecibo = hasPermiso('registrar_recibos');
  const puedeDescargarPdfOrden = puedeGenerarOrden || puedeRegistrarRecibo;
  const puedeValidar = hasPermiso('validar_recibos');
  const puedeAnular = hasPermiso('anular_ordenes');
  const puedeObservar = hasPermiso('validar_recibos');
  const puedeCorregir = hasPermiso('corregir_recibos');

  const [vistaPreviaPdf, setVistaPreviaPdf] = useState({
    abierto: false,
    orden: null,
    url: '',
    cargando: false,
    error: '',
    avisoImpresion: '',
  });
  const iframePdfRef = useRef(null);
  const pdfBlobUrlRef = useRef('');
  const solicitudPdfIdRef = useRef(0);

  const cerrarVistaPreviaPdf = useCallback(() => {
    solicitudPdfIdRef.current += 1;
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = '';
    }
    setVistaPreviaPdf({
      abierto: false,
      orden: null,
      url: '',
      cargando: false,
      error: '',
      avisoImpresion: '',
    });
  }, []);

  useEffect(() => () => {
    solicitudPdfIdRef.current += 1;
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = '';
    }
  }, []);

  useEffect(() => {
    if (!vistaPreviaPdf.abierto) return undefined;
    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') {
        cerrarVistaPreviaPdf();
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [vistaPreviaPdf.abierto, cerrarVistaPreviaPdf]);

  const nombreArchivoPdfOrden = (orden) => {
    const base = String(orden?.numero_orden || orden?.id_orden_pago || 'documento').replace(/[^A-Za-z0-9_-]/g, '_');
    return `orden-${base}.pdf`;
  };

  const descargarOrdenPdf = async (orden) => {
    setError('');
    try {
      await descargarArchivoAutenticado(`/ordenes-pago/${orden.id_orden_pago}/pdf`, nombreArchivoPdfOrden(orden));
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo descargar el PDF de la orden de pago.'));
    }
  };

  const imprimirOrdenPdf = async (orden) => {
    setError('');
    const solicitudId = ++solicitudPdfIdRef.current;

    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = '';
    }

    setVistaPreviaPdf({
      abierto: true,
      orden,
      url: '',
      cargando: true,
      error: '',
      avisoImpresion: '',
    });

    try {
      const blob = await obtenerBlobAutenticado(`/ordenes-pago/${orden.id_orden_pago}/pdf?inline=1`);
      if (solicitudPdfIdRef.current !== solicitudId) {
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      pdfBlobUrlRef.current = objectUrl;
      setVistaPreviaPdf({
        abierto: true,
        orden,
        url: objectUrl,
        cargando: false,
        error: '',
        avisoImpresion: '',
      });
    } catch (err) {
      if (solicitudPdfIdRef.current !== solicitudId) {
        return;
      }
      setVistaPreviaPdf((actual) => ({
        ...actual,
        cargando: false,
        error: mensajeBackend(err, 'No se pudo cargar la vista previa del PDF.'),
      }));
    }
  };

  const ejecutarImpresionIframe = () => {
    const ventana = iframePdfRef.current?.contentWindow;
    if (!ventana) {
      setVistaPreviaPdf((actual) => ({
        ...actual,
        avisoImpresion: 'Use el icono de impresora del visor PDF o el botón Descargar PDF.',
      }));
      return;
    }

    try {
      ventana.focus();
      ventana.print();
    } catch {
      setVistaPreviaPdf((actual) => ({
        ...actual,
        avisoImpresion: 'El navegador bloqueó la impresión directa; use el botón de impresión del visor o Descargar PDF.',
      }));
    }
  };

  const [termino, setTermino] = useState('');
  const [filtroOrden, setFiltroOrden] = useState(numeroOrdenInicial);
  const [expediente, setExpediente] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState('');

  const [conceptos, setConceptos] = useState([]);
  const [seleccionados, setSeleccionados] = useState([]);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [generando, setGenerando] = useState(false);

  const [ordenes, setOrdenes] = useState([]);
  const [ordenParaImprimir, setOrdenParaImprimir] = useState(null);
  const [cargandoOrdenes, setCargandoOrdenes] = useState(true);
  const [idOrdenRecibo, setIdOrdenRecibo] = useState('');
  const [numeroReciboDirecto, setNumeroReciboDirecto] = useState('');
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
  const [errorModal, setErrorModal] = useState('');

  const [pestanaActiva, setPestanaActiva] = useState('ordenes');
  const [configModalidades, setConfigModalidades] = useState(null);
  const [cargandoConfig, setCargandoConfig] = useState(true);
  const [conceptosEditados, setConceptosEditados] = useState({});
  const [guardandoConfig, setGuardandoConfig] = useState(false);
  const [formNuevoPorEtapa, setFormNuevoPorEtapa] = useState(null);
  const [creandoConceptoConfig, setCreandoConceptoConfig] = useState(false);
  const [desactivandoConceptoId, setDesactivandoConceptoId] = useState('');
  const [errorConfig, setErrorConfig] = useState('');
  const [mensajeConfig, setMensajeConfig] = useState('');

  const [modalidadPago, setModalidadPago] = useState('SEMESTRALIZADA');
  const [descripcionOrden1, setDescripcionOrden1] = useState(
    'Orden 1 - Derecho de Carpeta / Curso Pre-Universitario (CUP Medicina)'
  );
  const [numeroRegistro, setNumeroRegistro] = useState('');
  const [aprobadoCupoMedicina, setAprobadoCupoMedicina] = useState(false);
  const [montoVariableMedicina, setMontoVariableMedicina] = useState('');
  const [descripcionOrden2, setDescripcionOrden2] = useState(
    'Orden 2 - Inscripción por Cupo / Mejor Nota (CUP Medicina)'
  );
  const [emitiendoEtapa, setEmitiendoEtapa] = useState(null);
  const [registrandoEtapa, setRegistrandoEtapa] = useState(null);
  const [recibosRapidos, setRecibosRapidos] = useState({
    1: '',
    2: '',
  });

  const ordenesPendientes = ordenes.filter((orden) => orden.estado === 'PENDIENTE');
  const ordenSeleccionadaDirecta =
    ordenesPendientes.find((orden) => orden.id_orden_pago === idOrdenRecibo) ?? null;
  const ordenesVisibles = filtroOrden.trim()
    ? ordenes.filter((orden) =>
        orden.numero_orden.toLowerCase().includes(filtroOrden.trim().toLowerCase())
      )
    : ordenes;

  const kpisPagos = useMemo(() => {
    const hoyIso = fechaLocalHoyIso();
    let recaudadoHoy = 0;
    let recibosValidadosHoy = 0;
    let totalOrdenesPendientes = 0;
    let recibosPorValidar = 0;

    for (const orden of ordenes) {
      if (orden.estado === 'ANULADA') continue;

      const estadoRecibo = orden.recibo?.estado;
      if (estadoRecibo === 'VALIDADO') {
        const fechaValidacion = orden.recibo?.fecha_validacion || orden.recibo?.fecha_recibo;
        if (esFechaDeHoy(fechaValidacion, hoyIso)) {
          recaudadoHoy += Number(orden.recibo?.monto ?? orden.monto_total ?? 0);
          recibosValidadosHoy += 1;
        }
      } else {
        totalOrdenesPendientes += 1;
        if (estadoRecibo === 'PENDIENTE') {
          recibosPorValidar += 1;
        }
      }
    }

    return {
      recaudadoHoy,
      recibosValidadosHoy,
      ordenesPendientes: totalOrdenesPendientes,
      recibosPorValidar,
    };
  }, [ordenes]);

  useEffect(() => {
    let activo = true;

    Promise.all([
      puedeGenerarOrden ? getConceptosPago() : Promise.resolve([]),
      getOrdenesPago(),
      getConfiguracionOrdenes(),
    ])
      .then(([listaConceptos, listaOrdenes, modalidadesConfig]) => {
        if (activo) {
          setConceptos(listaConceptos);
          setOrdenes(listaOrdenes);
          setConfigModalidades(modalidadesConfig);
          setConceptosEditados(construirMapaConceptos(modalidadesConfig));
          const nombreMedicina1 = modalidadesConfig?.MEDICINA?.etapa1?.[0]?.nombre;
          if (nombreMedicina1) {
            setDescripcionOrden1(nombreMedicina1);
          }
        }
      })
      .catch((err) => {
        if (activo) setError(mensajeBackend(err, 'No se pudieron cargar los datos de pagos.'));
      })
      .finally(() => {
        if (activo) {
          setCargandoOrdenes(false);
          setCargandoConfig(false);
        }
      });

    return () => {
      activo = false;
    };
  }, [puedeGenerarOrden]);

  const recargarConfiguracion = useCallback(async () => {
    const [listaConceptos, modalidadesConfig] = await Promise.all([
      puedeGenerarOrden ? getConceptosPago() : Promise.resolve([]),
      getConfiguracionOrdenes(),
    ]);
    setConceptos(listaConceptos);
    setConfigModalidades(modalidadesConfig);
    setConceptosEditados(construirMapaConceptos(modalidadesConfig));
  }, [puedeGenerarOrden]);

  useEffect(() => {
    setFiltroOrden(numeroOrdenInicial);
  }, [numeroOrdenInicial]);

  const refrescarOrdenes = async () => {
    try {
      setOrdenes(await getOrdenesPago());
      return true;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[OrdenesPago] No se pudo actualizar la lista de órdenes', err?.response?.status ?? err?.message);
      }
      return false;
    }
  };

  const handleGuardarConfiguracion = async () => {
    if (!configModalidades) return;

    setErrorConfig('');
    setMensajeConfig('');

    const conceptosUnicos = new Map();
    Object.values(configModalidades).forEach((mod) => {
      [...(mod?.etapa1 ?? []), ...(mod?.etapa2 ?? [])].forEach((concepto) => {
        if (concepto?.id_concepto && !conceptosUnicos.has(concepto.id_concepto)) {
          conceptosUnicos.set(concepto.id_concepto, concepto);
        }
      });
    });

    const cambios = [];
    for (const concepto of conceptosUnicos.values()) {
      const editado = conceptosEditados[concepto.id_concepto] ?? {
        nombre: concepto.nombre,
        monto: String(concepto.monto ?? ''),
      };
      const nombreNuevo = String(editado.nombre ?? '').trim();
      const textoMonto = editado.monto;
      const montoNuevo = Number(textoMonto);
      const permiteCero = Boolean(concepto.es_variable);

      if (!nombreNuevo) {
        setErrorConfig(`El nombre del concepto "${concepto.nombre}" no puede quedar vacío.`);
        return;
      }

      if (
        textoMonto === '' ||
        textoMonto === undefined ||
        !Number.isFinite(montoNuevo) ||
        (permiteCero ? montoNuevo < 0 : montoNuevo <= 0)
      ) {
        setErrorConfig(
          `El monto de "${nombreNuevo}" debe ser un número válido ${permiteCero ? 'mayor o igual a 0' : 'mayor a 0'}.`
        );
        return;
      }

      const cambioNombre = nombreNuevo !== String(concepto.nombre ?? '').trim();
      const cambioMonto = Math.round(montoNuevo * 100) !== Math.round(Number(concepto.monto ?? 0) * 100);

      if (cambioNombre || cambioMonto) {
        cambios.push({
          id_concepto: concepto.id_concepto,
          nombre: nombreNuevo,
          monto: Math.round(montoNuevo * 100) / 100,
        });
      }
    }

    if (cambios.length === 0) {
      setMensajeConfig('No se detectaron cambios en los nombres ni en los montos.');
      return;
    }

    setGuardandoConfig(true);
    try {
      await Promise.all(
        cambios.map((item) =>
          actualizarConceptoPago(item.id_concepto, {
            nombre: item.nombre,
            monto: item.monto,
            activo: true,
          })
        )
      );
      await recargarConfiguracion();
      setMensajeConfig(
        `Configuración actualizada (${cambios.length} ${cambios.length === 1 ? 'concepto' : 'conceptos'}). Aplica únicamente a las nuevas órdenes emitidas.`
      );
    } catch (err) {
      setErrorConfig(mensajeBackend(err, 'No se pudieron guardar los cambios de configuración.'));
    } finally {
      setGuardandoConfig(false);
    }
  };

  const abrirFormNuevoConcepto = (modKey, etapa, listaActual) => {
    setErrorConfig('');
    setMensajeConfig('');
    const maxOrden = (listaActual ?? []).reduce(
      (max, item) => Math.max(max, Number(item?.orden ?? 0)),
      0
    );
    setFormNuevoPorEtapa({
      modKey,
      etapa,
      nombre: '',
      monto: '',
      orden: String(maxOrden + 1),
      esComun: false,
    });
  };

  const handleCrearConceptoEnEtapa = async () => {
    if (!formNuevoPorEtapa) return;

    const nombre = formNuevoPorEtapa.nombre.trim();
    const monto = Number(formNuevoPorEtapa.monto);
    const etapa = Number(formNuevoPorEtapa.etapa);
    const modKey = formNuevoPorEtapa.modKey;
    const permiteCero = etapa === 2 && modKey === 'MEDICINA';

    if (!nombre) {
      setErrorConfig('El nombre del nuevo concepto es obligatorio.');
      return;
    }

    if (
      formNuevoPorEtapa.monto === '' ||
      !Number.isFinite(monto) ||
      (permiteCero ? monto < 0 : monto <= 0)
    ) {
      setErrorConfig(
        `El monto del nuevo concepto debe ser válido (${permiteCero ? 'mayor o igual a 0' : 'mayor a 0'}).`
      );
      return;
    }

    const ordenNumero = formNuevoPorEtapa.orden === '' ? 0 : parseInt(formNuevoPorEtapa.orden, 10);
    if (!Number.isFinite(ordenNumero) || ordenNumero < 0) {
      setErrorConfig('El orden debe ser un número entero mayor o igual a 0.');
      return;
    }

    const modalidadDestino =
      etapa === 2 && modKey !== 'MEDICINA' && formNuevoPorEtapa.esComun ? 'COMUN' : modKey;

    setCreandoConceptoConfig(true);
    setErrorConfig('');
    setMensajeConfig('');
    try {
      const respuesta = await crearConceptoPago({
        nombre,
        monto: Math.round(monto * 100) / 100,
        etapa,
        modalidad: modalidadDestino,
        orden: ordenNumero,
        activo: true,
      });
      await recargarConfiguracion();
      setFormNuevoPorEtapa(null);
      setMensajeConfig(respuesta.mensaje ?? `Concepto "${nombre}" agregado correctamente.`);
    } catch (err) {
      setErrorConfig(mensajeBackend(err, 'No se pudo agregar el concepto de pago.'));
    } finally {
      setCreandoConceptoConfig(false);
    }
  };

  const handleDesactivarConceptoConfig = async (concepto) => {
    if (!concepto?.id_concepto) return;
    if (
      !window.confirm(
        `¿Deseas desactivar "${concepto.nombre}"? Dejará de incluirse en nuevas órdenes, pero las órdenes ya emitidas conservarán su historial.`
      )
    ) {
      return;
    }

    setDesactivandoConceptoId(concepto.id_concepto);
    setErrorConfig('');
    setMensajeConfig('');
    try {
      const respuesta = await desactivarConceptoPago(concepto.id_concepto);
      await recargarConfiguracion();
      setMensajeConfig(respuesta.mensaje ?? `Concepto "${concepto.nombre}" desactivado.`);
    } catch (err) {
      setErrorConfig(mensajeBackend(err, 'No se pudo desactivar el concepto de pago.'));
    } finally {
      setDesactivandoConceptoId('');
    }
  };

  const seleccionarOrden = (idOrden) => {
    setIdOrdenRecibo(idOrden);
    setOrdenParaImprimir(ordenes.find((orden) => orden.id_orden_pago === idOrden) ?? null);
  };

  const handleVolverExpediente = () => {
    const vienePorUrl = Boolean(expedienteInicialId.trim());
    if (vienePorUrl && window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }
    if (vienePorUrl) {
      setSearchParams({}, { replace: true });
    }
    expedienteAutoCargadoRef.current = '';
    setExpediente(null);
    setOrdenParaImprimir(null);
    setTermino('');
    setError('');
    setErrorBusqueda('');
    setMensaje('');
  };

  const seleccionarExpedienteEncontrado = useCallback((encontrado, listaOrdenes) => {
    setExpediente(encontrado);
    setTermino(encontrado.codigo_expediente || encontrado.postulante?.ci || '');
    const seq = obtenerOrdenesSecuenciales(listaOrdenes, encontrado);
    const modalidadInicial = carreraTieneModalidadDefinida(encontrado.carrera)
      ? detectarModalidadCarrera(encontrado.carrera)
      : seq.orden1?.modalidad_pago || detectarModalidadCarrera(encontrado.carrera);
    setModalidadPago(modalidadInicial);
    setDescripcionOrden1(
      configModalidades?.MEDICINA?.etapa1?.[0]?.nombre ||
        'Orden 1 - Derecho de Carpeta / Curso Pre-Universitario (CUP Medicina)'
    );
    setNumeroRegistro(
      encontrado.formulario?.datos_json?.datos_personales?.registro || seq.orden2?.numero_registro || ''
    );
    setAprobadoCupoMedicina(Boolean(seq.orden2?.aprobado_cupo_medicina));
    setMontoVariableMedicina('');
    setRecibosRapidos({
      1: '',
      2: '',
    });
  }, [configModalidades]);

  useEffect(() => {
    const idObjetivo = expedienteInicialId.trim();
    if (!idObjetivo || cargandoOrdenes || expedienteAutoCargadoRef.current === idObjetivo) {
      return;
    }

    expedienteAutoCargadoRef.current = idObjetivo;
    let activo = true;
    setBuscando(true);
    setErrorBusqueda('');
    setExpediente(null);
    setMensaje('');

    getExpediente(idObjetivo)
      .then((encontrado) => {
        if (!activo) return;
        if (encontrado) {
          seleccionarExpedienteEncontrado(encontrado, ordenes);
        } else {
          setErrorBusqueda('No se encontró el expediente seleccionado.');
        }
      })
      .catch((err) => {
        if (activo) {
          setErrorBusqueda(mensajeBackend(err, 'No se pudo cargar el expediente seleccionado.'));
        }
      })
      .finally(() => {
        if (activo) setBuscando(false);
      });

    return () => {
      activo = false;
    };
  }, [expedienteInicialId, cargandoOrdenes, ordenes, seleccionarExpedienteEncontrado]);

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
        seleccionarExpedienteEncontrado(encontrado, ordenes);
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
      setErrorModal('Debe seleccionar al menos un concepto de pago.');
      return;
    }

    setGenerando(true);
    setError('');
    setErrorModal('');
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
      setErrorModal(mensajeBackend(err, 'No se pudo generar la orden de pago.'));
    } finally {
      setGenerando(false);
    }
  };

  const handleConfirmarPagoDirecto = async (evento) => {
    evento.preventDefault();

    if (!idOrdenRecibo) {
      setError('Debe seleccionar una orden de pago pendiente.');
      return;
    }

    setRegistrando(true);
    setError('');
    setMensaje('');

    try {
      const respuesta = await confirmarPagoOrden(idOrdenRecibo, numeroReciboDirecto);
      setIdOrdenRecibo('');
      setNumeroReciboDirecto('');
      if (respuesta?.orden_pago && ordenParaImprimir?.id_orden_pago === respuesta.orden_pago.id_orden_pago) {
        setOrdenParaImprimir(respuesta.orden_pago);
      }
      if (respuesta?.expediente && expediente?.id_expediente === respuesta.expediente.id_expediente) {
        setExpediente((prev) => (prev ? { ...prev, estado: respuesta.expediente.estado } : prev));
      }
      const actualizado = await refrescarOrdenes();
      setMensaje(`${respuesta.mensaje ?? 'Pago confirmado correctamente.'}${actualizado ? '' : ' No se pudo actualizar la lista.'}`);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo confirmar el pago de la orden.'));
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
      if (respuesta?.expediente && expediente?.id_expediente === respuesta.expediente.id_expediente) {
        setExpediente((prev) => (prev ? { ...prev, estado: respuesta.expediente.estado } : prev));
      }
      setMensaje(`${respuesta.mensaje ?? 'Recibo validado correctamente.'}${actualizado ? '' : ' No se pudo actualizar la lista.'}`);
    } catch (err) {
      setError(mensajeBackend(err, 'No se pudo validar el recibo.'));
    } finally {
      setValidando(null);
    }
  };

  const emitirOrdenSecuencial = async (etapa) => {
    if (!expediente) return;
    setError('');
    setMensaje('');

    const modalidadAEnviar = carreraTieneModalidadDefinida(expediente.carrera)
      ? detectarModalidadCarrera(expediente.carrera)
      : modalidadPago;

    if (etapa === 2 && modalidadAEnviar === 'MEDICINA') {
      if (!aprobadoCupoMedicina) {
        setError('En Medicina (CUP), debe marcar que el postulante obtuvo cupo por nota en el CUP para emitir la Orden 2.');
        return;
      }
      const montoVar = Number(montoVariableMedicina);
      if (!Number.isFinite(montoVar) || montoVar <= 0) {
        setError('Debe ingresar un monto válido mayor a 0 Bs. para la Orden 2 de Medicina.');
        return;
      }
    }

    setEmitiendoEtapa(etapa);
    try {
      const payload = {
        id_expediente: expediente.id_expediente,
        numero_orden: etapa,
        modalidad_pago: modalidadAEnviar,
      };
      if (etapa === 1 && modalidadAEnviar === 'MEDICINA') {
        payload.descripcion =
          descripcionOrden1.trim() ||
          configModalidades?.MEDICINA?.etapa1?.[0]?.nombre ||
          'Orden 1 - Derecho de Carpeta / Curso Pre-Universitario (CUP Medicina)';
      }
      if (etapa === 2) {
        if (numeroRegistro.trim()) payload.numero_registro = numeroRegistro.trim();
        if (modalidadAEnviar === 'MEDICINA') {
          payload.aprobado_cupo_medicina = aprobadoCupoMedicina;
          payload.monto_variable = Number(montoVariableMedicina);
          payload.descripcion =
            descripcionOrden2.trim() || 'Orden 2 - Inscripción por Cupo / Mejor Nota (CUP Medicina)';
        }
      }

      const respuesta = await generarOrden(payload);
      const nuevaOrden = respuesta.orden_pago ?? null;
      setOrdenParaImprimir(nuevaOrden);
      if (nuevaOrden) {
        setRecibosRapidos((prev) => ({
          ...prev,
          [etapa]: '',
        }));
      }
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? `Orden de Pago ${etapa} generada correctamente.`);
    } catch (err) {
      setError(mensajeBackend(err, `No se pudo emitir la Orden de Pago ${etapa}.`));
    } finally {
      setEmitiendoEtapa(null);
    }
  };

  const confirmarPagoRapido = async (evento, etapa, orden) => {
    evento.preventDefault();
    const numeroRecibo = String(recibosRapidos[etapa] ?? '').trim();

    setRegistrandoEtapa(etapa);
    setError('');
    setMensaje('');
    try {
      const respuesta = await confirmarPagoOrden(orden.id_orden_pago, numeroRecibo);
      setRecibosRapidos((prev) => ({
        ...prev,
        [etapa]: '',
      }));
      if (respuesta?.orden_pago && ordenParaImprimir?.id_orden_pago === orden.id_orden_pago) {
        setOrdenParaImprimir(respuesta.orden_pago);
      }
      if (respuesta?.expediente && expediente?.id_expediente === respuesta.expediente.id_expediente) {
        setExpediente((prev) => (prev ? { ...prev, estado: respuesta.expediente.estado } : prev));
      }
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? `Orden ${etapa} pagada y bloqueada correctamente.`);
    } catch (err) {
      setError(mensajeBackend(err, `No se pudo confirmar el pago de la Orden ${etapa}.`));
    } finally {
      setRegistrandoEtapa(null);
    }
  };

  const abrirAnular = (orden) => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalAnular({ abierto: true, orden, motivo: '' });
  };

  const cerrarAnular = () => {
    setErrorModal('');
    setModalAnular({ abierto: false, orden: null, motivo: '' });
  };

  const confirmarAnular = async () => {
    const motivo = modalAnular.motivo.trim();
    if (!motivo) {
      setErrorModal('Debe indicar el motivo de la anulación.');
      return;
    }

    setErrorModal('');
    setProcesandoAccion(modalAnular.orden.id_orden_pago);
    try {
      const respuesta = await anularOrden(modalAnular.orden.id_orden_pago, motivo);
      cerrarAnular();
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? 'Orden anulada correctamente.');
    } catch (err) {
      setErrorModal(mensajeBackend(err, 'No se pudo anular la orden.'));
    } finally {
      setProcesandoAccion('');
    }
  };

  const abrirObservar = (recibo) => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalObservar({ abierto: true, recibo, motivo: recibo.motivo_observacion ?? '' });
  };

  const cerrarObservar = () => {
    setErrorModal('');
    setModalObservar({ abierto: false, recibo: null, motivo: '' });
  };

  const confirmarObservar = async () => {
    const motivo = modalObservar.motivo.trim();
    if (!motivo) {
      setErrorModal('Debe indicar el motivo de la observación.');
      return;
    }

    setErrorModal('');
    setProcesandoAccion(modalObservar.recibo.id_recibo);
    try {
      const respuesta = await observarRecibo(modalObservar.recibo.id_recibo, motivo);
      cerrarObservar();
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? 'Recibo observado correctamente.');
    } catch (err) {
      setErrorModal(mensajeBackend(err, 'No se pudo observar el recibo.'));
    } finally {
      setProcesandoAccion('');
    }
  };

  const abrirCorregir = (recibo) => {
    setError('');
    setErrorModal('');
    setMensaje('');
    setModalCorregir({
      abierto: true,
      recibo,
      numero_recibo: recibo.numero_recibo ?? '',
      monto: String(recibo.monto ?? ''),
    });
  };

  const cerrarCorregir = () => {
    setErrorModal('');
    setModalCorregir({ abierto: false, recibo: null, numero_recibo: '', monto: '' });
  };

  const confirmarCorregir = async () => {
    const numeroRecibo = modalCorregir.numero_recibo.trim();
    const monto = Number(modalCorregir.monto);

    if (!numeroRecibo) {
      setErrorModal('El número de recibo es obligatorio.');
      return;
    }

    if (!Number.isFinite(monto) || monto <= 0) {
      setErrorModal('El monto debe ser un número válido mayor a 0.');
      return;
    }

    const cambios = {};
    if (numeroRecibo !== modalCorregir.recibo.numero_recibo) cambios.numero_recibo = numeroRecibo;
    if (monto !== Number(modalCorregir.recibo.monto)) cambios.monto = monto;

    if (Object.keys(cambios).length === 0) {
      setErrorModal('No hay cambios para guardar.');
      return;
    }

    setErrorModal('');
    setProcesandoAccion(modalCorregir.recibo.id_recibo);
    try {
      const respuesta = await corregirRecibo(modalCorregir.recibo.id_recibo, cambios);
      cerrarCorregir();
      await refrescarOrdenes();
      setMensaje(respuesta.mensaje ?? 'Recibo corregido correctamente.');
    } catch (err) {
      setErrorModal(mensajeBackend(err, 'No se pudo corregir el recibo.'));
    } finally {
      setProcesandoAccion('');
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm sm:p-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Gestión de Pagos y Recibos</h1>
              <p className="mt-2 text-sm text-slate-600">
                Registro presencial de órdenes de pago, recibos y validación de recibos.
              </p>
            </div>
          </div>

          {puedeGenerarOrden && (
            <div role="tablist" aria-label="Vistas de órdenes de pago" className="flex flex-wrap gap-2 rounded-xl bg-white p-2 shadow-sm">
              <button
                type="button"
                role="tab"
                aria-selected={pestanaActiva === 'ordenes'}
                onClick={() => setPestanaActiva('ordenes')}
                className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  pestanaActiva === 'ordenes'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Órdenes y Recibos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pestanaActiva === 'configuracion'}
                onClick={() => {
                  setErrorConfig('');
                  setMensajeConfig('');
                  setPestanaActiva('configuracion');
                }}
                className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  pestanaActiva === 'configuracion'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Configuración de Órdenes
              </button>
            </div>
          )}

          {puedeGenerarOrden && pestanaActiva === 'configuracion' ? (
            <section aria-label="Configuración de tarifas por modalidad" className="space-y-5">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                <p className="font-semibold">Configuración de tarifas para futuras órdenes</p>
                <p className="mt-1 text-xs text-blue-800">
                  Los cambios de montos se guardan directamente en PostgreSQL y aplican únicamente a las nuevas órdenes de pago. Las órdenes emitidas anteriormente conservan su monto histórico.
                </p>
              </div>

              {mensajeConfig && (
                <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensajeConfig}</div>
              )}

              {errorConfig && (
                <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{errorConfig}</div>
              )}

              {cargandoConfig ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                  {ORDEN_MODALIDADES.map((modKey) => (
                    <div key={modKey} className="h-72 animate-pulse rounded-xl bg-white p-5 shadow-sm" />
                  ))}
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    {ORDEN_MODALIDADES.map((modKey) => {
                      const mod = configModalidades?.[modKey] ?? MODALIDAD_VACIA;
                      const subtotal1 = (mod.etapa1 ?? []).reduce((acum, c) => {
                        const val = Number(conceptosEditados[c.id_concepto]?.monto ?? c.monto ?? 0);
                        return acum + (Number.isFinite(val) ? val : 0);
                      }, 0);
                      const subtotal2 = (mod.etapa2 ?? []).reduce((acum, c) => {
                        const val = Number(conceptosEditados[c.id_concepto]?.monto ?? c.monto ?? 0);
                        return acum + (Number.isFinite(val) ? val : 0);
                      }, 0);

                      const renderBloqueEtapa = (etapaNum, lista, totalEtapa, tituloEtapa, colorTitulo) => {
                        const agregandoAqui =
                          formNuevoPorEtapa?.modKey === modKey && formNuevoPorEtapa?.etapa === etapaNum;

                        return (
                          <div className={etapaNum === 2 ? 'space-y-2.5 border-t border-slate-200 pt-3' : 'space-y-2.5'}>
                            <div className={`flex items-center justify-between text-xs font-bold uppercase tracking-wide ${colorTitulo}`}>
                              <span>{tituloEtapa}</span>
                              <span>
                                {modKey === 'MEDICINA' && etapaNum === 2
                                  ? 'Variable en emisión'
                                  : `Total: Bs. ${formatearMonto(totalEtapa)}`}
                              </span>
                            </div>

                            {lista.length === 0 && (
                              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-500">
                                Sin conceptos activos en esta etapa.
                              </p>
                            )}

                            {lista.map((concepto) => {
                              const editado = conceptosEditados[concepto.id_concepto] ?? {
                                nombre: concepto.nombre ?? '',
                                monto: String(concepto.monto ?? ''),
                              };
                              return (
                                <div
                                  key={concepto.id_concepto}
                                  className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                                >
                                  <div className="flex items-start gap-2">
                                    <input
                                      type="text"
                                      maxLength={100}
                                      aria-label={`Nombre de ${concepto.nombre}`}
                                      value={editado.nombre}
                                      onChange={(e) =>
                                        setConceptosEditados((prev) => ({
                                          ...prev,
                                          [concepto.id_concepto]: {
                                            ...editado,
                                            nombre: e.target.value,
                                          },
                                        }))
                                      }
                                      className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-900"
                                    />
                                    <button
                                      type="button"
                                      disabled={desactivandoConceptoId === concepto.id_concepto}
                                      onClick={() => handleDesactivarConceptoConfig(concepto)}
                                      className="shrink-0 rounded border border-rose-200 bg-rose-50 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                      title="Desactivar este concepto para futuras órdenes"
                                    >
                                      {desactivandoConceptoId === concepto.id_concepto ? '…' : 'Desactivar'}
                                    </button>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap gap-1">
                                      {concepto.es_comun && (
                                        <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                          Común (Semestral / Anual)
                                        </span>
                                      )}
                                      {concepto.es_variable && (
                                        <span className="inline-block rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                                          Se define según nota CUP al emitir
                                        </span>
                                      )}
                                    </div>
                                    <div className="ml-auto flex items-center gap-1.5">
                                      <span className="text-slate-500">Bs.</span>
                                      <input
                                        type="number"
                                        step="0.01"
                                        min={concepto.es_variable ? '0' : '0.01'}
                                        aria-label={`Monto de ${concepto.nombre}`}
                                        value={editado.monto}
                                        onChange={(e) =>
                                          setConceptosEditados((prev) => ({
                                            ...prev,
                                            [concepto.id_concepto]: {
                                              ...editado,
                                              monto: e.target.value,
                                            },
                                          }))
                                        }
                                        className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-right font-semibold text-slate-900"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            {agregandoAqui ? (
                              <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs">
                                <p className="font-semibold text-blue-900">
                                  Nuevo concepto · Etapa {etapaNum}
                                </p>
                                <input
                                  type="text"
                                  maxLength={100}
                                  placeholder="Nombre del concepto *"
                                  value={formNuevoPorEtapa.nombre}
                                  onChange={(e) =>
                                    setFormNuevoPorEtapa((prev) => ({ ...prev, nombre: e.target.value }))
                                  }
                                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    min={etapaNum === 2 && modKey === 'MEDICINA' ? '0' : '0.01'}
                                    placeholder="Monto Bs. *"
                                    value={formNuevoPorEtapa.monto}
                                    onChange={(e) =>
                                      setFormNuevoPorEtapa((prev) => ({ ...prev, monto: e.target.value }))
                                    }
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="999"
                                    placeholder="Orden (opc.)"
                                    value={formNuevoPorEtapa.orden}
                                    onChange={(e) =>
                                      setFormNuevoPorEtapa((prev) => ({ ...prev, orden: e.target.value }))
                                    }
                                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                                  />
                                </div>
                                {etapaNum === 2 && modKey !== 'MEDICINA' && (
                                  <label className="flex items-center gap-2 text-[11px] text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={formNuevoPorEtapa.esComun}
                                      onChange={(e) =>
                                        setFormNuevoPorEtapa((prev) => ({
                                          ...prev,
                                          esComun: e.target.checked,
                                        }))
                                      }
                                    />
                                    Compartir en Semestralizada y Anualizada (COMUN)
                                  </label>
                                )}
                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={creandoConceptoConfig}
                                    onClick={() => setFormNuevoPorEtapa(null)}
                                    className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={creandoConceptoConfig}
                                    onClick={handleCrearConceptoEnEtapa}
                                    className="rounded bg-blue-600 px-3 py-1 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                  >
                                    {creandoConceptoConfig ? 'Agregando…' : 'Agregar'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => abrirFormNuevoConcepto(modKey, etapaNum, lista)}
                                className="w-full rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:border-blue-400 hover:bg-blue-50"
                              >
                                + Agregar concepto
                              </button>
                            )}
                          </div>
                        );
                      };

                      return (
                        <article
                          key={modKey}
                          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                        >
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                              <h2 className="text-lg font-bold text-slate-900">
                                {mod.label || ETIQUETAS_MODALIDAD[modKey]}
                              </h2>
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                {modKey}
                              </span>
                            </div>

                            {renderBloqueEtapa(1, mod.etapa1 ?? [], subtotal1, 'Etapa 1 · Pago 1', 'text-blue-800')}
                            {renderBloqueEtapa(2, mod.etapa2 ?? [], subtotal2, 'Etapa 2 · Pago 2', 'text-indigo-800')}
                          </div>

                          <div className="mt-4 border-t border-slate-200 pt-3 text-right text-xs text-slate-600">
                            Total combinado referencia:{' '}
                            <strong className="text-sm text-slate-900">
                              Bs. {formatearMonto(subtotal1 + subtotal2)}
                            </strong>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 rounded-xl bg-white p-4 shadow-sm">
                    <button
                      type="button"
                      disabled={guardandoConfig}
                      onClick={() => {
                        setErrorConfig('');
                        setMensajeConfig('');
                        setConceptosEditados(construirMapaConceptos(configModalidades));
                      }}
                      className="min-h-11 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      Restablecer valores
                    </button>
                    <button
                      type="button"
                      disabled={guardandoConfig}
                      onClick={handleGuardarConfiguracion}
                      className="min-h-11 rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {guardandoConfig ? 'Guardando cambios…' : 'Guardar cambios'}
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <>

          <section aria-label="Resumen de pagos y recaudación" className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
            <article className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recaudado Hoy</p>
                <p className="mt-1.5 text-3xl font-bold text-emerald-700">
                  Bs {formatearMonto(kpisPagos.recaudadoHoy)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {kpisPagos.recibosValidadosHoy === 1
                    ? '1 recibo validado hoy'
                    : `${kpisPagos.recibosValidadosHoy} recibos validados hoy`}
                </p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-4-8.5c0-1.38 1.79-2.5 4-2.5s4 1.12 4 2.5S14.21 12 12 12s-4 1.12-4 2.5 1.79 2.5 4 2.5 4-1.12 4-2.5" />
                </svg>
              </div>
            </article>

            <article className="flex items-center justify-between rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Órdenes Pendientes</p>
                <p className="mt-1.5 text-3xl font-bold text-blue-700">{kpisPagos.ordenesPendientes}</p>
                <p className="mt-1 text-xs text-slate-500">Órdenes sin recibo validado</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
                </svg>
              </div>
            </article>

            <article className="flex items-center justify-between rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recibos por Validar</p>
                <p className="mt-1.5 text-3xl font-bold text-amber-600">{kpisPagos.recibosPorValidar}</p>
                <p className="mt-1 text-xs text-slate-500">Recibos en estado pendiente</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h4M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2Z" />
                </svg>
              </div>
            </article>
          </section>

        {mensaje && (
          <div className="rounded-xl bg-green-100 p-4 text-sm text-green-700">{mensaje}</div>
        )}

        {error && <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700">{error}</div>}

        {ordenParaImprimir && (
          <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <BotonVolver onClick={() => setOrdenParaImprimir(null)} />
                  <h2 className="text-lg font-semibold text-slate-800">
                    Orden de pago <span translate="no" className="notranslate">{ordenParaImprimir.numero_orden}</span>
                  </h2>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Ticket listo para impresión directa en ventanilla.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full min-h-11 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 md:w-auto"
                >
                  Imprimir Vista Previa
                </button>
                {puedeDescargarPdfOrden && (
                  <>
                    <button
                      type="button"
                      onClick={() => imprimirOrdenPdf(ordenParaImprimir)}
                      className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900 md:w-auto"
                    >
                      <IconoImpresora className="h-4 w-4 shrink-0" />
                      Imprimir
                    </button>
                    <button
                      type="button"
                      onClick={() => descargarOrdenPdf(ordenParaImprimir)}
                      className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 md:w-auto"
                    >
                      <IconoDescarga className="h-4 w-4 shrink-0" />
                      Descargar PDF
                    </button>
                  </>
                )}
              </div>
            </div>

            <OrdenPagoTicket orden={ordenParaImprimir} />
          </section>
        )}

        <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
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

          {expediente && (() => {
            const seq = obtenerOrdenesSecuenciales(ordenes, expediente);
            const modSem = configModalidades?.SEMESTRALIZADA ?? MODALIDAD_VACIA;
            const modAnu = configModalidades?.ANUALIZADA ?? MODALIDAD_VACIA;
            const modMed = configModalidades?.MEDICINA ?? MODALIDAD_VACIA;
            const modalidadBloqueadaPorCarrera = carreraTieneModalidadDefinida(expediente.carrera);
            const modalSugerida = detectarModalidadCarrera(expediente.carrera);
            const modalidadEfectiva = modalidadBloqueadaPorCarrera ? modalSugerida : modalidadPago;
            const configModalidad = configModalidades?.[modalidadEfectiva] ?? modSem;
            const expedienteCerrado = expediente.estado === 'LISTO_REGISTRO';
            const etiquetaSugerida =
              configModalidades?.[modalSugerida]?.label || ETIQUETAS_MODALIDAD[modalSugerida] || modalSugerida;
            const etiquetaModalidadActual =
              configModalidad?.label || ETIQUETAS_MODALIDAD[modalidadEfectiva] || modalidadEfectiva;
            const conceptoOrden1 = configModalidad.etapa1?.[0]?.nombre || configModalidad.label;
            const montoOrden1 = Number(configModalidad.total_etapa1 ?? 0);
            const itemsOrden2 = configModalidad.etapa2 ?? [];
            const totalOrden2 = Number(configModalidad.total_etapa2 ?? 0);

            const renderCampoModalidad = (etapaCampo, montoEtapa = null) => (
              <div className="space-y-1">
                <span className="block font-medium text-slate-700">Modalidad de Pago</span>
                {modalidadBloqueadaPorCarrera ? (
                  <>
                    <div className="flex items-center justify-between gap-2 rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-800">
                      <span className="font-semibold">
                        {etiquetaModalidadActual}
                        {montoEtapa !== null ? ` (${formatearMonto(montoEtapa)} Bs.)` : ''}
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        Bloqueada
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Modalidad determinada automáticamente según la carrera del expediente. No puede cambiarse.
                    </p>
                  </>
                ) : (
                  <select
                    aria-label={`Modalidad de Pago Orden ${etapaCampo}`}
                    value={modalidadPago}
                    disabled={Boolean(etapaCampo === 1 ? seq.orden1 : seq.orden2) || expedienteCerrado}
                    onChange={(e) => setModalidadPago(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="SEMESTRALIZADA">
                      Semestralizada ({formatearMonto(modSem.total_etapa1 ?? 0)} Bs.)
                    </option>
                    <option value="ANUALIZADA">
                      Anualizada ({formatearMonto(modAnu.total_etapa1 ?? 0)} Bs.)
                    </option>
                    <option value="MEDICINA">
                      Medicina (CUP) ({formatearMonto(modMed.total_etapa1 ?? 0)} Bs.)
                    </option>
                  </select>
                )}
              </div>
            );

            const renderBloqueRecibo = (etapa, orden, aceptada) => {
              if (!orden) return null;
              const recibo = orden.recibo;

              if (aceptada) {
                return (
                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
                    <div className="rounded-lg border-2 border-emerald-400 bg-emerald-50 p-3.5 text-emerald-950">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold tracking-wide uppercase text-emerald-800">
                          ✓ ORDEN {etapa} PAGADA — BLOQUEADA
                        </span>
                        {puedeDescargarPdfOrden && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => imprimirOrdenPdf(orden)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
                            >
                              <IconoImpresora />
                              Imprimir
                            </button>
                            <button
                              type="button"
                              onClick={() => descargarOrdenPdf(orden)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              <IconoDescarga />
                              Descargar PDF
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-emerald-900">
                        Orden{' '}
                        <strong translate="no" className="notranslate">
                          {orden.numero_orden}
                        </strong>
                        {recibo?.numero_recibo && (
                          <>
                            {' '}· Recibo{' '}
                            <strong translate="no" className="notranslate">
                              {recibo.numero_recibo}
                            </strong>
                          </>
                        )}{' '}
                        · Monto confirmado: <strong>Bs. {formatearMonto(orden.monto_total)}</strong>
                      </p>
                    </div>
                  </div>
                );
              }

              return (
                <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      Orden emitida:{' '}
                      <strong translate="no" className="notranslate text-slate-900">
                        {orden.numero_orden}
                      </strong>{' '}
                      · Total fijado: <strong>Bs. {formatearMonto(orden.monto_total)}</strong>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setOrdenParaImprimir(orden)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Vista previa
                      </button>
                      {puedeDescargarPdfOrden && (
                        <>
                          <button
                            type="button"
                            onClick={() => imprimirOrdenPdf(orden)}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-900"
                          >
                            <IconoImpresora />
                            Imprimir
                          </button>
                          <button
                            type="button"
                            onClick={() => descargarOrdenPdf(orden)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <IconoDescarga />
                            Descargar PDF
                          </button>
                        </>
                      )}
                      {puedeAnular && orden.estado === 'PENDIENTE' && !recibo && !expedienteCerrado && (
                        <button
                          type="button"
                          onClick={() => abrirAnular(orden)}
                          className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
                        >
                          Anular
                        </button>
                      )}
                    </div>
                  </div>

                  {recibo?.motivo_observacion && (
                    <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                      Observación previa: {recibo.motivo_observacion}
                    </p>
                  )}

                  {puedeRegistrarRecibo && !expedienteCerrado && (
                    <form
                      onSubmit={(e) => confirmarPagoRapido(e, etapa, orden)}
                      className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-950">
                        <span className="font-medium">Monto ya definido en la orden:</span>
                        <span className="text-sm font-bold">
                          Bs. {formatearMonto(orden.monto_total)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                        <label className="min-w-0 flex-1 text-xs">
                          <span className="block font-medium text-slate-700">
                            N° de Recibo de Caja (opcional)
                          </span>
                          <input
                            type="text"
                            maxLength={30}
                            value={recibosRapidos[etapa] ?? ''}
                            onChange={(e) =>
                              setRecibosRapidos((prev) => ({
                                ...prev,
                                [etapa]: e.target.value,
                              }))
                            }
                            placeholder={recibo?.numero_recibo || 'Ej. REC-1020 (opcional)'}
                            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={registrandoEtapa === etapa}
                          className="min-h-10 shrink-0 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {registrandoEtapa === etapa
                            ? 'Confirmando…'
                            : 'Confirmar Pago / Recibo Aceptado'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            };

            return (
              <div className="mt-4 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
                      <BotonVolver onClick={handleVolverExpediente} />
                      <p translate="no" className="notranslate font-semibold text-slate-900">
                        {expediente.codigo_expediente}
                      </p>
                    </div>
                    <p className="text-slate-600">
                      {expediente.postulante?.nombres} {expediente.postulante?.apellidos} · C.I.{' '}
                      <span translate="no" className="notranslate">{expediente.postulante?.ci ?? '—'}</span>
                    </p>
                    <p className="text-slate-600">
                      {expediente.carrera?.nombre ?? '—'} ({etiquetaSugerida}) · Estado:{' '}
                      <strong>{expediente.estado}</strong>
                    </p>
                  </div>
                  {puedeGenerarOrden && !expedienteCerrado && (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorModal('');
                        setModalAbierto(true);
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Emitir con conceptos libres
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Tarjeta 1: Orden de Pago 1 */}
                  <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Orden de Pago 1
                      </h3>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                        Carpeta Aprobada / Matrícula Inicial
                      </span>
                    </div>

                    {!seq.orden1Aceptada ? (
                      <div className="mt-3 space-y-3 text-xs">
                        {renderCampoModalidad(1, montoOrden1)}

                        {modalidadEfectiva === 'MEDICINA' && !seq.orden1 && (
                          <label className="block">
                            <span className="block font-medium text-slate-700">Detalle / Concepto (editable)</span>
                            <input
                              type="text"
                              maxLength={100}
                              value={descripcionOrden1}
                              onChange={(e) => setDescripcionOrden1(e.target.value)}
                              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                            />
                          </label>
                        )}

                        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                          <p className="font-medium text-slate-800">
                            {modalidadEfectiva === 'MEDICINA' ? descripcionOrden1 : conceptoOrden1}
                          </p>
                          <p className="mt-1 text-sm font-bold text-slate-900">
                            Monto Orden 1: Bs. {formatearMonto(montoOrden1)}
                          </p>
                        </div>

                        {puedeGenerarOrden && !seq.orden1 && !expedienteCerrado && (
                          <button
                            type="button"
                            disabled={emitiendoEtapa === 1}
                            onClick={() => emitirOrdenSecuencial(1)}
                            className="w-full min-h-10 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {emitiendoEtapa === 1 ? 'Emitiendo Orden 1…' : 'Emitir Orden de Pago 1'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-600">
                        Modalidad aplicada: <strong>{seq.orden1?.modalidad_label || configModalidad.label}</strong>
                      </p>
                    )}

                    {renderBloqueRecibo(1, seq.orden1, seq.orden1Aceptada)}
                  </section>

                  {/* Tarjeta 2: Orden de Pago 2 */}
                  <section
                    className={`rounded-xl border p-3.5 shadow-xs sm:p-5 ${
                      seq.orden1Aceptada
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200 bg-slate-50 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Orden de Pago 2
                      </h3>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                        {modalidadEfectiva === 'MEDICINA' ? 'Cupo Medicina (CUP)' : 'Con N° de Registro'}
                      </span>
                    </div>

                    {!seq.orden1Aceptada ? (
                      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-900">
                        Disponible una vez aceptado el recibo de la Orden 1.
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3 text-xs">
                        {renderCampoModalidad(2, modalidadEfectiva === 'MEDICINA' ? null : totalOrden2)}

                        {modalidadEfectiva !== 'MEDICINA' ? (
                          <>
                            {!seq.orden2 && (
                              <label className="block">
                                <span className="block font-medium text-slate-700">
                                  N° de Registro Universitario (opcional / asignado)
                                </span>
                                <input
                                  type="text"
                                  maxLength={30}
                                  value={numeroRegistro}
                                  onChange={(e) => setNumeroRegistro(e.target.value)}
                                  placeholder="Ej. 226012345"
                                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                                />
                              </label>
                            )}

                            <div className="w-full overflow-x-auto rounded-md border border-slate-200">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 text-slate-600">
                                  <tr>
                                    <th className="px-3 py-1.5">Concepto ({configModalidad.label})</th>
                                    <th className="px-3 py-1.5 text-right">Bs.</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                  {itemsOrden2.map((item) => (
                                    <tr key={item.id_concepto || item.nombre}>
                                      <td className="px-3 py-1.5 text-slate-700">{item.nombre}</td>
                                      <td className="px-3 py-1.5 text-right font-medium text-slate-800">
                                        {formatearMonto(item.monto)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot className="bg-slate-50 font-bold text-slate-900">
                                  <tr>
                                    <td className="px-3 py-2">Total Orden 2 ({configModalidad.label})</td>
                                    <td className="px-3 py-2 text-right">{formatearMonto(totalOrden2)} Bs.</td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </>
                        ) : (
                          !seq.orden2 && (
                            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                              <label className="flex items-center gap-2 font-medium text-slate-800">
                                <input
                                  type="checkbox"
                                  checked={aprobadoCupoMedicina}
                                  onChange={(e) => setAprobadoCupoMedicina(e.target.checked)}
                                  className="h-4 w-4 rounded border-slate-300"
                                />
                                Aprobado por cupo / mejor nota en el CUP
                              </label>
                              <label className="block">
                                <span className="block font-medium text-slate-700">Monto variable (Bs.) *</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  disabled={!aprobadoCupoMedicina}
                                  value={montoVariableMedicina}
                                  onChange={(e) => setMontoVariableMedicina(e.target.value)}
                                  placeholder="Ej. 310.00"
                                  className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-100"
                                />
                              </label>
                              <label className="block">
                                <span className="block font-medium text-slate-700">Detalle del cobro</span>
                                <input
                                  type="text"
                                  maxLength={100}
                                  disabled={!aprobadoCupoMedicina}
                                  value={descripcionOrden2}
                                  onChange={(e) => setDescripcionOrden2(e.target.value)}
                                  className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs disabled:bg-slate-100"
                                />
                              </label>
                            </div>
                          )
                        )}

                        {puedeGenerarOrden && !seq.orden2 && !seq.orden2Aceptada && !expedienteCerrado && (
                          <button
                            type="button"
                            disabled={emitiendoEtapa === 2 || (modalidadEfectiva === 'MEDICINA' && !aprobadoCupoMedicina)}
                            onClick={() => emitirOrdenSecuencial(2)}
                            className="w-full min-h-10 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {emitiendoEtapa === 2 ? 'Emitiendo Orden 2…' : 'Emitir Orden de Pago 2'}
                          </button>
                        )}
                      </div>
                    )}

                    {renderBloqueRecibo(2, seq.orden2, seq.orden2Aceptada)}
                  </section>
                </div>
              </div>
            );
          })()}
        </section>

        {puedeRegistrarRecibo && (
          <section className="rounded-xl bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-800">Confirmar Pago en Caja</h2>
            <p className="mt-1 text-xs text-slate-500">
              El monto y los conceptos ya quedaron definidos en la orden de pago; no es necesario volver a digitar el importe.
            </p>
            <form onSubmit={handleConfirmarPagoDirecto} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
              <label className="text-sm">
                <span className="block text-slate-600">Orden de pago pendiente</span>
                <select
                  value={idOrdenRecibo}
                  onChange={(evento) => seleccionarOrden(evento.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Seleccione una orden pendiente</option>
                  {ordenesPendientes.map((orden) => (
                    <option key={orden.id_orden_pago} value={orden.id_orden_pago}>
                      {orden.numero_orden} · Bs. {formatearMonto(orden.monto_total)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="text-sm">
                <span className="block text-slate-600">Monto fijado en la orden</span>
                <div className="mt-1 flex min-h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800">
                  {ordenSeleccionadaDirecta
                    ? `Bs. ${formatearMonto(ordenSeleccionadaDirecta.monto_total)}`
                    : 'Seleccione una orden'}
                </div>
              </div>

              <label className="text-sm">
                <span className="block text-slate-600">N° de Recibo de Caja (opcional)</span>
                <input
                  type="text"
                  maxLength={30}
                  value={numeroReciboDirecto}
                  onChange={(evento) => setNumeroReciboDirecto(evento.target.value)}
                  placeholder="Ej. REC-1020 (opcional)"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={registrando || !idOrdenRecibo}
                className="w-full min-h-11 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:col-span-3 sm:w-auto sm:justify-self-start"
              >
                {registrando ? 'Confirmando pago…' : 'Confirmar Pago / Recibo Aceptado'}
              </button>
            </form>
          </section>
        )}

        <div className="rounded-xl bg-white shadow-sm">
          <div className="border-b border-slate-200 p-4">
            <label className="block max-w-sm text-sm font-medium text-slate-700">
              Buscar una orden
              <input
                type="search"
                value={filtroOrden}
                onChange={(evento) => setFiltroOrden(evento.target.value)}
                placeholder="Número de orden"
                className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="space-y-3 p-4 md:hidden">
            {cargandoOrdenes ? (
              <p className="py-6 text-center text-sm text-slate-500">Cargando órdenes…</p>
            ) : ordenesVisibles.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {filtroOrden ? 'No se encontró esa orden de pago.' : 'No hay órdenes de pago registradas.'}
              </p>
            ) : (
              ordenesVisibles.map((orden) => (
                <article
                  key={orden.id_orden_pago}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
                    <div className="min-w-0">
                      <span translate="no" className="notranslate font-mono text-xs font-bold text-slate-900">
                        {orden.numero_orden}
                      </span>
                      {orden.etapa_orden && (
                        <span className="ml-2 inline-flex rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                          Orden {orden.etapa_orden}
                        </span>
                      )}
                      {orden.modalidad_label && (
                        <span className="mt-0.5 block break-words text-[11px] text-slate-500">
                          {orden.modalidad_label}
                          {orden.numero_registro ? ` · Reg. ${orden.numero_registro}` : ''}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
                      {orden.estado}
                    </span>
                  </div>

                  <dl className="mt-2.5 space-y-1.5 text-xs">
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Expediente</dt>
                        <dd translate="no" className="notranslate font-mono text-slate-800">
                          {orden.expediente?.codigo_expediente ?? '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Total</dt>
                        <dd className="font-bold text-slate-900">Bs. {formatearMonto(orden.monto_total)}</dd>
                      </div>
                    </div>
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-slate-500">Conceptos</dt>
                      <dd className="break-words text-slate-700">
                        {(orden.conceptos ?? [])
                          .map((concepto) => concepto.nombre)
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </dd>
                    </div>
                    {orden.motivo_anulacion && (
                      <p className="break-words text-rose-600">Anulación: {orden.motivo_anulacion}</p>
                    )}
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Recibo</dt>
                        <dd className="text-slate-700">
                          <span translate="no" className="notranslate font-mono">
                            {orden.recibo?.numero_recibo ?? '—'}
                          </span>
                          {orden.recibo && (
                            <span className="ml-1.5 text-slate-500">
                              ({formatearMonto(orden.recibo.monto)} Bs)
                            </span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold uppercase tracking-wide text-slate-500">Estado recibo</dt>
                        <dd className="mt-0.5">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${classEstadoRecibo(
                              orden.recibo?.estado ?? 'SIN_RECIBO'
                            )}`}
                          >
                            {orden.recibo?.estado ?? 'SIN RECIBO'}
                          </span>
                        </dd>
                      </div>
                    </div>
                    {orden.recibo?.motivo_observacion && (
                      <p className="break-words text-rose-600">
                        Obs.: {orden.recibo.motivo_observacion}
                      </p>
                    )}
                  </dl>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                    {orden.estado === 'PAGADA' ? (
                      <>
                        <span className="col-span-2 rounded-md bg-emerald-100 px-2.5 py-1.5 text-center text-xs font-semibold text-emerald-800">
                          ✓ PAGADA — BLOQUEADA
                        </span>
                        {puedeDescargarPdfOrden && (
                          <>
                            <button
                              type="button"
                              onClick={() => imprimirOrdenPdf(orden)}
                              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-2 text-xs font-semibold text-white hover:bg-slate-900"
                            >
                              <IconoImpresora />
                              Imprimir
                            </button>
                            <button
                              type="button"
                              onClick={() => descargarOrdenPdf(orden)}
                              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md bg-emerald-700 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              <IconoDescarga />
                              Descargar PDF
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setOrdenParaImprimir(orden)}
                          className="col-span-2 min-h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Vista previa
                        </button>
                        {puedeDescargarPdfOrden && (
                          <>
                            <button
                              type="button"
                              onClick={() => imprimirOrdenPdf(orden)}
                              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-2 text-xs font-medium text-white hover:bg-slate-900"
                            >
                              <IconoImpresora />
                              Imprimir
                            </button>
                            <button
                              type="button"
                              onClick={() => descargarOrdenPdf(orden)}
                              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <IconoDescarga />
                              Descargar PDF
                            </button>
                          </>
                        )}
                        {puedeAnular &&
                          orden.estado === 'PENDIENTE' &&
                          orden.recibo?.estado !== 'VALIDADO' && (
                            <button
                              type="button"
                              disabled={procesandoAccion === orden.id_orden_pago}
                              onClick={() => abrirAnular(orden)}
                              className="min-h-10 w-full rounded-md bg-rose-600 px-2.5 py-2 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              Anular
                            </button>
                          )}
                        {puedeObservar &&
                          orden.recibo &&
                          orden.recibo.estado !== 'OBSERVADO' &&
                          orden.recibo.estado !== 'VALIDADO' && (
                            <button
                              type="button"
                              disabled={procesandoAccion === orden.recibo.id_recibo}
                              onClick={() => abrirObservar(orden.recibo)}
                              className="min-h-10 w-full rounded-md bg-amber-600 px-2.5 py-2 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
                            >
                              Observar
                            </button>
                          )}
                        {puedeCorregir && orden.recibo && orden.recibo.estado !== 'VALIDADO' && (
                          <button
                            type="button"
                            disabled={procesandoAccion === orden.recibo.id_recibo}
                            onClick={() => abrirCorregir(orden.recibo)}
                            className="min-h-10 w-full rounded-md bg-slate-600 px-2.5 py-2 text-xs font-medium text-white hover:bg-slate-500 disabled:opacity-50"
                          >
                            Corregir
                          </button>
                        )}
                        {puedeValidar &&
                          orden.recibo &&
                          orden.recibo.estado !== 'VALIDADO' &&
                          orden.estado !== 'ANULADA' &&
                          (orden.recibo.id_usuario_registra &&
                          user?.id_usuario &&
                          orden.recibo.id_usuario_registra === user.id_usuario ? (
                            <span className="col-span-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-center text-xs font-medium text-amber-800">
                              Registrado por ti — debe validar otro usuario
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={validando === orden.recibo.id_recibo}
                              onClick={() => handleValidarRecibo(orden.recibo.id_recibo)}
                              className="col-span-2 min-h-10 w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {validando === orden.recibo.id_recibo ? 'Validando…' : 'Validar Recibo'}
                            </button>
                          ))}
                      </>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>

          <div className="hidden w-full overflow-x-auto rounded-xl md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Orden</th>
                  <th className="whitespace-nowrap px-4 py-3">Expediente</th>
                  <th className="px-4 py-3">Conceptos</th>
                  <th className="whitespace-nowrap px-4 py-3">Total</th>
                  <th className="whitespace-nowrap px-4 py-3">Estado orden</th>
                  <th className="whitespace-nowrap px-4 py-3">Recibo</th>
                  <th className="whitespace-nowrap px-4 py-3">Estado recibo</th>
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

                {!cargandoOrdenes && ordenesVisibles.length === 0 && (
                  <tr>
                    <td colSpan="8" className="px-4 py-6 text-center text-slate-500">
                      {filtroOrden ? 'No se encontró esa orden de pago.' : 'No hay órdenes de pago registradas.'}
                    </td>
                  </tr>
                )}

                {!cargandoOrdenes &&
                  ordenesVisibles.map((orden) => (
                    <tr key={orden.id_orden_pago} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                        <span translate="no" className="notranslate">{orden.numero_orden}</span>
                        {orden.etapa_orden && (
                          <span className="ml-2 inline-flex rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                            Orden {orden.etapa_orden}
                          </span>
                        )}
                        {orden.modalidad_label && (
                          <span className="mt-1 block text-[11px] font-normal text-slate-500">
                            {orden.modalidad_label}
                            {orden.numero_registro ? ` · Reg. ${orden.numero_registro}` : ''}
                          </span>
                        )}
                      </td>
                      <td translate="no" className="notranslate whitespace-nowrap px-4 py-3 text-slate-600">
                        {orden.expediente?.codigo_expediente ?? '—'}
                      </td>
                      <td className="max-w-xs break-words px-4 py-3 text-slate-600">
                        {(orden.conceptos ?? [])
                          .map((concepto) => concepto.nombre)
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">{formatearMonto(orden.monto_total)}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                          {orden.estado}
                        </span>
                        {orden.motivo_anulacion && (
                          <span className="mt-1 block break-words text-xs text-rose-600">
                            {orden.motivo_anulacion}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        <span translate="no" className="notranslate">{orden.recibo?.numero_recibo ?? '—'}</span>
                        {orden.recibo && (
                          <span className="block text-xs text-slate-500">
                            {formatearMonto(orden.recibo.monto)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium ${classEstadoRecibo(
                            orden.recibo?.estado ?? 'SIN_RECIBO'
                          )}`}
                        >
                          {orden.recibo?.estado ?? 'SIN RECIBO'}
                        </span>
                        {orden.recibo?.motivo_observacion && (
                          <span className="mt-1 block break-words text-xs text-rose-600">
                            {orden.recibo.motivo_observacion}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {orden.estado === 'PAGADA' ? (
                            <>
                              <span className="whitespace-nowrap rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                ✓ PAGADA — BLOQUEADA
                              </span>
                              {puedeDescargarPdfOrden && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => imprimirOrdenPdf(orden)}
                                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
                                  >
                                    <IconoImpresora />
                                    Imprimir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => descargarOrdenPdf(orden)}
                                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                                  >
                                    <IconoDescarga />
                                    Descargar PDF
                                  </button>
                                </>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setOrdenParaImprimir(orden)}
                                className="min-h-9 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Vista previa
                              </button>
                              {puedeDescargarPdfOrden && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => imprimirOrdenPdf(orden)}
                                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900"
                                  >
                                    <IconoImpresora />
                                    Imprimir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => descargarOrdenPdf(orden)}
                                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                  >
                                    <IconoDescarga />
                                    Descargar PDF
                                  </button>
                                </>
                              )}
                              {puedeAnular &&
                                orden.estado === 'PENDIENTE' &&
                                orden.recibo?.estado !== 'VALIDADO' && (
                                  <button
                                    type="button"
                                    disabled={procesandoAccion === orden.id_orden_pago}
                                    onClick={() => abrirAnular(orden)}
                                    className="min-h-9 whitespace-nowrap rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                                  >
                                    Anular
                                  </button>
                                )}
                              {puedeObservar &&
                                orden.recibo &&
                                orden.recibo.estado !== 'OBSERVADO' &&
                                orden.recibo.estado !== 'VALIDADO' && (
                                  <button
                                    type="button"
                                    disabled={procesandoAccion === orden.recibo.id_recibo}
                                    onClick={() => abrirObservar(orden.recibo)}
                                    className="min-h-9 whitespace-nowrap rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
                                  >
                                    Observar
                                  </button>
                                )}
                              {puedeCorregir && orden.recibo && orden.recibo.estado !== 'VALIDADO' && (
                                <button
                                  type="button"
                                  disabled={procesandoAccion === orden.recibo.id_recibo}
                                  onClick={() => abrirCorregir(orden.recibo)}
                                  className="min-h-9 whitespace-nowrap rounded-md bg-slate-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-500 disabled:opacity-50"
                                >
                                  Corregir
                                </button>
                              )}
                              {puedeValidar &&
                                orden.recibo &&
                                orden.recibo.estado !== 'VALIDADO' &&
                                orden.estado !== 'ANULADA' &&
                                (orden.recibo.id_usuario_registra &&
                                user?.id_usuario &&
                                orden.recibo.id_usuario_registra === user.id_usuario ? (
                                  <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                                    Registrado por ti — debe validar otro usuario
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={validando === orden.recibo.id_recibo}
                                    onClick={() => handleValidarRecibo(orden.recibo.id_recibo)}
                                    className="min-h-9 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                  >
                                    {validando === orden.recibo.id_recibo
                                      ? 'Validando…'
                                      : 'Validar Recibo'}
                                  </button>
                                ))}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
            </>
          )}
        </div>
      </main>

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-xl font-bold text-slate-800">Generar Orden de Pago</h2>
            <p className="mt-1 text-sm text-slate-600">
              Expediente: <span translate="no" className="notranslate">{expediente?.codigo_expediente ?? '—'}</span>
            </p>

            {errorModal && (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorModal}
              </div>
            )}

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
                      onChange={() => {
                        setErrorModal('');
                        toggleConcepto(concepto.id_concepto);
                      }}
                      className="shrink-0"
                    />
                    <span className="min-w-0 break-words">
                      <span>{concepto.nombre}</span>{' '}
                      <span className="text-xs text-slate-500">
                        {etiquetaContextoConcepto(concepto)}
                      </span>
                    </span>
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
                onClick={() => {
                  setErrorModal('');
                  setModalAbierto(false);
                }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-xl font-bold text-slate-800">Anular Orden de Pago</h2>
            <p className="mt-1 text-sm text-slate-600">
              Orden <span translate="no" className="notranslate">{modalAnular.orden?.numero_orden ?? '—'}</span>
            </p>
            {errorModal && (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorModal}
              </div>
            )}
            <label className="mt-4 block text-sm">
              <span className="block text-slate-600">Motivo de la anulación</span>
              <textarea
                rows={4}
                value={modalAnular.motivo}
                onChange={(evento) => {
                  setErrorModal('');
                  setModalAnular((actual) => ({ ...actual, motivo: evento.target.value }));
                }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-xl font-bold text-slate-800">Observar Recibo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Recibo <span translate="no" className="notranslate">{modalObservar.recibo?.numero_recibo ?? '—'}</span>
            </p>
            {errorModal && (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorModal}
              </div>
            )}
            <label className="mt-4 block text-sm">
              <span className="block text-slate-600">Motivo de la observación</span>
              <textarea
                rows={4}
                value={modalObservar.motivo}
                onChange={(evento) => {
                  setErrorModal('');
                  setModalObservar((actual) => ({ ...actual, motivo: evento.target.value }));
                }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-xl font-bold text-slate-800">Corregir Recibo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Recibo <span translate="no" className="notranslate">{modalCorregir.recibo?.numero_recibo ?? '—'}</span>
            </p>
            {errorModal && (
              <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorModal}
              </div>
            )}
            <div className="mt-4 space-y-4">
              <label className="block text-sm">
                <span className="block text-slate-600">Nro. de recibo</span>
                <input
                  type="text"
                  value={modalCorregir.numero_recibo}
                  onChange={(evento) => {
                    setErrorModal('');
                    setModalCorregir((actual) => ({ ...actual, numero_recibo: evento.target.value }));
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="block text-slate-600">Monto</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={modalCorregir.monto}
                  onChange={(evento) => {
                    setErrorModal('');
                    setModalCorregir((actual) => ({ ...actual, monto: evento.target.value }));
                  }}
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

      {vistaPreviaPdf.abierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa de Orden de Pago"
          onClick={cerrarVistaPreviaPdf}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className="flex h-[90vh] w-[96vw] max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-800 sm:text-lg">
                  Vista previa de Orden de Pago{' '}
                  <span translate="no" className="notranslate text-blue-700">
                    {vistaPreviaPdf.orden?.numero_orden ?? ''}
                  </span>
                </h2>
                <p className="truncate text-xs text-slate-600">
                  {vistaPreviaPdf.orden?.etapa_orden
                    ? `Orden ${vistaPreviaPdf.orden.etapa_orden}`
                    : 'Documento oficial FICH-UAGRM'}
                  {vistaPreviaPdf.orden?.expediente?.postulante
                    ? ` · ${vistaPreviaPdf.orden.expediente.postulante.nombres} ${vistaPreviaPdf.orden.expediente.postulante.apellidos}`
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={vistaPreviaPdf.cargando || !vistaPreviaPdf.url}
                  onClick={ejecutarImpresionIframe}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50 sm:text-sm"
                >
                  <IconoImpresora className="h-4 w-4 shrink-0" />
                  Imprimir
                </button>
                <button
                  type="button"
                  disabled={!vistaPreviaPdf.orden}
                  onClick={() => vistaPreviaPdf.orden && descargarOrdenPdf(vistaPreviaPdf.orden)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 sm:text-sm"
                >
                  <IconoDescarga className="h-4 w-4 shrink-0" />
                  Descargar PDF
                </button>
                <button
                  type="button"
                  onClick={cerrarVistaPreviaPdf}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:text-sm"
                >
                  Cerrar
                </button>
              </div>
            </div>

            {vistaPreviaPdf.avisoImpresion && (
              <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 sm:px-6">
                {vistaPreviaPdf.avisoImpresion}
              </div>
            )}

            <div className="relative flex-1 bg-slate-100">
              {vistaPreviaPdf.cargando && (
                <div className="flex h-full items-center justify-center p-6 text-sm font-medium text-slate-600">
                  Cargando vista previa del PDF…
                </div>
              )}

              {!vistaPreviaPdf.cargando && vistaPreviaPdf.error && (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                  <div role="alert" className="max-w-md rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {vistaPreviaPdf.error}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => vistaPreviaPdf.orden && imprimirOrdenPdf(vistaPreviaPdf.orden)}
                      className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
                    >
                      Reintentar
                    </button>
                    <button
                      type="button"
                      onClick={cerrarVistaPreviaPdf}
                      className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              )}

              {!vistaPreviaPdf.cargando && !vistaPreviaPdf.error && vistaPreviaPdf.url && (
                <iframe
                  ref={iframePdfRef}
                  title={`Orden de pago ${vistaPreviaPdf.orden?.numero_orden ?? ''}`}
                  src={vistaPreviaPdf.url}
                  className="h-full w-full border-0 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
