import {Media} from './Media';
import { startCreatureDrag } from './companion';
import { decompose, recipes } from '../shared/spell-links';
import { SpellForge } from './SpellForge';
import { LineageForge } from './LineageForge';
import { lineageSchema } from '../shared/progression-schema';
import { describeDose } from '../shared/doses';
import { itemPowers, itemSpell } from '../shared/magic-items';
import { tagLabels } from '../shared/item-rules';
import { WeaponForge } from './WeaponForge';
import { ItemSigil } from './ArcaneSigil';
import { HoverCard } from './Inspect';
import { SpellPreview } from './SpellPreview';
import { creatureCatalog } from '../shared/creature-catalog';
import { spellTags, spellTagNames, normalizeSpellTags } from '../shared/spell-tags';
import { SpellTags, SpellSigil } from './SpellTags';
import { ItemWearFields } from './EquipmentLayout';
import { spellSchools, schoolKey } from '../shared/spell-schools';
import { useEffect, useState, useMemo } from 'react';
import { BookOpen, FlaskConical, Plus, Search, Shield, Sword, UserRound, X } from 'lucide-react';
import {
  spellLibrary,
  spellSchema,
  weaponSchema,
  abilities,
  abilityNames,
  type Spell,
  type Weapon,
  type Character,
} from '../shared/characters';
import { inventoryItemSchema, type InventoryItem } from '../shared/character-extras';
import { itemCatalog } from '../shared/item-catalog';
import { classes, races, feats } from '../shared/rule-packs';
import { damageNames, damageTypes } from '../shared/progression-schema';
import type { Campaign } from '../shared/model';
import type { Session } from './useSession';
import { createId } from './id';
import { SpellEditor, WeaponEditor, DiceFields } from './ItemEditors';
import { CharacterBuilder } from './CharacterBuilder';
import { backgrounds } from '../shared/backgrounds';
import { ClassGuide } from './ClassGuide';
import { referenceSpell, type ReferenceSpell } from '../shared/spell-reference';
export { referenceSpell, type ReferenceSpell } from '../shared/spell-reference';
type Entry = Campaign['compendium'][number];
export function CharacterManager({
  session,
  open,
  notify,
}: {
  session: Session;
  open: (id: string) => void;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    [build, setBuild] = useState(false),
    [editing, setEditing] = useState<Character | null>(null),
    [search, setSearch] = useState('');
  return (
    <section className="manager-page" aria-label="Menedżer postaci">
      <header>
        <div>
          <small>BOHATEROWIE I TOWARZYSZE</small>
          <h1>Menedżer postaci</h1>
          <p>Tworzenie, karty, awans i własne zasoby w jednym miejscu.</p>
        </div>
        <button className="button primary" onClick={() => setBuild(true)}>
          <Plus size={16} />
          Utwórz postać
        </button>
      </header>
      <label className="library-search">
        <Search size={16} />
        <input
          aria-label="Szukaj postaci"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Znajdź postać…"
        />
      </label>
      <div className="manager-cards">
        {s.characters
          .filter(
            (c) =>
              (s.me.role === 'dm' || c.ownerId === s.me.id) &&
              (!s.scene.tokens.find((t) => t.id === c.id) ||
                s.scene.tokens.find((t) => t.id === c.id)?.kind === 'hero'),
          )
          .filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
          .map((c) => (
            <article key={c.id}>
              <span className="manager-avatar">
                {c.portrait ? (
                  <Media src={c.portrait} alt="Portret postaci" />
                ) : (
                  <UserRound size={25} />
                )}
              </span>
              <h2>{[c.name, c.surname].filter(Boolean).join(' ')}</h2>
              <p>
                {c.className} · poziom {c.level}
              </p>
              <small>{c.background || c.ancestry}</small>
              <div className="manager-vitals">
                <b>
                  {c.hp.current}
                  <small>/{c.hp.max} HP</small>
                </b>
                {c.hp.temp > 0 && <span>+{c.hp.temp} tymcz.</span>}
                <span>
                  {c.familiar?.dismissed
                    ? 'Familiar schowany'
                    : c.lifeState === 'dead'
                      ? 'Zmarła'
                      : c.ownerId === s.me.id
                        ? 'Twoja postać'
                        : (s.people.find((p) => p.id === c.ownerId)?.name ?? 'DM')}
                </span>
              </div>
              <button className="button secondary" onClick={() => open(c.id)}>
                Karta i rozwój →
              </button>
              {!c.familiar && (
                <button
                  className="text-button"
                  disabled={s.combat.active}
                  onClick={() => setEditing(c)}
                >
                  {c.progression ? 'Awans / multiclass' : 'Zdefiniuj klasy'}
                </button>
              )}
            </article>
          ))}
      </div>
      {(build || editing) && (
        <CharacterBuilder
          compendium={s.compendium}
          initial={editing ?? undefined}
          mode={editing ? (editing.progression ? 'advance' : 'configure') : 'build'}
          settings={s.settings}
          people={s.me.role === 'dm' && !s.personalLibrary ? s.people : []}
          close={() => {
            setBuild(false);
            setEditing(null);
          }}
          rollScores={() => session.request<number[]>('builder:roll', { requestId: createId() })}
          save={async (value) => {
            try {
              const id = await session.request<string>('character:manage', {
                requestId: createId(),
                kind: editing ? (editing.progression ? 'advance' : 'configure') : 'build',
                characterId: editing?.id,
                revision: editing?.revision,
                ...value,
              });
              setBuild(false);
              setEditing(null);
              open(id);
            } catch (e) {
              notify((e as Error).message);
              throw e;
            }
          }}
        />
      )}
    </section>
  );
}
const creatureSeed = {
  name: 'Nowy przeciwnik',
  hp: 10,
  ac: 12,
  speed: 30,
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  weapons: [
    weaponSchema.parse({
      id: 'attack',
      name: 'Atak',
      ability: 'str',
      proficient: false,
      equipped: true,
      attackBonus: 3,
      damage: { count: 1, sides: '6', bonus: 1, type: 'Kłute' },
      range: '5 stóp',
    }),
  ],
  description: '',
  resistances: [] as string[],
  nonmagicalResistances: [] as string[],
};
export function LibraryPanel({
  session,
  notify,
  selected,
  placeCreature,
  onDetach,
  detached,
}: {
  onDetach?: (kind: string) => void;
  detached?: boolean;
  session: Session;
  notify: (s: string) => void;
  selected: string | null;
  placeCreature?: (entry: Entry, repeat: boolean) => void;
}) {
  const s = session.snapshot!,
    [kind, setKind] = useState(() => {
      const value = new URLSearchParams(location.search).get('kind');
      return [
        'spell',
        'item',
        'creature',
        'map',
        'races',
        'classes',
        'feats',
        'backgrounds',
      ].includes(value ?? '')
        ? value!
        : 'spell';
    }),
    [designing, setDesigning] = useState(false),
    [scope, setScope] = useState('all'),
    [query, setQuery] = useState(''),
    [level, setLevel] = useState('all'),
    [school, setSchool] = useState('all'),
    [category, setCategory] = useState('all'),
    [chosen, setChosen] = useState(''),
    [target, setTarget] = useState(selected ?? s.characters[0]?.id ?? ''),
    [reference, setReference] = useState<ReferenceSpell[]>([]),
    [chapters, setChapters] = useState<{ id: string; name: string; text: string }[]>([]),
    [loadError, setLoadError] = useState(''),
    [forge, setForge] = useState<false | true | import('../shared/item-catalog').CatalogItem>(
      false,
    ),
    [creating, setCreating] = useState(false),
    [advanced, details] = useState(false),
    [busy, setBusy] = useState(false),
    [shared, setShared] = useState(false),
    [spellDraft, setSpellDraft] = useState<Spell | undefined>(),
    [itemDraft, setItemDraft] = useState<InventoryItem>(() =>
      inventoryItemSchema.parse({
        id: createId(),
        name: 'Nowy przedmiot',
        quantity: 1,
        location: 'backpack',
        category: 'gear',
      }),
    ),
    [creature, setCreature] = useState(creatureSeed),
    [itemWeapon, setItemWeapon] = useState<Weapon>(creatureSeed.weapons[0]),
    [weaponEdit, setWeaponEdit] = useState(false);
  useEffect(() => {
    let valid = true;
    Promise.all([
      fetch('/compendium/srd-spells.json').then((r) => {
        if (!r.ok) throw Error('Nie można wczytać SRD.');
        return r.json();
      }),
      fetch('/compendium/srd-classes.json').then((r) => r.json()),
    ])
      .then(([spells, classes]) => {
        if (valid) {
          setReference(spells);
          setChapters(classes);
        }
      })
      .catch((e) => {
        if (valid) setLoadError(e.message);
      });
    return () => {
      valid = false;
    };
  }, []);
  const builtin = useMemo<Entry[]>(
    () =>
      kind === 'spell'
        ? [
            ...reference.map((r) => ({
              id: `srd:${r.id}`,
              ownerId: 'srd',
              name: r.name,
              kind: 'spell' as const,
              shared: true,
              tags: normalizeSpellTags(
                [
                  `krąg-${r.level}`,
                  ...spellTags(referenceSpell(r)),
                  /ritual/i.test(r.school) ? 'ritual' : '',
                  /concentration/i.test(r.duration) ? 'concentration' : '',
                  spellLibrary.some((s) => s.id === r.id) ? 'automatic' : 'reference',
                ].filter(Boolean),
              ),
              data: { ...referenceSpell(r), reference: r.description },
            })),
            ...spellLibrary
              .filter((sp) => !reference.some((r) => r.id === sp.id))
              .map((sp) => ({
                id: `builtin:${sp.id}`,
                ownerId: 'srd',
                name: sp.name,
                kind: 'spell' as const,
                shared: true,
                tags: normalizeSpellTags([...sp.effectTags, ...spellTags(sp)]),
                data: sp,
              })),
          ]
        : kind === 'item'
          ? itemCatalog.map((c) => ({
              id: `item:${c.item.id}`,
              ownerId: 'srd',
              name: c.item.name,
              kind: 'item' as const,
              shared: true,
              tags: [c.item.category ?? 'gear', ...(c.item.tags ?? [])],
              data: {
                ...c.item,
                ...(c.weapon ? { weapon: c.weapon } : {}),
                ...(c.armor ? { armor: c.armor } : {}),
              },
            }))
          : kind === 'creature'
            ? creatureCatalog
            : [],
    [kind, reference],
  );
  const own = (s.compendium ?? []).filter((e) => e.kind === kind),
    entries = [
      ...(scope === 'own' ? [] : builtin),
      ...own.filter((e) => scope !== 'own' || e.ownerId === s.me.id),
    ]
      .filter(
        (e) =>
          e.name.toLowerCase().includes(query.toLowerCase()) ||
          e.tags.some((t) =>
            `${t} ${tagLabels[t] ?? spellTagNames[t] ?? ''}`
              .toLowerCase()
              .includes(query.toLowerCase()),
          ),
      )
      .filter((e) => level === 'all' || Number(e.data.level) === Number(level))
      .filter((e) => kind !== 'spell' || school === 'all' || schoolKey(e.data.school) === school)
      .filter((e) => category === 'all' || e.data.category === category),
    current = entries.find((e) => e.id === chosen) ?? entries[0];
  const send = async (value: object) => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await session.request('library:command', { requestId: createId(), ...value });
      return result;
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const saveEntry = async (
    data: Entry['data'],
    name: string,
    tags: string[] = [],
    sharing = shared,
  ) => {
    if (!name.trim()) return;
    const entry: Entry = {
      id: createId(),
      ownerId: s.me.id,
      kind: kind as Entry['kind'],
      name,
      shared: sharing,
      tags,
      data,
    };
    const id = await send({ kind: 'save', entry });
    if (id) {
      setCreating(false);
      setDesigning(false);
      if (forge || kind === 'spell') {
        setLevel('all');
        setSchool('all');
        setForge(false);
        setQuery('');
        setCategory('all');
      }
      setScope('own');
      setChosen(String(id));
      notify('Wpis zapisany w Twoim kompendium.');
    }
  };
  return (
    <section className="library-page" aria-label="Kompendium">
      <header>
        <div>
          <small>BIBLIOTEKA KAMPANII · 2014</small>
          <h1>Kompendium</h1>
          <p>Przeglądaj zasady i szablony. Własne wpisy są prywatne, dopóki ich nie udostępnisz.</p>
        </div>
        {onDetach && (
          <button className="button secondary" onClick={() => onDetach(kind)}>
            Oddziel okno ↗
          </button>
        )}
        {detached && (
          <button className="button secondary" onClick={() => window.close()}>
            Zamknij okno
          </button>
        )}
        {(kind === 'classes' || kind === 'races') && (
          <button className="button primary" onClick={() => setDesigning(true)}>
            {kind === 'races' ? 'Kuźnia ras' : 'Kuźnia klas i podklas'}
          </button>
        )}
        {designing && (
          <LineageForge
            race={kind === 'races'}
            busy={busy}
            entries={own.flatMap((e) => {
              const parsed = lineageSchema.safeParse(e.data);
              return parsed.success ? [parsed.data] : [];
            })}
            close={() => setDesigning(false)}
            save={(d) => void saveEntry(d, d.name, d.tags, false)}
          />
        )}
        {kind === 'item' && (
          <button className="button primary" onClick={() => setForge(true)}>
            <Sword size={16} />
            Kuźnia przedmiotów
          </button>
        )}
        {forge && (
          <WeaponForge
            key={forge === true ? 'blank' : forge.item.id}
            creatures={[
              ...creatureCatalog,
              ...(s.compendium ?? []).filter((e) => e.kind === 'creature'),
            ]}
            load={setForge}
            seed={forge === true ? undefined : forge}
            busy={busy}
            close={() => setForge(false)}
            save={(item, weapon) =>
              saveEntry({ ...item, ...(weapon ? { weapon } : {}) }, item.name, item.tags, false)
            }
          />
        )}
        {['spell', 'creature'].includes(kind) && (
          <button
            className="button primary"
            onClick={() => {
              setCreating(true);
              setShared(false);
              setSpellDraft(undefined);
              details(false);
              setItemDraft(
                inventoryItemSchema.parse({
                  id: createId(),
                  name: 'Nowy przedmiot',
                  quantity: 1,
                  location: 'backpack',
                  category: 'gear',
                }),
              );
              setCreature(structuredClone(creatureSeed));
            }}
          >
            <Plus size={15} />
            {kind === 'spell' ? 'Kuźnia czarów' : 'Utwórz potwora'}
          </button>
        )}
      </header>
      <nav className="library-tabs">
        {[
          ['spell', 'Zaklęcia'],
          ['item', 'Przedmioty'],
          ['creature', 'Potwory'],
          ['classes', 'Klasy i rozwój'],
          ['races', 'Rasy'],
          ['feats', 'Featy'],
          ['backgrounds', 'Backgroundy'],
          ['map', 'Mapy'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={kind === key ? 'active' : ''}
            onClick={() => {
              setKind(key);
              setChosen('');
              setQuery('');
              setLevel('all');
              setSchool('all');
              setCategory('all');
              setCreating(false);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {loadError && <p className="error-text">{loadError}</p>}
      {['classes', 'races', 'feats', 'backgrounds'].includes(kind) ? (
        <ReferenceWiki kind={kind} chapters={chapters} />
      ) : (
        <>
          <div className="library-controls">
            <label className="library-search">
              <Search size={15} />
              <input
                aria-label="Szukaj w kompendium"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nazwa lub tag…"
              />
            </label>
            <select
              aria-label="Źródło kompendium"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="all">Wbudowane i udostępnione</option>
              <option value="own">Moje kompendium</option>
            </select>
            {kind === 'spell' && (
              <select
                aria-label="Krąg w kompendium"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="all">Wszystkie kręgi</option>
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i} value={i}>
                    {i ? `Krąg ${i}` : 'Cantrip'}
                  </option>
                ))}
              </select>
            )}
            {kind === 'spell' && (
              <select
                aria-label="Szkoła w kompendium"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
              >
                <option value="all">Wszystkie szkoły</option>
                {spellSchools.map(([id, en, pl]) => (
                  <option key={id} value={id}>
                    {en} · {pl}
                  </option>
                ))}
              </select>
            )}
            {kind === 'item' && (
              <select
                aria-label="Kategoria przedmiotów"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="all">Wszystkie kategorie</option>
                {['weapon', 'armor', 'potion', 'ammunition', 'component', 'gear', 'magic'].map(
                  (k, i) => (
                    <option value={k} key={k}>
                      {
                        [
                          'Broń',
                          'Pancerze',
                          'Mikstury',
                          'Amunicja',
                          'Komponenty',
                          'Wyposażenie',
                          'Magiczne',
                        ][i]
                      }
                    </option>
                  ),
                )}
              </select>
            )}
          </div>
          {kind === 'map' && s.me.role === 'dm' && (
            <label className="button secondary file-button">
              Wgraj mapę do biblioteki
              <input
                type="file"
                accept="image/png"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const bytes = new Uint8Array(await file.arrayBuffer());
                    if (bytes.length > 8 * 1024 * 1024) throw Error('Mapa może mieć do 8 MB.');
                    let binary = '';
                    for (let i = 0; i < bytes.length; i += 8192)
                      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
                    const response = await fetch('/api/map', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.credential}`,
                      },
                      body: JSON.stringify({ name: file.name, data: btoa(binary), archive: true }),
                    });
                    if (!response.ok) throw Error((await response.json()).error);
                    notify('Mapa dodana do biblioteki.');
                  } catch (error) {
                    notify((error as Error).message);
                  }
                  e.target.value = '';
                }}
              />
            </label>
          )}
          <div className="library-browser">
            <aside aria-label="Wpisy kompendium">
              {entries.length === 0 && <p>Brak wpisów. Dodaj własny albo zmień filtr.</p>}
              {entries.map((e) => (
                <HoverCard
                  key={e.id}
                  label={e.name}
                  className={e.kind === 'spell' ? 'library-spell-hint' : 'library-entry-hint'}
                  content={() =>
                    e.kind === 'spell' ? (
                      <SpellPreview spell={spellSchema.parse(e.data)} />
                    ) : (
                      <p>{String(e.data.description ?? '')}</p>
                    )
                  }
                  anchor={(props) => (
                    <button
                      {...props}
                      className={current?.id === e.id ? 'active' : ''}
                      draggable={e.kind === 'creature' && s.me.role === 'dm'}
                      onDragStart={(ev) => {
                        if (e.kind === 'creature' && s.me.role === 'dm')
                          startCreatureDrag(ev.dataTransfer, e);
                      }}
                      onClick={() => setChosen(e.id)}
                    >
                      {e.kind === 'spell' ? (
                        <SpellSigil spell={spellSchema.parse(e.data)} />
                      ) : e.kind === 'item' ? (
                        <ItemSigil item={inventoryItemSchema.parse(e.data)} />
                      ) : e.data.category === 'potion' ? (
                        <FlaskConical size={16} />
                      ) : e.data.category === 'armor' ? (
                        <Shield size={16} />
                      ) : (
                        <Sword size={16} />
                      )}
                      <span>
                        <strong>{e.name}</strong>
                        <small>
                          {e.kind === 'spell'
                            ? Number(e.data.level)
                              ? `Krąg ${e.data.level}`
                              : 'Cantrip'
                            : e.tags.slice(0, 2).join(' · ')}{' '}
                          ·{' '}
                          {e.ownerId === 'srd'
                            ? 'SRD / szablon'
                            : e.ownerId === s.me.id
                              ? 'Moje'
                              : 'Udostępnione'}
                        </small>
                      </span>
                    </button>
                  )}
                />
              ))}
            </aside>
            <article className="library-detail">
              {current ? (
                <>
                  <small>
                    {current.ownerId === 'srd' ? 'SRD 5.1 / WŁASNA ADAPTACJA' : 'WŁASNY WPIS'}
                  </small>
                  <h2>{current.name}</h2>
                  {current.kind === 'spell' ? (
                    <SpellTags spell={spellSchema.parse(current.data)} tags={current.tags} />
                  ) : (
                    <div className="tag-cloud">
                      {[...new Set(current.tags)].map((tag) => (
                        <span key={tag} title={tag}>
                          {current.kind === 'item' && Object.hasOwn(tagLabels, tag)
                            ? tagLabels[tag]
                            : tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {current.kind === 'spell' && (
                    <div className="reference-stats">
                      <span>{String(current.data.castingTime)}</span>
                      <span>{String(current.data.range)}</span>
                      <span>
                        {String(current.data.duration).replace(/^concentration,?\s*/i, '')}
                      </span>
                    </div>
                  )}
                  <p className="reference-description">{String(current.data.description ?? '')}</p>
                  {current.kind === 'spell' && (
                    <>
                      <p className="automation-note">
                        {current.data.automation === 'manual'
                          ? 'Wpis referencyjny: skonfiguruj celowanie, skutki i składniki w edytorze przed automatyzacją.'
                          : 'Obsługiwane parametry mechaniczne. Szczególne warunki zatwierdza DM.'}
                      </p>
                      {current.data.reference && (
                        <details>
                          <summary>Pełny opis SRD (EN)</summary>
                          <p className="reference-description">{String(current.data.reference)}</p>
                        </details>
                      )}
                    </>
                  )}
                  {current.kind === 'creature' && (
                    <div className="reference-stats">
                      HP {String(current.data.hp)} · KP {String(current.data.ac)} · ruch{' '}
                      {String(current.data.speed)} stóp
                    </div>
                  )}
                  {current.kind === 'item' && (
                    <div className="reference-stats">
                      {current.data.weapon ||
                      current.data.grantedSpell ||
                      current.data.consumable ? (
                        <ForgeStats data={current.data} />
                      ) : null}
                      {String(current.data.weight)} lb / szt. · {String(current.data.unitValueGP)}{' '}
                      gp
                    </div>
                  )}
                  {current.kind === 'map' && (
                    <Media
                      alt={current.name}
                      src={String(current.data.mapUrl)}
                      className="map-library-preview"
                    />
                  )}
                  <div className="library-apply">
                    {['spell', 'item'].includes(current.kind) && (
                      <select
                        aria-label="Postać docelowa kompendium"
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                      >
                        {s.characters
                          .filter((c) => s.me.role === 'dm' || c.ownerId === s.me.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    )}
                    {(current.kind !== 'creature' || (s.me.role === 'dm' && !detached)) && (
                      <button
                        className="button primary"
                        disabled={busy || (['spell', 'item'].includes(current.kind) && !target)}
                        onClick={async () => {
                          const id = await send({
                            kind: current.kind === 'creature' ? 'spawn' : 'apply',
                            entry: current,
                            characterId: target,
                          });
                          if (id !== undefined)
                            notify(
                              current.kind === 'creature'
                                ? 'Przeciwnik wystawiony na mapie.'
                                : 'Dodano do wybranej karty.',
                            );
                        }}
                      >
                        {current.kind === 'creature'
                          ? 'Wystaw na mapę'
                          : current.kind === 'map'
                            ? 'Ustaw jako scenę'
                            : 'Dodaj do karty'}
                      </button>
                    )}

                    {current.kind === 'creature' && s.me.role === 'dm' && placeCreature && (
                      <div className="placement-actions">
                        {detached && (
                          <small>
                            Przeciągnij potwora z listy na mapę lub wybierz tryb i kliknij pole w
                            oknie stołu.
                          </small>
                        )}
                        <button
                          className="button secondary"
                          onClick={() => placeCreature(current, false)}
                        >
                          Rozmieść jednego na mapie
                        </button>
                        <button
                          className="button secondary"
                          onClick={() => placeCreature(current, true)}
                        >
                          Rozmieść wielu na mapie
                        </button>
                      </div>
                    )}
                    <button
                      className="button secondary"
                      disabled={busy}
                      onClick={() =>
                        void saveEntry(current.data, current.name, current.tags, false)
                      }
                    >
                      Zapisz kopię w moim kompendium
                    </button>
                    {current.kind === 'spell' && (
                      <button
                        className="text-button"
                        onClick={() => {
                          const key = current.data.canonicalId ?? current.data.id;
                          const template = recipes.find((x) => x.id === key);
                          const variant = template
                            ? decompose(template.id, createId())
                            : spellSchema.parse({ ...current.data, id: createId() });
                          setShared(false);
                          details(
                            !template &&
                              !variant.forgeLayout &&
                              !variant.effectTags.some((t) => t.startsWith('terrain-')),
                          );
                          setSpellDraft(variant);
                          setCreating(true);
                        }}
                      >
                        Utwórz wariant zaklęcia
                      </button>
                    )}
                    {current.kind === 'item' && (
                      <button
                        className="text-button"
                        onClick={() => {
                          if (
                            current.ownerId === 'srd' ||
                            current.data.layout ||
                            current.data.weapon ||
                            current.data.grantedSpell ||
                            current.data.consumable
                          ) {
                            setForge({
                              item: inventoryItemSchema.parse(current.data),
                              weapon: current.data.weapon
                                ? weaponSchema.parse(current.data.weapon)
                                : undefined,
                            });
                            return;
                          }
                          setItemDraft(
                            inventoryItemSchema.parse({ ...current.data, id: createId() }),
                          );
                          if (current.data.weapon)
                            setItemWeapon(weaponSchema.parse(current.data.weapon));
                          setCreating(true);
                          setShared(false);
                        }}
                      >
                        Utwórz wariant przedmiotu
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p>Wybierz wpis z listy.</p>
              )}
            </article>
          </div>
        </>
      )}
      {creating && kind === 'spell' && !advanced ? (
        <SpellForge
          initial={spellDraft}
          busy={busy}
          close={() => setCreating(false)}
          advanced={(sp) => {
            setSpellDraft(sp);
            details(true);
          }}
          save={async (sp, sharing) => {
            await saveEntry(sp, sp.name, sp.effectTags, sharing);
          }}
        />
      ) : (
        creating && (
          <div className="library-editor-modal">
            <section
              role="dialog"
              aria-label={
                kind === 'creature'
                  ? 'Kreator potworów'
                  : kind === 'item'
                    ? 'Kreator przedmiotu'
                    : 'Kreator zaklęcia'
              }
            >
              <header>
                <h2>
                  {kind === 'creature'
                    ? 'Kreator potworów'
                    : kind === 'item'
                      ? 'Własny przedmiot'
                      : 'Własne zaklęcie'}
                </h2>
                <button
                  className="icon-button"
                  aria-label="Zamknij kreator kompendium"
                  onClick={() => setCreating(false)}
                >
                  <X size={18} />
                </button>
              </header>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={shared}
                  onChange={(e) => setShared(e.target.checked)}
                />
                Udostępnij ten wpis uczestnikom kampanii
              </label>
              {kind === 'spell' ? (
                <SpellEditor
                  initial={spellDraft}
                  busy={busy}
                  close={() => setCreating(false)}
                  save={async (sp) => {
                    await saveEntry({ ...sp, automation: 'automatic' }, sp.name, sp.effectTags);
                  }}
                />
              ) : kind === 'item' ? (
                <ItemTemplateForm
                  value={itemDraft}
                  change={setItemDraft}
                  weapon={itemWeapon}
                  changeWeapon={setItemWeapon}
                  save={() =>
                    void saveEntry(
                      {
                        ...itemDraft,
                        ...(itemDraft.category === 'weapon'
                          ? { weapon: { ...itemWeapon, name: itemDraft.name } }
                          : {}),
                      },
                      itemDraft.name,
                      itemDraft.tags,
                    )
                  }
                  busy={busy}
                />
              ) : (
                <div className="template-item-form">
                  <label>
                    Nazwa potwora
                    <input
                      aria-label="Nazwa potwora"
                      value={creature.name}
                      maxLength={60}
                      onChange={(e) => setCreature({ ...creature, name: e.target.value })}
                    />
                  </label>
                  <div className="form-columns">
                    {(['hp', 'ac', 'speed'] as const).map((k, i) => (
                      <label key={k}>
                        {['HP', 'KP', 'Ruch'][i]}
                        <input
                          aria-label={`Potwór ${k}`}
                          type="number"
                          min={1}
                          max={k === 'hp' ? 9999 : k === 'speed' ? 300 : 30}
                          value={creature[k]}
                          onChange={(e) =>
                            setCreature({ ...creature, [k]: Number(e.target.value) })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <div className="form-columns">
                    {abilities.map((k) => (
                      <label key={k}>
                        {abilityNames[k]}
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={creature.abilities[k]}
                          onChange={(e) =>
                            setCreature({
                              ...creature,
                              abilities: { ...creature.abilities, [k]: Number(e.target.value) },
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label>
                    Opis i cechy
                    <textarea
                      value={creature.description}
                      maxLength={3000}
                      onChange={(e) => setCreature({ ...creature, description: e.target.value })}
                    />
                  </label>
                  <label>
                    Odporności na obrażenia
                    <select
                      aria-label="Odporności potwora"
                      multiple
                      value={creature.resistances}
                      onChange={(e) =>
                        setCreature({
                          ...creature,
                          resistances: [...e.target.selectedOptions].map((o) => o.value),
                        })
                      }
                    >
                      {damageTypes.map((t) => (
                        <option key={t} value={t}>
                          {damageNames[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Odporności na niemagiczne obrażenia
                    <select
                      multiple
                      value={creature.nonmagicalResistances}
                      onChange={(e) =>
                        setCreature({
                          ...creature,
                          nonmagicalResistances: [...e.target.selectedOptions].map((o) => o.value),
                        })
                      }
                    >
                      {damageTypes.map((t) => (
                        <option key={t} value={t}>
                          {damageNames[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <h3>Ataki</h3>
                  {creature.weapons.map((w) => (
                    <div className="template-weapon" key={w.id}>
                      {w.name} · {w.damage.count}d{w.damage.sides} {w.damage.type}
                      <button type="button" onClick={() => setWeaponEdit(true)}>
                        Edytuj atak
                      </button>
                    </div>
                  ))}
                  {weaponEdit && (
                    <WeaponEditor
                      initial={creature.weapons[0]}
                      busy={false}
                      close={() => setWeaponEdit(false)}
                      save={async (w) => {
                        setCreature({ ...creature, weapons: [w] });
                        setWeaponEdit(false);
                      }}
                    />
                  )}
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => void saveEntry(creature, creature.name, creature.resistances)}
                  >
                    Zapisz potwora
                  </button>
                </div>
              )}
            </section>
          </div>
        )
      )}
      <footer className="library-credit">
        <a href="/credits.html" target="_blank" rel="noreferrer">
          SRD 5.1 · CC BY 4.0 · źródła i licencje
        </a>
      </footer>
    </section>
  );
}
function ForgeStats({ data }: { data: Entry['data'] }) {
  const w = data.weapon ? weaponSchema.parse(data.weapon) : undefined,
    i = inventoryItemSchema.parse(data);
  return (
    <div>
      {w && (
        <strong>
          {[w.damage, ...(w.extraDamage ? [w.extraDamage] : []), ...(w.additionalDamage ?? [])]
            .map((d) => d.count + 'd' + d.sides + ' ' + (damageNames[d.type] ?? d.type))
            .join(' + ')}
          {w.attackBonus ? ' · +' + w.attackBonus + ' do ataku i obrażeń' : ''}
        </strong>
      )}
      {i.consumable && (
        <p>
          {i.quantity} ×{' '}
          {i.consumable.mix
            ? i.consumable.mix.parts.map(describeDose).join(' + ')
            : i.consumable.rounds
              ? i.consumable.rounds + ' rund'
              : i.consumable.expression}{' '}
          · jednorazowe
        </p>
      )}
      {itemPowers(i).map(
        (power, n) =>
          power.charges && (
            <p key={power.grantedSpell}>
              {itemSpell(power, power.grantedSpell)?.name} · {power.charges.max} pkt ·{' '}
              {n && !i.extraPowers?.[n - 1]?.pool
                ? 'wspólna pula'
                : power.forge?.onKill
                  ? 'zabicie stwora'
                  : {
                      short: 'krótki odpoczynek',
                      long: 'długi odpoczynek',
                      dawn: 'świt',
                      none: 'ręcznie',
                    }[power.charges.recharge]}
            </p>
          ),
      )}
    </div>
  );
}
function ItemTemplateForm({
  value: v,
  change,
  save,
  busy,
  weapon,
  changeWeapon,
}: {
  value: InventoryItem;
  change: (v: InventoryItem) => void;
  save: () => void;
  busy: boolean;
  weapon: Weapon;
  changeWeapon: (w: Weapon) => void;
}) {
  const [tagText, setTagText] = useState((v.tags ?? []).join(', '));
  return (
    <div className="template-item-form">
      <label>
        Nazwa przedmiotu
        <input
          aria-label="Nazwa przedmiotu w kompendium"
          required
          value={v.name}
          onChange={(e) => change({ ...v, name: e.target.value })}
        />
      </label>
      <label>
        Kategoria
        <select
          value={v.category ?? 'gear'}
          onChange={(e) =>
            change({
              ...v,
              category: e.target.value as InventoryItem['category'],
              ...(e.target.value === 'ammunition'
                ? { ammo: v.ammo ?? { kind: 'arrows', attackBonus: 0, magical: false } }
                : {}),
            })
          }
        >
          {['weapon', 'armor', 'potion', 'ammunition', 'component', 'gear', 'magic'].map((k, i) => (
            <option key={k} value={k}>
              {
                ['Broń', 'Pancerz', 'Mikstura', 'Amunicja', 'Komponent', 'Wyposażenie', 'Magiczny'][
                  i
                ]
              }
            </option>
          ))}
        </select>
      </label>
      <div className="form-columns">
        {(['quantity', 'weight', 'unitValueGP'] as const).map((k, i) => (
          <label key={k}>
            {['Liczba', 'Masa sztuki (lb)', 'Wartość sztuki (gp)'][i]}
            <input
              type="number"
              min={0}
              step={k === 'quantity' ? 1 : 0.01}
              value={v[k]}
              onChange={(e) => change({ ...v, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <label>
        Opis
        <textarea
          value={v.description}
          onChange={(e) => change({ ...v, description: e.target.value })}
        />
      </label>
      <label>
        Tagi (oddziel przecinkami)
        <input
          aria-label="Tagi przedmiotu"
          value={tagText}
          onChange={(e) => {
            setTagText(e.target.value);
            change({
              ...v,
              tags: e.target.value
                .split(',')
                .map((v) => v.trim())
                .filter(Boolean),
            });
          }}
        />
      </label>
      <ItemWearFields item={v} change={change} />
      {v.category === 'component' && (
        <label>
          Klucz komponentu
          <input
            value={v.componentKey}
            onChange={(e) => change({ ...v, componentKey: e.target.value, location: 'components' })}
          />
        </label>
      )}
      <label className="check-line">
        <input
          type="checkbox"
          checked={!!v.consumable}
          onChange={(e) =>
            change({
              ...v,
              consumable: e.target.checked
                ? { kind: 'healing', expression: '2d4+2', cost: 'action' }
                : null,
            })
          }
        />
        Przedmiot użytkowy
      </label>
      {v.category === 'weapon' && (
        <WeaponEditor
          key={v.id}
          initial={weapon}
          embedded
          onDraftChange={changeWeapon}
          busy={false}
          close={() => {}}
          save={async (w) => {
            changeWeapon(w);
          }}
        />
      )}
      {v.category === 'ammunition' && (
        <div className="form-columns">
          <label>
            Typ amunicji
            <select
              value={v.ammo?.kind ?? 'arrows'}
              onChange={(e) =>
                change({
                  ...v,
                  ammo: {
                    ...v.ammo,
                    kind: e.target.value as 'arrows' | 'bolts' | 'bullets',
                    attackBonus: v.ammo?.attackBonus ?? 0,
                    magical: v.ammo?.magical ?? false,
                  },
                })
              }
            >
              <option value="arrows">Strzały</option>
              <option value="bolts">Bełty</option>
              <option value="bullets">Pociski</option>
            </select>
          </label>
          <label>
            Bonus do ataku i obrażeń
            <input
              type="number"
              min={-10}
              max={10}
              value={v.ammo?.attackBonus ?? 0}
              onChange={(e) =>
                change({
                  ...v,
                  ammo: {
                    ...v.ammo,
                    kind: v.ammo?.kind ?? 'arrows',
                    magical: v.ammo?.magical ?? false,
                    attackBonus: Number(e.target.value),
                  },
                })
              }
            />
          </label>
          <label className="check-line">
            <input
              type="checkbox"
              checked={v.ammo?.magical ?? false}
              onChange={(e) =>
                change({
                  ...v,
                  ammo: {
                    ...v.ammo,
                    kind: v.ammo?.kind ?? 'arrows',
                    attackBonus: v.ammo?.attackBonus ?? 0,
                    magical: e.target.checked,
                  },
                })
              }
            />
            Magiczna amunicja
          </label>
        </div>
      )}
      {v.consumable && !v.consumable.mix && (
        <div className="form-columns">
          <label>
            Efekt
            <select
              value={v.consumable.kind}
              onChange={(e) =>
                change({
                  ...v,
                  consumable: { ...v.consumable!, kind: e.target.value as 'healing' | 'temp' },
                })
              }
            >
              <option value="healing">Leczenie</option>
              <option value="temp">Tymczasowe HP</option>
            </select>
          </label>
          <label>
            Kości efektu
            <input
              aria-label="Kości przedmiotu użytkowego"
              value={v.consumable.expression}
              onChange={(e) =>
                change({ ...v, consumable: { ...v.consumable!, expression: e.target.value } })
              }
            />
          </label>
          <label>
            Koszt
            <select
              value={v.consumable.cost}
              onChange={(e) =>
                change({
                  ...v,
                  consumable: {
                    ...v.consumable!,
                    cost: e.target.value as 'action' | 'bonus' | 'free',
                  },
                })
              }
            >
              <option value="action">Akcja</option>
              <option value="bonus">Bonus akcja</option>
              <option value="free">Bez akcji</option>
            </select>
          </label>
        </div>
      )}
      {v.category === 'ammunition' && (
        <>
          <label className="check-line">
            <input
              type="checkbox"
              checked={!!v.ammo?.extraDamage}
              onChange={(e) =>
                change({
                  ...v,
                  ammo: {
                    kind: v.ammo?.kind ?? 'arrows',
                    attackBonus: v.ammo?.attackBonus ?? 0,
                    magical: v.ammo?.magical ?? false,
                    extraDamage: e.target.checked
                      ? { count: 1, sides: '6', bonus: 0, type: 'Ogień' }
                      : undefined,
                  },
                })
              }
            />
            Dodatkowe obrażenia amunicji
          </label>
          {v.ammo?.extraDamage && (
            <DiceFields
              prefix="Amunicja"
              value={v.ammo.extraDamage}
              change={(damage) => change({ ...v, ammo: { ...v.ammo!, extraDamage: damage } })}
            />
          )}
        </>
      )}
      <button className="button primary" disabled={busy} onClick={save}>
        Zapisz przedmiot
      </button>
      <p className="field-note">
        Po dodaniu do karty możesz ustawić ładunki, premie i cechy w pełnym edytorze wyposażenia.
        Broń i amunicję można utworzyć z wariantu gotowego szablonu.
      </p>
    </div>
  );
}
function ReferenceWiki({
  kind,
  chapters,
}: {
  kind: string;
  chapters: { id: string; name: string; text: string }[];
}) {
  const [chosen, setChosen] = useState('');
  const entries =
    kind === 'classes'
      ? classes.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.subclasses.map((s) => s.name).join(' · '),
        }))
      : kind === 'races'
        ? races.map((r) => ({
            id: r.id,
            name: r.name,
            description: r.subraces.map((s) => s.name).join(' · '),
          }))
        : kind === 'feats'
          ? feats.map((f) => ({
              id: f.id,
              name: f.name,
              description: f.summary + ' ' + f.automationNote,
            }))
          : backgrounds;
  const current = entries.find((e) => e.id === chosen) ?? entries[0];
  const info = kind === 'classes' ? classes.find((c) => c.id === current?.id) : null;
  return (
    <div className={info ? 'library-browser guide-browser' : 'library-browser'}>
      <aside>
        {entries.map((e) => (
          <button
            key={e.id}
            className={current?.id === e.id ? 'active' : ''}
            onClick={() => setChosen(e.id)}
          >
            <BookOpen size={16} />
            <strong>{e.name}</strong>
          </button>
        ))}
      </aside>
      {info ? (
        <ClassGuide
          key={info.id}
          info={info}
          reference={chapters.find((x) => x.id === info.id)?.text}
        />
      ) : (
        <article className="library-detail">
          <h2>{current?.name}</h2>
          <p>{current?.description}</p>
        </article>
      )}
    </div>
  );
}
