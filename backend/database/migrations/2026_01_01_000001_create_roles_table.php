<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->uuid('id_rol')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('nombre', 50)->unique();
            $table->text('descripcion')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('permisos', function (Blueprint $table) {
            $table->uuid('id_permiso')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('nombre', 100)->unique();
            $table->string('descripcion', 255);
        });

        Schema::create('rol_permiso', function (Blueprint $table) {
            $table->uuid('id_rol');
            $table->uuid('id_permiso');

            $table->primary(['id_rol', 'id_permiso']);
            $table->foreign('id_rol')->references('id_rol')->on('roles')->onDelete('cascade');
            $table->foreign('id_permiso')->references('id_permiso')->on('permisos')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rol_permiso');
        Schema::dropIfExists('permisos');
        Schema::dropIfExists('roles');
    }
};
