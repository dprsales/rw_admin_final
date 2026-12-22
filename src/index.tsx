import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './crm/crm.css';

/** A tab left open across a deploy asks for a script that is gone: load the new version, once. */
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('rw_reloaded_at')) || 0;
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem('rw_reloaded_at', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

/** Day 22: register a light service worker so the desk is installable (Add to Home Screen). */
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* Offline shell is optional; ignore register failures in local/dev. */
    });
  });
}
