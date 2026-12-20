import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const requiredPath = '/establecer-contrasena';
const loadingScreen = <div className="state-screen">Restaurando sesión…</div>;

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
  if (loading) return loadingScreen;
  if (!user) return <Navigate to="/login" replace />;
  if (user.debe_cambiar_password) return <Navigate to={requiredPath} replace />;
  return isAdmin ? <Outlet /> : <Navigate to="/club/home" replace />;
}

export function PublicOnly() {
  const { user, loading } = useAuth();
  if (loading) return loadingScreen;
  if (user) return <Navigate to={user.debe_cambiar_password ? requiredPath : '/club/home'} replace />;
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
