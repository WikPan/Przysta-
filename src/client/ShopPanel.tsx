import { useState } from 'react';
import { ShoppingBag, X, Coins, Plus, Check, MessageCircle } from 'lucide-react';
import { itemCatalog } from '../shared/item-catalog';
import { inventoryItemSchema } from '../shared/character-extras';
import { weaponSchema } from '../shared/characters';
import type { Session } from './useSession';
import { createId } from './id';
export function ShopPanel({
  session,
  selected,
  notify,
  close,
}: {
  session: Session;
  selected: string | null;
  notify: (message: string) => void;
  close: () => void;
}) {
  const s = session.snapshot!,
    shop = s.shop ?? { open: false, name: 'Sklep przy stole', offers: [], orders: [] },
    dm = s.me.role === 'dm';
  const [buyer, setBuyer] = useState(selected ?? s.characters[0]?.id ?? ''),
    [template, setTemplate] = useState(''),
    [price, setPrice] = useState(10),
    [stock, setStock] = useState(5),
    [name, setName] = useState(shop.name),
    [busy, setBusy] = useState(false),
    [amounts, setAmounts] = useState<Record<string, number>>({}),
    [quotes, setQuotes] = useState<Record<string, number>>({});
  const c = s.characters.find((c) => c.id === buyer),
    goods = [
      ...itemCatalog.map((g) => ({
        id: g.item.id,
        name: g.item.name,
        item: { ...g.item, armorProfile: g.armor ?? g.item.armorProfile },
        weapon: g.weapon,
      })),
      ...(s.compendium ?? [])
        .filter((e) => e.kind === 'item' && e.ownerId === s.me.id)
        .map((e) => ({
          id: e.id,
          name: e.name,
          item: inventoryItemSchema.parse({
            ...e.data,
            armorProfile: e.data.armor ?? e.data.armorProfile,
          }),
          weapon: e.data.weapon ? weaponSchema.parse(e.data.weapon) : undefined,
        })),
    ];
  const send = async (input: object) => {
    setBusy(true);
    try {
      await session.request('shop:command', { requestId: createId(), ...input });
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="shop-backdrop">
      <section className="shop-panel" role="dialog" aria-modal="true" aria-label="Sklep przy stole">
        <header>
          <span className="panel-emblem">
            <ShoppingBag size={24} />
          </span>
          <div>
            <small>HANDEL · WSPÓLNY STÓŁ</small>
            <h2>{shop.name}</h2>
            <p>{shop.open ? 'Sklep otwarty · zakupy zatwierdza DM' : 'Sklep jest zamknięty'}</p>
          </div>
          <button className="icon-button" aria-label="Zamknij sklep" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div className="shop-body">
          {dm && (
            <section className="shop-management">
              <h3>Stoisko DM-a</h3>
              <div className="shop-editor">
                <label>
                  Nazwa sklepu
                  <input
                    aria-label="Nazwa sklepu"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <button
                  className={`button ${shop.open ? 'secondary' : 'primary'}`}
                  disabled={busy}
                  onClick={() => void send({ kind: 'toggle', open: !shop.open, name })}
                >
                  {shop.open ? 'Zamknij sprzedaż' : 'Otwórz sklep'}
                </button>
              </div>
              <div className="shop-editor">
                <label>
                  Towar z biblioteki
                  <select
                    aria-label="Towar do sklepu"
                    value={template}
                    onChange={(e) => {
                      setTemplate(e.target.value);
                      setPrice(goods.find((g) => g.id === e.target.value)?.item.unitValueGP ?? 0);
                    }}
                  >
                    <option value="">Wybierz przedmiot…</option>
                    {goods.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Cena gp
                  <input
                    aria-label="Cena towaru"
                    type="number"
                    min={0}
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                  />
                </label>
                <label>
                  Zapas
                  <input
                    aria-label="Zapas towaru"
                    type="number"
                    min={0}
                    max={9999}
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                  />
                </label>
                <button
                  className="button secondary"
                  disabled={busy || !template}
                  onClick={() => {
                    const g = goods.find((g) => g.id === template);
                    if (g)
                      void send({
                        kind: 'offer',
                        offer: {
                          id: createId(),
                          name: g.name,
                          item: g.item,
                          weapon: g.weapon,
                          priceGP: price,
                          stock,
                        },
                      });
                  }}
                >
                  <Plus size={14} />
                  Dodaj ofertę
                </button>
              </div>
            </section>
          )}
          <div className="shop-wallet">
            <label>
              Kupująca postać
              <select
                aria-label="Postać kupująca"
                value={buyer}
                onChange={(e) => setBuyer(e.target.value)}
              >
                {s.characters
                  .filter((c) => dm || c.ownerId === s.me.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <span>
              <Coins size={18} />
              <b>{(c?.money.gp ?? 0).toFixed(2)}</b> gp
            </span>
            <button
              className="button secondary"
              disabled={!c || busy}
              onClick={async () => {
                if (c)
                  try {
                    await session.request('character:action', {
                      requestId: createId(),
                      characterId: c.id,
                      kind: 'skill',
                      key: 'persuasion',
                      mode: 'normal',
                    });
                  } catch (e) {
                    notify((e as Error).message);
                  }
              }}
            >
              <MessageCircle size={14} />
              Targuj się · Perswazja
            </button>
          </div>
          <div className="shop-goods">
            {shop.offers.map((o) => (
              <article key={o.id}>
                <div className="goods-icon">
                  <ShoppingBag size={20} />
                </div>
                <div>
                  <h3>{o.name}</h3>
                  <small>
                    {o.stock} szt. · {o.item.weight} lb / szt.
                  </small>
                  <p>{o.item.description}</p>
                </div>
                <strong>
                  {o.priceGP.toFixed(2)} <small>gp / szt.</small>
                </strong>
                <label>
                  Ilość
                  <input
                    aria-label={`Ilość zakupu ${o.name}`}
                    type="number"
                    min={1}
                    max={Math.min(99, o.stock)}
                    value={amounts[o.id] ?? 1}
                    onChange={(e) => setAmounts({ ...amounts, [o.id]: Number(e.target.value) })}
                  />
                </label>
                <button
                  className="button primary"
                  disabled={busy || !shop.open || !c || !o.stock || s.combat.active}
                  onClick={() =>
                    void send({
                      kind: 'buy',
                      id: o.id,
                      characterId: buyer,
                      quantity: amounts[o.id] ?? 1,
                    })
                  }
                >
                  Poproś o zakup
                </button>
                {dm && (
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() => void send({ kind: 'remove', id: o.id })}
                  >
                    Wycofaj ofertę
                  </button>
                )}
              </article>
            ))}
          </div>
          {!shop.offers.length && (
            <p className="empty-panel">
              {dm
                ? 'Dodaj towary z biblioteki lub swojego kompendium.'
                : 'DM przygotowuje ofertę sklepu.'}
            </p>
          )}
          <section className="shop-orders">
            <h3>{dm ? 'Zakupy i propozycje ceny' : 'Twoje zamówienia'}</h3>
            {shop.orders
              .slice(-30)
              .reverse()
              .map((o) => (
                <article key={o.id}>
                  <div>
                    <b>
                      {o.name} × {o.quantity}
                    </b>
                    <small>
                      {s.characters.find((c) => c.id === o.characterId)?.name ?? 'Kupujący'} ·{' '}
                      {(o.unitPriceGP * o.quantity).toFixed(2)} gp ·{' '}
                      {
                        {
                          pending: 'Czeka na DM-a',
                          quoted: 'Nowa cena do przyjęcia',
                          paid: 'Kupiono',
                          cancelled: 'Anulowano',
                        }[o.status]
                      }
                    </small>
                    {o.note && <p>{o.note}</p>}
                  </div>
                  {['pending', 'quoted'].includes(o.status) && (
                    <div className="order-actions">
                      {dm && (
                        <>
                          <label>
                            Cena za sztukę
                            <input
                              aria-label={`Nowa cena ${o.id}`}
                              type="number"
                              min={0}
                              step="0.01"
                              value={quotes[o.id] ?? o.unitPriceGP}
                              onChange={(e) =>
                                setQuotes({ ...quotes, [o.id]: Number(e.target.value) })
                              }
                            />
                          </label>
                          <button
                            className="button secondary"
                            disabled={busy}
                            onClick={() =>
                              void send({
                                kind: 'quote',
                                id: o.id,
                                priceGP: quotes[o.id] ?? o.unitPriceGP,
                              })
                            }
                          >
                            Zaproponuj cenę
                          </button>
                          <button
                            className="button primary"
                            disabled={busy || o.status !== 'pending' || !shop.open}
                            onClick={() => void send({ kind: 'approve', id: o.id })}
                          >
                            <Check size={13} />
                            Zatwierdź zakup
                          </button>
                        </>
                      )}
                      {o.buyerId === s.me.id && o.status === 'quoted' && (
                        <button
                          className="button primary"
                          disabled={busy}
                          onClick={() => void send({ kind: 'accept', id: o.id })}
                        >
                          Przyjmij nową cenę
                        </button>
                      )}
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() => void send({ kind: 'cancel', id: o.id })}
                      >
                        Anuluj
                      </button>
                    </div>
                  )}
                </article>
              ))}
          </section>
        </div>
        <footer>
          <Coins size={14} />
          Złoto i towar zmieniają się razem dopiero po zatwierdzeniu uzgodnionego zakupu.
        </footer>
      </section>
    </div>
  );
}
