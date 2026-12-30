import { waterStock, waterLabel, gallon } from '../shared/water';
import { actorPowers } from '../shared/domain-powers';
import { contextActions, creatureMenus } from '../shared/creature-powers';
import { tacticalOptions } from '../shared/martial';
import { martialMoves, martialOptions, disciplines } from '../shared/martial';
import {
  oaths,
  focusedPowers,
  areaPowers,
  indirectRange,
  weaponPowers,
  petForms,
} from '../shared/oaths';
import { inspirationDie } from '../shared/traditions';
import { dragonElement, surgeName, origins } from '../shared/origins';
import { damageNames, damageTypes } from '../shared/progression-schema';
import { spellLibrary } from '../shared/characters';
import { beastForms } from '../shared/beast-forms';
import { copyChoices } from '../shared/domain-powers';
import { useState } from 'react';
import { Sun, Shield, Sparkles, Zap } from 'lucide-react';
import type { Session } from './useSession';
import { createId } from './id';
import { abilities, abilityNames, skills, type Character } from '../shared/characters';
import { powerList, domainDistance, type Power } from '../shared/domain-powers';
import { skilledToolChoices } from '../shared/development';
import './domain.css';
type Props = { c: Character; session: Session; notify: (msg: string) => void };
export function DomainPanel(props: Props) {
  const { c } = props,
    list = actorPowers(c, contextActions(props.session.snapshot?.combat, c))
      .filter(
        (p) =>
          (p.id !== 'escapeRoots' ||
            props.session.snapshot?.combat.effects.some(
              (e) => e.actorId === c.id && e.tags.includes('roots'),
            )) &&
          (!props.session.snapshot?.combat.legendaryPause || p.id === 'legendary'),
      )
      .filter((p) => p.id !== 'elements' || c.wildShape?.formId === 'element-air' || p.forged);
  const [selected, pick] = useState('');
  const [ability, stat] = useState('dex');
  const tools =
    props.session.snapshot?.combat.effects
      .filter((e) => e.actorId === c.id && e.tags.includes('domain-ages'))
      .flatMap((e) =>
        e.tags
          .filter((k) => k.startsWith('training-') && skilledToolChoices.includes(k.slice(9)))
          .map((k) => k.slice(9)),
      ) ?? [];
  if (list.some((x) => x.id === 'assassinTools'))
    tools.push('Zestaw truciciela', 'Zestaw do charakteryzacji');
  if (list.some((x) => x.id === 'artisanStudy') && c.domainTargets.artisanStudy)
    tools.push(c.domainTargets.artisanStudy);
  const x = list.find(
    (p) =>
      p.id ===
      (props.session.snapshot?.combat.legendaryPause && c.turnUses.legendWindow
        ? 'legendary'
        : selected),
  );
  if (!list.length) return null;
  return (
    <details className="domains" open>
      <summary>
        <Sun size={15} />
        {list.some(
          (p) =>
            ['inspire', 'moonShift', 'thousand', 'cutWords', 'peerless'].includes(p.id) ||
            oaths.some((x) => x.id === p.id) ||
            origins.some((v) => v.id === p.id) ||
            p.id.startsWith('scribe') ||
            p.passive ||
            ['shapeSelf', 'projectWard', 'splitSpell', 'overchannel', 'falseSelf'].includes(p.id),
        )
          ? 'Moce klasowe'
          : 'Moce domeny'}{' '}
        · {list.length}
      </summary>
      <div>
        {list.map((p) => {
          const pool = c.resources.find(
              (r) => r.id === (p.id === 'superiorityDice' ? 'superiority' : p.pool),
            ),
            on = p.auto && c.autoTraits[p.id] && c.autoTraits[p.id] !== 'off';
          const Icon = p.auto
            ? Zap
            : p.pool === 'channel-divinity'
              ? Sun
              : ['blessing', 'arcaneWard', 'spellWard', 'projectWard'].includes(p.id)
                ? Shield
                : Sparkles;
          return (
            <button
              type="button"
              className="power-tile"
              key={p.id}
              title={p.hint}
              aria-pressed={p.id === selected}
              data-on={!!on}
              data-empty={pool?.remaining === 0}
              onClick={() => pick(p.id === selected ? '' : p.id)}
            >
              <Icon size={16} />
              {p.name}
              {p.pool === 'bardic-inspiration' &&
                ' · ' + (p.count ?? 1) + 'k' + (p.sides ?? inspirationDie(p.rank))}
              <small>
                {p.passive
                  ? p.id === 'arcaneWard'
                    ? (c.arcana.ward ?? 0) + ' PŻ'
                    : 'Pasywna'
                  : p.auto
                    ? on
                      ? 'Auto'
                      : 'Wył.'
                    : p.pool === 'channel-divinity'
                      ? 'Kanał'
                      : 'Aktywna'}{' '}
                {p.id === 'thirdEye' && c.arcana.eye} {p.id === 'transStone' && c.arcana.stone}{' '}
                {p.id === 'overchannel' && ' · ' + c.arcana.channels + '×'}{' '}
                {p.id === 'surge' && c.arcana.surge?.length ? ' · wybierz wynik' : ''}
                {p.id === 'wish' && c.arcana.wish ? ' · odpoczynki ' + c.arcana.wish + ' ' : ''}
                {p.id === 'fiendRes' && c.arcana.resist && damageNames[c.arcana.resist]}
                {['affinity', 'dragonAncestor'].includes(p.id) &&
                  ' · ' + damageNames[dragonElement(c)]}
                {pool && pool.remaining + '/' + pool.max}
              </small>
            </button>
          );
        })}
      </div>
      {tools.length > 0 && (
        <section>
          <label>
            Cecha testu narzędzi
            <select value={ability} onChange={(e) => stat(e.target.value)}>
              {abilities.map((k) => (
                <option key={k} value={k}>
                  {abilityNames[k]}
                </option>
              ))}
            </select>
          </label>
          {[...new Set(tools)].map((tool) => (
            <button
              type="button"
              key={tool}
              onClick={() =>
                void props.session
                  .request('character:action', {
                    characterId: c.id,
                    kind: 'ability',
                    key: ability,
                    mode: 'normal',
                    slotLevel: 0,
                    requestId: createId(),
                    trainingTool: tool,
                  })
                  .catch((e) => props.notify(e.message))
              }
            >
              Test · {tool}
            </button>
          ))}
        </section>
      )}
      {x && <PowerSettings {...props} key={c.id + x.id} x={x} />}
    </details>
  );
}
function PowerSettings({ c, session, notify, x }: Props & { x: Power & { rank: number } }) {
  const s = session.snapshot!,
    key = x.id;
  const effects = s.combat.effects.filter(
    (e) => e.sourceId === c.id && e.tags.includes('domain-' + key),
  );
  const actor = s.scene.tokens.find((t) => t.id === c.id);
  const [selected, set] = useState<Record<string, number>>({}),
    [choice, write] = useState(''),
    [busy, wait] = useState(false);
  const [coords, move] = useState<{ x: number; y: number }[]>([]);
  const [protect, choose] = useState(c.domainTargets[key] ?? c.id);
  const bonded = s.characters.find((v) => v.summon?.beastBond && v.summon.parentId === c.id);
  const options = s.scene.tokens
    .map(
      (token) =>
        s.characters.find((t) => t.id === token.id) ?? {
          id: token.id,
          name: token.name,
          lifeState: token.vitals?.state,
          creatureType: 'unknown',
          hp: undefined,
        },
    )
    .filter(
      (t) =>
        (key === 'panacea' && choice === 'life'
          ? t.lifeState === 'dead'
          : t.lifeState !== 'dead') && t.creatureType !== 'object',
    )
    .map((t) => ({ t, d: domainDistance(s, c.id, t.id) }))
    .sort((a, b) => a.d - b.d);
  const on = !!c.autoTraits[key] && c.autoTraits[key] !== 'off';
  const budget = 5 * x.rank - Object.values(selected).reduce((a, b) => a + b, 0);
  const peace = key === 'pacify' || (key === 'woodMagic' && choice === 'peace');
  const pointSpell =
    key === 'douseFire' ||
    key === 'pacify' ||
    (key === 'woodMagic' &&
      ['roots', 'calm', 'peace', 'craft', 'snuff', 'bloom', 'sign', 'forecast'].includes(choice));
  const targets = Object.entries(selected)
    .filter(() => !peace)
    .map(([id, amount]) => ({ id, amount }));
  const copies = coords.length ? coords : effects.flatMap((e) => (e.position ? [e.position] : []));
  const wildTags =
    key === 'surge'
      ? s.combat.effects.filter((e) => e.actorId === c.id).flatMap((e) => e.tags)
      : [];
  const jump = wildTags.includes('wild-jump')
    ? 'wild-jump'
    : wildTags.includes('wild-step')
      ? 'wild-step'
      : '';
  const send = async (mode?: string, pickResult?: string) => {
    if (busy) return;
    wait(true);
    try {
      await session.request('combat:command', {
        kind: 'domain',
        requestId: createId(),
        revision: s.combat.revision,
        actorId: c.id,
        power: {
          key,
          protectedIds: peace ? Object.keys(selected) : [],
          choice: pickResult ?? choice,
          mode,
          targets:
            pickResult === 'wild-lightning' || pickResult === 'wild-missiles'
              ? targets
              : mode === 'off'
                ? []
                : x.auto
                  ? [{ id: protect }]
                  : targets,
          points:
            (pointSpell ||
              jump ||
              [
                ...martialMoves,
                'groupJump',
                'projection',
                'avengerStep',
                'transpose',
                'mistEscape',
              ].includes(key)) &&
            !copies.length
              ? [point(0)]
              : copies,
        },
      });
      move([]);
      set({});
      write('');
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  };
  if (!actor) return <p>Wystaw postać na mapie.</p>;
  const point = (n: number) => ({ x: actor.x + (n + 1) * s.scene.grid.size, y: actor.y });
  return (
    <section>
      <strong>
        {x.name}
        {x.range ? ' · ' + x.range + '′' : ''}
      </strong>
      <p>
        {x.hint}
        {x.rounds ? ' · ' + x.rounds + ' rund' : ''}
      </p>
      {wildTags.includes('wild-missiles') && (
        <>
          <b>Magic Missile V · {targets.reduce((n, v) => n + v.amount, 0)}/7</b>
          {options
            .filter((v) => v.d <= 120)
            .map(({ t }) => (
              <label key={t.id}>
                {t.name}
                <input
                  type="number"
                  min={0}
                  max={7}
                  value={selected[t.id] ?? 0}
                  onChange={(e) => {
                    const v = { ...selected };
                    const n = Number(e.target.value);
                    if (n) v[t.id] = n;
                    else delete v[t.id];
                    set(v);
                  }}
                />
              </label>
            ))}
          <button
            type="button"
            disabled={busy || targets.reduce((n, v) => n + v.amount, 0) !== 7}
            onClick={() => send(undefined, 'wild-missiles')}
          >
            Wystrzel pociski
          </button>
        </>
      )}
      {wildTags.includes('wild-lightning') && (
        <>
          <b>Błyskawice · do 3 celów</b>
          <div className="power-targets">
            {options
              .filter((v) => v.d <= 30)
              .map(({ t }) => (
                <button
                  type="button"
                  key={t.id}
                  aria-pressed={!!selected[t.id]}
                  onClick={() => {
                    const v = { ...selected };
                    if (v[t.id]) delete v[t.id];
                    else if (targets.length < 3) v[t.id] = 1;
                    set(v);
                  }}
                >
                  {t.name}
                </button>
              ))}
          </div>
          <button
            type="button"
            disabled={busy || !targets.length}
            onClick={() => send(undefined, 'wild-lightning')}
          >
            Zadaj 4k10
          </button>
        </>
      )}
      {jump && (
        <>
          <div className="copy-point">
            {(['x', 'y'] as const).map((axis) => (
              <label key={axis}>
                Kratki · {axis}
                <input
                  type="number"
                  value={Math.round(
                    ((copies[0] ?? point(0))[axis] - actor[axis]) / s.scene.grid.size,
                  )}
                  onChange={(e) =>
                    move([
                      {
                        ...(copies[0] ?? point(0)),
                        [axis]: actor[axis] + Number(e.target.value) * s.scene.grid.size,
                      },
                    ])
                  }
                />
              </label>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => send(undefined, jump)}>
            Teleport · {jump === 'wild-step' ? '20′ · bonus' : '60′'}
          </button>
        </>
      )}
      {key === 'surge' &&
        c.arcana.surge?.map((n, i) => (
          <button type="button" disabled={busy} key={i} onClick={() => send(undefined, String(n))}>
            {surgeName(n)}
          </button>
        ))}
      {x.passive ? null : x.auto ? (
        <>
          {key === 'bend' && (
            <select
              aria-label="Korekta rzutu"
              value={choice || c.domainTargets.bendSign || 'plus'}
              onChange={(e) => write(e.target.value)}
            >
              <option value="plus">Premia +1k4</option>
              <option value="minus">Kara −1k4</option>
            </select>
          )}
          {key === 'cutWords' && (
            <select
              aria-label="Osłabiony rzut"
              value={choice || c.domainTargets.cutMode || 'attack'}
              onChange={(e) => write(e.target.value)}
            >
              <option value="attack">Atak</option>
              <option value="damage">Obrażenia</option>
              <option value="check">Test cechy</option>
            </select>
          )}
          {(['ambush', 'projectionGuard', 'magicAmbush'].includes(key) ||
            key === 'cutWords' ||
            key === 'bend' ||
            key === 'projectionGuard' ||
            key === 'projectWard' ||
            key === 'warBless' ||
            key === 'dampen' ||
            (key === 'flare' && x.rank >= 6)) && (
            <label>
              Cel reakcji
              <select value={protect} onChange={(e) => choose(e.target.value)}>
                {(['ambush', 'projectionGuard', 'magicAmbush'].includes(key) ||
                  key === 'cutWords' ||
                  key === 'bend') && (
                  <option disabled value={c.id}>
                    Wskaż inną istotę
                  </option>
                )}
                {options
                  .filter(
                    ({ t }) =>
                      !['ambush', 'projectionGuard', 'magicAmbush', 'bend', 'cutWords'].includes(
                        key,
                      ) || t.id !== c.id,
                  )
                  .map(({ t }) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {key === 'wrath' ? (
            <>
              <button type="button" disabled={busy} onClick={() => send('lightning')}>
                Auto · błyskawice
              </button>
              <button type="button" disabled={busy} onClick={() => send('thunder')}>
                Auto · grzmot
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => send('on')}>
              {on ? 'Zapisz ustawienie' : 'Włącz Auto'}
            </button>
          )}
          {on && (
            <button type="button" disabled={busy} onClick={() => send('off')}>
              Wyłącz Auto
            </button>
          )}
        </>
      ) : (
        <>
          {key === 'superiorityDice' && (
            <>
              <label>
                Manewr
                <select
                  value={choice}
                  onChange={(e) => {
                    set({});
                    write(e.target.value);
                  }}
                >
                  <option value="">Wybierz manewr</option>
                  {c.resources
                    .find((r) => r.id === 'superiority')
                    ?.selections.filter((n) => tacticalOptions.includes(n))
                    .map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                </select>
              </label>
              <small>
                {choice === 'Riposte'
                  ? 'Po pudle wręcz. Pierwsza wyposażona broń biała.'
                  : choice === 'Commander’s Strike'
                    ? 'Wskaż sojusznika. Może wykonać atak za reakcję.'
                    : choice === 'Sweeping Attack'
                      ? 'Wskaż cel obok ostatnio trafionego.'
                      : choice === 'Maneuvering Attack'
                        ? 'Po trafieniu wybierz sojusznika i jego pole względem siebie.'
                        : 'Manewry dołączane do ataku znajdziesz przy broni.'}
              </small>
            </>
          )}
          {key === 'palm' && (
            <small>{effects.length ? 'Wyzwól wibracje · akcja' : 'Po trafieniu · 3 Ki'}</small>
          )}
          {key === 'disciplines' && (
            <p>
              {s.combat.active
                ? 'Wybierz znaną technikę i jej cele.'
                : 'Użyj mocy, by nauczyć się techniki lub ją usunąć.'}
            </p>
          )}
          {martialOptions[key] && (
            <label>
              Wariant {c.domainTargets[key] && ' · ' + c.domainTargets[key]}
              <select value={choice} onChange={(e) => write(e.target.value)}>
                <option value="">Wybierz wariant</option>
                {martialOptions[key].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {key === 'disciplines' && (
            <label>
              Dyscyplina
              <select value={choice} onChange={(e) => write(e.target.value)}>
                <option value="attune">Elemental Attunement</option>
                {s.combat.active && c.domainTargets.elements?.split(',').includes('whip') && (
                  <option value="pull">Water Whip · przyciągnij · 2 Ki</option>
                )}
                {disciplines
                  .filter(([, , lvl]) => x.rank >= lvl)
                  .map(([v, name, , cost]) => (
                    <option key={v} value={v}>
                      {name} · {cost} Ki{' '}
                      {c.domainTargets.elements?.split(',').includes(v)
                        ? '✓'
                        : s.combat.active
                          ? '· nieznana'
                          : '· naucz się'}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {weaponPowers.includes(key) && (
            <label>
              Broń
              <select value={choice} onChange={(e) => write(e.target.value)}>
                <option value="">Wybierz broń</option>
                {key === 'sacredWeapon' && effects.length > 0 && (
                  <option value="end">Zakończ · bez akcji</option>
                )}
                {c.weapons
                  .filter(
                    (w) =>
                      (w.equipped || key === 'bondWeapon') &&
                      (key === 'volley'
                        ? w.ranged || w.ammunition
                        : !['whirlwind', 'soulStrike'].includes(key) ||
                          (!w.ranged && !w.ammunition)),
                  )
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {key === 'natureWrath' && (
            <label>
              Obrona celu
              <select value={choice} onChange={(e) => write(e.target.value)}>
                <option value="">Siła</option>
                <option value="dex">Zręczność</option>
              </select>
            </label>
          )}
          {key === 'companion' && (
            <label>
              {bonded?.name ?? 'Więź z bestią'}
              <select
                value={choice}
                onChange={(e) => {
                  write(e.target.value);
                  set({});
                }}
              >
                <option value="">{bonded ? 'Wybierz rozkaz' : 'Wybierz bestię'}</option>
                {bonded ? (
                  <>
                    <option value="attack">Atak</option>
                    <option value="dash">Sprint</option>
                    <option value="disengage">Odskok</option>
                    <option value="help">Pomoc</option>
                  </>
                ) : (
                  beastForms
                    .filter((f) => petForms.includes(f.id))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))
                )}
              </select>
            </label>
          )}
          {[
            'retaliate',
            'opportunist',
            'openTechnique',
            'chargeStep',
            'giantKiller',
            'soulStrike',
            'avengerStep',
            'tide',
          ].includes(key) && (
            <small>{c.turnUses[key] ? 'Możesz zareagować' : 'Oczekuje na zdarzenie'}</small>
          )}
          {key === 'inspire' && (
            <select
              aria-label="Zastosowanie inspiracji"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Atak</option>
              <option value="check">Test cechy</option>
              <option value="save">Rzut obronny</option>
              {powerList(c.progression).some((v) => v.id === 'valorDie') && (
                <>
                  <option value="damage">Obrażenia broni</option>
                  <option value="ac">KP · reakcja przy trafieniu</option>
                </>
              )}
            </select>
          )}
          {key === 'moonShift' && (
            <select
              aria-label="Slot na leczenie"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Wybierz slot</option>
              {c.slots.map(
                (slot, i) =>
                  slot.max > 0 && (
                    <option key={i} value={i + 1} disabled={!slot.remaining}>
                      Krąg {i + 1} · {slot.remaining}/{slot.max} · {(i + 1) * (x.count ?? 1)}k
                      {x.sides ?? 8}
                    </option>
                  ),
              )}
            </select>
          )}
          {key === 'thousand' && (
            <select aria-label="Alter Self" value={choice} onChange={(e) => write(e.target.value)}>
              <option value="">Wybierz przemianę</option>
              <option value="water">Skrzela i pływanie</option>
              <option value="claws">Magiczne pazury +1</option>
              <option value="appearance">Zmiana wyglądu · opis przy stole</option>
            </select>
          )}
          {['dragonAura', 'delirium', 'feyPresence'].includes(key) && (
            <select
              aria-label="Wpływ na cel"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Zauroczenie</option>
              <option value="fear">Strach</option>
            </select>
          )}
          {key === 'fiendRes' && (
            <select
              aria-label="Typ odporności"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Wybierz odporność</option>
              {damageTypes.map((v) => (
                <option key={v} value={v}>
                  {damageNames[v]}
                </option>
              ))}
            </select>
          )}
          {key === 'wish' && (
            <>
              <select
                aria-label="Czar życzenia"
                value={choice}
                onChange={(e) => write(e.target.value)}
              >
                <option value="">Wybierz czar</option>
                {spellLibrary
                  .filter((v) => v.cost === 'action' && v.level <= 6)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.level} · {v.name}
                    </option>
                  ))}
              </select>
              <small>Po przygotowaniu wybierz „Życzenie” z listy zaklęć i wskaż cele.</small>
            </>
          )}
          {key === 'awaken' && (
            <input
              aria-label="Wiadomość telepatyczna"
              placeholder="Treść dla celu i MG"
              value={choice}
              maxLength={120}
              onChange={(e) => write(e.target.value)}
            />
          )}
          {key === 'panacea' && (
            <select
              aria-label="Moc kamienia"
              value={choice}
              onChange={(e) => {
                write(e.target.value);
                set({});
              }}
            >
              <option value="">Panacea · leczenie</option>
              <option value="life">Restore Life · MG po rozliczeniu diamentu</option>
              <option value="youth">Restore Youth · za zgodą celu</option>
              <option value="change">Major Transformation · poza walką</option>
            </select>
          )}
          {['douseFire', 'refill', 'splash'].includes(key) && (
            <b>
              Woda · {waterLabel(waterStock(c).remaining)} / {waterLabel(waterStock(c).capacity)}
            </b>
          )}
          {peace && (
            <>
              <small>Wobec kogo? Bez wyboru chronisz siebie. Zaznacz dowolną liczbę istot.</small>
              <div className="power-targets">
                {options.map(({ t }) => (
                  <button
                    type="button"
                    key={t.id}
                    aria-pressed={!!selected[t.id]}
                    onClick={() => {
                      const v = { ...selected };
                      if (v[t.id]) delete v[t.id];
                      else v[t.id] = 1;
                      set(v);
                    }}
                  >
                    {selected[t.id] ? '✓ ' : ''}
                    {t.name}
                  </button>
                ))}
              </div>
            </>
          )}
          {creatureMenus[key] && (
            <label>
              Wariant
              <select
                aria-label="Wariant"
                value={choice}
                onChange={(e) => {
                  write(e.target.value);
                  move([]);
                  set({});
                }}
              >
                <option value="">Wybierz efekt</option>
                {Object.entries(creatureMenus[key]).map(([v, n]) => (
                  <option
                    key={v}
                    value={v}
                    disabled={
                      (key === 'splash' && Number(v) * gallon > waterStock(c).remaining) ||
                      (key === 'woodMagic' &&
                        (['release', 'dismiss'].includes(v)
                          ? !s.combat.concentrations.some(
                              (z) => z.actorId === c.id && z.spellId === 'dispelEvil',
                            )
                          : c.resources.some(
                              (r) => r.id === (v === 'peace' ? 'calm' : v) && !r.remaining,
                            )))
                    }
                  >
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          {key === 'panacea' && choice === 'change' && (
            <small>Wskaż siebie. MG zatwierdza przemianę obiektu i 10 minut pracy.</small>
          )}
          {key === 'preserve' && <b>Pozostało {budget} PŻ</b>}
          {[
            'groupJump',
            'stench',
            'purifyTouch',
            ...(choice === 'shield' || choice === 'hoof' ? ['legendary'] : []),
            'splash',
            ...(key === 'woodMagic' && ['trace', 'release', 'dismiss'].includes(choice)
              ? ['woodMagic']
              : []),
            'pullFree',
            'putOut',
            ...focusedPowers,
            ...areaPowers,
            ...(key === 'companion' && choice === 'help' ? ['companion'] : []),
            'inspire',
            'awaken',
            'feyPresence',
            'delirium',
            'dragonAura',
            'thrall',
            ...(key === 'vessel' && x.rank >= 10 && !c.arcana.vessel ? ['vessel'] : []),
            'alterMemory',
            'gaze',
            'commandDead',
            'panacea',
            'preserve',
            'charm',
            'thought',
            'blessing',
            'dawn',
            'corona',
          ].includes(key) &&
            !(key === 'corona' && effects.length > 0) &&
            (key !== 'superiorityDice' ||
              ['Commander’s Strike', 'Maneuvering Attack', 'Sweeping Attack'].includes(choice)) &&
            (key !== 'disciplines' ||
              (s.combat.active &&
                disciplines.some(
                  (v) => v[0] === (choice === 'pull' ? 'whip' : choice) && v[4] > 0,
                ))) && (
              <div className="power-targets">
                {options
                  .filter(
                    ({ t, d }) =>
                      (key !== 'woodMagic' || d <= (choice === 'trace' ? 30.01 : 5.01)) &&
                      (key !== 'legendary' || choice !== 'hoof' || (t.id !== c.id && d <= 5.01)) &&
                      (key !== 'groupJump' || d <= 5.01) &&
                      (indirectRange.includes(key) ||
                        key === 'companion' ||
                        key === 'alterMemory' ||
                        key === 'corona' ||
                        d <= x.range + 0.01) &&
                      (['splash', 'pullFree', 'putOut', 'legendary', 'woodMagic'].includes(key) ||
                        key === 'panacea' ||
                        key === 'preserve' ||
                        t.id !== c.id) &&
                      (key !== 'commandDead' || ['unknown', 'undead'].includes(t.creatureType)) &&
                      (key !== 'charm' || ['unknown', 'beast', 'plant'].includes(t.creatureType)),
                  )
                  .map(({ t, d }) => {
                    const cap = t.hp ? Math.floor(t.hp.max / 2) - t.hp.current : 5 * x.rank;
                    if (key === 'preserve')
                      return cap > 0 && !['construct', 'undead'].includes(t.creatureType) ? (
                        <label key={t.id}>
                          {t.name} · do {cap}
                          <input
                            type="number"
                            min={0}
                            max={Math.min(cap, budget + (selected[t.id] ?? 0))}
                            value={selected[t.id] ?? 0}
                            onChange={(e) => {
                              const v = { ...selected };
                              if (+e.target.value) v[t.id] = +e.target.value;
                              else delete v[t.id];
                              set(v);
                            }}
                          />
                        </label>
                      ) : null;
                    return (
                      <button
                        type="button"
                        key={t.id}
                        aria-pressed={!!selected[t.id]}
                        onClick={() => {
                          const v: Record<string, number> = ['thought', 'blessing'].includes(key)
                            ? {}
                            : { ...selected };
                          if (selected[t.id]) delete v[t.id];
                          else if (
                            [
                              'stench',
                              'purifyTouch',
                              'splash',
                              'legendary',
                              'pullFree',
                              'putOut',
                              ...focusedPowers.filter((k) => k !== 'disciplines'),
                              'companion',
                              'inspire',
                              'awaken',
                              'thrall',
                              'delirium',
                              'alterMemory',
                              'gaze',
                              'commandDead',
                              'panacea',
                            ].includes(key)
                          ) {
                            set({ [t.id]: 1 });
                            return;
                          } else v[t.id] = 1;
                          set(v);
                        }}
                      >
                        {t.name} · {Math.round(d)}′
                      </button>
                    );
                  })}
              </div>
            )}
          {['thirdEye', 'transStone'].includes(key) && (
            <select
              aria-label="Wariant mocy"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Wybierz efekt</option>
              <option value="dark">Widzenie w ciemności · 60′</option>
              {key === 'thirdEye' ? (
                <>
                  <option value="see">Niewidzialne istoty · 10′</option>
                  <option value="ether">Plan eteryczny · 60′ (MG)</option>
                  <option value="read">Odczyt języków (MG)</option>
                </>
              ) : (
                <>
                  <option value="con">Biegłość · obrona KON</option>
                  <option value="speed">Ruch +10′</option>
                  {Object.entries({
                    fire: 'ogień',
                    cold: 'zimno',
                    lightning: 'błyskawice',
                    acid: 'kwas',
                    thunder: 'grzmot',
                  }).map(([v, n]) => (
                    <option key={v} value={v}>
                      Odporność · {n}
                    </option>
                  ))}
                </>
              )}
            </select>
          )}
          {key.startsWith('scribe') && (
            <select
              aria-label="Przepisz czar"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Wybierz czar · {c.money.gp} gp</option>
              {copyChoices(c, x).map((v) => (
                <option disabled={v.level * 25 > c.money.gp} key={v.id} value={v.id}>
                  {v.name} · {v.level * 25} gp
                </option>
              ))}
            </select>
          )}
          {key === 'shapeSelf' && (
            <select
              aria-label="Postać bestii"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Wybierz postać</option>
              {beastForms
                .filter((f) => f.cr <= 1)
                .map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {f.hp} PŻ
                  </option>
                ))}
            </select>
          )}
          {key === 'ages' && (
            <select
              aria-label="Biegłość tymczasowa"
              value={choice}
              onChange={(e) => write(e.target.value)}
            >
              <option value="">Wybierz biegłość</option>
              {Object.entries(skills).map(([k, [v]]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
              {skilledToolChoices.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
          {key === 'master' && (
            <>
              <small>Wykonanie na początku tury stworzenia. Własny tekst rozlicza MG.</small>
              <div className="copy-point">
                {['Unik', 'Sprint', 'Odskok'].map((v) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={choice === v}
                    onClick={() => write(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </>
          )}
          {[
            'vision',
            'master',
            'thought',
            'reality',
            'minorImage',
            'conjureObject',
            'alchemy',
            'reshape',
          ].includes(key) && (
            <input
              aria-label="Opis mocy"
              value={choice}
              maxLength={120}
              placeholder={
                key === 'vision'
                  ? 'Miejsce / przedmiot'
                  : key === 'master'
                    ? 'Rozkaz'
                    : key === 'thought'
                      ? 'Opcjonalna sugestia po odczycie'
                      : 'Opisz efekt'
              }
              onChange={(e) => write(e.target.value)}
            />
          )}
          {key === 'sky' && !effects.length && (
            <label>
              <input
                type="checkbox"
                checked={choice === 'outside'}
                onChange={(e) => write(e.target.checked ? 'outside' : '')}
              />
              Na zewnątrz
            </label>
          )}
          {key === 'projectionSight' && (
            <label>
              Punkt widzenia
              <select value={choice} onChange={(e) => write(e.target.value)}>
                <option value="">Pierwsze dostępne echo</option>
                {s.characters
                  .filter((e) => e.summon?.projection && e.summon.parentId === c.id)
                  .map((e, i) => (
                    <option key={e.id} value={'view:' + e.id}>
                      Echo {i + 1}
                    </option>
                  ))}
              </select>
              <small>
                Widok tylko dla Ciebie ·{' '}
                {x.vision ? x.vision + ' stóp' : '30 stóp lub zasięg widzenia w ciemności'}
              </small>
            </label>
          )}
          {key === 'projection' && (
            <label>
              Rozkaz echa
              <select
                value={choice}
                onChange={(e) => {
                  write(e.target.value);
                  move([]);
                }}
              >
                <option value="">Przywołaj</option>
                {s.characters
                  .filter((e) => e.summon?.projection && e.summon.parentId === c.id)
                  .map((e, i) => (
                    <optgroup key={e.id} label={'Echo ' + (i + 1)}>
                      {[
                        ['move', 'Przesuń'],
                        ['swap', 'Zamień miejsca'],
                        ['dismiss', 'Odwołaj'],
                      ].map(([op, label]) => (
                        <option key={op} value={op + ':' + e.id}>
                          {label} · {i + 1}
                        </option>
                      ))}
                    </optgroup>
                  ))}
              </select>
            </label>
          )}
          {(pointSpell ||
            key === 'groupJump' ||
            (key === 'projection' && (!choice || choice.startsWith('move:'))) ||
            (key === 'superiorityDice' && choice === 'Maneuvering Attack') ||
            martialMoves.includes(key) ||
            key === 'avengerStep' ||
            key === 'copy' ||
            key === 'mistEscape' ||
            key === 'transpose') && (
            <>
              <small>Przesunięcie w kratkach od postaci. X w prawo, Y w dół.</small>
              {(copies.length ? copies : [point(0)]).map((v, i) => (
                <div className="copy-point" key={i}>
                  {['x', 'y'].map((k) => {
                    const axis = k as 'x' | 'y';
                    return (
                      <label key={k}>
                        {i + 1} · {k}
                        <input
                          type="number"
                          value={Math.round((v[axis] - actor[axis]) / s.scene.grid.size)}
                          onChange={(e) => {
                            const next = copies.slice();
                            next[i] = {
                              ...v,
                              [axis]: actor[axis] + Number(e.target.value) * s.scene.grid.size,
                            };
                            move(next);
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              ))}
              {key === 'projection' &&
                !choice &&
                powerList(c.progression).some((v) => v.id === 'dualProjection') &&
                copies.length < 2 && (
                  <button type="button" onClick={() => move([copies[0] ?? point(0), point(1)])}>
                    Dodaj drugie echo
                  </button>
                )}
              {key === 'copy' && !effects.length && x.rank >= 17 && copies.length < 4 && (
                <button
                  type="button"
                  onClick={() =>
                    move(copies.length ? [...copies, point(copies.length)] : [point(0), point(1)])
                  }
                >
                  Dodaj iluzję
                </button>
              )}
            </>
          )}
          <button
            type="button"
            disabled={
              busy ||
              (key === 'elements' &&
                ((!x.forged && c.wildShape?.formId !== 'element-air') || !!c.turnUses.vortex)) ||
              (key === 'engulf' && !!c.turnUses.engulf) ||
              (!!creatureMenus[key] && !choice) ||
              (key === 'legendary' && !c.turnUses.legendWindow) ||
              !!(
                x.pool &&
                c.resources.some((r) => r.id === x.pool && !r.remaining) &&
                x.branch === 'creatures'
              ) ||
              (key === 'preserve' && budget < 0) ||
              ([
                'retaliate',
                'opportunist',
                'openTechnique',
                'chargeStep',
                'giantKiller',
                'soulStrike',
                'avengerStep',
                'tide',
              ].includes(key) &&
                !c.turnUses[key])
            }
            onClick={() => {
              if (key === 'copy' && !copies.length) {
                move([point(0)]);
                return;
              }
              void send();
            }}
          >
            {key === 'projectionSight'
              ? s.combat.effects.some((e) => e.actorId === c.id && e.tags.includes('avatar-sight'))
                ? 'Zakończ zwiad'
                : 'Patrz przez echo'
              : key === 'engulf' && c.turnUses.engulf
                ? 'Odnowienie 4–6'
                : key === 'elements'
                  ? c.turnUses.vortex
                    ? 'Wir · odnowienie 4–6'
                    : 'Wir · wszystkie cele'
                  : key === 'copy'
                    ? effects.length
                      ? 'Przesuń iluzje'
                      : copies.length
                        ? 'Przywołaj'
                        : 'Ustaw pozycję'
                    : key === 'vessel' && c.arcana.vessel
                      ? 'Wyjdź z naczynia'
                      : key === 'wish'
                        ? 'Przygotuj życzenie'
                        : effects.length && ['sky', 'wings', 'corona'].includes(key)
                          ? 'Zakończ'
                          : key === 'thought' && choice
                            ? 'Suggestion'
                            : 'Użyj mocy'}
          </button>
        </>
      )}
    </section>
  );
}
