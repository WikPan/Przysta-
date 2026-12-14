import React from 'react';
import { createRoot } from 'react-dom/client';
import { LocalCharacters } from './LocalCharacters';
import { readPreferences } from './Preferences';
import './style.css';
import './character.css';
import './refresh.css';
import './systems.css';
import './themes.css';
import './encounter.css';
import './stage22.css';
import './refinements.css';
import './atmosphere.css';

document.documentElement.dataset.theme = readPreferences().theme;
document.documentElement.dataset.motion = readPreferences().interfaceMotion ? 'on' : 'off';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LocalCharacters />
  </React.StrictMode>,
);
