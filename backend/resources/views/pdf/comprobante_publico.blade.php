<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Comprobante público de estado</title>
    <style>
        @page { size: A4 portrait; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e293b; margin: 26px; }
        .cabecera { border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 18px; }
        .logo { font-size: 18px; font-weight: bold; color: #1d4ed8; }
        .subtitulo { font-size: 9px; color: #64748b; margin-top: 2px; }
        h1 { font-size: 17px; margin: 0 0 6px; }
        h2 { font-size: 12px; margin: 18px 0 8px; color: #1e40af; }
        .meta { font-size: 9px; color: #64748b; }
        table { width: 100%; border-collapse: collapse; margin-top: 6px; }
        th, td { padding: 7px 8px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; }
        th { background: #eff6ff; font-size: 9px; text-transform: uppercase; color: #475569; }
        .estado { display: inline-block; padding: 3px 8px; border-radius: 4px; background: #dbeafe; color: #1e40af; font-weight: bold; }
        .pie { margin-top: 20px; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 6px; }
    </style>
</head>
<body>
    <div class="cabecera">
        <div class="logo">FICH · UAGRM</div>
        <div class="subtitulo">Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones</div>
    </div>

    <h1>Comprobante público de estado</h1>
    <div class="meta">Generado: {{ $generado }} · Código: {{ $codigo }}</div>

    <h2>Datos del expediente</h2>
    <table>
        <tbody>
            <tr>
                <th style="width: 25%;">Postulante</th>
                <td>{{ $nombre }}</td>
            </tr>
            <tr>
                <th>Número de carnet de identidad</th>
                <td>{{ $carnetIdentidad ?? (trim((string) ($expediente->postulante?->ci ?? '')) ?: '—') }}</td>
            </tr>
            <tr>
                <th>Carrera</th>
                <td>{{ $expediente->carrera?->nombre ?? '—' }}</td>
            </tr>
            <tr>
                <th>Gestión</th>
                <td>{{ $gestionEtiqueta ?? ($expediente->gestion?->nombre ?? '—') }}</td>
            </tr>
            <tr>
                <th>Código de consulta</th>
                <td>{{ $codigo }}</td>
            </tr>
            <tr>
                <th>Estado actual</th>
                <td><span class="estado">{{ $estadoLabel }}</span></td>
            </tr>
        </tbody>
    </table>

    <h2>Seguimiento simplificado</h2>
    <table>
        <thead>
            <tr>
                <th>Acción</th>
                <th style="width: 35%;">Fecha</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($timeline as $paso)
                <tr>
                    <td>{{ $paso['accion'] }}</td>
                    <td>{{ $paso['fecha'] }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="2">Sin movimientos registrados.</td>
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
                    <strong>Consulta rápida</strong><br>
                    Escanea el código para ver el estado público.<br>
                    <span style="font-size: 8px; color: #64748b;">{{ $codigo }}</span>
                </td>
            </tr>
        </table>
    </div>

    <div class="pie">
        Documento informativo generado por el Sistema de Admisión y Registro FICH.
    </div>
</body>
</html>
