import type { Character, Weapon } from './characters.js';
export function techniqueWeapon(c: Character, key: string): Weapon | undefined {
  const level = c.progression?.classes.find((p) => p.classId === 'monk')?.level ?? 0;
  const stone = key === 'scene-stone',
    unarmed = key === 'basic-unarmed',
    flat = unarmed && !level && !c.progression?.feats.includes('tavern-brawler');
  if (!stone && !unarmed && !(level >= 2 && key === 'ki-strike')) return;
  return {
    id: key,
    name: unarmed ? 'Cios bez broni' : stone ? 'Kamień z otoczenia' : 'Flurry of Blows · cios',
    ability: stone || (unarmed && !level) ? 'str' : 'finesse',
    equipped: true,
    proficient: !stone || !!c.progression?.feats.includes('tavern-brawler'),
    attackBonus: 0,
    damage: {
      count: flat ? 0 : 1,
      sides: stone || level < 5 ? '4' : level < 11 ? '6' : level < 17 ? '8' : '10',
      bonus: flat ? 1 : 0,
      type: 'Obuchowe',
    },
    range: stone ? '20/60 stóp' : '5 stóp',
    ranged: stone,
    magical: !stone && level >= 6,
  };
}
export function improvisedWeapon(c: Character, itemId: string): Weapon | undefined {
  const item = c.inventory.find(
    (i) =>
      i.id === itemId &&
      i.quantity > 0 &&
      (i.tags?.includes('improvised') || i.tags?.includes('thrown')),
  );
  if (item?.tags?.includes('thrown')) {
    const weapon = c.weapons.find((w) => w.id === item.id);
    if (weapon)
      return {
        ...weapon,
        ranged: true,
        range: weapon.baseType === 'javelin' ? '30/120 stóp' : '20/60 stóp',
        ammunition: undefined,
      };
  }
  return item
    ? {
        id: `improvised:${item.id}`,
        name: `Rzut: ${item.name}`,
        ability: 'str',
        proficient: item.tags?.includes('handaxe')
          ? c.proficiencies.weapons.some((v) => /simple|prost|handaxe|siekier/i.test(v))
          : !!c.progression?.feats.includes('tavern-brawler'),
        equipped: true,
        attackBonus: 0,
        damage: item.tags?.includes('handaxe')
          ? { count: 1, sides: '6', bonus: 0, type: 'Sieczne' }
          : { count: 1, sides: '4', bonus: 0, type: 'Obuchowe' },
        range: '20/60 stóp',
        ranged: true,
      }
    : undefined;
}
