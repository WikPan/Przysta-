import { useState } from 'react';
import {
  ArrowDown,
  EyeOff,
  Heart,
  Link2,
  Shield,
  ShieldAlert,
  Skull,
  Snowflake,
  Sparkles,
  Sword,
  Zap,
  X,
  FlaskConical,
} from 'lucide-react';
import { armorClass } from '../shared/characters';
import { conditionNames, type CastIntent, type Condition } from '../shared/combat';
import type { Session } from './useSession';
import { createId } from './id';
import './combat.css';
import { ArmorValue } from './CharacterExtras';
import { CharacterSystems, SummonsPanel } from './CharacterSystems';
import { damageTypes, damageNames } from '../shared/progression-schema';
import { EffectStrip, SpecialActions, FamiliarControls } from './EncounterTools';
import { movementBudget } from '../shared/effects';

const conditionIcons = {
  blinded: EyeOff,
  charmed: Heart,
  deafened: ShieldAlert,
  frightened: ShieldAlert,
  grappled: Link2,
  incapacitated: Skull,
  invisible: EyeOff,
  paralyzed: Snowflake,
  petrified: Shield,
  poisoned: FlaskConical,
  prone: ArrowDown,
  restrained: Link2,
  stunned: Zap,
  unconscious: Skull,
  haste: Zap,
  lethargy: Snowflake,
  burning: Sparkles,
  blessed: Sparkles,
  hexed: Skull,
  dodging: Shield,
  disengaged: ArrowDown,
  mageArmor: Shield,
  guided: Sparkles,
  crusherExposed: Sparkles,
  slowed: Snowflake,
  enlarged: Shield,
  reduced: Shield,
  flying: Shield,
  hidden: EyeOff,
  healingBlocked: Heart,
  shocked: Zap,
};
export function StatusIcon({ condition, label }: { condition: Condition; label?: string }) {
  const Icon = conditionIcons[condition];
  return (
    <span
      className="status-icon"
      title={label ?? conditionNames[condition]}
      aria-label={label ?? conditionNames[condition]}
    >
      <Icon size={13} />
    </span>
  );
}
export function useCombatCommand(session: Session, notify: (text: string) => void) {
  const [busy, setBusy] = useState(false);
  const send = async (value: object) => {
    if (busy) return false;
    setBusy(true);
    try {
      await session.request('combat:command', {
        requestId: createId(),
        revision: session.snapshot!.combat.revision,
        ...value,
      });
      return true;
    } catch (error) {
      notify((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { send, busy: busy || session.status !== 'online' };
}
export function CombatSetup({
  session,
  close,
  notify,
}: {
  session: Session;
  close: () => void;
  notify: (s: string) => void;
}) {
  const snapshot = session.snapshot!,
    { send, busy } = useCombatCommand(session, notify);
  const [ids, setIds] = useState(snapshot.scene.tokens.filter((t) => t.visible).map((t) => t.id));
  return (
    <div className="combat-setup">
      <p>
        Wybierz uczestników. Gospodarz rzuci inicjatywę; wyniki i remisy możesz później skorygować.
        Dla tokenów bez karty powstanie edytowalny szablon NPC.
      </p>
      {snapshot.scene.tokens.map((t) => (
        <label key={t.id}>
          <input
            type="checkbox"
            checked={ids.includes(t.id)}
            onChange={(e) =>
              setIds(e.target.checked ? [...ids, t.id] : ids.filter((id) => id !== t.id))
            }
          />
          <span>{t.name}</span>
          <small>{t.visible ? 'Na scenie' : 'Ukryty'}</small>
        </label>
      ))}
      <button
        className="button primary wide"
        disabled={busy || !ids.length}
        onClick={async () => {
          if (await send({ kind: 'start', tokenIds: ids })) close();
        }}
      >
        <Sword size={15} /> Rzuć inicjatywę i rozpocznij
      </button>
    </div>
  );
}
export function CombatPanel({
  session,
  selected,
  select,
  intent,
  edit,
  notify,
}: {
  session: Session;
  selected: string | null;
  select: (id: string) => void;
  intent: (value: CastIntent) => void;
  edit: (id: string) => void;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    combat = s.combat,
    dm = s.me.role === 'dm';
  const { send, busy } = useCombatCommand(session, notify);
  const c =
    s.characters.find((c) => c.id === selected && combat.actors.some((a) => a.id === c.id)) ??
    s.characters.find((c) => c.id === combat.currentId) ??
    s.characters.find((c) => combat.actors.some((a) => a.id === c.id));
  const actor = combat.actors.find((a) => a.id === c?.id);
  const [expanded, setExpanded] = useState(true),
    [amount, setAmount] = useState(1),
    [details, setDetails] = useState(false);
  const [condition, setCondition] = useState<Condition>('prone'),
    [saveAbility, setSaveAbility] = useState(''),
    [dc, setDC] = useState(10),
    [timing, setTiming] = useState('end'),
    [magical, setMagical] = useState(false),
    [rounds, setRounds] = useState(0);
  const [initiative, setInitiative] = useState('');
  const [damageType, setDamageType] = useState('');
  const turnName =
    combat.phase === 'initiative'
      ? 'Zatwierdź inicjatywę'
      : (s.scene.tokens.find((t) => t.id === combat.currentId)?.name ?? 'Ukryta jednostka');
  const resource = async (kind: string, value: number) => {
    if (!c) return;
    try {
      await session.request('character:resource', {
        requestId: createId(),
        characterId: c.id,
        revision: c.revision,
        kind,
        value,
        damageType,
      });
    } catch (error) {
      notify((error as Error).message);
    }
  };
  return (
    <section className="combat-hud" aria-label="Panel walki">
      <header>
        <span className="combat-live" />
        <div>
          <strong>RUNDA {combat.round}</strong>
          <small>Tura: {turnName}</small>
        </div>
        <button
          className="icon-button"
          aria-label="Zwiń panel walki"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? '−' : '+'}
        </button>
      </header>
      {expanded && (
        <>
          <div
            className={`initiative-strip ${dm ? '' : 'player-initiative-hidden'}`}
            aria-label="Kolejność inicjatywy"
          >
            {combat.actors.map((a) => (
              <button
                key={a.id}
                className={a.id === combat.currentId ? 'current' : ''}
                title={s.scene.tokens.find((t) => t.id === a.id)?.name}
                onClick={() => select(a.id)}
              >
                <b>{a.initiative}</b>
                <span>{s.scene.tokens.find((t) => t.id === a.id)?.name ?? 'Jednostka'}</span>
              </button>
            ))}
          </div>
          {c && actor ? (
            <>
              <div className="combat-actor-heading">
                <select
                  aria-label="Jednostka w panelu walki"
                  value={c.id}
                  onChange={(e) => select(e.target.value)}
                >
                  {s.characters
                    .filter((c) => combat.actors.some((a) => a.id === c.id))
                    .map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <button className="text-button" onClick={() => edit(c.id)}>
                  Karta ↗
                </button>
              </div>
              <div className="combat-hud-pinned">
                <div className="combat-vitals">
                  <div>
                    <Heart size={14} />
                    <strong data-testid="combat-hp">
                      {c.hp.current}
                      <small>/{c.hp.max}</small>
                    </strong>
                    <span>+{c.hp.temp} tymcz.</span>
                  </div>
                  <div>
                    <Shield size={14} />
                    <strong>
                      <ArmorValue character={c} />
                    </strong>
                    <span>KP</span>
                  </div>
                  <div>
                    <Sword size={14} />
                    <strong data-testid="combat-attacks">
                      {actor.attacks}
                      <small>/{c.attacksPerAction}</small>
                    </strong>
                    <span>ataków</span>
                  </div>
                </div>
                <div className="combat-slots">
                  {c.slots.map(
                    (slot, i) =>
                      slot.max > 0 && (
                        <span key={i} title={`Krąg ${i + 1}: ${slot.remaining}/${slot.max}`}>
                          <small>KRĄG {i + 1}</small>
                          <b>
                            {slot.remaining}/{slot.max}
                          </b>
                          <i>
                            {'●'.repeat(Math.min(slot.remaining, 8))}
                            {'○'.repeat(Math.min(slot.max - slot.remaining, 8))}
                          </i>
                        </span>
                      ),
                  )}
                </div>
                <div className="combat-budgets">
                  {(['action', 'bonus', 'reaction'] as const).map((key, i) => (
                    <button
                      key={key}
                      className={actor[key] ? 'available' : 'spent'}
                      disabled={busy || (!dm && !actor[key])}
                      title={dm ? 'Kliknij, aby skorygować zasób' : 'Oznacz jako wykorzystane'}
                      onClick={() =>
                        void send({
                          kind: 'budget',
                          actorId: c.id,
                          resource: key,
                          value: actor[key] ? 0 : 1,
                        })
                      }
                    >
                      <i />
                      {['Akcja', 'Bonus akcja', 'Reakcja'][i]}
                    </button>
                  ))}
                </div>
              </div>
              <p className="combat-movement">
                Ruch: {Math.max(0, movementBudget(c, combat) - actor.moved).toFixed(0)} /{' '}
                {movementBudget(c, combat)} stóp
                {actor.attackAction ? ' · Akcja Atak rozpoczęta' : ''}
              </p>
              <div className="combat-statuses">
                {combat.effects
                  .filter((e) => e.actorId === c.id)
                  .map((e) => (
                    <span key={e.id}>
                      <StatusIcon condition={e.condition} label={e.label} />
                      {conditionNames[e.condition]}
                      {dm && (
                        <button
                          aria-label={`Usuń stan ${e.label}`}
                          disabled={busy}
                          onClick={() => void send({ kind: 'removeEffect', id: e.id })}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
              </div>
              {c.concentration && (
                <div className="combat-concentration">
                  <Sparkles size={13} />
                  <span>Koncentracja: {c.concentration}</span>
                  <button
                    disabled={busy}
                    aria-label="Zakończ koncentrację"
                    onClick={() => void send({ kind: 'concentrationEnd', actorId: c.id })}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              <div className="combat-action-list">
                {c.weapons
                  .filter((w) => w.equipped)
                  .map((w) => (
                    <button
                      className="combat-action"
                      key={w.id}
                      disabled={busy}
                      onClick={() => intent({ characterId: c.id, kind: 'weapon', key: w.id })}
                    >
                      <Sword size={14} />
                      <span>
                        {w.name}
                        <small>Akcja Atak</small>
                      </span>
                      <b>Atak →</b>
                    </button>
                  ))}
                {c.spells
                  .filter((spell) => spell.prepared && c.pinned.includes(`spell:${spell.id}`))
                  .map((spell) => (
                    <button
                      className="combat-action"
                      key={spell.id}
                      disabled={busy}
                      onClick={() => intent({ characterId: c.id, kind: 'spell', key: spell.id })}
                    >
                      <Sparkles size={14} />
                      <span>
                        {spell.name}
                        <small>
                          {spell.level ? `Krąg ${spell.level}` : 'Cantrip'} ·{' '}
                          {spell.cost === 'bonus'
                            ? 'Bonus akcja'
                            : spell.cost === 'reaction'
                              ? 'Reakcja'
                              : 'Akcja'}
                        </small>
                      </span>
                      <b>Rzuć →</b>
                    </button>
                  ))}
              </div>
              {c.spells.length > 0 && (
                <select
                  aria-label="Wybierz zaklęcie w walce"
                  value=""
                  onChange={(e) =>
                    e.target.value &&
                    intent({ characterId: c.id, kind: 'spell', key: e.target.value })
                  }
                >
                  <option value="">Wszystkie przygotowane zaklęcia…</option>
                  {c.spells
                    .filter((spell) => spell.prepared)
                    .map((spell) => (
                      <option key={spell.id} value={spell.id}>
                        {spell.name} · {spell.level ? 'krąg ' + spell.level : 'cantrip'}
                      </option>
                    ))}
                </select>
              )}
              <small className="controller-label">
                {c.summon
                  ? 'Summon gracza'
                  : c.ownerId === s.me.id
                    ? 'Twoja jednostka'
                    : `Gracz: ${s.people.find((p) => p.id === c.ownerId)?.name ?? 'DM'}`}
              </small>
              <button
                className="button secondary combat-undo"
                disabled={busy || combat.currentId !== c.id || !actor.turnStart || !actor.moved}
                onClick={() => void send({ kind: 'undoMovement', actorId: c.id })}
              >
                Cofnij ruch do początku tury
              </button>
              <CharacterSystems key={c.id} c={c} session={session} notify={notify} compact />
              <EffectStrip session={session} character={c} notify={notify} />
              {actor.hasteAction && (
                <span className="haste-budget">Haste · dodatkowa akcja dostępna</span>
              )}
              <SpecialActions session={session} character={c} notify={notify} />
              <FamiliarControls session={session} character={c} notify={notify} />
              <details className="combat-summons">
                <summary>Summony i towarzysze</summary>
                <SummonsPanel key={c.id} c={c} session={session} notify={notify} />
              </details>
              <button
                className="text-button combat-details-toggle"
                onClick={() => setDetails((v) => !v)}
              >
                {details ? 'Ukryj' : 'Pokaż'} HP, stany i korekty
              </button>
              {details && (
                <div className="combat-details">
                  <div className="combat-hp-controls">
                    <select
                      aria-label="Typ obrażeń ręcznych"
                      value={damageType}
                      onChange={(e) => setDamageType(e.target.value)}
                    >
                      <option value="">Obrażenia bez typu</option>
                      {damageTypes.map((type) => (
                        <option key={type} value={type}>
                          {damageNames[type]}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Obrażenia lub leczenie w walce"
                      type="number"
                      min={1}
                      max={9999}
                      value={amount}
                      onChange={(e) =>
                        setAmount(Math.max(1, Math.min(9999, Number(e.target.value))))
                      }
                    />
                    <button disabled={busy} onClick={() => void resource('hp', -amount)}>
                      Obrażenia
                    </button>
                    <button disabled={busy} onClick={() => void resource('hp', amount)}>
                      Leczenie
                    </button>
                  </div>
                  {dm && (
                    <>
                      <label>
                        Inicjatywa{' '}
                        <input
                          aria-label="Nowa inicjatywa"
                          type="number"
                          min={-100}
                          max={100}
                          value={initiative}
                          placeholder={String(actor.initiative)}
                          onChange={(e) => setInitiative(e.target.value)}
                        />
                        <button
                          disabled={busy || !initiative}
                          onClick={() =>
                            void send({
                              kind: 'initiative',
                              actorId: c.id,
                              value: Number(initiative),
                            })
                          }
                        >
                          Ustaw
                        </button>
                      </label>
                      <label>
                        Ataki w tej turze{' '}
                        <input
                          type="number"
                          aria-label="Pozostałe ataki"
                          min={0}
                          max={20}
                          value={actor.attacks}
                          onChange={(e) =>
                            void send({
                              kind: 'budget',
                              actorId: c.id,
                              resource: 'attacks',
                              value: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <button
                        onClick={() =>
                          void send({
                            kind: 'budget',
                            actorId: c.id,
                            resource: 'movement',
                            value: 0,
                          })
                        }
                        disabled={busy}
                      >
                        Przywróć ruch
                      </button>
                      <div className="combat-effect-editor">
                        <select
                          aria-label="Nowy stan"
                          value={condition}
                          onChange={(e) => setCondition(e.target.value as Condition)}
                        >
                          {Object.entries(conditionNames).map(([id, label]) => (
                            <option value={id} key={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Save przeciw stanowi"
                          value={saveAbility}
                          onChange={(e) => setSaveAbility(e.target.value)}
                        >
                          <option value="">Bez powtarzanego save</option>
                          {['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => (
                            <option value={a} key={a}>
                              {a.toUpperCase()}
                            </option>
                          ))}
                        </select>
                        {saveAbility && (
                          <>
                            <label>
                              DC{' '}
                              <input
                                aria-label="DC stanu"
                                type="number"
                                value={dc}
                                min={0}
                                max={1000}
                                onChange={(e) => setDC(Number(e.target.value))}
                              />
                            </label>
                            <select
                              aria-label="Moment save"
                              value={timing}
                              onChange={(e) => setTiming(e.target.value)}
                            >
                              <option value="end">Na końcu tury</option>
                              <option value="start">Na początku tury</option>
                            </select>
                          </>
                        )}
                        <label>
                          Czas (0 = ręcznie){' '}
                          <input
                            aria-label="Rundy stanu"
                            type="number"
                            min={0}
                            max={10000}
                            value={rounds}
                            onChange={(e) => setRounds(Number(e.target.value))}
                          />
                        </label>
                        <label className="check-line">
                          <input
                            type="checkbox"
                            aria-label="Efekt magiczny"
                            checked={magical}
                            onChange={(e) => setMagical(e.target.checked)}
                          />
                          Efekt magiczny · uwzględnij ochronę przed magią
                        </label>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void send({
                              kind: 'effect',
                              actorId: c.id,
                              condition,
                              saveAbility: saveAbility || null,
                              dc,
                              timing,
                              magical,
                              rounds,
                            })
                          }
                        >
                          Nałóż stan
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="field-note">
              Wybierz własną jednostkę. DM ma dostęp do kart wszystkich uczestników.
            </p>
          )}
          {(dm || s.characters.some((c) => c.id === combat.currentId)) && (
            <button
              className="button primary wide next-turn"
              aria-label={dm ? 'Następna tura' : 'Zakończ turę'}
              disabled={busy || combat.phase === 'initiative'}
              onClick={() => void send({ kind: 'next' })}
            >
              {dm ? 'Następna tura' : 'Zakończ turę'} →
            </button>
          )}
          {dm && (
            <div className="combat-settings">
              <label>
                <input
                  type="checkbox"
                  checked={combat.settings.concentrationAuto}
                  onChange={(e) =>
                    void send({
                      kind: 'settings',
                      auto: e.target.checked,
                      dc: combat.settings.concentrationMinDC,
                    })
                  }
                />
                Automatyczne testy koncentracji
              </label>
              <label>
                Minimum DC{' '}
                <input
                  aria-label="Minimum DC koncentracji"
                  type="number"
                  min={1}
                  max={50}
                  value={combat.settings.concentrationMinDC}
                  onChange={(e) =>
                    void send({
                      kind: 'settings',
                      auto: combat.settings.concentrationAuto,
                      dc: Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function CombatChecks({
  session,
  notify,
}: {
  session: Session;
  notify: (s: string) => void;
}) {
  const s = session.snapshot!,
    { send, busy } = useCombatCommand(session, notify),
    [mode, setMode] = useState<'normal' | 'advantage' | 'disadvantage'>('normal');
  const checks = s.combat.checks.filter((check) => check.success === null);
  const pending =
    s.me.role === 'dm'
      ? s.chat.filter((e) => e.action?.targets?.some((t) => !t.applied)).slice(-8)
      : [];
  const [open, setOpen] = useState(true);
  if (!checks.length && !pending.length) return null;
  return (
    <section className="combat-checks" aria-label="Rzuty i rozstrzygnięcia">
      <header>
        <strong>
          {checks.length} testów · {pending.length} działań
        </strong>
        <button
          className="icon-button"
          aria-label="Zwiń rozstrzygnięcia"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? '−' : '+'}
        </button>
      </header>
      {open && (
        <>
          {checks.length > 0 && (
            <select
              aria-label="Tryb rzutu obronnego"
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option value="normal">Normalnie</option>
              <option value="advantage">Advantage</option>
              <option value="disadvantage">Disadvantage</option>
            </select>
          )}
          {checks.map((check) => (
            <article key={check.id} data-testid={`check-${check.id}`}>
              <strong>
                {s.scene.tokens.find((t) => t.id === check.actorId)?.name} · {check.label}
              </strong>
              <p>
                Save {check.ability.toUpperCase()} · DC {check.dc}
              </p>
              <div>
                <button
                  disabled={busy}
                  onClick={() => void send({ kind: 'check', id: check.id, choice: 'roll', mode })}
                >
                  Rzuć save
                </button>
                <button
                  disabled={busy}
                  onClick={() => void send({ kind: 'check', id: check.id, choice: 'fail' })}
                >
                  Porażka z wyboru
                </button>
                {s.me.role === 'dm' && (
                  <button
                    disabled={busy}
                    onClick={() => void send({ kind: 'check', id: check.id, choice: 'pass' })}
                  >
                    Sukces DM
                  </button>
                )}
              </div>
            </article>
          ))}
          {pending.map((entry) => (
            <article key={entry.id}>
              <strong>
                {entry.author} · {entry.action!.label}
              </strong>
              {!entry.action!.resolved && (
                <button
                  disabled={busy}
                  onClick={async () => {
                    try {
                      await session.request('character:damage', {
                        requestId: createId(),
                        characterId: entry.action!.characterId,
                        entryId: entry.id,
                      });
                    } catch (error) {
                      notify((error as Error).message);
                    }
                  }}
                >
                  Rzuć obrażenia
                </button>
              )}
              {entry
                .action!.targets?.filter((t) => !t.applied)
                .sort((a, b) =>
                  entry.action!.effect === 'pool'
                    ? (s.characters.find((c) => c.id === a.id)?.hp.current ?? Infinity) -
                      (s.characters.find((c) => c.id === b.id)?.hp.current ?? Infinity)
                    : 0,
                )
                .map((target) => {
                  const c = s.characters.find((c) => c.id === target.id),
                    check = s.combat.checks.find((check) => check.id === target.checkId);
                  const resolution =
                    entry.action!.resolution ??
                    (entry.action!.effect === 'pool'
                      ? 'pool'
                      : entry.action!.effect === 'healing'
                        ? 'healing'
                        : target.checkId
                          ? 'save'
                          : entry.roll
                            ? 'attack'
                            : 'utility');
                  return (
                    <div className="combat-resolution" key={target.id}>
                      <span>
                        {c?.name ?? 'Cel'}
                        <small>
                          {check
                            ? check.success === null
                              ? `Save ${check.ability.toUpperCase()} · DC ${check.dc} · oczekuje`
                              : check.success
                                ? `Save ${check.ability.toUpperCase()}: ${check.result ?? 'decyzja'} vs DC ${check.dc} · sukces`
                                : `Save ${check.ability.toUpperCase()}: ${check.result ?? 'decyzja'} vs DC ${check.dc} · porażka`
                            : resolution === 'pool'
                              ? `Pula HP ${entry.action!.damageTotal ?? entry.roll?.result ?? 0} · cel ma ${c?.hp.current ?? '?'} HP · bez ataku / save`
                              : resolution === 'healing'
                                ? `Leczenie · ${entry.action!.damageTotal ?? entry.roll?.result ?? 0} HP`
                                : resolution === 'save'
                                  ? `Save ${entry.action!.saveAbility?.toUpperCase() ?? ''} vs DC ${entry.action!.dc ?? '?'}`
                                  : entry.roll && resolution === 'attack'
                                    ? `Atak ${entry.roll.result} vs KP ${c ? armorClass(c) : '?'}${entry.action!.critical ? ' · krytyk' : ''}`
                                    : 'Efekt zaklęcia'}
                          {entry.action!.damageTotal !== undefined
                            ? ` · wynik ${entry.action!.damageTotal}`
                            : ''}
                        </small>
                      </span>
                      <button
                        disabled={
                          busy ||
                          !entry.action!.resolved ||
                          check?.success === null ||
                          entry.roll?.review?.status === 'pending' ||
                          s.chat.some(
                            (e) =>
                              e.roll?.review?.checkId === target.checkId &&
                              e.roll.review.status === 'pending',
                          )
                        }
                        onClick={() =>
                          void send({ kind: 'apply', id: entry.id, targetId: target.id })
                        }
                      >
                        Zastosuj
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          void send({
                            kind: 'apply',
                            id: entry.id,
                            targetId: target.id,
                            accept: false,
                          })
                        }
                      >
                        Pomiń
                      </button>
                    </div>
                  );
                })}
            </article>
          ))}
        </>
      )}
    </section>
  );
}

export function TurnRibbon({ session }: { session: Session }) {
  const s = session.snapshot!,
    combat = s.combat;
  return (
    <section className="turn-ribbon" aria-label="Tury graczy">
      <span>
        RUNDA <b>{combat.round}</b>
      </span>
      <div>
        {combat.actors.map((actor) => (
          <span
            key={actor.id}
            className={`${actor.id === combat.currentId ? 'current' : ''} ${s.characters.some((c) => c.id === actor.id && c.ownerId === s.me.id) ? 'own' : ''}`}
            aria-current={actor.id === combat.currentId ? 'step' : undefined}
          >
            <b>{actor.initiative}</b>
            {s.scene.tokens.find((t) => t.id === actor.id)?.name ?? 'Jednostka'}
            {s.characters.some((c) => c.id === actor.id && c.ownerId === s.me.id) ? ' · TY' : ''}
          </span>
        ))}
      </div>
      {!combat.currentId && (
        <small>
          {combat.phase === 'initiative' ? 'Oczekiwanie na inicjatywę' : 'Tura ukrytej jednostki'}
        </small>
      )}
    </section>
  );
}
export function AreaLegend({
  session,
  notify,
}: {
  session: Session;
  notify: (text: string) => void;
}) {
  const s = session.snapshot!,
    { send, busy } = useCombatCommand(session, notify);
  const areas = [
    ...s.combat.zones.map((z) => ({ ...z, type: 'zone' })),
    ...s.combat.concentrations.filter((c) => c.area).map((c) => ({ ...c, type: 'concentration' })),
  ];
  if (!areas.length) return null;
  return (
    <section className="area-legend" aria-label="Trwałe obszary">
      {areas.map((area) => (
        <span key={area.id}>
          <Sparkles size={11} />
          {area.label}
          {s.characters.some((c) => c.id === area.actorId) && (
            <button
              aria-label={`Usuń obszar ${area.label}`}
              disabled={busy}
              onClick={() =>
                void send({
                  kind: area.type === 'zone' ? 'removeZone' : 'concentrationEnd',
                  id: area.id,
                  actorId: area.actorId,
                })
              }
            >
              <X size={11} />
            </button>
          )}
        </span>
      ))}
    </section>
  );
}
