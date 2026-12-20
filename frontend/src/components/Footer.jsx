import React from 'react';
import { Link } from 'react-router-dom';
import { handleClubLinkClick } from '../utils/clubNavigation';

export default function Footer({ variant = 'landing' }) {
  if (variant === 'admin') {
    return <footer className="footer footer--admin">
      <div className="footer-admin-inner">
        <span>Entre Créditos · Las mejores historias empiezan cuando termina la película.</span>
        <small>© {new Date().getFullYear()} Entre Créditos</small>
      </div>
    </footer>;
  }

  return <footer className={`footer footer--${variant}`}>
    <div className="footer-inner">
      <div className="footer-brand"><img src="/images/LogoCompletoPNG.png" alt="Entre Créditos" /></div>
      <nav className="footer-nav" aria-label="Navegación del pie de página">
        {variant === 'landing' && <>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#ultimas-resenas">Últimas reseñas</a>
        </>}
        {variant === 'club' && <>
          <Link to="/club/home" onClick={handleClubLinkClick}>Inicio del Club</Link>
          <Link to="/club/peliculas" onClick={handleClubLinkClick}>Películas</Link>
          <Link to="/club/mis-resenas" onClick={handleClubLinkClick}>Mis reseñas</Link>
        </>}
      </nav>
      <div className="footer-note">
        <p>Las mejores historias empiezan cuando termina la película.</p>
        <p>Un club privado donde las películas continúan en conversación.</p>
        <p>© {new Date().getFullYear()} Entre Créditos</p>
      </div>
    </div>
  </footer>;
}
