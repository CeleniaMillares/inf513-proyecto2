<?php

namespace App\Http\Controllers;

use App\Models\Expediente;
use App\Models\Recibo;
use App\Models\Visita;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filtros = $request->validate([
            'id_gestion' => ['nullable', 'uuid', 'exists:gestiones,id_gestion'],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
        ], [
            'id_gestion.uuid' => 'La gestión debe ser un UUID válido.',
            'id_gestion.exists' => 'La gestión seleccionada no existe.',
            'fecha_inicio.date' => 'La fecha de inicio no es válida.',
            'fecha_fin.date' => 'La fecha de fin no es válida.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $expedientes = Expediente::query();
        $this->aplicarFiltrosExpediente($expedientes, $filtros);

        $porEstado = array_fill_keys([
            'PRE_REGISTRADO',
            'OBSERVADO',
            'APROBADO',
            'LISTO_REGISTRO',
        ], 0);

        $estados = (clone $expedientes)
            ->selectRaw('estado, COUNT(*) as total')
            ->groupBy('estado')
            ->pluck('total', 'estado');

        foreach ($estados as $estado => $total) {
            $porEstado[$estado] = (int) $total;
        }

        $porOrigen = ['WEB' => 0, 'VENTANILLA' => 0];

        $origenes = (clone $expedientes)
            ->selectRaw('origen, COUNT(*) as total')
            ->groupBy('origen')
            ->pluck('total', 'origen');

        foreach ($origenes as $origen => $total) {
            $porOrigen[$origen] = (int) $total;
        }

        $pagosValidados = Recibo::query()
            ->where('estado', 'VALIDADO')
            ->whereHas('ordenPago.expediente', function (Builder $query) use ($filtros): void {
                $this->aplicarFiltrosExpediente($query, $filtros);
            })
            ->count();

        $visitas = Visita::query();
        $this->aplicarFiltrosVisita($visitas, $filtros);

        return response()->json([
            'expedientes_por_estado' => $porEstado,
            'expedientes_por_origen' => $porOrigen,
            'pagos_validados' => $pagosValidados,
            'total_visitas' => (clone $visitas)->count(),
            'filtros' => [
                'id_gestion' => $filtros['id_gestion'] ?? null,
                'fecha_inicio' => $filtros['fecha_inicio'] ?? null,
                'fecha_fin' => $filtros['fecha_fin'] ?? null,
            ],
        ]);
    }

    private function aplicarFiltrosExpediente(Builder $query, array $filtros): void
    {
        if (! empty($filtros['id_gestion'])) {
            $query->where('id_gestion', $filtros['id_gestion']);
        }

        if (! empty($filtros['fecha_inicio'])) {
            $query->whereDate('fecha_registro', '>=', $filtros['fecha_inicio']);
        }

        if (! empty($filtros['fecha_fin'])) {
            $query->whereDate('fecha_registro', '<=', $filtros['fecha_fin']);
        }
    }

    private function aplicarFiltrosVisita(Builder $query, array $filtros): void
    {
        if (! empty($filtros['fecha_inicio'])) {
            $query->whereDate('fecha', '>=', $filtros['fecha_inicio']);
        }

        if (! empty($filtros['fecha_fin'])) {
            $query->whereDate('fecha', '<=', $filtros['fecha_fin']);
        }
    }
}
