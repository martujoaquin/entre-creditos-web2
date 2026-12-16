import React from 'react';
import { Link } from 'react-router-dom';

export default function FinalCta() { return <section className="final-cta"><div className="final-cta-inner"><header className="final-cta-header"><h2>La película termina. La conversación recién empieza.</h2><p>Sumate al club para publicar tus reseñas y descubrir lo que otros miembros tienen para decir.</p></header><Link className="btn-primary" to="/register">Sumarme al club</Link><p className="login-note">¿Ya sos miembro? <Link to="/login">Iniciar sesión</Link></p></div></section>; }
