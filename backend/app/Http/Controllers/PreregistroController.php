<?php

namespace App\Http\Controllers;

use App\Models\Carrera;
use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\Gestion;
use App\Models\Postulante;
use App\Models\TipoTramite;
use App\Support\RequisitosSnapshot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PreregistroController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ci' => ['required', 'string', 'max:20'],
            'nombres' => ['required', 'string', 'max:100'],
            'apellidos' => ['required', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:150', 'ends_with:@gmail.com'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'colegio_procedencia' => ['nullable', 'string', 'max:150'],
            'id_carrera' => ['required', 'uuid', 'exists:carreras,id_carrera'],
            'id_gestion' => ['required', 'uuid', 'exists:gestiones,id_gestion'],
            'id_tipo_tramite' => ['required', 'uuid', 'exists:tipos_tramite,id_tipo_tramite'],
            'datos_formulario' => ['nullable', 'array'],
            'documentos' => ['nullable', 'array'],
            'documentos.*.id_requisito' => ['required', 'uuid', 'exists:requisitos,id_requisito'],
            'documentos.*.archivo' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ], [
            'ci.required' => 'El CI es obligatorio.',
            'nombres.required' => 'Los nombres son obligatorios.',
            'apellidos.required' => 'Los apellidos son obligatorios.',
            'email.email' => 'El correo electrónico no tiene un formato válido.',
            'email.ends_with' => 'El correo debe ser de Gmail',
            'id_carrera.required' => 'La carrera es obligatoria.',
            'id_carrera.exists' => 'La carrera seleccionada no existe.',
            'id_gestion.required' => 'La gestión es obligatoria.',
            'id_gestion.exists' => 'La gestión seleccionada no existe.',
            'id_tipo_tramite.required' => 'El tipo de trámite es obligatorio.',
            'id_tipo_tramite.exists' => 'El tipo de trámite seleccionado no existe.',
            'documentos.*.archivo.required' => 'Debe adjuntar el archivo del documento.',
            'documentos.*.archivo.mimes' => 'Solo se permiten archivos .pdf, .jpg, .jpeg o .png.',
            'documentos.*.archivo.max' => 'El archivo supera los 5MB permitidos.',
        ]);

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

        $existeExpediente = Expediente::whereHas('postulante', fn ($q) => $q->where('ci', $validated['ci']))
            ->where('id_gestion', $validated['id_gestion'])
            ->where('id_tipo_tramite', $validated['id_tipo_tramite'])
            ->exists();
        if ($existeExpediente) {
            throw ValidationException::withMessages(['ci' => 'Ya existe un pre-registro para este CI en la gestión y trámite seleccionados.']);
        }

        $resultado = DB::transaction(function () use ($validated, $request) {
            Carrera::validarCupo($validated['id_carrera'], $validated['id_gestion']);

            $postulante = Postulante::where('ci', $validated['ci'])->first();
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

            $anio = now()->format('Y');
            $secuencia = Expediente::whereYear('fecha_registro', $anio)->count() + 1;

            do {
                $codigoPreregistro = sprintf('PRE-%s-%03d', $anio, $secuencia);
                $codigoExpediente = sprintf('EXP-%s-%03d', $anio, $secuencia);
                $codigoEnUso = Expediente::where('codigo_preregistro', $codigoPreregistro)
                    ->orWhere('codigo_expediente', $codigoExpediente)
                    ->exists();
                $secuencia++;
            } while ($codigoEnUso);

            $expediente = Expediente::create([
                'id_postulante' => $postulante->id_postulante,
                'id_carrera' => $validated['id_carrera'],
                'id_gestion' => $validated['id_gestion'],
                'id_tipo_tramite' => $validated['id_tipo_tramite'],
                'codigo_expediente' => $codigoExpediente,
                'codigo_preregistro' => $codigoPreregistro,
                'origen' => 'WEB',
                'estado' => 'PRE_REGISTRADO',
                'fecha_registro' => now(),
            ]);

            RequisitosSnapshot::congelar($expediente);

            $formulario = Formulario::create([
                'id_expediente' => $expediente->id_expediente,
                'datos_json' => $validated['datos_formulario'] ?? [],
                'estado' => 'PENDIENTE',
                'created_at' => now(),
            ]);

            foreach ($request->file('documentos', []) as $indice => $archivoItem) {
                $archivo = is_array($archivoItem) ? ($archivoItem['archivo'] ?? null) : $archivoItem;
                $idRequisito = $request->input("documentos.{$indice}.id_requisito");
                if (! $archivo || ! $idRequisito) {
                    continue;
                }

                $ruta = $archivo->store('documentos/'.$expediente->id_expediente, 'public');
                $snapshotRequisito = $this->requisitoSnapshot($expediente, $idRequisito);
                DocumentoRecibido::updateOrCreate(
                    ['id_expediente' => $expediente->id_expediente, 'id_requisito' => $idRequisito],
                    [
                        'archivo_digital' => $ruta,
                        'nombre_requisito_snapshot' => $snapshotRequisito['nombre'],
                        'obligatorio_snapshot' => $snapshotRequisito['obligatorio'],
                        'estado' => 'PENDIENTE',
                        'recibido_fisico' => false,
                    ]
                );
            }

            return [$expediente, $postulante, $formulario];
        });

        [$expediente, $postulante, $formulario] = $resultado;

        return response()->json([
            'mensaje' => 'Pre-registro realizado correctamente.',
            'codigo_preregistro' => $expediente->codigo_preregistro,
            'expediente' => $expediente->load(['carrera', 'gestion', 'tipoTramite']),
            'postulante' => $postulante,
            'formulario' => $formulario,
        ], 201);
    }

    public function consultarEstadoPorRequest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ci' => ['required', 'string', 'max:20'],
            'codigo' => ['required', 'string', 'max:30'],
        ], [
            'ci.required' => 'El CI es obligatorio.',
            'codigo.required' => 'El código de pre-registro es obligatorio.',
        ]);

        return $this->consultarEstado($validated['ci'], $validated['codigo']);
    }

    public function consultarEstado(string $ci, string $codigo): JsonResponse
    {
        $ci = trim($ci);
        $codigo = trim($codigo);

        if ($ci === '' || $codigo === '') {
            return response()->json([
                'mensaje' => 'El CI y el código de pre-registro son obligatorios.',
            ], 422);
        }

        return $this->consultarEstadoPublico($ci, $codigo);
    }

    private function consultarEstadoPublico(string $ci, string $codigo): JsonResponse
    {
        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'tipoTramite.requisitos',
            'formulario',
            'documentos.requisito',
            'ordenesPago.detalles.concepto',
            'ordenesPago.recibo',
            'ubicacion',
        ])
            ->where('codigo_preregistro', $codigo)
            ->whereHas('postulante', fn ($q) => $q->where('ci', $ci))
            ->first();

        if (! $expediente) {
            return response()->json(['mensaje' => 'No se encontró un expediente con los datos proporcionados.'], 404);
        }

        $documentosModelo = $expediente->documentos;
        $documentos = $documentosModelo->map(fn ($documento) => [
            'id_documento' => $documento->id_documento,
            'nombre' => $documento->nombre_requisito_historico,
            'estado' => $documento->estado,
            'observacion' => $documento->observacion,
            'fecha_validacion' => optional($documento->fecha_validacion)->format('d/m/Y H:i'),
        ])->values();

        $validados = $documentos->where('estado', 'VALIDADO')->values()->all();
        $observados = $documentos->where('estado', 'OBSERVADO')->values()->all();
        $pendientes = $documentos->where('estado', 'PENDIENTE')->values()->all();

        $idsDocumentados = $documentosModelo->pluck('id_requisito')->all();

        foreach (RequisitosSnapshot::requisitos($expediente) as $requisito) {
            if (! $requisito['obligatorio'] || ! $requisito['activo'] || in_array($requisito['id_requisito'], $idsDocumentados, true)) {
                continue;
            }

            $pendientes[] = [
                'id_documento' => null,
                'nombre' => $requisito['nombre'],
                'estado' => 'PENDIENTE',
                'observacion' => null,
                'fecha_validacion' => null,
            ];
        }

        $ordenesPago = $expediente->ordenesPago->map(function ($orden) {
            $recibo = $orden->recibo;

            return [
                'numero_orden' => $orden->numero_orden,
                'estado' => $orden->estado,
                'monto_total' => number_format((float) $orden->monto_total, 2, '.', ''),
                'conceptos' => $orden->detalles
                    ->map(fn ($detalle) => $detalle->concepto?->nombre)
                    ->filter()
                    ->values()
                    ->all(),
                'recibo' => $recibo ? [
                    'numero_recibo' => $recibo->numero_recibo,
                    'estado' => $recibo->estado,
                    'monto' => number_format((float) $recibo->monto, 2, '.', ''),
                    'fecha_recibo' => optional($recibo->fecha_recibo)->format('d/m/Y'),
                ] : null,
            ];
        })->values();

        $pagosValidados = $expediente->ordenesPago->contains(
            fn ($orden) => $orden->recibo?->estado === 'VALIDADO'
        );

        $ubicacion = $expediente->ubicacion ? [
            'gabinete' => $expediente->ubicacion->gabinete,
            'cajon' => $expediente->ubicacion->cajon,
            'posicion' => $expediente->ubicacion->posicion,
            'estado' => $expediente->ubicacion->estado,
            'actualizado' => optional($expediente->ubicacion->updated_at)->format('d/m/Y H:i'),
        ] : null;

        $documentosOk = count($observados) === 0 && count($pendientes) === 0 && count($validados) > 0;
        $listo = $expediente->estado === 'LISTO_REGISTRO';

        $timeline = [
            [
                'clave' => 'pre_registro',
                'etiqueta' => 'Pre-Registro recibido',
                'completado' => true,
                'detalle' => optional($expediente->fecha_registro)->format('d/m/Y H:i'),
            ],
            [
                'clave' => 'documentos',
                'etiqueta' => 'Documentos',
                'completado' => $documentosOk,
                'detalle' => count($validados).' validado(s), '.count($observados).' observado(s), '.count($pendientes).' pendiente(s).',
            ],
            [
                'clave' => 'pagos',
                'etiqueta' => 'Pagos',
                'completado' => $pagosValidados,
                'detalle' => $pagosValidados ? 'Recibo validado en ventanilla.' : 'Sin recibo validado.',
            ],
            [
                'clave' => 'archivo',
                'etiqueta' => 'Archivo Físico',
                'completado' => $ubicacion !== null,
                'detalle' => $ubicacion
                    ? "Gabinete {$ubicacion['gabinete']}, cajón {$ubicacion['cajon']}, posición {$ubicacion['posicion']}."
                    : 'Ubicación física pendiente de registro.',
            ],
            [
                'clave' => 'listo',
                'etiqueta' => 'Listo para Registro',
                'completado' => $listo,
                'detalle' => $listo ? 'Expediente cerrado por el Encargado.' : 'El expediente aún no ha sido cerrado.',
            ],
        ];

        return response()->json([
            'expediente' => [
                'codigo_preregistro' => $expediente->codigo_preregistro,
                'codigo_expediente' => $expediente->codigo_expediente,
                'estado' => $expediente->estado,
                'origen' => $expediente->origen,
                'fecha_registro' => $expediente->fecha_registro,
                'postulante' => $expediente->postulante,
                'carrera' => $expediente->carrera,
                'gestion' => $expediente->gestion,
                'tipo_tramite' => $expediente->tipoTramite,
                'formulario' => $expediente->formulario,
                'documentos' => $documentos,
                'pagos' => $ordenesPago,
                'ubicacion' => $ubicacion,
            ],
            'documentos' => [
                'validados' => $validados,
                'observados' => $observados,
                'pendientes' => $pendientes,
            ],
            'pagos' => [
                'validado' => $pagosValidados,
                'ordenes' => $ordenesPago,
            ],
            'ubicacion' => $ubicacion,
            'timeline' => $timeline,
        ]);
    }

    private function requisitoSnapshot(Expediente $expediente, string $idRequisito): array
    {
        $snapshot = collect($expediente->requisitos_snapshot ?? [])->firstWhere('id_requisito', $idRequisito);

        if ($snapshot) {
            return [
                'nombre' => (string) ($snapshot['nombre'] ?? 'Documento'),
                'obligatorio' => (bool) ($snapshot['obligatorio'] ?? false),
            ];
        }

        $expediente->loadMissing('tipoTramite.requisitos');
        $requisito = $expediente->tipoTramite?->requisitos->firstWhere('id_requisito', $idRequisito);

        return [
            'nombre' => (string) ($requisito?->nombre ?? 'Documento'),
            'obligatorio' => (bool) ($requisito?->obligatorio ?? false),
        ];
    }
}
