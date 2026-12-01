import api from './api';

export async function getReporteFinancieros(params = {}) {
  const { data } = await api.get('/reportes/financieros', { params });
  return data;
}

export async function getReporteAccesos(params = {}) {
  const { data } = await api.get('/reportes/accesos', { params });
  return data;
}

function descargarArchivo(blob, nombreArchivo) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}

function extraerNombreContentDisposition(headers, porDefecto) {
  const disp = headers?.['content-disposition'] || headers?.['Content-Disposition'] || '';
  const matchUtf = /filename\*=UTF-8''([^;]+)/i.exec(disp);
  if (matchUtf?.[1]) {
    try {
      return decodeURIComponent(matchUtf[1].trim().replace(/^["']|["']$/g, ''));
    } catch {
      return matchUtf[1].trim();
    }
  }
  const match = /filename="?([^";]+)"?/i.exec(disp);
  if (match?.[1]) return match[1].trim();
  return porDefecto;
}

export async function getReporteOperativos(params = {}) {
  const { data } = await api.get('/reportes/operativos', { params });
  return data;
}

export async function exportarReporteExcel(tipo, params = {}) {
  const nombre = tipo === 'financieros' ? 'reporte-financiero.xlsx' : 'reporte-operativo.xlsx';
  const { data } = await api.get(`/reportes/${tipo}/excel`, { params, responseType: 'blob' });
  descargarArchivo(data, nombre);
}

export async function exportarReportePdf(tipo, params = {}) {
  const nombre = tipo === 'financieros' ? 'reporte-financiero.pdf' : 'reporte-operativo.pdf';
  const { data } = await api.get(`/reportes/${tipo}/pdf`, { params, responseType: 'blob' });
  descargarArchivo(data, nombre);
}

export async function exportarExpedientesExcel(params = {}, nombreGestion = '') {
  const limpios = Object.fromEntries(
    Object.entries(params ?? {}).filter(([, valor]) => valor !== undefined && valor !== null && String(valor).trim() !== '')
  );
  const respuesta = await api.get('/reportes/expedientes/excel', {
    params: limpios,
    responseType: 'blob',
  });
  const slugGestion = (nombreGestion || 'Todas')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Todas';
  const hoy = new Date().toISOString().slice(0, 10);
  const nombrePorDefecto = `Expedientes_FICH_${slugGestion}_${hoy}.xlsx`;
  const nombreFinal = extraerNombreContentDisposition(respuesta.headers, nombrePorDefecto);
  descargarArchivo(respuesta.data, nombreFinal);
  return nombreFinal;
}

export async function exportarExpedientesPdf(params = {}) {
  const { data } = await api.get('/reportes/expedientes/pdf', { params, responseType: 'blob' });
  descargarArchivo(data, 'reporte-operativo.pdf');
}
