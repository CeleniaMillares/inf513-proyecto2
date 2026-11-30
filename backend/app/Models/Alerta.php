<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Alerta extends Model
{
    use HasUuids;

    protected $table = 'alertas';

    protected $primaryKey = 'id_alerta';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['id_expediente', 'tipo', 'mensaje', 'resuelta', 'created_at'];

    protected function casts(): array
    {
        return ['resuelta' => 'boolean', 'created_at' => 'datetime'];
    }

    public function expediente(): BelongsTo
    {
        return $this->belongsTo(Expediente::class, 'id_expediente', 'id_expediente');
    }
}
