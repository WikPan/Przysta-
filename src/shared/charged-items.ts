import { newPower, writePowers, type PowerDraft } from './forge-powers.js';
import { inventoryItemSchema, featureSchema, type InventoryItem } from './character-extras.js';
import { weaponSchema } from './characters.js';
import type { CatalogItem } from './item-catalog.js';
import { powerList } from './magic-items.js';

const p = (key: string, cost = 1, options: Partial<PowerDraft> = {}): PowerDraft => ({
  ...newPower(key),
  cost,
  ...options,
});
type Options = {
  slot?: InventoryItem['slot'];
  tier?: InventoryItem['tier'];
  attune?: boolean;
  weapon?: string;
  bonus?: number;
  dc?: number;
  destroy?: boolean;
  empty?: PowerDraft['empty'];
  surge?: string;
  risk?: number;
  resist?: 'fire' | 'cold';
  note?: string;
  separate?: boolean;
  burst?: boolean;
  absorb?: boolean;
  magicResistance?: boolean;
};
export function chargedItems(bases: CatalogItem[]) {
  const out: CatalogItem[] = [];
  const full = 'bard cleric druid sorcerer warlock wizard',
    arcane = 'sorcerer warlock wizard';
  const attune: Record<string, string> = {
    'Staff of Power': arcane,
    'Staff of the Magi': arcane,
    'Staff of Fire': 'druid ' + arcane,
    'Staff of Frost': 'druid ' + arcane,
    'Staff of the Woodlands': 'druid',
    'Staff of Charming': full,
    'Staff of Swarming Insects': full,
    'Staff of Healing': 'bard cleric druid',
    'Necklace of Prayer Beads': 'cleric druid paladin',
  };
  function add(
    name: string,
    max: number,
    recovery: string,
    powers: PowerDraft[],
    opts: Options = {},
  ) {
    const id = name.toLowerCase().replaceAll(' ', '-');
    const base = bases.find((e) => e.item.id === opts.weapon);
    const bonus = opts.bonus ?? 0;
    const weapon =
      base?.weapon &&
      weaponSchema.parse({
        ...base.weapon,
        id,
        name,
        magical: true,
        attackBonus: bonus,
        damage: { ...base.weapon.damage, bonus },
      });
    const bonuses = (
      id === 'staff-of-power'
        ? ['spellAttack', 'ac', 'saves']
        : ['staff-of-the-magi', 'staff-of-the-woodlands'].includes(id)
          ? ['spellAttack']
          : []
    ).map((target) => ({
      target,
      id: 'gear-' + target,
      label: target,
      value: 2,
      enabled: true,
      note: '',
    }));
    const features = [];
    if (opts.burst)
      features.push(
        featureSchema.parse({
          name: 'Eksplozja',
          id: 'burst',
          description: 'Rozbij przedmiot',
          enabled: true,
          source: 'item',
          burst: { radius: 30, dc: 17, escape: 50, multiplier: 2, type: 'force' },
        }),
      );
    if (opts.absorb)
      features.push(
        featureSchema.parse({
          name: 'Absorpcja',
          id: 'absorb',
          description: 'Pochłoń czar',
          enabled: true,
          source: 'item',
          absorption: { rate: 1, overflow: 'burst' },
        }),
      );
    if (opts.resist)
      features.push(
        featureSchema.parse({
          name: 'Odporność',
          id: 'resist-' + opts.resist,
          enabled: true,
          source: 'item',
          description: 'Odporność',
          damageResistances: [opts.resist],
        }),
      );
    if (opts.magicResistance)
      features.push(
        featureSchema.parse({
          name: 'Ochrona przed magią',
          id: 'magic-resistance',
          enabled: true,
          source: 'item',
          description: 'Przewaga na magię',
          magicResistance: true,
        }),
      );
    for (const power of powers)
      if (!powerList.some((s) => s.id === power.key)) throw Error('Nieznana moc ' + power.key);
    const profiles = powers.map((power, i) => ({
      ...power,
      shared: power.shared || (!opts.separate && i > 0),
      max,
      restore: max,
      event: recovery === 'none' ? ('none' as const) : ('dawn' as const),
      recovery: recovery === 'none' ? '' : recovery,
      destroy: !!opts.destroy,
      empty: opts.empty,
      surge: opts.surge,
      risk: opts.risk,
      ...(opts.dc ? { dc: opts.dc, mode: 'fixed' as const } : {}),
    }));
    const item = inventoryItemSchema.parse({
      ...base?.item,
      id,
      name,
      magicItemId: id,
      location: 'backpack',
      category: weapon ? 'weapon' : 'magic',
      slot: opts.slot ?? (weapon || name.startsWith('Wand') ? 'main-hand' : 'other'),
      tier: opts.tier ?? 'rare',
      requiresAttunement: opts.attune ?? true,
      quantity: 1,
      features,
      bonuses,
      attuneClasses: attune[name]?.split(' '),
      tags: [
        'srd-2014',
        'magic',
        ...([
          'Wand of Binding',
          'Wand of Web',
          'Wand of Paralysis',
          'Wand of Polymorph',
          'Pearl of Power',
        ].includes(name)
          ? ['spellcaster-attunement']
          : []),
      ],
      description: opts.note ?? 'Moce i pule ładunków w Kuźni.',
      ...writePowers(profiles),
    });
    out.push({ item, weapon });
  }
  const head = { slot: 'head', tier: 'uncommon' } as const,
    neck = { slot: 'neck' } as const,
    ring = { slot: 'ring-left' } as const;
  add('Circlet of Blasting', 1, '', [p('scorching-ray', 1, { attack: 5, mode: 'fixed' })], {
    ...head,
    attune: false,
  });
  add('Eyes of Charming', 3, '', [p('charm-person', 1, { target: 'humanoid', rangeFeet: 30 })], {
    ...head,
    dc: 13,
    note: 'Wymaga wzajemnej widoczności.',
  });
  add('Hat of Disguise', 1, 'none', [p('disguise-self', 0)], head);
  add('Helm of Comprehending Languages', 1, 'none', [p('comprehend-languages', 0)], {
    ...head,
    attune: false,
  });
  add(
    'Helm of Telepathy',
    1,
    '',
    [p('detect-thoughts', 0), p('suggestion', 1, { requiresFocus: 'detect-thoughts' })],
    {
      ...head,
      dc: 13,
      note: 'Sugestię zastosuj wobec istoty, której myśli czytasz. Wiadomości rozlicza MG.',
    },
  );
  add('Medallion of Thoughts', 3, '1d3', [p('detect-thoughts')], {
    ...neck,
    tier: 'uncommon',
    dc: 13,
  });
  add('Mace of Terror', 3, '1d3', [p('wave-of-terror')], {
    weapon: 'mace',
    dc: 15,
    note: 'Wybierz cele w promieniu 30 stóp. MG nadzoruje ucieczkę.',
  });
  add('Necklace of Fireballs', 6, 'none', [p('fireball', 1, { upcast: true, rangeFeet: 60 })], {
    ...neck,
    dc: 15,
    attune: false,
    empty: 'consume',
    note: 'Przykład z 6 koralami. Ustaw liczbę według wyniku 1d6+3. Każdy dodatkowy koral zwiększa krąg o 1.',
  });
  add(
    'Necklace of Prayer Beads',
    1,
    '',
    [
      p('bless'),
      p('cure-wounds', 1, { castLevel: 2 }),
      p('lesser-restoration', 1, { shared: true, parent: 1 }),
      p('greater-restoration'),
      p('branding-smite'),
      p('planar-ally'),
      p('wind-walk'),
    ].map((v) => ({ ...v, action: 'bonus' })),
    {
      ...neck,
      separate: true,
      note: 'Przykład z sześcioma koralami. Leczenie i przywrócenie korzystają z jednego korala.',
    },
  );
  add('Pearl of Power', 1, '', [p('restore-slot', 1, { maxLevel: 3 })], { tier: 'uncommon' });
  add('Pipes of Haunting', 3, '1d3', [p('wave-of-terror', 1, { tool: 'Instrumenty dęte' })], {
    tier: 'uncommon',
    dc: 15,
    attune: false,
    note: 'Wymagana biegłość w instrumentach dętych. MG sprawdza słuch i odporność na 24 h.',
  });
  add(
    'Ring of Animal Influence',
    3,
    '1d3',
    [
      p('animal-friendship', 1, { target: 'simple-beast' }),
      p('fear', 1, { target: 'simple-beast' }),
      p('speak-with-animals'),
    ],
    { ...ring, dc: 13, attune: false },
  );
  add('Ring of Jumping', 1, 'none', [p('jump', 0, { target: 'self', action: 'bonus' })], {
    ...ring,
    tier: 'uncommon',
  });
  add('Ring of Telekinesis', 1, 'none', [p('telekinesis', 0, { target: 'object' })], {
    ...ring,
    tier: 'very rare',
    note: 'Wyłącznie przedmioty nienoszone.',
  });
  add('Rod of Rulership', 1, '', [p('rulership')], { dc: 15, slot: 'main-hand' });
  add(
    'Spell Scroll',
    1,
    'none',
    [p('fireball', 1, { scroll: true, mode: 'fixed', dc: 15, attack: 7 })],
    {
      attune: false,
      tier: 'uncommon',
      note: 'Przykładowy zwój Fireball. Wybierz zaklęcie w bloczku mocy.',
    },
  );
  const staff = { weapon: 'quarterstaff', destroy: true },
    high = { ...staff, tier: 'very rare' } as const;
  add(
    'Staff of Charming',
    10,
    '1d8+2',
    [p('charm-person', 1, { target: 'humanoid' }), p('command'), p('comprehend-languages')],
    {
      ...staff,
      destroy: false,
      empty: 'mundane',
      note: 'MG rozlicza odbicie i zmianę wyniku obrony przed zauroczeniem.',
    },
  );
  add('Staff of Fire', 10, '1d6+4', [p('burning-hands'), p('fireball', 3), p('wall-of-fire', 4)], {
    ...high,
    resist: 'fire',
  });
  add(
    'Staff of Frost',
    10,
    '1d6+4',
    [p('cone-of-cold', 5), p('fog-cloud'), p('ice-storm', 4), p('wall-of-ice', 4)],
    { ...high, resist: 'cold' },
  );
  add(
    'Staff of Healing',
    10,
    '1d6+4',
    [
      p('cure-wounds', 1, { upcast: true, maxLevel: 4 }),
      p('lesser-restoration', 2),
      p('mass-cure-wounds', 5),
    ],
    staff,
  );
  add(
    'Staff of Power',
    20,
    '2d8+4',
    [
      p('cone-of-cold', 5),
      p('fireball', 5, { castLevel: 5 }),
      p('globe-of-invulnerability', 6),
      p('hold-monster', 5),
      p('levitate', 2),
      p('lightning-bolt', 5, { castLevel: 5 }),
      p('magic-missile'),
      p('ray-of-enfeeblement'),
      p('wall-of-force', 5),
    ],
    {
      ...high,
      bonus: 2,
      destroy: false,
      empty: 'lose',
      burst: true,
      surge: '1d8+2',
      note: 'Rozbicie uwalnia energię ładunków. MG rozlicza wzmocnienie ciosu.',
    },
  );
  add(
    'Staff of Swarming Insects',
    10,
    '1d6+4',
    [p('giant-insect', 4), p('insect-plague', 5), p('insect-cloud')],
    staff,
  );
  add(
    'Staff of the Magi',
    50,
    '4d6+2',
    [
      p('conjure-elemental', 7),
      p('dispel-magic', 3),
      p('fireball', 7, { castLevel: 7 }),
      p('flaming-sphere', 2),
      p('ice-storm', 4),
      p('invisibility', 2),
      p('knock', 2),
      p('lightning-bolt', 7, { castLevel: 7 }),
      p('passwall', 5),
      p('plane-shift', 7),
      p('telekinesis', 5),
      p('wall-of-fire', 4),
      p('web', 2),
      ...[
        'arcane-lock',
        'detect-magic',
        'enlarge-reduce',
        'light',
        'mage-hand',
        'protection-from-evil-and-good',
      ].map((k) => p(k, 0)),
    ],
    {
      weapon: 'quarterstaff',
      tier: 'legendary',
      bonus: 2,
      burst: true,
      absorb: true,
      surge: '1d12+1',
      magicResistance: true,
      note: 'Absorpcja czaru za reakcję. Przekroczenie pojemności wywołuje eksplozję.',
    },
  );
  add(
    'Staff of the Woodlands',
    10,
    '1d6+4',
    [
      p('animal-friendship', 1, { target: 'simple-beast' }),
      p('awaken', 5),
      p('barkskin', 2),
      p('locate-animals-or-plants', 2),
      p('speak-with-animals'),
      p('speak-with-plants', 3),
      p('wall-of-thorns', 6),
      p('pass-without-trace', 0),
      p('tree-form'),
    ],
    { weapon: 'quarterstaff', bonus: 2, empty: 'mundane' },
  );
  add('Staff of Thunder and Lightning', 1, '', [p('lightning-strike'), p('thunderclap-staff')], {
    ...high,
    destroy: false,
    dc: 17,
    bonus: 2,
    separate: true,
    note: 'Dwa osobne wyładowania. MG rozlicza zdolność łączoną i efekty na trafieniu.',
  });
  add('Trident of Fish Command', 3, '1d3', [p('dominate-beast', 1, { target: 'aquatic' })], {
    weapon: 'trident',
    tier: 'uncommon',
    dc: 15,
    note: 'Cel musi być bestią z wrodzoną prędkością pływania.',
  });
  const wand = { destroy: true, dc: 15 };
  add(
    'Wand of Binding',
    7,
    '1d6+1',
    [p('hold-monster', 5), p('hold-person', 2, { target: 'humanoid' })],
    { ...wand, dc: 17, note: 'MG rozlicza reakcję dającą przewagę przy uwalnianiu.' },
  );
  add('Wand of Fear', 7, '1d6+1', [p('command'), p('cone-of-fear', 2)], {
    ...wand,
    note: 'Rozkaz ucieczki albo padnięcia na ziemię.',
  });
  add('Wand of Paralysis', 7, '1d6+1', [p('paralysis-ray')], wand);
  add('Wand of Polymorph', 7, '1d6+1', [p('polymorph')], { ...wand, tier: 'very rare' });
  add('Wand of Web', 7, '1d6+1', [p('web')], { ...wand, tier: 'uncommon' });
  add('Wind Fan', 1, '', [p('gust-of-wind')], {
    attune: false,
    tier: 'uncommon',
    dc: 13,
    risk: 20,
    note: 'Po pierwszym użyciu przed świtem ryzyko rośnie o 20 punktów procentowych co użycie.',
  });
  return out;
}
