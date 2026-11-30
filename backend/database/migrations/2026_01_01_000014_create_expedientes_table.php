<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expedientes', function (Blueprint $table) {
            $table->uuid('id_expediente')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_postulante');
            $table->uuid('id_carrera');
            $table->uuid('id_gestion');
            $table->uuid('id_tipo_tramite');
            $table->json('requisitos_snapshot')->nullable();
            $table->string('codigo_expediente', 30)->unique();
            $table->string('codigo_preregistro', 30)->unique()->nullable();
            $table->string('origen', 15);
            $table->string('estado', 30);
            $table->timestamp('fecha_registro')->useCurrent();
            $table->uuid('id_usuario_cierre')->nullable();
            $table->timestamp('fecha_cierre')->nullable();

            $table->foreign('id_postulante')->references('id_postulante')->on('postulantes')->onDelete('restrict');
            $table->foreign('id_carrera')->references('id_carrera')->on('carreras')->onDelete('restrict');
            $table->foreign('id_gestion')->references('id_gestion')->on('gestiones')->onDelete('restrict');
            $table->foreign('id_tipo_tramite')->references('id_tipo_tramite')->on('tipos_tramite')->onDelete('restrict');
            $table->foreign('id_usuario_cierre')->references('id_usuario')->on('usuarios')->onDelete('set null');
        });

        DB::statement("ALTER TABLE expedientes ADD CONSTRAINT expedientes_origen_check CHECK (origen IN ('WEB', 'VENTANILLA'))");
        DB::statement("ALTER TABLE expedientes ADD CONSTRAINT expedientes_estado_check CHECK (estado IN ('PRE_REGISTRADO', 'OBSERVADO', 'APROBADO', 'LISTO_REGISTRO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('expedientes');
    }
};
