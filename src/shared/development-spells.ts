import { ancestrySpells } from './ancestry.js';
import { alwaysPrepared } from './class-spells.js';
import { invocationFor, invocationSpells } from './invocation-spells.js';
import { spellLibrary, type Character } from './characters.js';
import type { Progression } from './progression-schema.js';
import { referenceSpell, type ReferenceSpell } from './spell-reference.js';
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

  if (!p.choices.guided?.length) {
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
        : structuredClone(spellLibrary.find((s) => s.id === id));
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
