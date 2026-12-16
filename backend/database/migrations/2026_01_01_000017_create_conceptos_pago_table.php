<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conceptos_pago', function (Blueprint $table) {
            $table->uuid('id_concepto')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('nombre', 100);
            $table->decimal('monto', 10, 2);
            $table->smallInteger('etapa')->nullable();
            $table->string('modalidad', 20)->nullable();
            $table->smallInteger('orden')->default(0);
            $table->boolean('activo')->default(true);
        });

        DB::statement('ALTER TABLE conceptos_pago ADD CONSTRAINT conceptos_pago_etapa_check CHECK (etapa IS NULL OR etapa IN (1, 2))');
        DB::statement("ALTER TABLE conceptos_pago ADD CONSTRAINT conceptos_pago_modalidad_check CHECK (modalidad IS NULL OR modalidad IN ('SEMESTRALIZADA', 'ANUALIZADA', 'MEDICINA', 'COMUN'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('conceptos_pago');
    }
};
