import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/Footer';

const sections = [
  ['Dashboard', '/admin/dashboard'],
  ['Películas', '/admin/peliculas'],
  ['Géneros', '/admin/generos'],
  ['Usuarios', '/admin/usuarios'],
  ['Reseñas', '/admin/resenas']
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const handleLogout = () => {
    closeSidebar();
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="admin-shell">
      {sidebarOpen && <button className="admin-backdrop" type="button" aria-label="Cerrar navegación administrativa" onClick={closeSidebar} />}
      <aside id="admin-sidebar" className={`admin-sidebar${sidebarOpen ? ' admin-sidebar--open' : ''}`} aria-label="Panel de administración">
        <Link className="admin-brand" to="/admin/dashboard" onClick={closeSidebar} aria-label="Entre Créditos Administración">
          <img src="/images/LogoCompletoPNG.png" alt="Entre Créditos" />
        </Link>
        <nav className="admin-nav" aria-label="Secciones administrativas">
          {sections.map(([label, path]) => (
            <NavLink key={path} to={path} className={({ isActive }) => isActive ? 'admin-nav__link--active' : undefined} onClick={closeSidebar}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar__actions">
          <Link className="admin-action-link" to="/club/home" onClick={closeSidebar}>Volver al Club</Link>
          <button className="admin-action-link admin-action-link--button" type="button" onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-header">
          <button className="admin-menu-button" type="button" aria-controls="admin-sidebar" aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? 'Cerrar menú administrativo' : 'Abrir menú administrativo'} onClick={() => setSidebarOpen(!sidebarOpen)}>
            <span /><span /><span />
          </button>
          <h1>Administración</h1>
          {user && <div className="admin-user">
            <span className="admin-user__name">{user.nombre_completo}</span>
            <span className="admin-user__avatar" aria-hidden="true">{user.nombre_completo?.trim().charAt(0).toUpperCase() || 'A'}</span>
          </div>}
        </header>
        <main className="admin-content"><Outlet /></main>
        <Footer variant="admin" />
      </div>
    </div>
  );
}
