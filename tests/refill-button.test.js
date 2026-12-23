// The porch's one-tap Refill button names the bags and coins the tap really takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { ITEMS } from '../js/data/items.js';
import { refillLabel } from '../js/screens/porch.js';

const T0 = Date.UTC(2027, 0, 15, 12);
const words = html => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

test('the Refill button names what the tap costs, whatever is in the pantry and the purse', () => {
  const s = E.createInitialState(T0, 7);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  const seen = { pantry: 0, fewer: 0, all: 0 };
  for (const feeder of ITEMS.filter(i => i.category === 'feeder')) for (const seedId of feeder.accepts) {
    const seed = ITEMS.find(i => i.id === seedId), price = seed.price.coins;
    if (seed.free) continue;
    for (const stock of [0, 1, 34, 150]) for (const coins of [0, price - 1, price, 2 * price, 5000]) {
      s.porch.feeder = { itemId: feeder.id, seedId, base: 0, amount: 0, baseAt: T0, flurryUntil: 0 };
      s.pantry = stock ? { [seedId]: stock } : {};
      s.coins = coins;
      const o = E.refillOptions(s, T0).find(x => x.loaded);
      if (!o.canRefill) continue;
      const label = words(refillLabel(o, s.coins));
      const { bought, price: paid } = E.actions.refillSeed(s, { seedId, autoBuy: true }, T0);
      assert.equal(label, bought ? `Refill · ${paid.coins} (${bought} bag${bought > 1 ? 's' : ''})` : 'Refill from pantry',
        `${feeder.id}, ${seedId}: ${stock} in the pantry, ${coins} coins`);
      seen[!bought ? 'pantry' : bought < o.bagsNeeded ? 'fewer' : 'all']++;
    }
  }
  assert.ok(seen.pantry && seen.fewer && seen.all, JSON.stringify(seen));
});
