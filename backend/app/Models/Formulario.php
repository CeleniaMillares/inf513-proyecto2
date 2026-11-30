<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Formulario extends Model
{
    use HasUuids;

    protected $table = 'formularios';

    protected $primaryKey = 'id_formulario';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['id_expediente', 'datos_json', 'estado', 'observacion', 'created_at'];

    protected function casts(): array
    {
        return ['datos_json' => 'array', 'created_at' => 'datetime'];
    }

    public function expediente(): BelongsTo
    {
        return $this->belongsTo(Expediente::class, 'id_expediente', 'id_expediente');
    }
}
