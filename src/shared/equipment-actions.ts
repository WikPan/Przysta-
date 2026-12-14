import type { Character, Weapon } from './characters.js';
export function improvisedWeapon(c: Character, itemId: string): Weapon | undefined {
  const item = c.inventory.find(
    (i) => i.id === itemId && i.quantity > 0 && i.tags?.includes('improvised'),
  );
  return item
    ? {
        id: `improvised:${item.id}`,
        name: `Rzut: ${item.name}`,
        ability: 'str',
        proficient: !!c.progression?.feats.includes('tavern-brawler'),
        equipped: true,
        attackBonus: 0,
        damage: { count: 1, sides: '4', bonus: 0, type: 'Obuchowe' },
        range: '20/60 stóp',
        ranged: true,
      }
    : undefined;
}
