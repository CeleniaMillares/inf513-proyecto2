<?php

namespace App\Support;

use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\OrdenPago;
use App\Models\Recibo;
use Illuminate\Support\Facades\DB;

class HistorialExpediente
{
    public static function obtener(Expediente $expediente): array
    {
        $idExpediente = (string) $expediente->id_expediente;
        $idFormulario = Formulario::where('id_expediente', $expediente->id_expediente)
            ->value('id_formulario');
        $idsOrdenes = OrdenPago::where('id_expediente', $expediente->id_expediente)
            ->pluck('id_orden_pago')
            ->all();
        $idsRecibos = $idsOrdenes === []
            ? []
            : Recibo::whereIn('id_orden_pago', $idsOrdenes)->pluck('id_recibo')->all();

        return DB::table('auditoria as a')
            ->leftJoin('usuarios as u', 'a.id_usuario', '=', 'u.id_usuario')
            ->select([
                'a.id_auditoria',
                'a.accion',
                'a.recurso',
                'a.resultado',
                'a.ip',
                'a.detalle',
                'a.created_at',
                DB::raw("CONCAT_WS(' ', u.nombres, u.apellidos) AS usuario_nombre"),
            ])
            ->where(function ($query) use ($idExpediente, $expediente, $idFormulario, $idsOrdenes, $idsRecibos): void {
                $query->where('a.recurso', 'expedientes/'.$idExpediente)
                    ->orWhere('a.recurso', 'like', 'expedientes/'.$idExpediente.'/%');

                if ($idFormulario) {
                    $query->orWhere('a.recurso', 'formularios/'.$idFormulario);
                }

                if ($idsOrdenes !== []) {
                    $query->orWhere(function ($subQuery) use ($idsOrdenes): void {
                        $subQuery->where('a.recurso', 'like', 'ordenes_pago/%')
                            ->whereIn(DB::raw("split_part(a.recurso, '/', 2)"), $idsOrdenes);
                    });
                }

                if ($idsRecibos !== []) {
                    $query->orWhere(function ($subQuery) use ($idsRecibos): void {
                        $subQuery->where('a.recurso', 'like', 'recibos/%')
                            ->whereIn(DB::raw("split_part(a.recurso, '/', 2)"), $idsRecibos);
                    });
                }

                $query->orWhere('a.detalle', 'ilike', '%'.$idExpediente.'%');

                if ($expediente->codigo_expediente) {
                    $query->orWhere('a.detalle', 'ilike', '%'.$expediente->codigo_expediente.'%');
                }

                if ($expediente->codigo_preregistro) {
                    $query->orWhere('a.detalle', 'ilike', '%'.$expediente->codigo_preregistro.'%');
                }
            })
            ->orderByDesc('a.created_at')
            ->get()
            ->map(fn ($registro) => [
                'id_auditoria' => (string) $registro->id_auditoria,
                'accion' => (string) $registro->accion,
                'recurso' => (string) $registro->recurso,
                'resultado' => (string) $registro->resultado,
                'ip' => (string) $registro->ip,
                'detalle' => (string) $registro->detalle,
                'usuario' => $registro->usuario_nombre ? (string) $registro->usuario_nombre : 'Sistema',
                'fecha' => (string) $registro->created_at,
            ])
            ->all();
    }
}
