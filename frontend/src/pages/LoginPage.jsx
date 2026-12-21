import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { retryClock, retryDeadline } from '../utils/loginRetry.mjs';
import { privateLoginDestination } from '../components/RouteGuards';

const schema = yup.object({ email: yup.string().trim().required('Ingresá tu correo electrónico.').max(150, 'El email no puede superar los 150 caracteres.').email('Ingresá un correo electrónico válido.'), password: yup.string().required('Ingresá tu contraseña.') });
function PasswordIcon({ visible }) { return visible ? <svg className="password-toggle-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c5 0 8.8 4.2 10 8a12.6 12.6 0 0 1-3 4.7" /><path d="M6.6 6.6A12.4 12.4 0 0 0 2 12c1.2 3.8 5 8 10 8 1.5 0 2.9-.4 4.1-1" /></svg> : <svg className="password-toggle-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12c1.2-3.8 5-8 10-8s8.8 4.2 10 8c-1.2 3.8-5 8-10 8s-8.8-4.2-10-8z" /><circle cx="12" cy="12" r="3" /></svg>; }
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: yupResolver(schema) });
  const blocked = blockedUntil > now;

  useEffect(() => {
    if (!blockedUntil) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= blockedUntil) {
        setBlockedUntil(0);
        window.clearInterval(timer);
      }
    };
    const timer = window.setInterval(tick, 250);
    tick();
    return () => window.clearInterval(timer);
  }, [blockedUntil]);

  const submit = async (form) => {
    if (blockedUntil > Date.now()) return;
    setError('');
    try {
      const user = await login(form);
      navigate(user.debe_cambiar_password ? '/establecer-contrasena' : privateLoginDestination(location.state?.from), { replace: true });
    } catch (err) {
      if (err.response?.status === 429) {
        const headers = err.response.headers;
        const retryAfter = headers?.get?.('retry-after') ?? headers?.['retry-after'] ?? headers?.['Retry-After'];
        const time = Date.now();
        setNow(time);
        setBlockedUntil(retryDeadline(retryAfter, time));
      } else {
        setError(err.response?.data?.mensaje || 'No se pudo iniciar sesión. Intentá nuevamente.');
      }
    }
  };

  return <section className="login-page">
    <p className="login-subtitle">Bienvenido nuevamente al club.</p>
    <article className="login-card">
      <h1>Iniciar sesión</h1>
      <form className="login-form" onSubmit={handleSubmit(submit)} noValidate>
        <label className="login-field"><span>Correo electrónico</span>
          <input type="email" placeholder="tunombre@email.com" autoComplete="email" className={errors.email ? 'is-invalid' : ''} {...register('email')} />
          {errors.email && <small className="login-field-error">{errors.email.message}</small>}
        </label>
        <label className="login-field"><span>Contraseña</span>
          <div className="password-input-wrapper">
            <input type={showPassword ? 'text' : 'password'} placeholder="Ingresá tu contraseña" autoComplete="current-password" className={errors.password ? 'is-invalid' : ''} {...register('password')} />
            <button className="password-toggle" type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(!showPassword)}>
              <PasswordIcon visible={showPassword} />
            </button>
          </div>
          {errors.password && <small className="login-field-error">Ingresá tu contraseña.</small>}
        </label>
        {location.search.includes('password=actualizada') && <p className="login-success" role="status">Contraseña actualizada. Iniciá sesión nuevamente.</p>}
        {location.search.includes('registro=ok') && <p className="login-success" role="status">Cuenta creada correctamente. Ya podés iniciar sesión.</p>}
        {blocked && <p className="login-error" role="status">Demasiados intentos. Podrás volver a intentar en {retryClock(blockedUntil, now)}.</p>}
        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="btn-primary" type="submit" disabled={isSubmitting || blocked}>{isSubmitting ? 'Ingresando...' : 'Ingresar'}</button>
      </form>
      <p className="login-register">¿No tenés cuenta? <Link to="/register">Registrarse</Link></p>
    </article>
    <Link className="login-home-link" to="/">← Volver al inicio</Link>
  </section>;
}
