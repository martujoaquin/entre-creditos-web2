import React, { useEffect, useRef, useState } from 'react';

export default function DeleteReviewDialog({ id, onClose, onDeleted }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const confirm = async () => {
    if (pending.current) return;
    pending.current = true;
    setProcessing(true); setError('');
    try { await onDeleted(id); onClose(); }
    catch (err) { setError(err.response?.data?.mensaje || 'No se pudo eliminar la reseña.'); }
    finally { pending.current = false; setProcessing(false); }
  };
  return <dialog ref={dialog} className="delete-modal" aria-labelledby="delete-title" onCancel={(event) => { event.preventDefault(); if (!processing) onClose(); }} onClick={(event) => { if (event.target === event.currentTarget && !processing) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <button className="delete-modal__close" type="button" aria-label="Cerrar" disabled={processing} onClick={onClose}>×</button>
    <h3 id="delete-title">Eliminar reseña</h3>
    <p className="delete-modal__text">¿Seguro que querés eliminar tu reseña?</p>
    <p className="delete-modal__hint">Esta acción no se puede deshacer.</p>
    {error && <p className="delete-modal__error" role="alert">{error}</p>}
    <div className="delete-modal__actions"><button type="button" className="delete-modal__cancel" autoFocus disabled={processing} onClick={onClose}>Cancelar</button><button type="button" className="delete-modal__danger" disabled={processing} onClick={confirm}>{processing ? 'Eliminando...' : 'Eliminar reseña'}</button></div>
  </dialog>;
}
