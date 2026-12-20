import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pendingUser = useRef(null);
  const userRevision = useRef(0);

  const logout = useCallback(() => {
    userRevision.current += 1;
    pendingUser.current = null;
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setRestoreError(false);
  }, []);

  const refreshUser = useCallback(() => {
    const currentToken = sessionStorage.getItem(TOKEN_KEY);
    if (!currentToken) return Promise.reject(new Error('No hay sesión activa.'));
    if (pendingUser.current?.token === currentToken) return pendingUser.current.promise;
    const revision = userRevision.current;
    const promise = api.get('/auth/me').then(({ data }) => {
      if (sessionStorage.getItem(TOKEN_KEY) === currentToken && userRevision.current === revision) setUser(data.usuario);
      return data.usuario;
    }).finally(() => {
      if (pendingUser.current?.promise === promise) pendingUser.current = null;
    });
    pendingUser.current = { token: currentToken, promise };
    return promise;
  }, []);

  useEffect(() => {
    const invalidSession = () => logout();
    const adminDenied = () => {
      // Retirar de inmediato el acceso administrativo y confirmar el rol actual.
      userRevision.current += 1;
      pendingUser.current = null;
      setUser((previous) => previous ? { ...previous, es_admin: 0 } : previous);
      refreshUser().catch(() => {});
    };
    window.addEventListener('entre-creditos:session-invalid', invalidSession);
    window.addEventListener('entre-creditos:admin-denied', adminDenied);
    const passwordRequired = () => {
      userRevision.current += 1;
      pendingUser.current = null;
      setUser((previous) => previous ? { ...previous, debe_cambiar_password: true } : previous);
    };
    window.addEventListener('entre-creditos:password-required', passwordRequired);
    return () => {
      window.removeEventListener('entre-creditos:session-invalid', invalidSession);
      window.removeEventListener('entre-creditos:admin-denied', adminDenied);
      window.removeEventListener('entre-creditos:password-required', passwordRequired);
    };
  }, [logout, refreshUser]);

  useEffect(() => {
    let active = true;
    if (!token) {
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    setRestoreError(false);
    refreshUser().catch((error) => {
      if (!active || sessionStorage.getItem(TOKEN_KEY) !== token) return;
      if (error.response?.status === 401) logout();
      else setRestoreError(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, attempt, logout, refreshUser]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    sessionStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.usuario);
    setToken(data.token);
    return data.usuario;
  };

  const replaceSession = useCallback((newToken) => {
    if (typeof newToken !== 'string' || !newToken) throw new Error('No se recibió una sesión válida.');
    userRevision.current += 1;
    pendingUser.current = null;
    sessionStorage.setItem(TOKEN_KEY, newToken);
    setUser((previous) => previous ? { ...previous, debe_cambiar_password: false } : previous);
    setToken(newToken);
  }, []);

  const value = useMemo(() => ({
    token, user, loading, login, logout, refreshUser, replaceSession, isAdmin: user?.es_admin === 1
  }), [token, user, loading, logout, refreshUser, replaceSession]);

  return <AuthContext.Provider value={value}>
    {restoreError && token && !user && !loading
      ? <div className="state-screen" role="alert">
          <p>No pudimos verificar tu sesión. Revisá la conexión e intentá nuevamente.</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>
          <button type="button" onClick={logout}>Cerrar sesión</button>
        </div>
      : children}
  </AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
