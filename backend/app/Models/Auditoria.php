<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Auditoria extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'auditoria';

    protected $primaryKey = 'id_auditoria';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'id_usuario',
        'accion',
        'recurso',
        'resultado',
        'ip',
        'user_agent',
        'detalle',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'id_usuario', 'id_usuario');
    }

    public static function registrar(
        string $accion,
        string $recurso,
        string $identificador,
        string $detalle,
        ?string $idUsuario = null,
        string $resultado = 'EXITO'
    ): void {
        self::create([
            'id_usuario' => $idUsuario,
            'accion' => $accion,
            'recurso' => $recurso.'/'.$identificador,
            'resultado' => $resultado,
            'ip' => request()->ip() ?? '0.0.0.0',
            'user_agent' => request()->userAgent(),
            'detalle' => $detalle,
            'created_at' => now(),
        ]);
    }
}
