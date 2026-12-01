<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recibos', function (Blueprint $table) {
            $table->uuid('id_recibo')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_orden_pago')->unique();
            $table->string('numero_recibo', 30)->unique();
            $table->date('fecha_recibo');
            $table->decimal('monto', 10, 2);
            $table->string('estado', 20)->default('PENDIENTE');
            $table->string('motivo_observacion', 500)->nullable();
            $table->uuid('id_usuario_registra')->nullable();
            $table->uuid('id_usuario_valida')->nullable();
            $table->timestamp('fecha_validacion')->nullable();

            $table->foreign('id_orden_pago')->references('id_orden_pago')->on('ordenes_pago')->onDelete('restrict');
            $table->foreign('id_usuario_registra')->references('id_usuario')->on('usuarios')->onDelete('set null');
            $table->foreign('id_usuario_valida')->references('id_usuario')->on('usuarios')->onDelete('set null');
        });

        DB::statement("ALTER TABLE recibos ADD CONSTRAINT recibos_estado_check CHECK (estado IN ('PENDIENTE', 'VALIDADO', 'OBSERVADO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('recibos');
    }
};
