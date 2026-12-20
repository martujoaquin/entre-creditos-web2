import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';
import './styles/club-navbar-fixes.css';
import './styles/club-pages.css';
import './styles/club-detail-visual-fixes.css';
import './styles/public-auth.css';
import './styles/review-pages.css';
import './styles/profile.css';
import './styles/admin.css';
import './styles/footer.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
