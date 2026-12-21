export const CLAVE_BORRADOR_PREREGISTRO = 'preregistro_borrador_v1';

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

export function limpiarBorradorPreregistro() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CLAVE_BORRADOR_PREREGISTRO);
  } catch {
    // Ignorar errores de acceso a almacenamiento local
  }
}
