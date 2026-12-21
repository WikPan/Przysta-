import {
  FlaskConical,
  Package,
  Sword,
  ArrowUpRight,
  Shield,
  ScrollText,
  Backpack,
  WandSparkles,
  Diamond,
} from 'lucide-react';
const paths: Record<string, string> = {
  glaive: 'M5 30L21 10M18 11Q18 4 29 2Q29 11 22 14ZM15 14L20 18',
  halberd: 'M5 30L25 5M21 5L29 1L26 10M20 8Q16 10 11 6Q10 14 18 16L25 18L22 11Z',
  spear: 'M4 29L21 12M18 11L30 2L22 15Z M16 14L19 17',
  quarterstaff: 'M4 28L24 5L27 8L7 31ZM24 5Q17 5 20 1L26 2L30 7L27 8M9 22L13 25M15 15L19 18',
  mace: 'M5 29L19 14M15 13L16 6L23 3L29 9L26 16L20 17ZM16 6L26 16M5 25L10 29',
  morningstar: 'M4 29L18 15M18 6L21 1L24 6L30 7L27 12L28 17L22 16L18 20L16 15L11 12L16 9Z',
  flail: 'M6 29L11 10L14 11L9 30ZM12 10Q19 -4 24 11M20 12L25 10L29 15L25 21L19 18Z',
  trident: 'M4 29L24 7M17 3L12 12L21 20L30 13M13 12L23 3',
  greataxe: 'M5 30L25 4M20 8Q13 11 12 4Q6 10 10 17L20 12L16 22Q22 26 29 19Q20 18 24 12Z',
  battleaxe: 'M5 29L25 4M22 6L27 10L20 18Q16 13 10 15L7 8Q16 12 22 6Z',
  warhammer: 'M4 29L19 14M11 8L17 2L29 14L23 20ZM16 6L25 15',
  dagger: 'M7 25L14 18M9 14L18 23M13 15L26 7L17 20ZM5 24L8 27',
  longsword: 'M4 29L12 21M7 16L17 26M10 19L24 4L30 2L28 8L14 23ZM13 20L24 9',
  shortsword: 'M5 28L12 21M9 17L16 24M10 18L21 8L26 7L25 13L15 22Z',
  greatsword: 'M2 30L12 20M5 16L16 27M9 17L23 3L31 1L29 10L15 23ZM12 20L27 6M2 26L6 30',
  shortbow: 'M4 5Q27 3 27 28L4 5M3 29L24 8M17 8L24 8L24 15',
  scimitar: 'M4 29L12 20M7 16L16 25M10 18Q21 15 28 2Q29 19 14 22Z',
  whip: 'M5 29L14 18Q34 16 26 5Q17 -1 8 11Q5 16 2 13',
  crossbow: 'M6 29L26 6M7 11Q24 6 22 26L12 20Z M19 4L29 14',
  sling: 'M11 29Q3 19 14 7Q28 21 18 30M10 13Q18 20 22 10L16 3Z',
  club: 'M6 30L3 27L16 8Q22 -1 28 6Q32 13 23 16Z',
  rapier: 'M6 28L30 2M8 16Q2 26 15 26L19 22L9 15',
};
const alias: Record<string, string> = {
  javelin: 'spear',
  pike: 'spear',
  'light-hammer': 'warhammer',
  maul: 'warhammer',
  handaxe: 'battleaxe',
  longbow: 'shortbow',
  greatclub: 'club',
  sickle: 'scimitar',
  'war-pick': 'warhammer',
  lance: 'spear',
};
export function ForgeGlyph({ id, size = 22 }: { id: string; size?: number }) {
  const path = paths[id.includes('crossbow') ? 'crossbow' : (alias[id] ?? id)];
  if (path)
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    );
  const Icon =
    id.includes('arrow') || ['dart', 'ammunition', 'bolts', 'bullets'].includes(id)
      ? ArrowUpRight
      : id === 'potion' || id.includes('healing')
        ? FlaskConical
        : id === 'armor'
          ? Shield
          : id === 'magic'
            ? WandSparkles
            : id === 'gear'
              ? Backpack
              : id === 'component'
                ? ScrollText
                : id === 'ring'
                  ? Diamond
                  : id === 'weapon'
                    ? Sword
                    : Package;
  return <Icon size={size} />;
}
