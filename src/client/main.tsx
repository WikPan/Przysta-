import { DesktopHome } from './DesktopHome';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';
import './refresh.css';
import './systems.css';
import './themes.css';
import { LocalCharacters } from './LocalCharacters';
import { readPreferences } from './Preferences';
import './stage22.css';
import './refinements.css';
import './atmosphere.css';

document.documentElement.dataset.theme = readPreferences().theme;
document.documentElement.dataset.motion = readPreferences().interfaceMotion ? 'on' : 'off';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {window.przystanDesktop && new URLSearchParams(location.search).get('desktop') === 'home' ? (
      <DesktopHome />
    ) : new URLSearchParams(location.search).get('workshop') === '1' ? (
      <LocalCharacters />
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
