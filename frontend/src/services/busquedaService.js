import api from './api';

export async function buscarGlobal(q) {
  const { data } = await api.get('/buscar', { params: { q } });
  return data.resultados ?? [];
}
