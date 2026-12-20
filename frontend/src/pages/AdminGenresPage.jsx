import React, { useEffect, useRef, useState } from 'react';
import { createGenre, deleteGenre, updateGenre } from '../services/adminApi';
import { getGenres } from '../services/clubApi';

function requestError(error, fallback, action) {
  const status = error.response?.status;
  if (status === 401) return 'Tu sesión expiró. Iniciá sesión nuevamente.';
  if (status === 403) return 'Se requieren permisos de administrador.';
  if (status === 409 && action === 'delete') {
    return 'No se puede eliminar este género porque está asociado a películas.';
  }
  if (status === 409) return 'El género ya existe.';
  return error.response?.data?.mensaje || fallback;
}

function GenreDialog({ mode, genre, onClose, onSuccess }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [name, setName] = useState(genre?.nombre || '');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const deleting = mode === 'delete';
  const editing = mode === 'edit';
  const title = deleting ? 'Eliminar género' : editing ? 'Editar género' : 'Nuevo género';

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const close = () => { if (!pending.current) onClose(); };
  const submit = async (event) => {
    event.preventDefault();
    if (pending.current) return;
    const normalized = name.trim();
    if (!deleting && !normalized) {
      setError('El nombre del género es obligatorio');
      return;
    }
    if (!deleting && normalized.length > 80) {
      setError('El nombre del género no puede superar los 80 caracteres.');
      return;
    }
    pending.current = true;
    setProcessing(true);
    setError('');
    try {
      if (deleting) await deleteGenre(genre.id_genero);
      else if (editing) await updateGenre(genre.id_genero, normalized);
      else await createGenre(normalized);
      onSuccess(deleting ? 'Género eliminado correctamente' : editing ? 'Género actualizado correctamente' : 'Género creado correctamente');
    } catch (err) {
      setError(requestError(err, deleting ? 'No pudimos eliminar el género.' : 'No pudimos guardar el género.', mode));
    } finally {
      pending.current = false;
      setProcessing(false);
    }
  };

  return (
    <dialog ref={dialog} className="admin-modal" aria-labelledby="genre-modal-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
      }}>
      <header className="admin-modal__header">
        <h3 id="genre-modal-title">{title}</h3>
        <button type="button" aria-label="Cerrar modal" disabled={processing} onClick={close}>×</button>
      </header>
      <form className="admin-modal__body" onSubmit={submit} noValidate>
        {deleting ? <p className="admin-modal__question">¿Deseás eliminar el género «{genre.nombre}»?</p> : <>
          <label htmlFor="genre-name">Nombre</label>
          <input id="genre-name" name="nombre" type="text" autoComplete="off" maxLength={80} autoFocus
            value={name} disabled={processing} onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'genre-modal-error' : undefined} />
        </>}
        {error && <p id="genre-modal-error" className="admin-modal__error" role="alert">{error}</p>}
        <footer className="admin-modal__footer">
          <button className="admin-secondary-button" type="button" disabled={processing} autoFocus={deleting} onClick={close}>Cancelar</button>
          <button className={deleting ? 'admin-danger-button' : 'admin-primary-button'} type="submit" disabled={processing}>
            {deleting ? (processing ? 'Eliminando...' : 'Eliminar') : editing ? (processing ? 'Guardando...' : 'Guardar cambios') : (processing ? 'Creando...' : 'Crear género')}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export default function AdminGenresPage() {
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [modal, setModal] = useState(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    getGenres()
      .then((items) => { if (active) setGenres(items); })
      .catch((err) => {
        if (active) {
          setGenres([]);
          setLoadError(requestError(err, 'No pudimos cargar los géneros.'));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const openModal = (mode, genre = null) => {
    setFeedback('');
    setModal({ mode, genre });
  };
  const handleSuccess = (message) => {
    setModal(null);
    setFeedback(message);
    setAttempt((value) => value + 1);
  };

  return (
    <section className="admin-genres">
      <header className="admin-genres__header">
        <div>
          <h2>Géneros</h2>
          <p>Administrá los géneros disponibles para las películas.</p>
        </div>
        <button className="admin-primary-button" type="button" onClick={() => openModal('create')}>+ Nuevo género</button>
      </header>
      {feedback && <p className="admin-genres__state admin-genres__state--success" role="status">{feedback}</p>}
      {loading ? <div className="admin-genres__state" role="status">
        <span className="admin-spinner" aria-hidden="true" /><span>Cargando géneros...</span>
      </div> : loadError ? <div className="admin-genres__state admin-genres__state--error" role="alert">
        <span>{loadError}</span><button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>
      </div> : genres.length === 0 ? <div className="admin-genres__empty">
        <p>No hay géneros registrados.</p>
        <button className="admin-primary-button" type="button" onClick={() => openModal('create')}>Crear el primero</button>
      </div> : <div className="admin-genres__table-wrap">
        <table className="admin-genres__table">
          <thead><tr><th scope="col">Nombre</th><th scope="col">Acciones</th></tr></thead>
          <tbody>{genres.map((genre) => <tr key={genre.id_genero}>
            <td>{genre.nombre}</td>
            <td><div className="admin-genres__actions">
              <button className="admin-secondary-button" type="button" onClick={() => openModal('edit', genre)}>Editar</button>
              <button className="admin-danger-button" type="button" onClick={() => openModal('delete', genre)}>Eliminar</button>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {modal && <GenreDialog mode={modal.mode} genre={modal.genre} onClose={() => setModal(null)} onSuccess={handleSuccess} />}
    </section>
  );
}
