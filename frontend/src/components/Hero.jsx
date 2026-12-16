import React from 'react';
import { Link } from 'react-router-dom';

export default function Hero() { return <section className="hero" aria-labelledby="landing-title"><div className="hero-cinema" aria-hidden="true" /><div className="hero-overlay" aria-hidden="true" /><div className="hero-content"><p className="hero-kicker">CLUB PRIVADO DE CINE</p><h1 id="landing-title">Entre <span>Créditos</span></h1><p className="hero-slogan">Las mejores historias empiezan cuando termina la película.</p><div className="hero-actions"><Link className="btn-primary" to="/login">Iniciar sesión</Link><Link className="btn-secondary" to="/register">Registrarse</Link></div></div></section>; }
