<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Orden de Pago {{ $orden->numero_orden }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 18mm 18mm 18mm 18mm;
        }

        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 10.5px;
            color: #0f172a;
            margin: 0;
            padding: 0;
            line-height: 1.38;
        }

        .cabecera-tabla {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 6px;
        }

        .cabecera-tabla td {
            border: none;
            padding: 0;
            vertical-align: middle;
        }

        .logo-celda {
            width: 68px;
            text-align: left;
        }

        .logo-celda img {
            height: 60px;
            width: auto;
        }

        .membrete {
            text-align: center;
        }

        .membrete-espaciador {
            width: 68px;
        }

        .membrete-azul-1 {
            font-size: 12.5px;
            font-weight: bold;
            letter-spacing: 0.3px;
            color: #1d4ed8;
            text-transform: uppercase;
        }

        .membrete-azul-2 {
            font-size: 11px;
            font-weight: bold;
            color: #1d4ed8;
            margin-top: 2px;
            text-transform: uppercase;
        }

        .membrete-rojo {
            font-size: 10.5px;
            font-weight: bold;
            color: #dc2626;
            margin-top: 3px;
            text-transform: uppercase;
        }

        .membrete-rojo-subrayado {
            font-size: 10.5px;
            font-weight: bold;
            color: #dc2626;
            margin-top: 3px;
            text-transform: uppercase;
            text-decoration: underline;
        }

        .texto-autorizacion {
            font-size: 10px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            text-align: center;
            margin: 10px 0 8px;
        }

        .membrete-verde {
            font-size: 10.5px;
            font-weight: bold;
            color: #15803d;
            margin-top: 3px;
            text-transform: uppercase;
        }

        .linea-roja {
            border-top: 2px solid #dc2626;
            margin: 8px 0 14px;
        }

        .titulo-bloque {
            text-align: center;
            margin-bottom: 14px;
        }

        .titulo-etapa1 {
            font-size: 16px;
            font-weight: bold;
            letter-spacing: 0.8px;
            text-transform: uppercase;
            color: #1e3a8a;
            text-decoration: underline;
            margin: 0;
        }

        .titulo-etapa2 {
            font-size: 13px;
            font-weight: bold;
            letter-spacing: 0.4px;
            text-transform: uppercase;
            color: #15803d;
            text-decoration: underline;
            margin: 0;
        }

        .meta-referencia {
            font-size: 8.5px;
            color: #475569;
            margin-top: 5px;
        }

        .seccion-datos-titulo {
            background: #dbeafe;
            color: #1e3a8a;
            font-size: 9.5px;
            font-weight: bold;
            letter-spacing: 0.6px;
            text-transform: uppercase;
            padding: 5px 8px;
            border: 1px solid #93c5fd;
        }

        .tabla-datos {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }

        .tabla-datos th {
            background: #eff6ff;
            border: 1px solid #93c5fd;
            padding: 5px 8px;
            font-size: 9px;
            font-weight: bold;
            color: #1e3a8a;
            text-align: left;
        }

        .tabla-datos th.datos-banner {
            background: #dbeafe;
            color: #1e3a8a;
            font-size: 9.5px;
            text-align: center;
            letter-spacing: 0.6px;
            text-transform: uppercase;
            padding: 6px 8px;
        }

        .centro {
            text-align: center !important;
        }

        .tabla-datos td {
            border: 1px solid #94a3b8;
            padding: 7px 8px;
            font-size: 10px;
            color: #0f172a;
            vertical-align: middle;
        }

        .linea-manual {
            display: inline-block;
            width: 105px;
            border-bottom: 1px solid #000000;
        }

        .tabla-conceptos {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }

        .tabla-conceptos th {
            background: #dbeafe;
            border: 1px solid #93c5fd;
            padding: 6px 8px;
            font-size: 9.5px;
            font-weight: bold;
            text-transform: uppercase;
            color: #1e3a8a;
            text-align: left;
        }

        .tabla-conceptos td {
            border: 1px solid #94a3b8;
            padding: 7px 8px;
            font-size: 10.5px;
        }

        .fila-grupo td {
            background: #f1f5f9;
            font-weight: bold;
            color: #0f172a;
        }

        .fila-subtitulo td {
            background: #f8fafc;
            font-size: 9.5px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
        }

        .subitem {
            padding-left: 22px !important;
            color: #1e293b;
        }

        .derecha {
            text-align: right !important;
        }

        .fila-total td {
            background: #eff6ff;
            font-size: 11.5px;
            font-weight: bold;
            color: #1e3a8a;
            border-top: 2px solid #1d4ed8;
        }

        .nota-legal {
            border: 1.5px solid #dc2626;
            background: #fef2f2;
            color: #dc2626;
            font-size: 9.5px;
            font-weight: bold;
            text-align: center;
            padding: 8px 10px;
            margin-bottom: 12px;
            text-transform: uppercase;
        }

        .nota-legal-etapa1 {
            color: #dc2626;
            font-size: 9.5px;
            font-weight: bold;
            text-align: center;
            margin-top: 14px;
            text-transform: uppercase;
        }

        .nota-legal-etapa2 {
            color: #dc2626;
            font-size: 9.5px;
            font-weight: bold;
            text-align: center;
            margin-top: 14px;
            text-transform: uppercase;
        }

        .pie {
            font-size: 8px;
            color: #64748b;
            text-align: center;
        }
    </style>
</head>
<body>
@php
    $logoFichSrc = null;
    foreach ([public_path('images/logo-fich.png'), public_path('images/logo-fich.jpg')] as $rutaLogo) {
        if (is_file($rutaLogo)) {
            $ext = strtolower(pathinfo($rutaLogo, PATHINFO_EXTENSION));
            $mime = $ext === 'png' ? 'image/png' : 'image/jpeg';
            $logoFichSrc = 'data:'.$mime.';base64,'.base64_encode((string) file_get_contents($rutaLogo));
            break;
        }
    }

    $postulante = $orden->expediente?->postulante;
    $carrera = $orden->expediente?->carrera;
    $nombreCompleto = trim(($postulante?->nombres ?? '').' '.($postulante?->apellidos ?? ''));
    $codigoCarrera = trim((string) ($carrera?->codigo ?? ''));
    $planCarrera = trim((string) ($carrera?->plan ?? ''));
    $codigoPlan = $codigoCarrera !== ''
        ? ($planCarrera !== '' ? "{$codigoCarrera} - {$planCarrera}" : $codigoCarrera)
        : '—';
    $nombreCarrera = trim((string) ($carrera?->nombre ?? ''));
    $nombreCarreraUpper = mb_strtoupper($nombreCarrera !== '' ? $nombreCarrera : 'NO ESPECIFICADA', 'UTF-8');
    $carreraTexto = trim($codigoCarrera.($codigoCarrera !== '' && $nombreCarrera !== '' ? ' - ' : '').$nombreCarrera);

    $etapa = (int) ($meta['etapa_orden'] ?? 1);
    $esEtapa2 = $etapa === 2;
    $esMedicina = ($meta['modalidad_pago'] ?? null) === 'MEDICINA';

    $gestionTexto = trim((string) (
        $orden->expediente?->gestion?->nombre
        ?? ($meta['gestion_nombre'] ?? '')
    ));
    $anioSolo = preg_match('/(20\d{2})/', $gestionTexto, $coincidenciaAnio)
        ? $coincidenciaAnio[1]
        : now()->format('Y');
    $modalidadIngresoTexto = $gestionTexto !== '' ? $gestionTexto : '—';

    $numeroRegistroRaw = $esEtapa2
        ? trim((string) (
            $meta['numero_registro']
            ?? data_get($orden->expediente?->formulario?->datos_json, 'datos_personales.registro', '')
        ))
        : '';
    $numeroRegistro = ($numeroRegistroRaw !== '' && ! preg_match('/^(DEMO|EXP|PRE)-/i', $numeroRegistroRaw))
        ? $numeroRegistroRaw
        : '';

    $formatearBs = static function (float $valor): string {
        $redondeado = round($valor, 2);
        $entero = (int) floor($redondeado + 1e-9);
        $centavos = (int) round(($redondeado - $entero) * 100);
        if ($centavos >= 100) {
            $entero++;
            $centavos = 0;
        }

        if ($centavos === 0) {
            return number_format($entero, 0, ',', '.').'.-';
        }

        return number_format($redondeado, 2, ',', '.');
    };

    $etiquetasEtapa2 = [
        'análisis de provincia - facultad chaco y otros aranceles' => ['label' => 'Análisis Clínicos', 'pos' => 1],
        'servicio fotográfico' => ['label' => 'Fotografías', 'pos' => 2],
        'actualización de datos personales' => ['label' => 'Actualización de Datos Personales', 'pos' => 3],
        'aporte extraordinario club' => ['label' => 'Aporte al Club "UNIVERSIDAD"', 'pos' => 4],
        'servicio de orientación vocacional' => ['label' => 'Test Psicotécnico', 'pos' => 5],
        'matrícula universitaria' => ['label' => 'Matrícula Universitaria', 'pos' => 6],
    ];

    $conceptosOrdenados = $orden->conceptos
        ->sortBy(function ($c) use ($esEtapa2, $etiquetasEtapa2) {
            if ($esEtapa2) {
                $clave = mb_strtolower(trim((string) ($c->nombre ?? '')), 'UTF-8');
                if (isset($etiquetasEtapa2[$clave])) {
                    return [$etiquetasEtapa2[$clave]['pos'], $clave];
                }

                return [100 + (int) ($c->orden ?? 99), $clave];
            }

            return [(int) ($c->orden ?? 99), (string) ($c->nombre ?? '')];
        })
        ->values();

    $valoresReferenciaMedicina = [
        'Análisis Clínicos' => 170.00,
        'Fotografías' => 12.00,
        'Actualización de Datos Personales' => 25.00,
        'Aporte al Club "UNIVERSIDAD"' => 20.00,
        'Test Psicotécnico' => 3.00,
        'Matrícula Universitaria' => 80.00,
    ];
    $mostrarValoresReferenciaMedicina = $esEtapa2 && $esMedicina && $conceptosOrdenados->count() <= 1;
@endphp

    <table class="cabecera-tabla">
        <tr>
            <td class="logo-celda">
                @if ($logoFichSrc)
                    <img src="{{ $logoFichSrc }}" alt="Escudo FICH UAGRM">
                @endif
            </td>
            <td class="membrete">
                <div class="membrete-azul-1">UNIVERSIDAD AUTÓNOMA "GABRIEL RENÉ MORENO"</div>
                <div class="membrete-azul-2">FACULTAD INTEGRAL DEL CHACO</div>
                @if ($esEtapa2)
                    <div class="membrete-rojo-subrayado">ADMISIONES Y REGISTROS DE LA F.I.CH.</div>
                @else
                    <div class="membrete-rojo">
                        {{ $esMedicina ? 'CARRERA MEDICINA F.I.CH.' : "CARRERA {$nombreCarreraUpper} F.I.CH." }}
                    </div>
                @endif
            </td>
            <td class="membrete-espaciador"></td>
        </tr>
    </table>

    <div class="linea-roja"></div>

    <div class="titulo-bloque">
        @if ($esEtapa2)
            <div class="titulo-etapa2">ORDEN DE PAGO VALORES UNIVERSITARIOS CARRERA: "{{ $nombreCarreraUpper }}"</div>
        @else
            <div class="titulo-etapa1">ORDEN DE PAGO</div>
        @endif
    </div>

    <table class="tabla-datos">
        @if ($esEtapa2)
            <thead>
                <tr>
                    <th colspan="4" class="datos-banner">DATOS PERSONALES</th>
                </tr>
                <tr>
                    <th style="width: 38%;">Nombre (s) y Apellido (s)</th>
                    <th class="centro" style="width: 22%;">N° DE REGISTRO</th>
                    <th class="centro" style="width: 18%;">COD. CARRERA</th>
                    <th class="centro" style="width: 22%;">MODALIDAD INGRESO</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>{{ $nombreCompleto !== '' ? $nombreCompleto : '—' }}</td>
                    <td class="centro">
                        @if ($numeroRegistro !== '')
                            {{ $numeroRegistro }}
                        @else
                            <span class="linea-manual">&nbsp;</span>
                        @endif
                    </td>
                    <td class="centro">{{ $codigoPlan }}</td>
                    <td class="centro">{{ $modalidadIngresoTexto }}</td>
                </tr>
            </tbody>
        @else
            <thead>
                <tr>
                    <th colspan="3" class="datos-banner">DATOS PERSONALES</th>
                </tr>
                <tr>
                    <th style="width: 50%;">Nombre (s) y Apellido (s)</th>
                    <th style="width: 26%;">Número de carnet de identidad</th>
                    <th class="centro" style="width: 24%;">COD. CARRERA</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>{{ $nombreCompleto !== '' ? $nombreCompleto : '—' }}</td>
                    <td>{{ $postulante?->ci ?? '—' }}</td>
                    <td class="centro">{{ $codigoPlan }}</td>
                </tr>
            </tbody>
        @endif
    </table>

    @if ($esEtapa2)
        <div class="texto-autorizacion">SE AUTORIZA EL PAGO DE LOS SIGUIENTES VALORES UNIVERSITARIOS</div>

        <table class="tabla-conceptos">
            <thead>
                <tr>
                    <th>CONCEPTO:</th>
                    <th class="derecha" style="width: 175px;">MONTO A CANCELAR</th>
                </tr>
            </thead>
            <tbody>
                <tr class="fila-grupo">
                    <td>APORTE FACULTATIVO A LA CARRERA</td>
                    <td class="derecha">Bs. {{ $formatearBs((float) $orden->monto_total) }}</td>
                </tr>
                <tr class="fila-subtitulo">
                    <td colspan="2">VALORES PARA CONFIRMACIÓN NÚMERO DE REGISTRO ACADÉMICO:</td>
                </tr>
                @if ($mostrarValoresReferenciaMedicina)
                    @foreach ($valoresReferenciaMedicina as $etiquetaRef => $montoRef)
                        <tr>
                            <td class="subitem">- {{ $etiquetaRef }}</td>
                            <td class="derecha">Bs. {{ $formatearBs($montoRef) }}</td>
                        </tr>
                    @endforeach
                @else
                    @forelse ($conceptosOrdenados as $concepto)
                        @php
                            $nombreRaw = (string) ($concepto->nombre ?? '—');
                            $clave = mb_strtolower(trim($nombreRaw), 'UTF-8');
                            $etiquetaConcepto = $etiquetasEtapa2[$clave]['label'] ?? $nombreRaw;
                        @endphp
                        <tr>
                            <td class="subitem">- {{ $etiquetaConcepto }}</td>
                            <td class="derecha">Bs. {{ $formatearBs((float) ($concepto->pivot?->monto ?? $concepto->monto)) }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="2" style="text-align: center; color: #64748b;">Sin conceptos detallados</td>
                        </tr>
                    @endforelse
                @endif
            </tbody>
            <tfoot>
                <tr class="fila-total">
                    <td>MONTO A CANCELAR</td>
                    <td class="derecha">
                        @if ($mostrarValoresReferenciaMedicina)
                            Bs. {{ $formatearBs((float) $orden->monto_total) }} + Bs. 310.-
                        @else
                            Bs. {{ $formatearBs((float) $orden->monto_total) }}
                        @endif
                    </td>
                </tr>
            </tfoot>
        </table>
    @else
        <table class="tabla-conceptos">
            <thead>
                <tr>
                    <th>INGRESO A {{ $esMedicina ? 'MEDICINA' : $nombreCarreraUpper }}</th>
                    <th class="derecha" style="width: 135px;">MONTO</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($conceptosOrdenados as $concepto)
                    @php
                        $nombreConcepto = trim((string) ($concepto->nombre ?? '—'));
                        if ($conceptosOrdenados->count() === 1) {
                            $etiquetaConcepto = "APORTE FACULTATIVO {$anioSolo}";
                        } elseif (stripos($nombreConcepto, 'APORTE FACULTATIVO') !== false) {
                            $etiquetaConcepto = $nombreConcepto;
                        } else {
                            $etiquetaConcepto = "APORTE FACULTATIVO {$anioSolo} — {$nombreConcepto}";
                        }
                    @endphp
                    <tr>
                        <td>{{ $etiquetaConcepto }}</td>
                        <td class="derecha">{{ $formatearBs((float) ($concepto->pivot?->monto ?? $concepto->monto)) }} Bs.</td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="2" style="text-align: center; color: #64748b;">Sin conceptos detallados</td>
                    </tr>
                @endforelse
            </tbody>
            @if ($conceptosOrdenados->count() > 1)
                <tfoot>
                    <tr class="fila-total">
                        <td>TOTAL</td>
                        <td class="derecha">{{ $formatearBs((float) $orden->monto_total) }} Bs.</td>
                    </tr>
                </tfoot>
            @endif
        </table>
    @endif

    @if ($esEtapa2)
        <div class="nota-legal-etapa2">
            NOTA: TODO PAGO REALIZADO EN CAJA F.I.CH, EN EFECTIVO NO SE ACEPTAN DEVOLUCIONES.
        </div>
    @else
        <div class="nota-legal-etapa1">
            NOTA: TODO PAGO REALIZADO EN CAJA F.I.CH, EN EFECTIVO NO SE ACEPTAN DEVOLUCIONES
        </div>
    @endif
</body>
</html>
