<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class OrdenPago extends Model
{
    use HasUuids;

    protected $table = 'ordenes_pago';

    protected $primaryKey = 'id_orden_pago';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'id_expediente',
        'numero_orden',
        'monto_total',
        'estado',
        'motivo_anulacion',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'monto_total' => 'decimal:2',
            'created_at' => 'datetime',
        ];
    }

    public function expediente(): BelongsTo
    {
        return $this->belongsTo(Expediente::class, 'id_expediente', 'id_expediente');
    }

    public function recibo(): HasOne
    {
        return $this->hasOne(Recibo::class, 'id_orden_pago', 'id_orden_pago');
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleOrdenPago::class, 'id_orden_pago', 'id_orden_pago');
    }
}
