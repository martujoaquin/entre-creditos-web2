import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReviewCard from '../components/ReviewCard';
import DeleteReviewDialog from '../components/DeleteReviewDialog';
import ShareReviewDialog from '../components/ShareReviewDialog';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_POSTER, getMovieReviews, getMovies, resolveImage } from '../services/clubApi';
import { deleteReview } from '../services/clubApi';

export default function MovieDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [movie, setMovie] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState('loading');
  const [resolvedId, setResolvedId] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [shareId, setShareId] = useState(null);
  const handleDelete = async (reviewId) => {
    await deleteReview(reviewId);
    setReviews((items) => items.filter((item) => item.id_resena !== reviewId));
  };
  useEffect(() => {
    let active = true;
    setStatus('loading');
    setResolvedId(null);
    setMovie(null);
    setReviews([]);
    setDeleteId(null);
    setShareId(null);
    Promise.all([getMovies(), getMovieReviews(id)]).then(([movies, reviewsData]) => {
      if (!active) return;
      const found = movies.find((item) => String(item.id_pelicula) === String(id));
      setResolvedId(id);
      if (!found) { setStatus('not-found'); return; }
      setMovie(found);
      setReviews(reviewsData);
      setStatus('ready');
    }).catch((error) => {
      if (!active) return;
      setResolvedId(id);
      setStatus(error.response?.status === 404 ? 'not-found' : 'error');
    });
    return () => { active = false; };
  }, [id]);
  if (resolvedId !== id || status === 'loading') return <p className="detail-state">Cargando película...</p>;
  if (status === 'error') return <section className="detail-state" role="alert"><p>No pudimos cargar esta película.</p><Link className="detail-back-link" to="/club/peliculas">Volver a películas</Link></section>;
  if (status === 'not-found') return <section className="detail-state"><p>La película no existe o no está disponible.</p><Link className="detail-back-link" to="/club/peliculas">Volver a películas</Link></section>;
  const userId = user?.id_usuario ?? user?.id;
  const ownReviews = reviews.filter((review) => userId != null && String(review.id_usuario ?? review.autor?.id_usuario ?? review.autor?.id ?? review.author?.id) === String(userId));
  const otherReviews = reviews.filter((review) => !ownReviews.includes(review));
  const leftReviews = otherReviews.filter((_, index) => index % 2 === 0);
  const rightReviews = otherReviews.filter((_, index) => index % 2 !== 0);
  return <article className="movie-detail club-detail-page">
    <Link className="detail-back-link" to="/club/peliculas">← Volver a películas</Link>
    <section className="movie-hero"><div className="movie-hero__poster"><img src={resolveImage(movie.imagen)} alt={`Póster de ${movie.titulo}`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_POSTER; }} /></div><div className="movie-hero__content"><p className="section-eyebrow">Película del club</p><h1 className="section-title">{movie.titulo}</h1><p className="movie-hero__meta">{movie.director} · {movie.anio}</p><div className="movie-hero__synopsis-block"><p className="movie-hero__label">Sinopsis</p><p className="movie-hero__synopsis">{movie.sinopsis || 'Sinopsis no disponible.'}</p></div></div></section>
    <section className="reviews-section" aria-labelledby="reviews-title">
      <p className="section-eyebrow">Conversaciones</p><h2 id="reviews-title">Reseñas del Club</h2>
      {ownReviews.length === 0 && userId != null && <Link className="write-review-button" aria-label="Escribir reseña" title="Escribir reseña" to={`/club/resenas/nueva/${id}`}>+</Link>}
      {ownReviews.map((review) => <div className="own-review-block" key={review.id_resena}><ReviewCard review={review} variant="movie-detail" isOwnReview editReturnTo={`/club/peliculas/${movie.id_pelicula}`} onDelete={setDeleteId} onShare={setShareId} /></div>)}
      {otherReviews.length > 0 && <div className="reviews-columns" aria-label="Reseñas de otros miembros"><div className="reviews-column">{leftReviews.map((review) => <ReviewCard key={review.id_resena} review={review} variant="movie-detail" onShare={setShareId} />)}</div><div className="reviews-column">{rightReviews.map((review) => <ReviewCard key={review.id_resena} review={review} variant="movie-detail" onShare={setShareId} />)}</div></div>}
      {!reviews.length && <p>Todavía no hay reseñas para esta película.</p>}
    </section>
    {deleteId != null && <DeleteReviewDialog id={deleteId} onClose={() => setDeleteId(null)} onDeleted={handleDelete} />}
    {shareId != null && <ShareReviewDialog id={shareId} onClose={() => setShareId(null)} />}
  </article>;
}
