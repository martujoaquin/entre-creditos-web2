import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PublicOnly, RedirectPendingPassword, RequireAdmin, RequireAuth, RequirePasswordChange } from './components/RouteGuards';
import LandingLayout from './layouts/LandingLayout';
import AuthLayout from './layouts/AuthLayout';
import ClubLayout from './layouts/ClubLayout';
import AdminLayout from './layouts/AdminLayout';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminGenresPage from './pages/AdminGenresPage';
import AdminMoviesPage from './pages/AdminMoviesPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminReviewsPage from './pages/AdminReviewsPage';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ClubHomePage from './pages/ClubHomePage';
import MoviesPage from './pages/MoviesPage';
import MovieDetailPage from './pages/MovieDetailPage';
import ReviewFormPage from './pages/ReviewFormPage';
import MyReviewsPage from './pages/MyReviewsPage';
import SharedReviewsPage from './pages/SharedReviewsPage';
import ProfilePage from './pages/ProfilePage';
import RequiredPasswordPage from './pages/RequiredPasswordPage';

function App() {
  return <AuthProvider><BrowserRouter><Routes>
    <Route element={<RedirectPendingPassword />}><Route element={<LandingLayout />}><Route path="/" element={<LandingPage />} /></Route></Route>
    <Route element={<PublicOnly />}><Route element={<AuthLayout />}><Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} /></Route></Route>
    <Route element={<RequirePasswordChange />}><Route element={<AuthLayout />}><Route path="/establecer-contrasena" element={<RequiredPasswordPage />} /></Route></Route>
    <Route element={<RequireAuth />}><Route path="/club" element={<ClubLayout />}><Route index element={<Navigate to="home" replace />} /><Route path="home" element={<ClubHomePage />} /><Route path="peliculas" element={<MoviesPage />} /><Route path="peliculas/:id" element={<MovieDetailPage />} /><Route path="resenas/nueva/:idPelicula" element={<ReviewFormPage />} /><Route path="resenas/editar/:idResena" element={<ReviewFormPage />} /><Route path="mis-resenas" element={<MyReviewsPage />} /><Route path="compartidas" element={<SharedReviewsPage />} /><Route path="perfil" element={<ProfilePage />} /></Route></Route>
    <Route element={<RequireAdmin />}><Route path="/admin" element={<AdminLayout />}><Route index element={<Navigate to="dashboard" replace />} /><Route path="dashboard" element={<AdminDashboardPage />} /><Route path="usuarios" element={<AdminUsersPage />} /><Route path="peliculas" element={<AdminMoviesPage />} /><Route path="generos" element={<AdminGenresPage />} /><Route path="resenas" element={<AdminReviewsPage />} /></Route></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter></AuthProvider>;
}

/*
  The previous 7B landing markup is intentionally replaced by route components above.
*/
/*
    <div className="site-shell">
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Entre Créditos, inicio">
          <img src="/images/LogoCompletoPNG.png" alt="Entre Créditos" />
        </a>
        <button className="menu-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}>
          <span /><span /><span />
        </button>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Navegación principal">
          <a href="#como-funciona" onClick={() => setMenuOpen(false)}>Cómo funciona</a>
          <a href="#idea" onClick={() => setMenuOpen(false)}>La conversación</a>
        </nav>
      </header>

      <main id="inicio">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-image" aria-hidden="true" />
          <div className="hero-content">
            <p className="eyebrow">Club privado de cine</p>
            <h1 id="hero-title">Entre <em>Créditos</em></h1>
            <p className="hero-slogan">Las mejores historias empiezan cuando termina la película.</p>
            <a className="button" href="#idea">Conocé el club</a>
          </div>
        </section>

        <section className="manifesto" id="idea">
          <p className="eyebrow">La película inicia la conversación</p>
          <h2>La reseña es el verdadero producto.</h2>
          <p>Entre Créditos es un espacio íntimo para mirar, escribir y compartir ideas sobre cine con personas elegidas.</p>
        </section>

        <section className="steps" id="como-funciona" aria-labelledby="steps-title">
          <div className="section-heading"><p className="eyebrow">Cómo funciona</p><h2 id="steps-title">Un espacio íntimo para cinéfilos.</h2></div>
          <div className="step-grid">
            {['Mirá', 'Escribí', 'Compartí'].map((title, index) => <article className="step" key={title}><span>0{index + 1}</span><h3>{title}</h3><p>{['Explorá el catálogo de tu círculo.', 'Escribí reseñas elaboradas, no estrellitas.', 'Compartí con quienes elegís.'][index]}</p></article>)}
          </div>
        </section>
      </main>

      <footer className="site-footer"><img src="/images/LogoCompletoPNG.png" alt="Entre Créditos" /><p>Un club privado donde las películas continúan en conversación.</p><small>© 2026 Entre Créditos</small></footer>
    </div>
  ); */

export default App;
