<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prestamos_expediente', function (Blueprint $table) {
            $table->uuid('id_prestamo')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_expediente');
            $table->string('prestado_a', 150);
            $table->text('motivo')->nullable();
            $table->timestamp('fecha_prestamo')->useCurrent();
            $table->timestamp('fecha_devolucion')->nullable();
            $table->string('estado', 20)->default('PRESTADO');

            $table->foreign('id_expediente')->references('id_expediente')->on('expedientes')->onDelete('cascade');
        });

        DB::statement("ALTER TABLE prestamos_expediente ADD CONSTRAINT prestamos_expediente_estado_check CHECK (estado IN ('PRESTADO', 'DEVUELTO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('prestamos_expediente');
    }
};
