import axios from 'axios';

export const TOKEN_KEY = 'entre-creditos-token';
const api = axios.create({ baseURL: 'http://localhost:3000/api' });

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const publicRequest = ['/auth/login', '/auth/register', '/resenas/landing'].includes(config.url);
  if (token && !publicRequest) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const headers = error.config?.headers;
  const authorization = headers?.get?.('Authorization') ?? headers?.Authorization;
  // Una respuesta de una sesión anterior no debe invalidar la sesión actual.
  if (token && authorization === `Bearer ${token}`) {
    if (error.response?.status === 401) {
      window.dispatchEvent(new Event('entre-creditos:session-invalid'));
    } else if (error.response?.status === 403
      && error.response.data?.codigo === 'PASSWORD_CHANGE_REQUIRED') {
      window.dispatchEvent(new Event('entre-creditos:password-required'));
    } else if (error.response?.status === 403
      && error.response.data?.mensaje === 'Se requieren permisos de administrador') {
      window.dispatchEvent(new Event('entre-creditos:admin-denied'));
    }
  }
  return Promise.reject(error);
});

export default api;
