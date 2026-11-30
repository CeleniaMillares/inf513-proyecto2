<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('alertas', function (Blueprint $table) {
            $table->uuid('id_alerta')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_expediente');
            $table->string('tipo', 50);
            $table->text('mensaje');
            $table->boolean('resuelta')->default(false);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('id_expediente')->references('id_expediente')->on('expedientes')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('alertas');
    }
};
