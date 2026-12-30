import { powers, powerHint } from '../shared/domain-powers';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Anvil,
  X,
  Shield,
  Flame,
  Eye,
  Languages,
  Footprints,
  Dices,
  Tag,
  BookOpen,
  Heart,
  Swords,
  Star,
  Zap,
  Target,
  Sparkles,
  ShieldCheck,
  ShieldOff,
  TrendingUp,
  Hourglass,
} from 'lucide-react';
import { classes, races, blankRace } from '../shared/rule-packs';
import { skills } from '../shared/characters';
import {
  blastInvocations,
  damageNames,
  damageTypes,
  type Lineage,
  type TraitBlock,
  lineageSchema,
} from '../shared/progression-schema';
import { subclassFeatures } from '../shared/subclass-tracks';
import { classMilestones } from '../shared/class-milestones';
import { effects, blockSummary } from '../shared/designs';
import { ForgeBoard, type Tile } from './ForgeBoard';
import './lineage.css';
type Effect = TraitBlock['effect'];
const icons = {
  invocation: Sparkles,
  strikeDice: Dices,
  tag: Tag,
  initiative: Hourglass,
  damage: Swords,
  spellDC: Sparkles,
  spellAttack: Zap,
  saves: ShieldCheck,
  score: TrendingUp,
  magicSave: ShieldOff,
  resist: Shield,
  immune: Flame,
  vision: Eye,
  language: Languages,
  speed: Footprints,
  pool: Dices,
  ac: Shield,
  attack: Target,
  hp: Heart,
  skill: BookOpen,
};
function icon(effect: Effect) {
  const Icon = icons[effect as keyof typeof icons] ?? Star;
  return <Icon size={17} />;
}
export function LineageForge({
  race,
  entries,
  save,
  close,
  busy,
}: {
  race: boolean;
  entries: Lineage[];
  save: (d: Lineage) => void;
  close: () => void;
  busy: boolean;
}) {
  const [d, set] = useState<Lineage>({
      type: race ? 'race' : 'class',
      base: race ? 'custom' : 'fighter',
      branch: '',
      die: '10',
      speed: 30,
      name: '',
      description: '',
      tags: [],
      blocks: [],
    }),
    [at, pick] = useState(-1),
    [tags, setTags] = useState(''),
    [query, search] = useState('');
  const branch = d.type === 'subclass',
    base = classes.find((c) => c.id === d.base) ?? classes[0],
    ancestry = races.find((r) => r.id === d.base) ?? blankRace;
  const active = d.blocks[at],
    min = branch ? base.subclassLevel : 1;
  const update = (v: Partial<Lineage>) => set({ ...d, ...v });
  const selectBase = (id: string, type = d.type) => {
    const cl = classes.find((c) => c.id === id);
    const minLevel = type === 'subclass' ? (cl?.subclassLevel ?? 1) : 1;
    update({
      base: id,
      type,
      branch: type === 'subclass' ? 'custom' : '',
      die: String(cl?.die ?? 8) as Lineage['die'],
      speed: races.find((r) => r.id === id)?.speed ?? 30,
      blocks: d.blocks.map((b) => ({ ...b, level: Math.max(minLevel, b.level) })),
    });
  };
  const patch = (v: Partial<TraitBlock>) =>
    update({ blocks: d.blocks.map((b, i) => (i === at ? { ...b, ...v } : b)) });
  function add(effect: Effect) {
    if (!Object.hasOwn(effects, effect) || d.blocks.length >= 24) return;
    const key =
      effect === 'domainPower'
        ? 'preserve'
        : effect === 'invocation'
          ? blastInvocations[0]
          : effect === 'score'
            ? 'str'
            : effect === 'skill'
              ? 'athletics'
              : effect === 'language'
                ? 'Common'
                : effect === 'tag'
                  ? 'fey'
                  : 'fire';
    pick(d.blocks.length);
    update({
      blocks: [
        ...d.blocks,
        {
          name: effects[effect],
          level: min,
          effect,
          value:
            effect === 'domainPower' ? 30 : effect === 'vision' ? 60 : effect === 'speed' ? 5 : 1,
          key,
          cost: 'free',
          recharge: 'long',
          scale: 'fixed',
          note: '',
        },
      ],
    });
  }
  const title = race ? 'Kuźnia ras' : 'Kuźnia klas i podklas';
  const prompt = race
    ? ancestry.name
    : base.name +
      (branch
        ? ' · ' + (base.subclasses.find((x) => x.id === d.branch)?.name ?? 'własna podklasa')
        : '');
  const tiles: Tile[] = [
    {
      id: 'root',
      title: prompt,
      x: 192,
      y: 22,
      w: 300,
      h: 90,
      body: <strong>{d.name || 'Nowy wariant'}</strong>,
      onSelect: () => pick(-1),
    },
    ...d.blocks.map((b, i) => ({
      id: 'b' + i,
      title: 'Poziom ' + b.level + ' · ' + b.name,
      x: 22 + (i % 2) * 330,
      y: 166 + Math.floor(i / 2) * 126,
      w: 308,
      h: 102,
      active: i === at,
      onSelect: () => pick(i),
      body: (
        <button className="lf-node" onClick={() => pick(i)}>
          {icon(b.effect)}
          {blockSummary(b)}
        </button>
      ),
    })),
  ];
  const parsed = lineageSchema.safeParse({
    ...d,
    tags: [
      ...new Set(
        tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    ],
  });
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="lineage-forge">
      <header>
        <Anvil size={21} />
        <strong>{title}</strong>
        <span>Kompendium · 2014</span>
        <button aria-label="Zamknij kuźnię" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <aside>
        <h3>01 · Wzorce i bloczki</h3>
        {!!entries.length && (
          <label>
            Moje wzorce
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  const x = entries[+e.target.value];
                  set(structuredClone(x));
                  setTags(x.tags.join(', '));
                  pick(-1);
                }
              }}
            >
              <option value="">Wczytaj kopię…</option>
              {entries.map((x, i) => (
                <option value={i} key={i}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!race && (
          <div className="lf-pair">
            {(['class', 'subclass'] as const).map((t) => (
              <button key={t} aria-pressed={t === d.type} onClick={() => selectBase(d.base, t)}>
                {t === 'class' ? 'Klasa' : 'Podklasa'}
              </button>
            ))}
          </div>
        )}

        <details open={!race}>
          <summary>
            {race ? 'Rasa bazowa' : 'Klasa bazowa'} · {race ? ancestry.name : base.name}
          </summary>
          <div className="lf-pair lf-bases">
            {(race ? [blankRace, ...races] : classes).map((x) => (
              <button
                key={x.id}
                aria-label={x.name}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/base', x.id)}
                onClick={() => selectBase(x.id)}
                aria-pressed={x.id === d.base}
              >
                <BookOpen size={16} />
                {x.name}
                <small>{'die' in x ? 'k' + x.die : x.speed + '′'}</small>
              </button>
            ))}
          </div>
        </details>
        {branch && (
          <details open>
            <summary>Podklasa bazowa</summary>
            <div className="lf-pair lf-bases">
              {[{ id: 'custom', name: 'Własna' }, ...base.subclasses].map((x) => (
                <button
                  key={x.id}
                  aria-pressed={x.id === d.branch}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/branch', x.id)}
                  onClick={() => update({ branch: x.id })}
                >
                  <Star size={15} />
                  {x.name}
                </button>
              ))}
            </div>
          </details>
        )}
        <input
          placeholder="Szukaj bloczków"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <div className="lf-pair">
          {(Object.keys(effects) as Effect[])
            .filter((k) => effects[k].toLowerCase().includes(query.toLowerCase()))
            .map((k) => (
              <button
                key={k}
                disabled={d.blocks.length >= 24}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/trait', k)}
                onClick={() => add(k)}
              >
                {icon(k)}
                {effects[k]}
              </button>
            ))}
        </div>
      </aside>
      <main
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const root = e.dataTransfer.getData('text/base'),
            sub = e.dataTransfer.getData('text/branch');
          if ((race ? [blankRace, ...races] : classes).some((x) => x.id === root))
            return selectBase(root);
          if (branch && (sub === 'custom' || base.subclasses.some((x) => x.id === sub)))
            return update({ branch: sub });
          add(e.dataTransfer.getData('text/trait') as Effect);
        }}
      >
        <ForgeBoard
          help="Kliknij bloczek, aby go edytować. Przeciągnij nagłówek, aby go przesunąć."
          tiles={tiles}
          layout={d.layout ?? {}}
          edges={tiles.slice(1).map((t) => ['root', t.id])}
          move={(layout) => update({ layout })}
          connect={() => {}}
        />
      </main>
      <aside>
        <h3>03 · {prompt}</h3>
        <label>
          Nazwa wzorca
          <input maxLength={48} value={d.name} onChange={(e) => update({ name: e.target.value })} />
        </label>
        <label>
          Tagi po przecinku
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        {race ? (
          <label>
            Ruch w stopach
            <input
              type="number"
              min={0}
              max={150}
              value={d.speed}
              onChange={(e) => update({ speed: +e.target.value })}
            />
          </label>
        ) : (
          !branch && (
            <label>
              Kość życia
              <select
                value={d.die}
                onChange={(e) => update({ die: e.target.value as Lineage['die'] })}
              >
                {['6', '8', '10', '12'].map((x) => (
                  <option key={x} value={x}>
                    k{x}
                  </option>
                ))}
              </select>
            </label>
          )
        )}
        {race && (
          <div className="lf-pair">
            <label>
              Rozmiar
              <select
                value={d.size ?? ''}
                onChange={(e) => update({ size: (e.target.value || undefined) as Lineage['size'] })}
              >
                <option value="">Bazowy</option>
                {['tiny', 'small', 'medium', 'large'].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Typ istoty
              <select
                value={d.creature ?? 'humanoid'}
                onChange={(e) => update({ creature: e.target.value as Lineage['creature'] })}
              >
                {[
                  'humanoid',
                  'fey',
                  'construct',
                  'undead',
                  'elemental',
                  'fiend',
                  'celestial',
                  'dragon',
                  'beast',
                  'plant',
                  'giant',
                  'aberration',
                  'other',
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <details>
          <summary>Dziedziczone zasady</summary>
          <p>
            {race
              ? d.base === 'custom'
                ? 'Bez odziedziczonych premii. Dodaj cechy i języki bloczkami.'
                : 'Premie, języki, cechy i wybór podrasy z ' + ancestry.name
              : branch
                ? subclassFeatures(d.branch)
                    .map((x) => x.level + ' · ' + x.name)
                    .join(' / ') || 'Własne cechy od poziomu ' + min
                : classMilestones[d.base].join(' / ')}
          </p>
        </details>
        <label>
          Opis
          <textarea
            maxLength={500}
            value={d.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        {active && (
          <fieldset>
            <legend>{effects[active.effect]}</legend>
            <label>
              Nazwa cechy
              <input
                maxLength={64}
                value={active.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <label>
              Od poziomu
              <input
                type="number"
                min={min}
                max={20}
                value={active.level}
                onChange={(e) => patch({ level: +e.target.value })}
              />
            </label>
            {['tag', 'language'].includes(active.effect) && (
              <label>
                {effects[active.effect]}
                <input
                  maxLength={48}
                  value={active.key}
                  onChange={(e) => patch({ key: e.target.value })}
                />
              </label>
            )}
            {active.effect === 'domainPower' && (
              <>
                <label>
                  Moc
                  <select
                    value={active.key}
                    onChange={(e) => {
                      const x = powers.find((p) => p.id === e.target.value)!;
                      patch({
                        key: x.id,
                        value: x.range || 1,
                        name: x.name,
                        quantity: undefined,
                        sides: undefined,
                        duration: undefined,
                        vision: undefined,
                        powerDC: undefined,
                      });
                    }}
                  >
                    {[...new Set(powers.map((p) => p.branch))].sort().map((branch) => (
                      <optgroup
                        key={branch}
                        label={
                          branch === 'creatures'
                            ? 'Istoty i przemiany'
                            : branch.replaceAll('-', ' ')
                        }
                      >
                        {powers
                          .filter((p) => p.branch === branch)
                          .sort((a, b) => a.level - b.level)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <small>
                  {powers.filter((p) => p.id === active.key).map((p) => powerHint(p, active))}
                </small>
                {[
                  'elements',
                  'projectionLife',
                  'engulf',
                  'purifyTouch',
                  'legendary',
                  'dawn',
                  'wrath',
                  'hell',
                  'palm',
                  'ownLuck',
                  'inspire',
                  'cutWords',
                  'peerless',
                  'radiantHit',
                  'colossus',
                  'moonShift',
                  'bend',
                ].includes(active.key) && (
                  <div className="lf-pair">
                    <label>
                      Liczba kości
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={
                          active.quantity ??
                          (active.key === 'elements'
                            ? 3
                            : ['hell', 'palm'].includes(active.key)
                              ? 10
                              : [
                                    'ownLuck',
                                    'inspire',
                                    'cutWords',
                                    'peerless',
                                    'radiantHit',
                                    'colossus',
                                    'moonShift',
                                    'bend',
                                  ].includes(active.key)
                                ? 1
                                : 2)
                        }
                        onChange={(e) => patch({ quantity: +e.target.value })}
                      />
                    </label>
                    <label>
                      Kość
                      <select
                        value={
                          active.sides ??
                          (active.key === 'projectionLife'
                            ? '6'
                            : active.key === 'bend'
                              ? '4'
                              : [
                                    'engulf',
                                    'legendary',
                                    'purifyTouch',
                                    'elements',
                                    'radiantHit',
                                    'colossus',
                                    'wrath',
                                    'moonShift',
                                  ].includes(active.key)
                                ? '8'
                                : ['inspire', 'cutWords', 'peerless'].includes(active.key)
                                  ? ''
                                  : '10')
                        }
                        onChange={(e) =>
                          patch({ sides: (e.target.value || undefined) as TraitBlock['sides'] })
                        }
                      >
                        {['inspire', 'cutWords', 'peerless'].includes(active.key) && (
                          <option value="">Wg poziomu</option>
                        )}
                        {[4, 6, 8, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            k{n}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
                {[
                  'copy',
                  'charm',
                  'corona',
                  'ages',
                  'blessing',
                  'cloak',
                  'thought',
                  'delirium',
                  'dragonAura',
                  'feyPresence',
                  'affinity',
                  'sacredWeapon',
                  'turnUnholy',
                  'turnFaithless',
                  'vow',
                  'abjureEnemy',
                  'natureWrath',
                  'nimbus',
                  'elder',
                  'angel',
                  'inspire',
                  'thousand',
                  'beguiling',
                  'pacify',
                ].includes(active.key) && (
                  <label>
                    Czas w rundach
                    <input
                      type="number"
                      min={1}
                      max={6000}
                      value={
                        active.duration ??
                        (
                          {
                            angel: 600,
                            inspire: 100,
                            thousand: 600,
                            affinity: 600,
                            feyPresence: 1,
                            ages: 100,
                            blessing: 600,
                            cloak: 1,
                          } as Record<string, number>
                        )[active.key] ??
                        10
                      }
                      onChange={(e) => patch({ duration: +e.target.value })}
                    />
                  </label>
                )}
                {['pacify', 'woodMagic', 'stench', 'engulf'].includes(active.key) && (
                  <label>
                    ST obrony i uwolnienia
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={
                        active.powerDC ??
                        (['woodMagic', 'pacify'].includes(active.key)
                          ? 14
                          : active.key === 'engulf'
                            ? 15
                            : 10)
                      }
                      onChange={(e) => patch({ powerDC: +e.target.value })}
                    />
                  </label>
                )}
                {active.key === 'projectionSight' && (
                  <label>
                    Promień widzenia w stopach
                    <input
                      type="number"
                      min={5}
                      max={240}
                      placeholder="30 lub widzenie w ciemności"
                      value={active.vision ?? ''}
                      onChange={(e) =>
                        patch({ vision: e.target.value ? +e.target.value : undefined })
                      }
                    />
                  </label>
                )}
                {!!powers.find((p) => p.id === active.key)?.range && (
                  <label>
                    Zasięg w stopach
                    <input
                      type="number"
                      min={1}
                      max={active.key === 'groupJump' ? 5280 : 1000}
                      value={active.value}
                      onChange={(e) => patch({ value: +e.target.value })}
                    />
                  </label>
                )}
              </>
            )}
            {active.effect === 'invocation' && (
              <label>
                Inwokacja
                <select value={active.key} onChange={(e) => patch({ key: e.target.value })}>
                  {blastInvocations.map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
                <small>Wymaga znajomości Eldritch Blast. Nie zużywa wyboru klasowego.</small>
              </label>
            )}
            {active.effect === 'strikeDice' && (
              <>
                <label>
                  Wyzwalacz
                  <select
                    value={active.trigger ?? 'weapon'}
                    onChange={(e) => patch({ trigger: e.target.value as TraitBlock['trigger'] })}
                  >
                    <option value="weapon">Trafienie bronią</option>
                    <option value="spell">Trafienie czarem</option>
                    <option value="both">Oba rodzaje trafienia</option>
                  </select>
                </label>
                <label>
                  Kość
                  <select
                    value={active.sides ?? '6'}
                    onChange={(e) => patch({ sides: e.target.value as TraitBlock['sides'] })}
                  >
                    {[4, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        k{n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Częstotliwość
                  <select
                    value={active.frequency ?? 'own'}
                    onChange={(e) =>
                      patch({ frequency: e.target.value as TraitBlock['frequency'] })
                    }
                  >
                    <option value="own">Raz we własnej turze</option>
                    <option value="every">Każde trafienie</option>
                  </select>
                </label>
              </>
            )}
            {['strikeDice', 'immune', 'resist', 'skill', 'score'].includes(active.effect) && (
              <label>
                Rodzaj
                <select
                  aria-label="Rodzaj efektu"
                  value={active.key}
                  onChange={(e) => patch({ key: e.target.value })}
                >
                  {active.effect === 'score'
                    ? ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((x) => (
                        <option key={x} value={x}>
                          {x.toUpperCase()}
                        </option>
                      ))
                    : active.effect === 'skill'
                      ? Object.entries(skills).map(([v, [n]]) => (
                          <option key={v} value={v}>
                            {n}
                          </option>
                        ))
                      : damageTypes.map((x) => (
                          <option key={x} value={x}>
                            {damageNames[x]}
                          </option>
                        ))}
                </select>
              </label>
            )}
            {active.effect === 'pool' && (
              <>
                <label>
                  Liczba użyć
                  <select
                    value={active.scale}
                    onChange={(e) => patch({ scale: e.target.value as TraitBlock['scale'] })}
                  >
                    <option value="fixed">Stała</option>
                    <option value="level">Poziom</option>
                    <option value="proficiency">Premia z biegłości</option>
                  </select>
                </label>
                <label>
                  Odnowa
                  <select
                    value={active.recharge}
                    onChange={(e) => patch({ recharge: e.target.value as TraitBlock['recharge'] })}
                  >
                    <option value="short">Krótki odpoczynek</option>
                    <option value="long">Długi odpoczynek</option>
                    <option value="dawn">Świt</option>
                    <option value="none">Ręczna</option>
                  </select>
                </label>
                <label>
                  Koszt
                  <select
                    value={active.cost}
                    onChange={(e) => patch({ cost: e.target.value as TraitBlock['cost'] })}
                  >
                    <option value="free">Bez akcji</option>
                    <option value="action">Akcja</option>
                    <option value="bonus">Akcja dodatkowa</option>
                    <option value="reaction">Reakcja</option>
                  </select>
                </label>
                <small>Gra rozlicza koszt i użycia. Efekt z opisu ustala MG.</small>
              </>
            )}
            {![
              'tag',
              'resist',
              'immune',
              'language',
              'skill',
              'invocation',
              'domainPower',
              'magicSave',
            ].includes(active.effect) &&
              active.scale === 'fixed' && (
                <label>
                  {active.effect === 'strikeDice' ? 'Liczba kości' : 'Wartość'}
                  <input
                    type="number"
                    min={1}
                    max={
                      active.effect === 'strikeDice'
                        ? 6
                        : ['vision', 'pool'].includes(active.effect)
                          ? 1000
                          : 30
                    }
                    value={active.value}
                    onChange={(e) => patch({ value: +e.target.value })}
                  />
                </label>
              )}
            <label>
              Notatka
              <input
                maxLength={300}
                value={active.note}
                onChange={(e) => patch({ note: e.target.value })}
              />
            </label>
            <button
              onClick={() => {
                update({ blocks: d.blocks.filter((_, i) => at !== i), layout: undefined });
                pick(-1);
              }}
            >
              Usuń bloczek
            </button>
          </fieldset>
        )}
        <h3>Rozwój · {d.blocks.length}/24</h3>
        {d.blocks
          .map((b, i) => ({ b, i }))
          .sort((x, y) => x.b.level - y.b.level)
          .map(({ b, i }) => (
            <button key={i} onClick={() => pick(i)} aria-pressed={i === at}>
              {b.level} · {b.name !== effects[b.effect] ? b.name + ' · ' : ''}
              {blockSummary(b)}
            </button>
          ))}
        <footer>
          {!parsed.success && <small>Sprawdź pole {parsed.error.issues[0].path.join(' · ')}</small>}
          {d.blocks.some((b) => b.level < min) && (
            <small>Minimalny poziom podklasy to {min}.</small>
          )}
          <button
            className="button primary"
            disabled={busy || !parsed.success || d.blocks.some((b) => b.level < min)}
            onClick={() => parsed.success && save(parsed.data)}
          >
            Dodaj do kompendium
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
