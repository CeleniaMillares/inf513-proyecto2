<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Gestion;
use App\Support\RequisitosSnapshot;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class CarreraController extends Controller
{
    public function index(): JsonResponse
    {
        return $this->listar(false);
    }

    public function indexPublic(): JsonResponse
    {
        return $this->listar(true);
    }

    private function listar(bool $soloActivos): JsonResponse
    {
        $gestion = $this->gestionActiva();
        $query = Carrera::query();

        if ($soloActivos) {
            $query->where('activo', true);
        }

        $carreras = $query->orderBy('nombre')->get()->map(function (Carrera $carrera) use ($gestion) {
            return array_merge(
                $carrera->toArray(),
                $gestion ? $carrera->cuposPara($gestion) : [
                    'cupo_maximo' => null,
                    'cupos_ocupados' => 0,
                    'cupos_disponibles' => null,
                ],
                [
                    'requisitos' => RequisitosSnapshot::paraCarrera($carrera),
                ]
            );
        });

        return response()->json(['carreras' => $carreras]);
    }

    public function requisitosPublic(Carrera $carrera): JsonResponse
    {
        return response()->json([
            'carrera' => [
                'id_carrera' => $carrera->id_carrera,
                'codigo' => $carrera->codigo,
                'plan' => $carrera->plan,
                'nombre' => $carrera->nombre,
                'tipo' => $carrera->tipo,
            ],
            'tramite' => 'Trámite Oficial de Ingreso Libre',
            'aviso_fisico' => RequisitosSnapshot::AVISO_FOLDER_AMARILLO,
            'requisitos' => RequisitosSnapshot::paraCarrera($carrera),
        ]);
    }

    public function requisitosAdmin(Carrera $carrera): JsonResponse
    {
        return response()->json([
            'carrera' => $carrera,
            'tramite' => 'Trámite Oficial de Ingreso Libre',
            'aviso_fisico' => RequisitosSnapshot::AVISO_FOLDER_AMARILLO,
            'requisitos' => RequisitosSnapshot::paraCarrera($carrera),
        ]);
    }

    public function sincronizarRequisitos(Request $request, Carrera $carrera): JsonResponse
    {
        $rawItems = $request->input('requisitos');
        if (! is_array($rawItems)) {
            throw new HttpResponseException(response()->json([
                'mensaje' => 'Debe enviar la lista de requisitos para la carrera.',
                'errors' => ['requisitos' => ['Debe enviar una lista válida de requisitos.']],
            ], 422));
        }

        $normalizados = [];
        foreach ($rawItems as $indice => $item) {
            if (is_string($item)) {
                $normalizados[] = [
                    'id_requisito' => trim($item),
                    'obligatorio' => true,
                    'orden' => $indice + 1,
                ];
            } elseif (is_array($item)) {
                $normalizados[] = [
                    'id_requisito' => trim((string) ($item['id_requisito'] ?? $item['requisito_id'] ?? '')),
                    'obligatorio' => array_key_exists('obligatorio', $item) ? (bool) $item['obligatorio'] : true,
                    'orden' => isset($item['orden']) ? max(1, (int) $item['orden']) : ($indice + 1),
                ];
            }
        }

        Validator::make(
            ['requisitos' => $normalizados],
            [
                'requisitos' => ['array'],
                'requisitos.*.id_requisito' => ['required', 'uuid', 'exists:requisitos,id_requisito'],
                'requisitos.*.obligatorio' => ['boolean'],
                'requisitos.*.orden' => ['integer', 'min:1'],
            ],
            [
                'requisitos.*.id_requisito.required' => 'Cada requisito seleccionado debe tener un UUID válido.',
                'requisitos.*.id_requisito.uuid' => 'Cada requisito debe identificarse mediante un UUID.',
                'requisitos.*.id_requisito.exists' => 'Uno de los requisitos seleccionados no existe en el catálogo.',
            ]
        )->validate();

        $syncData = [];
        $orden = 1;
        foreach ($normalizados as $item) {
            $syncData[$item['id_requisito']] = [
                'obligatorio' => $item['obligatorio'],
                'orden' => $item['orden'] ?: $orden,
            ];
            $orden++;
        }

        DB::transaction(function () use ($carrera, $syncData, $request): void {
            $carrera->requisitos()->sync($syncData);

            Auditoria::registrar(
                'ACTUALIZAR_REQUISITOS_CARRERA',
                'carrera_requisito',
                (string) $carrera->id_carrera,
                "Requisitos sincronizados para carrera {$carrera->nombre} (total: ".count($syncData).').',
                $request->user()?->id_usuario
            );
        });

        return response()->json([
            'mensaje' => 'Requisitos de la carrera actualizados correctamente.',
            'requisitos' => RequisitosSnapshot::paraCarrera($carrera->fresh()),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'nombre' => trim((string) $request->input('nombre', '')),
            'codigo' => trim((string) $request->input('codigo', '')),
            'plan' => trim((string) $request->input('plan', '')),
        ]);

        $plan = (string) $request->input('plan', '');

        $validated = $request->validate([
            'nombre' => ['required', 'string', 'max:150', 'unique:carreras,nombre'],
            'codigo' => [
                'required',
                'string',
                'max:20',
                Rule::unique('carreras', 'codigo')->where(fn ($query) => $query->where('plan', $plan)),
            ],
            'plan' => ['required', 'string', 'max:20'],
            'tipo' => ['required', Rule::in(['ANUAL', 'SEMESTRAL'])],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'activo' => ['nullable', 'boolean'],
            'cupo_maximo' => ['nullable', 'integer', 'min:1', 'max:10000'],
        ], $this->mensajes());

        $carrera = DB::transaction(function () use ($validated, $request): Carrera {
            $carrera = Carrera::create([
                'nombre' => $validated['nombre'],
                'codigo' => $validated['codigo'],
                'plan' => $validated['plan'],
                'tipo' => $validated['tipo'],
                'descripcion' => $validated['descripcion'] ?: null,
                'activo' => $validated['activo'] ?? true,
                'created_at' => now(),
            ]);

            if (($validated['cupo_maximo'] ?? null) !== null) {
                $gestion = $this->gestionActiva();
                if (! $gestion) {
                    throw new HttpResponseException(response()->json([
                        'mensaje' => 'No hay un periodo académico activo para asignar el cupo.',
                        'errors' => [
                            'cupo_maximo' => ['No hay un periodo académico activo para asignar el cupo.'],
                        ],
                    ], 422));
                }

                $gestion->carreras()->syncWithoutDetaching([
                    $carrera->id_carrera => [
                        'activa' => true,
                        'cupo_maximo' => $validated['cupo_maximo'],
                    ],
                ]);
            }

            Auditoria::registrar(
                'CREAR_CARRERA',
                'carreras',
                (string) $carrera->id_carrera,
                'Carrera creada: '.$carrera->nombre,
                $request->user()?->id_usuario
            );

            return $carrera;
        });

        return response()->json([
            'mensaje' => 'Carrera creada correctamente.',
            'carrera' => $this->serializar($carrera),
        ], 201);
    }

    public function show(Carrera $carrera): JsonResponse
    {
        return response()->json(['carrera' => $carrera->load('gestiones')]);
    }

    public function update(Request $request, Carrera $carrera): JsonResponse
    {
        $merge = [];
        if ($request->has('nombre')) {
            $merge['nombre'] = trim((string) $request->input('nombre', ''));
        }
        if ($request->has('codigo')) {
            $merge['codigo'] = trim((string) $request->input('codigo', ''));
        }
        if ($request->has('plan')) {
            $merge['plan'] = trim((string) $request->input('plan', ''));
        }
        if ($merge) {
            $request->merge($merge);
        }

        $codigoObjetivo = $request->has('codigo') ? (string) $request->input('codigo', '') : (string) $carrera->codigo;
        $planObjetivo = $request->has('plan') ? (string) $request->input('plan', '') : (string) $carrera->plan;

        $validated = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:150', Rule::unique('carreras', 'nombre')->ignore($carrera->id_carrera, 'id_carrera')],
            'codigo' => [
                'sometimes',
                'required',
                'string',
                'max:20',
                Rule::unique('carreras', 'codigo')
                    ->where(fn ($query) => $query->where('plan', $planObjetivo))
                    ->ignore($carrera->id_carrera, 'id_carrera'),
            ],
            'plan' => [
                'sometimes',
                'required',
                'string',
                'max:20',
                Rule::unique('carreras', 'plan')
                    ->where(fn ($query) => $query->where('codigo', $codigoObjetivo))
                    ->ignore($carrera->id_carrera, 'id_carrera'),
            ],
            'tipo' => ['sometimes', 'required', Rule::in(['ANUAL', 'SEMESTRAL'])],
            'descripcion' => ['nullable', 'string', 'max:1000'],
            'activo' => ['nullable', 'boolean'],
            'cupo_maximo' => ['nullable', 'integer', 'min:1', 'max:10000'],
        ], $this->mensajes());

        $cupoMaximo = $validated['cupo_maximo'] ?? null;
        unset($validated['cupo_maximo']);

        DB::transaction(function () use ($request, $carrera, $validated, $cupoMaximo): void {
            $carrera->update($validated);

            if ($request->has('cupo_maximo')) {
                $gestion = $this->gestionActiva();

                if ($cupoMaximo !== null && ! $gestion) {
                    throw new HttpResponseException(response()->json([
                        'mensaje' => 'No hay un periodo académico activo para asignar el cupo.',
                        'errors' => [
                            'cupo_maximo' => ['No hay un periodo académico activo para asignar el cupo.'],
                        ],
                    ], 422));
                }

                if ($gestion) {
                    $gestion->carreras()->syncWithoutDetaching([
                        $carrera->id_carrera => [
                            'activa' => true,
                            'cupo_maximo' => $cupoMaximo,
                        ],
                    ]);
                }
            }

            Auditoria::registrar(
                'ACTUALIZAR_CARRERA',
                'carreras',
                (string) $carrera->id_carrera,
                'Carrera actualizada: '.$carrera->nombre,
                $request->user()?->id_usuario
            );
        });

        return response()->json([
            'mensaje' => 'Carrera actualizada correctamente.',
            'carrera' => $this->serializar($carrera),
        ]);
    }

    public function destroy(Request $request, Carrera $carrera): JsonResponse
    {
        $carrera->update(['activo' => false]);

        Auditoria::registrar(
            'DESACTIVAR_CARRERA',
            'carreras',
            (string) $carrera->id_carrera,
            'Carrera desactivada: '.$carrera->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Carrera desactivada correctamente.']);
    }

    private function gestionActiva(): ?Gestion
    {
        return Gestion::where('activa', true)->orderByDesc('created_at')->first();
    }

    private function serializar(Carrera $carrera): array
    {
        $gestion = $this->gestionActiva();

        return array_merge(
            $carrera->toArray(),
            $gestion ? $carrera->cuposPara($gestion) : [
                'cupo_maximo' => null,
                'cupos_ocupados' => 0,
                'cupos_disponibles' => null,
            ]
        );
    }

    private function mensajes(): array
    {
        return [
            'nombre.required' => 'El nombre es obligatorio.',
            'nombre.string' => 'El nombre debe ser texto.',
            'nombre.max' => 'El nombre no puede superar los 150 caracteres.',
            'nombre.unique' => 'El nombre de la carrera ya existe.',
            'codigo.required' => 'El código es obligatorio.',
            'codigo.string' => 'El código debe ser texto.',
            'codigo.max' => 'El código no puede superar los 20 caracteres.',
            'codigo.unique' => 'Ya existe una carrera con la misma combinación de código y plan.',
            'plan.required' => 'El plan es obligatorio.',
            'plan.string' => 'El plan debe ser texto.',
            'plan.max' => 'El plan no puede superar los 20 caracteres.',
            'plan.unique' => 'Ya existe una carrera con la misma combinación de código y plan.',
            'tipo.required' => 'El tipo de carrera es obligatorio.',
            'tipo.in' => 'El tipo de carrera debe ser ANUAL o SEMESTRAL.',
            'descripcion.string' => 'La descripción debe ser texto.',
            'descripcion.max' => 'La descripción no puede superar los 1000 caracteres.',
            'activo.boolean' => 'El estado activo debe ser verdadero o falso.',
            'cupo_maximo.integer' => 'El cupo máximo debe ser un número entero.',
            'cupo_maximo.min' => 'El cupo máximo debe ser al menos 1.',
            'cupo_maximo.max' => 'El cupo máximo no puede superar 10000.',
        ];
    }
}
