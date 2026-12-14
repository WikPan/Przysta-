import type { Character } from './characters.js';
import { inventoryItemSchema } from './character-extras.js';
export const backgroundBenefits: Record<
  string,
  { gp: number; languages: number; tools: string[]; gear: string[] }
> = {
  acolyte: {
    gp: 15,
    languages: 2,
    tools: [],
    gear: [
      'Święty symbol',
      'Modlitewnik',
      'Kadzidło (5 szt.)',
      'Szaty kapłańskie',
      'Zwykłe ubranie',
    ],
  },
  charlatan: {
    gp: 15,
    languages: 0,
    tools: ['Zestaw do charakteryzacji', 'Zestaw fałszerski'],
    gear: ['Eleganckie ubranie', 'Zestaw do charakteryzacji', 'Przybory oszusta'],
  },
  criminal: {
    gp: 15,
    languages: 0,
    tools: ['Narzędzia złodziejskie', 'Zestaw do gry (wybierz)'],
    gear: ['Łom', 'Ciemne ubranie z kapturem'],
  },
  entertainer: {
    gp: 15,
    languages: 0,
    tools: ['Zestaw do charakteryzacji', 'Instrument (wybierz)'],
    gear: ['Instrument (wybierz)', 'Pamiątka wielbiciela', 'Kostium'],
  },
  'folk-hero': {
    gp: 10,
    languages: 0,
    tools: ['Narzędzia rzemieślnicze (wybierz)', 'Pojazdy lądowe'],
    gear: ['Narzędzia rzemieślnicze (wybierz)', 'Łopata', 'Żelazny garnek', 'Zwykłe ubranie'],
  },
  'guild-artisan': {
    gp: 15,
    languages: 1,
    tools: ['Narzędzia rzemieślnicze (wybierz)'],
    gear: ['Narzędzia rzemieślnicze (wybierz)', 'List polecający gildii', 'Ubranie podróżne'],
  },
  hermit: {
    gp: 5,
    languages: 1,
    tools: ['Zestaw zielarski'],
    gear: ['Pojemnik na notatki', 'Zimowy koc', 'Zwykłe ubranie', 'Zestaw zielarski'],
  },
  noble: {
    gp: 25,
    languages: 1,
    tools: ['Zestaw do gry (wybierz)'],
    gear: ['Eleganckie ubranie', 'Sygnet', 'Dokument rodowodu'],
  },
  outlander: {
    gp: 10,
    languages: 1,
    tools: ['Instrument (wybierz)'],
    gear: ['Kostur', 'Wnyki', 'Trofeum zwierzęcia', 'Ubranie podróżne'],
  },
  sage: {
    gp: 10,
    languages: 2,
    tools: [],
    gear: ['Atrament', 'Pióro', 'Mały nóż', 'List z pytaniem', 'Zwykłe ubranie'],
  },
  sailor: {
    gp: 10,
    languages: 0,
    tools: ['Narzędzia nawigacyjne', 'Pojazdy wodne'],
    gear: ['Pałka asekuracyjna', 'Jedwabna lina 50 stóp', 'Talizman szczęścia', 'Zwykłe ubranie'],
  },
  soldier: {
    gp: 10,
    languages: 0,
    tools: ['Zestaw do gry (wybierz)', 'Pojazdy lądowe'],
    gear: ['Odznaka stopnia', 'Trofeum wojenne', 'Kości lub karty', 'Zwykłe ubranie'],
  },
  urchin: {
    gp: 10,
    languages: 0,
    tools: ['Zestaw do charakteryzacji', 'Narzędzia złodziejskie'],
    gear: ['Mały nóż', 'Mapa miasta', 'Mysz domowa', 'Pamiątka rodzinna', 'Zwykłe ubranie'],
  },
};
export function applyBackgroundEquipment(c: Character) {
  const id = c.progression?.choices.background?.[0],
    bg = id ? backgroundBenefits[id] : null;
  if (!bg || c.inventory.some((i) => i.id.startsWith(`background:${id}:`))) return;
  c.money.gp += bg.gp;
  c.proficiencies.tools = [
    ...new Set([...c.proficiencies.tools, ...bg.tools.filter((t) => !t.includes('(wybierz)'))]),
  ];
  for (const [i, rawName] of bg.gear.entries()) {
    const name = rawName.includes('(wybierz)')
      ? (c.progression?.choices[`bgTool:${rawName.split(' ')[0]}`]?.[0] ?? rawName)
      : rawName;
    c.inventory.push(
      inventoryItemSchema.parse({
        id: `background:${id}:${i}`,
        name,
        quantity: 1,
        location: 'backpack',
        description:
          'Wyposażenie backgroundu. Uzupełnij wybrany wariant, masę i wartość w edytorze.',
      }),
    );
  }
}
