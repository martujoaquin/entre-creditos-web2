import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useAuth } from '../context/AuthContext';
import { getAdminUsers, updateAdminUser, resetAdminUserPassword } from '../services/adminApi';
import { DEFAULT_AVATAR, resolveAvatar } from '../services/clubApi';

const normalizeName = (value) => (value || '').replace(/\s+/gu, ' ').trim();
const validName = (value) => {
  const name = normalizeName(value);
  const parts = name.split(' ');
  return name.length >= 5 && name.length <= 100 && /^[\p{L}\s'-]+$/u.test(name)
    && parts.length >= 2 && parts.every((part) => /\p{L}{2,}/u.test(part));
};
const schema = yup.object({
  nombre_completo: yup.string().required('El nombre completo es obligatorio.')
    .test('name', 'Ingresá nombre y apellido, con al menos dos letras en cada parte (máximo 100 caracteres).', validName),
  email: yup.string().trim().required('El email es obligatorio.').email('El email no es válido.')
    .max(150, 'El email no puede superar los 150 caracteres.')
});
const message = (error, fallback) => error.response?.data?.mensaje || fallback;
const active = (user) => Number(user.activo) === 1;
const admin = (user) => Number(user.es_admin) === 1;

function UserAvatar({ user, src, className = 'admin-user-avatar' }) {
  const source = src || resolveAvatar(user.avatar);
  const [failed, setFailed] = useState('');
  useEffect(() => setFailed(''), [source]);
  if (failed === 'fallback') {
    return <span className={className + ' admin-user-avatar--fallback'} aria-label={'Avatar de ' + user.nombre_completo}>
      {user.nombre_completo?.trim().charAt(0).toUpperCase() || 'U'}
    </span>;
  }
  return <img className={className} src={failed === 'source' ? DEFAULT_AVATAR : source}
    alt={'Avatar de ' + user.nombre_completo}
    onError={() => setFailed(failed === 'source' || source === DEFAULT_AVATAR ? 'fallback' : 'source')} />;
}

function useModal(dialog) {
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [dialog]);
}

function EditDialog({ user, onClose, onSuccess }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  useModal(dialog);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { nombre_completo: user.nombre_completo, email: user.email }
  });
  const [file, setFile] = useState(null);
  const fileInput = useRef(null);
  const [preview, setPreview] = useState('');
  const [fileError, setFileError] = useState('');
  const [error, setError] = useState('');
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
    if (selected && (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 2 * 1024 * 1024)) {
      event.target.value = '';
      setFileError('Seleccioná una imagen JPG, PNG o WebP de hasta 2 MB.');
      return;
    }
    setFile(selected);
  };
  const discardFile = () => {
    setFile(null);
    setFileError('');
    if (fileInput.current) fileInput.current.value = '';
  };
  const close = () => { if (!pending.current) onClose(); };
  const submit = async (values) => {
    if (pending.current || fileError) return;
    pending.current = true;
    setError('');
    const body = new FormData();
    body.append('nombre_completo', normalizeName(values.nombre_completo));
    body.append('email', values.email.trim());
    if (file) body.append('avatar', file);
    try {
      await updateAdminUser(user.id_usuario, body);
      onSuccess('Usuario actualizado.');
    } catch (err) {
      setError(message(err, 'No pudimos actualizar el usuario.'));
    } finally { pending.current = false; }
  };
  return <dialog ref={dialog} className="admin-modal admin-users-dialog" aria-labelledby="edit-user-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="admin-modal__header"><h3 id="edit-user-title">Editar usuario</h3>
      <button type="button" aria-label="Cerrar modal" disabled={isSubmitting} onClick={close}>×</button></header>
    <form className="admin-modal__body" onSubmit={handleSubmit(submit)} noValidate>
      <label>Nombre completo<input type="text" maxLength={100} disabled={isSubmitting} {...register('nombre_completo')} /></label>
      {errors.nombre_completo && <p className="admin-modal__error" role="alert">{errors.nombre_completo.message}</p>}
      <label>Email<input type="email" maxLength={150} disabled={isSubmitting} {...register('email')} /></label>
      {errors.email && <p className="admin-modal__error" role="alert">{errors.email.message}</p>}
      <label>Avatar<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={isSubmitting} onChange={selectFile} /></label>
      <div className="admin-users__preview"><UserAvatar user={user} src={preview} /><span>{file?.name || 'Avatar actual'}</span></div>
      {(file || fileError) && <button className="admin-secondary-button" type="button" disabled={isSubmitting} onClick={discardFile}>Descartar selección</button>}
      {(fileError || error) && <p className="admin-modal__error" role="alert">{fileError || error}</p>}
      <footer className="admin-modal__footer">
        <button className="admin-secondary-button" type="button" disabled={isSubmitting} onClick={close}>Cancelar</button>
        <button className="admin-primary-button" type="submit" disabled={isSubmitting || Boolean(fileError)}>{isSubmitting ? 'Guardando...' : 'Guardar cambios'}</button>
      </footer>
    </form>
  </dialog>;
}

function ActionDialog({ user, type, onClose, onSuccess }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  useModal(dialog);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const role = type === 'role';
  const removing = role ? admin(user) : active(user);
  const title = role ? (removing ? 'Quitar permisos de administrador' : 'Otorgar permisos de administrador')
    : (removing ? 'Inactivar usuario' : 'Reactivar usuario');
  const question = role
    ? (removing ? '¿Deseás quitar los permisos de administrador a este usuario?' : '¿Deseás otorgar permisos de administrador a este usuario?')
    : (removing ? '¿Deseás inactivar este usuario?' : '¿Deseás reactivar este usuario?');
  const help = role ? (removing ? 'Ya no podrá acceder al Panel de Administración.' : 'Podrá acceder y gestionar todo el Panel de Administración.')
    : (removing ? 'No podrá iniciar sesión hasta que sea reactivado.' : '');
  const close = () => { if (!pending.current) onClose(); };
  const confirm = async () => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await updateAdminUser(user.id_usuario, role ? { es_admin: removing ? 0 : 1 } : { activo: removing ? 0 : 1 });
      onSuccess(role ? 'Permisos actualizados.' : removing ? 'Usuario inactivado.' : 'Usuario reactivado.');
    } catch (err) {
      setError(message(err, 'No pudimos actualizar el usuario.'));
    } finally { pending.current = false; setSaving(false); }
  };
  return <dialog ref={dialog} className="admin-modal admin-users-dialog" aria-labelledby="user-action-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="admin-modal__header"><h3 id="user-action-title">{title}</h3>
      <button type="button" aria-label="Cerrar modal" disabled={saving} onClick={close}>×</button></header>
    <div className="admin-modal__body">
      <p className="admin-users__question">{question}</p>
      <p className="admin-users__help">{user.nombre_completo}{help && <> · {help}</>}</p>
      {error && <p className="admin-modal__error" role="alert">{error}</p>}
      <footer className="admin-modal__footer">
        <button className="admin-secondary-button" type="button" disabled={saving} onClick={close}>Cancelar</button>
        <button className={!role && removing ? 'admin-danger-button' : 'admin-primary-button'} type="button" disabled={saving} onClick={confirm}>
          {saving ? 'Guardando...' : role ? 'Actualizar permisos' : removing ? 'Inactivar' : 'Reactivar'}
        </button>
      </footer>
    </div>
  </dialog>;
}

function ResetPasswordDialog({ user, onClose, onCooldown, cooldown }) {
  const dialog = useRef(null);
  const pending = useRef(false);
  useModal(dialog);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [copyNotice, setCopyNotice] = useState('');
  const close = () => {
    if (pending.current) return;
    setPassword('');
    setCopyNotice('');
    onClose();
  };
  const confirm = async () => {
    if (pending.current || password || cooldown) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      const temporal = await resetAdminUserPassword(user.id_usuario);
      setPassword(temporal);
      onCooldown(user.id_usuario);
    } catch (err) {
      if (err.response?.status === 429) onCooldown(user.id_usuario);
      setError(message(err, 'No pudimos confirmar el restablecimiento. Esperá antes de intentarlo nuevamente.'));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopyNotice('Contraseña copiada.');
    } catch {
      setCopyNotice('No pudimos copiarla. Podés seleccionarla y copiarla manualmente.');
    }
  };
  return <dialog ref={dialog} className="admin-modal admin-users-dialog" aria-labelledby="reset-password-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className="admin-modal__header">
      <h3 id="reset-password-title">{password ? 'Contraseña temporal generada' : 'Restablecer contraseña'}</h3>
      <button type="button" aria-label="Cerrar modal" disabled={saving} onClick={close}>×</button>
    </header>
    <div className="admin-modal__body">
      <p className="admin-users__question">{user.nombre_completo}</p>
      {password ? <>
        <output className="admin-users__temporary">{password}</output>
        <p className="admin-users__help">Esta contraseña solo se mostrará durante esta operación.</p>
        {copyNotice && <p className="admin-users__help" role="status">{copyNotice}</p>}
        <footer className="admin-modal__footer">
          <button className="admin-secondary-button" type="button" onClick={copy}>Copiar contraseña</button>
          <button className="admin-primary-button" type="button" onClick={close}>Cerrar</button>
        </footer>
      </> : <>
        <p className="admin-users__help">Su contraseña actual dejará de funcionar y sus sesiones anteriores quedarán invalidadas. Tendrá que establecer una nueva contraseña.</p>
        {error && <p className="admin-modal__error" role="alert">{error}</p>}
        <footer className="admin-modal__footer">
          <button className="admin-secondary-button" type="button" disabled={saving} onClick={close}>Cancelar</button>
          <button className="admin-primary-button" type="button" disabled={saving || cooldown} onClick={confirm}>
            {saving ? 'Procesando...' : 'Confirmar restablecimiento'}
          </button>
        </footer>
      </>}
    </div>
  </dialog>;
}

export default function AdminUsersPage() {
  const { user: currentUser, refreshUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [modal, setModal] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [cooldowns, setCooldowns] = useState({});
  const onCooldown = (id) => setCooldowns((previous) => ({ ...previous, [id]: Date.now() + 60000 }));
  useEffect(() => {
    const expirations = Object.values(cooldowns);
    if (!expirations.length) return;
    const timer = window.setTimeout(() => {
      setCooldowns((previous) => Object.fromEntries(Object.entries(previous).filter(([, until]) => until > Date.now())));
    }, Math.max(0, Math.min(...expirations) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [cooldowns]);
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    getAdminUsers().then((data) => { if (mounted) setUsers(data); })
      .catch((err) => { if (mounted) { setUsers([]); setError(message(err, 'No pudimos cargar los usuarios.')); } })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [attempt]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(''), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const open = (type, user) => { setFeedback(''); setModal({ type, user }); };
  const success = (text) => {
    if (modal?.user.id_usuario === currentUser?.id_usuario) {
      refreshUser().catch(() => setFeedback('Cambios guardados. No pudimos actualizar la sesión.'));
    }
    setModal(null);
    setFeedback(text);
    setAttempt((value) => value + 1);
  };
  return <section className="admin-users">
    <header className="admin-users__header"><h2>Usuarios</h2><p>Gestioná los miembros y administradores del Club.</p></header>
    {feedback && <p className="admin-movies__state admin-movies__state--success" role="status">{feedback}</p>}
    {loading ? <div className="admin-movies__state" role="status"><span className="admin-spinner" aria-hidden="true" />Cargando usuarios...</div>
      : error ? <div className="admin-movies__state admin-movies__state--error" role="alert">{error}
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button></div>
      : !users.length ? <p className="admin-movies__state">No hay usuarios registrados.</p>
      : <div className="admin-users__table-wrap"><table className="admin-users__table">
        <thead><tr>{['Avatar', 'Nombre', 'Email', 'Rol', 'Estado', 'Acciones'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{users.map((user) => {
          const self = user.id_usuario === currentUser?.id_usuario;
          return <tr key={user.id_usuario}>
            <td><UserAvatar user={user} /></td>
            <td>{user.nombre_completo}{self && <span className="admin-users__self">Vos</span>}</td>
            <td>{user.email}</td>
            <td><span className={'admin-users__badge' + (admin(user) ? '' : ' admin-users__badge--secondary')}>{admin(user) ? 'Administrador' : 'Usuario'}</span></td>
            <td><span className={'admin-users__badge' + (active(user) ? '' : ' admin-users__badge--secondary')}>{active(user) ? 'Activo' : 'Inactivo'}</span></td>
            <td><div className="admin-users__actions">
              <button className="admin-secondary-button" type="button" onClick={() => open('edit', user)}>Editar</button>
              {!self && <>
                <button className="admin-secondary-button" type="button" onClick={() => open('role', user)}>{admin(user) ? 'Quitar administrador' : 'Hacer administrador'}</button>
                <button className={active(user) ? 'admin-danger-button' : 'admin-success-button'} type="button" onClick={() => open('status', user)}>{active(user) ? 'Inactivar' : 'Reactivar'}</button>
                <button className="admin-secondary-button" type="button" disabled={Boolean(cooldowns[user.id_usuario])}
                  title={cooldowns[user.id_usuario] ? 'Esperá antes de repetir el restablecimiento' : undefined}
                  onClick={() => open('reset', user)}>Restablecer contraseña</button>
              </>}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>}
    {modal?.type === 'edit' && <EditDialog user={modal.user} onClose={() => setModal(null)} onSuccess={success} />}
    {modal?.type === 'reset' && <ResetPasswordDialog user={modal.user} onClose={() => setModal(null)}
      onCooldown={onCooldown} cooldown={Boolean(cooldowns[modal.user.id_usuario])} />}
    {modal && !['edit', 'reset'].includes(modal.type) && <ActionDialog user={modal.user} type={modal.type} onClose={() => setModal(null)} onSuccess={success} />}
  </section>;
}
