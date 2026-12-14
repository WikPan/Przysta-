import { drawingVisible } from '../shared/drawing-visibility.js';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { Campaign, Identity } from '../shared/model.js';
import { annotationCommandSchema, type MapPing } from '../shared/table-tools.js';
import { fogReveals } from '../shared/encounter-schema.js';
import { RuleError } from './errors.js';
export function annotationCommand(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof annotationCommandSchema>,
): MapPing | undefined {
  const inside = (p: { x: number; y: number }) =>
    p.x >= 0 && p.y >= 0 && p.x <= state.scene.width && p.y <= state.scene.height;
  if (input.kind === 'ping') {
    if (
      !input.point ||
      !inside(input.point) ||
      (person.role !== 'dm' && !fogReveals(state.scene, input.point))
    )
      throw new RuleError('Wskaż widoczne miejsce mapy.');
    return {
      id: randomUUID(),
      by: person.name,
      ...input.point,
      color: input.color,
      at: Date.now(),
    };
  }
  if (input.kind === 'clear') {
    if (person.role !== 'dm') throw new RuleError('Całą warstwę rysunków czyści DM.');
    state.scene.drawings = [];
    return;
  }
  if (input.kind === 'remove') {
    const drawing = state.scene.drawings?.find((d) => d.id === input.id);
    if (!drawing || (person.role !== 'dm' && drawing.ownerId !== person.id))
      throw new RuleError('Możesz usunąć własny rysunek.');
    state.scene.drawings = state.scene.drawings?.filter((d) => d.id !== input.id);
    return;
  }
  if (
    !input.points ||
    input.points.some((p) => !inside(p)) ||
    (person.role !== 'dm' && !drawingVisible(state.scene, input.points))
  )
    throw new RuleError('Rysuj w widocznej części mapy.');
  if ((state.scene.drawings?.length ?? 0) >= 200)
    throw new RuleError('Limit 200 rysunków. Usuń niepotrzebne.');
  state.scene.drawings = [
    ...(state.scene.drawings ?? []),
    { id: input.requestId, ownerId: person.id, color: input.color, points: input.points, width: 3 },
  ];
}
