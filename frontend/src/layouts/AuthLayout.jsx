import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import Footer from '../components/Footer';

export default function AuthLayout() { return <div className="auth-layout"><main className="auth-layout__content"><div className="auth-brand"><Link to="/"><img className="auth-brand__symbol" src="/images/LogoAzulPNG.png" alt="" aria-hidden="true" /><img className="auth-brand__wordmark" src="/images/LogoSoloTextoPNG.png" alt="Entre Créditos" /></Link></div><Outlet /></main><Footer variant="auth" /></div>; }
