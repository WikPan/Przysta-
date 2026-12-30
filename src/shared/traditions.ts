import type { Power } from './domain-powers.js';
const inspiration = 'bardic-inspiration';
export const inspirationDie = (rank: number) =>
  rank >= 15 ? 12 : rank >= 10 ? 10 : rank >= 5 ? 8 : 6;
function group(
  branch: string,
  rows: [number, string, string, string, ('auto' | 'active')?, number?, string?][],
): Power[] {
  return rows.map(([level, id, name, hint, mode, range = 0, pool = '']) => ({
    branch,
    level,
    id,
    name,
    hint,
    range,
    pool,
    auto: mode === 'auto',
    passive: !mode,
  }));
}
export const traditions = [
  ...group('bard', [
    [
      1,
      'inspire',
      'Bardic Inspiration',
      'Bonus · przyznaj jednej słyszącej istocie kość na następny wybrany rzut przez 10 minut.',
      'active',
      60,
      inspiration,
    ],
  ]),
  ...group('lore', [
    [3, 'loreSkills', 'Bonus Proficiencies', 'W rozwoju wybierz trzy dodatkowe umiejętności.'],
    [
      3,
      'cutWords',
      'Cutting Words',
      'Reakcja · pomniejsz atak, test lub obrażenia wskazanego przeciwnika o kość inspiracji.',
      'auto',
      60,
      inspiration,
    ],
    [
      6,
      'moreSecrets',
      'Additional Magical Secrets',
      'Dwa dodatkowe zaklęcia dowolnej klasy w rozwoju.',
    ],
    [
      14,
      'peerless',
      'Peerless Skill',
      'Dodaj kość inspiracji do własnego testu cechy lub umiejętności.',
      'auto',
      0,
      inspiration,
    ],
  ]),
  ...group('valor', [
    [
      3,
      'valorTraining',
      'Bonus Proficiencies',
      'Biegłość w broni żołnierskiej, średnich pancerzach i tarczach.',
    ],
    [
      3,
      'valorDie',
      'Combat Inspiration',
      'W Bardic Inspiration wybierz obrażenia broni albo reakcję do KP.',
    ],
    [6, 'extraStrike', 'Extra Attack', 'Dwa ataki w akcji Atak. Nie kumuluje się.'],
    [
      14,
      'battleMagic',
      'Battle Magic',
      'Po czarze barda za akcję możesz wykonać jeden atak bronią za bonus.',
    ],
  ]),
  ...group('land', [
    [2, 'landTrick', 'Bonus Cantrip', 'Wybierz dodatkową sztuczkę druida w rozwoju.'],
    [
      2,
      'natureRest',
      'Natural Recovery',
      'Po krótkim odpoczynku odzyskaj sloty w zasobach. Raz na długi odpoczynek.',
    ],
    [3, 'landSpells', 'Circle Spells', 'Zawsze przygotowane czary wybranego terenu.'],
    [
      6,
      'strideLand',
      'Land’s Stride',
      'Pomijasz trudny teren niemagiczny. Ułatwienie przeciw magicznym roślinom ograniczającym ruch.',
    ],
    [
      10,
      'natureWard',
      'Nature’s Ward',
      'Odporność całkowita na truciznę, choroby i zauroczenie przez fey lub żywiołaki.',
    ],
    [
      14,
      'sanctuaryLand',
      'Nature’s Sanctuary',
      'Bestia lub roślina musi zdać WIS przed atakiem. Sukces chroni przez 24 godziny.',
    ],
  ]),
  ...group('moon', [
    [
      2,
      'moonShift',
      'Combat Wild Shape',
      'Przemiana za bonus w panelu form. W formie wydaj bonus i slot, by odzyskać 1k8 PŻ za krąg.',
      'active',
    ],
    [2, 'moonForms', 'Circle Forms', 'Formy do CR 1, od poziomu 6 do ⅓ poziomu.'],
    [6, 'primal', 'Primal Strike', 'Ataki formy traktowane jako magiczne.'],
    [
      10,
      'elements',
      'Elemental Wild Shape',
      'Przemiana za dwa użycia w panelu form. W formie powietrza uruchom wir · odnowienie 4–6 na k6.',
      'active',
      5,
    ],
    [14, 'thousand', 'Thousand Forms', 'Alter Self bez slotu · koncentracja do godziny.', 'active'],
  ]),
];
export const lands: Record<string, string> = {
  Arktyka:
    'hold-person spike-growth|sleet-storm slow|freedom-of-movement ice-storm|commune-with-nature cone-of-cold',
  Wybrzeże:
    'mirror-image misty-step|water-breathing water-walk|control-water freedom-of-movement|conjure-elemental scrying',
  Pustynia:
    'blur silence|create-food-and-water protection-from-energy|blight hallucinatory-terrain|insect-plague wall-of-stone',
  Las: 'barkskin spider-climb|call-lightning plant-growth|divination freedom-of-movement|commune-with-nature tree-stride',
  Łąki: 'invisibility pass-without-trace|daylight haste|divination freedom-of-movement|dream insect-plague',
  Góry: 'spider-climb spike-growth|lightning-bolt meld-into-stone|stone-shape stoneskin|passwall wall-of-stone',
  Bagna:
    'darkness acid-arrow|water-walk stinking-cloud|freedom-of-movement locate-creature|insect-plague scrying',
  Podmrok:
    'spider-climb web|gaseous-form stinking-cloud|greater-invisibility stone-shape|cloudkill insect-plague',
};
export const circleSpells = (level: number, land = 'Las') =>
  (Object.hasOwn(lands, land) ? lands[land] : lands.Las)
    .split('|')
    .slice(0, Math.max(0, Math.floor((level - 1) / 2)))
    .flatMap((row) => row.split(' '));
