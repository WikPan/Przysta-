import { readFileSync } from 'node:fs';
import type { Character } from '../shared/characters.js';
import type { Progression } from '../shared/progression-schema.js';
import { applyDevelopment } from '../shared/development.js';
import { RuleError } from './errors.js';
import { installDevelopmentSpells } from '../shared/development-spells.js';
import type { ReferenceSpell } from '../shared/spell-reference.js';
export const catalog: ReferenceSpell[] = JSON.parse(
  readFileSync(new URL('../../public/compendium/srd-spells.json', import.meta.url), 'utf8'),
);
export function finishDevelopment(c: Character, old?: Progression | null) {
  try {
    applyDevelopment(c, old);
  } catch (error) {
    throw new RuleError((error as Error).message);
  }
  installDevelopmentSpells(c, catalog, old);
}
