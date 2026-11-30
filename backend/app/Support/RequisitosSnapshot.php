<?php

namespace App\Support;

use App\Models\DocumentoRecibido;
use App\Models\Expediente;
use App\Models\TipoTramite;
use Illuminate\Support\Collection;

class RequisitosSnapshot
{
    public static function desdeTipo(TipoTramite $tipo): array
    {
        return $tipo->requisitos()
            ->orderBy('requisitos.nombre')
            ->get([
                'requisitos.id_requisito',
                'requisitos.nombre',
                'requisitos.descripcion',
                'requisitos.obligatorio',
                'requisitos.activo',
            ])
            ->map(fn ($requisito) => [
                'id_requisito' => (string) $requisito->id_requisito,
                'nombre' => (string) $requisito->nombre,
                'descripcion' => $requisito->descripcion,
                'obligatorio' => (bool) $requisito->obligatorio,
                'activo' => (bool) $requisito->activo,
            ])
            ->all();
    }

    public static function congelar(Expediente $expediente): void
    {
        if (is_array($expediente->requisitos_snapshot)) {
            return;
        }

        $expediente->loadMissing('tipoTramite');

        $expediente->update([
            'requisitos_snapshot' => $expediente->tipoTramite
                ? self::desdeTipo($expediente->tipoTramite)
                : [],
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
            ])->filter(fn ($requisito) => $requisito['id_requisito'] !== '');
        }

        $expediente->loadMissing('tipoTramite.requisitos');

        return collect($expediente->tipoTramite?->requisitos ?? [])->map(fn ($requisito) => [
            'id_requisito' => (string) $requisito->id_requisito,
            'nombre' => (string) $requisito->nombre,
            'descripcion' => $requisito->descripcion,
            'obligatorio' => (bool) $requisito->obligatorio,
            'activo' => (bool) $requisito->activo,
        ]);
    }

    public static function sincronizarDocumentos(Expediente $expediente): void
    {
        foreach (self::requisitos($expediente) as $requisito) {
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
