import { z } from 'zod';
const n = (max: number, d = 0) => z.number().int().min(0).max(max).default(d);
export const bondSchema = z.object({
  training: z.enum(['none', 'simple', 'martial', 'medium', 'wind']).default('none'),
  perCharge: z.boolean().default(false),
  bothActions: z.boolean().default(false),
  slotCount: n(10),
  slotLevel: n(9, 5),
  backlash: n(20),
  days: n(365),
  wait: n(5256000),
  buildDays: n(365),
  gold: n(1000000),
  building: n(5256000),
  dice: n(5),
  sides: z.enum(['4', '6', '8', '10', '12']).default('4'),
  count: n(25, 1),
  group: z.array(z.string().max(42)).max(32).default([]),
  control: z.enum(['normal', 'focus', 'release', 'dm', 'bottle']).default('normal'),
  end: z.enum(['time', 'dawn', 'indefinite']).default('time'),
  parallel: z.boolean().default(false),
  breaks: z.boolean().default(false),
  consume: z.boolean().default(false),
  bonusReturn: z.boolean().default(false),
  refillReturn: z.boolean().default(false),
  order: z.enum(['free', 'bonus']).default('free'),
  range: n(1000),
  restoreDie: n(20),
  rolls: n(100),
  result: n(100),
  multi: z.number().int().min(1).max(8).default(1),
  flight: z.boolean().default(false),
  requirement: z.string().max(120).default(''),
  progress: n(14400),
});
export type Bond = z.infer<typeof bondSchema>;
export const bondLabel = (b: Bond) =>
  [
    b.group.length ? 'losowanie z ' + b.group.length + ' form' : '',
    b.dice ? b.dice + 'k' + b.sides + ' + ' + b.count : b.count > 1 ? b.count + ' istot' : '',
    b.days ? b.days + ' dni odnowy' : '',
    b.end === 'dawn' ? 'do świtu' : b.end === 'indefinite' ? 'bezterminowo' : '',
    b.control === 'focus' || b.control === 'release' ? 'koncentracja' : '',
    b.requirement,
  ]
    .filter(Boolean)
    .join(' · ');

import type { Character } from './characters.js';
export function bondTraining(c: Character, b: Bond) {
  const prof = c.proficiencies;
  switch (b.training) {
    case 'simple':
      return prof.weapons.some((v) => /prosta|simple/i.test(v));
    case 'martial':
      return prof.weapons.some((v) => /bojowa|żołnierska|martial/i.test(v));
    case 'medium':
      return prof.armor.some((v) => /średni|medium/i.test(v));
    case 'wind':
      return prof.tools.some((v) =>
        /dęt|wind|flet|flute|pipes|piszczał|horn|róg|shawm|szałamaj|bagpipes|dudy|pan flute/i.test(
          v,
        ),
      );
    default:
      return true;
  }
}
