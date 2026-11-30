<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tramite_requisito', function (Blueprint $table) {
            $table->uuid('id_tramite_requisito')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_tipo_tramite');
            $table->uuid('id_requisito');

            $table->foreign('id_tipo_tramite')->references('id_tipo_tramite')->on('tipos_tramite')->onDelete('cascade');
            $table->foreign('id_requisito')->references('id_requisito')->on('requisitos')->onDelete('cascade');
            $table->unique(['id_tipo_tramite', 'id_requisito']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tramite_requisito');
    }
};
