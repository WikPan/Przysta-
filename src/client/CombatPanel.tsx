import { weatherNames } from '../shared/weather';
import { attackManeuvers } from '../shared/martial';
import { DomainPanel } from './DomainPanel';
import { ClassMeter } from './ClassMeter';
import { guardAC } from '../shared/ward-rules';
import { LightControls } from './LightControls';
import { itemSpell, itemPowers } from '../shared/magic-items';
import { rogueLevel } from '../shared/combat-awareness';
import { itemUseKey, ruleText } from '../shared/item-rules';
import { itemActive, offhandEligible } from '../shared/character-extras';
import { ArcaneSigil } from './ArcaneSigil';
import { metamagicEligible, metamagicNames, metamagicCost, type Metamagic } from '../shared/magic';
import { SpellSigil } from './SpellTags';
import { traitChoices, enabledTrait } from '../shared/hit-traits';
import { Orbit, Magnet, Wind, Flame, Dices, Sparkles as TraitStar } from 'lucide-react';
import { useState } from 'react';
import { PanelGrip } from './TableTools';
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
  resistance: Shield,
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
  itemEffect: Sparkles,
  jumpSpell: ArrowDown,
  domain: Sparkles,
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
  const responders = s.characters.filter((v) => combat.legendaryPause && v.turnUses.legendWindow);
  const c =
    responders.find((v) => v.id === selected) ??
    responders[0] ??
    s.characters.find((c) => c.id === selected && combat.actors.some((a) => a.id === c.id)) ??
    s.characters.find((c) => c.id === combat.currentId) ??
    s.characters.find((c) => combat.actors.some((a) => a.id === c.id));
  const actor = combat.actors.find((a) => a.id === c?.id);
  const [modifier, setModifier] = useState<{ owner: string; meta?: Metamagic; maneuver?: string }>({
    owner: '',
  });
  const meta = modifier.owner === c?.id ? modifier.meta : undefined;
  const maneuver = modifier.owner === c?.id ? modifier.maneuver : undefined;
  const sp = c?.resources.find((r) => r.id === 'sorcery-points'),
    dice = c?.resources.find((r) => r.id === 'superiority');
  const compatible = (spell: import('../shared/characters').Spell) =>
    !!c &&
    !!meta &&
    metamagicEligible(c, spell, spell.level, meta) &&
    (sp?.remaining ?? 0) >= metamagicCost(meta, spell.level);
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
  const [ground, setGround] = useState({ x: 0, y: 0, feet: 15, dc: 10 });
  const [damageType, setDamageType] = useState('');
  const turnName = combat.legendaryPause
    ? 'Akcja legendarna · ' + (responders.map((v) => v.name).join(', ') || 'oczekiwanie')
    : combat.phase === 'initiative'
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
        <div className="turn-caption">
          <strong>RUNDA {combat.round}</strong>
          <small title={turnName}>
            {combat.phase === 'initiative' ? 'Zatwierdź inicjatywę' : 'Tura: ' + turnName}
          </small>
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
                      {c.wildShape?.hp ?? c.hp.current}
                      <small>/{c.wildShape?.maxHP ?? c.hp.max}</small>
                    </strong>
                    <span>
                      {c.wildShape
                        ? 'Forma · ' + c.hp.current + ' HP baz.'
                        : '+' + c.hp.temp + ' tymcz.'}
                    </span>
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
                          <small>
                            {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][i]}
                          </small>
                          <i
                            aria-label={'Krąg ' + (i + 1) + ' · ' + slot.remaining + '/' + slot.max}
                          >
                            {Array.from({ length: slot.max }, (_, j) => (
                              <em key={j} className={j < slot.remaining ? 'filled' : ''} />
                            ))}
                          </i>
                        </span>
                      ),
                  )}
                </div>
                <div className="class-meters">
                  {['pact', 'ki', 'superiority'].map((id) => (
                    <ClassMeter c={c} id={id} key={id} />
                  ))}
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
                {(dm ||
                  (!combat.legendaryPause &&
                    s.characters.some((c) => c.id === combat.currentId))) && (
                  <button
                    className="button primary wide next-turn"
                    aria-label={
                      combat.legendaryPause
                        ? 'Pomiń pozostałe akcje legendarne'
                        : dm
                          ? 'Następna tura'
                          : 'Zakończ turę'
                    }
                    disabled={busy || combat.phase === 'initiative'}
                    onClick={() => void send({ kind: 'next' })}
                  >
                    {combat.legendaryPause
                      ? 'Pomiń pozostałe akcje legendarne'
                      : dm
                        ? 'Następna tura'
                        : 'Zakończ turę'}{' '}
                    →
                  </button>
                )}
                {dm && !combat.legendaryPause && (
                  <details className="domains">
                    <summary>Teren i pogoda</summary>
                    <label>
                      Prognoza na 24 godziny
                      <select
                        value={combat.weather ?? 'bezchmurnie'}
                        onChange={(e) =>
                          void send({
                            kind: 'terrain',
                            terrain: 'weather',
                            weather: e.target.value,
                          })
                        }
                      >
                        {weatherNames.map((w) => (
                          <option key={w}>{w}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="button"
                      type="button"
                      disabled={busy}
                      onClick={() => void send({ kind: 'terrain', terrain: 'apply-weather' })}
                    >
                      Zastosuj prognozę
                    </button>
                    <small>
                      Teraz · {combat.currentWeather ?? 'bezchmurnie'}. Mgła ogranicza widok do 5
                      stóp. Deszcz gasi ogniska. Wiatr utrudnia ataki dystansowe. Burza łączy deszcz
                      i wiatr. Śnieg spowalnia. Mróz i zamieć wymagają obrony KON co godzinę. Zamieć
                      łączy śnieg i wiatr z widocznością 10 stóp. Ulewa i burza ograniczają widok do
                      30 stóp.
                    </small>
                    <small>Środek względem {c.name}. X w prawo, Y w dół.</small>
                    <div className="copy-point">
                      {(['x', 'y', 'feet'] as const).map((k) => (
                        <label key={k}>
                          {k === 'feet' ? 'Bok (stopy)' : k.toUpperCase() + ' (pola)'}
                          <input
                            type="number"
                            style={{ width: '100%' }}
                            value={ground[k]}
                            onChange={(e) => setGround({ ...ground, [k]: Number(e.target.value) })}
                          />
                        </label>
                      ))}
                    </div>
                    <label>
                      ST lodu · Akrobatyka
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={ground.dc}
                        onChange={(e) => setGround({ ...ground, dc: +e.target.value })}
                      />
                    </label>
                    {(
                      ['water', 'rough', 'stone', 'gap', 'fog', 'snow', 'ice', 'shelter'] as const
                    ).map((terrain) => (
                      <button
                        type="button"
                        className="button"
                        disabled={busy}
                        key={terrain}
                        onClick={() =>
                          void send({
                            kind: 'terrain',
                            terrain,
                            actorId: c.id,
                            offset: { x: ground.x, y: ground.y },
                            value: ground.feet,
                            slipDC: terrain === 'ice' ? ground.dc : undefined,
                          })
                        }
                      >
                        {
                          {
                            water: '+ Woda',
                            fog: '+ Mgła',
                            snow: '+ Zaspa',
                            ice: '+ Lód',
                            shelter: '+ Schronienie',
                            rough: '+ Trudny teren',
                            stone: '+ Skała',
                            gap: '+ Szczelina',
                          }[terrain]
                        }
                      </button>
                    ))}
                    {combat.zones
                      .filter((z) => z.spellId?.startsWith('terrain-'))
                      .map((z) => (
                        <button
                          type="button"
                          className="button"
                          key={z.id}
                          onClick={() => void send({ kind: 'removeZone', id: z.id })}
                        >
                          Usuń · {z.label} · {z.area.sizeFeet}′ (
                          {Math.floor(z.area.x / s.scene.grid.size)},{' '}
                          {Math.floor(z.area.y / s.scene.grid.size)})
                        </button>
                      ))}
                  </details>
                )}
                <LightControls session={session} c={c} notify={notify} />
                <div className="resource-chips" aria-label="Pozostałe zasoby">
                  {c.resources
                    .filter((r) => !['ki', 'superiority'].includes(r.id))
                    .map((r) => (
                      <span
                        key={r.id}
                        className={r.remaining ? '' : 'empty'}
                        title={
                          r.description +
                          ' · ' +
                          {
                            short: 'krótki odpoczynek',
                            long: 'długi odpoczynek',
                            dawn: 'świt',
                            none: 'ręcznie',
                          }[r.recharge]
                        }
                      >
                        {r.name}{' '}
                        <b>
                          {r.remaining}/{r.max === 999 ? '∞' : r.max}
                        </b>
                      </span>
                    ))}
                  {rogueLevel(c) > 0 && (
                    <span>
                      Sneak Attack{' '}
                      <b>
                        {c.turnUses.sneak === combat.round + ':' + combat.currentId
                          ? 'zużyty'
                          : 'gotowy'}
                      </b>
                    </span>
                  )}
                </div>
              </div>
              {!c.wildShape &&
                c.inventory.filter(itemActive).flatMap(
                  (i) =>
                    i.hitRules
                      ?.filter((r) => r.enabled)
                      .map((r, n) => (
                        <details className="item-rule-state" key={itemUseKey(i.id, r)}>
                          <summary>
                            {i.name}
                            {(i.hitRules?.length ?? 0) > 1 ? ' · ' + (n + 1) : ''}{' '}
                            <b>
                              {actor.usedItemRules?.includes(itemUseKey(i.id, r))
                                ? 'Wykorzystano'
                                : r.frequency === 'own' && combat.currentId !== c.id
                                  ? 'Poza turą'
                                  : 'Aktywny'}
                            </b>
                          </summary>
                          {ruleText(r)}
                        </details>
                      )) ?? [],
                )}
              <p className="combat-movement">
                Ruch: {Math.max(0, movementBudget(c, combat) - actor.moved).toFixed(0)} /{' '}
                {movementBudget(c, combat)} stóp
                {actor.attackAction ? ' · Akcja Atak rozpoczęta' : ''}
              </p>
              <SpecialActions
                combatBar
                key={`special-${c.id}`}
                session={session}
                character={c}
                notify={notify}
                intent={intent}
              />

              <DomainPanel key={'domain-' + c.id} c={c} session={session} notify={notify} />
              <div className="hit-tiles">
                {traitChoices(c).map((t) => {
                  const used = t.own && !!c.turnUses[t.id],
                    on = enabledTrait(c, t);
                  const Icon =
                    (
                      { hadar: Magnet, repel: Wind, genieWrath: Flame, agonizing: Orbit } as Record<
                        string,
                        typeof Magnet
                      >
                    )[t.id] ?? (t.dice ? Dices : TraitStar);
                  const change = async (mode: string) => {
                    try {
                      await session.request('character:manage', {
                        requestId: createId(),
                        characterId: c.id,
                        kind: 'traitMode',
                        resourceId: t.id,
                        traitMode: mode,
                      });
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  };
                  return (
                    <div key={t.id} className={used ? 'spent' : ''}>
                      <button
                        type="button"
                        aria-pressed={on}
                        title={t.hint}
                        aria-label={t.name}
                        disabled={used}
                        onClick={() => void change(on ? 'off' : 'on')}
                      >
                        <Icon size={16} />
                        <span>{t.name}</span>
                        <small>
                          {used
                            ? 'Wykorzystano'
                            : !on
                              ? 'Wył.'
                              : t.own && combat.currentId !== c.id
                                ? 'W swojej turze'
                                : 'Auto'}
                        </small>
                      </button>
                      {t.elements && (
                        <select
                          aria-label="Żywioł Divine Strike"
                          disabled={used}
                          value={
                            ['fire', 'cold', 'lightning'].includes(c.autoTraits[t.id])
                              ? c.autoTraits[t.id]
                              : 'cold'
                          }
                          onChange={(e) => void change(e.target.value)}
                        >
                          <option value="cold">Zimno</option>
                          <option value="fire">Ogień</option>
                          <option value="lightning">Błyskawice</option>
                        </select>
                      )}
                      <span role="tooltip">{t.hint}</span>
                    </div>
                  );
                })}
              </div>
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
              {(sp || dice) && (
                <div className="techniques">
                  {(Object.keys(metamagicNames) as Exclude<Metamagic, 'none'>[])
                    .filter((k) => sp?.selections.includes(metamagicNames[k]))
                    .map((k) => (
                      <button
                        key={k}
                        aria-pressed={meta === k}
                        onClick={() =>
                          setModifier({ owner: c.id, meta: meta === k ? undefined : k })
                        }
                      >
                        <ArcaneSigil
                          identity={k}
                          label={metamagicNames[k]}
                          tag="force"
                          motif={k === 'twinned' ? 'mirror' : k === 'quickened' ? 'clock' : 'star'}
                        />
                        {metamagicNames[k]}
                      </button>
                    ))}
                  {dice?.selections
                    .filter((m) => (attackManeuvers as readonly string[]).includes(m))
                    .map((m) => (
                      <button
                        key={m}
                        disabled={!dice.remaining}
                        aria-pressed={maneuver === m}
                        onClick={() =>
                          setModifier({ owner: c.id, maneuver: maneuver === m ? undefined : m })
                        }
                      >
                        <ArcaneSigil
                          identity={m}
                          label={m}
                          tag="gold"
                          motif={
                            m === 'Precision Attack'
                              ? 'eye'
                              : m === 'Trip Attack'
                                ? 'wing'
                                : m === 'Disarming Attack'
                                  ? 'hand'
                                  : 'sword'
                          }
                        />
                        {m}
                      </button>
                    ))}
                </div>
              )}
              {(meta || maneuver) && (
                <small className="mode-note">
                  {meta
                    ? 'Podświetlone czary obsługują wybraną metamagię.'
                    : 'Wybierz broń do manewru.'}
                </small>
              )}
              <div className="combat-action-list">
                {actor.bonus &&
                  actor.attackAction &&
                  combat.currentId === c.id &&
                  c.weapons
                    .filter((w) => offhandEligible(c, w, actor.attackWeapons))
                    .map((w) => (
                      <button
                        key={'offhand-' + w.id}
                        disabled={busy}
                        className="combat-action empowered"
                        onClick={() =>
                          intent({ characterId: c.id, kind: 'weapon', key: w.id, offhand: true })
                        }
                      >
                        <Sword size={14} />
                        <span>
                          {w.name}
                          <small>Druga ręka · bonus akcja</small>
                        </span>
                      </button>
                    ))}
                {session.snapshot?.combat.effects.some(
                  (e) => e.actorId === c.id && e.tags.includes('alter-claws'),
                ) && (
                  <button
                    className="combat-action empowered"
                    disabled={busy}
                    onClick={() =>
                      intent({ characterId: c.id, kind: 'weapon', key: 'alter-claws' })
                    }
                  >
                    Alter Self · Pazury +1 · 1k6
                  </button>
                )}
                {c.weapons
                  .filter((w) => w.equipped)
                  .map((w) => (
                    <button
                      className={'combat-action' + (maneuver ? ' empowered' : '')}
                      key={w.id}
                      disabled={busy}
                      onClick={() =>
                        intent({ characterId: c.id, kind: 'weapon', key: w.id, maneuver })
                      }
                    >
                      <ArcaneSigil
                        identity={w.id}
                        motif={
                          /kostur|staff/i.test(w.name) ? 'staff' : w.ranged ? 'arrow' : 'sword'
                        }
                        label={w.name}
                        tag="gold"
                      />
                      <span>
                        {w.name}
                        <small>
                          {c.turnUses.commandDie
                            ? 'Commander’s Strike · reakcja'
                            : c.turnUses.battleMagic && actor.bonus && !actor.action
                              ? 'Atak po czarze · bonus'
                              : c.rage.active &&
                                  Number(c.domainTargets.frenzyStart) < s.combat.round &&
                                  actor.bonus &&
                                  !actor.action &&
                                  !actor.attacks &&
                                  !w.ranged
                                ? 'Frenzy · bonus'
                                : 'Akcja Atak'}
                        </small>
                      </span>
                      <b>Atak →</b>
                    </button>
                  ))}
                {!c.wildShape &&
                  c.inventory
                    .filter(itemActive)
                    .flatMap(itemPowers)
                    .map((i) => {
                      const spell = itemSpell(i, i.grantedSpell),
                        pool = i.charges;
                      if (!spell || !pool) return null;
                      const slot =
                        i.forge?.slot &&
                        spell.level > 0 &&
                        c.slots[(i.forge.castLevel ?? spell.level) - 1]?.remaining;
                      return (
                        <button
                          key={i.id + ':' + spell.id}
                          className="combat-action"
                          disabled={
                            busy ||
                            (!pool.risk &&
                              pool.remaining < (i.chargeCasting?.baseCost ?? 1) &&
                              !slot)
                          }
                          onClick={() =>
                            intent({
                              characterId: c.id,
                              kind: 'spell',
                              key: spell.id,
                              slotSource: 'item',
                              itemId: i.id,
                              slotLevel: spell.level,
                            })
                          }
                        >
                          <SpellSigil spell={spell} />
                          <span>
                            {spell.name}
                            <small>
                              {i.name} ·{' '}
                              {i.chargeCasting?.baseCost === 0
                                ? 'bez limitu'
                                : 'koszt ' + (i.chargeCasting?.baseCost ?? 1)}{' '}
                              ·
                              {itemPowers(c.inventory.find((v) => v.id === i.id)!).filter(
                                (v) => v.charges === pool,
                              ).length > 1
                                ? 'wspólna · '
                                : ''}
                              {i.forge?.onKill
                                ? 'zabicie'
                                : {
                                    short: 'krótki odp.',
                                    long: 'długi odp.',
                                    dawn: 'świt',
                                    none: 'bez odnowy',
                                  }[pool.recharge]}
                              {slot ? ' · slot' : ''}
                            </small>
                          </span>
                          <b>
                            {i.chargeCasting?.baseCost === 0
                              ? '∞'
                              : pool.remaining + '/' + pool.max}
                          </b>
                        </button>
                      );
                    })}
                {c.spells
                  .filter(
                    (spell) =>
                      spell.prepared &&
                      (compatible(spell) || c.pinned.includes(`spell:${spell.id}`)),
                  )
                  .map((spell) => (
                    <button
                      className={
                        'combat-action' +
                        (compatible(spell) ? ' empowered' : meta ? ' muted-spell' : '')
                      }
                      key={spell.id}
                      disabled={busy}
                      onClick={() =>
                        intent({
                          characterId: c.id,
                          kind: 'spell',
                          key: spell.id,
                          metamagic: compatible(spell) ? meta : undefined,
                        })
                      }
                    >
                      <SpellSigil spell={spell} />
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
              <details className="manual-pools">
                <summary>Zasoby i zdolności · szczegóły</summary>
                <CharacterSystems key={c.id} c={c} session={session} notify={notify} compact />
              </details>
              <EffectStrip session={session} character={c} notify={notify} />
              {actor.hasteAction && (
                <span className="haste-budget">Haste · dodatkowa akcja dostępna</span>
              )}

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
            <>
              {(dm ||
                (!combat.legendaryPause &&
                  s.characters.some((c) => c.id === combat.currentId))) && (
                <button
                  className="button primary wide next-turn"
                  aria-label={
                    combat.legendaryPause
                      ? 'Pomiń pozostałe akcje legendarne'
                      : dm
                        ? 'Następna tura'
                        : 'Zakończ turę'
                  }
                  disabled={busy || combat.phase === 'initiative'}
                  onClick={() => void send({ kind: 'next' })}
                >
                  {combat.legendaryPause
                    ? 'Pomiń pozostałe akcje legendarne'
                    : dm
                      ? 'Następna tura'
                      : 'Zakończ turę'}{' '}
                  →
                </button>
              )}
              <p className="field-note">
                Wybierz własną jednostkę. DM ma dostęp do kart wszystkich uczestników.
              </p>
            </>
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
        <PanelGrip />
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
                                    ? `Atak ${entry.roll.result} vs KP ${c ? armorClass(c) + guardAC(session.snapshot!, c, entry.action!) : '?'}${entry.action!.critical ? ' · krytyk' : ''}`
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
