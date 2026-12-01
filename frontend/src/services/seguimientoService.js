import api from './api';

export async function buscarExpediente(termino) {
  const texto = String(termino ?? '').trim();

  if (!texto) return null;

  const { data: global } = await api.get('/buscar', { params: { q: texto } });
  const coincidencia = (global.resultados ?? []).find(
    (resultado) => resultado.tipo === 'EXPEDIENTE'
  );

  if (coincidencia) {
    const { data } = await api.get(`/expedientes/${coincidencia.id}`);
    return data.expediente;
  }

  const { data } = await api.get(`/expedientes/buscar/${encodeURIComponent(texto)}`);
  return data.expediente;
}

export async function getSeguimiento(idExpediente) {
  const { data } = await api.get(`/expedientes/${idExpediente}/seguimiento`);
  return data;
}

export async function cerrarExpediente(idExpediente) {
  const { data } = await api.post(`/expedientes/${idExpediente}/cerrar`);
  return data;
}

export async function reabrirExpediente(idExpediente, motivo) {
  const { data } = await api.post(`/expedientes/${idExpediente}/reabrir`, { motivo });
  return data;
}

export async function getAlertas() {
  const { data } = await api.get('/alertas');
  return data;
}

export async function resolverAlerta(idAlerta) {
  const { data } = await api.put(`/alertas/${idAlerta}/resolver`);
  return data;
}
