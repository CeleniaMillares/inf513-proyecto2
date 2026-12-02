<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'sistema' => 'Sistema de Admisión y Registro FICH - UAGRM',
        'estado' => 'activo',
    ]);
});
