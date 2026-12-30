import { parseDiceExpression } from './dice.js';
import { z } from 'zod';
import { damageTypes } from './progression-schema.js';
import type { Character } from './characters.js';
export const strikeKinds = {
  damage: 'Obrażenia i stan',
  slay: 'Zniszczenie celu',
  drain: 'Kradzież życia',
  wound: 'Kumulowane rany',
  sever: 'Ścięcie lub obrażenia',
  enhance: 'Premia przeciw typowi',
  mark: 'Przysięga',
  bonus: 'Dodatkowy atak',
  dance: 'Latająca broń',
  throw: 'Rzut bronią',
  line: 'Wyładowanie w linii',
  blast: 'Fala po trafieniu',
  aura: 'Aura obronna',
  quench: 'Gaszenie ognia',
  beam: 'Regulowane ostrze',
  ram: 'Taran dystansowy',
};
export type StrikeKind = keyof typeof strikeKinds;
export const strikeTriggers = {
  hit: 'Trafienie',
  critical: 'Krytyk',
  twenty: 'Naturalne 20',
  armed: 'Po aktywacji ostrza',
  spend: 'Wydaj ładunki po trafieniu',
  thrown: 'Atak rzutem',
};
const int = (n: number, max = 1000) => z.number().int().min(0).max(max).default(n);
export const strikeRule = z.object({
  kind: z.enum(Object.keys(strikeKinds) as [StrikeKind, ...StrikeKind[]]),
  trigger: z
    .enum(
      Object.keys(strikeTriggers) as [
        keyof typeof strikeTriggers,
        ...(keyof typeof strikeTriggers)[],
      ],
    )
    .default('hit'),
  targets: z.string().max(100).default(''),
  except: z.string().max(100).default(''),
  count: int(1, 20),
  sides: z.enum(['4', '6', '8', '10', '12', '20']).default('6'),
  damage: z.enum(damageTypes).default('fire'),
  save: z.enum(['none', 'str', 'dex', 'con', 'int', 'wis', 'cha']).default('none'),
  dc: int(15, 40),
  fullOnSave: z.boolean().default(false),
  half: z.boolean().default(false),
  status: z
    .enum(['none', 'poisoned', 'prone', 'frightened', 'stunned', 'weak', 'restrained', 'blinded'])
    .default('none'),
  rounds: int(10, 14400),
  threshold: int(0, 9999),
  after: z.boolean().default(false),
  fear: z.boolean().default(false),
  radius: int(30),
  value: int(1, 100),
  limit: int(1, 20),
  returns: z.boolean().default(false),
  ignoreResistance: z.boolean().default(false),
  consumeKill: z.boolean().default(false),
});
export type Strike = z.infer<typeof strikeRule>;
export function chargeFormula(v: string) {
  if (/^\d{1,3}$/.test(v)) return Number(v);
  parseDiceExpression(v);
  return v;
}
export const arsenalSchema = z.object({
  rules: z.array(strikeRule).min(1).max(12),
  max: int(0, 100),
  recovery: z.string().max(20).default(''),
  initial: z.string().max(20).default(''),
  burnout: z.boolean().default(false),
  ancestry: z.string().max(80).default(''),
  requires: z.string().max(120).default(''),
});
export type Arsenal = z.infer<typeof arsenalSchema>;
export const chargeState = z.object({
  remaining: int(0, 100),
  mark: z.string().optional(),
  days: int(0),
  dances: int(0),
  x: z.number().optional(),
  y: z.number().optional(),
  broken: z.boolean().optional(),
});
export const strikeInput = z.object({
  mode: z
    .enum(['normal', 'throw', 'mark', 'bonus', 'dance', 'ram', 'line', 'blast'])
    .default('normal'),
  spend: int(0, 20),
  wound: z.boolean().default(true),
  immune: z.boolean().default(false),
});
export const matchesStrike = (p: Strike, c: Character, tags: string[]) => {
  const match = (v: string) =>
    v
      .split(',')
      .some((t) => [...tags, c.creatureType].includes(t.trim().toLowerCase()) && t.trim() !== '');
  return (!p.targets || match(p.targets)) && !match(p.except);
};
export function requirements(c: Character, requires: string) {
  return requires
    .split(',')
    .every(
      (t) =>
        !t.trim() ||
        c.inventory.some(
          (i) =>
            i.quantity &&
            i.equipped &&
            i.location === 'equipment' &&
            !i.stowedAt &&
            (i.magicItemId ?? i.id).startsWith(t.trim()),
        ),
    );
}
export function armSummary(r: Strike) {
  return [
    strikeKinds[r.kind],
    r.targets,
    r.except ? 'oprócz ' + r.except : '',
    r.trigger !== 'hit' ? strikeTriggers[r.trigger] : '',
    r.count && ['damage', 'line', 'sever', 'drain', 'wound', 'mark', 'ram'].includes(r.kind)
      ? r.count + 'd' + r.sides + ' ' + r.damage
      : '',
    r.save !== 'none' ? r.save.toUpperCase() + ' ST ' + r.dc : '',
    r.threshold ? 'HP ≤ ' + r.threshold : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
