// "Fill it for me" on the Studio's setup page: a ready-made spread out of what is in the pantry.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { STAGE_BY_ID } from '../js/data/items.js';
import { readyMade } from '../js/screens/studio.js';

const T0 = 1_800_000_000_000;
const score = f => (f.reason ? -Infinity : f.net + 0.3 * f.fans);
function channel(pantry = {}, stage = 'tray') {
  const s = E.createInitialState(T0, 3);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  for (let t = T0; !s.stats.visits;) E.advance(s, t += 1000);
  assert.ok(E.actions.startChannel(s, {}, s.lastTick).ok);
  s.channel.stages[stage] = 1;
  assert.ok(E.actions.setStreamLayout(s, { stageId: stage }, s.lastTick).ok);
  Object.assign(s.pantry, pantry);
  return s;
}

test('a ready-made spread needs no buying, does better than what was out, and is allowed on the stage', () => {
  for (const stage of ['tray', 'stump_spread']) for (const pantry of [{}, { sunflower: 400 }, { sunflower: 15, suet_cake: 600 }, { mealworms: 25 }]) {
    const s = channel(pantry, stage);
    s.channel.layout = s.channel.layout.map(() => null);
    const before = JSON.stringify(s), spots = readyMade(s);
    assert.equal(JSON.stringify(s), before, 'working it out changes nothing');
    assert.ok(spots && spots.length === STAGE_BY_ID[stage].n);
    assert.ok(E.streamForecast(s, { spots }).ready, 'everything is in the pantry');
    assert.ok(E.actions.setStreamLayout(s, { spots }, s.lastTick).ok);
    assert.equal(readyMade(s), null, 'nothing better the second time');
  }
});

test('a better spread of my own is left alone', () => {
  const s = channel({ sunflower: 900, suet_cake: 900, mealworms: 900 }, 'stump_spread');
  s.coins = 5000;   // enough for the treats the forecast suggests: a spread that cannot be paid for may be replaced
  let spots = readyMade(s);
  if (spots) E.actions.setStreamLayout(s, { spots }, s.lastTick);
  for (let k = 0; k < 6; k++) { const a = E.streamForecast(s, { advice: 'food' }).advice.find(x => x.spots); if (!a) break; E.actions.setStreamLayout(s, { spots: a.spots }, s.lastTick); }
  const mine = score(E.streamForecast(s));
  spots = readyMade(s);
  assert.ok(!spots || score(E.streamForecast(s, { spots })) > mine);
});
