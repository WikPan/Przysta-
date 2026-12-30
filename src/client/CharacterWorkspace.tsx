import {Media} from './Media';
import { openPanel } from './companion';
import { usesBlastInvocations } from '../shared/characters';
import { LightControls } from './LightControls';
import { Injuries } from './Injuries';
import { abilityScore } from '../shared/character-extras.js';
import { weaponAbility } from '../shared/characters';
import { situationalChecks } from '../shared/character-extras';
import { polearmBonusEligible } from '../shared/polearm';
import { ExperienceProgress } from './ExperiencePanel';
import { itemSpell, storedItemSpell } from '../shared/magic-items';
import { DamageBadge } from './DamageBadge';
import { HoverCard } from './Inspect';
import { SpellPreview } from './SpellPreview';
import { ancestryCasting } from '../shared/ancestry';
import { QuickUtilities } from './QuickUtilities';
import { SpellTags, SpellSigil } from './SpellTags';
import { spellTags, spellTagNames } from '../shared/spell-tags';
import { invocationFor } from '../shared/invocation-spells';
import { spellSchools, schoolKey } from '../shared/spell-schools';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Crosshair,
  Dice5,
  Edit3,
  Heart,
  Plus,
  Shield,
  Sparkles,
  Star,
  Sword,
  Trash2,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import {
  abilities,
  abilityNames,
  attackBonus,
  formula,
  modifier,
  proficiency,
  signed,
  skills,
  spellAttack,
  spellDC,
  saveBonus,
  skillBonus,
  skillRank,
  trainedSave,
  abilityBonus,
  spellDice,
  spellLibrary,
  characterSchema,
  type Character,
  type Spell,
  type Weapon,
} from '../shared/characters';
import type { RollMode } from '../shared/model';
import type { Session } from './useSession';
import { createId } from './id';
import { CharacterEditor } from './CharacterEditor';
import { SpellEditor, WeaponEditor } from './ItemEditors';
import './character.css';
import type { CastIntent } from '../shared/combat';
import { bonusTotal, materialsFor, skillGroups } from '../shared/character-extras';
import {
  ArmorValue,
  ArmorBonuses,
  CharacterTraits,
  InventoryPanel,
  type InventoryLocation,
  componentOptions,
} from './CharacterExtras';
import { Inspect } from './Inspect';
import { CharacterBuilder } from './CharacterBuilder';
import { CharacterSystems, SummonsPanel } from './CharacterSystems';
import { EffectStrip, SpecialActions, FamiliarControls } from './EncounterTools';
import { downloadCharacter, readCharacterFile, localDraft } from './LocalCharacters';
import { metamagicEligible, metamagicCost, metamagicNames, type Metamagic } from '../shared/magic';
import { EquipmentLayout } from './EquipmentLayout';
import { ClassAbilityRibbon } from './ClassAbilityRibbon';

export type SheetTab = 'sheet' | 'inventory' | 'spells' | 'actions';
export function CharacterWorkspace({
  session,
  initialId,
  tab,
  setTab,
  back,
  notify,
  onIntent,
  detached = false,
}: {
  session: Session;
  initialId: string | null;
  tab: SheetTab;
  setTab: (tab: SheetTab) => void;
  back: () => void;
  notify: (message: string) => void;
  onIntent: (value: CastIntent) => void;
  detached?: boolean;
}) {
  const characters = session.snapshot?.characters ?? [];
  const [selectedId, setSelectedId] = useState(initialId ?? '');
  const c = characters.find((c) => c.id === selectedId) ?? characters[0];
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [builder, setBuilder] = useState<'build' | 'configure' | 'advance' | null>(null),
    [importDraft, setImportDraft] = useState<Character | null>(null);
  const [spellLevel, setSpellLevel] = useState('all');
  const [spellSchool, setSpellSchool] = useState('all');
  const [spellTag, setSpellTag] = useState('all');
  const [newName, setNewName] = useState('');
  const [owner, setOwner] = useState(session.snapshot!.me.id);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<RollMode>('normal');
  const [healthAmount, setHealthAmount] = useState(1);
  const [temp, setTemp] = useState(0);
  const [weaponEdit, setWeaponEdit] = useState<Weapon | 'new' | null>(null);
  const [spellEdit, setSpellEdit] = useState<Spell | 'new' | null>(null);
  const [library, setLibrary] = useState(false);
  const [search, setSearch] = useState('');
  const [spellFilter, setSpellFilter] = useState<'all' | 'prepared' | 'unprepared' | 'ritual'>(
    'all',
  );
  const [inventoryView, setInventoryView] = useState<'overview' | 'weapons' | InventoryLocation>(
    'overview',
  );
  const [slotChoices, setSlotChoices] = useState<Record<string, number>>({});
  const [bookMeta, setBookMeta] = useState<Metamagic>('none');
  const [bookManeuver, setBookManeuver] = useState('none');
  const [repelling, setRepelling] = useState(false);
  useEffect(() => {
    setBookMeta('none');
    setBookManeuver('none');
    setRepelling(false);
  }, [c?.id]);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setSelectedId(initialId ?? '');
    setEditing(false);
    setWeaponEdit(null);
    setSpellEdit(null);
  }, [initialId]);
  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 });
  }, [tab, c?.id, editing]);
  const online = session.status === 'online';
  const send = async <T,>(
    event: string,
    value: object,
  ): Promise<{ ok: true; value: T } | { ok: false }> => {
    if (busy) return { ok: false };
    setBusy(true);
    try {
      const result = await session.request<T>(event, { ...value, requestId: createId() });
      return { ok: true, value: result };
    } catch (error) {
      notify((error as Error).message);
      return { ok: false };
    } finally {
      setBusy(false);
    }
  };
  const save = async (character: Character) => {
    const parsed = characterSchema.safeParse(character);
    if (!parsed.success) {
      notify(`Sprawdź ${parsed.error.issues[0].path.join('.')}: ${parsed.error.issues[0].message}`);
      return false;
    }
    const result = await send('character:save', { character });
    if (result.ok) notify('Karta zapisana.');
    return result.ok;
  };
  const action = (kind: string, key = '', slotLevel = 0, ritual = false, polearmBonus = false) => {
    if (!c) return;
    if (kind === 'weapon' || kind === 'spell') {
      const usePact =
        kind === 'spell' &&
        slotLevel > 0 &&
        !ritual &&
        !c.slots[slotLevel - 1]?.remaining &&
        c.pactSlots.remaining > 0 &&
        c.pactSlots.level >= slotLevel;
      onIntent({
        characterId: c.id,
        kind,
        key,
        slotLevel: key.endsWith(':ancestry')
          ? (ancestryCasting(c, key)?.level ?? slotLevel)
          : usePact
            ? c.pactSlots.level
            : slotLevel,
        slotSource:
          kind === 'spell' && key.endsWith(':ancestry') && !ritual
            ? 'ancestry'
            : kind === 'spell' && invocationFor(c, key) && !ritual
              ? 'invocation'
              : usePact
                ? 'pact'
                : 'spellcasting',
        ritual,
        mode,
        metamagic: kind === 'spell' && !ritual ? bookMeta : 'none',
        polearmBonus,
        maneuver: kind === 'weapon' ? bookManeuver : 'none',
        repelAll:
          kind === 'spell' && usesBlastInvocations(c.spells.find((x) => x.id === key)) && repelling,
      });
      return;
    }
    void send('character:action', { characterId: c.id, kind, key, slotLevel, mode });
  };
  const resource = (kind: string, value: number, index = 0) =>
    c &&
    void send('character:resource', {
      characterId: c.id,
      revision: c.revision,
      kind,
      value,
      index,
    });
  const pin = (key: string) =>
    c &&
    void save({
      ...c,
      pinned: c.pinned.includes(key) ? c.pinned.filter((k) => k !== key) : [...c.pinned, key],
    });
  const disabled = busy || !online;
  const tabs: [SheetTab, string][] = [
    ['sheet', 'Karta postaci'],
    ['inventory', 'Ekwipunek'],
    ['spells', 'Spellbook'],
    ['actions', 'Szybkie akcje'],
  ];

  const pinButton = (key: string, name: string) => (
    <button
      className={`icon-button pin-button ${c?.pinned.includes(key) ? 'pinned' : ''}`}
      aria-label={`${c?.pinned.includes(key) ? 'Odepnij' : 'Przypnij'} ${name}`}
      title="Przypnij do szybkich akcji"
      disabled={disabled}
      onClick={() => pin(key)}
    >
      <Star size={16} fill={c?.pinned.includes(key) ? 'currentColor' : 'none'} />
    </button>
  );
  const weaponCard = (w: Weapon) => (
    <article
      className={`action-card ${bookManeuver !== 'none' ? 'meta-eligible' : ''}`}
      key={w.id}
      data-testid={`weapon-${w.id}`}
    >
      <div className="action-card-title">
        <span className="action-symbol">
          <Sword size={20} />
        </span>
        <div>
          <h3>{w.name}</h3>
          <p>
            {w.range} · {w.ability === 'finesse' ? 'Finesse' : w.ability.toUpperCase()}
          </p>
        </div>
        {pinButton(`weapon:${w.id}`, w.name)}
      </div>
      {bookManeuver !== 'none' && (
        <p className="field-note">{bookManeuver} · 1 kość przewagi · potwierdź w oknie ataku</p>
      )}
      <div className="weapon-numbers">
        <span>
          Do ataku <b>{signed(attackBonus(c!, w))}</b>
        </span>
        <span>
          Obrażenia{' '}
          <b>
            {formula({
              ...w.damage,
              bonus:
                w.damage.bonus +
                modifier(abilityScore(c!, weaponAbility(c!, w))) +
                bonusTotal(c!, 'damage'),
            })}
          </b>
        </span>
      </div>
      <div className="damage-type weapon-damage-types">
        <DamageBadge type={w.damage.type} />
        {w.additionalDamage?.map((d, n) => (
          <DamageBadge key={n} type={d.type} amount={formula(d)} />
        ))}
        {w.extraDamage && <DamageBadge type={w.extraDamage.type} amount={formula(w.extraDamage)} />}
      </div>
      <button
        className="button primary wide"
        disabled={disabled || !w.equipped}
        onClick={() => action('weapon', w.id)}
      >
        <Crosshair size={15} /> Atakuj: {w.name}
      </button>
      {c && session.snapshot && polearmBonusEligible(c, session.snapshot.combat, w) && (
        <button
          className="button secondary wide"
          disabled={disabled}
          onClick={() => action('weapon', w.id, 0, false, true)}
        >
          Polearm Master · bonusowy atak d4
        </button>
      )}
      {tab === 'inventory' && (
        <div className="card-management">
          <label className="sheet-check">
            <input
              type="checkbox"
              disabled={disabled}
              checked={w.equipped}
              onChange={() =>
                void save({
                  ...c!,
                  weapons: c!.weapons.map((item) =>
                    item.id === w.id ? { ...item, equipped: !w.equipped } : item,
                  ),
                  inventory: c!.inventory.map((item) =>
                    item.id === w.id
                      ? {
                          ...item,
                          equipped: !w.equipped,
                          stowedAt: undefined,
                          location: 'equipment',
                        }
                      : item,
                  ),
                })
              }
            />
            Wyposażona
          </label>
          <button
            className="icon-button"
            aria-label={`Edytuj broń ${w.name}`}
            onClick={() => setWeaponEdit(w)}
          >
            <Edit3 size={14} />
          </button>
          <button
            className="icon-button"
            disabled={disabled}
            aria-label={`Usuń broń ${w.name}`}
            onClick={() =>
              void save({
                ...c!,
                weapons: c!.weapons.filter((item) => item.id !== w.id),
                pinned: c!.pinned.filter((key) => key !== `weapon:${w.id}`),
              })
            }
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </article>
  );
  const spellCard = (spell: Spell) => {
    const slotLevel =
      spell.level === 0 ? 0 : Math.max(spell.level, slotChoices[spell.id] ?? spell.level);
    const available =
      (!!ancestryCasting(c!, spell.id) &&
        (c!.resources.find((r) => r.id === `ancestry:${ancestryCasting(c!, spell.id)!.id}`)
          ?.remaining ?? 0) > 0) ||
      !!invocationFor(c!, spell.id) ||
      spell.level === 0 ||
      (c?.slots[slotLevel - 1]?.remaining ?? 0) > 0 ||
      (!!c?.pactSlots.remaining && c.pactSlots.level >= spell.level);
    const effectiveLevel =
      spell.level > 0 && !c!.slots[slotLevel - 1]?.remaining && c!.pactSlots.remaining
        ? Math.max(slotLevel, c!.pactSlots.level)
        : slotLevel;
    const metaEligible = metamagicEligible(c!, spell, effectiveLevel, bookMeta);
    const dice = spellDice(c!, spell, slotLevel);
    const material = materialsFor(
        c!,
        invocationFor(c!, spell.id)?.[3] ? { ...spell, materials: [], components: '' } : spell,
        slotLevel,
      ),
      ritualAllowed =
        spell.ritual &&
        c!.ritualCasting !== 'none' &&
        (c!.ritualCasting === 'book' || spell.prepared) &&
        !session.snapshot!.combat.active;
    return (
      <article
        className={`action-card spell-card ${bookMeta !== 'none' ? (metaEligible ? 'meta-eligible' : 'meta-unavailable') : ''}`}
        key={spell.id}
        data-testid={`spell-${spell.id}`}
      >
        <div className="action-card-title">
          <HoverCard
            label={spell.name}
            className="spell-title-hint"
            content={<SpellPreview spell={spell} />}
          >
            {' '}
            <SpellSigil spell={spell} />
            <div>
              <h3>{spell.name}</h3>
              <p>
                {spell.castingTime} · {spell.range}
              </p>
            </div>
          </HoverCard>
          {pinButton(`spell:${spell.id}`, spell.name)}
        </div>
        <SpellTags spell={spell} />
        <Inspect
          label={`Opis ${spell.name}`}
          content={
            <>
              <p>{spell.description}</p>
              <p>
                {spell.components} · {spell.duration}
              </p>
            </>
          }
        >
          <span className="spell-description-link">Opis i komponenty ⓘ</span>
        </Inspect>
        <div className="spell-detail">
          <span>
            {spell.components} · {spell.duration}
          </span>
          <strong>
            {spell.kind === 'attack'
              ? `Atak ${signed(spellAttack(c!, spell))}`
              : spell.kind === 'save'
                ? `Save ${spell.saveAbility.toUpperCase()} · DC ${spellDC(c!, spell)}`
                : spell.kind === 'utility'
                  ? spell.id === 'magic-missile'
                    ? 'Automatyczne trafienie · 1d4+1 / pocisk'
                    : spell.id === 'tiny-hut'
                      ? 'Obrys 10 stóp · 8 godzin'
                      : 'Efekt rozstrzyga DM'
                  : spell.kind === 'healing'
                    ? 'Leczenie'
                    : 'Pula HP'}
          </strong>
          {spell.kind !== 'utility' && (
            <span>
              {formula(dice)} <DamageBadge type={dice.type} />
            </span>
          )}
        </div>
        <div className="cast-row">
          {bookMeta !== 'none' && (
            <span className="metamagic-cost">
              {metaEligible
                ? `${metamagicCost(bookMeta, effectiveLevel)} SP`
                : 'Nie pasuje do metamagii'}
            </span>
          )}
          {spell.level > 0 && (
            <label>
              <span className="visually-hidden">Poziom rzucenia {spell.name}</span>
              <select
                aria-label={`Poziom rzucenia ${spell.name}`}
                value={slotLevel}
                onChange={(e) =>
                  setSlotChoices((previous) => ({
                    ...previous,
                    [spell.id]: Number(e.target.value),
                  }))
                }
              >
                {c!.slots.map((slot, i) =>
                  i + 1 >= spell.level && (slot.max > 0 || i + 1 === spell.level) ? (
                    <option value={i + 1} key={i}>
                      Poziom {i + 1} · {slot.remaining}/{slot.max}
                    </option>
                  ) : null,
                )}
              </select>
            </label>
          )}
          <button
            className="button primary"
            disabled={
              disabled ||
              !available ||
              (!spell.prepared && spell.level > 0) ||
              !material.possible ||
              !metaEligible ||
              (bookMeta !== 'none' &&
                (c!.resources.find((r) => r.id === 'sorcery-points')?.remaining ?? 0) <
                  metamagicCost(bookMeta, effectiveLevel))
            }
            onClick={() => action('spell', spell.id, slotLevel)}
          >
            <Sparkles size={14} /> Rzuć {spell.name}
          </button>
        </div>
        {spell.ritual && (
          <button
            className="button ritual-button"
            disabled={disabled || !ritualAllowed || !materialsFor(c!, spell, spell.level).possible}
            onClick={() => action('spell', spell.id, spell.level, true)}
          >
            Rytuał · +10 min · bez slotu
          </button>
        )}
        <div
          className={`material-availability ${material.possible ? '' : 'missing'}`}
          title={material.missing.join('; ')}
        >
          {material.possible
            ? material.maxCasts === null
              ? 'Składniki dostępne'
              : `Składniki: ${material.maxCasts} użyć`
            : `Brak: ${material.missing.join('; ')}`}
        </div>
        {!available && <p className="field-note">Brak slotu tego poziomu.</p>}
        {tab === 'spells' && (
          <div className="card-management">
            <label className="sheet-check">
              <input
                type="checkbox"
                disabled={disabled}
                checked={spell.prepared}
                onChange={() =>
                  void save({
                    ...c!,
                    spells: c!.spells.map((s) =>
                      s.id === spell.id ? { ...s, prepared: !s.prepared } : s,
                    ),
                  })
                }
              />
              Dostępne / przygotowane
            </label>
            <button
              className="icon-button"
              aria-label={`Edytuj zaklęcie ${spell.name}`}
              onClick={() => setSpellEdit(spell)}
            >
              <Edit3 size={14} />
            </button>
            <button
              className="icon-button"
              disabled={disabled}
              aria-label={`Usuń zaklęcie ${spell.name}`}
              onClick={() =>
                void save({
                  ...c!,
                  spells: c!.spells.filter((s) => s.id !== spell.id),
                  pinned: c!.pinned.filter((key) => key !== `spell:${spell.id}`),
                })
              }
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <main className="character-workspace" data-testid="character-workspace">
      <header className="character-header">
        {c?.portrait && (
          <Media className="character-header-portrait" src={c.portrait} alt="Portret postaci" />
        )}
        <div>
          <span className="eyebrow">TWOJA OPOWIEŚĆ · D&D 2014</span>
          <h1>{c ? [c.name, c.surname].filter(Boolean).join(' ') : 'Twoje postacie'}</h1>
          <p>
            {c
              ? `${c.className}${c.subclass ? ` · ${c.subclass}` : ''} · poziom ${c.level}`
              : 'Stwórz pierwszą kartę i jej token.'}
          </p>
        </div>
        <div className="character-header-actions">
          {c && !detached && (
            <button
              className="button secondary"
              disabled={editing || creating || !online}
              title="Otwórz kartę na drugim ekranie i wróć do mapy"
              onClick={() => openPanel(tab, c.id, session.credential, notify, back)}
            >
              Oddziel okno ↗
            </button>
          )}
          <button className="button secondary" onClick={back}>
            <ArrowLeft size={14} /> {detached ? 'Zamknij okno' : 'Mapa'}
          </button>
          {c && (
            <button
              className="button secondary"
              disabled={disabled || editing}
              onClick={() => setEditing(true)}
            >
              <Edit3 size={14} /> Edytuj kartę
            </button>
          )}
          <button
            className="button primary"
            disabled={disabled || editing}
            onClick={() => setBuilder('build')}
          >
            <Plus size={14} /> Nowa postać
          </button>
          <details
            className="sheet-more"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) e.currentTarget.open = false;
            }}
          >
            <summary aria-label="Więcej opcji karty">•••</summary>
            <div>
              <button disabled={disabled || editing} onClick={() => setCreating((v) => !v)}>
                Pusta karta
              </button>
              {c && (
                <>
                  <button
                    disabled={disabled || !!session.snapshot?.combat.active}
                    onClick={() => setBuilder(c.progression ? 'advance' : 'configure')}
                  >
                    {c.progression ? 'Awans / multiclass' : 'Zdefiniuj klasy'}
                  </button>
                  <button onClick={() => downloadCharacter(c)}>Eksportuj kartę JSON</button>
                  <label className="file-button">
                    Importuj kartę JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          setImportDraft(await readCharacterFile(file));
                        } catch (e) {
                          notify((e as Error).message);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    onClick={() => {
                      const draft = localDraft(c.id);
                      if (draft) setImportDraft(draft);
                      else notify('Nie ma lokalnego szkicu tej postaci.');
                    }}
                  >
                    Wczytaj lokalny szkic
                  </button>
                </>
              )}
              <button
                onClick={() => window.open(`${location.origin}/?workshop=1`, 'przystan-workshop')}
              >
                Lokalne karty ↗
              </button>
            </div>
          </details>
        </div>
      </header>
      {builder && (
        <CharacterBuilder
          compendium={session.snapshot!.compendium}
          mode={builder}
          initial={builder === 'build' ? undefined : c}
          settings={session.snapshot!.settings}
          rollScores={() => session.request<number[]>('builder:roll', { requestId: createId() })}
          people={
            session.snapshot!.me.role === 'dm' && !session.snapshot!.personalLibrary
              ? session.snapshot!.people
              : []
          }
          close={() => setBuilder(null)}
          save={async (value) => {
            const id = await session.request<string>('character:manage', {
              requestId: createId(),
              kind: builder,
              characterId: c?.id ?? '',
              revision: builder === 'build' ? undefined : c?.revision,
              ...value,
            });
            setSelectedId(id);
            setBuilder(null);
            setTab('sheet');
            notify('Rozwój postaci zapisany.');
          }}
        />
      )}
      {importDraft && c && (
        <section className="import-review" role="region" aria-label="Podgląd importu">
          <strong>
            Wczytać szkic {importDraft.name} do {c.name}?
          </strong>
          <p>
            Poziom {c.level} → {importDraft.level}; maksimum HP {c.hp.max} → {importDraft.hp.max}.
            Zastąpione zostaną także zasoby, wyposażenie i notatki. Właściciel i token kampanii
            zostają zachowane.
          </p>
          <button
            className="button primary"
            onClick={async () => {
              try {
                await session.request('character:manage', {
                  requestId: createId(),
                  kind: 'import',
                  characterId: c.id,
                  revision: c.revision,
                  character: importDraft,
                });
                setImportDraft(null);
                notify('Szkic wczytany do kampanii.');
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            Wczytaj szkic do kampanii
          </button>
          <button onClick={() => setImportDraft(null)}>Anuluj import</button>
        </section>
      )}
      <div className="character-toolbar">
        <label className="character-picker">
          <UserRound size={16} />
          <select
            aria-label="Wybierz postać"
            disabled={editing}
            value={c?.id ?? ''}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setWeaponEdit(null);
              setSpellEdit(null);
            }}
          >
            {characters.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.className}
              </option>
            ))}
          </select>
        </label>
        <div className="sheet-modes" role="group" aria-label="Tryb rzutu z karty">
          {(['normal', 'advantage', 'disadvantage'] as const).map((value) => (
            <button
              key={value}
              className={mode === value ? 'active' : ''}
              onClick={() => setMode(value)}
            >
              {value === 'normal'
                ? 'Normalnie'
                : value === 'advantage'
                  ? 'Advantage'
                  : 'Disadvantage'}
            </button>
          ))}
        </div>
      </div>
      <nav className="character-tabs" aria-label="Sekcje postaci">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            className={tab === key ? 'active' : ''}
            disabled={editing}
            onClick={() => {
              setTab(key);
              setWeaponEdit(null);
              setSpellEdit(null);
            }}
          >
            {key === 'sheet' ? (
              <UserRound size={15} />
            ) : key === 'inventory' ? (
              <Sword size={15} />
            ) : key === 'spells' ? (
              <BookOpen size={15} />
            ) : (
              <Zap size={15} />
            )}
            {label}
          </button>
        ))}
      </nav>
      {c && (
        <ClassAbilityRibbon
          key={c.id}
          c={c}
          session={session}
          notify={notify}
          meta={bookMeta}
          chooseMeta={(value) => {
            setBookMeta(value);
            setTab('spells');
          }}
          maneuver={bookManeuver}
          chooseManeuver={(value) => {
            setBookManeuver(value);
            setTab('inventory');
            setInventoryView('weapons');
          }}
          repelling={repelling}
          chooseRepelling={(value) => {
            setRepelling(value);
            setTab('spells');
          }}
        />
      )}
      <div className="sheet-scroll" ref={scroll}>
        {c && tab === 'sheet' && (
          <>
            <EffectStrip session={session} character={c} notify={notify} />
            <FamiliarControls session={session} character={c} notify={notify} />
            <SpecialActions session={session} character={c} notify={notify} />
          </>
        )}
        {tab === 'spells' &&
          !!c?.resources.find((r) => r.id === 'sorcery-points')?.selections.length && (
            <label className="book-metamagic">
              Metamagia
              <select
                aria-label="Metamagia w spellbooku"
                value={bookMeta}
                onChange={(e) => setBookMeta(e.target.value as typeof bookMeta)}
              >
                <option value="none">Bez metamagii</option>
                {(Object.keys(metamagicNames) as Exclude<Metamagic, 'none'>[])
                  .filter((key) =>
                    c.resources
                      .find((r) => r.id === 'sorcery-points')
                      ?.selections.includes(metamagicNames[key]),
                  )
                  .map((key) => (
                    <option key={key} value={key}>
                      {metamagicNames[key]}
                    </option>
                  ))}
              </select>
              <small>Pasujące zaklęcia są podświetlone; koszt SP jest przy rzucaniu.</small>
            </label>
          )}
        {creating && (
          <form
            className="create-character"
            onSubmit={async (e) => {
              e.preventDefault();
              const result = await send<string>('character:create', {
                name: newName,
                ownerId: owner,
              });
              if (result.ok) {
                setSelectedId(result.value);
                setCreating(false);
                setNewName('');
                setEditing(true);
                setTab('sheet');
              }
            }}
          >
            <input
              aria-label="Imię nowej postaci"
              required
              maxLength={60}
              placeholder="Imię nowej postaci"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            {session.snapshot!.me.role === 'dm' && (
              <select
                aria-label="Właściciel nowej postaci"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              >
                {session.snapshot!.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            <button className="button primary" type="submit" disabled={disabled}>
              Utwórz kartę i token
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label="Anuluj tworzenie postaci"
              onClick={() => setCreating(false)}
            >
              <X size={16} />
            </button>
          </form>
        )}
        {c && editing ? (
          <CharacterEditor
            key={c.id}
            character={c}
            busy={disabled}
            save={save}
            close={() => setEditing(false)}
          />
        ) : (
          c && (
            <>
              {c.concentration && (
                <div className="concentration-banner">
                  <Sparkles size={18} />
                  <div>
                    <strong>Koncentracja: {c.concentration}</strong>
                    <span>
                      Obrażenia wywołują test koncentracji zgodnie z ustawieniami kampanii.
                    </span>
                  </div>
                  <button
                    className="button secondary"
                    disabled={disabled}
                    onClick={() => resource('concentration', 0)}
                  >
                    Zakończ
                  </button>
                </div>
              )}
              <div
                className="magic-dashboard"
                style={{ display: tab === 'inventory' ? 'none' : undefined }}
              >
                {tab === 'spells' && (
                  <div className="spellbook-stats">
                    <span>
                      Atrybut <strong>{c.spellAbility.toUpperCase()}</strong>
                    </span>
                    <span>
                      Atak zaklęciem <strong>{signed(spellAttack(c))}</strong>
                    </span>
                    <span>
                      DC zaklęć <strong>{spellDC(c)}</strong>
                    </span>
                  </div>
                )}
                <div className="slot-bar" aria-label="Sloty zaklęć">
                  {c.slots.some((s) => s.max > 0) ? (
                    c.slots.map(
                      (slot, i) =>
                        slot.max > 0 && (
                          <div key={i} className="slot-level">
                            <span>POZIOM {i + 1}</span>
                            <div className="slot-dots">
                              {Array.from({ length: Math.min(slot.max, 8) }, (_, n) => (
                                <i key={n} className={n < slot.remaining ? 'available' : ''} />
                              ))}
                            </div>
                            <div className="slot-controls">
                              <button
                                disabled={disabled || slot.remaining === 0}
                                aria-label={`Zużyj slot ${i + 1}`}
                                onClick={() => resource('slot', -1, i)}
                              >
                                −
                              </button>
                              <strong data-testid={`slots-${c.id}-${i + 1}`}>
                                {slot.remaining}/{slot.max}
                              </strong>
                              <button
                                disabled={disabled || slot.remaining === slot.max}
                                aria-label={`Odzyskaj slot ${i + 1}`}
                                onClick={() => resource('slot', 1, i)}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        ),
                    )
                  ) : (
                    <div className="no-slots">
                      <BookOpen size={16} />
                      Ta postać nie ma ustawionych slotów. Możesz je dodać w edycji karty.
                    </div>
                  )}
                </div>
              </div>
              {session
                .snapshot!.chat.filter((e) => e.action?.characterId === c.id && !e.action.resolved)
                .slice(-3)
                .map((e) => (
                  <div className="pending-damage" key={e.id}>
                    <Crosshair size={18} />
                    <div>
                      <strong>
                        {e.action!.label}
                        {e.action!.critical ? ' · trafienie krytyczne' : ''}
                      </strong>
                      <span>Po rozstrzygnięciu trafienia / save przez DM-a rzuć obrażenia.</span>
                    </div>
                    <button
                      className="button secondary"
                      disabled={disabled}
                      onClick={() =>
                        void send('character:damage', { characterId: c.id, entryId: e.id })
                      }
                    >
                      Obrażenia: {e.action!.label}
                    </button>
                  </div>
                ))}
              {tab === 'sheet' && (
                <>
                  <div className="character-vitals">
                    <section className="health-card">
                      <div className="sheet-section-heading">
                        <h2>
                          <Heart size={17} /> Punkty życia
                        </h2>
                        <span>
                          TYMCZASOWE <b>{c.hp.temp}</b>
                        </span>
                      </div>
                      <div className="hp-number">
                        <strong data-testid={`hp-${c.id}`}>{c.hp.current}</strong>
                        <span>/ {c.hp.max}</span>
                      </div>
                      <div className="health-track">
                        <i style={{ width: `${(c.hp.current / c.hp.max) * 100}%` }} />
                      </div>
                      <div className="health-controls">
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          aria-label="Wartość zmiany HP"
                          value={healthAmount}
                          onChange={(e) =>
                            setHealthAmount(Math.max(1, Math.min(9999, Number(e.target.value))))
                          }
                        />
                        <button
                          className="button secondary"
                          disabled={disabled}
                          onClick={() => resource('hp', -healthAmount)}
                        >
                          Obrażenia
                        </button>
                        <button
                          className="button secondary"
                          disabled={disabled}
                          onClick={() => resource('hp', healthAmount)}
                        >
                          Ulecz
                        </button>
                      </div>
                      <div className="temporary-controls">
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          aria-label="Nowe tymczasowe HP"
                          value={temp}
                          onChange={(e) =>
                            setTemp(Math.max(0, Math.min(9999, Number(e.target.value))))
                          }
                        />
                        <button
                          className="text-button"
                          disabled={disabled}
                          onClick={() => resource('temp', temp)}
                        >
                          Ustaw tymczasowe HP
                        </button>
                      </div>
                    </section>
                    <section className="defense-card">
                      <ArmorBonuses character={c} save={save} busy={disabled} />
                      <Shield size={19} />
                      <span>KLASA PANCERZA</span>
                      <strong>
                        <ArmorValue character={c} />
                      </strong>
                      <p>{c.armor.label || 'Własny pancerz'}</p>
                      <small>Najedź lub kliknij wynik</small>
                    </section>
                    <section className="small-stats">
                      <button disabled={disabled} onClick={() => action('initiative')}>
                        <span>
                          INICJATYWA <Dice5 size={12} />
                        </span>
                        <strong>
                          {signed(
                            abilityBonus(c, 'dex') +
                              c.initiativeBonus +
                              bonusTotal(c, 'initiative'),
                          )}
                        </strong>
                      </button>
                      <div>
                        <span>BIEGŁOŚĆ</span>
                        <strong>{signed(proficiency(c))}</strong>
                      </div>
                      <div>
                        <span>SZYBKOŚĆ</span>
                        <strong>
                          {c.speed}
                          <small>stóp</small>
                        </strong>
                      </div>
                    </section>
                  </div>
                  <LightControls session={session} c={c} notify={notify} />
                  <Injuries
                    key={c.id}
                    c={c}
                    dm={session.snapshot!.me.role === 'dm' && !session.snapshot!.personalLibrary}
                    busy={busy}
                    change={async (name, targetId) =>
                      (
                        await send('character:manage', {
                          kind: 'injury',
                          characterId: c.id,
                          revision: c.revision,
                          name,
                          targetId,
                        })
                      ).ok
                    }
                  />
                  <div className="ability-grid">
                    {abilities.map((key) => (
                      <button
                        key={key}
                        disabled={disabled}
                        aria-label={`Test ${abilityNames[key]}`}
                        onClick={() => action('ability', key)}
                      >
                        <span>{abilityNames[key]}</span>
                        <strong>{signed(abilityBonus(c, key))}</strong>
                        <small title={'Bazowa wartość: ' + c.abilities[key]}>
                          {abilityScore(c, key) === c.abilities[key]
                            ? c.abilities[key]
                            : c.abilities[key] + ' → ' + abilityScore(c, key)}
                        </small>
                        <Dice5 size={13} />
                      </button>
                    ))}
                  </div>
                  <div className="sheet-columns">
                    <section className="sheet-section">
                      <div className="sheet-section-heading">
                        <h2>Umiejętności</h2>
                        <span>KLIKNIJ, ABY RZUCIĆ</span>
                      </div>
                      {situationalChecks(c).map((b, i) => {
                        const key = b.target.split(':')[1] as keyof typeof skills;
                        if (!Object.hasOwn(skills, key)) return null;
                        return (
                          <button
                            key={i}
                            className="gear-check"
                            disabled={disabled}
                            onClick={() =>
                              void send('character:action', {
                                characterId: c.id,
                                kind: 'skill',
                                key,
                                mode,
                                checkBonusId: b.id,
                                checkItemId: 'sourceId' in b ? b.sourceId : undefined,
                              })
                            }
                          >
                            <Dice5 size={15} />
                            <span>
                              {skills[key][0]} ·{' '}
                              {b.target.startsWith('skillEdge:') ? 'Przewaga' : signed(b.value)}
                              <small>
                                {b.source} · {b.note || b.label}
                              </small>
                            </span>
                          </button>
                        );
                      })}
                      <div className="skill-groups">
                        {skillGroups.map((group) => (
                          <div className="skill-group" key={group.name}>
                            <h3>{group.name}</h3>
                            <div className="skill-list">
                              {group.keys.map((key) => {
                                const [label, attr] = skills[key as keyof typeof skills];
                                return (
                                  <button
                                    key={key}
                                    disabled={disabled}
                                    onClick={() => action('skill', key)}
                                    aria-label={`Rzuć ${label}`}
                                  >
                                    <span className={`skill-dot rank-${skillRank(c, key)}`} />
                                    <span>
                                      {label}
                                      <small>{attr.toUpperCase()}</small>
                                    </span>
                                    <strong>
                                      {signed(skillBonus(c, key as keyof typeof skills))}
                                    </strong>
                                    <Dice5 size={13} />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                    <div>
                      <section className="sheet-section">
                        <div className="sheet-section-heading">
                          <h2>Rzuty obronne</h2>
                        </div>
                        <div className="save-list">
                          {abilities.map((key) => (
                            <button
                              key={key}
                              disabled={disabled}
                              aria-label={`Save ${abilityNames[key]}`}
                              onClick={() => action('save', key)}
                            >
                              <span className={`skill-dot rank-${trainedSave(c, key) ? 1 : 0}`} />
                              <span>{abilityNames[key]}</span>
                              <strong>{signed(saveBonus(c, key))}</strong>
                              <Dice5 size={13} />
                            </button>
                          ))}
                        </div>
                      </section>
                      <section className="sheet-section sheet-notes">
                        <h2>Notatki i zdolności</h2>
                        <p>
                          {c.notes ||
                            'Zapisz zdolności, cechy i własne ustalenia w edytorze karty.'}
                        </p>
                      </section>
                    </div>
                  </div>
                  <ExperienceProgress
                    c={c}
                    session={session}
                    advance={() => setBuilder('advance')}
                  />
                  <CharacterTraits character={c} save={save} busy={disabled} />
                  <CharacterSystems c={c} session={session} notify={notify} />
                  <SummonsPanel c={c} session={session} notify={notify} />
                </>
              )}
              {tab === 'inventory' && (
                <>
                  <nav className="inventory-tabs" aria-label="Miejsca ekwipunku">
                    {(['overview', 'weapons', 'equipment', 'backpack', 'components'] as const).map(
                      (key, i) => (
                        <button
                          key={key}
                          className={inventoryView === key ? 'active' : ''}
                          onClick={() => setInventoryView(key)}
                        >
                          {['Na postaci', 'Broń', 'Wyposażenie', 'Plecak', 'Component pouch'][i]}
                        </button>
                      ),
                    )}
                  </nav>
                  {inventoryView === 'overview' ? (
                    <EquipmentLayout character={c} save={save} busy={disabled} />
                  ) : inventoryView !== 'weapons' ? (
                    <InventoryPanel
                      key={inventoryView}
                      character={c}
                      characters={characters}
                      location={inventoryView}
                      save={save}
                      busy={disabled}
                      relicSession={session}
                      relicNotify={notify}
                      onStore={(itemId, spellId, slotLevel, slotSource, casterId) =>
                        session.request('magic-item:store', {
                          requestId: createId(),
                          characterId: casterId ?? c.id,
                          targetCharacterId: c.id,
                          itemId,
                          spellId,
                          slotLevel,
                          slotSource,
                        })
                      }
                      onUse={(itemId, targetId, choice) =>
                        void session
                          .request('character:action', {
                            requestId: createId(),
                            characterId: c.id,
                            kind: 'item',
                            targetIds: targetId ? [targetId] : [],
                            powerChoice: choice ?? '',
                            key: itemId,
                            mode: 'normal',
                            combatRevision: session.snapshot!.combat.active
                              ? session.snapshot!.combat.revision
                              : undefined,
                          })
                          .catch((e) => notify(e.message))
                      }
                      onCast={(spellId, itemId) =>
                        onIntent({
                          characterId: c.id,
                          kind: 'spell',
                          key: spellId,
                          slotSource: 'item',
                          itemId,
                          slotLevel:
                            storedItemSpell(
                              c.inventory.find((i) => i.id === itemId),
                              spellId,
                            )?.slotLevel ??
                            itemSpell(
                              c.inventory.find((i) => i.id === itemId),
                              spellId,
                            )?.level ??
                            spellLibrary.find((s) => s.id === spellId)?.level ??
                            1,
                        })
                      }
                    />
                  ) : (
                    <>
                      <div className="sheet-section-heading">
                        <div>
                          <h2>Broń i wyposażenie</h2>
                          <p>Bonusy wynikają z atrybutów, biegłości i właściwości broni.</p>
                        </div>
                        <button
                          className="button primary"
                          disabled={disabled}
                          onClick={() => setWeaponEdit('new')}
                        >
                          <Plus size={14} /> Dodaj broń
                        </button>
                      </div>
                      {weaponEdit && (
                        <WeaponEditor
                          key={typeof weaponEdit === 'string' ? 'new' : weaponEdit.id}
                          initial={typeof weaponEdit === 'string' ? undefined : weaponEdit}
                          busy={disabled}
                          close={() => setWeaponEdit(null)}
                          save={async (w) => {
                            if (
                              await save({
                                ...c,
                                weapons: c.weapons.some((item) => item.id === w.id)
                                  ? c.weapons.map((item) => (item.id === w.id ? w : item))
                                  : [...c.weapons, w],
                              })
                            )
                              setWeaponEdit(null);
                          }}
                        />
                      )}
                      <div className="action-grid">{c.weapons.map(weaponCard)}</div>
                      {!c.weapons.length && (
                        <div className="sheet-empty">
                          <Sword size={30} />
                          <h3>Wybierz swój oręż</h3>
                          <p>Dodaj broń, określ jej kości i przypnij atak do szybkich akcji.</p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
              {tab === 'spells' && (
                <>
                  <div className="sheet-section-heading">
                    <div>
                      <h2>Twój spellbook</h2>
                      <p>Przygotuj zaklęcia i wybierz poziom slotu przed rzuceniem.</p>
                    </div>
                    <div className="header-buttons">
                      <button className="button secondary" onClick={() => setLibrary((v) => !v)}>
                        <BookOpen size={14} /> Biblioteka
                      </button>
                      <button
                        className="button primary"
                        disabled={disabled}
                        onClick={() => setSpellEdit('new')}
                      >
                        <Plus size={14} /> Własne zaklęcie
                      </button>
                    </div>
                  </div>
                  {library && (
                    <div className="spell-library">
                      <h3>Podstawowa biblioteka SRD 2014</h3>
                      <p>Krótki zestaw startowy. Możesz edytować kopię zaklęcia w swojej karcie.</p>
                      {spellLibrary.map((s) => (
                        <button
                          key={s.id}
                          disabled={disabled || c.spells.some((item) => item.id === s.id)}
                          onClick={() =>
                            void save({ ...c, spells: [...c.spells, structuredClone(s)] })
                          }
                        >
                          <span>
                            <strong>{s.name}</strong>
                            <small>
                              {s.level ? `Poziom ${s.level}` : 'Cantrip'} · {s.school}
                            </small>
                          </span>
                          {c.spells.some((item) => item.id === s.id) ? (
                            <Check size={15} />
                          ) : (
                            <Plus size={15} />
                          )}
                        </button>
                      ))}
                      <a href="/credits.html" target="_blank" rel="noreferrer">
                        Źródła i licencje
                      </a>
                    </div>
                  )}
                  {spellEdit && (
                    <SpellEditor
                      materialOptions={componentOptions(c)}
                      key={typeof spellEdit === 'string' ? 'new' : spellEdit.id}
                      initial={typeof spellEdit === 'string' ? undefined : spellEdit}
                      busy={disabled}
                      close={() => setSpellEdit(null)}
                      save={async (s) => {
                        if (
                          await save({
                            ...c,
                            spells: c.spells.some((item) => item.id === s.id)
                              ? c.spells.map((item) => (item.id === s.id ? s : item))
                              : [...c.spells, s],
                          })
                        )
                          setSpellEdit(null);
                      }}
                    />
                  )}
                  <input
                    className="spell-search"
                    aria-label="Szukaj zaklęcia"
                    placeholder="Szukaj zaklęcia lub szkoły magii…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <div className="spell-select-filters">
                    <label>
                      Krąg zaklęcia
                      <select
                        aria-label="Krąg w spellbooku"
                        value={spellLevel}
                        onChange={(e) => setSpellLevel(e.target.value)}
                      >
                        <option value="all">Wszystkie kręgi</option>
                        {Array.from({ length: 10 }, (_, i) => (
                          <option key={i} value={i}>
                            {i ? `Krąg ${i}` : 'Cantrip'}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Szkoła magii
                      <select
                        aria-label="Szkoła w spellbooku"
                        value={spellSchool}
                        onChange={(e) => setSpellSchool(e.target.value)}
                      >
                        <option value="all">Wszystkie szkoły</option>
                        {spellSchools.map(([id, en, pl]) => (
                          <option key={id} value={id}>
                            {en} · {pl}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="spell-tag-filter">
                    Rodzaj i działanie
                    <select
                      aria-label="Tag w spellbooku"
                      value={spellTag}
                      onChange={(e) => setSpellTag(e.target.value)}
                    >
                      <option value="all">Wszystkie tagi</option>
                      {Object.entries(spellTagNames).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <nav className="spell-filters" aria-label="Filtry księgi zaklęć">
                    {(['all', 'prepared', 'unprepared', 'ritual'] as const).map((key, i) => (
                      <button
                        key={key}
                        className={spellFilter === key ? 'active' : ''}
                        onClick={() => setSpellFilter(key)}
                      >
                        {['Wszystkie', 'Przygotowane', 'Nieprzygotowane', 'Rytuały'][i]}
                      </button>
                    ))}
                  </nav>
                  <div className="action-grid">
                    {c.spells
                      .filter((s) => spellTag === 'all' || spellTags(s).includes(spellTag))
                      .filter((s) => spellLevel === 'all' || s.level === Number(spellLevel))
                      .filter((s) => spellSchool === 'all' || schoolKey(s.school) === spellSchool)
                      .filter(
                        (s) =>
                          spellFilter === 'all' ||
                          (spellFilter === 'prepared' && (s.prepared || s.level === 0)) ||
                          (spellFilter === 'unprepared' && !s.prepared && s.level > 0) ||
                          (spellFilter === 'ritual' && s.ritual),
                      )
                      .filter((s) =>
                        `${s.name} ${s.school}`
                          .toLocaleLowerCase()
                          .includes(search.toLocaleLowerCase()),
                      )
                      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
                      .map(spellCard)}
                  </div>
                  {!c.spells.length && (
                    <div className="sheet-empty">
                      <BookOpen size={30} />
                      <h3>Pierwsza strona Twojego spellbooka</h3>
                      <p>Dodaj zaklęcie z biblioteki albo stwórz własne.</p>
                    </div>
                  )}
                </>
              )}
              {tab === 'actions' && (
                <>
                  <QuickUtilities c={c} session={session} notify={notify} onIntent={onIntent} />
                  <div className="sheet-section-heading">
                    <div>
                      <h2>Wszystko pod ręką</h2>
                      <p>
                        Przypinaj gwiazdką ulubione bronie i zaklęcia. Korzystają z tych samych
                        zasobów co karta.
                      </p>
                    </div>
                    <Zap size={22} />
                  </div>
                  <div className="action-grid">
                    {c.weapons.filter((w) => c.pinned.includes(`weapon:${w.id}`)).map(weaponCard)}
                    {c.spells.filter((s) => c.pinned.includes(`spell:${s.id}`)).map(spellCard)}
                  </div>
                  {!c.pinned.length && (
                    <div className="sheet-empty">
                      <Star size={30} />
                      <h3>Ułóż własny pasek działań</h3>
                      <p>Otwórz ekwipunek lub spellbook i przypnij przydatne akcje.</p>
                    </div>
                  )}
                </>
              )}
              <div className="sheet-scope">
                <Shield size={14} />
                Wybierz działanie i cele na mapie. Program liczy rzuty i zasoby; DM zatwierdza
                skutki oraz wyjątki.
              </div>
            </>
          )
        )}
      </div>
    </main>
  );
}
