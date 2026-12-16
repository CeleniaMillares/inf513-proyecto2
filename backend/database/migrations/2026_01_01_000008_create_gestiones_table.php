<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gestiones', function (Blueprint $table) {
            $table->uuid('id_gestion')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('nombre', 50);
            $table->string('tipo', 20)->default('SEMESTRAL');
            $table->date('fecha_inicio')->nullable();
            $table->date('fecha_fin')->nullable();
            $table->boolean('activa')->default(true);
            $table->boolean('es_vigente_manual')->default(false);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['nombre', 'tipo'], 'gestiones_nombre_tipo_unique');
        });

        DB::statement("ALTER TABLE gestiones ADD CONSTRAINT gestiones_tipo_check CHECK (tipo IN ('SEMESTRAL', 'ANUAL'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('gestiones');
    }
};
