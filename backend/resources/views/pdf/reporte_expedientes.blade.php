<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Reporte de Expedientes</title>
    <style>
        @page { size: A4 landscape; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1e293b; margin: 24px; }
        .cabecera { border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 16px; }
        .logo { font-size: 18px; font-weight: bold; color: #1d4ed8; }
        .subtitulo { font-size: 9px; color: #64748b; margin-top: 2px; }
        h1 { font-size: 16px; margin: 0; }
        .meta { margin: 8px 0 16px; font-size: 9px; color: #64748b; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 6px 7px; border: 1px solid #cbd5e1; text-align: left; }
        th { background: #eff6ff; font-size: 9px; text-transform: uppercase; color: #475569; }
        tr:nth-child(even) td { background: #f8fafc; }
        .pie { margin-top: 18px; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 6px; }
    </style>
</head>
<body>
    <div class="cabecera">
        <div class="logo">FICH · UAGRM</div>
        <div class="subtitulo">Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones</div>
    </div>

    <h1>Reporte de Expedientes</h1>
    <div class="meta">Generado: {{ $generado }} · Total de registros: {{ count($filas) }}</div>

    <table>
        <thead>
            <tr>
                <th>C.I.</th>
                <th>Nombre</th>
                <th>Carrera</th>
                <th>Estado</th>
                <th>Fecha</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($filas as $fila)
                <tr>
                    <td>{{ $fila['ci'] }}</td>
                    <td>{{ $fila['nombre'] }}</td>
                    <td>{{ $fila['carrera'] }}</td>
                    <td>{{ $fila['estado'] }}</td>
                    <td>{{ $fila['fecha'] }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" style="text-align: center;">No hay expedientes registrados.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="pie">
        Documento generado por el Sistema de Admisión y Registro FICH.
    </div>
</body>
</html>
