<?php

namespace App\Exports;

use App\Models\Expediente;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class ExpedientesExport implements FromCollection, ShouldAutoSize, WithHeadings, WithStyles
{
    public function __construct(
        private readonly Collection $filas,
        private readonly array $encabezados
    ) {
    }

    public static function filas(array $filtros = []): Collection
    {
        return Expediente::query()
            ->with(['postulante', 'carrera', 'gestion'])
            ->when($filtros['id_gestion'] ?? null, fn (Builder $query, string $id) => $query->where('id_gestion', $id))
            ->when($filtros['id_carrera'] ?? null, fn (Builder $query, string $id) => $query->where('id_carrera', $id))
            ->when($filtros['estado'] ?? null, fn (Builder $query, string $estado) => $query->where('estado', $estado))
            ->when($filtros['fecha_inicio'] ?? null, fn (Builder $query, string $fecha) => $query->whereDate('fecha_registro', '>=', $fecha))
            ->when($filtros['fecha_fin'] ?? null, fn (Builder $query, string $fecha) => $query->whereDate('fecha_registro', '<=', $fecha))
            ->orderByDesc('fecha_registro')
            ->get()
            ->map(fn (Expediente $expediente): array => [
                'codigo' => $expediente->codigo_expediente ?? $expediente->codigo_preregistro ?? '—',
                'ci' => $expediente->postulante?->ci ?? '—',
                'nombre' => trim(
                    ($expediente->postulante?->nombres ?? '').' '.
                    ($expediente->postulante?->apellidos ?? '')
                ) ?: '—',
                'carrera' => $expediente->carrera?->nombre ?? '—',
                'gestion' => $expediente->gestion?->nombre ?? '—',
                'estado' => $expediente->estado,
                'origen' => $expediente->origen,
                'fecha' => optional($expediente->fecha_registro)->format('d/m/Y') ?? '—',
            ]);
    }

    public function collection(): Collection
    {
        return $this->filas;
    }

    public function headings(): array
    {
        return $this->encabezados;
    }

    public function styles(Worksheet $sheet): array
    {
        return [
            1 => ['font' => ['bold' => true]],
        ];
    }
}
