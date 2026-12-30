import {UpdatePanel} from './UpdatePanel';
import {Media} from './Media';
import { CampaignBackups, ImportCampaignBackup } from './CampaignBackups';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  ArrowLeft,
  Home,
  BookOpen,
  Boxes,
  ChevronRight,
  FolderOpen,
  ImagePlus,
  Library,
  LoaderCircle,
  Map,
  Plus,
  Shield,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { DesktopNavigation, DesktopState } from '../shared/desktop';
import './desktop.css';
export function DesktopHome() {
  const api = window.przystanDesktop!,
    [state, setState] = useState<DesktopState | null>(null),
    [navigation, setNavigation] = useState<DesktopNavigation>(),
    [characterId, setCharacterId] = useState(''),
    [tab, setTab] = useState('home'),
    [name, setName] = useState(''),
    [join, setJoin] = useState(''),
    [creating, setCreating] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [destination, setDestination] = useState(''),
    [owner, setOwner] = useState('dm'),
    [owners, setOwners] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let active = true;
    if (destination)
      void api
        .owners(destination)
        .then((values) => {
          if (active) {
            setOwners(values);
            setOwner((old) => (values.some((v) => v.id === old) ? old : (values[0]?.id ?? '')));
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [destination]);
  const refresh = async () => {
    const value = await api.state();
    setState(value);
    setNavigation(value.navigation);
    setDestination((old) => old || value.campaigns[0]?.id || '');
  };
  useEffect(() => {
    void refresh().catch((e) => setError(e.message));
    const focus = () => void refresh().catch(() => {});
    window.addEventListener('focus', focus);
    return () => window.removeEventListener('focus', focus);
  }, []);
  useEffect(
    () =>
      api.onNavigation((value) => {
        setNavigation(value);
        if (!value.active) void refresh();
      }),
    [],
  );
  const run = async (action: () => Promise<unknown>, message = '') => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await action();
      if (message && result !== false && result !== null) setNotice(message);
      await refresh();
    } catch (e) {
      setError(
        (e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''),
      );
    } finally {
      setBusy(false);
    }
  };
  const categories = [
    {
      kind: 'manager',
      name: 'Postacie',
      text: 'Twórz bohaterów, rozwijaj karty i przygotuj je przed sesją.',
      icon: Users,
    },
    {
      kind: 'creature',
      name: 'Potwory',
      text: 'Własne statblocki i gotowe wzorce do rozmieszczania na mapie.',
      icon: Shield,
    },
    {
      kind: 'spell',
      name: 'Zaklęcia',
      text: 'Przeglądaj czary, szkoły magii i własne efekty.',
      icon: BookOpen,
    },
    {
      kind: 'item',
      name: 'Przedmioty',
      text: 'Kuźnia broni, mikstury i magiczne znaleziska.',
      icon: Boxes,
    },
    {
      kind: 'map',
      name: 'Mapy',
      text: 'Przechowuj obrazy scen i przygotuj miejsca kolejnych przygód.',
      icon: Map,
    },
  ];
  if (navigation?.active)
    return (
      <header className="desktop-frame">
        <button aria-label="Wstecz" onClick={() => void run(() => api.back())}>
          <ArrowLeft size={16} />
          Wstecz
        </button>
        <button aria-label="Ekran startowy" onClick={() => void run(() => api.back(true))}>
          <Home size={16} />
        </button>
        <strong>{navigation.title}</strong>
        <span role="status">{error || navigation.status}</span>
      </header>
    );
  return (
    <div className="desktop-home">
      <aside className="desktop-sidebar">
        <div className="desktop-brand">
          <span>⬡</span>
          <div>
            <b>PRZYSTAŃ</b>
            <small>TWÓJ STÓŁ RPG</small>
          </div>
        </div>
        <nav aria-label="Nawigacja aplikacji">
          {[
            ['home', 'Moje stoły', Wifi],
            ['library', 'Moja biblioteka', Library],
            ['characters', 'Moje postacie', Users],
            ['tokens', 'Moje tokeny', ImagePlus],
          ].map(([key, title, Icon]) => (
            <button
              key={String(key)}
              className={tab === key ? 'active' : ''}
              onClick={() => setTab(String(key))}
            >
              {typeof Icon !== 'string' && <Icon size={18} />}
              <span>{String(title)}</span>
              {tab === key && <ChevronRight size={14} />}
            </button>
          ))}
        </nav>
        <div className="desktop-sidebar-bottom">
          <UpdatePanel/>
          <p>
            <span className="desktop-dot" />
            Zapis na Twoim komputerze
          </p>
          <button disabled={busy} onClick={() => void run(() => api.folder())}>
            <FolderOpen size={15} />
            Otwórz folder danych
          </button>
          <small>Przystań {state?.version ?? ''} · D&D 2014</small>
        </div>
      </aside>
      <main className="desktop-main">
        <header className="desktop-page-heading">
          <div>
            <small>WSZYSTKO GOTOWE NA KOLEJNĄ HISTORIĘ</small>
            <h1>
              {tab === 'home'
                ? 'Dobry wieczór, podróżniku.'
                : tab === 'library'
                  ? 'Twoja biblioteka przygód.'
                  : tab === 'tokens'
                    ? 'Nadaj postaciom twarz.'
                    : 'Bohaterowie czekają na przygodę.'}
            </h1>
            <p>
              {tab === 'home'
                ? 'Stwórz własny stół albo dołącz do znajomych. Resztą zajmie się Przystań.'
                : tab === 'library'
                  ? 'Przygotowuj materiały bez uruchamiania sesji. Twoje wzorce są niezależne od kampanii.'
                  : tab === 'tokens'
                    ? 'Dodaj swoje obrazy. Wybierzesz je później w kreatorze i na karcie postaci.'
                    : 'Twórz postacie w bibliotece, a następnie kopiuj je do wybranej kampanii.'}
            </p>
          </div>
          <span className="desktop-local-badge">
            <Shield size={14} />
            Lokalnie · bez konta
          </span>
        </header>
        {error && (
          <div className="desktop-alert" role="alert">
            <b>Nie udało się wykonać działania</b>
            <p>{error}</p>
            <button aria-label="Zamknij komunikat" onClick={() => setError('')}>
              <X size={15} />
            </button>
          </div>
        )}
        {notice && (
          <p className="desktop-notice" role="status">
            {notice}
          </p>
        )}
        {busy && (
          <p className="desktop-working" role="status">
            <LoaderCircle size={15} className="spin" />
            Przygotowuję…
          </p>
        )}
        {tab === 'home' && (
          <>
            <section className="desktop-launch-grid">
              <article className="desktop-create">
                <span className="desktop-feature-icon">
                  <Plus size={27} />
                </span>
                <small>POPROWADŹ WŁASNĄ PRZYGODĘ</small>
                <h2>Stwórz stół</h2>
                <p>
                  Nowa kampania, Twoje zasady i materiały z Twojej biblioteki. Zaprosisz graczy,
                  kiedy będziesz gotowy.
                </p>
                <button
                  className="desktop-primary"
                  disabled={busy}
                  onClick={() => setCreating(true)}
                >
                  Nowy stół
                  <Plus size={17} />
                </button>
              </article>
              <article className="desktop-join">
                <span className="desktop-feature-icon">
                  <Wifi size={27} />
                </span>
                <small>SPOTKAJCIE SIĘ PRZY MAPIE</small>
                <h2>Dołącz do stołu</h2>
                <p>
                  Wklej link zaproszenia od prowadzącego. Przy grze zdalnej połącz się z jego siecią
                  VPN.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(() => api.join(join, characterId));
                  }}
                >
                  <label>
                    Twoja postać
                    <select
                      aria-label="Osobista postać do sesji"
                      value={characterId}
                      onChange={(e) => setCharacterId(e.target.value)}
                    >
                      <option value="">Bez osobistej karty</option>
                      {state?.characters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} · poziom {c.level}
                        </option>
                      ))}
                    </select>
                  </label>
                  <small>
                    Karta trafi do DM-a do akceptacji. Zaakceptowane zmiany zapisują się u Ciebie na
                    bieżąco.
                  </small>
                  <label htmlFor="desktop-invitation">Zaproszenie do stołu</label>
                  <div>
                    <input
                      id="desktop-invitation"
                      aria-label="Zaproszenie do stołu"
                      value={join}
                      onChange={(e) => setJoin(e.target.value)}
                      placeholder="http://adres-DM-a:port/?join=…"
                    />
                    <button aria-label="Dołącz do stołu" disabled={busy || !join.trim()}>
                      <ArrowUpRight size={19} />
                    </button>
                  </div>
                </form>
              </article>
            </section>
            <section className="desktop-tables">
              <header>
                <div>
                  <h2>
                    Twoje kampanie <span>{state?.campaigns.length ?? 0}</span>
                  </h2>
                  <p>Każdy stół ma osobny zapis i własne ustawienia.</p>
                </div>
                <button
                  className="desktop-quiet"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const id = await api.importCampaign();
                      if (id) setNotice('Zaimportowano kopię stołu. Oryginał pozostaje bez zmian.');
                    })
                  }
                >
                  <FolderOpen size={15} />
                  {state?.legacyAvailable
                    ? 'Importuj dotychczasowy stół'
                    : 'Importuj zapis kampanii'}
                </button>
              </header>
              <div className="desktop-table-list">
                {state?.campaigns
                  .slice()
                  .sort((a, b) =>
                    (b.lastOpened ?? b.createdAt).localeCompare(a.lastOpened ?? a.createdAt),
                  )
                  .map((c) => (
                    <article key={c.id}>
                      <span className="desktop-table-symbol">
                        <Map size={23} />
                      </span>
                      <div>
                        <h3>{c.name}</h3>
                        <small>
                          {c.running
                            ? 'Stół jest uruchomiony'
                            : c.lastOpened
                              ? `Ostatnio: ${new Date(c.lastOpened).toLocaleDateString('pl-PL')}`
                              : 'Nowa kampania'}{' '}
                          · zapis automatyczny
                        </small>
                      </div>
                      <button
                        className="desktop-quiet"
                        disabled={busy}
                        title="Zapisz prywatne wzorce DM-a w mojej bibliotece"
                        onClick={() =>
                          void run(async () => {
                            const count = await api.collect(c.id);
                            setNotice(`Dodano do biblioteki: ${count} nowych wzorców.`);
                          })
                        }
                      >
                        <Library size={15} />
                        Zapisz wzorce
                      </button>
                      {c.backupWarning && (
                        <p className="error-text" role="alert">
                          {c.backupWarning}
                        </p>
                      )}
                      <CampaignBackups api={api} id={c.id} name={c.name} busy={busy} run={run} />
                      <button
                        className="desktop-primary"
                        disabled={busy}
                        onClick={() => void run(() => api.open(c.id))}
                      >
                        {c.running ? 'Wróć do stołu' : 'Otwórz stół'}
                        <ArrowUpRight size={16} />
                      </button>
                    </article>
                  ))}
                {state && !state.campaigns.length && (
                  <div className="desktop-empty">
                    <Map size={32} />
                    <h3>Tu zacznie się Twoja kampania</h3>
                    <p>Stwórz nowy stół lub zaimportuj dotychczasowy zapis.</p>
                  </div>
                )}
              </div>
            </section>
            <ImportCampaignBackup api={api} busy={busy} run={run} />
            <section className="desktop-library-shortcut">
              <Library size={26} />
              <div>
                <h3>Przygotuj sesję we własnym tempie</h3>
                <p>Postacie, potwory, zaklęcia i mapy możesz tworzyć także bez graczy.</p>
              </div>
              <button className="desktop-quiet" onClick={() => setTab('library')}>
                Moja biblioteka
                <ChevronRight size={16} />
              </button>
            </section>
          </>
        )}
        {tab === 'library' && (
          <>
            <div className="desktop-library-grid">
              {categories.map(({ kind, name, text, icon: Icon }) => (
                <button
                  disabled={busy}
                  key={kind}
                  onClick={() => void run(() => api.library(kind))}
                >
                  <span>
                    <Icon size={25} />
                  </span>
                  <h2>{name}</h2>
                  <p>{text}</p>
                  <ArrowUpRight size={18} />
                </button>
              ))}
            </div>
            <p className="desktop-help">
              Nowy stół otrzyma kopię Twoich prywatnych wzorców. Zmiany w kampanii nie nadpisują
              oryginału w bibliotece. Własne mapy dodasz w bibliotece → Mapy → Wgraj mapę.
            </p>
          </>
        )}
        {tab === 'tokens' && (
          <>
            <div className="desktop-section-title">
              <h2>
                Twoje tokeny <span>{state?.tokens.length ?? 0}</span>
              </h2>
              <button
                className="desktop-primary"
                disabled={busy}
                onClick={() => void run(() => api.importTokens(), 'Tokeny dodane do biblioteki.')}
              >
                <ImagePlus size={16} />
                Dodaj obrazy
              </button>
            </div>
            <div className="desktop-token-grid">
              {state?.tokens.map((t) => (
                <article key={t.id}>
                  <Media token={t.id} src={t.url} alt={t.name} />
                  <h3>{t.name}</h3>
                  <small>Dostępny w wyborze portretu / tokena</small>
                </article>
              ))}
            </div>
            {state && !state.tokens.length && (
              <div className="desktop-empty">
                <ImagePlus size={36} />
                <h3>Twoi bohaterowie zasługują na własne tokeny</h3>
                <p>Wybierz PNG, JPG lub WebP. Przytniemy obraz i dopasujemy jego rozmiar.</p>
              </div>
            )}
          </>
        )}
        {tab === 'characters' && (
          <>
            <div className="desktop-section-title">
              <h2>Postacie w bibliotece</h2>
              <button
                disabled={busy}
                className="desktop-primary"
                onClick={() => void run(() => api.library('manager'))}
              >
                <Plus size={16} />
                Twórz i rozwijaj postacie
              </button>
            </div>
            <div className="desktop-character-destination">
              <label>
                Stół docelowy
                <select
                  aria-label="Stół docelowy"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                >
                  <option value="">Wybierz kampanię…</option>
                  {state?.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Właściciel kopii
                <select
                  aria-label="Właściciel kopii"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                >
                  {owners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="desktop-character-list">
              {state?.characters.map((c) => (
                <article key={c.id}>
                  <Users size={24} />
                  <div>
                    <h3>{c.name}</h3>
                    <p>
                      {c.className} · poziom {c.level}
                    </p>
                  </div>
                  <button
                    className="desktop-quiet"
                    disabled={busy || !destination}
                    onClick={() =>
                      void run(
                        () => api.copyCharacter(destination, c.id, owner),
                        'Dodano niezależną kopię postaci do kampanii.',
                      )
                    }
                  >
                    <Plus size={15} />
                    Dodaj do stołu
                  </button>
                </article>
              ))}
            </div>
            {state && !state.characters.length && (
              <div className="desktop-empty">
                <Users size={34} />
                <h3>Stwórz swojego pierwszego bohatera</h3>
                <p>Kreator poprowadzi przez klasę, pochodzenie, ekwipunek i zaklęcia.</p>
              </div>
            )}
          </>
        )}
        <footer className="desktop-footer">
          <span>Twoje przygody zostają u Ciebie.</span>
          <span>Biblioteka offline · stół przez LAN lub VPN</span>
        </footer>
      </main>
      {creating && (
        <div className="desktop-modal-backdrop">
          <form
            className="desktop-new-table"
            role="dialog"
            aria-modal="true"
            aria-label="Nowy stół"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api.create(name);
                setCreating(false);
                setName('');
              });
            }}
          >
            <button
              type="button"
              className="desktop-modal-close"
              aria-label="Zamknij tworzenie stołu"
              disabled={busy}
              onClick={() => setCreating(false)}
            >
              <X size={18} />
            </button>
            <span className="desktop-feature-icon">
              <Map size={27} />
            </span>
            <h2>Nazwij swoją przygodę</h2>
            <p>Stół otrzyma osobny zapis. Będzie można wracać do niego z ekranu startowego.</p>
            <label>
              Nazwa kampanii
              <input
                autoFocus
                aria-label="Nazwa kampanii"
                maxLength={80}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Tajemnica Starej Przystani"
              />
            </label>
            <button className="desktop-primary" disabled={busy || !name.trim()}>
              {busy ? 'Przygotowuję stół…' : 'Stwórz i otwórz stół'}
              <ArrowUpRight size={17} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
