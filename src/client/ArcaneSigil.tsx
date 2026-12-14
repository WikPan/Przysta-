import { sigilSeed, sigilMotifs, type SigilMotif } from '../shared/iconography';
import type { InventoryItem } from '../shared/character-extras';
import './sigils.css';
export function ArcaneSigil({
  identity,
  motif,
  tag,
  label,
}: {
  identity: string;
  motif: SigilMotif;
  tag: string;
  label: string;
}) {
  const seed = sigilSeed(identity);
  return (
    <span className="spell-sigil arcane-sigil" data-tag={tag} data-sigil={identity} title={label}>
      <svg
        viewBox="0 0 64 64"
        role="img"
        aria-label={label}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="12"
          fill="currentColor"
          fillOpacity=".07"
          strokeOpacity=".25"
        />
        <circle cx="32" cy="32" r="28" strokeOpacity=".22" strokeWidth=".6" />
        {Array.from({ length: 32 }, (_, i) => {
          const a = (i * Math.PI) / 16,
            r = (seed >>> i) & 1 ? 28 : 26.8;
          return (
            <path
              key={i}
              d={`M${32 + Math.cos(a) * 25.8} ${32 + Math.sin(a) * 25.8}L${32 + Math.cos(a) * r} ${32 + Math.sin(a) * r}`}
              strokeWidth={(seed >>> i) & 1 ? 1.8 : 0.6}
              strokeOpacity=".7"
            />
          );
        })}
        <g transform="translate(6.4 6.4) scale(.8)">
          <path d={sigilMotifs[motif]} fill="currentColor" fillOpacity=".13" />
        </g>
      </svg>
    </span>
  );
}
export function ItemSigil({ item }: { item: InventoryItem }) {
  const tags = item.tags ?? [],
    name = item.magicItemId ?? item.id;
  const motif: SigilMotif = tags.includes('wand')
    ? 'wand'
    : tags.includes('ring') || item.slot?.startsWith('ring-')
      ? 'ring'
      : item.category === 'potion'
        ? 'potion'
        : item.category === 'weapon'
          ? 'sword'
          : item.category === 'armor'
            ? 'armor'
            : item.slot === 'cloak'
              ? 'wing'
              : 'star';
  const tag =
    tags.find((t) =>
      [
        'fire',
        'cold',
        'lightning',
        'acid',
        'poison',
        'necrotic',
        'radiant',
        'force',
        'psychic',
        'thunder',
      ].includes(t),
    ) ??
    (item.category === 'potion'
      ? 'healing'
      : item.category === 'weapon'
        ? 'school-evocation'
        : 'school-abjuration');
  return (
    <span aria-hidden="true">
      <ArcaneSigil
        identity={`item:${name}`}
        motif={motif}
        tag={tag}
        label={`Ikona przedmiotu: ${item.name}`}
      />
    </span>
  );
}
