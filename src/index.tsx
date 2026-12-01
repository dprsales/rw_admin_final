import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './crm/crm.css';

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
