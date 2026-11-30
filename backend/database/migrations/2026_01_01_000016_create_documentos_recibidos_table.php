<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documentos_recibidos', function (Blueprint $table) {
            $table->uuid('id_documento')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_expediente');
            $table->uuid('id_requisito')->nullable();
            $table->string('nombre_requisito_snapshot', 150)->nullable();
            $table->boolean('obligatorio_snapshot')->nullable();
            $table->string('archivo_digital', 255)->nullable();
            $table->boolean('recibido_fisico')->default(false);
            $table->boolean('es_adicional')->default(false);
            $table->string('estado', 20)->default('PENDIENTE');
            $table->text('observacion')->nullable();
            $table->uuid('id_usuario_valida')->nullable();
            $table->timestamp('fecha_validacion')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('id_expediente')->references('id_expediente')->on('expedientes')->onDelete('cascade');
            $table->foreign('id_requisito')->references('id_requisito')->on('requisitos')->onDelete('restrict');
            $table->foreign('id_usuario_valida')->references('id_usuario')->on('usuarios')->onDelete('set null');
        });

        DB::statement("ALTER TABLE documentos_recibidos ADD CONSTRAINT documentos_recibidos_estado_check CHECK (estado IN ('PENDIENTE', 'RECIBIDO', 'VALIDADO', 'OBSERVADO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('documentos_recibidos');
    }
};
