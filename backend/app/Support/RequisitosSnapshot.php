<?php

namespace App\Support;

use App\Models\Carrera;
use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use App\Models\Requisito;
use App\Models\TipoTramite;
use Illuminate\Support\Collection;

class RequisitosSnapshot
{
    public const AVISO_FOLDER_AMARILLO = 'Todos los requisitos físicos deben entregarse dentro de un folder amarillo en Ventanilla de la FICH.';

    public const REQUISITOS_MEDICINA = [
        'Fotocopia de Cédula de Identidad (C.I.)',
        'Diploma / Título de Bachiller',
        'Libreta Escolar',
    ];

    public const REQUISITOS_GENERALES_EXCLUIDOS_REGEX = '/folder\s+amarillo|boleta\s+de\s+pago|pago\s+de\s+matr[ií]cula|comprobante.*matr[ií]cula/iu';

    public static function tipoTramiteOficial(): ?TipoTramite
    {
        return TipoTramite::where('activo', true)
            ->orderByRaw("CASE WHEN nombre ILIKE '%Ingreso Libre%' THEN 0 ELSE 1 END")
            ->orderBy('nombre')
            ->first();
    }

    public static function esMedicina(?Carrera $carrera): bool
    {
        if (! $carrera) {
            return false;
        }

        return trim((string) $carrera->codigo) === '129'
            || stripos((string) $carrera->nombre, 'medicina') !== false;
    }

    public static function esExcluido(string $nombre): bool
    {
        return (bool) preg_match(self::REQUISITOS_GENERALES_EXCLUIDOS_REGEX, trim($nombre));
    }

    public static function desdeTipo(TipoTramite $tipo): array
    {
        return $tipo->requisitos()
            ->where('requisitos.activo', true)
            ->orderBy('requisitos.nombre')
            ->get([
                'requisitos.id_requisito',
                'requisitos.nombre',
                'requisitos.descripcion',
                'requisitos.obligatorio',
                'requisitos.activo',
            ])
            ->filter(fn ($requisito) => ! self::esExcluido((string) $requisito->nombre)
                && ! in_array((string) $requisito->nombre, self::REQUISITOS_MEDICINA, true))
            ->map(fn ($requisito) => [
                'id_requisito' => (string) $requisito->id_requisito,
                'nombre' => (string) $requisito->nombre,
                'descripcion' => $requisito->descripcion,
                'obligatorio' => (bool) $requisito->obligatorio,
                'activo' => (bool) $requisito->activo,
            ])
            ->values()
            ->all();
    }

    public static function paraCarrera(?Carrera $carrera, ?TipoTramite $tipoFallback = null): array
    {
        if ($carrera) {
            $vinculados = $carrera->requisitos()
                ->where('requisitos.activo', true)
                ->get([
                    'requisitos.id_requisito',
                    'requisitos.nombre',
                    'requisitos.descripcion',
                    'requisitos.obligatorio',
                    'requisitos.activo',
                ])
                ->filter(fn ($requisito) => ! self::esExcluido((string) $requisito->nombre))
                ->values();

            if ($vinculados->isNotEmpty()) {
                return $vinculados->map(fn ($requisito, int $indice) => [
                    'id_requisito' => (string) $requisito->id_requisito,
                    'nombre' => (string) $requisito->nombre,
                    'descripcion' => $requisito->descripcion,
                    'obligatorio' => (bool) ($requisito->pivot->obligatorio ?? $requisito->obligatorio),
                    'orden' => (int) ($requisito->pivot->orden ?? ($indice + 1)),
                    'activo' => (bool) $requisito->activo,
                ])->all();
            }
        }

        if (self::esMedicina($carrera)) {
            $requisitos = Requisito::whereIn('nombre', self::REQUISITOS_MEDICINA)
                ->where('activo', true)
                ->get([
                    'id_requisito',
                    'nombre',
                    'descripcion',
                    'obligatorio',
                    'activo',
                ])
                ->sortBy(fn ($r) => array_search((string) $r->nombre, self::REQUISITOS_MEDICINA, true));

            return $requisitos->values()->map(fn ($requisito, int $indice) => [
                'id_requisito' => (string) $requisito->id_requisito,
                'nombre' => (string) $requisito->nombre,
                'descripcion' => $requisito->descripcion,
                'obligatorio' => (bool) $requisito->obligatorio,
                'orden' => $indice + 1,
                'activo' => (bool) $requisito->activo,
            ])->all();
        }

        $tipo = $tipoFallback ?? self::tipoTramiteOficial();
        if ($tipo) {
            $desdeTipo = self::desdeTipo($tipo);
            if ($desdeTipo !== []) {
                return $desdeTipo;
            }
        }

        return Requisito::where('activo', true)
            ->orderBy('nombre')
            ->get([
                'id_requisito',
                'nombre',
                'descripcion',
                'obligatorio',
                'activo',
            ])
            ->filter(fn ($requisito) => ! self::esExcluido((string) $requisito->nombre)
                && ! in_array((string) $requisito->nombre, self::REQUISITOS_MEDICINA, true))
            ->values()
            ->map(fn ($requisito, int $indice) => [
                'id_requisito' => (string) $requisito->id_requisito,
                'nombre' => (string) $requisito->nombre,
                'descripcion' => $requisito->descripcion,
                'obligatorio' => (bool) $requisito->obligatorio,
                'orden' => $indice + 1,
                'activo' => (bool) $requisito->activo,
            ])
            ->all();
    }

    public static function paraCarreraYTipo(?Carrera $carrera, ?TipoTramite $tipo = null): array
    {
        return self::paraCarrera($carrera, $tipo);
    }

    public static function congelar(Expediente $expediente): void
    {
        if (is_array($expediente->requisitos_snapshot)) {
            return;
        }

        $expediente->loadMissing(['tipoTramite', 'carrera']);

        $expediente->update([
            'requisitos_snapshot' => self::paraCarreraYTipo($expediente->carrera, $expediente->tipoTramite),
        ]);
    }

    public static function requisitos(Expediente $expediente): Collection
    {
        $snapshot = $expediente->requisitos_snapshot;

        if (is_array($snapshot)) {
            return collect($snapshot)->map(fn ($requisito) => [
                'id_requisito' => (string) ($requisito['id_requisito'] ?? ''),
                'nombre' => (string) ($requisito['nombre'] ?? 'Documento'),
                'descripcion' => $requisito['descripcion'] ?? null,
                'obligatorio' => (bool) ($requisito['obligatorio'] ?? false),
                'activo' => (bool) ($requisito['activo'] ?? true),
            ])->filter(fn ($requisito) => $requisito['id_requisito'] !== '' && $requisito['activo']);
        }

        $expediente->loadMissing(['tipoTramite', 'carrera']);

        return collect(self::paraCarreraYTipo($expediente->carrera, $expediente->tipoTramite));
    }

    public static function sincronizarDocumentos(Expediente $expediente): void
    {
        self::congelar($expediente);

        foreach (self::requisitos($expediente) as $requisito) {
            if (! ($requisito['activo'] ?? true)) {
                continue;
            }

            DocumentoRecibido::firstOrCreate(
                [
                    'id_expediente' => $expediente->id_expediente,
                    'id_requisito' => $requisito['id_requisito'],
                ],
                [
                    'nombre_requisito_snapshot' => $requisito['nombre'],
                    'obligatorio_snapshot' => $requisito['obligatorio'],
                    'estado' => 'PENDIENTE',
                    'recibido_fisico' => false,
                    'created_at' => now(),
                ]
            );
        }
    }

    public static function serializarRequisito(DocumentoRecibido $documento): ?array
    {
        if (! $documento->relationLoaded('requisito')) {
            $documento->loadMissing('requisito');
        }

        if (! $documento->requisito) {
            return null;
        }

        return array_merge($documento->requisito->toArray(), [
            'nombre' => $documento->nombre_requisito_historico,
            'obligatorio' => $documento->obligatorio_requisito_historico,
        ]);
    }
}
