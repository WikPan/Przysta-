import { spellLibrary } from '../shared/characters';
import { referenceSpell, type ReferenceSpell } from '../shared/spell-reference';
import { schoolKey } from '../shared/spell-schools';
import { ArcaneSigil } from './ArcaneSigil';
import { spellMotif } from '../shared/iconography';
import {
  Flame,
  Snowflake,
  Zap,
  Focus,
  PawPrint,
  BookOpen,
  Shapes,
  Heart,
  Shield,
  Swords,
  Sparkles,
  Clock,
  Eye,
  Skull,
  WandSparkles,
  FlaskConical,
  Wind,
  Sun,
  Brain,
  Waves,
  Hammer,
  MoveUpRight,
} from 'lucide-react';
import type { Spell } from '../shared/characters';
import { spellTags, spellTagNames, normalizeSpellTags } from '../shared/spell-tags';
const icons: Record<string, typeof Flame> = {
  bludgeoning: Hammer,
  piercing: MoveUpRight,
  slashing: Swords,
  psychic: Brain,
  thunder: Waves,
  acid: FlaskConical,
  poison: FlaskConical,
  necrotic: Skull,
  radiant: Sun,
  force: Wind,
  'school-illusion': Eye,
  'school-necromancy': Skull,
  'school-abjuration': Shield,
  'school-divination': Eye,
  'school-enchantment': Heart,
  'school-transmutation': WandSparkles,
  'school-conjuration': PawPrint,
  'school-evocation': Zap,
  fire: Flame,
  cold: Snowflake,
  lightning: Zap,
  concentration: Focus,
  summon: PawPrint,
  ritual: BookOpen,
  area: Shapes,
  healing: Heart,
  save: Shield,
  attack: Swords,
  persistent: Clock,
};
export function SpellTags({
  spell,
  tags,
  compact = false,
}: {
  spell?: Spell;
  tags?: string[];
  compact?: boolean;
}) {
  const values = spell
    ? spellTags({ ...spell, tags: [...(spell.tags ?? []), ...(tags ?? [])] })
    : normalizeSpellTags(tags ?? []);
  return (
    <span
      className={`spell-tags ${compact ? 'compact' : ''}`}
      title={values.map((v) => spellTagNames[v] ?? v).join(' · ')}
    >
      {values.slice(0, compact ? 3 : 6).map((tag) => {
        const Icon = icons[tag] ?? Sparkles;
        return (
          <span
            key={tag}
            className={`spell-tag tag-${tag}`}
            data-tag={tag}
            title={
              tag.startsWith('school-')
                ? `Szkoła magii: ${spellTagNames[tag] ?? tag}`
                : [
                      'bludgeoning',
                      'piercing',
                      'slashing',
                      'fire',
                      'cold',
                      'necrotic',
                      'poison',
                      'acid',
                      'radiant',
                      'force',
                      'psychic',
                      'thunder',
                      'lightning',
                    ].includes(tag)
                  ? `Typ obrażeń: ${spellTagNames[tag]}`
                  : (spellTagNames[tag] ?? tag)
            }
          >
            <Icon size={11} />
            {!compact && (spellTagNames[tag] ?? tag)}
          </span>
        );
      })}
      {values.length > (compact ? 3 : 6) && (
        <span className="spell-tag">+{values.length - (compact ? 3 : 6)}</span>
      )}
    </span>
  );
}

export function SpellSigil({ spell }: { spell: Spell }) {
  const tags = spellTags(spell),
    tag =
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
      tags.find((t) => t.startsWith('school-')) ??
      'magic',
    identity = spell.canonicalId ?? spell.id;
  return (
    <ArcaneSigil
      identity={identity}
      tag={tag}
      motif={spellMotif(identity, tags.includes('healing') ? 'healing' : tag)}
      label={spell.name}
    />
  );
}

export function SpellChoiceSigil({
  choice,
  reference,
}: {
  choice: { id: string; name: string; school?: string };
  reference?: ReferenceSpell;
}) {
  const known =
    spellLibrary.find((s) => s.id === choice.id) ??
    (reference ? referenceSpell(reference) : undefined);
  if (known) return <SpellSigil spell={known} />;
  const tag = `school-${schoolKey(choice.school ?? '')}`;
  return (
    <ArcaneSigil
      identity={choice.id}
      motif={spellMotif(choice.id, tag)}
      tag={tag}
      label={choice.name}
    />
  );
}
