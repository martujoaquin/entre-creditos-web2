import React, { useEffect, useRef, useState } from 'react';
import { getAdminMovies, saveAdminMovie, setMovieStatus } from '../services/adminApi';
import { DEFAULT_POSTER, getGenres, resolveImage } from '../services/clubApi';

const emptyForm = { titulo: '', director: '', anio: '', id_genero: '', sinopsis: '' };
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const isActive = (movie) => Number(movie.activo) === 1;

function messageFor(error, fallback) {
  if (error.response?.status === 401) return 'Tu sesión expiró. Iniciá sesión nuevamente.';
  if (error.response?.status === 403) return 'Se requieren permisos de administrador.';
  return error.response?.data?.mensaje || fallback;
}

function Poster({ path, alt }) {
  return <img className="admin-poster" src={path?.startsWith('blob:') ? path : path ? resolveImage(path) : DEFAULT_POSTER} alt={alt}
    onError={(event) => {
      const image = event.currentTarget;
      if (image.src !== DEFAULT_POSTER) image.src = DEFAULT_POSTER;
    }} />;
}

function MovieDialog({ movie, genres, onClose, onSuccess }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [form, setForm] = useState(() => movie ? {
    titulo: movie.titulo, director: movie.director, anio: String(movie.anio),
    id_genero: String(movie.id_genero), sinopsis: movie.sinopsis || ''
  } : { ...emptyForm });
  const [file, setFile] = useState(null);
  const fileInput = useRef(null);
  const [fileError, setFileError] = useState('');
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const close = () => { if (!pending.current) onClose(); };
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const selectImage = (event) => {
    const selected = event.target.files?.[0];
    setFileError('');
    if (selected && (!imageTypes.includes(selected.type) || selected.size > 2 * 1024 * 1024)) {
      event.target.value = '';
      setFile(null);
      setFileError('La imagen debe ser JPG, PNG o WebP y pesar como máximo 2 MB.');
      return;
    }
    setFile(selected || null);
    setError('');
  };
  const discardFile = () => {
    setFile(null);
    setFileError('');
    if (fileInput.current) fileInput.current.value = '';
  };
  const submit = async (event) => {
    event.preventDefault();
    if (pending.current || fileError) return;
    const year = Number(form.anio);
    let invalid = '';
    if (!form.titulo.trim()) invalid = 'El título es obligatorio.';
    else if (form.titulo.trim().length > 150) invalid = 'El título no puede superar los 150 caracteres.';
    else if (!form.director.trim()) invalid = 'El director es obligatorio.';
    else if (form.director.trim().length > 120) invalid = 'El director no puede superar los 120 caracteres.';
    else if (!Number.isInteger(year) || year < 1888 || year > new Date().getFullYear()) invalid = 'El año ingresado no es válido.';
    else if (!genres.some((genre) => String(genre.id_genero) === form.id_genero)) invalid = 'Seleccioná un género válido.';
    else if (!form.sinopsis.trim()) invalid = 'La sinopsis es obligatoria.';
    if (invalid) { setError(invalid); return; }
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, String(value).trim()));
    if (!movie) data.append('activo', '1');
    if (file) data.append('imagen', file);
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await saveAdminMovie(data, movie?.id_pelicula);
      onSuccess(movie ? 'Película actualizada correctamente' : 'Película creada correctamente');
    } catch (err) {
      setError(messageFor(err, 'No pudimos guardar la película.'));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return <dialog ref={dialog} className="admin-modal admin-movie-dialog admin-movie-dialog--wide"
    aria-labelledby="movie-form-title" onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }}>
    <header className="admin-modal__header"><h3 id="movie-form-title">{movie ? 'Editar película' : 'Nueva película'}</h3>
      <button type="button" aria-label="Cerrar modal" disabled={saving} onClick={close}>×</button></header>
    <form className="admin-modal__body" onSubmit={submit} noValidate>
      <div className="admin-movie-form-grid">
        <label>Título<input name="titulo" value={form.titulo} maxLength={150} onChange={change} disabled={saving} /></label>
        <label>Director<input name="director" value={form.director} maxLength={120} onChange={change} disabled={saving} /></label>
        <label>Año<input name="anio" type="number" min="1888" max={new Date().getFullYear()} value={form.anio} onChange={change} disabled={saving} /></label>
        <label>Género<select name="id_genero" value={form.id_genero} onChange={change} disabled={saving || !genres.length}>
          <option value="">Seleccionar género</option>
          {genres.map((genre) => <option key={genre.id_genero} value={genre.id_genero}>{genre.nombre}</option>)}
        </select></label>
      </div>
      <label>Sinopsis<textarea name="sinopsis" rows="5" value={form.sinopsis} onChange={change} disabled={saving} /></label>
      <label>Imagen<input ref={fileInput} name="imagen" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} disabled={saving} /></label>
      {(file || fileError) && <button className="admin-secondary-button" type="button" disabled={saving} onClick={discardFile}>Descartar selección</button>}
      {fileError && <p className="admin-modal__error" role="alert">{fileError}</p>}
      {(preview || movie) && <div className="admin-movie-preview">
        <Poster path={preview || movie?.imagen} alt="Vista previa del póster" />
        <span>{file ? file.name : 'Imagen actual'}</span>
      </div>}
      {error && <p className="admin-modal__error" role="alert">{error}</p>}
      <footer className="admin-modal__footer">
        <button className="admin-secondary-button" type="button" disabled={saving} onClick={close}>Cancelar</button>
        <button className="admin-primary-button" type="submit" disabled={saving || Boolean(fileError)}>
          {saving ? (movie ? 'Guardando...' : 'Creando...') : (movie ? 'Guardar cambios' : 'Crear película')}
        </button>
      </footer>
    </form>
  </dialog>;
}

function StatusDialog({ movie, onClose, onSuccess }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const active = isActive(movie);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const close = () => { if (!pending.current) onClose(); };
  const confirm = async () => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await setMovieStatus(movie.id_pelicula, active ? 0 : 1);
      onSuccess(active ? 'Película inactivada correctamente' : 'Película reactivada correctamente');
    } catch (err) {
      setError(messageFor(err, 'No pudimos actualizar el estado.'));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  return <dialog ref={dialog} className="admin-modal admin-movie-dialog" aria-labelledby="movie-status-title"
    onCancel={(event) => { event.preventDefault(); close(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    }}>
    <header className="admin-modal__header"><h3 id="movie-status-title">{active ? 'Inactivar película' : 'Reactivar película'}</h3>
      <button type="button" aria-label="Cerrar modal" disabled={saving} onClick={close}>×</button></header>
    <div className="admin-modal__body">
      <p className="admin-movie-question">{active ? '¿Deseás inactivar esta película?' : '¿Deseás reactivar esta película?'}</p>
      {active && <p className="admin-movie-help">Dejará de mostrarse en el Club y sus reseñas dejarán de ser visibles.</p>}
      {error && <p className="admin-modal__error" role="alert">{error}</p>}
      <footer className="admin-modal__footer">
        <button className="admin-secondary-button" type="button" disabled={saving} onClick={close}>Cancelar</button>
        <button className={active ? 'admin-danger-button' : 'admin-success-button'} type="button" disabled={saving} onClick={confirm}>
          {saving ? 'Guardando...' : active ? 'Inactivar' : 'Reactivar'}
        </button>
      </footer>
    </div>
  </dialog>;
}

export default function AdminMoviesPage() {
  const [movies, setMovies] = useState([]);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [genresError, setGenresError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [modal, setModal] = useState(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    setGenresError('');
    getAdminMovies().then((data) => { if (active) setMovies(data); })
      .catch((err) => { if (active) { setMovies([]); setLoadError(messageFor(err, 'No pudimos cargar las películas.')); } })
      .finally(() => { if (active) setLoading(false); });
    getGenres().then((data) => { if (active) setGenres(data); })
      .catch((err) => { if (active) { setGenres([]); setGenresError(messageFor(err, 'No pudimos cargar los géneros.')); } });
    return () => { active = false; };
  }, [attempt]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const open = (type, movie = null) => { setFeedback(''); setModal({ type, movie }); };
  const success = (message) => { setModal(null); setFeedback(message); setAttempt((value) => value + 1); };
  const genreNames = new Map(genres.map((genre) => [String(genre.id_genero), genre.nombre]));

  return <section className="admin-movies">
    <header className="admin-movies__header"><div><h2>Películas</h2><p>Administrá el catálogo de películas del Club.</p></div>
      <button className="admin-primary-button" type="button" onClick={() => open('form')}>+ Nueva película</button></header>
    {feedback && <p className="admin-movies__state admin-movies__state--success" role="status">{feedback}</p>}
    {genresError && <p className="admin-movies__state admin-movies__state--error" role="alert">{genresError}
      <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button></p>}
    {loading ? <div className="admin-movies__state" role="status"><span className="admin-spinner" aria-hidden="true" />Cargando películas...</div>
      : loadError ? <div className="admin-movies__state admin-movies__state--error" role="alert">{loadError}
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button></div>
      : !movies.length ? <div className="admin-movies__state admin-movies__empty"><p>No hay películas registradas.</p>
        <button className="admin-primary-button" type="button" onClick={() => open('form')}>Crear la primera</button></div>
      : <div className="admin-movies__table-wrap"><table className="admin-movies__table">
        <thead><tr>{['Poster', 'Título', 'Director', 'Año', 'Género', 'Estado', 'Acciones'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{movies.map((movie) => <tr key={movie.id_pelicula}>
          <td><Poster path={movie.imagen} alt={`Póster de ${movie.titulo}`} /></td>
          <td>{movie.titulo}</td><td>{movie.director}</td><td>{movie.anio}</td>
          <td>{genreNames.get(String(movie.id_genero)) || movie.genero?.nombre || 'Sin género'}</td>
          <td><span className={`admin-movie-badge${isActive(movie) ? '' : ' admin-movie-badge--inactive'}`}>{isActive(movie) ? 'Activa' : 'Inactiva'}</span></td>
          <td><div className="admin-movie-actions"><button className="admin-secondary-button" type="button" onClick={() => open('form', movie)}>Editar</button>
            <button className={isActive(movie) ? 'admin-danger-button' : 'admin-success-button'} type="button" onClick={() => open('status', movie)}>
              {isActive(movie) ? 'Inactivar' : 'Reactivar'}</button></div></td>
        </tr>)}</tbody>
      </table></div>}
    {modal?.type === 'form' && <MovieDialog movie={modal.movie} genres={genres} onClose={() => setModal(null)} onSuccess={success} />}
    {modal?.type === 'status' && <StatusDialog movie={modal.movie} onClose={() => setModal(null)} onSuccess={success} />}
  </section>;
}
