import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SpellPreview } from '../src/client/SpellPreview';
import catalog from '../public/compendium/srd-spells.json';
import { referenceSpell } from '../src/shared/spell-reference';
import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { spellSchema, spellLibrary } from '../src/shared/characters';
import { normalizeSpellTags, spellTags } from '../src/shared/spell-tags';
import { progressionSchema } from '../src/shared/progression-schema';
import { generatedFeatures } from '../src/shared/character-build';
import { magicalSaveAdvantage } from '../src/shared/character-extras';
import { addCheck, resolveCheck, addCondition } from '../src/server/combat-rules';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';
function fixture(race = 'gnome') {
  const s = createCampaign(),
    c = s.characters[0],
    player = s.identities.find((p) => p.id === c.ownerId)!,
    dm = s.identities.find((p) => p.role === 'dm')!;
  c.progression = progressionSchema.parse({
    raceId: race,
    subraceId: race === 'gnome' ? 'forest' : race === 'dwarf' ? 'hill' : 'high',
    classes: [{ classId: 'wizard', level: 1, subclassId: '' }],
  });
  generatedFeatures(c);
  s.settings.reviewRolls = false;
  return { s, c, player, dm };
}
function roll(
  ability: 'int' | 'wis' | 'cha' | 'str' | 'dex' | 'con',
  options: {
    spell?: boolean;
    magical?: boolean;
    mode?: 'normal' | 'disadvantage';
    disabled?: boolean;
  } = {},
) {
  const f = fixture();
  if (options.disabled) f.c.features.find((v) => v.id === 'build-gnome-cunning')!.enabled = false;
  const check = addCheck(f.s, {
    actorId: f.c.id,
    kind: 'save',
    ability,
    dc: 12,
    label: 'Próba',
    entryId: null,
    effectId: null,
    concentrationId: null,
    spell: options.spell ?? false,
    magical: options.magical,
  });
  let calls = 0;
  resolveCheck(f.s, f.player, check.id, options.mode ?? 'normal', 'roll', () =>
    ++calls === 1 ? 3 : 18,
  );
  return { ...f, check, calls, log: f.s.chat.at(-1)! };
}
describe('canonical spell tags', () => {
  it('collapses repeated spell levels, school aliases and concentration aliases', () => {
    expect(
      normalizeSpellTags([
        'cantrip',
        'krąg-0',
        'level-0',
        'Sztuczka',
        'necromancy',
        'school-necromancy',
        'Nekromancja',
        'concentration',
        'Koncentracja',
        'concentration',
      ]),
    ).toEqual(['cantrip', 'school-necromancy', 'concentration']);
  });
  it('retains the distinction between necromancy school and necrotic damage', () => {
    expect(normalizeSpellTags(['necromancy', 'necrotic', 'nekromantyczne'])).toEqual([
      'school-necromancy',
      'necrotic',
    ]);
  });
  it('uses the real level and school instead of conflicting legacy tags', () => {
    const spell = spellSchema.parse({
      ...spellLibrary[0],
      level: 0,
      school: 'Necromancy',
      tags: ['school-evocation', 'level-2', 'necromancy', 'concentration', 'concentration'],
      concentration: true,
    });
    const tags = spellTags(spell);
    expect(tags.filter((v) => v === 'concentration')).toHaveLength(1);
    expect(tags).toContain('school-necromancy');
    expect(tags).not.toContain('level-2');
    expect(tags).not.toContain('school-evocation');
  });
});
describe('automatic ancestry saves', () => {
  for (const ability of ['int', 'wis', 'cha'] as const)
    it(`applies Gnome Cunning to ${ability} against spells`, () => {
      const f = roll(ability, { spell: true });
      expect(f.calls).toBe(2);
      expect(f.log.roll?.mode).toBe('advantage');
      expect(f.log.roll?.detail).toContain('Gnome Cunning');
      expect(f.check.success).toBe(true);
    });
  for (const ability of ['str', 'dex', 'con'] as const)
    it(`does not apply Gnome Cunning to ${ability}`, () => {
      expect(roll(ability, { spell: true }).calls).toBe(1);
    });
  it('distinguishes magical and mundane effects and cancels disadvantage normally', () => {
    expect(roll('wis').calls).toBe(1);
    expect(roll('wis', { magical: true }).calls).toBe(2);
    const f = roll('wis', { spell: true, mode: 'disadvantage' });
    expect(f.calls).toBe(1);
    expect(f.log.roll?.mode).toBe('normal');
  });
  it('honors disabling the trait', () => {
    expect(roll('wis', { spell: true, disabled: true }).calls).toBe(1);
  });
  it('preserves spell origin for repeated saving throws on later turns', () => {
    const f = fixture();
    combatCommand(
      f.s,
      f.dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: f.s.combat.revision,
        kind: 'start',
        tokenIds: [f.c.id],
      }),
      () => 10,
    );
    addCondition(
      f.s,
      f.c.id,
      'charmed',
      'Magiczne zauroczenie',
      null,
      null,
      0,
      'wis',
      12,
      'start',
      ['spell-effect'],
    );
    beginTurn(f.s, f.c.id, () => 10);
    const check = f.s.combat.checks.find((c) => c.kind === 'condition')!;
    expect(check.spell).toBe(true);
    let n = 0;
    resolveCheck(f.s, f.player, check.id, 'normal', 'roll', () => (++n === 1 ? 3 : 18));
    expect(n).toBe(2);
    expect(check.success).toBe(true);
  });
  it('keeps mundane repeated effects mundane', () => {
    const f = fixture();
    combatCommand(
      f.s,
      f.dm,
      combatCommandSchema.parse({
        requestId: randomUUID(),
        revision: f.s.combat.revision,
        kind: 'start',
        tokenIds: [f.c.id],
      }),
      () => 10,
    );
    addCondition(
      f.s,
      f.c.id,
      'frightened',
      'Strach niemagiczny',
      null,
      null,
      0,
      'wis',
      12,
      'start',
    );
    beginTurn(f.s, f.c.id, () => 10);
    expect(f.s.combat.checks.find((c) => c.kind === 'condition')!.spell).toBe(false);
  });
  it('supports racial poison protection on damage-only poison saves', () => {
    const f = fixture('dwarf');
    expect(magicalSaveAdvantage(f.c, 'con', false, ['poison'])).toContain('Resilience');
    expect(magicalSaveAdvantage(f.c, 'con', false, ['fire'])).toBeNull();
  });
});

describe('spell preview fidelity', () => {
  it('deduplicates the actual Chill Touch SRD metadata', () => {
    const spell = referenceSpell(catalog.find((s) => s.id === 'chill-touch')!);
    const tags = spellTags(spell);
    expect(tags).toContain('school-necromancy');
    expect(tags).toContain('necrotic');
    expect(new Set(tags).size).toBe(tags.length);
  });
  it('shows edited character spell values instead of overwriting them with the SRD', () => {
    const ref = catalog.find((s) => s.id === 'fire-bolt')!,
      spell = spellSchema.parse({
        ...spellLibrary.find((s) => s.id === 'fire-bolt'),
        range: '321 stóp',
        castingTime: 'Bonus akcja',
        components: 'V',
        description: 'Własny wariant zaklęcia',
        duration: 'Dwie rundy',
      });
    const html = renderToStaticMarkup(createElement(SpellPreview, { spell, reference: ref }));
    expect(html).toContain('321 stóp');
    expect(html).toContain('Własny wariant zaklęcia');
    expect(html).toContain('Dwie rundy');
    expect(html).not.toContain('120 feet');
  });
});
