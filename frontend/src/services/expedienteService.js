import api from './api';

export const buscarPorCi = (ci) => api.get(`/expedientes/buscar/${encodeURIComponent(ci)}`).then((r) => r.data.expediente);
export const confirmarExpediente = (data) => api.post('/expedientes/confirmar', data).then((r) => r.data);
export const getOpcionesVentanilla = () => api.get('/ventanilla/catalogo').then((r) => r.data);
export const getExpediente = (id) => api.get(`/expedientes/${id}`).then((r) => r.data.expediente);
export const getDocumentos = (id) => api.get(`/expedientes/${id}/documentos`).then((r) => r.data);
export const marcarDocumentoRecibido = (id, recibido_fisico) =>
  api.put(`/documentos/${id}/recibido`, { recibido_fisico }).then((r) => r.data);
export const validarDocumento = (id) => api.put(`/documentos/${id}/validar`).then((r) => r.data);
export const observarDocumento = (id, motivo) => api.put(`/documentos/${id}/observar`, { observacion: motivo }).then((r) => r.data);
export const aprobarFormulario = (idExpediente) =>
  api.put(`/expedientes/${idExpediente}/formulario/aprobar`).then((r) => r.data);
