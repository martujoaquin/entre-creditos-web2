import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getShareUsers, resolveImage, shareReview } from '../services/clubApi';

function MemberAvatar({ member }) {
  const [failed, setFailed] = useState(false);
  return <span className="share-modal__avatar" aria-hidden="true">
    {member.avatar && !failed ? <img src={resolveImage(member.avatar)} alt="" onError={() => setFailed(true)} /> : (member.nombre_completo || '').trim().charAt(0).toUpperCase()}
  </span>;
}

export default function ShareReviewDialog({ id, onClose }) {
  const { user } = useAuth();
  const dialog = useRef(null);
  const pending = useRef(false);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError('');
    getShareUsers().then((items) => {
      if (active) setMembers(items.filter((member) => String(member.id_usuario) !== String(user?.id_usuario ?? user?.id)));
    }).catch(() => { if (active) setLoadError('No pudimos cargar los miembros.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt, user?.id_usuario, user?.id]);
  const filtered = members.filter((member) => member.nombre_completo.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const toggle = (memberId) => {
    setError('');
    setSelected((current) => current.includes(memberId) ? current.filter((value) => value !== memberId) : current.length < 20 ? [...current, memberId] : current);
  };
  const submit = async () => {
    if (!selected.length || pending.current) return;
    pending.current = true; setProcessing(true); setError('');
    try {
      const response = await shareReview(id, selected);
      const added = response.compartidos?.length || 0;
      const existing = response.ya_compartidos?.length || 0;
      setResult(added ? `Reseña compartida con ${added} ${added === 1 ? 'miembro' : 'miembros'}.${existing ? ` Ya compartida con ${existing}.` : ''}` : 'La reseña ya había sido compartida con los miembros seleccionados.');
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No pudimos compartir la reseña. Intentá nuevamente.');
    } finally { pending.current = false; setProcessing(false); }
  };
  return <dialog ref={dialog} className="delete-modal share-modal" aria-labelledby="share-review-title"
    onCancel={(event) => { event.preventDefault(); if (!pending.current) onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget || pending.current) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}>
    <button type="button" className="delete-modal__close" aria-label="Cerrar" disabled={processing} onClick={onClose}>×</button>
    <h3 id="share-review-title">Compartir reseña</h3>
    {result ? <><p className="delete-modal__text" role="status">{result}</p><div className="share-modal__actions"><button type="button" className="share-modal__primary" autoFocus onClick={onClose}>Cerrar</button></div></> : <>
      <p className="delete-modal__text">Elegí con quién querés compartir esta reseña.</p>
      <label className="share-modal__search"><span>Buscar miembro</span><input type="search" placeholder="Buscar miembro..." value={query} onChange={(event) => setQuery(event.target.value)} disabled={loading || processing} /></label>
      {error && <p className="delete-modal__error" role="alert">{error}</p>}
      <div className="share-modal__users" aria-live="polite">
        {loading ? <p className="share-modal__state">Cargando miembros...</p> : loadError ?
          <div className="share-modal__state" role="alert">{loadError} <button type="button" className="review-expand-button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button></div> :
          !members.length ? <p className="share-modal__state">No hay otros miembros disponibles para compartir.</p> :
          !filtered.length ? <p className="share-modal__state">No encontramos miembros con ese nombre.</p> :
          filtered.map((member) => <label className="share-modal__user" key={member.id_usuario}>
            <MemberAvatar member={member} /><span className="share-modal__name">{member.nombre_completo}</span>
            <input type="checkbox" checked={selected.includes(member.id_usuario)} disabled={processing || (selected.length >= 20 && !selected.includes(member.id_usuario))} onChange={() => toggle(member.id_usuario)} />
          </label>)}
      </div>
      <div className="share-modal__selection" aria-live="polite">{selected.length > 0 && `${selected.length} ${selected.length === 1 ? 'miembro seleccionado' : 'miembros seleccionados'}`}</div>
      <div className="share-modal__actions">
        <button type="button" className="delete-modal__cancel" disabled={processing} onClick={onClose}>Cancelar</button>
        <button type="button" className="share-modal__primary" disabled={!selected.length || processing || loading} onClick={submit}>{processing ? 'Compartiendo...' : 'Compartir reseña'}</button>
      </div>
    </>}
  </dialog>;
}
