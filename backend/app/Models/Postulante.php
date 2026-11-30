<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Postulante extends Model
{
    use HasUuids;

    protected $table = 'postulantes';

    protected $primaryKey = 'id_postulante';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['ci', 'nombres', 'apellidos', 'email', 'telefono', 'colegio_procedencia', 'created_at'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }

    public function expedientes(): HasMany
    {
        return $this->hasMany(Expediente::class, 'id_postulante', 'id_postulante');
    }
}
