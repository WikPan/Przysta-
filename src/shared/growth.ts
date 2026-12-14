import type { Character } from './characters.js';
import type { Progression } from './progression-schema.js';
export const growthLevels = (id: string) =>
  id === 'fighter'
    ? [4, 6, 8, 12, 14, 16, 19]
    : id === 'rogue'
      ? [4, 8, 10, 12, 16, 19]
      : [4, 8, 12, 16, 19];
export function priorGrowth(old: Progression | null | undefined, classId: string, level: number) {
  return (old?.classes.find((c) => c.classId === classId)?.level ?? 0) >= level;
}
export function growthErrors(
  p: Progression,
  scores: Character['abilities'],
  old?: Progression | null,
) {
  const errors: string[] = [],
    assigned: string[] = [],
    gains: Record<string, number> = {};
  for (const id of old?.feats ?? [])
    if (!p.feats.includes(id))
      errors.push('Zapisany feat pozostaje na karcie przy zwykłym awansie.');
  for (const cl of p.classes)
    for (const level of growthLevels(cl.classId).filter((n) => n <= cl.level)) {
      const key = `asi:${cl.classId}:${level}`,
        v = p.choices[key] ?? [],
        previous = old?.choices[key];
      if (priorGrowth(old, cl.classId, level)) {
        if (previous?.length && previous.join() !== v.join())
          errors.push('Poprzedni wybór ASI / feat jest zapisany.');
        if (v[0] === 'feat') assigned.push(v[1]);
        continue;
      }
      if (v[0] === 'feat') {
        if (v.length !== 2 || !v[1] || !p.feats.includes(v[1]))
          errors.push(`${cl.classId} ${level}: wybierz i przypisz feat zamiast ASI.`);
        else assigned.push(v[1]);
      } else if (
        v.length !== 2 ||
        v.some((a) => !['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(a))
      )
        errors.push(`${cl.classId} ${level}: wybierz +2 do jednej cechy, +1 do dwóch albo feat.`);
      else for (const a of v) gains[a] = (gains[a] ?? 0) + 1;
    }
  if (new Set(assigned).size !== assigned.length)
    errors.push('Nie można wybrać tego samego featu w dwóch miejscach ASI.');
  const extras = p.feats.filter((f) => !assigned.includes(f)),
    slots = p.raceId === 'human' && p.subraceId === 'variant' ? 1 : 0;
  const oldExtras = extras.filter((f) => old?.feats.includes(f));
  if (extras.filter((f) => !old?.feats.includes(f)).length > Math.max(0, slots - oldExtras.length))
    errors.push('Nowy feat wymaga miejsca ASI albo początkowego miejsca wariantu człowieka.');
  if (!old && slots && extras.length !== 1)
    errors.push('Wariant człowieka: wybierz jeden początkowy feat.');
  if (Object.entries(gains).some(([a, n]) => scores[a as keyof typeof scores] + n > 20))
    errors.push('ASI nie może podnieść wybranej cechy powyżej 20.');
  return errors;
}
