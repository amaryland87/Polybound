import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initNative, isNative } from './utils/native';
import { hydrateNativeStorage } from './utils/kv';
import { syncAudioPrefs } from './utils/sound';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const mount = () => {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
  initNative();
};

if (isNative) {
  void hydrateNativeStorage().finally(() => {
    syncAudioPrefs();
    mount();
  });
} else {
  mount();
}

// Offline support and installing to the home screen (production web builds only; the app has
// its files built in)
if (import.meta.env.PROD && !isNative && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
