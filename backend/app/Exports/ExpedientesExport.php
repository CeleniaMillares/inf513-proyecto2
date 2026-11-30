<?php

namespace App\Exports;

use App\Models\Expediente;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class ExpedientesExport implements FromCollection, ShouldAutoSize, WithHeadings, WithStyles
{
    public static function filas(): Collection
    {
        return Expediente::query()
            ->with(['postulante', 'carrera'])
            ->orderByDesc('fecha_registro')
            ->get()
            ->map(fn (Expediente $expediente): array => [
                'ci' => $expediente->postulante?->ci ?? '—',
                'nombre' => trim(
                    ($expediente->postulante?->nombres ?? '').' '.
                    ($expediente->postulante?->apellidos ?? '')
                ) ?: '—',
                'carrera' => $expediente->carrera?->nombre ?? '—',
                'estado' => $expediente->estado,
                'fecha' => optional($expediente->fecha_registro)->format('d/m/Y') ?? '—',
            ]);
    }

    public function collection(): Collection
    {
        return self::filas();
    }

    public function headings(): array
    {
        return ['C.I.', 'Nombre', 'Carrera', 'Estado', 'Fecha'];
    }

    public function styles(Worksheet $sheet): array
    {
        return [
            1 => ['font' => ['bold' => true]],
        ];
    }
}
