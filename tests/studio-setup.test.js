// "Fill it for me" on the Studio's setup page: a ready-made spread out of what is in the pantry.
// And "Go live again" on the recap: what it can pay with.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { STAGE_BY_ID } from '../js/data/items.js';
import { readyMade, recapHTML } from '../js/screens/studio.js';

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

test('going live again can be paid with what is in the tip jar', () => {
  const s = channel({ sunflower: 400 });
  const spots = s.channel.layout.map(() => ({ seedId: 'sunflower', scoops: 2 }));
  assert.ok(E.actions.setStreamLayout(s, { spots }, s.lastTick).ok);
  assert.ok(E.actions.goLive(s, {}, s.lastTick).ok);
  assert.ok(E.actions.endStream(s, {}, s.lastTick).ok);
  s.pantry = {};
  const price = E.streamForecast(s).buyPrice.coins;
  const recap = (coins, jar) => {
    s.coins = coins; s.channel.bank = jar;
    const html = recapHTML(s, s.channel.recap);
    return { off: /data-act="again" disabled/.test(html), note: html.match(/st-againnote">([^<]*)/)[1] };
  };
  for (const [coins, jar] of [[3, price - 3], [0, price], [price, 0]]) {
    const r = recap(coins, jar);
    assert.equal(r.off, false, `${coins} coins and ${jar} in the jar pay for ${price}`);
    assert.ok(r.note.includes(`for ${price} coins`), r.note);
  }
  for (const [coins, jar] of [[3, price - 4], [3, price - 3.5], [0, 0]]) {
    const r = recap(coins, jar);
    assert.equal(r.off, true, `${coins} coins and ${jar} in the jar do not pay for ${price}`);
    assert.ok(r.note.startsWith('Not enough coins'), r.note);
  }
  // the button's own steps: tip out the jar, then go live
  recap(3, price - 3);
  assert.ok(E.actions.claimChannel(s, {}, s.lastTick).ok);
  assert.ok(E.actions.goLive(s, { autoBuy: true }, s.lastTick).ok);
  assert.equal(s.coins, 0);
});
