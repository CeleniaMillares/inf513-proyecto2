import { useId } from 'react';
import {
  DEPARTAMENTOS,
  PAISES,
  PROVINCIAS,
  SEGUROS_SALUD,
  UNIVERSIDADES_SISTEMA,
} from '../../constants/catalogosUagrm';
import { TooltipAyudaInline } from './AyudaContextualPreRegistro';
import {
  esEdadValida,
  esNombreValido,
  MENSAJE_EDAD_INVALIDA,
  MENSAJE_NOMBRE_INVALIDO,
  rangoFechasNacimiento,
} from '../../utils/preregistroUx';

const EXPEDICIONES_CI = [
  { codigo: 'SC', etiqueta: 'SC — Santa Cruz' },
  { codigo: 'LP', etiqueta: 'LP — La Paz' },
  { codigo: 'CB', etiqueta: 'CB — Cochabamba' },
  { codigo: 'OR', etiqueta: 'OR — Oruro' },
  { codigo: 'PT', etiqueta: 'PT — Potosí' },
  { codigo: 'TJ', etiqueta: 'TJ — Tarija' },
  { codigo: 'CH', etiqueta: 'CH — Chuquisaca' },
  { codigo: 'BE', etiqueta: 'BE — Beni' },
  { codigo: 'PD', etiqueta: 'PD — Pando' },
];

function obtenerProvinciasDepto(nombreDepto, codDepto = '') {
  if (nombreDepto === 'Extranjero') {
    return PROVINCIAS.filter((p) => p.codDepto === '1' && p.codigo === '1');
  }
  const codigo = String(
    codDepto || DEPARTAMENTOS.find((d) => d.nombre === nombreDepto)?.codDepto || ''
  );
  if (!codigo) return [];
  if (codigo === '1') {
    return PROVINCIAS.filter((p) => p.codDepto === '1' && p.codigo !== '1');
  }
  return PROVINCIAS.filter((p) => p.codDepto === codigo);
}

function obtenerCodigoPais(nombrePais) {
  if (!nombrePais) return '';
  if (nombrePais === 'Extranjero') return 'X';
  return PAISES.find((p) => p.nombre === nombrePais)?.codigo ?? '';
}

export const FORMAS_INGRESO = [
  ['CUP_PSA', 'CUP / PSA'],
  ['BACHILLER_DESTACADO', 'Bachiller destacado'],
  ['BACHILLER_PROVINCIA', 'Bachiller de provincia'],
  ['CONVENIO', 'Convenio'],
  ['DISCAPACIDAD', 'Discapacidad'],
  ['PUEBLOS_ORIGINARIOS', 'Pueblos originarios'],
  ['RESOLUCION', 'Resolución'],
  ['EXENCION', 'Exención'],
  ['OTRAS', 'Otras'],
];

export const SECCIONES_FICHA = [
  'Formas de Ingreso a la Universidad Autónoma "Gabriel René Moreno"',
  'Carrera Elegida por el Estudiante',
  'Datos Personales del Estudiante y Seguro de Salud',
  'Documento de Identidad, Nacimiento, Sexo, Estado Civil y Tipo de Sangre',
  'Dirección Actual del Estudiante',
  'Datos de la Unidad Educativa',
];

export function crearFichaInicial(postulante = {}, formulario = {}) {
  postulante = postulante ?? {};
  formulario = formulario ?? {};
  const apellidos = String(postulante.apellidos ?? '').trim().split(/\s+/).filter(Boolean);
  const apellidoPaterno = postulante.apellido_paterno || apellidos[0] || '';
  const inicial = {
    forma_ingreso: null,
    otra_forma_ingreso: '',
    carrera: {
      codigo_carrera: '',
      plan_carrera: '',
      nombre_carrera: '',
      lugar_provincia_estudiar: 'Camiri',
    },
    datos_personales: {
      apellido_paterno: apellidoPaterno,
      apellido_materno: postulante.apellido_materno || apellidos.slice(apellidoPaterno ? 1 : 0).join(' '),
      nombres: postulante.nombres ?? '',
      celular: postulante.telefono ?? '',
      email: postulante.email ?? '',
      registro: '',
      sem_ingreso: '',
      anio_ingreso: '',
    },
    seguro_salud: {
      tiene_seguro: null,
      nombre_seguro: '',
      codigo_seguro: '',
      codigo_asegurado: '',
    },
    documento_identidad: {
      tipo_documento: postulante.tipo_documento ?? 'NACIONAL',
      ci: postulante.ci ?? '',
      expedicion_ci: postulante.expedicion_ci ?? '',
      pais_emision: postulante.pais_emision ?? '',
      codigo_pais: postulante.codigo_pais ?? '',
      pais_nacimiento: postulante.pais_nacimiento ?? 'Bolivia',
      fecha_nacimiento: postulante.fecha_nacimiento?.slice?.(0, 10) ?? '',
      sexo: postulante.sexo ?? null,
      estado_civil: postulante.estado_civil ?? null,
      nacionalidad: postulante.nacionalidad ?? '',
      dpto_nacimiento: postulante.dpto_nacimiento ?? '',
      cod_dpto_nacimiento: postulante.cod_dpto_nacimiento ?? '',
      provincia_nacimiento: postulante.provincia_nacimiento ?? '',
      cod_prov_nacimiento: postulante.cod_prov_nacimiento ?? '',
      grupo_sanguineo: postulante.grupo_sanguineo ?? null,
      factor_sanguineo: postulante.factor_sanguineo ?? null,
    },
    direccion_actual: {
      zona: postulante.zona ?? '',
      avenida: postulante.avenida ?? '',
      barrio: postulante.barrio ?? '',
      calle: postulante.calle ?? '',
      numero_domicilio: postulante.numero_domicilio ?? '',
    },
    unidad_educativa: {
      nombre_unidad_educativa: postulante.colegio_procedencia ?? '',
      departamento_ue: '',
      provincia_ue: '',
      direccion_ue: '',
      tipo_unidad_educativa: null,
      turno_unidad_educativa: null,
      anio_egreso: '',
      numero_titulo: '',
      fecha_emision_titulo: '',
      universidad_seduca: '',
      cod_universidad_seduca: '',
    },
  };

  return {
    ...inicial,
    ...formulario,
    carrera: {
      ...inicial.carrera,
      ...(formulario.carrera ?? {}),
      lugar_provincia_estudiar: formulario.carrera?.lugar_provincia_estudiar?.trim() || 'Camiri',
    },
    datos_personales: { ...inicial.datos_personales, ...(formulario.datos_personales ?? {}) },
    seguro_salud: { ...inicial.seguro_salud, ...(formulario.seguro_salud ?? {}) },
    documento_identidad: { ...inicial.documento_identidad, ...(formulario.documento_identidad ?? {}) },
    direccion_actual: { ...inicial.direccion_actual, ...(formulario.direccion_actual ?? {}) },
    unidad_educativa: { ...inicial.unidad_educativa, ...(formulario.unidad_educativa ?? {}) },
  };
}

function Campo({
  label,
  required = false,
  filled = false,
  tooltip = null,
  help = '',
  error = '',
  children,
  className = '',
}) {
  return (
    <label className={`block min-w-0 text-sm ${className}`}>
      <span className="mb-1 flex flex-wrap items-center gap-1.5 font-medium text-current opacity-85">
        <span>{label}</span>
        {required && !filled && (
          <span className="font-bold text-red-600" aria-hidden="true">*</span>
        )}
        {tooltip}
      </span>
      {children}
      {help && (
        <span className="mt-1 block text-xs text-slate-500">{help}</span>
      )}
      {error && (
        <span role="alert" className="mt-1 block text-xs font-medium text-red-600">
          {error}
        </span>
      )}
    </label>
  );
}

function Opciones({ name, value, options, onChange, disabled, columns = 'md:grid-cols-2' }) {
  return (
    <div className={`grid grid-cols-1 gap-2 ${columns}`}>
      {options.map(([codigo, etiqueta]) => (
        <label
          key={codigo}
          className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
            value === codigo
              ? 'border-blue-600 bg-blue-50 text-blue-900'
              : 'border-slate-300 bg-transparent'
          } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-slate-50'} focus-within:ring-2 focus-within:ring-blue-700 focus-within:ring-offset-2`}
        >
          <input
            type="radio"
            name={name}
            value={codigo}
            checked={value === codigo}
            onChange={() => onChange(codigo)}
            disabled={disabled}
          />
          <span>{etiqueta}</span>
        </label>
      ))}
    </div>
  );
}

export default function FichaPostulanteForm({
  value,
  onChange,
  disabled = false,
  section = null,
  carreras = [],
  idCarrera = '',
  onCareerChange,
  carreraPreseleccionada = false,
  camposBloqueados = null,
  extraSeccion2 = null,
  modoPublico = false,
}) {
  const id = useId();
  const ficha = crearFichaInicial({}, value ?? {});
  const inputClass = 'min-h-11 w-full rounded-md border border-slate-300 bg-transparent px-3 py-2 text-current placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-60';
  const estaBloqueado = (clave) => Boolean(camposBloqueados?.has?.(clave));
  const seccion = (numero, titulo, children) => (
    <section
      key={`seccion-${numero}`}
      className="theme-surface rounded-xl border border-[var(--color-border)] p-4 shadow-sm sm:p-5"
    >
      <h2 className="mb-4 text-base font-bold text-current sm:text-lg">
        <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-sm text-blue-800">
          {numero}
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  );
  const texto = (grupo, campo, etiqueta, opciones = {}) => {
    const clave = `${grupo}.${campo}`;
    const soloLectura = Boolean(opciones.readOnly || estaBloqueado(clave));
    const valorActual = ficha[grupo]?.[campo] ?? '';
    const estaLleno = Boolean(String(valorActual).trim());
    return (
      <Campo
        key={`${grupo}-${campo}`}
        label={etiqueta}
        required={Boolean(opciones.required && !soloLectura)}
        filled={estaLleno}
        tooltip={opciones.tooltip}
        help={opciones.help}
        error={opciones.error}
        className={opciones.className}
      >
        <input
          id={`${id}-${grupo}-${campo}`}
          type={opciones.type ?? 'text'}
          maxLength={opciones.maxLength}
          min={opciones.min}
          max={opciones.max}
          value={valorActual}
          onChange={(evento) => {
            if (!soloLectura) setGrupo(grupo, campo, evento.target.value);
          }}
          className={`${inputClass}${soloLectura ? ' cursor-not-allowed bg-slate-100 text-slate-600' : ''}`}
          disabled={disabled || opciones.disabled}
          required={opciones.required && !soloLectura}
          readOnly={soloLectura}
          aria-readonly={soloLectura ? 'true' : undefined}
          placeholder={opciones.placeholder}
        />
      </Campo>
    );
  };

  const setRaiz = (campo, valor) => onChange?.({ ...ficha, [campo]: valor });
  const setGrupo = (grupo, campo, valor) => onChange?.({
    ...ficha,
    [grupo]: { ...ficha[grupo], [campo]: valor },
  });
  const setGrupoCampos = (grupo, cambios) => onChange?.({
    ...ficha,
    [grupo]: { ...ficha[grupo], ...cambios },
  });
  const readOnlyInputClass = `${inputClass} cursor-not-allowed bg-slate-100 text-slate-600`;
  const selectClass = (clave) => `${inputClass}${estaBloqueado(clave) ? ' cursor-not-allowed bg-slate-100 text-slate-600' : ''}`;
  const guardarSeguro = (valor) => onChange?.({
    ...ficha,
    seguro_salud: {
      ...ficha.seguro_salud,
      tiene_seguro: valor,
      ...(valor === 'NO' ? { nombre_seguro: '', codigo_seguro: '', codigo_asegurado: '' } : {}),
    },
  });
  const guardarTipoDocumento = (valor) => {
    const docActual = ficha.documento_identidad;
    onChange?.({
      ...ficha,
      documento_identidad: {
        ...docActual,
        tipo_documento: valor,
        ...(valor === 'NACIONAL'
          ? {
              pais_emision: '',
              codigo_pais: '',
              nacionalidad: 'Boliviano',
              pais_nacimiento: 'Bolivia',
              ...(docActual.dpto_nacimiento === 'Extranjero'
                ? {
                    dpto_nacimiento: '',
                    cod_dpto_nacimiento: '',
                    provincia_nacimiento: '',
                    cod_prov_nacimiento: '',
                  }
                : {}),
            }
          : {
              expedicion_ci: '',
              nacionalidad: docActual.nacionalidad === 'Boliviano' ? '' : docActual.nacionalidad,
              pais_nacimiento: docActual.pais_nacimiento === 'Bolivia' ? '' : docActual.pais_nacimiento,
              dpto_nacimiento: 'Extranjero',
              cod_dpto_nacimiento: '1',
              provincia_nacimiento: 'Extranjero',
              cod_prov_nacimiento: '1',
            }),
      },
    });
  };

  const esExtranjeroNacimiento =
    ficha.documento_identidad.tipo_documento === 'EXTRANJERO' ||
    (Boolean(ficha.documento_identidad.pais_nacimiento) &&
      ficha.documento_identidad.pais_nacimiento !== 'Bolivia') ||
    /extranjer/i.test(String(ficha.documento_identidad.nacionalidad ?? '').trim());
  const departamentosNacimiento = esExtranjeroNacimiento
    ? DEPARTAMENTOS
    : DEPARTAMENTOS.filter((d) => d.nombre !== 'Extranjero');
  const rangoEdad = rangoFechasNacimiento(15, 80);
  const errorApellidoPaterno =
    ficha.datos_personales.apellido_paterno && !esNombreValido(ficha.datos_personales.apellido_paterno)
      ? MENSAJE_NOMBRE_INVALIDO
      : '';
  const errorApellidoMaterno =
    ficha.datos_personales.apellido_materno && !esNombreValido(ficha.datos_personales.apellido_materno)
      ? MENSAJE_NOMBRE_INVALIDO
      : '';
  const errorNombres =
    ficha.datos_personales.nombres && !esNombreValido(ficha.datos_personales.nombres)
      ? MENSAJE_NOMBRE_INVALIDO
      : '';
  const errorFechaNacimiento =
    ficha.documento_identidad.fecha_nacimiento &&
    !esEdadValida(ficha.documento_identidad.fecha_nacimiento)
      ? MENSAJE_EDAD_INVALIDA
      : '';

  const provinciasNacimiento = obtenerProvinciasDepto(
    ficha.documento_identidad.dpto_nacimiento,
    ficha.documento_identidad.cod_dpto_nacimiento
  );
  const provinciasUe = obtenerProvinciasDepto(ficha.unidad_educativa.departamento_ue);
  const valorUniversidad = UNIVERSIDADES_SISTEMA.find(
    (u) => (ficha.unidad_educativa.cod_universidad_seduca
      && u.codigo === String(ficha.unidad_educativa.cod_universidad_seduca))
      || (!ficha.unidad_educativa.cod_universidad_seduca
        && u.nombre === ficha.unidad_educativa.universidad_seduca)
  )?.codigo ?? '';

  const secciones = [
    seccion(1, SECCIONES_FICHA[0], (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Seleccione una sola forma de ingreso.
          {!ficha.forma_ingreso && (
            <span className="ml-1 font-bold text-red-600" aria-hidden="true">*</span>
          )}
        </p>
        <Opciones
          name={`${id}-forma-ingreso`}
          value={ficha.forma_ingreso}
          options={FORMAS_INGRESO}
          onChange={(valor) => {
            onChange?.({
              ...ficha,
              forma_ingreso: valor,
              ...(valor !== 'OTRAS' ? { otra_forma_ingreso: '' } : {}),
            });
          }}
          disabled={disabled || estaBloqueado('forma_ingreso')}
          columns="md:grid-cols-2 lg:grid-cols-3"
        />
        {ficha.forma_ingreso === 'OTRAS' && (
          <Campo
            label="Especifique la modalidad o resolución de ingreso"
            required={!estaBloqueado('otra_forma_ingreso')}
            filled={Boolean(ficha.otra_forma_ingreso?.trim())}
          >
            <input
              value={ficha.otra_forma_ingreso ?? ''}
              onChange={(evento) => setRaiz('otra_forma_ingreso', evento.target.value)}
              className={`${inputClass}${estaBloqueado('otra_forma_ingreso') ? ' cursor-not-allowed bg-slate-100 text-slate-600' : ''}`}
              maxLength={150}
              required={!estaBloqueado('otra_forma_ingreso')}
              readOnly={estaBloqueado('otra_forma_ingreso')}
              disabled={disabled}
            />
          </Campo>
        )}
      </div>
    )),
    seccion(2, SECCIONES_FICHA[1], (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {carreras.length > 0 && (
          <Campo
            label="Nombre de la Carrera"
            required
            filled={Boolean(idCarrera)}
            className="md:col-span-2 lg:col-span-2"
          >
            <select
              className={inputClass}
              value={idCarrera}
              onChange={(evento) => onCareerChange?.(evento.target.value)}
              disabled={disabled || carreraPreseleccionada || estaBloqueado('carrera.nombre_carrera')}
              required
            >
              <option value=""></option>
              {carreras.map((carrera) => (
                <option key={carrera.id_carrera} value={carrera.id_carrera}>
                  {carrera.plan ? `${carrera.nombre} (${carrera.codigo}-${carrera.plan})` : carrera.nombre}
                </option>
              ))}
            </select>
          </Campo>
        )}
        {texto('carrera', 'codigo_carrera', 'Código', { readOnly: true })}
        {texto('carrera', 'plan_carrera', 'Plan', { readOnly: true })}
        {carreras.length === 0
          && texto('carrera', 'nombre_carrera', 'Nombre de la Carrera', { readOnly: true })}
        {texto('carrera', 'lugar_provincia_estudiar', 'Lugar o provincia a estudiar', { readOnly: true })}
        {extraSeccion2}
        <div className="md:col-span-2 lg:col-span-3 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100">
          <span className="font-semibold">Trámite oficial:</span> Trámite Oficial de Ingreso Libre
        </div>
      </div>
    )),
    seccion(3, SECCIONES_FICHA[2], (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {texto('datos_personales', 'apellido_paterno', 'Apellido Paterno', {
            required: true,
            error: errorApellidoPaterno,
          })}
          {texto('datos_personales', 'apellido_materno', 'Apellido Materno', {
            error: errorApellidoMaterno,
          })}
          {texto('datos_personales', 'nombres', 'Nombres', {
            required: true,
            maxLength: 100,
            error: errorNombres,
          })}
          {texto('datos_personales', 'celular', 'N° Celular', { type: 'tel', maxLength: 20 })}
          {texto('datos_personales', 'email', 'Correo Electrónico', { type: 'email', maxLength: 150 })}
          {!modoPublico && (
            <>
              {texto('datos_personales', 'registro', 'Registro')}
              {texto('datos_personales', 'sem_ingreso', 'Semestre de Ingreso')}
              {texto('datos_personales', 'anio_ingreso', 'Año de Ingreso', { maxLength: 4 })}
            </>
          )}
        </div>
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <p className="text-sm font-medium text-current opacity-85">
            ¿Tiene seguro de salud?
            {!ficha.seguro_salud.tiene_seguro && (
              <span className="ml-1 font-bold text-red-600" aria-hidden="true">*</span>
            )}
          </p>
          <Opciones
            name={`${id}-seguro`}
            value={ficha.seguro_salud.tiene_seguro}
            options={[['SI', 'Sí'], ['NO', 'No']]}
            onChange={guardarSeguro}
            disabled={disabled || estaBloqueado('seguro_salud.tiene_seguro')}
            columns="md:grid-cols-2"
          />
          {ficha.seguro_salud.tiene_seguro === 'SI' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              <Campo label="Nombre Seguro">
                <select
                  value={ficha.seguro_salud.nombre_seguro ?? ''}
                  onChange={(evento) => {
                    const nombre = evento.target.value;
                    const seguro = SEGUROS_SALUD.find((s) => s.nombre === nombre);
                    setGrupoCampos('seguro_salud', {
                      nombre_seguro: nombre,
                      codigo_seguro: seguro?.codigo ?? '',
                    });
                  }}
                  className={selectClass('seguro_salud.nombre_seguro')}
                  disabled={disabled || estaBloqueado('seguro_salud.nombre_seguro')}
                >
                  <option value=""></option>
                  {ficha.seguro_salud.nombre_seguro
                    && !SEGUROS_SALUD.some((s) => s.nombre === ficha.seguro_salud.nombre_seguro) && (
                      <option value={ficha.seguro_salud.nombre_seguro}>
                        {ficha.seguro_salud.nombre_seguro}
                      </option>
                    )}
                  {SEGUROS_SALUD.map((seguro) => (
                    <option key={seguro.codigo} value={seguro.nombre}>
                      {seguro.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              {texto('seguro_salud', 'codigo_seguro', 'Cód. Seguro', { readOnly: true })}
              {texto('seguro_salud', 'codigo_asegurado', 'Cód. Asegurado')}
            </div>
          )}
        </div>
      </div>
    )),
    seccion(4, SECCIONES_FICHA[3], (
      <div className="space-y-5">
        <Opciones
          name={`${id}-tipo-documento`}
          value={ficha.documento_identidad.tipo_documento}
          options={[['NACIONAL', 'Boliviano (Nacional)'], ['EXTRANJERO', 'Extranjero']]}
          onChange={guardarTipoDocumento}
          disabled={disabled || estaBloqueado('documento_identidad.tipo_documento')}
          columns="md:grid-cols-2"
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {texto(
            'documento_identidad',
            'ci',
            ficha.documento_identidad.tipo_documento === 'EXTRANJERO'
              ? 'Número de carnet de identidad o pasaporte'
              : 'Número de carnet de identidad',
            { required: true, maxLength: 20 }
          )}
          {ficha.documento_identidad.tipo_documento === 'NACIONAL' ? (
            <Campo
              label="Expedido"
              tooltip={(
                <TooltipAyudaInline
                  pregunta="¿Qué significa expedido?"
                  respuesta="Es el departamento donde se emitió tu carnet de identidad."
                />
              )}
              help="Es el departamento donde se emitió tu carnet de identidad."
            >
              <select
                value={ficha.documento_identidad.expedicion_ci ?? ''}
                onChange={(evento) => setGrupo('documento_identidad', 'expedicion_ci', evento.target.value)}
                className={selectClass('documento_identidad.expedicion_ci')}
                disabled={disabled || estaBloqueado('documento_identidad.expedicion_ci')}
              >
                <option value=""></option>
                {EXPEDICIONES_CI.map((opcion) => (
                  <option key={opcion.codigo} value={opcion.codigo}>{opcion.etiqueta}</option>
                ))}
              </select>
            </Campo>
          ) : (
            <>
              <Campo label="País de Emisión">
                <select
                  value={ficha.documento_identidad.pais_emision ?? ''}
                  onChange={(evento) => {
                    const pais = evento.target.value;
                    setGrupoCampos('documento_identidad', {
                      pais_emision: pais,
                      codigo_pais: obtenerCodigoPais(pais),
                    });
                  }}
                  className={selectClass('documento_identidad.pais_emision')}
                  disabled={disabled || estaBloqueado('documento_identidad.pais_emision')}
                >
                  <option value=""></option>
                  {ficha.documento_identidad.pais_emision
                    && !PAISES.some((p) => p.nombre === ficha.documento_identidad.pais_emision) && (
                      <option value={ficha.documento_identidad.pais_emision}>
                        {ficha.documento_identidad.pais_emision}
                      </option>
                    )}
                  {PAISES.map((pais) => (
                    <option key={`emision-${pais.codigo}-${pais.nombre}`} value={pais.nombre}>
                      {pais.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              {texto('documento_identidad', 'codigo_pais', 'Cód. País', { readOnly: true })}
              {texto('documento_identidad', 'nacionalidad', 'Nacionalidad')}
            </>
          )}
          <Campo label="País de nacimiento">
            <select
              value={ficha.documento_identidad.pais_nacimiento ?? ''}
              onChange={(evento) => {
                const pais = evento.target.value;
                if (pais === 'Extranjero' || (pais !== '' && pais !== 'Bolivia')) {
                  setGrupoCampos('documento_identidad', {
                    pais_nacimiento: pais,
                    dpto_nacimiento: 'Extranjero',
                    cod_dpto_nacimiento: '1',
                    provincia_nacimiento: 'Extranjero',
                    cod_prov_nacimiento: '1',
                  });
                } else if (
                  pais === 'Bolivia'
                  && ficha.documento_identidad.dpto_nacimiento === 'Extranjero'
                ) {
                  setGrupoCampos('documento_identidad', {
                    pais_nacimiento: pais,
                    dpto_nacimiento: '',
                    cod_dpto_nacimiento: '',
                    provincia_nacimiento: '',
                    cod_prov_nacimiento: '',
                  });
                } else {
                  setGrupo('documento_identidad', 'pais_nacimiento', pais);
                }
              }}
              className={selectClass('documento_identidad.pais_nacimiento')}
              disabled={disabled || estaBloqueado('documento_identidad.pais_nacimiento')}
            >
              <option value=""></option>
              <option value="Extranjero">Extranjero</option>
              {ficha.documento_identidad.pais_nacimiento
                && ficha.documento_identidad.pais_nacimiento !== 'Extranjero'
                && !PAISES.some((p) => p.nombre === ficha.documento_identidad.pais_nacimiento) && (
                  <option value={ficha.documento_identidad.pais_nacimiento}>
                    {ficha.documento_identidad.pais_nacimiento}
                  </option>
                )}
              {PAISES.map((pais) => (
                <option key={`nac-${pais.codigo}-${pais.nombre}`} value={pais.nombre}>
                  {pais.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo label="Cód. País Nac.">
            <input
              type="text"
              readOnly
              aria-readonly="true"
              value={obtenerCodigoPais(ficha.documento_identidad.pais_nacimiento)}
              className={readOnlyInputClass}
            />
          </Campo>
          {texto('documento_identidad', 'fecha_nacimiento', 'Fecha de Nacimiento', {
            type: 'date',
            min: rangoEdad.min,
            max: rangoEdad.max,
            error: errorFechaNacimiento,
          })}
          <Campo label="Dpto. de nacimiento">
            <select
              value={ficha.documento_identidad.dpto_nacimiento ?? ''}
              onChange={(evento) => {
                const nombre = evento.target.value;
                if (nombre === 'Extranjero') {
                  setGrupoCampos('documento_identidad', {
                    dpto_nacimiento: 'Extranjero',
                    cod_dpto_nacimiento: '1',
                    provincia_nacimiento: 'Extranjero',
                    cod_prov_nacimiento: '1',
                  });
                  return;
                }
                const depto = DEPARTAMENTOS.find((d) => d.nombre === nombre);
                setGrupoCampos('documento_identidad', {
                  dpto_nacimiento: nombre,
                  cod_dpto_nacimiento: depto?.codDepto ?? '',
                  provincia_nacimiento: '',
                  cod_prov_nacimiento: '',
                });
              }}
              className={selectClass('documento_identidad.dpto_nacimiento')}
              disabled={disabled || estaBloqueado('documento_identidad.dpto_nacimiento')}
            >
              <option value=""></option>
              {ficha.documento_identidad.dpto_nacimiento
                && !departamentosNacimiento.some((d) => d.nombre === ficha.documento_identidad.dpto_nacimiento)
                && (esExtranjeroNacimiento || ficha.documento_identidad.dpto_nacimiento !== 'Extranjero') && (
                  <option value={ficha.documento_identidad.dpto_nacimiento}>
                    {ficha.documento_identidad.dpto_nacimiento}
                  </option>
                )}
              {departamentosNacimiento.map((depto) => (
                <option key={`${depto.codDepto}-${depto.nombre}`} value={depto.nombre}>
                  {depto.nombre} ({depto.abreviatura})
                </option>
              ))}
            </select>
          </Campo>
          {texto('documento_identidad', 'cod_dpto_nacimiento', 'Cód. dpto. nacimiento', { readOnly: true })}
          <Campo label="Provincia de nacimiento">
            <select
              value={ficha.documento_identidad.provincia_nacimiento ?? ''}
              onChange={(evento) => {
                const nombre = evento.target.value;
                if (ficha.documento_identidad.dpto_nacimiento === 'Extranjero' || nombre === 'Extranjero') {
                  setGrupoCampos('documento_identidad', {
                    provincia_nacimiento: nombre ? 'Extranjero' : '',
                    cod_prov_nacimiento: nombre ? '1' : '',
                  });
                  return;
                }
                const prov = provinciasNacimiento.find((p) => p.nombre === nombre);
                setGrupoCampos('documento_identidad', {
                  provincia_nacimiento: nombre,
                  cod_prov_nacimiento: prov?.codigo ?? '',
                });
              }}
              className={selectClass('documento_identidad.provincia_nacimiento')}
              disabled={disabled || estaBloqueado('documento_identidad.provincia_nacimiento') || !ficha.documento_identidad.dpto_nacimiento}
            >
              <option value=""></option>
              {ficha.documento_identidad.provincia_nacimiento
                && !provinciasNacimiento.some((p) => p.nombre === ficha.documento_identidad.provincia_nacimiento) && (
                  <option value={ficha.documento_identidad.provincia_nacimiento}>
                    {ficha.documento_identidad.provincia_nacimiento}
                  </option>
                )}
              {provinciasNacimiento.map((prov) => (
                <option key={`nac-prov-${prov.codDepto}-${prov.codigo}-${prov.nombre}`} value={prov.nombre}>
                  {prov.nombre}
                </option>
              ))}
            </select>
          </Campo>
          {texto('documento_identidad', 'cod_prov_nacimiento', 'Cód. prov. nacimiento', { readOnly: true })}
        </div>
        {[
          ['sexo', 'Sexo', [['MASCULINO', 'Masculino'], ['FEMENINO', 'Femenino']], 'md:grid-cols-2'],
          ['estado_civil', 'Estado Civil', [['SOLTERO', 'Soltero'], ['CASADO', 'Casado'], ['VIUDO', 'Viudo'], ['DIVORCIADO', 'Divorciado']], 'md:grid-cols-2 lg:grid-cols-4'],
        ].map(([campo, etiqueta, opciones, columnas]) => (
          <div key={campo}>
            <p className="mb-2 text-sm font-medium text-current opacity-85">{etiqueta}</p>
            <Opciones
              name={`${id}-${campo}`}
              value={ficha.documento_identidad[campo]}
              options={opciones}
              onChange={(valor) => setGrupo('documento_identidad', campo, valor)}
              disabled={disabled || estaBloqueado(`documento_identidad.${campo}`)}
              columns={columnas}
            />
          </div>
        ))}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Campo label="Grupo Sanguíneo — Tipo">
            <select
              value={ficha.documento_identidad.grupo_sanguineo ?? ''}
              onChange={(evento) => setGrupo('documento_identidad', 'grupo_sanguineo', evento.target.value || null)}
              className={selectClass('documento_identidad.grupo_sanguineo')}
              disabled={disabled || estaBloqueado('documento_identidad.grupo_sanguineo')}
            >
              <option value=""></option>
              <option value="A">A</option>
              <option value="O">O</option>
              <option value="B">B</option>
              <option value="AB">AB</option>
            </select>
          </Campo>
          <Campo label="Grupo Sanguíneo — Factor">
            <select
              value={ficha.documento_identidad.factor_sanguineo ?? ''}
              onChange={(evento) => setGrupo('documento_identidad', 'factor_sanguineo', evento.target.value || null)}
              className={selectClass('documento_identidad.factor_sanguineo')}
              disabled={disabled || estaBloqueado('documento_identidad.factor_sanguineo')}
            >
              <option value=""></option>
              <option value="POS">Pos.+</option>
              <option value="NEG">Neg.-</option>
            </select>
          </Campo>
        </div>
      </div>
    )),
    seccion(5, SECCIONES_FICHA[4], (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {texto('direccion_actual', 'zona', 'Zona')}
        {texto('direccion_actual', 'avenida', 'Avenida', {
          required: true,
          placeholder: 'Ej. Avenida Humberto Suárez Roca',
        })}
        {texto('direccion_actual', 'barrio', 'Barrio')}
        {texto('direccion_actual', 'calle', 'Calle')}
        {texto('direccion_actual', 'numero_domicilio', 'Nro.')}
      </div>
    )),
    seccion(6, SECCIONES_FICHA[5], (
      <div className="space-y-4">
        <div
          role="note"
          className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900"
        >
          Para rellenar estos campos revise su libreta de 6to grado.
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {texto('unidad_educativa', 'nombre_unidad_educativa', 'Nombre Unidad Educativa', { className: 'md:col-span-2 lg:col-span-2' })}
          {texto('unidad_educativa', 'anio_egreso', 'Año Egreso', { maxLength: 4 })}
          <Campo label="Departamento">
            <select
              value={ficha.unidad_educativa.departamento_ue ?? ''}
              onChange={(evento) => {
                const nombre = evento.target.value;
                setGrupoCampos('unidad_educativa', {
                  departamento_ue: nombre,
                  provincia_ue: nombre === 'Extranjero' ? 'Extranjero' : '',
                });
              }}
              className={selectClass('unidad_educativa.departamento_ue')}
              disabled={disabled || estaBloqueado('unidad_educativa.departamento_ue')}
            >
              <option value=""></option>
              {ficha.unidad_educativa.departamento_ue
                && !DEPARTAMENTOS.some((d) => d.nombre === ficha.unidad_educativa.departamento_ue) && (
                  <option value={ficha.unidad_educativa.departamento_ue}>
                    {ficha.unidad_educativa.departamento_ue}
                  </option>
                )}
              {DEPARTAMENTOS.map((depto) => (
                <option key={`ue-depto-${depto.codDepto}-${depto.nombre}`} value={depto.nombre}>
                  {depto.nombre} ({depto.abreviatura})
                </option>
              ))}
            </select>
          </Campo>
          <Campo label="Provincia">
            <select
              value={ficha.unidad_educativa.provincia_ue ?? ''}
              onChange={(evento) => setGrupo('unidad_educativa', 'provincia_ue', evento.target.value)}
              className={selectClass('unidad_educativa.provincia_ue')}
              disabled={disabled || estaBloqueado('unidad_educativa.provincia_ue') || !ficha.unidad_educativa.departamento_ue}
            >
              <option value=""></option>
              {ficha.unidad_educativa.provincia_ue
                && !provinciasUe.some((p) => p.nombre === ficha.unidad_educativa.provincia_ue) && (
                  <option value={ficha.unidad_educativa.provincia_ue}>
                    {ficha.unidad_educativa.provincia_ue}
                  </option>
                )}
              {provinciasUe.map((prov) => (
                <option key={`ue-prov-${prov.codDepto}-${prov.codigo}-${prov.nombre}`} value={prov.nombre}>
                  {prov.nombre}
                </option>
              ))}
            </select>
          </Campo>
          {texto('unidad_educativa', 'direccion_ue', 'Dirección Unidad Educativa')}
          {texto('unidad_educativa', 'numero_titulo', 'Número de título de bachiller', {
            help: 'Para rellenar revise su título de bachiller.',
          })}
          {texto('unidad_educativa', 'fecha_emision_titulo', 'Fecha de Emisión', { type: 'date' })}
          <Campo
            label="Universidad / Seduca"
            tooltip={(
              <TooltipAyudaInline
                pregunta="¿Qué es SEDUCA?"
                respuesta="SEDUCA = Servicio Departamental de Educación; indica dónde se emitió el título."
              />
            )}
          >
            <select
              value={valorUniversidad || (ficha.unidad_educativa.universidad_seduca ? '__actual__' : '')}
              onChange={(evento) => {
                const codigo = evento.target.value;
                if (codigo === '__actual__') return;
                const uni = UNIVERSIDADES_SISTEMA.find((u) => u.codigo === codigo);
                if (!uni) {
                  setGrupoCampos('unidad_educativa', {
                    universidad_seduca: '',
                    cod_universidad_seduca: '',
                  });
                  return;
                }
                if (uni.nombre === 'EXTRANJERO' || uni.codigo === '16') {
                  setGrupoCampos('unidad_educativa', {
                    universidad_seduca: 'EXTRANJERO',
                    cod_universidad_seduca: '16',
                  });
                  return;
                }
                setGrupoCampos('unidad_educativa', {
                  universidad_seduca: uni.nombre,
                  cod_universidad_seduca: uni.codigo,
                });
              }}
              className={selectClass('unidad_educativa.universidad_seduca')}
              disabled={disabled || estaBloqueado('unidad_educativa.universidad_seduca')}
            >
              <option value=""></option>
              {ficha.unidad_educativa.universidad_seduca && !valorUniversidad && (
                <option value="__actual__">
                  {ficha.unidad_educativa.universidad_seduca} (actual)
                </option>
              )}
              {UNIVERSIDADES_SISTEMA.map((uni) => (
                <option key={uni.codigo} value={uni.codigo}>
                  {uni.nombre === 'EXTRANJERO' ? 'EXTRANJERO' : `${uni.nombre} (${uni.depto})`}
                </option>
              ))}
            </select>
          </Campo>
          {texto('unidad_educativa', 'cod_universidad_seduca', 'Código Universidad', { readOnly: true })}
        </div>
        {[
          ['tipo_unidad_educativa', 'Tipo de Unidad Educativa', [
            ['PARTICULAR', 'Particular'], ['FISCAL', 'Fiscal'], ['CONVENIO', 'Convenio'], ['CEMA', 'Cema'], ['COL_ED_ALT', 'Col. Ed. Alt.'],
          ], 'md:grid-cols-2 lg:grid-cols-3'],
          ['turno_unidad_educativa', 'Turnos', [
            ['MANANA', 'Mañana'], ['TARDE', 'Tarde'], ['NOCHE', 'Noche'], ['INTERNADO', 'Internado'],
          ], 'md:grid-cols-2 lg:grid-cols-4'],
        ].map(([campo, etiqueta, opciones, columnas]) => (
          <div key={campo}>
            <p className="mb-2 text-sm font-medium text-current opacity-80">{etiqueta}</p>
            <Opciones
              name={`${id}-${campo}`}
              value={ficha.unidad_educativa[campo]}
              options={opciones}
              onChange={(valor) => setGrupo('unidad_educativa', campo, valor)}
              disabled={disabled || estaBloqueado(`unidad_educativa.${campo}`)}
              columns={columnas}
            />
          </div>
        ))}
      </div>
    )),
  ];

  return section === null
    ? <div className="space-y-5">{secciones}</div>
    : secciones[section - 1] ?? null;
}
