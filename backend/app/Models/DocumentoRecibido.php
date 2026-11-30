<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DocumentoRecibido extends Model
{
    use HasUuids;

    protected $table = 'documentos_recibidos';

    protected $primaryKey = 'id_documento';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'id_expediente', 'id_requisito', 'nombre_requisito_snapshot', 'obligatorio_snapshot',
        'archivo_digital', 'recibido_fisico', 'estado', 'observacion', 'id_usuario_valida',
        'fecha_validacion', 'es_adicional', 'created_at',
    ];

    protected $appends = ['nombre_requisito_historico', 'obligatorio_requisito_historico'];

    protected function casts(): array
    {
        return [
            'obligatorio_snapshot' => 'boolean',
            'recibido_fisico' => 'boolean',
            'es_adicional' => 'boolean',
            'fecha_validacion' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function getNombreRequisitoHistoricoAttribute(): string
    {
        return $this->nombre_requisito_snapshot ?: ($this->requisito?->nombre ?? 'Documento');
    }

    public function getObligatorioRequisitoHistoricoAttribute(): bool
    {
        return $this->obligatorio_snapshot ?? (bool) ($this->requisito?->obligatorio ?? false);
    }

    public function expediente(): BelongsTo
    {
        return $this->belongsTo(Expediente::class, 'id_expediente', 'id_expediente');
    }

    public function requisito(): BelongsTo
    {
        return $this->belongsTo(Requisito::class, 'id_requisito', 'id_requisito');
    }

    public function validador(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'id_usuario_valida', 'id_usuario');
    }
}
