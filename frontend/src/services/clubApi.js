import api from './api';
export const API_ORIGIN = 'http://localhost:3000';
export const DEFAULT_POSTER = `${API_ORIGIN}/uploads/peliculas/default-poster.png`;
export const DEFAULT_AVATAR = '/images/default-avatar.png';
export function resolveAvatar(path) {
  if (!path || /(?:^|\/)default-avatar\.png(?:[?#].*)?$/i.test(String(path))) return DEFAULT_AVATAR;
  return resolveImage(path);
}
export function resolveImage(path) {
  if (!path) return DEFAULT_POSTER;
  if (/^https?:\/\//i.test(path)) return path;
  if (/^\/(?:afiches|avatars)\/[a-z0-9][a-z0-9_.-]*\.(?:jpe?g|png|webp)$/i.test(path)) return path;
  return `${API_ORIGIN}/${String(path).replace(/^\/+/, '')}`;
}
export async function getMovies() { const { data } = await api.get('/peliculas'); return Array.isArray(data) ? data : []; }
export async function getGenres() { const { data } = await api.get('/generos'); return Array.isArray(data) ? data : []; }
export async function getMovieReviews(id) { const { data } = await api.get(`/peliculas/${id}/resenas`); return data.resenas || []; }
export async function getMyReviews() { const { data } = await api.get('/resenas/mias'); return data.resenas || []; }
export async function getReview(id) { const { data } = await api.get(`/resenas/${id}`); return data.resena; }
export async function createReview(values) { const { data } = await api.post('/resenas', values); return data.resena; }
export async function updateReview(id, values) { const { data } = await api.patch(`/resenas/${id}`, values); return data.resena; }
export async function deleteReview(id) { await api.delete(`/resenas/${id}`); }
export async function getShareUsers() { const { data } = await api.get('/usuarios/compartir'); return data.usuarios || []; }
export async function shareReview(id, recipients) { const { data } = await api.post('/resenas-compartidas', { id_resena: id, destinatarios: recipients }); return data; }
export async function getSharedReviews() { const { data } = await api.get('/resenas-compartidas'); return data.compartidas || []; }
