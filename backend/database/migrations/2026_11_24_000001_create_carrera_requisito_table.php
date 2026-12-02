<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('carrera_requisito')) {
            Schema::create('carrera_requisito', function (Blueprint $table) {
                $table->uuid('carrera_id');
                $table->uuid('requisito_id');
                $table->boolean('obligatorio')->default(true);
                $table->integer('orden')->default(1);
                $table->timestamps();

                $table->primary(['carrera_id', 'requisito_id']);
                $table->foreign('carrera_id')->references('id_carrera')->on('carreras')->onDelete('cascade');
                $table->foreign('requisito_id')->references('id_requisito')->on('requisitos')->onDelete('cascade');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('carrera_requisito');
    }
};
