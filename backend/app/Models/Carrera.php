<?php

namespace App\Models;

use App\Exceptions\CupoAgotadoException;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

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

    public function gestiones(): BelongsToMany
    {
        return $this->belongsToMany(Gestion::class, 'carrera_gestion', 'id_carrera', 'id_gestion', 'id_carrera', 'id_gestion')
            ->withPivot('id_carrera_gestion', 'activa', 'cupo_maximo');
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

    public function cuposPara(Gestion $gestion): array
    {
        $pivot = DB::table('carrera_gestion')
            ->where('id_carrera', $this->id_carrera)
            ->where('id_gestion', $gestion->id_gestion)
            ->first();

        $cupoMaximo = $pivot && $pivot->cupo_maximo !== null ? (int) $pivot->cupo_maximo : null;
        $ocupados = $this->expedientes()
            ->where('id_gestion', $gestion->id_gestion)
            ->count();

        return [
            'cupo_maximo' => $cupoMaximo,
            'cupos_ocupados' => $ocupados,
            'cupos_disponibles' => $cupoMaximo === null ? null : max(0, $cupoMaximo - $ocupados),
        ];
    }

    public static function validarCupo(string $idCarrera, string $idGestion): void
    {
        $pivot = DB::table('carrera_gestion')
            ->where('id_carrera', $idCarrera)
            ->where('id_gestion', $idGestion)
            ->lockForUpdate()
            ->first();

        if (! $pivot || $pivot->cupo_maximo === null) {
            return;
        }

        $ocupados = Expediente::where('id_carrera', $idCarrera)
            ->where('id_gestion', $idGestion)
            ->count();

        if ($ocupados >= (int) $pivot->cupo_maximo) {
            throw new CupoAgotadoException;
        }
    }
}
