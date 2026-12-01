import api, { API_BASE_URL } from './api';

function contieneArchivo(valor) {
  if (valor instanceof File) return true;
  if (Array.isArray(valor)) return valor.some(contieneArchivo);
  if (valor && typeof valor === 'object') return Object.values(valor).some(contieneArchivo);
  return false;
}

function appendFormData(formData, clave, valor) {
  if (valor === undefined || valor === null) return;
  if (valor instanceof File) {
    formData.append(clave, valor, valor.name);
  } else if (Array.isArray(valor)) {
    valor.forEach((item, indice) => appendFormData(formData, `${clave}[${indice}]`, item));
  } else if (typeof valor === 'object') {
    Object.entries(valor).forEach(([hijo, item]) => appendFormData(formData, `${clave}[${hijo}]`, item));
  } else {
    formData.append(clave, valor);
  }
}

export const registrarPreregistro = (datos) => {
  if (contieneArchivo(datos)) {
    const formData = new FormData();
    Object.entries(datos).forEach(([clave, valor]) => appendFormData(formData, clave, valor));
    return api.post('/preregistro', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  }
  return api.post('/preregistro', datos).then((r) => r.data);
};

export const consultarEstado = (ci, codigo) =>
  api
    .get('/consulta/estado', {
      params: {
        ci,
        codigo,
      },
    })
    .then((r) => r.data);

export const consultarEstadoPorCodigo = (codigo, ci) =>
  api
    .get('/consulta/estado-publico', {
      params: {
        ci,
        codigo,
      },
    })
    .then((r) => r.data);

export const urlComprobantePublico = (codigo, ci) =>
  `${API_BASE_URL}/consulta/${encodeURIComponent(codigo)}/pdf?ci=${encodeURIComponent(ci ?? '')}`;

export const urlFichaPublica = (codigo, ci) =>
  `${API_BASE_URL}/preregistro/${encodeURIComponent(codigo)}/ficha-pdf?ci=${encodeURIComponent(ci ?? '')}`;

export const simularPagoPublico = ({ ci, codigo, id_orden_pago, numero_orden }) =>
  api
    .post('/consulta/simular-pago', {
      ci,
      codigo,
      id_orden_pago,
      numero_orden,
    })
    .then((r) => r.data);

export const corregirObservacionPublica = ({ ci, codigo, id_documento = null, archivo = null, aclaracion = '' }) => {
  const formData = new FormData();
  formData.append('ci', ci);
  formData.append('codigo', codigo);
  if (id_documento) formData.append('id_documento', id_documento);
  if (archivo) formData.append('archivo', archivo, archivo.name);
  if (aclaracion && aclaracion.trim()) formData.append('aclaracion', aclaracion.trim());

  return api
    .post('/preregistro/subsanar', formData, { headers: { 'Content-Type': undefined } })
    .then((r) => r.data);
};
