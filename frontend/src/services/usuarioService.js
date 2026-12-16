import api from './api';

const opcionesFormData = { headers: { 'Content-Type': undefined } };
let promesaUsuariosEnVuelo = null;
let promesaRolesEnVuelo = null;

export async function getUsuarios() {
  if (promesaUsuariosEnVuelo) {
    return promesaUsuariosEnVuelo;
  }

  promesaUsuariosEnVuelo = api.get('/usuarios').finally(() => {
    promesaUsuariosEnVuelo = null;
  });

  return promesaUsuariosEnVuelo;
}

export async function getRoles() {
  if (promesaRolesEnVuelo) {
    return promesaRolesEnVuelo;
  }

  promesaRolesEnVuelo = api.get('/roles').finally(() => {
    promesaRolesEnVuelo = null;
  });

  return promesaRolesEnVuelo;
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
