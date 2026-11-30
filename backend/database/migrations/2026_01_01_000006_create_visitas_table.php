<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visitas', function (Blueprint $table) {
            $table->uuid('id_visita')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('pagina', 255);
            $table->string('ip', 45)->nullable();
            $table->date('fecha')->default(DB::raw('CURRENT_DATE'));
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visitas');
    }
};
