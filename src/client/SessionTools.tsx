import { ExperienceAwards } from './ExperiencePanel';
import { useState } from 'react';
import { X, Dice5, Settings2, ExternalLink } from 'lucide-react';
import type { Session } from './useSession';
import { DiceConsole } from './DiceConsole';
import { createId } from './id';
import { AppearanceSettings } from './Preferences';
import { packs } from '../shared/rule-packs';
import { downloadWorkshop } from './LocalCharacters';
import type { CampaignSettings } from '../shared/progression-schema';
export function QuickDice({
  session,
  notify,
}: {
  session: Session;
  notify: (text: string) => void;
}) {
  const [mode, setMode] = useState<'normal' | 'advantage' | 'disadvantage'>('normal'),
    [busy, setBusy] = useState(false);
  return (
    <div className="quick-dice">
      <div className="section-heading">
        <h3>
          <Dice5 size={16} /> Szybki rzut
        </h3>
        <span>k20</span>
      </div>
      <div className="sheet-modes" role="group" aria-label="Tryb szybkiego rzutu">
        {(['normal', 'advantage', 'disadvantage'] as const).map((m, i) => (
          <button key={m} className={mode === m ? 'active' : ''} onClick={() => setMode(m)}>
            {['Normalnie', 'Advantage', 'Disadvantage'][i]}
          </button>
        ))}
      </div>
      <button
        className="button primary wide"
        disabled={busy || session.status !== 'online'}
        onClick={async () => {
          setBusy(true);
          try {
            await session.request('dice:roll', { requestId: createId(), mode });
          } catch (e) {
            notify((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Dice5 size={17} /> Rzuć k20
      </button>
      <DiceConsole session={session} notify={notify} />
    </div>
  );
}
function CampaignOptions({
  session,
  notify,
}: {
  session: Session;
  notify: (text: string) => void;
}) {
  const current = session.snapshot!.settings,
    [draft, setDraft] = useState<CampaignSettings>(current),
    [busy, setBusy] = useState(false);
  return (
    <>
      <ExperienceAwards session={session} notify={notify} />
      <form
        className="campaign-options"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await session.request('character:manage', {
              requestId: createId(),
              kind: 'settings',
              settings: draft,
            });
            notify('Ustawienia kampanii zapisane.');
          } catch (e) {
            notify((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h3>Zasady kampanii · DM</h3>
        <label>
          Awansowanie
          <select
            aria-label="Tryb awansowania"
            value={draft.advancement}
            onChange={(e) =>
              setDraft({ ...draft, advancement: e.target.value as CampaignSettings['advancement'] })
            }
          >
            <option value="milestone">Kamienie milowe</option>
            <option value="xp">Punkty doświadczenia (XP)</option>
          </select>
        </label>
        <p className="field-note">
          Przejście na XP uzupełni brakujące punkty do minimum obecnego poziomu. Awans nadal wymaga
          wyborów w kreatorze.
        </p>
        <label>
          HP przy awansie
          <select
            aria-label="Sposób wyznaczania HP"
            value={draft.hpMethod}
            onChange={(e) =>
              setDraft({ ...draft, hpMethod: e.target.value as CampaignSettings['hpMethod'] })
            }
          >
            <option value="average">Średnia z podręcznika</option>
            <option value="roll">Rzut kością klasy</option>
            <option value="manual">Wartość wpisana ręcznie</option>
          </select>
        </label>
        {(['allowMulticlass', 'allowFeats', 'reviewRolls', 'autoResolve', 'flanking'] as const).map(
          (field, i) => (
            <label key={field}>
              <input
                type="checkbox"
                checked={field === 'autoResolve' ? draft[field] !== false : !!draft[field]}
                onChange={(e) => setDraft({ ...draft, [field]: e.target.checked })}
              />
              {
                [
                  'Multiclass',
                  'Featy',
                  'Zatwierdzanie rzutów przed skutkiem',
                  'Automatyczne trafienie, save i obrażenia',
                  'Flankowanie · opcjonalne advantage za przeciwległe strony',
                ][i]
              }
            </label>
          ),
        )}
        <fieldset>
          <legend>Zgoda DM-a na działania graczy</legend>
          <label>
            <input
              type="radio"
              name="action-approval"
              checked={draft.actionApproval !== false}
              onChange={() => setDraft({ ...draft, actionApproval: true })}
            />{' '}
            W aplikacji · DM wybiera Tak albo Nie przed wykonaniem
          </label>
          <label>
            <input
              type="radio"
              name="action-approval"
              checked={draft.actionApproval === false}
              onChange={() => setDraft({ ...draft, actionApproval: false })}
            />{' '}
            Uzgodnienie słowne · wykonuj bez pytania w aplikacji
          </label>
          <p className="field-note">
            Odrzucenie zamiaru pozostawia akcję, sloty i przedmioty bez zmian.
          </p>
        </fieldset>
        <h4>Paczki treści</h4>
        {packs.map((pack) => (
          <label key={pack.id} title={pack.description}>
            <input
              type="checkbox"
              disabled={pack.id === 'phb-2014'}
              checked={draft.packs.includes(pack.id)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  packs: e.target.checked
                    ? [...draft.packs, pack.id]
                    : draft.packs.filter((id) => id !== pack.id),
                })
              }
            />
            {pack.name}
          </label>
        ))}
        <button className="button primary" disabled={busy}>
          Zapisz zasady kampanii
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={async () => {
            try {
              await session.request('character:manage', { requestId: createId(), kind: 'dawn' });
              notify('Nowy świt: odnowiono zasoby dzienne.');
            } catch (e) {
              notify((e as Error).message);
            }
          }}
        >
          Rozpocznij nowy świt
        </button>
        <p>
          Świt odnawia przedmioty dzienne. Long rest odnawia zasoby odpoczynku. DM rozstrzyga czas i
          warunki odpoczynku.
        </p>
      </form>
    </>
  );
}
export function SessionTools({
  session,
  notify,
  close,
  initial = 'dice',
  detached = false,
}: {
  session: Session;
  notify: (text: string) => void;
  close: () => void;
  initial?: 'dice' | 'settings';
  detached?: boolean;
}) {
  const [section, setSection] = useState(initial);
  return (
    <aside
      className={`session-tools ${detached ? 'detached-tools' : ''}`}
      aria-label="Narzędzia stołu"
    >
      <header>
        <strong>{section === 'dice' ? 'Kości i rzuty' : 'Ustawienia stołu'}</strong>
        <button className="icon-button" aria-label="Zamknij narzędzia" onClick={close}>
          <X size={16} />
        </button>
      </header>
      <nav aria-label="Zakładki narzędzi">
        <button className={section === 'dice' ? 'active' : ''} onClick={() => setSection('dice')}>
          <Dice5 size={15} /> Kości
        </button>
        <button
          className={section === 'settings' ? 'active' : ''}
          onClick={() => setSection('settings')}
        >
          <Settings2 size={15} /> Opcje
        </button>
      </nav>
      <div className="tools-content">
        {section === 'dice' ? (
          <>
            <QuickDice session={session} notify={notify} />
            {!detached && (
              <button
                className="text-button"
                onClick={() => {
                  const url = new URL(location.origin);
                  url.searchParams.set('dice', '1');
                  const opened = window.open(
                    url.toString(),
                    `przystan-dice-${session.snapshot!.me.id}`,
                    'popup,width=360,height=530',
                  );
                  if (!opened) notify('Zezwól na otwieranie okien dla Przystani.');
                }}
              >
                <ExternalLink size={13} /> Kości w osobnym oknie
              </button>
            )}
          </>
        ) : (
          <>
            <AppearanceSettings />
            {session.snapshot!.me.role === 'dm' && (
              <CampaignOptions session={session} notify={notify} />
            )}
            <button
              className="button secondary"
              onClick={() => window.open(`${location.origin}/?workshop=1`, 'przystan-workshop')}
            >
              Otwórz lokalne karty ↗
            </button>
            <button
              className="button secondary"
              onClick={async () => {
                try {
                  await downloadWorkshop(session.snapshot!);
                  notify(
                    'Pobrano samodzielną pracownię z Twoimi kartami. Otwórz plik HTML bez gospodarza.',
                  );
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              Pobierz pracownię offline
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
