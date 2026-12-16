<?php

namespace App\Support;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Gestion;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CalendarioGestion
{
    public static function esMedicina(?Carrera $carrera = null): bool
    {
        if (! $carrera) {
            return false;
        }

        return trim((string) $carrera->codigo) === '129'
            || stripos((string) $carrera->nombre, 'medicina') !== false;
    }

    /**
     * @return array{semestre: ?int, anio: ?int}
     */
    public static function extraerPeriodo(string $nombreGestion): array
    {
        $texto = trim($nombreGestion);

        if (preg_match('/^(1|2|I|II)\s*[\/\-]\s*(20\d{2})$/i', $texto, $coincidencia)) {
            $token = strtoupper($coincidencia[1]);
            $semestre = ($token === '2' || $token === 'II') ? 2 : 1;

            return [
                'semestre' => $semestre,
                'anio' => (int) $coincidencia[2],
            ];
        }

        if (preg_match('/^(20\d{2})$/', $texto, $coincidencia)) {
            return [
                'semestre' => 1,
                'anio' => (int) $coincidencia[1],
            ];
        }

        return [
            'semestre' => null,
            'anio' => null,
        ];
    }

    public static function estaVigente(Gestion $gestion, ?Carbon $fecha = null): bool
    {
        if ((bool) $gestion->es_vigente_manual === true) {
            return true;
        }

        if (! $gestion->fecha_inicio || ! $gestion->fecha_fin) {
            return false;
        }

        $dia = ($fecha ? $fecha->copy() : now())->startOfDay();
        $inicio = $gestion->fecha_inicio->copy()->startOfDay();
        $fin = $gestion->fecha_fin->copy()->startOfDay();

        return $dia->gte($inicio) && $dia->lte($fin);
    }

    public static function estaVencida(Gestion $gestion, ?Carbon $fecha = null): bool
    {
        if ((bool) $gestion->es_vigente_manual === true) {
            return false;
        }

        if (! $gestion->fecha_fin) {
            return false;
        }

        $dia = ($fecha ? $fecha->copy() : now())->startOfDay();
        $fin = $gestion->fecha_fin->copy()->startOfDay();

        return $dia->gt($fin);
    }

    /**
     * Evalúa vigencia sobre un arreglo serializado (por ejemplo, desde caché).
     *
     * @param  array<string, mixed>  $datos
     */
    public static function estaVigenteDatos(array $datos, ?Carbon $fecha = null): bool
    {
        if ((bool) ($datos['es_vigente_manual'] ?? false) === true) {
            return true;
        }

        $inicioRaw = $datos['fecha_inicio'] ?? null;
        $finRaw = $datos['fecha_fin'] ?? null;
        if (! $inicioRaw || ! $finRaw) {
            return false;
        }

        try {
            $dia = ($fecha ? $fecha->copy() : now())->startOfDay();
            $inicio = Carbon::parse($inicioRaw)->startOfDay();
            $fin = Carbon::parse($finRaw)->startOfDay();

            return $dia->gte($inicio) && $dia->lte($fin);
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * @return Collection<int, Gestion>
     */
    public static function gestionesVigentes(?Carbon $fecha = null): Collection
    {
        return Gestion::where('activa', true)
            ->vigentes($fecha)
            ->orderByDesc('es_vigente_manual')
            ->orderByDesc('fecha_inicio')
            ->orderByDesc('created_at')
            ->get();
    }

    public static function esCompatible(
        string $tipoCarrera,
        string $nombreGestion,
        ?Carrera $carrera = null,
        ?string $tipoGestion = null
    ): bool {
        $periodo = self::extraerPeriodo($nombreGestion);
        $semestre = $periodo['semestre'];

        if ($semestre === null) {
            return false;
        }

        $tipoGestionNorm = $tipoGestion !== null && trim($tipoGestion) !== ''
            ? strtoupper(trim($tipoGestion))
            : null;

        if (self::esMedicina($carrera)) {
            if ($semestre !== 1) {
                return false;
            }

            return $tipoGestionNorm === null || $tipoGestionNorm === 'ANUAL';
        }

        $tipoNormalizado = strtoupper(trim($tipoCarrera));
        if ($tipoNormalizado === 'ANUAL') {
            if ($semestre !== 1) {
                return false;
            }

            return $tipoGestionNorm === null || $tipoGestionNorm === 'ANUAL';
        }

        if ($tipoNormalizado === 'SEMESTRAL') {
            if (! in_array($semestre, [1, 2], true)) {
                return false;
            }

            return $tipoGestionNorm === null || $tipoGestionNorm === 'SEMESTRAL';
        }

        return in_array($semestre, [1, 2], true);
    }

    public static function mensajeCompatibilidad(string $tipoCarrera, string $nombreGestion, ?Carrera $carrera = null): string
    {
        $periodo = self::extraerPeriodo($nombreGestion);

        if ($periodo['semestre'] === null) {
            return "El periodo académico {$nombreGestion} no tiene un formato válido (use 1/YYYY, 2/YYYY o YYYY).";
        }

        if (self::esMedicina($carrera)) {
            return "La carrera de Medicina solo admite postulaciones en gestiones anualizadas de primer periodo (1/YYYY). La gestión {$nombreGestion} no es compatible.";
        }

        if (strtoupper(trim($tipoCarrera)) === 'ANUAL') {
            return "Las carreras de régimen anualizado solo admiten gestiones anualizadas de primer periodo (1/YYYY o YYYY). La gestión {$nombreGestion} no es compatible.";
        }

        if (strtoupper(trim($tipoCarrera)) === 'SEMESTRAL') {
            return "Las carreras de régimen semestralizado solo admiten gestiones semestralizadas (1/YYYY o 2/YYYY). La gestión {$nombreGestion} no es compatible.";
        }

        return "La carrera seleccionada no es compatible con la gestión {$nombreGestion}.";
    }

    public static function mensajeNoVigente(Gestion $gestion): string
    {
        $inicio = $gestion->fecha_inicio ? $gestion->fecha_inicio->format('d/m/Y') : 'sin definir';
        $fin = $gestion->fecha_fin ? $gestion->fecha_fin->format('d/m/Y') : 'sin definir';

        return "La gestión {$gestion->nombre} no está vigente. Período: {$inicio} – {$fin}.";
    }

    /**
     * Calcula fechas base sugeridas según calendario académico FICH-UAGRM.
     *
     * @return array{fecha_inicio: string, fecha_fin: string}|null
     */
    public static function fechasBasePara(string $nombreGestion): ?array
    {
        $periodo = self::extraerPeriodo($nombreGestion);
        if ($periodo['semestre'] === null || $periodo['anio'] === null) {
            return null;
        }

        $anio = $periodo['anio'];

        if ($periodo['semestre'] === 1) {
            return [
                'fecha_inicio' => ($anio - 1).'-12-14',
                'fecha_fin' => "{$anio}-03-31",
            ];
        }

        return [
            'fecha_inicio' => "{$anio}-06-01",
            'fecha_fin' => "{$anio}-08-31",
        ];
    }

    /**
     * Sincroniza en base de datos las gestiones activas que están vigentes para una fecha dada.
     *
     * @return array<string, mixed>
     */
    public static function sincronizarVigentes(?Carbon $fecha = null, bool $dryRun = false, ?string $idUsuario = null): array
    {
        $fechaBase = ($fecha ? $fecha->copy() : now())->startOfDay();
        $fechaIso = $fechaBase->toDateString();

        $candidatas = Gestion::vigentes($fechaBase)
            ->orderByDesc('es_vigente_manual')
            ->orderByDesc('fecha_inicio')
            ->orderByDesc('created_at')
            ->get();

        if ($candidatas->isEmpty()) {
            $mensaje = "Sin gestión vigente para la fecha {$fechaBase->format('d/m/Y')}. No se modificó ninguna gestión.";
            if (! $dryRun) {
                Auditoria::registrar(
                    'SINCRONIZAR_GESTION_VIGENTE',
                    'gestiones',
                    'sin-vigente',
                    "Sincronización ejecutada para {$fechaIso}: sin gestión vigente.",
                    $idUsuario
                );
            }

            return [
                'fecha' => $fechaIso,
                'dry_run' => $dryRun,
                'tiene_vigente' => false,
                'mensaje' => $mensaje,
                'gestion_vigente' => null,
                'gestiones_vigentes' => [],
                'activadas' => [],
                'desactivadas' => [],
            ];
        }

        $ganadorasPorTipo = $candidatas
            ->groupBy(fn (Gestion $g): string => strtoupper(trim((string) $g->tipo)))
            ->map(fn (Collection $grupo): Gestion => $grupo->first());

        $idsGanadoras = $ganadorasPorTipo->pluck('id_gestion')->values()->all();
        $activadas = [];
        $desactivadas = [];

        foreach ($ganadorasPorTipo as $ganadora) {
            $activadas[] = [
                'id_gestion' => $ganadora->id_gestion,
                'nombre' => $ganadora->nombre,
                'tipo' => $ganadora->tipo,
                'fecha_inicio' => $ganadora->fecha_inicio?->toDateString(),
                'fecha_fin' => $ganadora->fecha_fin?->toDateString(),
                'es_vigente_manual' => (bool) $ganadora->es_vigente_manual,
                'ya_estaba_activa' => (bool) $ganadora->activa,
            ];
        }

        $otrasActivas = Gestion::where('activa', true)
            ->whereNotIn('id_gestion', $idsGanadoras)
            ->get();

        foreach ($otrasActivas as $otra) {
            $desactivadas[] = [
                'id_gestion' => $otra->id_gestion,
                'nombre' => $otra->nombre,
                'tipo' => $otra->tipo,
            ];
        }

        if (! $dryRun) {
            DB::transaction(function () use ($ganadorasPorTipo, $idsGanadoras, $activadas, $desactivadas, $fechaIso, $idUsuario): void {
                Gestion::where('activa', true)
                    ->whereNotIn('id_gestion', $idsGanadoras)
                    ->update(['activa' => false]);

                foreach ($ganadorasPorTipo as $ganadora) {
                    if (! $ganadora->activa) {
                        $ganadora->update(['activa' => true]);
                    }
                }

                $nombresActivas = implode(', ', array_column($activadas, 'nombre'));
                $nombresDesactivas = $desactivadas !== [] ? implode(', ', array_column($desactivadas, 'nombre')) : 'ninguna';
                $principal = $ganadorasPorTipo->first();

                Auditoria::registrar(
                    'SINCRONIZAR_GESTION_VIGENTE',
                    'gestiones',
                    (string) $principal->id_gestion,
                    "Sincronización automática ({$fechaIso}): vigentes activadas [{$nombresActivas}]; desactivadas [{$nombresDesactivas}].",
                    $idUsuario
                );
            });

            CatalogoCache::limpiarGestiones();
        }
        $gestionesVigentes = $dryRun
            ? $ganadorasPorTipo->values()->map(function (Gestion $g): array {
                $arr = $g->toArray();
                $arr['vigente'] = true;

                return $arr;
            })->all()
            : Gestion::whereIn('id_gestion', $idsGanadoras)
                ->orderByDesc('es_vigente_manual')
                ->orderByDesc('fecha_inicio')
                ->get()
                ->map(function (Gestion $g): array {
                    $g->setAttribute('vigente', true);

                    return $g->toArray();
                })
                ->all();

        $gestionPrincipal = $gestionesVigentes[0] ?? null;
        $nombres = implode(', ', array_column($activadas, 'nombre'));
        $prefijo = $dryRun ? '[Simulación] ' : '';
        $mensaje = "{$prefijo}Sincronización completada para {$fechaBase->format('d/m/Y')}. Gestión(es) vigente(s): {$nombres}.";

        return [
            'fecha' => $fechaIso,
            'dry_run' => $dryRun,
            'tiene_vigente' => true,
            'mensaje' => $mensaje,
            'gestion_vigente' => $gestionPrincipal,
            'gestiones_vigentes' => $gestionesVigentes,
            'activadas' => $activadas,
            'desactivadas' => $desactivadas,
        ];
    }
}
