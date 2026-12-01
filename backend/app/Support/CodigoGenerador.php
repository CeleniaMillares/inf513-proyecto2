<?php

namespace App\Support;

use App\Models\Expediente;
use Illuminate\Support\Facades\DB;

class CodigoGenerador
{
    /**
     * Genera de forma atómica el siguiente código correlativo anual (PRE-AAAA-XXX o EXP-AAAA-XXX).
     * Debe invocarse dentro de una transacción activa (DB::transaction).
     */
    public static function siguiente(string $prefijo, ?string $anio = null): string
    {
        $prefijo = strtoupper(trim($prefijo));
        $anio = $anio ?? now()->format('Y');
        $columna = $prefijo === 'PRE' ? 'codigo_preregistro' : 'codigo_expediente';

        DB::statement('SELECT pg_advisory_xact_lock(hashtext(?))', ["codigo_expediente_{$anio}"]);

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

        return sprintf('%s-%s-%03d', $prefijo, $anio, $maximo + 1);
    }
}
