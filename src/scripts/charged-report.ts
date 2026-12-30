import { readFileSync, writeFileSync } from 'node:fs';
import { itemCatalog } from '../shared/item-catalog.js';
import { itemPowers, itemSpell } from '../shared/magic-items.js';
const source = readFileSync(new URL('../../demo/kuznia-srd.md', import.meta.url), 'utf8').split(
  /\r?\n/,
);
const ids = [
  37, 65, 83, 86, 87, 104, 111, 115, 116, 122, 127, 148, 155, 164, 178, 188, 191, 192, 193, 194,
  195, 197, 198, 200, 201, 215, 219, 221, 226, 227, 230, 233,
];
let total = 0,
  manual = 0,
  interactive = 0;
const notes = ids.flatMap((no) => {
  const [, , name, status, info] = source
    .find((l) => l.startsWith('| ' + no + ' |'))!
    .split('|')
    .map((v) => v.trim());
  const [template, note] = info.split(' · ');
  const entry = itemCatalog.find((e) => e.item.name === template);
  if (!entry) throw Error(template);
  const powers = itemPowers(entry.item);
  const rows = powers.map((p) => {
    const spell = itemSpell(p, p.grantedSpell)!;
    const cost = p.chargeCasting!.baseCost;
    const pool = p.charges!;
    const index = powers.findIndex((v) => v.charges === pool) + 1;
    const tracker = spell.automation === 'manual';
    const handled = spell.effectTags.includes('power-' + spell.id);
    if (handled) interactive++;
    total++;
    if (tracker) manual++;
    return (
      '| ' +
      [
        spell.name,
        spell.level ? (p.forge?.castLevel ?? spell.level) : '—',
        { action: 'Akcja', bonus: 'Dodatkowa', free: 'Bez akcji', reaction: 'Reakcja' }[spell.cost],
        cost ? cost + (p.chargeCasting?.upcast ? ' + 1 za krąg' : '') : 'Bez limitu',
        cost ? 'P' + index + ' · ' + pool.max : '—',
        !cost ? '—' : pool.recharge === 'dawn' ? pool.recovery || 'Pełna' : 'Brak',
        tracker
          ? 'Efekt prowadzi MG'
          : [spell.concentration ? 'Koncentracja' : '', handled ? spell.description : '']
              .filter(Boolean)
              .join(' · ') || '—',
      ].join(' | ') +
      ' |'
    );
  });
  return [
    '## ' + name + ' · ' + template,
    '',
    'SRD ' + no + ' · ' + status + '. ' + note,
    '',
    '| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |',
    '|---|---:|---|---|---|---|---|',
    ...rows,
    '',
  ];
});
writeFileSync(
  new URL('../../demo/kuznia-czary.md', import.meta.url),
  [
    '# Kuźnia • czary i ładunki',
    '',
    '**' +
      ids.length +
      ' wzorce · ' +
      total +
      ' przypisanych mocy.** Nowe mechaniki użytkowe obejmują ' +
      interactive +
      ' przypisania. Liczba mocy oznaczonych jako całkowicie ręczne wynosi ' +
      manual +
      '. Zakres automatyzacji i decyzje MG opisano poniżej.',
    '',
    '## Absorpcja i eksplozje',
    '',
    'Dodaj do przedmiotu zdolność z ładunkami. Wybierz bloczki Absorpcja czarów i Eksplozja ładunków. Działają na pierwszej puli. Można zmienić przelicznik za krąg, reakcję na przepełnienie, typ obrażeń, mnożnik, ST, promień i szansę ucieczki. Dla czarów czasowych i obszarowych ustawisz też liczbę rund oraz rozmiar strefy.',
    '',
    'W walce użyj reakcji Pochłoń przed zatwierdzeniem skutku. Pomiń zamyka powiadomienie, MG kończy okno reakcji. Automatyczna absorpcja dotyczy akcji z jednym odbiorcą na liście celów, z wyłączeniem obszarów. Wariant z eksplozją liczy również ładunki nadmiarowe. Domyślne kostury mają trzy pasy co 10 stóp, mnożniki 8/6/4 i ST 17. Właściciel ma 50% szans na zmianę planu, w przeciwnym razie otrzymuje 16 za ładunek.',
    '',
    '## Zakres działania',
    '',
    'Przywołania mają uproszczone statystyki i atak. MG potwierdza dostępność składników i istot, prowadzi rozmowy oraz ustala zapłatę. Przeniesienie na inny plan ukrywa pionek i blokuje działania do przywrócenia przez MG. Wybieraj wyłącznie chętne cele. Aplikacja nie tworzy map innych planów.',
    '',
    'Drzwi i zamki wymagają pionka typu obiekt. Przejście działa na zamknięte obiekty, bez edycji tła mapy. Ręka obsługuje otwieranie i zamykanie. Ściana ma postać prostego odcinka. Rośliny zmieniają koszt ruchu według pola docelowego. Kula pozwala taranować wskazany cel. Drzewo zachowuje położenie w przedmiocie. Lokalizowanie obejmuje bieżącą scenę. Wykrycie iluzji, interpretację języków i warianty spoza tych reguł rozstrzyga MG.',
    '',
    'Wybierz wzorzec z katalogu, a potem zdolność. Ustaw koszt, sposób aktywacji i warunki w prawym panelu. Koszt 0 daje użycie bez wydawania ładunków. Wspólne oznaczenie P1 lub P2 w obrębie jednego przedmiotu oznacza wspólny licznik. Numer puli pochodzi od pierwszej podłączonej zdolności.',
    '',
    'Przed użyciem wyposaż przedmiot i dostrój go, jeśli jest to wymagane. W panelu walki wybierz moc. Świt rozlicza MG osobno od odpoczynku.',
    '',
    'Wartości pochodzą z katalogu gry. [Reguły SRD 5e](https://5e.d20srd.org/srd/magicItems/magicItemsAToZ.htm). Zestawienie odtworzysz przez `npx tsx src/scripts/charged-report.ts`.',
    '',
    ...notes,
  ].join('\n'),
);
