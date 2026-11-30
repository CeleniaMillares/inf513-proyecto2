<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('documentos_recibidos', function (Blueprint $table) {
            $table->string('nombre_requisito_snapshot', 150)->nullable()->after('id_requisito');
            $table->boolean('obligatorio_snapshot')->nullable()->after('nombre_requisito_snapshot');
        });

        Schema::table('expedientes', function (Blueprint $table) {
            $table->json('requisitos_snapshot')->nullable()->after('id_tipo_tramite');
        });

        DB::statement('UPDATE documentos_recibidos d SET nombre_requisito_snapshot = r.nombre, obligatorio_snapshot = r.obligatorio FROM requisitos r WHERE r.id_requisito = d.id_requisito');

        foreach (DB::table('expedientes')->select('id_expediente', 'id_tipo_tramite')->get() as $expediente) {
            $requisitos = DB::table('tramite_requisito as tr')
                ->join('requisitos as r', 'r.id_requisito', '=', 'tr.id_requisito')
                ->where('tr.id_tipo_tramite', $expediente->id_tipo_tramite)
                ->orderBy('r.nombre')
                ->get(['r.id_requisito', 'r.nombre', 'r.descripcion', 'r.obligatorio', 'r.activo'])
                ->map(fn ($requisito) => [
                    'id_requisito' => (string) $requisito->id_requisito,
                    'nombre' => (string) $requisito->nombre,
                    'descripcion' => $requisito->descripcion,
                    'obligatorio' => (bool) $requisito->obligatorio,
                    'activo' => (bool) $requisito->activo,
                ])
                ->all();

            DB::table('expedientes')
                ->where('id_expediente', $expediente->id_expediente)
                ->update(['requisitos_snapshot' => json_encode($requisitos)]);
        }

        Schema::table('gestiones', function (Blueprint $table) {
            $table->unique('nombre', 'gestiones_nombre_unique');
        });

        Schema::table('tipos_tramite', function (Blueprint $table) {
            $table->unique('nombre', 'tipos_tramite_nombre_unique');
        });

        Schema::table('requisitos', function (Blueprint $table) {
            $table->unique('nombre', 'requisitos_nombre_unique');
        });
    }

    public function down(): void
    {
        Schema::table('requisitos', function (Blueprint $table) {
            $table->dropUnique('requisitos_nombre_unique');
        });

        Schema::table('tipos_tramite', function (Blueprint $table) {
            $table->dropUnique('tipos_tramite_nombre_unique');
        });

        Schema::table('gestiones', function (Blueprint $table) {
            $table->dropUnique('gestiones_nombre_unique');
        });

        Schema::table('expedientes', function (Blueprint $table) {
            $table->dropColumn('requisitos_snapshot');
        });

        Schema::table('documentos_recibidos', function (Blueprint $table) {
            $table->dropColumn(['nombre_requisito_snapshot', 'obligatorio_snapshot']);
        });
    }
};
