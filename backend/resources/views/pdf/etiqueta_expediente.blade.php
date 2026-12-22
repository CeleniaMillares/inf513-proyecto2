<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Etiqueta {{ $expediente->codigo_expediente ?? $expediente->codigo_preregistro }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #0f172a; margin: 18px; }
        .etiqueta { border: 2px solid #1d4ed8; border-radius: 6px; padding: 14px; }
        .cabecera { font-size: 13px; font-weight: bold; color: #1d4ed8; border-bottom: 1px solid #bfdbfe; padding-bottom: 6px; margin-bottom: 10px; }
        .codigo { font-size: 17px; font-weight: bold; letter-spacing: 0.5px; margin-bottom: 8px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 3px 0; vertical-align: top; }
        .clave { font-weight: bold; color: #475569; width: 135px; }
        .ubicacion { margin-top: 9px; padding: 7px; background: #eff6ff; border-radius: 4px; font-weight: bold; }
    </style>
</head>
<body>
    <div class="etiqueta">
        <div class="cabecera">FICH · UAGRM · ARCHIVO FÍSICO</div>
        <div class="codigo">{{ $expediente->codigo_expediente ?? $expediente->codigo_preregistro }}</div>
        <table>
            <tr>
                <td class="clave">Postulante:</td>
                <td>{{ trim(($expediente->postulante?->nombres ?? '').' '.($expediente->postulante?->apellidos ?? '')) ?: '—' }}</td>
            </tr>
            <tr>
                <td class="clave">Carnet de identidad:</td>
                <td>{{ trim((string) ($expediente->postulante?->ci ?? '')) ?: '—' }}</td>
            </tr>
            <tr>
                <td class="clave">Carrera:</td>
                <td>{{ $expediente->carrera?->nombre ?? '—' }}</td>
            </tr>
        </table>
        <div class="ubicacion">
            {{ $detalle['etiqueta'] ?? ("Gabinete {$ubicacion->gabinete} — {$ubicacion->cajon}") }}
            @if(! empty($ubicacion->posicion))
                <br>Gaveta / Carpeta: {{ $ubicacion->posicion }}
            @endif
        </div>
    </div>
</body>
</html>
