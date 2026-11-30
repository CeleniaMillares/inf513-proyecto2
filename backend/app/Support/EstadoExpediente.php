<?php

namespace App\Support;

class EstadoExpediente
{
    private const ETIQUETAS = [
        'PRE_REGISTRADO' => 'En revisión',
        'OBSERVADO' => 'Observado',
        'APROBADO' => 'Documentos Aprobados',
        'LISTO_REGISTRO' => 'Listo para Registro',
    ];

    public static function etiqueta(?string $estado): string
    {
        if ($estado === null) {
            return 'Estado desconocido';
        }

        return self::ETIQUETAS[$estado] ?? str_replace('_', ' ', $estado);
    }

    public static function mapa(): array
    {
        return self::ETIQUETAS;
    }
}
