import api from './api';

export async function getPermisos() {
  const { data } = await api.get('/permisos');
  return data.permisos ?? [];
}
