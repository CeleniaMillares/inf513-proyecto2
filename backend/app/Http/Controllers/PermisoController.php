<?php

namespace App\Http\Controllers;

use App\Models\Permiso;
use Illuminate\Http\JsonResponse;

class PermisoController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'permisos' => Permiso::orderBy('nombre')->get(['id_permiso', 'nombre', 'descripcion']),
        ]);
    }
}
