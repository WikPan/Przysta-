import type { Campaign, Identity } from '../shared/model.js';
import { shopCommandSchema } from '../shared/table-tools.js';
import type { z } from 'zod';
import { ownCharacter } from './character-actions.js';
import { libraryCommand, libraryCommandSchema } from './library.js';
import { combatLog } from './combat-rules.js';
import { RuleError } from './errors.js';
const copper = (gp: number) => Math.round(gp * 100);
export function shopCommand(
  state: Campaign,
  person: Identity,
  input: z.infer<typeof shopCommandSchema>,
) {
  const shop = state.shop,
    dm = person.role === 'dm';
  if (['toggle', 'offer', 'remove', 'quote', 'approve'].includes(input.kind) && !dm)
    throw new RuleError('Sklep i ceny ustala DM.');
  if (input.kind === 'toggle') {
    shop.open = input.open ?? !shop.open;
    if (input.name) shop.name = input.name;
    return;
  }
  if (input.kind === 'offer') {
    if (!input.offer) throw new RuleError('Uzupełnij ofertę.');
    if (!shop.offers.some((o) => o.id === input.offer!.id) && shop.offers.length >= 80)
      throw new RuleError('Limit 80 ofert.');
    shop.offers = [...shop.offers.filter((o) => o.id !== input.offer!.id), input.offer];
    return;
  }
  if (input.kind === 'remove') {
    shop.offers = shop.offers.filter((o) => o.id !== input.id);
    return;
  }
  if (input.kind === 'buy') {
    if (!shop.open || state.combat.active)
      throw new RuleError('Zakupy są dostępne w otwartym sklepie poza walką.');
    const c = ownCharacter(state, person, input.characterId ?? ''),
      offer = shop.offers.find((o) => o.id === input.id);
    if (!offer || offer.stock < input.quantity) throw new RuleError('Brak towaru w tej ilości.');
    if (copper(c.money.gp) < copper(offer.priceGP) * input.quantity)
      throw new RuleError('Za mało złota.');
    if (
      shop.orders.filter((o) => o.buyerId === person.id && ['pending', 'quoted'].includes(o.status))
        .length >= 10
    )
      throw new RuleError('Najpierw rozlicz oczekujące zakupy.');
    if (shop.orders.length >= 200)
      shop.orders = shop.orders.filter((o) => ['pending', 'quoted'].includes(o.status));
    if (shop.orders.length >= 200) throw new RuleError('Najpierw rozlicz oczekujące zamówienia.');
    shop.orders.push({
      id: input.requestId,
      buyerId: person.id,
      characterId: c.id,
      offerId: offer.id,
      name: offer.name,
      quantity: input.quantity,
      unitPriceGP: offer.priceGP,
      status: 'pending',
      note: '',
    });
    return;
  }
  const order = shop.orders.find((o) => o.id === input.id);
  if (!order || (!dm && order.buyerId !== person.id))
    throw new RuleError('Nie ma takiego zamówienia.');
  if (['paid', 'cancelled'].includes(order.status))
    throw new RuleError('To zamówienie zostało już rozliczone.');
  if (input.kind === 'cancel') {
    order.status = 'cancelled';
    return;
  }
  if (input.kind === 'quote') {
    if (input.priceGP === undefined) throw new RuleError('Podaj nową cenę.');
    order.unitPriceGP = input.priceGP;
    order.note = input.note;
    order.status = 'quoted';
    return;
  }
  if (input.kind === 'accept') {
    if (order.buyerId !== person.id || order.status !== 'quoted')
      throw new RuleError('Nową cenę przyjmuje kupujący.');
    order.status = 'pending';
    return;
  }
  if (input.kind === 'approve') {
    if (!shop.open || state.combat.active || order.status !== 'pending')
      throw new RuleError('Kupujący musi przyjąć cenę, a sklep musi być otwarty poza walką.');
    const buyer = state.identities.find((p) => p.id === order.buyerId),
      c = state.characters.find((c) => c.id === order.characterId),
      offer = shop.offers.find((o) => o.id === order.offerId);
    if (
      !buyer ||
      !c ||
      (buyer.role !== 'dm' && c.ownerId !== buyer.id) ||
      !offer ||
      offer.stock < order.quantity
    )
      throw new RuleError('Oferta albo postać nie są już dostępne.');
    const total = copper(order.unitPriceGP) * order.quantity;
    if (copper(c.money.gp) < total)
      throw new RuleError('Postać nie ma już wystarczająco dużo złota.');
    libraryCommand(
      state,
      buyer,
      libraryCommandSchema.parse({
        requestId: input.requestId,
        kind: 'apply',
        characterId: c.id,
        entry: {
          id: offer.id,
          ownerId: buyer.id,
          name: offer.name,
          kind: 'item',
          data: {
            ...offer.item,
            quantity: order.quantity,
            equipped: false,
            attuned: false,
            ...(offer.weapon ? { weapon: { ...offer.weapon, equipped: false } } : {}),
          },
        },
      }),
    );
    c.money.gp = (copper(c.money.gp) - total) / 100;
    c.revision++;
    offer.stock -= order.quantity;
    order.status = 'paid';
    combatLog(
      state,
      `${c.name}: kupiono ${offer.name} × ${order.quantity} za ${(total / 100).toFixed(2)} gp.`,
      [c.id],
    );
  }
}
