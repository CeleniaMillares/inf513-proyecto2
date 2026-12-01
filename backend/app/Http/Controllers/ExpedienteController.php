<?php

namespace App\Http\Controllers;

use App\Events\ExpedienteEstadoCambiado;
use App\Models\Auditoria;
use App\Models\Carrera;
use App\Models\Expediente;
use App\Models\Formulario;
use App\Models\Gestion;
use App\Models\Postulante;
use App\Models\TipoTramite;
use App\Support\ArchivoFisicoSugerencia;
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
            'tipoTramite.requisitos',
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
        $query = Expediente::with(['postulante', 'carrera', 'gestion']);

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
            'total' => $preregistros->count(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $query = Expediente::with(['postulante', 'carrera', 'gestion', 'ubicacion', 'formulario']);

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

            $expedientes = $query->orderByDesc('fecha_registro')->limit(50)->get();
        } else {
            $expedientes = $query->orderByDesc('fecha_registro')->limit(10)->get();
        }

        $items = $expedientes->map(function (Expediente $expediente): array {
            $postulante = $expediente->postulante;
            $carrera = $expediente->carrera;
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
                'estado' => $expediente->estado,
                'estado_legible' => EstadoExpediente::etiqueta($expediente->estado),
                'fecha_registro' => optional($expediente->fecha_registro)->toIso8601String(),
                'ubicacion_archivo' => $ubicacionArchivo,
            ];
        })->values();

        return response()->json([
            'expedientes' => $items,
            'total' => $items->count(),
            'modo' => $q !== '' ? 'busqueda' : 'recientes',
            'termino' => $q,
        ]);
    }

    public function opcionesVentanilla(): JsonResponse
    {
        return response()->json([
            'carreras' => Carrera::where('activo', true)->orderBy('nombre')->get(['id_carrera', 'codigo', 'plan', 'nombre', 'tipo']),
            'gestiones' => Gestion::where('activa', true)
                ->orderByDesc('fecha_inicio')
                ->orderByDesc('created_at')
                ->get(['id_gestion', 'nombre', 'tipo', 'fecha_inicio', 'fecha_fin']),
            'tipos_tramite' => TipoTramite::where('activo', true)->orderBy('nombre')->get(['id_tipo_tramite', 'nombre']),
        ]);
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
            'id_carrera' => ['required_without:id_expediente', 'uuid', 'exists:carreras,id_carrera'],
            'id_gestion' => ['nullable', 'uuid', 'exists:gestiones,id_gestion'],
            'id_tipo_tramite' => ['nullable', 'uuid', 'exists:tipos_tramite,id_tipo_tramite'],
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
                $expediente = Expediente::with('tipoTramite.requisitos')
                    ->lockForUpdate()
                    ->findOrFail($validated['id_expediente']);

                $expediente->verificarNoCerrado();

                Carrera::validarCupo($expediente->id_carrera, $expediente->id_gestion);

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

                $codigoExpediente = $this->codigoEsVigente($expediente->codigo_expediente)
                    ? $expediente->codigo_expediente
                    : $this->generarCodigoExpediente();

                $expediente->update([
                    'codigo_expediente' => $codigoExpediente,
                    'estado' => 'PRE_REGISTRADO',
                ]);

                RequisitosSnapshot::congelar($expediente);
                RequisitosSnapshot::sincronizarDocumentos($expediente);
                $expediente->loadMissing(['postulante', 'carrera', 'gestion']);
                $this->guardarFicha($expediente, $validated['datos_formulario'] ?? []);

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

            $gestion = GestionVigente::paraCarrera($carrera, $validated['id_gestion'] ?? null);
            if (! $gestion) {
                throw ValidationException::withMessages(['id_gestion' => 'No hay una gestión académica activa configurada para esta carrera.']);
            }

            $tipoTramite = ! empty($validated['id_tipo_tramite'])
                ? TipoTramite::where('id_tipo_tramite', $validated['id_tipo_tramite'])->where('activo', true)->first()
                : RequisitosSnapshot::tipoTramiteOficial();
            if (! $tipoTramite) {
                throw ValidationException::withMessages(['id_tipo_tramite' => 'No hay un trámite oficial de Ingreso Libre activo configurado.']);
            }

            $codigoExpediente = $this->generarCodigoExpediente();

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

            Carrera::validarCupo($validated['id_carrera'], $gestion->id_gestion);

            $expediente = Expediente::create([
                'id_postulante' => $postulante->id_postulante,
                'id_carrera' => $validated['id_carrera'],
                'id_gestion' => $gestion->id_gestion,
                'id_tipo_tramite' => $tipoTramite->id_tipo_tramite,
                'codigo_expediente' => $codigoExpediente,
                'codigo_preregistro' => null,
                'origen' => 'VENTANILLA',
                'estado' => 'PRE_REGISTRADO',
                'fecha_registro' => now(),
            ]);

            $expediente->loadMissing(['postulante', 'carrera', 'gestion']);
            $this->guardarFicha($expediente, $validated['datos_formulario'] ?? []);

            $expediente->load('tipoTramite.requisitos');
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
            'tipoTramite',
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
            'tipoTramite',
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
            'tipoTramite',
            'formulario',
            'documentos.validador',
            'ordenesPago.detalles.concepto',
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

    public function descargarFichaPdf(Request $request, string $id)
    {
        $expediente = Expediente::with([
            'postulante',
            'carrera',
            'gestion',
            'formulario',
        ])->findOrFail($id);
        $datos = FichaUagrmData::paraExpediente(
            $expediente->formulario?->datos_json ?? [],
            $expediente->carrera,
            $expediente
        );
        $pdf = PDF::loadView('pdf.ficha_uagrm', [
            'expediente' => $expediente,
            'datos' => $datos,
            'generado' => now()->format('d/m/Y'),
        ])->setPaper('a4', 'portrait');

        Auditoria::registrar(
            'DESCARGAR_FICHA_UAGRM',
            'expedientes',
            $expediente->id_expediente,
            'Ficha oficial UAGRM descargada desde ventanilla/cotejo.',
            $request->user()?->id_usuario
        );

        $codigo = preg_replace('/[^A-Za-z0-9_-]/', '_', $expediente->codigo_expediente ?? $id);

        return $pdf->download("ficha-uagrm-{$codigo}.pdf");
    }

    private function guardarFicha(Expediente $expediente, array $entrante): Formulario
    {
        $formulario = Formulario::firstOrNew(['id_expediente' => $expediente->id_expediente]);
        $anterior = $formulario->exists ? ($formulario->datos_json ?? []) : [];
        $mezclado = array_replace_recursive($anterior, $entrante);
        $datos = FichaUagrmData::paraExpediente($mezclado, $expediente->carrera, $expediente);

        if ($expediente->carrera) {
            $datos['carrera']['codigo_carrera'] = trim((string) ($datos['carrera']['codigo_carrera'] ?? '')) ?: $expediente->carrera->codigo;
            $datos['carrera']['plan_carrera'] = trim((string) ($datos['carrera']['plan_carrera'] ?? '')) ?: $expediente->carrera->plan;
            $datos['carrera']['nombre_carrera'] = trim((string) ($datos['carrera']['nombre_carrera'] ?? '')) ?: $expediente->carrera->nombre;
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

    private function codigoEsVigente(?string $codigo): bool
    {
        return $codigo !== null
            && preg_match('/^EXP-\d{4}-\d{3,}$/', $codigo) === 1
            && str_starts_with($codigo, 'EXP-'.now()->format('Y').'-');
    }

    private function generarCodigoExpediente(): string
    {
        return CodigoGenerador::siguiente('EXP');
    }
}
