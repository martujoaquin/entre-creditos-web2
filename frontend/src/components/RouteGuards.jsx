import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const requiredPath = '/establecer-contrasena';
const loadingScreen = <div className="state-screen">Restaurando sesión…</div>;

export function privateLoginDestination(from) {
  if (!from || typeof from !== 'object') return '/club/home';
  const { pathname, search = '', hash = '' } = from;
  if (typeof pathname !== 'string' || typeof search !== 'string' || typeof hash !== 'string') return '/club/home';
  const registered = /^\/(?:club(?:\/(?:home|peliculas(?:\/[1-9]\d*)?|resenas\/(?:nueva|editar)\/[1-9]\d*|mis-resenas|compartidas|perfil))?|admin(?:\/(?:dashboard|peliculas|generos|usuarios|resenas))?)$/;
  if (!registered.test(pathname) || /[\u0000-\u0020\u007f\\]/.test(pathname)
    || (/\/\d+$/.test(pathname) && !Number.isSafeInteger(Number(pathname.split('/').pop())))
    || (search && !search.startsWith('?')) || (hash && !hash.startsWith('#'))
    || /[\u0000-\u001f\u007f\\]/.test(search + hash)) return '/club/home';
  return { pathname, search, hash };
}

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return loadingScreen;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.debe_cambiar_password) return <Navigate to={requiredPath} replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();
  if (loading) return loadingScreen;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.debe_cambiar_password) return <Navigate to={requiredPath} replace />;
  return isAdmin ? <Outlet /> : <Navigate to="/club/home" replace />;
}

export function PublicOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return loadingScreen;
  if (user) return <Navigate to={user.debe_cambiar_password ? requiredPath : location.pathname === '/login' ? privateLoginDestination(location.state?.from) : '/club/home'} replace />;
  return <Outlet />;
}

export function RequirePasswordChange() {
  const { user, loading } = useAuth();
  if (loading) return loadingScreen;
  if (!user) return <Navigate to="/login" replace />;
  return user.debe_cambiar_password ? <Outlet /> : <Navigate to="/club/home" replace />;
}

export function RedirectPendingPassword() {
  const { user, loading } = useAuth();
  if (loading) return loadingScreen;
  return user?.debe_cambiar_password ? <Navigate to={requiredPath} replace /> : <Outlet />;
}
