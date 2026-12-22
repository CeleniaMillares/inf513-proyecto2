import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  consultarEstado,
  consultarEstadoPorCodigo,
  corregirObservacionPublica,
  simularPagoPublico,
  urlComprobantePublico,
} from '../../services/preregistroService';
import SelectorArchivoDoble from '../../components/formularios/SelectorArchivoDoble';
import { prepararArchivoSubida } from '../../utils/archivoSubida';

const TAMANO_MAXIMO_CORRECCION = 2 * 1024 * 1024;

function extraerError(err, porDefecto) {
  const data = err?.response?.data;
  if (data?.errors && typeof data.errors === 'object') {
    const lista = Object.values(data.errors).flat().filter(Boolean);
    if (lista.length > 0) return lista.join(' ');
  }
  return data?.mensaje || porDefecto;
}

function ListaDocumentos({ titulo, documentos }) {
  return (
    <div className="mt-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</p>
      {documentos.length === 0 ? (
        <p className="text-xs text-slate-400">Ninguno.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {documentos.map((documento, indice) => (
            <li key={`${titulo}-${documento.nombre}-${indice}`} className="text-xs text-slate-600">
              {documento.nombre}
              {documento.fecha_validacion && (
                <span className="block text-slate-500">Aprobado: {documento.fecha_validacion}</span>
              )}
              {documento.observacion && (
                <span className="block text-red-600">Motivo: {documento.observacion}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const AVISO_SIMULACION =
  'Simulación académica: esta transacción es ficticia y no tiene valor financiero real.';

function construirEtapasHorizontales(resultado) {
  const expediente = resultado?.expediente ?? {};
  const docsValidados = resultado?.documentos?.validados ?? [];
  const docsObservados = resultado?.documentos?.observados ?? [];
  const docsPendientes = resultado?.documentos?.pendientes ?? [];
  const docsDetalle = resultado?.documentos?.detalle ?? [];
  const ordenes = resultado?.pagos?.ordenes ?? [];
  const estadoFormulario = resultado?.formulario?.estado ?? 'PENDIENTE';
  const timelineBackend = resultado?.timeline ?? [];

  const observadoPorCarpetaFisica = docsObservados.some(
    (doc) =>
      doc.recibido_fisico === false ||
      doc.presentado_fisico === false ||
      /carpeta f[ií]sica|ventanilla/i.test(doc.observacion ?? '')
  );
  const algunFisicoRecibido = docsDetalle.some((doc) =>
    Boolean(doc.recibido_fisico || doc.presentado_fisico)
  );
  const pasoArchivo = timelineBackend.find((p) => p.clave === 'archivo');
  const tieneArchivo = Boolean(pasoArchivo?.completado);

  const pagosCompletados = Boolean(
    resultado?.pagos?.ambos_validados ||
      resultado?.pagos?.validado ||
      expediente.estado === 'LISTO_REGISTRO'
  );

  const revisionCompletada =
    (estadoFormulario === 'APROBADO' &&
      docsObservados.length === 0 &&
      docsPendientes.length === 0 &&
      docsValidados.length > 0) ||
    expediente.estado === 'APROBADO' ||
    expediente.estado === 'LISTO_REGISTRO' ||
    pagosCompletados;

  const cerrado = expediente.estado === 'LISTO_REGISTRO';

  // 1. Pre-Registro
  const estadoPreRegistro = 'completada';

  // 2. Entrega de Carpeta
  let estadoEntrega = 'actual';
  if (observadoPorCarpetaFisica && !cerrado) {
    estadoEntrega = 'observada';
  } else if (
    algunFisicoRecibido ||
    expediente.origen === 'VENTANILLA' ||
    revisionCompletada ||
    ordenes.length > 0 ||
    tieneArchivo ||
    cerrado
  ) {
    estadoEntrega = 'completada';
  }

  // 3. Revisión de Documentos
  const revisionObservada =
    (estadoFormulario === 'OBSERVADO' ||
      (docsObservados.length > 0 && !observadoPorCarpetaFisica)) &&
    !cerrado;

  let estadoRevision = 'pendiente';
  if (revisionObservada) {
    estadoRevision = 'observada';
  } else if (revisionCompletada && estadoEntrega === 'completada') {
    estadoRevision = 'completada';
  } else if (estadoEntrega === 'completada') {
    estadoRevision = 'actual';
  }

  // 4. Órdenes y Pagos
  const reciboObservado =
    ordenes.some((o) => o.recibo?.estado === 'OBSERVADO') && !pagosCompletados;

  let estadoPagos = 'pendiente';
  if (reciboObservado) {
    estadoPagos = 'observada';
  } else if (pagosCompletados) {
    estadoPagos = 'completada';
  } else if (estadoRevision === 'completada' || ordenes.length > 0) {
    estadoPagos = 'actual';
  }

  // 5. Registrado en la U
  let estadoRegistrado = 'pendiente';
  if (cerrado) {
    estadoRegistrado = 'completada';
  } else if (estadoPagos === 'completada') {
    estadoRegistrado = 'actual';
  }

  const codigoPre = expediente.codigo_preregistro || expediente.codigo_expediente || '';
  const orden2 = ordenes.find((o) => Number(o.etapa_orden) === 2) ?? null;

  return [
    {
      numero: 1,
      clave: 'pre_registro',
      titulo: 'Pre-Registro',
      estado: estadoPreRegistro,
      subtitulo: codigoPre ? (
        <>
          Formulario web completado (
          <span translate="no" className="notranslate font-mono font-semibold text-slate-700">
            {codigoPre}
          </span>
          )
        </>
      ) : (
        'Formulario web completado'
      ),
    },
    {
      numero: 2,
      clave: 'entrega_carpeta',
      titulo: 'Entrega de Carpeta',
      estado: estadoEntrega,
      subtitulo: 'Recepción física en ventanilla',
    },
    {
      numero: 3,
      clave: 'revision_documentos',
      titulo: 'Revisión de Documentos',
      estado: estadoRevision,
      subtitulo: 'Verificación de ficha y papeles',
    },
    {
      numero: 4,
      clave: 'ordenes_pagos',
      titulo: 'Órdenes y Pagos',
      estado: estadoPagos,
      subtitulo: orden2?.numero_registro ? (
        <>
          Orden 1 y Orden 2 (Reg.{' '}
          <span translate="no" className="notranslate font-mono font-semibold text-slate-700">
            {orden2.numero_registro}
          </span>
          )
        </>
      ) : (
        'Orden 1 de matrícula/CUP y Orden 2 con N° de Registro'
      ),
    },
    {
      numero: 5,
      clave: 'registrado_u',
      titulo: 'Registrado en la U',
      estado: estadoRegistrado,
      subtitulo: 'Matrícula y aranceles confirmados',
    },
  ];
}

function colorBarraEntreEtapas(estadoIzq, estadoDer) {
  if (estadoIzq === 'completada') {
    if (estadoDer === 'observada') return 'bg-amber-400';
    if (estadoDer === 'completada' || estadoDer === 'actual') return 'bg-emerald-500';
  }
  return 'bg-slate-200';
}

function estiloEtapaTimeline(estado) {
  if (estado === 'completada') {
    return {
      claseCirculo: 'bg-emerald-500 text-white shadow-sm',
      contenidoCirculo: '✓',
      etiquetaEstado: 'Completada',
      claseEtiqueta: 'bg-emerald-100 text-emerald-800',
    };
  }
  if (estado === 'actual') {
    return {
      claseCirculo: 'bg-blue-600 text-white ring-4 ring-blue-100 shadow-sm',
      contenidoCirculo: null,
      etiquetaEstado: 'En curso',
      claseEtiqueta: 'bg-blue-100 text-blue-800',
    };
  }
  if (estado === 'observada') {
    return {
      claseCirculo: 'bg-amber-500 text-white ring-4 ring-rose-200 shadow-sm',
      contenidoCirculo: '!',
      etiquetaEstado: 'Observado',
      claseEtiqueta: 'bg-rose-100 text-rose-800',
    };
  }
  return {
    claseCirculo: 'border-2 border-slate-300 bg-white text-slate-400',
    contenidoCirculo: null,
    etiquetaEstado: 'Pendiente',
    claseEtiqueta: 'bg-slate-100 text-slate-600',
  };
}

function LineaTiempoHorizontal({ etapas }) {
  return (
    <div className="mt-3">
      <ol className="space-y-3 border-l-2 border-slate-200 pl-5 md:hidden">
        {etapas.map((etapa) => {
          const estilo = estiloEtapaTimeline(etapa.estado);
          return (
            <li key={`movil-${etapa.clave}`} className="relative rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <span
                className={`absolute -left-[33px] top-3 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${estilo.claseCirculo}`}
              >
                {estilo.contenidoCirculo ?? etapa.numero}
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800">{etapa.titulo}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${estilo.claseEtiqueta}`}
                >
                  {estilo.etiquetaEstado}
                </span>
              </div>
              <p className="mt-1 text-xs leading-snug text-slate-500">{etapa.subtitulo}</p>
            </li>
          );
        })}
      </ol>

      <div className="hidden w-full overflow-x-auto pb-2 md:block">
        <ol className="flex min-w-[620px] items-start justify-between pt-2">
          {etapas.map((etapa, indice) => {
            const anterior = indice > 0 ? etapas[indice - 1] : null;
            const siguiente = indice < etapas.length - 1 ? etapas[indice + 1] : null;
            const estilo = estiloEtapaTimeline(etapa.estado);

            return (
              <li
                key={etapa.clave}
                className="relative flex flex-1 flex-col items-center px-2 text-center"
              >
                {anterior && (
                  <div
                    aria-hidden="true"
                    className={`absolute left-0 right-1/2 top-5 z-0 h-1 -translate-y-1/2 ${colorBarraEntreEtapas(
                      anterior.estado,
                      etapa.estado
                    )}`}
                  />
                )}
                {siguiente && (
                  <div
                    aria-hidden="true"
                    className={`absolute left-1/2 right-0 top-5 z-0 h-1 -translate-y-1/2 ${colorBarraEntreEtapas(
                      etapa.estado,
                      siguiente.estado
                    )}`}
                  />
                )}

                <div
                  className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition-colors ${estilo.claseCirculo}`}
                >
                  {estilo.contenidoCirculo ?? etapa.numero}
                </div>

                <span
                  className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${estilo.claseEtiqueta}`}
                >
                  {estilo.etiquetaEstado}
                </span>

                <p className="mt-1.5 text-xs font-bold text-slate-800">{etapa.titulo}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{etapa.subtitulo}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function PanelPagosPostulante({ resultado, onSolicitarSimulacion, simulandoOrden }) {
  const ordenes = resultado?.pagos?.ordenes ?? [];
  const hayOrdenesPendientes = ordenes.some(
    (orden) => orden.estado === 'PENDIENTE' && (orden.permite_simular ?? !orden.recibo)
  );
  const orden1Aceptada = Boolean(resultado?.pagos?.orden1_aceptada);
  const orden2Aceptada = Boolean(resultado?.pagos?.orden2_aceptada);
  const mensajeSecuencialPagos = resultado?.pagos?.mensaje_postulante || '';

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
      <h3 className="text-sm font-semibold text-slate-800">Órdenes de Pago y Recibos</h3>

      {mensajeSecuencialPagos && (
        <div
          className={`rounded-md border p-2.5 text-xs font-medium ${
            orden2Aceptada
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : orden1Aceptada
                ? 'border-blue-200 bg-blue-50 text-blue-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {mensajeSecuencialPagos}
        </div>
      )}

      {hayOrdenesPendientes && (
        <div
          role="note"
          className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900"
        >
          <strong>Aviso importante:</strong> {AVISO_SIMULACION}
        </div>
      )}

      {ordenes.length === 0 ? (
        <p className="text-xs text-slate-500">
          Aún no se han emitido órdenes de pago para tu expediente.
        </p>
      ) : (
        <ul className="space-y-2">
          {ordenes.map((orden) => {
            const puedeSimular =
              orden.estado === 'PENDIENTE' && (orden.permite_simular ?? !orden.recibo);
            const procesando =
              simulandoOrden === (orden.id_orden_pago || orden.numero_orden);

            return (
              <li
                key={orden.numero_orden}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-700"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-800">
                    {orden.etapa_orden && (
                      <span className="mr-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                        Orden {orden.etapa_orden}
                      </span>
                    )}
                    <span translate="no" className="notranslate">
                      {orden.numero_orden}
                    </span>{' '}
                    · {orden.monto_total} Bs ·{' '}
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {orden.estado}
                    </span>
                  </p>
                  {orden.numero_registro && (
                    <p className="text-[11px] text-slate-600">
                      N° de Registro:{' '}
                      <span translate="no" className="notranslate font-mono font-semibold">
                        {orden.numero_registro}
                      </span>
                    </p>
                  )}
                  <p className="text-slate-600">
                    {orden.recibo ? (
                      <>
                        Recibo{' '}
                        <span translate="no" className="notranslate">
                          {orden.recibo.numero_recibo}
                        </span>{' '}
                        ({orden.recibo.estado})
                      </>
                    ) : (
                      'Sin recibo registrado'
                    )}
                  </p>
                  {orden.recibo?.estado === 'OBSERVADO' && orden.recibo?.motivo_observacion && (
                    <p className="font-medium text-rose-700">
                      Motivo de observación: {orden.recibo.motivo_observacion}
                    </p>
                  )}
                  {orden.recibo?.es_simulado && (
                    <p className="text-[11px] font-medium text-amber-700">{AVISO_SIMULACION}</p>
                  )}
                </div>

                {puedeSimular && (
                  <button
                    type="button"
                    disabled={Boolean(simulandoOrden)}
                    onClick={() => onSolicitarSimulacion(orden)}
                    className="min-h-10 w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
                  >
                    {procesando ? 'Simulando…' : 'Simular Pago Electrónico'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function ConsultaEstado() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state: datosConsulta } = useLocation();
  const ciInicial = datosConsulta?.ci ?? searchParams.get('ci') ?? '';
  const codigoInicial = datosConsulta?.codigo ?? searchParams.get('codigo') ?? '';

  const [pestana, setPestana] = useState('detallado');
  const [ci, setCi] = useState(ciInicial);
  const [codigo, setCodigo] = useState(codigoInicial);
  const [ciPublico, setCiPublico] = useState(ciInicial);
  const [codigoPublico, setCodigoPublico] = useState(codigoInicial);
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [resultadoCodigo, setResultadoCodigo] = useState(null);
  const [ordenConfirmarSimulacion, setOrdenConfirmarSimulacion] = useState(null);
  const [simulandoOrden, setSimulandoOrden] = useState(null);
  const [errorSimulacion, setErrorSimulacion] = useState('');
  const [archivosCorreccion, setArchivosCorreccion] = useState({});
  const [aclaracionesDoc, setAclaracionesDoc] = useState({});
  const [aclaracionFicha, setAclaracionFicha] = useState('');
  const [optimizandoDoc, setOptimizandoDoc] = useState('');
  const [enviandoCorreccion, setEnviandoCorreccion] = useState('');
  const [errorCorreccion, setErrorCorreccion] = useState('');

  useEffect(() => {
    setCi(ciInicial);
    setCiPublico(ciInicial);
    setCodigo(codigoInicial);
    setCodigoPublico(codigoInicial);

    if (!ciInicial.trim() || !codigoInicial.trim()) return undefined;

    let activo = true;
    setError('');
    setCargando(true);
    consultarEstado(ciInicial.trim(), codigoInicial.trim())
      .then((data) => {
        if (activo) setResultado(data);
      })
      .catch((err) => {
        if (activo) setError(extraerError(err, 'No se pudo consultar el estado.'));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [ciInicial, codigoInicial]);

  const submit = async (evento) => {
    evento.preventDefault();
    setError('');
    setMensajeExito('');
    setResultado(null);
    setResultadoCodigo(null);

    if (!ci.trim() || !codigo.trim()) {
      setError('Ingrese obligatoriamente su C.I. y su código PRE-/EXP- para consultar.');
      return;
    }

    setCargando(true);

    try {
      const data = await consultarEstado(ci.trim(), codigo.trim());
      if (!data?.expediente) {
        setError('No se encontró ningún expediente con los datos ingresados.');
        return;
      }
      setResultado(data);
    } catch (err) {
      setError(extraerError(err, 'No se pudo consultar el estado.'));
    } finally {
      setCargando(false);
    }
  };

  const submitCodigo = async (evento) => {
    evento.preventDefault();
    setError('');
    setResultadoCodigo(null);
    setResultado(null);

    if (!ciPublico.trim() || !codigoPublico.trim()) {
      setError('Ingrese obligatoriamente su C.I. y su código PRE-/EXP- para consultar.');
      return;
    }

    setCargando(true);

    try {
      const data = await consultarEstadoPorCodigo(codigoPublico.trim(), ciPublico.trim());
      if (!data?.codigo) {
        setError('No se encontró ningún trámite con los datos ingresados.');
        return;
      }
      setResultadoCodigo(data);
    } catch (err) {
      setError(extraerError(err, 'No se pudo consultar el estado.'));
    } finally {
      setCargando(false);
    }
  };

  const consultarOtro = () => {
    setResultado(null);
    setResultadoCodigo(null);
    setCi('');
    setCodigo('');
    setCiPublico('');
    setCodigoPublico('');
    setError('');
    setMensajeExito('');
    setErrorCorreccion('');
    setErrorSimulacion('');
    setOrdenConfirmarSimulacion(null);
    setSearchParams({}, { replace: true });
    navigate('/consulta', { replace: true, state: null });
  };

  const abrirConfirmacionSimulacion = (orden) => {
    setErrorSimulacion('');
    setMensajeExito('');
    setOrdenConfirmarSimulacion(orden);
  };

  const cerrarConfirmacionSimulacion = () => {
    if (simulandoOrden) return;
    setErrorSimulacion('');
    setOrdenConfirmarSimulacion(null);
  };

  const confirmarSimulacionPago = async () => {
    if (!ordenConfirmarSimulacion) return;

    const claveOrden =
      ordenConfirmarSimulacion.id_orden_pago || ordenConfirmarSimulacion.numero_orden;
    setSimulandoOrden(claveOrden);
    setErrorSimulacion('');
    setError('');
    setMensajeExito('');

    try {
      const respuesta = await simularPagoPublico({
        ci: ci.trim(),
        codigo: codigo.trim(),
        id_orden_pago: ordenConfirmarSimulacion.id_orden_pago,
        numero_orden: ordenConfirmarSimulacion.numero_orden,
      });

      const dataActualizada = await consultarEstado(ci.trim(), codigo.trim());
      setResultado(dataActualizada);
      setOrdenConfirmarSimulacion(null);
      setMensajeExito(
        respuesta?.mensaje ??
          'Simulación de pago electrónico registrada correctamente (sin valor financiero real).'
      );
    } catch (err) {
      setErrorSimulacion(extraerError(err, 'No se pudo completar la simulación del pago.'));
    } finally {
      setSimulandoOrden(null);
    }
  };

  const seleccionarArchivoCorreccion = async (idDocumento, archivo) => {
    setErrorCorreccion('');
    setMensajeExito('');
    if (!archivo) {
      setArchivosCorreccion((actual) => ({ ...actual, [idDocumento]: null }));
      return;
    }

    setOptimizandoDoc(idDocumento);
    try {
      const optimizado = await prepararArchivoSubida(archivo, { maxBytes: TAMANO_MAXIMO_CORRECCION });
      setArchivosCorreccion((actual) => ({ ...actual, [idDocumento]: optimizado }));
    } catch (errArchivo) {
      setArchivosCorreccion((actual) => ({ ...actual, [idDocumento]: null }));
      setErrorCorreccion(errArchivo.message || 'No se pudo preparar el archivo seleccionado.');
    } finally {
      setOptimizandoDoc('');
    }
  };

  const enviarCorreccionDocumento = async (doc) => {
    const idDoc = doc.id_documento;
    const archivo = archivosCorreccion[idDoc] ?? null;
    const aclaracion = (aclaracionesDoc[idDoc] ?? '').trim();

    if (!archivo && !aclaracion) {
      setErrorCorreccion(`Adjunte un archivo corregido o escriba una aclaración para "${doc.nombre}".`);
      return;
    }

    setErrorCorreccion('');
    setError('');
    setMensajeExito('');
    setEnviandoCorreccion(idDoc);
    try {
      const respuesta = await corregirObservacionPublica({
        ci: ci.trim(),
        codigo: codigo.trim(),
        id_documento: idDoc,
        archivo,
        aclaracion,
      });
      const dataActualizada = await consultarEstado(ci.trim(), codigo.trim());
      setResultado(dataActualizada);
      setArchivosCorreccion((actual) => ({ ...actual, [idDoc]: null }));
      setAclaracionesDoc((actual) => ({ ...actual, [idDoc]: '' }));
      setMensajeExito(respuesta?.mensaje ?? 'Corrección enviada correctamente para nueva revisión.');
    } catch (err) {
      setErrorCorreccion(extraerError(err, 'No se pudo enviar la corrección del documento.'));
    } finally {
      setEnviandoCorreccion('');
    }
  };

  const enviarAclaracionFicha = async (evento) => {
    evento.preventDefault();
    const nota = aclaracionFicha.trim();
    if (!nota) {
      setErrorCorreccion('Escriba una nota aclaratoria antes de enviar.');
      return;
    }

    setErrorCorreccion('');
    setError('');
    setMensajeExito('');
    setEnviandoCorreccion('ficha');
    try {
      const respuesta = await corregirObservacionPublica({
        ci: ci.trim(),
        codigo: codigo.trim(),
        aclaracion: nota,
      });
      const dataActualizada = await consultarEstado(ci.trim(), codigo.trim());
      setResultado(dataActualizada);
      setAclaracionFicha('');
      setMensajeExito(respuesta?.mensaje ?? 'Nota aclaratoria enviada correctamente.');
    } catch (err) {
      setErrorCorreccion(extraerError(err, 'No se pudo enviar la aclaración de la ficha.'));
    } finally {
      setEnviandoCorreccion('');
    }
  };

  const expediente = resultado?.expediente;
  const codigoParaPdf = expediente?.codigo_preregistro || expediente?.codigo_expediente || codigo.trim();
  const docsObservados = resultado?.documentos?.observados ?? [];
  const estadoFormulario = resultado?.formulario?.estado ?? 'PENDIENTE';
  const observacionFormulario = resultado?.observacion_formulario || resultado?.formulario?.observacion || '';
  const tramiteObservado = Boolean(
    expediente
    && (expediente.estado === 'OBSERVADO' || estadoFormulario === 'OBSERVADO' || docsObservados.length > 0)
  );
  const expedienteCerrado = expediente?.estado === 'LISTO_REGISTRO';
  const etapasHorizontales = resultado ? construirEtapasHorizontales(resultado) : [];
  const hayResultadoVisible = Boolean(
    (pestana === 'detallado' && resultado && expediente) ||
    (pestana === 'codigo' && resultadoCodigo)
  );

  return (
    <div className="flex-1 bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-xl bg-white p-4 shadow-lg sm:p-8">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">Consulta de Estado</h1>
            <p className="mt-1 text-sm text-slate-500">
              {hayResultadoVisible
                ? 'Resultado de la consulta de su trámite.'
                : 'Ingrese su C.I. y código de trámite para consultar el avance de su expediente.'}
            </p>
          </div>
          {hayResultadoVisible && (
            <button
              type="button"
              onClick={consultarOtro}
              className="min-h-10 shrink-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Consultar otro
            </button>
          )}
        </div>

        {!hayResultadoVisible && (
          <div className="mb-5 grid grid-cols-1 gap-2 rounded-lg bg-slate-100 p-1.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setPestana('detallado');
                setError('');
              }}
              className={`min-h-11 rounded-md px-3 py-2 text-sm font-medium transition ${
                pestana === 'detallado'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Seguimiento detallado
            </button>
            <button
              type="button"
              onClick={() => {
                setPestana('codigo');
                setError('');
              }}
              className={`min-h-11 rounded-md px-3 py-2 text-sm font-medium transition ${
                pestana === 'codigo'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Resumen y comprobante QR
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 p-3 rounded">
            {error}
          </div>
        )}

        {mensajeExito && (
          <div className="mb-4 rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {mensajeExito}
          </div>
        )}

        {!hayResultadoVisible && pestana === 'detallado' && (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">C.I. *</label>
              <input
                required
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={ci}
                onChange={(evento) => setCi(evento.target.value)}
                placeholder="Ingrese su C.I."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Código PRE- o EXP- *
              </label>
              <input
                required
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={codigo}
                onChange={(evento) => setCodigo(evento.target.value)}
                placeholder="PRE-2026-001 o EXP-2026-001"
              />
            </div>
            <button
              type="submit"
              disabled={cargando}
              className="w-full min-h-11 rounded-md bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 disabled:opacity-60 md:w-auto md:self-start"
            >
              {cargando ? 'Consultando…' : 'Consultar'}
            </button>
          </form>
        )}

        {!hayResultadoVisible && pestana === 'codigo' && (
          <form onSubmit={submitCodigo} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">C.I. *</label>
              <input
                required
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={ciPublico}
                onChange={(evento) => setCiPublico(evento.target.value)}
                placeholder="Ingrese su C.I."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Código PRE- o EXP- *
              </label>
              <input
                required
                className="w-full min-h-11 rounded-md border border-slate-300 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={codigoPublico}
                onChange={(evento) => setCodigoPublico(evento.target.value)}
                placeholder="PRE-2026-001 o EXP-2026-001"
              />
            </div>
            <button
              type="submit"
              disabled={cargando}
              className="w-full min-h-11 rounded-md bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 disabled:opacity-60 md:w-auto md:self-start"
            >
              {cargando ? 'Consultando…' : 'Consultar'}
            </button>
          </form>
        )}

        {pestana === 'codigo' && resultadoCodigo && (
          <div className="mt-6 space-y-2 border-t pt-5 text-sm break-words [overflow-wrap:anywhere]">
            <p><span className="font-medium">Código:</span> <span translate="no" className="notranslate">{resultadoCodigo.codigo}</span></p>
            <p>
              <span className="font-medium">Estado:</span>{' '}
              <span className="px-2 py-1 rounded bg-blue-100 text-blue-700">
                {resultadoCodigo.estado_label}
              </span>
            </p>

            <h2 className="pt-4 text-base font-semibold text-slate-800">Seguimiento simplificado</h2>
            <ul className="mt-2 space-y-1">
              {resultadoCodigo.timeline_simplificado.map((paso, indice) => (
                <li key={`${paso.accion}-${indice}`} className="text-xs text-slate-600">
                  {paso.accion} · {paso.fecha}
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <a
                href={urlComprobantePublico(resultadoCodigo.codigo, ciPublico.trim())}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-emerald-600 px-4 py-2.5 text-center text-white hover:bg-emerald-700 sm:w-auto"
              >
                Descargar Comprobante con QR (PDF)
              </a>
            </div>
          </div>
        )}

        {pestana === 'detallado' && resultado && expediente && (
          <div className="mt-6 space-y-2 border-t pt-5 text-sm break-words [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p><span className="font-medium">Código EXP:</span> <span translate="no" className="notranslate">{expediente.codigo_expediente ?? '—'}</span></p>
                <p><span className="font-medium">Código de pre-registro:</span> <span translate="no" className="notranslate">{expediente.codigo_preregistro ?? '—'}</span></p>
              </div>
              {codigoParaPdf && (
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                  <a
                    href={urlComprobantePublico(codigoParaPdf, ci.trim())}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700 sm:w-auto"
                  >
                    Descargar Comprobante con QR (PDF)
                  </a>
                </div>
              )}
            </div>
            <p>
              <span className="font-medium">Estado:</span>{' '}
              <span className="px-2 py-1 rounded bg-blue-100 text-blue-700">
                {expediente.estado_legible ?? expediente.estado}
              </span>
            </p>
            <p>
              <span className="font-medium">Postulante:</span> {expediente.postulante?.nombres}{' '}
              {expediente.postulante?.apellidos}
            </p>
            <p><span className="font-medium">Carrera:</span> {expediente.carrera?.nombre}</p>
            <p><span className="font-medium">Gestión:</span> {expediente.gestion?.nombre}</p>

            <section className="pt-4">
              <h2 className="text-base font-semibold text-slate-800">Seguimiento del Trámite</h2>
              <LineaTiempoHorizontal etapas={etapasHorizontales} />
            </section>

            {tramiteObservado && (
              <section
                role="alert"
                className="mt-4 space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
              >
                <div>
                  <h2 className="text-base font-bold text-rose-800">
                    Trámite Observado — Requiere Atención
                  </h2>
                  <p className="mt-1 text-xs text-amber-900">
                    Revisa las observaciones indicadas por ventanilla para completar tu trámite.
                  </p>
                </div>

                {errorCorreccion && (
                  <div className="rounded-lg border border-rose-300 bg-rose-50 p-2.5 text-xs font-medium text-rose-800">
                    {errorCorreccion}
                  </div>
                )}

                {(estadoFormulario === 'OBSERVADO' || observacionFormulario) && (
                  <div className="rounded-lg border border-amber-200 bg-white p-3.5 text-xs">
                    <p className="font-semibold text-slate-900">Observación en tu Ficha de Datos:</p>
                    <p className="mt-1 text-rose-700">{observacionFormulario || 'Revisa tus datos registrados en ventanilla.'}</p>

                    {!expedienteCerrado && estadoFormulario === 'OBSERVADO' && (
                      <form onSubmit={enviarAclaracionFicha} className="mt-3 space-y-2">
                        <label className="block font-medium text-slate-700">
                          Enviar aclaración o dato correcto
                          <textarea
                            rows={2}
                            value={aclaracionFicha}
                            onChange={(evento) => {
                              setErrorCorreccion('');
                              setAclaracionFicha(evento.target.value);
                            }}
                            placeholder="Ej. Mi número de celular correcto es 70000000"
                            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={enviandoCorreccion === 'ficha'}
                          className="min-h-10 rounded-md bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {enviandoCorreccion === 'ficha' ? 'Enviando…' : 'Enviar aclaración'}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {docsObservados.map((doc, indice) => {
                  const idDoc = doc.id_documento;
                  const faltaEnCarpetaFisica =
                    doc.recibido_fisico === false
                    || doc.presentado_fisico === false
                    || /carpeta f[ií]sica|ventanilla/i.test(doc.observacion ?? '');

                  return (
                    <div
                      key={idDoc || `${doc.nombre}-${indice}`}
                      className="space-y-3 rounded-lg border border-rose-200 bg-white p-3.5 text-xs"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{doc.nombre}</p>
                        {doc.observacion && (
                          <p className="mt-1 text-rose-700">
                            <span className="font-semibold">Motivo:</span> {doc.observacion}
                          </p>
                        )}
                      </div>

                      {faltaEnCarpetaFisica && (
                        <p className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs font-medium text-amber-950">
                          Este documento aún no fue entregado en tu carpeta física. Acércate a Ventanilla de la FICH con el documento original/copia para levantar la observación.
                        </p>
                      )}

                      {!expedienteCerrado && idDoc && (
                        <div className="space-y-2.5 border-t border-slate-100 pt-2.5">
                          <p className="font-medium text-slate-700">
                            Si necesitas reenviar el archivo digital o enviar una nota aclaratoria:
                          </p>
                          <SelectorArchivoDoble
                            archivo={archivosCorreccion[idDoc] ?? null}
                            optimizando={optimizandoDoc === idDoc}
                            disabled={Boolean(enviandoCorreccion)}
                            textoAyuda="PDF máx. 2 MB · imágenes optimizadas hasta 1400 px"
                            onSeleccionarArchivo={(file) => {
                              void seleccionarArchivoCorreccion(idDoc, file);
                            }}
                          />
                          <textarea
                            rows={2}
                            value={aclaracionesDoc[idDoc] ?? ''}
                            onChange={(evento) => {
                              setErrorCorreccion('');
                              setAclaracionesDoc((actual) => ({ ...actual, [idDoc]: evento.target.value }));
                            }}
                            placeholder="Nota aclaratoria opcional (ej. Ya entregué el documento en ventanilla)"
                            className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800"
                          />
                          <button
                            type="button"
                            onClick={() => enviarCorreccionDocumento(doc)}
                            disabled={Boolean(optimizandoDoc) || enviandoCorreccion === idDoc}
                            className="min-h-10 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            {enviandoCorreccion === idDoc ? 'Enviando corrección…' : 'Enviar corrección'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}

            <div className="mt-4 space-y-4">
              <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <h3 className="text-sm font-semibold text-slate-800">Estado de Documentos</h3>
                <div
                  role="note"
                  className="mt-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
                >
                  <strong>Importante:</strong> Todos estos requisitos físicos deben entregarse ordenados dentro de un <strong>folder amarillo</strong> en Ventanilla de la FICH junto con tu código de Pre-Registro.
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <ListaDocumentos titulo="Aprobados" documentos={resultado.documentos.validados} />
                  <ListaDocumentos titulo="Observados" documentos={resultado.documentos.observados} />
                  <ListaDocumentos titulo="Pendientes" documentos={resultado.documentos.pendientes} />
                </div>
              </section>

              <PanelPagosPostulante
                resultado={resultado}
                onSolicitarSimulacion={abrirConfirmacionSimulacion}
                simulandoOrden={simulandoOrden}
              />
            </div>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link to="/preregistro" className="inline-flex min-h-11 items-center text-sm text-blue-600 hover:underline">
            Ir a pre-registro
          </Link>
        </div>
      </div>

      {ordenConfirmarSimulacion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/40 p-3 sm:p-4">
          <div className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <h2 className="text-lg font-bold text-slate-800">Simular Pago Electrónico</h2>
            <p className="mt-1 text-sm text-slate-600">
              Orden: <span translate="no" className="notranslate font-semibold">{ordenConfirmarSimulacion.numero_orden}</span> ·{' '}
              Monto: <span className="font-semibold">{ordenConfirmarSimulacion.monto_total} Bs</span>
            </p>

            <div
              role="alert"
              className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <strong>Aviso:</strong> {AVISO_SIMULACION}
            </div>

            {errorSimulacion && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                {errorSimulacion}
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={Boolean(simulandoOrden)}
                onClick={cerrarConfirmacionSimulacion}
                className="w-full min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-50 sm:w-auto"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={Boolean(simulandoOrden)}
                onClick={confirmarSimulacionPago}
                className="w-full min-h-11 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
              >
                {simulandoOrden ? 'Procesando simulación…' : 'Confirmar Simulación'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
