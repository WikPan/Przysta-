export type MeasureTool = 'move' | 'ruler' | 'circle' | 'cube';
export function calibrateGrid(
  a: { x: number; y: number },
  b: { x: number; y: number },
  feet: number,
) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  if (!Number.isFinite(feet) || feet <= 0 || !Number.isFinite(distance) || distance < 1)
    throw Error('Wskaż dwa różne punkty i podaj dodatnią odległość.');
  const size = Math.round((distance * 5) / feet);
  if (size < 24 || size > 200)
    throw Error('Kratka musi mieć 24–200 px. Przeskaluj obraz lub sprawdź podaną odległość.');
  return {
    size,
    offsetX: ((Math.round(a.x) % size) + size) % size,
    offsetY: ((Math.round(a.y) % size) + size) % size,
  };
}
export function measurementPixels(feet: number, gridSize: number) {
  return (feet / 5) * gridSize;
}
