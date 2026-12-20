import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReviewCard from '../components/ReviewCard';
import ClubLoading from '../components/ClubLoading';
import { getSharedReviews, resolveImage } from '../services/clubApi';

function SenderAvatar({ sender }) {
  const [failed, setFailed] = useState(false);
  const name = sender?.nombre_completo || 'Miembro del club';
  return <span className="shared-review__avatar" aria-hidden="true">
    {sender?.avatar && !failed ? <img src={resolveImage(sender.avatar)} alt="" onError={() => setFailed(true)} /> : name.trim().charAt(0).toUpperCase()}
  </span>;
}

function sharedDate(value) {
  if (!value) return '';
  const date = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export default function SharedReviewsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setItems(await getSharedReviews()); }
    catch { setError('No pudimos cargar las reseñas compartidas.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  return <section className="shared-page">
    <header className="shared-page__header">
      <p className="section-eyebrow">Recomendaciones directas</p>
      <h1 className="section-title">Compartidas conmigo</h1>
      <p>Reseñas que otros miembros eligieron especialmente para vos.</p>
    </header>
    {loading ? <ClubLoading className="shared-page__state">Cargando reseñas compartidas...</ClubLoading> : error ?
      <div className="shared-page__state" role="alert"><p>{error}</p><button type="button" onClick={load}>Reintentar</button></div> : !items.length ?
      <div className="shared-page__empty"><h2>Todavía no compartieron reseñas con vos</h2><p>Cuando otro miembro quiera recomendarte una reseña, va a aparecer acá.</p><Link to="/club/home">Explorar reseñas</Link></div> :
      <div className="shared-reviews" aria-label="Reseñas compartidas conmigo">{items.filter((item) => item.resena).map((item) =>
        <article className="shared-review" key={item.id_compartida}>
          <header className="shared-review__context"><SenderAvatar sender={item.remitente} /><div>
            <p><strong>{item.remitente?.nombre_completo || 'Miembro del club'}</strong> compartió esta reseña con vos</p>
            {sharedDate(item.fecha_compartida) && <time dateTime={String(item.fecha_compartida).replace(' ', 'T')}>Compartida el {sharedDate(item.fecha_compartida)}</time>}
          </div></header>
          <ReviewCard review={item.resena} variant="general" />
        </article>)}</div>}
  </section>;
}
