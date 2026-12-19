import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAdminDashboard } from '../services/adminApi';

const metrics = [
  ['Películas activas', 'peliculas_activas'],
  ['Géneros', 'generos'],
  ['Usuarios', 'usuarios'],
  ['Reseñas publicadas', 'resenas']
];

const sections = [
  ['Películas', 'Administrar el catálogo de películas.', '/admin/peliculas'],
  ['Géneros', 'Organizar los géneros disponibles.', '/admin/generos'],
  ['Usuarios', 'Gestionar los miembros del club.', '/admin/usuarios'],
  ['Reseñas', 'Supervisar las reseñas publicadas.', '/admin/resenas']
];

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSummary(null);
    getAdminDashboard()
      .then((data) => { if (active) setSummary(data); })
      .catch(() => { if (active) setError('No se pudieron cargar las métricas.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <section className="admin-dashboard">
      <header className="admin-dashboard__header">
        <h2>Panel de Administración</h2>
        <p>Gestioná el contenido y los miembros de Entre Créditos.</p>
      </header>
      <h3 className="admin-dashboard__section-title">Resumen del sistema</h3>
      <section className="admin-metrics" aria-label="Métricas administrativas" aria-busy={loading}>
        {metrics.map(([label, key]) => (
          <article className="admin-metric-card" key={key}>
            <span className="admin-metric-card__label">{label}</span>
            <strong className="admin-metric-card__value">{!loading && summary ? summary[key] : '—'}</strong>
          </article>
        ))}
      </section>
      {error && <div className="admin-dashboard__error" role="alert">
        <span>{error}</span>
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>
      </div>}
      <h3 className="admin-dashboard__section-title admin-dashboard__section-title--access">Accesos rápidos</h3>
      <div className="admin-dashboard__grid">
        {sections.map(([title, description, path]) => (
          <Link className="admin-dashboard-card" key={path} to={path}>
            <span className="admin-dashboard-card__title">{title}</span>
            <span className="admin-dashboard-card__description">{description}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
