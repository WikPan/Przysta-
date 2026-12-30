import { circleSpells } from './traditions.js';
import { powerList } from './domain-powers.js';
import { spellLists as domainList } from './spell-lists.js';
import { ancestrySpells } from './ancestry.js';
import { alwaysPrepared } from './class-spells.js';
import { invocationFor, invocationSpells } from './invocation-spells.js';
import { spellLibrary, spellSchema, type Character } from './characters.js';
import type { Progression } from './progression-schema.js';
import { referenceSpell, type ReferenceSpell } from './spell-reference.js';
const extras = [
  [
    'grasping-vine',
    'Grasping Vine',
    4,
    'Conjuration',
    30,
    'bonus',
    'MG rozlicza obronę ZR i przyciąganie przez pnącze.',
  ],
  [
    'destructive-wave',
    'Destructive Wave',
    5,
    'Evocation',
    0,
    'action',
    'MG rozlicza cele w promieniu 30 stóp, obronę KON, dwa typy obrażeń i powalenie.',
  ],
  [
    'crusaders-mantle',
    'Crusader’s Mantle',
    3,
    'Evocation',
    0,
    'action',
    'MG dolicza 1k4 promienistych do trafień bronią sojuszników w aurze 30 stóp.',
  ],
  [
    'ensnaring-strike',
    'Ensnaring Strike',
    1,
    'Conjuration',
    0,
    'bonus',
    'Trafienie bronią wymusza obronę SIŁ. Pnącza zadają 1k6 za krąg na początku tury. Uwolnienie rozlicza MG.',
  ],
] as const;
function extraSpell(key: string) {
  const row = extras.find((x) => x[0] === key);
  if (!row) return;
  const [id, name, level, school, feet, cost, description] = row;
  const concentration = id !== 'destructive-wave';
  return spellSchema.parse({
    id,
    name,
    level,
    school,
    cost,
    description,
    kind: 'utility',
    range: feet ? feet + ' stóp' : 'Na siebie',
    targeting: { kind: feet ? 'creatures' : 'self', rangeFeet: feet },
    components: id === 'grasping-vine' ? 'V, S' : 'V',
    castingTime: cost === 'bonus' ? 'Akcja dodatkowa' : 'Akcja',
    duration: concentration ? '1 minuta' : 'Natychmiast',
    durationRounds: concentration ? 10 : 0,
    concentration,
    prepared: true,
    saveAbility: 'con',
    dice: { count: 0, sides: '6', bonus: 0, type: '' },
    addAbility: false,
    scaleCantrip: false,
    upcastDice: 0,
    automation: 'manual',
  });
}
export function installDevelopmentSpells(
  c: Character,
  catalog: ReferenceSpell[],
  old?: Progression | null,
) {
  const p = c.progression!;
  const [sniperClass, sniperId] = p.choices['feat:spell-sniper'] ?? [];
  c.spells = c.spells.filter((s) => !s.id.endsWith(':spell-sniper'));
  if (p.feats.includes('spell-sniper') && sniperId) {
    const ref = catalog.find((s) => s.id === sniperId);
    if (ref) {
      const spell = referenceSpell(ref);
      spell.id = `${sniperId}:spell-sniper`;
      spell.canonicalId = sniperId;
      spell.castingAbility = ['wizard'].includes(sniperClass)
        ? 'int'
        : ['druid', 'cleric'].includes(sniperClass)
          ? 'wis'
          : 'cha';
      spell.prepared = true;
      c.spells.push(spell);
    }
  }

  const domain = p.classes.find((c) => c.classId === 'cleric')?.subclassId;
  const bonusCantrip =
    domain === 'light'
      ? 'light'
      : domain === 'nature'
        ? (domainList.find(
            (v) =>
              v.level === 0 && v.classes.includes('druid') && p.choices.natureSpell?.[0] === v.id,
          )?.id ?? 'guidance')
        : undefined;
  c.spells = c.spells.filter((s) => !s.id.endsWith(':domain'));
  c.spells = c.spells.filter((sp) => !sp.id.endsWith(':school'));
  c.spells = c.spells.filter((sp) => !sp.id.endsWith(':land'));
  const grant = () => {
    for (const cl of p.classes.filter((cl) => ['cleric', 'paladin'].includes(cl.classId)))
      for (const id of alwaysPrepared(cl)) {
        const existing = c.spells.find(
          (sp) => (sp.canonicalId ?? sp.id) === id && sp.castingClass === cl.classId,
        );
        if (existing) {
          existing.prepared = true;
          continue;
        }
        const ref = catalog.find((v) => v.id === id),
          spell = ref
            ? referenceSpell(ref)
            : structuredClone(spellLibrary.find((v) => v.id === id) ?? extraSpell(id));
        if (spell)
          c.spells.push({
            ...spell,
            id: c.spells.some((v) => v.id === id) ? id + ':' + cl.classId : id,
            canonicalId: id,
            castingClass: cl.classId,
            castingAbility: cl.classId === 'paladin' ? 'cha' : 'wis',
            prepared: true,
          });
      }
    const land = powerList(p).find((x) => x.id === 'landSpells');
    if (land)
      for (const id of circleSpells(land.rank, p.choices.land?.[0])) {
        const existing = c.spells.find(
          (sp) => (sp.canonicalId ?? sp.id) === id && sp.castingClass === 'druid',
        );
        if (existing) {
          existing.prepared = true;
          continue;
        }
        const ref = catalog.find((x) => x.id === id);
        const base = ref ? referenceSpell(ref) : spellLibrary.find((x) => x.id === id);
        if (base)
          c.spells.push({
            ...structuredClone(base),
            id: id + ':land',
            canonicalId: id,
            castingClass: 'druid',
            castingAbility: 'wis',
            prepared: true,
          });
      }
    const wiz = p.classes.find((v) => v.classId === 'wizard');
    const extra =
      wiz?.subclassId === 'illusion' && wiz.level >= 2
        ? 'minor-illusion'
        : wiz?.subclassId === 'transmutation' && wiz.level >= 10
          ? 'polymorph'
          : wiz?.subclassId === 'necromancy' && wiz.level >= 6
            ? 'animate-dead'
            : '';
    const ref = catalog.find((v) => v.id === extra);
    if (
      ref &&
      !c.spells.some((v) => (v.canonicalId ?? v.id) === extra && v.castingClass === 'wizard')
    )
      c.spells.push({
        ...referenceSpell(ref),
        id: extra + ':school',
        canonicalId: extra,
        castingClass: 'wizard',
        castingAbility: 'int',
        prepared: !ref.level,
      });
    if (
      !bonusCantrip ||
      c.spells.some((s) => (s.canonicalId ?? s.id) === bonusCantrip && s.castingClass === 'cleric')
    )
      return;
    const r = catalog.find((x) => x.id === bonusCantrip);
    if (r)
      c.spells.push({
        ...referenceSpell(r),
        id: bonusCantrip + ':domain',
        canonicalId: bonusCantrip,
        castingClass: 'cleric',
        castingAbility: 'wis',
        prepared: true,
      });
  };
  if (!p.choices.guided?.length) {
    grant();
    installInvocationSpells(c, catalog);
    installAncestrySpells(c, catalog);
    return;
  }
  const managed = new Set(
    (old?.classes ?? []).flatMap((cl) => [
      ...(old?.choices[`spells:${cl.classId}`] ?? []),
      ...(old?.choices[`prepared:${cl.classId}`] ?? []),
      ...(old?.choices[`secrets:${cl.classId}`] ?? []),
      ...alwaysPrepared(cl),
    ]),
  );
  c.spells = c.spells.filter((s) => !managed.has(s.id.split(':')[0]));
  for (const cl of p.classes) {
    const known = p.choices[`spells:${cl.classId}`] ?? [],
      prepared = p.choices[`prepared:${cl.classId}`] ?? [];
    for (const id of new Set([
      ...known,
      ...prepared,
      ...alwaysPrepared(cl),
      ...(cl.classId === 'warlock' && p.choices.pact?.[0] === 'tome' ? (p.choices.tome ?? []) : []),
      ...(p.choices[`secrets:${cl.classId}`] ?? []),
    ])) {
      const ref = catalog.find((s) => s.id === id);
      const spell = ref
        ? referenceSpell(ref)
        : structuredClone(spellLibrary.find((s) => s.id === id) ?? extraSpell(id));
      if (!spell) throw Error('Nieznane zaklęcie.');
      spell.canonicalId = id;
      spell.castingClass = cl.classId;
      spell.prepared =
        spell.level === 0 ||
        prepared.includes(id) ||
        alwaysPrepared(cl).includes(id) ||
        !['wizard', 'cleric', 'druid', 'paladin'].includes(cl.classId);
      // Separate copies retain the casting ability of each class in a multiclass character.
      if (c.spells.some((s) => s.id === id)) spell.id = `${id}:${cl.classId}`;
      c.spells.push(spell);
    }
  }
  grant();
  installInvocationSpells(c, catalog);
  installAncestrySpells(c, catalog);
}
function installInvocationSpells(c: Character, catalog: ReferenceSpell[]) {
  for (const [, id] of invocationSpells)
    if (invocationFor(c, id) && !c.spells.some((s) => s.id === id)) {
      const ref = catalog.find((s) => s.id === id);
      if (ref) {
        const spell = referenceSpell(ref);
        spell.castingClass = 'warlock';
        spell.prepared = true;
        c.spells.push(spell);
      }
    }
  if (c.progression?.choices.invocations?.includes('Beguiling Influence'))
    for (const k of ['deception', 'persuasion'])
      c.skillRanks[k] = Math.max(1, c.skillRanks[k] ?? 0);
}

function installAncestrySpells(c: Character, catalog: ReferenceSpell[]) {
  const managed = c.spells.filter((s) => s.id.endsWith(':ancestry'));
  c.spells = c.spells.filter((s) => !s.id.endsWith(':ancestry'));
  for (const a of ancestrySpells(c.progression!)) {
    const ref = catalog.find((s) => s.id === a.id);
    if (!ref) continue;
    const spell = referenceSpell(ref);
    spell.id = `${a.id}:ancestry`;
    spell.canonicalId = a.id;
    spell.castingAbility = a.ability;
    spell.prepared = true;
    spell.tags = [...new Set([...(spell.tags ?? []), 'ancestry'])];
    c.spells.push({ ...spell, prepared: managed.find((s) => s.id === spell.id)?.prepared ?? true });
  }
}
