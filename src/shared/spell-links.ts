import { battleSpells } from './battle-spells.js';
import { mechanicalPower, powerIds } from './spell-powers.js';
import { itemSpells } from './item-spells.js';
import { type Spell, spellLibrary } from './characters.js';
import { type SpellStep, stepsSchema } from './combat.js';
import { damageKey } from './progression-schema.js';
import { newSpell, setTerrain } from './spell-forge.js';
export const triggers = {
  combined: 'Wspólne obrażenia i obrona',
  applied: 'Po rozliczeniu',
  hit: 'Po trafieniu',
  failed: 'Nieudana obrona',
  passed: 'Udana obrona',
  start: 'Początek tury',
  end: 'Koniec tury',
  enter: 'Wejście do strefy',
  after: 'Po ustaniu stanu',
};
export const relations = {
  all: 'Dowolna istota',
  enemy: 'Przeciwnik',
  ally: 'Sojusznik lub ja',
  self: 'Tylko ja',
};
export const effects = {
  damage: 'Obrażenia',
  heal: 'Leczenie',
  condition: 'Stan',
  temp: 'Tymczasowe PŻ',
  cleanse: 'Usuń stan',
  move: 'Przesunięcie',
  kill: 'Natychmiastowa śmierć',
  stabilize: 'Stabilizacja',
};
export function newStep(id: string, kind: SpellStep['kind']): SpellStep {
  return {
    id,
    parent: 'cast',
    when: 'applied',
    kind,
    relation: 'all',
    count: 1,
    sides: '6',
    bonus: 0,
    damage: 'fire',
    condition: 'prone',
    ...(kind === 'move' ? { distance: 10 } : {}),
    rounds: kind === 'temp' ? 10 : 1,
    save: 'none',
    half: false,
  };
}
export const timed = (x: SpellStep) => ['start', 'end', 'enter'].includes(x.when);
export function linkProblem(s: Spell) {
  const steps = s.steps ?? [];
  if (s.dice.bonus + (s.level ? (9 - s.level) * (s.flatPerSlot ?? 0) : 0) > 100)
    return 'Łączna premia na 9. kręgu przekracza 100.';
  if (steps.some((r) => r.kind === 'move' && (!r.distance || r.distance % 5)))
    return 'Przesunięcie wymaga wielokrotności 5 stóp.';
  if (
    steps.some(
      (r) =>
        r.when === 'combined' &&
        (r.kind !== 'damage' ||
          !['attack', 'save'].includes(s.kind) ||
          r.logic ||
          r.save !== 'none' ||
          r.relation !== 'all'),
    )
  )
    return 'Wspólne obrażenia wymagają ataku lub obrony, bez dodatkowych filtrów i rzutów.';
  if (
    steps.some((r) =>
      r.logic?.groups.some((g) => g.terms.some((t) => t.field === 'tag' && !t.value.trim())),
    )
  )
    return 'Wpisz tag postaci w warunku.';
  if (!stepsSchema.safeParse(steps).success)
    return 'Połącz efekt z wcześniejszym stanem. Pętle są niedozwolone.';
  if (s.kind === 'attack' && s.targeting.kind === 'area')
    return 'Wybierz obronę lub kontrolę dla strefy.';
  if (steps.some(timed) && s.targeting.kind === 'area' && !s.targeting.persistent)
    return 'Zaznacz stałą strefę w bloczku celu.';
  if (!s.condition && steps.some((r) => r.parent === 'state')) return 'Brakuje stanu głównego.';
  if (steps.some((r) => r.when === 'hit') && s.kind !== 'attack')
    return 'Trafienie wymaga ataku zaklęciem.';
  if (steps.some((r) => ['failed', 'passed'].includes(r.when)) && s.kind !== 'save')
    return 'Dodaj rzut obronny do głównego efektu.';
  if (steps.some((r) => r.when === 'enter') && s.targeting.kind !== 'area')
    return 'Wejście wymaga obszaru.';
  if (steps.some(timed) && ((!s.concentration && s.targeting.kind !== 'area') || !s.durationRounds))
    return 'Ustaw czas trwania. Poza obszarem potrzebna jest też koncentracja.';
  return '';
}
const slotDie = { mode: 'slot' as const, every: 1, dice: 1, bonus: 0, rounds: 0 };
export const recipes = [...spellLibrary, ...itemSpells]
  .filter((x) =>
    [
      ...powerIds,
      'enlarge-reduce',
      'hex',
      'thorn-whip',
      'fire-bolt',
      'ray-of-frost',
      'healing-word',
      'cure-wounds',
      'burning-hands',
      'fireball',
      'sleep',
      'hold-person',
      'fog-cloud',
      'invisibility',
      'charm-person',
      'haste',
      'bless',
      'spike-growth',
      'eldritch-blast',
      'scorching-ray',
      'shatter',
      'lightning-bolt',
      'sacred-flame',
      'poison-spray',
      'inflict-wounds',
      'guiding-bolt',
      'chill-touch',
      'shocking-grasp',
      'produce-flame',
      'fly',
      'mage-armor',
      'mass-cure-wounds',
      'hold-monster',
      'web',
      'cone-of-cold',
      'wall-of-thorns',
      'jump',
      'fear',
      'barkskin',
      'light',
      'pass-without-trace',
      'stoneskin',
      'dominate-beast',
      'dominate-monster',
      'detect-thoughts',
      'levitate',
      'suggestion',
      'command',
      'ice-storm',
      'insect-plague',
    ].includes(x.id),
  )
  .concat(battleSpells(newStep));
export function decompose(key: string, id: string): Spell {
  if (key === 'wall')
    return {
      ...newSpell(id),
      level: 4,
      upcastDice: 1,
      name: 'Ściana płomieni',
      kind: 'save',
      description:
        'Linia ognia. Obrona ZR przy rzuceniu, połowa przy sukcesie. Obrażenia przy wejściu i na końcu tury w linii.',
      dice: { count: 5, sides: '8', type: 'fire', bonus: 0 },
      saveHalf: true,
      concentration: true,
      durationRounds: 10,
      targeting: {
        ...newSpell(id).targeting,
        kind: 'area',
        shape: 'line',
        sizeFeet: 60,
        widthFeet: 5,
        rangeFeet: 120,
        persistent: true,
      },
      steps: [
        { ...newStep('fx1', 'damage'), count: 5, sides: '8', scale: { ...slotDie }, when: 'enter' },
        { ...newStep('fx2', 'damage'), count: 5, sides: '8', scale: { ...slotDie }, when: 'end' },
      ],
    };
  const base = recipes.find((x) => x.id === key);
  if (!base) throw Error('Nieznany wzorzec');
  const s = structuredClone(base);
  s.id = id;
  delete s.canonicalId;
  if (s.dice.count && (s.kind === 'attack' || s.kind === 'save'))
    s.dice.type = damageKey(s.dice.type) || 'fire';
  if (key === 'eldritch-blast') s.effectTags.push('blast-invocations');
  if (key === 'inflict-wounds') s.effectTags.push('melee-spell-attack');
  if (key === 'shocking-grasp') s.effectTags.push('metal-advantage');
  if (key === 'sacred-flame') s.effectTags.push('ignore-save-cover');
  if (key === 'guiding-bolt')
    s.steps = [{ ...newStep('fx1', 'condition'), when: 'hit', condition: 'guided' }];
  if (key === 'thorn-whip')
    s.steps = [
      {
        ...newStep('fx1', 'move'),
        when: 'hit',
        distance: -10,
        optionalMove: true,
        onlyLargeOrSmaller: true,
      },
    ];
  if (key === 'spike-growth') return setTerrain(s, 'rough');
  if (itemSpells.includes(base)) {
    s.components = [
      'hold-monster',
      'web',
      'ice-storm',
      'insect-plague',
      'wall-of-thorns',
      'cone-of-cold',
    ].includes(key)
      ? 'V, S, M'
      : 'V, S';
    if (
      [
        'jump',
        'light',
        'pass-without-trace',
        'stoneskin',
        'detect-thoughts',
        'levitate',
        'suggestion',
      ].includes(key)
    )
      s.components = 'V, S, M';
    if (key === 'light' || key === 'suggestion') s.components = 'V, M';
    if (key === 'command') {
      s.components = 'V';
      s.targeting.extraTargetsPerSlot = 1;
    }
    if (key === 'fear') s.components = 'V, S, M';
    if (s.description === 'Efekt z przedmiotu')
      s.description = 'Wariant z katalogu mocy · ' + s.name;
  }
  if (powerIds.includes(key)) {
    if (!s.effectTags.includes('power-' + key)) s.effectTags.push('power-' + key);
    s.components = ['branding-smite', 'knock'].includes(key)
      ? 'V'
      : [
            'detect-evil-and-good',
            'disguise-self',
            'giant-insect',
            'mage-hand',
            'planar-ally',
            'speak-with-animals',
            'speak-with-plants',
          ].includes(key)
        ? 'V, S'
        : 'V, S, M';
    s.ritual = [
      'comprehend-languages',
      'speak-with-animals',
      'detect-poison-and-disease',
      'locate-animals-or-plants',
    ].includes(key);
  }
  if (key === 'web') {
    s.targeting.heightFeet = 20;
    return setTerrain(s, 'rough');
  }
  if (key === 'ice-storm') {
    s.steps = [{ ...newStep('fx1', 'damage'), when: 'combined', count: 4, damage: 'cold' }];
    s.description =
      'Obuchowe i zimno ze wspólną obroną. Trudny teren do końca następnej tury rzucającego.';
    s.targeting.persistent = true;
  }
  if (key === 'wall-of-thorns')
    s.description =
      'Przy rzuceniu obrażenia kłute, przy wejściu i na końcu tury cięte. Blokuje widok i kosztuje 4 stopy za stopę ruchu.';
  if (key === 'insect-plague') {
    s.upcastDice = 1;
    s.steps = (['enter', 'end'] as const).map((when, i) => ({
      ...newStep('fx' + (i + 1), 'damage'),
      when,
      damage: 'piercing',
      save: s.saveAbility,
      half: true,
      count: s.dice.count,
      sides: s.dice.sides,
      scale: { ...slotDie },
    }));
    return setTerrain(s, 'rough');
  }
  if (key === 'fog-cloud')
    return setTerrain(
      { ...s, description: 'Mgła zasłania linię widzenia do końca koncentracji.' },
      'fog',
    );
  if (key === 'ray-of-frost') {
    s.steps = [{ ...newStep('fx1', 'condition'), when: 'hit', condition: 'slowed' }];
    s.description = 'Trafienie ogranicza ruch na jedną rundę.';
  }
  return s;
}

export function withPower(sp: Spell, key: string): Spell {
  const old = mechanicalPower(sp);
  const tags = sp.effectTags.filter((t) => !old || (t !== old && t !== 'power-' + old));
  if (!key)
    return {
      ...sp,
      canonicalId: undefined,
      effectTags: tags,
      condition: sp.condition === 'itemEffect' ? null : sp.condition,
    };
  if (!powerIds.includes(key)) throw Error('Nieznana moc');
  const p = decompose(key, sp.id);
  return {
    ...sp,
    canonicalId: undefined,
    kind: p.kind,
    condition: p.condition,
    cost: p.cost,
    targeting: p.targeting,
    concentration: p.concentration,
    durationRounds: p.durationRounds,
    effectTags: [
      ...new Set([
        ...tags.filter((t) => !t.startsWith('terrain-') && !t.startsWith('slip-')),
        ...p.effectTags,
      ]),
    ],
    separateAttacks: false,
  };
}
