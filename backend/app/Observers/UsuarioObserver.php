<?php

namespace App\Observers;

use App\Models\PreferenciaUsuario;
use App\Models\Usuario;

class UsuarioObserver
{
    public function created(Usuario $usuario): void
    {
        PreferenciaUsuario::firstOrCreate(
            ['id_usuario' => $usuario->id_usuario],
            [
                'tema' => 'Institucional',
                'modo' => 'DIA',
                'tamano_fuente' => 'MEDIO',
                'alto_contraste' => false,
                'updated_at' => now(),
            ]
        );
    }
}
