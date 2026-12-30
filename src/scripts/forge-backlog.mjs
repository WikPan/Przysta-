import { readFileSync, writeFileSync } from 'node:fs';
const path = (name) => new URL('../../demo/' + name, import.meta.url);
const groups = [
  [
    'Czary i ładunki',
    'Wspólny wybór czaru, kosztu, ST, odnowienia i ryzyka zniszczenia po ostatnim użyciu.',
    [
      37, 65, 83, 86, 87, 104, 111, 115, 116, 122, 127, 148, 155, 164, 178, 188, 191, 192, 193, 194,
      195, 197, 198, 200, 201, 215, 219, 221, 226, 227, 230, 233,
    ],
  ],
  [
    'Mikstury, oleje i efekty czasowe',
    'Czas działania, kilka efektów na jednym celu, warunek zakończenia i zużycie dawki.',
    [
      57, 59, 119, 120, 121, 126, 131, 132, 133, 134, 135, 136, 137, 138, 140, 141, 142, 143, 145,
      146, 147,
    ],
  ],
  [
    'Broń i efekty trafienia',
    'Rzut obronny po trafieniu, cele określonego typu, krytyki, powrót broni i wyzwalanie ładunków.',
    [
      12, 47, 48, 60, 72, 76, 81, 89, 99, 102, 103, 117, 118, 165, 183, 196, 202, 205, 206, 208,
      218,
    ],
  ],
  [
    'Ruch i środowisko',
    'Tryby ruchu, prędkość, lot na czas, obciążenie i wpływ otoczenia.',
    [22, 23, 24, 25, 31, 34, 38, 43, 79, 92, 93, 114, 152, 163, 167, 168, 180, 186, 234, 235],
  ],
  [
    'Pancerze, reakcje i aury',
    'Warunkowa KP, przechwytywanie ataków, reakcje na czar i aury zależne od zasięgu.',
    [5, 8, 11, 39, 52, 55, 78, 113, 123, 151, 162, 173, 175, 176, 182, 185, 189],
  ],
  [
    'Przywołanie i przemiana',
    'Czas istnienia, własna inicjatywa, polecenia, odwołanie i odnowienie po kilku dniach.',
    [6, 16, 26, 29, 32, 35, 42, 62, 63, 69, 91, 108, 128, 149, 150, 199, 203],
  ],
  [
    'Wzrok, światło i wykrywanie',
    'Oświetlenie jako warunek, widzenie specjalne, ujawnianie ukrytych celów i testy obserwatorów.',
    [40, 44, 74, 75, 77, 85, 100, 154, 169, 170, 220, 228],
  ],
  [
    'Obszary i kontrola',
    'Strefy, linie i stożki, bariery, więzy, powtarzane rzuty i niszczenie obiektów.',
    [17, 45, 49, 54, 64, 90, 94, 95, 97, 160, 171, 181, 190, 210],
  ],
  [
    'Podróże, pojemniki i przestrzeń',
    'Przenoszenie między scenami, przechowywanie, waga, pojemność i uwięzienie.',
    [4, 14, 15, 33, 46, 61, 71, 82, 88, 98, 112, 129, 130, 172, 179, 232],
  ],
  [
    'Rozwój i długotrwałe zmiany',
    'Czas lektury, trwałe zwiększenie cechy i limitu, jednorazowa korzyść.',
    [106, 107, 109, 212, 213, 214],
  ],
  [
    'Klątwy i dostrojenie',
    'Ukryte właściwości, wymagania wobec właściciela, wymuszone zachowanie i wyjątki.',
    [10, 20, 53, 209, 211],
  ],
  [
    'Losowe wyniki i wyjątki fabularne',
    'Tabele wyników, tryby, życzenia i decyzje MG. Rozliczać osobno po wdrożeniu wspólnych bloczków.',
    [13, 36, 50, 51, 58, 68, 96, 101, 110, 166, 174, 177, 187, 216, 231],
  ],
];
const rows = readFileSync(path('kuznia-srd.md'), 'utf8')
  .split(/\r?\n/)
  .filter((l) => /^\| \d/.test(l))
  .map((line) => {
    const [, n, name, status, detail] = line.split('|').map((v) => v.trim());
    const matches = groups.filter((g) => g[2].includes(+n));
    if (
      !['Wzorzec', 'Część', 'MG'].includes(status) ||
      (status !== 'Wzorzec' && matches.length !== 1)
    )
      throw Error('Sprawdź przypisanie ' + name);
    return { id: +n, name, status, detail, group: matches[0]?.[0] };
  });
if (rows.length !== 235 || rows.some((r, i) => r.id !== i + 1))
  throw Error('Sprawdź numerację wykazu SRD');
const count = (status) => rows.filter((r) => r.status === status).length;
const open = rows.filter((r) => r.status !== 'Wzorzec');
const report = [
  '# Kuźnia • plan prac nad przedmiotami SRD',
  '',
  '**' +
    open.length +
    ' z ' +
    rows.length +
    ' grup do sprawdzenia lub uzupełnienia**. ' +
    count('Część') +
    ' ma częściową obsługę, ' +
    count('MG') +
    ' wymaga rozstrzygnięcia MG lub weryfikacji. ' +
    count('Wzorzec') +
    ' ma wzorzec podstawowy. Warianty jednej grupy mogą mieć różny zakres automatyzacji.',
  '',
  'Źródłem statusów jest [tabela SRD](kuznia-srd.md). Po zmianie wpisów uruchom z katalogu projektu `node src/scripts/forge-backlog.mjs`. Lista grupuje każdą pozycję według jednej głównej mechaniki. Podział służy planowaniu prac. Niektóre przedmioty wymagają też innych bloczków.',
  '',
  '## Jak skrócić kolejkę',
  '',
  'Dostępne są [czary i ładunki](kuznia-czary.md), [receptury](kuznia-receptury.md), [21 wzorców broni oraz efektów trafienia](kuznia-bron.md), [20 grup ruchu i środowiska](kuznia-ruch.md), [17 grup ochrony i reakcji](kuznia-ochrona.md) i [17 grup przywołań i przemian](kuznia-przywolania.md). Poniżej pozostają mechaniki częściowe i pozycje wymagające sprawdzenia. Następna pełna partia obejmuje wzrok, światło i wykrywanie.',
  '',
  '| Kolejność | Mechanika | Część | MG | Razem |',
  '|---:|---|---:|---:|---:|',
];
const sections = [];
for (const [i, [name, plan]] of groups.entries()) {
  const items = open
    .filter((r) => r.group === name)
    .sort((a, b) => a.status.localeCompare(b.status, 'pl') || a.id - b.id);
  if (!items.length) continue;
  const partial = items.filter((r) => r.status === 'Część').length;
  report.push(
    '| ' + [i + 1, name, partial, items.length - partial, items.length].join(' | ') + ' |',
  );
  sections.push(
    '',
    '## ' + (i + 1) + '. ' + name + ' (' + items.length + ')',
    '',
    plan,
    '',
    '| Nr SRD | Przedmiot | Stan | Zakres i uwagi |',
    '|---:|---|---|---|',
    ...items.map(
      (r) =>
        '| ' +
        [
          r.id,
          r.name,
          r.status,
          r.detail === 'Rozliczaj szczególne działanie ręcznie.'
            ? 'Do sprawdzenia z zasadami SRD'
            : r.detail,
        ].join(' | ') +
        ' |',
    ),
  );
}
writeFileSync(path('kuznia-plan.md'), [...report, ...sections, ''].join('\n'));
console.log(report[2]);
