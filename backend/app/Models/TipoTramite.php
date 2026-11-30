<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TipoTramite extends Model
{
    use HasUuids;

    protected $table = 'tipos_tramite';

    protected $primaryKey = 'id_tipo_tramite';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['nombre', 'descripcion', 'activo', 'created_at'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'created_at' => 'datetime'];
    }

    public function requisitos(): BelongsToMany
    {
        return $this->belongsToMany(Requisito::class, 'tramite_requisito', 'id_tipo_tramite', 'id_requisito', 'id_tipo_tramite', 'id_requisito')
            ->withPivot('id_tramite_requisito');
    }

    public function expedientes(): HasMany
    {
        return $this->hasMany(Expediente::class, 'id_tipo_tramite', 'id_tipo_tramite');
    }
}
