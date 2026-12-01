<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('postulantes', function (Blueprint $table) {
            $table->uuid('id_postulante')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('ci', 20)->unique();
            $table->string('nombres', 100);
            $table->string('apellidos', 100);
            $table->string('email', 150)->nullable();
            $table->string('telefono', 20)->nullable();
            $table->string('colegio_procedencia', 150)->nullable();
            $table->string('apellido_paterno', 80)->nullable();
            $table->string('apellido_materno', 80)->nullable();
            $table->string('tipo_documento', 20)->nullable();
            $table->string('expedicion_ci', 10)->nullable();
            $table->string('pais_emision', 80)->nullable();
            $table->string('codigo_pais', 15)->nullable();
            $table->string('pais_nacimiento', 80)->nullable();
            $table->date('fecha_nacimiento')->nullable();
            $table->string('sexo', 20)->nullable();
            $table->string('estado_civil', 20)->nullable();
            $table->string('nacionalidad', 60)->nullable();
            $table->string('dpto_nacimiento', 80)->nullable();
            $table->string('cod_dpto_nacimiento', 15)->nullable();
            $table->string('provincia_nacimiento', 80)->nullable();
            $table->string('cod_prov_nacimiento', 15)->nullable();
            $table->string('grupo_sanguineo', 10)->nullable();
            $table->string('factor_sanguineo', 10)->nullable();
            $table->string('zona', 100)->nullable();
            $table->string('avenida', 100)->nullable();
            $table->string('barrio', 100)->nullable();
            $table->string('calle', 100)->nullable();
            $table->string('numero_domicilio', 30)->nullable();
            $table->string('direccion_actual', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();

        });

        DB::statement("ALTER TABLE postulantes ADD CONSTRAINT postulantes_tipo_documento_check CHECK (tipo_documento IS NULL OR tipo_documento IN ('NACIONAL', 'EXTRANJERO'))");
        DB::statement("ALTER TABLE postulantes ADD CONSTRAINT postulantes_sexo_check CHECK (sexo IS NULL OR sexo IN ('MASCULINO', 'FEMENINO'))");
        DB::statement("ALTER TABLE postulantes ADD CONSTRAINT postulantes_estado_civil_check CHECK (estado_civil IS NULL OR estado_civil IN ('SOLTERO', 'CASADO', 'VIUDO', 'DIVORCIADO'))");
        DB::statement("ALTER TABLE postulantes ADD CONSTRAINT postulantes_grupo_sanguineo_check CHECK (grupo_sanguineo IS NULL OR grupo_sanguineo IN ('A', 'B', 'O', 'AB'))");
        DB::statement("ALTER TABLE postulantes ADD CONSTRAINT postulantes_factor_sanguineo_check CHECK (factor_sanguineo IS NULL OR factor_sanguineo IN ('POS', 'NEG'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('postulantes');
    }
};
