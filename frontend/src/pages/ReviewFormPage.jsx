import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { createReview, getMovieReviews, getMovies, getReview, resolveImage, updateReview } from '../services/clubApi';
import { useAuth } from '../context/AuthContext';

const schema = yup.object({
  puntuacion: yup.number().typeError('Seleccioná una puntuación.').integer().min(1).max(5).required('Seleccioná una puntuación.'),
  frase_destacada: yup.string().trim().max(220, 'La frase no puede superar los 220 caracteres.'),
  contenido: yup.string().trim().required('Escribí tu reseña.')
});

export default function ReviewFormPage() {
  const { idPelicula, idResena } = useParams();
  // Cada recurso tiene su propio formulario, incluso si Router reutiliza la página.
  return <ReviewForm key={`${idPelicula ? 'new' : 'edit'}:${idPelicula || idResena}`} idPelicula={idPelicula} idResena={idResena} />;
}

function ReviewForm({ idPelicula, idResena }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user } = useAuth();
  const [movie, setMovie] = useState(null);
  const [error, setError] = useState('');
  const [archived, setArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(false);
  const { register, reset, trigger, watch, handleSubmit, formState: { errors, isSubmitting, isValid } } = useForm({ mode: 'onChange', resolver: yupResolver(schema), defaultValues: { puntuacion: '', frase_destacada: '', contenido: '' } });
  useEffect(() => {
    let active = true;
    mounted.current = true;
    setLoading(true);
    setMovie(null);
    setError('');
    setArchived(false);
    reset({ puntuacion: '', frase_destacada: '', contenido: '' });
    async function load() {
      try {
        if (!/^[1-9]\d*$/.test(idPelicula || idResena || '') || !Number.isSafeInteger(Number(idPelicula || idResena))) {
          throw new Error('Identificador inválido.');
        }
        const review = idResena ? await getReview(idResena) : null;
        if (!active) return;
        if (idResena && (!review || String(review.id_resena) !== idResena)) throw new Error('Reseña no disponible.');
        const userId = user?.id_usuario ?? user?.id;
        if (review && String(review.id_usuario) !== String(userId)) throw new Error('Sin permisos');
        if (review?.pelicula?.activo != null && Number(review.pelicula.activo) === 0) {
          if (active) setArchived(true);
          return;
        }
        if (!idResena) {
          const reviews = await getMovieReviews(idPelicula);
          if (!active) return;
          if (reviews.some((item) => String(item.id_usuario ?? item.autor?.id_usuario) === String(userId))) {
            if (active) navigate(`/club/peliculas/${idPelicula}`, { replace: true });
            return;
          }
        }
        const movies = await getMovies();
        const found = movies.find((item) => String(item.id_pelicula) === String(review?.id_pelicula ?? idPelicula));
        if (!active) return;
        if (!found) throw new Error('Película no disponible.');
        if (review) {
          reset({ puntuacion: String(review.puntuacion), frase_destacada: review.frase_destacada || '', contenido: review.contenido });
          await trigger();
        }
        if (!active) return;
        setMovie(found);
      } catch (err) { if (active) setError(err.response?.data?.mensaje || 'No se pudo cargar la reseña o película.'); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; mounted.current = false; };
  }, [idPelicula, idResena, reset, trigger, navigate, user]);
  const moviePath = movie ? `/club/peliculas/${movie.id_pelicula}` : null;
  // El detalle solo es un origen válido si pertenece a la película cargada.
  const back = idResena
    ? (state?.returnTo === moviePath && moviePath ? moviePath : '/club/mis-resenas')
    : moviePath;
  const submit = async (values) => {
    if (loading || !movie || !mounted.current) return;
    setError('');
    try {
      if (idResena) await updateReview(idResena, values);
      else await createReview({ ...values, id_pelicula: Number(movie.id_pelicula) });
      if (mounted.current) navigate(back);
    } catch (err) { if (mounted.current) setError(err.response?.data?.mensaje || 'No se pudo guardar la reseña.'); }
  };
  if (loading) return <p>Cargando película...</p>;
  if (archived) return <section className="club-page-state" role="status">
    <p>Esta reseña está archivada porque la película está inactiva. Podrás editarla cuando la película vuelva a estar disponible.</p>
    <Link className="club-primary-button" to="/club/mis-resenas">Volver a Mis reseñas</Link>
  </section>;
  if (!movie) return <section className="club-page-state">
    <p role="alert">{error}</p><Link className="club-primary-button" to="/club/mis-resenas">Volver a Mis reseñas</Link>
  </section>;
  return <section className="new-review-page">
    <Link className="review-back-link" to={back}>← {back === '/club/mis-resenas' ? 'Volver a mis reseñas' : 'Volver a la película'}</Link>
    <article className="new-review-card">
      <header className="new-review-header"><p className="section-eyebrow">{idResena ? 'Editar reseña' : 'Nueva reseña'}</p>
        <div className="movie-context"><img src={resolveImage(movie.imagen)} alt={`Póster de ${movie.titulo}`} /><div><h1>{movie.titulo}</h1><p>{movie.director} · {movie.anio}</p></div></div>
      </header>
      <form className="review-form" onSubmit={handleSubmit(submit)} noValidate>
        <fieldset className="rating-field" disabled={isSubmitting}><legend>Puntuación</legend><div className="rating-options">
          {[1, 2, 3, 4, 5].map((rating) => <label className="rating-option" key={rating}><input type="radio" value={rating} {...register('puntuacion')} /><span>{rating}</span></label>)}
        </div>{errors.puntuacion && <p className="field-error">{errors.puntuacion.message}</p>}</fieldset>
        <label className="review-field"><span>Frase destacada</span><input maxLength={220} placeholder="Una idea breve que concentre tu mirada" {...register('frase_destacada')} /><small className="field-counter">{(watch('frase_destacada') || '').length}/220</small>{errors.frase_destacada && <p className="field-error">{errors.frase_destacada.message}</p>}</label>
        <label className="review-field"><span>Reseña</span><textarea rows={10} placeholder="Escribí tu lectura de la película" {...register('contenido')} />{errors.contenido && <p className="field-error">{errors.contenido.message}</p>}</label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="form-actions"><Link className="btn-secondary" to={back}>Cancelar</Link><button className="btn-primary" disabled={!isValid || isSubmitting} type="submit">{isSubmitting ? 'Guardando...' : idResena ? 'Guardar cambios' : 'Publicar reseña'}</button></div>
      </form>
    </article>
  </section>;
}
