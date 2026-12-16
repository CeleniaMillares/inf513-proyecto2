<?php

namespace App\Http\Controllers;

use App\Models\Rol;
use Illuminate\Http\JsonResponse;

class RolController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'roles' => Rol::with('permisos')->withCount('usuarios')->orderBy('nombre')->get(),
        ]);
    }
}
