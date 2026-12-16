<?php

namespace App\Http\Controllers;

use App\Models\Auditoria;
use App\Models\Gestion;
use App\Support\CalendarioGestion;
use App\Support\CatalogoCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class GestionController extends Controller
{
    /**
     * @param  array<int, array<string, mixed>>  $gestiones
     * @return array<int, array<string, mixed>>
     */
    private function adjuntarVigencia(array $gestiones): array
    {
        return array_map(
            static fn (array $gestion): array => [
                ...$gestion,
                'vigente' => CalendarioGestion::estaVigenteDatos($gestion),
            ],
            $gestiones
        );
    }

    private function validarCompatibilidadPeriodoTipo(string $nombre, string $tipo): ?JsonResponse
    {
        $periodo = CalendarioGestion::extraerPeriodo($nombre);
        if (($periodo['semestre'] ?? null) === 2 && strtoupper(trim($tipo)) === 'ANUAL') {
            $mensaje = 'Una gestión 2/YYYY solo puede ser de tipo SEMESTRAL. Las gestiones anuales deben ser 1/YYYY.';

            return response()->json([
                'mensaje' => $mensaje,
                'errors' => [
                    'tipo' => [$mensaje],
                ],
            ], 422);
        }

        return null;
    }

    public function index(): JsonResponse
    {
        $gestiones = CatalogoCache::remember('catalogo:gestiones:admin', function () {
            return Gestion::orderByDesc('es_vigente_manual')
                ->orderByDesc('fecha_inicio')
                ->orderByDesc('created_at')
                ->get()
                ->toArray();
        });

        return response()->json([
            'gestiones' => $this->adjuntarVigencia($gestiones),
        ]);
    }

    public function vigenteCalendario(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'fecha' => ['nullable', 'date_format:Y-m-d'],
        ], [
            'fecha.date_format' => 'La fecha debe tener el formato AAAA-MM-DD.',
        ]);

        $fecha = ! empty($validated['fecha'])
            ? Carbon::createFromFormat('Y-m-d', $validated['fecha'])->startOfDay()
            : now()->startOfDay();

        $vigentes = CalendarioGestion::gestionesVigentes($fecha)
            ->map(function (Gestion $g): array {
                $g->setAttribute('vigente', true);

                return $g->toArray();
            })
            ->values()
            ->all();

        $principal = $vigentes[0] ?? null;
        if (! $principal) {
            return response()->json([
                'tiene_vigente' => false,
                'fecha_consulta' => $fecha->toDateString(),
                'etiqueta' => 'Sin gestión vigente',
                'mensaje' => 'Sin gestión vigente.',
                'gestion_vigente' => null,
                'gestiones_vigentes' => [],
            ]);
        }

        $inicio = ! empty($principal['fecha_inicio']) ? Carbon::parse($principal['fecha_inicio'])->format('d/m/Y') : 'sin definir';
        $fin = ! empty($principal['fecha_fin']) ? Carbon::parse($principal['fecha_fin'])->format('d/m/Y') : 'sin definir';
        $etiqueta = count($vigentes) > 1
            ? implode(' · ', array_map(fn (array $g): string => $g['nombre'].' ('.(($g['tipo'] ?? '') === 'ANUAL' ? 'Anual' : 'Semestral').')', $vigentes))
            : (string) $principal['nombre'];

        return response()->json([
            'tiene_vigente' => true,
            'fecha_consulta' => $fecha->toDateString(),
            'etiqueta' => $etiqueta,
            'mensaje' => "Gestión vigente: {$principal['nombre']} ({$inicio} – {$fin}).",
            'gestion_vigente' => $principal,
            'gestiones_vigentes' => $vigentes,
        ]);
    }

    public function sincronizarVigente(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'fecha' => ['nullable', 'date_format:Y-m-d'],
            'dry_run' => ['nullable', 'boolean'],
        ], [
            'fecha.date_format' => 'La fecha debe tener el formato AAAA-MM-DD.',
        ]);

        $fecha = ! empty($validated['fecha'])
            ? Carbon::createFromFormat('Y-m-d', $validated['fecha'])->startOfDay()
            : null;
        $dryRun = (bool) ($validated['dry_run'] ?? false);

        $resultado = CalendarioGestion::sincronizarVigentes($fecha, $dryRun, $request->user()?->id_usuario);

        return response()->json($resultado);
    }

    public function indexPublic(): JsonResponse
    {
        $gestiones = CatalogoCache::remember('catalogo:gestiones:public', function () {
            return Gestion::where('activa', true)
                ->orderByDesc('es_vigente_manual')
                ->orderByDesc('fecha_inicio')
                ->orderByDesc('created_at')
                ->get()
                ->toArray();
        });

        return response()->json([
            'gestiones' => $this->adjuntarVigencia($gestiones),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tipo = strtoupper(trim((string) $request->input('tipo', 'SEMESTRAL')));
        $request->merge(['tipo' => $tipo]);

        $validated = $request->validate([
            'nombre' => [
                'required',
                'string',
                'max:50',
                'regex:/^[\p{L}\p{N}\/ -]+$/u',
                Rule::unique('gestiones', 'nombre')->where(fn ($query) => $query->where('tipo', $tipo)),
            ],
            'tipo' => ['required', Rule::in(['SEMESTRAL', 'ANUAL'])],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'activa' => ['nullable', 'boolean'],
            'es_vigente_manual' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del periodo académico es obligatorio.',
            'nombre.regex' => 'El periodo académico solo puede contener letras, números, espacios, guiones y / (ej. 1/2027, 2/2027 o 2027).',
            'nombre.unique' => 'Ya existe un periodo académico con ese nombre para el régimen seleccionado.',
            'tipo.required' => 'El tipo de régimen del periodo académico es obligatorio.',
            'tipo.in' => 'El tipo de régimen debe ser SEMESTRAL o ANUAL.',
            'fecha_inicio.date' => 'La fecha de inicio no es válida.',
            'fecha_fin.date' => 'La fecha de fin no es válida.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        if ($errorCompatibilidad = $this->validarCompatibilidadPeriodoTipo((string) $validated['nombre'], (string) $validated['tipo'])) {
            return $errorCompatibilidad;
        }

        $activa = (bool) ($validated['activa'] ?? true);
        $esVigenteManual = (bool) ($validated['es_vigente_manual'] ?? false);

        $gestion = DB::transaction(function () use ($validated, $activa, $esVigenteManual, $request): Gestion {
            if ($activa) {
                Gestion::where('activa', true)
                    ->where('tipo', $validated['tipo'])
                    ->update(['activa' => false]);
            }

            $gestion = Gestion::create([
                ...$validated,
                'activa' => $activa,
                'es_vigente_manual' => $esVigenteManual,
                'created_at' => now(),
            ]);

            Auditoria::registrar(
                'CREAR_GESTION',
                'gestiones',
                (string) $gestion->id_gestion,
                "Periodo académico creado ({$gestion->tipo}): {$gestion->nombre}",
                $request->user()?->id_usuario
            );

            return $gestion;
        });

        CatalogoCache::limpiarGestiones();
        $gestion->setAttribute('vigente', CalendarioGestion::estaVigente($gestion));

        return response()->json(['mensaje' => 'Periodo académico creado correctamente.', 'gestion' => $gestion], 201);
    }

    public function show(Gestion $gestion): JsonResponse
    {
        $gestion->setAttribute('vigente', CalendarioGestion::estaVigente($gestion));

        return response()->json(['gestion' => $gestion]);
    }

    public function update(Request $request, Gestion $gestion): JsonResponse
    {
        if ($request->has('tipo')) {
            $request->merge(['tipo' => strtoupper(trim((string) $request->input('tipo')))]);
        }

        $tipoDestino = strtoupper(trim((string) $request->input('tipo', $gestion->tipo ?? 'SEMESTRAL')));

        $validated = $request->validate([
            'nombre' => [
                'sometimes',
                'required',
                'string',
                'max:50',
                'regex:/^[\p{L}\p{N}\/ -]+$/u',
                Rule::unique('gestiones', 'nombre')
                    ->where(fn ($query) => $query->where('tipo', $tipoDestino))
                    ->ignore($gestion->id_gestion, 'id_gestion'),
            ],
            'tipo' => ['sometimes', 'required', Rule::in(['SEMESTRAL', 'ANUAL'])],
            'fecha_inicio' => ['nullable', 'date'],
            'fecha_fin' => ['nullable', 'date', 'after_or_equal:fecha_inicio'],
            'activa' => ['nullable', 'boolean'],
            'es_vigente_manual' => ['nullable', 'boolean'],
        ], [
            'nombre.required' => 'El nombre del periodo académico es obligatorio.',
            'nombre.regex' => 'El periodo académico solo puede contener letras, números, espacios, guiones y / (ej. 1/2027, 2/2027 o 2027).',
            'nombre.unique' => 'Ya existe un periodo académico con ese nombre para el régimen seleccionado.',
            'tipo.required' => 'El tipo de régimen del periodo académico es obligatorio.',
            'tipo.in' => 'El tipo de régimen debe ser SEMESTRAL o ANUAL.',
            'fecha_fin.after_or_equal' => 'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
        ]);

        $nombreDestino = (string) ($validated['nombre'] ?? $gestion->nombre);
        if ($errorCompatibilidad = $this->validarCompatibilidadPeriodoTipo($nombreDestino, $tipoDestino)) {
            return $errorCompatibilidad;
        }

        $gestion = DB::transaction(function () use ($gestion, $validated, $tipoDestino, $request): Gestion {
            $seraActiva = array_key_exists('activa', $validated)
                ? (bool) $validated['activa']
                : (bool) $gestion->activa;

            if ($seraActiva) {
                Gestion::where('activa', true)
                    ->where('tipo', $tipoDestino)
                    ->where('id_gestion', '!=', $gestion->id_gestion)
                    ->update(['activa' => false]);
            }

            $gestion->update($validated);

            Auditoria::registrar(
                'ACTUALIZAR_GESTION',
                'gestiones',
                (string) $gestion->id_gestion,
                "Periodo académico actualizado ({$gestion->tipo}): {$gestion->nombre}",
                $request->user()?->id_usuario
            );

            return $gestion->fresh();
        });

        CatalogoCache::limpiarGestiones();
        $gestion->setAttribute('vigente', CalendarioGestion::estaVigente($gestion));

        return response()->json(['mensaje' => 'Periodo académico actualizado correctamente.', 'gestion' => $gestion]);
    }

    public function destroy(Request $request, Gestion $gestion): JsonResponse
    {
        $gestion->update(['activa' => false]);
        CatalogoCache::limpiarGestiones();

        Auditoria::registrar(
            'DESACTIVAR_GESTION',
            'gestiones',
            (string) $gestion->id_gestion,
            'Periodo académico desactivado: '.$gestion->nombre,
            $request->user()?->id_usuario
        );

        return response()->json(['mensaje' => 'Periodo académico desactivado correctamente.']);
    }
}
