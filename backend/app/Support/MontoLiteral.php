<?php

namespace App\Support;

class MontoLiteral
{
    private const UNIDADES = [
        0 => '',
        1 => 'UN',
        2 => 'DOS',
        3 => 'TRES',
        4 => 'CUATRO',
        5 => 'CINCO',
        6 => 'SEIS',
        7 => 'SIETE',
        8 => 'OCHO',
        9 => 'NUEVE',
    ];

    private const ESPECIALES = [
        10 => 'DIEZ',
        11 => 'ONCE',
        12 => 'DOCE',
        13 => 'TRECE',
        14 => 'CATORCE',
        15 => 'QUINCE',
        16 => 'DIECISÉIS',
        17 => 'DIECISIETE',
        18 => 'DIECIOCHO',
        19 => 'DIECINUEVE',
        20 => 'VEINTE',
        21 => 'VEINTIÚN',
        22 => 'VEINTIDÓS',
        23 => 'VEINTITRÉS',
        24 => 'VEINTICUATRO',
        25 => 'VEINTICINCO',
        26 => 'VEINTISÉIS',
        27 => 'VEINTISIETE',
        28 => 'VEINTIOCHO',
        29 => 'VEINTINUEVE',
    ];

    private const DECENAS = [
        3 => 'TREINTA',
        4 => 'CUARENTA',
        5 => 'CINCUENTA',
        6 => 'SESENTA',
        7 => 'SETENTA',
        8 => 'OCHENTA',
        9 => 'NOVENTA',
    ];

    private const CENTENAS = [
        1 => 'CIENTO',
        2 => 'DOSCIENTOS',
        3 => 'TRESCIENTOS',
        4 => 'CUATROCIENTOS',
        5 => 'QUINIENTOS',
        6 => 'SEISCIENTOS',
        7 => 'SETECIENTOS',
        8 => 'OCHOCIENTOS',
        9 => 'NOVECIENTOS',
    ];

    /**
     * Convierte un monto numérico a su representación literal en bolivianos.
     */
    public static function aLetras(float|int|string $monto): string
    {
        $valor = round(max(0.0, (float) $monto), 2);
        $entero = (int) floor($valor + 1e-9);
        $centavos = (int) round(($valor - $entero) * 100);

        if ($centavos >= 100) {
            $entero++;
            $centavos = 0;
        }

        $letras = $entero === 0 ? 'CERO' : self::convertirEntero($entero);
        $centavosTexto = str_pad((string) $centavos, 2, '0', STR_PAD_LEFT);

        return trim("{$letras} {$centavosTexto}/100 BOLIVIANOS");
    }

    private static function convertirEntero(int $numero): string
    {
        if ($numero === 0) {
            return '';
        }

        $partes = [];

        $millones = intdiv($numero, 1_000_000);
        $resto = $numero % 1_000_000;

        if ($millones > 0) {
            $partes[] = $millones === 1
                ? 'UN MILLÓN'
                : self::convertirEntero($millones).' MILLONES';
        }

        $miles = intdiv($resto, 1000);
        $unidades = $resto % 1000;

        if ($miles > 0) {
            $partes[] = $miles === 1
                ? 'MIL'
                : self::convertirMenorAMil($miles).' MIL';
        }

        if ($unidades > 0) {
            $partes[] = self::convertirMenorAMil($unidades);
        }

        return implode(' ', $partes);
    }

    private static function convertirMenorAMil(int $numero): string
    {
        if ($numero === 0) {
            return '';
        }

        if ($numero === 100) {
            return 'CIEN';
        }

        $partes = [];
        $centena = intdiv($numero, 100);
        $resto = $numero % 100;

        if ($centena > 0) {
            $partes[] = self::CENTENAS[$centena];
        }

        if ($resto > 0) {
            if ($resto <= 9) {
                $partes[] = self::UNIDADES[$resto];
            } elseif ($resto <= 29) {
                $partes[] = self::ESPECIALES[$resto];
            } else {
                $decena = intdiv($resto, 10);
                $unidad = $resto % 10;
                $textoDecena = self::DECENAS[$decena];
                $partes[] = $unidad > 0
                    ? $textoDecena.' Y '.self::UNIDADES[$unidad]
                    : $textoDecena;
            }
        }

        return implode(' ', $partes);
    }
}
