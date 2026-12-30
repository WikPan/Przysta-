import {Media} from './Media';
import { useState } from 'react';
import { ImagePlus, UserRound, Library, X } from 'lucide-react';
export function PortraitPicker({
  value,
  change,
}: {
  value: string;
  change: (value: string) => void;
}) {
  const [error, setError] = useState('');
  const [tokens, setTokens] = useState<import('../shared/desktop').DesktopToken[] | null>(null);
  return (
    <div className="portrait-picker">
      <div className="portrait-preview">
        {value ? <Media src={value} alt="Portret postaci" /> : <UserRound size={42} />}
      </div>
      <div>
        <label className="button secondary file-button">
          <ImagePlus size={15} /> Wgraj portret / token
          <input
            type="file"
            aria-label="Portret postaci"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setError('');
              try {
                if (file.size > 10_000_000) throw Error('Wybierz obraz do 10 MB.');
                const bitmap = await createImageBitmap(file);
                try {
                  if (bitmap.width * bitmap.height > 40_000_000) throw Error('Obraz jest za duży.');
                  const canvas = document.createElement('canvas');
                  let size = 384,
                    data = '';
                  do {
                    canvas.width = canvas.height = size;
                    const context = canvas.getContext('2d')!;
                    const source = Math.min(bitmap.width, bitmap.height);
                    context.drawImage(
                      bitmap,
                      (bitmap.width - source) / 2,
                      (bitmap.height - source) / 2,
                      source,
                      source,
                      0,
                      0,
                      size,
                      size,
                    );
                    data = canvas.toDataURL('image/png');
                    size = Math.floor(size * 0.75);
                  } while (data.length > 340000 && size >= 80);
                  if (data.length > 340000) throw Error('Nie udało się zmniejszyć obrazu.');
                  const credential = sessionStorage.getItem('przystan:credential');
                  if (credential && location.protocol !== 'file:') {
                    const response = await fetch('/api/portrait', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${credential}`,
                      },
                      body: JSON.stringify({ data }),
                    });
                    const result = await response.json();
                    if (!response.ok) throw Error(result.error);
                    change(result.url);
                  } else change(data);
                } finally {
                  bitmap.close();
                }
              } catch (err) {
                setError((err as Error).message || 'Nie można odczytać obrazu.');
              }
              e.target.value = '';
            }}
          />
        </label>
        {window.przystanDesktop && (
          <button
            type="button"
            className="button secondary"
            onClick={async () => {
              try {
                setTokens((await window.przystanDesktop!.state()).tokens);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            <Library size={15} />Z mojej biblioteki tokenów
          </button>
        )}
        {tokens && (
          <div className="personal-token-picker">
            <header>
              <b>Moje tokeny</b>
              <button
                type="button"
                className="icon-button"
                aria-label="Zamknij wybór tokena"
                onClick={() => setTokens(null)}
              >
                <X size={15} />
              </button>
            </header>
            {!tokens.length && <p>Dodaj obrazy na ekranie startowym → Moje tokeny.</p>}
            <div>
              {tokens.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  title={t.name}
                  aria-label={`Wybierz token ${t.name}`}
                  onClick={async () => {
                    try {
                      change(await window.przystanDesktop!.tokenData(t.id));
                      setTokens(null);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <Media token={t.id} src={t.url} alt={t.name} />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <p>Kwadratowy portret pojawi się też na tokenie. PNG, JPG lub WebP.</p>
        {value && (
          <button className="text-button" onClick={() => change('')}>
            Usuń portret
          </button>
        )}
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
