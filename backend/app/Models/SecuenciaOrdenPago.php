<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class SecuenciaOrdenPago extends Model
{
    use HasUuids;

    protected $table = 'secuencias_ordenes_pago';

    protected $primaryKey = 'id_secuencia';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'anio',
        'ultimo_numero',
    ];

    protected function casts(): array
    {
        return [
            'ultimo_numero' => 'integer',
            'created_at' => 'datetime',
        ];
    }
}
