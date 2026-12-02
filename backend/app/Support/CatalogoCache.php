<?php

namespace App\Support;

use App\Models\Carrera;
use Closure;
use Illuminate\Support\Facades\Cache;
use Throwable;

class CatalogoCache
{
    public const TTL_SEGUNDOS = 600;

    public static function remember(string $clave, Closure $callback, int $segundos = self::TTL_SEGUNDOS): mixed
    {
        try {
            return Cache::store('file')->remember($clave, $segundos, $callback);
        } catch (Throwable) {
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
        } catch (Throwable) {
            // No bloquear mutaciones si falla la limpieza de caché en disco.
        }
    }

    public static function limpiarGestiones(): void
    {
        try {
            $store = Cache::store('file');
            $store->forget('catalogo:gestiones:public');
            $store->forget('catalogo:gestiones:admin');
            $store->forget('catalogo:ventanilla:opciones');
        } catch (Throwable) {
            // Silencioso en caso de fallo de caché en disco.
        }
    }

    public static function limpiarConceptos(): void
    {
        try {
            $store = Cache::store('file');
            $store->forget('catalogo:conceptos:activos');
            $store->forget('catalogo:conceptos:admin');
        } catch (Throwable) {
            // Silencioso en caso de fallo de caché en disco.
        }
    }

    public static function limpiarTodo(): void
    {
        self::limpiarCarreras();
        self::limpiarGestiones();
        self::limpiarConceptos();
    }
}
