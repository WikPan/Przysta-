import { describe, it, expect } from 'vitest';
import { blankCharacter } from '../src/shared/characters';
import { progressionSchema } from '../src/shared/progression-schema';
import {
  applyDevelopment,
  featChoiceErrors,
  projectedDevelopmentScores,
} from '../src/shared/development';
import { applyFeatDevelopment, hitDieHealing } from '../src/shared/feat-development';
import { createCampaign } from '../src/server/campaign';
import { manageCharacter, manageSchema } from '../src/server/character-management';

function hero(feats: string[]) {
  const c = blankCharacter('feat-hero', 'dm', 'Ada');
  c.abilities = { str: 12, dex: 12, con: 15, int: 13, wis: 12, cha: 12 };
  c.progression = progressionSchema.parse({
    raceId: 'human',
    subraceId: 'variant',
    classes: [{ classId: 'fighter', level: 1 }],
    feats,
    choices: {
      guided: ['yes'],
      'feat:resilient': ['con'],
      'feat:linguist': ['Draconic', 'Sylvan', 'Infernal'],
      'feat:skilled': ['skill:arcana', 'skill:insight', 'tool:Przybory alchemika'],
    },
  });
  return c;
}
describe('feat choices and growth', () => {
  it.each(['resilient', 'durable', 'skilled', 'linguist'])(
    'creates and advances a legal fighter with %s without granting bonuses twice',
    (feat) => {
      const s = createCampaign(),
        dm = s.identities[0],
        template = hero([feat]),
        p = template.progression!;
      p.subraceId = 'standard';
      p.classes = [{ classId: 'fighter', level: 4, subclassId: 'champion' }];
      p.choices = {
        ...p.choices,
        skills: ['animalHandling', 'athletics'],
        background: ['soldier'],
        backgroundSkills: ['intimidation', 'perception'],
        languages: ['Draconic'],
        'bgTool:Zestaw': ['Kości do gry'],
        'asi:fighter:4': ['feat', feat],
        'feat:linguist': ['Abyssal', 'Celestial', 'Sylvan'],
      };
      const id = manageCharacter(
        s,
        dm,
        manageSchema.parse({
          kind: 'build',
          requestId: crypto.randomUUID(),
          name: `Feat ${feat}`,
          plan: p,
          abilities: template.abilities,
        }),
        () => 5,
      );
      const c = s.characters.find((c) => c.id === id)!;
      if (feat === 'resilient') expect(c.abilities.con).toBe(16);
      if (feat === 'durable') expect(c.hp.max).toBe(40);
      if (feat === 'skilled') expect(c.skillRanks.arcana).toBe(1);
      if (feat === 'linguist') expect(c.abilities.int).toBe(14);
      const scores = { ...c.abilities },
        next = structuredClone(c.progression!);
      next.classes[0].level = 5;
      manageCharacter(
        s,
        dm,
        manageSchema.parse({
          kind: 'advance',
          requestId: crypto.randomUUID(),
          characterId: id,
          revision: c.revision,
          plan: next,
        }),
        () => 5,
      );
      expect(c.abilities).toEqual(scores);
      expect(c.level).toBe(5);
    },
  );
  it('projects and applies Resilient only once and preserves its saving throw on advancement', () => {
    const c = hero(['resilient']);
    expect(projectedDevelopmentScores(c.progression!, c.abilities).con).toBe(16);
    applyDevelopment(c);
    expect(c.abilities.con).toBe(16);
    expect(c.saveProficiencies).toEqual(['con']);
    applyFeatDevelopment(c);
    expect(c.abilities.con).toBe(16);
    const old = structuredClone(c.progression!);
    c.progression!.classes[0].level = 2;
    applyDevelopment(c, old);
    expect(c.abilities.con).toBe(16);
    expect(c.saveProficiencies).toEqual(['con']);
    c.progression!.choices['feat:resilient'] = ['wis'];
    expect(() => applyDevelopment(c, old)).toThrow('zablokowane');
  });
  it('caps half-feat increases at 20 and stacks different feats on the same ability', () => {
    const c = hero(['resilient', 'durable']);
    c.abilities.con = 19;
    applyFeatDevelopment(c);
    expect(c.abilities.con).toBe(20);
    expect(c.saveProficiencies).toEqual(['con']);
    const enhanced = hero(['durable']);
    enhanced.abilities.con = 23;
    applyFeatDevelopment(enhanced);
    expect(enhanced.abilities.con).toBe(23);
  });
  it('preserves legacy attributes while adding a missing legacy feat choice', () => {
    const c = hero(['resilient']),
      old = structuredClone(c.progression!);
    old.choices['feat:resilient'] = [];
    applyFeatDevelopment(c, old);
    expect(c.abilities.con).toBe(15);
    expect(c.saveProficiencies).toEqual(['con']);
    expect(c.progression!.choices.appliedFeatStats).toContain('resilient');
  });
  it('adds Skilled skills and tools without reducing expertise or multiplying entries', () => {
    const c = hero(['skilled']);
    expect(featChoiceErrors(c.progression!)).toEqual([]);
    const tools = hero(['skilled']);
    tools.progression!.choices['feat:skilled'] = [
      'tool:Przybory kaligrafa',
      'tool:Narzędzia szewskie',
      'tool:Narzędzia szklarskie',
    ];
    expect(featChoiceErrors(tools.progression!)).toEqual([]);
    applyDevelopment(c);
    expect(c.skillRanks.arcana).toBe(1);
    expect(c.proficiencies.tools).toContain('Przybory alchemika');
    c.skillRanks.arcana = 2;
    applyFeatDevelopment(c);
    expect(c.skillRanks.arcana).toBe(2);
    expect(c.proficiencies.tools.filter((v) => v === 'Przybory alchemika')).toHaveLength(1);
  });
  it('rejects duplicate, invalid and already known choices', () => {
    const c = hero(['skilled', 'linguist', 'resilient']),
      p = c.progression!;
    p.choices.skills = ['arcana'];
    p.choices['feat:skilled'] = ['skill:arcana', 'skill:arcana', 'tool:fake'];
    p.choices['feat:linguist'] = ['Common', 'Sylvan', 'Sylvan'];
    p.choices['feat:resilient'] = ['invalid'];
    expect(featChoiceErrors(p)).toHaveLength(3);
    const known = hero(['skilled']);
    known.skillRanks.arcana = 1;
    expect(() => applyFeatDevelopment(known)).toThrow('już zna');
  });
  it('adds Linguist INT and languages once and keeps cipher adjudication manual', () => {
    const c = hero(['linguist']);
    applyDevelopment(c);
    expect(c.abilities.int).toBe(14);
    expect(c.languages).toEqual(expect.arrayContaining(['Draconic', 'Sylvan', 'Infernal']));
    applyFeatDevelopment(c);
    expect(c.abilities.int).toBe(14);
    expect(c.languages.filter((v) => v === 'Sylvan')).toHaveLength(1);
  });
});
describe('Durable short rest', () => {
  it('uses the post-CON minimum per Hit Die, including negative CON, without inventing a die result', () => {
    const c = hero(['durable']);
    c.abilities.con = 18;
    expect(hitDieHealing(c, 1)).toEqual({ amount: 8, minimum: 8, bonus: 4 });
    expect(hitDieHealing(c, 10).amount).toBe(14);
    c.abilities.con = 7;
    expect(hitDieHealing(c, 1).amount).toBe(2);
    c.progression!.feats = [];
    expect(hitDieHealing(c, 1).amount).toBe(0);
  });
  it('spends each die, caps HP and logs the actual face and minimum', () => {
    const s = createCampaign(),
      c = hero(['durable']);
    c.abilities.con = 18;
    c.hp = { max: 50, current: 1, temp: 0 };
    c.hitDice = [{ classId: 'fighter', sides: 10, max: 2, remaining: 2 }];
    s.characters = [c];
    manageCharacter(
      s,
      s.identities[0],
      manageSchema.parse({
        kind: 'rest',
        requestId: crypto.randomUUID(),
        characterId: c.id,
        rest: 'short',
        hitDiceSpend: { fighter: 2 },
      }),
      () => 1,
    );
    expect(c.hp.current).toBe(17);
    expect(c.hitDice[0].remaining).toBe(0);
    expect(s.chat.filter((e) => e.roll).map((e) => e.roll!.dice)).toEqual([[1], [1]]);
    expect(s.chat.filter((e) => e.roll).every((e) => e.roll!.detail?.includes('minimum 8'))).toBe(
      true,
    );
  });
});
