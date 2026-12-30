import { spellSchema, type Spell } from './characters.js';
import { spellLists } from './spell-lists.js';
import type { Targeting } from './combat.js';

// Additional item powers use the same targeting, save, concentration and damage pipeline as spells.
export const itemSpells: Spell[] = [];
type Options = Partial<Omit<Spell, 'targeting'>> & { targeting?: Partial<Targeting> };
function add(id: string, level: number, range: number, rounds: number, options: Options = {}) {
  const meta = spellLists.find((s) => s.id === id);
  const { targeting, ...rest } = options;
  itemSpells.push(
    spellSchema.parse({
      id,
      level,
      name:
        meta?.name ??
        id
          .split('-')
          .map((x) => x[0].toUpperCase() + x.slice(1))
          .join(' '),
      school: meta?.school.split(' ').pop() ?? 'Evocation',
      castingTime: 'Akcja',
      range: range ? range + ' stóp' : 'Na siebie',
      components: '',
      description: 'Efekt z przedmiotu',
      duration: rounds ? rounds + ' rund' : 'Natychmiast',
      durationRounds: rounds,
      concentration: false,
      prepared: true,
      kind: 'utility',
      saveAbility: 'wis',
      dice: { count: 0, sides: '6', bonus: 0, type: '' },
      addAbility: false,
      upcastDice: 0,
      scaleCantrip: false,
      targeting: { kind: range ? 'creatures' : 'self', rangeFeet: range, ...targeting },
      ...rest,
    }),
  );
}
const save: Options = { kind: 'save', repeatSave: true };
const area = (
  shape: Targeting['shape'],
  sizeFeet: number,
  persistent = false,
  origin: Targeting['origin'] = 'caster',
): Partial<Targeting> => ({ kind: 'area', shape, sizeFeet, persistent, origin });
function damage(count: number, sides: Spell['dice']['sides'], type: string): Options {
  return {
    kind: 'save',
    saveAbility: 'dex',
    saveHalf: true,
    dice: { count, sides, bonus: 0, type },
  };
}
add('restore-slot', 0, 0, 0, {
  name: 'Odzyskaj slot',
  description: 'Wybierz zużyty slot. Odzyskany krąg ogranicza ustawienie mocy.',
});
add('gust-of-wind', 2, 0, 10, {
  kind: 'save',
  saveAbility: 'str',
  concentration: true,
  condition: 'itemEffect',
  targeting: { ...area('line', 60, true), widthFeet: 10 },
  description: 'Podmuch odpycha o 15 stóp. Następne rundy i zmianę kierunku rozlicza MG.',
});
add('jump', 1, 5, 10, { condition: 'jumpSpell' });
add('lesser-restoration', 2, 5, 0, { description: 'Zakończ jeden stan. Chorobę rozlicza MG.' });
add('greater-restoration', 5, 5, 0, {
  description: 'Zakończ zauroczenie lub skamienienie. Pozostałe efekty rozlicza MG.',
});
add('mass-cure-wounds', 5, 60, 0, {
  kind: 'healing',
  addAbility: true,
  dice: { count: 3, sides: '8', bonus: 0, type: 'Leczenie' },
  targeting: { baseTargets: 6 },
  upcastDice: 1,
});
add('hold-monster', 5, 90, 10, {
  ...save,
  concentration: true,
  condition: 'paralyzed',
  targeting: { extraTargetsPerSlot: 1 },
});
add('paralysis-ray', 0, 60, 10, {
  ...save,
  condition: 'paralyzed',
  saveAbility: 'con',
  name: 'Promień paraliżu',
});
add('wave-of-terror', 0, 30, 10, {
  ...save,
  condition: 'frightened',
  targeting: { baseTargets: 40 },
  name: 'Fala grozy',
});
add('cone-of-fear', 0, 0, 10, {
  ...save,
  condition: 'frightened',
  targeting: area('cone', 60),
  name: 'Stożek grozy',
});
add('rulership', 0, 120, 4800, {
  kind: 'save',
  condition: 'charmed',
  targeting: { baseTargets: 40 },
  name: 'Rozkaz posłuszeństwa',
});
add('animal-friendship', 1, 30, 0, {
  kind: 'save',
  condition: 'charmed',
  description: '24 h · koniec przy skrzywdzeniu, usuń stan ręcznie.',
});
add('dominate-beast', 4, 60, 10, {
  kind: 'save',
  condition: 'charmed',
  concentration: true,
  description: 'Zauroczenie. MG rozlicza komendy i ponowne rzuty po obrażeniach.',
});
add('suggestion', 2, 30, 4800, {
  kind: 'save',
  condition: 'itemEffect',
  concentration: true,
  description: 'MG ocenia polecenie i wykonanie.',
});
add('command', 1, 60, 1, {
  kind: 'save',
  condition: 'itemEffect',
  description: 'MG rozstrzyga wykonanie rozkazu w następnej turze.',
});
add('fear', 3, 0, 10, {
  kind: 'save',
  condition: 'frightened',
  concentration: true,
  targeting: area('cone', 30),
});
add('web', 2, 60, 600, {
  effectTags: ['web', 'flammable', 'zone-bind', 'terrain-rough'],
  kind: 'utility',
  saveAbility: 'dex',
  steps: (['start', 'enter'] as const).map((when, i) => ({
    id: 'fx' + (i + 1),
    parent: 'cast',
    when,
    kind: 'condition',
    relation: 'all',
    count: 0,
    sides: '6',
    bonus: 0,
    damage: 'fire',
    condition: 'restrained',
    rounds: 600,
    save: 'dex',
    half: false,
  })),
  concentration: true,
  targeting: { ...area('cube', 20, true, 'point'), support: 'auto', heightFeet: 20 },
  description:
    'Na początku tury lub przy wejściu we własnej turze obrona ZR. Wyrwanie się wymaga akcji i testu Siły.',
});
add('cone-of-cold', 5, 0, 0, {
  ...damage(8, '8', 'Zimno'),
  saveAbility: 'con',
  targeting: area('cone', 60),
  upcastDice: 1,
});
add('wall-of-fire', 4, 120, 10, {
  ...damage(5, '8', 'Ogień'),
  targeting: { ...area('line', 60, true, 'point'), widthFeet: 5 },
  concentration: true,
  upcastDice: 1,
});
add('wall-of-ice', 6, 120, 100, {
  ...damage(10, '6', 'Zimno'),
  targeting: area('line', 100, true, 'point'),
  concentration: true,
});
add('wall-of-thorns', 6, 120, 100, {
  ...damage(7, '8', 'Kłute'),
  upcastDice: 1,
  effectTags: ['cost-4', 'blocks-sight'],
  targeting: { ...area('line', 60, true, 'point'), heightFeet: 10 },
  steps: (['enter', 'end'] as const).map((when, i) => ({
    id: 'fx' + (i + 1),
    parent: 'cast',
    when,
    kind: 'damage',
    relation: 'all',
    count: 7,
    sides: '8',
    bonus: 0,
    damage: 'slashing',
    condition: 'prone',
    rounds: 1,
    save: 'dex',
    half: true,
    scale: { mode: 'slot', every: 1, dice: 1, bonus: 0, rounds: 0 },
  })),
  concentration: true,
});
add('ice-storm', 4, 300, 1, {
  ...damage(2, '8', 'Obuchowe'),
  effectTags: ['terrain-rough', 'until-turn-end'],
  targeting: { ...area('circle', 20, true, 'point'), heightFeet: 40 },
  upcastDice: 1,
});
add('insect-plague', 5, 300, 100, {
  ...damage(4, '10', 'Kłute'),
  saveAbility: 'con',
  targeting: area('circle', 20, true, 'point'),
  concentration: true,
});
add('insect-cloud', 0, 0, 100, { targeting: area('circle', 30, true) });
add('lightning-strike', 0, 0, 0, { ...damage(9, '6', 'Błyskawice'), targeting: area('line', 120) });
add('thunderclap-staff', 0, 0, 10, {
  ...damage(2, '6', 'Grzmot'),
  name: 'Grzmot kostura',
  saveAbility: 'con',
  condition: 'deafened',
  targeting: area('circle', 60),
});
add('telekinesis', 5, 60, 100, {
  concentration: true,
  condition: 'itemEffect',
  description: 'Zaznacz obiekt. MG rozlicza przesunięcie do 30 stóp w rundzie.',
});
add('detect-thoughts', 2, 0, 10, {
  concentration: true,
  condition: 'itemEffect',
  effectTags: ['detect-thoughts'],
  description: 'MG podaje myśli i rozlicza głębszą sondę.',
});
add('polymorph', 4, 60, 600, {
  kind: 'save',
  condition: 'itemEffect',
  concentration: true,
  description: 'Wybierz postać bestii. Niechętny cel wykonuje rzut obronny.',
});
add('ray-of-enfeeblement', 2, 60, 10, {
  kind: 'attack',
  condition: 'itemEffect',
  concentration: true,
  description: 'MG zmniejsza obrażenia broni z Siły o połowę.',
});
add('levitate', 2, 60, 100, {
  kind: 'save',
  saveAbility: 'con',
  condition: 'itemEffect',
  concentration: true,
  description: 'MG ustawia wysokość celu.',
});
add('light', 0, 5, 600, {
  condition: 'itemEffect',
  effectTags: ['light-spell'],
  description: 'Jasno 20 stóp i półmrok przez dalsze 20 stóp.',
});
add('barkskin', 2, 5, 600, {
  condition: 'itemEffect',
  effectTags: ['barkskin'],
  concentration: true,
  description: 'Minimum 16 KP.',
});
add('pass-without-trace', 2, 30, 600, {
  condition: 'itemEffect',
  effectTags: ['pass-without-trace'],
  concentration: true,
  targeting: { baseTargets: 40 },
  description: 'Wybierz uczestników. +10 do skradania w odległości 30 stóp od źródła.',
});
add('dispel-magic', 3, 120, 0, {
  description: 'Zakończ czary na celu. Dla wyższych kręgów test cechy przeciw ST 10 + krąg.',
});

// A power may configure a zone, an actor effect, or a one-time interaction.
const utility = (
  id: string,
  level: number,
  range: number,
  rounds: number,
  description: string,
  options: Options = {},
) =>
  add(id, level, range, rounds, {
    condition: 'itemEffect',
    effectTags: ['power-' + id],
    description,
    ...options,
  });
utility('disguise-self', 1, 0, 600, 'Zmienia imię pionka do wygaśnięcia iluzji.');
utility('comprehend-languages', 1, 0, 600, 'Rozumiesz mowę i pismo we wszystkich językach.');
utility('speak-with-animals', 1, 0, 100, 'Porozumiewasz się z bestiami.');
utility(
  'branding-smite',
  2,
  0,
  10,
  'Następne trafienie bronią zadaje dodatkowe 2d6 światłości i ujawnia cel.',
  { concentration: true, cost: 'bonus' },
);
utility('planar-ally', 6, 0, 0, 'Przywołaj istotę pod kontrolą MG. Uzgodnij warunki pomocy.');
utility(
  'wind-walk',
  6,
  30,
  4800,
  'Lot 300 stóp. W chmurze możesz wykonać sprint albo rozpocząć powrót.',
  { targeting: { baseTargets: 11 } },
);
utility('globe-of-invulnerability', 6, 0, 10, 'Bariera blokuje czary niższych kręgów z zewnątrz.', {
  concentration: true,
  targeting: area('circle', 10, true),
});
utility('wall-of-force', 5, 120, 100, 'Ściana 100 × 10 stóp blokuje ruch i ataki.', {
  concentration: true,
  targeting: area('line', 100, true, 'point'),
});
utility('giant-insect', 4, 0, 100, 'Wybierz gatunek i liczbę owadów obecnych w pobliżu.', {
  concentration: true,
});
utility(
  'conjure-elemental',
  5,
  0,
  600,
  'Żywiołak po zerwaniu koncentracji przechodzi pod kontrolę MG.',
  { concentration: true },
);
utility(
  'flaming-sphere',
  2,
  60,
  10,
  'Koniec tury w pobliżu lub staranowanie · ZR, połowa obrażeń.',
  { concentration: true, targeting: area('circle', 5, true, 'point') },
);
utility('knock', 2, 60, 100, 'Otwiera zamek lub wycisza magiczną blokadę na 10 minut.');
utility('passwall', 5, 30, 600, 'Tworzy przejście 5 × 20 stóp przez obiekty na mapie.', {
  targeting: area('line', 20, true, 'point'),
});
utility('plane-shift', 7, 5, 0, 'Wybierz plan oraz chętnych towarzyszy.', {
  targeting: { baseTargets: 9 },
});
utility('arcane-lock', 2, 5, 0, 'Zamyka obiekt. Twórca może go otworzyć.');
utility('mage-hand', 0, 30, 10, 'Otwiera lub zamyka niezablokowany obiekt z odległości 30 stóp.');
utility(
  'protection-from-evil-and-good',
  1,
  5,
  100,
  'Utrudnia ataki chronionych typów i blokuje strach oraz zauroczenie.',
  { concentration: true },
);
utility('awaken', 5, 5, 0, 'Przebudź bestię lub roślinę z INT do 3.', { condition: 'charmed' });
utility('locate-animals-or-plants', 2, 0, 0, 'Znajdź najbliższą bestię lub roślinę do 5 mil.');
utility('speak-with-plants', 3, 0, 100, 'Mowa roślin i zmiana terenu w promieniu 30 stóp.', {
  targeting: area('circle', 30, true),
});
utility(
  'tree-form',
  0,
  0,
  0,
  'Posadź wyposażony przedmiot. Akcja przy drzewie przywraca przedmiot.',
);

for (const id of ['detect-evil-and-good', 'detect-poison-and-disease', 'see-invisibility'])
  add(id, id === 'see-invisibility' ? 2 : 1, 0, id === 'see-invisibility' ? 600 : 100, {
    concentration: id !== 'see-invisibility',
    condition: 'itemEffect',
    effectTags: [id],
  });

add('dominate-monster', 8, 60, 600, {
  kind: 'save',
  condition: 'charmed',
  concentration: true,
  description: 'MG rozlicza polecenia i ponowne rzuty po obrażeniach.',
});
add('chain-lightning', 6, 150, 0, {
  ...damage(10, '8', 'lightning'),
  description: 'Wybierz główny cel. Przeskoki rozlicza MG.',
});
add('wind-wall', 3, 120, 10, {
  ...damage(3, '8', 'bludgeoning'),
  saveAbility: 'str',
  concentration: true,
  description: 'MG wyznacza przebieg ściany i blokowanie pocisków.',
});
add('stone-shape', 4, 0, 0, { description: 'MG zmienia kształt kamienia w zasięgu dotyku.' });
add('stoneskin', 4, 5, 600, {
  condition: 'itemEffect',
  effectTags: ['stoneskin'],
  concentration: true,
});
add('wall-of-stone', 5, 0, 100, {
  concentration: true,
  description: 'MG umieszcza ścianę na mapie.',
});
add('create-or-destroy-water', 1, 0, 0, { description: 'MG dodaje lub usuwa wodę.' });
add('control-water', 4, 0, 100, {
  concentration: true,
  description: 'MG ustala wpływ na obszar wody.',
});
