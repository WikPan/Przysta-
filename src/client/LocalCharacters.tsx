import {fetchMedia} from './Media';
import { designFor, designDie } from '../shared/designs';
import { applyBackgroundEquipment } from '../shared/background-equipment';
import { installDevelopmentSpells } from '../shared/development-spells';
import { applyDevelopment } from '../shared/development';
import { applyStartingEquipment } from '../shared/starting-equipment';
import { useState, useEffect } from 'react';
import { CharacterBuilder, type BuildResult } from './CharacterBuilder';
import { AppearanceSettings } from './Preferences';
import { characterSchema, blankCharacter, type Character } from '../shared/characters';
import { applyProgression, classes, races } from '../shared/rule-packs';
import { generatedFeatures, profileHP } from '../shared/character-build';
import { backgrounds } from '../shared/backgrounds';
import { campaignSettingsSchema, type CampaignSettings } from '../shared/progression-schema';
import type { Snapshot } from '../shared/model';
import { createId } from './id';
let cachedSignature = '';
export function cacheCharacters(s: Snapshot) {
  try {
    const signature =
      s.me.id +
      JSON.stringify(s.settings) +
      s.characters.map((c) => `${c.id}:${c.revision}`).join('|');
    if (signature === cachedSignature) return;
    cachedSignature = signature;
    sessionStorage.setItem('przystan:identity', s.me.id);
    localStorage.setItem(
      `przystan:characters:${s.me.id}`,
      JSON.stringify({ settings: s.settings, characters: s.characters }),
    );
  } catch {
    /* A full local cache never interrupts a live session. */
  }
}
export async function downloadWorkshop(s: Snapshot) {
  const response = await fetch('/offline-workshop.html');
  if (!response.ok) throw new Error('Zbuduj pełną wersję aplikacji, aby pobrać pracownię.');
  const template = await response.text();
  const bootstrap = JSON.stringify({
    identity: s.me.id,
    settings: s.settings,
    characters: await Promise.all(s.characters.map(embedPortrait)),
  }).replaceAll('<', '\\u003c');
  const html = template.replace(
    '<!--PRZYSTAN_BOOTSTRAP-->',
    `<script id="przystan-bootstrap" type="application/json">${bootstrap}</script>`,
  );
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Przystan-lokalne-karty.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function embedPortrait(c: Character) {
  if (!c.portrait?.startsWith('/assets/portraits/')) return c;
  const response = await fetchMedia(c.portrait);
  if (!response.ok) throw Error('Nie można pobrać portretu do eksportu.');
  const blob = await response.blob();
  const portrait = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error('Nie można odczytać portretu.'));
    reader.readAsDataURL(blob);
  });
  return { ...c, portrait };
}
export async function downloadCharacter(c: Character) {
  c = await embedPortrait(c);
  const url = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ format: 'przystan-character', version: 1, character: c }, null, 2)],
      { type: 'application/json' },
    ),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${c.name.replace(/[^a-zA-Z0-9ąćęłńóśźżĄĆĘŁŃÓŚŹŻ_-]/g, '_')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function readCharacterFile(file: File) {
  if (file.size > 2_000_000) throw new Error('Karta nie może przekraczać 2 MB.');
  const json = JSON.parse(await file.text());
  return characterSchema.parse(json.character ?? json);
}
function draftsKey() {
  return `przystan:drafts:${sessionStorage.getItem('przystan:identity') ?? 'local'}`;
}
export function localDraft(id: string): Character | undefined {
  try {
    return (JSON.parse(localStorage.getItem(draftsKey()) ?? '[]') as Character[]).find(
      (c) => c.id === id,
    );
  } catch {
    return undefined;
  }
}
function saveDraft(c: Character) {
  const drafts = JSON.parse(localStorage.getItem(draftsKey()) ?? '[]') as Character[];
  localStorage.setItem(draftsKey(), JSON.stringify([...drafts.filter((p) => p.id !== c.id), c]));
}
function randomDie(sides: number) {
  const n = new Uint32Array(1),
    limit = Math.floor(0x100000000 / sides) * sides;
  do {
    crypto.getRandomValues(n);
  } while (n[0] >= limit);
  return (n[0] % sides) + 1;
}
async function offlineBuild(
  initial: Character | undefined,
  value: BuildResult,
  settings: CampaignSettings,
  mode: 'build' | 'configure' | 'advance',
) {
  const c = initial
    ? structuredClone(initial)
    : blankCharacter(
        createId(),
        sessionStorage.getItem('przystan:identity') ?? 'local',
        value.name,
      );
  const missing = c.hp.max - c.hp.current;
  c.name = value.name;
  c.surname = value.surname ?? c.surname;
  c.portrait = value.portrait ?? c.portrait;
  c.abilities = value.abilities;
  c.progression = structuredClone(value.plan);
  const p = c.progression;
  if (mode === 'advance' && initial?.progression) {
    p.hpHistory = structuredClone(initial.progression.hpHistory);
    const gained = p.classes.find(
        (cl) =>
          cl.level >
          (initial.progression!.classes.find((old) => old.classId === cl.classId)?.level ?? 0),
      )!,
      sides = designDie(p, gained.classId, classes.find((cl) => cl.id === gained.classId)!.die);
    p.hpHistory.push({
      classId: gained.classId,
      value:
        settings.hpMethod === 'average'
          ? sides / 2 + 1
          : settings.hpMethod === 'roll'
            ? randomDie(sides)
            : (value.hpValue ?? 1),
      method: settings.hpMethod,
    });
  } else {
    p.hpHistory = [];
    for (const cl of p.classes)
      for (let i = 0; i < cl.level; i++) {
        const sides = designDie(p, cl.classId, classes.find((def) => def.id === cl.classId)!.die),
          first = !p.hpHistory.length;
        p.hpHistory.push({
          classId: cl.classId,
          value: first
            ? sides
            : settings.hpMethod === 'average'
              ? sides / 2 + 1
              : settings.hpMethod === 'roll'
                ? randomDie(sides)
                : (value.hpValue ?? 1),
          method: first ? 'maximum' : settings.hpMethod,
        });
      }
  }
  applyDevelopment(c, initial?.progression);
  const { default: catalog } = await import('../../public/compendium/srd-spells.json');
  installDevelopmentSpells(c, catalog, initial?.progression);
  applyProgression(c);
  const background = backgrounds.find((b) => b.id === p.choices.background?.[0]);
  if (background) {
    c.background = background.name;
    for (const key of p.choices.backgroundSkills ?? background.skills) c.skillRanks[key] = 1;
  }
  if (!initial)
    c.speed =
      (designFor(p, 'race', p.raceId)?.speed ??
        (races.find((r) => r.id === p.raceId)?.speed ?? 30) +
          (p.raceId === 'elf' && p.subraceId === 'wood' ? 5 : 0)) + p.speedBonus;
  generatedFeatures(c);
  if (!initial) {
    c.size = ['halfling', 'gnome'].includes(p.raceId) ? 'small' : 'medium';
    applyStartingEquipment(c, p.choices.startingEquipment?.[0] ?? 'standard');
  }
  c.hp.max = profileHP(c);
  c.hp.current = Math.max(0, c.hp.max - missing);
  if (!initial) applyBackgroundEquipment(c);
  return characterSchema.parse(c);
}
export function LocalCharacters() {
  const bootstrapText = document.getElementById('przystan-bootstrap')?.textContent;
  const bootstrap = bootstrapText
    ? (JSON.parse(bootstrapText) as {
        identity: string;
        characters: Character[];
        settings: CampaignSettings;
      })
    : null;
  if (bootstrap) sessionStorage.setItem('przystan:identity', bootstrap.identity);
  const identity = bootstrap?.identity ?? sessionStorage.getItem('przystan:identity') ?? 'local';
  const [base] = useState(() => {
      try {
        return (
          bootstrap ??
          (JSON.parse(localStorage.getItem(`przystan:characters:${identity}`) ?? '{}') as {
            characters?: Character[];
            settings?: CampaignSettings;
          })
        );
      } catch {
        return {};
      }
    }),
    [settings, setSettings] = useState(() => campaignSettingsSchema.parse(base.settings ?? {}));
  const [cards, setCards] = useState<Character[]>(() => {
      let drafts: Character[] = [];
      try {
        drafts = JSON.parse(localStorage.getItem(draftsKey()) ?? '[]');
      } catch {
        /* Empty drafts. */
      }
      return [
        ...(base.characters ?? []).filter((c) => !drafts.some((d) => d.id === c.id)),
        ...drafts,
      ];
    }),
    [selected, setSelected] = useState(
      () => localStorage.getItem(`przystan:local-selected:${identity}`) ?? '',
    ),
    [builder, setBuilder] = useState<'build' | 'configure' | 'advance' | null>(null),
    [message, setMessage] = useState('');
  const c = cards.find((c) => c.id === selected) ?? cards[0];
  useEffect(() => {
    localStorage.setItem(`przystan:local-selected:${identity}`, selected);
  }, [selected, identity]);
  return (
    <div className="local-workshop">
      <header>
        <div>
          <small>PRZYSTAŃ · LOKALNE KARTY</small>
          <h1>Twoje postacie między sesjami</h1>
          <p>
            Ta pracownia działa bez gospodarza. Szkice zapisują się na tym komputerze; nie zmieniają
            kampanii, dopóki ich świadomie nie wczytasz.
          </p>
        </div>
        <button className="button primary" onClick={() => setBuilder('build')}>
          Nowa lokalna postać
        </button>
      </header>
      <main>
        <aside>
          <h2>Karty i szkice</h2>
          {cards.map((card) => (
            <button
              key={card.id}
              className={c?.id === card.id ? 'selected' : ''}
              onClick={() => setSelected(card.id)}
            >
              <strong>{card.name}</strong>
              <small>
                {card.className} · poziom {card.level}
              </small>
            </button>
          ))}
          <label className="button secondary file-button">
            Importuj JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const next = await readCharacterFile(file);
                  saveDraft(next);
                  setCards([...cards.filter((c) => c.id !== next.id), next]);
                  setSelected(next.id);
                } catch (e) {
                  setMessage((e as Error).message);
                }
              }}
            />
          </label>
          <AppearanceSettings />
        </aside>
        <section>
          {c ? (
            <>
              <h2>{c.name}</h2>
              <p>
                {c.ancestry} · {c.className} · {c.subclass}
              </p>
              <div className="local-card-stats">
                <span>
                  HP{' '}
                  <b>
                    {c.hp.current}/{c.hp.max}
                  </b>
                </span>
                <span>
                  Poziom <b>{c.level}</b>
                </span>
                <span>
                  Pact Magic{' '}
                  <b>
                    {c.pactSlots.remaining}/{c.pactSlots.max}
                  </b>
                </span>
              </div>
              <div className="rest-buttons">
                <button
                  className="button primary"
                  disabled={!c.progression || c.level >= 20}
                  onClick={() => setBuilder('advance')}
                >
                  Awans / multiclass
                </button>
                <button className="button secondary" onClick={() => setBuilder('configure')}>
                  Zdefiniuj klasy i wybory
                </button>
                <button className="button secondary" onClick={() => downloadCharacter(c)}>
                  Eksportuj JSON
                </button>
              </div>
              <label>
                HP dla lokalnego planowania
                <select
                  aria-label="Lokalna metoda HP"
                  value={settings.hpMethod}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      hpMethod: e.target.value as CampaignSettings['hpMethod'],
                    })
                  }
                >
                  <option value="average">Średnia</option>
                  <option value="roll">Rzut lokalny</option>
                  <option value="manual">Ręcznie</option>
                </select>
              </label>
              <p>
                Po połączeniu gospodarz sprawdzi aktywne paczki. Rzut HP wykonany offline jest
                lokalnym szkicem do uzgodnienia z DM-em.
              </p>
              <h3>Zasoby po rozwoju</h3>
              {c.resources.map((r) => (
                <p key={r.id}>
                  {r.name} · {r.remaining}/{r.max}
                </p>
              ))}
              <label>
                Notatki
                <textarea
                  aria-label="Lokalne notatki"
                  value={c.notes}
                  onChange={(e) => {
                    const next = { ...c, notes: e.target.value };
                    saveDraft(next);
                    setCards(cards.map((card) => (card.id === c.id ? next : card)));
                  }}
                />
              </label>
            </>
          ) : (
            <p>
              Po pierwszym połączeniu znajdziesz tu kopie swoich kart. Możesz też importować plik
              JSON lub stworzyć nową postać.
            </p>
          )}
          {message && <p role="status">{message}</p>}
        </section>
      </main>
      {builder && (
        <CharacterBuilder
          initial={builder === 'build' ? undefined : c}
          mode={builder}
          settings={settings}
          close={() => setBuilder(null)}
          save={async (value) => {
            const next = await offlineBuild(
              builder === 'build' ? undefined : c,
              value,
              settings,
              builder,
            );
            saveDraft(next);
            setCards([...cards.filter((card) => card.id !== next.id), next]);
            setSelected(next.id);
            setMessage(
              'Szkic zapisany lokalnie. Eksportuj JSON lub wczytaj go na karcie po połączeniu.',
            );
            setBuilder(null);
          }}
        />
      )}
    </div>
  );
}
