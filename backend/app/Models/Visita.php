<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Visita extends Model
{
    use HasUuids;

    protected $table = 'visitas';

    protected $primaryKey = 'id_visita';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = ['pagina', 'ip', 'fecha', 'created_at'];

    protected function casts(): array
    {
        return [
            'fecha' => 'date',
            'created_at' => 'datetime',
        ];
    }
}
