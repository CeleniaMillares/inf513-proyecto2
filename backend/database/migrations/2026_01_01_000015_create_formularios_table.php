<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('formularios', function (Blueprint $table) {
            $table->uuid('id_formulario')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_expediente')->unique();
            $table->jsonb('datos_json')->nullable();
            $table->string('estado', 20)->default('PENDIENTE');
            $table->text('observacion')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('id_expediente')->references('id_expediente')->on('expedientes')->onDelete('cascade');
        });

        DB::statement("ALTER TABLE formularios ADD CONSTRAINT formularios_estado_check CHECK (estado IN ('PENDIENTE', 'APROBADO', 'OBSERVADO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('formularios');
    }
};
