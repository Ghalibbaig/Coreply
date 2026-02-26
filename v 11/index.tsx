
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

/* Design system styles */
import './styles/tokens.css';
import './styles/animations.css';
import './styles/utilities.css';
import './styles/responsive.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
