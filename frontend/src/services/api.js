import axios from 'axios';

const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001/api').replace(/\/+$/, '');

export const API_BASE_URL = API_URL;
export const BACKEND_BASE_URL = API_URL.replace(/\/api$/i, '');
export const STORAGE_BASE_URL = `${BACKEND_BASE_URL}/storage/`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  timeoutErrorMessage: 'El servidor no respondió a tiempo.',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

const MAX_PETICIONES_ACTIVAS = 2;
const colaPeticiones = [];
let peticionesActivas = 0;

function idSesionVisita() {
  const clave = 'fich:visit-session';
  let id = sessionStorage.getItem(clave);

  if (!id) {
    id = window.crypto?.randomUUID?.()
      ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caracter) => {
        const aleatorio = Math.floor(Math.random() * 16);
        return (caracter === 'x' ? aleatorio : (aleatorio & 0x3) | 0x8).toString(16);
      });
    sessionStorage.setItem(clave, id);
  }

  return id;
}

function ejecutarSiguientePeticion() {
  while (colaPeticiones.length > 0 && peticionesActivas < MAX_PETICIONES_ACTIVAS) {
    const iniciar = colaPeticiones.shift();
    peticionesActivas += 1;
    iniciar();
  }
}

function liberarPeticion(config) {
  if (!config?._slotAdquirido) return;
  config._slotAdquirido = false;
  peticionesActivas = Math.max(0, peticionesActivas - 1);
  ejecutarSiguientePeticion();
}

const tokenInicial = localStorage.getItem('token');
if (tokenInicial) {
  api.defaults.headers.common.Authorization = `Bearer ${tokenInicial}`;
}

api.interceptors.request.use(
  (config) => new Promise((resolve) => {
    colaPeticiones.push(() => {
      config._slotAdquirido = true;
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else {
        delete config.headers.Authorization;
        config.headers['X-Visit-Session'] = idSesionVisita();
      }
      resolve(config);
    });
    ejecutarSiguientePeticion();
  }),
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    liberarPeticion(response.config);
    return response;
  },
  (error) => {
    liberarPeticion(error?.config);
    if (import.meta.env.DEV) {
      console.error('[API] Error de respuesta', {
        url: error.config?.url,
        code: error.code,
        isTimeout: error?.code === 'ECONNABORTED',
        status: error.response?.status,
        message: error.message,
      });
    }
    return Promise.reject(error);
  }
);

async function extraerErrorBlob(error) {
  if (error?.response?.data instanceof Blob) {
    try {
      const texto = await error.response.data.text();
      const json = JSON.parse(texto);
      if (json?.mensaje) {
        return new Error(json.mensaje);
      }
    } catch (parseError) {
      if (parseError instanceof Error && parseError.message && !parseError.message.includes('JSON')) {
        return parseError;
      }
    }
  }
  return error;
}

export async function obtenerBlobAutenticado(path, tipoFallback = 'application/pdf') {
  try {
    const respuesta = await api.get(path, { responseType: 'blob' });
    const tipo = respuesta.headers?.['content-type'] || tipoFallback;
    return respuesta.data instanceof Blob ? respuesta.data : new Blob([respuesta.data], { type: tipo });
  } catch (error) {
    throw await extraerErrorBlob(error);
  }
}

function descargarBlobEnNavegador(blob, nombreArchivo) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function abrirArchivoAutenticado(path, nombreFallback = 'documento.pdf') {
  const blob = await obtenerBlobAutenticado(path);
  const url = URL.createObjectURL(blob);
  const ventana = window.open(url, '_blank', 'noopener,noreferrer');

  if (!ventana) {
    descargarBlobEnNavegador(blob, nombreFallback);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function descargarArchivoAutenticado(path, nombreArchivo = 'documento.pdf') {
  const blob = await obtenerBlobAutenticado(path);
  descargarBlobEnNavegador(blob, nombreArchivo);
}

export default api;
