import api from './api';

export async function getPermisos() {
  const response = await api.get('/permisos');
  console.log('[permisoService] GET /api/permisos response.data', response.data);
  return response;
}
