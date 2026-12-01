<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Requisito extends Model
{
    use HasUuids;

    protected $table = 'requisitos';

    protected $primaryKey = 'id_requisito';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['nombre', 'descripcion', 'obligatorio', 'activo', 'created_at'];

    protected function casts(): array
    {
        return ['obligatorio' => 'boolean', 'activo' => 'boolean', 'created_at' => 'datetime'];
    }

    public function carreras(): BelongsToMany
    {
        return $this->belongsToMany(
            Carrera::class,
            'carrera_requisito',
            'requisito_id',
            'carrera_id',
            'id_requisito',
            'id_carrera'
        )
            ->withPivot('id', 'obligatorio', 'orden')
            ->withTimestamps();
    }

    public function tiposTramite(): BelongsToMany
    {
        return $this->belongsToMany(TipoTramite::class, 'tramite_requisito', 'id_requisito', 'id_tipo_tramite', 'id_requisito', 'id_tipo_tramite')
            ->withPivot('id_tramite_requisito');
    }
}
