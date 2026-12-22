<?php

namespace App\Http\Controllers;

use App\Events\ExpedienteEstadoCambiado;
use App\Models\Alerta;
use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\Gestion;
use App\Models\Postulante;
use App\Models\UbicacionArchivo;
use App\Support\ArchivoFisicoSugerencia;
use App\Support\CalendarioGestion;
use App\Support\CatalogoCache;
use App\Support\CodigoGenerador;
use App\Support\EstadoExpediente;
use App\Support\FichaUagrmData;
use App\Support\FichaUagrmEnums;
use App\Support\GestionVigente;
use App\Support\HistorialExpediente;
use App\Support\QrCodePng;
use App\Support\RequisitosSnapshot;
use Barryvdh\DomPDF\Facade\Pdf as PDF;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ExpedienteController extends Controller
{
    public function buscarPorCi(Request $request, string $termino): JsonResponse
    {
        $termino = trim($termino);

        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'formulario',
            'documentos.requisito',
            'ubicacion',
        ])
            ->where(function ($query) use ($termino): void {
                $query->whereHas('postulante', fn ($q) => $q->where('ci', $termino))
                    ->orWhere('codigo_expediente', $termino)
                    ->orWhere('codigo_preregistro', $termino);
            })
            ->orderByDesc('fecha_registro')
            ->first();

        if (! $expediente) {
            Auditoria::registrar(
                'buscar_expediente_admin',
                'expedientes',
                'sin-resultado',
                'Búsqueda administrativa sin resultados por C.I. o código.',
                $request->user()?->id_usuario,
                'FALLO'
            );

            return response()->json(['mensaje' => 'No se encontró un expediente para el C.I. o código proporcionado.'], 404);
        }

        RequisitosSnapshot::congelar($expediente);
        RequisitosSnapshot::sincronizarDocumentos($expediente);
        $expediente->load('documentos.requisito', 'documentos.validador', 'ubicacion');
        if ($expediente->gestion) {
            $expediente->gestion->setAttribute('vigente', CalendarioGestion::estaVigente($expediente->gestion));
        }
        $expediente->setAttribute('estado_legible', EstadoExpediente::etiqueta($expediente->estado));
        $expediente->setAttribute('ubicacion_sugerida', ArchivoFisicoSugerencia::paraExpediente($expediente));
        $expediente->setAttribute(
            'ubicacion_archivo',
            $expediente->ubicacion ? ArchivoFisicoSugerencia::formatearUbicacion($expediente->ubicacion, $expediente) : null
        );

        Auditoria::registrar(
            'buscar_expediente_admin',
            'expedientes',
            $expediente->id_expediente,
            'Expediente localizado desde búsqueda administrativa.',
            $request->user()?->id_usuario
        );

        return response()->json(['expediente' => $expediente]);
    }

    public function listarPreregistrosVentanilla(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $soloPendientes = filter_var($request->query('pendientes', false), FILTER_VALIDATE_BOOLEAN);

        $totalPendientesWeb = Expediente::query()
            ->where('origen', 'WEB')
            ->where('estado', 'PRE_REGISTRADO')
            ->count();

        $query = Expediente::query()
            ->select([
                'id_expediente',
                'id_postulante',
                'id_carrera',
                'codigo_preregistro',
                'codigo_expediente',
                'origen',
                'estado',
                'fecha_registro',
            ])
            ->with([
                'postulante:id_postulante,ci,nombres,apellidos',
                'carrera:id_carrera,codigo,plan,nombre',
            ]);

        if ($soloPendientes) {
            $query->where('origen', 'WEB')
                ->where('estado', 'PRE_REGISTRADO');
        }

        if ($q !== '') {
            $escapado = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q);
            $patron = "%{$escapado}%";

            $query->where(function ($sub) use ($patron): void {
                $sub->where('codigo_preregistro', 'ilike', $patron)
                    ->orWhere('codigo_expediente', 'ilike', $patron)
                    ->orWhereHas('postulante', function ($postulanteQuery) use ($patron): void {
                        $postulanteQuery->where('ci', 'ilike', $patron)
                            ->orWhere('nombres', 'ilike', $patron)
                            ->orWhere('apellidos', 'ilike', $patron)
                            ->orWhereRaw("CONCAT(COALESCE(nombres, ''), ' ', COALESCE(apellidos, '')) ILIKE ?", [$patron]);
                    });
            });

            $expedientes = $query->orderByDesc('fecha_registro')->limit(25)->get();
        } else {
            $expedientes = $query->orderByDesc('fecha_registro')->limit(10)->get();
        }

        $preregistros = $expedientes->map(function (Expediente $expediente): array {
            $postulante = $expediente->postulante;
            $carrera = $expediente->carrera;
            $codigoCarrera = trim((string) ($carrera?->codigo ?? ''));
            $planCarrera = trim((string) ($carrera?->plan ?? ''));
            $codigoPlan = $planCarrera !== '' ? "{$codigoCarrera}-{$planCarrera}" : $codigoCarrera;
            $nombreCompleto = trim(($postulante?->nombres ?? '').' '.($postulante?->apellidos ?? '')) ?: '—';

            return [
                'id_expediente' => $expediente->id_expediente,
                'id_preregistro' => $expediente->id_expediente,
                'codigo_preregistro' => $expediente->codigo_preregistro,
                'codigo_expediente' => $expediente->codigo_expediente,
                'codigo_visible' => $expediente->codigo_preregistro ?: $expediente->codigo_expediente,
                'ci' => $postulante?->ci ?? '—',
                'nombre_completo' => $nombreCompleto,
                'carrera' => [
                    'id_carrera' => $carrera?->id_carrera,
                    'codigo' => $codigoCarrera,
                    'plan' => $planCarrera,
                    'nombre' => $carrera?->nombre ?? '—',
                    'etiqueta' => $codigoPlan !== '' && $carrera?->nombre
                        ? "{$codigoPlan} · {$carrera->nombre}"
                        : ($carrera?->nombre ?? '—'),
                ],
                'canal' => $expediente->origen ?? 'WEB',
                'origen' => $expediente->origen ?? 'WEB',
                'estado' => $expediente->estado,
                'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
                'fecha_registro' => optional($expediente->fecha_registro)->format('d/m/Y H:i') ?? '—',
            ];
        })->values();

        return response()->json([
            'preregistros' => $preregistros,
            'busqueda_activa' => $q !== '',
            'solo_pendientes' => $soloPendientes,
            'total_pendientes_web' => $totalPendientesWeb,
            'total' => $preregistros->count(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $estado = strtoupper(trim((string) $request->query('estado', '')));
        $idCarrera = trim((string) $request->query('id_carrera', ''));
        $idGestion = trim((string) $request->query('id_gestion', ''));
        $perPage = max(1, min(50, (int) $request->query('per_page', 12)));

        $query = Expediente::query()
            ->select([
                'id_expediente',
                'id_postulante',
                'id_carrera',
                'id_gestion',
                'codigo_expediente',
                'codigo_preregistro',
                'estado',
                'fecha_registro',
            ])
            ->with([
                'postulante:id_postulante,ci,nombres,apellidos,apellido_paterno',
                'carrera:id_carrera,codigo,plan,nombre',
                'gestion:id_gestion,nombre,tipo',
                'ubicacion:id_ubicacion,id_expediente,gabinete,cajon,posicion,estado',
            ]);

        if ($q !== '') {
            $escapado = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q);
            $patron = "%{$escapado}%";

            $query->where(function ($sub) use ($patron): void {
                $sub->where('codigo_expediente', 'ilike', $patron)
                    ->orWhere('codigo_preregistro', 'ilike', $patron)
                    ->orWhereHas('postulante', function ($postulanteQuery) use ($patron): void {
                        $postulanteQuery->where('ci', 'ilike', $patron)
                            ->orWhere('nombres', 'ilike', $patron)
                            ->orWhere('apellidos', 'ilike', $patron)
                            ->orWhereRaw("CONCAT(COALESCE(nombres, ''), ' ', COALESCE(apellidos, '')) ILIKE ?", [$patron]);
                    });
            });
        }

        if ($estado !== '' && in_array($estado, ['PRE_REGISTRADO', 'OBSERVADO', 'APROBADO', 'LISTO_REGISTRO'], true)) {
            $query->where('estado', $estado);
        }

        if ($idCarrera !== '' && Str::isUuid($idCarrera)) {
            $query->where('id_carrera', $idCarrera);
        }

        if ($idGestion !== '' && Str::isUuid($idGestion)) {
            $query->where('id_gestion', $idGestion);
        }

        $paginador = $query
            ->orderByDesc('fecha_registro')
            ->orderByDesc('id_expediente')
            ->paginate($perPage);

        $items = $paginador->getCollection()->map(function (Expediente $expediente): array {
            $postulante = $expediente->postulante;
            $carrera = $expediente->carrera;
            $gestion = $expediente->gestion;
            $ubicacion = $expediente->ubicacion;

            $codigoCarrera = trim((string) ($carrera?->codigo ?? ''));
            $planCarrera = trim((string) ($carrera?->plan ?? ''));
            $codigoPlan = $planCarrera !== '' ? "{$codigoCarrera}-{$planCarrera}" : $codigoCarrera;
            $nombreCarrera = trim((string) ($carrera?->nombre ?? ''));
            if ($codigoPlan !== '' && $nombreCarrera !== '') {
                $etiquetaCarrera = "{$codigoPlan} · {$nombreCarrera}";
            } elseif ($nombreCarrera !== '') {
                $etiquetaCarrera = $nombreCarrera;
            } elseif ($codigoPlan !== '') {
                $etiquetaCarrera = $codigoPlan;
            } else {
                $etiquetaCarrera = 'Sin carrera';
            }

            $nombreCompleto = trim(($postulante?->nombres ?? '').' '.($postulante?->apellidos ?? '')) ?: '—';

            $ubicacionArchivo = null;
            if ($ubicacion) {
                $ubicacionArchivo = ArchivoFisicoSugerencia::formatearUbicacion($ubicacion, $expediente);
            }

            return [
                'id_expediente' => $expediente->id_expediente,
                'codigo_expediente' => $expediente->codigo_expediente,
                'codigo_preregistro' => $expediente->codigo_preregistro,
                'ci' => $postulante?->ci ?? '—',
                'nombre_completo' => $nombreCompleto,
                'carrera' => [
                    'id_carrera' => $carrera?->id_carrera,
                    'codigo' => $codigoCarrera,
                    'plan' => $planCarrera,
                    'codigo_plan' => $codigoPlan,
                    'nombre' => $nombreCarrera !== '' ? $nombreCarrera : 'Sin carrera',
                    'etiqueta' => $etiquetaCarrera,
                ],
                'gestion' => $gestion ? [
                    'id_gestion' => $gestion->id_gestion,
                    'nombre' => $gestion->nombre,
                    'tipo' => $gestion->tipo,
                ] : null,
                'estado' => $expediente->estado,
                'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
                'fecha_registro' => optional($expediente->fecha_registro)->toIso8601String(),
                'ubicacion_archivo' => $ubicacionArchivo,
            ];
        })->values();

        $porEstadoExpediente = Expediente::query()
            ->selectRaw('estado, COUNT(*) as total')
            ->groupBy('estado')
            ->pluck('total', 'estado');

        $porEstadoUbicacion = UbicacionArchivo::query()
            ->selectRaw('estado, COUNT(*) as total')
            ->groupBy('estado')
            ->pluck('total', 'estado');

        $enRevision = (int) ($porEstadoExpediente['PRE_REGISTRADO'] ?? 0);
        $observados = (int) ($porEstadoExpediente['OBSERVADO'] ?? 0);
        $aprobados = (int) ($porEstadoExpediente['APROBADO'] ?? 0);
        $listosRegistro = (int) ($porEstadoExpediente['LISTO_REGISTRO'] ?? 0);
        $totalExpedientes = $enRevision + $observados + $aprobados + $listosRegistro;

        $enArchivo = (int) ($porEstadoUbicacion['EN_ARCHIVO'] ?? 0);
        $prestados = (int) ($porEstadoUbicacion['PRESTADO'] ?? 0);
        $gabinetesActivos = max(13, (int) UbicacionArchivo::query()->distinct('gabinete')->count('gabinete'));
        $capacidadTotal = $gabinetesActivos * 50;

        $hayFiltros = $q !== '' || $estado !== '' || $idCarrera !== '' || $idGestion !== '';

        return response()->json([
            'data' => $items,
            'expedientes' => $items,
            'meta' => [
                'current_page' => $paginador->currentPage(),
                'last_page' => $paginador->lastPage(),
                'per_page' => $paginador->perPage(),
                'total' => $paginador->total(),
                'from' => $paginador->firstItem() ?? 0,
                'to' => $paginador->lastItem() ?? 0,
            ],
            'total' => $paginador->total(),
            'modo' => $hayFiltros ? 'busqueda' : 'recientes',
            'termino' => $q,
            'filtros' => [
                'estado' => $estado !== '' ? $estado : null,
                'id_carrera' => $idCarrera !== '' ? $idCarrera : null,
                'id_gestion' => $idGestion !== '' ? $idGestion : null,
            ],
            'resumen' => [
                'total_expedientes' => $totalExpedientes,
                'en_proceso' => $enRevision,
                'listos_cierre' => $aprobados,
                'observados' => $observados,
                'cerrados' => $listosRegistro,
                'en_gabinete' => $enArchivo,
                'prestados' => $prestados,
                'sin_ubicar' => max(0, $totalExpedientes - ($enArchivo + $prestados)),
                'gabinetes_activos' => $gabinetesActivos,
                'capacidad_total' => $capacidadTotal,
                'espacios_disponibles' => max(0, $capacidadTotal - $enArchivo),
            ],
        ]);
    }

    public function opcionesVentanilla(): JsonResponse
    {
        $opciones = CatalogoCache::remember('catalogo:ventanilla:opciones', fn (): array => [
            'carreras' => Carrera::where('activo', true)
                ->orderBy('nombre')
                ->get(['id_carrera', 'codigo', 'plan', 'nombre', 'tipo'])
                ->toArray(),
            'gestiones' => Gestion::where('activa', true)
                ->orderByDesc('es_vigente_manual')
                ->orderByDesc('fecha_inicio')
                ->orderByDesc('created_at')
                ->get(['id_gestion', 'nombre', 'tipo', 'fecha_inicio', 'fecha_fin', 'activa', 'es_vigente_manual'])
                ->toArray(),
        ]);

        $opciones['gestiones'] = array_map(
            static fn (array $g): array => [
                ...$g,
                'vigente' => CalendarioGestion::estaVigenteDatos($g),
            ],
            $opciones['gestiones'] ?? []
        );

        return response()->json($opciones);
    }

    public function confirmar(Request $request): JsonResponse
    {
        $reglas = [
            'id_expediente' => ['nullable', 'uuid', 'exists:expedientes,id_expediente'],
            'ci' => ['required_without:id_expediente', 'string', 'max:20'],
            'nombres' => ['required_without:id_expediente', 'string', 'max:100'],
            'apellidos' => ['required_without:id_expediente', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:150'],
            'telefono' => ['nullable', 'string', 'max:30'],
            'colegio_procedencia' => ['nullable', 'string', 'max:150'],
            'id_carrera' => ['nullable', 'required_without:id_expediente', 'uuid', 'exists:carreras,id_carrera'],
            'id_gestion' => ['nullable', 'uuid', 'exists:gestiones,id_gestion'],
            'datos_formulario' => ['nullable', 'array'],
            'asignar_gabinete' => ['nullable', 'boolean'],
            'gabinete' => ['nullable', 'string', 'max:100'],
            'letra_seccion' => ['nullable', 'string', 'max:20'],
            'cajon' => ['nullable', 'string', 'max:20'],
            'gaveta' => ['nullable', 'string', 'max:20'],
            'posicion' => ['nullable', 'string', 'max:20'],
        ];
        $reglas = array_merge(
            $reglas,
            FichaUagrmEnums::validationRules(),
            FichaUagrmData::validationRules()
        );
        $validated = $request->validate($reglas, [
            'id_expediente.exists' => 'El expediente seleccionado no existe.',
            'ci.required_without' => 'El CI es obligatorio para crear un expediente desde ventanilla.',
            'nombres.required_without' => 'Los nombres son obligatorios.',
            'apellidos.required_without' => 'Los apellidos son obligatorios.',
            'gabinete.max' => 'El gabinete no puede superar los 100 caracteres.',
            'letra_seccion.max' => 'La sección / letra no puede superar los 20 caracteres.',
            'gaveta.max' => 'La gaveta / carpeta no puede superar los 20 caracteres.',
        ]);

        $usuario = $request->user();
        $ip = $request->ip();

        $debeAsignarGabinete = array_key_exists('asignar_gabinete', $validated)
            ? (bool) $validated['asignar_gabinete']
            : (
                trim((string) ($validated['gabinete'] ?? '')) !== ''
                || trim((string) ($validated['letra_seccion'] ?? $validated['cajon'] ?? '')) !== ''
                || trim((string) ($validated['gaveta'] ?? $validated['posicion'] ?? '')) !== ''
            );

        $datosGabinete = [
            'gabinete' => $validated['gabinete'] ?? null,
            'letra_seccion' => $validated['letra_seccion'] ?? $validated['cajon'] ?? null,
            'gaveta' => $validated['gaveta'] ?? $validated['posicion'] ?? null,
        ];

        $expediente = DB::transaction(function () use ($validated, $usuario, $ip, $debeAsignarGabinete, $datosGabinete) {
            if (! empty($validated['id_expediente'])) {
                $expediente = Expediente::with(['carrera', 'gestion'])
                    ->lockForUpdate()
                    ->findOrFail($validated['id_expediente']);

                $expediente->verificarNoCerrado();

                $gestion = $expediente->gestion;
                if (! $gestion) {
                    throw ValidationException::withMessages(['id_gestion' => 'El expediente no tiene una gestión académica asociada.']);
                }

                $carreraAnterior = $expediente->carrera;
                $cambioCarrera = ! empty($validated['id_carrera'])
                    && $validated['id_carrera'] !== $expediente->id_carrera;

                if ($cambioCarrera) {
                    if ($expediente->ordenesPago()->where('estado', '!=', 'ANULADA')->exists()) {
                        throw ValidationException::withMessages([
                            'id_carrera' => 'No se puede cambiar la carrera porque el expediente ya tiene órdenes de pago activas. Anúlelas primero si necesita cambiar de carrera.',
                        ]);
                    }

                    $nuevaCarrera = Carrera::where('id_carrera', $validated['id_carrera'])
                        ->where('activo', true)
                        ->first();
                    if (! $nuevaCarrera) {
                        throw ValidationException::withMessages([
                            'id_carrera' => 'La carrera seleccionada no está activa.',
                        ]);
                    }

                    $tipoNuevaCarrera = (string) ($nuevaCarrera->tipo ?? 'SEMESTRAL');
                    if (! CalendarioGestion::esCompatible($tipoNuevaCarrera, (string) $gestion->nombre, $nuevaCarrera, (string) $gestion->tipo)) {
                        $gestionCompatible = GestionVigente::paraCarrera($nuevaCarrera, $validated['id_gestion'] ?? null, true);
                        if (! $gestionCompatible) {
                            throw ValidationException::withMessages([
                                'id_carrera' => CalendarioGestion::mensajeCompatibilidad($tipoNuevaCarrera, (string) $gestion->nombre, $nuevaCarrera),
                            ]);
                        }
                        $gestion = $gestionCompatible;
                    }

                    if (! CalendarioGestion::estaVigente($gestion)) {
                        throw ValidationException::withMessages([
                            'id_gestion' => CalendarioGestion::mensajeNoVigente($gestion),
                        ]);
                    }

                    $expediente->id_carrera = $nuevaCarrera->id_carrera;
                    $expediente->id_gestion = $gestion->id_gestion;
                    $expediente->setRelation('carrera', $nuevaCarrera);
                    $expediente->setRelation('gestion', $gestion);
                } else {
                    $carreraExp = $expediente->carrera;
                    $tipoCarrera = (string) ($carreraExp?->tipo ?? 'SEMESTRAL');
                    if (! CalendarioGestion::esCompatible($tipoCarrera, (string) $gestion->nombre, $carreraExp, (string) $gestion->tipo)) {
                        throw ValidationException::withMessages([
                            'id_gestion' => CalendarioGestion::mensajeCompatibilidad($tipoCarrera, (string) $gestion->nombre, $carreraExp),
                        ]);
                    }

                    if (! CalendarioGestion::estaVigente($gestion)) {
                        throw ValidationException::withMessages([
                            'id_gestion' => CalendarioGestion::mensajeNoVigente($gestion),
                        ]);
                    }
                }

                $estadoAnterior = $expediente->estado;
                $postulante = $expediente->postulante;

                if ($postulante) {
                    $datosPostulante = array_filter([
                        'nombres' => $validated['nombres'] ?? null,
                        'apellidos' => $validated['apellidos'] ?? null,
                        'email' => $validated['email'] ?? null,
                        'telefono' => $validated['telefono'] ?? null,
                        'colegio_procedencia' => $validated['colegio_procedencia'] ?? null,
                    ], fn ($valor) => $valor !== null && $valor !== '');

                    if (! empty($datosPostulante['email'])) {
                        $emailEnUso = Postulante::where('email', $datosPostulante['email'])
                            ->where('id_postulante', '!=', $postulante->id_postulante)
                            ->exists();
                        if ($emailEnUso) {
                            throw ValidationException::withMessages(['email' => 'El correo electrónico ya está registrado.']);
                        }
                    }

                    if (! empty($datosPostulante)) {
                        $postulante->update($datosPostulante);
                    }
                }

                $codigoExpediente = $this->codigoEsVigente($expediente->codigo_expediente, $gestion)
                    ? $expediente->codigo_expediente
                    : $this->generarCodigoExpediente($gestion);

                $expediente->update([
                    'id_carrera' => $expediente->id_carrera,
                    'id_gestion' => $expediente->id_gestion,
                    'codigo_expediente' => $codigoExpediente,
                    'estado' => 'PRE_REGISTRADO',
                ]);

                if ($cambioCarrera && $expediente->carrera) {
                    RequisitosSnapshot::actualizarParaCarrera($expediente, $expediente->carrera);
                    Auditoria::registrar(
                        'CAMBIO_CARRERA_VENTANILLA',
                        'expedientes',
                        $expediente->id_expediente,
                        sprintf(
                            'Carrera cambiada en ventanilla de "%s" a "%s" (código PRE %s preservado).',
                            $carreraAnterior?->nombre ?? '—',
                            $expediente->carrera->nombre,
                            $expediente->codigo_preregistro ?? '—'
                        ),
                        $usuario?->id_usuario
                    );
                } else {
                    RequisitosSnapshot::congelar($expediente);
                    RequisitosSnapshot::sincronizarDocumentos($expediente);
                }

                $expediente->loadMissing(['postulante', 'carrera', 'gestion']);
                $this->guardarFicha($expediente, $validated['datos_formulario'] ?? [], $cambioCarrera);

                if ($debeAsignarGabinete) {
                    ArchivoFisicoSugerencia::guardarUbicacion($expediente, $datosGabinete, $usuario?->id_usuario);
                }

                event(new ExpedienteEstadoCambiado(
                    $expediente,
                    $estadoAnterior,
                    'PRE_REGISTRADO',
                    $usuario?->id_usuario,
                    $ip,
                    'Expediente formalizado desde ventanilla.'
                ));

                return $expediente;
            }

            $carrera = Carrera::where('id_carrera', $validated['id_carrera'])->where('activo', true)->first();
            if (! $carrera) {
                throw ValidationException::withMessages(['id_carrera' => 'La carrera seleccionada no está activa.']);
            }

            $idGestionSolicitada = $validated['id_gestion'] ?? null;
            if (! empty($idGestionSolicitada)) {
                $gestion = Gestion::where('id_gestion', $idGestionSolicitada)
                    ->where('activa', true)
                    ->first();
                if (! $gestion) {
                    throw ValidationException::withMessages(['id_gestion' => 'La gestión seleccionada no existe o no está activa.']);
                }
            } else {
                $gestion = GestionVigente::paraCarrera($carrera, null, true);
                if (! $gestion) {
                    $alternativa = GestionVigente::paraCarrera($carrera, null, false);
                    throw ValidationException::withMessages([
                        'id_gestion' => $alternativa
                            ? CalendarioGestion::mensajeNoVigente($alternativa)
                            : 'No hay una gestión académica vigente configurada para esta carrera.',
                    ]);
                }
            }

            if (! CalendarioGestion::esCompatible((string) $carrera->tipo, (string) $gestion->nombre, $carrera, (string) $gestion->tipo)) {
                throw ValidationException::withMessages([
                    'id_gestion' => CalendarioGestion::mensajeCompatibilidad((string) $carrera->tipo, (string) $gestion->nombre, $carrera),
                ]);
            }

            if (! CalendarioGestion::estaVigente($gestion)) {
                throw ValidationException::withMessages([
                    'id_gestion' => CalendarioGestion::mensajeNoVigente($gestion),
                ]);
            }

            $codigoExpediente = $this->generarCodigoExpediente($gestion);

            $existeEnGestion = Expediente::whereHas('postulante', fn ($q) => $q->where('ci', $validated['ci']))
                ->where('id_gestion', $gestion->id_gestion)
                ->exists();
            if ($existeEnGestion) {
                throw ValidationException::withMessages([
                    'ci' => 'El postulante con este C.I. ya cuenta con un expediente registrado en la gestión seleccionada.',
                ]);
            }

            $postulante = Postulante::where('ci', $validated['ci'])->first();
            if (! empty($validated['email'])) {
                $emailEnUso = Postulante::where('email', $validated['email'])
                    ->when($postulante, fn ($query) => $query->where('id_postulante', '!=', $postulante->id_postulante))
                    ->exists();
                if ($emailEnUso) {
                    throw ValidationException::withMessages(['email' => 'El correo electrónico ya está registrado.']);
                }
            }
            if (! $postulante) {
                $postulante = Postulante::create([
                    'ci' => $validated['ci'],
                    'nombres' => $validated['nombres'],
                    'apellidos' => $validated['apellidos'],
                    'email' => $validated['email'] ?? null,
                    'telefono' => $validated['telefono'] ?? null,
                    'colegio_procedencia' => $validated['colegio_procedencia'] ?? null,
                    'created_at' => now(),
                ]);
            }

            $expediente = Expediente::create([
                'id_postulante' => $postulante->id_postulante,
                'id_carrera' => $validated['id_carrera'],
                'id_gestion' => $gestion->id_gestion,
                'codigo_expediente' => $codigoExpediente,
                'codigo_preregistro' => null,
                'origen' => 'VENTANILLA',
                'estado' => 'PRE_REGISTRADO',
                'fecha_registro' => now(),
            ]);

            $expediente->loadMissing(['postulante', 'carrera', 'gestion']);
            $this->guardarFicha($expediente, $validated['datos_formulario'] ?? []);

            RequisitosSnapshot::congelar($expediente);
            RequisitosSnapshot::sincronizarDocumentos($expediente);

            if ($debeAsignarGabinete) {
                ArchivoFisicoSugerencia::guardarUbicacion($expediente, $datosGabinete, $usuario?->id_usuario);
            }

            event(new ExpedienteEstadoCambiado(
                $expediente,
                'NUEVO',
                'PRE_REGISTRADO',
                $usuario?->id_usuario,
                $ip,
                'Expediente registrado directamente en ventanilla.'
            ));

            return $expediente;
        });

        $expediente->load([
            'postulante',
            'carrera',
            'gestion',
            'formulario',
            'documentos.requisito',
            'ubicacion',
        ]);
        $ubicacionArchivo = $expediente->ubicacion
            ? ArchivoFisicoSugerencia::formatearUbicacion($expediente->ubicacion, $expediente)
            : null;
        $ubicacionSugerida = ArchivoFisicoSugerencia::paraExpediente($expediente);
        $expediente->setAttribute('ubicacion_archivo', $ubicacionArchivo);
        $expediente->setAttribute('ubicacion_sugerida', $ubicacionSugerida);

        return response()->json([
            'mensaje' => $ubicacionArchivo
                ? 'Expediente confirmado y ubicado en gabinete correctamente.'
                : 'Expediente confirmado correctamente.',
            'expediente' => $expediente,
            'ubicacion_archivo' => $ubicacionArchivo,
            'ubicacion_sugerida' => $ubicacionSugerida,
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'formulario',
            'documentos.requisito',
            'documentos.validador',
            'alertas',
        ])->find($id);

        if (! $expediente) {
            Auditoria::registrar(
                'consultar_expediente',
                'expedientes',
                'no-encontrado',
                'Consulta de detalle de expediente sin resultados.',
                $request->user()?->id_usuario,
                'FALLO'
            );

            return response()->json(['mensaje' => 'Expediente no encontrado.'], 404);
        }

        $expediente->setAttribute('estado_legible', EstadoExpediente::etiqueta($expediente->estado));
        $historial = HistorialExpediente::obtener($expediente);

        Auditoria::registrar(
            'consultar_expediente',
            'expedientes',
            $expediente->id_expediente,
            'Detalle e historial del expediente consultados desde el administrador.',
            $request->user()?->id_usuario
        );

        return response()->json([
            'expediente' => $expediente,
            'historial' => $historial,
            'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
        ]);
    }

    public function descargarPdf(Request $request, string $id)
    {
        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'formulario',
            'documentos.validador',
            'ordenesPago.conceptos',
            'ordenesPago.recibo',
        ])->findOrFail($id);

        $documentos = $expediente->documentos->map(fn ($documento) => [
            'nombre' => $documento->nombre_requisito_historico,
            'estado' => $documento->estado,
            'fecha_validacion' => optional($documento->fecha_validacion)->format('d/m/Y H:i'),
            'validador' => trim(($documento->validador?->nombres ?? '').' '.($documento->validador?->apellidos ?? '')) ?: null,
            'observacion' => $documento->observacion,
        ])->values()->all();

        $ordenes = $expediente->ordenesPago->map(fn ($orden) => [
            'numero_orden' => $orden->numero_orden,
            'estado' => $orden->estado,
            'monto_total' => number_format((float) $orden->monto_total, 2, '.', ''),
            'numero_recibo' => $orden->recibo?->numero_recibo,
            'estado_recibo' => $orden->recibo?->estado,
        ])->values()->all();

        $estadoLegible = EstadoExpediente::etiqueta($expediente->estado);
        $codigoQr = $expediente->codigo_expediente ?? $expediente->codigo_preregistro ?? $id;
        $urlQr = rtrim((string) config('app.url'), '/').'/consulta?codigo='.urlencode((string) $codigoQr);
        $qr = QrCodePng::base64($urlQr);

        $pdf = PDF::loadView('pdf.resumen_expediente', [
            'expediente' => $expediente,
            'documentos' => $documentos,
            'ordenes' => $ordenes,
            'estadoLegible' => $estadoLegible,
            'qr' => $qr,
            'generado' => now()->format('d/m/Y H:i'),
        ]);

        Auditoria::registrar(
            'descargar_resumen_expediente_pdf',
            'expedientes',
            $expediente->id_expediente,
            'Resumen PDF del expediente descargado desde seguimiento.',
            $request->user()?->id_usuario
        );

        $codigo = preg_replace('/[^A-Za-z0-9_-]/', '_', $expediente->codigo_expediente ?? $id);

        return $pdf->download("resumen-{$codigo}.pdf");
    }

    public function rechazar(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'motivo' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'motivo.required' => 'El motivo del rechazo es obligatorio.',
            'motivo.min' => 'El motivo del rechazo debe tener al menos 5 caracteres.',
            'motivo.max' => 'El motivo del rechazo no puede superar los 500 caracteres.',
        ]);

        $usuario = $request->user();
        $ip = $request->ip();
        $motivoLimpio = trim($validated['motivo']);
        $motivoDetalle = str_starts_with(mb_strtolower($motivoLimpio), 'rechazado en ventanilla')
            ? $motivoLimpio
            : "Rechazado en ventanilla: {$motivoLimpio}";

        $expediente = DB::transaction(function () use ($id, $motivoDetalle, $usuario, $ip): Expediente {
            $expediente = Expediente::with(['postulante', 'carrera', 'gestion', 'formulario'])
                ->lockForUpdate()
                ->findOrFail($id);

            $expediente->verificarNoCerrado();

            $estadoAnterior = $expediente->estado;
            $expediente->update(['estado' => 'OBSERVADO']);

            if ($expediente->formulario) {
                $expediente->formulario->update([
                    'estado' => 'OBSERVADO',
                    'observacion' => $motivoDetalle,
                ]);
            }

            Alerta::create([
                'id_expediente' => $expediente->id_expediente,
                'tipo' => 'FORMULARIO_OBSERVADO',
                'mensaje' => $motivoDetalle,
                'resuelta' => false,
                'created_at' => now(),
            ]);

            event(new ExpedienteEstadoCambiado(
                $expediente,
                $estadoAnterior,
                'OBSERVADO',
                $usuario?->id_usuario,
                $ip,
                $motivoDetalle
            ));

            Auditoria::registrar(
                'RECHAZAR_EXPEDIENTE',
                'expedientes',
                $expediente->id_expediente,
                $motivoDetalle,
                $usuario?->id_usuario
            );

            return $expediente;
        });

        $actualizado = $expediente->fresh(['postulante', 'carrera', 'gestion', 'formulario', 'ubicacion', 'documentos.requisito']);
        $actualizado->setAttribute('estado_legible', EstadoExpediente::etiqueta($actualizado->estado));

        return response()->json([
            'mensaje' => 'Expediente observado (rechazado en ventanilla).',
            'expediente' => $actualizado,
        ]);
    }

    private function guardarFicha(Expediente $expediente, array $entrante, bool $forzarCarrera = false): Formulario
    {
        $formulario = Formulario::firstOrNew(['id_expediente' => $expediente->id_expediente]);
        $anterior = $formulario->exists ? ($formulario->datos_json ?? []) : [];
        $mezclado = array_replace_recursive($anterior, $entrante);
        $datos = FichaUagrmData::paraExpediente($mezclado, $expediente->carrera, $expediente);

        if ($expediente->carrera) {
            if ($forzarCarrera) {
                $datos['carrera']['codigo_carrera'] = $expediente->carrera->codigo;
                $datos['carrera']['plan_carrera'] = $expediente->carrera->plan;
                $datos['carrera']['nombre_carrera'] = $expediente->carrera->nombre;
            } else {
                $datos['carrera']['codigo_carrera'] = trim((string) ($datos['carrera']['codigo_carrera'] ?? '')) ?: $expediente->carrera->codigo;
                $datos['carrera']['plan_carrera'] = trim((string) ($datos['carrera']['plan_carrera'] ?? '')) ?: $expediente->carrera->plan;
                $datos['carrera']['nombre_carrera'] = trim((string) ($datos['carrera']['nombre_carrera'] ?? '')) ?: $expediente->carrera->nombre;
            }
            $datos['carrera']['lugar_provincia_estudiar'] = trim((string) ($datos['carrera']['lugar_provincia_estudiar'] ?? '')) ?: 'Camiri';
        }

        if ($expediente->postulante) {
            $expediente->postulante->fill(FichaUagrmData::atributosPostulante($datos))->save();
        }

        $formulario->datos_json = $datos;
        $formulario->estado ??= 'PENDIENTE';
        $formulario->observacion = null;
        $formulario->created_at ??= now();
        $formulario->save();

        return $formulario;
    }

    private function codigoEsVigente(?string $codigo, ?Gestion $gestion = null): bool
    {
        $anio = CodigoGenerador::anioDesdeGestion($gestion);

        return $codigo !== null
            && preg_match('/^EXP-\d{4}-\d{3,}$/', $codigo) === 1
            && str_starts_with($codigo, "EXP-{$anio}-");
    }

    private function generarCodigoExpediente(?Gestion $gestion = null): string
    {
        return CodigoGenerador::siguienteParaGestion('EXP', $gestion);
    }
}
