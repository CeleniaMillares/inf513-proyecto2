<?php

namespace App\Http\Controllers;

use App\Exports\ExpedientesExport;
use App\Models\Auditoria;
use App\Models\Expediente;
use App\Models\Recibo;
use App\Models\Visita;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Maatwebsite\Excel\Facades\Excel;

class ReporteController extends Controller
{
    public function operativos(): JsonResponse
    {
        $porEstado = array_fill_keys([
            'PRE_REGISTRADO',
            'OBSERVADO',
            'APROBADO',
            'LISTO_REGISTRO',
        ], 0);

        $estados = Expediente::query()
            ->selectRaw('estado, COUNT(*) as total')
            ->groupBy('estado')
            ->pluck('total', 'estado');

        foreach ($estados as $estado => $total) {
            $porEstado[$estado] = (int) $total;
        }

        $porOrigen = ['WEB' => 0, 'VENTANILLA' => 0];

        $origenes = Expediente::query()
            ->selectRaw('origen, COUNT(*) as total')
            ->groupBy('origen')
            ->pluck('total', 'origen');

        foreach ($origenes as $origen => $total) {
            $porOrigen[$origen] = (int) $total;
        }

        return response()->json([
            'expedientes_por_estado' => $porEstado,
            'expedientes_por_origen' => $porOrigen,
            'total_expedientes' => array_sum($porEstado),
        ]);
    }

    public function financieros(): JsonResponse
    {
        $validados = Recibo::query()->where('estado', 'VALIDADO');
        $pendientes = Recibo::query()->where('estado', 'PENDIENTE');

        return response()->json([
            'pagos_validados' => (clone $validados)->count(),
            'pagos_pendientes' => (clone $pendientes)->count(),
            'monto_total_recaudado' => round((float) (clone $validados)->sum('monto'), 2),
        ]);
    }

    public function accesos(): JsonResponse
    {
        $desde = now()->subDays(6)->toDateString();

        $visitas = Visita::query()
            ->selectRaw('fecha, COUNT(*) as total')
            ->where('fecha', '>=', $desde)
            ->groupBy('fecha')
            ->orderBy('fecha')
            ->pluck('total', 'fecha');

        $visitasPorDia = collect(range(0, 6))->map(function (int $indice) use ($visitas): array {
            $fecha = now()->subDays(6 - $indice)->toDateString();

            return [
                'fecha' => $fecha,
                'total' => (int) ($visitas[$fecha] ?? 0),
            ];
        });

        return response()->json([
            'visitas_por_dia' => $visitasPorDia,
            'total_visitas_ultimos_7_dias' => $visitasPorDia->sum('total'),
            'total_logins_fallidos' => Auditoria::query()
                ->where('accion', 'LOGIN')
                ->where('resultado', 'FALLO')
                ->count(),
        ]);
    }

    public function exportarExcel(Request $request)
    {
        Auditoria::registrar(
            'descargar_reporte_expedientes_excel',
            'reportes',
            'expedientes',
            'Reporte de expedientes exportado en Excel.',
            $request->user()?->id_usuario
        );

        return Excel::download(new ExpedientesExport, 'expedientes.xlsx');
    }

    public function exportarPdf(Request $request)
    {
        $pdf = PDF::loadView('pdf.reporte_expedientes', [
            'filas' => ExpedientesExport::filas(),
            'generado' => now()->format('d/m/Y H:i'),
        ]);

        Auditoria::registrar(
            'descargar_reporte_expedientes_pdf',
            'reportes',
            'expedientes',
            'Reporte de expedientes exportado en PDF.',
            $request->user()?->id_usuario
        );

        return $pdf->download('reporte-expedientes.pdf');
    }
}
