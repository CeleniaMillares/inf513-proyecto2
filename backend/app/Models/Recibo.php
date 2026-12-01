<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Recibo extends Model
{
    use HasUuids;

    protected $table = 'recibos';

    protected $primaryKey = 'id_recibo';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'id_orden_pago',
        'numero_recibo',
        'fecha_recibo',
        'monto',
        'estado',
        'motivo_observacion',
        'id_usuario_registra',
        'id_usuario_valida',
        'fecha_validacion',
    ];

    protected function casts(): array
    {
        return [
            'fecha_recibo' => 'date',
            'monto' => 'decimal:2',
            'fecha_validacion' => 'datetime',
        ];
    }

    public function ordenPago(): BelongsTo
    {
        return $this->belongsTo(OrdenPago::class, 'id_orden_pago', 'id_orden_pago');
    }

    public function usuarioRegistra(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_registra', 'id_usuario');
    }

    public function validador(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_valida', 'id_usuario');
    }
}
