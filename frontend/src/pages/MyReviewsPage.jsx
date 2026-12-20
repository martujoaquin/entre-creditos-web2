import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReviewCard from '../components/ReviewCard';
import ClubLoading from '../components/ClubLoading';
import DeleteReviewDialog from '../components/DeleteReviewDialog';
import ShareReviewDialog from '../components/ShareReviewDialog';
import { deleteReview, getMyReviews } from '../services/clubApi';

export default function MyReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [shareId, setShareId] = useState(null);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setReviews(await getMyReviews()); }
    catch (err) { setError(err.response?.data?.mensaje || 'No se pudieron cargar tus reseñas.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const remove = async (id) => {
    await deleteReview(id);
    setReviews((items) => items.filter((item) => item.id_resena !== id));
  };
  return <section className="my-reviews-page"><header className="my-reviews-page__header"><p className="section-eyebrow">Tu archivo personal</p><h1 className="section-title">Mis reseñas</h1></header>
    {loading ? <ClubLoading className="my-reviews-page__state">Cargando tus reseñas...</ClubLoading> : error ? <div role="alert"><p>{error}</p><button type="button" onClick={load}>Reintentar</button></div> : !reviews.length ?
      <div className="my-reviews-page__empty"><h2>Todavía no escribiste ninguna reseña</h2><p>Cuando publiques tu primera reseña aparecerá acá.</p><Link className="btn-secondary" to="/club/peliculas">Explorar películas</Link></div> :
      <div className="my-reviews-list">{reviews.map((review) => <article className="my-review" key={review.id_resena}><ReviewCard review={review} variant="my-reviews" isOwnReview editReturnTo="/club/mis-resenas" onDelete={setDeleteId} onShare={setShareId} /></article>)}
      </div>}
    {deleteId != null && <DeleteReviewDialog id={deleteId} onClose={() => setDeleteId(null)} onDeleted={remove} />}
    {shareId != null && <ShareReviewDialog id={shareId} onClose={() => setShareId(null)} />}
  </section>;
}
