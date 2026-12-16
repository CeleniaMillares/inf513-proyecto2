<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Support\CatalogoCache;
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
        $clave = $soloActivos ? 'catalogo:carreras:public' : 'catalogo:carreras:admin';

        $carreras = CatalogoCache::remember($clave, function () use ($soloActivos): array {
            $query = Carrera::with(['requisitos' => fn ($q) => $q->where('requisitos.activo', true)]);

            if ($soloActivos) {
                $query->where('activo', true);
            }

            return $query->orderBy('nombre')->get()->map(function (Carrera $carrera) {
                return array_merge(
                    $carrera->toArray(),
                    [
                        'requisitos' => RequisitosSnapshot::paraCarrera($carrera),
                    ]
                );
            })->all();
        });

        return response()->json(['carreras' => $carreras]);
    }

    public function requisitosPublic(Carrera $carrera): JsonResponse
    {
        $datos = CatalogoCache::remember("catalogo:carrera:{$carrera->id_carrera}:requisitos", function () use ($carrera): array {
            $carrera->loadMissing(['requisitos' => fn ($q) => $q->where('requisitos.activo', true)]);

            return [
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
            ];
        });

        return response()->json($datos);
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

        CatalogoCache::limpiarCarreras((string) $carrera->id_carrera);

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
        ], $this->mensajes());

        $carrera = DB::transaction(function () use ($validated, $request): Carrera {
            $carrera = Carrera::create([
                'nombre' => $validated['nombre'],
                'codigo' => $validated['codigo'],
                'plan' => $validated['plan'],
                'tipo' => $validated['tipo'],
                'descripcion' => ($validated['descripcion'] ?? null) ?: null,
                'activo' => $validated['activo'] ?? true,
                'created_at' => now(),
            ]);

            Auditoria::registrar(
                'CREAR_CARRERA',
                'carreras',
                (string) $carrera->id_carrera,
                'Carrera creada: '.$carrera->nombre,
                $request->user()?->id_usuario
            );

            return $carrera;
        });

        CatalogoCache::limpiarCarreras((string) $carrera->id_carrera);

        return response()->json([
            'mensaje' => 'Carrera creada correctamente.',
            'carrera' => $this->serializar($carrera),
        ], 201);
    }

    public function show(Carrera $carrera): JsonResponse
    {
        return response()->json(['carrera' => $carrera->load('requisitos')]);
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
        ], $this->mensajes());

        DB::transaction(function () use ($request, $carrera, $validated): void {
            $carrera->update($validated);

            Auditoria::registrar(
                'ACTUALIZAR_CARRERA',
                'carreras',
                (string) $carrera->id_carrera,
                'Carrera actualizada: '.$carrera->nombre,
                $request->user()?->id_usuario
            );
        });

        CatalogoCache::limpiarCarreras((string) $carrera->id_carrera);

        return response()->json([
            'mensaje' => 'Carrera actualizada correctamente.',
            'carrera' => $this->serializar($carrera),
        ]);
    }

    public function destroy(Request $request, Carrera $carrera): JsonResponse
    {
        $carrera->update(['activo' => false]);
        CatalogoCache::limpiarCarreras((string) $carrera->id_carrera);

        Auditoria::registrar(
            'DESACTIVAR_CARRERA',
            'carreras',
            (string) $carrera->id_carrera,
            'Carrera desactivada: '.$carrera->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Carrera desactivada correctamente.']);
    }

    private function serializar(Carrera $carrera): array
    {
        return array_merge(
            $carrera->toArray(),
            [
                'requisitos' => RequisitosSnapshot::paraCarrera($carrera),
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
        ];
    }
}
