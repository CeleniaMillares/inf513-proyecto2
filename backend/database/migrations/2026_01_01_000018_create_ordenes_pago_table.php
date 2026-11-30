<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ordenes_pago', function (Blueprint $table) {
            $table->uuid('id_orden_pago')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_expediente');
            $table->string('numero_orden', 30)->unique();
            $table->decimal('monto_total', 10, 2);
            $table->string('estado', 20)->default('PENDIENTE');
            $table->string('motivo_anulacion', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('id_expediente')->references('id_expediente')->on('expedientes')->onDelete('restrict');
        });

        Schema::create('secuencias_ordenes_pago', function (Blueprint $table): void {
            $table->uuid('id_secuencia')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('anio', 4)->unique();
            $table->unsignedInteger('ultimo_numero')->default(0);
            $table->timestamp('created_at')->useCurrent();
        });

        DB::table('secuencias_ordenes_pago')->insert([
            'anio' => now()->format('Y'),
            'ultimo_numero' => 0,
        ]);

        DB::statement("ALTER TABLE ordenes_pago ADD CONSTRAINT ordenes_pago_estado_check CHECK (estado IN ('PENDIENTE', 'PAGADA', 'ANULADA'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('secuencias_ordenes_pago');
        Schema::dropIfExists('ordenes_pago');
    }
};
