import api from './api';

export async function getReporteOperativos() {
  const { data } = await api.get('/reportes/operativos');
  return data;
}

export async function getReporteFinancieros() {
  const { data } = await api.get('/reportes/financieros');
  return data;
}

export async function getReporteAccesos() {
  const { data } = await api.get('/reportes/accesos');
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

export async function exportarExpedientesExcel() {
  const { data } = await api.get('/reportes/expedientes/excel', { responseType: 'blob' });
  descargarArchivo(data, 'expedientes.xlsx');
}

export async function exportarExpedientesPdf() {
  const { data } = await api.get('/reportes/expedientes/pdf', { responseType: 'blob' });
  descargarArchivo(data, 'reporte-expedientes.pdf');
}
