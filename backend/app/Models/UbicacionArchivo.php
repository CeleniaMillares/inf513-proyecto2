<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class UbicacionArchivo extends Model
{
    use HasUuids;

    protected $table = 'ubicaciones_archivo';

    protected $primaryKey = 'id_ubicacion';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'id_expediente',
        'gabinete',
        'cajon',
        'posicion',
        'estado',
        'updated_at',
    ];

    protected function casts(): array
    {
        return ['updated_at' => 'datetime'];
    }

    public function expediente(): BelongsTo
    {
        return $this->belongsTo(Expediente::class, 'id_expediente', 'id_expediente');
    }

    public function prestamos(): HasMany
    {
        return $this->hasMany(PrestamoExpediente::class, 'id_expediente', 'id_expediente');
    }
}
