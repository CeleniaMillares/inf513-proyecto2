import api from './api';

export async function getPermisos() {
  const response = await api.get('/permisos');
  return response;
}
