import api from './api';

const opcionesFormData = { headers: { 'Content-Type': undefined } };

export async function getUsuarios() {
  const response = await api.get('/usuarios');
  console.log('[usuarioService] GET /api/usuarios response.data', response.data);
  return response;
}

export async function getRoles() {
  const response = await api.get('/roles');
  console.log('[usuarioService] GET /api/roles response.data', response.data);
  return response;
}

export async function crearRol(payload) {
  const { data } = await api.post('/roles', payload);
  return data;
}

export async function actualizarRol(id, payload) {
  const { data } = await api.put(`/roles/${id}`, payload);
  return data;
}

export async function eliminarRol(id) {
  const { data } = await api.delete(`/roles/${id}`);
  return data;
}

export async function crearUsuario(payload) {
  const { data } = await api.post('/usuarios', payload, opcionesFormData);
  return data;
}

export async function actualizarUsuario(id, payload) {
  const { data } = await api.post(`/usuarios/${id}`, payload, opcionesFormData);
  return data;
}

export async function desactivarUsuario(id) {
  const { data } = await api.delete(`/usuarios/${id}`);
  return data;
}
