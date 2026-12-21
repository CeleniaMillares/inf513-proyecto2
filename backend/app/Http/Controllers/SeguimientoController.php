<?php

namespace App\Http\Controllers;

use App\Events\ExpedienteEstadoCambiado;
use App\Mail\AvisoExpedienteListo;
use App\Models\Alerta;
use App\Models\Auditoria;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\OrdenPago;
use App\Models\Recibo;
use App\Models\UbicacionArchivo;
use App\Support\EstadoExpediente;
use App\Support\HistorialExpediente;
use App\Support\RequisitosSnapshot;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SeguimientoController extends Controller
{
    private const ETIQUETAS = [
        'formulario' => 'formulario aprobado',
        'documentos' => 'todos los requisitos obligatorios validados',
        'documentos_sin_observaciones' => 'ningún documento observado',
        'pagos' => 'orden pagada con recibo validado y sin pagos pendientes u observados',
        'archivo' => 'ubicación física registrada y disponible en el archivo',
        'alertas' => 'ninguna alerta administrativa abierta',
    ];

    public function estadoExpediente(Request $request, string $id_expediente): JsonResponse
    {
        $expediente = Expediente::with('postulante', 'carrera')
            ->findOrFail($id_expediente);

        $evaluacion = $this->evaluar($expediente);
        $historial = HistorialExpediente::obtener($expediente);

        Auditoria::registrar(
            'consultar_seguimiento',
            'expedientes',
            $expediente->id_expediente,
            'Semáforo e historial de seguimiento consultados desde el administrador.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'formulario' => $evaluacion['formulario'],
            'documentos' => $evaluacion['documentos'],
            'documentos_sin_observaciones' => $evaluacion['documentos_sin_observaciones'],
            'pagos' => $evaluacion['pagos'],
            'archivo' => $evaluacion['archivo'],
            'alertas' => $evaluacion['alertas'],
            'faltantes' => $evaluacion['faltantes'],
            'puede_cerrar' => count($evaluacion['faltantes']) === 0,
            'estado_expediente' => $expediente->estado,
            'estado_expediente_legible' => EstadoExpediente::etiqueta($expediente->estado),
            'historial' => $historial,
            'expediente' => [
                'id_expediente' => $expediente->id_expediente,
                'codigo_expediente' => $expediente->codigo_expediente,
                'estado' => $expediente->estado,
                'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
                'postulante' => $expediente->postulante,
            ],
        ]);
    }

    public function cerrarExpediente(Request $request, string $id_expediente): JsonResponse
    {
        $expediente = DB::transaction(function () use ($id_expediente, $request): Expediente {
            $expediente = Expediente::with('carrera')
                ->whereKey($id_expediente)
                ->lockForUpdate()
                ->firstOrFail();

            if ($expediente->estado === 'LISTO_REGISTRO') {
                throw new HttpResponseException(response()->json([
                    'mensaje' => 'El expediente ya se encuentra listo para registro institucional.',
                ], 423));
            }

            $evaluacion = $this->evaluar($expediente);
            if ($evaluacion['faltantes'] !== []) {
                throw new HttpResponseException(response()->json([
                    'mensaje' => 'No se puede cerrar el expediente. Falta: '.implode(', ', $evaluacion['faltantes']).'.',
                    'faltantes' => $evaluacion['faltantes'],
                    'formulario' => $evaluacion['formulario'],
                    'documentos' => $evaluacion['documentos'],
                    'documentos_sin_observaciones' => $evaluacion['documentos_sin_observaciones'],
                    'pagos' => $evaluacion['pagos'],
                    'archivo' => $evaluacion['archivo'],
                    'alertas' => $evaluacion['alertas'],
                ], 422));
            }

            $estadoAnterior = $expediente->estado;
            $expediente->update([
                'estado' => 'LISTO_REGISTRO',
                'id_usuario_cierre' => $request->user()->id_usuario,
                'fecha_cierre' => now(),
            ]);

            event(new ExpedienteEstadoCambiado(
                $expediente,
                $estadoAnterior,
                'LISTO_REGISTRO',
                $request->user()?->id_usuario,
                $request->ip(),
                'Expediente cerrado con las seis condiciones de cumplimiento.'
            ));

            Auditoria::registrar(
                'CERRAR_EXPEDIENTE',
                'expedientes',
                $expediente->id_expediente,
                'Expediente cerrado y marcado como listo para registro institucional.',
                $request->user()?->id_usuario
            );

            return $expediente->load('postulante');
        });

        $this->notificarExpedienteListo($expediente);

        return response()->json([
            'mensaje' => 'Expediente marcado como listo para registro institucional.',
            'expediente' => $expediente,
        ]);
    }

    public function reabrirExpediente(Request $request, string $id_expediente): JsonResponse
    {
        $validated = $request->validate([
            'motivo' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'motivo.required' => 'El motivo de reapertura es obligatorio.',
            'motivo.string' => 'El motivo de reapertura debe ser texto.',
            'motivo.min' => 'El motivo de reapertura debe tener al menos 5 caracteres.',
            'motivo.max' => 'El motivo de reapertura no puede superar los 500 caracteres.',
        ]);

        $expediente = DB::transaction(function () use ($id_expediente, $request, $validated): Expediente {
            $expediente = Expediente::whereKey($id_expediente)
                ->lockForUpdate()
                ->firstOrFail();

            if ($expediente->estado !== 'LISTO_REGISTRO') {
                throw new HttpResponseException(response()->json([
                    'mensaje' => 'Solo se puede reabrir un expediente que esté listo para registro institucional.',
                ], 422));
            }

            $expediente->update([
                'id_usuario_cierre' => null,
                'fecha_cierre' => null,
            ]);

            $expediente->recalcularEstadoSegunCotejo(
                $request->user()?->id_usuario,
                $request->ip(),
                true,
                false
            );
            $expediente->refresh();
            $estadoResultante = $expediente->estado;

            event(new ExpedienteEstadoCambiado(
                $expediente,
                'LISTO_REGISTRO',
                $estadoResultante,
                $request->user()?->id_usuario,
                $request->ip(),
                'Expediente reabierto. Motivo: '.$validated['motivo']
            ));

            Auditoria::registrar(
                'REABRIR_EXPEDIENTE',
                'expedientes',
                $expediente->id_expediente,
                "Motivo: {$validated['motivo']} (estado resultante: {$estadoResultante})",
                $request->user()?->id_usuario
            );

            return $expediente->load('postulante');
        });

        return response()->json([
            'mensaje' => 'Expediente reabierto correctamente.',
            'expediente' => $expediente,
        ]);
    }

    public function alertas(Request $request): JsonResponse
    {
        DB::transaction(function (): void {
            OrdenPago::where('estado', 'PENDIENTE')
                ->orderBy('id_orden_pago')
                ->get()
                ->each(function (OrdenPago $orden): void {
                    $expediente = Expediente::whereKey($orden->id_expediente)
                        ->lockForUpdate()
                        ->first();

                    if (! $expediente) {
                        return;
                    }

                    $mensaje = "La orden de pago {$orden->numero_orden} se encuentra pendiente de pago.";
                    $existe = Alerta::where('id_expediente', $expediente->id_expediente)
                        ->where('tipo', 'PAGO_PENDIENTE')
                        ->where('mensaje', $mensaje)
                        ->exists();

                    if (! $existe) {
                        Alerta::create([
                            'id_expediente' => $expediente->id_expediente,
                            'tipo' => 'PAGO_PENDIENTE',
                            'mensaje' => $mensaje,
                            'resuelta' => false,
                            'created_at' => now(),
                        ]);
                    }
                });
        });

        Auditoria::registrar(
            'CONSULTAR_ALERTAS_ADMINISTRATIVAS',
            'alertas',
            'listado',
            'Listado de alertas administrativas consultado.',
            $request->user()?->id_usuario
        );

        $alertas = Alerta::with('expediente.postulante')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['alertas' => $alertas]);
    }

    public function resolverAlerta(Request $request, string $id_alerta): JsonResponse
    {
        $alerta = DB::transaction(function () use ($id_alerta, $request): Alerta {
            $alerta = Alerta::whereKey($id_alerta)->lockForUpdate()->firstOrFail();
            $alerta->update(['resuelta' => true]);

            Auditoria::registrar(
                'RESOLVER_ALERTA_ADMINISTRATIVA',
                'alertas',
                $alerta->id_alerta,
                "Alerta '{$alerta->tipo}' marcada como resuelta.",
                $request->user()?->id_usuario
            );

            return $alerta->load('expediente.postulante');
        });

        return response()->json([
            'mensaje' => 'Alerta marcada como resuelta.',
            'alerta' => $alerta,
        ]);
    }

    private function notificarExpedienteListo(Expediente $expediente): void
    {
        $postulante = $expediente->postulante;

        if (! $postulante?->email) {
            return;
        }

        try {
            Mail::to($postulante->email)->send(new AvisoExpedienteListo(
                trim($postulante->nombres.' '.$postulante->apellidos)
            ));
        } catch (Throwable $error) {
            Log::error('No se pudo enviar el aviso de expediente listo.', [
                'id_expediente' => $expediente->id_expediente,
                'error' => $error->getMessage(),
            ]);
        }
    }

    private function evaluar(Expediente $expediente): array
    {
        $formularioOk = Formulario::where('id_expediente', $expediente->id_expediente)
            ->where('estado', 'APROBADO')
            ->exists();

        $requisitosRequeridos = RequisitosSnapshot::requisitos($expediente)->filter(
            fn ($requisito) => $requisito['obligatorio'] && $requisito['activo']
        );

        $idsRequeridos = $requisitosRequeridos->pluck('id_requisito')->all();
        $documentos = $expediente->documentos()->get();
        $documentosRequeridos = $documentos->filter(
            fn ($documento) => in_array($documento->id_requisito, $idsRequeridos, true)
        );
        $documentosPorRequisito = $documentosRequeridos->keyBy('id_requisito');
        $documentosOk = $requisitosRequeridos->isEmpty()
            || $requisitosRequeridos->every(
                fn ($requisito) => $documentosPorRequisito->get($requisito['id_requisito'])?->estado === 'VALIDADO'
            );
        $documentosSinObservaciones = ! $documentos->contains(
            fn ($documento) => $documento->estado === 'OBSERVADO'
        );

        $ordenes = OrdenPago::where('id_expediente', $expediente->id_expediente);
        $pagoValidado = (clone $ordenes)
            ->where('estado', 'PAGADA')
            ->whereHas('recibo', fn ($query) => $query->where('estado', 'VALIDADO'))
            ->exists();
        $ordenesPendientes = (clone $ordenes)->where('estado', 'PENDIENTE')->exists();
        $recibosPendientesOObservados = Recibo::whereIn('estado', ['PENDIENTE', 'OBSERVADO'])
            ->whereHas('ordenPago', fn ($query) => $query
                ->where('id_expediente', $expediente->id_expediente)
                ->whereIn('estado', ['PENDIENTE', 'PAGADA']))
            ->exists();
        $pagosOk = $pagoValidado && ! $ordenesPendientes && ! $recibosPendientesOObservados;

        $archivoOk = UbicacionArchivo::where('id_expediente', $expediente->id_expediente)
            ->where('estado', 'EN_ARCHIVO')
            ->exists();
        $alertasOk = ! Alerta::where('id_expediente', $expediente->id_expediente)
            ->where('resuelta', false)
            ->exists();

        $estado = [
            'formulario' => $formularioOk,
            'documentos' => $documentosOk,
            'documentos_sin_observaciones' => $documentosSinObservaciones,
            'pagos' => $pagosOk,
            'archivo' => $archivoOk,
            'alertas' => $alertasOk,
        ];

        $faltantes = [];

        foreach (self::ETIQUETAS as $clave => $etiqueta) {
            if (! $estado[$clave]) {
                $faltantes[] = $etiqueta;
            }
        }

        return array_merge($estado, ['faltantes' => $faltantes]);
    }
}
