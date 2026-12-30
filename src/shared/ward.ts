import { z } from 'zod';
export const traits = {
  animate: 'Latająca tarcza',
  impervious: 'Niewrażliwość niemagiczna',
  intercept: 'Przejmij atak dystansowy',
  attract: 'Przyciągaj pociski',
  missile: 'Odporność na pociski',
  displace: 'Przemieszczenie',
  transfer: 'Przenieś premię broni na KP',
  dragon: 'Smoczy oddech i strach',
  sense: 'Wykryj typ istoty',
  snare: 'Złap pocisk',
  mithral: 'Bez wymagań SIŁ i kary skradania',
  disease: 'Tłumienie chorób',
  rescue: 'Zamień porażkę w sukces',
  spellAdv: 'Przewaga przeciw czarom',
  single: 'Przewaga przeciw pojedynczemu czarowi',
  turn: 'Odbij na naturalnym 20',
  spellDis: 'Utrudnij ataki czarami',
  energy: 'Energia zaklęć',
  alert: 'Przewaga inicjatywy i percepcji',
  aura: 'Aura obronna',
  reveal: 'Wykryj niewidzialnych',
  break: 'Zniszcz po wyczerpaniu',
};
const num = (d = 0, m = 100) => z.number().int().min(0).max(m).default(d);
export const wardSchema = z.object({
  flags: z
    .array(z.enum(Object.keys(traits) as [keyof typeof traits, ...(keyof typeof traits)[]]))
    .default([]),
  ac: num(),
  ranged: num(),
  radius: num(5, 500),
  rounds: num(10, 14400),
  max: num(),
  restore: z.string().max(15).default(''),
  initial: num(0, 20),
  level: num(7, 9),
  bonus: num(1),
  dice: z.enum(['4', '6', '8', '10', '12', '20']).default('10'),
  variant: z.string().max(90).default(''),
  filter: z.string().max(90).default('dex'),
  kind: z.string().max(50).default('dragon'),
  miles: num(30),
  alignment: z.enum(['', 'good', 'neutral', 'evil']).default(''),
});
export type Ward = z.infer<typeof wardSchema>;
export const wardState = z.object({
  initialized: z.boolean().default(false),
  left: num(),
  total: num(),
  rounds: num(0, 14400),
  allocation: num(),
  used: z.boolean().default(false),
  hit: z.boolean().default(false),
  point: z.object({ x: z.number(), y: z.number(), altitude: z.number().optional() }).optional(),
});
export const wardChoice = z.object({
  op: z.enum(['activate', 'sense', 'initialize', 'snare', 'intercept', 'rescue', 'scan']),
  id: z.string().max(120),
  entry: z.string().max(120).default(''),
});
export const wardText = (p: Ward) =>
  [
    ...p.flags.map((f) => traits[f]),
    p.ranged ? 'KP dystans +' + p.ranged : '',
    p.ac ? 'KP bazowa ' + p.ac : '',
    p.max ? 'Pula ' + p.max : '',
    p.alignment,
  ]
    .filter(Boolean)
    .join(' · ');
