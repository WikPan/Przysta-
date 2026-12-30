import { spell, type Spell } from './characters.js';
import { groundNames, type GroundKind } from './weather.js';
export const casts = {
  action: 'Akcja',
  bonus: 'Akcja dodatkowa',
  reaction: 'Reakcja',
  free: 'Bez akcji',
};
export const patterns = {
  attack: 'Atak zaklęciem',
  save: 'Rzut obronny',
  healing: 'Leczenie',
  utility: 'Kontrola',
};
export function newSpell(id: string) {
  return spell({
    id,
    name: '',
    description: '',
    kind: 'attack',
    level: 1,
    automation: 'automatic',
    dice: { count: 1, sides: '6', bonus: 0, type: 'fire' },
  });
}
export function terrainOf(s: Spell) {
  return (Object.keys(groundNames) as GroundKind[]).find((k) =>
    s.effectTags.includes('terrain-' + k),
  );
}
export function setTerrain(s: Spell, kind?: GroundKind, dc = 10): Spell {
  const tags = s.effectTags.filter((t) => !t.startsWith('terrain-') && !t.startsWith('slip-'));
  if (!kind) return { ...s, effectTags: tags, targeting: { ...s.targeting, persistent: false } };
  return {
    ...s,
    kind: s.kind === 'attack' ? 'save' : s.kind,
    concentration: true,
    durationRounds: s.durationRounds || 10,
    targeting: {
      ...s.targeting,
      kind: 'area',
      persistent: true,
      shape: s.targeting.shape === 'cube' ? 'cube' : 'circle',
    },
    effectTags: [...tags, 'terrain-' + kind, ...(kind === 'ice' ? ['slip-' + dc] : [])],
  };
}
export function readySpell(s: Spell): Spell {
  const utility = s.kind === 'utility';
  return {
    ...s,
    effectTags: [
      ...s.effectTags.filter((t) => t !== 'magical-sleep'),
      ...(s.condition === 'unconscious' ? ['magical-sleep'] : []),
    ],
    name: s.name.trim(),
    prepared: true,
    automation: 'automatic',
    castingTime: casts[s.cost],
    range:
      s.targeting.kind === 'self'
        ? 'Na siebie'
        : s.range === 'Dotyk' && s.targeting.rangeFeet === 5
          ? 'Dotyk'
          : s.targeting.rangeFeet + ' stóp',
    duration: s.durationRounds ? s.durationRounds + ' rund' : 'Natychmiast',
    dice: utility ? { count: 0, sides: '6', type: '', bonus: 0 } : s.dice,
    upcastDice: utility || !s.level ? 0 : s.upcastDice,
    scaleCantrip: !utility && !s.level && s.scaleCantrip,
    addAbility: !utility && s.addAbility,
    repeatSave: s.kind === 'save' && !!s.condition && s.repeatSave,
    saveHalf: s.kind === 'save' && s.saveHalf,
  };
}
