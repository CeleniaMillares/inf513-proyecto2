<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Formulario;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FormularioController extends Controller
{
    public function aprobar(Request $request, string $id_expediente): JsonResponse
    {
        $formulario = Formulario::with('expediente.postulante')
            ->where('id_expediente', $id_expediente)
            ->first();

        if (! $formulario) {
            return response()->json(['mensaje' => 'Formulario no encontrado para el expediente.'], 404);
        }

        if ($formulario->estado === 'APROBADO') {
            return response()->json([
                'mensaje' => 'El formulario ya se encuentra aprobado.',
                'formulario' => $formulario,
            ]);
        }

        $formulario->update(['estado' => 'APROBADO', 'observacion' => null]);

        Auditoria::create([
            'id_usuario' => $request->user()?->id_usuario,
            'accion' => 'APROBAR_FORMULARIO',
            'recurso' => 'formularios/'.$formulario->id_formulario,
            'resultado' => 'EXITO',
            'ip' => $request->ip() ?? '0.0.0.0',
            'detalle' => 'Formulario aprobado durante el cotejo documental.',
            'created_at' => now(),
        ]);

        return response()->json([
            'mensaje' => 'Formulario aprobado correctamente.',
            'formulario' => $formulario->fresh(['expediente.postulante']),
        ]);
    }
}
