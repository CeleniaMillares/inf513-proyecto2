<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('preferencias_usuario', function (Blueprint $table) {
            $table->uuid('id_preferencia')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_usuario')->unique();
            $table->string('tema', 30)->default('Institucional');
            $table->string('modo', 10)->default('DIA');
            $table->string('tamano_fuente', 10)->default('MEDIO');
            $table->boolean('alto_contraste')->default(false);
            $table->timestamp('updated_at')->nullable();

            $table->foreign('id_usuario')->references('id_usuario')->on('usuarios')->onDelete('cascade');
        });

        DB::statement("ALTER TABLE preferencias_usuario ADD CONSTRAINT preferencias_usuario_tema_check CHECK (tema IN ('Aspirante', 'Administrativo', 'Institucional'))");
        DB::statement("ALTER TABLE preferencias_usuario ADD CONSTRAINT preferencias_usuario_modo_check CHECK (modo IN ('DIA', 'NOCHE'))");
        DB::statement("ALTER TABLE preferencias_usuario ADD CONSTRAINT preferencias_usuario_tamano_fuente_check CHECK (tamano_fuente IN ('PEQUEÑO', 'MEDIO', 'GRANDE'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('preferencias_usuario');
    }
};
