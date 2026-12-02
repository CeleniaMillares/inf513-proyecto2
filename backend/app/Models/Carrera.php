<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Carrera extends Model
{
    use HasUuids;

    protected $table = 'carreras';

    protected $primaryKey = 'id_carrera';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['nombre', 'codigo', 'plan', 'tipo', 'descripcion', 'activo', 'created_at'];

    protected function casts(): array
    {
        return ['activo' => 'boolean', 'created_at' => 'datetime'];
    }

    public function requisitos(): BelongsToMany
    {
        return $this->belongsToMany(
            Requisito::class,
            'carrera_requisito',
            'carrera_id',
            'requisito_id',
            'id_carrera',
            'id_requisito'
        )
            ->withPivot('id', 'obligatorio', 'orden')
            ->withTimestamps()
            ->orderBy('carrera_requisito.orden')
            ->orderBy('requisitos.nombre');
    }

    public function expedientes(): HasMany
    {
        return $this->hasMany(Expediente::class, 'id_carrera', 'id_carrera');
    }
}
