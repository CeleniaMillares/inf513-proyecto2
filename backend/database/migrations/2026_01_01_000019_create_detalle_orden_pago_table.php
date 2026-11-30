<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('detalle_orden_pago', function (Blueprint $table) {
            $table->uuid('id_detalle')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_orden_pago');
            $table->uuid('id_concepto');
            $table->decimal('monto', 10, 2);

            $table->foreign('id_orden_pago')->references('id_orden_pago')->on('ordenes_pago')->onDelete('cascade');
            $table->foreign('id_concepto')->references('id_concepto')->on('conceptos_pago')->onDelete('restrict');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('detalle_orden_pago');
    }
};
