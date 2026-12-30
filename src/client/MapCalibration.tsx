import {useMedia} from './Media';
import { useState } from 'react';
import type { Scene, Grid } from '../shared/model';
import { calibrateGrid } from '../shared/map-measurement';
export function MapCalibration({
  scene,
  grid,
  change,
}: {
  scene: Scene;
  grid: Grid;
  change: (grid: Grid) => void;
}) {
  const map=useMedia(scene.mapUrl);
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]),
    [feet, setFeet] = useState(10),
    [error, setError] = useState('');
  return (
    <details className="map-calibration">
      <summary>Skalibruj siatkę na obrazie</summary>
      <p>Mapa bez linii? Wybierz szerokość pola gry. Jedna kratka to 5 stóp.</p>
      <div className="grid-presets">
        {[24, 32, 48].map((n) => {
          const size = Math.round(scene.width / n);
          return (
            <button
              type="button"
              className="button secondary"
              key={n}
              disabled={size < 24 || size > 200}
              onClick={() => {
                change({ size, offsetX: 0, offsetY: 0 });
                setPoints([]);
                setError('');
              }}
            >
              {n} kolumn
            </button>
          );
        })}
      </div>
      <p>
        Kliknij dwa przecięcia siatki mapy o znanej odległości. Pierwszy punkt ustawi początek
        nakładki. Obraz pozostaje w oryginalnej rozdzielczości.
      </p>
      <svg
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        role="img"
        aria-label="Podgląd kalibracji mapy"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const point = {
            x: ((e.clientX - box.left) / box.width) * scene.width,
            y: ((e.clientY - box.top) / box.height) * scene.height,
          };
          setPoints(points.length >= 2 ? [point] : [...points, point]);
          setError('');
        }}
      >
        <image
          href={map}
          width={scene.width}
          height={scene.height}
          preserveAspectRatio="none"
        />
        {Array.from({ length: Math.min(350, Math.ceil(scene.width / grid.size)) }, (_, i) => (
          <path
            key={`x${i}`}
            d={`M${grid.offsetX + i * grid.size} 0v${scene.height}`}
            stroke="#aad8f5"
            strokeOpacity=".35"
            strokeWidth={scene.width / 1000}
          />
        ))}
        {Array.from({ length: Math.min(350, Math.ceil(scene.height / grid.size)) }, (_, i) => (
          <path
            key={`y${i}`}
            d={`M0 ${grid.offsetY + i * grid.size}h${scene.width}`}
            stroke="#aad8f5"
            strokeOpacity=".35"
            strokeWidth={scene.width / 1000}
          />
        ))}
        {points.length === 2 && (
          <path
            d={`M${points[0].x} ${points[0].y}L${points[1].x} ${points[1].y}`}
            stroke="#ffcf80"
            strokeWidth={scene.width / 250}
          />
        )}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={scene.width / 100}
            fill="#ffcf80"
            stroke="#161a20"
            strokeWidth={scene.width / 500}
          />
        ))}
      </svg>
      <label>
        Odległość między punktami (stopy)
        <input
          aria-label="Odległość kalibracji w stopach"
          type="number"
          min={1}
          max={10000}
          value={feet}
          onChange={(e) => setFeet(Number(e.target.value))}
        />
      </label>
      <button
        className="button secondary"
        type="button"
        disabled={points.length !== 2}
        onClick={() => {
          try {
            change(calibrateGrid(points[0], points[1], feet));
            setError('');
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Dopasuj nakładkę
      </button>
      <button type="button" className="text-button" onClick={() => setPoints([])}>
        Wyczyść punkty
      </button>
      {error && <p role="alert">{error}</p>}
      <small>Po dopasowaniu wybierz „Zapisz siatkę”, aby udostępnić skalę wszystkim graczom.</small>
    </details>
  );
}
