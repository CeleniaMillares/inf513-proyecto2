<?php

namespace App\Models;

use App\Events\ExpedienteEstadoCambiado;
use App\Support\RequisitosSnapshot;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Http\Exceptions\HttpResponseException;

class Expediente extends Model
{
    use HasUuids;

    protected $table = 'expedientes';

    protected $primaryKey = 'id_expediente';

    public $incrementing = false;

    protected $keyType = 'string';

    public $timestamps = false;

    protected $fillable = [
        'id_postulante', 'id_carrera', 'id_gestion',
        'requisitos_snapshot', 'codigo_expediente', 'codigo_preregistro', 'origen',
        'estado', 'fecha_registro', 'id_usuario_cierre', 'fecha_cierre',
    ];

    protected function casts(): array
    {
        return [
            'requisitos_snapshot' => 'array',
            'fecha_registro' => 'datetime',
            'fecha_cierre' => 'datetime',
        ];
    }

    public function postulante(): BelongsTo
    {
        return $this->belongsTo(Postulante::class, 'id_postulante', 'id_postulante');
    }

    public function carrera(): BelongsTo
    {
        return $this->belongsTo(Carrera::class, 'id_carrera', 'id_carrera');
    }

    public function gestion(): BelongsTo
    {
        return $this->belongsTo(Gestion::class, 'id_gestion', 'id_gestion');
    }

    public function formulario(): HasOne
    {
        return $this->hasOne(Formulario::class, 'id_expediente', 'id_expediente');
    }

    public function documentos(): HasMany
    {
        return $this->hasMany(DocumentoRecibido::class, 'id_expediente', 'id_expediente')
            ->orderBy('es_adicional')
            ->orderBy('created_at')
            ->orderBy('id_documento');
    }

    public function ordenesPago(): HasMany
    {
        return $this->hasMany(OrdenPago::class, 'id_expediente', 'id_expediente');
    }

    public function alertas(): HasMany
    {
        return $this->hasMany(Alerta::class, 'id_expediente', 'id_expediente');
    }

    public function ubicacion(): HasOne
    {
        return $this->hasOne(UbicacionArchivo::class, 'id_expediente', 'id_expediente');
    }

    public function prestamos(): HasMany
    {
        return $this->hasMany(PrestamoExpediente::class, 'id_expediente', 'id_expediente');
    }

    public function estaCerrado(): bool
    {
        return $this->estado === 'LISTO_REGISTRO';
    }

    public function verificarNoCerrado(): void
    {
        if ($this->estaCerrado()) {
            throw new HttpResponseException(response()->json([
                'mensaje' => 'El expediente se encuentra cerrado (Listo para Registro Institucional) y no admite modificaciones.',
            ], 423));
        }
    }

    public function recalcularEstadoSegunCotejo(
        ?string $idUsuario = null,
        ?string $ip = null,
        bool $permitirDesdeCerrado = false,
        bool $emitirEvento = true
    ): void {
        if (! $permitirDesdeCerrado && $this->estaCerrado()) {
            return;
        }

        $hayDocObservado = $this->documentos()->where('estado', 'OBSERVADO')->exists();
        $hayFormObservado = Formulario::where('id_expediente', $this->id_expediente)
            ->where('estado', 'OBSERVADO')
            ->exists();

        if ($hayDocObservado || $hayFormObservado) {
            $nuevoEstado = 'OBSERVADO';
        } else {
            $requisitosObligatorios = RequisitosSnapshot::requisitos($this)
                ->filter(fn ($req) => ($req['obligatorio'] ?? false) && ($req['activo'] ?? true));

            $docsPorRequisito = $this->documentos()->get()->keyBy('id_requisito');
            $todosObligatoriosValidados = $requisitosObligatorios->isNotEmpty()
                ? $requisitosObligatorios->every(
                    fn ($req) => $docsPorRequisito->get($req['id_requisito'])?->estado === 'VALIDADO'
                )
                : $this->documentos()->where('estado', 'VALIDADO')->exists();

            $formularioAprobado = Formulario::where('id_expediente', $this->id_expediente)
                ->where('estado', 'APROBADO')
                ->exists();

            $nuevoEstado = ($todosObligatoriosValidados && $formularioAprobado)
                ? 'APROBADO'
                : 'PRE_REGISTRADO';
        }

        if ($this->estado !== $nuevoEstado) {
            $estadoAnterior = $this->estado;
            $this->update(['estado' => $nuevoEstado]);

            if ($emitirEvento) {
                event(new ExpedienteEstadoCambiado(
                    $this,
                    $estadoAnterior,
                    $nuevoEstado,
                    $idUsuario,
                    $ip,
                    "Estado del expediente recalculado de {$estadoAnterior} a {$nuevoEstado} tras revisión de documentos."
                ));
            }
        }
    }
}
