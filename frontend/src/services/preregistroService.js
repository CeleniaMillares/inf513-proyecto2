import api from './api';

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

export const consultarEstadoPorCodigo = (codigo) =>
  api
    .get('/consulta/estado-publico', {
      params: {
        codigo,
      },
    })
    .then((r) => r.data);

export const urlComprobantePublico = (codigo) =>
  `http://localhost:8001/api/consulta/${encodeURIComponent(codigo)}/pdf`;
