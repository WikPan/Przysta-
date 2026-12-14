import { useState, type FormEvent } from 'react';
import { Copy, Plus, UserRound, Link, ShieldOff, Pencil, Check } from 'lucide-react';
import type { Session } from './useSession';
import type { PlayerCommand } from '../shared/players';
import { createId } from './id';

export function PlayerManager({
  session,
  notify,
}: {
  session: Session;
  notify: (message: string) => void;
}) {
  const [address, setAddress] = useState(session.addresses[0] ?? location.hostname);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState('');
  const [editedName, setEditedName] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const snapshot = session.snapshot!;
  async function command(input: PlayerCommand) {
    setBusy(true);
    try {
      await session.request('players:command', input);
      return true;
    } catch (error) {
      notify((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function invitation(credential: string) {
    try {
      const url = new URL(location.origin);
      url.hostname = address || location.hostname;
      url.searchParams.set('join', credential);
      return url.toString();
    } catch {
      return '';
    }
  }
  async function copy(value: string) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const field = document.createElement('textarea');
        field.value = value;
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw Error();
      }
      notify('Link zaproszenia skopiowany.');
    } catch {
      notify('Zaznacz i skopiuj adres zaproszenia poniżej.');
    }
  }
  async function add(event: FormEvent) {
    event.preventDefault();
    if (await command({ kind: 'create', requestId: createId(), name: name.trim() })) setName('');
  }
  return (
    <div className="player-management">
      <form className="player-add" onSubmit={(event) => void add(event)}>
        <label>
          Nazwa nowego gracza
          <input
            className="text-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            placeholder="Np. Wiktor"
          />
        </label>
        <button className="button primary" disabled={busy || !name.trim()}>
          <Plus size={16} /> Dodaj gracza
        </button>
      </form>
      <label className="field-label" htmlFor="host-address">
        Adres komputera gospodarza
      </label>
      <input
        id="host-address"
        className="text-field"
        value={address}
        onChange={(e) => setAddress(e.target.value.trim())}
        list="host-addresses"
      />
      <datalist id="host-addresses">
        {session.addresses.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <p className="field-note">
        W LAN lub VPN wybierz adres gospodarza w tej sieci. „localhost” działa tylko na tym
        komputerze. Każdy gracz otrzymuje własny link.
      </p>
      {!snapshot.invites?.length && (
        <p className="player-empty">Dodaj pierwszą osobę, aby utworzyć jej zaproszenie.</p>
      )}
      <div className="invite-list">
        {snapshot.invites?.map((invite) => {
          const url = invitation(invite.credential);
          const online = snapshot.people.find((p) => p.id === invite.id)?.online;
          return (
            <section
              className={`invite-card ${invite.disabled ? 'is-revoked' : ''}`}
              key={invite.id}
              aria-label={`Gracz ${invite.name}`}
            >
              <div className="invite-top">
                <span className="avatar">
                  <UserRound size={20} />
                </span>
                <div className="player-identity">
                  <strong>{invite.name}</strong>
                  <span>
                    {invite.disabled ? 'Dostęp cofnięty' : online ? 'Połączony' : 'Offline'} ·{' '}
                    {
                      snapshot.characters.filter(
                        (c) =>
                          c.ownerId === invite.id &&
                          !c.familiar &&
                          !c.summon &&
                          !c.undeadControl?.controlled,
                      ).length
                    }{' '}
                    postaci
                  </span>
                </div>
                <button
                  type="button"
                  className="button secondary"
                  aria-label={`Zmień nazwę ${invite.name}`}
                  disabled={busy}
                  onClick={() => {
                    setEditing(invite.id);
                    setEditedName(invite.name);
                  }}
                >
                  <Pencil size={14} />
                </button>
                {!invite.disabled && (
                  <button
                    className="button secondary"
                    disabled={busy || !url}
                    onClick={() => void copy(url)}
                  >
                    <Copy size={14} /> Kopiuj link
                  </button>
                )}
              </div>
              {editing === invite.id && (
                <form
                  className="player-add"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void command({
                      kind: 'rename',
                      requestId: createId(),
                      playerId: invite.id,
                      name: editedName.trim(),
                    }).then((ok) => {
                      if (ok) setEditing('');
                    });
                  }}
                >
                  <input
                    className="text-field"
                    aria-label={`Nowa nazwa ${invite.name}`}
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    maxLength={60}
                    required
                  />
                  <button className="button secondary" disabled={busy || !editedName.trim()}>
                    <Check size={14} /> Zapisz nazwę
                  </button>
                  <button type="button" className="button secondary" onClick={() => setEditing('')}>
                    Anuluj
                  </button>
                </form>
              )}
              {!invite.disabled && (
                <input
                  readOnly
                  aria-label={`Zaproszenie ${invite.name}`}
                  value={url}
                  onFocus={(e) => e.target.select()}
                />
              )}
              <div className="player-access-actions">
                {!invite.disabled && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => setConfirmation(`revoke:${invite.id}`)}
                  >
                    <ShieldOff size={14} /> Cofnij dostęp
                  </button>
                )}
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => setConfirmation(`renew:${invite.id}`)}
                >
                  <Link size={14} />
                  {invite.disabled ? 'Przywróć dostęp' : 'Nowy link'}
                </button>
              </div>
              {confirmation.endsWith(`:${invite.id}`) && (
                <div className="player-confirm" role="alert">
                  <p>
                    {confirmation.startsWith('revoke:')
                      ? 'Rozłączysz tę osobę i unieważnisz zaproszenie. Jej postacie zostaną w kampanii.'
                      : 'Nowy link zastąpi poprzedni i rozłączy bieżące połączenia tej osoby. Postacie i przypisanie pozostaną.'}
                  </p>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => {
                      void command({
                        kind: confirmation.startsWith('revoke:') ? 'revoke' : 'renew',
                        requestId: createId(),
                        playerId: invite.id,
                      }).then((ok) => {
                        if (ok) setConfirmation('');
                      });
                    }}
                  >
                    Potwierdź zmianę dostępu
                  </button>
                  <button className="button secondary" onClick={() => setConfirmation('')}>
                    Anuluj
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <section className="player-assignments">
        <h3>Przypisanie postaci</h3>
        <p className="field-note">
          Zmiana obejmuje również familiara i przywołańców. Po przekazaniu postaci jej poprzednie
          połączenie z osobistą biblioteką zostanie odłączone. W trakcie walki przypisania są
          zablokowane.
        </p>
        {snapshot.characters
          .filter((c) => !c.familiar && !c.summon && !c.undeadControl?.controlled)
          .map((c) => (
            <label className="player-assignment" key={c.id}>
              <span>{c.name}</span>
              <select
                className="text-field"
                aria-label={`Właściciel ${c.name}`}
                value={c.ownerId}
                disabled={busy || snapshot.combat.active}
                onChange={(e) =>
                  void command({
                    kind: 'assign',
                    requestId: createId(),
                    characterId: c.id,
                    ownerId: e.target.value,
                  })
                }
              >
                {snapshot.people
                  .filter(
                    (p) =>
                      p.id === c.ownerId || !snapshot.invites?.find((i) => i.id === p.id)?.disabled,
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {snapshot.invites?.find((i) => i.id === p.id)?.disabled
                        ? ' · dostęp cofnięty'
                        : ''}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        {!snapshot.characters.length && (
          <p className="field-note">
            Postacie pojawią się tutaj po utworzeniu lub zaakceptowaniu karty przesłanej przez
            gracza.
          </p>
        )}
      </section>
    </div>
  );
}
