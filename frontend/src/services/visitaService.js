import api from './api';

const CLAVE_SESION_VISITA = 'fich:visit-session';
const promesasPorRuta = new Map();
const promesasTotalPorRuta = new Map();
const cacheTotalPorRuta = new Map();
const TTL_TOTAL_MS = 15 * 1000;

function normalizarRuta(ruta = '/') {
  const limpia = String(ruta || '/').split('?')[0].trim() || '/';
  const conSlash = limpia.startsWith('/') ? limpia : `/${limpia}`;
  return conSlash.replace(
    /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g,
    ':id'
  );
}

function obtenerIdSesionVisita() {
  let id = sessionStorage.getItem(CLAVE_SESION_VISITA);
  if (!id) {
    id = window.crypto?.randomUUID?.()
      ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caracter) => {
        const aleatorio = Math.floor(Math.random() * 16);
        return (caracter === 'x' ? aleatorio : (aleatorio & 0x3) | 0x8).toString(16);
      });
    sessionStorage.setItem(CLAVE_SESION_VISITA, id);
  }
  return id;
}

async function getTotalVisitas(pagina = '/') {
  const ruta = normalizarRuta(pagina);
  const guardado = cacheTotalPorRuta.get(ruta);
  if (guardado && Date.now() - guardado.ts < TTL_TOTAL_MS) {
    return guardado.valor;
  }

  if (!promesasTotalPorRuta.has(ruta)) {
    const promesa = api
      .get('/visitas/total', { params: { pagina: ruta } })
      .then(({ data }) => {
        const valor = {
          total: Number(data?.total ?? 0),
          visitasPagina: Number(data?.visitas_pagina ?? 0),
          pagina: data?.pagina ?? ruta,
          tituloPagina: data?.titulo_pagina ?? '',
        };
        cacheTotalPorRuta.set(ruta, { ts: Date.now(), valor });
        return valor;
      })
      .finally(() => {
        promesasTotalPorRuta.delete(ruta);
      });

    promesasTotalPorRuta.set(ruta, promesa);
  }

  return promesasTotalPorRuta.get(ruta);
}

async function registrarVisitaUnica(pagina = '/') {
  const ruta = normalizarRuta(pagina);
  const claveRuta = `fich:visita-ruta:${ruta}`;

  if (sessionStorage.getItem(claveRuta) === '1') {
    return getTotalVisitas(ruta);
  }

  if (!promesasPorRuta.has(ruta)) {
    const sessionId = obtenerIdSesionVisita();
    const promesa = api
      .post(
        '/visitas/registrar',
        { pagina: ruta, session_id: sessionId },
        { headers: { 'X-Visit-Session': sessionId } }
      )
      .then((respuesta) => {
        sessionStorage.setItem(claveRuta, '1');
        sessionStorage.setItem('fich:visita-registrada', '1');
        const detalle = {
          total: Number(respuesta.data?.total ?? 0),
          visitasPagina: Number(respuesta.data?.visitas_pagina ?? 0),
          pagina: respuesta.data?.pagina ?? ruta,
          tituloPagina: respuesta.data?.titulo_pagina ?? '',
        };
        window.dispatchEvent(new CustomEvent('fich:visita-actualizada', { detail: detalle }));
        return detalle;
      })
      .finally(() => {
        promesasPorRuta.delete(ruta);
      });

    promesasPorRuta.set(ruta, promesa);
  }

  return promesasPorRuta.get(ruta);
}

export async function obtenerOConsultarVisitas(pagina = '/') {
  return registrarVisitaUnica(pagina);
}
