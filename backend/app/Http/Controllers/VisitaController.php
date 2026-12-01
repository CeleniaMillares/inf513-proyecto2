<?php

namespace App\Http\Controllers;

use App\Models\Visita;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class VisitaController extends Controller
{
    public static function normalizarPagina(?string $pagina): string
    {
        $valor = trim((string) ($pagina ?? '/'));
        if ($valor === '') {
            return '/';
        }
        $soloRuta = explode('?', $valor, 2)[0] ?: '/';
        if (! str_starts_with($soloRuta, '/')) {
            $soloRuta = '/'.ltrim($soloRuta, '/');
        }
        $soloRuta = preg_replace(
            '/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/',
            ':id',
            $soloRuta
        ) ?: $soloRuta;

        return mb_substr($soloRuta, 0, 120, 'UTF-8');
    }

    public static function tituloDePagina(string $pagina): string
    {
        $mapa = [
            '/' => 'Inicio / Portal de Admisión',
            '/oferta' => 'Oferta Académica FICH',
            '/preregistro' => 'Pre-Registro Web',
            '/consulta' => 'Consulta de Estado',
            '/login' => 'Acceso Interno',
            '/admin' => 'Dashboard Estadístico',
            '/admin/ventanilla' => 'Ventanilla Rápida',
            '/admin/expedientes' => 'Expedientes y Postulantes',
            '/admin/revision-documentos' => 'Revisión de Documentos',
            '/admin/revision-documentos/:id' => 'Detalle de Revisión de Documentos',
            '/admin/ordenes-pago' => 'Órdenes de Pago y Recibos',
            '/admin/archivo-fisico' => 'Archivo Físico por Gabinete',
            '/admin/seguimiento' => 'Seguimiento y Cierre',
            '/admin/catalogo' => 'Catálogo Académico',
            '/admin/conceptos' => 'Conceptos de Pago',
            '/admin/reportes' => 'Reportes Operativos y Financieros',
            '/admin/auditoria' => 'Bitácora de Auditoría',
            '/admin/usuarios' => 'Usuarios y Roles',
            '/admin/perfil' => 'Mi Perfil y Apariencia',
        ];

        return $mapa[$pagina] ?? 'Portal FICH · '.$pagina;
    }

    public function total(Request $request): JsonResponse
    {
        $pagina = self::normalizarPagina($request->query('pagina', '/'));

        return response()->json([
            'total' => Visita::count(),
            'pagina' => $pagina,
            'titulo_pagina' => self::tituloDePagina($pagina),
            'visitas_pagina' => Visita::where('pagina', $pagina)->count(),
        ]);
    }

    public function registrar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pagina' => ['nullable', 'string', 'max:120'],
            'session_id' => ['nullable', 'string', 'max:64'],
        ], [
            'pagina.string' => 'La ruta de la página debe ser texto.',
            'pagina.max' => 'La ruta de la página no puede superar los 120 caracteres.',
            'session_id.string' => 'El identificador de sesión no es válido.',
            'session_id.max' => 'El identificador de sesión supera la longitud permitida.',
        ]);

        $pagina = self::normalizarPagina($validated['pagina'] ?? '/');

        $idSesion = trim((string) ($request->header('X-Visit-Session') ?: ($validated['session_id'] ?? '')));
        $clave = $idSesion !== ''
            ? $idSesion
            : sha1(($request->ip() ?? '0.0.0.0').'|'.($request->userAgent() ?? '').'|'.now()->toDateString());

        [$registrada, $total, $visitasPagina] = DB::transaction(function () use ($clave, $pagina, $request): array {
            DB::statement('SELECT pg_advisory_xact_lock(hashtext(?))', ["visita_sesion_{$clave}_{$pagina}"]);

            $registrada = Cache::add("visita:{$clave}:{$pagina}", true, now()->addHours(12));

            if ($registrada) {
                Visita::create([
                    'pagina' => $pagina,
                    'ip' => $request->ip(),
                    'fecha' => now()->toDateString(),
                    'created_at' => now(),
                ]);
            }

            return [
                $registrada,
                Visita::count(),
                Visita::where('pagina', $pagina)->count(),
            ];
        });

        return response()->json([
            'total' => $total,
            'pagina' => $pagina,
            'titulo_pagina' => self::tituloDePagina($pagina),
            'visitas_pagina' => $visitasPagina,
            'registrada' => $registrada,
        ]);
    }
}
