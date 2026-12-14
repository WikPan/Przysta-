import './readability.css';
import { DamageLegend } from './DamageBadge';
import { RuleCatalogue } from './RuleCatalogue';
import { useEffect, useState } from 'react';
export const appearanceThemes = [
  { id: 'graphite', name: 'Grafit', description: 'Neutralny szary' },
  { id: 'obsidian', name: 'Czerń', description: 'Głębokie, ciemne tło' },
  { id: 'slate', name: 'Łupek', description: 'Chłodny błękit' },
  { id: 'ember', name: 'Ciepły szary', description: 'Stonowany bursztyn' },
  { id: 'midnight', name: 'Noc', description: 'Granat i srebro' },
  { id: 'forest', name: 'Las', description: 'Ciemna zieleń i mięta' },
  { id: 'amethyst', name: 'Ametyst', description: 'Grafit i delikatny fiolet' },
] as const;
export type Preferences = {
  theme: (typeof appearanceThemes)[number]['id'];
  animations: boolean;
  interfaceMotion: boolean;
  otherRolls: boolean;
  readingSize: 'compact' | 'comfortable' | 'large';
};
const key = 'przystan:appearance';
export function parsePreferences(raw: unknown): Preferences {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    readingSize: ['compact', 'comfortable', 'large'].includes(value.readingSize as string)
      ? (value.readingSize as Preferences['readingSize'])
      : 'comfortable',
    theme: appearanceThemes.some((theme) => theme.id === value.theme)
      ? (value.theme as Preferences['theme'])
      : 'graphite',
    animations: typeof value.animations === 'boolean' ? value.animations : true,
    interfaceMotion: typeof value.interfaceMotion === 'boolean' ? value.interfaceMotion : true,
    otherRolls: typeof value.otherRolls === 'boolean' ? value.otherRolls : true,
  };
}
export function readPreferences(): Preferences {
  try {
    return parsePreferences(JSON.parse(localStorage.getItem(key) ?? '{}'));
  } catch {
    return parsePreferences(null);
  }
}
export function usePreferences() {
  const [value, setValue] = useState(readPreferences);
  useEffect(() => {
    const update = () => setValue(readPreferences());
    window.addEventListener('storage', update);
    window.addEventListener('przystan:appearance', update);
    return () => {
      window.removeEventListener('storage', update);
      window.removeEventListener('przystan:appearance', update);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = value.theme;
  }, [value.theme]);
  useEffect(() => {
    document.documentElement.dataset.readingSize = value.readingSize;
  }, [value.readingSize]);
  useEffect(() => {
    document.documentElement.dataset.motion = value.interfaceMotion ? 'on' : 'off';
  }, [value.interfaceMotion]);
  const change = (patch: Partial<Preferences>) => {
    const next = { ...readPreferences(), ...patch };
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event('przystan:appearance'));
    setValue(next);
  };
  return { value, change };
}
export function AppearanceSettings() {
  const { value, change } = usePreferences();
  return (
    <section className="appearance-settings">
      <h3>Wygląd tego urządzenia</h3>
      <label>
        Czytelność interfejsu
        <select
          aria-label="Wielkość tekstu interfejsu"
          value={value.readingSize}
          onChange={(e) => change({ readingSize: e.target.value as Preferences['readingSize'] })}
        >
          <option value="compact">Kompaktowy · 12 px</option>
          <option value="comfortable">Czytelny · 14 px</option>
          <option value="large">Duży · 16 px</option>
        </select>
      </label>
      <div className="theme-choices">
        {appearanceThemes.map((theme) => (
          <button
            key={theme.id}
            aria-pressed={value.theme === theme.id}
            onClick={() => change({ theme: theme.id })}
            className={`theme-swatch ${theme.id}`}
            title={theme.description}
          >
            <i />
            {theme.name}
          </button>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={value.animations}
          onChange={(e) => change({ animations: e.target.checked })}
        />{' '}
        Animacje rzutów
      </label>
      <label>
        <input
          type="checkbox"
          checked={value.otherRolls}
          onChange={(e) => change({ otherRolls: e.target.checked })}
        />{' '}
        Pokazuj animacje innych graczy
      </label>
      <label>
        <input
          type="checkbox"
          checked={value.interfaceMotion}
          onChange={(e) => change({ interfaceMotion: e.target.checked })}
        />{' '}
        Subtelne animacje interfejsu
      </label>
      <DamageLegend />
      <RuleCatalogue />
      <p>
        Motyw i animacje wybierasz dla siebie. Pozostali gracze zachowują własny wygląd. Kolory
        typów obrażeń pozostają spójne między motywami.
      </p>
    </section>
  );
}
