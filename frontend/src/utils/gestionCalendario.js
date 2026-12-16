export const PERMISOS_CONSULTA_GESTIONES = [
  'ver_catalogo',
  'ver_auditoria',
  'ver_dashboard',
  'ver_reportes_operativos',
  'ver_reportes_financieros',
  'ver_reportes_accesos',
  'ver_ventanilla',
];

export function etiquetaGestionFiltro(gestion) {
  if (!gestion) return '—';
  const tipo = gestion.tipo ? ` (${gestion.tipo === 'ANUAL' ? 'Anual' : 'Semestral'})` : '';
  const inactiva = gestion.activa === false ? ' · Inactiva' : '';
  return `${gestion.nombre}${tipo}${inactiva}`;
}

export function esMedicinaCarrera(carrera) {
  if (!carrera) return false;
  return (
    String(carrera.codigo ?? '').trim() === '129' ||
    /medicina/i.test(String(carrera.nombre ?? ''))
  );
}

export function extraerSemestreGestion(nombre) {
  const texto = String(nombre ?? '').trim();
  const matchSlash = texto.match(/^(1|2|I|II)\s*[/-]\s*(20\d{2})$/i);
  if (matchSlash) {
    const token = matchSlash[1].toUpperCase();
    return token === '2' || token === 'II' ? 2 : 1;
  }
  if (/^(20\d{2})$/.test(texto)) {
    return 1;
  }
  return null;
}

export function esGestionCompatibleConCarrera(gestion, carrera) {
  if (!carrera) return true;
  const semestre = extraerSemestreGestion(gestion?.nombre);
  if (semestre === null) return false;
  const tipoGestion = String(gestion?.tipo ?? '').trim().toUpperCase();
  if (esMedicinaCarrera(carrera)) {
    return semestre === 1 && (!tipoGestion || tipoGestion === 'ANUAL');
  }
  const tipo = String(carrera.tipo ?? 'SEMESTRAL').trim().toUpperCase();
  if (tipo === 'ANUAL') {
    return semestre === 1 && (!tipoGestion || tipoGestion === 'ANUAL');
  }
  return (semestre === 1 || semestre === 2) && (!tipoGestion || tipoGestion === 'SEMESTRAL');
}

function hoyLocalIso() {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function esGestionVigente(gestion) {
  if (!gestion) return false;
  if (typeof gestion.vigente === 'boolean') return gestion.vigente;
  if (gestion.es_vigente_manual === true) return true;
  const inicio = gestion.fecha_inicio ? String(gestion.fecha_inicio).slice(0, 10) : '';
  const fin = gestion.fecha_fin ? String(gestion.fecha_fin).slice(0, 10) : '';
  if (!inicio || !fin) return false;
  const hoy = hoyLocalIso();
  return hoy >= inicio && hoy <= fin;
}

export function esGestionVencida(gestion) {
  if (!gestion) return false;
  if (gestion.es_vigente_manual === true) return false;
  const fin = gestion.fecha_fin ? String(gestion.fecha_fin).slice(0, 10) : '';
  if (!fin) return false;
  return hoyLocalIso() > fin;
}

export function formatearFechaCorta(valor) {
  if (!valor) return '—';
  const iso = String(valor).slice(0, 10);
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(valor);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatearRangoGestion(gestion) {
  if (!gestion?.fecha_inicio || !gestion?.fecha_fin) return 'Sin fechas';
  return `${formatearFechaCorta(gestion.fecha_inicio)} – ${formatearFechaCorta(gestion.fecha_fin)}`;
}

export function filtrarGestionesCompatibles(gestiones, carrera) {
  const lista = Array.isArray(gestiones) ? gestiones : [];
  if (!carrera) return lista;
  return lista.filter((g) => esGestionCompatibleConCarrera(g, carrera));
}

export function seleccionarGestionPreferida(gestiones, carrera) {
  const compatibles = filtrarGestionesCompatibles(gestiones, carrera);
  if (compatibles.length === 0) return null;

  const vigentes = compatibles.filter((g) => esGestionVigente(g));
  const pool = vigentes.length > 0 ? vigentes : compatibles;

  if (!carrera) return pool[0];
  const tipoObjetivo = String(carrera.tipo ?? 'SEMESTRAL').trim().toUpperCase() === 'ANUAL'
    ? 'ANUAL'
    : 'SEMESTRAL';

  return (
    pool.find((g) => String(g.tipo ?? 'SEMESTRAL').trim().toUpperCase() === tipoObjetivo) ??
    pool[0]
  );
}
