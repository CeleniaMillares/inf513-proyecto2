<?php

namespace App\Support;

use App\Models\Expediente;
use App\Models\Gestion;
use Illuminate\Support\Facades\DB;

class CodigoGenerador
{
    public static function anioDesdeGestion(?Gestion $gestion = null): string
    {
        $nombre = trim((string) ($gestion?->nombre ?? ''));
        if ($nombre !== '' && preg_match('/(\d{4})/', $nombre, $coincidencia) === 1) {
            return $coincidencia[1];
        }

        return now()->format('Y');
    }

    public static function siguienteParaGestion(string $prefijo, ?Gestion $gestion = null): string
    {
        return self::siguiente($prefijo, self::anioDesdeGestion($gestion));
    }

    /**
     * Genera de forma atómica el siguiente código correlativo anual (PRE-AAAA-XXXX o EXP-AAAA-XXXX).
     * Debe invocarse dentro de una transacción activa (DB::transaction).
     */
    public static function siguiente(string $prefijo, ?string $anio = null): string
    {
        $prefijo = strtoupper(trim($prefijo));
        $anioTexto = trim((string) ($anio ?? ''));
        if ($anioTexto !== '' && preg_match('/(\d{4})/', $anioTexto, $coincidencia) === 1) {
            $anio = $coincidencia[1];
        } else {
            $anio = now()->format('Y');
        }

        $columna = $prefijo === 'PRE' ? 'codigo_preregistro' : 'codigo_expediente';
        $claveSecuencia = "{$prefijo}-{$anio}";

        DB::statement('SELECT pg_advisory_xact_lock(hashtext(?))', [$claveSecuencia]);

        $patron = "{$prefijo}-{$anio}-%";
        $codigos = Expediente::query()
            ->where($columna, 'like', $patron)
            ->pluck($columna);

        $maximo = 0;
        $regex = '/^'.preg_quote($prefijo, '/').'-'.preg_quote($anio, '/').'-(\d+)$/';

        foreach ($codigos as $codigo) {
            if (preg_match($regex, (string) $codigo, $coincidencias) === 1) {
                $numero = (int) $coincidencias[1];
                if ($numero > $maximo) {
                    $maximo = $numero;
                }
            }
        }

        return $prefijo.'-'.$anio.'-'.str_pad((string) ($maximo + 1), 4, '0', STR_PAD_LEFT);
    }
}
