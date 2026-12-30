import { powers } from './domain-powers.js';
import { damageNames } from './progression-schema.js';
import type { Progression, Lineage, TraitBlock } from './progression-schema.js';
import type { Character } from './characters.js';
export function designFor(p: Progression, type: Lineage['type'], base: string) {
  return p.designs?.find((d) => d.type === type && d.base === base);
}
export function designLevel(p: Progression, d: Lineage) {
  if (d.type === 'race')
    return p.raceId === d.base ? p.classes.reduce((a, x) => a + x.level, 0) : 0;
  const cl = p.classes.find((c) => c.classId === d.base);
  return cl && (d.type === 'class' || d.branch === cl.subclassId) ? cl.level : 0;
}
export function unlocked(p: Progression) {
  return (p.designs ?? []).flatMap((d) => {
    const level = designLevel(p, d);
    return d.blocks.flatMap((b, i) =>
      level >= b.level ? [{ d, b, level, id: 'forge-' + d.type + '-' + d.base + '-' + i }] : [],
    );
  });
}
export function designDie(p: Progression, base: string, fallback: number) {
  return Number(designFor(p, 'class', base)?.die ?? fallback);
}
export const effects: Record<TraitBlock['effect'], string> = {
  domainPower: 'Moc specjalna',
  invocation: 'Inwokacja',
  strikeDice: 'Kości przy trafieniu',
  tag: 'Tag i cecha',
  resist: 'Odporność',
  immune: 'Niewrażliwość',
  vision: 'Widzenie w ciemności',
  language: 'Język',
  ac: 'Klasa pancerza',
  speed: 'Szybkość',
  initiative: 'Inicjatywa',
  attack: 'Trafienie bronią',
  damage: 'Obrażenia broni',
  spellDC: 'ST czarów',
  spellAttack: 'Atak czarem',
  saves: 'Rzuty obronne',
  pool: 'Pula użyć',
  hp: 'PŻ za poziom',
  skill: 'Biegłość',
  score: 'Premia do cechy',
  magicSave: 'Przewaga przeciw magii',
};
export function blockSummary(b: TraitBlock) {
  if (b.effect === 'domainPower') {
    const x = powers.find((x) => x.id === b.key);
    return (
      (x?.name ?? '—') +
      (x &&
      [
        'elements',
        'projectionLife',
        'engulf',
        'purifyTouch',
        'legendary',
        'dawn',
        'wrath',
        'hell',
        'palm',
        'ownLuck',
        'inspire',
        'cutWords',
        'peerless',
        'radiantHit',
        'colossus',
        'moonShift',
        'bend',
      ].includes(x.id)
        ? ' · ' +
          (b.quantity ??
            (x.id === 'elements'
              ? 3
              : ['hell', 'palm'].includes(x.id)
                ? 10
                : [
                      'ownLuck',
                      'inspire',
                      'cutWords',
                      'peerless',
                      'radiantHit',
                      'colossus',
                      'moonShift',
                      'bend',
                    ].includes(x.id)
                  ? 1
                  : 2)) +
          'k' +
          (b.sides ??
            (x.id === 'projectionLife'
              ? 6
              : x.id === 'bend'
                ? 4
                : [
                      'engulf',
                      'purifyTouch',
                      'legendary',
                      'elements',
                      'radiantHit',
                      'colossus',
                      'moonShift',
                      'wrath',
                    ].includes(x.id)
                  ? 8
                  : ['inspire', 'cutWords', 'peerless'].includes(x.id)
                    ? ' (poziom)'
                    : 10))
        : '') +
      (x?.range ? ' · ' + b.value + '′' : '') +
      (b.duration ? ' · ' + b.duration + ' rund' : '')
    );
  }
  if (b.effect === 'invocation') return b.key;
  if (b.effect === 'strikeDice')
    return (
      b.value +
      'k' +
      (b.sides ?? '6') +
      ' · ' +
      damageNames[b.key] +
      ' · ' +
      (b.frequency === 'every' ? 'każde trafienie' : 'raz we własnej turze')
    );
  if (b.effect === 'vision') return 'Widzenie w ciemności · ' + b.value + ' stóp';
  if (b.effect === 'resist' || b.effect === 'immune')
    return effects[b.effect] + ' · ' + damageNames[b.key as keyof typeof damageNames];
  const val =
    b.effect === 'pool'
      ? b.scale === 'level'
        ? 'poziom'
        : b.scale === 'proficiency'
          ? 'premia z biegłości'
          : b.value
      : ['tag', 'language', 'resist', 'immune', 'skill'].includes(b.effect)
        ? b.key
        : b.effect === 'magicSave'
          ? ''
          : (b.effect === 'score' ? b.key.toUpperCase() + ' ' : '') + '+' + b.value;
  return effects[b.effect] + ' ' + val;
}
export function designModifiers(c: Character) {
  if (!c.progression) return [];
  return unlocked(c.progression).flatMap(({ id, b, d }) => {
    if (
      ![
        'ac',
        'speed',
        'initiative',
        'attack',
        'damage',
        'spellDC',
        'spellAttack',
        'saves',
        'skill',
        'score',
      ].includes(b.effect)
    )
      return [];
    return [
      {
        id,
        label: b.name,
        source: d.name,
        target:
          b.effect === 'skill'
            ? 'skillTraining:' + b.key
            : b.effect === 'score'
              ? 'scoreAdd:' + b.key
              : b.effect,
        value: b.value,
        enabled: true,
        note: b.note,
        scoreCap: 20,
        requiresTags: undefined,
      },
    ];
  });
}
