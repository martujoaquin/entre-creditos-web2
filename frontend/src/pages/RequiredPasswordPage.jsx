import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { setRequiredPassword } from '../services/profileApi';
import { confirmationSchema, newPasswordSchema, passwordRequirements } from '../utils/passwordRules';

const schema = yup.object({ nueva: newPasswordSchema, confirmacion: confirmationSchema });

function PasswordField({ label, name, register, error, disabled }) {
  const [visible, setVisible] = useState(false);
  return <div className="login-field">
    <span><label htmlFor={'required-' + name}>{label}</label></span>
    <div className="password-input-wrapper">
      <input id={'required-' + name} type={visible ? 'text' : 'password'} autoComplete="new-password" disabled={disabled}
        className={error ? 'is-invalid' : ''} {...register(name)} />
      <button className="password-toggle" type="button" aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
        onClick={() => setVisible(!visible)}>
        <svg className="password-toggle-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M2 12c1.2-3.8 5-8 10-8s8.8 4.2 10 8c-1.2 3.8-5 8-10 8s-8.8-4.2-10-8z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
    {error && <small className="login-field-error" role="alert">{error.message}</small>}
  </div>;
}

export default function RequiredPasswordPage() {
  const { replaceSession, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({ resolver: yupResolver(schema) });
  const nueva = watch('nueva') || '';
  const signOut = () => { logout(); navigate('/login', { replace: true }); };
  const submit = async (values) => {
    setError('');
    try {
      const data = await setRequiredPassword(values);
      if (!data.token) {
        logout();
        navigate('/login?password=actualizada', { replace: true });
        return;
      }
      replaceSession(data.token);
      navigate('/club/home', { replace: true });
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No pudimos guardar la contraseña. Intentá nuevamente.');
    }
  };
  return <section className="login-page">
    <p className="login-subtitle">Tu contraseña fue restablecida. Elegí una nueva para ingresar al Club.</p>
    <article className="login-card">
      <h1>Establecé una nueva contraseña</h1>
      <form className="login-form" onSubmit={handleSubmit(submit)} noValidate>
        <PasswordField label="Nueva contraseña" name="nueva" register={register} error={errors.nueva} disabled={isSubmitting} />
        <ul className="password-requirements">
          {passwordRequirements.map(([label, met]) => <li key={label} className={met(nueva) ? 'password-requirements__item--met' : ''}>
            <span aria-hidden="true">{met(nueva) ? '✓' : '✗'}</span>{label}
          </li>)}
        </ul>
        <PasswordField label="Confirmar contraseña" name="confirmacion" register={register} error={errors.confirmacion} disabled={isSubmitting} />
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="btn-primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Guardando...' : 'Guardar nueva contraseña'}</button>
      </form>
    </article>
    <button className="login-home-link required-password-logout" type="button" disabled={isSubmitting} onClick={signOut}>Cerrar sesión</button>
  </section>;
}
