import type { Character, Ability } from './characters.js';
import type { Progression } from './progression-schema.js';

export function ancestrySkills(p: Progression): string[] {
  return p.raceId === 'elf' ? ['perception'] : p.raceId === 'half-orc' ? ['intimidation'] : [];
}

export function ancestrySpells(
  p: Progression,
): { id: string; ability: Ability; level: number; daily: boolean }[] {
  const level = p.classes.reduce((n, c) => n + c.level, 0),
    values: { id: string; ability: Ability; level: number; daily: boolean }[] = [];
  const add = (id: string, ability: Ability, level = 0, daily = false) =>
    values.push({ id, ability, level, daily });
  if (p.raceId === 'elf' && p.subraceId === 'high' && p.choices.ancestryCantrip?.[0])
    add(p.choices.ancestryCantrip[0], 'int');
  if (p.raceId === 'gnome' && p.subraceId === 'forest') add('minor-illusion', 'int');
  if (p.raceId === 'elf' && p.subraceId === 'drow') {
    add('dancing-lights', 'cha');
    if (level >= 3) add('faerie-fire', 'cha', 1, true);
    if (level >= 5) add('darkness', 'cha', 2, true);
  }
  if (p.raceId === 'tiefling') {
    add('thaumaturgy', 'cha');
    if (level >= 3) add('hellish-rebuke', 'cha', 2, true);
    if (level >= 5) add('darkness', 'cha', 2, true);
  }
  return values;
}
export function ancestryCasting(c: Character, spellId: string) {
  return c.progression
    ? ancestrySpells(c.progression).find((s) => s.id === spellId.replace(/:ancestry$/, ''))
    : undefined;
}
export function applyAncestry(c: Character) {
  const p = c.progression;
  if (!p) return;
  const weapons =
    p.raceId === 'dwarf'
      ? ['Battleaxe', 'Handaxe', 'Light hammer', 'Warhammer']
      : p.raceId === 'elf'
        ? p.subraceId === 'drow'
          ? ['Rapier', 'Shortsword', 'Hand crossbow']
          : ['Longsword', 'Shortsword', 'Shortbow', 'Longbow']
        : [];
  c.proficiencies.weapons = [...new Set([...c.proficiencies.weapons, ...weapons])];
  if (p.raceId === 'dwarf' && p.subraceId === 'mountain')
    c.proficiencies.armor = [...new Set([...c.proficiencies.armor, 'Light armor', 'Medium armor'])];
  if (p.raceId === 'elf') c.skillRanks.perception = Math.max(1, c.skillRanks.perception ?? 0);
  if (p.raceId === 'half-orc')
    c.skillRanks.intimidation = Math.max(1, c.skillRanks.intimidation ?? 0);
  if (p.raceId === 'gnome' && p.subraceId === 'rock')
    c.proficiencies.tools = [...new Set([...c.proficiencies.tools, 'Narzędzia majsterkowicza'])];
  for (const s of ancestrySpells(p).filter((s) => s.daily)) {
    const id = `ancestry:${s.id}`;
    if (!c.resources.some((r) => r.id === id))
      c.resources.push({
        id,
        name: `Pochodzenie · ${s.id}`,
        max: 1,
        remaining: 1,
        recharge: 'long',
        recovery: '',
        cost: 'free',
        active: false,
        description: 'Jedno rzucenie na long rest, bez slotu, na określonym kręgu.',
        selections: [],
      });
  }
}

export function ancestryTraits(
  p: Progression,
): { id: string; name: string; description: string; advantageConditions?: string[] }[] {
  const traits: {
      id: string;
      name: string;
      description: string;
      advantageConditions?: string[];
    }[] = [],
    add = (id: string, name: string, description: string) => traits.push({ id, name, description });
  if (['dwarf', 'elf', 'gnome', 'half-elf', 'half-orc', 'tiefling'].includes(p.raceId))
    add(
      'darkvision',
      'Darkvision',
      `Widzenie w ciemności: ${p.raceId === 'elf' && p.subraceId === 'drow' ? 120 : 60} stóp. Widoczność mapy i oświetlenie ustala DM.`,
    );
  if (p.raceId === 'elf') {
    add(
      'trance',
      'Trance / Keen Senses',
      'Trance: 4 godziny. Biegłość Perception doliczona. Trance nie skraca automatycznie odpoczynku całej drużyny.',
    );
    if (p.subraceId === 'wood')
      add(
        'wood',
        'Fleet of Foot / Mask of the Wild',
        'Szybkość 35 stóp. Możliwość ukrycia przy lekkim przesłonięciu przez naturę ocenia DM.',
      );
    if (p.subraceId === 'drow')
      add(
        'sunlight',
        'Sunlight Sensitivity',
        'W bezpośrednim słońcu disadvantage na ataki i Perception oparte na wzroku. Wybierz disadvantage; aplikacja nie wykrywa słońca.',
      );
  }
  if (p.raceId === 'dwarf') {
    add(
      'stonecunning',
      'Stonecunning',
      'Podwójna biegłość History dotycząca kamieniarstwa: okoliczność i modyfikator zatwierdza DM.',
    );
    add(
      'dwarven-training',
      'Dwarven Training',
      p.subraceId === 'hill'
        ? 'Biegłości broni. Dwarven Toughness: +1 HP na każdy poziom, doliczone.'
        : 'Biegłości broni oraz lekkich i średnich pancerzy, doliczone.',
    );
  }
  if (p.raceId === 'halfling') {
    traits.push({
      id: 'brave',
      name: 'Brave',
      description: 'Advantage na save przeciw frightened.',
      advantageConditions: ['frightened'],
    });
    add(
      'lucky',
      'Halfling Lucky',
      'Jednorazowy automatyczny przerzut naturalnej 1 na atakach, save i testach cech.',
    );
    add(
      'nimble',
      'Halfling Nimbleness',
      'Możesz przechodzić przez przestrzeń większych stworzeń; blokady ruchu ocenia DM.',
    );
    if (p.subraceId === 'lightfoot')
      add(
        'naturally-stealthy',
        'Naturally Stealthy',
        'Możesz ukryć się za stworzeniem o rozmiar większym; zatwierdza DM.',
      );
  }
  if (p.raceId === 'gnome')
    add(
      'gnome-subrace',
      p.subraceId === 'rock'
        ? 'Artificer’s Lore / Tinker'
        : 'Natural Illusionist / Speak with Small Beasts',
      p.subraceId === 'rock'
        ? 'Biegłość narzędzi majsterkowicza doliczona. Specjalne testy wiedzy i budowę urządzeń rozlicza DM.'
        : 'Minor Illusion dodane, INT. Prosta komunikacja ze zwierzętami przez dźwięki i gesty: fabularnie z DM-em.',
    );
  return traits;
}
