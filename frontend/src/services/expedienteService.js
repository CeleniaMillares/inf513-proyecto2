import api from './api';

const TTL_OPCIONES_MS = 5 * 60 * 1000;
let cacheOpcionesVentanilla = null;
let promesaOpcionesEnVuelo = null;

export const buscarPorCi = (ci) =>
  api.get(`/expedientes/buscar/${encodeURIComponent(ci)}`).then((r) => r.data.expediente);

export const confirmarExpediente = (data) =>
  api.post('/expedientes/confirmar', data).then((r) => r.data);

export const getPreregistrosVentanilla = (q = '') =>
  api
    .get('/ventanilla/preregistros', { params: q ? { q } : {} })
    .then((r) => r.data);

export const getExpedientes = (q = '') =>
  api.get('/expedientes', { params: q ? { q } : {} }).then((r) => r.data);

export const getOpcionesVentanilla = () => {
  if (cacheOpcionesVentanilla && Date.now() - cacheOpcionesVentanilla.ts < TTL_OPCIONES_MS) {
    return Promise.resolve(cacheOpcionesVentanilla.data);
  }
  if (!promesaOpcionesEnVuelo) {
    promesaOpcionesEnVuelo = api
      .get('/ventanilla/catalogo')
      .then((r) => {
        cacheOpcionesVentanilla = { ts: Date.now(), data: r.data };
        return r.data;
      })
      .finally(() => {
        promesaOpcionesEnVuelo = null;
      });
  }
  return promesaOpcionesEnVuelo;
};

export const getExpediente = (id) =>
  api.get(`/expedientes/${id}`).then((r) => r.data.expediente);

export const getDocumentos = (id) =>
  api.get(`/expedientes/${id}/documentos`).then((r) => r.data);

export const marcarDocumentoRecibido = (id, recibido_fisico) =>
  api.put(`/documentos/${id}/recibido`, { recibido_fisico }).then((r) => r.data);

export const validarDocumento = (id, opciones = {}) =>
  api.put(`/documentos/${id}/validar`, opciones).then((r) => r.data);

export const observarDocumento = (id, motivo) =>
  api.put(`/documentos/${id}/observar`, { observacion: motivo }).then((r) => r.data);

export const aprobarFormulario = (idExpediente) =>
  api.put(`/expedientes/${idExpediente}/formulario/aprobar`).then((r) => r.data);

export const observarFormulario = (idExpediente, observacion) =>
  api.post(`/expedientes/${idExpediente}/formulario/observar`, { observacion }).then((r) => r.data);

export const actualizarFormulario = (idExpediente, datos_json) =>
  api.put(`/expedientes/${idExpediente}/formulario`, { datos_json }).then((r) => r.data);

export const adjuntarDocumento = (idDocumento, archivo) => {
  const formData = new FormData();
  formData.append('archivo', archivo);
  return api
    .post(`/documentos/${idDocumento}/adjuntar`, formData, {
      headers: { 'Content-Type': undefined },
    })
    .then((r) => r.data);
};

export const crearDocumentoAdicional = (idExpediente, datos) => {
  const formData = new FormData();
  formData.append('nombre', datos.nombre);
  if (datos.archivo) formData.append('archivo', datos.archivo);
  return api
    .post(`/expedientes/${idExpediente}/documentos-adicionales`, formData, {
      headers: { 'Content-Type': undefined },
    })
    .then((r) => r.data);
};
