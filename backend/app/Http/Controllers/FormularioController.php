<?php

namespace App\Http\Controllers;

use App\Models\Alerta;
use App\Models\Auditoria;
use App\Models\Formulario;
use App\Models\Expediente;
use App\Support\FichaUagrmData;
use App\Support\FichaUagrmEnums;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FormularioController extends Controller
{
    public function actualizar(Request $request, string $id_expediente): JsonResponse
    {
        $reglas = array_merge(
            ['datos_json' => ['required', 'array']],
            FichaUagrmEnums::validationRules('datos_json'),
            FichaUagrmData::validationRules('datos_json')
        );
        $validated = $request->validate($reglas, [
            'datos_json.required' => 'Los datos de la ficha son obligatorios.',
            'datos_json.array' => 'Los datos de la ficha tienen un formato inválido.',
        ]);

        $ip = $request->ip();
        $idUsuario = $request->user()?->id_usuario;

        $formulario = DB::transaction(function () use ($validated, $id_expediente, $idUsuario, $ip): Formulario {
            $expediente = Expediente::with(['postulante', 'carrera', 'gestion'])
                ->lockForUpdate()
                ->findOrFail($id_expediente);
            $expediente->verificarNoCerrado();

            $formulario = Formulario::firstOrNew(['id_expediente' => $expediente->id_expediente]);
            $anterior = $formulario->exists ? ($formulario->datos_json ?? []) : [];
            $datos = FichaUagrmData::paraExpediente(
                array_replace_recursive($anterior, $validated['datos_json']),
                $expediente->carrera,
                $expediente
            );
            unset($datos['observacion_formulario'], $datos['aclaracion_postulante']);

            if ($expediente->postulante) {
                $expediente->postulante->fill(FichaUagrmData::atributosPostulante($datos))->save();
            }

            $formulario->datos_json = $datos;
            $formulario->estado = 'PENDIENTE';
            $formulario->observacion = null;
            $formulario->created_at ??= now();
            $formulario->save();

            Alerta::where('id_expediente', $expediente->id_expediente)
                ->where('tipo', 'FORMULARIO_OBSERVADO')
                ->where('resuelta', false)
                ->update(['resuelta' => true]);

            $expediente->recalcularEstadoSegunCotejo($idUsuario, $ip);

            return $formulario;
        });

        Auditoria::registrar(
            'ACTUALIZAR_FICHA_UAGRM',
            'formularios',
            (string) $formulario->id_formulario,
            'Ficha de datos personales actualizada durante revisión de documentos.',
            $idUsuario
        );

        return response()->json([
            'mensaje' => 'Ficha actualizada correctamente. Debe aprobarse nuevamente.',
            'formulario' => $formulario->fresh(['expediente.postulante']),
        ]);
    }

    public function aprobar(Request $request, string $id_expediente): JsonResponse
    {
        $usuario = $request->user();
        $ip = $request->ip();

        $formulario = DB::transaction(function () use ($id_expediente, $usuario, $ip): ?Formulario {
            $expediente = Expediente::lockForUpdate()->find($id_expediente);
            if (! $expediente) {
                return null;
            }

            $expediente->verificarNoCerrado();

            $formulario = Formulario::where('id_expediente', $id_expediente)->first();
            if (! $formulario) {
                return null;
            }

            $datos = is_array($formulario->datos_json) ? $formulario->datos_json : [];
            unset($datos['observacion_formulario']);

            $formulario->update([
                'datos_json' => $datos,
                'estado' => 'APROBADO',
                'observacion' => null,
            ]);

            Alerta::where('id_expediente', $expediente->id_expediente)
                ->where('tipo', 'FORMULARIO_OBSERVADO')
                ->where('resuelta', false)
                ->update(['resuelta' => true]);

            $expediente->recalcularEstadoSegunCotejo($usuario?->id_usuario, $ip);

            return $formulario;
        });

        if (! $formulario) {
            return response()->json(['mensaje' => 'Formulario no encontrado para el expediente.'], 404);
        }

        Auditoria::registrar(
            'APROBAR_FORMULARIO',
            'formularios',
            (string) $formulario->id_formulario,
            'Formulario aprobado durante la revisión de documentos.',
            $usuario?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Formulario aprobado correctamente.',
            'formulario' => $formulario->fresh(['expediente.postulante']),
        ]);
    }

    public function observar(Request $request, string $id_expediente): JsonResponse
    {
        $validated = $request->validate([
            'observacion' => ['required_without:motivo', 'string', 'max:1000'],
            'motivo' => ['required_without:observacion', 'string', 'max:1000'],
        ], [
            'observacion.required_without' => 'Debe anotar qué dato de la ficha debe corregirse.',
            'motivo.required_without' => 'Debe anotar qué dato de la ficha debe corregirse.',
        ]);

        $motivo = trim((string) ($validated['observacion'] ?? $validated['motivo'] ?? ''));
        if ($motivo === '') {
            return response()->json(['mensaje' => 'Debe anotar qué dato de la ficha debe corregirse.'], 422);
        }

        $usuario = $request->user();
        $ip = $request->ip();

        $formulario = DB::transaction(function () use ($id_expediente, $motivo, $usuario, $ip): ?Formulario {
            $expediente = Expediente::with(['postulante', 'carrera', 'gestion'])
                ->lockForUpdate()
                ->find($id_expediente);
            if (! $expediente) {
                return null;
            }

            $expediente->verificarNoCerrado();

            $formulario = Formulario::firstOrNew(['id_expediente' => $expediente->id_expediente]);
            $datos = $formulario->exists && is_array($formulario->datos_json)
                ? $formulario->datos_json
                : FichaUagrmData::paraExpediente([], $expediente->carrera, $expediente);
            $datos['observacion_formulario'] = $motivo;

            $formulario->datos_json = $datos;
            $formulario->estado = 'OBSERVADO';
            $formulario->observacion = $motivo;
            $formulario->created_at ??= now();
            $formulario->save();

            Alerta::create([
                'id_expediente' => $expediente->id_expediente,
                'tipo' => 'FORMULARIO_OBSERVADO',
                'mensaje' => "La ficha de datos personales fue observada. Motivo: {$motivo}",
                'resuelta' => false,
                'created_at' => now(),
            ]);

            $expediente->recalcularEstadoSegunCotejo($usuario?->id_usuario, $ip);

            return $formulario;
        });

        if (! $formulario) {
            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        Auditoria::registrar(
            'OBSERVAR_FORMULARIO',
            'formularios',
            (string) $formulario->id_formulario,
            "Formulario observado. Motivo: {$motivo}",
            $usuario?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Formulario observado correctamente.',
            'formulario' => $formulario->fresh(['expediente.postulante']),
        ]);
    }
}
