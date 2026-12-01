<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Laravel\Sanctum\HasApiTokens;

class Usuario extends Authenticatable
{
    use HasApiTokens, HasFactory, HasUuids, Notifiable;

    protected $table = 'usuarios';

    protected $primaryKey = 'id_usuario';

    public $incrementing = false;

    protected $keyType = 'string';

    public const CREATED_AT = 'created_at';

    public const UPDATED_AT = 'updated_at';

    protected $fillable = [
        'id_rol',
        'nombres',
        'apellidos',
        'ci',
        'email',
        'telefono',
        'password_hash',
        'foto_perfil',
        'activo',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected function casts(): array
    {
        return [
            'activo' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function getAuthPassword(): string
    {
        return $this->password_hash;
    }

    public function rol(): BelongsTo
    {
        return $this->belongsTo(Rol::class, 'id_rol', 'id_rol');
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Rol::class, 'usuario_rol', 'id_usuario', 'id_rol', 'id_usuario', 'id_rol')
            ->withPivot('id_usuario_rol', 'created_at');
    }

    public function preferencia(): HasOne
    {
        return $this->hasOne(PreferenciaUsuario::class, 'id_usuario', 'id_usuario');
    }

    public function todosLosRoles(): Collection
    {
        $this->loadMissing(['rol.permisos', 'roles.permisos']);

        $lista = collect();
        if ($this->rol) {
            $lista->push($this->rol);
        }

        return $lista->concat($this->roles)
            ->filter()
            ->unique('id_rol')
            ->values();
    }

    public function permisos(): Collection
    {
        return $this->todosLosRoles()
            ->pluck('permisos')
            ->flatten()
            ->filter()
            ->unique('id_permiso')
            ->values();
    }

    public function nombresPermisos(): array
    {
        return $this->permisos()
            ->pluck('nombre')
            ->filter()
            ->map(fn ($nombre) => (string) $nombre)
            ->unique()
            ->values()
            ->all();
    }

    public function tienePermiso(string|array $permisos): bool
    {
        $requeridos = collect(is_array($permisos) ? $permisos : [$permisos])
            ->flatMap(fn ($permiso) => explode(',', (string) $permiso))
            ->map(fn ($permiso) => mb_strtolower(trim($permiso)))
            ->filter()
            ->values();

        if ($requeridos->isEmpty()) {
            return false;
        }

        $disponibles = collect($this->nombresPermisos())
            ->map(fn ($nombre) => mb_strtolower(trim($nombre)))
            ->unique()
            ->values();

        return $requeridos->intersect($disponibles)->isNotEmpty();
    }
}
