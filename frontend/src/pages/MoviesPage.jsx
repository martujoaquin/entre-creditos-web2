import React, { useEffect, useMemo, useState } from 'react';
import MovieCard from '../components/MovieCard';
import { getGenres, getMovies } from '../services/clubApi';

export default function MoviesPage() {
  const [movies, setMovies] = useState([]);
  const [genres, setGenres] = useState([]);
  const [genre, setGenre] = useState('all');
  const [status, setStatus] = useState('loading');
  const [genreError, setGenreError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      getMovies(),
      getGenres().catch(() => {
        if (active) setGenreError('No pudimos cargar los géneros.');
        return [];
      })
    ]).then(([moviesData, genresData]) => {
      if (!active) return;
      setMovies(moviesData.filter((movie) => movie.activo !== 0));
      setGenres(genresData);
      setStatus('ready');
    }).catch(() => active && setStatus('error'));
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => movies.filter((movie) =>
    genre === 'all' || String(movie.id_genero) === String(genre)
  ), [movies, genre]);

  return <section className="club-page">
    <header className="club-page-header">
      <p className="section-eyebrow">Cartelera del club</p>
      <h1>Películas</h1>
      <p>Explorá las películas que inspiran las conversaciones del club.</p>
    </header>
    {status === 'loading' && <p className="club-page-state">Cargando películas…</p>}
    {status === 'error' && <p className="club-page-state" role="alert">No pudimos cargar las películas.</p>}
    {status === 'ready' && <>
      {movies.length > 0 && <div className="genre-filter" aria-label="Filtrar películas por género">
        <button type="button" className={genre === 'all' ? 'active' : ''} aria-pressed={genre === 'all'} onClick={() => setGenre('all')}>Todos</button>
        {genres.map((item) => <button type="button" className={String(genre) === String(item.id_genero) ? 'active' : ''} aria-pressed={String(genre) === String(item.id_genero)} key={item.id_genero} onClick={() => setGenre(item.id_genero)}>{item.nombre}</button>)}
      </div>}
      {genreError && <p className="club-filter-notice">{genreError}</p>}
      {filtered.length ? <div className="club-movies-grid" aria-label="Películas del club">
        {filtered.map((movie) => <MovieCard key={movie.id_pelicula} movie={movie} />)}
      </div> : movies.length > 0 && genre !== 'all' ? <div className="catalog-empty-state">
        <p>No hay películas disponibles en este género.</p>
        <button className="catalog-empty-state__action" type="button" onClick={() => setGenre('all')}>Ver todas</button>
      </div> : <p className="catalog-empty-state">No hay películas disponibles por el momento.</p>}
    </>}
  </section>;
}
