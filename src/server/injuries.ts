import { randomUUID } from 'node:crypto';
import type { Character } from '../shared/characters.js';
import type { Campaign } from '../shared/model.js';
import { regrowthSources, regrowthText, interruptRegrowth } from '../shared/regeneration.js';
import { audit } from './rules-runtime.js';
import { RuleError } from './errors.js';

export function losePart(state: Campaign, c: Character, part: string, die: (s: number) => number) {
  const injuries = (c.injuries ??= []);
  if (injuries.length >= 32) throw new RuleError('Limit 32 urazów na karcie.');
  injuries.push({ id: randomUUID(), part });
  c.revision++;
  audit(state, c.name + ' · utrata części ciała · ' + part, [c.id]);
  advanceInjuries(state, c, 0, die);
}

export function advanceInjuries(
  state: Campaign,
  c: Character,
  rounds: number,
  die: (s: number) => number,
) {
  if (!c.injuries?.length) return;
  if (!c.hp.current || c.lifeState === 'dead') {
    interruptRegrowth(c);
    return;
  }
  const sources = regrowthSources(c);
  c.injuries = c.injuries.filter((wound) => {
    const source = sources.find((s) => s.key === wound.source) ?? sources[0];
    if (!source) {
      wound.remaining = wound.duration;
      return true;
    }
    if (source.key !== wound.source || !wound.duration) {
      const { sides, bonus, unit } = source.rule;
      const rolled = sides ? die(sides) : 0;
      wound.source = source.key;
      wound.duration = (rolled + bonus) * { days: 14400, hours: 600, minutes: 10 }[unit];
      wound.remaining = wound.duration;
      const label = source.name + ' · ' + wound.part;
      audit(
        state,
        c.name +
          ' · ' +
          label +
          ' · odrastanie ' +
          regrowthText(source.rule) +
          ' · wynik ' +
          (rolled + bonus),
        [c.id],
        sides
          ? {
              label,
              mode: 'normal',
              dice: [rolled],
              bonus,
              result: rolled + bonus,
              formula: '1d' + sides + ' + ' + bonus,
              groups: [{ label, sides, dice: [rolled], bonus, sign: 1 }],
            }
          : undefined,
      );
    }
    c.revision++;
    wound.remaining = Math.max(0, (wound.remaining ?? wound.duration) - rounds);
    if (wound.remaining) return true;
    audit(
      state,
      c.name + ' · ' + wound.part + ' · odrośnięcie i pełna sprawność (' + source.name + ')',
      [c.id],
    );
    return false;
  });
}
