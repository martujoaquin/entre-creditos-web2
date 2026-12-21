import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useAuth } from '../context/AuthContext';
import { resolveAvatar, DEFAULT_AVATAR } from '../services/clubApi';
import { getProfile, saveProfile, changeProfilePassword } from '../services/profileApi';
import { passwordRequirements as requirements, newPasswordSchema, confirmationSchema } from '../utils/passwordRules';
import ClubLoading from '../components/ClubLoading';

const normalizeName = (value) => (value || '').replace(/\s+/gu, ' ').trim();
const validName = (value) => {
  const name = normalizeName(value);
  const parts = name.split(' ');
  return name.length >= 5 && name.length <= 100 && /^[\p{L}\s'-]+$/u.test(name)
    && parts.length >= 2 && parts.every((part) => /\p{L}{2,}/u.test(part));
};
const nameSchema = yup.object({ nombre: yup.string().required('El nombre completo es obligatorio.').test('name', 'Ingresá nombre y apellido, con al menos dos letras en cada parte (máximo 100 caracteres).', validName) });
const passwordSchema = yup.object({
  actual: yup.string().required('Ingresá la contraseña actual.'),
  nueva: newPasswordSchema
    .test('different', 'La nueva contraseña debe ser distinta a la actual.', function (v) { return v !== this.parent.actual; }),
  confirmacion: confirmationSchema
});
const allowedImages = ['image/jpeg', 'image/png', 'image/webp'];
const defaultAvatar = DEFAULT_AVATAR;
const message = (err, fallback) => err.response?.data?.mensaje || fallback;

function Avatar({ src, name, className }) {
  const [failed, setFailed] = useState('');
  useEffect(() => setFailed(''), [src]);
  return failed === 'fallback'
    ? <span className={className + ' profile-avatar-fallback'} aria-label={'Avatar de ' + name}>{name?.trim().charAt(0).toUpperCase() || 'U'}</span>
    : <img className={className} src={failed === 'source' ? defaultAvatar : src || defaultAvatar} alt={'Avatar de ' + name}
      onError={() => setFailed(failed === 'source' || !src || src === defaultAvatar ? 'fallback' : 'source')} />;
}

function PasswordField({ label, name, register, error, disabled }) {
  const [visible, setVisible] = useState(false);
  return <div className="profile-form__field">
    <label htmlFor={'profile-' + name}>{label}</label>
    <div className="profile-password">
      <input id={'profile-' + name} type={visible ? 'text' : 'password'} autoComplete={name === 'actual' ? 'current-password' : 'new-password'} disabled={disabled} {...register(name)} />
      <button className="profile-password__toggle" type="button" aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()} onClick={() => setVisible(!visible)}>
        <svg className="profile-password__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          {visible ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c5 0 8.8 4.2 10 8a12.6 12.6 0 0 1-3 4.7" /><path d="M6.6 6.6A12.4 12.4 0 0 0 2 12c1.2 3.8 5 8 10 8 1.5 0 2.9-.4 4.1-1" /></>
            : <><path d="M2 12c1.2-3.8 5-8 10-8s8.8 4.2 10 8c-1.2 3.8-5 8-10 8s-8.8-4.2-10-8z" /><circle cx="12" cy="12" r="3" /></>}
        </svg>
      </button>
    </div>
    {error && <p className="profile-form__error" role="alert">{error.message}</p>}
  </div>;
}

function ProfileEditor({ user, onCancel, onSaved }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: yupResolver(nameSchema), defaultValues: { nombre: user.nombre_completo }
  });
  const [file, setFile] = useState(null);
  const fileInput = useRef(null);
  const [fileError, setFileError] = useState('');
  const [preview, setPreview] = useState('');
  const [error, setErrorMessage] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const selectFile = (event) => {
    const selected = event.target.files?.[0] || null;
    setFile(null);
    setFileError('');
    if (!selected) return;
    if (!allowedImages.includes(selected.type) || selected.size > 2 * 1024 * 1024) {
      setFileError('Seleccioná una imagen JPG, PNG o WebP de hasta 2 MB.');
      event.target.value = '';
      return;
    }
    setFile(selected);
  };
  const discardFile = () => {
    setFile(null);
    setFileError('');
    if (fileInput.current) fileInput.current.value = '';
  };
  const submit = async (values) => {
    if (fileError) return;
    setErrorMessage('');
    try {
      const updated = await saveProfile(normalizeName(values.nombre), file);
      await onSaved(updated);
    } catch (err) { setErrorMessage(message(err, 'No pudimos guardar los cambios.')); }
  };
  return <form className="profile-form" onSubmit={handleSubmit(submit)} noValidate>
    <h2>Datos del perfil</h2>
    <div className="profile-form__avatar">
      <Avatar className="profile-form__preview" src={preview || resolveAvatar(user.avatar)} name={user.nombre_completo} />
      <div className="profile-form__file">
        <label htmlFor="profile-avatar">Cambiar foto</label>
        <input ref={fileInput} id="profile-avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectFile} disabled={isSubmitting} />
        <span>{file?.name || 'Ningún archivo seleccionado'}</span>
        {(file || fileError) && <button className="btn-secondary" type="button" disabled={isSubmitting} onClick={discardFile}>Descartar selección</button>}
      </div>
    </div>
    {fileError && <p className="profile-form__error" role="alert">{fileError}</p>}
    <div className="profile-form__field">
      <label htmlFor="profile-name">Nombre completo</label>
      <input id="profile-name" autoComplete="name" maxLength={100} disabled={isSubmitting} {...register('nombre')} />
      {errors.nombre && <p className="profile-form__error" role="alert">{errors.nombre.message}</p>}
    </div>
    {error && <p className="profile-form__error" role="alert">{error}</p>}
    <div className="profile-form__actions">
      <button className="btn-primary" disabled={isSubmitting || Boolean(fileError)}>{isSubmitting ? 'Guardando...' : 'Guardar cambios'}</button>
      <button className="btn-secondary" type="button" disabled={isSubmitting} onClick={onCancel}>Cancelar</button>
    </div>
  </form>;
}

function PasswordEditor() {
  const { replaceSession, logout } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = useForm({ resolver: yupResolver(passwordSchema) });
  const [notice, setNotice] = useState(null);
  const value = watch('nueva') || '';
  const submit = async (values) => {
    setNotice(null);
    try {
      const data = await changeProfilePassword(values);
      if (!data.token) {
        logout();
        navigate('/login?password=actualizada', { replace: true });
        return;
      }
      replaceSession(data.token);
      reset();
      setNotice({ success: true, text: 'Contraseña actualizada correctamente.' });
    } catch (err) { setNotice({ success: false, text: message(err, 'No pudimos actualizar la contraseña.') }); }
  };
  return <form className="profile-form profile-form--password" onSubmit={handleSubmit(submit)} noValidate>
    <h2>Cambiar contraseña</h2>
    <PasswordField label="Contraseña actual" name="actual" register={register} error={errors.actual} disabled={isSubmitting} />
    <PasswordField label="Nueva contraseña" name="nueva" register={register} error={errors.nueva} disabled={isSubmitting} />
    <ul className="profile-password-help">
      {requirements.map(([label, test]) => <li key={label} className={test(value) ? 'profile-password-help__item--met' : ''}>
        <span aria-hidden="true">{test(value) ? '✓' : '✗'}</span> {label}
      </li>)}
    </ul>
    <PasswordField label="Confirmar nueva contraseña" name="confirmacion" register={register} error={errors.confirmacion} disabled={isSubmitting} />
    {notice && <p className={notice.success ? 'profile-form__success' : 'profile-form__error'} role={notice.success ? 'status' : 'alert'}>{notice.text}</p>}
    <div className="profile-form__actions"><button className="btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Actualizando...' : 'Actualizar contraseña'}</button></div>
  </form>;
}

function memberSince(value) {
  const date = new Date(typeof value === 'string' ? value.replace(' ', 'T') : NaN);
  if (Number.isNaN(date.getTime())) return 'No disponible';
  const formatted = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export default function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try { setProfile(await getProfile()); }
    catch (err) { setError(message(err, 'No pudimos cargar tu perfil.')); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const saved = async (usuario) => {
    setProfile((previous) => ({ ...previous, usuario }));
    setEditing(false);
    setNotice('Cambios guardados correctamente.');
    try { await refreshUser(); }
    catch { setNotice('Cambios guardados. No pudimos actualizar el menú de usuario.'); }
  };
  const user = profile?.usuario;
  const stats = profile?.estadisticas;
  return <section className="profile-page">
    <header className="profile-page__header"><p className="section-eyebrow">Tu lugar en el club</p><h1 className="section-title">Perfil</h1></header>
    {loading ? <ClubLoading className="profile-state">Cargando perfil...</ClubLoading> : error ? <div className="profile-state profile-state--error" role="alert">
      <p>{error}</p><button className="btn-secondary" type="button" onClick={load}>Reintentar</button>
    </div> : user && stats && <>
      <article className="profile-card">
        <div className="profile-card__avatar-wrap"><Avatar className="profile-card__avatar" src={resolveAvatar(user.avatar)} name={user.nombre_completo} /></div>
        <div className="profile-card__body"><h2>{user.nombre_completo}</h2><p className="profile-card__email">{user.email}</p><p className="profile-card__member">Miembro desde {memberSince(user.fecha_registro)}</p></div>
        <button className="btn-secondary profile-card__edit" type="button" onClick={() => { setEditing(true); setNotice(''); }}>Editar perfil</button>
      </article>
      {notice && <p className="profile-form__success" role="status">{notice}</p>}
      {editing && <><ProfileEditor user={user} onSaved={saved} onCancel={() => { setEditing(false); setNotice(''); }} /><PasswordEditor /></>}
      <section className="profile-stats" aria-label="Estadísticas del perfil">
        {[
          ['Reseñas publicadas', stats.cantidad_resenas],
          ['Calificación promedio', stats.promedio_puntuacion == null ? '—' : Number(stats.promedio_puntuacion).toFixed(1)],
          ['Género más reseñado', stats.genero_mas_resenado || 'Sin reseñas'],
          ['Reseñas compartidas por vos', stats.cantidad_compartidas]
        ].map(([label, value]) => <article className="profile-stat" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </section>
      <div className="profile-cta"><Link className="btn-primary" to="/club/mis-resenas">Mis reseñas</Link></div>
    </>}
  </section>;
}
