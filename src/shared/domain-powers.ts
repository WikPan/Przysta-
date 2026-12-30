import { creatureBlocks, grantedBlocks } from './creature-powers.js';
import { oaths, hunterChoices } from './oaths.js';
import { traditions } from './traditions.js';
import { origins } from './origins.js';
import { spellSchools, schoolKey } from './spell-schools.js';
import { spellLists } from './spell-lists.js';
import type { Character } from './characters.js';
import type { Progression } from './progression-schema.js';
import type { Campaign, Snapshot } from './model.js';
import { feetDistance } from './combat.js';
export type Power = {
  forged?: boolean;
  id: string;
  branch: string;
  level: number;
  name: string;
  hint: string;
  range: number;
  pool: string;
  auto: boolean;
  passive?: boolean;
  vision?: number;
  powerDC?: number;
  rounds?: number;
  count?: number;
  sides?: number;
};
const ch = 'channel-divinity';
function power(
  branch: string,
  level: number,
  id: string,
  name: string,
  hint: string,
  range = 0,
  pool = ch,
  auto = false,
): Power {
  return { branch, level, id, name, hint, range, pool, auto };
}
const passive = (branch: string, level: number, id: string, name: string, hint: string): Power => ({
  ...power(branch, level, id, name, hint, 0, ''),
  passive: true,
});
export const powers = [
  ...creatureBlocks,
  power(
    'echo-knight',
    3,
    'projection',
    'Manifest Echo',
    'Bonus · utwórz echo lub zamień się z nim za 15 stóp ruchu. Echo może przebyć 30 stóp w turze.',
    15,
    '',
  ),
  {
    ...passive(
      'echo-knight',
      3,
      'echoStrike',
      'Unleash Incarnation',
      'W panelu ataku wybierz dodatkowe uderzenie wręcz z pozycji echa.',
    ),
    pool: 'unleash-incarnation',
  },
  power(
    'echo-knight',
    7,
    'projectionSight',
    'Echo Avatar',
    'Akcja · zmysły przez echo na 10 minut. Zasięg więzi w stopach.',
    1000,
    '',
  ),
  power(
    'echo-knight',
    10,
    'projectionGuard',
    'Shadow Martyr',
    'Reakcja · echo przechwytuje atak na wybraną istotę. Odnowienie po odpoczynku.',
    0,
    'projectionGuard',
    true,
  ),
  power(
    'echo-knight',
    15,
    'projectionLife',
    'Reclaim Potential',
    'Po zniszczeniu echa przez obrażenia zyskaj 2k6 + KON tymczasowych PŻ, jeśli ich nie masz.',
    0,
    'projectionLife',
    true,
  ),
  passive(
    'echo-knight',
    18,
    'dualProjection',
    'Legion of One',
    'Utrzymuj dwa echa. Przy inicjatywie odzyskaj jedno użycie Unleash Incarnation, jeśli nie masz żadnego.',
  ),
  ...traditions,
  ...oaths,
  ...origins,
  passive(
    'paladin',
    2,
    'divineSmite',
    'Divine Smite',
    'Po trafieniu bronią wręcz zużyj wybrany slot czarów lub paktu.',
  ),
  passive(
    'paladin',
    11,
    'radiantHit',
    'Improved Divine Smite',
    'Każde trafienie bronią wręcz dodaje 1k8 obrażeń od blasku.',
  ),
  passive(
    'rogue',
    1,
    'sneakDice',
    'Sneak Attack',
    'Raz na turę dodaj kości do trafienia bronią finezyjną lub dystansową.',
  ),
  passive(
    'necromancy',
    2,
    'harvest',
    'Grim Harvest',
    'Raz na turę · zabicie czarem leczy 2 PŻ za krąg, 3 dla nekromancji. Bez konstruktów i nieumarłych.',
  ),
  passive(
    'evocation',
    6,
    'potentCantrip',
    'Potent Cantrip',
    'Udany rzut obronny przeciw sztuczce zmniejsza obrażenia o połowę.',
  ),
  passive(
    'divination',
    2,
    'portent',
    'Portent',
    'Po długim odpoczynku przypisz zapisany wynik do przyszłego rzutu z karty.',
  ),
  passive(
    'divination',
    14,
    'morePortent',
    'Greater Portent',
    'Trzecia przepowiednia po długim odpoczynku.',
  ),
  passive(
    'abjuration',
    14,
    'spellWard',
    'Spell Resistance',
    'Przewaga w obronie przed czarami i odporność na ich obrażenia.',
  ),
  passive('necromancy', 10, 'inured', 'Inured to Undeath', 'Odporność na obrażenia nekrotyczne.'),
  ...spellSchools.map(([branch, en]) =>
    power(
      branch,
      2,
      'scribe' + en,
      en + ' Savant',
      'Poza walką · przepisanie za 25 szt. złota i godzinę pracy za krąg. MG potwierdza dostęp do źródła i czas.',
      0,
      '',
    ),
  ),
  power(
    'transmutation',
    10,
    'shapeSelf',
    'Shapechanger',
    'Polymorph · tylko na siebie, do godziny koncentracji. Bez slotu, bestia do CR 1.',
    0,
    'shapeSelf',
  ),
  power(
    'illusion',
    14,
    'reality',
    'Illusory Reality',
    'Akcja dodatkowa · opisz niegroźny przedmiot z trwającej iluzji od I kręgu. Materialny przez minutę. MG potwierdza zastosowanie.',
    0,
    '',
  ),
  power(
    'enchantment',
    14,
    'alterMemory',
    'Alter Memories',
    'Akcja · test INT celu zauroczonego twoim zaklęciem. MG ogranicza czas niepamięci do okresu zauroczenia.',
    0,
    '',
  ),
  power(
    'enchantment',
    6,
    'instinct',
    'Instinctive Charm',
    'Reakcja · WIS atakującego. Przekieruj atak w najbliższą inną istotę w zasięgu.',
    30,
    '',
    true,
  ),
  passive(
    'abjuration',
    2,
    'arcaneWard',
    'Arcane Ward',
    'Czar ochronny od I kręgu tworzy osłonę. Kolejne przywracają 2 PŻ za krąg.',
  ),
  power(
    'abjuration',
    6,
    'projectWard',
    'Projected Ward',
    'Reakcja · osłoń wskazanego sojusznika własną barierą.',
    30,
    '',
    true,
  ),
  passive(
    'abjuration',
    10,
    'improvedAbj',
    'Improved Abjuration',
    'Biegłość do testów Counterspell i Dispel Magic.',
  ),
  power(
    'conjuration',
    2,
    'conjureObject',
    'Minor Conjuration',
    'Opisz niemagiczny przedmiot. Znika po godzinie lub zastąpieniu. Zastosowanie ustala MG.',
    0,
    '',
  ),
  power(
    'conjuration',
    6,
    'transpose',
    'Benign Transposition',
    'Akcja · teleport na wolne pole. Odnowienie po długim odpoczynku lub czarze przywołania od I kręgu.',
    30,
    'transpose',
  ),
  passive(
    'conjuration',
    10,
    'focused',
    'Focused Conjuration',
    'Obrażenia nie przerywają koncentracji na przywołaniu.',
  ),
  passive(
    'conjuration',
    14,
    'durable',
    'Durable Summons',
    'Przywołane istoty zyskują 30 tymczasowych PŻ.',
  ),
  passive(
    'divination',
    6,
    'expertDiv',
    'Expert Divination',
    'Po wydaniu slotu na wieszczenie odzyskujesz najwyższy zużyty niższy slot do V kręgu.',
  ),
  power(
    'divination',
    10,
    'thirdEye',
    'The Third Eye',
    'Akcja · wybierz zmysł do odpoczynku.',
    0,
    'thirdEye',
  ),
  power(
    'enchantment',
    2,
    'gaze',
    'Hypnotic Gaze',
    'Akcja · WIS. Ponawiaj co turę z bliska. Obrażenia przerywają efekt.',
    5,
    '',
  ),
  power(
    'enchantment',
    10,
    'splitSpell',
    'Split Enchantment',
    'Wybierz drugi cel uroku od I kręgu, gdy czar obejmuje jedną istotę.',
    0,
    '',
    true,
  ),
  power(
    'evocation',
    2,
    'sculpt',
    'Sculpt Spells',
    'Wskaż przy rzucaniu chronione cele wywoływania. Limit to 1 + krąg.',
    0,
    '',
    true,
  ),
  passive(
    'evocation',
    10,
    'empowerEv',
    'Empowered Evocation',
    'Dodaj INT do jednego rzutu obrażeń wywoływania Wizarda.',
  ),
  power(
    'evocation',
    14,
    'overchannel',
    'Overchannel',
    'Maksymalizuj obrażenia czaru Wizarda I–V. Kolejne użycia przed odpoczynkiem ranią cię bez redukcji.',
    0,
    '',
    true,
  ),
  power(
    'illusion',
    2,
    'minorImage',
    'Improved Minor Illusion',
    'Opisz obraz i dźwięk. Zastępuje poprzednią iluzję na minutę. Interpretacja należy do MG.',
    0,
    '',
  ),
  power(
    'illusion',
    6,
    'reshape',
    'Malleable Illusions',
    'Akcja · zmień opis aktywnej iluzji bez odnawiania czasu.',
    0,
    '',
  ),
  power(
    'illusion',
    10,
    'falseSelf',
    'Illusory Self',
    'Reakcja · zamień trafienie w pudło. Odnawia się po odpoczynku.',
    0,
    'illusory-self',
    true,
  ),
  passive(
    'necromancy',
    6,
    'thralls',
    'Undead Thralls',
    'Dodatkowe ciało przy Animate Dead. PŻ + poziom, obrażenia broni + biegłość.',
  ),
  power(
    'necromancy',
    14,
    'commandDead',
    'Command Undead',
    'Akcja · CHA nieumarłego. Przy INT 12+ test co godzinę po przesunięciu czasu przez MG.',
    60,
    '',
  ),
  power(
    'transmutation',
    2,
    'alchemy',
    'Minor Alchemy',
    'Opisz przemianę materiału. Po przygotowaniu utrzymuj koncentrację do godziny.',
    0,
    '',
  ),
  power(
    'transmutation',
    6,
    'transStone',
    'Transmuter’s Stone',
    'Własny kamień po przygotowaniu. Zmień właściwość po przemianie od I kręgu.',
    0,
    '',
  ),
  power(
    'transmutation',
    14,
    'panacea',
    'Master Transmuter',
    'Zniszcz kamień. MG potwierdza zgodę, składniki Raise Dead oraz ograniczenia przedmiotów i wieku.',
    5,
    'panacea',
  ),
  power(
    'life',
    2,
    'preserve',
    'Preserve Life',
    'Rozdziel 5 PŻ za poziom do połowy maks. PŻ każdego celu. Bez konstruktów i nieumarłych.',
    30,
  ),
  power(
    'knowledge',
    2,
    'ages',
    'Knowledge of the Ages',
    'Biegłość w umiejętności lub narzędziu przez 10 minut.',
  ),
  power(
    'knowledge',
    6,
    'thought',
    'Read Thoughts',
    'Obrona WIS. Po porażce odczyt przez minutę i możliwość użycia Suggestion.',
    60,
  ),
  power(
    'knowledge',
    17,
    'vision',
    'Visions of the Past',
    'Skupienie na trzymanym przedmiocie lub obszarze do 50 stóp. Po minucie MG opisuje wizję.',
    0,
    'vision',
  ),
  power(
    'light',
    1,
    'flare',
    'Warding Flare',
    'Reakcja przed atakiem. Utrudnienie dla widocznego napastnika. Od 6. poziomu możesz chronić inną postać.',
    30,
    'warding-flare',
    true,
  ),
  power(
    'light',
    2,
    'dawn',
    'Radiance of the Dawn',
    'Wskaż wrogów w zasięgu. 2k10 + poziom, promieniste. CON zmniejsza o połowę.',
    30,
  ),
  power(
    'light',
    17,
    'corona',
    'Corona of Light',
    'Światło przez minutę. Wskazani wrogowie mają utrudnienie przeciw czarom ognia i blasku.',
    60,
    '',
  ),
  power(
    'nature',
    2,
    'charm',
    'Charm Animals and Plants',
    'Bestie i rośliny w zasięgu wykonują obronę WIS. Urok trwa minutę lub do obrażeń.',
    30,
  ),
  power(
    'nature',
    6,
    'dampen',
    'Dampen Elements',
    'Reakcja na obrażenia od ognia, kwasu, zimna, błyskawic lub grzmotu. Odporność na jedno źródło.',
    30,
    '',
    true,
  ),
  power(
    'nature',
    17,
    'master',
    'Master of Nature',
    'Akcja dodatkowa. Wydaj rozkaz zauroczonym bestiom i roślinom.',
    0,
    '',
  ),
  power(
    'tempest',
    1,
    'wrath',
    'Wrath of the Storm',
    'Reakcja na trafienie z bliska. 2k8, obrona DEX zmniejsza o połowę.',
    5,
    'storm-wrath',
    true,
  ),
  power(
    'tempest',
    2,
    'maximise',
    'Destructive Wrath',
    'Maksymalizuj następny rzut obrażeń błyskawic lub grzmotu.',
    0,
    ch,
    true,
  ),
  power(
    'tempest',
    6,
    'bolt',
    'Thunderbolt Strike',
    'Odepchnięcie po obrażeniach od błyskawic. Cel do rozmiaru Large.',
    10,
    '',
    true,
  ),
  power(
    'tempest',
    17,
    'sky',
    'Stormborn',
    'Lot z szybkością chodzenia na zewnątrz, poza podziemiami. Potwierdź warunki terenu.',
    0,
    '',
  ),
  power(
    'trickery',
    1,
    'blessing',
    'Blessing of the Trickster',
    'Dotknij innego chętnego celu. Przewaga w skradaniu przez godzinę.',
    5,
    '',
  ),
  power(
    'trickery',
    2,
    'copy',
    'Invoke Duplicity',
    'Koncentracja przez minutę. Możesz rzucać czary z iluzji, a akcją dodatkową ją przesuwać. Od 17. poziomu do czterech.',
    30,
  ),
  power(
    'trickery',
    6,
    'cloak',
    'Cloak of Shadows',
    'Niewidzialność do końca następnej tury, ataku lub rzucenia czaru.',
  ),
  power(
    'war',
    1,
    'priest',
    'War Priest',
    'Po akcji Atak pozwól na kolejny atak bronią za akcję dodatkową.',
    0,
    'war-priest',
    true,
  ),
  power(
    'war',
    2,
    'guide',
    'Guided Strike',
    'Dodaj +10 do własnego ataku, jeżeli zamieni chybienie na trafienie.',
    0,
    ch,
    true,
  ),
  power(
    'war',
    6,
    'warBless',
    'War God’s Blessing',
    'Reakcja. Dodaj +10 do ataku wybranej osoby, jeżeli pozwoli trafić.',
    30,
    ch,
    true,
  ),
];
export function powerHint(x: Power, b: { quantity?: number; sides?: string; duration?: number }) {
  const hint = x.hint.replace(
    /(\d*)k(4|8|10)/,
    (_, count, n) => (b.quantity ?? (Number(count) || 1)) + 'k' + (b.sides ?? n),
  );
  if (!b.duration) return hint;
  return hint.replace(
    /(przez godzinę|przez minutę|przez 10 minut|do końca następnej tury|trwa minutę)/i,
    '· ' + b.duration + ' rund',
  );
}
export function powerList(p?: Progression | null) {
  if (!p) return [];
  const list = powers.flatMap((x) => {
    const cl = p.classes.find(
      (v) =>
        ((x.id === 'inspire' && v.classId === 'bard') ||
          ([
            'cleric',
            'wizard',
            'warlock',
            'sorcerer',
            'bard',
            'druid',
            'paladin',
            'ranger',
            'barbarian',
            'monk',
            'fighter',
            'rogue',
          ].includes(v.classId) &&
            v.subclassId === x.branch)) &&
        v.level >= x.level,
    );
    if (x.branch === 'hunter') {
      const group = hunterChoices.find((g) => g.keys.includes(x.id))!;
      const selected = p.choices['hunt' + x.level]?.[0];
      if ((group.keys.includes(selected) ? selected : group.keys[0]) !== x.id) return [];
    }
    return cl
      ? [
          {
            ...x,
            range: ['devotionAura', 'wardAura'].includes(x.id) && cl.level >= 18 ? 30 : x.range,
            rank: cl.level,
          },
        ]
      : [];
  });
  for (const d of p.designs ?? []) {
    const l =
      d.type === 'race'
        ? p.raceId === d.base
          ? p.classes.reduce((a, b) => a + b.level, 0)
          : 0
        : (p.classes.find(
            (x) => x.classId === d.base && (d.type === 'class' || d.branch === x.subclassId),
          )?.level ?? 0);
    for (const b of d.blocks)
      if (b.effect === 'domainPower' && l >= b.level) {
        const x = powers.find((x) => x.id === b.key);
        if (x) {
          const variant = {
            ...x,
            hint: powerHint(x, b),
            rank: l,
            range: x.range ? b.value : 0,
            vision: b.vision,
            powerDC: b.powerDC,
            rounds: b.duration,
            forged: true,
            count: b.quantity,
            sides: b.sides ? Number(b.sides) : undefined,
            name: b.name === 'Moc specjalna' ? x.name : b.name,
          };
          const index = list.findIndex((y) => y.id === x.id);
          if (index >= 0) list[index] = variant;
          else list.push(variant);
        }
      }
  }
  return list;
}
export function actorPowers(c: Character, context: string[] = []) {
  const list = powerList(c.progression);
  for (const id of [...grantedBlocks(c), ...context]) {
    const p = powers.find((v) => v.id === id);
    if (p && !list.some((v) => v.id === id)) list.push({ ...p, rank: c.level });
  }
  return list;
}
export function domainPower(c: Character, id: string) {
  return actorPowers(c).find((x) => x.id === id);
}
export function illusionOrigin(
  s: Pick<Campaign | Snapshot, 'combat' | 'scene'>,
  id: string,
  delivery: string,
) {
  const src = s.scene.tokens.find((t) => t.id === id);
  const e = s.combat.effects.find(
    (e) => e.id === delivery && e.actorId === id && e.tags.includes('domain-copy'),
  );
  return src &&
    e?.position &&
    s.combat.concentrations.some((k) => k.id === e.concentrationId && k.actorId === id)
    ? { ...src, ...e.position, altitude: 0, flying: false }
    : undefined;
}
export function domainDistance(s: Pick<Campaign | Snapshot, 'scene'>, a: string, b: string) {
  const t = s.scene.tokens.find((x) => x.id === a),
    u = s.scene.tokens.find((x) => x.id === b);
  return t && u ? feetDistance(t, u, s.scene.grid.size) : Infinity;
}

export function copyChoices(c: Character, x: Power & { rank: number }) {
  return spellLists.filter(
    (v) =>
      v.classes.includes('wizard') &&
      v.level > 0 &&
      v.level <= Math.min(9, Math.ceil(x.rank / 2)) &&
      schoolKey(v.school) === x.branch &&
      !c.spells.some((q) => (q.canonicalId ?? q.id) === v.id),
  );
}

export function attackFeature(c: Character, key: 'divineSmite' | 'radiantHit' | 'sneakDice') {
  const forged = domainPower(c, key);
  if (forged) return forged;
  const feature = powers.find((p) => p.id === key)!;
  const cl = c.progression?.classes.find(
    (v) => v.classId === feature.branch && v.level >= feature.level,
  );
  return cl ? { ...feature, rank: cl.level } : undefined;
}
