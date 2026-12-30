import { spell, type Spell } from './characters.js';
import { defaultTargeting, type SpellStep, type Targeting } from './combat.js';
import { spellLists } from './spell-lists.js';
import { setTerrain } from './spell-forge.js';

// Mechanical recipes use the same schema as edited spells. No dispatch by spell name at cast time.
export function battleSpells(step: (id: string, kind: SpellStep['kind']) => SpellStep) {
  const list: Spell[] = [];
  const dice = (count: number, sides: Spell['dice']['sides'], type: string, bonus = 0) => ({
    count,
    sides,
    type,
    bonus,
  });
  const burst = (
    shape: Targeting['shape'],
    sizeFeet: number,
    persistent = false,
  ): Partial<Targeting> => ({ kind: 'area', shape, sizeFeet, persistent });
  function add(
    id: string,
    rangeFeet: number,
    components: string,
    description: string,
    traits: Partial<Omit<Spell, 'targeting'>>,
    targeting: Partial<Targeting> = {},
    terrain?: 'rough' | 'fog',
  ) {
    const m = spellLists.find((v) => v.id === id)!;
    const school =
      m.school.split(' ').find((v) => v !== 'cantrip' && !v.includes('level')) ?? 'evocation';
    const sp = spell({
      id,
      name: m.name,
      level: m.level,
      school: school[0].toUpperCase() + school.slice(1),
      kind: 'save',
      components,
      description,
      range: rangeFeet === 5 ? 'Dotyk' : rangeFeet + ' stóp',
      ...traits,
      targeting: { ...defaultTargeting(), rangeFeet, ...targeting },
    });
    list.push(terrain ? setTerrain(sp, terrain) : sp);
  }
  const living = ['living-only'];
  const con = { saveAbility: 'con' as const, saveHalf: true };
  const timed = { durationRounds: 10, concentration: true };
  const grow = { mode: 'slot' as const, every: 1, dice: 1, bonus: 0, rounds: 0 };
  const clean = (id: string, condition: SpellStep['condition']): SpellStep => ({
    ...step(id, 'cleanse'),
    condition,
  });
  add(
    'acid-splash',
    60,
    'V, S',
    'Jeden lub dwa cele do 5 stóp od siebie.',
    { dice: dice(1, '6', 'acid'), scaleCantrip: true },
    { baseTargets: 2, clusterFeet: 5 },
  );
  add(
    'false-life',
    0,
    'V, S, M',
    'Tymczasowe PŻ nie sumują się. Zachowujesz większą pulę.',
    {
      kind: 'utility',
      durationRounds: 600,
      steps: [
        {
          ...step('fx1', 'temp'),
          rounds: 600,
          sides: '4',
          bonus: 4,
          scale: { ...grow, dice: 0, bonus: 5 },
        },
      ],
    },
    { kind: 'self' },
  );
  add(
    'thunderwave',
    0,
    'V, S',
    'Nieudana obrona odpycha o 10 stóp. Luźne przedmioty i hałas rozlicza MG.',
    {
      ...con,
      dice: dice(2, '8', 'thunder'),
      upcastDice: 1,
      steps: [{ ...step('fx1', 'move'), when: 'failed', distance: 10 }],
    },
    { ...burst('cube', 15), origin: 'caster', forward: true },
  );
  add(
    'entangle',
    90,
    'V, S',
    'Trudny teren. Spętany cel może zużyć akcję na test Siły.',
    { ...timed, condition: 'restrained', saveAbility: 'str', effectTags: ['roots'] },
    burst('cube', 20, true),
    'rough',
  );
  add(
    'color-spray',
    0,
    'V, S, M',
    'Oślepienie według puli PŻ. MG pomija istoty niewidzące.',
    {
      kind: 'pool',
      condition: 'blinded',
      durationRounds: 1,
      dice: dice(6, '10', 'Pula HP'),
      upcastDice: 2,
    },
    { ...burst('cone', 15), origin: 'caster' },
  );
  add(
    'blindness-deafness',
    30,
    'V',
    'Wybierz stan przy rzucaniu. Ponowna obrona na koniec tury.',
    {
      condition: 'blinded',
      alternativeCondition: 'deafened',
      saveAbility: 'con',
      repeatSave: true,
      durationRounds: 10,
    },
    { extraTargetsPerSlot: 1 },
  );
  add('lesser-restoration', 5, 'V, S', 'Usuń jeden wybrany stan. Choroby rozlicza MG.', {
    kind: 'utility',
    steps: [{ ...clean('fx1', 'poisoned'), choices: ['blinded', 'deafened', 'paralyzed'] }],
  });
  add(
    'prayer-of-healing',
    30,
    'V',
    'Modlitwa trwa 10 minut poza walką. MG odmierza czas.',
    {
      kind: 'healing',
      addAbility: true,
      dice: dice(2, '8', 'Leczenie'),
      upcastDice: 1,
      effectTags: [...living, 'outside-combat'],
    },
    { baseTargets: 6 },
  );
  add(
    'mass-healing-word',
    60,
    'V',
    'Do sześciu żywych celów.',
    {
      kind: 'healing',
      cost: 'bonus',
      addAbility: true,
      dice: dice(1, '4', 'Leczenie'),
      upcastDice: 1,
      effectTags: living,
    },
    { baseTargets: 6 },
  );
  add('heal', 60, 'V, S', 'Leczy i usuwa ślepotę oraz głuchotę. Choroby rozlicza MG.', {
    kind: 'healing',
    dice: dice(0, '6', 'Leczenie', 70),
    flatPerSlot: 10,
    effectTags: living,
    steps: [clean('fx1', 'blinded'), clean('fx2', 'deafened')],
  });
  add(
    'blight',
    30,
    'V, S',
    'Nie działa na konstrukty ani nieumarłych. MG rozlicza szczególne skutki dla roślin.',
    { ...con, dice: dice(8, '8', 'necrotic'), upcastDice: 1, effectTags: living },
  );
  add(
    'dominate-person',
    60,
    'V, S',
    'Zauroczenie humanoida. Polecenia i obronę po obrażeniach rozlicza MG.',
    { ...timed, condition: 'charmed', saveAbility: 'wis', effectTags: ['humanoid-only'] },
  );
  add(
    'flame-strike',
    60,
    'V, S, M',
    'Wspólna obrona dla ognia i światłości. Wyższy krąg wzmacnia ogień.',
    {
      dice: dice(4, '6', 'fire'),
      upcastDice: 1,
      saveHalf: true,
      steps: [{ ...step('fx1', 'damage'), count: 4, damage: 'radiant', when: 'combined' }],
    },
    { ...burst('circle', 10), heightFeet: 40 },
  );
  add(
    'circle-of-death',
    150,
    'V, S, M',
    'Sfera obrażeń nekrotycznych. Koszt perły sprawdza MG.',
    { ...con, dice: dice(8, '6', 'necrotic'), upcastDice: 2 },
    burst('circle', 60),
  );
  add(
    'disintegrate',
    60,
    'V, S, M',
    'Udana obrona neguje obrażenia. Przy 0 PŻ cel rozpada się w pył. Niszczy ścianę mocy lub niemagiczny obiekt do Large.',
    {
      effectTags: ['dust-zero', 'break-object', 'break-force'],
      dice: dice(10, '6', 'force', 40),
      upcastDice: 3,
    },
  );
  add(
    'finger-of-death',
    60,
    'V, S',
    'Zabity humanoid wstaje jako zombie na początku twojej następnej tury.',
    {
      ...con,
      effectTags: ['raise-zombie'],
      dice: dice(7, '8', 'necrotic', 30),
    },
  );
  add(
    'freezing-sphere',
    300,
    'V, S, M',
    'Wariant natychmiastowy. Zamarzanie wody rozlicza MG.',
    { ...con, dice: dice(10, '6', 'cold'), upcastDice: 1 },
    burst('circle', 60),
  );
  add(
    'sunburst',
    150,
    'V, S, M',
    'Obrażenia i ślepota z ponowną obroną. MG rozlicza rozproszenie ciemności i szczególne typy istot.',
    {
      ...con,
      dice: dice(12, '6', 'radiant'),
      steps: [
        {
          ...step('fx1', 'condition'),
          when: 'failed',
          condition: 'blinded',
          repeat: 'con',
          rounds: 10,
        },
      ],
    },
    burst('circle', 60),
  );
  add(
    'power-word-stun',
    60,
    'V',
    'Do 150 PŻ ogłuszenie bez początkowej obrony. Ponowna obrona KON na końcu tury.',
    {
      kind: 'utility',
      steps: [
        {
          ...step('fx1', 'condition'),
          condition: 'stunned',
          untilSaved: true,
          repeat: 'con',
          logic: {
            op: 'AND',
            not: false,
            groups: [
              {
                op: 'AND',
                not: false,
                terms: [{ subject: 'target', field: 'hpValue', value: 150, not: false }],
              },
            ],
          },
        },
      ],
    },
  );
  function pulses(
    count: number,
    sides: SpellStep['sides'],
    damage: string,
    save: SpellStep['save'],
    scale: boolean,
    when: 'start' | 'end' = 'start',
  ) {
    return (['enter', when] as const).map((trigger, i): SpellStep => ({
      ...step('fx' + (i + 1), 'damage'),
      when: trigger,
      count,
      sides,
      damage,
      save,
      half: true,
      scale: scale ? { ...grow } : undefined,
    }));
  }
  add(
    'moonbeam',
    120,
    'V, S, M',
    'Wejście i początek tury. Przesuń promień akcją do 60 stóp. Przemianę zmiennokształtnych prowadzi MG.',
    { ...timed, kind: 'utility', moveZoneFeet: 60, steps: pulses(2, '10', 'radiant', 'con', true) },
    { ...burst('circle', 5, true), heightFeet: 40 },
  );
  add(
    'blade-barrier',
    90,
    'V, S',
    'Ściana zadaje obrażenia przy wejściu i na początku tury. Osłonę rozlicza MG.',
    {
      ...timed,
      durationRounds: 100,
      kind: 'utility',
      steps: pulses(6, '10', 'slashing', 'dex', false),
      effectTags: ['difficult-terrain'],
    },
    { ...burst('line', 100, true), heightFeet: 20 },
  );
  add(
    'cloudkill',
    120,
    'V, S',
    'Chmura zadaje obrażenia na początku tury i przy wejściu. Wiatr i zagłębienia ocenia MG.',
    {
      ...timed,
      durationRounds: 100,
      kind: 'utility',
      steps: pulses(5, '8', 'poison', 'con', true),
      driftFeet: 10,
    },
    burst('circle', 20, true),
    'fog',
  );
  add(
    'incendiary-cloud',
    150,
    'V, S',
    'Obrona przy rzuceniu, wejściu i końcu tury. Wiatr ocenia MG.',
    {
      ...timed,
      dice: dice(10, '8', 'fire'),
      effectTags: ['ignites-zone'],
      saveHalf: true,
      steps: pulses(10, '8', 'fire', 'dex', false, 'end'),
      driftFeet: 10,
    },
    burst('circle', 20, true),
    'fog',
  );
  const benefit = (durationRounds: number, ...effectTags: string[]): Partial<Spell> => ({
    kind: 'utility',
    condition: 'itemEffect',
    durationRounds,
    effectTags,
  });
  add(
    'death-ward',
    5,
    'V, S',
    'Pierwszy spadek do zera zostawia 1 PŻ. Zamiast tego może zablokować bezpośrednią śmierć.',
    benefit(4800, 'ward-death'),
  );
  add('power-word-kill', 60, 'V', 'Śmierć przy maksymalnie 100 aktualnych PŻ.', {
    kind: 'utility',
    steps: [
      {
        ...step('fx1', 'kill'),
        logic: {
          op: 'AND',
          not: false,
          groups: [
            {
              op: 'AND',
              not: false,
              terms: [{ subject: 'target', field: 'hpValue', value: 100, not: false }],
            },
          ],
        },
      },
    ],
  });
  add('spare-the-dying', 5, 'V, S', 'Stabilizuje żywy cel przy 0 PŻ.', {
    kind: 'utility',
    effectTags: living,
    steps: [step('fx1', 'stabilize')],
  });
  add('greater-invisibility', 5, 'V, S', 'Niewidzialność nie ustaje po ataku.', {
    ...timed,
    kind: 'utility',
    condition: 'invisible',
  });
  add('darkvision', 5, 'V, S, M', 'Widzenie w ciemności do 60 stóp.', benefit(4800, 'vision-60'));
  add('shield-of-faith', 60, 'V, S, M', 'Premia +2 do KP.', {
    ...benefit(100, 'armor-2'),
    concentration: true,
    cost: 'bonus',
  });
  add('protection-from-energy', 5, 'V, S', 'Wybierz energię przy rzucaniu.', {
    ...benefit(600, 'energy-choice'),
    concentration: true,
  });
  add(
    'protection-from-poison',
    5,
    'V, S',
    'Usuwa zatrucie i chroni przed trucizną. MG ustala źródło trucizny.',
    { ...benefit(600, 'resist-poison', 'poison-guard'), steps: [clean('fx1', 'poisoned')] },
  );
  add(
    'water-breathing',
    30,
    'V, S, M',
    'Do dziesięciu istot oddycha pod wodą.',
    { ...benefit(14400, 'water'), ritual: true },
    { baseTargets: 10 },
  );
  add(
    'mind-blank',
    5,
    'V, S',
    'Niewrażliwość na obrażenia psychiczne i zauroczenie. Wróżenie rozlicza MG.',
    benefit(14400, 'mind-guard'),
  );
  add(
    'freedom-of-movement',
    5,
    'V, S, M',
    'Swoboda ruchu zgodnie z mechaniką ochrony przed więzami.',
    benefit(600, 'free-movement'),
  );
  add(
    'heroism',
    5,
    'V, S',
    'Niewrażliwość na strach. Tymczasowe PŻ na początku tury celu.',
    { ...benefit(10, 'spell-hero'), concentration: true },
    { extraTargetsPerSlot: 1 },
  );
  add(
    'hypnotic-pattern',
    120,
    'S, M',
    'Zauroczenie obezwładnia do obrażeń. Potrząśnięcie rozlicza MG.',
    {
      ...timed,
      condition: 'charmed',
      effectTags: ['disable-charm', 'break-damage'],
      saveAbility: 'wis',
    },
    burst('cube', 30),
  );
  add(
    'hideous-laughter',
    30,
    'V, S, M',
    'Powalenie i obezwładnienie. Od INT 5. Po obrażeniach dodatkowa obrona z ułatwieniem.',
    {
      ...timed,
      condition: 'incapacitated',
      effectTags: ['int-min-5', 'hurt-adv', 'release-save'],
      saveAbility: 'wis',
      repeatSave: true,
      steps: [{ ...step('fx1', 'condition'), when: 'failed', condition: 'prone' }],
    },
  );
  add(
    'wind-wall',
    120,
    'V, S, M',
    'Obrażenia przy rzuceniu. Zatrzymuje zwykłe pociski. Gazy i nietypowe pociski ocenia MG.',
    {
      ...timed,
      effectTags: ['block-missiles'],
      dice: dice(3, '8', 'bludgeoning'),
      saveAbility: 'str',
      saveHalf: true,
    },
    { ...burst('line', 50, true), heightFeet: 15 },
  );
  add(
    'grease',
    60,
    'V, S, M',
    'Trudny teren. Obrona przed powaleniem przy rzuceniu, wejściu i na koniec tury.',
    {
      condition: 'prone',
      durationRounds: 10,
      effectTags: ['terrain-rough', 'difficult-terrain'],
      steps: (['enter', 'end'] as const).map((when, i) => ({
        ...step('fx' + (i + 1), 'condition'),
        when,
        condition: 'prone',
        save: 'dex',
      })),
    },
    burst('cube', 10, true),
  );
  const focused = (...tags: string[]) => ({ ...benefit(10, ...tags), concentration: true });
  add(
    'bane',
    30,
    'V, S, M',
    'Po nieudanej obronie CHA odejmij 1k4 od ataków i obron.',
    { ...focused('bane-roll'), kind: 'save', saveAbility: 'cha' },
    { baseTargets: 3, extraTargetsPerSlot: 1 },
  );
  add(
    'guidance',
    5,
    'V, S',
    'Automatyczne +1k4 do następnego testu cechy.',
    focused('boost-check'),
  );
  add('resistance', 5, 'V, S, M', 'Automatyczne +1k4 do następnej obrony.', focused('boost-save'));
  add(
    'vicious-mockery',
    60,
    'V',
    'Obrażenia psychiczne i utrudnienie najbliższego ataku. MG ocenia słyszalność.',
    {
      saveAbility: 'wis',
      dice: dice(1, '4', 'psychic'),
      scaleCantrip: true,
      condition: 'itemEffect',
      durationRounds: 1,
      effectTags: ['next-miss'],
    },
  );
  add('blur', 0, 'V', 'Utrudnienie ataków przeciwko rzucającemu.', focused('blurred'), {
    kind: 'self',
  });
  add(
    'faerie-fire',
    60,
    'V',
    'Po nieudanej obronie cel świeci i daje ułatwienie atakom.',
    { ...focused('outlined', 'lamp-0-10'), kind: 'save' },
    burst('cube', 20),
  );
  add('longstrider', 5, 'V, S, M', '+10 stóp szybkości na godzinę.', benefit(600, 'pace-10'), {
    extraTargetsPerSlot: 1,
  });
  add(
    'daylight',
    60,
    'V, S',
    'Światło na wskazanym nośniku. MG rozstrzyga rozpraszanie ciemności.',
    benefit(600, 'lamp-60-60'),
  );
  add(
    'continual-flame',
    5,
    'V, S, M',
    'Światło na nośniku do usunięcia. MG rozlicza rubin.',
    benefit(0, 'lamp-20-20'),
  );
  add(
    'darkness',
    60,
    'V, M',
    'Stacjonarna strefa zasłaniająca widok. MG rozlicza interakcje ze światłem.',
    { kind: 'utility', durationRounds: 100, concentration: true, effectTags: ['blocks-sight'] },
    burst('circle', 15, true),
  );
  add(
    'silence',
    120,
    'V, S',
    'Blokuje werbalne składniki i chroni przed gromem wewnątrz strefy.',
    {
      kind: 'utility',
      ritual: true,
      durationRounds: 100,
      concentration: true,
      effectTags: ['silence-zone'],
    },
    burst('circle', 20, true),
  );
  add(
    'divine-favor',
    0,
    'V, S',
    'Trafienia bronią zadają dodatkowe 1k4 światłości.',
    { ...focused('onhit-bearer-1-4-radiant'), cost: 'bonus' },
    { kind: 'self' },
  );
  add(
    'hunter-s-mark',
    90,
    'V',
    'Trafienia bronią rzucającego zadają oznaczonemu celowi dodatkowe 1k6. Przenoszenie i tropienie rozlicza MG.',
    { ...focused('onhit-marked-1-6-weapon'), durationRounds: 600, cost: 'bonus' },
  );
  add(
    'foresight',
    5,
    'V, S, M',
    'Poza walką. Ułatwienie ataków, testów i obron, utrudnienie ataków przeciwko celowi. MG rozlicza zaskoczenie.',
    benefit(4800, 'roll-edge', 'incoming-dis', 'outside-combat'),
  );
  return list;
}
