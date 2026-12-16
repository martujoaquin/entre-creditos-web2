import api from './api';
export const API_ORIGIN = 'http://localhost:3000';
export const DEFAULT_POSTER = `${API_ORIGIN}/uploads/peliculas/default-poster.png`;
export function resolveImage(path) { if (!path) return DEFAULT_POSTER; if (/^https?:\/\//i.test(path)) return path; return `${API_ORIGIN}/${String(path).replace(/^\/+/, '')}`; }
export async function getMovies() { const { data } = await api.get('/peliculas'); return Array.isArray(data) ? data : []; }
export async function getGenres() { const { data } = await api.get('/generos'); return Array.isArray(data) ? data : []; }
export async function getMovieReviews(id) { const { data } = await api.get(`/peliculas/${id}/resenas`); return data.resenas || []; }
