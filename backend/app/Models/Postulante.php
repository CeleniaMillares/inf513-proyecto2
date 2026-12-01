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

    protected $fillable = [
        'ci',
        'nombres',
        'apellidos',
        'apellido_paterno',
        'apellido_materno',
        'email',
        'telefono',
        'colegio_procedencia',
        'tipo_documento',
        'expedicion_ci',
        'pais_emision',
        'codigo_pais',
        'pais_nacimiento',
        'fecha_nacimiento',
        'sexo',
        'estado_civil',
        'nacionalidad',
        'dpto_nacimiento',
        'cod_dpto_nacimiento',
        'provincia_nacimiento',
        'cod_prov_nacimiento',
        'grupo_sanguineo',
        'factor_sanguineo',
        'zona',
        'avenida',
        'barrio',
        'calle',
        'numero_domicilio',
        'direccion_actual',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'fecha_nacimiento' => 'date',
            'created_at' => 'datetime',
        ];
    }

    public function setApellidoPaternoAttribute(?string $valor): void
    {
        $this->attributes['apellido_paterno'] = $valor;
        $this->sincronizarApellidos();
    }

    public function setApellidoMaternoAttribute(?string $valor): void
    {
        $this->attributes['apellido_materno'] = $valor;
        $this->sincronizarApellidos();
    }

    public function setZonaAttribute(?string $valor): void
    {
        $this->attributes['zona'] = $valor;
        $this->sincronizarDireccion();
    }

    public function setAvenidaAttribute(?string $valor): void
    {
        $this->attributes['avenida'] = $valor;
        $this->sincronizarDireccion();
    }

    public function setBarrioAttribute(?string $valor): void
    {
        $this->attributes['barrio'] = $valor;
        $this->sincronizarDireccion();
    }

    public function setCalleAttribute(?string $valor): void
    {
        $this->attributes['calle'] = $valor;
        $this->sincronizarDireccion();
    }

    public function setNumeroDomicilioAttribute(?string $valor): void
    {
        $this->attributes['numero_domicilio'] = $valor;
        $this->sincronizarDireccion();
    }

    private function sincronizarApellidos(): void
    {
        $paterno = trim((string) ($this->attributes['apellido_paterno'] ?? ''));
        $materno = trim((string) ($this->attributes['apellido_materno'] ?? ''));
        $this->attributes['apellidos'] = trim($paterno.' '.$materno);
    }

    private function sincronizarDireccion(): void
    {
        $partes = array_filter([
            $this->attributes['zona'] ?? null,
            $this->attributes['avenida'] ?? null,
            $this->attributes['barrio'] ?? null,
            $this->attributes['calle'] ?? null,
            $this->attributes['numero_domicilio'] ?? null,
        ], fn ($parte) => is_string($parte) && trim($parte) !== '');

        $this->attributes['direccion_actual'] = $partes ? implode(', ', $partes) : null;
    }

    public function expedientes(): HasMany
    {
        return $this->hasMany(Expediente::class, 'id_postulante', 'id_postulante');
    }
}
