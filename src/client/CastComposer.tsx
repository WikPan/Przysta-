import { abilityScore } from '../shared/character-extras.js';
import { itemActive } from '../shared/character-extras';
import { applySpellSniper } from '../shared/feat-spells';
import { PanelGrip } from './TableTools';
import {
  layHands,
  powerItem,
  itemSpell,
  storedItemSpell,
  itemChargeCost,
} from '../shared/magic-items';
import {
  genieKind,
  wrathAvailable,
  riderTurn,
  type CrusherDirection,
} from '../shared/attack-riders';
import { ancestryCasting } from '../shared/ancestry';
import { techniqueWeapon, improvisedWeapon } from '../shared/equipment-actions';
import { attackConditions } from '../shared/attack-conditions';
import { rogueLevel, sneakEligibility, flankingAlly } from '../shared/combat-awareness';
import { invocationFor } from '../shared/invocation-spells';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, X } from 'lucide-react';
import {
  areaContains,
  feetDistance,
  targetCount,
  type Area,
  type CastIntent,
} from '../shared/combat';
import { formula, spellDice, spellDC } from '../shared/characters';
import { materialsFor } from '../shared/character-extras';
import type { Session } from './useSession';
import { createId } from './id';
import { canTwin, metamagicCost, metamagicNames, type Metamagic } from '../shared/magic';
import { familiarForms } from '../shared/familiars';
export type TargetPreview = {
  casterId: string;
  rangeFeet: number;
  targetIds: string[];
  area: Area | null;
  valid?: boolean;
};
export type PlacementSignal = { seq: number; point: { x: number; y: number } };
export type TargetClick = { seq: number; id: string };
export function CastComposer({
  session,
  intent,
  point,
  close,
  preview,
  notify,
  confirm,
  clicked,
}: {
  session: Session;
  intent: CastIntent;
  point: { x: number; y: number } | null;
  close: () => void;
  preview: (value: TargetPreview | null) => void;
  notify: (value: string) => void;
  confirm?: PlacementSignal | null;
  clicked?: TargetClick | null;
}) {
  const s = session.snapshot!,
    c = s.characters.find((c) => c.id === intent.characterId)!;
  const original =
      intent.kind === 'spell'
        ? intent.slotSource === 'item'
          ? (itemSpell(
              c.inventory.find((i) => i.id === intent.itemId),
              intent.key,
            ) ?? c.spells.find((spell) => spell.id === intent.key))
          : c?.spells.find((spell) => spell.id === intent.key)
        : undefined,
    weapon =
      intent.kind === 'weapon'
        ? intent.improvisedItemId
          ? improvisedWeapon(c, intent.improvisedItemId)
          : (techniqueWeapon(c, intent.key) ?? c?.weapons.find((w) => w.id === intent.key))
        : undefined,
    originalOrigin = s.scene.tokens.find((t) => t.id === c?.id);
  const [healingPoints, setHealingPoints] = useState(1);
  const baseItem = c.inventory.find((i) => i.id === intent.itemId);
  const castingItem = baseItem && powerItem(baseItem, intent.key),
    storedSpell = storedItemSpell(castingItem, intent.key);
  const [agonizing, setAgonizing] = useState(true);
  const [beam, setBeam] = useState(0);
  const [hadarBeam, setHadarBeam] = useState(-1);
  const [repelBeams, setRepelBeams] = useState<number[]>(
    intent.repelAll ? Array.from({ length: 10 }, (_, i) => i) : [],
  );
  const [maneuver, setManeuver] = useState(intent.maneuver ?? 'none');
  const [deliveryId, setDeliveryId] = useState('');
  const [thornPull, setThornPull] = useState(false);
  const [protectedIds, setProtectedIds] = useState<string[]>([]);
  const origin = deliveryId ? s.scene.tokens.find((t) => t.id === deliveryId) : originalOrigin;
  const [itemSlot, setItemSlot] = useState(
    !!(castingItem?.forge?.slot && !castingItem.charges?.remaining && original?.level),
  );
  const [slot, setSlot] = useState(
      intent.ritual
        ? (original?.level ?? 0)
        : Math.max(
            original?.level ?? 0,
            (original?.id.endsWith(':ancestry')
              ? ancestryCasting(c, original.id)?.level
              : undefined) ??
              castingItem?.forge?.castLevel ??
              intent.slotLevel ??
              (original?.level && !c.slots[original.level - 1]?.remaining && c.pactSlots.remaining
                ? c.pactSlots.level
                : 0),
          ),
    ),
    [angle, setAngle] = useState(0),
    [curseItemId, setCurseItemId] = useState(''),
    [targets, setTargets] = useState<string[]>(
      intent.targetIds ?? (original?.targeting.kind === 'self' ? [c.id] : []),
    ),
    [mode, setMode] = useState<'normal' | 'advantage' | 'disadvantage'>(intent.mode ?? 'normal'),
    [ritual, setRitual] = useState(!!intent.ritual),
    [busy, setBusy] = useState(false),
    [source, setSource] = useState<'spellcasting' | 'pact' | 'item' | 'invocation' | 'ancestry'>(
      intent.slotSource ??
        (original?.id.endsWith(':ancestry') ? 'ancestry' : undefined) ??
        (original && invocationFor(c, original.id) ? 'invocation' : undefined) ??
        (original?.level && !c.slots[original.level - 1]?.remaining && c.pactSlots.remaining
          ? 'pact'
          : 'spellcasting'),
    ),
    [meta, setMeta] = useState<Metamagic>(intent.metamagic ?? 'none'),
    [reactionTo, setReactionTo] = useState(intent.reactionTo ?? '');
  const spell = useMemo(() => {
    if (!original) return undefined;
    const result = structuredClone(original);
    result.id = result.canonicalId ?? result.id;
    if (result.id === 'eldritch-blast') {
      if (c.progression?.choices.invocations?.includes('Eldritch Spear'))
        result.targeting.rangeFeet = 300;
      if (agonizing && c.progression?.choices.invocations?.includes('Agonizing Blast'))
        result.dice.bonus += Math.floor((abilityScore(c, 'cha') - 10) / 2);
    }
    applySpellSniper(c, result);
    if (meta === 'twinned' && canTwin(c, original, slot)) result.targeting.baseTargets = 2;
    if (meta === 'quickened') result.cost = 'bonus';
    if (meta === 'distant')
      result.targeting.rangeFeet = /^touch|^dotyk/i.test(result.range)
        ? 30
        : result.targeting.rangeFeet * 2;
    if (meta === 'extended') result.durationRounds = Math.min(14400, result.durationRounds * 2);
    return result;
  }, [original, meta, slot, c, agonizing]);
  const inFlight = useRef(false),
    t = spell?.targeting,
    range = t?.rangeFeet ?? Math.max(...(weapon?.range.match(/\d+/g)?.map(Number) ?? [5]));
  const [genieWrath, setGenieWrath] = useState(false),
    [crusherDirection, setCrusherDirection] = useState<CrusherDirection>('none');
  const [powerAttack, setPowerAttack] = useState(false),
    [savageAttacker, setSavageAttacker] = useState(true);
  const [sneakAttack, setSneakAttack] = useState(false),
    [smiteSlot, setSmiteSlot] = useState(0),
    [undeadRenew, setUndeadRenew] = useState(false);
  const [undeadForm, setUndeadForm] = useState('skeleton'),
    [fictionalCorpse, setFictionalCorpse] = useState(false);
  const [sizeMode, setSizeMode] = useState('enlarge'),
    [willing, setWilling] = useState(true);
  const [familiarForm, setFamiliarForm] = useState('owl'),
    [familiarNature, setFamiliarNature] = useState('fey'),
    [ammoId, setAmmoId] = useState(
      c.inventory.find((i) => i.ammo?.kind === weapon?.ammunition && i.quantity > 0)?.id ?? '',
    );
  const opportunity = s.combat.opportunities?.find((o) => o.id === intent.opportunityId);
  const tokens = s.scene.tokens
    .map((t) => (opportunity?.targetId === t.id ? { ...t, ...opportunity.from } : t))
    .filter((token) => !s.combat.active || s.combat.actors.some((a) => a.id === token.id));
  const makeArea = (p: { x: number; y: number } | null, degrees = angle): Area | null => {
    if (!t || t.kind !== 'area' || !origin) return null;
    const center = t.origin === 'caster' ? origin : p;
    if (!center) return null;
    return {
      altitude: t.origin === 'caster' ? origin.altitude : 0,
      x: center.x,
      y: center.y,
      angle: (degrees * Math.PI) / 180,
      shape: t.shape,
      sizeFeet: Math.min(
        1000,
        t.sizeFeet + Math.max(0, slot - (spell?.level ?? 0)) * t.extraSizePerSlot,
      ),
      widthFeet: t.widthFeet,
    };
  };
  useEffect(() => {
    if (t?.origin === 'caster' && origin && point)
      setAngle(Math.round((Math.atan2(point.y - origin.y, point.x - origin.x) * 180) / Math.PI));
  }, [point, origin, t?.origin]);
  const area = useMemo(() => makeArea(point), [t, origin, point, angle, slot, spell?.level]);
  const eligible = tokens
    .filter(
      (token) =>
        spell?.id !== 'animate-dead' ||
        (undeadRenew
          ? s.characters.some(
              (p) =>
                p.id === token.id &&
                p.undeadControl?.casterId === c.id &&
                p.undeadControl.controlled,
            )
          : token.vitals?.state === 'dead'),
    )
    .filter((token) =>
      t?.kind === 'self'
        ? token.id === c.id
        : area
          ? areaContains(area, token, s.scene.grid.size)
          : origin && feetDistance(origin, token, s.scene.grid.size) <= range + 0.01,
    );
  eligible.sort((a, b) =>
    origin
      ? feetDistance(origin, a, s.scene.grid.size) - feetDistance(origin, b, s.scene.grid.size)
      : 0,
  );
  const maximum =
    spell?.id === 'animate-dead' && undeadRenew
      ? 4 + 2 * Math.max(0, slot - 3)
      : spell
        ? targetCount(spell.targeting, spell.level, slot, c.level)
        : 1;
  const validArea =
    !!origin &&
    !!area &&
    (t?.origin === 'caster' || feetDistance(origin, area, s.scene.grid.size) <= range + 0.01) &&
    area.x >= 0 &&
    area.y >= 0 &&
    area.x <= s.scene.width &&
    area.y <= s.scene.height;
  useEffect(() => {
    preview({
      casterId: c.id,
      rangeFeet: range,
      targetIds: targets,
      area,
      valid: t?.kind !== 'area' || validArea,
    });
    return () => preview(null);
  }, [c.id, range, targets, area, validArea, preview, t?.kind]);
  useEffect(() => {
    if (t?.kind === 'area')
      setTargets(
        tokens
          .filter((token) => area && areaContains(area, token, s.scene.grid.size))
          .map((t) => t.id),
      );
  }, [area, s.scene.tokens, s.combat.actors, t?.kind, s.scene.grid.size]);
  const curseItems =
    spell?.id === 'remove-curse'
      ? (s.characters
          .find((t) => t.id === targets[0])
          ?.inventory.filter((i) => i.curse && itemActive(i)) ?? [])
      : [];
  const chosenCurse =
    curseItems.find((i) => i.id === curseItemId) ??
    (curseItems.length === 1 ? curseItems[0] : undefined);
  const blast = spell?.id === 'eldritch-blast';
  const inv = c.progression?.choices.invocations ?? [];
  const selectTarget = (id: string) => {
    if (blast) {
      const next = Array.from({ length: maximum }, (_, i) => targets[i] ?? '');
      next[beam] = next[beam] === id ? '' : id;
      setTargets(next);
      const empty = next.indexOf('');
      if (empty >= 0) setBeam(empty);
      return;
    }
    setTargets((prev) =>
      prev.includes(id)
        ? prev.filter((t) => t !== id)
        : prev.length < maximum || t?.kind === 'area'
          ? [...prev, id]
          : maximum === 1
            ? [id]
            : prev,
    );
  };
  const count = targets.filter(Boolean).length;
  const incomplete = blast ? count !== maximum : meta === 'twinned' && count !== 2;
  useEffect(() => {
    if (clicked && t?.kind !== 'area' && eligible.some((t) => t.id === clicked.id))
      selectTarget(clicked.id);
  }, [clicked?.seq]);
  const material = spell
      ? materialsFor(
          c,
          source === 'invocation' && invocationFor(c, spell.id)?.[3]
            ? { ...spell, materials: [], components: '' }
            : spell,
          slot,
        )
      : null,
    ritualAllowed =
      spell?.ritual &&
      c.ritualCasting !== 'none' &&
      (c.ritualCasting === 'book' || spell.prepared) &&
      !s.combat.active;
  const send = async (explicit?: { x: number; y: number }) => {
    if (incomplete || inFlight.current || !c || !origin) return;
    const degrees =
      explicit && t?.origin === 'caster'
        ? (Math.atan2(explicit.y - origin.y, explicit.x - origin.x) * 180) / Math.PI
        : angle;
    const placed = explicit ? makeArea(explicit, degrees) : area;
    const ids =
      explicit && t?.kind === 'area'
        ? tokens
            .filter((token) => placed && areaContains(placed, token, s.scene.grid.size))
            .map((t) => t.id)
        : targets;
    if (t?.kind !== 'area' && !ids.length && !(spell?.id === 'animate-dead' && fictionalCorpse)) {
      notify('Wybierz cel na mapie lub na liście.');
      return;
    }
    if (t?.kind === 'area' && !placed) {
      notify('Wskaż obszar na mapie.');
      return;
    }
    if (source !== 'item' && material && !material.possible) {
      notify(`Brak składników: ${material.missing.join('; ')}`);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await session.request('character:action', {
        requestId: createId(),
        characterId: c.id,
        kind: intent.kind,
        key: intent.key,
        slotLevel: slot,
        mode,
        ritual,
        slotSource: source,
        itemSlot,
        itemId: intent.itemId,
        healingPoints: source === 'item' && intent.key === layHands ? healingPoints : undefined,
        metamagic: meta,
        protectedIds,
        agonizing,
        hadarBeam: hadarBeam < targets.length ? hadarBeam : -1,
        repelBeams: repelBeams.filter((i) => i < maximum),
        sneakAttack,
        powerAttack,
        savageAttacker,
        genieWrath,
        crusherDirection,
        improvisedItemId: intent.improvisedItemId,
        thornPull,
        offhand: intent.offhand,
        polearmBonus: intent.polearmBonus ?? false,
        maneuver,
        smiteSlot,
        undeadRenew,
        deliveryId,
        undeadForm,
        fictionalCorpse,
        sizeMode,
        willing,
        familiarForm,
        familiarNature,
        ammoId,
        curseItemId: chosenCurse?.id,
        reactionTo,
        opportunityId: intent.opportunityId,
        targeted: true,
        targetIds: ids,
        point: explicit ?? point ?? undefined,
        angle: (degrees * Math.PI) / 180,
        combatRevision: s.combat.active ? s.combat.revision : undefined,
      });
      close();
    } catch (error) {
      notify((error as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    if (confirm) void send(confirm.point);
  }, [confirm?.seq]);
  if (!c || !origin || (!spell && !weapon)) return null;
  return (
    <section className="cast-composer" aria-label="Wybór celów działania">
      <header>
        <Crosshair size={15} />
        <div>
          <strong>
            {intent.offhand ? 'Druga ręka · ' : ''}
            {spell?.name ?? weapon?.name}
          </strong>
          <small>
            {c.name} · {spell?.level ? `krąg ${spell.level}` : spell ? 'cantrip' : 'atak bronią'} ·{' '}
            {range} stóp
          </small>
        </div>
        <PanelGrip />
        <button className="icon-button" aria-label="Anuluj działanie" onClick={close}>
          <X size={15} />
        </button>
      </header>
      {intent.polearmBonus && (
        <p className="field-note">
          Polearm Master · bonus akcja · 1d4 obrażeń obuchowych + modyfikator cechy i premie tej
          broni.
        </p>
      )}
      {spell && /^touch|^dotyk/i.test(spell.range) && (
        <label>
          Dostarczenie dotyku
          <select
            aria-label="Dostarczenie zaklęcia"
            value={deliveryId}
            onChange={(e) => setDeliveryId(e.target.value)}
          >
            <option value="">Bezpośrednio przez rzucającego</option>
            {s.characters
              .filter(
                (p) => p.familiar?.parentId === c.id && !p.familiar.dismissed && p.hp.current > 0,
              )
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · reakcja familiara
                </option>
              ))}
          </select>
        </label>
      )}
      {spell?.id === 'thorn-whip' && (
        <label>
          <input
            type="checkbox"
            checked={thornPull}
            onChange={(e) => setThornPull(e.target.checked)}
          />
          Przyciągnij trafiony cel do 10 stóp (maks. Large)
        </label>
      )}
      {blast && (
        <div className="beam-controls">
          <strong>
            Promienie · {count}/{maximum}
          </strong>
          {inv.includes('Agonizing Blast') && (
            <button aria-pressed={agonizing} onClick={() => setAgonizing(!agonizing)}>
              Agonizing Blast ·{' '}
              {agonizing ? 'CHA ' + Math.floor((abilityScore(c, 'cha') - 10) / 2) : 'wyłączony'}
            </button>
          )}
          {Array.from({ length: maximum }, (_, i) => (
            <div className="beam-row" key={i}>
              <button aria-pressed={beam === i} onClick={() => setBeam(i)}>
                Promień {i + 1} · {eligible.find((t) => t.id === targets[i])?.name ?? 'Wybierz cel'}
              </button>
              {targets[i] && (
                <button
                  aria-label={'Usuń cel promienia ' + (i + 1)}
                  onClick={() => {
                    setTargets(targets.map((v, j) => (j === i ? '' : v)));
                    setBeam(i);
                  }}
                >
                  ×
                </button>
              )}
              <div>
                {inv.includes('Grasp of Hadar') && (
                  <button
                    aria-label={'Grasp of Hadar ' + (i + 1)}
                    disabled={!!c.turnUses.hadar || s.combat.currentId !== c.id}
                    aria-pressed={hadarBeam === i}
                    onClick={() => {
                      setHadarBeam(hadarBeam === i ? -1 : i);
                      setRepelBeams(repelBeams.filter((n) => n !== i));
                    }}
                  >
                    Grasp · do siebie 10′
                  </button>
                )}
                {inv.includes('Repelling Blast') && (
                  <button
                    aria-label={'Repelling Blast ' + (i + 1)}
                    aria-pressed={repelBeams.includes(i)}
                    onClick={() => {
                      if (hadarBeam === i) setHadarBeam(-1);
                      setRepelBeams(
                        repelBeams.includes(i)
                          ? repelBeams.filter((n) => n !== i)
                          : [...repelBeams, i],
                      );
                    }}
                  >
                    Repel · od siebie 10′
                  </button>
                )}
              </div>
            </div>
          ))}
          {maximum > 1 && count > 0 && (
            <button
              onClick={() =>
                setTargets(Array(maximum).fill(targets[beam] || targets.find(Boolean)))
              }
            >
              Wszystkie w wybrany cel
            </button>
          )}
          {inv.includes('Grasp of Hadar') && (
            <small>
              Grasp of Hadar ·{' '}
              {c.turnUses.hadar
                ? 'wykorzystano'
                : s.combat.currentId !== c.id
                  ? 'tylko we własnej turze'
                  : 'raz w turze'}
            </small>
          )}
        </div>
      )}
      {meta === 'empowered' && (
        <p>
          Empowered: przy obrażeniach przerzuć do CHA kości poniżej średniej. Nowy wynik jest
          obowiązujący; koszt dopiero przy rzucie obrażeń.
        </p>
      )}
      {meta === 'heightened' && (
        <p>Pierwszy zaznaczony cel ma disadvantage na pierwszy save tego zaklęcia.</p>
      )}
      {meta === 'careful' && (
        <fieldset>
          <legend>Careful · chronieni (do CHA)</legend>
          {targets.map((id) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={protectedIds.includes(id)}
                onChange={(e) =>
                  setProtectedIds(
                    e.target.checked ? [...protectedIds, id] : protectedIds.filter((v) => v !== id),
                  )
                }
              />
              {s.scene.tokens.find((t) => t.id === id)?.name}
            </label>
          ))}
        </fieldset>
      )}
      {(weapon || spell?.kind === 'attack') && (
        <div className="attack-rider-options">
          {genieKind(c) && (
            <label>
              <input
                type="checkbox"
                checked={genieWrath}
                disabled={!wrathAvailable(s, c)}
                onChange={(e) => {
                  setGenieWrath(e.target.checked);
                  if (blast && !e.target.checked) setCrusherDirection('none');
                }}
              />
              Genie’s Wrath · {genieKind(c)} · +PB na pierwszym trafieniu{' '}
              {wrathAvailable(s, c)
                ? '(naczynie przy Tobie)'
                : '(wykorzystane lub poza własną turą)'}
            </label>
          )}
          {c.progression?.feats.includes('crusher') && (!blast || genieWrath) && (
            <label>
              Crusher · przesunięcie pierwszego trafionego celu
              <select
                aria-label="Kierunek Crusher"
                value={crusherDirection}
                disabled={!s.combat.active || c.turnUses.crusherMove === riderTurn(s)}
                onChange={(e) => setCrusherDirection(e.target.value as CrusherDirection)}
              >
                <option value="none">Pomiń przesunięcie</option>
                <option value="north">5 stóp w górę mapy</option>
                <option value="east">5 stóp w prawo</option>
                <option value="south">5 stóp w dół mapy</option>
                <option value="west">5 stóp w lewo</option>
              </select>
              <small>
                Tylko obrażenia obuchowe; cel do jednego rozmiaru większy i wolne pole. Krytyk
                oznacza odsłonięcie do Twojej następnej tury. Ściany i pion potwierdza DM.
              </small>
            </label>
          )}
        </div>
      )}
      {weapon && (
        <div className="class-attack-options">
          {(weapon.ranged || weapon.ammunition
            ? c.progression?.feats.includes('sharpshooter')
            : weapon.heavy && c.progression?.feats.includes('great-weapon-master')) && (
            <label>
              <input
                type="checkbox"
                checked={powerAttack}
                onChange={(e) => setPowerAttack(e.target.checked)}
              />
              Mocny atak · −5 do trafienia / +10 obrażeń
            </label>
          )}
          {c.progression?.feats.includes('savage-attacker') &&
            !weapon.ranged &&
            !weapon.ammunition && (
              <label>
                <input
                  type="checkbox"
                  checked={savageAttacker}
                  onChange={(e) => setSavageAttacker(e.target.checked)}
                />
                Savage Attacker · automatyczny przerzut kości broni, raz na turę
              </label>
            )}
          {targets[0] && (
            <p className="attack-awareness">
              {flankingAlly(s, c.id, targets[0]) && !weapon.ammunition && !weapon.ranged
                ? 'Flankowanie: sojusznik po przeciwległej stronie. '
                : ''}
              {rogueLevel(c) > 0 &&
                sneakEligibility(
                  s,
                  c,
                  weapon,
                  targets[0],
                  attackConditions(
                    s,
                    c.id,
                    targets[0],
                    mode,
                    !weapon.ammunition && !weapon.ranged,
                    !!origin &&
                      feetDistance(
                        origin,
                        s.scene.tokens.find((t) => t.id === targets[0]) ?? origin,
                        s.scene.grid.size,
                      ) >
                        (weapon.range.match(/\d+/g)?.map(Number)[0] ?? 5) + 0.01 &&
                      !c.progression?.feats.includes('sharpshooter'),
                  ).mode,
                ).reason}
            </p>
          )}
          {!!c.resources.find((r) => r.id === 'superiority')?.remaining && (
            <label>
              Manewr ataku
              <select
                aria-label="Manewr ataku"
                value={maneuver}
                onChange={(e) => setManeuver(e.target.value)}
              >
                <option value="none">Bez manewru</option>
                {c.resources
                  .find((r) => r.id === 'superiority')
                  ?.selections.filter((n) =>
                    [
                      'Precision Attack',
                      'Trip Attack',
                      'Menacing Attack',
                      'Disarming Attack',
                      'Pushing Attack',
                    ].includes(n),
                  )
                  .map((n) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>
            </label>
          )}
          {rogueLevel(c) > 0 && (
            <label>
              <input
                type="checkbox"
                checked={sneakAttack}
                onChange={(e) => setSneakAttack(e.target.checked)}
              />
              Sneak Attack · {Math.ceil(rogueLevel(c) / 2)}d6 · raz na turę
            </label>
          )}
          {c.progression?.classes.some((cl) => cl.classId === 'paladin' && cl.level >= 2) && (
            <label>
              Divine Smite po trafieniu
              <select value={smiteSlot} onChange={(e) => setSmiteSlot(Number(e.target.value))}>
                <option value={0}>Bez Smite</option>
                {c.slots.slice(0, 5).map(
                  (slot, i) =>
                    slot.remaining > 0 && (
                      <option key={i} value={i + 1}>
                        Krąg {i + 1} · {slot.remaining} slotów
                      </option>
                    ),
                )}
              </select>
            </label>
          )}
        </div>
      )}
      {spell?.id === 'animate-dead' && (
        <label>
          <input
            type="checkbox"
            checked={undeadRenew}
            onChange={(e) => {
              setUndeadRenew(e.target.checked);
              setTargets([]);
              setFictionalCorpse(false);
            }}
          />
          Odnów kontrolę istniejących nieumarłych (24 h)
        </label>
      )}
      {spell?.id === 'animate-dead' && (
        <div className="familiar-picker">
          <strong>
            Krąg {slot} · {undeadRenew ? 'odnów kontrolę' : 'ożyw'} ·{' '}
            {fictionalCorpse ? 1 : targets.length} / {fictionalCorpse ? 1 : maximum} · 10 stóp
          </strong>
          <small>
            {fictionalCorpse ? 'Jedno ciało poza mapą.' : 'Każdy krąg powyżej 3. dodaje dwa cele.'}
          </small>
          <label>
            Forma nieumarłego
            <select
              aria-label="Forma nieumarłego"
              value={undeadForm}
              onChange={(e) => setUndeadForm(e.target.value)}
            >
              <option value="skeleton">Szkielet · kości</option>
              <option value="zombie">Zombie · zwłoki</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={fictionalCorpse}
              onChange={(e) => setFictionalCorpse(e.target.checked)}
            />
            Fabularne zwłoki · DM potwierdza dostępność
          </label>
        </div>
      )}
      {spell?.id === 'enlarge-reduce' && (
        <div className="familiar-picker">
          <label>
            Zmiana rozmiaru
            <select
              aria-label="Zmiana rozmiaru"
              value={sizeMode}
              onChange={(e) => setSizeMode(e.target.value)}
            >
              <option value="enlarge">Powiększ</option>
              <option value="reduce">Pomniejsz</option>
            </select>
          </label>
          {targets.length === 1 && targets[0] === c.id ? (
            <small>Na siebie · bez rzutu obronnego. Utrzymujesz koncentrację.</small>
          ) : (
            <label>
              <input
                type="checkbox"
                checked={willing}
                onChange={(e) => setWilling(e.target.checked)}
              />
              Chętny cel · bez save
            </label>
          )}
        </div>
      )}
      {spell?.id === 'find-familiar' && (
        <div className="familiar-picker">
          <label>
            Forma familiara
            <select
              aria-label="Forma familiara"
              value={familiarForm}
              onChange={(e) => setFamiliarForm(e.target.value)}
            >
              {familiarForms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · HP {f.hp} · KP {f.ac}
                </option>
              ))}
            </select>
          </label>
          <label>
            Natura ducha
            <select
              aria-label="Natura familiara"
              value={familiarNature}
              onChange={(e) => setFamiliarNature(e.target.value)}
            >
              <option value="fey">Fey</option>
              <option value="celestial">Celestial</option>
              <option value="fiend">Fiend</option>
            </select>
          </label>
          <p>{familiarForms.find((f) => f.id === familiarForm)?.notes}</p>
          <small>
            {ritual ? '70 minut · bez slotu' : '1 godzina · slot 1'} · składniki 10 gp + palenisko
          </small>
        </div>
      )}
      {weapon?.ammunition && (
        <label>
          Amunicja
          <select
            aria-label="Amunicja do ataku"
            value={ammoId}
            onChange={(e) => setAmmoId(e.target.value)}
          >
            <option value="">Wybierz amunicję…</option>
            {c.inventory
              .filter((i) => i.ammo?.kind === weapon.ammunition && i.quantity > 0)
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} · {i.quantity} szt.
                </option>
              ))}
          </select>
        </label>
      )}
      {spell && spell.level > 0 && (
        <label>
          Krąg{' '}
          <select
            aria-label="Krąg rzucenia w walce"
            value={slot}
            disabled={
              ritual ||
              source === 'pact' ||
              source === 'ancestry' ||
              !!storedSpell ||
              castingItem?.chargeCasting?.upcast === false
            }
            onChange={(e) => {
              setSlot(Number(e.target.value));
              setTargets(t?.kind === 'self' ? [c.id] : []);
            }}
          >
            {c.slots.map((value, i) =>
              i + 1 >= spell.level &&
              (value.max ||
                i + 1 === spell.level ||
                (source === 'pact' && i + 1 === c.pactSlots.level) ||
                source === 'item') ? (
                <option value={i + 1} key={i}>
                  Krąg {i + 1} · {value.remaining}/{value.max} slotów
                </option>
              ) : null,
            )}
          </select>
        </label>
      )}
      <select
        aria-label="Tryb ataku w walce"
        value={mode}
        onChange={(e) => setMode(e.target.value as typeof mode)}
      >
        <option value="normal">Normalnie</option>
        <option value="advantage">Advantage</option>
        <option value="disadvantage">Disadvantage</option>
      </select>
      {spell && spell.level > 0 && (
        <label>
          Źródło rzucenia
          <select
            aria-label="Źródło slotu"
            value={itemSlot ? 'itemSlot' : source}
            onChange={(e) => {
              if (source === 'item') {
                setItemSlot(e.target.value === 'itemSlot');
                return;
              }
              const value = e.target.value as typeof source;
              setSource(value);
              if (value === 'pact') setSlot(c.pactSlots.level);
              if (value === 'invocation') setSlot(spell.level);
              if (value === 'ancestry') setSlot(ancestryCasting(c, spell.id)?.level ?? spell.level);
            }}
          >
            {intent.slotSource === 'item' ? (
              <>
                <option value="item">
                  {storedSpell ? 'Zapisany czar pierścienia' : 'Ładunki przedmiotu'}
                </option>
                {castingItem?.forge?.slot && (
                  <option value="itemSlot">
                    Slot postaci ·{' '}
                    {c.slots[(castingItem.forge?.castLevel ?? spell.level) - 1]?.remaining ?? 0}{' '}
                    pozostało
                  </option>
                )}
              </>
            ) : (
              <>
                <option value="spellcasting">Spellcasting · long rest</option>
                {ancestryCasting(c, spell.id) && (
                  <option value="ancestry">
                    Pochodzenie ·{' '}
                    {c.resources.find(
                      (r) => r.id === `ancestry:${ancestryCasting(c, spell.id)!.id}`,
                    )?.remaining ?? 0}
                    /1 · long rest
                  </option>
                )}
                {invocationFor(c, spell.id) && (
                  <option value="invocation">{invocationFor(c, spell.id)![0]} · bez slotu</option>
                )}
                {!!c.pactSlots.max && (
                  <option value="pact">
                    Pact Magic · {c.pactSlots.remaining}/{c.pactSlots.max} · krąg{' '}
                    {c.pactSlots.level}
                  </option>
                )}
              </>
            )}
          </select>
        </label>
      )}
      {spell && c.resources.some((r) => r.id === 'sorcery-points') && source !== 'item' && (
        <label>
          Metamagia
          <select
            aria-label="Metamagia działania"
            value={meta}
            onChange={(e) => {
              setMeta(e.target.value as typeof meta);
              setTargets([]);
            }}
          >
            <option value="none">Bez metamagii</option>
            {(Object.keys(metamagicNames) as (keyof typeof metamagicNames)[])
              .filter((key) =>
                c.resources
                  .find((r) => r.id === 'sorcery-points')
                  ?.selections.includes(metamagicNames[key]),
              )
              .map((key) => (
                <option key={key} value={key}>
                  {metamagicNames[key]} · {metamagicCost(key, slot)} SP
                </option>
              ))}
          </select>
          {meta === 'twinned' && !canTwin(c, original!, slot) && (
            <small className="error-text">To zaklęcie nie kwalifikuje się na tym kręgu.</small>
          )}
        </label>
      )}
      {spell?.id === 'counterspell' && (
        <label>
          Przerywane zaklęcie
          <select
            aria-label="Cel Counterspell"
            value={reactionTo}
            onChange={(e) => {
              setReactionTo(e.target.value);
              const parent = s.chat.find((en) => en.id === e.target.value)?.action;
              if (parent) setTargets([parent.characterId]);
            }}
          >
            <option value="">Wybierz otwarte zaklęcie…</option>
            {s.chat
              .filter(
                (e) =>
                  e.action?.reactionOpen &&
                  e.action.sourceType === 'spell' &&
                  e.action.characterId !== c.id &&
                  !e.action.cancelled,
              )
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.author} · {e.action!.label}
                </option>
              ))}
          </select>
        </label>
      )}
      {spell?.ritual && source !== 'item' && (
        <label className="sheet-check">
          <input
            type="checkbox"
            aria-label="Rzuć jako rytuał"
            disabled={!ritualAllowed}
            checked={ritual}
            onChange={(e) => {
              setRitual(e.target.checked);
              if (e.target.checked) {
                setSlot(spell.level);
                setSource('spellcasting');
                setMeta('none');
              }
            }}
          />
          Rytuał · +10 min · bez slotu
        </label>
      )}
      {t?.kind === 'area' ? (
        <>
          <p className="placement-hint">
            Obszar podąża za kursorem. <b>PPM — rzuć</b> · Esc — anuluj.
          </p>
          <label>
            Kierunek{' '}
            <input
              aria-label="Kierunek obszaru"
              type="range"
              min={-180}
              max={180}
              step={5}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
            />
            {angle}°
          </label>
          <small>
            {t.shape === 'circle' ? 'Promień' : t.shape === 'cube' ? 'Bok' : 'Długość'}:{' '}
            {area?.sizeFeet ?? t.sizeFeet} stóp
            {area ? (
              <span data-testid="placement-coordinate">
                {' '}
                · pole {Math.round((area.x - s.scene.grid.offsetX) / s.scene.grid.size) + 1},{' '}
                {Math.round((area.y - s.scene.grid.offsetY) / s.scene.grid.size) + 1}
              </span>
            ) : null}
            {!validArea ? ' · wskaż miejsce w zasięgu' : ''}
          </small>
        </>
      ) : (
        <p>
          {blast
            ? 'Wskaż cel promienia ' + (beam + 1) + ' na mapie lub poniżej.'
            : meta === 'twinned'
              ? 'Wybierz dwa różne cele.'
              : 'Wybierz na mapie lub poniżej · maks. ' + maximum}
        </p>
      )}
      {spell?.separateAttacks && !blast && (
        <p>
          Promienie: {targets.length}/{maximum}. Jeden wskazany cel otrzyma wszystkie promienie;
          użyj liczników, aby je rozdzielić.
        </p>
      )}
      <div className="cast-targets target-grid">
        {eligible.map((token) => (
          <label key={token.id} className={targets.includes(token.id) ? 'chosen' : ''}>
            {blast ? (
              <button
                aria-pressed={targets[beam] === token.id}
                onClick={() => selectTarget(token.id)}
              >
                <span>{token.name}</span>
                <small>
                  {feetDistance(origin, token, s.scene.grid.size).toFixed(0)} stóp{' '}
                  {targets.includes(token.id)
                    ? ' · ×' + targets.filter((id) => id === token.id).length
                    : ''}
                </small>
              </button>
            ) : (
              <>
                {spell?.separateAttacks ? (
                  <input
                    type="number"
                    min={0}
                    max={maximum}
                    aria-label={`Promienie: ${token.name}`}
                    value={targets.filter((id) => id === token.id).length}
                    onChange={(e) => {
                      const others = targets.filter((id) => id !== token.id),
                        n = Math.max(
                          0,
                          Math.min(maximum - others.length, Number(e.target.value) || 0),
                        );
                      setTargets([...others, ...Array(n).fill(token.id)]);
                    }}
                  />
                ) : (
                  <input
                    type="checkbox"
                    checked={targets.includes(token.id)}
                    disabled={
                      !targets.includes(token.id) && t?.kind !== 'area' && targets.length >= maximum
                    }
                    onChange={(e) =>
                      setTargets(
                        e.target.checked
                          ? [...targets, token.id]
                          : targets.filter((id) => id !== token.id),
                      )
                    }
                  />
                )}
                <span>{token.name}</span>
                <small>{feetDistance(origin, token, s.scene.grid.size).toFixed(0)} stóp</small>
              </>
            )}
          </label>
        ))}
      </div>
      {!eligible.length && <p>Brak jednostek w zasięgu / obszarze.</p>}
      {source === 'item' && intent.key === layHands ? (
        <label>
          Lay on Hands · 1 punkt za 1 HP
          <input
            aria-label="Punkty leczenia"
            type="number"
            min={1}
            max={castingItem?.charges?.remaining ?? 0}
            value={healingPoints}
            onChange={(e) =>
              setHealingPoints(
                Math.max(
                  1,
                  Math.min(castingItem?.charges?.remaining ?? 0, Math.floor(+e.target.value)),
                ),
              )
            }
          />
          {castingItem?.charges?.remaining ?? 0} pkt w puli
        </label>
      ) : (
        spell &&
        spell.kind !== 'utility' &&
        !(spell.id === 'enlarge-reduce' && (willing || targets[0] === c.id)) && (
          <div className="cast-formula">
            {formula(spellDice(c, spell, slot))} ·{' '}
            {spell.kind === 'save'
              ? `save ${spell.saveAbility.toUpperCase()} vs DC ${source === 'item' ? (storedSpell?.saveDC ?? castingItem?.spellDC ?? spellDC(c, spell)) : spellDC(c, spell)}`
              : spell.kind === 'pool'
                ? 'pula HP (bez ataku i save)'
                : spell.kind === 'healing'
                  ? 'leczenie'
                  : 'atak zaklęciem'}
          </div>
        )
      )}
      {material && source !== 'item' && (
        <p className={`material-availability ${material.possible ? '' : 'missing'}`}>
          {material.possible
            ? material.maxCasts === null
              ? 'Składniki dostępne'
              : `Składniki: ${material.maxCasts} użyć`
            : `Brak: ${material.missing.join('; ')}`}
        </p>
      )}
      {spell?.id === 'remove-curse' && targets.length > 0 && (
        <label>
          Przeklęty przedmiot
          <select value={chosenCurse?.id ?? ''} onChange={(e) => setCurseItemId(e.target.value)}>
            <option value="">
              {curseItems.length ? 'Wybierz przedmiot' : 'Brak widocznej więzi'}
            </option>
            {curseItems.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
          <small>
            Zerwie dostrojenie i odłoży przedmiot do plecaka. Klątwa pozostanie na przedmiocie.
          </small>
        </label>
      )}
      {spell?.concentration && (
        <p className="cast-concentration-note">
          Koncentracja{c.concentration ? ` — zastąpi ${c.concentration}` : ''}.
        </p>
      )}
      <button
        className="button primary wide confirm-cast"
        disabled={
          busy ||
          incomplete ||
          (curseItems.length > 1 && !chosenCurse) ||
          session.status !== 'online' ||
          (t?.kind !== 'area' &&
            !targets.length &&
            !(spell?.id === 'animate-dead' && fictionalCorpse)) ||
          (t?.kind === 'area' && !validArea) ||
          !!(source !== 'item' && material && !material.possible) ||
          !!(meta === 'twinned' && original && !canTwin(c, original, slot)) ||
          !!(
            meta !== 'none' &&
            (c.resources.find((r) => r.id === 'sorcery-points')?.remaining ?? 0) <
              metamagicCost(meta, slot)
          ) ||
          (source === 'item' &&
            !!castingItem?.forge &&
            !itemSlot &&
            !castingItem.charges?.remaining) ||
          !!(
            spell &&
            spell.level > 0 &&
            !ritual &&
            (source === 'pact'
              ? !c.pactSlots.remaining
              : source === 'ancestry'
                ? !(
                    c.resources.find((r) => r.id === `ancestry:${spell.canonicalId ?? spell.id}`)
                      ?.remaining ?? 0
                  )
                : source === 'invocation'
                  ? false
                  : source === 'item' && !itemSlot
                    ? !(
                        castingItem &&
                        (storedSpell ||
                          (castingItem.charges &&
                            castingItem.charges.remaining >=
                              itemChargeCost(castingItem, spell, slot)))
                      )
                    : !c.slots[slot - 1]?.remaining)
          )
        }
        onClick={() => void send()}
      >
        Potwierdź {spell ? 'zaklęcie' : 'atak'} · {count} {blast ? 'promieni' : 'celów'}
      </button>
    </section>
  );
}
