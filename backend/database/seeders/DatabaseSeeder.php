<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(RolesSeeder::class);
        $this->call(PermisosSeeder::class);
        $this->call(UsuariosSeeder::class);
        $this->call(ConceptoPagoSeeder::class);
        $this->call(FichRealDataSeeder::class);
        $this->call(DemoExpedientesSeeder::class);
    }
}
