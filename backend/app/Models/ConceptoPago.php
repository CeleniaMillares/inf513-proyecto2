<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class ConceptoPago extends Model
{
    use HasUuids;

    protected $table = 'conceptos_pago';

    protected $primaryKey = 'id_concepto';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['nombre', 'monto', 'etapa', 'modalidad', 'orden', 'activo'];

    protected function casts(): array
    {
        return [
            'monto' => 'decimal:2',
            'etapa' => 'integer',
            'orden' => 'integer',
            'activo' => 'boolean',
        ];
    }

    public function ordenesPago(): BelongsToMany
    {
        return $this->belongsToMany(
            OrdenPago::class,
            'detalle_orden_pago',
            'id_concepto',
            'id_orden_pago',
            'id_concepto',
            'id_orden_pago'
        )->withPivot(['monto']);
    }
}
