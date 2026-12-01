import api from './api';

export async function getPerfil() {
  const { data } = await api.get('/perfil');
  return data;
}

export async function updatePerfil(data) {
  const { data: respuesta } = await api.put('/perfil', data);
  return respuesta;
}

export async function updatePassword(data) {
  const { data: respuesta } = await api.put('/perfil/password', data);
  return respuesta;
}

export async function updateFoto(formData) {
  const { data: respuesta } = await api.post('/perfil/foto', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return respuesta;
}
