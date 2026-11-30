import api from './api';

export async function getPostulantes({ q = '', page = 1, perPage = 15 } = {}) {
  const { data } = await api.get('/postulantes', {
    params: { q, page, per_page: perPage },
  });

  return {
    postulantes: data.postulantes ?? [],
    paginacion: data.paginacion ?? null,
  };
}

export async function crearPostulante(payload) {
  const { data } = await api.post('/postulantes', payload);
  return data;
}

export async function actualizarPostulante(id, payload) {
  const { data } = await api.put(`/postulantes/${id}`, payload);
  return data;
}
