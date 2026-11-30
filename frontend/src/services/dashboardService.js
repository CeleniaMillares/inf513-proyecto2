import api from './api';

export async function getDashboard(params = {}) {
  const { data } = await api.get('/dashboard', { params });
  return data;
}
