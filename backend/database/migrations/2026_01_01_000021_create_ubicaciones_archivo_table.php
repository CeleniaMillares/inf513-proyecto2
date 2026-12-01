<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ubicaciones_archivo', function (Blueprint $table) {
            $table->uuid('id_ubicacion')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_expediente')->unique();
            $table->string('gabinete', 20)->nullable(false);
            $table->string('cajon', 20)->nullable(false);
            $table->string('posicion', 20)->nullable(false);
            $table->string('estado', 20)->default('EN_ARCHIVO');
            $table->timestamp('updated_at')->nullable();

            $table->unique(['gabinete', 'cajon', 'posicion']);
            $table->foreign('id_expediente')->references('id_expediente')->on('expedientes')->onDelete('cascade');
        });

        DB::statement("ALTER TABLE ubicaciones_archivo ADD CONSTRAINT ubicaciones_archivo_estado_check CHECK (estado IN ('EN_ARCHIVO', 'PRESTADO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('ubicaciones_archivo');
    }
};
