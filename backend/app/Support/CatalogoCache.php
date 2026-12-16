<?php

namespace App\Support;

use App\Models\Carrera;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

class CatalogoCache
{
    public const TTL_SEGUNDOS = 600;

    public static function remember(string $clave, Closure $callback, int $segundos = self::TTL_SEGUNDOS): mixed
    {
        try {
            return Cache::store('file')->remember($clave, $segundos, $callback);
        } catch (Throwable $error) {
            Log::warning('No se pudo leer o guardar la caché de catálogo; se ejecuta consulta directa.', [
                'clave' => $clave,
                'error' => $error->getMessage(),
            ]);

            return $callback();
        }
    }

    public static function limpiarCarreras(?string $idCarrera = null): void
    {
        try {
            $store = Cache::store('file');
            $store->forget('catalogo:carreras:public');
            $store->forget('catalogo:carreras:admin');
            $store->forget('catalogo:ventanilla:opciones');
            $store->forget('catalogo:requisitos:public:general');

            if ($idCarrera !== null && $idCarrera !== '') {
                $store->forget("catalogo:carrera:{$idCarrera}:requisitos");
                $store->forget("catalogo:requisitos:public:{$idCarrera}");
                return;
            }

            foreach (Carrera::pluck('id_carrera') as $id) {
                $store->forget("catalogo:carrera:{$id}:requisitos");
                $store->forget("catalogo:requisitos:public:{$id}");
            }
        } catch (Throwable $error) {
            Log::warning('No se pudo limpiar la caché de carreras.', [
                'id_carrera' => $idCarrera,
                'error' => $error->getMessage(),
            ]);
        }
    }

    public static function limpiarGestiones(): void
    {
        try {
            $store = Cache::store('file');
            $store->forget('catalogo:gestiones:public');
            $store->forget('catalogo:gestiones:admin');
            $store->forget('catalogo:ventanilla:opciones');
        } catch (Throwable $error) {
            Log::warning('No se pudo limpiar la caché de gestiones.', [
                'error' => $error->getMessage(),
            ]);
        }
    }

    public static function limpiarConceptos(): void
    {
        try {
            $store = Cache::store('file');
            $store->forget('catalogo:conceptos:activos');
            $store->forget('catalogo:conceptos:admin');
        } catch (Throwable $error) {
            Log::warning('No se pudo limpiar la caché de conceptos de pago.', [
                'error' => $error->getMessage(),
            ]);
        }
    }

    public static function limpiarTodo(): void
    {
        self::limpiarCarreras();
        self::limpiarGestiones();
        self::limpiarConceptos();
    }
}
