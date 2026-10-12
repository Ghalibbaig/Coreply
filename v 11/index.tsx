
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

/* Design system styles */
import './styles/tokens.css';
import './styles/animations.css';
import './styles/utilities.css';
import './styles/responsive.css';

if (import.meta.env.DEV && typeof window !== 'undefined') {
  // Prevent stale service worker/runtime chunks from previous builds in local dev.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => {
        registration.unregister().catch(() => undefined);
      });
    });
  }

  if ('caches' in window) {
    caches.keys().then((keys) => {
      keys.forEach((key) => {
        caches.delete(key).catch(() => false);
      });
    });
  }
}

// When the static site and the API live on different hosts, send relative
// /api and /webhook requests to the configured backend origin.
const backendOrigin = ((import.meta.env.VITE_BACKEND_URL as string | undefined) || '').replace(/\/+$/, '');
if (backendOrigin && typeof window !== 'undefined' && !import.meta.env.DEV) {
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && /^\/(api|webhook)(\/|$)/.test(input)) {
      return nativeFetch(`${backendOrigin}${input}`, init);
    }
    return nativeFetch(input, init);
  };
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
import { CommandPaletteProvider } from './components/layouts';

root.render(
  <React.StrictMode>
    <CommandPaletteProvider>
      <App />
    </CommandPaletteProvider>
  </React.StrictMode>
);
