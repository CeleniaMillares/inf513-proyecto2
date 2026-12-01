<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('carreras', function (Blueprint $table) {
            $table->uuid('id_carrera')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('nombre', 150)->unique();
            $table->string('codigo', 20);
            $table->string('plan', 20)->default('');
            $table->text('descripcion')->nullable();
            $table->enum('tipo', ['ANUAL', 'SEMESTRAL'])->default('SEMESTRAL');
            $table->boolean('activo')->default(true);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['codigo', 'plan']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('carreras');
    }
};
