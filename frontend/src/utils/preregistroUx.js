export const CLAVE_BORRADOR_PREREGISTRO = 'preregistro_borrador_v1';
export const CLAVE_BORRADOR_AVISO_MOSTRADO = 'borrador_aviso_mostrado';
export const REGEX_NOMBRE_SIN_NUMEROS = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]+$/;
export const MENSAJE_NOMBRE_INVALIDO = 'El nombre solo puede contener letras, tildes y ñ.';
export const MENSAJE_EDAD_INVALIDA = 'La edad debe estar entre 15 y 80 años.';

export function esNombreValido(valor) {
  const texto = String(valor ?? '').trim();
  if (!texto) return true;
  return REGEX_NOMBRE_SIN_NUMEROS.test(texto);
}

export function calcularEdad(fechaIso, referencia = new Date()) {
  const texto = String(fechaIso ?? '').trim();
  const match = texto.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const fecha = new Date(anio, mes - 1, dia);
  if (
    Number.isNaN(fecha.getTime()) ||
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia
  ) {
    return null;
  }

  let edad = referencia.getFullYear() - anio;
  const mesRef = referencia.getMonth() + 1;
  const diaRef = referencia.getDate();
  if (mesRef < mes || (mesRef === mes && diaRef < dia)) {
    edad -= 1;
  }
  return edad;
}

export function esEdadValida(fechaIso, min = 15, max = 80, referencia = new Date()) {
  if (!String(fechaIso ?? '').trim()) return true;
  const edad = calcularEdad(fechaIso, referencia);
  return edad !== null && edad >= min && edad <= max;
}

export function rangoFechasNacimiento(minEdad = 15, maxEdad = 80, referencia = new Date()) {
  const formatear = (fecha) => {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };
  const fechaMin = new Date(referencia.getFullYear() - maxEdad, referencia.getMonth(), referencia.getDate());
  const fechaMax = new Date(referencia.getFullYear() - minEdad, referencia.getMonth(), referencia.getDate());
  return {
    min: formatear(fechaMin),
    max: formatear(fechaMax),
  };
}

const PATRON_TECNICO =
  /The selected|field is required|must be|SQLSTATE|PDOException|ErrorException|Stack trace|invalid uuid|Call to undefined/i;

export function traducirErrorPreregistro(
  error,
  porDefecto = 'Ocurrió un error al procesar tu solicitud. Recarga la página e intenta nuevamente.'
) {
  if (!error) {
    return { mensaje: porDefecto, datosObsoletos: false };
  }

  const status = error?.response?.status;
  const esErrorRed =
    !error?.response &&
    (error?.message === 'Network Error' ||
      error?.code === 'ERR_NETWORK' ||
      error?.code === 'ECONNABORTED' ||
      !status);

  if (esErrorRed) {
    return {
      mensaje: 'No se pudo conectar con el servidor. Verifica tu conexión e intenta nuevamente.',
      datosObsoletos: false,
    };
  }

  if (status >= 500) {
    return {
      mensaje: 'Ocurrió un error en el servidor. Intenta nuevamente en unos minutos.',
      datosObsoletos: false,
    };
  }

  const data = error?.response?.data;
  const erroresObj = data?.errors && typeof data.errors === 'object' ? data.errors : {};
  const listaErrores = Object.values(erroresObj).flat().filter(Boolean).map(String);
  const clavesErrores = Object.keys(erroresObj);
  const textoCompleto = [
    data?.mensaje,
    data?.message,
    ...listaErrores,
  ]
    .filter(Boolean)
    .join(' ');

  const requisitoInvalido =
    /selected\s+documentos\.\d+\.id_requisito\s+is\s+invalid/i.test(textoCompleto) ||
    clavesErrores.some(
      (clave) =>
        /^documentos\.\d+\.id_requisito$/.test(clave) &&
        erroresObj[clave]?.some((msg) => /invalid|no existe|inválid/i.test(String(msg)))
    );

  if (requisitoInvalido) {
    return {
      mensaje:
        'Uno o más documentos ya no corresponden a la carrera seleccionada. Recarga el formulario y vuelve a adjuntarlos. La información académica fue actualizada. Recarga esta página para continuar.',
      datosObsoletos: true,
    };
  }

  const carreraInvalida =
    /selected\s+id_carrera\s+is\s+invalid/i.test(textoCompleto) ||
    /La carrera seleccionada no existe/i.test(textoCompleto);

  if (carreraInvalida) {
    return {
      mensaje:
        'La carrera seleccionada ya no está disponible. Recarga la página y elige otra. La información académica fue actualizada. Recarga esta página para continuar.',
      datosObsoletos: true,
    };
  }

  const gestionInvalida =
    /selected\s+id_gestion\s+is\s+invalid/i.test(textoCompleto) ||
    /La gestión seleccionada no existe/i.test(textoCompleto);

  if (gestionInvalida) {
    return {
      mensaje:
        'La gestión seleccionada ya no está disponible. Recarga la página y elige una gestión vigente.',
      datosObsoletos: false,
    };
  }

  if (status === 422) {
    if (listaErrores.length > 0) {
      const unidos = listaErrores.join(' ');
      if (!PATRON_TECNICO.test(unidos)) {
        return { mensaje: unidos, datosObsoletos: false };
      }
      return {
        mensaje: 'Ocurrió un problema al validar los datos ingresados. Recarga la página e intenta nuevamente.',
        datosObsoletos: false,
      };
    }

    const msgCandidato = String(data?.mensaje || data?.message || '').trim();
    if (msgCandidato && !PATRON_TECNICO.test(msgCandidato)) {
      return { mensaje: msgCandidato, datosObsoletos: false };
    }

    return {
      mensaje: 'Ocurrió un problema al validar los datos ingresados. Recarga la página e intenta nuevamente.',
      datosObsoletos: false,
    };
  }

  const msgGeneral = String(data?.mensaje || data?.message || '').trim();
  if (msgGeneral && !PATRON_TECNICO.test(msgGeneral)) {
    return { mensaje: msgGeneral, datosObsoletos: false };
  }

  return { mensaje: porDefecto, datosObsoletos: false };
}

export function tieneDatosEnFormulario(form = {}, datosFormulario = {}) {
  const persona = datosFormulario?.datos_personales ?? {};
  const identidad = datosFormulario?.documento_identidad ?? {};
  const direccion = datosFormulario?.direccion_actual ?? {};
  const unidad = datosFormulario?.unidad_educativa ?? {};

  const textos = [
    form.ci,
    form.nombres,
    form.apellidos,
    form.email,
    form.telefono,
    form.colegio_procedencia,
    datosFormulario?.forma_ingreso,
    datosFormulario?.otra_forma_ingreso,
    persona.apellido_paterno,
    persona.apellido_materno,
    persona.nombres,
    persona.email,
    persona.celular,
    identidad.ci,
    direccion.avenida,
    direccion.barrio,
    direccion.calle,
    unidad.nombre_unidad_educativa,
  ];

  return textos.some((valor) => Boolean(String(valor ?? '').trim()));
}

export function leerBorradorPreregistro() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CLAVE_BORRADOR_PREREGISTRO);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!tieneDatosEnFormulario(parsed.form, parsed.datosFormulario)) return null;
    return {
      paso: Math.min(Math.max(Number(parsed.paso) || 1, 1), 7),
      form: parsed.form && typeof parsed.form === 'object' ? parsed.form : {},
      datosFormulario:
        parsed.datosFormulario && typeof parsed.datosFormulario === 'object'
          ? parsed.datosFormulario
          : null,
      guardadoEn: parsed.guardadoEn || null,
    };
  } catch {
    return null;
  }
}

export function guardarBorradorPreregistro({ paso, form, datosFormulario }) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!tieneDatosEnFormulario(form, datosFormulario)) return;
    window.localStorage.setItem(
      CLAVE_BORRADOR_PREREGISTRO,
      JSON.stringify({
        paso: Math.min(Math.max(Number(paso) || 1, 1), 7),
        form,
        datosFormulario,
        guardadoEn: new Date().toISOString(),
      })
    );
  } catch {
    // Ignorar errores de cuota de almacenamiento local
  }
}

export function yaSeMostroAvisoBorrador() {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(CLAVE_BORRADOR_AVISO_MOSTRADO) === '1';
  } catch {
    return false;
  }
}

export function marcarAvisoBorradorMostrado() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CLAVE_BORRADOR_AVISO_MOSTRADO, '1');
  } catch {
    // Ignorar errores de acceso a almacenamiento local
  }
}

export function limpiarAvisoBorradorMostrado() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CLAVE_BORRADOR_AVISO_MOSTRADO);
  } catch {
    // Ignorar errores de acceso a almacenamiento local
  }
}

export function limpiarBorradorPreregistro() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CLAVE_BORRADOR_PREREGISTRO);
    window.localStorage.removeItem(CLAVE_BORRADOR_AVISO_MOSTRADO);
  } catch {
    // Ignorar errores de acceso a almacenamiento local
  }
}
