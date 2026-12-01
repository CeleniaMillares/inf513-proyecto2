<?php

namespace App\Exports;

use App\Models\Expediente;
use App\Models\OrdenPago;
use App\Support\ArchivoFisicoSugerencia;
use App\Support\EstadoExpediente;
use App\Support\PagosSecuenciales;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class ExpedientesCompletoExport implements FromArray, ShouldAutoSize, WithEvents, WithStyles, WithTitle
{
    private const ENCABEZADOS = [
        'N°',
        'Código Expediente',
        'Código Pre-Registro',
        'Gestión',
        'Fecha de Registro',
        'Cédula de Identidad (C.I.)',
        'Expedido',
        'Apellido Paterno',
        'Apellido Materno',
        'Nombres',
        'Sexo',
        'Fecha de Nacimiento',
        'Lugar / Provincia de Nacimiento',
        'Estado Civil',
        'Tipo de Sangre',
        'Celular / Teléfono',
        'Correo Electrónico',
        'Dirección Actual',
        'Colegio / Unidad Educativa',
        'Año de Egreso',
        'Código y Plan Carrera',
        'Nombre de Carrera',
        'Modalidad',
        'Estado del Expediente',
        'N° de Registro Universitario',
        'Estado Orden 1 (Matrícula/CUP)',
        'Estado Orden 2 (Aranceles)',
        'Ubicación en Gabinete Físico',
    ];

    /** @var array<int, array<int, mixed>> */
    private array $filasDatos;

    public function __construct(
        private readonly array $filtros = [],
        private readonly string $resumenFiltros = 'Todos los expedientes'
    ) {
        $this->filasDatos = self::construirFilas($this->filtros);
    }

    /**
     * @return Collection<int, Expediente>
     */
    public static function consultarExpedientes(array $filtros = []): Collection
    {
        $idGestion = $filtros['id_gestion'] ?? $filtros['gestion_id'] ?? null;
        $idCarrera = $filtros['id_carrera'] ?? $filtros['carrera_id'] ?? null;
        $fechaDesde = $filtros['fecha_inicio'] ?? $filtros['fecha_desde'] ?? null;
        $fechaHasta = $filtros['fecha_fin'] ?? $filtros['fecha_hasta'] ?? null;
        $estado = strtoupper(trim((string) ($filtros['estado'] ?? '')));

        $query = Expediente::query()
            ->with([
                'postulante',
                'carrera',
                'gestion',
                'formulario',
                'ordenesPago.recibo',
                'ordenesPago.detalles.concepto',
                'ubicacion',
            ])
            ->when($idGestion, fn (Builder $q, string $id) => $q->where('id_gestion', $id))
            ->when($idCarrera, fn (Builder $q, string $id) => $q->where('id_carrera', $id))
            ->when($fechaDesde, fn (Builder $q, string $fecha) => $q->whereDate('fecha_registro', '>=', $fecha))
            ->when($fechaHasta, fn (Builder $q, string $fecha) => $q->whereDate('fecha_registro', '<=', $fecha));

        if ($estado === 'EN_REVISION' || $estado === 'PRE_REGISTRADO') {
            $query->where('estado', 'PRE_REGISTRADO');
        } elseif ($estado === 'PAGADO') {
            $query->whereHas('ordenesPago', fn (Builder $q) => $q->where('estado', 'PAGADA'));
        } elseif ($estado !== '') {
            $query->where('estado', $estado);
        }

        return $query->orderByDesc('fecha_registro')->get();
    }

    /**
     * @return array<int, array<int, mixed>>
     */
    public static function construirFilas(array $filtros = []): array
    {
        $expedientes = self::consultarExpedientes($filtros);
        $filas = [];

        foreach ($expedientes as $indice => $expediente) {
            $postulante = $expediente->postulante;
            $carrera = $expediente->carrera;
            $datos = is_array($expediente->formulario?->datos_json)
                ? $expediente->formulario->datos_json
                : [];

            $apellidoPaterno = trim((string) (
                data_get($datos, 'datos_personales.apellido_paterno')
                ?: ($postulante?->apellido_paterno ?? '')
            ));
            $apellidoMaterno = trim((string) (
                data_get($datos, 'datos_personales.apellido_materno')
                ?: ($postulante?->apellido_materno ?? '')
            ));

            if ($apellidoPaterno === '' && $apellidoMaterno === '' && ! empty($postulante?->apellidos)) {
                $partes = preg_split('/\s+/u', trim((string) $postulante->apellidos), 2) ?: [];
                $apellidoPaterno = $partes[0] ?? '';
                $apellidoMaterno = $partes[1] ?? '';
            }

            $nombres = trim((string) (
                data_get($datos, 'datos_personales.nombres')
                ?: ($postulante?->nombres ?? '')
            )) ?: '—';

            $ci = trim((string) (
                data_get($datos, 'documento_identidad.ci')
                ?: ($postulante?->ci ?? '')
            )) ?: '—';

            $expedido = trim((string) (
                data_get($datos, 'documento_identidad.expedicion_ci')
                ?: ($postulante?->expedicion_ci ?? '')
            )) ?: '—';

            $sexo = trim((string) (
                data_get($datos, 'documento_identidad.sexo')
                ?: ($postulante?->sexo ?? '')
            )) ?: '—';

            $fechaNacimiento = data_get($datos, 'documento_identidad.fecha_nacimiento')
                ?: optional($postulante?->fecha_nacimiento)->format('Y-m-d')
                ?: '—';

            $dptoNac = trim((string) (
                data_get($datos, 'documento_identidad.dpto_nacimiento')
                ?: ($postulante?->dpto_nacimiento ?? '')
            ));
            $provNac = trim((string) (
                data_get($datos, 'documento_identidad.provincia_nacimiento')
                ?: ($postulante?->provincia_nacimiento ?? '')
            ));
            $paisNac = trim((string) (
                data_get($datos, 'documento_identidad.pais_nacimiento')
                ?: ($postulante?->pais_nacimiento ?? '')
            ));
            $lugarNacimiento = collect([$provNac, $dptoNac, $paisNac])
                ->filter(fn ($v) => $v !== '')
                ->unique()
                ->implode(' / ') ?: '—';

            $estadoCivil = trim((string) (
                data_get($datos, 'documento_identidad.estado_civil')
                ?: ($postulante?->estado_civil ?? '')
            )) ?: '—';

            $grupoSangre = trim((string) (
                data_get($datos, 'documento_identidad.grupo_sanguineo')
                ?: ($postulante?->grupo_sanguineo ?? '')
            ));
            $factorSangre = trim((string) (
                data_get($datos, 'documento_identidad.factor_sanguineo')
                ?: ($postulante?->factor_sanguineo ?? '')
            ));
            $factorTexto = match (strtoupper($factorSangre)) {
                'POS', 'POSITIVO', '+' => '+',
                'NEG', 'NEGATIVO', '-' => '-',
                default => $factorSangre !== '' ? " {$factorSangre}" : '',
            };
            $tipoSangre = $grupoSangre !== ''
                ? trim($grupoSangre.$factorTexto)
                : ($factorSangre !== '' ? $factorSangre : '—');

            $celular = trim((string) (
                data_get($datos, 'datos_personales.celular')
                ?: ($postulante?->telefono ?? '')
            )) ?: '—';

            $correo = trim((string) (
                data_get($datos, 'datos_personales.email')
                ?: ($postulante?->email ?? '')
            )) ?: '—';

            $direccionPartes = array_filter([
                data_get($datos, 'direccion_actual.zona') ? 'Zona '.data_get($datos, 'direccion_actual.zona') : null,
                data_get($datos, 'direccion_actual.barrio') ? 'Barrio '.data_get($datos, 'direccion_actual.barrio') : null,
                data_get($datos, 'direccion_actual.avenida') ? 'Av. '.data_get($datos, 'direccion_actual.avenida') : null,
                data_get($datos, 'direccion_actual.calle') ? 'C/ '.data_get($datos, 'direccion_actual.calle') : null,
                data_get($datos, 'direccion_actual.numero_domicilio') ? 'N° '.data_get($datos, 'direccion_actual.numero_domicilio') : null,
            ]);
            $direccionActual = ! empty($direccionPartes)
                ? implode(', ', $direccionPartes)
                : (trim((string) ($postulante?->direccion_actual ?? '')) ?: '—');

            $colegio = trim((string) (
                data_get($datos, 'unidad_educativa.nombre_unidad_educativa')
                ?: ($postulante?->colegio_procedencia ?? '')
            )) ?: '—';

            $anioEgreso = trim((string) data_get($datos, 'unidad_educativa.anio_egreso', '')) ?: '—';

            $codigoCarrera = trim((string) ($carrera?->codigo ?? ''));
            $planCarrera = trim((string) ($carrera?->plan ?? ''));
            $codigoPlan = $codigoCarrera !== '' && $planCarrera !== ''
                ? "{$codigoCarrera}-{$planCarrera}"
                : ($codigoCarrera ?: '—');

            $ordenesActivas = $expediente->ordenesPago
                ->where('estado', '!=', 'ANULADA')
                ->sortBy('created_at')
                ->values();

            $orden1 = null;
            $orden2 = null;
            $sinEtapa = [];
            $numeroRegistro = trim((string) data_get($datos, 'datos_personales.registro', ''));

            foreach ($ordenesActivas as $orden) {
                $meta = PagosSecuenciales::metadatosDeOrden($orden);
                if ($numeroRegistro === '' && ! empty($meta['numero_registro'])) {
                    $numeroRegistro = trim((string) $meta['numero_registro']);
                }
                if ((int) ($meta['etapa_orden'] ?? 0) === 1 && $orden1 === null) {
                    $orden1 = $orden;
                } elseif ((int) ($meta['etapa_orden'] ?? 0) === 2 && $orden2 === null) {
                    $orden2 = $orden;
                } else {
                    $sinEtapa[] = $orden;
                }
            }
            if ($orden1 === null && ! empty($sinEtapa)) {
                $orden1 = array_shift($sinEtapa);
            }
            if ($orden2 === null && ! empty($sinEtapa)) {
                $orden2 = array_shift($sinEtapa);
            }

            $estadoOrden1 = self::formatearEstadoOrden($orden1);
            $estadoOrden2 = self::formatearEstadoOrden($orden2);

            $ubicacion = $expediente->ubicacion
                ? ArchivoFisicoSugerencia::formatearUbicacion($expediente->ubicacion, $expediente)['etiqueta']
                : 'Sin ubicar';

            $filas[] = [
                $indice + 1,
                $expediente->codigo_expediente ?: '—',
                $expediente->codigo_preregistro ?: '—',
                $expediente->gestion?->nombre ?: '—',
                optional($expediente->fecha_registro)->format('d/m/Y H:i') ?? '—',
                $ci,
                $expedido,
                $apellidoPaterno !== '' ? $apellidoPaterno : '—',
                $apellidoMaterno !== '' ? $apellidoMaterno : '—',
                $nombres,
                $sexo,
                $fechaNacimiento,
                $lugarNacimiento,
                $estadoCivil,
                $tipoSangre,
                $celular,
                $correo,
                $direccionActual,
                $colegio,
                $anioEgreso,
                $codigoPlan,
                $carrera?->nombre ?: '—',
                $carrera?->tipo ?: '—',
                EstadoExpediente::etiqueta($expediente->estado),
                $numeroRegistro !== '' ? $numeroRegistro : '—',
                $estadoOrden1,
                $estadoOrden2,
                $ubicacion,
            ];
        }

        return $filas;
    }

    private static function formatearEstadoOrden(?OrdenPago $orden): string
    {
        if (! $orden) {
            return 'Sin emitir';
        }

        $recibo = $orden->recibo;
        if (! $recibo) {
            return $orden->estado === 'PENDIENTE' ? 'Pendiente de pago' : $orden->estado;
        }

        if ($orden->estado === 'PAGADA' && $recibo->estado === 'VALIDADO') {
            return 'Pagada y Validada';
        }

        return "{$orden->estado} (Recibo {$recibo->estado})";
    }

    public function array(): array
    {
        $titulo = array_fill(0, count(self::ENCABEZADOS), '');
        $titulo[0] = 'FACULTAD INTEGRAL DEL CHACO (FICH - UAGRM) — REPORTE DE EXPEDIENTES';

        $subtitulo = array_fill(0, count(self::ENCABEZADOS), '');
        $subtitulo[0] = 'Filtros: '.$this->resumenFiltros.' | Generado el: '.now()->format('d/m/Y H:i');

        return array_merge(
            [$titulo, $subtitulo, self::ENCABEZADOS],
            $this->filasDatos
        );
    }

    public function title(): string
    {
        return 'Expedientes FICH';
    }

    public function styles(Worksheet $sheet): array
    {
        return [
            1 => [
                'font' => ['bold' => true, 'size' => 13, 'color' => ['rgb' => 'FFFFFF']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '1E3A8A']],
                'alignment' => [
                    'horizontal' => Alignment::HORIZONTAL_CENTER,
                    'vertical' => Alignment::VERTICAL_CENTER,
                ],
            ],
            2 => [
                'font' => ['italic' => true, 'size' => 10, 'color' => ['rgb' => '1E3A8A']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'EFF6FF']],
                'alignment' => [
                    'horizontal' => Alignment::HORIZONTAL_CENTER,
                    'vertical' => Alignment::VERTICAL_CENTER,
                ],
            ],
            3 => [
                'font' => ['bold' => true, 'size' => 10, 'color' => ['rgb' => 'FFFFFF']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '1E3A8A']],
                'alignment' => [
                    'horizontal' => Alignment::HORIZONTAL_CENTER,
                    'vertical' => Alignment::VERTICAL_CENTER,
                ],
            ],
        ];
    }

    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event): void {
                $sheet = $event->sheet->getDelegate();
                $totalFilas = count($this->filasDatos) + 3;

                $sheet->mergeCells('A1:AB1');
                $sheet->mergeCells('A2:AB2');
                $sheet->getRowDimension(1)->setRowHeight(28);
                $sheet->getRowDimension(2)->setRowHeight(20);
                $sheet->getRowDimension(3)->setRowHeight(24);
                $sheet->freezePane('A4');

                $sheet->getStyle("A3:AB{$totalFilas}")->applyFromArray([
                    'borders' => [
                        'allBorders' => [
                            'borderStyle' => Border::BORDER_THIN,
                            'color' => ['rgb' => 'CBD5E1'],
                        ],
                    ],
                ]);

                if ($totalFilas >= 4) {
                    foreach (['F', 'P', 'Y'] as $columnaTexto) {
                        $sheet->getStyle("{$columnaTexto}4:{$columnaTexto}{$totalFilas}")
                            ->getNumberFormat()
                            ->setFormatCode(NumberFormat::FORMAT_TEXT);
                    }

                    $sheet->getStyle("A4:A{$totalFilas}")
                        ->getAlignment()
                        ->setHorizontal(Alignment::HORIZONTAL_CENTER);

                    for ($fila = 4; $fila <= $totalFilas; $fila++) {
                        if ($fila % 2 === 0) {
                            $sheet->getStyle("A{$fila}:AB{$fila}")->applyFromArray([
                                'fill' => [
                                    'fillType' => Fill::FILL_SOLID,
                                    'startColor' => ['rgb' => 'F8FAFC'],
                                ],
                            ]);
                        }
                    }
                }
            },
        ];
    }
}
