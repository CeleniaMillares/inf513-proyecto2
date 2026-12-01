<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Gestion extends Model
{
    use HasUuids;

    protected $table = 'gestiones';

    protected $primaryKey = 'id_gestion';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['nombre', 'tipo', 'fecha_inicio', 'fecha_fin', 'activa', 'created_at'];

    protected function casts(): array
    {
        return [
            'fecha_inicio' => 'date',
            'fecha_fin' => 'date',
            'activa' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    public function carreras(): BelongsToMany
    {
        return $this->belongsToMany(Carrera::class, 'carrera_gestion', 'id_gestion', 'id_carrera', 'id_gestion', 'id_carrera')
            ->withPivot('id_carrera_gestion', 'activa', 'cupo_maximo');
    }

    public function expedientes(): HasMany
    {
        return $this->hasMany(Expediente::class, 'id_gestion', 'id_gestion');
    }
}
