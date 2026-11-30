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
            $table->boolean('activo')->default(true);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('conceptos_pago');
    }
};
