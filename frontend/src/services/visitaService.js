import api from './api';

export async function getTotalVisitas() {
  const { data } = await api.get('/visitas/total');
  return data.total;
}
