import { useEffect, useState } from 'react';
import { spellLibrary, type Spell } from '../shared/characters';
import { referenceSpell, type ReferenceSpell } from '../shared/spell-reference';
import { spellTagNames } from '../shared/spell-tags';
import { schoolKey } from '../shared/spell-schools';
import { damageKey, damageNames } from '../shared/progression-schema';
import { SpellTags } from './SpellTags';
let cache: Map<string, ReferenceSpell> | undefined,
  pending: Promise<Map<string, ReferenceSpell>> | undefined;
export function useSpellReferences() {
  const [catalog, setCatalog] = useState(cache);
  useEffect(() => {
    let active = true;
    pending ??= import('../../public/compendium/srd-spells.json')
      .then((m) => (cache = new Map((m.default as ReferenceSpell[]).map((s) => [s.id, s]))))
      .catch(() => new Map());
    void pending.then((value) => {
      if (active) setCatalog(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return catalog;
}
export function SpellPreview({
  spell,
  choice,
  reference,
}: {
  spell?: Spell;
  choice?: { id: string; name: string; level?: number; school?: string };
  reference?: ReferenceSpell;
}) {
  const catalog = useSpellReferences(),
    id = spell?.canonicalId ?? spell?.id.split(':')[0] ?? choice?.id ?? '',
    ref = reference ?? catalog?.get(id),
    known =
      spell ?? spellLibrary.find((s) => s.id === id) ?? (ref ? referenceSpell(ref) : undefined);
  if (!known)
    return (
      <>
        <p>
          {catalog ? 'Pełny opis tego zaklęcia nie jest dostępny.' : 'Wczytywanie opisu zaklęcia…'}
        </p>
        <p>{choice?.school}</p>
      </>
    );
  const description = spell ? known.description : (ref?.description ?? known.description),
    components = spell
      ? known.components.length === 120 && ref?.components.startsWith(known.components)
        ? ref.components
        : known.components
      : (ref?.components ?? known.components),
    duration = (spell ? known.duration : (ref?.duration ?? known.duration)).replace(
      /^concentration,?\s*/i,
      '',
    ),
    type = damageKey(known.dice.type),
    damage = known.dice.count
      ? `${known.dice.count}d${known.dice.sides}${known.dice.bonus ? ` ${known.dice.bonus > 0 ? '+' : ''}${known.dice.bonus}` : ''} · ${damageNames[type as keyof typeof damageNames] ?? known.dice.type}`
      : [
          ...new Set(
            [
              ...description.matchAll(
                /(\d+d\d+(?:\s*\+\s*\d+)?)\s+(fire|cold|acid|necrotic|poison|radiant|force|lightning|thunder|psychic|piercing|slashing|bludgeoning)\s+damage/gi,
              ),
            ].map((m) => `${m[1]} · ${spellTagNames[m[2].toLowerCase()] ?? m[2]}`),
          ),
        ]
          .slice(0, 3)
          .join('; ');
  return (
    <div className="spell-preview-content">
      <SpellTags spell={known} />
      <dl className="spell-preview-table">
        <div>
          <dt>Szkoła</dt>
          <dd>{spellTagNames[`school-${schoolKey(known.school)}`] ?? known.school}</dd>
        </div>
        <div>
          <dt>Rzucanie</dt>
          <dd>{spell ? known.castingTime : (ref?.castingTime ?? known.castingTime)}</dd>
        </div>
        <div>
          <dt>Zasięg</dt>
          <dd>{spell ? known.range : (ref?.range ?? known.range)}</dd>
        </div>
        <div>
          <dt>Komponenty</dt>
          <dd>{components}</dd>
        </div>
        <div>
          <dt>Czas trwania</dt>
          <dd>{duration}</dd>
        </div>
        <div>
          <dt>Obrażenia bazowe / skutek</dt>
          <dd data-damage={type}>
            {damage || 'Skutek w opisie'}
            {damage && known.automation === 'manual' ? ' (z opisu)' : ''}
          </dd>
        </div>
      </dl>
      <p className="spell-preview-description">{description}</p>
      {known.automation === 'manual' && (
        <small>Zaklęcie opisowe · automatyczne skutki wymagają konfiguracji.</small>
      )}
    </div>
  );
}
