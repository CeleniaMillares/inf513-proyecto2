<?php

namespace App\Http\Controllers;

use App\Events\ExpedienteEstadoCambiado;
use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\Gestion;
use App\Models\Postulante;
use App\Models\TipoTramite;
use App\Support\EstadoExpediente;
use App\Support\HistorialExpediente;
use App\Support\QrCodePng;
use App\Support\RequisitosSnapshot;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ExpedienteController extends Controller
{
    public function buscarPorCi(Request $request, string $termino): JsonResponse
    {
        $termino = trim($termino);

        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'tipoTramite.requisitos',
            'formulario',
            'documentos.requisito',
        ])
            ->where(function ($query) use ($termino): void {
                $query->whereHas('postulante', fn ($q) => $q->where('ci', $termino))
                    ->orWhere('codigo_expediente', $termino)
                    ->orWhere('codigo_preregistro', $termino);
            })
            ->orderByDesc('fecha_registro')
            ->first();

        if (! $expediente) {
            Auditoria::registrar(
                'buscar_expediente_admin',
                'expedientes',
                'sin-resultado',
                'Búsqueda administrativa sin resultados por C.I. o código.',
                $request->user()?->id_usuario,
                'FALLO'
            );

            return response()->json(['mensaje' => 'No se encontró un expediente para el C.I. o código proporcionado.'], 404);
        }

        RequisitosSnapshot::congelar($expediente);
        RequisitosSnapshot::sincronizarDocumentos($expediente);
        $expediente->load('documentos.requisito', 'documentos.validador');
        $expediente->setAttribute('estado_legible', EstadoExpediente::etiqueta($expediente->estado));

        Auditoria::registrar(
            'buscar_expediente_admin',
            'expedientes',
            $expediente->id_expediente,
            'Expediente localizado desde búsqueda administrativa.',
            $request->user()?->id_usuario
        );

        return response()->json(['expediente' => $expediente]);
    }

    public function opcionesVentanilla(): JsonResponse
    {
        return response()->json([
            'carreras' => Carrera::where('activo', true)->orderBy('nombre')->get(['id_carrera', 'nombre']),
            'gestiones' => Gestion::where('activa', true)->orderByDesc('created_at')->get(['id_gestion', 'nombre']),
            'tipos_tramite' => TipoTramite::where('activo', true)->orderBy('nombre')->get(['id_tipo_tramite', 'nombre']),
        ]);
    }

    public function confirmar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_expediente' => ['nullable', 'uuid', 'exists:expedientes,id_expediente'],
            'ci' => ['required_without:id_expediente', 'string', 'max:20'],
            'nombres' => ['required_without:id_expediente', 'string', 'max:100'],
            'apellidos' => ['required_without:id_expediente', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:150'],
            'telefono' => ['nullable', 'string', 'max:30'],
            'colegio_procedencia' => ['nullable', 'string', 'max:150'],
            'id_carrera' => ['required_without:id_expediente', 'uuid', 'exists:carreras,id_carrera'],
            'id_gestion' => ['required_without:id_expediente', 'uuid', 'exists:gestiones,id_gestion'],
            'id_tipo_tramite' => ['required_without:id_expediente', 'uuid', 'exists:tipos_tramite,id_tipo_tramite'],
            'datos_formulario' => ['nullable', 'array'],
        ], [
            'id_expediente.exists' => 'El expediente seleccionado no existe.',
            'ci.required_without' => 'El CI es obligatorio para crear un expediente desde ventanilla.',
            'nombres.required_without' => 'Los nombres son obligatorios.',
            'apellidos.required_without' => 'Los apellidos son obligatorios.',
        ]);

        $usuario = $request->user();
        $ip = $request->ip();

        $expediente = DB::transaction(function () use ($validated, $usuario, $ip) {
            if (! empty($validated['id_expediente'])) {
                $expediente = Expediente::with('tipoTramite.requisitos')
                    ->lockForUpdate()
                    ->findOrFail($validated['id_expediente']);

                Carrera::validarCupo($expediente->id_carrera, $expediente->id_gestion);

                $estadoAnterior = $expediente->estado;
                $postulante = $expediente->postulante;

                if ($postulante) {
                    $datosPostulante = array_filter([
                        'nombres' => $validated['nombres'] ?? null,
                        'apellidos' => $validated['apellidos'] ?? null,
                        'email' => $validated['email'] ?? null,
                        'telefono' => $validated['telefono'] ?? null,
                        'colegio_procedencia' => $validated['colegio_procedencia'] ?? null,
                    ], fn ($valor) => $valor !== null && $valor !== '');

                    if (! empty($datosPostulante['email'])) {
                        $emailEnUso = Postulante::where('email', $datosPostulante['email'])
                            ->where('id_postulante', '!=', $postulante->id_postulante)
                            ->exists();
                        if ($emailEnUso) {
                            throw ValidationException::withMessages(['email' => 'El correo electrónico ya está registrado.']);
                        }
                    }

                    if (! empty($datosPostulante)) {
                        $postulante->update($datosPostulante);
                    }
                }

                $codigoExpediente = $this->codigoEsVigente($expediente->codigo_expediente)
                    ? $expediente->codigo_expediente
                    : $this->generarCodigoExpediente();

                $expediente->update([
                    'codigo_expediente' => $codigoExpediente,
                    'estado' => 'APROBADO',
                ]);

                RequisitosSnapshot::congelar($expediente);
                RequisitosSnapshot::sincronizarDocumentos($expediente);
                Formulario::where('id_expediente', $expediente->id_expediente)
                    ->update(['estado' => 'APROBADO', 'observacion' => null]);

                event(new ExpedienteEstadoCambiado(
                    $expediente,
                    $estadoAnterior,
                    'APROBADO',
                    $usuario?->id_usuario,
                    $ip,
                    'Expediente confirmado desde ventanilla.'
                ));

                return $expediente;
            }

            $carrera = Carrera::where('id_carrera', $validated['id_carrera'])->where('activo', true)->first();
            if (! $carrera) {
                throw ValidationException::withMessages(['id_carrera' => 'La carrera seleccionada no está activa.']);
            }

            $gestion = Gestion::where('id_gestion', $validated['id_gestion'])->where('activa', true)->first();
            if (! $gestion) {
                throw ValidationException::withMessages(['id_gestion' => 'La gestión seleccionada no está activa.']);
            }

            $tipoTramite = TipoTramite::where('id_tipo_tramite', $validated['id_tipo_tramite'])->where('activo', true)->first();
            if (! $tipoTramite) {
                throw ValidationException::withMessages(['id_tipo_tramite' => 'El tipo de trámite seleccionado no está activo.']);
            }

            $postulante = Postulante::where('ci', $validated['ci'])->first();
            if (! empty($validated['email'])) {
                $emailEnUso = Postulante::where('email', $validated['email'])
                    ->when($postulante, fn ($query) => $query->where('id_postulante', '!=', $postulante->id_postulante))
                    ->exists();
                if ($emailEnUso) {
                    throw ValidationException::withMessages(['email' => 'El correo electrónico ya está registrado.']);
                }
            }
            if (! $postulante) {
                $postulante = Postulante::create([
                    'ci' => $validated['ci'],
                    'nombres' => $validated['nombres'],
                    'apellidos' => $validated['apellidos'],
                    'email' => $validated['email'] ?? null,
                    'telefono' => $validated['telefono'] ?? null,
                    'colegio_procedencia' => $validated['colegio_procedencia'] ?? null,
                    'created_at' => now(),
                ]);
            }

            Carrera::validarCupo($validated['id_carrera'], $validated['id_gestion']);

            $expediente = Expediente::create([
                'id_postulante' => $postulante->id_postulante,
                'id_carrera' => $validated['id_carrera'],
                'id_gestion' => $validated['id_gestion'],
                'id_tipo_tramite' => $validated['id_tipo_tramite'],
                'codigo_expediente' => $this->generarCodigoExpediente(),
                'codigo_preregistro' => null,
                'origen' => 'VENTANILLA',
                'estado' => 'APROBADO',
                'fecha_registro' => now(),
            ]);

            Formulario::create([
                'id_expediente' => $expediente->id_expediente,
                'datos_json' => $validated['datos_formulario'] ?? [],
                'estado' => 'APROBADO',
                'observacion' => null,
                'created_at' => now(),
            ]);

            $expediente->load('tipoTramite.requisitos');
            RequisitosSnapshot::congelar($expediente);
            RequisitosSnapshot::sincronizarDocumentos($expediente);

            event(new ExpedienteEstadoCambiado(
                $expediente,
                'NUEVO',
                'APROBADO',
                $usuario?->id_usuario,
                $ip,
                'Expediente creado y aprobado desde ventanilla.'
            ));

            return $expediente;
        });

        return response()->json([
            'mensaje' => 'Expediente confirmado correctamente.',
            'expediente' => $expediente->load([
                'postulante',
                'carrera',
                'gestion',
                'tipoTramite',
                'formulario',
                'documentos.requisito',
            ]),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'tipoTramite',
            'formulario',
            'documentos.requisito',
            'documentos.validador',
            'alertas',
        ])->find($id);

        if (! $expediente) {
            Auditoria::registrar(
                'consultar_expediente',
                'expedientes',
                'no-encontrado',
                'Consulta de detalle de expediente sin resultados.',
                $request->user()?->id_usuario,
                'FALLO'
            );

            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        $expediente->setAttribute('estado_legible', EstadoExpediente::etiqueta($expediente->estado));
        $historial = HistorialExpediente::obtener($expediente);

        Auditoria::registrar(
            'consultar_expediente',
            'expedientes',
            $expediente->id_expediente,
            'Detalle e historial del expediente consultados desde el administrador.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'expediente' => $expediente,
            'historial' => $historial,
            'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
        ]);
    }

    public function descargarPdf(Request $request, string $id)
    {
        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'tipoTramite',
            'formulario',
            'documentos.validador',
            'ordenesPago.detalles.concepto',
            'ordenesPago.recibo',
        ])->findOrFail($id);

        $documentos = $expediente->documentos->map(fn ($documento) => [
            'nombre' => $documento->nombre_requisito_historico,
            'estado' => $documento->estado,
            'fecha_validacion' => optional($documento->fecha_validacion)->format('d/m/Y H:i'),
            'validador' => trim(($documento->validador?->nombres ?? '').' '.($documento->validador?->apellidos ?? '')) ?: null,
            'observacion' => $documento->observacion,
        ])->values()->all();

        $ordenes = $expediente->ordenesPago->map(fn ($orden) => [
            'numero_orden' => $orden->numero_orden,
            'estado' => $orden->estado,
            'monto_total' => number_format((float) $orden->monto_total, 2, '.', ''),
            'numero_recibo' => $orden->recibo?->numero_recibo,
            'estado_recibo' => $orden->recibo?->estado,
        ])->values()->all();

        $estadoLegible = EstadoExpediente::etiqueta($expediente->estado);
        $codigoQr = $expediente->codigo_expediente ?? $expediente->codigo_preregistro ?? $id;
        $urlQr = rtrim((string) config('app.url'), '/').'/consulta?codigo='.urlencode((string) $codigoQr);
        $qr = QrCodePng::base64($urlQr);

        $pdf = PDF::loadView('pdf.resumen_expediente', [
            'expediente' => $expediente,
            'documentos' => $documentos,
            'ordenes' => $ordenes,
            'estadoLegible' => $estadoLegible,
            'qr' => $qr,
            'generado' => now()->format('d/m/Y H:i'),
        ]);

        Auditoria::registrar(
            'descargar_resumen_expediente_pdf',
            'expedientes',
            $expediente->id_expediente,
            'Resumen PDF del expediente descargado desde seguimiento.',
            $request->user()?->id_usuario
        );

        $codigo = preg_replace('/[^A-Za-z0-9_-]/', '_', $expediente->codigo_expediente ?? $id);

        return $pdf->download("resumen-{$codigo}.pdf");
    }

    private function codigoEsVigente(?string $codigo): bool
    {
        return $codigo !== null
            && preg_match('/^EXP-\d{4}-\d{3}$/', $codigo) === 1
            && str_starts_with($codigo, 'EXP-'.now()->format('Y').'-');
    }

    private function generarCodigoExpediente(): string
    {
        $anio = now()->format('Y');
        $prefijo = "EXP-{$anio}-";
        $ultimoCodigo = Expediente::where('codigo_expediente', 'like', $prefijo.'%')
            ->orderByDesc('codigo_expediente')
            ->value('codigo_expediente');

        $secuencia = $ultimoCodigo ? (int) substr($ultimoCodigo, -3) + 1 : 1;

        do {
            $codigo = sprintf('%s%03d', $prefijo, $secuencia++);
        } while (Expediente::where('codigo_expediente', $codigo)->exists());

        return $codigo;
    }
}
