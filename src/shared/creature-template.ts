import { z } from 'zod';
const bounded = z.number().int().min(-30).max(30);
export const diceSpecSchema = z.object({
  count: z.number().int().min(0).max(40),
  sides: z.enum(['4', '6', '8', '10', '12', '20']),
  bonus: bounded,
  type: z.string().max(40),
  minimum: z.number().int().min(0).max(1).optional(),
});
export const weaponSchema = z.object({
  tags: z.array(z.string().trim().min(1).max(60)).max(40).optional(),
  baseType: z.string().max(80).optional(),
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(60),
  ability: z.enum(['str', 'dex', 'finesse']),
  proficient: z.boolean(),
  equipped: z.boolean(),
  attackBonus: bounded,
  damage: diceSpecSchema,
  extraDamage: diceSpecSchema.optional(),
  additionalDamage: z.array(diceSpecSchema).optional(),
  range: z.string().max(60),
  magical: z.boolean().optional(),
  pactWeapon: z.boolean().optional(),
  heavy: z.boolean().optional(),
  ranged: z.boolean().optional(),
  ammunition: z.enum(['arrows', 'bolts', 'bullets']).optional(),
});
import { damageTypes } from './progression-schema.js';
export const creatureTemplateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  hp: z.number().int().min(1).max(9999),
  ac: z.number().int().min(0).max(30),
  speed: z.number().int().min(0).max(300),
  abilities: z.object({
    str: z.number().int().min(1).max(30),
    dex: z.number().int().min(1).max(30),
    con: z.number().int().min(1).max(30),
    int: z.number().int().min(1).max(30),
    wis: z.number().int().min(1).max(30),
    cha: z.number().int().min(1).max(30),
  }),
  weapons: z.array(weaponSchema).max(20),
  description: z.string().max(3000),
  resistances: z.array(z.enum(damageTypes)).max(13).default([]),
  nonmagicalResistances: z.array(z.enum(damageTypes)).max(13).default([]),
});

export type CreatureTemplate = z.infer<typeof creatureTemplateSchema>;
