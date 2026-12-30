import { bondLabel } from '../shared/bonds';
import { WardEditor } from './WardControls';
import { wardSchema, wardText } from '../shared/ward';
import { TravelEditor } from './TravelControls';
import { travelSchema, travelSummary } from '../shared/travel';
import { chargeFormula, arsenalSchema, armSummary } from '../shared/strikes';
import { StrikeEditor } from './StrikeControls';
import { DoseEditor } from './DoseControls';
import { mixSchema, describeDose } from '../shared/doses';
import { lightText, lightCosts } from '../shared/item-light';
import { regenerationText, regrowthText } from '../shared/regeneration';
import { languageChoices } from '../shared/development';
import { races } from '../shared/rule-packs';
const senses: Record<string, string> = {
  absorption: 'Absorpcja czarów',
  burst: 'Eksplozja ładunków',
  light: 'Światło',
  regrowth: 'Odrastanie',
  regeneration: 'Regeneracja HP',
  darkvision: 'Widzenie w ciemności',
  language: 'Język',
  dawnAppearance: 'Zmiana wyglądu o świcie',
};
import { ForgeBonus, bonusSummary, bonusTitle } from './ForgeBonus';
import {
  RelicEditor,
  icons,
  relicLabels,
  newRelic,
  describeCurse,
  type RelicKey,
} from './RelicControls';
import { beastForms } from '../shared/beast-forms';
import {
  ShieldCheck,
  RefreshCw,
  ShieldOff,
  Skull,
  ArrowLeftRight,
  Wind,
  ArrowUpRight,
  Feather,
  Sun,
  EyeOff,
  Eye,
  Languages,
  Sunrise,
  Minimize2,
  Maximize2,
  ShieldPlus,
} from 'lucide-react';
import { Choice, BaseIcon, basics, basicItem, armorBases, SymbolIcon } from './ForgeChoices';
import { conditionNames, conditionIds, impactSchema } from '../shared/combat';
import { schoolKey, spellSchools } from '../shared/spell-schools';
import { ForgeBoard, type Tile, type Layout } from './ForgeBoard';
import { ForgeGlyph } from './ForgeGlyph';
import { tiers, featureSchema } from '../shared/character-extras';
import { assembleItem, unpackItem, weaponDice } from '../shared/item-blueprint';
import { poolIndex, routePower } from '../shared/forge-powers';
import { itemCatalog, type CatalogItem } from '../shared/item-catalog';
import { damageKey } from '../shared/progression-schema';
import { readPowers, writePowers, newPower, events, type PowerDraft } from '../shared/forge-powers';
import { layHands, powerList } from '../shared/magic-items';
import { bladeTags, blockTags } from '../shared/item-blocks';
import { parseDiceExpression } from '../shared/dice';
import {
  Link2,
  Search,
  Flame,
  Snowflake,
  ChevronDown,
  Shield,
  Sparkle,
  Footprints,
  Zap,
  Heart,
} from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { Anvil, X, Sparkles, Plus, GripVertical, BookOpen } from 'lucide-react';
import {
  abilities,
  abilityNames,
  weaponSchema,
  type Weapon,
  type DiceSpec,
} from '../shared/characters';
import { inventoryItemSchema, type InventoryItem } from '../shared/character-extras';
import { damageNames, damageTypes } from '../shared/progression-schema';
import { ruleText, tagLabels } from '../shared/item-rules';
import { createId } from './id';
import { ItemRuleBuilder } from './ItemRuleBuilder';
import { SpellSigil } from './SpellTags';
import './weapon-forge.css';

const blades = [
  {
    name: 'Miecz jednoręczny',
    base: 'shortsword',
    tags: ['one-handed', 'light', 'finesse'],
    ability: 'finesse',
  },
  { name: 'Miecz dwuręczny', base: 'greatsword', tags: ['two-handed', 'heavy'], ability: 'str' },
  {
    name: 'Miecz półtoraręczny',
    base: 'longsword',
    tags: ['one-handed', 'versatile'],
    ability: 'str',
  },
  { name: 'Topór dwuręczny', base: 'greataxe', tags: ['two-handed', 'heavy'], ability: 'str' },
  { name: 'Sztylet', base: 'dagger', tags: ['one-handed', 'light', 'finesse'], ability: 'finesse' },
];
for (const { weapon: w } of itemCatalog)
  if (w && !w.magical && !blades.some((b) => b.base === w.baseType))
    blades.push({ name: w.name, base: w.baseType!, ability: w.ability, tags: bladeTags(w) });
const paletteIcons: Record<string, typeof Shield> = {
  ...icons,
  defense: ShieldCheck,
  ward: Shield,
  reservoir: Footprints,
  travel: Footprints,
  arsenal: Zap,
  impact: Skull,
  reflect: ArrowLeftRight,
  event: RefreshCw,
  passive: ShieldPlus,
  storage: BookOpen,
  light: Feather,
  thrown: ArrowUpRight,
  magicResistance: Shield,
  damageVulnerabilities: ShieldOff,
  blessed: Sun,
  flying: Wind,
  enlarged: Maximize2,
  reduced: Minimize2,
  invisible: EyeOff,
  resistance: Shield,
  temp: ShieldPlus,
};
const doses = {
  mix: 'Receptura wieloefektowa',
  healing: 'Leczenie',
  temp: 'Tymczasowe HP',
  resistance: 'Odporność',
  flying: 'Lot',
  enlarged: 'Powiększenie',
  reduced: 'Pomniejszenie',
  blessed: 'Błogosławieństwo',
  invisible: 'Niewidzialność',
};
const dose = (kind: keyof typeof doses) => ({
  kind,
  mix: kind === 'mix' ? mixSchema.parse({ parts: [{ kind: 'healing' }] }) : undefined,
  rounds: kind === 'temp' || kind === 'healing' ? undefined : 10,
  resistance: kind === 'resistance' ? ('fire' as const) : undefined,
});
const defenses: Record<string, string> = {
  damageResistances: 'Odporność',
  saveAdvantageDamageTypes: 'Przewaga na typ obrażeń',
  damageImmunities: 'Niewrażliwość',
  damageVulnerabilities: 'Podatność',
  immuneConditions: 'Ochrona przed stanem',
  advantageConditions: 'Przewaga na stan',
  freeAction: 'Swoboda ruchu',
  mindShielding: 'Osłona umysłu',
  magicResistance: 'Przewaga na magię',
  maximizeObjects: 'Maksimum przeciw przedmiotom',
  criticalProtection: 'Ochrona przed krytykiem',
  magicMissileImmunity: 'Blokowanie Magic Missile',
  stabilizeDying: 'Stabilizacja na początku tury',
  doubleHitDieHealing: 'Podwójne leczenie kością wytrzymałości',
  nonmagicalResistances: 'Odporność niemagiczna',
  magicalResistances: 'Odporność magiczna',
};
const labels: Record<string, string> = {
  ac: 'KP',
  saves: 'Rzuty obronne',
  spellDC: 'DC czarów',
  spellAttack: 'Atak czarem',
  initiative: 'Inicjatywa',
  attack: 'Atak',
  damage: 'Obrażenia',
  checks: 'Testy cech',
  weaponTraining: 'Biegłość',
  'scoreFloor:str': 'Modyfikacja cechy',
  'skillEdge:stealth': 'Test sytuacyjny',
  spellHalfCover: 'Pomiń półosłonę',
  minSpeed: 'Minimalny ruch',
  speed: 'Ruch pieszy',
  jumpMultiplier: 'Mnożnik skoku',
};
const dice = ['4', '6', '8', '10', '12', '20'] as const;
const bounded = (v: string, max: number) => Math.max(1, Math.min(max, Math.floor(+v) || 1));
type Block =
  | RelicKey
  | 'basic'
  | 'defense'
  | 'ward'
  | 'reservoir'
  | 'travel'
  | 'arsenal'
  | 'impact'
  | 'dose'
  | 'trait'
  | 'armor'
  | 'storage'
  | 'sample'
  | 'reflect'
  | 'resist'
  | 'passive'
  | 'attune'
  | 'base'
  | 'die'
  | 'type'
  | 'bonus'
  | 'spell'
  | 'event'
  | 'use';
import { creatureTemplateSchema } from '../shared/creature-template';
export function WeaponForge({
  creatures = [],
  seed,
  load,
  close,
  save,
  busy,
}: {
  creatures?: { id: string; data: unknown }[];
  seed?: CatalogItem;
  load: (value: CatalogItem | true) => void;
  close: () => void;
  save: (item: InventoryItem, weapon?: Weapon) => void;
  busy: boolean;
}) {
  const initial = seed?.item,
    w = seed?.weapon,
    other = !!initial && !w,
    potion = initial?.category === 'potion' || !!initial?.consumable;
  const [level, setLevel] = useState(''),
    [school, setSchool] = useState(''),
    [group, setGroup] = useState('all');
  const [powers, setPowers] = useState(() => readPowers(initial)),
    [focus, setFocus] = useState(0);
  const configPanel = useRef<HTMLElement>(null);
  function showPower(n: number) {
    setFocus(n);
    requestAnimationFrame(() => configPanel.current?.scrollIntoView({ block: 'nearest' }));
  }
  const [custom, setCustom] = useState((initial?.customTags ?? []).join(', '));
  const customTags = [
    ...new Set(
      custom
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/\s+/g, '-'))
        .filter((t) => t && !Object.hasOwn(Object.prototype, t)),
    ),
  ];
  const current = powers[focus] ?? newPower(),
    active = powers.length > 0,
    spell = powerList.find((s) => s.id === current.key);
  const { max, restore, event, slot, attack, dc, mode } = current;
  function patch(update: Partial<PowerDraft>, index = focus) {
    setPowers((prev) => prev.map((p, n) => (n === index ? { ...p, ...update } : p)));
  }
  function add(key = '') {
    if (powers.length >= 32) {
      setHint('Limit 32 zdolności.');
      return;
    }
    if (key && powers.some((p) => p.key === key)) {
      setFocus(powers.findIndex((p) => p.key === key));
      return;
    }
    showPower(powers.length);
    setPowers([...powers, newPower(key)]);
  }
  function remove(index: number) {
    setPowers(routePower(powers, index, 'remove'));
    setFocus(0);
    setLayout((l) =>
      Object.fromEntries(
        Object.entries(l).filter(([id]) => !id.startsWith('power-') && !id.startsWith('pool-')),
      ),
    );
  }
  const [layout, setLayout] = useState<Layout>(initial?.layout ?? {});
  const owner = poolIndex(powers, focus);
  const isolated = !!(potion || initial?.ammo);
  const [id] = useState(createId),
    [name, setName] = useState(initial?.name ?? ''),
    [lore, setLore] = useState(initial?.description ?? ''),
    [base, setBase] = useState(blades.findIndex((b) => b.base === w?.baseType)),
    [parts, setParts] = useState<DiceSpec[]>(
      w
        ? weaponDice(w).map((d) => ({
            ...d,
            type: damageKey(d.type),
          }))
        : [],
    ),
    [selected, select] = useState(0),
    [bonus, setBonus] = useState(w?.attackBonus ?? 0),
    [queries, setQueries] = useState<Record<string, string>>({}),
    [fold, setFold] = useState<Record<string, boolean>>({
      Pancerze: true,
      Amunicja: true,
      Zaklęcia: true,
      Broń: true,
      Zdolności: true,
      Ochrona: true,
      Premie: true,
    }),
    [hint, setHint] = useState(''),
    [draft, setDraft] = useState(() =>
      inventoryItemSchema.parse({
        id,
        name: 'Projekt',
        tier: 'common',
        hitRules: initial?.hitRules,
        location: 'equipment',
        quantity: 1,
        category: 'weapon',
        slot: other ? undefined : 'main-hand',
        ...initial,
        ...(seed?.armor ? { armorProfile: seed.armor } : {}),
      }),
    );
  const blade = blades[base],
    title = name.trim() || blade?.name || initial?.name || 'Nowa broń';
  const magical = !!(
    bonus ||
    !!draft.calling ||
    !!draft.transformation ||
    !!draft.ward ||
    !!draft.travel ||
    !!draft.arsenal ||
    draft.tier === 'magic' ||
    draft.features.length ||
    draft.reflectPercent ||
    active ||
    draft.hitRules?.some((r) => r.enabled) ||
    parts.some((d) => !['piercing', 'bludgeoning', 'slashing'].includes(d.type))
  );
  const template = itemCatalog.find((e) => e.item.id === blade?.base)?.weapon;
  const weapon =
    blade && parts.length
      ? weaponSchema.parse({
          ...template,
          id,
          name: title,
          baseType: blade.base,
          ability: draft.arsenal?.rules.some((r) => r.kind === 'beam') ? 'finesse' : blade.ability,
          proficient: true,
          equipped: false,
          range: template?.range ?? '5 stóp',
          heavy: blade.tags.includes('heavy'),
          magical,
          tags: [],
          attackBonus: bonus,
          damage: { ...parts[0], bonus },
          extraDamage: parts[1],
          additionalDamage: parts.slice(2),
        })
      : undefined;
  if (weapon) weapon.tags = [...new Set([...bladeTags(weapon), ...customTags])];
  const item: InventoryItem = {
    ...draft,
    protection: undefined,
    journey: undefined,
    waterPints: undefined,
    armState: undefined,
    attuneClasses: draft.requiresAttunement ? draft.attuneClasses : undefined,
    inactiveDose: potion ? !draft.consumable : undefined,
    id,
    name: title,
    description: lore,
    layout,
    tags: other
      ? draft.tags?.filter(
          (t) =>
            !initial?.customTags?.includes(t) &&
            !t.startsWith('tier-') &&
            !/^(bond-|cursed$|curse-|form-|calling$|transformation$)/.test(t) &&
            !/^(water-container$|ward-|travel-|strike-|trigger-|against-|returning$|dose-|mix$|absorption$|charge-burst$|scroll$|at-will$|overdraw$|emits-light$|maximize-objects$|natural-20$|sever$|regrowth$|regeneration$|darkvision$|except-|language-|appearance-dawn$|resist-|immune-|vulnerable-|inflict-|save-|enhancement-|critical-protection|magic-resistance)/.test(
              t,
            ) &&
            !(draft.ammo && damageTypes.includes(t as (typeof damageTypes)[number])) &&
            !(
              potion && ['single-use', 'consumable', 'magical', ...Object.keys(doses)].includes(t)
            ) &&
            !t.startsWith('bonus-') &&
            !t.startsWith('when-') &&
            t !== 'reflection' &&
            !t.startsWith('recharge-') &&
            !(t.startsWith('spell-') && powerList.some((s) => 'spell-' + s.id === t)) &&
            !t.startsWith('school-') &&
            !t.startsWith('cost-') &&
            !['active', 'shared-pool', 'on-hit', 'healing', 'temp', 'attunement'].includes(t),
        )
      : [],
    ...writePowers(powers),
  };
  if (!other && !active) item.forge = { slot: false, restore: 1, onKill: false };
  item.tags = item.tags?.filter((t) => t !== 'spellcaster-attunement');
  if (draft.requiresAttunement && draft.tags?.includes('spellcaster-attunement'))
    item.tags = [...(item.tags ?? []), 'spellcaster-attunement'];
  item.customTags = customTags;
  const traitTags = new Map(
    [...languageChoices, 'Common'].map((l) => [
      'language-' + l.toLowerCase().replaceAll(' ', '-'),
      'Język · ' + l,
    ]),
  );
  for (const race of races) traitTags.set('except-' + race.id, 'Poza · ' + race.name);
  const bonusTags = new Map(
    item.bonuses.map((b) => [
      'bonus-' + b.target,
      bonusTitle(b.target) === 'Premia' ? b.label : bonusTitle(b.target),
    ]),
  );
  const tags = (item.tags = [...new Set([...blockTags(item, weapon), ...customTags])]);
  let missing = draft.features.some((f) => f.dawnAppearance && !f.dawnAppearance.trait.trim())
    ? 'Wpisz zmianę wyglądu'
    : !other && !blade
      ? 'Wybierz rodzaj broni'
      : !other && !parts.length
        ? 'Dodaj kość obrażeń'
        : powers.some((p) => !powerList.some((s) => s.id === p.key))
          ? 'Podłącz zdolność'
          : new Set(powers.map((p) => p.key)).size !== powers.length
            ? 'Każda zdolność musi być inna'
            : '';
  for (const power of [item.calling, item.transformation]) {
    const b = power?.bond;
    if (!b) continue;
    if (b.days && power?.recharge !== 'none')
      missing = 'Wybierz odnowę po dniach albo po zdarzeniu.';
    if (b.count + b.dice * Number(b.sides) > 40) missing = 'Maksymalnie 40 przywołań naraz.';
    if (b.count + b.dice === 0) missing = 'Dodaj liczbę istot lub kość.';
    if (b.parallel && ['release', 'focus'].includes(b.control))
      missing = 'Koncentracja wymaga jednego aktywnego przywołania.';
  }
  if (item.ward) {
    const p = item.ward;
    if (
      p.flags.includes('energy') &&
      (!p.max ||
        !p.level ||
        p.restore ||
        p.flags.some((f) => ['rescue', 'sense', 'aura', 'impervious', 'animate'].includes(f)))
    )
      missing = 'Energia wymaga osobnej puli bez odnowy i określonego kręgu.';
    if (p.flags.some((f) => ['aura', 'impervious', 'animate'].includes(f)) && !p.rounds)
      missing = 'Wpisz czas ochrony.';
    if (p.flags.includes('transfer') && !weapon?.attackBonus)
      missing = 'Dodaj umagicznienie broni.';
    if (p.restore && !/^\d+$/.test(p.restore))
      try {
        parseDiceExpression(p.restore);
      } catch {
        missing = 'Sprawdź odnowę ochrony.';
      }
  }
  if (item.travel) {
    const p = item.travel;
    if (
      p.cost === 'passive' &&
      (p.fly ||
        p.minutes ||
        p.rope ||
        p.flags.includes('levitate') ||
        p.flags.includes('walkFlight'))
    )
      missing = 'Wybierz aktywację ruchu (np. bez akcji).';
    if (p.flags.includes('levitate') && !p.fly) missing = 'Wpisz prędkość lewitacji.';
    if (p.slowAt && (!p.slowSpeed || (p.limit && p.slowAt >= p.limit)))
      missing = 'Sprawdź próg i prędkość z obciążeniem.';
    if (p.rope && !p.step) missing = 'Podaj prędkość liny.';
    if (!!p.idleHours !== !!p.recharge || p.minimum > p.minutes)
      missing = 'Sprawdź czas działania i odnowy.';
  }
  if (item.arsenal) {
    const { max, rules, initial, recovery } = item.arsenal;
    if (
      !max &&
      rules.some(
        (r) =>
          r.consumeKill ||
          ['spend', 'armed'].includes(r.trigger) ||
          ['line', 'blast', 'ram'].includes(r.kind),
      )
    )
      missing = 'Ustaw liczbę ładunków broni.';
    if (rules.some((r) => r.kind === 'beam') && !item.features.some((f) => f.light))
      missing = 'Dodaj bloczek światła.';
    try {
      if (initial) chargeFormula(initial);
      if (recovery) chargeFormula(recovery);
    } catch {
      missing = 'Sprawdź kości odnowy i puli broni.';
    }
  }
  if (item.consumable)
    try {
      parseDiceExpression(item.consumable.expression);
      for (const p of item.consumable.mix?.parts ?? []) {
        if (p.kind === 'healing') parseDiceExpression(p.dice);
        if (p.kind === 'poison' && !/^([1-9]|[12]\d|30)d(4|6|8|10|12|20)$/.test(p.dice))
          missing = 'Użyj jednej puli, np. 3d6.';
        if (p.kind === 'coat' && item.consumable.mix?.mode !== 'gear')
          missing = 'Wybierz odbiorcę Broń lub amunicja.';
      }
    } catch {
      missing = 'Sprawdź wzór kości mikstury';
    }
  for (const p of powers)
    if (!p.shared && (p.recovery || p.surge))
      try {
        if (p.recovery) parseDiceExpression(p.recovery);
        if (p.surge) parseDiceExpression(p.surge);
      } catch {
        missing = 'Sprawdź wzór odnowienia.';
      }
  if (customTags.length > 8 || customTags.some((t) => t.length > 60) || tags.length > 80)
    missing = 'Za dużo tagów lub zbyt długa nazwa (do 8 własnych tagów po 60 znaków).';
  if (powers.some((p, n) => p.cost > powers[poolIndex(powers, n)].max))
    missing = 'Koszt użycia przekracza pojemność puli.';
  if (powers.some((p) => p.scroll && (p.cost !== 1 || p.slot || p.upcast)))
    missing = 'Zwój zużywa 1 ładunek, bez slotów i podnoszenia kręgu.';
  if ((draft.attuneClasses?.length ?? 0) > 15 || draft.attuneClasses?.some((v) => v.length > 30))
    missing = 'Podaj do 15 klas po maksymalnie 30 znaków.';
  if (draft.features.some((f) => f.absorption || f.burst) && !powers.length)
    missing = 'Dodaj zdolność z pulą ładunków.';
  if (
    draft.features.some((f) => f.absorption?.overflow === 'burst') &&
    !draft.features.some((f) => f.burst)
  )
    missing = 'Dodaj bloczek eksplozji lub zmień zachowanie nadmiaru.';
  function commit() {
    if (missing || busy) return;
    const built = assembleItem(item, weapon, unpackItem(item, weapon));
    save(inventoryItemSchema.parse(built.item), built.weapon);
  }
  function attach(k: Block, v: string, index = selected) {
    setHint('');
    if (k === 'basic') {
      load(basicItem(v));
      return;
    }
    if (k === 'armor' || k === 'sample') {
      const e = itemCatalog.find((x) => x.item.id === v);
      if (e)
        load(
          k === 'armor'
            ? { ...e, item: { ...e.item, slot: e.item.id === 'shield' ? 'off-hand' : 'body' } }
            : e,
        );
      return;
    }
    if (k === 'base') {
      if (other) {
        const b = blades[+v];
        const chosen = itemCatalog.find((x) => x.weapon?.baseType === b.base && !x.weapon.magical);
        if (chosen) load(chosen);
        return;
      }
      setBase(+v);
      const source = itemCatalog.find((x) => x.item.id === blades[+v].base)?.item;
      if (source) setDraft({ ...draft, weight: source.weight, unitValueGP: source.unitValueGP });
      return;
    }
    if (!blade && !other) {
      setHint('Najpierw dodaj broń do projektu.');
      return;
    }
    if (k === 'calling' || k === 'transformation' || k === 'curse') {
      if (!draft[k]) setDraft({ ...draft, [k]: newRelic(k) });
      else setHint('Ten bloczek już jest na planszy.');
      return;
    }
    if (k === 'dose')
      setDraft({
        ...draft,
        consumable: {
          ...dose(v as keyof typeof doses),
          expression: '2d4+2',
          cost: 'action',
        },
      });
    if (k === 'ward' && !draft.ward) setDraft({ ...draft, ward: wardSchema.parse({}) });
    if (k === 'reservoir' && !draft.reservoir)
      setDraft({ ...draft, reservoir: { capacity: 4, full: true } });
    if (k === 'travel' && !draft.travel) setDraft({ ...draft, travel: travelSchema.parse({}) });
    if (k === 'arsenal' && !draft.arsenal)
      setDraft({ ...draft, arsenal: arsenalSchema.parse({ rules: [{ kind: 'damage' }] }) });
    if (k === 'impact')
      setDraft({
        ...draft,
        impact: { condition: 'poisoned', ability: 'con', dc: 13, rounds: 2, repeat: false },
      });
    if (k === 'trait') setCustom([...new Set([...customTags, v])].join(', '));
    if (k === 'resist' || k === 'defense') {
      if (draft.features.length >= 10) {
        setHint('Limit 10 cech przedmiotu.');
        return;
      }
      const key = k === 'resist' ? 'damageResistances' : v;
      if (
        (key === 'light' || key === 'absorption' || key === 'burst') &&
        draft.features.some((f) => f[key])
      )
        return;
      const name = senses[key] ?? defenses[key];
      const value = [
        'freeAction',
        'mindShielding',
        'magicResistance',
        'maximizeObjects',
        'criticalProtection',
        'magicMissileImmunity',
        'stabilizeDying',
        'doubleHitDieHealing',
      ].includes(key)
        ? true
        : key.endsWith('Conditions')
          ? ['poisoned']
          : ['fire'];
      setDraft({
        ...draft,
        features: [
          ...draft.features,
          featureSchema.parse({
            name,
            id: createId(),
            description: name,
            source: 'item',
            enabled: true,
            [key]:
              key === 'absorption'
                ? { rate: 1, overflow: 'cap' }
                : key === 'burst'
                  ? { radius: 30, dc: 17, escape: 50, multiplier: 2, type: 'force' }
                  : key === 'light'
                    ? { bright: 10, dim: 10, cost: 'free' }
                    : key === 'regrowth'
                      ? { unit: 'days', bonus: 1, sides: 6 }
                      : key === 'regeneration'
                        ? { minutes: 10, amount: 1, sides: 6 }
                        : key === 'darkvision'
                          ? { feet: 60, mode: 'minimum' }
                          : key === 'language'
                            ? 'Dwarvish'
                            : key === 'dawnAppearance'
                              ? { chance: 50, trait: 'Broda' }
                              : value,
          }),
        ],
      });
    }
    if (k === 'storage')
      setDraft({ ...draft, spellStoring: draft.spellStoring ?? { capacity: 5, spells: [] } });
    if (k === 'reflect') setDraft({ ...draft, reflectPercent: 25 });
    if (k === 'passive' && draft.bonuses.length < 15)
      setDraft({
        ...draft,
        bonuses: [
          ...draft.bonuses,
          {
            id: createId(),
            label: labels[v] ?? v,
            target: v,
            value:
              v === 'scoreFloor:str' ? 19 : v === 'minSpeed' ? 30 : v === 'jumpMultiplier' ? 2 : 1,
            requiresTags: v === 'weaponTraining' ? ['weapon'] : undefined,
            enabled: true,
            note: '',
          },
        ],
      });
    if (k === 'attune') setDraft({ ...draft, requiresAttunement: true });
    if (k === 'die') {
      select(parts.length);
      setParts([
        ...parts,
        {
          count: 1,
          sides: v as DiceSpec['sides'],
          bonus: 0,
          type: template ? damageKey(template.damage.type) : 'slashing',
        },
      ]);
    }
    if (k === 'type') {
      if (!parts[index]) {
        setHint('Dodaj kość, a potem przypisz jej typ obrażeń.');
        return;
      }
      select(index);
      setParts(parts.map((p, i) => (i === index ? { ...p, type: v } : p)));
    }
    if (k === 'bonus') setBonus(+v);
    if (k === 'use') add();
    if (k === 'spell') {
      if (!active || current.key) add(v);
      else patch({ key: v });
    }
    if (k === 'event') {
      const event = v as PowerDraft['event'];
      if (!active) setPowers([{ ...newPower(), event }]);
      else patch({ event, recovery: '' }, owner);
    }
  }
  const [drag, setDrag] = useState<{ k: Block; v: string } | null>(null);
  function block(k: Block, v: string, label: string) {
    const PaletteIcon = paletteIcons[v] ?? paletteIcons[k];
    return (
      <button
        key={k + v}
        aria-label={label}
        type="button"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', label);
          setDrag({ k, v });
        }}
        onDragEnd={() => setDrag(null)}
        onClick={() => attach(k, v)}
      >
        {k === 'basic' || k === 'armor' ? (
          <BaseIcon id={v} />
        ) : k === 'type' ? (
          <SymbolIcon value={v} />
        ) : k === 'spell' ? (
          <SpellSigil spell={powerList.find((s) => s.id === v)!} />
        ) : k === 'die' ? (
          <SymbolIcon value={v} />
        ) : k === 'base' ? (
          <ForgeGlyph id={blades[+v].base} />
        ) : k === 'sample' ? (
          <ForgeGlyph id={v} />
        ) : k === 'resist' ? (
          <Shield size={17} />
        ) : k === 'defense' && v === 'regrowth' ? (
          <RefreshCw size={18} />
        ) : k === 'defense' && v === 'regeneration' ? (
          <Heart size={18} />
        ) : k === 'defense' && v === 'darkvision' ? (
          <Eye size={18} />
        ) : k === 'defense' && v === 'language' ? (
          <Languages size={18} />
        ) : k === 'defense' && v === 'dawnAppearance' ? (
          <Sunrise size={18} />
        ) : PaletteIcon ? (
          <PaletteIcon size={18} />
        ) : k === 'attune' ? (
          <Link2 size={16} />
        ) : v === 'fire' ? (
          <Flame color="#ec985d" size={16} />
        ) : v === 'cold' ? (
          <Snowflake size={16} />
        ) : v === 'lightning' ? (
          <Zap size={16} />
        ) : v === 'healing' ? (
          <Heart size={16} />
        ) : k === 'bonus' ? (
          <Sparkles size={16} />
        ) : k === 'use' ? (
          <Sparkle size={16} />
        ) : (
          <GripVertical size={14} />
        )}
        <span>{label}</span>
      </button>
    );
  }
  function category(name: string, list: [Block, string, string][]) {
    const query = queries[name] ?? '',
      simple = (t: string) =>
        t
          .toLowerCase()
          .replace(/ł/g, 'l')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/(\d)k(\d)/g, '$1d$2');
    const matches = list
      .filter(([k, v]) => {
        if (k === 'base' && group !== 'all') {
          const b = blades[+v],
            t = itemCatalog.find((x) => x.weapon?.baseType === b.base)?.weapon;
          return t && bladeTags(t).includes(group);
        }
        if (name === 'Zaklęcia') {
          const spell = powerList.find((s) => s.id === v)!;
          return (
            (!school || schoolKey(spell.school) === school) &&
            (!level || String(spell.level) === level)
          );
        }
        return true;
      })
      .filter(([, v, label]) => simple(label + ' ' + v).includes(simple(query)));
    return (
      <section className="wf-group">
        <div>
          <button
            aria-expanded={!fold[name]}
            onClick={() => setFold({ ...fold, [name]: !fold[name] })}
          >
            <ChevronDown size={16} />
            {name}
          </button>
          <div className="wf-filter">
            <Search size={13} />
            <input
              aria-label={'Szukaj · ' + name}
              placeholder="Szukaj"
              value={query}
              onChange={(e) => {
                setQueries({ ...queries, [name]: e.target.value });
                setFold({ ...fold, [name]: false });
              }}
            />
          </div>
        </div>
        {!fold[name] && name === 'Zaklęcia' && (
          <div className="fc-filters">
            <select
              aria-label="Krąg w kuźni"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="">Kręgi</option>
              {[...new Set(powerList.map((s) => s.level))].sort().map((l) => (
                <option key={l} value={l}>
                  {l ? 'Krąg ' + l : 'Sztuczki'}
                </option>
              ))}
            </select>
            <select
              aria-label="Szkoła w kuźni"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
            >
              <option value="">Szkoły magii</option>
              {spellSchools.map(([key, , pl]) => (
                <option key={key} value={key}>
                  {pl}
                </option>
              ))}
            </select>
          </div>
        )}
        {!fold[name] && name === 'Broń' && (
          <div className="fc-seg">
            {Object.entries({
              all: 'Wszystkie',
              melee: 'Wręcz',
              ranged: 'Dystans',
              thrown: 'Rzucane',
              light: 'Lekkie',
            }).map(([v, n]) => (
              <button key={v} aria-pressed={group === v} onClick={() => setGroup(v)}>
                {n}
              </button>
            ))}
          </div>
        )}
        {!fold[name] && (
          <div className="wf-palette">
            {matches.map(([k, v, label]) => block(k, v, label))}
            {!matches.length && <small>Brak wyników</small>}
          </div>
        )}
      </section>
    );
  }
  function drop(index?: number, powerIndex?: number) {
    return {
      onDragOver: (e: DragEvent) => {
        if (drag) e.preventDefault();
      },
      onDrop: (e: DragEvent) => {
        if (!drag) return;
        e.preventDefault();
        e.stopPropagation();
        if (powerIndex !== undefined && drag.k === 'event') {
          setFocus(powerIndex);
          patch(
            { event: drag.v as PowerDraft['event'], recovery: '' },
            poolIndex(powers, powerIndex),
          );
        } else if (powerIndex !== undefined && drag.k === 'spell') {
          setFocus(powerIndex);
          patch(
            { key: drag.v, castLevel: undefined, rounds: undefined, areaFeet: undefined },
            powerIndex,
          );
        } else attach(drag.k, drag.v, index);
        setDrag(null);
      },
    };
  }
  const summary = parts.map((p) => p.count + 'd' + p.sides + ' ' + damageNames[p.type]).join(' + ');
  const tiles: Tile[] = [],
    edges: [string, string][] = [];
  function place(tile: Tile, parent = 'root') {
    tiles.push(tile);
    if (parent) edges.push([parent, tile.id]);
  }
  function connect(a: string, b: string) {
    const [key, ix] = a.split('-'),
      [, jx] = b.split('-');
    const i = +ix,
      j = +jx;
    if (key === 'power' || key === 'pool') {
      const from = key === 'power' ? i : j,
        to = key === 'power' ? j : i;
      const next = routePower(powers, from, to);
      const idx = poolIndex(next, from);
      if (idx !== to) {
        const target = tiles.find((t) => t.id === 'pool-' + to)!;
        setLayout({
          ...layout,
          ['pool-' + idx]: layout['pool-' + to] ?? { x: target.x, y: target.y },
        });
      }
      setPowers(next);
      showPower(from);
    } else if (i !== j) {
      const updated = parts.map((d, n) =>
        n === i ? { ...d, type: parts[j].type } : n === j ? { ...d, type: parts[i].type } : d,
      );
      const prev = (n: number) => {
        const t = tiles.find((t) => t.id === 'type-' + n)!;
        return layout[t.id] ?? { x: t.x, y: t.y };
      };
      setLayout({ ...layout, ['type-' + i]: prev(j), ['type-' + j]: prev(i) });
      setParts(updated);
    }
  }
  place(
    {
      id: 'root',
      title: 'Przedmiot',
      x: 232,
      y: 20,
      w: 220,
      h: 96,
      body: (
        <div className="wf-root">
          {initial?.id.startsWith('base-') ? (
            <BaseIcon id={initial.id.slice(5)} />
          ) : (
            <ForgeGlyph id={blade?.base ?? initial?.category ?? 'weapon'} size={30} />
          )}
          <strong>{blade?.name ?? initial?.name ?? 'Przeciągnij tu bazę'}</strong>
        </div>
      ),
    },
    '',
  );
  if ((blade || other) && !isolated)
    place({
      id: 'attune',
      title: 'Dostrojenie',
      x: 16,
      y: 26,
      body: (
        <button
          aria-label="Dostrojenie"
          aria-pressed={draft.requiresAttunement}
          onClick={() =>
            setDraft({ ...draft, requiresAttunement: !draft.requiresAttunement, attuned: false })
          }
        >
          <Link2 size={16} />
          {draft.requiresAttunement ? 'Wymagane' : 'Brak'}
        </button>
      ),
    });
  const armorBonus = draft.bonuses.find((b) => b.id === 'armor-enchantment');
  if (draft.armorProfile || draft.bonuses.some((b) => b.id === 'shield'))
    place({
      id: 'enhance-ac',
      title: 'Umagicznienie · KP',
      x: 488,
      y: 26,
      body: (
        <div className="fc-seg">
          {[0, 1, 2, 3].map((n) => (
            <button
              key={n}
              aria-pressed={(armorBonus?.value ?? 0) === n}
              onClick={() =>
                setDraft({
                  ...draft,
                  bonuses: [
                    ...draft.bonuses.filter((b) => b !== armorBonus),
                    ...(n
                      ? [
                          {
                            id: 'armor-enchantment',
                            label: 'Umagicznienie KP',
                            target: 'ac',
                            value: n,
                            enabled: true,
                            note: '',
                          },
                        ]
                      : []),
                  ],
                })
              }
            >
              {n ? '+' + n : '–'}
            </button>
          ))}
        </div>
      ),
    });
  if (blade)
    place({
      id: 'bonus',
      title: 'Umagicznienie',
      x: 488,
      y: 26,
      body: (
        <div className="fc-seg" aria-label="Umagicznienie">
          {[0, 1, 2, 3, 4].map((n) => (
            <button key={n} aria-pressed={bonus === n} onClick={() => setBonus(n)}>
              {n ? '+' + n : '–'}
            </button>
          ))}
        </div>
      ),
    });
  let y = 152;
  if (blade) {
    parts.forEach((p, i) => {
      const x = [32, 440][i % 2],
        row = y + Math.floor(i / 2) * 194;
      place({
        id: 'die-' + i,
        port: 'die',
        title: 'Kość ' + (i + 1),
        x,
        y: row,
        w: 212,
        active: selected === i,
        onSelect: () => select(i),
        body: (
          <div className="wf-node fb-die" {...drop(i)}>
            <Choice
              die
              label={'Kość grupy ' + (i + 1)}
              value={p.sides}
              change={(sides) =>
                setParts(
                  parts.map((d, n) => (n === i ? { ...d, sides: sides as DiceSpec['sides'] } : d)),
                )
              }
            />
            <input
              aria-label={'Liczba kości ' + (i + 1)}
              type="number"
              min={1}
              max={10}
              value={p.count}
              onChange={(e) =>
                setParts(
                  parts.map((d, j) => (j === i ? { ...d, count: bounded(e.target.value, 10) } : d)),
                )
              }
            />
            <button
              aria-label="Usuń grupę"
              onClick={(e) => {
                e.stopPropagation();
                select(0);
                setParts(parts.filter((_, j) => j !== i));
              }}
            >
              <X size={14} />
            </button>
          </div>
        ),
      });
      place(
        {
          id: 'type-' + i,
          port: 'type',
          title: 'Obrażenia ' + (i + 1),
          x: x + 16,
          y: row + 98,
          onSelect: () => select(i),
          h: 70,
          body: (
            <div {...drop(i)}>
              <Choice
                label={'Typ obrażeń ' + (i + 1)}
                value={p.type}
                change={(v) => attach('type', v, i)}
              />
            </div>
          ),
        },
        'die-' + i,
      );
    });
    if (!parts.length)
      place({
        id: 'empty',
        title: 'Obrażenia',
        x: 244,
        y,
        w: 196,
        body: (
          <button onClick={() => attach('die', '4')}>
            <Plus size={14} />
            Dodaj kość
          </button>
        ),
      });
    y += parts.length ? Math.ceil(parts.length / 2) * 194 : 106;
  }
  if (potion && !draft.consumable)
    place({
      id: 'empty-dose',
      x: 230,
      y,
      title: 'Użycie',
      w: 220,
      body: <button onClick={() => attach('dose', 'healing')}>+ Dodaj efekt mikstury</button>,
    });
  if (draft.consumable)
    place({
      id: 'dose',
      title: 'Jedna sztuka na użycie',
      x: 114,
      y,
      w: 456,
      h: draft.consumable.mix ? 650 : 244,
      body: (() => {
        if (!draft.consumable) return null;
        return (
          <div className="fb-dose">
            <label>
              Efekt
              <select
                aria-label="Efekt mikstury"
                value={draft.consumable.kind}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    consumable: {
                      ...draft.consumable!,
                      ...dose(e.target.value as keyof typeof doses),
                    },
                  })
                }
              >
                {Object.entries(doses).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            {draft.consumable.mix ? (
              <DoseEditor
                mix={draft.consumable.mix}
                update={(mix) => setDraft({ ...draft, consumable: { ...draft.consumable!, mix } })}
              />
            ) : draft.consumable.rounds ? (
              <label>
                Rundy
                <input
                  type="number"
                  value={draft.consumable.rounds}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      consumable: { ...draft.consumable!, rounds: bounded(e.target.value, 6000) },
                    })
                  }
                />
              </label>
            ) : (
              <label>
                Kości
                <input
                  aria-label="Kości mikstury"

                  value={draft.consumable.expression}
                  maxLength={100}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      consumable: { ...draft.consumable!, expression: e.target.value },
                    })
                  }
                />
              </label>
            )}
            {draft.consumable.kind === 'resistance' && (
              <Choice
                label="Odporność mikstury"
                value={draft.consumable.resistance ?? 'fire'}
                change={(v) =>
                  setDraft({
                    ...draft,
                    consumable: {
                      ...draft.consumable!,
                      resistance: v as (typeof damageTypes)[number],
                    },
                  })
                }
              />
            )}
            <label>
              Koszt użycia
              <select
                aria-label="Koszt mikstury"
                value={draft.consumable.cost}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    consumable: {
                      ...draft.consumable!,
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
            <label>
              Sztuki
              <input
                type="number"
                min={1}
                max={100}
                value={draft.quantity}
                onChange={(e) => setDraft({ ...draft, quantity: bounded(e.target.value, 100) })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!draft.quickAccess}
                onChange={(e) => setDraft({ ...draft, quickAccess: e.target.checked })}
              />{' '}
              Szybka akcja
            </label>
          </div>
        );
      })(),
    });
  if (draft.consumable) {
    y += draft.consumable.mix ? 672 : 266;
    place({
      id: 'remove-dose',
      title: 'Użycie',
      x: 230,
      y,
      w: 220,
      body: (
        <button onClick={() => setDraft({ ...draft, consumable: undefined, quickAccess: false })}>
          Usuń efekt
        </button>
      ),
    });
    y += 102;
  }
  if (draft.ammo)
    place({
      id: 'ammo',
      title: 'Amunicja · zużycie przy ataku',
      x: 110,
      y,
      w: 464,
      h: draft.ammo.extraDamage ? 270 : 214,
      body: (
        <div className="fb-dose">
          <label>
            Sztuki
            <input
              type="number"
              value={draft.quantity}
              onChange={(e) => setDraft({ ...draft, quantity: bounded(e.target.value, 100000) })}
            />
          </label>
          <label>
            Premia do ataku i obrażeń
            <div className="fc-seg">
              {[0, 1, 2, 3].map((n) => (
                <button
                  key={n}
                  aria-pressed={draft.ammo!.attackBonus === n}
                  onClick={() =>
                    setDraft({ ...draft, ammo: { ...draft.ammo!, attackBonus: n, magical: n > 0 } })
                  }
                >
                  {n ? '+' + n : 'Brak'}
                </button>
              ))}
            </div>
          </label>
          <label>
            Typ pocisku
            <select
              aria-label="Typ pocisku"
              value={draft.ammo.damageType ?? ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  ammo: {
                    ...draft.ammo!,
                    damageType: (e.target.value as (typeof damageTypes)[number]) || undefined,
                  },
                })
              }
            >
              <option value="">Jak broń</option>
              {damageTypes.map((t) => (
                <option key={t} value={t}>
                  {damageNames[t]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              disabled={draft.ammo.attackBonus > 0}
              checked={draft.ammo.magical}
              onChange={(e) =>
                setDraft({ ...draft, ammo: { ...draft.ammo!, magical: e.target.checked } })
              }
            />{' '}
            Magiczna
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!draft.ammo.extraDamage}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  ammo: {
                    ...draft.ammo!,
                    extraDamage: e.target.checked
                      ? { count: 1, sides: '6', bonus: 0, type: 'fire' }
                      : undefined,
                  },
                })
              }
            />{' '}
            Extra obrażenia
          </label>
          {draft.ammo.extraDamage && (
            <>
              <select
                aria-label="Kość amunicji"
                value={draft.ammo.extraDamage.sides}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ammo: {
                      ...draft.ammo!,
                      extraDamage: {
                        ...draft.ammo!.extraDamage!,
                        sides: e.target.value as DiceSpec['sides'],
                      },
                    },
                  })
                }
              >
                {dice.map((d) => (
                  <option key={d} value={d}>
                    1d{d}
                  </option>
                ))}
              </select>
              <select
                aria-label="Obrażenia amunicji"
                value={damageKey(draft.ammo.extraDamage.type)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ammo: {
                      ...draft.ammo!,
                      extraDamage: { ...draft.ammo!.extraDamage!, type: e.target.value },
                    },
                  })
                }
              >
                {damageTypes.map((d) => (
                  <option key={d} value={d}>
                    {damageNames[d]}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      ),
    });
  if (draft.ammo) y += draft.ammo.extraDamage ? 292 : 236;
  const impact = draft.impact;
  if (impact) {
    const update = (change: Partial<typeof impact>) =>
      setDraft({ ...draft, impact: { ...impact, ...change } });
    place({
      id: 'impact',
      x: 110,
      y,
      w: 464,
      h: 260,
      title: 'Stan po trafieniu',
      body: (
        <div className="fb-dose">
          <label>
            Stan
            <select
              value={impact.condition}
              onChange={(e) => update({ condition: e.target.value as typeof impact.condition })}
            >
              {impactSchema.shape.condition.options.map((k) => (
                <option key={k} value={k}>
                  {conditionNames[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rzut obronny
            <select
              value={impact.ability}
              onChange={(e) => update({ ability: e.target.value as typeof impact.ability })}
            >
              <option value="none">Bez rzutu</option>
              {abilities.map((k) => (
                <option key={k} value={k}>
                  {abilityNames[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            DC
            <input
              disabled={impact.ability === 'none'}
              type="number"
              value={impact.dc}
              onChange={(e) => update({ dc: bounded(e.target.value, 40) })}
            />
          </label>
          <label>
            Rundy
            <input
              type="number"
              value={impact.rounds}
              onChange={(e) => update({ rounds: bounded(e.target.value, 600) })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              disabled={impact.ability === 'none'}
              checked={impact.repeat}
              onChange={(e) => update({ repeat: e.target.checked })}
            />
            Ponów na koniec tury
          </label>
          <button onClick={() => setDraft({ ...draft, impact: undefined })}>Usuń stan</button>
          {impact.condition === 'burning' && <small>1d4 ognia na początku tury</small>}
        </div>
      ),
    });
    y += 280;
  }
  if (draft.ward) {
    place({
      id: 'ward',
      title: 'Ochrona i reakcje',
      x: 84,
      y,
      w: 506,
      h: 604,
      body: (
        <WardEditor
          p={draft.ward}
          change={(ward) => setDraft({ ...draft, ward, protection: undefined })}
        />
      ),
    });
    y += 628;
  }
  if (draft.reservoir) {
    const r = draft.reservoir;
    place({
      id: 'reservoir',
      title: 'Zbiornik wody',
      x: 84,
      y,
      w: 390,
      h: 212,
      body: (
        <div>
          <label>
            Pojemność w pintach
            <input
              type="number"
              min={1}
              max={800}
              value={r.capacity}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  reservoir: {
                    ...r,
                    capacity: Math.max(1, Math.min(800, Math.trunc(+e.target.value))),
                  },
                })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={r.full}
              onChange={(e) => setDraft({ ...draft, reservoir: { ...r, full: e.target.checked } })}
            />
            Pełny na start
          </label>
          <small>8 pt = 1 galon. Podaj masę pustego pojemnika.</small>
          <button
            type="button"
            onClick={() => setDraft({ ...draft, reservoir: undefined, waterPints: undefined })}
          >
            Usuń zbiornik
          </button>
        </div>
      ),
    });
    y += 236;
  }
  if (draft.travel) {
    place({
      id: 'travel',
      title: 'Ruch i otoczenie',
      x: 84,
      y,
      w: 506,
      h: 580,
      body: (
        <TravelEditor
          p={draft.travel}
          change={(travel) => setDraft({ ...draft, travel, journey: undefined })}
        />
      ),
    });
    y += 604;
  }
  if (draft.arsenal) {
    place({
      id: 'arsenal',
      title: 'Reguły broni',
      x: 84,
      y,
      w: 506,
      h: 624,
      body: (
        <StrikeEditor
          a={draft.arsenal}
          change={(arsenal) => setDraft({ ...draft, arsenal, armState: undefined })}
        />
      ),
    });
    y += 648;
  }
  let cells = 0;
  const cellH = draft.features.some((f) => f.light) ? 203 : 142;
  function effect(id: string, title: string, body: Tile['body']) {
    const n = cells++;
    place({
      id,
      title,
      body,
      x: n % 2 ? 354 : 24,
      y: y + Math.floor(n / 2) * cellH,
      w: 300,
      h: id.startsWith('feature-') ? cellH - 16 : 84,
    });
  }
  if (draft.reflectPercent)
    effect(
      'reflect',
      'Odbicie trafienia · moc',
      <div className="fb-row">
        <input
          aria-label="Procent odbicia"
          type="number"
          value={draft.reflectPercent}
          onChange={(e) => setDraft({ ...draft, reflectPercent: bounded(e.target.value, 100) })}
        />
        %
        <button
          aria-label="Usuń odbicie"
          onClick={() => setDraft({ ...draft, reflectPercent: undefined })}
        >
          <X size={14} />
        </button>
      </div>,
    );
  draft.bonuses.forEach((b, n) => {
    if (b === armorBonus) return;
    place({
      id: 'effect-' + n,
      title: bonusTitle(b.target) + ' · ' + (n + 1),
      x: 112,
      y: y + Math.ceil(cells / 2) * cellH,
      w: 460,
      h: ['Test sytuacyjny', 'Modyfikacja cechy'].includes(bonusTitle(b.target)) ? 200 : 158,
      body: (
        <ForgeBonus
          b={b}
          change={(next) =>
            setDraft({ ...draft, bonuses: draft.bonuses.map((v, j) => (j === n ? next : v)) })
          }
          remove={() => setDraft({ ...draft, bonuses: draft.bonuses.filter((_, j) => j !== n) })}
        />
      ),
    });
    y += ['Test sytuacyjny', 'Modyfikacja cechy'].includes(bonusTitle(b.target)) ? 220 : 178;
  });
  if (cells % 2) cells++;
  draft.features.forEach((f, n) => {
    const key = Object.keys(defenses).find((k) => {
      const val = f[k as keyof typeof f];
      return Array.isArray(val) ? val.length : val === true;
    });
    const update = (patch: Partial<typeof f>) =>
      setDraft({
        ...draft,
        features: draft.features.map((feat, j) => (j === n ? { ...feat, ...patch } : feat)),
      });
    const val = f[key as keyof typeof f];
    const set = (v: string) =>
      setDraft({
        ...draft,
        features: draft.features.map((feat, j) =>
          j === n
            ? {
                ...feat,
                [key!]: [v],
                name:
                  defenses[key!] +
                  ' · ' +
                  (damageNames[v] ?? conditionNames[v as keyof typeof conditionNames]),
              }
            : feat,
        ),
      });
    effect(
      'feature-' + n,
      key ? defenses[key] : f.name,
      <div className="forge-trait">
        <div className="fb-row">
          {f.absorption ? (
            <div className="wf-grid">
              <label>
                Ład. / krąg
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={f.absorption.rate}
                  onChange={(e) =>
                    update({ absorption: { ...f.absorption!, rate: bounded(e.target.value, 10) } })
                  }
                />
              </label>
              <label>
                Nadmiar
                <select
                  value={f.absorption.overflow}
                  onChange={(e) =>
                    update({
                      absorption: {
                        ...f.absorption!,
                        overflow: e.target.value as 'cap' | 'reject' | 'burst',
                      },
                    })
                  }
                >
                  <option value="cap">Odrzuć nadmiar</option>
                  <option value="reject">Blokuj</option>
                  <option value="burst">Eksplozja</option>
                </select>
              </label>
            </div>
          ) : f.burst ? (
            <div className="burst-options">
              {(['radius', 'dc', 'escape', 'multiplier'] as const).map((k, i) => (
                <label key={k}>
                  {['Stopy', 'ST ZR', 'Plan %', 'Skala'][i]}
                  <input
                    type="number"
                    min={[3, 1, 0, 1][i]}
                    max={[300, 40, 100, 20][i]}
                    value={f.burst![k]}
                    onChange={(e) =>
                      update({
                        burst: {
                          ...f.burst!,
                          [k]: Math.min(
                            [300, 40, 100, 20][i],
                            Math.max([3, 1, 0, 1][i], Math.trunc(+e.target.value)),
                          ),
                        },
                      })
                    }
                  />
                </label>
              ))}
              <select
                aria-label="Typ eksplozji"
                value={f.burst.type}
                onChange={(e) =>
                  update({
                    burst: { ...f.burst!, type: e.target.value as (typeof damageTypes)[number] },
                  })
                }
              >
                {damageTypes.map((t) => (
                  <option key={t} value={t}>
                    {damageNames[t]}
                  </option>
                ))}
              </select>
            </div>
          ) : f.light ? (
            <div className="light-inputs">
              {(['bright', 'dim'] as const).map((k) => (
                <label key={k}>
                  {k === 'bright' ? 'Jasno' : 'Półmrok +'}
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    aria-label={
                      k === 'bright' ? 'Jasne światło (stopy)' : 'Dodatkowy półmrok (stopy)'
                    }
                    value={f.light![k]}
                    onChange={(e) =>
                      update({
                        light: {
                          ...f.light!,
                          [k]: Math.min(
                            1000,
                            Math.max(
                              f.light![k === 'bright' ? 'dim' : 'bright'] ? 0 : 1,
                              Math.trunc(+e.target.value),
                            ),
                          ),
                        },
                      })
                    }
                  />
                </label>
              ))}
              <label>
                Włączanie
                <select
                  aria-label="Włączanie światła"
                  value={f.light.cost}
                  onChange={(e) =>
                    update({
                      light: { ...f.light!, cost: e.target.value as keyof typeof lightCosts },
                    })
                  }
                >
                  {Object.entries(lightCosts).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Minuty
                <input
                  type="number"
                  aria-label="Czas świecenia (0 bez limitu)"
                  min={0}
                  max={1440}
                  value={f.light.minutes ?? 0}
                  onChange={(e) =>
                    update({ light: { ...f.light!, minutes: bounded(e.target.value, 1440) } })
                  }
                />
              </label>
              <label style={{ gridColumn: 'span 2' }}>
                Aura przewagi
                <select
                  aria-label="Aura przewagi w świetle"
                  value={f.light.alignment ?? ''}
                  onChange={(e) =>
                    update({
                      light: { ...f.light!, alignment: (e.target.value as 'good') || undefined },
                    })
                  }
                >
                  <option value="">Brak</option>
                  <option value="all">Wszyscy</option>
                  <option value="good">Dobro</option>
                  <option value="neutral">Neutralność</option>
                  <option value="evil">Zło</option>
                </select>
              </label>
            </div>
          ) : f.regrowth ? (
            <div className="regrowth-inputs">
              <select
                aria-label="Kość odrastania"
                value={f.regrowth.sides}
                onChange={(e) =>
                  update({
                    regrowth: {
                      ...f.regrowth!,
                      bonus: Math.max(+e.target.value ? 0 : 1, f.regrowth!.bonus),
                      sides: Number(e.target.value) as NonNullable<typeof f.regrowth>['sides'],
                    },
                  })
                }
              >
                {[0, 4, 6, 8, 10, 12, 20].map((v) => (
                  <option key={v} value={v}>
                    {v ? '1d' + v : 'Stałe'}
                  </option>
                ))}
              </select>
              <span>+</span>
              <input
                aria-label="Stały czas odrastania"
                type="number"
                min={f.regrowth.sides ? 0 : 1}
                max={1000}
                value={f.regrowth.bonus}
                onChange={(e) =>
                  update({
                    regrowth: {
                      ...f.regrowth!,
                      bonus: Math.max(
                        f.regrowth!.sides ? 0 : 1,
                        Math.min(1000, Math.floor(+e.target.value)),
                      ),
                    },
                  })
                }
              />
              <select
                aria-label="Jednostka odrastania"
                value={f.regrowth.unit}
                onChange={(e) =>
                  update({
                    regrowth: {
                      ...f.regrowth!,
                      unit: e.target.value as 'minutes' | 'hours' | 'days',
                    },
                  })
                }
              >
                <option value="minutes">minuty</option>
                <option value="hours">godziny</option>
                <option value="days">dni</option>
              </select>
            </div>
          ) : f.regeneration ? (
            <div className="regen-inputs">
              <input
                aria-label="Wartość regeneracji"
                type="number"
                min={1}
                max={100}
                value={f.regeneration.amount}
                onChange={(e) =>
                  update({
                    regeneration: { ...f.regeneration!, amount: bounded(e.target.value, 100) },
                  })
                }
              />
              <select
                aria-label="Kość regeneracji"
                value={f.regeneration.sides}
                onChange={(e) =>
                  update({
                    regeneration: {
                      ...f.regeneration!,
                      sides: Number(e.target.value) as NonNullable<typeof f.regeneration>['sides'],
                    },
                  })
                }
              >
                {[0, 4, 6, 8, 10, 12, 20].map((v) => (
                  <option key={v} value={v}>
                    {v ? 'd' + v : 'HP'}
                  </option>
                ))}
              </select>
              <span>co</span>
              <input
                aria-label="Odstęp w minutach"
                type="number"
                min={1}
                max={1440}
                value={f.regeneration.minutes}
                onChange={(e) =>
                  update({
                    regeneration: { ...f.regeneration!, minutes: bounded(e.target.value, 1440) },
                  })
                }
              />
              <span>min</span>
            </div>
          ) : f.darkvision ? (
            <>
              <select
                aria-label="Tryb widzenia"
                value={f.darkvision.mode}
                onChange={(e) =>
                  update({
                    darkvision: { ...f.darkvision!, mode: e.target.value as 'add' | 'minimum' },
                  })
                }
              >
                <option value="minimum">Minimum</option>
                <option value="add">Dodaj</option>
              </select>
              <input
                aria-label="Zasięg w stopach"
                type="number"
                min={1}
                max={1000}
                value={f.darkvision.feet}
                onChange={(e) =>
                  update({ darkvision: { ...f.darkvision!, feet: bounded(e.target.value, 1000) } })
                }
              />
              <small>stóp</small>
            </>
          ) : f.language ? (
            <select
              aria-label="Język przedmiotu"
              value={f.language}
              onChange={(e) => update({ language: e.target.value })}
            >
              {['Common', ...languageChoices].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          ) : f.dawnAppearance ? (
            <>
              <input
                aria-label="Zmiana wyglądu"
                maxLength={50}
                value={f.dawnAppearance.trait}
                onChange={(e) =>
                  update({ dawnAppearance: { ...f.dawnAppearance!, trait: e.target.value } })
                }
              />
              <input
                aria-label="Szansa o świcie"
                type="number"
                min={1}
                max={100}
                value={f.dawnAppearance.chance}
                onChange={(e) =>
                  update({
                    dawnAppearance: { ...f.dawnAppearance!, chance: bounded(e.target.value, 100) },
                  })
                }
              />
              <small>%</small>
            </>
          ) : key && Array.isArray(val) && val.length === 1 ? (
            key.endsWith('Conditions') ? (
              <select
                aria-label={defenses[key]}
                value={val[0]}
                onChange={(e) => set(e.target.value)}
              >
                {conditionIds.map((t) => (
                  <option value={t} key={t}>
                    {conditionNames[t]}
                  </option>
                ))}
              </select>
            ) : (
              <Choice label={defenses[key] + ' ' + (n + 1)} value={val[0]} change={set} />
            )
          ) : (
            <small>{Array.isArray(val) ? val.join(', ') : 'Po wyposażeniu'}</small>
          )}
          <button
            aria-label="Usuń cechę"
            onClick={() =>
              setDraft({ ...draft, features: draft.features.filter((_, j) => j !== n) })
            }
          >
            <X size={14} />
          </button>
        </div>
        <select
          aria-label="Wyklucz pochodzenie"
          value={f.exceptRace ?? ''}
          onChange={(e) => update({ exceptRace: e.target.value || undefined })}
        >
          <option value="">Każde pochodzenie</option>
          {races.map((r) => (
            <option key={r.id} value={r.id}>
              Poza · {r.id === 'dwarf' ? 'Krasnolud' : r.name}
            </option>
          ))}
        </select>
      </div>,
    );
  });
  if (draft.armorProfile)
    effect(
      'armor',
      'Pancerz · bazowa KP',
      <input
        type="number"
        aria-label="Bazowa KP"
        value={draft.armorProfile.base}
        onChange={(e) =>
          setDraft({
            ...draft,
            armorProfile: { ...draft.armorProfile!, base: bounded(e.target.value, 30) },
          })
        }
      />,
    );
  if (draft.spellStoring)
    effect(
      'storing',
      'Przechowywanie czarów',
      <>
        <label>
          Pojemność magazynu
          <select
            aria-label="Pojemność magazynu zaklęć"
            value={draft.spellStoring.capacity}
            onChange={(e) =>
              setDraft({
                ...draft,
                spellStoring: { ...draft.spellStoring!, capacity: Number(e.target.value) as 3 | 5 },
              })
            }
          >
            <option
              value={3}
              disabled={draft.spellStoring.spells.reduce((n, s) => n + s.slotLevel, 0) > 3}
            >
              3 kręgi
            </option>
            <option value={5}>5 kręgów</option>
          </select>
        </label>
        {!draft.spellStoring.spells.length && (
          <button onClick={() => setDraft({ ...draft, spellStoring: undefined })}>Usuń</button>
        )}
      </>,
    );
  if (draft.componentKey)
    effect(
      'material',
      'Komponent',
      <input
        value={draft.componentKey}
        maxLength={80}
        onChange={(e) => setDraft({ ...draft, componentKey: e.target.value })}
      />,
    );
  draft.hitRules?.forEach((r, n) =>
    effect(
      'hit-' + n,
      'Efekt po trafieniu ' + (n + 1),
      <button
        title={ruleText(r)}
        onClick={() => {
          const el = document.querySelector<HTMLDetailsElement>('.fb-tools details');
          if (el) {
            el.open = true;
            el.scrollIntoView({ block: 'start' });
          }
        }}
      >
        {r.count}d{r.sides} · {r.effect === 'temp' ? 'Tymczasowe HP' : damageNames[r.type]}
      </button>,
    ),
  );
  y += Math.ceil(cells / 2) * 142;
  for (const kind of ['curse', 'transformation', 'calling'] as const)
    if (draft[kind]) {
      const h =
        kind === 'curse'
          ? draft.curse?.target === 'vulnerability'
            ? 310
            : 238
          : kind === 'calling'
            ? 536
            : 443;
      place({
        id: kind,
        title: relicLabels[kind],
        x: 112,
        y,
        w: 460,
        h,
        body: (
          <RelicEditor
            creatures={creatures.flatMap((e) => {
              const parsed = creatureTemplateSchema.safeParse(e.data);
              return parsed.success ? [{ id: e.id, template: parsed.data }] : [];
            })}
            item={draft}
            kind={kind}
            change={setDraft}
          />
        ),
      });
      y += h + 20;
    }
  powers.forEach((p, n) => {
    const ability = powerList.find((s) => s.id === p.key),
      idx = poolIndex(powers, n);
    const members = powers.map((_, j) => j).filter((j) => poolIndex(powers, j) === n);
    const row = y + n * 126;
    place({
      id: 'power-' + n,
      title: 'Zdolność ' + (n + 1),
      port: 'power',
      active: focus === n,
      x: 22,
      y: row,
      w: 292,
      h: 108,
      onSelect: () => showPower(n),
      body: (
        <div className="wf-power fb-row" {...drop(undefined, n)}>
          {ability ? <SpellSigil spell={ability} /> : <BookOpen size={16} />}
          <div className="wf-cast">
            <select
              aria-label={n ? 'Zdolność ' + (n + 1) : 'Czar broni'}
              value={p.key}
              onFocus={() => setFocus(n)}
              onChange={(e) =>
                patch(
                  {
                    key: e.target.value,
                    castLevel: undefined,
                    rounds: undefined,
                    areaFeet: undefined,
                  },
                  n,
                )
              }
            >
              <option value="">Wybierz zdolność…</option>
              {powerList.map((s) => (
                <option
                  value={s.id}
                  key={s.id}
                  disabled={powers.some((x, j) => j !== n && x.key === s.id)}
                >
                  {s.name}
                </option>
              ))}
            </select>
            <small>
              {p.key === layHands
                ? 'Dotyk · 1 pkt za 1 HP'
                : ability
                  ? (ability.level ? 'Krąg ' + (p.castLevel ?? ability.level) : 'Sztuczka') +
                    ' · ' +
                    (p.mode === 'fixed'
                      ? ability.kind === 'attack'
                        ? 'Atak ' + (p.attack >= 0 ? '+' : '') + p.attack
                        : 'DC ' + p.dc
                      : p.mode === 'caster'
                        ? 'Cecha postaci'
                        : abilityNames[p.mode])
                  : 'Upuść tu zdolność'}
            </small>
          </div>

          <button
            aria-label={'Usuń zdolność ' + (n + 1)}
            onClick={(e) => {
              e.stopPropagation();
              remove(n);
            }}
          >
            <X size={14} />
          </button>
        </div>
      ),
    });
    if (!p.shared)
      place(
        {
          id: 'pool-' + n,
          port: 'pool',
          title:
            (members.length > 1 ? 'Wspólna pula' : 'Pula') +
            ' ' +
            (n + 1) +
            ' · ' +
            members.length +
            ' zdoln.',
          x: 412,
          y: row + 4,
          w: 248,
          h: 100,
          active: owner === n,
          onSelect: () => showPower(n),
          body: (
            <button {...drop(undefined, n)} className="fb-charge">
              <strong>
                {p.max} pkt · {events[p.event]}
              </strong>
              <small>
                +{p.recovery || p.restore} ·{' '}
                {members
                  .map((i) => powerList.find((a) => a.id === powers[i].key)?.name ?? '…')
                  .join(' / ')}
              </small>
            </button>
          ),
        },
        '',
      );
    edges.push(['power-' + n, 'pool-' + idx]);
  });
  return createPortal(
    <div className="weapon-forge" role="dialog" aria-modal="true" aria-label="Kuźnia przedmiotów">
      <header>
        <Anvil size={24} />
        <strong>Kuźnia przedmiotów</strong>
        <span>Kompendium / Przedmioty</span>
        <button aria-label="Zamknij kuźnię" disabled={busy} onClick={close}>
          <X size={18} />
        </button>
      </header>
      <aside>
        <h3>01 · Bloczki</h3>
        <label>
          Wzorzec z katalogu
          <select
            aria-label="Wzorzec z katalogu"
            value={initial?.id ?? ''}
            onChange={(e) => load(itemCatalog.find((x) => x.item.id === e.target.value) ?? true)}
          >
            <option value="">Nowa broń</option>
            {initial && !itemCatalog.some((x) => x.item.id === initial.id) && (
              <option value={initial.id}>{initial.name}</option>
            )}
            {['potion', 'magic', 'weapon', 'armor', 'ammunition', 'component', 'gear'].map(
              (cat, n) => (
                <optgroup
                  key={cat}
                  label={
                    [
                      'Mikstury',
                      'Magiczne',
                      'Broń',
                      'Pancerze',
                      'Amunicja',
                      'Komponenty',
                      'Ekwipunek',
                    ][n]
                  }
                >
                  {itemCatalog
                    .filter((x) => x.item.category === cat)
                    .map((x) => (
                      <option key={x.item.id} value={x.item.id}>
                        {x.item.name}
                      </option>
                    ))}
                </optgroup>
              ),
            )}
          </select>
        </label>
        {category(
          'Bazy',
          basics.map(([v, n]) => ['basic', v, n]),
        )}
        {category(
          'Broń',
          blades.map((b, i) => ['base', String(i), b.name]),
        )}
        {category(
          'Pancerze',
          armorBases.map((x) => ['armor', x.item.id, x.item.name]),
        )}
        {category(
          'Amunicja',
          itemCatalog
            .filter((x) => x.item.ammo?.kind === x.item.id)
            .map((x) => ['sample', x.item.id, x.item.name]),
        )}
        {potion ? (
          category(
            'Użycie',
            Object.entries(doses).map(([v, n]) => ['dose', v, n]),
          )
        ) : (
          <>
            {category('Uniwersalne', [
              ['ward', '', 'Ochrona i reakcje'],
              ['travel', '', 'Ruch i otoczenie'],
              ['reservoir', '', 'Zbiornik wody'],
              ['arsenal', '', 'Reguły broni'],
              ...(!other
                ? ([
                    ['die', '4', 'Kość'],
                    ['type', 'fire', 'Obrażenia'],
                  ] as [Block, string, string][])
                : []),
              ...(!other || draft.ammo
                ? ([['impact', '', 'Stan po trafieniu']] as [Block, string, string][])
                : []),
              ...(!isolated
                ? ([
                    ['resist', 'fire', 'Odporność'],
                    ['passive', 'ac', 'Premia KP'],
                    ['passive', 'weaponTraining', 'Biegłość'],
                    ['passive', 'scoreFloor:str', 'Modyfikacja cechy'],
                    ['defense', 'absorption', senses.absorption],
                    ['defense', 'burst', senses.burst],
                    ['defense', 'light', senses.light],
                    ['defense', 'regrowth', senses.regrowth],
                    ['defense', 'regeneration', senses.regeneration],
                    ['defense', 'darkvision', senses.darkvision],
                    ['defense', 'language', senses.language],
                    ['defense', 'dawnAppearance', senses.dawnAppearance],
                    ['passive', 'skillEdge:stealth', 'Test sytuacyjny'],
                    ['event', 'short', 'Odnowienie'],
                    ['use', '', 'Zdolność'],
                    ['reflect', '', 'Odbicie'],
                  ] as [Block, string, string][])
                : []),
            ])}
            {!other &&
              category('Właściwości', [
                ['trait', 'light', 'Lekka'],
                ['trait', 'thrown', 'Rzucana'],
                ['trait', 'silvered', 'Srebrzona'],
              ])}
            {!isolated && (
              <>
                {category(
                  'Ochrona',
                  Object.entries(defenses)
                    .slice(1)
                    .map(([v, n]) => ['defense', v, n]),
                )}
                {category(
                  'Premie',
                  Object.entries(labels)
                    .slice(1)
                    .filter(([v]) => bonusTitle(v) === 'Premia')
                    .map(([v, n]) => ['passive', v, n]),
                )}
                {category('Moce przedmiotu', [
                  ['curse', '', 'Klątwa'],
                  ['transformation', '', 'Przemiana'],
                  ['calling', '', 'Przywołanie'],
                ])}
                {category('Zdolności', [
                  ['spell', layHands, 'Lay on Hands'],
                  ['storage', '', 'Przechowaj czary'],
                ])}
                {category(
                  'Zaklęcia',
                  powerList.filter((s) => s.id !== layHands).map((s) => ['spell', s.id, s.name]),
                )}
              </>
            )}
          </>
        )}
      </aside>
      <main {...drop()} className={drag ? 'wf-drag' : ''}>
        {hint && <p role="status">{hint}</p>}
        <ForgeBoard
          tiles={tiles}
          edges={edges}
          layout={layout}
          move={setLayout}
          connect={connect}
        />
        {(blade || other) && !isolated && (
          <div className="fb-tools">
            {!isolated && (
              <button
                style={{ marginTop: 12 }}
                disabled={powers.length >= 32}
                onClick={() => add()}
              >
                <Plus size={14} />
                Kolejna zdolność
              </button>
            )}
            {!potion && (
              <details>
                <summary>Efekty po trafieniu · {draft.hitRules?.length ?? 0}</summary>
                <ItemRuleBuilder item={draft} change={setDraft} />
              </details>
            )}
          </div>
        )}
      </main>
      <aside>
        <div className="wf-overview">
          <h3>03 · Podsumowanie</h3>
          <label>
            {other ? 'Nazwa przedmiotu' : 'Nazwa broni'}
            <input
              maxLength={60}
              value={name}
              placeholder={title}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Rzadkość
            <select
              aria-label="Rzadkość"
              value={draft.tier ?? 'common'}
              onChange={(e) =>
                setDraft({ ...draft, tier: e.target.value as InventoryItem['tier'] })
              }
            >
              {tiers.map((t) => (
                <option key={t} value={t}>
                  {t[0].toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </label>
          {draft.requiresAttunement && (
            <label>
              <input
                type="checkbox"
                checked={draft.tags?.includes('spellcaster-attunement') ?? false}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tags: e.target.checked
                      ? [...(draft.tags ?? []), 'spellcaster-attunement']
                      : draft.tags?.filter((t) => t !== 'spellcaster-attunement'),
                  })
                }
              />{' '}
              Tylko dla czarującego
            </label>
          )}
          {draft.requiresAttunement && (
            <label>
              Klasy uprawnione do dostrojenia
              <input
                key={draft.id}
                defaultValue={draft.attuneClasses?.join(', ')}
                placeholder="np. bard, cleric, druid"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    attuneClasses: e.target.value
                      .toLowerCase()
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
          )}
          <div className="wf-stats">
            <h3>Statystyki</h3>
            {draft.ward && <small>{wardText(draft.ward)}</small>}
            {draft.reservoir && (
              <small>
                Woda · {draft.reservoir.full ? draft.reservoir.capacity : 0}/
                {draft.reservoir.capacity} pt
              </small>
            )}
            {draft.travel && <small>{travelSummary(draft.travel)}</small>}
            {draft.arsenal?.rules.map((r, n) => (
              <p key={n}>{armSummary(r)}</p>
            ))}
            <h2>
              {title}
              {bonus ? ' +' + bonus : ''}
            </h2>
            <p>
              {draft.consumable
                ? draft.quantity +
                  ' × ' +
                  doses[draft.consumable.kind] +
                  ' · ' +
                  (draft.consumable.mix
                    ? draft.consumable.mix.parts.map(describeDose).join(' + ')
                    : draft.consumable.rounds
                      ? draft.consumable.rounds + ' rund'
                      : draft.consumable.expression)
                : draft.ammo
                  ? draft.quantity +
                    ' × ' +
                    (draft.ammo.damageType ? damageNames[draft.ammo.damageType] : 'Jak broń') +
                    ' +' +
                    draft.ammo.attackBonus
                  : draft.armorProfile
                    ? 'KP ' + draft.armorProfile.base + (draft.armorProfile.addDex ? ' + ZR' : '')
                    : summary}
              {bonus ? ' + ' + bonus : ''}
            </p>
            {impact && (
              <small>
                {conditionNames[impact.condition]} ·{' '}
                {impact.ability === 'none'
                  ? 'bez rzutu'
                  : impact.ability.toUpperCase() + ' DC ' + impact.dc}{' '}
                · {impact.rounds} rund
              </small>
            )}
            {draft.curse && (
              <small style={{ color: '#f59999' }}>Klątwa · {describeCurse(draft.curse)}</small>
            )}
            {(['transformation', 'calling'] as const).map((k) => {
              const p = draft[k];
              return p ? (
                <small key={k}>
                  {relicLabels[k]} ·{' '}
                  {p.bond?.group.length
                    ? 'Losowa forma'
                    : (p.template?.name ?? beastForms.find((f) => f.id === p.form)?.name)}{' '}
                  · {p.max} użyć
                  {!p.bond || p.bond.end === 'time' ? ' · ' + p.minutes + ' min' : ''}
                  {p.bond ? ' · ' + bondLabel(p.bond) : ' · ' + events[p.recharge]}
                </small>
              ) : null;
            })}
            {draft.features.map((f) => (
              <small key={f.id}>
                {f.name}
                {f.burst &&
                  ' · ' +
                    f.burst.radius +
                    ' stóp, ST ' +
                    f.burst.dc +
                    ' · ×' +
                    [4, 3, 2].map((n) => n * f.burst!.multiplier).join('/') +
                    ' · właściciel ×' +
                    8 * f.burst.multiplier}
                {f.absorption && ' · ' + f.absorption.rate + ' ład./krąg · pula 1'}
                {f.light && ' · ' + lightText(f.light)}
                {f.regrowth && ' · ' + regrowthText(f.regrowth) + ' · ciągle min. 1 HP'}
                {f.regeneration && ' · ' + regenerationText(f.regeneration) + ' · od 1 HP'}
                {f.darkvision &&
                  ' · ' +
                    (f.darkvision.mode === 'add' ? '+' : 'min. ') +
                    f.darkvision.feet +
                    ' stóp'}
                {f.language && ' · ' + f.language}
                {f.dawnAppearance &&
                  ' · ' + f.dawnAppearance.trait + ' ' + f.dawnAppearance.chance + '%'}
                {f.exceptRace &&
                  ' · poza ' + (f.exceptRace === 'dwarf' ? 'krasnoludami' : f.exceptRace)}
                {f.damageResistances?.length && !f.name.includes(' · ')
                  ? ' · ' + f.damageResistances.map((t) => damageNames[t]).join(', ')
                  : ''}
              </small>
            ))}
            {draft.bonuses.map((b) => (
              <small key={b.id}>{bonusSummary(b)}</small>
            ))}
            {weapon && (
              <small>
                {weapon.range} ·{' '}
                {weapon.ability === 'str'
                  ? 'Siła'
                  : weapon.ability === 'dex'
                    ? 'Zręczność'
                    : 'Finezja'}
                {bonus ? ' · +' + bonus + ' do ataku' : ''}
              </small>
            )}
            {draft.requiresAttunement && <small>Wymaga dostrojenia</small>}
            {draft.reflectPercent ? (
              <small>
                Odbicie {draft.reflectPercent}% otrzymanych obrażeń z trafienia jako obrażenia mocy
              </small>
            ) : null}
            {powers.map((p, n) => (
              <button
                key={n}
                className="wf-jump"
                aria-pressed={focus === n}
                onClick={() => showPower(n)}
              >
                {powerList.find((a) => a.id === p.key)?.name ?? 'Zdolność ' + (n + 1)}
                <b>
                  {p.shared ? 'Wspólna · ' : ''}
                  {p.cost
                    ? p.cost + ' / ' + powers[poolIndex(powers, n)].max + ' pkt'
                    : 'Bez limitu'}
                </b>
              </button>
            ))}
          </div>
          <label>
            Historia przedmiotu
            <textarea
              rows={3}
              maxLength={1000}
              value={lore}
              placeholder="Skąd pochodzi? Kto go wykuł?"
              onChange={(e) => setLore(e.target.value)}
            />
          </label>
          <div className="wf-grid">
            <label>
              Wartość (gp)
              <input
                type="number"
                min={0}
                max={1000000}
                step="any"
                value={draft.unitValueGP}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    unitValueGP: Math.min(1000000, Math.max(0, +e.target.value)),
                  })
                }
              />
            </label>
            <label>
              Ciężar (lb)
              <input
                type="number"
                min={0}
                max={1000}
                step="any"
                value={draft.weight}
                onChange={(e) =>
                  setDraft({ ...draft, weight: Math.min(1000, Math.max(0, +e.target.value)) })
                }
              />
            </label>
          </div>
          <h4>Tagi</h4>
          <div className="wf-tags">
            {tags.map((t) => (
              <small key={t} title={t}>
                {Object.hasOwn(damageNames, t)
                  ? damageNames[t]
                  : Object.hasOwn(tagLabels, t)
                    ? tagLabels[t]
                    : (traitTags.get(t) ??
                      bonusTags.get(t) ??
                      powerList.find((s) => 'spell-' + s.id === t)?.name ??
                      t)}
              </small>
            ))}
          </div>
          {draft.hitRules
            ?.filter((r) => r.enabled)
            .map((r) => (
              <p key={r.id}>{ruleText(r)}</p>
            ))}
          <label>
            Własne tagi
            <input
              placeholder="np. srebro, relikwia"
              value={custom}
              maxLength={500}
              onChange={(e) => setCustom(e.target.value)}
            />
          </label>
          {active && (
            <section ref={configPanel}>
              <h4>
                {spell?.name ?? 'Ładunki'} · {current.shared ? powers[owner].max : max} pkt
              </h4>
              {spell && spell.id !== layHands && (
                <>
                  <div className="wf-grid">
                    <label>
                      Ładunki za użycie
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={current.cost}
                        onChange={(e) =>
                          patch({ cost: Math.max(0, Math.min(100, Math.trunc(+e.target.value))) })
                        }
                      />
                    </label>
                    <label>
                      Aktywacja
                      <select
                        value={current.action ?? ''}
                        onChange={(e) =>
                          patch({ action: (e.target.value || undefined) as PowerDraft['action'] })
                        }
                      >
                        <option value="">Jak czar</option>
                        <option value="action">Akcja</option>
                        <option value="bonus">Bonusowa</option>
                        <option value="free">Bez akcji</option>
                      </select>
                    </label>
                  </div>
                  <small>
                    {!current.cost
                      ? 'Bez limitu użyć na podstawowym kręgu'
                      : 'Koszt pobierany z połączonej puli'}
                  </small>
                  <div className="wf-grid">
                    <label>
                      Cel mocy
                      <select
                        value={current.target ?? ''}
                        onChange={(e) =>
                          patch({ target: (e.target.value || undefined) as PowerDraft['target'] })
                        }
                      >
                        {Object.entries({
                          '': 'Jak czar',
                          self: 'Właściciel',
                          humanoid: 'Humanoid',
                          object: 'Obiekt',
                          beast: 'Bestia',
                          'simple-beast': 'Bestia INT ≤ 3',
                          aquatic: 'Bestia wodna',
                        }).map(([v, n]) => (
                          <option key={v} value={v}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    {spell.durationRounds > 0 && (
                      <label>
                        Czas w rundach
                        <input
                          type="number"
                          placeholder={String(spell.durationRounds)}
                          value={current.rounds ?? ''}
                          min={1}
                          max={10000}
                          onChange={(e) =>
                            patch({
                              rounds: e.target.value
                                ? Math.max(1, bounded(e.target.value, 10000))
                                : undefined,
                            })
                          }
                        />
                      </label>
                    )}
                    {spell.targeting.kind === 'area' && (
                      <label>
                        {spell.targeting.shape === 'circle' ? 'Promień' : 'Rozmiar'} w stopach
                        <input
                          type="number"
                          placeholder={String(spell.targeting.sizeFeet)}
                          value={current.areaFeet ?? ''}
                          min={5}
                          max={1000}
                          onChange={(e) =>
                            patch({
                              areaFeet: e.target.value
                                ? Math.max(5, bounded(e.target.value, 1000))
                                : undefined,
                            })
                          }
                        />
                      </label>
                    )}
                    <label>
                      Zasięg w stopach
                      <input
                        type="number"
                        placeholder={String(spell.targeting.rangeFeet)}
                        value={current.rangeFeet ?? ''}
                        min={1}
                        max={10000}
                        onChange={(e) =>
                          patch({
                            rangeFeet: e.target.value ? bounded(e.target.value, 10000) : undefined,
                          })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Wymagana koncentracja
                    <select
                      value={current.requiresFocus ?? ''}
                      onChange={(e) => patch({ requiresFocus: e.target.value || undefined })}
                    >
                      <option value="">Bez warunku</option>
                      {powerList
                        .filter((v) => v.concentration)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Wymagana biegłość w narzędziu
                    <input
                      maxLength={60}
                      placeholder="np. Instrumenty dęte"
                      value={current.tool ?? ''}
                      onChange={(e) => patch({ tool: e.target.value || undefined })}
                    />
                  </label>
                  {(current.upcast || current.key === 'restore-slot') && (
                    <label>
                      Najwyższy krąg
                      <input
                        type="number"
                        min={spell.level}
                        max={9}
                        value={current.maxLevel ?? 9}
                        onChange={(e) =>
                          patch({ maxLevel: Math.max(spell.level, bounded(e.target.value, 9)) })
                        }
                      />
                    </label>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={!!current.scroll}
                      onChange={(e) => patch({ scroll: e.target.checked })}
                    />
                    Odczyt ze zwoju · zużyj sztukę
                  </label>
                  {spell.automation === 'manual' && <small>{spell.description}</small>}
                </>
              )}
              {focus > 0 && (
                <label>
                  Pula ładunków
                  <select
                    aria-label="Pula ładunków"
                    value={current.shared ? (owner === 0 ? 'shared' : String(owner)) : 'own'}
                    onChange={(e) =>
                      setPowers(
                        routePower(
                          powers,
                          focus,
                          e.target.value === 'own'
                            ? 'own'
                            : e.target.value === 'shared'
                              ? 0
                              : +e.target.value,
                        ),
                      )
                    }
                  >
                    <option value="own">Osobna</option>
                    <option value="shared">Wspólna z pierwszą zdolnością</option>
                    {powers.map((p, n) =>
                      n > 0 && !p.shared && n !== focus ? (
                        <option key={n} value={n}>
                          Pula {n + 1}
                        </option>
                      ) : null,
                    )}
                  </select>
                </label>
              )}
              {current.shared ? (
                <p>
                  Pula {owner + 1} · {powers[owner].max} · {events[powers[owner].event]}
                </p>
              ) : (
                <>
                  <label>
                    Odnowienie
                    <select
                      aria-label="Odnowienie"
                      value={event}
                      onChange={(e) =>
                        patch({ event: e.target.value as typeof event, recovery: '' })
                      }
                    >
                      {Object.entries(events)
                        .filter(([v]) => !other || v !== 'kill')
                        .map(([v, n]) => (
                          <option key={v} value={v}>
                            {n}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="wf-grid">
                    <label>
                      Ładunki
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={max}
                        onChange={(e) => {
                          const n = bounded(e.target.value, 100);
                          patch({ max: n, restore: restore === max ? n : Math.min(restore, n) });
                        }}
                      />
                    </label>
                    <label>
                      Odzyskuje
                      <input
                        type="number"
                        min={1}
                        max={max}
                        value={restore}
                        onChange={(e) =>
                          patch({ restore: bounded(e.target.value, max), recovery: '' })
                        }
                      />
                    </label>
                  </div>
                  {event === 'kill' && (
                    <small>Śmiertelny cios tą bronią w stwora poza przywołaniami.</small>
                  )}
                  {event !== 'kill' && event !== 'none' && (
                    <label>
                      Losowa odnowa
                      <input
                        value={current.recovery}
                        placeholder="np. 1d6+1"
                        maxLength={100}
                        onChange={(e) => patch({ recovery: e.target.value })}
                      />
                    </label>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={current.destroy}
                      onChange={(e) => patch({ destroy: e.target.checked })}
                    />{' '}
                    Ryzyko zniszczenia
                  </label>
                  <label>
                    Przeciążenie · narastające ryzyko (%)
                    <input
                      type="number"
                      placeholder="0 = wyłączone"
                      min={0}
                      max={100}
                      value={current.risk ?? ''}
                      onChange={(e) =>
                        patch({ risk: +e.target.value ? bounded(e.target.value, 100) : undefined })
                      }
                    />
                  </label>
                  <label>
                    Po wyczerpaniu
                    <select
                      value={current.empty ?? ''}
                      onChange={(e) =>
                        patch({
                          empty: (e.target.value || undefined) as PowerDraft['empty'],
                          destroy: false,
                        })
                      }
                    >
                      <option value="">Standardowo</option>
                      <option value="consume">Zużyj sztukę</option>
                      <option value="mundane">1 na k20 · zwykła broń</option>
                      <option value="lose">1 na k20 · zachowaj premię broni</option>
                    </select>
                  </label>
                  <label>
                    Odnowa na 20 przy wyczerpaniu
                    <input
                      placeholder="np. 1d8+2"
                      value={current.surge ?? ''}
                      onChange={(e) => patch({ surge: e.target.value || undefined })}
                    />
                  </label>
                  {current.recovery && (
                    <small>
                      Losowa odnowa {current.recovery}. Zmień liczbę odzyskiwanych punktów, aby
                      ustawić stałą wartość.
                    </small>
                  )}
                  {current.destroy && (
                    <small>Ostatni ładunek · ryzyko zniszczenia na 1 na d20.</small>
                  )}
                </>
              )}
              {spell && spell.level > 0 && (
                <label>
                  <input
                    type="checkbox"
                    checked={current.upcast}
                    onChange={(e) =>
                      patch({ upcast: e.target.checked, castLevel: undefined, maxLevel: undefined })
                    }
                  />{' '}
                  Wyższy krąg za dodatkowy ładunek
                </label>
              )}
              {spell?.id === layHands ? (
                <p>Dotyk · każda wydana jednostka puli przywraca 1 HP.</p>
              ) : (
                spell && (
                  <>
                    <label>
                      DC i atak zaklęciem
                      <select
                        value={mode}
                        onChange={(e) => patch({ mode: e.target.value as typeof mode })}
                      >
                        <option value="caster">Jak u postaci</option>
                        {abilities.map((a) => (
                          <option key={a} value={a}>
                            {abilityNames[a]}
                          </option>
                        ))}
                        <option value="fixed">Stałe wartości</option>
                      </select>
                    </label>
                    {mode === 'fixed' && (
                      <div className="wf-grid">
                        <label>
                          DC
                          <input
                            type="number"
                            min={1}
                            max={40}
                            value={dc}
                            onChange={(e) => patch({ dc: bounded(e.target.value, 40) })}
                          />
                        </label>
                        <label>
                          Atak
                          <input
                            type="number"
                            min={-10}
                            max={30}
                            value={attack}
                            onChange={(e) =>
                              patch({
                                attack: Math.min(30, Math.max(-10, Math.floor(+e.target.value))),
                              })
                            }
                          />
                        </label>
                      </div>
                    )}
                    {spell.level > 0 ? (
                      <>
                        {!current.upcast && (
                          <label>
                            Krąg czaru
                            <select
                              aria-label="Krąg czaru przedmiotu"
                              value={current.castLevel ?? spell.level}
                              onChange={(e) => patch({ castLevel: +e.target.value })}
                            >
                              {Array.from({ length: 10 - spell.level }, (_, i) => (
                                <option key={i} value={spell.level + i}>
                                  {spell.level + i}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label>
                          <input
                            type="checkbox"
                            checked={slot}
                            onChange={(e) => patch({ slot: e.target.checked })}
                          />{' '}
                          Pozwól użyć slotu kręgu {current.castLevel ?? spell.level}
                        </label>
                      </>
                    ) : (
                      <small>Sztuczka zużywa 1 ładunek.</small>
                    )}
                  </>
                )
              )}
            </section>
          )}
        </div>
        <footer>
          <small>
            {missing ||
              (draft.consumable || draft.ammo
                ? 'Jedna sztuka na użycie'
                : potion
                  ? 'Bez efektu użycia'
                  : 'Prywatny wpis · wyposaż przedmiot, aby go użyć')}
          </small>
          <button disabled={busy || !!missing} onClick={commit}>
            <Plus size={16} />
            Dodaj przedmiot do kompendium
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
