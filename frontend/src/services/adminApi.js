import api from './api';

export async function getAdminDashboard() {
  const { data } = await api.get('/admin/dashboard');
  const keys = ['peliculas_activas', 'generos', 'usuarios', 'resenas'];
  if (!data || !keys.every((key) => Number.isSafeInteger(data[key]) && data[key] >= 0)) {
    throw new Error('No se pudieron cargar las métricas.');
  }
  return data;
}

export async function createGenre(nombre) {
  const { data } = await api.post('/generos', { nombre });
  return data;
}

export async function updateGenre(id, nombre) {
  const { data } = await api.patch(`/generos/${id}`, { nombre });
  return data;
}

export async function deleteGenre(id) {
  const { data } = await api.delete(`/generos/${id}`);
  return data;
}

export async function getAdminMovies() {
  const { data } = await api.get('/peliculas', { params: { incluir_inactivas: true } });
  return data;
}

export async function saveAdminMovie(values, id) {
  const { data } = id == null
    ? await api.post('/peliculas', values)
    : await api.patch(`/peliculas/${id}`, values);
  return data;
}

export async function setMovieStatus(id, activo) {
  const { data } = await api.patch(`/peliculas/${id}`, { activo });
  return data;
}

export async function getAdminUsers() {
  const { data } = await api.get('/usuarios');
  return data.usuarios || [];
}

export async function updateAdminUser(id, values) {
  const { data } = await api.patch(`/usuarios/${id}`, values);
  return data;
}

export async function resetAdminUserPassword(id) {
  const { data } = await api.post(`/usuarios/${id}/restablecer-password`);
  if (!data.success || typeof data.password_temporal !== 'string' || !data.password_temporal) {
    throw new Error('No recibimos la contraseña temporal.');
  }
  return data.password_temporal;
}

export async function getAdminReviews() {
  const { data } = await api.get('/resenas/admin');
  return data.resenas || [];
}
