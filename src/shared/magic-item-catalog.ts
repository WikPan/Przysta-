import { damageNames } from './progression-schema.js';
import { inventoryItemSchema, featureSchema, type InventoryItem } from './character-extras.js';
const magic = (id: string, name: string, extra: Partial<InventoryItem>) =>
  inventoryItemSchema.parse({
    id,
    magicItemId: id,
    name,
    quantity: 1,
    category: 'magic',
    location: 'backpack',
    weight: 1,
    tags: ['magic', 'srd-2014'],
    description: 'Cena i dostępność ustalane przez DM-a.',
    ...extra,
  });
const protection = (id: string) => [
  { id: `${id}-ac`, label: 'Ochrona · KP', target: 'ac', value: 1, enabled: true, note: '' },
  { id: `${id}-save`, label: 'Ochrona · save', target: 'saves', value: 1, enabled: true, note: '' },
];
const wand = (id: string, name: string, spell: string, extra: Partial<InventoryItem> = {}) =>
  magic(id, name, {
    requiresAttunement: true,
    slot: 'main-hand',
    grantedSpell: spell,
    spellDC: 15,
    charges: { max: 7, remaining: 7, recharge: 'dawn', recovery: '1d6+1', destroyOnEmpty: true },
    chargeCasting: { baseCost: 1, upcast: true },
    description:
      '1 ładunek: czar 3. kręgu, dodatkowy ładunek za każdy wyższy krąg. O świcie 1d6+1 ładunków; ostatni ładunek grozi zniszczeniem na 1 na d20. Wymaga dostrojenia przez czarującego.',
    ...extra,
  });
export const magicItemCatalog: InventoryItem[] = [
  wand('wand-magic-missiles', 'Wand of Magic Missiles', 'magic-missile', {
    requiresAttunement: false,
    tags: ['magic', 'srd-2014', 'wand', 'force'],
    description:
      '1 ładunek: Magic Missile na 1. kręgu; każdy dodatkowy ładunek zwiększa krąg o 1. Siedem ładunków, o świcie odzyskuje 1d6+1. Zużycie ostatniego: ryzyko zniszczenia na 1 na d20. Bez dostrojenia.',
  }),
  ...([1, 2, 3] as const).map((bonus) =>
    magic(`shield-plus-${bonus}`, `Tarcza +${bonus}`, {
      category: 'armor',
      slot: 'off-hand',
      weight: 6,
      bonuses: [
        {
          id: `shield-plus-${bonus}-ac`,
          label: `Tarcza +${bonus}`,
          target: 'ac',
          value: 2 + bonus,
          enabled: true,
          note: '',
        },
      ],
      description: `Tarcza: +2 KP oraz magiczny bonus +${bonus} po wyposażeniu. Nie wymaga dostrojenia.`,
      tags: ['magic', 'srd-2014', 'shield'],
    }),
  ),
  wand('wand-fireballs', 'Wand of Fireballs', 'fireball', {
    tags: ['magic', 'srd-2014', 'wand', 'fire', 'spellcaster-attunement'],
  }),
  wand('wand-lightning-bolts', 'Wand of Lightning Bolts', 'lightning-bolt', {
    tags: ['magic', 'srd-2014', 'wand', 'lightning', 'spellcaster-attunement'],
  }),
  magic('wand-magic-detection', 'Wand of Magic Detection', {
    slot: 'main-hand',
    grantedSpell: 'detect-magic',
    charges: { max: 3, remaining: 3, recharge: 'dawn', recovery: '1d3', destroyOnEmpty: false },
    chargeCasting: { baseCost: 1, upcast: false },
    description:
      '1 ładunek: Detect Magic. O świcie odzyskuje 1d3 ładunków. Nie wymaga dostrojenia.',
    tags: ['magic', 'srd-2014', 'wand', 'detection'],
  }),
  magic('ring-spell-storing', 'Ring of Spell Storing', {
    requiresAttunement: true,
    slot: 'ring-left',
    spellStoring: { capacity: 5, spells: [] },
    description:
      'Przechowuje łącznie 5 kręgów czarów 1.–5. kręgu. Załadowanie zużywa slot i składniki rzucającego. Użycie zachowuje jego DC, bonus ataku i moc czaru; koncentrację utrzymuje użytkownik pierścienia. Nowy szablon jest pusty.',
    tags: ['magic', 'srd-2014', 'ring', 'spell-storing'],
  }),
  magic('ring-protection', 'Ring of Protection', {
    requiresAttunement: true,
    slot: 'ring-left',
    bonuses: protection('ring-protection'),
    description: '+1 KP i +1 do wszystkich save po wyposażeniu i dostrojeniu.',
    tags: ['magic', 'srd-2014', 'ring', 'protection'],
  }),
  magic('cloak-protection', 'Cloak of Protection', {
    requiresAttunement: true,
    slot: 'cloak',
    bonuses: protection('cloak-protection'),
    description: '+1 KP i +1 do wszystkich save po wyposażeniu i dostrojeniu.',
    tags: ['magic', 'srd-2014', 'cloak', 'protection'],
  }),
  ...(
    [
      'fire',
      'cold',
      'acid',
      'force',
      'lightning',
      'necrotic',
      'poison',
      'psychic',
      'radiant',
      'thunder',
    ] as const
  ).map((type) =>
    magic(`ring-resistance-${type}`, `Ring of Resistance · ${damageNames[type]}`, {
      requiresAttunement: true,
      slot: 'ring-right',
      features: [
        featureSchema.parse({
          id: `ring-${type}`,
          name: `Odporność · ${type}`,
          description:
            'Odporność na wybrany typ obrażeń podczas aktywnego wyposażenia i dostrojenia.',
          enabled: true,
          source: 'item',
          damageResistances: [type],
        }),
      ],
      tags: ['magic', 'srd-2014', 'ring', type],
    }),
  ),
];
