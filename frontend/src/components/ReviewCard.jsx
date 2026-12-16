import React, { useState } from 'react';
import { API_ORIGIN, DEFAULT_POSTER, resolveImage } from '../services/clubApi';

const AVATAR_FALLBACK = `${API_ORIGIN}/uploads/avatars/default-avatar.png`;

export default function ReviewCard({ review, variant = 'home', isOwnReview = false }) {
  const [expanded, setExpanded] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const movie = review.movie || review.pelicula || {};
  const author = review.author || review.autor || {};
  const content = review.excerpt || review.contenido || '';
  const quote = review.highlightedQuote || review.frase_destacada || '';
  const dateValue = review.createdAt || review.fecha_creacion;
  const date = dateValue ? new Date(dateValue).toLocaleDateString('es-AR') : '';
  const rating = Number(review.rating ?? review.puntuacion ?? 0);
  const compact = variant === 'movie-detail' || variant === 'my-reviews';
  const canExpand = content.length > 260;
  const authorName = author.name || author.nombre_completo || 'Miembro del club';
  const avatar = author.avatarUrl || author.avatar || author.imagen;
  return <article className={`review review--${variant} club-review-card club-review-card--${variant}${isOwnReview ? ' club-review-card--own' : ''}`}>
    {!compact && <div className="review-image"><div className="review-image__button"><img src={resolveImage(movie.imageUrl || movie.imagen)} alt={`Póster de ${movie.title || movie.titulo || 'la película'}`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_POSTER; }} /></div></div>}
    <div className="review-body">
      {compact && <div className="review-kicker"><span className="own-review-label">{isOwnReview ? 'MI RESEÑA' : 'RESEÑA DEL CLUB'}</span><span className="rating-badge" aria-label={`Puntuación: ${rating} sobre 5`}><span className="clapper-icon" aria-hidden="true" />{rating}/5</span></div>}
      {!compact && <><header className="review-header"><h3 className="review-title">{movie.title || movie.titulo || 'Reseña del Club'} <span>{movie.year || movie.anio || ''}</span></h3><p>Dirigida por {movie.director || ''}</p></header><div className="movie-rule" aria-hidden="true" /><div className="rating-badge rating-badge--general-content" aria-label={`Puntuación: ${rating} sobre 5`}><span className="clapper-icon" aria-hidden="true" />{rating}/5</div></>}
      {compact && movie.title && <><header className="review-header"><h3 className="review-title">{movie.title}</h3><p>{movie.director ? `Dirigida por ${movie.director}` : ''}{movie.year ? ` · ${movie.year}` : ''}</p></header><div className="movie-rule" aria-hidden="true" /></>}
      {quote && <p className="review-quote">“{quote}”</p>}
      <p className={`fragment${expanded ? '' : ' fragment--collapsed'}`}>“{canExpand && !expanded ? `${content.slice(0, 260).trim()}…` : content}”</p>
      {canExpand && <div className="review-expand-slot"><button className="review-expand-button" type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? 'Mostrar menos' : 'Ver reseña completa'}</button></div>}
      <footer className="review-footer"><div className="review-author">{!avatarFailed ? <img src={resolveImage(avatar || AVATAR_FALLBACK)} alt={`Avatar de ${authorName}`} onError={(event) => { if (event.currentTarget.src !== AVATAR_FALLBACK) { event.currentTarget.src = AVATAR_FALLBACK; } else { setAvatarFailed(true); } }} /> : <span aria-hidden="true">{authorName.charAt(0).toUpperCase()}</span>}<p>{authorName}</p></div>{date && <time dateTime={dateValue}>{date}</time>}</footer>
    </div>
  </article>;
}
