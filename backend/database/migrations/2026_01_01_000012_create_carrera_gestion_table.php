<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('carrera_gestion', function (Blueprint $table) {
            $table->uuid('id_carrera_gestion')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_carrera');
            $table->uuid('id_gestion');
            $table->boolean('activa')->default(true);
            $table->unsignedInteger('cupo_maximo')->nullable();

            $table->foreign('id_carrera')
                ->references('id_carrera')->on('carreras')->onDelete('cascade');
            $table->foreign('id_gestion')->references('id_gestion')->on('gestiones')->onDelete('cascade');
            $table->unique(['id_carrera', 'id_gestion']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('carrera_gestion');
    }
};
