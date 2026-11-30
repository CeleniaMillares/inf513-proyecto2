import api from './api';

export async function getConceptosPagoAdmin() {
  const { data } = await api.get('/conceptos-pago/admin');
  return data.conceptos_pago ?? [];
}

export async function crearConceptoPago(payload) {
  const { data } = await api.post('/conceptos-pago', payload);
  return data;
}

export async function actualizarConceptoPago(id, payload) {
  const { data } = await api.put(`/conceptos-pago/${id}`, payload);
  return data;
}

export async function desactivarConceptoPago(id) {
  const { data } = await api.delete(`/conceptos-pago/${id}`);
  return data;
}
