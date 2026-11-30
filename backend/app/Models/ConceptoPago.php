<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ConceptoPago extends Model
{
    use HasUuids;

    protected $table = 'conceptos_pago';

    protected $primaryKey = 'id_concepto';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['nombre', 'monto', 'activo'];

    protected function casts(): array
    {
        return [
            'monto' => 'decimal:2',
            'activo' => 'boolean',
        ];
    }

    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleOrdenPago::class, 'id_concepto', 'id_concepto');
    }
}
