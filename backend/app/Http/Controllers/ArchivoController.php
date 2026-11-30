<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Expediente;
use App\Models\PrestamoExpediente;
use App\Models\UbicacionArchivo;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ArchivoController extends Controller
{
    public function registrarUbicacion(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_expediente' => ['required', 'uuid', 'exists:expedientes,id_expediente'],
            'gabinete' => ['required', 'string', 'max:20'],
            'cajon' => ['required', 'string', 'max:20'],
            'posicion' => ['required', 'string', 'max:20'],
        ], [
            'id_expediente.required' => 'El expediente es obligatorio.',
            'id_expediente.uuid' => 'El expediente debe ser un UUID válido.',
            'id_expediente.exists' => 'El expediente seleccionado no existe.',
            'gabinete.required' => 'El gabinete es obligatorio.',
            'cajon.required' => 'El cajón es obligatorio.',
            'posicion.required' => 'La posición es obligatoria.',
        ]);

        $ubicacion = UbicacionArchivo::where('id_expediente', $validated['id_expediente'])->first();
        $creada = $ubicacion === null;

        $datos = [
            'gabinete' => $validated['gabinete'],
            'cajon' => $validated['cajon'],
            'posicion' => $validated['posicion'],
            'updated_at' => now(),
        ];

        if ($creada) {
            $ubicacion = UbicacionArchivo::create(array_merge($datos, [
                'id_expediente' => $validated['id_expediente'],
                'estado' => 'EN_ARCHIVO',
            ]));
        } else {
            $ubicacion->update($datos);
        }

        Auditoria::registrar(
            $creada ? 'registrar_ubicacion_expediente' : 'actualizar_ubicacion_expediente',
            'expedientes',
            $validated['id_expediente'],
            "Ubicación física {$validated['gabinete']}-{$validated['cajon']}-{$validated['posicion']} ".($creada ? 'registrada' : 'actualizada').'.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => $creada
                ? 'Ubicación registrada correctamente.'
                : 'Ubicación actualizada correctamente.',
            'ubicacion' => $ubicacion->load('expediente.postulante'),
        ], $creada ? 201 : 200);
    }

    public function registrarPrestamo(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_expediente' => ['required', 'uuid', 'exists:expedientes,id_expediente'],
            'prestado_a' => ['required', 'string', 'max:150'],
            'motivo' => ['nullable', 'string'],
        ], [
            'id_expediente.required' => 'El expediente es obligatorio.',
            'id_expediente.uuid' => 'El expediente debe ser un UUID válido.',
            'id_expediente.exists' => 'El expediente seleccionado no existe.',
            'prestado_a.required' => 'El responsable del préstamo es obligatorio.',
            'prestado_a.max' => 'El responsable no puede superar los 150 caracteres.',
        ]);

        $prestamo = DB::transaction(function () use ($validated): PrestamoExpediente {
            $ubicacion = UbicacionArchivo::where('id_expediente', $validated['id_expediente'])
                ->lockForUpdate()
                ->first();

            if (! $ubicacion) {
                abort(response()->json([
                    'mensaje' => 'El expediente no tiene una ubicación registrada.',
                ], 404));
            }

            if ($ubicacion->estado === 'PRESTADO') {
                abort(response()->json([
                    'mensaje' => 'El expediente ya se encuentra prestado.',
                ], 422));
            }

            $prestamo = PrestamoExpediente::create([
                'id_expediente' => $validated['id_expediente'],
                'prestado_a' => $validated['prestado_a'],
                'motivo' => $validated['motivo'] ?? null,
                'fecha_prestamo' => now(),
                'estado' => 'PRESTADO',
            ]);

            $ubicacion->update([
                'estado' => 'PRESTADO',
                'updated_at' => now(),
            ]);

            return $prestamo->load('expediente');
        });

        Auditoria::registrar(
            'registrar_prestamo_expediente',
            'expedientes',
            $prestamo->id_expediente,
            "Expediente prestado a {$prestamo->prestado_a}. Motivo: ".($prestamo->motivo ?? 'no indicado').'.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Préstamo registrado correctamente.',
            'prestamo' => $prestamo,
        ], 201);
    }

    public function registrarDevolucion(Request $request, string $id_prestamo): JsonResponse
    {
        $prestamo = DB::transaction(function () use ($id_prestamo): PrestamoExpediente {
            $prestamo = PrestamoExpediente::whereKey($id_prestamo)
                ->lockForUpdate()
                ->firstOrFail();

            if ($prestamo->estado !== 'DEVUELTO') {
                $prestamo->update([
                    'estado' => 'DEVUELTO',
                    'fecha_devolucion' => now(),
                ]);

                UbicacionArchivo::where('id_expediente', $prestamo->id_expediente)->update([
                    'estado' => 'EN_ARCHIVO',
                    'updated_at' => now(),
                ]);
            }

            return $prestamo->load('expediente');
        });

        Auditoria::registrar(
            'registrar_devolucion_expediente',
            'expedientes',
            $prestamo->id_expediente,
            'Expediente devuelto al archivo físico.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'mensaje' => 'Devolución registrada correctamente.',
            'prestamo' => $prestamo,
        ]);
    }

    public function descargarEtiqueta(Request $request, string $id_expediente)
    {
        $expediente = Expediente::with(['postulante', 'carrera'])->findOrFail($id_expediente);
        $ubicacion = UbicacionArchivo::where('id_expediente', $id_expediente)->first();

        if (! $ubicacion) {
            Auditoria::registrar(
                'descargar_etiqueta_expediente',
                'expedientes',
                $id_expediente,
                'Descarga de etiqueta rechazada: el expediente no tiene ubicación registrada.',
                $request->user()?->id_usuario,
                'FALLO'
            );

            abort(response()->json([
                'mensaje' => 'El expediente no tiene una ubicación registrada.',
            ], 404));
        }

        $pdf = PDF::loadView('pdf.etiqueta_expediente', [
            'expediente' => $expediente,
            'ubicacion' => $ubicacion,
        ])->setPaper('a6', 'portrait');

        Auditoria::registrar(
            'descargar_etiqueta_expediente',
            'expedientes',
            $expediente->id_expediente,
            'Etiqueta física del expediente descargada.',
            $request->user()?->id_usuario
        );

        return $pdf->download('etiqueta.pdf');
    }

    public function showUbicacion(string $id_expediente): JsonResponse
    {
        $ubicacion = UbicacionArchivo::with([
            'expediente.postulante',
            'prestamos' => fn ($query) => $query->orderByDesc('fecha_prestamo'),
        ])
            ->where('id_expediente', $id_expediente)
            ->first();

        if (! $ubicacion) {
            return response()->json([
                'mensaje' => 'El expediente no tiene una ubicación registrada.',
            ], 404);
        }

        return response()->json([
            'ubicacion' => $ubicacion,
            'historial_prestamos' => $ubicacion->prestamos,
        ]);
    }
}
