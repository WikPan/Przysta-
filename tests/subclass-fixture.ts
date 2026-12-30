import { generatedFeatures } from '../src/shared/character-build';
import { vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCampaign } from '../src/server/campaign';
import { combatCommand, combatCommandSchema, beginTurn } from '../src/server/combat-actions';

import { blankCharacter, spellLibrary, type Character } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import { applyProgression } from '../src/shared/rule-packs';
import { finishDevelopment } from '../src/server/development';
import { sheetActionSchema } from '../src/server/character-actions';
import { submitAction } from '../src/server/action-workflow';

export function setup(subclassId: string, level = 20, choices: Record<string, string[]> = {}) {
  const s = createCampaign(),
    dm = s.identities.find((x) => x.role === 'dm')!;
  const c = blankCharacter('lira', 'lira', 'Klara'),
    t = blankCharacter('kobold-1', 'dm', 'Cel');
  c.progression = progressionSchema.parse({
    raceId: 'human',
    choices,
    classes: [
      {
        classId:
          subclassId === 'wild-magic'
            ? 'sorcerer'
            : subclassId === 'moon'
              ? 'druid'
              : ['hunter', 'beast-master'].includes(subclassId)
                ? 'ranger'
                : ['berserker', 'totem-warrior'].includes(subclassId)
                  ? 'barbarian'
                  : ['shadow', 'open-hand', 'four-elements'].includes(subclassId)
                    ? 'monk'
                    : ['echo-knight', 'battle-master', 'champion', 'eldritch-knight'].includes(
                          subclassId,
                        )
                      ? 'fighter'
                      : ['assassin', 'thief', 'arcane-trickster'].includes(subclassId)
                        ? 'rogue'
                        : 'paladin',
        subclassId,
        level,
      },
    ],
  });
  c.abilities.cha = 18;
  applyProgression(c);
  finishDevelopment(c);
  generatedFeatures(c);
  applyProgression(c);
  for (const p of [c, t]) {
    p.hp = { current: 100, max: 100, temp: 0 };
    p.weapons = [
      {
        id: 'club',
        name: 'Club',
        ability: 'str',
        proficient: true,
        equipped: true,
        range: '5 stóp',
        attackBonus: 0,
        damage: { count: 1, sides: '6', bonus: 0, type: 'Bludgeoning' },
      },
    ];
  }
  c.spells = [
    ...c.spells,
    ...structuredClone(spellLibrary).filter((v) => !c.spells.some((w) => w.id === v.id)),
  ];
  c.spells = c.spells.filter((sp) => !['shield', 'counterspell'].includes(sp.id));
  c.spells.forEach((sp) => (sp.prepared = true));
  s.characters = [c, t];
  s.scene.tokens = s.scene.tokens.filter((x) => [c.id, t.id].includes(x.id));
  const a = s.scene.tokens.find((x) => x.id === c.id)!,
    b = s.scene.tokens.find((x) => x.id === t.id)!;
  Object.assign(a, { x: 504, y: 504 });
  Object.assign(b, { x: 552, y: 504 });
  s.settings.reviewRolls = false;
  s.settings.autoResolve = true;
  s.settings.actionApproval = false;
  const cmd = (v: object, d20 = () => 1) =>
    combatCommand(
      s,
      dm,
      combatCommandSchema.parse({ requestId: randomUUID(), revision: s.combat.revision, ...v }),
      d20,
      () => 3,
    );
  cmd(
    { kind: 'start', tokenIds: [c.id, t.id] },
    vi.fn().mockReturnValueOnce(20).mockReturnValue(1),
  );
  const turn = (p = c) => {
    s.combat.currentId = p.id;
    beginTurn(s, p.id, () => 1);
  };
  const use = (key: string, extra: object = {}, n = 1) =>
    cmd({ kind: 'domain', actorId: c.id, power: { key, ...extra } }, () => n);
  const attack = (who: Character = c, n = 15, extra: object = {}) => {
    const input = sheetActionSchema.parse({
      requestId: randomUUID(),
      characterId: who.id,
      kind: 'weapon',
      key: 'club',
      mode: 'normal',
      targetIds: [who === c ? t.id : c.id],
      targeted: true,
      combatRevision: s.combat.revision,
      ...extra,
    });
    submitAction(
      s,
      dm,
      input,
      () => n,
      () => 3,
    );
    return s.chat.find((e) => e.id === input.requestId)!;
  };
  const pool = (id = 'channel-divinity') => c.resources.find((r) => r.id === id)!.remaining;
  const target = { targets: [{ id: t.id }] };
  const cast = (key: string, slotLevel: number, opts: object = {}) =>
    attack(c, 15, { kind: 'spell', key, slotLevel, ...opts });
  return { cmd, dm, s, c, t, use, a, b, pool, attack, turn, target, cast };
}
