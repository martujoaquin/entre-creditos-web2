import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_AVATAR, DEFAULT_POSTER, resolveAvatar, resolveImage } from '../services/clubApi';

const AVATAR_FALLBACK = DEFAULT_AVATAR;

export default function ReviewCard({ review, variant = 'home', isOwnReview = false, onDelete, onShare, editReturnTo }) {
  const [expanded, setExpanded] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [archiveVisible, setArchiveVisible] = useState(false);
  const archiveContentId = useId();
  const movie = review.movie || review.pelicula || {};
  const archived = movie.activo != null && Number(movie.activo) === 0;
  const showArchive = archived && variant === 'my-reviews';
  const author = review.author || review.autor || {};
  const content = review.excerpt || review.contenido || '';
  const quote = review.highlightedQuote || review.frase_destacada || '';
  const dateValue = review.createdAt || review.fecha_creacion;
  const date = dateValue ? new Date(dateValue).toLocaleDateString('es-AR') : '';
  const rating = Number(review.rating ?? review.puntuacion ?? 0);
  const compact = variant === 'movie-detail';
  const canExpand = content.length > 260;
  const authorName = author.name || author.nombre_completo || 'Miembro del club';
  const avatar = author.avatarUrl || author.avatar || author.imagen;
  const movieId = movie.id_pelicula || movie.id || review.id_pelicula;
  const movieRoute = movieId ? `/club/peliculas/${movieId}` : null;
  const actions = [];
  if (isOwnReview && onDelete) {
    if (!archived) actions.push({ name: 'edit', content: <Link to={`/club/resenas/editar/${review.id_resena}`} state={editReturnTo ? { returnTo: editReturnTo } : undefined}>Editar</Link> });
    actions.push({ name: 'delete', content: <button type="button" onClick={() => onDelete(review.id_resena)}>Eliminar</button> });
  }
  if (onShare && !archived) actions.push({ name: 'share', content: <button type="button" onClick={() => onShare(review.id_resena ?? review.id)}>Compartir</button> });
  const poster = <img src={resolveImage(movie.imageUrl || movie.imagen)} alt={`Póster de ${movie.title || movie.titulo || 'la película'}`} onError={(event) => { if (event.currentTarget.src !== DEFAULT_POSTER) event.currentTarget.src = DEFAULT_POSTER; }} />;
  return <article className={`review review--${variant} club-review-card club-review-card--${variant}${isOwnReview ? ' club-review-card--own' : ''}`}>
    {!compact && variant !== 'my-reviews' && <div className="review-image">{(variant === 'home' || variant === 'general') && movieRoute ? <Link className="review-image__button" to={movieRoute}>{poster}</Link> : <div className="review-image__button">{poster}</div>}</div>}
    <div className="review-body">
      {compact && <div className="review-kicker"><span className="own-review-label">{isOwnReview ? 'MI RESEÑA' : 'RESEÑA DEL CLUB'}</span><span className="rating-badge" aria-label={`Puntuación: ${rating} sobre 5`}><span className="clapper-icon" aria-hidden="true" />{rating}/5</span></div>}
      {variant === 'my-reviews' ? <><header className="my-reviews-header"><div><span className="section-eyebrow">Película</span><h3>{archived ? movie.title || movie.titulo : <Link to={`/club/peliculas/${review.id_pelicula}`}>{movie.title || movie.titulo}</Link>}</h3><p>{movie.director} · {movie.year || movie.anio}</p><time dateTime={dateValue}>{date}</time></div><span className="rating-badge" aria-label={`Puntuación: ${rating} sobre 5`}><span className="clapper-icon" aria-hidden="true" />{rating}/5</span></header><div className="movie-rule" /></> : !compact && <><header className="review-header"><h3 className="review-title">{(variant === 'home' || variant === 'general') && movieRoute ? <Link to={movieRoute}>{movie.title || movie.titulo}</Link> : movie.title || movie.titulo || 'Reseña del Club'} <span>{movie.year || movie.anio || ''}</span></h3><p>Dirigida por {movie.director || ''}</p></header><div className="movie-rule" aria-hidden="true" /><div className="rating-badge rating-badge--general-content" aria-label={`Puntuación: ${rating} sobre 5`}><span className="clapper-icon" aria-hidden="true" />{rating}/5</div></>}
      {compact && movie.title && <><header className="review-header"><h3 className="review-title">{movie.title}</h3><p>{movie.director ? `Dirigida por ${movie.director}` : ''}{movie.year ? ` · ${movie.year}` : ''}</p></header><div className="movie-rule" aria-hidden="true" /></>}
      {showArchive ? <div className="review-archive">
        <div className="review-archive__notice">
          <p><strong>Película inactiva</strong><span>Reseña archivada</span></p>
          <button className="review-archive__toggle" type="button" aria-expanded={archiveVisible}
            aria-controls={archiveContentId} onClick={() => setArchiveVisible((value) => !value)}>
            {archiveVisible ? 'Ocultar reseña' : 'Ver mi reseña'}
          </button>
        </div>
        <div id={archiveContentId} className={`review-archive__viewport${archiveVisible ? '' : ' review-archive__viewport--hidden'}`}
          aria-hidden={!archiveVisible}>
          <div className="review-archive__copy">
            {quote && <p className="review-quote">“{quote}”</p>}
            <p className="fragment">“{content}”</p>
          </div>
        </div>
      </div> : <>
        {quote && <p className="review-quote">“{quote}”</p>}
        <p className={`fragment${expanded ? '' : ' fragment--collapsed'}`}>“{canExpand && !expanded ? `${content.slice(0, 260).trim()}…` : content}”</p>
        {canExpand && <div className="review-expand-slot"><button className="review-expand-button" type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? 'Mostrar menos' : 'Ver reseña completa'}</button></div>}
      </>}
      {variant !== 'my-reviews' && <footer className="review-footer"><div className="review-author">{!avatarFailed ? <img src={resolveAvatar(avatar)} alt={`Avatar de ${authorName}`} onError={(event) => { if (event.currentTarget.getAttribute('src') !== AVATAR_FALLBACK) { event.currentTarget.src = AVATAR_FALLBACK; } else { setAvatarFailed(true); } }} /> : <span aria-hidden="true">{authorName.charAt(0).toUpperCase()}</span>}<p>{authorName}</p></div>{date && <time dateTime={dateValue}>{date}</time>}</footer>}
      {actions.length > 0 && <div className="review-actions" aria-label="Acciones de reseña">
        {actions.map(({ name, content }, index) => <span className="review-action" key={name}>
          {index > 0 && <span className="review-action__separator" aria-hidden="true">·</span>}{content}
        </span>)}
      </div>}
    </div>
  </article>;
}
