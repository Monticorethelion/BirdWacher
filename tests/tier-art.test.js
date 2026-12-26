// A fixed-up porch piece shows its level in its own art (no star tag on the porch).
import test from 'node:test';
import assert from 'node:assert/strict';
import { itemSVG } from '../js/art/items.js';
import { ITEMS } from '../js/data/items.js';

const norm = svg => svg.replace(/pbi\d+/g, 'pbi');
const decor = ITEMS.filter(i => i.category === 'furniture' || i.category === 'toy').map(i => i.id);

test('every piece that takes fix-ups looks different at each level, and plain at level 0', () => {
  assert.equal(decor.length, 19);
  for (const id of decor) for (const opt of [{}, { placed: true, timeOfDay: 'night' }]) {
    const looks = [0, 1, 2, 3].map(tier => norm(itemSVG(id, { ...opt, tier })));
    assert.equal(looks[0], norm(itemSVG(id, opt)), `${id}: level 0 is the plain piece`);
    assert.equal(new Set(looks).size, 4, `${id}: four different looks`);
    for (let t = 1; t <= 3; t++) assert.ok(looks[t].length > looks[t - 1].length, `${id}: level ${t} adds to level ${t - 1}`);
  }
});

test('feeders, seed and camera gear ignore a level, and odd levels are clamped', () => {
  for (const id of ['tray_feeder', 'mixed_seed', 'phone_cam']) assert.equal(norm(itemSVG(id, { tier: 3 })), norm(itemSVG(id)));
  assert.equal(norm(itemSVG('pinwheel', { tier: 9 })), norm(itemSVG('pinwheel', { tier: 3 })));
  assert.equal(norm(itemSVG('pinwheel', { tier: -2 })), norm(itemSVG('pinwheel')));
});
