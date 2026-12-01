<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('auditoria', function (Blueprint $table) {
            $table->uuid('id_auditoria')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->uuid('id_usuario')->nullable();
            $table->string('accion', 100);
            $table->string('recurso', 150)->nullable();
            $table->string('resultado', 20);
            $table->string('ip', 45);
            $table->string('user_agent', 512)->nullable();
            $table->text('detalle')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('id_usuario')->references('id_usuario')->on('usuarios')->onDelete('set null');
        });

        DB::statement("ALTER TABLE auditoria ADD CONSTRAINT auditoria_resultado_check CHECK (resultado IN ('EXITO', 'FALLO'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('auditoria');
    }
};
