import { strikeBonus } from '../shared/spell-strikes';
import { powerNames, powerGroups, mechanicalPower } from '../shared/spell-powers';
import { withPower } from '../shared/spell-links';
import { supports, type Support } from '../shared/spell-zones';
import { StepEditor } from './SpellStepEditor';
import { type SpellStep } from '../shared/combat';
import {
  decompose,
  recipes,
  effects,
  relations,
  triggers,
  timed,
  newStep,
  linkProblem,
} from '../shared/spell-links';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Anvil,
  Target,
  Dices,
  Clock,
  CloudSnow,
  Snowflake,
  CloudFog,
  Mountain,
  Sparkles,
  Heart,
  Shield,
  Focus,
  X,
} from 'lucide-react';
import { ForgeBoard, type Layout, type Tile } from './ForgeBoard';
import { SpellSigil } from './SpellTags';
import { createId } from './id';
import { spellSchema, abilities, abilityNames, type Spell } from '../shared/characters';
import {
  casts,
  patterns,
  newSpell,
  terrainOf,
  setTerrain,
  readySpell,
} from '../shared/spell-forge';
import { spellSchools } from '../shared/spell-schools';
import { groundNames } from '../shared/weather';
import { damageNames, damageTypes } from '../shared/progression-schema';
import { conditionNames } from '../shared/combat';
import './lineage.css';

const blocks = {
  attack: Target,
  save: Shield,
  healing: Heart,
  utility: Focus,
  aim: Target,
  dice: Dices,
  time: Clock,
  state: Sparkles,
  snow: CloudSnow,
  ice: Snowflake,
  rough: Mountain,
  fog: CloudFog,
  power: Sparkles,
};
type Key = keyof typeof blocks;
const labels = {
  ...patterns,
  power: 'Moc specjalna',
  aim: 'Cel i zasięg',
  dice: 'Kości i skalowanie',
  time: 'Czas i koncentracja',
  state: 'Stan celu',
  ...groundNames,
};
export function SpellForge({
  initial,
  close,
  save,
  busy,
  advanced,
}: {
  initial?: Spell;
  close: () => void;
  save: (s: Spell, shared: boolean) => Promise<void>;
  busy: boolean;
  advanced: (s: Spell) => void;
}) {
  const [s, set] = useState(() => initial ?? newSpell(createId())),
    [layout, move] = useState<Layout>(initial?.forgeLayout ?? {}),
    [active, pick] = useState<string>('root'),
    [share, toggle] = useState(false);
  const t = s.targeting,
    d = s.dice,
    g = terrainOf(s),
    dc = Number(s.effectTags.find((x) => x.startsWith('slip-'))?.slice(5)) || 10;
  const patch = (p: Partial<Spell>) => set({ ...s, ...p });
  const aim = (p: Partial<Spell['targeting']>) => patch({ targeting: { ...t, ...p } });
  const dice = (p: Partial<Spell['dice']>) => patch({ dice: { ...d, ...p } });
  function add(k: Key) {
    if (!Object.hasOwn(blocks, k)) return;
    if (k === 'attack' || k === 'healing' || k === 'utility' || k === 'save') {
      const base = k === 'attack' ? setTerrain(s) : s;
      set({
        ...base,
        kind: k,
        targeting: {
          ...base.targeting,
          ...(k === 'attack' ? { kind: 'creatures', baseTargets: 1 } : {}),
        },
        dice: {
          ...d,
          count: d.count || 1,
          type: k === 'healing' ? '' : damageNames[d.type] ? d.type : 'fire',
        },
        condition: k === 'healing' ? null : s.condition,
        separateAttacks: false,
      });
      pick('cast');
    } else if (k === 'snow' || k === 'ice' || k === 'fog' || k === 'rough') {
      set(setTerrain(s, k, dc));
      pick('ground');
    } else {
      if (k === 'state' && !s.condition)
        patch({ condition: 'prone', durationRounds: s.durationRounds || 1 });
      if (k === 'time' && !s.durationRounds) patch({ durationRounds: 10 });
      if (k === 'dice' && s.kind === 'utility')
        patch({ kind: 'save', dice: { ...d, count: d.count || 1, type: d.type || 'cold' } });
      pick(k);
    }
  }
  function trait(tag: string, label: string) {
    return check(label, s.effectTags.includes(tag), (on) =>
      patch({ effectTags: on ? [...s.effectTags, tag] : s.effectTags.filter((t) => t !== tag) }),
    );
  }
  const power = mechanicalPower(s);
  const steps = s.steps ?? [],
    selected = steps.find((x) => x.id === active);
  const [warning, warn] = useState('');
  function updateSteps(next: SpellStep[]) {
    const schedule = next.some(timed),
      enter = next.some((x) => x.when === 'enter');
    patch({
      steps: next,
      ...(enter && s.kind === 'attack' ? { kind: 'save' as const } : {}),
      ...(schedule
        ? {
            durationRounds: s.durationRounds || 10,
            concentration: t.kind === 'area' && t.persistent ? s.concentration : true,
            targeting: { ...t, ...(enter ? { kind: 'area' as const } : {}), persistent: true },
          }
        : {}),
    });
  }
  function insert(kind: SpellStep['kind']) {
    let i = 1;
    while (steps.some((r) => r.id === 'fx' + i)) i++;
    const r = newStep('fx' + i, kind);
    if (s.kind === 'attack') r.when = 'hit';
    if (s.kind === 'save') r.when = 'failed';
    updateSteps([...steps, r]);
    pick(r.id);
    warn('');
  }
  function connect(a: string, b: string) {
    if (!b.startsWith('fx')) [a, b] = [b, a];
    const child = steps.findIndex((x) => x.id === b),
      parent = steps.findIndex((x) => x.id === a);
    if (child < 0 || parent >= child || (parent >= 0 && steps[parent].kind !== 'condition')) {
      warn(
        'Prowadź połączenie od stanu do późniejszego efektu albo od rozliczenia lub czasu do efektu.',
      );
      return;
    }
    const when: SpellStep['when'] = a === 'time' ? 'start' : a === 'cast' ? 'applied' : 'after';
    updateSteps(
      steps.map((x) => (x.id !== b ? x : { ...x, parent: a === 'time' ? 'cast' : a, when })),
    );
    pick(b);
    warn('');
  }
  const ready = readySpell({ ...s, forgeLayout: layout }),
    parsed = spellSchema.safeParse(ready);
  const problem =
    (s.kind === 'pool' && !s.condition ? 'Pula PŻ wymaga stanu.' : '') ||
    linkProblem(s) ||
    (!s.name.trim()
      ? 'Nadaj nazwę.'
      : s.kind === 'utility' && !s.condition && !g && !steps.length
        ? 'Wybierz stan albo strefę.'
        : s.concentration && !s.durationRounds
          ? 'Ustaw czas koncentracji.'
          : !parsed.success
            ? parsed.error.issues[0].message
            : '');
  const tiles: Tile[] = [];
  function node(id: string, title: string, text: string, Icon: typeof Target) {
    const i = tiles.length - 1;
    tiles.push({
      id,
      title,
      x: i < 0 ? 188 : 22 + (i % 2) * 330,
      y: i < 0 ? 18 : 154 + Math.floor(i / 2) * 126,
      w: 306,
      h: 100,
      port: id.startsWith('fx') || ['state', 'cast', 'time'].includes(id) ? 'spell' : undefined,
      active: active === id,
      onSelect: () => pick(id),
      body: (
        <button className="lf-node" onClick={() => pick(id)}>
          {i < 0 ? <SpellSigil spell={ready} /> : <Icon size={18} />} {text}
        </button>
      ),
    });
  }
  node('root', s.level ? 'Krąg ' + s.level : 'Sztuczka', s.name || 'Nowe zaklęcie', Anvil);
  node(
    'cast',
    'Rozliczenie',
    s.kind === 'save'
      ? 'Obrona · ' + abilityNames[s.saveAbility]
      : s.kind === 'pool'
        ? 'Pula'
        : patterns[s.kind],
    Shield,
  );
  node(
    'aim',
    ready.range,
    t.kind === 'area'
      ? (t.shape === 'circle'
          ? 'Promień '
          : t.shape === 'line'
            ? 'Linia '
            : t.shape === 'cone'
              ? 'Stożek '
              : 'Bok ') +
          t.sizeFeet +
          ' stóp'
      : t.kind === 'self'
        ? 'Rzucający'
        : 'Cele · ' + t.baseTargets,
    Target,
  );
  if (s.kind !== 'utility')
    node(
      'dice',
      'Efekt',
      d.count +
        'k' +
        d.sides +
        ' ' +
        (damageNames[d.type] ?? d.type) +
        (d.bonus ? ' ' + (d.bonus > 0 ? '+' : '') + d.bonus : ''),
      Dices,
    );
  node('time', casts[s.cost], ready.duration + (s.concentration ? ' · koncentracja' : ''), Clock);
  if (g) node('ground', 'Strefa', groundNames[g] + (g === 'ice' ? ' · ST ' + dc : ''), blocks[g]);
  if (power) node('power', 'Moc specjalna', powerNames[power], Sparkles);
  if (s.condition) node('state', 'Stan celu', conditionNames[s.condition], Sparkles);
  node(
    'school',
    'Szkoła magii',
    spellSchools.find((x) => x[1] === s.school)?.[2] ?? s.school,
    Anvil,
  );
  if (['attack', 'save'].includes(s.kind) && d.count)
    node('type', 'Typ obrażeń', damageNames[d.type] ?? d.type, Sparkles);
  for (const r of steps)
    node(
      r.id,
      r.id + ' · ' + triggers[r.when] + (r.scale ? ' ↑' : '') + (r.logic ? ' · ' + r.logic.op : ''),
      r.kind === 'kill' || r.kind === 'stabilize'
        ? effects[r.kind]
        : r.kind === 'move'
          ? (r.distance ?? 0) + ' stóp'
          : r.kind === 'cleanse'
            ? 'Usuń · ' + conditionNames[r.condition]
            : r.kind === 'condition'
              ? conditionNames[r.condition]
              : r.count +
                'k' +
                r.sides +
                (r.bonus ? ' + ' + r.bonus : '') +
                ' · ' +
                (r.kind === 'temp'
                  ? 'Tymczasowe PŻ'
                  : r.kind === 'heal'
                    ? 'Leczenie'
                    : damageNames[r.damage]),
      r.kind === 'condition' ? Focus : r.kind === 'heal' ? Heart : Dices,
    );
  const num = (label: string, value: number, setValue: (v: number) => void, min = 0, max = 100) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => setValue(Math.max(min, Math.min(max, Math.trunc(+e.target.value))))}
      />
    </label>
  );
  const check = (label: string, value: boolean, change: (b: boolean) => void) => (
    <label style={{ display: 'flex', alignItems: 'center' }}>
      <input
        type="checkbox"
        style={{ width: 'auto' }}
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
      {label}
    </label>
  );
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Kuźnia czarów" className="lineage-forge">
      <header>
        <Anvil /> <strong>Kuźnia czarów</strong>
        <span>Kompendium · 2014</span>
        <button aria-label="Zamknij kuźnię" onClick={close}>
          <X />
        </button>
      </header>
      <aside>
        <h3>01 · Bloczki</h3>
        <label>
          Wzorzec czaru
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                set(decompose(e.target.value, createId()));
                move({});
                pick('root');
                warn('');
              }
            }}
          >
            <option value="">Wczytaj zamiast projektu…</option>
            {recipes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
            <option value="wall">Ściana płomieni · przykład</option>
          </select>
        </label>
        <button
          onClick={() => {
            patch({
              kind: 'pool',
              condition: s.condition ?? 'unconscious',
              durationRounds: s.durationRounds || 10,
              dice: { ...d, type: 'Pula HP', count: d.count || 1 },
            });
            pick('state');
          }}
        >
          Pula PŻ · np. Sleep
        </button>
        <fieldset>
          <legend>Dodatkowe efekty · {steps.length}/16</legend>
          <div className="lf-pair">
            {(Object.keys(effects) as SpellStep['kind'][]).map((k) => (
              <button
                key={k}
                disabled={steps.length >= 16}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/step', k)}
                onClick={() => insert(k)}
              >
                + {effects[k]}
              </button>
            ))}
          </div>
        </fieldset>
        {['Rozliczenie', 'Parametry', 'Strefa', 'Moce'].map((group, i) => (
          <fieldset key={group}>
            <legend>{group}</legend>
            <div className="lf-pair">
              {(Object.keys(blocks) as Key[]).slice(i * 4, i * 4 + 4).map((k) => {
                const Icon = blocks[k];
                return (
                  <button
                    key={k}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/spell', k)}
                    onClick={() => add(k)}
                    aria-pressed={k === s.kind || g === k}
                  >
                    <Icon size={19} />
                    {labels[k]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <small>
          Wybór innego rodzaju zastępuje poprzedni w tej samej grupie. Strefa zmienia atak na obronę
          obszarową.
        </small>
        <button onClick={() => advanced(ready)}>Edytor szczegółowy</button>
      </aside>
      <main
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const k = e.dataTransfer.getData('text/step');
          if (steps.length < 16 && Object.hasOwn(effects, k)) insert(k as SpellStep['kind']);
          else add(e.dataTransfer.getData('text/spell') as Key);
        }}
      >
        <ForgeBoard
          help="Połącz kółka od rozliczenia, czasu lub stanu do efektu. Przesuwaj za nagłówek."
          tiles={tiles}
          layout={layout}
          move={move}
          edges={tiles
            .slice(1)
            .map((b) => [
              b.id.startsWith('fx')
                ? steps.find((x) => x.id === b.id && timed(x))
                  ? 'time'
                  : steps.find((x) => x.id === b.id)!.parent
                : b.id === 'type'
                  ? 'dice'
                  : b.id === 'ground'
                    ? 'aim'
                    : b.id === 'power' || b.id === 'dice' || b.id === 'state'
                      ? 'cast'
                      : 'root',
              b.id,
            ])}
          connect={connect}
        />
      </main>
      <aside>
        <h3>03 · Zaklęcie</h3>
        <label>
          Nazwa zaklęcia
          <input maxLength={60} value={s.name} onChange={(e) => patch({ name: e.target.value })} />
        </label>
        <div className="lf-pair">
          {num('Krąg', s.level, (level) => patch({ level }), 0, 9)}
          <label>
            Szkoła
            <select value={s.school} onChange={(e) => patch({ school: e.target.value })}>
              {spellSchools.map(([id, en, pl]) => (
                <option key={id} value={en}>
                  {pl}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>{tiles.find((x) => x.id === active)?.title ?? 'Parametry'}</legend>
          {warning && <small role="alert">{warning}</small>}
          {selected && (
            <StepEditor
              s={s}
              r={selected}
              edit={(p) => {
                warn('');
                const next = { ...selected, ...p };
                if (next.when === 'combined' && next.kind !== 'damage') next.when = 'applied';
                updateSteps(steps.map((x) => (x === selected ? next : x)));
              }}
              remove={() => {
                updateSteps(
                  steps
                    .filter((x) => x !== selected)
                    .map((x) =>
                      x.parent === selected.id ? { ...x, parent: 'cast', when: 'applied' } : x,
                    ),
                );
                pick('root');
              }}
            />
          )}
          {active === 'type' && (
            <label>
              Typ obrażeń
              <select value={d.type} onChange={(e) => dice({ type: e.target.value })}>
                {damageTypes.map((k) => (
                  <option key={k} value={k}>
                    {damageNames[k]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {active === 'school' && (
            <div className="lf-pair">
              {spellSchools.map(([id, en, pl]) => (
                <button
                  key={id}
                  aria-pressed={s.school === en}
                  onClick={() => patch({ school: en })}
                >
                  {pl}
                </button>
              ))}
            </div>
          )}
          {active === 'root' && (
            <>
              <label>
                Składniki
                <input
                  value={s.components}
                  maxLength={120}
                  onChange={(e) => patch({ components: e.target.value })}
                />
              </label>
              <small>Wybierz bloczek na planszy, by edytować jego parametry.</small>
            </>
          )}
          {active === 'cast' &&
            (s.kind === 'save' ? (
              <>
                <label>
                  Obrona
                  <select
                    value={s.saveAbility}
                    onChange={(e) => patch({ saveAbility: e.target.value as Spell['saveAbility'] })}
                  >
                    {abilities.map((a) => (
                      <option key={a} value={a}>
                        {abilityNames[a]}
                      </option>
                    ))}
                  </select>
                </label>
                {check('Połowa obrażeń przy sukcesie', s.saveHalf, (saveHalf) =>
                  patch({ saveHalf }),
                )}
              </>
            ) : (
              <small>Wybierz sposób rozliczenia po lewej stronie.</small>
            ))}
          {active === 'aim' && (
            <>
              <label>
                Dozwolone cele
                <select
                  value={s.relation ?? 'all'}
                  onChange={(e) => patch({ relation: e.target.value as Spell['relation'] })}
                >
                  {Object.entries(relations).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {num('Zasięg (stopy)', t.rangeFeet, (rangeFeet) => aim({ rangeFeet }), 0, 10000)}
              <label>
                Cel
                <select
                  value={t.kind}
                  disabled={!!g || s.kind === 'attack'}
                  onChange={(e) => aim({ kind: e.target.value as typeof t.kind })}
                >
                  <option value="creatures">Istoty</option>
                  <option value="self">Rzucający</option>
                  <option value="area">Obszar</option>
                </select>
              </label>
              {t.kind === 'area' && (
                <>
                  {check('Początek na rzucającym', t.origin === 'caster', (b) =>
                    aim({ origin: b ? 'caster' : 'point' }),
                  )}
                  {(t.shape === 'line' || t.ring) &&
                    num(
                      'Szerokość (stopy)',
                      t.widthFeet,
                      (widthFeet) => aim({ widthFeet }),
                      5,
                      1000,
                    )}
                  {t.shape === 'cube' &&
                    t.origin === 'caster' &&
                    check('Przed rzucającym', !!t.forward, (forward) => aim({ forward }))}
                  {t.persistent &&
                    s.concentration &&
                    num(
                      'Ruch od rzucającego na turę (stopy)',
                      s.driftFeet ?? 0,
                      (driftFeet) => patch({ driftFeet }),
                      0,
                      100,
                    )}
                  {t.persistent &&
                    s.concentration &&
                    num(
                      'Przesunięcie akcją (stopy)',
                      s.moveZoneFeet ?? 0,
                      (moveZoneFeet) => patch({ moveZoneFeet }),
                      0,
                      500,
                    )}
                  {t.persistent && trait('difficult-terrain', 'Utrudnia ruch')}
                  {check('Stała strefa', t.persistent, (persistent) => aim({ persistent }))}
                  {t.persistent && (
                    <>
                      {check('Wysokość od podłoża', !!t.heightFeet, (on) =>
                        aim({ heightFeet: on ? 10 : undefined }),
                      )}
                      {t.heightFeet &&
                        num(
                          'Wysokość (stopy)',
                          t.heightFeet,
                          (heightFeet) => aim({ heightFeet }),
                          1,
                          1000,
                        )}
                      {t.shape === 'circle' &&
                        check('Pierścień', !!t.ring, (ring) => aim({ ring }))}
                      {s.concentration ? (
                        <>
                          {trait('block-missiles', 'Zatrzymuje pociski broni')}
                          {trait('silence-zone', 'Strefa ciszy')}
                          {trait('blocks-sight', 'Blokuje widoczność')}
                          {trait('ignites-zone', 'Podpala palny teren podczas dryfu')}
                          {trait('cost-4', 'Ruch ×4')}
                          {trait('zone-bind', 'Więzy w strefie · wyrwanie akcją')}
                          {trait('flammable', 'Palna · 2k4 ognia przez rundę')}
                          {t.shape === 'cube' && (
                            <label>
                              Podparcie strefy
                              <select
                                value={t.support ?? ''}
                                onChange={(e) =>
                                  aim({
                                    support: (e.target.value || undefined) as Support | undefined,
                                  })
                                }
                              >
                                <option value="">Niewymagane</option>
                                {Object.entries(supports).map(([v, n]) => (
                                  <option key={v} value={v}>
                                    {n}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                        </>
                      ) : (
                        trait('until-turn-end', 'Do końca tury rzucającego')
                      )}
                    </>
                  )}
                </>
              )}
              {t.kind === 'area' ? (
                <>
                  <label>
                    Kształt
                    <select
                      value={t.shape}
                      onChange={(e) =>
                        aim({ shape: e.target.value as typeof t.shape, ring: false })
                      }
                    >
                      <option value="circle">Koło</option>
                      <option value="cube">Kwadrat</option>
                      {!g && (
                        <>
                          <option value="line">Linia / ściana</option>
                          <option value="cone">Stożek</option>
                        </>
                      )}
                    </select>
                  </label>
                  {num(
                    'Promień, bok lub długość (stopy)',
                    t.sizeFeet,
                    (sizeFeet) => aim({ sizeFeet }),
                    5,
                    1000,
                  )}
                </>
              ) : (
                t.kind === 'creatures' && (
                  <>
                    {s.kind === 'attack' && (
                      <label>
                        <input
                          type="checkbox"
                          checked={!!s.separateAttacks}
                          onChange={(e) =>
                            patch({
                              separateAttacks: e.target.checked,
                              targeting: e.target.checked
                                ? t
                                : {
                                    ...t,
                                    baseTargets: 1,
                                    extraTargetsPerSlot: 0,
                                    scaleCantripTargets: false,
                                  },
                            })
                          }
                        />
                        Osobne ataki promieni
                      </label>
                    )}
                    {s.kind === 'attack' &&
                      s.separateAttacks &&
                      !s.level &&
                      trait('blast-invocations', 'Inwokacje Eldritch Blast')}
                    {(s.kind !== 'attack' || s.separateAttacks) && (
                      <>
                        {num(
                          s.separateAttacks ? 'Liczba promieni' : 'Liczba celów',
                          t.baseTargets,
                          (baseTargets) => aim({ baseTargets }),
                          1,
                          40,
                        )}
                        {t.baseTargets > 1 &&
                          num(
                            'Maks. odstęp celów · 0 bez limitu',
                            t.clusterFeet ?? 0,
                            (clusterFeet) => aim({ clusterFeet }),
                            0,
                            1000,
                          )}
                        {s.level ? (
                          num(
                            'Dodatkowe za krąg',
                            t.extraTargetsPerSlot,
                            (extraTargetsPerSlot) => aim({ extraTargetsPerSlot }),
                            0,
                            10,
                          )
                        ) : (
                          <label>
                            <input
                              type="checkbox"
                              checked={t.scaleCantripTargets}
                              onChange={(e) => aim({ scaleCantripTargets: e.target.checked })}
                            />
                            +1 na poziomach 5 / 11 / 17
                          </label>
                        )}
                      </>
                    )}
                  </>
                )
              )}
            </>
          )}
          {active === 'dice' && (
            <>
              <div className="lf-pair">
                {num('Kości', d.count, (count) => dice({ count }), 0, 40)}
                <label>
                  Rodzaj
                  <select
                    value={d.sides}
                    onChange={(e) => dice({ sides: e.target.value as typeof d.sides })}
                  >
                    {[4, 6, 8, 10, 12, 20].map((n) => (
                      <option key={n} value={n}>
                        k{n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {s.kind !== 'healing' && s.kind !== 'pool' && (
                <label>
                  Obrażenia
                  <select value={d.type} onChange={(e) => dice({ type: e.target.value })}>
                    {damageTypes.map((k) => (
                      <option key={k} value={k}>
                        {damageNames[k]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {num('Premia', d.bonus, (bonus) => dice({ bonus }), -30, 100)}
              {s.level > 0 &&
                num(
                  'Premia za krąg',
                  s.flatPerSlot ?? 0,
                  (flatPerSlot) => patch({ flatPerSlot }),
                  0,
                  30,
                )}
              {check('Dodaj modyfikator cechy', s.addAbility, (addAbility) =>
                patch({ addAbility }),
              )}
              {s.level
                ? num(
                    'Kości za wyższy krąg',
                    s.upcastDice,
                    (upcastDice) => patch({ upcastDice }),
                    0,
                    10,
                  )
                : check('Skaluj z poziomem', s.scaleCantrip, (scaleCantrip) =>
                    patch({ scaleCantrip }),
                  )}
            </>
          )}
          {active === 'time' && (
            <>
              <label>
                Koszt
                <select
                  value={s.cost}
                  onChange={(e) => patch({ cost: e.target.value as Spell['cost'] })}
                >
                  {Object.entries(casts).map(([v, n]) => (
                    <option value={v} key={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {num(
                'Rundy',
                s.durationRounds,
                (durationRounds) => patch({ durationRounds }),
                g ? 1 : 0,
                14400,
              )}
              {check('Koncentracja', s.concentration, (concentration) => patch({ concentration }))}
            </>
          )}
          {active === 'power' && (
            <>
              <label>
                Rodzaj mocy
                <select value={power ?? ''} onChange={(e) => set(withPower(s, e.target.value))}>
                  <option value="">Bez mocy</option>
                  {Object.entries(powerGroups).map(([group, items]) => (
                    <optgroup key={group} label={group}>
                      {Object.entries(items).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <small>
                Wybór ustawia sposób użycia, cel, czas i koncentrację. Własne efekty pozostają w
                projekcie.
              </small>
              {power && <small>{recipes.find((r) => r.id === power)?.description}</small>}
            </>
          )}
          {active === 'ground' && g && (
            <>
              {g === 'ice' && num('ST Akrobatyki', dc, (n) => set(setTerrain(s, g, n)), 1, 30)}
              <small>Rozmiar ustaw w bloczku celu, czas w bloczku akcji.</small>
              <button
                onClick={() => {
                  set(setTerrain(s));
                  pick('aim');
                }}
              >
                Usuń strefę
              </button>
            </>
          )}
          {active === 'state' && s.condition === 'itemEffect' && (
            <>
              <details>
                <summary>Testy, obrona i trafienia</summary>
                {trait('boost-check', '+1k4 do kolejnego testu cechy')}
                {trait('boost-save', '+1k4 do kolejnej obrony')}
                {trait('bane-roll', '−1k4 do ataków i obron')}
                {trait('roll-edge', 'Ułatwienie ataków, testów i obron')}
                {trait('incoming-dis', 'Utrudnienie ataków przeciwko celowi')}
                {trait('blurred', 'Rozmycie sylwetki')}
                {trait('outlined', 'Ujawnienie i ułatwienie ataków')}
                {trait('next-miss', 'Utrudnienie następnego ataku')}
                {(() => {
                  const rule = strikeBonus(s.effectTags);
                  const { count, sides, type } = rule?.dice ?? {
                    count: 1,
                    sides: '6',
                    type: 'weapon',
                  };
                  const update = (mode: string, n = count, d: string = sides, damage = type) =>
                    patch({
                      effectTags: [
                        ...s.effectTags.filter((t) => !t.startsWith('onhit-')),
                        ...(mode ? ['onhit-' + mode + '-' + n + '-' + d + '-' + damage] : []),
                      ],
                    });
                  return (
                    <>
                      <label>
                        Dodatkowe obrażenia po trafieniu
                        <select value={rule?.mode ?? ''} onChange={(e) => update(e.target.value)}>
                          <option value="">Brak</option>
                          <option value="bearer">Trafienie bronią nosiciela</option>
                          <option value="marked">Broń rzucającego przeciw oznaczonemu</option>
                        </select>
                      </label>
                      {rule && (
                        <>
                          {num(
                            'Liczba kości przy trafieniu',
                            count,
                            (n) => update(rule.mode, n),
                            1,
                            8,
                          )}
                          <label>
                            Kość przy trafieniu
                            <select
                              value={sides}
                              onChange={(e) => update(rule.mode, count, e.target.value)}
                            >
                              {[4, 6, 8, 10, 12, 20].map((v) => (
                                <option key={v} value={v}>
                                  k{v}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Obrażenia przy trafieniu
                            <select
                              value={type}
                              onChange={(e) => update(rule.mode, count, sides, e.target.value)}
                            >
                              <option value="weapon">Jak broń</option>
                              {damageTypes.map((k) => (
                                <option key={k} value={k}>
                                  {damageNames[k]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </>
                      )}
                    </>
                  );
                })()}
              </details>
              <details>
                <summary>Ruch i światło</summary>
                {num(
                  'Premia do ruchu (stopy)',
                  Number(s.effectTags.find((t) => t.startsWith('pace-'))?.slice(5)) || 0,
                  (n) =>
                    patch({
                      effectTags: [
                        ...s.effectTags.filter((t) => !t.startsWith('pace-')),
                        ...(n ? ['pace-' + n] : []),
                      ],
                    }),
                  0,
                  30,
                )}
                {['Jasne światło (stopy)', 'Dodatkowy półmrok (stopy)'].map((label, i) => {
                  const values = (s.effectTags.find((t) => t.startsWith('lamp-')) ?? 'lamp-0-0')
                    .split('-')
                    .slice(1)
                    .map(Number);
                  return (
                    <div key={label}>
                      {num(
                        label,
                        values[i],
                        (n) => {
                          values[i] = n;
                          patch({
                            effectTags: [
                              ...s.effectTags.filter((t) => !t.startsWith('lamp-')),
                              ...(values.some(Boolean) ? ['lamp-' + values.join('-')] : []),
                            ],
                          });
                        },
                        0,
                        300,
                      )}
                    </div>
                  );
                })}
              </details>
              {trait('barkskin', 'Minimalna KP 16')}
              {trait('ward-death', 'Jednorazowa ochrona przed śmiercią')}
              {trait('free-movement', 'Swoboda ruchu')}
              {trait('water', 'Oddychanie pod wodą')}
              {trait('spell-hero', 'Odporność na strach i tymczasowe PŻ z cechy co turę')}
              {trait('mind-guard', 'Niewrażliwość na psychiczne i zauroczenie')}
              {trait('poison-guard', 'Ułatwienie obrony przed trucizną')}
              {trait('energy-choice', 'Wybór żywiołu przy rzucaniu')}
              {(['vision-', 'armor-'] as const).map((prefix) => {
                const val = s.effectTags.find((t) => t.startsWith(prefix));
                return (
                  <div key={prefix}>
                    {num(
                      prefix === 'vision-' ? 'Widzenie w ciemności (stopy)' : 'Premia do KP',
                      Number(val?.slice(prefix.length)) || 0,
                      (n) =>
                        patch({
                          effectTags: [
                            ...s.effectTags.filter((t) => !t.startsWith(prefix)),
                            ...(n ? [prefix + n] : []),
                          ],
                        }),
                      0,
                      prefix === 'vision-' ? 300 : 10,
                    )}
                  </div>
                );
              })}
              {trait('stoneskin', 'Odporność na niemagiczną broń')}
              {trait('pass-without-trace', 'Skradanie +10 w promieniu 30 stóp')}
              {trait('light-spell', 'Światło 20 + 20 stóp')}
            </>
          )}
          {active === 'aim' && (
            <>
              {trait('living-only', 'Pomiń konstrukty i nieumarłych')}
              {trait('humanoid-only', 'Tylko humanoidy')}
              {num(
                'Minimalna inteligencja celu',
                Number(s.effectTags.find((t) => t.startsWith('int-min-'))?.slice(8)) || 0,
                (n) =>
                  patch({
                    effectTags: [
                      ...s.effectTags.filter((t) => !t.startsWith('int-min-')),
                      ...(n ? ['int-min-' + n] : []),
                    ],
                  }),
                0,
                30,
              )}
              {trait('outside-combat', 'Tylko poza walką')}
              {['attack', 'save'].includes(s.kind) && (
                <>
                  <label>
                    Skutek obrażeń
                    <select
                      value={
                        s.effectTags.find((t) =>
                          ['dust-zero', 'raise-skeleton', 'raise-zombie'].includes(t),
                        ) ?? ''
                      }
                      onChange={(e) =>
                        patch({
                          effectTags: [
                            ...s.effectTags.filter(
                              (t) => !['dust-zero', 'raise-skeleton', 'raise-zombie'].includes(t),
                            ),
                            ...(e.target.value ? [e.target.value] : []),
                          ],
                        })
                      }
                    >
                      <option value="">Brak</option>
                      <option value="dust-zero">Przy 0 PŻ · rozpad w pył</option>
                      <option value="raise-zombie">Zabity humanoid · zombie</option>
                      <option value="raise-skeleton">Zabity humanoid · szkielet</option>
                    </select>
                  </label>
                  {s.targeting.kind === 'area' ? null : (
                    <>
                      {s.effectTags.includes('break-object') &&
                        num(
                          'Krawędź wycięcia (pola po 5 stóp)',
                          Number(s.effectTags.find((t) => t.startsWith('cut-size-'))?.slice(9)) ||
                            2,
                          (n) =>
                            patch({
                              effectTags: [
                                ...s.effectTags.filter((t) => !t.startsWith('cut-size-')),
                                'cut-size-' + n,
                              ],
                            }),
                          1,
                          4,
                        )}
                      {trait('break-object', 'Niszcz niemagiczne obiekty do Large')}
                      {trait('break-force', 'Niszcz ściany mocy')}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {active === 'state' &&
            s.condition === 'restrained' &&
            trait('roots', 'Wyrwanie akcją · test Siły')}
          {active === 'state' && s.condition && (
            <>
              {s.repeatSave && (
                <>
                  <label>
                    Obrona po obrażeniach
                    <select
                      value={s.effectTags.find((t) => ['hurt-save', 'hurt-adv'].includes(t)) ?? ''}
                      onChange={(e) =>
                        patch({
                          effectTags: [
                            ...s.effectTags.filter((t) => !['hurt-save', 'hurt-adv'].includes(t)),
                            ...(e.target.value ? [e.target.value] : []),
                          ],
                        })
                      }
                    >
                      <option value="">Brak</option>
                      <option value="hurt-save">Zwykła</option>
                      <option value="hurt-adv">Z ułatwieniem</option>
                    </select>
                  </label>
                  {trait('release-save', 'Zakończ koncentrację po ostatniej udanej obronie')}
                </>
              )}
              {trait('enlarge-reduce', 'Wybór powiększenia lub pomniejszenia przy rzucaniu')}
              {trait('break-damage', 'Kończy się po obrażeniach')}
              {trait('disable-charm', 'Zauroczenie obezwładnia')}
              <label>
                Odporność
                <select
                  value={s.effectTags.find((t) => t.startsWith('resist-')) ?? ''}
                  onChange={(e) =>
                    patch({
                      effectTags: [
                        ...s.effectTags.filter((t) => !t.startsWith('resist-')),
                        ...(e.target.value ? [e.target.value] : []),
                      ],
                    })
                  }
                >
                  <option value="">Brak</option>
                  {damageTypes.map((k) => (
                    <option key={k} value={'resist-' + k}>
                      {damageNames[k]}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {active === 'state' && s.condition && (
            <label>
              Alternatywa przy rzucaniu
              <select
                value={s.alternativeCondition ?? ''}
                onChange={(e) =>
                  patch({
                    alternativeCondition: (e.target.value as SpellStep['condition']) || undefined,
                  })
                }
              >
                <option value="">Brak</option>
                {Object.entries(conditionNames)
                  .filter(([id]) => id !== s.condition)
                  .map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {active === 'state' && (
            <>
              <label>
                Stan
                <select
                  value={s.condition ?? ''}
                  onChange={(e) => patch({ condition: e.target.value as Spell['condition'] })}
                >
                  {Object.entries(conditionNames).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              {s.kind === 'save' &&
                check('Ponawiaj obronę', s.repeatSave, (repeatSave) => patch({ repeatSave }))}
              <button
                onClick={() => {
                  patch({
                    condition: null,
                    steps: steps.map((r) =>
                      r.parent === 'state' ? { ...r, parent: 'cast', when: 'applied' } : r,
                    ),
                  });
                  pick('root');
                }}
              >
                Usuń stan
              </button>
            </>
          )}
        </fieldset>
        <small>
          {casts[s.cost]} · {ready.range} · {ready.duration} {g && ' · ' + groundNames[g]}
        </small>
        <label>
          Opis
          <textarea
            value={s.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        {check('Udostępnij w kampanii', share, toggle)}
        <footer>
          <small>{problem}</small>
          <button
            className="button primary"
            disabled={busy || !!problem}
            onClick={() => void save(ready, share)}
          >
            Dodaj do kompendium
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
