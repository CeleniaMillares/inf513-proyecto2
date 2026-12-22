import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/layout/Sidebar';
import BotonVolver from '../../components/layout/BotonVolver';
import Breadcrumbs from '../../components/layout/Breadcrumbs';
import EstadoBadge from '../../components/ui/EstadoBadge';
import Boton from '../../components/ui/Boton';
import FichaPostulanteForm, { crearFichaInicial } from '../../components/formularios/FichaPostulanteForm';
import SelectorArchivoDoble from '../../components/formularios/SelectorArchivoDoble';
import { abrirArchivoAutenticado } from '../../services/api';
import {
  adjuntarDocumento,
  buscarPorCi,
  confirmarExpediente,
  getOpcionesVentanilla,
  getPreregistrosVentanilla,
  rechazarExpediente,
} from '../../services/expedienteService';
import { getRequisitosPorCarrera } from '../../services/catalogoService';
import { urlComprobantePublico } from '../../services/preregistroService';
import { useToast } from '../../context/ToastContext';
import { prepararArchivoSubida } from '../../utils/archivoSubida';
import {
  esGestionVigente,
  esMedicinaCarrera,
  filtrarGestionesCompatibles,
  formatearFechaCorta,
  formatearRangoGestion,
  seleccionarGestionPreferida,
} from '../../utils/gestionCalendario';

const TAMANO_MAXIMO_ARCHIVO = 5 * 1024 * 1024;

const ESTADO_DOC_CLASE = {
  PENDIENTE: 'bg-amber-100 text-amber-800',
  RECIBIDO: 'bg-blue-100 text-blue-800',
  VALIDADO: 'bg-emerald-100 text-emerald-800',
  OBSERVADO: 'bg-rose-100 text-rose-800',
};

const ARCHIVO_INICIAL = {
  asignar_gabinete: true,
  gabinete: '',
  letra_seccion: '',
  gaveta: '',
  editadoManual: false,
};

const PESTANAS_FICHA = [
  { id: 1, label: '1. Forma de Ingreso' },
  { id: 2, label: '2. Carrera' },
  { id: 3, label: '3. Datos Personales' },
  { id: 4, label: '4. Doc. Identidad' },
  { id: 5, label: '5. Dirección' },
  { id: 6, label: '6. Unidad Educativa' },
];

const PESTANAS_DIRECTO = [
  ...PESTANAS_FICHA,
  { id: 7, label: '7. Requisitos' },
];

function normalizarInicialApellido(texto = '') {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return '';
  const primera = limpio.charAt(0).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /^[A-ZÑ]$/.test(primera) ? primera : '';
}

function sugerirGabineteLocal(carrera, apellidos = '', apellidoPaterno = '') {
  const nombre = String(carrera?.nombre ?? '').trim();
  const nombreCorto = nombre ? nombre.replace(/^ingenier[ií]a\s+/iu, 'Ing. ') : '';
  const codigo = String(carrera?.codigo ?? '').trim();
  const plan = String(carrera?.plan ?? '').trim();
  const codigoPlan = codigo && plan ? `${codigo}-${plan}` : codigo;
  const gabinete = [nombreCorto, codigoPlan].filter(Boolean).join(' ').trim();
  const baseApellido = String(apellidoPaterno || '').trim() || String(apellidos || '').trim().split(/\s+/)[0] || '';
  return {
    gabinete,
    letra_seccion: normalizarInicialApellido(baseApellido),
  };
}

function BloqueGabineteArchivo({ titulo = 'Ubicación en Archivo Físico (Gabinete)', value, onChange, disabled = false }) {
  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 text-sm dark:border-indigo-800 dark:bg-indigo-950/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-slate-800 dark:text-slate-100">{titulo}</p>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            disabled={disabled}
            checked={Boolean(value.asignar_gabinete)}
            onChange={(e) => onChange({ ...value, asignar_gabinete: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300"
          />
          Guardar ubicación en gabinete ahora
        </label>
      </div>

      {value.asignar_gabinete ? (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-xs">
            <span className="block font-medium text-slate-700 dark:text-slate-200">
              Gabinete sugerido (editable)
            </span>
            <input
              type="text"
              maxLength={100}
              disabled={disabled}
              value={value.gabinete}
              onChange={(e) => onChange({ ...value, gabinete: e.target.value, editadoManual: true })}
              placeholder="Ej. Ing. de Sistemas 187-4"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"
            />
          </label>
          <label className="text-xs">
            <span className="block font-medium text-slate-700 dark:text-slate-200">
              Sección / Letra (Apellido Paterno)
            </span>
            <input
              type="text"
              maxLength={20}
              disabled={disabled}
              value={value.letra_seccion}
              onChange={(e) =>
                onChange({ ...value, letra_seccion: e.target.value.toUpperCase(), editadoManual: true })
              }
              placeholder="Ej. M"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold uppercase"
            />
          </label>
          <label className="text-xs">
            <span className="block font-medium text-slate-700 dark:text-slate-200">
              Gaveta / Carpeta (Opcional)
            </span>
            <input
              type="text"
              maxLength={20}
              disabled={disabled}
              value={value.gaveta}
              onChange={(e) => onChange({ ...value, gaveta: e.target.value, editadoManual: true })}
              placeholder="Automático (ej. C-01)"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs"
            />
          </label>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          El expediente se creará como <strong>Sin ubicar</strong> para asignarlo después desde Archivo Físico.
        </p>
      )}
    </div>
  );
}

function BarraPestanasFicha({ activa, onChange, pestanas = PESTANAS_FICHA }) {
  const gridColsClass = pestanas.length === 7
    ? 'grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7'
    : 'grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6';

  return (
    <div className="space-y-2">
      <div
        role="tablist"
        aria-label="Secciones de la Ficha Oficial UAGRM"
        className={`grid ${gridColsClass}`}
      >
        {pestanas.map((tab) => {
          const seleccionada = activa === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={seleccionada}
              onClick={() => onChange(tab.id)}
              className={`min-h-10 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                seleccionada
                  ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NavegacionPestanasFicha({ activa, onChange, pestanas = PESTANAS_FICHA }) {
  const total = pestanas.length;
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      <button
        type="button"
        disabled={activa <= 1}
        onClick={() => onChange(Math.max(1, activa - 1))}
        className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
      >
        ← Sección anterior
      </button>
      <span className="text-xs font-medium text-slate-500">
        Sección {activa} de {total}
      </span>
      <button
        type="button"
        disabled={activa >= total}
        onClick={() => onChange(Math.min(total, activa + 1))}
        className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
      >
        Siguiente sección →
      </button>
    </div>
  );
}

function extraerErrorBackend(error, porDefecto) {
  const data = error?.response?.data;
  if (data?.errors && typeof data.errors === 'object') {
    const lista = Object.values(data.errors).flat().filter(Boolean);
    if (lista.length > 0) return lista.join(' ');
  }
  if (data?.mensaje) return data.mensaje;
  if (data?.message && /[áéíóúñ¿¡]/i.test(data.message)) return data.message;
  return porDefecto;
}

function iniciarFichaConCarrera(expediente = {}) {
  const carrera = expediente?.carrera ?? {};
  const datosJson = expediente?.formulario?.datos_json ?? {};

  return crearFichaInicial(expediente?.postulante, {
    ...datosJson,
    carrera: {
      ...(datosJson.carrera ?? {}),
      codigo_carrera: datosJson.carrera?.codigo_carrera || carrera.codigo || '',
      plan_carrera: datosJson.carrera?.plan_carrera || carrera.plan || '',
      nombre_carrera: datosJson.carrera?.nombre_carrera || carrera.nombre || '',
    },
  });
}

function extraerPayloadPostulante(ficha, ciFallback = '') {
  const dp = ficha?.datos_personales ?? {};
  const doc = ficha?.documento_identidad ?? {};
  const ue = ficha?.unidad_educativa ?? {};
  const nombres = String(dp.nombres ?? '').trim();
  const apellidos = [dp.apellido_paterno, dp.apellido_materno]
    .map((parte) => String(parte ?? '').trim())
    .filter(Boolean)
    .join(' ');

  return {
    ci: String(doc.ci || ciFallback || '').trim(),
    nombres,
    apellidos,
    email: String(dp.email ?? '').trim() || null,
    telefono: String(dp.celular ?? '').trim() || null,
    colegio_procedencia: String(ue.nombre_unidad_educativa ?? '').trim() || null,
  };
}

function obtenerCamposBloqueados(expediente) {
  const bloqueados = new Set();
  if (!expediente?.postulante) return bloqueados;

  const ficha = iniciarFichaConCarrera(expediente);
  const datosJson = expediente?.formulario?.datos_json ?? {};
  const postulante = expediente.postulante;
  const esNoVacio = (valor) => String(valor ?? '').trim() !== '';

  [
    'apellido_paterno',
    'apellido_materno',
    'nombres',
    'celular',
    'email',
    'registro',
    'sem_ingreso',
    'anio_ingreso',
  ].forEach((campo) => {
    if (esNoVacio(ficha.datos_personales?.[campo])) {
      bloqueados.add(`datos_personales.${campo}`);
    }
  });

  if (esNoVacio(postulante.ci) || esNoVacio(ficha.documento_identidad?.ci)) {
    bloqueados.add('documento_identidad.ci');
  }
  if (esNoVacio(postulante.tipo_documento) || esNoVacio(datosJson.documento_identidad?.tipo_documento)) {
    bloqueados.add('documento_identidad.tipo_documento');
  }

  if (esNoVacio(postulante.pais_nacimiento) || esNoVacio(datosJson.documento_identidad?.pais_nacimiento)) {
    bloqueados.add('documento_identidad.pais_nacimiento');
  }

  [
    'expedicion_ci',
    'pais_emision',
    'codigo_pais',
    'fecha_nacimiento',
    'sexo',
    'estado_civil',
    'nacionalidad',
    'dpto_nacimiento',
    'cod_dpto_nacimiento',
    'provincia_nacimiento',
    'cod_prov_nacimiento',
    'grupo_sanguineo',
    'factor_sanguineo',
  ].forEach((campo) => {
    if (esNoVacio(ficha.documento_identidad?.[campo])) {
      bloqueados.add(`documento_identidad.${campo}`);
    }
  });

  ['zona', 'avenida', 'barrio', 'calle', 'numero_domicilio'].forEach((campo) => {
    if (esNoVacio(ficha.direccion_actual?.[campo])) {
      bloqueados.add(`direccion_actual.${campo}`);
    }
  });

  [
    'nombre_unidad_educativa',
    'departamento_ue',
    'provincia_ue',
    'direccion_ue',
    'tipo_unidad_educativa',
    'turno_unidad_educativa',
    'anio_egreso',
    'numero_titulo',
    'fecha_emision_titulo',
    'universidad_seduca',
    'cod_universidad_seduca',
  ].forEach((campo) => {
    if (esNoVacio(ficha.unidad_educativa?.[campo])) {
      bloqueados.add(`unidad_educativa.${campo}`);
    }
  });

  return bloqueados;
}

export default function VentanillaRapida() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const ciParam = params.get('ci') ?? '';
  const [ci, setCi] = useState(ciParam);
  const [expediente, setExpediente] = useState(null);
  const [fichaActual, setFichaActual] = useState(() => crearFichaInicial());
  const [tabExpediente, setTabExpediente] = useState(1);
  const [mensaje, setMensaje] = useState('');
  const toast = useToast();
  const [confirmado, setConfirmado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const [preregistrosRecientes, setPreregistrosRecientes] = useState([]);
  const [cargandoRecientes, setCargandoRecientes] = useState(true);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [totalPendientesWeb, setTotalPendientesWeb] = useState(0);
  const [busquedaActiva, setBusquedaActiva] = useState(false);
  const [resultadosBusqueda, setResultadosBusqueda] = useState([]);
  const [atendiendoId, setAtendiendoId] = useState('');

  // Registro directo en ventanilla cuando 404
  const [noEncontrado, setNoEncontrado] = useState(false);
  const [mostrarRegistroDirecto, setMostrarRegistroDirecto] = useState(false);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [catalogo, setCatalogo] = useState({ carreras: [], gestiones: [] });
  const [carreraConfirmarId, setCarreraConfirmarId] = useState('');
  const [carreraDirectaId, setCarreraDirectaId] = useState('');
  const [gestionDirectaId, setGestionDirectaId] = useState('');
  const [tabDirecto, setTabDirecto] = useState(1);
  const [fichaDirecta, setFichaDirecta] = useState(() => crearFichaInicial());
  const [archivoConfirmar, setArchivoConfirmar] = useState(ARCHIVO_INICIAL);
  const [archivoDirecto, setArchivoDirecto] = useState(ARCHIVO_INICIAL);
  const [archivosVentanilla, setArchivosVentanilla] = useState({});
  const [optimizandoReqId, setOptimizandoReqId] = useState('');
  const [docAdjuntandoId, setDocAdjuntandoId] = useState('');
  const [subiendoDocId, setSubiendoDocId] = useState('');
  const [guardandoDirecto, setGuardandoDirecto] = useState(false);
  const [modalRechazar, setModalRechazar] = useState(false);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [rechazando, setRechazando] = useState(false);
  const [errorRechazo, setErrorRechazo] = useState('');
  const [codigoCopiado, setCodigoCopiado] = useState(false);

  const camposBloqueadosExpediente = useMemo(
    () => obtenerCamposBloqueados(expediente),
    [expediente]
  );

  const inicializarArchivoDesdeExpediente = useCallback((exp) => {
    if (!exp) {
      setArchivoConfirmar(ARCHIVO_INICIAL);
      return;
    }
    const u = exp.ubicacion_archivo;
    if (u) {
      setArchivoConfirmar({
        asignar_gabinete: true,
        gabinete: u.gabinete_nombre || u.gabinete || '',
        letra_seccion: u.cajon || '',
        gaveta: u.posicion || '',
        editadoManual: false,
      });
      return;
    }
    const sug = exp.ubicacion_sugerida;
    const local = sugerirGabineteLocal(
      exp.carrera,
      exp.postulante?.apellidos ?? '',
      exp.formulario?.datos_json?.datos_personales?.apellido_paterno ?? ''
    );
    setArchivoConfirmar({
      asignar_gabinete: true,
      gabinete: sug?.gabinete_nombre || local.gabinete,
      letra_seccion: sug?.letra_apellido || local.letra_seccion,
      gaveta: '',
      editadoManual: false,
    });
  }, []);
  const [requisitosDirecto, setRequisitosDirecto] = useState([]);
  const [avisoFisicoDirecto, setAvisoFisicoDirecto] = useState(
    'Todos los requisitos físicos deben entregarse dentro de un folder amarillo en Ventanilla de la FICH.'
  );
  const [cargandoRequisitosDirecto, setCargandoRequisitosDirecto] = useState(false);

  useEffect(() => {
    if (!expediente?.id_expediente || catalogo.carreras.length > 0) {
      return undefined;
    }

    let activo = true;
    getOpcionesVentanilla()
      .then((opciones) => {
        if (!activo) return;
        setCatalogo({
          carreras: opciones?.carreras ?? [],
          gestiones: opciones?.gestiones ?? [],
        });
      })
      .catch(() => {});

    return () => {
      activo = false;
    };
  }, [expediente?.id_expediente, catalogo.carreras.length]);

  useEffect(() => {
    if (!mostrarRegistroDirecto || !carreraDirectaId) {
      setRequisitosDirecto([]);
      return undefined;
    }

    let activo = true;
    setCargandoRequisitosDirecto(true);
    getRequisitosPorCarrera(carreraDirectaId)
      .then((res) => {
        if (!activo) return;
        setRequisitosDirecto(Array.isArray(res?.requisitos) ? res.requisitos : []);
        if (res?.aviso_fisico) {
          setAvisoFisicoDirecto(res.aviso_fisico);
        }
      })
      .catch(() => {
        if (activo) setRequisitosDirecto([]);
      })
      .finally(() => {
        if (activo) setCargandoRequisitosDirecto(false);
      });

    return () => {
      activo = false;
    };
  }, [mostrarRegistroDirecto, carreraDirectaId]);

  const cargarRecientes = useCallback(async (pendientes = false) => {
    setCargandoRecientes(true);
    try {
      const data = await getPreregistrosVentanilla('', { pendientes });
      setPreregistrosRecientes(data.preregistros ?? []);
      if (typeof data.total_pendientes_web === 'number') {
        setTotalPendientesWeb(data.total_pendientes_web);
      }
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('[VentanillaRapida] Error al cargar pre-registros recientes', err?.response?.status ?? err?.message);
      }
    } finally {
      setCargandoRecientes(false);
    }
  }, []);

  const atenderPreregistro = useCallback(async (item) => {
    const clave = item?.codigo_expediente || item?.codigo_preregistro || item?.ci;
    if (!clave) return;

    setMensaje('');
    setConfirmado(false);
    setNoEncontrado(false);
    setMostrarRegistroDirecto(false);
    setAtendiendoId(item.id_expediente);
    setCargando(true);
    try {
      const data = await buscarPorCi(clave);
      setExpediente(data);
      setCarreraConfirmarId(data?.id_carrera || '');
      setFichaActual(iniciarFichaConCarrera(data));
      setTabExpediente(1);
      setDocAdjuntandoId('');
      inicializarArchivoDesdeExpediente(data);
      setBusquedaActiva(true);
      setResultadosBusqueda([]);
    } catch (err) {
      if (err?.response?.status === 404) {
        setNoEncontrado(true);
      }
      toast.error(extraerErrorBackend(err, 'No se pudo cargar el expediente seleccionado.'));
    } finally {
      setAtendiendoId('');
      setCargando(false);
    }
  }, [inicializarArchivoDesdeExpediente, toast]);

  useEffect(() => {
    void cargarRecientes(false);
  }, [cargarRecientes]);

  const toggleSoloPendientes = () => {
    const siguiente = !soloPendientes;
    setSoloPendientes(siguiente);
    setBusquedaActiva(false);
    setResultadosBusqueda([]);
    void cargarRecientes(siguiente);
  };

  useEffect(() => {
    const inicial = ciParam.trim();
    if (!inicial) return undefined;

    let activo = true;
    setCargando(true);
    setBusquedaActiva(true);
    buscarPorCi(inicial)
      .then((data) => {
        if (!activo) return;
        setExpediente(data);
        setCarreraConfirmarId(data?.id_carrera || '');
        setFichaActual(iniciarFichaConCarrera(data));
        setTabExpediente(1);
        setDocAdjuntandoId('');
        inicializarArchivoDesdeExpediente(data);
      })
      .catch((err) => {
        if (!activo) return;
        if (err?.response?.status === 404) {
          setNoEncontrado(true);
          toast.error('No se encontró ningún pre-registro con ese dato.');
        } else {
          toast.error(extraerErrorBackend(err, 'No se pudo buscar el expediente.'));
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [ciParam, inicializarArchivoDesdeExpediente, toast]);

  const limpiarBusqueda = () => {
    setCi('');
    setMensaje('');
    setConfirmado(false);
    setNoEncontrado(false);
    setMostrarRegistroDirecto(false);
    setExpediente(null);
    setCarreraConfirmarId('');
    setFichaActual(crearFichaInicial());
    setTabExpediente(1);
    setCarreraDirectaId('');
    setGestionDirectaId('');
    setTabDirecto(1);
    setArchivoConfirmar(ARCHIVO_INICIAL);
    setArchivoDirecto(ARCHIVO_INICIAL);
    setArchivosVentanilla({});
    setOptimizandoReqId('');
    setDocAdjuntandoId('');
    setSubiendoDocId('');
    setBusquedaActiva(false);
    setResultadosBusqueda([]);
    void cargarRecientes(soloPendientes);
  };

  const handleVolverExpediente = () => {
    const vienePorUrl = Boolean(ciParam.trim());
    if (vienePorUrl && window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }
    if (vienePorUrl) {
      setParams({}, { replace: true });
    }
    setExpediente(null);
    setConfirmado(false);
    setNoEncontrado(false);
    setMensaje('');
    setTabExpediente(1);
  };

  const cargarOpcionesDirectas = async (terminoCi = '') => {
    const posibleCi = /^(PRE|EXP)-/i.test(terminoCi) ? '' : terminoCi;
    setCarreraDirectaId('');
    setTabDirecto(1);
    setArchivoDirecto(ARCHIVO_INICIAL);
    setArchivosVentanilla({});
    setOptimizandoReqId('');
    setFichaDirecta(crearFichaInicial(
      { ci: posibleCi },
      { documento_identidad: { ci: posibleCi } }
    ));
    setMostrarRegistroDirecto(true);

    if (catalogo.carreras.length > 0 && catalogo.gestiones.length > 0) {
      const sugCat = seleccionarGestionPreferida(catalogo.gestiones, null) || catalogo.gestiones[0];
      setGestionDirectaId((actual) => actual || sugCat?.id_gestion || '');
      return;
    }

    setCargandoCatalogo(true);
    try {
      const opciones = await getOpcionesVentanilla();
      const carreras = opciones.carreras ?? [];
      const gestionesOpc = opciones.gestiones ?? [];
      setCatalogo({
        carreras,
        gestiones: gestionesOpc,
      });
      const preferida = seleccionarGestionPreferida(gestionesOpc, null) || gestionesOpc[0];
      setGestionDirectaId((actual) => actual || preferida?.id_gestion || '');
    } catch (err) {
      toast.error(extraerErrorBackend(err, 'No se pudo cargar el catálogo para registro en ventanilla.'));
    } finally {
      setCargandoCatalogo(false);
    }
  };

  const buscar = async (e) => {
    e?.preventDefault();
    const termino = ci.trim();
    if (!termino) {
      limpiarBusqueda();
      return;
    }

    setMensaje('');
    setConfirmado(false);
    setNoEncontrado(false);
    setMostrarRegistroDirecto(false);
    setExpediente(null);
    setCarreraConfirmarId('');
    setFichaActual(crearFichaInicial());
    setResultadosBusqueda([]);
    setBusquedaActiva(true);

    setCargando(true);
    try {
      const data = await getPreregistrosVentanilla(termino, { pendientes: soloPendientes });
      if (typeof data.total_pendientes_web === 'number') {
        setTotalPendientesWeb(data.total_pendientes_web);
      }
      const lista = data.preregistros ?? [];

      if (lista.length === 0) {
        setNoEncontrado(true);
        toast.error('No se encontró ningún pre-registro con ese dato.');
      } else if (lista.length === 1) {
        await atenderPreregistro(lista[0]);
      } else {
        setResultadosBusqueda(lista);
      }
    } catch (err) {
      toast.error(extraerErrorBackend(err, 'No se pudo buscar el pre-registro.'));
    } finally {
      setCargando(false);
    }
  };

  const confirmar = async () => {
    if (!expediente?.id_expediente) return;

    const payloadPostulante = extraerPayloadPostulante(fichaActual, expediente.postulante?.ci);
    if (!payloadPostulante.nombres || !payloadPostulante.apellidos) {
      setTabExpediente(3);
      toast.error('Debe completar el Apellido Paterno y los Nombres en la Sección 3.');
      return;
    }

    setConfirmando(true);
    setMensaje('');
    try {
      const res = await confirmarExpediente({
        id_expediente: expediente.id_expediente,
        id_carrera: carreraConfirmarId || expediente.id_carrera,
        ...payloadPostulante,
        datos_formulario: fichaActual,
        asignar_gabinete: Boolean(archivoConfirmar.asignar_gabinete),
        gabinete: archivoConfirmar.gabinete.trim() || null,
        letra_seccion: archivoConfirmar.letra_seccion.trim() || null,
        gaveta: archivoConfirmar.gaveta.trim() || null,
      });
      setExpediente(res.expediente);
      setCarreraConfirmarId(res.expediente?.id_carrera || '');
      setFichaActual(iniciarFichaConCarrera(res.expediente));
      inicializarArchivoDesdeExpediente(res.expediente);
      setConfirmado(true);
      const etiquetaUbicacion = res.ubicacion_archivo?.etiqueta
        ? ` · Ubicado en ${res.ubicacion_archivo.etiqueta} (${res.ubicacion_archivo.posicion})`
        : '';
      const textoExito = `Expediente recibido. Ahora puede revisar los documentos en Revisión de Documentos. Código: ${res.expediente.codigo_expediente}${etiquetaUbicacion}`;
      setMensaje(textoExito);
      toast.success(textoExito);
      void cargarRecientes(soloPendientes);
    } catch (err) {
      toast.error(extraerErrorBackend(err, 'No se pudo confirmar el expediente.'));
    } finally {
      setConfirmando(false);
    }
  };

  const copiarCodigoExpediente = async (codigo) => {
    if (!codigo) return;
    try {
      await navigator.clipboard.writeText(codigo);
      setCodigoCopiado(true);
      setTimeout(() => setCodigoCopiado(false), 2500);
    } catch {
      setCodigoCopiado(false);
    }
  };

  const abrirModalRechazar = () => {
    setErrorRechazo('');
    setMotivoRechazo('');
    setModalRechazar(true);
  };

  const cerrarModalRechazar = () => {
    if (rechazando) return;
    setErrorRechazo('');
    setModalRechazar(false);
  };

  const confirmarRechazo = async () => {
    if (!expediente?.id_expediente) return;
    const motivo = motivoRechazo.trim();
    if (motivo.length < 5) {
      setErrorRechazo('El motivo del rechazo debe tener al menos 5 caracteres.');
      return;
    }

    setRechazando(true);
    setErrorRechazo('');
    try {
      const res = await rechazarExpediente(expediente.id_expediente, motivo);
      setExpediente(res.expediente);
      setModalRechazar(false);
      setMotivoRechazo('');
      toast.success(res.mensaje || 'Expediente observado (rechazado en ventanilla).');
      void cargarRecientes(soloPendientes);
    } catch (err) {
      const msg = extraerErrorBackend(err, 'No se pudo rechazar el expediente.');
      setErrorRechazo(msg);
      toast.error(msg);
    } finally {
      setRechazando(false);
    }
  };

  const registrarDirectoEnVentanilla = async (evento) => {
    evento.preventDefault();
    setMensaje('');

    const payloadPostulante = extraerPayloadPostulante(fichaDirecta);
    const correo = payloadPostulante.email ?? '';

    if (fichaDirecta.forma_ingreso === 'OTRAS' && !String(fichaDirecta.otra_forma_ingreso ?? '').trim()) {
      setTabDirecto(1);
      toast.error('Especifique la modalidad o resolución de ingreso en la Sección 1.');
      return;
    }

    if (!carreraDirectaId || !gestionDirectaId) {
      setTabDirecto(2);
      toast.error('Seleccione la carrera y la gestión académica en la Sección 2.');
      return;
    }

    if (!String(fichaDirecta.datos_personales?.apellido_paterno ?? '').trim() || !payloadPostulante.nombres) {
      setTabDirecto(3);
      toast.error('Complete el Apellido Paterno y los Nombres en la Sección 3.');
      return;
    }

    if (correo && !correo.toLowerCase().endsWith('@gmail.com')) {
      setTabDirecto(3);
      toast.error('El correo electrónico debe pertenecer a @gmail.com.');
      return;
    }

    if (!payloadPostulante.ci) {
      setTabDirecto(4);
      toast.error('Ingrese el N° Cédula o Pasaporte en la Sección 4.');
      return;
    }

    setGuardandoDirecto(true);
    try {
      const res = await confirmarExpediente({
        ...payloadPostulante,
        id_carrera: carreraDirectaId,
        id_gestion: gestionDirectaId,
        datos_formulario: fichaDirecta,
        asignar_gabinete: Boolean(archivoDirecto.asignar_gabinete),
        gabinete: archivoDirecto.gabinete.trim() || null,
        letra_seccion: archivoDirecto.letra_seccion.trim() || null,
        gaveta: archivoDirecto.gaveta.trim() || null,
      });

      const expedienteCreado = res.expediente;
      let documentosActuales = Array.isArray(expedienteCreado?.documentos)
        ? [...expedienteCreado.documentos]
        : [];
      const entradasArchivos = Object.entries(archivosVentanilla).filter(([, archivo]) => Boolean(archivo));
      let subidosOk = 0;
      const fallidos = [];

      for (const [idRequisito, archivo] of entradasArchivos) {
        const docMatch = documentosActuales.find((d) => String(d.id_requisito) === String(idRequisito));
        if (!docMatch?.id_documento) continue;

        try {
          const resAdj = await adjuntarDocumento(docMatch.id_documento, archivo);
          if (resAdj?.documento) {
            documentosActuales = documentosActuales.map((d) =>
              d.id_documento === docMatch.id_documento ? { ...d, ...resAdj.documento } : d
            );
          }
          subidosOk += 1;
        } catch (errAdj) {
          fallidos.push(docMatch.nombre_requisito_historico || docMatch.nombre_requisito_snapshot || idRequisito);
          if (import.meta.env.DEV) {
            console.error('[VentanillaRapida] Error al adjuntar documento en registro directo', errAdj?.response?.status ?? errAdj?.message);
          }
        }
      }

      const expedienteFinal = {
        ...expedienteCreado,
        documentos: documentosActuales,
      };

      setExpediente(expedienteFinal);
      setFichaActual(iniciarFichaConCarrera(expedienteFinal));
      setTabExpediente(1);
      setDocAdjuntandoId('');
      inicializarArchivoDesdeExpediente(expedienteFinal);
      setConfirmado(true);
      setNoEncontrado(false);
      setMostrarRegistroDirecto(false);
      setBusquedaActiva(true);
      setResultadosBusqueda([]);
      setCarreraDirectaId('');
      setGestionDirectaId('');
      setTabDirecto(1);
      setFichaDirecta(crearFichaInicial());
      setArchivoDirecto(ARCHIVO_INICIAL);
      setArchivosVentanilla({});
      const etiquetaUbicacion = res.ubicacion_archivo?.etiqueta
        ? ` · Ubicado en ${res.ubicacion_archivo.etiqueta} (${res.ubicacion_archivo.posicion})`
        : '';
      const resumenAdjuntos = subidosOk > 0
        ? ` · ${subidosOk} archivo${subidosOk === 1 ? '' : 's'} digital${subidosOk === 1 ? '' : 'es'} subido${subidosOk === 1 ? '' : 's'}`
        : '';
      if (fallidos.length > 0) {
        toast.warning(`El expediente se creó, pero no se pudieron subir: ${fallidos.join(', ')}. Puede adjuntarlos abajo.`);
      }
      const textoExito = `Postulante y expediente registrados directamente en ventanilla. Código: ${expedienteFinal.codigo_expediente}${etiquetaUbicacion}${resumenAdjuntos}`;
      setMensaje(textoExito);
      toast.success(textoExito);
      void cargarRecientes(soloPendientes);
    } catch (err) {
      toast.error(extraerErrorBackend(err, 'No se pudo registrar el expediente en ventanilla.'));
    } finally {
      setGuardandoDirecto(false);
    }
  };

  const irARevisionDocumentos = () => {
    navigate(`/admin/revision-documentos?expediente=${encodeURIComponent(expediente.id_expediente)}`, {
      state: { id_expediente: expediente.id_expediente },
    });
  };

  const seleccionarArchivoVentanilla = async (requisito, archivo) => {
    if (!archivo) {
      setArchivosVentanilla((actual) => {
        const copia = { ...actual };
        delete copia[requisito.id_requisito];
        return copia;
      });
      return;
    }

    setOptimizandoReqId(requisito.id_requisito);
    try {
      const optimizado = await prepararArchivoSubida(archivo, { maxBytes: TAMANO_MAXIMO_ARCHIVO });
      setArchivosVentanilla((actual) => ({ ...actual, [requisito.id_requisito]: optimizado }));
    } catch (errArchivo) {
      toast.error(errArchivo.message || 'No se pudo preparar el archivo seleccionado.');
    } finally {
      setOptimizandoReqId('');
    }
  };

  const adjuntarArchivoExistente = async (doc, archivo) => {
    if (!archivo || !doc?.id_documento) return;
    setSubiendoDocId(doc.id_documento);
    try {
      const optimizado = await prepararArchivoSubida(archivo, { maxBytes: TAMANO_MAXIMO_ARCHIVO });
      const res = await adjuntarDocumento(doc.id_documento, optimizado);
      if (res?.documento) {
        setExpediente((actual) => {
          if (!actual) return actual;
          const docs = (actual.documentos ?? []).map((item) =>
            item.id_documento === doc.id_documento ? { ...item, ...res.documento } : item
          );
          return { ...actual, documentos: docs };
        });
      }
      setDocAdjuntandoId('');
      const nombreDoc = doc.nombre_requisito_historico || doc.nombre_requisito_snapshot || doc.requisito?.nombre || 'documento';
      toast.success(`Archivo digital subido correctamente para "${nombreDoc}".`);
    } catch (errAdj) {
      toast.error(extraerErrorBackend(errAdj, errAdj.message || 'No se pudo adjuntar el archivo seleccionado.'));
    } finally {
      setSubiendoDocId('');
    }
  };

  const seleccionarCarreraDirecta = (idCarrera) => {
    setCarreraDirectaId(idCarrera);
    setArchivosVentanilla({});
    const carreraSel = catalogo.carreras.find((c) => c.id_carrera === idCarrera);
    const gestionSugerida = seleccionarGestionPreferida(catalogo.gestiones, carreraSel);

    setGestionDirectaId(gestionSugerida?.id_gestion ?? '');

    const sug = sugerirGabineteLocal(
      carreraSel,
      '',
      fichaDirecta?.datos_personales?.apellido_paterno
    );
    setArchivoDirecto((prev) =>
      prev.editadoManual
        ? prev
        : {
            ...prev,
            gabinete: sug.gabinete,
            letra_seccion: sug.letra_seccion || prev.letra_seccion,
          }
    );
    setFichaDirecta((actual) => ({
      ...actual,
      carrera: {
        ...actual.carrera,
        codigo_carrera: carreraSel?.codigo ?? '',
        plan_carrera: carreraSel?.plan ?? '',
        nombre_carrera: carreraSel?.nombre ?? '',
        lugar_provincia_estudiar: actual.carrera?.lugar_provincia_estudiar || 'Camiri',
      },
    }));
  };

  const cambiarCarreraConfirmar = (idCarrera) => {
    setCarreraConfirmarId(idCarrera);
    const carreraSel = catalogo.carreras.find((c) => c.id_carrera === idCarrera) ?? null;
    const sug = sugerirGabineteLocal(
      carreraSel,
      expediente?.postulante?.apellidos ?? '',
      fichaActual?.datos_personales?.apellido_paterno ?? ''
    );
    setArchivoConfirmar((prev) =>
      prev.editadoManual
        ? prev
        : {
            ...prev,
            gabinete: sug.gabinete,
            letra_seccion: sug.letra_seccion || prev.letra_seccion,
          }
    );
    setFichaActual((actual) => ({
      ...actual,
      carrera: {
        ...actual.carrera,
        codigo_carrera: carreraSel?.codigo ?? '',
        plan_carrera: carreraSel?.plan ?? '',
        nombre_carrera: carreraSel?.nombre ?? '',
        lugar_provincia_estudiar: actual.carrera?.lugar_provincia_estudiar || 'Camiri',
      },
    }));
  };

  const actualizarFichaActual = (ficha) => {
    setFichaActual(ficha);
    const carreraSel =
      catalogo.carreras.find((c) => c.id_carrera === carreraConfirmarId) ?? expediente?.carrera;
    const sug = sugerirGabineteLocal(
      carreraSel,
      '',
      ficha?.datos_personales?.apellido_paterno
    );
    setArchivoConfirmar((prev) =>
      prev.editadoManual ? prev : { ...prev, letra_seccion: sug.letra_seccion || prev.letra_seccion }
    );
  };

  const actualizarFichaDirecta = (ficha) => {
    setFichaDirecta(ficha);
    const carreraSel = catalogo.carreras.find((c) => c.id_carrera === carreraDirectaId);
    const sug = sugerirGabineteLocal(
      carreraSel,
      '',
      ficha?.datos_personales?.apellido_paterno
    );
    setArchivoDirecto((prev) =>
      prev.editadoManual ? prev : { ...prev, letra_seccion: sug.letra_seccion || prev.letra_seccion }
    );
  };

  const carreraDirectaObj = catalogo.carreras.find((c) => c.id_carrera === carreraDirectaId) ?? null;
  const gestionesDirectasCompatibles = useMemo(
    () => filtrarGestionesCompatibles(catalogo.gestiones, carreraDirectaObj),
    [catalogo.gestiones, carreraDirectaObj]
  );
  const gestionDirectaActual =
    gestionesDirectasCompatibles.find((g) => g.id_gestion === gestionDirectaId) ??
    catalogo.gestiones.find((g) => g.id_gestion === gestionDirectaId) ??
    null;
  const gestionDirectaVigente = gestionDirectaActual ? esGestionVigente(gestionDirectaActual) : true;
  const sinGestionCompatibleDirecta =
    Boolean(carreraDirectaObj) && gestionesDirectasCompatibles.length === 0;
  const esCarreraDirectaSoloPrimerPeriodo = Boolean(
    carreraDirectaObj &&
      (String(carreraDirectaObj.tipo ?? '').toUpperCase() === 'ANUAL' ||
        esMedicinaCarrera(carreraDirectaObj))
  );

  const documentos = Array.isArray(expediente?.documentos) ? expediente.documentos : [];
  const totalDigitales = documentos.filter((doc) => Boolean(doc.archivo_digital)).length;
  const cerrado = expediente?.estado === 'LISTO_REGISTRO';
  const gestionExp = expediente?.gestion ?? null;
  const gestionExpVigente = gestionExp ? esGestionVigente(gestionExp) : true;

  const urlComprobanteQr =
    expediente?.codigo_preregistro && expediente?.postulante?.ci
      ? urlComprobantePublico(expediente.codigo_preregistro, expediente.postulante.ci)
      : '';

  const abrirPdfExpediente = async (ruta, nombreArchivo) => {
    try {
      await abrirArchivoAutenticado(ruta, nombreArchivo);
    } catch (err) {
      toast.error(err?.message || 'No se pudo descargar el documento PDF.');
    }
  };

  const abrirDocumentoPrivado = async (doc) => {
    if (!doc?.id_documento) return;
    try {
      const nombre = String(doc.archivo_digital || '').split('/').pop() || 'documento';
      await abrirArchivoAutenticado(`/documentos/${doc.id_documento}/archivo`, nombre);
    } catch (err) {
      toast.error(err?.message || 'No se pudo abrir el documento digital.');
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-1 bg-slate-100">
      <Sidebar />
      <main className="w-full min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto w-full max-w-7xl rounded-xl bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Ventanilla de Registro y Admisiones</h1>
              <p className="mt-1 text-sm text-slate-500">
                Busque un pre-registro por C.I. o código, o registre directamente en ventanilla.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMensaje('');
                setExpediente(null);
                cargarOpcionesDirectas(ci.trim());
              }}
              className="min-h-11 w-full rounded-md border border-blue-600 px-4 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 sm:w-auto"
            >
              Registro Directo en Ventanilla
            </button>
          </div>

          <form onSubmit={buscar} className="mb-6 flex flex-col gap-3 sm:flex-row">
            <input
              className="w-full min-w-0 flex-1 border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Buscar por C.I., código PRE-/EXP- o nombre del postulante"
              value={ci}
              onChange={(e) => {
                const valor = e.target.value;
                setCi(valor);
                if (valor.trim() === '' && busquedaActiva && !expediente && !mostrarRegistroDirecto) {
                  limpiarBusqueda();
                }
              }}
            />
            <button
              type="submit"
              disabled={cargando}
              className="w-full min-h-11 rounded-md bg-blue-600 px-5 py-2 text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto"
            >
              {cargando ? 'Buscando...' : 'Buscar'}
            </button>
            {(busquedaActiva || expediente || mostrarRegistroDirecto) && (
              <button
                type="button"
                onClick={limpiarBusqueda}
                className="w-full min-h-11 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:w-auto"
              >
                Limpiar búsqueda / Ver últimos 10
              </button>
            )}
          </form>

          {noEncontrado && !mostrarRegistroDirecto && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p>No se encontró ningún pre-registro con ese dato. Puede registrarlo directamente en ventanilla.</p>
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => cargarOpcionesDirectas(ci.trim())}
                  className="inline-flex min-h-10 items-center rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Registrar Postulante y Expediente Directo en Ventanilla
                </button>
              </div>
            </div>
          )}

          {mensaje && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              <span>{mensaje}</span>
              {expediente?.codigo_expediente && /C[oó]digo:\s*EXP-/i.test(mensaje) && (
                <Boton
                  variant="secundario"
                  size="sm"
                  onClick={() => copiarCodigoExpediente(expediente.codigo_expediente)}
                >
                  {codigoCopiado ? '¡Código copiado!' : 'Copiar código'}
                </Boton>
              )}
            </div>
          )}

          {!expediente && !mostrarRegistroDirecto && (!busquedaActiva || resultadosBusqueda.length > 0) && (() => {
            const listaTabla = busquedaActiva ? resultadosBusqueda : preregistrosRecientes;
            const tituloTabla = busquedaActiva
              ? `Resultados de búsqueda (${resultadosBusqueda.length})`
              : soloPendientes
                ? 'Pre-Registros Web Pendientes de Ventanilla'
                : 'Últimos 10 Pre-Registros (Web y Ventanilla)';

            return (
              <section className="mb-6 rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-800">{tituloTabla}</h2>
                    {!busquedaActiva && (
                      <span className="text-xs text-slate-500">
                        Ordenados del más reciente al más antiguo
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soloPendientes}
                    onClick={toggleSoloPendientes}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      soloPendientes
                        ? 'border-blue-600 bg-blue-600 text-white shadow-xs hover:bg-blue-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>Ver solo pendientes de ventanilla</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        soloPendientes
                          ? 'bg-white text-blue-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {totalPendientesWeb}
                    </span>
                  </button>
                </div>

                {!busquedaActiva && cargandoRecientes ? (
                  <p className="p-5 text-sm text-slate-500">Cargando últimos pre-registros…</p>
                ) : listaTabla.length === 0 ? (
                  <p className="p-5 text-sm text-slate-500">
                    {soloPendientes
                      ? 'No hay pre-registros web pendientes de formalizar en ventanilla.'
                      : 'No hay pre-registros registrados todavía.'}
                  </p>
                ) : (
                  <>
                    <div className="space-y-3 p-3.5 md:hidden">
                      {listaTabla.map((item) => {
                        const esVentanilla = item.origen === 'VENTANILLA' || item.canal === 'VENTANILLA';
                        return (
                          <article
                            key={item.id_expediente}
                            className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm shadow-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                              <span translate="no" className="notranslate font-mono text-xs font-bold text-blue-700">
                                {item.codigo_visible || '—'}
                              </span>
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  esVentanilla
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {esVentanilla ? 'Ventanilla' : 'Web'}
                              </span>
                            </div>

                            <dl className="mt-2.5 space-y-1.5 text-xs">
                              <div>
                                <dt className="font-semibold uppercase tracking-wide text-slate-500">Postulante</dt>
                                <dd className="break-words text-sm font-semibold text-slate-800">
                                  {item.nombre_completo}
                                </dd>
                              </div>
                              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                <div>
                                  <dt className="font-semibold uppercase tracking-wide text-slate-500">C.I.</dt>
                                  <dd translate="no" className="notranslate font-mono text-slate-700">{item.ci}</dd>
                                </div>
                                <div>
                                  <dt className="font-semibold uppercase tracking-wide text-slate-500">Fecha / Hora</dt>
                                  <dd translate="no" className="notranslate text-slate-600">{item.fecha_registro}</dd>
                                </div>
                              </div>
                              <div>
                                <dt className="font-semibold uppercase tracking-wide text-slate-500">Carrera</dt>
                                <dd className="break-words text-slate-600">
                                  {item.carrera?.etiqueta || item.carrera?.nombre || '—'}
                                </dd>
                              </div>
                            </dl>

                            <div className="mt-3 border-t border-slate-200 pt-2.5">
                              <button
                                type="button"
                                disabled={cargando || atendiendoId === item.id_expediente}
                                onClick={() => atenderPreregistro(item)}
                                className="min-h-10 w-full rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                              >
                                {atendiendoId === item.id_expediente
                                  ? 'Abriendo…'
                                  : 'Atender / Recibir Carpeta'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    <div className="hidden w-full overflow-x-auto rounded-xl md:block">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="whitespace-nowrap px-4 py-3">Código</th>
                            <th className="whitespace-nowrap px-4 py-3">C.I.</th>
                            <th className="px-4 py-3">Postulante</th>
                            <th className="px-4 py-3">Carrera</th>
                            <th className="whitespace-nowrap px-4 py-3">Origen</th>
                            <th className="whitespace-nowrap px-4 py-3">Fecha / Hora</th>
                            <th className="whitespace-nowrap px-4 py-3">Acción</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {listaTabla.map((item) => {
                            const esVentanilla = item.origen === 'VENTANILLA' || item.canal === 'VENTANILLA';
                            return (
                              <tr key={item.id_expediente} className="hover:bg-slate-50">
                                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-blue-700">
                                  <span translate="no" className="notranslate">
                                    {item.codigo_visible || '—'}
                                  </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                                  <span translate="no" className="notranslate">{item.ci}</span>
                                </td>
                                <td className="break-words px-4 py-3 font-medium text-slate-800">
                                  {item.nombre_completo}
                                </td>
                                <td className="break-words px-4 py-3 text-xs text-slate-600">
                                  {item.carrera?.etiqueta || item.carrera?.nombre || '—'}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <span
                                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                      esVentanilla
                                        ? 'bg-indigo-100 text-indigo-800'
                                        : 'bg-emerald-100 text-emerald-800'
                                    }`}
                                  >
                                    {esVentanilla ? 'Ventanilla' : 'Web'}
                                  </span>
                                </td>
                                <td translate="no" className="notranslate whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                                  {item.fecha_registro}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <button
                                    type="button"
                                    disabled={cargando || atendiendoId === item.id_expediente}
                                    onClick={() => atenderPreregistro(item)}
                                    className="min-h-10 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                  >
                                    {atendiendoId === item.id_expediente
                                      ? 'Abriendo…'
                                      : 'Atender / Recibir Carpeta'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            );
          })()}

          {mostrarRegistroDirecto && (
            <section className="mb-6 rounded-xl border border-blue-200 bg-slate-50 p-3.5 sm:p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <BotonVolver onClick={() => setMostrarRegistroDirecto(false)} />
                    <h2 className="text-lg font-bold text-slate-800">
                      Registrar Postulante y Expediente Directo en Ventanilla
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Se creará el expediente con origen <strong>VENTANILLA</strong> y estado inicial{' '}
                    <strong>PRE_REGISTRADO</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMostrarRegistroDirecto(false)}
                  className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-200"
                  aria-label="Cerrar formulario directo"
                >
                  ✕
                </button>
              </div>

              {cargandoCatalogo ? (
                <p className="text-sm text-slate-500">Cargando catálogo académico…</p>
              ) : (
                <form onSubmit={registrarDirectoEnVentanilla} noValidate className="space-y-4">
                  <BarraPestanasFicha
                    activa={tabDirecto}
                    onChange={setTabDirecto}
                    pestanas={PESTANAS_DIRECTO}
                  />

                  {tabDirecto <= 6 ? (
                    <FichaPostulanteForm
                      section={tabDirecto}
                      value={fichaDirecta}
                      onChange={actualizarFichaDirecta}
                      carreras={catalogo.carreras}
                      idCarrera={carreraDirectaId}
                      onCareerChange={seleccionarCarreraDirecta}
                      extraSeccion2={(
                        <>
                          <label className="text-sm">
                            <span className="mb-1 block font-medium text-current opacity-80">Gestión *</span>
                            <select
                              required
                              disabled={sinGestionCompatibleDirecta}
                              className="min-h-11 w-full rounded-md border border-slate-300 bg-transparent px-3 py-2 text-current disabled:bg-slate-100 disabled:text-slate-500"
                              value={gestionDirectaId}
                              onChange={(e) => setGestionDirectaId(e.target.value)}
                            >
                              <option value="">
                                {sinGestionCompatibleDirecta
                                  ? 'Sin gestión compatible disponible'
                                  : 'Seleccione una gestión'}
                              </option>
                              {gestionesDirectasCompatibles.map((g) => (
                                <option key={g.id_gestion} value={g.id_gestion}>
                                  {g.nombre} — {String(g.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL' ? 'Anualizada' : 'Semestralizada'} ({formatearRangoGestion(g)})
                                  {esGestionVigente(g) ? ' · Vigente' : ' · No vigente'}
                                </option>
                              ))}
                            </select>
                            {sinGestionCompatibleDirecta && (
                              <span role="alert" className="mt-1.5 block rounded border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-900">
                                {esCarreraDirectaSoloPrimerPeriodo
                                  ? 'En el segundo semestre (2/YYYY) solo se habilitan carreras semestralizadas. No hay gestión 1/YYYY activa para carreras anualizadas o Medicina.'
                                  : 'No hay una gestión académica compatible disponible para esta carrera.'}
                              </span>
                            )}
                            {gestionDirectaActual && (
                              <span className="mt-1 block text-xs opacity-75">
                                Vigencia:{' '}
                                <span translate="no" className="notranslate">
                                  {formatearRangoGestion(gestionDirectaActual)}
                                </span>
                                {esGestionVigente(gestionDirectaActual) ? ' · Vigente' : ' · Fuera de rango'}
                              </span>
                            )}
                          </label>
                          {carreraDirectaId && (
                            <div className="md:col-span-2 lg:col-span-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
                              <p className="font-semibold text-slate-800">
                                Requisitos documentales exigidos para esta carrera
                              </p>
                              <p className="mt-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-950">
                                {avisoFisicoDirecto}
                              </p>
                              {cargandoRequisitosDirecto ? (
                                <p className="mt-2 text-xs text-slate-500">Cargando requisitos de la carrera…</p>
                              ) : requisitosDirecto.length === 0 ? (
                                <p className="mt-2 text-xs text-slate-500">No hay requisitos configurados para esta carrera.</p>
                              ) : (
                                <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  {requisitosDirecto.map((req) => (
                                    <li
                                      key={req.id_requisito}
                                      className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                    >
                                      <span className="font-medium text-slate-800">{req.nombre}</span>
                                      <span
                                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                          req.obligatorio
                                            ? 'bg-rose-100 text-rose-800'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {req.obligatorio ? 'Obligatorio' : 'Opcional'}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    />
                  ) : (
                    <section className="theme-surface rounded-xl border border-[var(--color-border)] p-4 shadow-sm sm:p-5">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-800 sm:text-lg">
                          <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-sm text-blue-800">
                            7
                          </span>
                          Requisitos Documentales (Digitalización en Ventanilla)
                        </h3>
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                          {Object.values(archivosVentanilla).filter(Boolean).length} de {requisitosDirecto.length} seleccionados
                        </span>
                      </div>

                      {!carreraDirectaId ? (
                        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                          <p>Seleccione primero una carrera en la Sección 2 para cargar sus requisitos documentales.</p>
                          <button
                            type="button"
                            onClick={() => setTabDirecto(2)}
                            className="mt-2 inline-flex min-h-9 items-center rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Ir a Sección 2 (Carrera)
                          </button>
                        </div>
                      ) : (
                        <>
                          <p
                            role="note"
                            className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950"
                          >
                            <strong>Importante:</strong> {avisoFisicoDirecto} Los archivos digitales seleccionados aquí se subirán automáticamente al crear el expediente.
                          </p>
                          {cargandoRequisitosDirecto ? (
                            <p className="text-sm text-slate-500">Cargando requisitos de la carrera…</p>
                          ) : requisitosDirecto.length === 0 ? (
                            <p className="text-sm text-slate-500">No hay requisitos configurados para esta carrera.</p>
                          ) : (
                            <div className="space-y-3">
                              {requisitosDirecto.map((req) => {
                                const archivoSel = archivosVentanilla[req.id_requisito] ?? null;
                                return (
                                  <div
                                    key={req.id_requisito}
                                    className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 md:grid-cols-2 md:items-center"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-800">
                                        <span>{req.nombre}</span>
                                        <span
                                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                            req.obligatorio
                                              ? 'bg-rose-100 text-rose-800'
                                              : 'bg-slate-100 text-slate-600'
                                          }`}
                                        >
                                          {req.obligatorio ? 'Obligatorio' : 'Opcional'}
                                        </span>
                                        {archivoSel && (
                                          <button
                                            type="button"
                                            disabled={guardandoDirecto}
                                            onClick={() => {
                                              void seleccionarArchivoVentanilla(req, null);
                                            }}
                                            className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                                          >
                                            Quitar
                                          </button>
                                        )}
                                      </div>
                                      {req.descripcion && (
                                        <p className="mt-1 text-xs text-slate-500">{req.descripcion}</p>
                                      )}
                                    </div>
                                    <SelectorArchivoDoble
                                      archivo={archivoSel}
                                      optimizando={optimizandoReqId === req.id_requisito}
                                      disabled={Boolean(optimizandoReqId) || guardandoDirecto}
                                      textoAyuda="Opcional en ventanilla · PDF máx. 5 MB o imagen"
                                      onSeleccionarArchivo={(file) => {
                                        void seleccionarArchivoVentanilla(req, file);
                                      }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  )}

                  <NavegacionPestanasFicha
                    activa={tabDirecto}
                    onChange={setTabDirecto}
                    pestanas={PESTANAS_DIRECTO}
                  />

                  <BloqueGabineteArchivo
                    titulo="Anexo del Operador · Ubicación en Archivo Físico"
                    value={archivoDirecto}
                    onChange={setArchivoDirecto}
                    disabled={guardandoDirecto}
                  />

                  {gestionDirectaActual && !gestionDirectaVigente && (
                    <div
                      role="alert"
                      className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
                    >
                      La gestión{' '}
                      <span translate="no" className="notranslate font-bold">{gestionDirectaActual.nombre}</span>{' '}
                      no está vigente ({formatearRangoGestion(gestionDirectaActual)}). No se puede generar expediente hasta que esté vigente o cuente con override manual.
                    </div>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setMostrarRegistroDirecto(false)}
                      className="min-h-11 rounded-md border-2 border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={
                        guardandoDirecto ||
                        Boolean(optimizandoReqId) ||
                        sinGestionCompatibleDirecta ||
                        (Boolean(carreraDirectaObj) && !gestionDirectaId) ||
                        (Boolean(gestionDirectaActual) && !gestionDirectaVigente)
                      }
                      className="min-h-11 rounded-md bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
                    >
                      {guardandoDirecto ? 'Guardando y subiendo archivos…' : 'Recibir y Generar Expediente'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {expediente && (
            <div className="space-y-5 rounded-lg border bg-slate-50 p-3.5 sm:p-5">
              <Breadcrumbs
                items={[
                  { label: 'Ventanilla de Registro y Admisiones', onClick: handleVolverExpediente },
                  {
                    label: expediente.codigo_expediente ?? expediente.codigo_preregistro ?? 'Expediente',
                    noTranslate: true,
                  },
                ]}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <BotonVolver onClick={handleVolverExpediente} />
                  <h2 className="text-lg font-semibold text-slate-800">Ficha Oficial UAGRM y Expediente</h2>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      abrirPdfExpediente(
                        `/expedientes/${expediente.id_expediente}/pdf`,
                        `expediente-${expediente.codigo_expediente || expediente.id_expediente}.pdf`
                      )
                    }
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700 sm:w-auto"
                  >
                    Imprimir / Descargar Resumen QR (PDF)
                  </button>
                  {expediente.codigo_preregistro && expediente.postulante?.ci && (
                    <a
                      href={urlComprobanteQr}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 w-full items-center justify-center rounded-md border border-emerald-600 bg-white px-3 py-2 text-center text-xs font-semibold text-emerald-700 hover:bg-emerald-50 sm:w-auto"
                    >
                      Comprobante Pre-Registro QR
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <p>
                  <span className="font-medium text-slate-500">C.I.:</span>{' '}
                  <span translate="no" className="notranslate font-semibold text-slate-800">
                    {expediente.postulante?.ci || '—'}
                  </span>
                </p>
                <p>
                  <span className="font-medium text-slate-500">Origen:</span>{' '}
                  <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {expediente.origen || '—'}
                  </span>
                </p>
                <p>
                  <span className="font-medium text-slate-500">Estado:</span>{' '}
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                    {expediente.estado}
                  </span>
                </p>
                <p>
                  <span className="font-medium text-slate-500">Código pre-registro:</span>{' '}
                  <span translate="no" className="notranslate font-mono text-xs font-semibold text-slate-800">
                    {expediente.codigo_preregistro || '—'}
                  </span>
                </p>
              </div>

              <p className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs text-sky-900">
                Los datos recuperados de la base de datos por C.I. (Secciones 3, 4 y registros previos) se muestran bloqueados en modo lectura para evitar sobrescrituras accidentales; puede completar los campos vacíos en cada pestaña.
              </p>

              <BarraPestanasFicha activa={tabExpediente} onChange={setTabExpediente} />

              <FichaPostulanteForm
                section={tabExpediente}
                value={fichaActual}
                onChange={actualizarFichaActual}
                carreras={catalogo.carreras}
                idCarrera={carreraConfirmarId || expediente.id_carrera || ''}
                onCareerChange={cambiarCarreraConfirmar}
                disabled={cerrado}
                camposBloqueados={camposBloqueadosExpediente}
                extraSeccion2={(
                  <label className="text-sm">
                    <span className="mb-1 block font-medium text-current opacity-80">Gestión</span>
                    <input
                      readOnly
                      value={expediente.gestion?.nombre ?? '—'}
                      className="min-h-11 w-full cursor-not-allowed rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-slate-600"
                    />
                  </label>
                )}
              />

              <NavegacionPestanasFicha activa={tabExpediente} onChange={setTabExpediente} />

              {expediente.codigo_expediente && (
                <div className="rounded-md border border-green-200 bg-green-50 p-3">
                  <span className="text-xs font-semibold uppercase tracking-wide text-green-700">
                    Código de expediente
                  </span>
                  <p translate="no" className="notranslate mt-1 break-all font-mono text-xl font-bold text-green-800">
                    {expediente.codigo_expediente}
                  </p>
                  {expediente.ubicacion_archivo && (
                    <p className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 break-words rounded bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">
                      <span>Archivo Físico asignado:</span>
                      <span translate="no" className="notranslate break-words">
                        {expediente.ubicacion_archivo.etiqueta} ({expediente.ubicacion_archivo.posicion})
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Lista de requisitos y archivos digitales subidos */}
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-800">
                    Requisitos del expediente y carga digital
                  </h3>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                    {totalDigitales} de {documentos.length} con archivo digital
                  </span>
                </div>

                <div
                  role="note"
                  className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
                >
                  <strong>Importante:</strong> Todos estos requisitos físicos deben entregarse ordenados dentro de un <strong>folder amarillo</strong> en Ventanilla de la FICH junto con tu código de Pre-Registro.
                </div>

                {documentos.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No hay requisitos asociados a este expediente.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-sm">
                    {documentos.map((doc) => {
                      const nombreReq =
                        doc.nombre_requisito_historico ||
                        doc.nombre_requisito_snapshot ||
                        doc.requisito?.nombre ||
                        'Documento';
                      const obligatorio =
                        doc.obligatorio_requisito_historico ??
                        doc.obligatorio_snapshot ??
                        doc.requisito?.obligatorio ??
                        false;
                      const tieneDigital = Boolean(doc.archivo_digital);
                      const puedeAdjuntar =
                        !cerrado && (doc.estado === 'PENDIENTE' || doc.estado === 'RECIBIDO');
                      const abiertoAdjuntar = docAdjuntandoId === doc.id_documento;

                      return (
                        <li
                          key={doc.id_documento}
                          className="space-y-2.5 py-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <span className="break-words font-medium text-slate-800">{nombreReq}</span>
                              <span
                                className={`ml-2 rounded px-1.5 py-0.5 text-[11px] ${
                                  obligatorio
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {obligatorio ? 'Obligatorio' : 'Opcional'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {tieneDigital ? (
                                <>
                                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                                    Digital subido
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => abrirDocumentoPrivado(doc)}
                                    className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                  >
                                    Ver / Descargar
                                  </button>
                                </>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                                  Sin archivo digital
                                </span>
                              )}

                              {puedeAdjuntar && (
                                <button
                                  type="button"
                                  disabled={Boolean(subiendoDocId)}
                                  onClick={() =>
                                    setDocAdjuntandoId(abiertoAdjuntar ? '' : doc.id_documento)
                                  }
                                  className="min-h-8 rounded border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                                >
                                  {abiertoAdjuntar
                                    ? 'Cancelar'
                                    : tieneDigital
                                      ? 'Reemplazar Archivo'
                                      : 'Adjuntar Archivo'}
                                </button>
                              )}

                              <EstadoBadge
                                estado={doc.estado}
                                label={doc.estado}
                              />
                            </div>
                          </div>

                          {abiertoAdjuntar && puedeAdjuntar && (
                            <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                              <SelectorArchivoDoble
                                optimizando={subiendoDocId === doc.id_documento}
                                disabled={Boolean(subiendoDocId)}
                                textoAyuda={
                                  subiendoDocId === doc.id_documento
                                    ? 'Subiendo archivo…'
                                    : 'PDF máx. 5 MB o imagen · se guarda de inmediato'
                                }
                                onSeleccionarArchivo={(file) => {
                                  void adjuntarArchivoExistente(doc, file);
                                }}
                              />
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {!cerrado && (
                <BloqueGabineteArchivo
                  titulo="Anexo del Operador · Ubicación en Archivo Físico"
                  value={archivoConfirmar}
                  onChange={setArchivoConfirmar}
                  disabled={confirmando}
                />
              )}

              {!cerrado && !confirmado && gestionExp && !gestionExpVigente && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
                >
                  <p className="font-semibold">
                    La gestión{' '}
                    <span translate="no" className="notranslate">{gestionExp.nombre}</span>{' '}
                    no está vigente ({formatearRangoGestion(gestionExp)}).
                  </p>
                  <p className="mt-1 text-xs">
                    No se puede confirmar y generar expediente hasta el{' '}
                    <span translate="no" className="notranslate font-semibold">
                      {formatearFechaCorta(gestionExp.fecha_inicio)}
                    </span>{' '}
                    o hasta activar el override manual en Catálogo Académico.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                {!cerrado && !confirmado && (
                  <Boton
                    variant="exito"
                    size="md"
                    onClick={confirmar}
                    disabled={confirmando || !gestionExpVigente}
                    className="w-full sm:w-auto"
                  >
                    {confirmando ? 'Recibiendo...' : 'Recibir'}
                  </Boton>
                )}
                {!cerrado && expediente.estado !== 'OBSERVADO' && (
                  <Boton
                    variant="peligro"
                    size="md"
                    onClick={abrirModalRechazar}
                    disabled={confirmando || rechazando}
                    className="w-full sm:w-auto"
                  >
                    Rechazar
                  </Boton>
                )}
                <Boton
                  variant="primario"
                  size="md"
                  onClick={irARevisionDocumentos}
                  className="w-full sm:w-auto"
                >
                  Ir a Revisión de Documentos
                </Boton>
              </div>
            </div>
          )}

          {modalRechazar && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-modal-rechazar"
            >
              <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl sm:p-6">
                <h2 id="titulo-modal-rechazar" className="text-lg font-bold text-slate-900">
                  Rechazar expediente en ventanilla
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Según la regla de negocio RN-04, no existe un estado <strong>RECHAZADO</strong> separado.
                  El expediente pasará a estado <strong>OBSERVADO</strong> con motivo{' '}
                  <em>&quot;Rechazado en ventanilla&quot;</em> y quedará registrado en auditoría.
                </p>
                <label className="mt-4 block text-sm font-medium text-slate-700">
                  Motivo del rechazo *
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={motivoRechazo}
                    onChange={(e) => {
                      setMotivoRechazo(e.target.value);
                      if (errorRechazo) setErrorRechazo('');
                    }}
                    placeholder="Indique el motivo por el cual se rechaza en ventanilla (mín. 5 caracteres)..."
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </label>
                {errorRechazo && (
                  <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
                    {errorRechazo}
                  </p>
                )}
                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Boton
                    variant="secundario"
                    size="sm"
                    disabled={rechazando}
                    onClick={cerrarModalRechazar}
                  >
                    Cancelar
                  </Boton>
                  <Boton
                    variant="peligro"
                    size="sm"
                    disabled={rechazando}
                    onClick={confirmarRechazo}
                  >
                    {rechazando ? 'Registrando...' : 'Confirmar rechazo'}
                  </Boton>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
