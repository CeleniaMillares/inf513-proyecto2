<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Resumen de Expediente</title>
    <style>
        @page { size: A4 portrait; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1e293b; margin: 24px; }
        .cabecera { border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 16px; }
        .logo { font-size: 18px; font-weight: bold; color: #1d4ed8; }
        .subtitulo { font-size: 9px; color: #64748b; margin-top: 2px; }
        h1 { font-size: 16px; margin: 0 0 4px; }
        h2 { font-size: 12px; margin: 18px 0 8px; color: #1e40af; }
        .meta { font-size: 9px; color: #64748b; }
        table { width: 100%; border-collapse: collapse; margin-top: 6px; }
        th, td { padding: 6px 7px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; }
        th { background: #eff6ff; font-size: 9px; text-transform: uppercase; color: #475569; }
        tr:nth-child(even) td { background: #f8fafc; }
        .estado { display: inline-block; padding: 2px 6px; border-radius: 4px; background: #dbeafe; color: #1e40af; }
        .pie { margin-top: 18px; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 6px; }
    </style>
</head>
<body>
    <div class="cabecera">
        <div class="logo">FICH · UAGRM</div>
        <div class="subtitulo">Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones</div>
    </div>

    <h1>Resumen de Expediente</h1>
    <div class="meta">
        Generado: {{ $generado }} ·
        {{ $expediente->codigo_expediente ?? 'Sin código EXP' }} ·
        {{ $expediente->codigo_preregistro ? 'Pre-registro: '.$expediente->codigo_preregistro : 'Origen: ventanilla' }}
    </div>

    <h2>Datos generales</h2>
    @php
        $gestionNombreResumen = trim((string) ($expediente->gestion?->nombre ?? ''));
        $gestionTipoResumen = strtoupper((string) ($expediente->gestion?->tipo ?? 'SEMESTRAL')) === 'ANUAL' ? 'Anual' : 'Semestral';
        $gestionEtiquetaResumen = $gestionNombreResumen !== '' ? "{$gestionNombreResumen} — {$gestionTipoResumen}" : '—';
    @endphp
    <table>
        <tbody>
            <tr>
                <th style="width: 25%;">Postulante</th>
                <td>{{ trim(($expediente->postulante?->nombres ?? '').' '.($expediente->postulante?->apellidos ?? '')) ?: '—' }}</td>
            </tr>
            <tr>
                <th>Número de carnet de identidad</th>
                <td>{{ trim((string) ($expediente->postulante?->ci ?? '')) ?: '—' }}</td>
            </tr>
            <tr>
                <th>Carrera</th>
                <td>{{ $expediente->carrera?->nombre ?? '—' }}</td>
            </tr>
            <tr>
                <th>Gestión</th>
                <td>{{ $gestionEtiquetaResumen }}</td>
            </tr>
            <tr>
                <th>Trámite</th>
                <td>Trámite Oficial de Ingreso Libre</td>
            </tr>
            <tr>
                <th>Estado</th>
                <td><span class="estado">{{ $estadoLegible }}</span></td>
            </tr>
            <tr>
                <th>Fecha de registro</th>
                <td>{{ optional($expediente->fecha_registro)->format('d/m/Y H:i') ?? '—' }}</td>
            </tr>
        </tbody>
    </table>

    <h2>Estado de documentos</h2>
    <table>
        <thead>
            <tr>
                <th>Documento</th>
                <th>Estado</th>
                <th>Fecha de validación</th>
                <th>Validado por</th>
                <th>Observación</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($documentos as $documento)
                <tr>
                    <td>{{ $documento['nombre'] }}</td>
                    <td>{{ $documento['estado'] }}</td>
                    <td>{{ $documento['fecha_validacion'] ?? '—' }}</td>
                    <td>{{ $documento['validador'] ?? '—' }}</td>
                    <td>{{ $documento['observacion'] ?? '—' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" style="text-align: center;">No hay documentos registrados.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <h2>Estado de pagos</h2>
    <table>
        <thead>
            <tr>
                <th>Orden</th>
                <th>Estado orden</th>
                <th>Total</th>
                <th>Recibo</th>
                <th>Estado recibo</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($ordenes as $orden)
                <tr>
                    <td>{{ $orden['numero_orden'] }}</td>
                    <td>{{ $orden['estado'] }}</td>
                    <td>{{ $orden['monto_total'] }} Bs</td>
                    <td>{{ $orden['numero_recibo'] ?? '—' }}</td>
                    <td>{{ $orden['estado_recibo'] ?? '—' }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" style="text-align: center;">No hay órdenes de pago registradas.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div style="margin-top: 18px; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px;">
        <table style="width: 100%;">
            <tr>
                <td style="width: 110px; text-align: center;">
                    <img src="data:image/png;base64,{{ $qr }}" alt="QR de consulta" style="width: 90px; height: 90px;">
                </td>
                <td>
                    <strong>Consulta rápida del expediente</strong><br>
                    Escanea el código para ver el estado público.<br>
                    <span style="font-size: 8px; color: #64748b;">Código: {{ $expediente->codigo_expediente ?? $expediente->codigo_preregistro ?? 'consulta' }}</span>
                </td>
            </tr>
        </table>
    </div>

    <div class="pie">
        Documento generado por el Sistema de Admisión y Registro FICH.
    </div>
</body>
</html>
