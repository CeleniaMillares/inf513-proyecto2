<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PreferenciaUsuario extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'preferencias_usuario';

    protected $primaryKey = 'id_preferencia';

    public $incrementing = false;

    protected $keyType = 'string';

    public const CREATED_AT = null;

    public const UPDATED_AT = 'updated_at';

    protected $fillable = [
        'id_usuario',
        'tema',
        'modo',
        'tamano_fuente',
        'alto_contraste',
        'updated_at',
    ];

    protected function casts(): array
    {
        return [
            'alto_contraste' => 'boolean',
            'updated_at' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'id_usuario', 'id_usuario');
    }
}
