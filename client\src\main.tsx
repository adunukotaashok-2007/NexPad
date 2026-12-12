import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Detect and optimize for Smart TV Browsers (Samsung Tizen, LG webOS, Android TV)
const userAgent = navigator.userAgent.toLowerCase();
const isSmartTV = 
  userAgent.includes('smart-tv') || 
  userAgent.includes('tizen') || 
  userAgent.includes('webos') || 
  userAgent.includes('appletv') || 
  userAgent.includes('googletv') || 
  userAgent.includes('crkey');

if (isSmartTV) {
  document.body.classList.add('smart-tv-mode');
  console.log('[NexPad Arena] Smart TV environment detected. D-Pad remote navigation enabled.');
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
