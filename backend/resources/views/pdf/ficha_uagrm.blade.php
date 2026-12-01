<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Ficha de Actualización de Datos Personales UAGRM</title>
    <style>
        @page { margin: 24px 28px 30px; }
        body { font-family: DejaVu Sans, sans-serif; color: #172033; font-size: 8px; }
        h1, h2, p { margin: 0; }
        .institucion { text-align: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; }
        .institucion h1 { font-size: 12px; }
        .institucion p { margin-top: 3px; font-size: 8px; }
        .titulo { margin: 9px 0; text-align: center; font-size: 11px; font-weight: bold; }
        .seccion { margin-top: 7px; page-break-inside: avoid; }
        .seccion h2 { background: #e8edf5; border: 1px solid #7d8ca5; padding: 4px; font-size: 8px; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        td, th { border: 1px solid #8a94a6; padding: 4px; vertical-align: top; overflow-wrap: break-word; }
        th { text-align: left; background: #f3f5f8; }
        .label { color: #4b5563; font-size: 7px; }
        .value { display: block; min-height: 10px; margin-top: 2px; font-weight: bold; }
        .opciones { width: 100%; }
        .opciones td { text-align: center; vertical-align: middle; padding: 3px 2px; }
        .marca { display: inline-block; width: 11px; height: 11px; border: 1px solid #202938; margin-right: 3px; line-height: 11px; font-weight: bold; }
        .marca.seleccionada { background: #dce6f7; }
        .pie { margin-top: 18px; text-align: center; }
        .firma { width: 55%; margin: 28px auto 0; border-top: 1px solid #202938; padding-top: 5px; }
        .generado { margin-top: 7px; color: #64748b; font-size: 7px; text-align: right; }
    </style>
</head>
<body>
@php
    $valor = fn (string $ruta, $default = '') => data_get($datos, $ruta, $default) ?? '';
    $opcionesIngreso = [
        'CUP_PSA' => 'CUP / PSA',
        'BACHILLER_DESTACADO' => 'Bachiller destacado',
        'BACHILLER_PROVINCIA' => 'Bachiller de provincia',
        'CONVENIO' => 'Convenio',
        'DISCAPACIDAD' => 'Discapacidad',
        'PUEBLOS_ORIGINARIOS' => 'Pueblos originarios',
        'RESOLUCION' => 'Resolución',
        'EXENCION' => 'Exención',
        'OTRAS' => 'Otras',
    ];
    $opciones = [
        'tipo_documento' => ['NACIONAL' => 'Nacional', 'EXTRANJERO' => 'Extranjero'],
        'sexo' => ['MASCULINO' => 'Masculino', 'FEMENINO' => 'Femenino'],
        'estado_civil' => ['SOLTERO' => 'Soltero', 'CASADO' => 'Casado', 'VIUDO' => 'Viudo', 'DIVORCIADO' => 'Divorciado'],
        'grupo_sanguineo' => ['A' => 'A', 'B' => 'B', 'O' => 'O', 'AB' => 'AB'],
        'factor_sanguineo' => ['POS' => 'Positivo', 'NEG' => 'Negativo'],
        'tipo_unidad_educativa' => ['PARTICULAR' => 'Particular', 'FISCAL' => 'Fiscal', 'CONVENIO' => 'Convenio', 'CEMA' => 'CEMA', 'COL_ED_ALT' => 'Col. Ed. Alt.'],
        'turno_unidad_educativa' => ['MANANA' => 'Mañana', 'TARDE' => 'Tarde', 'NOCHE' => 'Noche', 'INTERNADO' => 'Internado'],
    ];
    $recuadros = function (string $ruta, array $valores) use ($valor) {
        $seleccionado = $valor($ruta);
        foreach ($valores as $codigo => $etiqueta) {
            echo '<td><span class="marca'.($seleccionado === $codigo ? ' seleccionada' : '').'">'.($seleccionado === $codigo ? 'X' : '').'</span>'.$etiqueta.'</td>';
        }
    };
    $logoFichSrc = null;
    foreach ([public_path('images/logo-fich.png'), public_path('images/logo-fich.jpg')] as $rutaLogo) {
        if (is_file($rutaLogo)) {
            $ext = strtolower(pathinfo($rutaLogo, PATHINFO_EXTENSION));
            $mime = $ext === 'png' ? 'image/png' : 'image/jpeg';
            $logoFichSrc = 'data:'.$mime.';base64,'.base64_encode((string) file_get_contents($rutaLogo));
            break;
        }
    }
@endphp
<header class="institucion">
    <table style="border: none;">
        <tr>
            <td style="border: none; width: 52px; vertical-align: middle; text-align: left; padding: 0;">
                @if ($logoFichSrc)
                    <img src="{{ $logoFichSrc }}" alt="Escudo FICH UAGRM" style="height: 44px; width: auto;">
                @endif
            </td>
            <td style="border: none; vertical-align: middle; text-align: center; padding: 0;">
                <h1>UNIVERSIDAD AUTÓNOMA “GABRIEL RENÉ MORENO”</h1>
                <p>FACULTAD INTEGRAL DEL CHACO (FICH) · DEPARTAMENTO DE REGISTRO Y TRÁMITES</p>
            </td>
            <td style="border: none; width: 52px; padding: 0;"></td>
        </tr>
    </table>
</header>
<h2 class="titulo">FICHA DE ACTUALIZACIÓN DE DATOS PERSONALES<br>ESTUDIANTES ADMITIDOS Y BACHILLERES DESTACADOS</h2>

<section class="seccion">
    <h2>1. FORMA DE INGRESO</h2>
    <table class="opciones"><tr>
        @foreach ($opcionesIngreso as $codigo => $etiqueta)
            <td>
                <span class="marca{{ $valor('forma_ingreso') === $codigo ? ' seleccionada' : '' }}">
                    {{ $valor('forma_ingreso') === $codigo ? 'X' : '' }}
                </span>
                {{ $codigo === 'OTRAS' && $valor('forma_ingreso') === 'OTRAS' && $valor('otra_forma_ingreso')
                    ? 'Otras formas de Ingreso: '.$valor('otra_forma_ingreso')
                    : $etiqueta }}
            </td>
        @endforeach
    </tr></table>
</section>

<section class="seccion">
    <h2>2. CARRERA Y REGISTRO</h2>
    <table><tr>
        <td><span class="label">Cód. Carrera</span><span class="value">{{ $valor('carrera.codigo_carrera', $expediente->carrera?->codigo) }}</span></td>
        <td><span class="label">Plan</span><span class="value">{{ $valor('carrera.plan_carrera', $expediente->carrera?->plan) }}</span></td>
        <td colspan="2"><span class="label">Nombre de Carrera</span><span class="value">{{ $valor('carrera.nombre_carrera', $expediente->carrera?->nombre) }}</span></td>
        <td colspan="2"><span class="label">Lugar o provincia a estudiar</span><span class="value">{{ $valor('carrera.lugar_provincia_estudiar', 'Camiri') }}</span></td>
    </tr></table>
    <table><tr>
        <td><span class="label">Apellido Paterno</span><span class="value">{{ $valor('datos_personales.apellido_paterno', $expediente->postulante?->apellido_paterno) }}</span></td>
        <td><span class="label">Apellido Materno</span><span class="value">{{ $valor('datos_personales.apellido_materno', $expediente->postulante?->apellido_materno) }}</span></td>
        <td><span class="label">Nombres</span><span class="value">{{ $valor('datos_personales.nombres', $expediente->postulante?->nombres) }}</span></td>
    </tr><tr>
        <td><span class="label">Celular</span><span class="value">{{ $valor('datos_personales.celular', $expediente->postulante?->telefono) }}</span></td>
        <td><span class="label">Correo</span><span class="value">{{ $valor('datos_personales.email', $expediente->postulante?->email) }}</span></td>
        <td><span class="label">Registro / Sem. / Año ingreso</span><span class="value">{{ $valor('datos_personales.registro') }} / {{ $valor('datos_personales.sem_ingreso', \App\Support\GestionVigente::parsearPeriodo($expediente->gestion)['semestre'] ?? '') }} / {{ $valor('datos_personales.anio_ingreso', \App\Support\GestionVigente::parsearPeriodo($expediente->gestion)['anio'] ?? '') }}</span></td>
    </tr></table>
</section>

<section class="seccion">
    <h2>3. SEGURO DE SALUD</h2>
    <table class="opciones"><tr>
        @foreach (['SI' => 'Sí', 'NO' => 'No'] as $codigo => $etiqueta)
            <td><span class="marca{{ $valor('seguro_salud.tiene_seguro') === $codigo ? ' seleccionada' : '' }}">{{ $valor('seguro_salud.tiene_seguro') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>
        @endforeach
        <td><span class="label">Nombre Seguro</span><span class="value">{{ $valor('seguro_salud.nombre_seguro') }}</span></td>
        <td><span class="label">Cód. Seguro</span><span class="value">{{ $valor('seguro_salud.codigo_seguro') }}</span></td>
        <td><span class="label">Cód. Asegurado</span><span class="value">{{ $valor('seguro_salud.codigo_asegurado') }}</span></td>
    </tr></table>
</section>

<section class="seccion">
    <h2>4. DOCUMENTO DE IDENTIDAD Y NACIMIENTO</h2>
    <table class="opciones"><tr>
        @foreach ($opciones['tipo_documento'] as $codigo => $etiqueta)
            <td><span class="marca{{ $valor('documento_identidad.tipo_documento') === $codigo ? ' seleccionada' : '' }}">{{ $valor('documento_identidad.tipo_documento') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>
        @endforeach
        <td colspan="2"><span class="label">N° Cédula / Pasaporte</span><span class="value">{{ $valor('documento_identidad.ci', $expediente->postulante?->ci) }}</span></td>
        <td><span class="label">Exp.</span><span class="value">{{ $valor('documento_identidad.expedicion_ci') }}</span></td>
    </tr></table>
    <table><tr>
        <td><span class="label">País de emisión</span><span class="value">{{ $valor('documento_identidad.pais_emision') }}</span></td>
        <td><span class="label">Cód. País</span><span class="value">{{ $valor('documento_identidad.codigo_pais') }}</span></td>
        <td><span class="label">País de nacimiento</span><span class="value">{{ $valor('documento_identidad.pais_nacimiento') }}</span></td>
        <td><span class="label">Fecha de nacimiento</span><span class="value">{{ $valor('documento_identidad.fecha_nacimiento') }}</span></td>
    </tr><tr>
        <td><span class="label">Nacionalidad</span><span class="value">{{ $valor('documento_identidad.nacionalidad') }}</span></td>
        <td><span class="label">Dpto. Nacimiento</span><span class="value">{{ $valor('documento_identidad.dpto_nacimiento') }}</span></td>
        <td><span class="label">Cód. Dpto.</span><span class="value">{{ $valor('documento_identidad.cod_dpto_nacimiento') }}</span></td>
        <td><span class="label">Provincia nacimiento</span><span class="value">{{ $valor('documento_identidad.provincia_nacimiento') }}</span></td>
    </tr><tr>
        <td><span class="label">Cód. Provincia</span><span class="value">{{ $valor('documento_identidad.cod_prov_nacimiento') }}</span></td>
        <td colspan="3"><span class="label">Sexo</span><table class="opciones"><tr>@foreach ($opciones['sexo'] as $codigo => $etiqueta)<td><span class="marca{{ $valor('documento_identidad.sexo') === $codigo ? ' seleccionada' : '' }}">{{ $valor('documento_identidad.sexo') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>@endforeach</tr></table></td>
    </tr><tr>
        <td colspan="2"><span class="label">Estado Civil</span><table class="opciones"><tr>@foreach ($opciones['estado_civil'] as $codigo => $etiqueta)<td><span class="marca{{ $valor('documento_identidad.estado_civil') === $codigo ? ' seleccionada' : '' }}">{{ $valor('documento_identidad.estado_civil') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>@endforeach</tr></table></td>
        <td colspan="2"><span class="label">Grupo Sanguíneo</span><table class="opciones"><tr>@foreach ($opciones['grupo_sanguineo'] as $codigo => $etiqueta)<td><span class="marca{{ $valor('documento_identidad.grupo_sanguineo') === $codigo ? ' seleccionada' : '' }}">{{ $valor('documento_identidad.grupo_sanguineo') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>@endforeach</tr></table></td>
    </tr><tr>
        <td colspan="4"><span class="label">Factor Sanguíneo</span><table class="opciones"><tr>@foreach ($opciones['factor_sanguineo'] as $codigo => $etiqueta)<td><span class="marca{{ $valor('documento_identidad.factor_sanguineo') === $codigo ? ' seleccionada' : '' }}">{{ $valor('documento_identidad.factor_sanguineo') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>@endforeach</tr></table></td>
    </tr></table>
</section>

<section class="seccion">
    <h2>5. DIRECCIÓN ACTUAL DEL ESTUDIANTE</h2>
    <table><tr>
        <td><span class="label">Zona</span><span class="value">{{ $valor('direccion_actual.zona') }}</span></td>
        <td><span class="label">Avenida</span><span class="value">{{ $valor('direccion_actual.avenida') }}</span></td>
        <td><span class="label">Barrio</span><span class="value">{{ $valor('direccion_actual.barrio') }}</span></td>
        <td><span class="label">Calle</span><span class="value">{{ $valor('direccion_actual.calle') }}</span></td>
        <td><span class="label">No.</span><span class="value">{{ $valor('direccion_actual.numero_domicilio') }}</span></td>
    </tr></table>
</section>

<section class="seccion">
    <h2>6. DATOS DE LA UNIDAD EDUCATIVA</h2>
    <table><tr>
        <td colspan="2"><span class="label">Nombre Unidad Educativa</span><span class="value">{{ $valor('unidad_educativa.nombre_unidad_educativa', $expediente->postulante?->colegio_procedencia) }}</span></td>
        <td><span class="label">Departamento</span><span class="value">{{ $valor('unidad_educativa.departamento_ue') }}</span></td>
        <td><span class="label">Provincia</span><span class="value">{{ $valor('unidad_educativa.provincia_ue') }}</span></td>
    </tr><tr>
        <td colspan="2"><span class="label">Dirección Unidad Educativa</span><span class="value">{{ $valor('unidad_educativa.direccion_ue') }}</span></td>
        <td colspan="2"><span class="label">Tipo de Unidad Educativa</span><table class="opciones"><tr>@foreach ($opciones['tipo_unidad_educativa'] as $codigo => $etiqueta)<td><span class="marca{{ $valor('unidad_educativa.tipo_unidad_educativa') === $codigo ? ' seleccionada' : '' }}">{{ $valor('unidad_educativa.tipo_unidad_educativa') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>@endforeach</tr></table></td>
    </tr><tr>
        <td colspan="4"><span class="label">Turnos</span><table class="opciones"><tr>@foreach ($opciones['turno_unidad_educativa'] as $codigo => $etiqueta)<td><span class="marca{{ $valor('unidad_educativa.turno_unidad_educativa') === $codigo ? ' seleccionada' : '' }}">{{ $valor('unidad_educativa.turno_unidad_educativa') === $codigo ? 'X' : '' }}</span>{{ $etiqueta }}</td>@endforeach</tr></table></td>
    </tr><tr>
        <td><span class="label">Año egreso</span><span class="value">{{ $valor('unidad_educativa.anio_egreso') }}</span></td>
        <td><span class="label">Número de título</span><span class="value">{{ $valor('unidad_educativa.numero_titulo') }}</span></td>
        <td><span class="label">Fecha emisión título</span><span class="value">{{ $valor('unidad_educativa.fecha_emision_titulo') }}</span></td>
        <td><span class="label">Universidad / Seduca</span><span class="value">{{ $valor('unidad_educativa.universidad_seduca') }} {{ $valor('unidad_educativa.cod_universidad_seduca') }}</span></td>
    </tr></table>
</section>

<footer class="pie">
    <p>Santa Cruz de la Sierra / Camiri, .... de ........ del 20....</p>
    <div class="firma">Firma del Estudiante</div>
    <p class="generado">Generado el {{ $generado }} · Código {{ $expediente->codigo_preregistro ?? $expediente->codigo_expediente }}</p>
</footer>
</body>
</html>
