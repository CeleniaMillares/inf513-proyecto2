<?php

namespace App\Http\Controllers;

use App\Models\Visita;
use Illuminate\Http\JsonResponse;

class VisitaController extends Controller
{
    public function total(): JsonResponse
    {
        return response()->json(['total' => Visita::count()]);
    }
}
