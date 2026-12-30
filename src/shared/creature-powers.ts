import { waterStock } from './water.js';
import type { Power } from './domain-powers.js';
import type { Character } from './characters.js';
export const grants: Record<string, string[]> = {
  monodrone: ['trueVision', 'disintegrateBody'],
  flumph: ['acidTouch', 'stench', 'telepathicVeil', 'overturn'],
  unicorn: ['hornRush', 'purifyTouch', 'groupJump', 'legendary', 'woodMagic'],
  'element-water': ['engulf', 'freezeBody', 'fluidBody'],
  'element-air': ['elements', 'fluidBody'],
  'element-earth': ['stoneGlide', 'siege', 'tremorsense'],
  'element-fire': ['burnBody', 'fluidBody'],
};
export const creaturePools: Record<string, [string, number]> = {
  purifyTouch: ['Leczący dotyk', 3],
  groupJump: ['Teleportacja', 1],
  stench: ['Odór', 1],
  legendary: ['Akcje legendarne', 3],
  calm: ['Calm Emotions', 1],
  dispelEvil: ['Dispel Evil and Good', 1],
  roots: ['Entangle', 1],
};
export const creatureBlocks: Power[] = (
  [
    [
      'trueVision',
      'Prawdziwe widzenie',
      'Wykrywa niewidzialnych i rozpoznaje iluzje w zasięgu.',
      120,
    ],
    ['disintegrateBody', 'Rozpad', 'Przy 0 PŻ ciało i wyposażenie rozpadają się.'],
    [
      'acidTouch',
      'Żrące macki',
      'Po trafieniu wręcz cel broni się na koniec tury. ST 10 KON kończy kwas, porażka zadaje 1k4.',
    ],
    ['telepathicVeil', 'Osłona umysłu', 'Blokuje wróżenie i czytanie myśli.'],
    [
      'tremorsense',
      'Wyczuwanie drgań',
      'Lokalizujesz ukrytą istotę, kiedy oboje dotykacie podłoża.',
      60,
    ],
    ['overturn', 'Na grzbiecie', 'Powalenie obezwładnia do udanej obrony ZR ST 10 na koniec tury.'],
    [
      'stench',
      'Odór',
      'Wskaż kierunek stożka przez cel. ZR ST 10 lub zatrucie na 1k4 godzin. Zaraża sąsiadów.',
      15,
      true,
    ],
    [
      'hornRush',
      'Szarża rogiem',
      'Po 20 stopach biegu w linii prostej trafienie rogiem dodaje 2k8 i wymusza obronę SIŁ ST 15.',
    ],
    [
      'purifyTouch',
      'Leczący dotyk',
      'Akcja · przywróć 2k8 + 2 PŻ innej istocie i usuń choroby oraz trucizny.',
      5,
      true,
    ],
    [
      'groupJump',
      'Teleportacja grupy',
      'Akcja · przenieś siebie i do trzech chętnych istot z sąsiedztwa. Wskaż znane wolne pole na mapie.',
      5280,
      true,
    ],
    [
      'legendary',
      'Akcje legendarne',
      'Na granicy tur innych postaci wybierz atak, tarczę lub leczenie. Punkty wracają na początku własnej tury.',
      60,
      true,
    ],
    [
      'pacify',
      'Obojętność',
      'Akcja · humanoidy w promieniu 20 stóp, obrona CHA. Wskaż chronione istoty. Wymaga koncentracji.',
      60,
      true,
    ],
    [
      'woodMagic',
      'Magia leśna',
      'Wrodzone zaklęcia · ST 14. Koszt dzienny zależy od czaru.',
      120,
      true,
    ],
    [
      'engulf',
      'Pochłonięcie',
      'Akcja · SIŁ ST 15 lub 2k8 + 4 oraz unieruchomienie. Ponowienie na 4–6. Wyciągnięcie wymaga SIŁ ST 14.',
      5,
      true,
    ],
    [
      'freezeBody',
      'Zamarzanie',
      'Po obrażeniach od zimna prędkość spada o 20 stóp do końca następnej tury.',
    ],
    ['fluidBody', 'Płynna forma', 'Możesz przekraczać obiekty z tagiem gap-1-inch.'],
    [
      'stoneGlide',
      'Przenikanie ziemi',
      'Przejście przez naturalną ziemię i skałę oznaczoną tagiem natural-stone lub natural-earth.',
    ],
    ['siege', 'Niszczyciel', 'Podwójne obrażenia przeciw przedmiotom i budowlom.'],
    [
      'burnBody',
      'Ognista postać',
      'Kontakt i wejście w pole celu · 1k10 ognia. Woda zadaje 1 obrażenie od zimna za każde 5 stóp.',
    ],
    ['escapeRoots', 'Wyrwij się', 'Akcja · test Siły przeciw ST więzów.', 0, true],
    [
      'splash',
      'Oblanie wodą',
      'Akcja · zużyj odmierzoną wodę, zgaś płomienie i ochłodź ognistą formę.',
      5,
      true,
    ],
    ['douseFire', 'Zalej ognisko', 'Akcja · wskaż małe ognisko. Zużywa pół galona wody.', 5, true],
    [
      'refill',
      'Napełnij zbiorniki',
      'Akcja · napełnij przenoszone pojemniki z pobliskiej wody.',
      5,
      true,
    ],
    ['pullFree', 'Wyciągnij z wody', 'Akcja · test SIŁ ST 14, cel w zasięgu lub Ty.', 5, true],
    ['putOut', 'Ugaś płomienie', 'Akcja · ugaś siebie lub cel w zasięgu.', 5, true],
  ] as [string, string, string, number?, boolean?][]
).map(([id, name, hint, range = 0, active]) => ({
  id,
  name,
  hint,
  range,
  branch: 'creatures',
  level: 1,
  auto: false,
  passive: !active,
  pool: creaturePools[id] ? id : '',
}));
export function grantedBlocks(c: Character) {
  return [...(grants[c.summon?.guest ?? ''] ?? []), ...(grants[c.wildShape?.formId ?? ''] ?? [])];
}
export function poolsFor(ids: string[]) {
  return [
    ...new Set([...ids, ...(ids.includes('woodMagic') ? ['calm', 'dispelEvil', 'roots'] : [])]),
  ].filter((id) => creaturePools[id]);
}

export function contextActions(combat?: import('./combat.js').Combat, c?: Character) {
  return [
    ...(c && waterStock(c).capacity && !c.wildShape
      ? [
          'splash',
          'refill',
          ...(combat?.zones.some((z) => z.spellId === 'small-fire') ? ['douseFire'] : []),
        ]
      : []),
    ...(combat?.effects.some((e) => (!c || e.actorId === c.id) && e.tags.includes('roots'))
      ? ['escapeRoots']
      : []),
    ...(combat?.effects.some((e) => e.tags.includes('whelm')) ? ['pullFree'] : []),
    ...(combat?.effects.some((e) => e.condition === 'burning') ? ['putOut'] : []),
  ];
}
export const creatureMenus: Record<string, Record<string, string>> = {
  splash: {
    '0.5': '½ galona · gaszenie',
    '1': '1 galon',
    '2': '2 galony',
    '3': '3 galony',
    '4': '4 galony',
    '5': '5 galonów',
  },
  legendary: {
    pass: 'Pomiń bez kosztu',
    hoof: 'Kopyta · 1',
    shield: 'Migocząca tarcza · 2',
    heal: 'Samoleczenie · 3',
  },
  woodMagic: {
    roots: 'Entangle · 1/dzień',
    calm: 'Calm Emotions · 1/dzień',
    dispelEvil: 'Dispel Evil and Good · 1/dzień',
    sense: 'Detect Evil and Good',
    trace: 'Pass without Trace',
    craft: 'Druidcraft · zapal ognisko',
    snuff: 'Druidcraft · zgaś ognisko',
    bloom: 'Druidcraft · rozkwit',
    sign: 'Druidcraft · znak natury',
    forecast: 'Druidcraft · prognoza',
    peace: 'Calm Emotions · obojętność',
    release: 'Przełam zaklęcie · dotyk',
    dismiss: 'Odeślij · atak wręcz',
  },
};
