<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Orden de Pago {{ $orden->numero_orden }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e293b; margin: 32px; }
        .cabecera { border-bottom: 2px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 20px; }
        .logo { font-size: 20px; font-weight: bold; color: #1d4ed8; }
        .subtitulo { font-size: 10px; color: #64748b; margin-top: 2px; }
        h1 { font-size: 18px; margin: 0 0 14px; }
        table { width: 100%; border-collapse: collapse; }
        td, th { padding: 7px 8px; border: 1px solid #cbd5e1; text-align: left; }
        th { background: #eff6ff; font-size: 10px; text-transform: uppercase; color: #475569; }
        .datos { margin-bottom: 18px; }
        .datos td { border: none; padding: 3px 0; }
        .etiqueta { font-weight: bold; color: #475569; width: 130px; }
        .derecha { text-align: right; }
        .total { font-size: 14px; font-weight: bold; background: #f8fafc; }
        .pie { margin-top: 28px; font-size: 9px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; }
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
@endphp
    <div class="cabecera">
        <table>
            <tr>
                @if ($logoFichSrc)
                    <td style="border: none; width: 56px; padding: 0 10px 0 0; vertical-align: middle;">
                        <img src="{{ $logoFichSrc }}" alt="Escudo FICH UAGRM" style="height: 48px; width: auto;">
                    </td>
                @endif
                <td style="border: none; padding: 0; vertical-align: middle;">
                    <div class="logo">FICH · UAGRM</div>
                    <div class="subtitulo">Facultad Integral del Chaco — Admisión y Registro</div>
                </td>
            </tr>
        </table>
    </div>

    <h1>
        Orden de Pago {{ $orden->numero_orden }}
        @if (! empty($meta['etapa_orden']))
            — Orden {{ $meta['etapa_orden'] }}
        @endif
    </h1>

    <table class="datos">
        <tr>
            <td class="etiqueta">Postulante:</td>
            <td>
                {{ $orden->expediente?->postulante?->nombres }}
                {{ $orden->expediente?->postulante?->apellidos }}
            </td>
            <td class="etiqueta">C.I.:</td>
            <td>{{ $orden->expediente?->postulante?->ci ?? '—' }}</td>
        </tr>
        <tr>
            <td class="etiqueta">Expediente:</td>
            <td>{{ $orden->expediente?->codigo_expediente ?? '—' }}</td>
            <td class="etiqueta">Carrera:</td>
            <td>{{ $orden->expediente?->carrera?->nombre ?? '—' }}</td>
        </tr>
        <tr>
            <td class="etiqueta">Modalidad:</td>
            <td>{{ $meta['modalidad_label'] ?? 'Semestralizada' }}</td>
            <td class="etiqueta">Periodo Académico:</td>
            <td>{{ $orden->expediente?->gestion?->nombre ?? '—' }}</td>
        </tr>
        <tr>
            <td class="etiqueta">N° de Registro:</td>
            <td>{{ ! empty($meta['numero_registro']) ? $meta['numero_registro'] : '—' }}</td>
            <td class="etiqueta">Estado:</td>
            <td>{{ $orden->estado }}</td>
        </tr>
        <tr>
            <td class="etiqueta">Fecha:</td>
            <td colspan="3">{{ optional($orden->created_at)->format('d/m/Y H:i') }}</td>
        </tr>
    </table>

    <table>
        <thead>
            <tr>
                <th>Concepto</th>
                <th class="derecha">Monto (Bs.)</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($orden->conceptos as $concepto)
                <tr>
                    <td>{{ $concepto->nombre ?? '—' }}</td>
                    <td class="derecha">{{ number_format((float) ($concepto->pivot?->monto ?? $concepto->monto), 2, '.', ',') }}</td>
                </tr>
            @endforeach
        </tbody>
        <tfoot>
            <tr class="total">
                <td>Total</td>
                <td class="derecha">{{ number_format((float) $orden->monto_total, 2, '.', ',') }}</td>
            </tr>
        </tfoot>
    </table>

    <div class="pie">
        Documento generado por el Sistema de Admisión y Registro FICH. Pago registrado de forma presencial.
    </div>
</body>
</html>
