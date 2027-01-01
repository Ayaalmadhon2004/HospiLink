import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import './index.css';
import { i18nReady } from './i18n';
import { AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { applyCachedDisplay } from './utils/settingsDom';
import { initWebVitals } from './utils/webVitals';
import { registerPwa } from './pwa';
import { createQueryClient } from './services/queryClient';

// Apply the cached theme/density before the first render to avoid a flash.
applyCachedDisplay();

const queryClient = createQueryClient();

const render = (): void => ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
      <AuthProvider>
        <SettingsProvider>
          <App />
        </SettingsProvider>
      </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);

// Wait for the visitor's language chunk, so no screen ever paints raw translation keys.
const start = async (): Promise<void> => {
  await i18nReady;
  render();
};

void start();
registerPwa();
initWebVitals();
