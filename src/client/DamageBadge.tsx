import {
  Flame,
  Snowflake,
  Zap,
  Skull,
  Sun,
  Brain,
  Waves,
  Wind,
  FlaskConical,
  Swords,
  Hammer,
  MoveUpRight,
} from 'lucide-react';
import { damageKey, damageNames, damageTypes } from '../shared/progression-schema';

const icons = {
  fire: Flame,
  cold: Snowflake,
  lightning: Zap,
  necrotic: Skull,
  radiant: Sun,
  psychic: Brain,
  thunder: Waves,
  force: Wind,
  acid: FlaskConical,
  poison: FlaskConical,
  bludgeoning: Hammer,
  piercing: MoveUpRight,
  slashing: Swords,
};
export function DamageBadge({ type, amount }: { type: string; amount?: string }) {
  const key = damageKey(type),
    Icon = icons[key as keyof typeof icons] ?? Swords;
  return (
    <span className="damage-badge" data-damage={key}>
      <Icon size={12} />
      {amount && <b>{amount}</b>}
      {damageNames[key] ?? type}
    </span>
  );
}
export function DamageLegend() {
  return (
    <details className="damage-legend">
      <summary>Kolory typów obrażeń</summary>
      <div>
        {damageTypes.map((type) => (
          <DamageBadge key={type} type={type} />
        ))}
      </div>
      <p>Ikona i nazwa pozostają widoczne niezależnie od koloru.</p>
    </details>
  );
}
