import api from './api';

export const getCarreras = () => api.get('/catalogo/carreras').then((r) => r.data.carreras);
export const getGestiones = () => api.get('/catalogo/gestiones').then((r) => r.data.gestiones);
export const getTiposTramite = () => api.get('/catalogo/tipos-tramite').then((r) => r.data.tipos_tramite);
export const getRequisitos = () => api.get('/catalogo/requisitos').then((r) => r.data.requisitos);
export const getRequisitosPorCarrera = (idCarrera) =>
  api.get(`/carreras/${idCarrera}/requisitos`).then((r) => r.data);

// Protegidos
export const crearCarrera = (data) => api.post('/carreras', data).then((r) => r.data);
export const actualizarCarrera = (id, data) => api.put(`/carreras/${id}`, data).then((r) => r.data);
export const desactivarCarrera = (id) => api.delete(`/carreras/${id}`).then((r) => r.data);

export const crearGestion = (data) => api.post('/gestiones', data).then((r) => r.data);
export const actualizarGestion = (id, data) => api.put(`/gestiones/${id}`, data).then((r) => r.data);
export const desactivarGestion = (id) => api.delete(`/gestiones/${id}`).then((r) => r.data);

export const crearTipoTramite = (data) => api.post('/tipos-tramite', data).then((r) => r.data);
export const actualizarTipoTramite = (id, data) => api.put(`/tipos-tramite/${id}`, data).then((r) => r.data);
export const desactivarTipoTramite = (id) => api.delete(`/tipos-tramite/${id}`).then((r) => r.data);

export const crearRequisito = (data) => api.post('/admin/requisitos', data).then((r) => r.data);
export const actualizarRequisito = (id, data) => api.put(`/admin/requisitos/${id}`, data).then((r) => r.data);
export const desactivarRequisito = (id) => api.delete(`/admin/requisitos/${id}`).then((r) => r.data);

export const getCarrerasAdmin = () => api.get('/carreras').then((r) => r.data.carreras);
export const getGestionesAdmin = () => api.get('/gestiones').then((r) => r.data.gestiones);
export const getTiposTramiteAdmin = () => api.get('/tipos-tramite').then((r) => r.data.tipos_tramite);
export const getRequisitosAdmin = () => api.get('/admin/requisitos').then((r) => r.data.requisitos);
export const getRequisitosCarreraAdmin = (idCarrera) =>
  api.get(`/admin/carreras/${idCarrera}/requisitos`).then((r) => r.data);
export const sincronizarRequisitosCarrera = (idCarrera, requisitos) =>
  api.put(`/admin/carreras/${idCarrera}/requisitos`, { requisitos }).then((r) => r.data);

