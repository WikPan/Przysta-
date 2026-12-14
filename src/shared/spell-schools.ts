export const spellSchools = [
  ['abjuration', 'Abjuration', 'Odpychanie'],
  ['conjuration', 'Conjuration', 'Przywoływanie'],
  ['divination', 'Divination', 'Wieszczenie'],
  ['enchantment', 'Enchantment', 'Uroki'],
  ['evocation', 'Evocation', 'Wywoływanie'],
  ['illusion', 'Illusion', 'Iluzje'],
  ['necromancy', 'Necromancy', 'Nekromancja'],
  ['transmutation', 'Transmutation', 'Przemiany'],
] as const;
export function schoolKey(value: unknown) {
  const text = String(value ?? '').toLowerCase();
  return (
    spellSchools.find(
      ([, en, pl]) => text.includes(en.toLowerCase()) || text.includes(pl.toLowerCase()),
    )?.[0] ?? text
  );
}
