import React, { useEffect, useRef, useState } from 'react';
import { getAdminReviews } from '../services/adminApi';
import { DEFAULT_AVATAR, DEFAULT_POSTER, deleteReview, resolveAvatar, resolveImage } from '../services/clubApi';

function formatDate(value) {
  if (!value) return 'Fecha no disponible';
  const date = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : new Intl.DateTimeFormat('es-AR').format(date);
}

function truncate(value, length) {
  const text = value || '';
  return text.length > length ? text.slice(0, length).trim() + '...' : text;
}

function ReviewMedia({ review, author = false }) {
  const person = review.autor;
  const movie = review.pelicula;
  const fallback = author ? DEFAULT_AVATAR : DEFAULT_POSTER;
  const source = author ? resolveAvatar(person?.avatar) : movie?.imagen ? resolveImage(movie.imagen) : DEFAULT_POSTER;
  return <div className={'admin-reviews__media' + (author ? ' admin-reviews__media--author' : '')}>
    <img className={author ? 'admin-reviews__avatar' : 'admin-reviews__poster'} src={source}
      alt={author ? 'Avatar de ' + (person?.nombre_completo || '') : 'Póster de ' + (movie?.titulo || '')}
      onError={(event) => { if (event.currentTarget.src !== new URL(fallback, window.location.href).href) event.currentTarget.src = fallback; }} />
    {author ? <span>{person?.nombre_completo}</span> : <div><strong>{movie?.titulo}</strong>
      {Number(movie?.activo) === 0 && <span className="admin-reviews__inactive">Inactiva</span>}</div>}
  </div>;
}

function ReviewDialog({ review, deleting, onClose, onDeleted }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const close = () => { if (!pending.current) onClose(); };
  const confirm = async () => {
    if (pending.current || !Number.isSafeInteger(review.id_resena) || review.id_resena < 1) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await deleteReview(review.id_resena);
      onDeleted(review.id_resena);
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No pudimos eliminar la reseña.');
    } finally { pending.current = false; setSaving(false); }
  };
  return <dialog ref={dialog} className={'admin-modal admin-reviews-dialog' + (deleting ? '' : ' admin-reviews-dialog--wide')}
    aria-labelledby="admin-review-dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="admin-modal__header"><h3 id="admin-review-dialog-title">{deleting ? 'Eliminar reseña' : 'Reseña completa'}</h3>
      <button type="button" aria-label="Cerrar modal" disabled={saving} onClick={close}>×</button></header>
    {deleting ? <div className="admin-modal__body">
      <p className="admin-reviews__question">¿Deseás eliminar esta reseña?</p>
      <p className="admin-reviews__help">Esta acción es permanente, no se puede deshacer y la reseña dejará de estar disponible en el Club.</p>
      <div className="admin-reviews__delete-context">
        <p><span>Película:</span> {review.pelicula?.titulo}</p>
        <p><span>Autor:</span> {review.autor?.nombre_completo}</p>
      </div>
      {error && <p className="admin-modal__error" role="alert">{error}</p>}
      <footer className="admin-modal__footer">
        <button className="admin-secondary-button" type="button" disabled={saving} onClick={close}>Cancelar</button>
        <button className="admin-danger-button" type="button" disabled={saving} onClick={confirm}>{saving ? 'Eliminando...' : 'Eliminar'}</button>
      </footer>
    </div> : <div className="admin-modal__body">
      <div className="admin-reviews__detail-grid">
        <ReviewMedia review={review} /><ReviewMedia review={review} author />
        <p><span>Valoración</span><strong>{review.puntuacion}/5</strong></p>
        <p><span>Fecha</span><strong>{formatDate(review.fecha_creacion)}</strong></p>
      </div>
      {review.frase_destacada && <div className="admin-reviews__detail-block"><span>Frase destacada</span><p>{review.frase_destacada}</p></div>}
      <div className="admin-reviews__detail-block"><span>Contenido</span><p>{review.contenido}</p></div>
      <footer className="admin-modal__footer"><button className="admin-secondary-button" type="button" onClick={close}>Cerrar</button></footer>
    </div>}
  </dialog>;
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [modal, setModal] = useState(null);
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    getAdminReviews().then((items) => { if (mounted) setReviews(items); })
      .catch((err) => { if (mounted) { setReviews([]); setError(err.response?.data?.mensaje || 'No pudimos cargar las reseñas.'); } })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [attempt]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const open = (review, deleting) => { setFeedback(''); setModal({ review, deleting }); };
  const deleted = (id) => {
    setReviews((items) => items.filter((review) => review.id_resena !== id));
    setModal(null);
    setFeedback('Reseña eliminada.');
  };
  return <section className="admin-reviews">
    <header className="admin-reviews__header"><h2>Reseñas</h2><p>Supervisá las reseñas publicadas por los miembros del Club.</p></header>
    {feedback && <p className="admin-movies__state admin-movies__state--success" role="status">{feedback}</p>}
    {loading ? <div className="admin-movies__state" role="status"><span className="admin-spinner" aria-hidden="true" />Cargando reseñas...</div>
      : error ? <div className="admin-movies__state admin-movies__state--error" role="alert">{error}
        <button type="button" onClick={() => setAttempt((n) => n + 1)}>Reintentar</button></div>
      : !reviews.length ? <p className="admin-movies__state">No hay reseñas publicadas.</p>
      : <div className="admin-reviews__table-wrap"><table className="admin-reviews__table">
        <thead><tr>{['Película', 'Autor', 'Valoración', 'Reseña', 'Fecha', 'Acciones'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{reviews.map((review) => <tr key={review.id_resena}>
          <td><ReviewMedia review={review} /></td><td><ReviewMedia review={review} author /></td>
          <td>{review.puntuacion}/5</td>
          <td><div className="admin-reviews__text">
            {review.frase_destacada && <strong>{truncate(review.frase_destacada, 40)}</strong>}
            <p>{truncate(review.contenido, 120)}</p>
            <button className="admin-reviews__link" type="button" onClick={() => open(review, false)}>Ver completa</button>
          </div></td>
          <td>{formatDate(review.fecha_creacion)}</td>
          <td><div className="admin-reviews__actions"><button className="admin-danger-button" type="button" onClick={() => open(review, true)}>Eliminar</button></div></td>
        </tr>)}</tbody>
      </table></div>}
    {modal && <ReviewDialog review={modal.review} deleting={modal.deleting} onClose={() => setModal(null)} onDeleted={deleted} />}
  </section>;
}
