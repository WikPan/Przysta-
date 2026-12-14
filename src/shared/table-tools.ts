import { z } from 'zod';
import { inventoryItemSchema } from './character-extras.js';
import { weaponSchema } from './characters.js';
export const drawingSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  points: z
    .array(z.object({ x: z.number().finite(), y: z.number().finite() }))
    .min(2)
    .max(200),
  width: z.number().min(1).max(12).default(3),
});
export const annotationCommandSchema = z.object({
  requestId: z.string().uuid(),
  kind: z.enum(['draw', 'remove', 'clear', 'ping']),
  id: z.string().uuid().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default('#60bcd0'),
  points: drawingSchema.shape.points.optional(),
  point: z.object({ x: z.number().finite(), y: z.number().finite() }).optional(),
});
export type MapPing = { id: string; by: string; x: number; y: number; color: string; at: number };
export const shopOfferSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  priceGP: z.number().min(0).max(1000000).multipleOf(0.01),
  stock: z.number().int().min(0).max(9999),
  item: inventoryItemSchema,
  weapon: weaponSchema.optional(),
});
export const shopOrderSchema = z.object({
  id: z.string().uuid(),
  buyerId: z.string(),
  characterId: z.string(),
  offerId: z.string().uuid(),
  name: z.string(),
  quantity: z.number().int().min(1).max(99),
  unitPriceGP: z.number().min(0).max(1000000),
  status: z.enum(['pending', 'quoted', 'paid', 'cancelled']),
  note: z.string().max(200).default(''),
});
export const shopSchema = z.object({
  open: z.boolean().default(false),
  name: z.string().min(1).max(80).default('Sklep przy stole'),
  offers: z.array(shopOfferSchema).max(80).default([]),
  orders: z.array(shopOrderSchema).max(200).default([]),
});
export type Shop = z.infer<typeof shopSchema>;
export const shopCommandSchema = z.object({
  requestId: z.string().uuid(),
  kind: z.enum(['toggle', 'offer', 'remove', 'buy', 'quote', 'accept', 'approve', 'cancel']),
  open: z.boolean().optional(),
  name: z.string().min(1).max(80).optional(),
  offer: shopOfferSchema.optional(),
  id: z.string().uuid().optional(),
  characterId: z.string().max(80).optional(),
  quantity: z.number().int().min(1).max(99).default(1),
  priceGP: z.number().min(0).max(1000000).multipleOf(0.01).optional(),
  note: z.string().max(200).default(''),
});
