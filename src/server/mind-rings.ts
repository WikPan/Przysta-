import type { Campaign } from '../shared/model.js';
import { itemActive } from '../shared/character-extras.js';
export function syncMindRings(state: Campaign) {
  for (const c of state.characters)
    for (const item of c.inventory) {
      if (!item.features.some((f) => f.enabled && f.mindShielding)) continue;
      const active = itemActive(item) && !c.wildShape;
      item.mindState ??= {
        invisible: false,
        allowedSenders: [],
        soul: null,
        releasedSoulId: '',
        lastLivingWearer: '',
      };
      const before = JSON.stringify(item.mindState);
      if (!active || c.lifeState === 'dead') item.mindState.invisible = false;
      if (c.lifeState !== 'dead') {
        item.mindState.releasedSoulId = '';
        item.mindState.lastLivingWearer = active ? c.id : '';
      } else {
        if (
          active &&
          item.mindState.lastLivingWearer === c.id &&
          !item.mindState.soul &&
          item.mindState.releasedSoulId !== c.id
        )
          item.mindState.soul = { actorId: c.id, ownerId: c.ownerId, name: c.name };
        item.mindState.lastLivingWearer = '';
      }
      if (before !== JSON.stringify(item.mindState)) c.revision++;
    }
}
