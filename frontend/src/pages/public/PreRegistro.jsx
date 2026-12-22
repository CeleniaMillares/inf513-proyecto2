import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  getCarreras,
  getGestiones,
  getRequisitosPorCarrera,
} from '../../services/catalogoService';
import FichaPostulanteForm, {
  crearFichaInicial,
} from '../../components/formularios/FichaPostulanteForm';
import StepperPreRegistro, {
  PASOS_PREREGISTRO,
} from '../../components/formularios/StepperPreRegistro';
import {
  PanelAyudaContextual,
  PREGUNTAS_AYUDA_PREREGISTRO,
  TooltipAyudaInline,
} from '../../components/formularios/AyudaContextualPreRegistro';
import ModalConfirmacionPreRegistro from '../../components/formularios/ModalConfirmacionPreRegistro';
import {
  registrarPreregistro,
  urlComprobantePublico,
} from '../../services/preregistroService';
import SelectorArchivoDoble from '../../components/formularios/SelectorArchivoDoble';
import { prepararArchivoSubida } from '../../utils/archivoSubida';
import {
  esEdadValida,
  esNombreValido,
  guardarBorradorPreregistro,
  leerBorradorPreregistro,
  limpiarBorradorPreregistro,
  marcarAvisoBorradorMostrado,
  MENSAJE_EDAD_INVALIDA,
  MENSAJE_NOMBRE_INVALIDO,
  tieneDatosEnFormulario,
  traducirErrorPreregistro,
  yaSeMostroAvisoBorrador,
} from '../../utils/preregistroUx';
import {
  esGestionVencida,
  esGestionVigente,
  esMedicinaCarrera,
  filtrarGestionesCompatibles,
  formatearFechaCorta,
  seleccionarGestionPreferida,
} from '../../utils/gestionCalendario';

const TAMANO_MAXIMO = 2 * 1024 * 1024;
const MENSAJE_SALIDA = '¿Seguro que quieres salir? Perderás los datos no guardados.';
const AYUDA_POR_ID = Object.fromEntries(
  PREGUNTAS_AYUDA_PREREGISTRO.map((item) => [item.id, item])
);

function formatearTamanoArchivo(bytes) {
  const num = Number(bytes) || 0;
  if (num >= 1024 * 1024) {
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(num / 1024))} KB`;
}

function etiquetaGestion(gestion) {
  if (!gestion) return '—';
  const tipo = String(gestion.tipo || 'SEMESTRAL').toUpperCase() === 'ANUAL' ? 'Anual' : 'Semestral';
  return `${gestion.nombre} — ${tipo}`;
}

function esGestionAnual(gestion) {
  const tipo = String(gestion?.tipo ?? '').trim().toUpperCase();
  if (tipo === 'ANUAL') return true;
  if (tipo === 'SEMESTRAL') return false;

  const nombre = String(gestion?.nombre ?? '').trim();
  if (nombre) {
    if (/anual/i.test(nombre)) return true;
    if (!nombre.includes('/')) return true;
  }
  if (gestion?.fecha_inicio && gestion?.fecha_fin) {
    const inicio = new Date(gestion.fecha_inicio);
    const fin = new Date(gestion.fecha_fin);
    if (!Number.isNaN(inicio.getTime()) && !Number.isNaN(fin.getTime())) {
      return (fin - inicio) / 86400000 >= 300;
    }
  }
  return false;
}

function parsearPeriodoGestion(gestion) {
  if (!gestion) return { semestre: '', anio: '' };
  const nombre = String(gestion.nombre ?? '').trim();
  if (nombre.includes('/')) {
    const [sem, anio] = nombre.split('/', 2);
    return { semestre: (sem ?? '').trim(), anio: (anio ?? '').trim() };
  }
  const matchAnio = nombre.match(/\b(20\d{2})\b/);
  if (matchAnio) {
    return {
      semestre: esGestionAnual(gestion) ? 'ANUAL' : '',
      anio: matchAnio[1],
    };
  }
  if (gestion.fecha_inicio) {
    const fecha = new Date(gestion.fecha_inicio);
    if (!Number.isNaN(fecha.getTime())) {
      return {
        semestre: esGestionAnual(gestion) ? 'ANUAL' : '1',
        anio: String(fecha.getFullYear()),
      };
    }
  }
  return { semestre: nombre, anio: '' };
}

export default function PreRegistro() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const carreraSeleccionada = searchParams.get('carrera') || '';
  const [paso, setPaso] = useState(1);
  const [carreras, setCarreras] = useState([]);
  const [gestiones, setGestiones] = useState([]);
  const [requisitosCarrera, setRequisitosCarrera] = useState([]);
  const [avisoFisico, setAvisoFisico] = useState(
    'Todos los requisitos físicos deben entregarse dentro de un folder amarillo en Ventanilla de la FICH.'
  );
  const [cargandoRequisitos, setCargandoRequisitos] = useState(false);
  const [error, setError] = useState('');
  const [necesitaRecarga, setNecesitaRecarga] = useState(false);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [optimizando, setOptimizando] = useState('');
  const [resultado, setResultado] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [mostrarModalSalir, setMostrarModalSalir] = useState(false);
  const [borradorPendiente, setBorradorPendiente] = useState(() =>
    yaSeMostroAvisoBorrador() ? null : leerBorradorPreregistro()
  );
  const [archivos, setArchivos] = useState({});
  const [erroresArchivos, setErroresArchivos] = useState({});
  const [datosFormulario, setDatosFormulario] = useState(() => crearFichaInicial());
  const [form, setForm] = useState({
    ci: '',
    nombres: '',
    apellidos: '',
    email: '',
    telefono: '',
    colegio_procedencia: '',
    id_carrera: carreraSeleccionada,
    id_gestion: '',
  });

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const [carrerasData, gestionesData] = await Promise.all([
          getCarreras(),
          getGestiones(),
        ]);
        if (!activo) return;
        const listaCarreras = carrerasData ?? [];
        const listaGestiones = (gestionesData ?? []).filter(
          (gestion) => gestion.activa && !esGestionVencida(gestion)
        );
        const carrera = listaCarreras.find((item) => item.id_carrera === carreraSeleccionada);
        const gestionActiva = seleccionarGestionPreferida(listaGestiones, carrera);
        setCarreras(listaCarreras);
        setGestiones(listaGestiones);
        setForm((actual) => ({
          ...actual,
          id_carrera: carrera?.id_carrera ?? '',
          id_gestion: gestionActiva?.id_gestion ?? '',
        }));
        if (carrera) {
          setDatosFormulario((actual) => ({
            ...actual,
            carrera: {
              ...actual.carrera,
              codigo_carrera: carrera.codigo ?? '',
              plan_carrera: carrera.plan ?? '',
              nombre_carrera: carrera.nombre ?? '',
              lugar_provincia_estudiar: 'Camiri',
            },
          }));
        }
      } catch (errorCarga) {
        if (activo) {
          const traducido = traducirErrorPreregistro(
            errorCarga,
            'No se pudieron cargar los catálogos académicos.'
          );
          setError(traducido.mensaje);
          if (traducido.datosObsoletos) {
            limpiarBorradorPreregistro();
            setNecesitaRecarga(true);
          }
        }
      } finally {
        if (activo) setCargandoCatalogo(false);
      }
    })();

    return () => {
      activo = false;
    };
  }, [carreraSeleccionada]);

  useEffect(() => {
    if (!form.id_carrera) {
      setRequisitosCarrera([]);
      return undefined;
    }

    let activo = true;
    setCargandoRequisitos(true);
    getRequisitosPorCarrera(form.id_carrera)
      .then((res) => {
        if (!activo) return;
        setRequisitosCarrera(Array.isArray(res?.requisitos) ? res.requisitos : []);
        if (res?.aviso_fisico) {
          setAvisoFisico(res.aviso_fisico);
        }
      })
      .catch(() => {
        if (!activo) return;
        setRequisitosCarrera([]);
      })
      .finally(() => {
        if (activo) setCargandoRequisitos(false);
      });

    return () => {
      activo = false;
    };
  }, [form.id_carrera]);

  const carreraActual = carreras.find((carrera) => carrera.id_carrera === form.id_carrera);
  const gestionesCompatibles = useMemo(
    () =>
      filtrarGestionesCompatibles(gestiones, carreraActual).filter(
        (gestion) => !esGestionVencida(gestion)
      ),
    [gestiones, carreraActual]
  );
  const esCarreraSoloPrimerPeriodo = Boolean(
    carreraActual &&
      (String(carreraActual.tipo ?? '').toUpperCase() === 'ANUAL' || esMedicinaCarrera(carreraActual))
  );
  const sinGestionCompatible = Boolean(carreraActual) && gestionesCompatibles.length === 0;
  const gestionActual =
    gestionesCompatibles.find((gestion) => gestion.id_gestion === form.id_gestion) ??
    gestiones.find((gestion) => gestion.id_gestion === form.id_gestion) ??
    null;
  const gestionVigenteActual = gestionActual ? esGestionVigente(gestionActual) : true;
  const esMedicina = Boolean(
    carreraActual &&
      (String(carreraActual.codigo ?? '').trim() === '129' ||
        /medicina/i.test(carreraActual.nombre ?? ''))
  );
  const requisitos = useMemo(() => {
    if (Array.isArray(requisitosCarrera) && requisitosCarrera.length > 0) {
      return requisitosCarrera.filter((requisito) => requisito.activo !== false);
    }
    const listaCarrera = carreraActual?.requisitos;
    if (Array.isArray(listaCarrera) && listaCarrera.length > 0) {
      return listaCarrera.filter((requisito) => requisito.activo !== false);
    }
    return [];
  }, [requisitosCarrera, carreraActual]);
  const requisitosObligatoriosFaltantes = requisitos
    .filter((requisito) => requisito.obligatorio && !archivos[requisito.id_requisito])
    .map((requisito) => requisito.nombre);
  const pasoActualInfo = PASOS_PREREGISTRO[paso - 1] ?? PASOS_PREREGISTRO[0];
  const carreraPreseleccionada = Boolean(
    carreraSeleccionada && carreras.some((carrera) => carrera.id_carrera === carreraSeleccionada)
  );

  const cambiarFicha = (siguiente) => {
    if (borradorPendiente) setBorradorPendiente(null);
    setDatosFormulario(siguiente);
    const persona = siguiente.datos_personales;
    const identidad = siguiente.documento_identidad;
    const apellidos = [persona.apellido_paterno, persona.apellido_materno].filter(Boolean).join(' ').trim();
    setForm((actual) => ({
      ...actual,
      ci: identidad.ci ?? actual.ci,
      nombres: persona.nombres ?? actual.nombres,
      apellidos: apellidos || actual.apellidos,
      email: persona.email ?? actual.email,
      telefono: persona.celular ?? actual.telefono,
      colegio_procedencia: siguiente.unidad_educativa.nombre_unidad_educativa ?? actual.colegio_procedencia,
    }));
  };

  const cambiarCarrera = (idCarrera) => {
    if (borradorPendiente) setBorradorPendiente(null);
    const carrera = carreras.find((item) => item.id_carrera === idCarrera);
    const gestionRecomendada = seleccionarGestionPreferida(gestiones, carrera);
    setArchivos({});
    setErroresArchivos({});
    setForm((actual) => ({
      ...actual,
      id_carrera: idCarrera,
      id_gestion: gestionRecomendada?.id_gestion ?? '',
    }));
    setDatosFormulario((actual) => ({
      ...actual,
      carrera: {
        ...actual.carrera,
        codigo_carrera: carrera?.codigo ?? '',
        plan_carrera: carrera?.plan ?? '',
        nombre_carrera: carrera?.nombre ?? '',
        lugar_provincia_estudiar: 'Camiri',
      },
    }));
  };

  const validarSeccion = (numero) => {
    if (numero === 1) {
      if (!datosFormulario.forma_ingreso) return 'Seleccione una forma de ingreso para continuar.';
      if (
        datosFormulario.forma_ingreso === 'OTRAS'
        && !datosFormulario.otra_forma_ingreso?.trim()
      ) {
        return 'Especifique la modalidad o resolución de ingreso seleccionada.';
      }
    }

    if (numero === 2) {
      if (!form.id_carrera) {
        return 'Seleccione una carrera para continuar.';
      }
      if (sinGestionCompatible && esCarreraSoloPrimerPeriodo) {
        return 'En el segundo semestre (2/YYYY) solo se habilitan carreras semestralizadas. Para carreras anualizadas o Medicina, espere la gestión 1/YYYY.';
      }
      if (!form.id_gestion) {
        return 'No hay un periodo académico activo disponible para completar el pre-registro.';
      }
    }

    if (numero === 3) {
      if (!datosFormulario.datos_personales.apellido_paterno?.trim()) {
        return 'El apellido paterno es obligatorio.';
      }
      if (!esNombreValido(datosFormulario.datos_personales.apellido_paterno)) {
        return MENSAJE_NOMBRE_INVALIDO;
      }
      if (
        datosFormulario.datos_personales.apellido_materno?.trim()
        && !esNombreValido(datosFormulario.datos_personales.apellido_materno)
      ) {
        return MENSAJE_NOMBRE_INVALIDO;
      }
      if (!datosFormulario.datos_personales.nombres?.trim()) return 'Los nombres son obligatorios.';
      if (!esNombreValido(datosFormulario.datos_personales.nombres)) {
        return MENSAJE_NOMBRE_INVALIDO;
      }
      if (!datosFormulario.seguro_salud.tiene_seguro) {
        return 'Indique si tiene seguro de salud.';
      }
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        return 'Ingrese un correo electrónico válido.';
      }
      if (form.email && !form.email.toLowerCase().endsWith('@gmail.com')) {
        return 'El correo electrónico debe pertenecer a @gmail.com.';
      }
    }

    if (numero === 4) {
      if (!datosFormulario.documento_identidad.tipo_documento) {
        return 'Seleccione Nacional o Extranjero.';
      }
      if (!datosFormulario.documento_identidad.ci?.trim()) {
        return 'El número de carnet de identidad o pasaporte es obligatorio.';
      }
      if (
        datosFormulario.documento_identidad.fecha_nacimiento
        && !esEdadValida(datosFormulario.documento_identidad.fecha_nacimiento)
      ) {
        return MENSAJE_EDAD_INVALIDA;
      }
    }

    if (numero === 5) {
      if (!datosFormulario.direccion_actual.avenida?.trim()) return 'La avenida es obligatoria.';
    }

    return '';
  };

  const siguiente = () => {
    if (borradorPendiente) setBorradorPendiente(null);
    const mensaje = validarSeccion(paso);
    if (mensaje) {
      setError(mensaje);
      return;
    }
    setError('');
    setPaso((actual) => Math.min(7, actual + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const anterior = () => {
    setError('');
    setPaso((actual) => Math.max(1, actual - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const seleccionarArchivo = async (requisito, archivo) => {
    setError('');
    if (!archivo) {
      setArchivos((actuales) => ({ ...actuales, [requisito.id_requisito]: null }));
      setErroresArchivos((actuales) => {
        const siguientes = { ...actuales };
        delete siguientes[requisito.id_requisito];
        return siguientes;
      });
      return;
    }

    setOptimizando(requisito.id_requisito);
    try {
      const optimizado = await prepararArchivoSubida(archivo, { maxBytes: TAMANO_MAXIMO });
      setArchivos((actuales) => ({ ...actuales, [requisito.id_requisito]: optimizado }));
      setErroresArchivos((actuales) => {
        const siguientes = { ...actuales };
        delete siguientes[requisito.id_requisito];
        return siguientes;
      });
    } catch (errorArchivoOptimizar) {
      const motivo = errorArchivoOptimizar.message || 'No se pudo preparar el archivo seleccionado.';
      setArchivos((actuales) => ({ ...actuales, [requisito.id_requisito]: null }));
      setErroresArchivos((actuales) => ({ ...actuales, [requisito.id_requisito]: motivo }));
      setError(motivo);
    } finally {
      setOptimizando('');
    }
  };

  const tieneDatosSinEnviar = useMemo(
    () => !resultado && tieneDatosEnFormulario(form, datosFormulario),
    [resultado, form, datosFormulario]
  );

  useEffect(() => {
    if (borradorPendiente) {
      marcarAvisoBorradorMostrado();
    }
  }, [borradorPendiente]);

  useEffect(() => {
    if (resultado || borradorPendiente || cargandoCatalogo) return;
    if (!tieneDatosEnFormulario(form, datosFormulario)) return;
    guardarBorradorPreregistro({ paso, form, datosFormulario });
  }, [paso, form, datosFormulario, resultado, borradorPendiente, cargandoCatalogo]);

  useEffect(() => {
    if (!tieneDatosSinEnviar) return undefined;
    const manejarBeforeUnload = (evento) => {
      evento.preventDefault();
      evento.returnValue = MENSAJE_SALIDA;
      return MENSAJE_SALIDA;
    };
    window.addEventListener('beforeunload', manejarBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', manejarBeforeUnload);
    };
  }, [tieneDatosSinEnviar]);

  const continuarBorrador = () => {
    if (!borradorPendiente) return;
    const { paso: pasoGuardado, form: formGuardado, datosFormulario: fichaGuardada } = borradorPendiente;
    const carreraExiste = formGuardado?.id_carrera
      ? carreras.some((item) => item.id_carrera === formGuardado.id_carrera)
      : false;
    const carreraRestaurada = carreraExiste
      ? carreras.find((item) => item.id_carrera === formGuardado.id_carrera)
      : null;
    const gestionExiste = formGuardado?.id_gestion
      ? gestiones.some((item) => item.id_gestion === formGuardado.id_gestion)
      : false;

    const idCarreraFinal = carreraExiste
      ? formGuardado.id_carrera
      : carreraSeleccionada && carreras.some((c) => c.id_carrera === carreraSeleccionada)
        ? carreraSeleccionada
        : '';
    const carreraParaGestion = carreraRestaurada ?? carreras.find((c) => c.id_carrera === idCarreraFinal) ?? null;
    const gestionPreferida = seleccionarGestionPreferida(gestiones, carreraParaGestion);

    setForm((actual) => ({
      ...actual,
      ...formGuardado,
      id_carrera: idCarreraFinal,
      id_gestion: gestionPreferida?.id_gestion ?? '',
    }));
    if (fichaGuardada) {
      setDatosFormulario({
        ...fichaGuardada,
        carrera: {
          ...(fichaGuardada.carrera ?? {}),
          lugar_provincia_estudiar: 'Camiri',
        },
      });
    }
    setPaso(Math.min(Math.max(Number(pasoGuardado) || 1, 1), 7));
    setBorradorPendiente(null);
    setError('');
  };

  const empezarDeNuevo = () => {
    limpiarBorradorPreregistro();
    setBorradorPendiente(null);
    setError('');
  };

  const documentosAdjuntosResumen = useMemo(
    () =>
      requisitos
        .filter((requisito) => archivos[requisito.id_requisito])
        .map((requisito) => ({
          id_requisito: requisito.id_requisito,
          nombreRequisito: requisito.nombre,
          nombreArchivo: archivos[requisito.id_requisito].name,
          tamano: archivos[requisito.id_requisito].size,
        })),
    [requisitos, archivos]
  );

  const abrirConfirmacionEnvio = () => {
    setError('');
    setNecesitaRecarga(false);
    if (requisitosObligatoriosFaltantes.length > 0) {
      setError(`Adjunte los requisitos obligatorios: ${requisitosObligatoriosFaltantes.join(', ')}.`);
      return;
    }
    if (optimizando) {
      setError('Espere a que termine la optimización del archivo.');
      return;
    }
    setMostrarConfirmacion(true);
  };

  const enviar = async () => {
    setError('');
    setNecesitaRecarga(false);
    if (requisitosObligatoriosFaltantes.length > 0) {
      setMostrarConfirmacion(false);
      setError(`Adjunte los requisitos obligatorios: ${requisitosObligatoriosFaltantes.join(', ')}.`);
      return;
    }
    if (optimizando) {
      setMostrarConfirmacion(false);
      setError('Espere a que termine la optimización del archivo.');
      return;
    }

    setCargando(true);
    try {
      const { semestre, anio } = parsearPeriodoGestion(gestionActual);
      const apellidoCompleto = [
        datosFormulario.datos_personales.apellido_paterno,
        datosFormulario.datos_personales.apellido_materno,
      ].filter(Boolean).join(' ').trim();
      const ficha = {
        ...datosFormulario,
        carrera: {
          ...datosFormulario.carrera,
          codigo_carrera: carreraActual?.codigo ?? '',
          plan_carrera: carreraActual?.plan ?? '',
          nombre_carrera: carreraActual?.nombre ?? '',
          lugar_provincia_estudiar: 'Camiri',
        },
        datos_personales: {
          ...datosFormulario.datos_personales,
          nombres: datosFormulario.datos_personales.nombres.trim(),
          apellido_paterno: datosFormulario.datos_personales.apellido_paterno.trim(),
          sem_ingreso: datosFormulario.datos_personales.sem_ingreso || semestre || '',
          anio_ingreso: datosFormulario.datos_personales.anio_ingreso || anio || '',
        },
        documento_identidad: {
          ...datosFormulario.documento_identidad,
          ci: datosFormulario.documento_identidad.ci.trim(),
          grupo_sanguineo: datosFormulario.documento_identidad.grupo_sanguineo || null,
          factor_sanguineo: datosFormulario.documento_identidad.factor_sanguineo || null,
        },
        unidad_educativa: {
          ...datosFormulario.unidad_educativa,
          nombre_unidad_educativa:
            datosFormulario.unidad_educativa.nombre_unidad_educativa || null,
        },
      };
      const documentos = requisitos
        .filter((requisito) => archivos[requisito.id_requisito])
        .map((requisito) => ({
          id_requisito: requisito.id_requisito,
          archivo: archivos[requisito.id_requisito],
        }));
      const data = await registrarPreregistro({
        ...form,
        ci: ficha.documento_identidad.ci,
        nombres: ficha.datos_personales.nombres,
        apellidos: apellidoCompleto,
        email: ficha.datos_personales.email || null,
        telefono: ficha.datos_personales.celular || null,
        colegio_procedencia: ficha.unidad_educativa.nombre_unidad_educativa,
        datos_formulario: ficha,
        documentos,
      });
      limpiarBorradorPreregistro();
      setBorradorPendiente(null);
      setMostrarConfirmacion(false);
      setResultado(data);
    } catch (errorRegistro) {
      setMostrarConfirmacion(false);
      const traducido = traducirErrorPreregistro(
        errorRegistro,
        'No se pudo registrar el pre-registro. Intenta nuevamente.'
      );
      if (traducido.datosObsoletos) {
        limpiarBorradorPreregistro();
        setBorradorPendiente(null);
        setNecesitaRecarga(true);
      }
      setError(traducido.mensaje);
    } finally {
      setCargando(false);
    }
  };

  const copiarCodigo = async () => {
    if (!resultado?.codigo_preregistro) return;
    try {
      await navigator.clipboard.writeText(resultado.codigo_preregistro);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  };

  if (resultado) {
    const codigoPre = resultado.codigo_preregistro;
    const ciConsulta = resultado.postulante?.ci ?? form.ci.trim();
    const nombreGestionResultado = resultado.gestion?.nombre ?? gestionActual?.nombre ?? '';
    const fechaInicioRaw = resultado.gestion?.fecha_inicio ?? gestionActual?.fecha_inicio ?? null;
    const fechaInicioResultado = fechaInicioRaw ? formatearFechaCorta(fechaInicioRaw) : '';
    const mensajePendienteVigencia =
      nombreGestionResultado && fechaInicioResultado
        ? `La gestión ${nombreGestionResultado} inicia el ${fechaInicioResultado}. Acude a ventanilla a partir de esa fecha para formalizar.`
        : resultado.mensaje || '';

    return (
      <div className="theme-page flex-1 flex flex-col">
        <BannerIngreso gestion={nombreGestionResultado} />
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="theme-surface w-full max-w-xl rounded-2xl p-6 text-center shadow-xl sm:p-8">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-3xl font-bold text-emerald-700 sm:h-16 sm:w-16 sm:text-4xl">
              ✓
            </div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              ¡Tu pre-registro fue creado correctamente!
            </h1>
            <p className="mt-2 text-sm text-slate-600">Tu código de pre-registro es:</p>

            <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border-2 border-blue-200 bg-blue-50 p-4 sm:flex-row sm:justify-between">
              <span
                translate="no"
                className="notranslate select-all break-all font-mono text-2xl font-extrabold tracking-wide text-blue-800 sm:text-3xl"
              >
                {codigoPre}
              </span>
              <button
                type="button"
                onClick={copiarCodigo}
                className="min-h-10 shrink-0 rounded-lg border border-blue-300 bg-white px-4 py-2 text-xs font-semibold text-blue-800 shadow-xs hover:bg-blue-100"
              >
                {copiado ? '¡Código copiado!' : 'Copiar código'}
              </button>
            </div>

            <p className="mt-4 text-sm leading-snug text-slate-600">
              Guarda este código junto con tu número de carnet de identidad para consultar el estado de tu trámite y preséntalo en Ventanilla.
            </p>

            {resultado.pendiente_vigencia && mensajePendienteVigencia && (
              <div
                role="status"
                className="mt-4 rounded-lg border-2 border-amber-300 bg-amber-50 p-3.5 text-left text-xs font-semibold text-amber-950"
              >
                {mensajePendienteVigencia}
              </div>
            )}

            <div
              role="note"
              className="mt-4 rounded-lg border-2 border-amber-300 bg-amber-50 p-3.5 text-left text-xs font-medium text-amber-950"
            >
              <strong>Importante:</strong> Todos estos requisitos físicos deben entregarse ordenados dentro de un <strong>folder amarillo</strong> en Ventanilla de la FICH junto con tu código de Pre-Registro.
            </div>

            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a
                href={urlComprobantePublico(codigoPre, ciConsulta)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800"
              >
                Descargar comprobante
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                Imprimir
              </button>
              <Link
                to={`/consulta?codigo=${encodeURIComponent(codigoPre)}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Consultar estado
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                Volver al inicio
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="theme-page min-h-screen">
      <BannerIngreso gestion={gestionActual?.nombre} />
      <div className="px-4 py-8 sm:py-10">
        <div className="theme-surface mx-auto w-full max-w-4xl rounded-xl p-4 shadow-lg sm:p-6 md:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-slate-800 sm:text-2xl">Pre-Registro Web</h1>
              <p className="mt-1 text-sm text-slate-500">Complete las siete secciones para iniciar su trámite.</p>
            </div>
            <div className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800">
              Paso {paso} de 7 — {pasoActualInfo.nombre}
            </div>
          </div>

          <StepperPreRegistro
            pasoActual={paso}
            onIrAPaso={(numero) => {
              setError('');
              setPaso(numero);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          {borradorPendiente && (
            <div
              role="region"
              aria-label="Borrador guardado"
              className="mb-4 flex flex-col gap-3 rounded-lg border border-blue-300 bg-blue-50 p-4 text-sm text-blue-950 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="font-medium">
                Tienes un borrador guardado. ¿Deseas continuar donde lo dejaste?
              </p>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={continuarBorrador}
                  className="min-h-9 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Continuar
                </button>
                <button
                  type="button"
                  onClick={empezarDeNuevo}
                  className="min-h-9 rounded-lg border border-blue-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
                >
                  Empezar de nuevo
                </button>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-4 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              {necesitaRecarga && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="min-h-9 shrink-0 rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                >
                  Recargar página
                </button>
              )}
            </div>
          )}

          {cargandoCatalogo ? (
            <div className="rounded-lg border border-slate-200 p-6 text-sm text-slate-600">
              Cargando carreras, gestiones y trámites disponibles…
            </div>
          ) : (
            <>
              {paso === 4 && (
                <div className="mb-3">
                  <TooltipAyudaInline
                    pregunta={AYUDA_POR_ID.ci.pregunta}
                    respuesta={AYUDA_POR_ID.ci.respuesta}
                  />
                </div>
              )}

              {paso <= 6 && (
                <FichaPostulanteForm
                  value={datosFormulario}
                  onChange={cambiarFicha}
                  section={paso}
                  carreras={carreras}
                  idCarrera={form.id_carrera}
                  onCareerChange={cambiarCarrera}
                  carreraPreseleccionada={carreraPreseleccionada}
                  extraSeccion2={(
                    <div className="space-y-3 md:col-span-2 lg:col-span-3">
                      <div className="block text-sm">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <label htmlFor="select-gestion-preregistro" className="font-medium text-current opacity-85">
                            Gestión académica
                            {!form.id_gestion && (
                              <span className="ml-1 font-bold text-red-600" aria-hidden="true">*</span>
                            )}
                          </label>
                          <TooltipAyudaInline
                            pregunta={AYUDA_POR_ID.gestion.pregunta}
                            respuesta={AYUDA_POR_ID.gestion.respuesta}
                          />
                        </div>
                        <input
                          id="select-gestion-preregistro"
                          type="text"
                          readOnly
                          aria-readonly="true"
                          className="min-h-11 w-full cursor-not-allowed rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-medium text-slate-700"
                          value={
                            gestionActual
                              ? etiquetaGestion(gestionActual)
                              : sinGestionCompatible
                                ? 'Sin periodo académico compatible disponible'
                                : 'Se asigna automáticamente según la carrera'
                          }
                        />
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          La gestión académica se asigna automáticamente según la fecha actual y el régimen de tu carrera (Semestral o Anual).
                        </p>
                      </div>
                      {sinGestionCompatible && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-900"
                        >
                          {esCarreraSoloPrimerPeriodo
                            ? 'En el segundo semestre (2/YYYY) solo se habilitan carreras semestralizadas. Para carreras anualizadas o Medicina, espere la gestión 1/YYYY.'
                            : 'No hay un periodo académico vigente o próximo compatible para la carrera seleccionada.'}
                        </div>
                      )}
                      {gestionActual && !gestionVigenteActual && (
                        <div
                          role="note"
                          className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
                        >
                          La gestión{' '}
                          <span translate="no" className="notranslate font-bold">{gestionActual.nombre}</span>{' '}
                          inicia el{' '}
                          <span translate="no" className="notranslate font-bold">
                            {formatearFechaCorta(gestionActual.fecha_inicio)}
                          </span>
                          . Tu pre-registro quedará pendiente hasta esa fecha.
                        </div>
                      )}
                    </div>
                  )}
                />
              )}

              {paso === 7 && (
                <div className="space-y-5">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                    <h2 className="mb-3 font-semibold text-slate-800">Resumen de inscripción</h2>
                    <div className="grid grid-cols-1 gap-2 break-words md:grid-cols-2">
                      <p><span className="font-medium">Postulante:</span> {form.nombres} {form.apellidos}</p>
                      <p><span className="font-medium">Número de carnet de identidad:</span> <span translate="no" className="notranslate">{form.ci}</span></p>
                      <p><span className="font-medium">Carrera:</span> {carreraActual?.nombre ?? '—'}</p>
                      <p><span className="font-medium">Gestión:</span> {gestionActual?.nombre ?? '—'}</p>
                      <p className="md:col-span-2"><span className="font-medium">Trámite oficial:</span> Trámite Oficial de Ingreso Libre</p>
                    </div>
                  </div>
                  {gestionActual && !gestionVigenteActual && (
                    <div
                      role="note"
                      className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs font-medium text-amber-950"
                    >
                      La gestión{' '}
                      <span translate="no" className="notranslate font-bold">{gestionActual.nombre}</span>{' '}
                      inicia el{' '}
                      <span translate="no" className="notranslate font-bold">
                        {formatearFechaCorta(gestionActual.fecha_inicio)}
                      </span>
                      . Tu pre-registro quedará pendiente hasta esa fecha.
                    </div>
                  )}

                  <section className="rounded-xl border border-slate-200 p-4 sm:p-5">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-slate-800">Requisitos del trámite</h2>
                      {esMedicina && (
                        <span className="rounded-lg bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800 sm:rounded-full sm:py-0.5">
                          Requisitos exclusivos para Medicina (<span translate="no" className="notranslate">129-1</span>)
                        </span>
                      )}
                    </div>
                    <p className="mb-3 text-sm text-slate-600">
                      Sube una imagen clara y completa de cada documento. Los formatos permitidos son JPG, PNG o PDF (máximo 2 MB por archivo).
                    </p>
                    <div className="mb-3 flex flex-wrap gap-2">
                      <TooltipAyudaInline
                        pregunta={AYUDA_POR_ID.documentos.pregunta}
                        respuesta={AYUDA_POR_ID.documentos.respuesta}
                      />
                      <TooltipAyudaInline
                        pregunta={AYUDA_POR_ID.sin_documento.pregunta}
                        respuesta={AYUDA_POR_ID.sin_documento.respuesta}
                      />
                    </div>
                    <div
                      role="note"
                      className="mb-4 rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
                    >
                      <strong>Importante:</strong> {avisoFisico}
                    </div>
                    {cargandoRequisitos ? (
                      <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">
                        Cargando requisitos configurados para la carrera seleccionada…
                      </p>
                    ) : requisitos.length === 0 ? (
                      <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
                        El trámite seleccionado no tiene requisitos digitales configurados.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {requisitos.map((requisito) => {
                          const archivo = archivos[requisito.id_requisito];
                          const errorArchivo = erroresArchivos[requisito.id_requisito] || '';
                          const estadoArchivo = errorArchivo
                            ? 'INVALIDO'
                            : archivo
                              ? 'CARGADO'
                              : 'PENDIENTE';

                          return (
                            <div
                              key={requisito.id_requisito}
                              className={`grid grid-cols-1 gap-3 rounded-lg border p-3.5 md:grid-cols-2 md:items-center ${
                                estadoArchivo === 'INVALIDO'
                                  ? 'border-rose-300 bg-rose-50/40'
                                  : estadoArchivo === 'CARGADO'
                                    ? 'border-emerald-300 bg-emerald-50/30'
                                    : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div className="min-w-0 space-y-1 text-sm">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">{requisito.nombre}</span>
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    requisito.obligatorio
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}>
                                    {requisito.obligatorio ? 'Obligatorio' : 'Opcional'}
                                  </span>
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    estadoArchivo === 'INVALIDO'
                                      ? 'bg-rose-100 text-rose-800'
                                      : estadoArchivo === 'CARGADO'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-900'
                                  }`}>
                                    {estadoArchivo === 'INVALIDO'
                                      ? 'Archivo inválido'
                                      : estadoArchivo === 'CARGADO'
                                        ? 'Archivo cargado'
                                        : 'Pendiente'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600">
                                  Formatos permitidos: <strong>JPG, PNG o PDF</strong> · Tamaño máximo: <strong>Máximo 2 MB</strong>
                                </p>
                                <p className="text-xs text-slate-500">
                                  Sube una imagen clara y completa del documento.
                                </p>
                                {requisito.descripcion && (
                                  <p className="text-xs font-normal text-slate-500">{requisito.descripcion}</p>
                                )}
                                {estadoArchivo === 'CARGADO' && archivo && (
                                  <p className="break-all text-xs font-medium text-emerald-800">
                                    ✓ {archivo.name} ({formatearTamanoArchivo(archivo.size)})
                                  </p>
                                )}
                                {estadoArchivo === 'INVALIDO' && (
                                  <p role="alert" className="text-xs font-medium text-rose-800">
                                    {errorArchivo}
                                  </p>
                                )}
                              </div>
                              <SelectorArchivoDoble
                                archivo={archivo}
                                optimizando={optimizando === requisito.id_requisito}
                                disabled={Boolean(optimizando) || cargando}
                                ocultarResumenArchivo
                                textoAyuda=""
                                onSeleccionarArchivo={(file) => {
                                  void seleccionarArchivo(requisito, file);
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {requisitosObligatoriosFaltantes.length > 0 && (
                      <p role="status" className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950">
                        Para finalizar, adjunte: {requisitosObligatoriosFaltantes.join(', ')}.
                      </p>
                    )}
                  </section>
                </div>
              )}

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                {paso === 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (tieneDatosSinEnviar) {
                        setMostrarModalSalir(true);
                      } else {
                        navigate('/');
                      }
                    }}
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-500 bg-white px-4 py-2 text-center text-sm font-semibold text-slate-900 hover:bg-slate-100"
                  >
                    Volver
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={anterior}
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
                  >
                    Anterior
                  </button>
                )}
                {paso < 7 ? (
                  <button
                    type="button"
                    onClick={siguiente}
                    disabled={cargando}
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    Siguiente
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={abrirConfirmacionEnvio}
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-slate-500 disabled:text-white"
                    disabled={cargando || Boolean(optimizando) || requisitosObligatoriosFaltantes.length > 0}
                  >
                    {cargando ? 'Registrando…' : 'Finalizar y Registrar Pre-Registro'}
                  </button>
                )}
              </div>

              <PanelAyudaContextual pasoActual={paso} />

              <ModalConfirmacionPreRegistro
                abierto={mostrarConfirmacion}
                enviando={cargando}
                nombreCompleto={`${datosFormulario.datos_personales.nombres || form.nombres} ${[datosFormulario.datos_personales.apellido_paterno, datosFormulario.datos_personales.apellido_materno].filter(Boolean).join(' ') || form.apellidos}`.trim()}
                ci={datosFormulario.documento_identidad.ci || form.ci}
                carreraNombre={carreraActual?.nombre ?? '—'}
                gestionEtiqueta={etiquetaGestion(gestionActual)}
                documentosAdjuntos={documentosAdjuntosResumen}
                onCancelar={() => setMostrarConfirmacion(false)}
                onConfirmar={enviar}
              />

              {mostrarModalSalir && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="titulo-modal-salir"
                >
                  <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                    <h2 id="titulo-modal-salir" className="text-lg font-bold text-slate-900">
                      Confirmar salida
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">{MENSAJE_SALIDA}</p>
                    <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setMostrarModalSalir(false)}
                        className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Quedarme
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="min-h-10 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                      >
                        Salir
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function BannerIngreso({ gestion }) {
  return (
    <div className="theme-banner w-full px-4 py-3 text-center text-sm font-semibold shadow">
      Bienvenido al Ingreso Libre Planificado{gestion ? ` - Gestión ${gestion}` : ''}
    </div>
  );
}
