<?php

namespace App\Support;

use Illuminate\Validation\Rule;

class FichaUagrmEnums
{
    public const FORMA_INGRESO = [
        'CUP_PSA',
        'BACHILLER_DESTACADO',
        'BACHILLER_PROVINCIA',
        'CONVENIO',
        'DISCAPACIDAD',
        'PUEBLOS_ORIGINARIOS',
        'RESOLUCION',
        'EXENCION',
        'OTRAS',
    ];

    public const TIENE_SEGURO = ['SI', 'NO'];

    public const TIPO_DOCUMENTO = ['NACIONAL', 'EXTRANJERO'];

    public const SEXO = ['MASCULINO', 'FEMENINO'];

    public const ESTADO_CIVIL = ['SOLTERO', 'CASADO', 'VIUDO', 'DIVORCIADO'];

    public const GRUPO_SANGUINEO = ['A', 'B', 'O', 'AB'];

    public const FACTOR_SANGUINEO = ['POS', 'NEG'];

    public const TIPO_UNIDAD_EDUCATIVA = ['PARTICULAR', 'FISCAL', 'CONVENIO', 'CEMA', 'COL_ED_ALT'];

    public const TURNO_UNIDAD_EDUCATIVA = ['MANANA', 'TARDE', 'NOCHE', 'INTERNADO'];

    public static function validationRules(string $root = 'datos_formulario'): array
    {
        $campos = [
            'forma_ingreso' => self::FORMA_INGRESO,
            'seguro_salud.tiene_seguro' => self::TIENE_SEGURO,
            'documento_identidad.tipo_documento' => self::TIPO_DOCUMENTO,
            'documento_identidad.sexo' => self::SEXO,
            'documento_identidad.estado_civil' => self::ESTADO_CIVIL,
            'documento_identidad.grupo_sanguineo' => self::GRUPO_SANGUINEO,
            'documento_identidad.factor_sanguineo' => self::FACTOR_SANGUINEO,
            'unidad_educativa.tipo_unidad_educativa' => self::TIPO_UNIDAD_EDUCATIVA,
            'unidad_educativa.turno_unidad_educativa' => self::TURNO_UNIDAD_EDUCATIVA,
        ];

        $rules = [];
        foreach ($campos as $campo => $valores) {
            $rules["{$root}.{$campo}"] = ['nullable', Rule::in($valores)];
        }

        return $rules;
    }
}
