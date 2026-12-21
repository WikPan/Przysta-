import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Flame,
  Snowflake,
  Zap,
  Skull,
  Brain,
  Sun,
  Sword,
  ArrowUpRight,
  Hammer,
  FlaskConical,
  AudioLines,
  Orbit,
  Biohazard,
  ChevronDown,
  X,
  Shield,
  Gem,
  Crown,
  Footprints,
  Hand,
  Shirt,
  WandSparkles,
  Circle,
  Package,
} from 'lucide-react';
import { damageNames, damageTypes } from '../shared/progression-schema';
import { inventoryItemSchema } from '../shared/character-extras';
import { itemCatalog, type CatalogItem } from '../shared/item-catalog';
const styles = {
  fire: [Flame, '#ff9855'],
  cold: [Snowflake, '#8de7ff'],
  lightning: [Zap, '#ffde75'],
  necrotic: [Skull, '#c894f6'],
  psychic: [Brain, '#f596cd'],
  radiant: [Sun, '#ffe89a'],
  slashing: [Sword, '#ced4fa'],
  piercing: [ArrowUpRight, '#c1d9e8'],
  bludgeoning: [Hammer, '#dfba91'],
  acid: [FlaskConical, '#b3ed6a'],
  thunder: [AudioLines, '#bdabff'],
  force: [Orbit, '#95aaff'],
  poison: [Biohazard, '#69df9e'],
} as const;
const diePaths: Record<string, string> = {
  '4': 'M12 2L22 21H2Z',
  '6': 'M3 3H21V21H3Z',
  '8': 'M12 1L22 12L12 23L2 12Z',
  '10': 'M12 1L22 9L19 19L12 23L5 19L2 9Z',
  '12': 'M12 1L23 9L19 22H5L1 9Z',
  '20': 'M12 1L22 6V18L12 23L2 18V6ZM2 6H22L12 23L2 6',
};
export function SymbolIcon({ value }: { value: string }) {
  const style = styles[value as keyof typeof styles];
  if (style) {
    const [Icon, color] = style;
    return <Icon color={color} size={19} />;
  }
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden>
      <path d={diePaths[value]} stroke="#f3c27b" strokeWidth="1.5" fill="#192435" />
      <text
        x="12"
        y={value === '4' ? 17 : 15}
        textAnchor="middle"
        fill="#fff"
        stroke="#192435"
        strokeWidth="2"
        paintOrder="stroke"
        fontWeight="bold"
        fontSize="10"
      >
        {value}
      </text>
    </svg>
  );
}
export function Choice({
  value,
  label,
  change,
  die = false,
}: {
  value: string;
  label: string;
  change: (v: string) => void;
  die?: boolean;
}) {
  const [open, set] = useState(false);
  return (
    <>
      <button className="fc-choice" aria-label={label} onClick={() => set(true)}>
        <SymbolIcon value={value} />
        {die ? 'd' + value : damageNames[value]}
        <ChevronDown size={13} />
      </button>
      {open &&
        createPortal(
          <div
            className="fc-back"
            onClick={() => set(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                set(false);
              }
            }}
          >
            <section role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
              <header>
                {label}
                <button autoFocus aria-label="Zamknij wybór" onClick={() => set(false)}>
                  <X size={16} />
                </button>
              </header>
              <div>
                {(die ? Object.keys(diePaths) : damageTypes).map((d) => (
                  <button
                    key={d}
                    aria-pressed={d === value}
                    onClick={() => {
                      change(d);
                      set(false);
                    }}
                  >
                    <SymbolIcon value={d} />
                    {die ? 'd' + d : damageNames[d]}
                  </button>
                ))}
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
export const basics = [
  ['potion', 'Mikstura', FlaskConical],
  ['neck', 'Amulet', Gem],
  ['ring-left', 'Pierścień', Circle],
  ['cloak', 'Płaszcz', Shirt],
  ['head', 'Hełm', Crown],
  ['hands', 'Rękawice', Hand],
  ['feet', 'Buty', Footprints],
  ['belt', 'Pas', Circle],
  ['main-hand', 'Różdżka', WandSparkles],
  ['other', 'Przedmiot', Package],
] as const;
export function BaseIcon({ id }: { id: string }) {
  const Icon = basics.find(([key]) => id === key)?.[2] ?? Shield;
  return <Icon size={19} />;
}
export function basicItem(id: string): CatalogItem {
  const [slot, name] = basics.find(([key]) => key === id)!;
  return {
    item: inventoryItemSchema.parse({
      id: 'base-' + id,
      name,
      category: slot === 'potion' ? 'potion' : 'magic',
      slot: slot === 'potion' ? undefined : slot,
      quantity: 1,
      location: slot === 'potion' ? 'backpack' : 'equipment',
      tags: slot === 'potion' ? [] : [slot],
      description: '',
    }),
  };
}
export const armorBases = itemCatalog.filter(
  (x) =>
    x.item.id === 'shield' ||
    (x.armor && !x.item.magicItemId && !x.item.id.includes('plus-') && !x.item.name.includes('+')),
);
