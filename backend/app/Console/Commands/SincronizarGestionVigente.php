<?php

namespace App\Console\Commands;

use App\Support\CalendarioGestion;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class SincronizarGestionVigente extends Command
{
    protected $signature = 'gestiones:sincronizar-vigente
        {--fecha= : Fecha de evaluación en formato YYYY-MM-DD}
        {--dry-run : Simula la sincronización sin modificar la base de datos}';

    protected $description = 'Sincroniza la(s) gestión(es) académica(s) vigente(s) según calendario y overrides manuales.';

    public function handle(): int
    {
        $fechaOpt = trim((string) ($this->option('fecha') ?? ''));
        $dryRun = (bool) $this->option('dry-run');
        $fecha = null;

        if ($fechaOpt !== '') {
            if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $fechaOpt)) {
                $this->error("Formato de fecha inválido: {$fechaOpt}. Use YYYY-MM-DD.");

                return self::INVALID;
            }

            try {
                $parsed = Carbon::createFromFormat('Y-m-d', $fechaOpt);
                if (! $parsed || $parsed->toDateString() !== $fechaOpt) {
                    $this->error("Fecha no válida: {$fechaOpt}.");

                    return self::INVALID;
                }
                $fecha = $parsed->startOfDay();
            } catch (\Throwable) {
                $this->error("Fecha no válida: {$fechaOpt}.");

                return self::INVALID;
            }
        }

        $resultado = CalendarioGestion::sincronizarVigentes($fecha, $dryRun, null);

        $this->line(sprintf(
            'Evaluando vigencia al %s%s',
            $resultado['fecha'],
            $dryRun ? ' [DRY-RUN]' : ''
        ));

        if (! $resultado['tiene_vigente']) {
            $this->warn($resultado['mensaje']);

            return self::SUCCESS;
        }

        foreach ($resultado['activadas'] as $item) {
            $rango = ($item['fecha_inicio'] && $item['fecha_fin'])
                ? "{$item['fecha_inicio']} al {$item['fecha_fin']}"
                : 'sin rango de fechas';
            $estado = $item['ya_estaba_activa']
                ? 'ya activa'
                : ($dryRun ? 'se activaría' : 'activada');
            $this->line(" - [{$item['tipo']}] {$item['nombre']} ({$rango}) -> {$estado}");
        }

        if ($resultado['desactivadas'] !== []) {
            foreach ($resultado['desactivadas'] as $desactivada) {
                $accion = $dryRun ? 'se desactivaría' : 'desactivada';
                $this->line(" - [{$desactivada['tipo']}] {$desactivada['nombre']} -> {$accion}");
            }
        } else {
            $this->line(' - No hubo otras gestiones activas por desactivar.');
        }

        $this->info($resultado['mensaje']);

        return self::SUCCESS;
    }
}
