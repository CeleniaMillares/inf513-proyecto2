<?php

namespace App\Support;

use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\UbicacionArchivo;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

class ArchivoFisicoSugerencia
{
    public static function nombreCortoCarrera(?Carrera $carrera): string
    {
        $nombre = trim((string) ($carrera?->nombre ?? ''));
        if ($nombre === '') {
            return 'General';
        }

        return (string) preg_replace('/^ingenier[ií]a\s+/iu', 'Ing. ', $nombre);
    }

    public static function codigoPlan(?Carrera $carrera): string
    {
        $codigo = trim((string) ($carrera?->codigo ?? ''));
        $plan = trim((string) ($carrera?->plan ?? ''));

        if ($codigo !== '' && $plan !== '') {
            return "{$codigo}-{$plan}";
        }

        return $codigo !== '' ? $codigo : 'GEN';
    }

    public static function inicialApellido(Expediente $expediente): string
    {
        $expediente->loadMissing('postulante');

        $apellidoPaterno = trim((string) ($expediente->postulante?->apellido_paterno ?? ''));
        if ($apellidoPaterno === '') {
            $apellidos = trim((string) ($expediente->postulante?->apellidos ?? ''));
            $partes = preg_split('/\s+/u', $apellidos, -1, PREG_SPLIT_NO_EMPTY) ?: [];
            $apellidoPaterno = $partes[0] ?? '';
        }

        if ($apellidoPaterno === '') {
            $expediente->loadMissing('formulario');
            $apellidoPaterno = trim((string) data_get($expediente->formulario?->datos_json, 'datos_personales.apellido_paterno', ''));
        }

        if ($apellidoPaterno === '') {
            $apellidoPaterno = trim((string) ($expediente->postulante?->nombres ?? ''));
        }

        if ($apellidoPaterno === '') {
            return 'S';
        }

        $primera = mb_strtoupper(mb_substr($apellidoPaterno, 0, 1, 'UTF-8'), 'UTF-8');
        $mapaAcentos = [
            'Á' => 'A',
            'À' => 'A',
            'Ä' => 'A',
            'Â' => 'A',
            'É' => 'E',
            'È' => 'E',
            'Ë' => 'E',
            'Ê' => 'E',
            'Í' => 'I',
            'Ì' => 'I',
            'Ï' => 'I',
            'Î' => 'I',
            'Ó' => 'O',
            'Ò' => 'O',
            'Ö' => 'O',
            'Ô' => 'O',
            'Ú' => 'U',
            'Ù' => 'U',
            'Ü' => 'U',
            'Û' => 'U',
        ];

        $normalizada = $mapaAcentos[$primera] ?? $primera;

        return preg_match('/^[A-ZÑ]$/u', $normalizada) ? $normalizada : 'S';
    }

    /**
     * @return array<string, mixed>
     */
    public static function paraExpediente(Expediente $expediente): array
    {
        $expediente->loadMissing([
            'carrera:id_carrera,codigo,plan,nombre',
            'postulante:id_postulante,nombres,apellidos,apellido_paterno',
        ]);

        $carrera = $expediente->carrera;
        $postulante = $expediente->postulante;

        $nombreCorto = self::nombreCortoCarrera($carrera);
        $codigoPlan = self::codigoPlan($carrera);
        $gabineteCodigo = mb_substr($codigoPlan, 0, 20, 'UTF-8');
        $gabineteNombre = trim("{$nombreCorto} {$codigoPlan}");
        $letraApellido = self::inicialApellido($expediente);

        $apellidos = trim((string) ($postulante?->apellidos ?? ''));
        $nombres = trim((string) ($postulante?->nombres ?? ''));
        $nombreApellido = trim(
            ($apellidos !== '' && $nombres !== '')
                ? "{$apellidos}, {$nombres}"
                : ($apellidos ?: $nombres),
            ' ,'
        );

        return [
            'gabinete_codigo' => $gabineteCodigo,
            'gabinete_nombre' => $gabineteNombre,
            'carrera_nombre' => trim((string) ($carrera?->nombre ?? '')) ?: 'Sin carrera',
            'carrera_corta' => $nombreCorto,
            'codigo_plan' => $codigoPlan,
            'letra_apellido' => $letraApellido,
            'seccion_detalle' => $nombreApellido !== ''
                ? "{$letraApellido} — {$nombreApellido}"
                : "Letra {$letraApellido}",
            'etiqueta_completa' => "Gabinete {$gabineteNombre} — Letra {$letraApellido}",
            'etiqueta_compacta' => "{$gabineteCodigo} · Letra {$letraApellido}",
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function formatearUbicacion(UbicacionArchivo $ubicacion, ?Expediente $expediente = null): array
    {
        $gabinete = trim((string) $ubicacion->gabinete);
        $cajon = trim((string) $ubicacion->cajon);
        $posicion = trim((string) $ubicacion->posicion);

        $cajonUpper = mb_strtoupper($cajon, 'UTF-8');
        $esLetra = (bool) preg_match('/^[A-ZÑ]$/u', $cajonUpper);
        $cajonMostrar = $esLetra ? $cajonUpper : $cajon;

        $sugerencia = $expediente ? self::paraExpediente($expediente) : null;

        if ($sugerencia && $sugerencia['codigo_plan'] === $gabinete) {
            $gabineteNombre = $sugerencia['gabinete_nombre'];
        } else {
            $gabineteNombre = $gabinete;
        }

        $seccionEtiqueta = $esLetra ? "Letra {$cajonMostrar}" : "Gaveta {$cajonMostrar}";
        $etiqueta = "Gabinete {$gabineteNombre} — {$seccionEtiqueta}";
        $etiquetaCompacta = $esLetra
            ? "{$gabinete} · Letra {$cajonMostrar}"
            : "Gab. {$gabinete} · {$cajonMostrar} · {$posicion}";

        return [
            'id_ubicacion' => $ubicacion->id_ubicacion,
            'gabinete' => $gabinete,
            'gabinete_nombre' => $gabineteNombre,
            'cajon' => $cajonMostrar,
            'posicion' => $posicion,
            'estado' => $ubicacion->estado,
            'es_letra' => $esLetra,
            'seccion_etiqueta' => $seccionEtiqueta,
            'etiqueta_compacta' => $etiquetaCompacta,
            'etiqueta' => $etiqueta,
        ];
    }

    /**
     * Normaliza el valor del gabinete para ajustarse a `ubicaciones_archivo.gabinete` (VARCHAR 20).
     */
    private static function normalizarGabineteParaColumna(string $valor, array $sugerencia): string
    {
        $limpio = trim($valor);
        if ($limpio === '') {
            return $sugerencia['gabinete_codigo'];
        }

        $codigoPlan = trim((string) ($sugerencia['codigo_plan'] ?? ''));
        $nombreGabinete = trim((string) ($sugerencia['gabinete_nombre'] ?? ''));

        $variantesSugeridas = array_filter([
            $nombreGabinete,
            "Gabinete {$nombreGabinete}",
        ]);

        foreach ($variantesSugeridas as $variante) {
            if (mb_strtolower($limpio, 'UTF-8') === mb_strtolower($variante, 'UTF-8')) {
                return $sugerencia['gabinete_codigo'];
            }
        }

        if (mb_strlen($limpio, 'UTF-8') > 20 && $codigoPlan !== '' && str_contains($limpio, $codigoPlan)) {
            return $sugerencia['gabinete_codigo'];
        }

        return mb_substr($limpio, 0, 20, 'UTF-8');
    }

    /**
     * Registra o actualiza la ubicación física del expediente dentro de la transacción activa,
     * sin restringir por estado del expediente.
     *
     * @param  array<string, mixed>  $entrada
     * @return array{0: UbicacionArchivo, 1: bool, 2: array<string, mixed>, 3: array<string, mixed>}
     */
    public static function guardarUbicacion(Expediente $expediente, array $entrada = [], ?string $idUsuario = null): array
    {
        $expediente->loadMissing(['carrera', 'postulante', 'formulario']);
        $sugerencia = self::paraExpediente($expediente);

        $gabineteInput = trim((string) ($entrada['gabinete'] ?? ''));
        $cajonInput = trim((string) ($entrada['letra_seccion'] ?? $entrada['cajon'] ?? ''));
        $posicionInput = trim((string) ($entrada['gaveta'] ?? $entrada['posicion'] ?? ''));

        $gabinete = self::normalizarGabineteParaColumna($gabineteInput, $sugerencia);
        $cajon = $cajonInput !== '' ? $cajonInput : $sugerencia['letra_apellido'];
        $cajon = mb_substr($cajon, 0, 20, 'UTF-8');
        if (mb_strlen($cajon, 'UTF-8') === 1) {
            $cajon = mb_strtoupper($cajon, 'UTF-8');
        }

        $ubicacion = UbicacionArchivo::where('id_expediente', $expediente->id_expediente)
            ->lockForUpdate()
            ->first();
        $creada = $ubicacion === null;

        $posicion = $posicionInput !== '' ? mb_substr($posicionInput, 0, 20, 'UTF-8') : '';
        if ($posicion === '') {
            if (
                $ubicacion !== null
                && trim((string) $ubicacion->gabinete) === $gabinete
                && trim((string) $ubicacion->cajon) === $cajon
                && trim((string) $ubicacion->posicion) !== ''
            ) {
                $posicion = trim((string) $ubicacion->posicion);
            } else {
                DB::statement('SELECT pg_advisory_xact_lock(hashtext(?))', ["ubicacion_seq_{$gabinete}_{$cajon}"]);
                $ocupadas = UbicacionArchivo::where('gabinete', $gabinete)
                    ->where('cajon', $cajon)
                    ->where('id_expediente', '!=', $expediente->id_expediente)
                    ->lockForUpdate()
                    ->pluck('posicion')
                    ->map(fn ($v) => trim((string) $v))
                    ->all();

                $correlativo = 1;
                do {
                    $candidata = 'C-'.str_pad((string) $correlativo, 2, '0', STR_PAD_LEFT);
                    $correlativo++;
                } while (in_array($candidata, $ocupadas, true) && $correlativo <= 999);

                $posicion = $candidata;
            }
        }

        DB::statement('SELECT pg_advisory_xact_lock(hashtext(?))', ["ubicacion_{$gabinete}_{$cajon}_{$posicion}"]);

        $celdaOcupada = UbicacionArchivo::where('gabinete', $gabinete)
            ->where('cajon', $cajon)
            ->where('posicion', $posicion)
            ->where('id_expediente', '!=', $expediente->id_expediente)
            ->lockForUpdate()
            ->exists();

        if ($celdaOcupada) {
            throw new HttpResponseException(response()->json([
                'mensaje' => 'La ubicación física (Gabinete / Sección / Gaveta) ya está ocupada por otro expediente.',
            ], 422));
        }

        $datos = [
            'gabinete' => $gabinete,
            'cajon' => $cajon,
            'posicion' => $posicion,
            'updated_at' => now(),
        ];

        if ($creada) {
            $ubicacion = UbicacionArchivo::create(array_merge($datos, [
                'id_expediente' => $expediente->id_expediente,
                'estado' => 'EN_ARCHIVO',
            ]));
        } else {
            $ubicacion->update($datos);
        }

        $ubicacionDetalle = self::formatearUbicacion($ubicacion, $expediente);

        Auditoria::registrar(
            $creada ? 'registrar_ubicacion_expediente' : 'actualizar_ubicacion_expediente',
            'expedientes',
            $expediente->id_expediente,
            "Ubicación física {$ubicacionDetalle['etiqueta']} (Gaveta {$ubicacion->posicion}) ".($creada ? 'registrada' : 'actualizada').'.',
            $idUsuario
        );

        return [$ubicacion, $creada, $sugerencia, $ubicacionDetalle];
    }
}
