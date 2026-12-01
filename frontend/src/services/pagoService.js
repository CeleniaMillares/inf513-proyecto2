import api from './api';

export async function getConceptosPago() {
  const { data } = await api.get('/conceptos-pago');
  return data.conceptos_pago ?? [];
}

export async function getOrdenesPago() {
  const { data } = await api.get('/ordenes-pago');
  return data.ordenes_pago ?? [];
}

export async function getOrdenPago(idOrden) {
  const { data } = await api.get(`/ordenes-pago/${idOrden}`);
  return data.orden_pago;
}

export async function generarOrden(payload) {
  const { data } = await api.post('/ordenes-pago', payload);
  return data;
}

export async function registrarRecibo(idOrden, payload) {
  const { data } = await api.post(`/ordenes-pago/${idOrden}/recibo`, payload);
  return data;
}

export async function confirmarPagoOrden(idOrden, numeroRecibo = '') {
  const { data } = await api.post(`/ordenes-pago/${idOrden}/confirmar-pago`, {
    numero_recibo: numeroRecibo?.trim() || null,
  });
  return data;
}

export async function validarRecibo(idRecibo) {
  const { data } = await api.put(`/recibos/${idRecibo}/validar`);
  return data;
}

export async function observarRecibo(idRecibo, motivo) {
  const { data } = await api.put(`/recibos/${idRecibo}/observar`, { motivo });
  return data;
}

export async function corregirRecibo(idRecibo, cambios) {
  const { data } = await api.put(`/recibos/${idRecibo}/corregir`, cambios);
  return data;
}

export async function anularOrden(idOrden, motivo) {
  const { data } = await api.put(`/ordenes-pago/${idOrden}/anular`, { motivo });
  return data;
}

async function getExpediente(idExpediente) {
  const { data } = await api.get(`/expedientes/${idExpediente}`);
  return data.expediente ?? null;
}

export async function buscarExpediente(termino) {
  const valor = termino.trim();

  if (!valor) return null;

  const { data } = await api.get('/buscar', { params: { q: valor } });
  const resultados = data.resultados ?? [];

  const expediente = resultados.find((resultado) => resultado.tipo === 'EXPEDIENTE');
  if (expediente) {
    return getExpediente(expediente.id);
  }

  const postulante = resultados.find((resultado) => resultado.tipo === 'POSTULANTE');
  if (postulante) {
    const ci = postulante.detalle.replace(/^CI:\s*/, '');
    const { data: busqueda } = await api.get(
      `/expedientes/buscar/${encodeURIComponent(ci)}`
    );
    return busqueda.expediente ?? null;
  }

  return null;
}
