import React from 'react';
import Hero from '../components/Hero';
import HowItWorks from '../components/HowItWorks';
import LatestReviews from '../components/LatestReviews';
import FinalCta from '../components/FinalCta';
import Footer from '../components/Footer';

export default function LandingPage() { return <><Hero /><HowItWorks /><div className="content-divider" /><LatestReviews /><div className="content-divider" /><FinalCta /><div className="content-divider" /><Footer /></>; }
