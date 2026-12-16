<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Gestion extends Model
{
    use HasUuids;

    protected $table = 'gestiones';

    protected $primaryKey = 'id_gestion';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'nombre',
        'tipo',
        'fecha_inicio',
        'fecha_fin',
        'activa',
        'es_vigente_manual',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'fecha_inicio' => 'date',
            'fecha_fin' => 'date',
            'activa' => 'boolean',
            'es_vigente_manual' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    public function scopeVigentes(Builder $query, ?Carbon $fecha = null): Builder
    {
        $dia = ($fecha ? $fecha->copy() : now())->toDateString();

        return $query->where(function (Builder $sub) use ($dia): void {
            $sub->where('es_vigente_manual', true)
                ->orWhere(function (Builder $rango) use ($dia): void {
                    $rango->whereNotNull('fecha_inicio')
                        ->whereNotNull('fecha_fin')
                        ->whereDate('fecha_inicio', '<=', $dia)
                        ->whereDate('fecha_fin', '>=', $dia);
                });
        });
    }

    public function expedientes(): HasMany
    {
        return $this->hasMany(Expediente::class, 'id_gestion', 'id_gestion');
    }
}
