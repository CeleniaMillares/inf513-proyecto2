<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

class CupoAgotadoException extends Exception
{
    public function render(): JsonResponse
    {
        return response()->json([
            'mensaje' => 'No se puede generar el expediente. La carrera ha alcanzado su cupo máximo para esta gestión.',
        ], 400);
    }
}
