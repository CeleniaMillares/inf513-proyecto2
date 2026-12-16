import api from './api';

const TTL_CATALOGO_MS = 5 * 60 * 1000;
const cacheCatalogo = new Map();
const enVueloCatalogo = new Map();

function obtenerConCache(clave, fetcher) {
  const guardado = cacheCatalogo.get(clave);
  if (guardado && Date.now() - guardado.ts < TTL_CATALOGO_MS) {
    return Promise.resolve(guardado.data);
  }

  if (!enVueloCatalogo.has(clave)) {
    const promesa = fetcher()
      .then((data) => {
        cacheCatalogo.set(clave, { ts: Date.now(), data });
        return data;
      })
      .finally(() => {
        enVueloCatalogo.delete(clave);
      });

    enVueloCatalogo.set(clave, promesa);
  }

  return enVueloCatalogo.get(clave);
}

function invalidarCacheCatalogo(prefijo = '') {
  if (!prefijo) {
    cacheCatalogo.clear();
    return;
  }
  for (const clave of Array.from(cacheCatalogo.keys())) {
    if (clave.startsWith(prefijo)) {
      cacheCatalogo.delete(clave);
    }
  }
}

export const getCarreras = () =>
  obtenerConCache('carreras:public', () => api.get('/catalogo/carreras').then((r) => r.data.carreras));

export const getGestiones = () =>
  obtenerConCache('gestiones:public', () => api.get('/catalogo/gestiones').then((r) => r.data.gestiones));

export const getRequisitos = () =>
  obtenerConCache('requisitos:public', () => api.get('/catalogo/requisitos').then((r) => r.data.requisitos));

export const getRequisitosPorCarrera = (idCarrera) =>
  obtenerConCache(`carrera-req:${idCarrera}`, () =>
    api.get(`/carreras/${idCarrera}/requisitos`).then((r) => r.data)
  );

// Protegidos
export const crearCarrera = (data) =>
  api.post('/carreras', data).then((r) => {
    invalidarCacheCatalogo('carreras');
    invalidarCacheCatalogo('carrera-req');
    return r.data;
  });

export const actualizarCarrera = (id, data) =>
  api.put(`/carreras/${id}`, data).then((r) => {
    invalidarCacheCatalogo('carreras');
    invalidarCacheCatalogo('carrera-req');
    return r.data;
  });

export const desactivarCarrera = (id) =>
  api.delete(`/carreras/${id}`).then((r) => {
    invalidarCacheCatalogo('carreras');
    invalidarCacheCatalogo('carrera-req');
    return r.data;
  });

export const crearGestion = (data) =>
  api.post('/gestiones', data).then((r) => {
    invalidarCacheCatalogo('gestiones');
    return r.data;
  });

export const actualizarGestion = (id, data) =>
  api.put(`/gestiones/${id}`, data).then((r) => {
    invalidarCacheCatalogo('gestiones');
    return r.data;
  });

export const desactivarGestion = (id) =>
  api.delete(`/gestiones/${id}`).then((r) => {
    invalidarCacheCatalogo('gestiones');
    return r.data;
  });

export const crearRequisito = (data) =>
  api.post('/admin/requisitos', data).then((r) => {
    invalidarCacheCatalogo();
    return r.data;
  });

export const actualizarRequisito = (id, data) =>
  api.put(`/admin/requisitos/${id}`, data).then((r) => {
    invalidarCacheCatalogo();
    return r.data;
  });

export const desactivarRequisito = (id) =>
  api.delete(`/admin/requisitos/${id}`).then((r) => {
    invalidarCacheCatalogo();
    return r.data;
  });

export const getCarrerasAdmin = () =>
  obtenerConCache('carreras:admin', () => api.get('/carreras').then((r) => r.data.carreras));

export const getGestionesAdmin = () =>
  obtenerConCache('gestiones:admin', () => api.get('/gestiones').then((r) => r.data.gestiones));

export const getRequisitosAdmin = () =>
  obtenerConCache('requisitos:admin', () => api.get('/admin/requisitos').then((r) => r.data.requisitos));

export const getRequisitosCarreraAdmin = (idCarrera) =>
  obtenerConCache(`carrera-req-admin:${idCarrera}`, () =>
    api.get(`/admin/carreras/${idCarrera}/requisitos`).then((r) => r.data)
  );

export const sincronizarRequisitosCarrera = (idCarrera, requisitos) =>
  api.put(`/admin/carreras/${idCarrera}/requisitos`, { requisitos }).then((r) => {
    invalidarCacheCatalogo('carreras');
    invalidarCacheCatalogo('carrera-req');
    return r.data;
  });

export const getVigenteCalendario = (fecha) =>
  api
    .get('/gestiones/vigente-calendario', { params: fecha ? { fecha } : undefined })
    .then((r) => r.data);

export const sincronizarVigente = (payload = {}) =>
  api.post('/gestiones/sincronizar-vigente', payload).then((r) => {
    invalidarCacheCatalogo('gestiones');
    return r.data;
  });
