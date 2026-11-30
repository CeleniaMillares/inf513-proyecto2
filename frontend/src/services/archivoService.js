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

export async function registrarUbicacion(payload) {
  const { data } = await api.post('/archivo/ubicacion', payload);
  return data;
}

export async function getUbicacion(idExpediente) {
  const { data } = await api.get(`/archivo/ubicacion/${idExpediente}`);
  return data;
}

export async function registrarPrestamo(payload) {
  const { data } = await api.post('/archivo/prestamo', payload);
  return data;
}

export async function registrarDevolucion(idPrestamo) {
  const { data } = await api.put(`/archivo/devolucion/${idPrestamo}`);
  return data;
}
