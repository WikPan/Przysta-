import { writeFileSync } from 'node:fs';
import { recipes } from '../shared/spell-links';
import catalog from '../../public/compendium/srd-spells.json';

const ids = new Set<string>(recipes.map((s) => s.id));
const missing = catalog.filter((s) => !ids.has(s.id));
const extras = [...ids].filter((id) => !catalog.some((s) => s.id === id));
const rows = [
  '# Kuźnia czarów · brakujące wzorce SRD',
  '',
  'Porównanie po identyfikatorach z lokalnym kompendium. Obecność wzorca nie przesądza o automatyzacji każdego wariantu. Część czarów bez wzorca działa w innych modułach gry.',
  '',
  `W katalogu jest ${catalog.length} zaklęć. Wzorzec ma ${catalog.length - missing.length}, do rozłożenia pozostaje **${missing.length}**. Kuźnia zawiera też ${extras.length} dodatkowe wzorce (${extras.join(', ')}).`,
  '',
  'Raport odświeża polecenie `npx tsx src/scripts/spell-backlog.ts`.',
  '',
  '| Krąg | Wzorce SRD | Brak | Razem |',
  '|---|---:|---:|---:|',
];
for (let level = 0; level <= 9; level++) {
  const all = catalog.filter((s) => s.level === level).length,
    n = missing.filter((s) => s.level === level).length;
  rows.push(`| ${level || 'Sztuczki'} | ${all - n} | ${n} | ${all} |`);
}
for (let level = 0; level <= 9; level++) {
  const group = missing.filter((s) => s.level === level);
  if (group.length)
    rows.push(
      '',
      level ? '## Krąg ' + level : '## Sztuczki',
      '',
      ...group.map((s) => '- ' + s.name).sort(),
    );
}
writeFileSync(
  new URL('../../demo/kuznia-brakujace-czary.md', import.meta.url),
  rows.join('\n') + '\n',
);
