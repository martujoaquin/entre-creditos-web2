import api from './api';

export async function getAdminDashboard() {
  const { data } = await api.get('/admin/dashboard');
  const keys = ['peliculas_activas', 'generos', 'usuarios', 'resenas'];
  if (!data || !keys.every((key) => Number.isSafeInteger(data[key]) && data[key] >= 0)) {
    throw new Error('No se pudieron cargar las métricas.');
  }
  return data;
}
