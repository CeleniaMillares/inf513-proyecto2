import axios from 'axios';

export const API_BASE_URL = 'http://localhost:8001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  timeoutErrorMessage: 'El servidor no respondió a tiempo.',
  withCredentials: true, // Obligatorio para enviar cookies
  withXSRFToken: true,   // Para Axios moderno (v1.6+)
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

const tokenInicial = localStorage.getItem('token');
if (tokenInicial) {
  api.defaults.headers.common.Authorization = `Bearer ${tokenInicial}`;
}

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('[API] Error de respuesta', {
      url: error.config?.url,
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    });
    return Promise.reject(error);
  }
);

export function urlConToken(path) {
  const token = localStorage.getItem('token') ?? '';
  const separador = path.includes('?') ? '&' : '?';
  return `${API_BASE_URL}${path}${separador}token=${encodeURIComponent(token)}`;
}

export default api;
