<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('carrera_requisito')) {
            Schema::create('carrera_requisito', function (Blueprint $table) {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
                $table->uuid('carrera_id');
                $table->uuid('requisito_id');
                $table->boolean('obligatorio')->default(true);
                $table->integer('orden')->default(1);
                $table->timestamps();

                $table->foreign('carrera_id')->references('id_carrera')->on('carreras')->onDelete('cascade');
                $table->foreign('requisito_id')->references('id_requisito')->on('requisitos')->onDelete('cascade');
                $table->unique(['carrera_id', 'requisito_id'], 'carrera_requisito_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('carrera_requisito');
    }
};
