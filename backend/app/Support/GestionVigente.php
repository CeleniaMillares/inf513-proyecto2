<?php

namespace App\Support;

use App\Models\Carrera;
use App\Models\Gestion;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class GestionVigente
{
    public static function esAnual(Gestion $gestion): bool
    {
        $tipo = strtoupper(trim((string) ($gestion->tipo ?? '')));
        if ($tipo === 'ANUAL') {
            return true;
        }
        if ($tipo === 'SEMESTRAL') {
            return false;
        }

        $nombre = trim((string) ($gestion->nombre ?? ''));

        if ($nombre !== '') {
            if (preg_match('/anual/i', $nombre)) {
                return true;
            }
            if (! str_contains($nombre, '/')) {
                return true;
            }
        }

        if ($gestion->fecha_inicio && $gestion->fecha_fin) {
            return $gestion->fecha_inicio->diffInDays($gestion->fecha_fin) >= 300;
        }

        return false;
    }

    public static function esSemestral(Gestion $gestion): bool
    {
        return ! self::esAnual($gestion);
    }

    /**
     * Devuelve las gestiones activas vigentes sin hacer fallback permisivo.
     *
     * @return Collection<int, Gestion>
     */
    public static function activasVigentes(?Carbon $fecha = null): Collection
    {
        return CalendarioGestion::gestionesVigentes($fecha);
    }

    public static function etiquetaActivasVigentes(?Carbon $fecha = null): string
    {
        $vigentes = self::activasVigentes($fecha);
        if ($vigentes->isEmpty()) {
            return 'Sin gestión vigente';
        }

        return $vigentes->count() > 1
            ? $vigentes->map(fn (Gestion $g): string => $g->nombre.' ('.($g->tipo === 'ANUAL' ? 'Anual' : 'Semestral').')')->join(' · ')
            : (string) $vigentes->first()->nombre;
    }

    public static function paraCarrera(
        ?Carrera $carrera = null,
        ?string $idGestionSolicitada = null,
        bool $soloVigentes = true,
        ?Carbon $fecha = null
    ): ?Gestion {
        if ($idGestionSolicitada !== null && $idGestionSolicitada !== '') {
            return Gestion::where('activa', true)
                ->where('id_gestion', $idGestionSolicitada)
                ->first();
        }

        $candidatas = $soloVigentes
            ? CalendarioGestion::gestionesVigentes($fecha)
            : Gestion::where('activa', true)
                ->orderByDesc('es_vigente_manual')
                ->orderByDesc('fecha_inicio')
                ->orderByDesc('created_at')
                ->get();

        if ($candidatas->isEmpty()) {
            return null;
        }

        $tipoCarrera = strtoupper(trim((string) ($carrera?->tipo ?? 'SEMESTRAL')));
        $compatibles = $candidatas->filter(
            fn (Gestion $g): bool => CalendarioGestion::esCompatible($tipoCarrera, (string) $g->nombre, $carrera, (string) $g->tipo)
        )->values();

        if ($compatibles->isEmpty()) {
            return null;
        }

        $requiereAnual = $tipoCarrera === 'ANUAL';
        $mismoRegimen = $compatibles->first(fn (Gestion $g): bool => self::esAnual($g) === $requiereAnual);

        return $mismoRegimen ?? $compatibles->first();
    }

    /**
     * @return array{semestre: ?string, anio: ?string}
     */
    public static function parsearPeriodo(?Gestion $gestion): array
    {
        if (! $gestion) {
            return ['semestre' => null, 'anio' => null];
        }

        $nombre = trim((string) ($gestion->nombre ?? ''));

        if ($nombre !== '' && str_contains($nombre, '/')) {
            [$sem, $anio] = array_pad(explode('/', $nombre, 2), 2, null);

            return [
                'semestre' => trim((string) $sem) ?: null,
                'anio' => trim((string) $anio) ?: null,
            ];
        }

        if ($nombre !== '' && preg_match('/\b(20\d{2})\b/', $nombre, $coincidencia)) {
            return [
                'semestre' => self::esAnual($gestion) ? 'ANUAL' : null,
                'anio' => $coincidencia[1],
            ];
        }

        if ($gestion->fecha_inicio) {
            return [
                'semestre' => self::esAnual($gestion) ? 'ANUAL' : '1',
                'anio' => $gestion->fecha_inicio->format('Y'),
            ];
        }

        return ['semestre' => $nombre !== '' ? $nombre : null, 'anio' => null];
    }
}
