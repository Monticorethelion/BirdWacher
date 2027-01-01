// The feeder livestream: pantry and bulk seed, the stage layout and its forecast, live streams (offline too),
// clips, recaps, stages and the channel's milestones.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRD_BY_ID } from '../js/data/birds.js';
import { ITEM_BY_ID, PANTRY_LEVELS, STAGE_BY_ID, TREAT_BY_ID, VESSEL_BY_ID, LOCATION_BY_ID, STREAM_LOCATIONS, STREAM_LAYERS } from '../js/data/items.js';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0).ok, true);
  return s;
}
/** A game with its channel started (after the first porch visit). */
function channel(seed = 1, regionId) {
  const s = start(seed, regionId);
  let t = T0;
  while (!s.stats.visits) { t += 1000; E.advance(s, t); }
  assert.equal(E.actions.startChannel(s, {}, t).ok, true);
  return s;
}
const fill = (stageId, cell) => new Array(STAGE_BY_ID[stageId].n).fill(null).map(() => (cell ? { ...cell } : null));
/** Advance in 1-minute steps until the stream ends; returns the streamEnded event and every event seen. */
function runStream(s, maxH = 30) {
  const seen = [];
  for (let t = s.lastTick + MIN; t <= s.lastTick + maxH * HOUR; t += MIN) {
    for (const ev of E.advance(s, t)) { seen.push(ev); if (ev.type === 'streamEnded') return { end: ev, seen }; }
  }
  assert.fail('the stream never ended');
}

test('pantry: capacity, bulk sizes are cheaper per unit, crates need the shed, upgrades', () => {
  const s = start(2);
  s.coins = 9000; s.trinkets = 100; s.feathers = 10;
  const sizes = E.seedSizes(s, 'sunflower');
  assert.deepEqual(sizes.map(x => x.sizeId), ['bag', 'sack', 'crate']);
  assert.ok(sizes[0].perUnit > sizes[1].perUnit && sizes[1].perUnit > sizes[2].perUnit, 'bigger is cheaper per unit');
  assert.equal(sizes[2].locked, true);
  assert.deepEqual(E.seedPrice('sunflower', 'sack', 2), { coins: Math.round(24 * 5 * 0.85) * 2 });
  assert.equal(E.seedPrice('mixed_seed', 'bag'), null);
  assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', size: 'barrel' }, T0).error, 'unknown_size');
  assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', size: 'crate' }, T0).error, 'size_locked');
  const r = E.actions.buyItem(s, { itemId: 'sunflower', size: 'sack' }, T0);
  assert.equal(r.ok, true); assert.equal(r.units, 500); assert.equal(s.pantry.sunflower, 500);
  assert.equal(E.pantryInfo(s).free, PANTRY_LEVELS[0].capacity - 500);
  const full = E.actions.buyItem(s, { itemId: 'nyjer', size: 'sack' }, T0);
  assert.deepEqual([full.error, full.room], ['pantry_full', 100]);
  assert.equal(E.actions.buyItem(s, { itemId: 'nyjer' }, T0).ok, true, 'a bag still fits');
  // shelves
  const coins = s.coins;
  const up = E.actions.upgradePantry(s, {}, T0);
  assert.equal(up.ok, true); assert.equal(s.pantryLevel, 1); assert.equal(s.coins, coins - PANTRY_LEVELS[1].price.coins);
  assert.equal(E.actions.upgradePantry(s, {}, T0).ok, true);
  assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', size: 'crate' }, T0).ok, true);
  assert.equal(E.actions.upgradePantry(s, {}, T0).ok, true);
  assert.equal(E.actions.upgradePantry(s, {}, T0).error, 'max_level');
  assert.equal(E.pantryInfo(s).next, null);
  // the porch feeder still draws from the pantry first
  const before = s.pantry.sunflower;
  const fill = E.actions.refillSeed(s, { seedId: 'sunflower' }, T0);
  assert.equal(fill.bought, 0); assert.equal(s.pantry.sunflower, before - fill.added);
});

test('treats: bought for coins, a shelf of 9 each', () => {
  const s = start(3);
  s.coins = 2000;
  assert.equal(E.actions.buyTreat(s, { treatId: 'cake' }, T0).error, 'unknown_treat');
  assert.equal(E.actions.buyTreat(s, { treatId: 'seed_bell', qty: 0 }, T0).error, 'bad_quantity');
  assert.equal(E.actions.buyTreat(s, { treatId: 'seed_bell', qty: 8 }, T0).ok, true);
  assert.equal(E.actions.buyTreat(s, { treatId: 'seed_bell', qty: 2 }, T0).error, 'shelf_full');
  assert.equal(s.coins, 2000 - 8 * TREAT_BY_ID.seed_bell.price.coins);
  s.coins = 10;
  assert.equal(E.actions.buyTreat(s, { treatId: 'grub_log' }, T0).error, 'cannot_afford');
});

test('going live: refusals, the pantry pays for the stage, the stream runs until the seed is eaten', () => {
  const s = start(4);
  assert.equal(E.actions.goLive(s, {}, T0).error, 'not_started');
  let t = T0; while (!s.stats.visits) { t += 1000; E.advance(s, t); }
  E.actions.startChannel(s, { name: 'Rail Cam' }, t);
  assert.deepEqual(s.channel.layout, fill('tray', { seedId: 'mixed_seed', scoops: 2 }), 'a starter tray of free seed');
  assert.equal(E.actions.setStreamLayout(s, { spots: [null] }, t).error, 'bad_layout');
  assert.equal(E.actions.setStreamLayout(s, { stageId: 'log_table' }, t).error, 'stage_locked');
  assert.equal(E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'gravel' }) }, t).error, 'bad_layout');
  assert.equal(E.actions.setStreamLayout(s, { spots: fill('tray', null) }, t).ok, true);
  assert.equal(E.actions.goLive(s, {}, t).error, 'empty_layout');
  // nectar: no eastern bird on the home list eats... the hummingbird and the oriole do; hide them, then nobody comes
  E.actions.setBirdVisible(s, { speciesId: 'ruby_throated_hummingbird', enabled: false }, t);
  E.actions.setBirdVisible(s, { speciesId: 'baltimore_oriole', enabled: false }, t);
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'nectar', scoops: 1 }) }, t);
  assert.equal(E.streamForecast(s).reason, 'no_guests');
  assert.equal(E.actions.goLive(s, {}, t).error, 'no_guests');
  // sunflower and mealworms, not in the pantry
  E.actions.setStreamLayout(s, { spots: [{ seedId: 'sunflower', scoops: 3 }, { seedId: 'sunflower', scoops: 3 }, { seedId: 'mealworms', scoops: 1 }, { seedId: 'mixed_seed', scoops: 3 }] }, t);
  const f = E.streamForecast(s);
  assert.deepEqual(f.units, { sunflower: 60, mealworms: 10, mixed_seed: 30 });
  assert.deepEqual(f.missing, { sunflower: 60, mealworms: 10 });
  assert.equal(f.buyPrice.coins, 24 + 52);
  const no = E.actions.goLive(s, {}, t);
  assert.equal(no.error, 'no_stock'); assert.deepEqual(no.missing, { sunflower: 60, mealworms: 10 });
  s.coins = 50;
  assert.equal(E.actions.goLive(s, { autoBuy: true }, t).error, 'cannot_afford');
  s.coins = 500;
  const live = E.actions.goLive(s, { autoBuy: true }, t);
  assert.equal(live.ok, true);
  assert.equal(s.coins, 500 - 76);
  assert.deepEqual(s.pantry, { sunflower: 40, mealworms: 90 }, 'the spare of each bag stays in the pantry');
  assert.equal(E.actions.goLive(s, {}, t).error, 'already_live');
  assert.ok(live.estMs > 30 * MIN && live.estMs < 12 * HOUR, `estimate ${live.estMs / HOUR} h`);
  assert.equal(E.channelInfo(s).live, true);
  assert.ok(E.channelInfo(s).ratePerHour > 0, 'ad money while live');
  const subs0 = s.channel.subscribers;
  const { end, seen } = runStream(s);
  const guests = seen.filter(e => e.type === 'streamGuest');
  assert.ok(guests.length >= 10, `${guests.length} guests`);
  for (const g of guests) assert.ok(BIRD_BY_ID[g.speciesId].diet.some(d => d === g.cell.seedId), 'every guest eats what it landed on');
  assert.ok(guests.some(g => g.cell.seedId === 'mealworms') || BIRD_BY_ID.carolina_wren);
  const r = end.recap;
  assert.equal(r.reason, 'eaten');
  assert.equal(r.guestCount, guests.length);
  assert.ok(r.peak >= 3 && r.coins >= 1 && r.subs > 0);
  assert.ok(s.channel.subscribers > subs0);
  assert.equal(s.channel.live, null);
  assert.equal(E.channelInfo(s).ratePerHour, 0, 'no ad money off air');
  assert.equal(s.channel.recap, r); assert.equal(E.channelInfo(s).recapWaiting, true);
  assert.ok(r.durationMs > live.estMs / 3 && r.durationMs < live.estMs * 3, `${r.durationMs / HOUR} h vs estimate ${live.estMs / HOUR} h`);
  // the jar holds the takings and the clip bonus
  assert.equal(Math.floor(s.channel.bank), r.total);
  const before = s.coins;
  assert.equal(E.actions.claimChannel(s, {}, s.lastTick).coins, r.total);
  assert.equal(s.coins, before + r.total);
  assert.equal(E.actions.claimChannel(s, {}, s.lastTick).error, 'nothing_to_claim');
  assert.equal(E.actions.dismissStreamRecap(s, {}, s.lastTick).ok, true);
  assert.equal(E.actions.dismissStreamRecap(s, {}, s.lastTick).error, 'no_recap');
  // "set up again (same layout)": the draft is still there
  assert.equal(E.actions.goLive(s, { autoBuy: true }, s.lastTick).ok, true);
});

test('an offline stream: one big jump gives exactly the same stream as minute-by-minute play', () => {
  for (const seed of [5, 6]) {
    const a = channel(seed), b = channel(seed);
    for (const s of [a, b]) {
      s.coins = 1000;
      E.actions.setStreamLayout(s, { spots: [{ seedId: 'sunflower', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'nyjer', scoops: 2 }, { seedId: 'sunflower', scoops: 3 }] }, s.lastTick);
      assert.equal(E.actions.goLive(s, { autoBuy: true }, s.lastTick).ok, true);
    }
    const end = a.lastTick + 2 * DAY;
    const away = E.advance(a, end);
    for (let t = b.lastTick + MIN; t <= end; t += MIN) E.advance(b, t);
    E.advance(b, end);
    const strip = s => { const c = JSON.parse(JSON.stringify(s)); c.away = null; return c; };
    assert.deepEqual(strip(a), strip(b));
    assert.equal(a.channel.live, null, 'the stream ended while the app was closed');
    assert.ok(a.channel.recap && a.channel.recap.guestCount > 0);
    const recap = away.find(e => e.type === 'awayRecap').recap;
    assert.equal(recap.streams.length, 1);
    assert.equal(recap.streams[0].total, a.channel.recap.total);
    // and the save survives a save/load round trip mid-stream
    const c = channel(seed + 10);
    E.actions.goLive(c, {}, c.lastTick);
    E.advance(c, c.lastTick + 20 * MIN);
    assert.ok(c.channel.live);
    assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(c))), JSON.parse(JSON.stringify(c)));
  }
});

test('more seed, longer stream; ending early sends the leftovers back to the pantry', () => {
  const lengths = [];
  for (const scoops of [1, 3]) {
    let total = 0;
    for (const seed of [21, 22, 23]) {
      const s = channel(seed);
      E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops }) }, s.lastTick);
      E.actions.goLive(s, {}, s.lastTick);
      total += runStream(s).end.recap.durationMs;
    }
    lengths.push(total / 3);
  }
  assert.ok(lengths[1] > lengths[0] * 2, `1 scoop ${lengths[0] / HOUR} h, 3 scoops ${lengths[1] / HOUR} h`);
  const s = channel(24);
  s.pantry.sunflower = 120;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'sunflower', scoops: 3 }) }, s.lastTick);
  E.actions.goLive(s, {}, s.lastTick);
  assert.equal(s.pantry.sunflower, undefined);
  E.advance(s, s.lastTick + 10 * MIN);
  const left = E.streamInfo(s, s.lastTick).unitsLeft;
  const r = E.actions.endStream(s, {}, s.lastTick);
  assert.equal(r.ok, true); assert.equal(r.recap.reason, 'stopped');
  assert.equal(s.pantry.sunflower, r.recap.returned.sunflower);
  assert.ok(Math.abs(s.pantry.sunflower - left) <= 4);
  assert.equal(E.actions.endStream(s, {}, s.lastTick).error, 'not_live');
});

test('the layout decides who comes: each food its own guests, patches, variety and a centrepiece', () => {
  const s = channel(30, 'outback_station');
  s.channel.stages.stump_spread = 1;
  const who = cell => E.streamForecast(s, { stageId: 'tray', spots: fill('tray', cell) }).guests.map(g => g.speciesId);
  const nyjer = who({ seedId: 'nyjer', scoops: 2 });
  for (const id of nyjer) assert.ok(BIRD_BY_ID[id].diet.includes('nyjer'));
  const worms = who({ seedId: 'mealworms', scoops: 2 });
  assert.notDeepEqual(nyjer.sort(), worms.sort(), 'different seed, different guests');
  // clustering: the same 3 sunflower nooks side by side in one vessel beat the same food spread over two vessels
  // (both front vessels the same kind here, so only the patch differs)
  const rig = { vessels: ['clay_pot', 'clay_pot', 'clay_pot', 'bark_canoe', 'bark_canoe'] };
  const at = list => fill('stump_spread', null).map((_, i) => (list.includes(i) ? { seedId: 'sunflower', scoops: 1 } : null));
  for (const [a, b] of [[3, 4], [4, 5], [5, 6], [6, 7], [7, 8]]) assert.ok(E.stageNeighbours('stump_spread', a).includes(b), `${a}-${b} side by side`);
  const patch = E.streamForecast(s, { stageId: 'stump_spread', spots: at([3, 4, 5]), rig });
  const apart = E.streamForecast(s, { stageId: 'stump_spread', spots: at([3, 5, 7]), rig });
  const rate = (f, id) => f.guests.find(g => g.speciesId === id)?.rate || 0;
  const sunEater = patch.guests[0].speciesId;
  assert.ok(rate(patch, sunEater) > rate(apart, sunEater) * 1.1, `${rate(patch, sunEater)} vs ${rate(apart, sunEater)}`);
  assert.ok(patch.sameEdges > 0 && apart.sameEdges === 0);
  // variety and a centrepiece treat raise the appeal and the rare-guest odds
  const plain = E.streamForecast(s, { stageId: 'stump_spread', spots: fill('stump_spread', { seedId: 'sunflower', scoops: 2 }) });
  const mixed = fill('stump_spread', null).map((_, i) => ({ seedId: ['sunflower', 'mealworms', 'suet_cake'][i % 3], scoops: 2 }));
  const varied = E.streamForecast(s, { stageId: 'stump_spread', spots: mixed });
  const centre = mixed.slice(); centre[STAGE_BY_ID.stump_spread.centre[0]] = { treatId: 'grub_log' };
  const star = E.streamForecast(s, { stageId: 'stump_spread', spots: centre });
  assert.ok(varied.appeal > plain.appeal && star.appeal > varied.appeal);
  assert.equal(star.centrepiece, true);
  const rareRate = f => f.guests.filter(g => g.rarity >= 3).reduce((a, g) => a + g.rate, 0);
  assert.ok(rareRate(star) > rareRate(varied) * 1.2);
  assert.ok(['quiet', 'pleasant', 'lively', 'buzzing', 'irresistible'].includes(star.appealWord));
  assert.ok(Array.isArray(plain.tips) && Array.isArray(plain.advice));
});

test('different seed, different show: mealworms bring hype, nyjer a calm chat, nectar the clips', () => {
  const run = (seedId, seeds, region = 'eastern_backyard') => {
    const out = { subsPerGuest: 0, tipsPerGuest: 0, clips: 0, guests: 0 };
    for (const seed of seeds) {
      const s = channel(seed, region);
      s.pantry[seedId] = 1000;
      E.actions.setStreamLayout(s, { spots: fill('tray', { seedId, scoops: 3 }) }, s.lastTick);
      assert.equal(E.actions.goLive(s, {}, s.lastTick).ok, true, seedId);
      const r = runStream(s, 60).end.recap;
      out.guests += r.guestCount; out.subsPerGuest += r.subs; out.tipsPerGuest += r.coins; out.clips += r.clips.filter(c => c.kind !== 'first').length;
    }
    out.subsPerGuest /= out.guests; out.tipsPerGuest /= out.guests;
    return out;
  };
  const sun = run('sunflower', [40, 41, 42]), worms = run('mealworms', [40, 41, 42]);
  assert.ok(worms.subsPerGuest > sun.subsPerGuest * 1.3, `mealworms ${worms.subsPerGuest} vs sunflower ${sun.subsPerGuest} fans per guest`);
  assert.ok(ITEM_BY_ID.nyjer.show.tips > ITEM_BY_ID.sunflower.show.tips && ITEM_BY_ID.nectar.show.clip > 2 * ITEM_BY_ID.sunflower.show.clip);
  const nectar = run('nectar', [43, 44, 45]);
  assert.ok(nectar.guests > 0);
  assert.ok(nectar.clips / nectar.guests > sun.clips / sun.guests, 'hummingbirds make clips');
});

test('stages unlock with fans and coins; the layout carries over', () => {
  const s = channel(50);
  s.channel.layout = [{ seedId: 'sunflower', scoops: 1 }, { seedId: 'nyjer', scoops: 2 }, { seedId: 'mixed_seed', scoops: 3 }, null];
  assert.equal(E.actions.unlockStage(s, { stageId: 'stage_door' }, s.lastTick).error, 'unknown_stage');
  assert.equal(E.actions.unlockStage(s, { stageId: 'tray' }, s.lastTick).error, 'already_unlocked');
  const need = E.actions.unlockStage(s, { stageId: 'log_table' }, s.lastTick);
  assert.deepEqual([need.error, need.subs], ['needs_subscribers', 40]);
  s.channel.subscribers = 45; s.coins = 100;
  assert.equal(E.stageOptions(s).find(o => o.stageId === 'log_table').reason, 'cannot_afford');
  assert.equal(E.actions.unlockStage(s, { stageId: 'log_table' }, s.lastTick).error, 'cannot_afford');
  s.coins = 500;
  assert.equal(E.stageOptions(s).find(o => o.stageId === 'log_table').canUnlock, true);
  assert.equal(E.actions.unlockStage(s, { stageId: 'log_table' }, s.lastTick).ok, true);
  assert.equal(s.coins, 500 - STAGE_BY_ID.log_table.price.coins);
  assert.equal(s.channel.stage, 'log_table');
  // carried over layer by layer: the back nook onto the back shelf, the front nooks onto the front vessel;
  // the new nooks come heaped with free mixed seed, so the bigger setup never looks emptier than the old one
  const pre = { seedId: 'mixed_seed', scoops: E.TUNING.stream.prefillScoops };
  assert.deepEqual(s.channel.layout, [{ seedId: 'sunflower', scoops: 1 }, pre, { seedId: 'nyjer', scoops: 2 }, { seedId: 'mixed_seed', scoops: 3 }, pre, pre]);
  assert.ok(s.channel.layout.every(Boolean), 'every nook of the new setup holds food');
  // the new stage came with its vessels
  assert.deepEqual(E.setupInfo(s).rig.vessels, STAGE_BY_ID.log_table.slots.map(sl => sl.v));
  assert.equal(E.actions.setStreamLayout(s, { stageId: 'tray' }, s.lastTick).ok, true);
  assert.equal(s.channel.layout.length, 4);
});

test('channel: fans come from stream guests (not porch visits) and photos; milestones pay in order; gear multiplies', () => {
  const plain = channel(60), geared = channel(60);
  geared.owned.streaming_kit = 1; geared.owned.parabolic_mic = 1;
  assert.ok(Math.abs(E.channelInfo(geared).gearMult - 1.9) < 1e-9);
  const idle = plain.channel.subscribers;
  E.advance(plain, plain.lastTick + 4 * HOUR);
  E.advance(geared, geared.lastTick + 4 * HOUR);
  assert.equal(plain.channel.subscribers, idle, 'off air, porch visits bring no fans');
  const got = [];
  for (const s of [plain, geared]) {
    for (let i = 0; i < 25; i++) {
      E.actions.goLive(s, {}, s.lastTick);
      for (const ev of runStream(s).seen) if (ev.type === 'milestone' && s === plain) got.push(ev);
      E.advance(s, s.lastTick + 30 * MIN);
    }
  }
  assert.ok(geared.channel.subscribers > 1.5 * plain.channel.subscribers, `${geared.channel.subscribers} vs ${plain.channel.subscribers}`);
  assert.ok(got.length >= 3, `${got.length} milestones`);
  assert.deepEqual(got.map(e => e.subscribers), E.TUNING.milestones.slice(0, got.length).map(m => m.subs));
  assert.equal(E.channelInfo(plain).nextMilestone.subs, E.TUNING.milestones[got.length].subs);
});

test('a good layout fills the stage: flocks, short visits, birds hopping between dishes they eat', () => {
  const sample = (s, hours) => {
    const seen = [], counts = [];
    const n = s.channel.live.spots.length;
    const until = s.lastTick + hours * HOUR;
    for (let t = s.lastTick + 5 * MIN; t <= until && s.channel.live; t += 5 * MIN) {
      for (const ev of E.advance(s, t)) seen.push(ev);
      if (!s.channel.live) break;
      const si = E.streamInfo(s, t);
      counts.push(si.birds.length);
      assert.equal(new Set(si.birds.map(b => b.spot)).size, si.birds.length, 'one bird per dish');
      for (const b of si.birds) {
        const cell = si.spots[b.spot].cell;
        const eats = cell.treatId ? TREAT_BY_ID[cell.treatId].eats : [cell.seedId];
        assert.ok(eats.some(e => BIRD_BY_ID[b.speciesId].diet.includes(e)), `${b.speciesId} on ${JSON.stringify(cell)}`);
      }
      assert.ok(si.birds.length <= n);
    }
    return { seen, avg: counts.reduce((a, b) => a + b, 0) / counts.length, max: Math.max(...counts) };
  };
  // the 12-dish buffet with sunflower, nyjer, mixed seed and a grub log: busy for hours, not a still life
  const s = channel(70);
  s.channel.subscribers = 1500; s.channel.stages.garden_buffet = 1; s.coins = 5000;
  const L = fill('garden_buffet', { seedId: 'mixed_seed', scoops: 3 });
  for (const i of [0, 1, 4]) L[i] = { seedId: 'sunflower', scoops: 3 };
  for (const i of [2, 3, 7]) L[i] = { seedId: 'nyjer', scoops: 3 };
  L[5] = { treatId: 'grub_log' };
  E.actions.setStreamLayout(s, { stageId: 'garden_buffet', spots: L }, s.lastTick);
  const f = E.streamForecast(s);
  assert.ok(f.peakOnStage >= 5, `forecast ${f.peakOnStage} birds on stage`);
  assert.equal(E.actions.goLive(s, { autoBuy: true }, s.lastTick).ok, true);
  const buffet = sample(s, 5);
  assert.ok(buffet.avg >= 5, `buffet: ${buffet.avg.toFixed(2)} birds on the stage on average over 5 h`);
  assert.ok(buffet.max >= 9);
  const flocks = buffet.seen.filter(e => e.type === 'streamGuest' && e.flock >= 2);
  assert.ok(flocks.length >= 10, `${flocks.length} flock arrivals`);
  for (const e of flocks) assert.ok(E.streamFlock(BIRD_BY_ID[e.speciesId]) >= e.flock);
  const hops = buffet.seen.filter(e => e.type === 'streamHop');
  assert.ok(hops.length >= 10, `${hops.length} hops`);
  for (const e of hops) assert.ok(E.stageNeighbours('garden_buffet', e.from).includes(e.to), 'hops go next door');
  assert.ok(E.streamInfo(s, s.lastTick).log.length > 0, 'the stage keeps a log for the chat');
  // even the little starter tray of free mixed seed usually has two or three birds on it
  const t = channel(71);
  E.actions.goLive(t, {}, t.lastTick);
  const tray = sample(t, 2);
  assert.ok(tray.avg >= 2, `tray: ${tray.avg.toFixed(2)} birds on average`);
  // rare birds never come in flocks
  for (const b of Object.values(BIRD_BY_ID)) if (b.rarity >= 3) assert.equal(E.streamFlock(b), 1);
});

test('a dead layout: an honest forecast, and the viewers drift off instead of a day of empty stage', () => {
  const s = channel(80);
  s.coins = 1000;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'nectar', scoops: 2 }) }, s.lastTick);
  const f = E.streamForecast(s);
  assert.equal(f.reason, null);
  assert.ok(f.perHour < 1);
  assert.ok(f.warnings.some(w => w.kind === 'dead' && /Hummingbird/.test(w.text)), JSON.stringify(f.warnings));
  assert.equal(f.clipWord, 'long shot', 'no "clip chance: high" for an empty stage');
  assert.ok(f.estMs < 6 * HOUR, `${f.estMs / HOUR} h`);
  E.actions.goLive(s, { autoBuy: true }, s.lastTick);
  const r = runStream(s, 30).end.recap;
  assert.ok(['quiet', 'eaten'].includes(r.reason));
  assert.ok(r.durationMs < 10 * HOUR, `${r.durationMs / HOUR} h`);
  assert.ok(r.returned.nectar > 0, 'the uneaten nectar goes back to the pantry');
  // a food nobody at home eats is named; a treat that costs more than the stream earns is flagged
  const s2 = channel(81);
  E.actions.setBirdVisible(s2, { speciesId: 'ruby_throated_hummingbird', enabled: false }, s2.lastTick);
  E.actions.setBirdVisible(s2, { speciesId: 'baltimore_oriole', enabled: false }, s2.lastTick);
  for (const id of ['american_robin', 'red_bellied_woodpecker']) E.actions.setBirdVisible(s2, { speciesId: id, enabled: false }, s2.lastTick); // the other orange eaters
  const idle = E.streamForecast(s2, { spots: [{ seedId: 'mixed_seed', scoops: 2 }, { seedId: 'nectar', scoops: 2 }, { seedId: 'mixed_seed', scoops: 2 }, { seedId: 'mixed_seed', scoops: 2 }] });
  assert.deepEqual(idle.idleFoods, ['nectar']);
  assert.ok(idle.warnings.some(w => w.kind === 'idle' && /nectar/.test(w.text)));
  // food that mostly spoils on an empty stage is a loss, and the forecast says so in coins
  assert.ok(f.net < 0 && f.foodCost > 0, `net ${f.net}`);
  assert.ok(f.warnings.some(w => w.kind === 'loss' && /coins short/.test(w.text)), JSON.stringify(f.warnings));
  // a treat nobody eats comes back on the shelf untouched: it is not counted as spent
  const idleTreat = E.streamForecast(s2, { spots: [{ treatId: 'fruit_wreath' }, { seedId: 'mixed_seed', scoops: 2 }, { seedId: 'mixed_seed', scoops: 2 }, { seedId: 'mixed_seed', scoops: 2 }] });
  assert.equal(idleTreat.foodCost, 0);
  assert.ok(idleTreat.warnings.some(w => w.kind === 'idle'));
  const fine = E.streamForecast(s2, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 3 }) });
  assert.deepEqual(fine.warnings, []);
  assert.ok(fine.estCoins > 0 && fine.peakOnStage > 2);
});

test('a treat barely touched goes back on the shelf; the away recap reports a stream still on air', () => {
  const s = channel(90);
  s.coins = 1000;
  E.actions.buyTreat(s, { treatId: 'seed_bell' }, s.lastTick);
  E.actions.setStreamLayout(s, { spots: [{ treatId: 'seed_bell' }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }] }, s.lastTick);
  E.actions.goLive(s, {}, s.lastTick);
  assert.equal(s.treats.seed_bell, undefined);
  E.advance(s, s.lastTick + 2 * MIN);
  const r = E.actions.endStream(s, {}, s.lastTick).recap;
  assert.deepEqual(r.treatsBack, { seed_bell: 1 });
  assert.equal(s.treats.seed_bell, 1);
  assert.ok(r.cost >= TREAT_BY_ID.seed_bell.price.coins);
  // a long time away with the stream still going: the away recap says so
  E.actions.dismissStreamRecap(s, {}, s.lastTick);
  s.pantry.sunflower = 600; s.channel.stages.stump_spread = 1;
  E.actions.setStreamLayout(s, { stageId: 'stump_spread', spots: fill('stump_spread', { seedId: 'sunflower', scoops: 3 }) }, s.lastTick);
  E.actions.goLive(s, {}, s.lastTick);
  const evs = E.advance(s, s.lastTick + 40 * MIN);
  assert.ok(s.channel.live, 'still on air');
  const away = evs.find(e => e.type === 'awayRecap')?.recap;
  assert.ok(away, 'an away recap');
  assert.ok(away.streamGuests > 0 && away.onAir && away.onAir.remainingMs > 0, JSON.stringify(away.onAir));
  assert.equal(away.onAir.guestCount, s.channel.live.guestCount);
});

// ───────────── v7: the layout is a money decision (snack fund), the forecast shows the bet, no dead tail ─────────────
/** A grown channel (5 days in, so the porch is known to the rare birds) on a given stage, money to spare. */
function grown(seed, stageId = 'tray', subs = 60) {
  const s = channel(seed);
  E.advance(s, s.lastTick + 5 * DAY);
  s.channel.subscribers = subs; s.channel.milestone = E.TUNING.milestones.length;
  s.channel.stages[stageId] = 1; s.channel.stage = stageId;
  s.coins = 100000; s.pantryLevel = 3;
  return s;
}
/** Run a layout to the end (offline, one jump an hour) and return the recap and the forecast made before going live. */
function play(seed, stageId, spots, subs) {
  const s = grown(seed, stageId, subs);
  E.actions.setStreamLayout(s, { stageId, spots }, s.lastTick);
  const f = E.streamForecast(s);
  assert.equal(E.actions.goLive(s, { autoBuy: true }, s.lastTick).ok, true);
  for (let i = 0; i < 30 && s.channel.live; i++) E.advance(s, s.lastTick + HOUR);
  assert.equal(s.channel.live, null, 'the stream ended');
  return { r: s.channel.recap, f };
}
const avg = (seeds, fn) => seeds.map(fn).reduce((a, b) => a + b, 0) / seeds.length;
const SEEDS = [1, 2, 3, 4];

test('the snack fund: viewers pay for what the guests eat on camera, never for what spoils', () => {
  const { r } = play(11, 'tray', fill('tray', { seedId: 'sunflower', scoops: 3 }));
  assert.ok(r.fed > 40, `${r.fed} units eaten`);
  // (a new channel gets the rookie help on top: at most x(1 + rookie))
  const rook = 1 + E.TUNING.stream.rookie;
  assert.ok(r.snack >= r.fed * ITEM_BY_ID.sunflower.show.pay - 1.5 && r.snack <= r.fed * ITEM_BY_ID.sunflower.show.pay * rook + 1.5, `snack ${r.snack} for ${r.fed} units`);
  assert.ok(r.coins >= r.snack + r.ads, 'tips, ads and the snack fund make up the takings');
  assert.equal(r.net, r.total - r.used);
  assert.ok(r.used > 0 && r.used <= r.cost);
  // a dish nobody eats only spoils: it pays nothing
  const s = grown(12);
  E.actions.setBirdVisible(s, { speciesId: 'ruby_throated_hummingbird', enabled: false }, s.lastTick);
  E.actions.setBirdVisible(s, { speciesId: 'baltimore_oriole', enabled: false }, s.lastTick);
  E.actions.setStreamLayout(s, { spots: [{ seedId: 'nectar', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }] }, s.lastTick);
  E.actions.goLive(s, { autoBuy: true }, s.lastTick);
  for (let i = 0; i < 30 && s.channel.live; i++) E.advance(s, s.lastTick + HOUR);
  const r2 = s.channel.recap;
  assert.ok(r2.snack <= Math.ceil(r2.fed * ITEM_BY_ID.mixed_seed.show.pay * (1 + E.TUNING.stream.rookie)) + 1, 'only the mixed seed was eaten');
});

test('every paid food beats free mixed seed in net coins when it goes to the right birds; treats pay back', () => {
  const net = spots => avg(SEEDS, seed => play(seed, 'tray', spots).r.net);
  const mixed = net(fill('tray', { seedId: 'mixed_seed', scoops: 3 }));
  for (const seedId of ['sunflower', 'nyjer', 'suet_cake']) {
    const paid = net(fill('tray', { seedId, scoops: 3 }));
    assert.ok(paid > mixed * 1.4 && paid > mixed + 15, `${seedId}: net ${paid.toFixed(1)} vs mixed seed ${mixed.toFixed(1)}`);
  }
  // a grub log in the mix: costs 55, comes out ahead of the plain sunflower-and-suet tray, with far more fans
  const plain = SEEDS.map(seed => play(seed, 'tray', [{ seedId: 'sunflower', scoops: 3 }, { seedId: 'suet_cake', scoops: 3 }, { seedId: 'suet_cake', scoops: 3 }, { seedId: 'sunflower', scoops: 3 }]).r);
  const log = SEEDS.map(seed => play(seed, 'tray', [{ seedId: 'sunflower', scoops: 3 }, { seedId: 'suet_cake', scoops: 3 }, { treatId: 'grub_log' }, { seedId: 'sunflower', scoops: 3 }]).r);
  const m = (rs, k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  assert.ok(m(log, 'net') > mixed + 15, `grub log layout net ${m(log, 'net')} vs mixed ${mixed}`);
  assert.ok(m(log, 'subs') > m(plain, 'subs') * 1.3, `fans ${m(log, 'subs')} vs ${m(plain, 'subs')}`);
});

test('the forecast is honest: run length, coins and the net land near the real stream, slow dishes included', () => {
  const layouts = [
    ['tray', fill('tray', { seedId: 'mixed_seed', scoops: 3 })],
    ['tray', fill('tray', { seedId: 'sunflower', scoops: 3 })],
    ['tray', [{ seedId: 'sunflower', scoops: 3 }, { seedId: 'suet_cake', scoops: 3 }, { treatId: 'grub_log' }, { seedId: 'sunflower', scoops: 3 }]],
    ['tray', [{ treatId: 'seed_bell' }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }]],
    ['log_table', [{ seedId: 'sunflower', scoops: 3 }, { treatId: 'grub_log' }, { seedId: 'suet_cake', scoops: 3 }, { seedId: 'sunflower', scoops: 3 }, { treatId: 'seed_bell' }, { seedId: 'suet_cake', scoops: 3 }]],
  ];
  for (const [stageId, spots] of layouts) {
    const runs = SEEDS.map(seed => play(seed, stageId, spots));
    const real = avg(runs.map((_, i) => i), i => runs[i].r.durationMs), est = runs[0].f.estMs;
    assert.ok(real / est > 0.8 && real / est < 1.3, `${stageId} ${JSON.stringify(spots.map(c => c.seedId || c.treatId))}: ${(real / HOUR).toFixed(1)} h real vs ${(est / HOUR).toFixed(1)} h forecast`);
    const coins = avg(runs.map((_, i) => i), i => runs[i].r.total), estC = runs[0].f.estCoins;
    assert.ok(coins / estC > 0.75 && coins / estC < 1.3, `coins ${coins} vs forecast ${estC}`);
  }
});

test('only scraps left: the stream wraps up instead of a long empty tail; leftovers go back', () => {
  // two sunflower dishes and two slow seed bells on the tray: once a quarter of the dishes are left the stream wraps up
  const s = grown(21);
  E.actions.setStreamLayout(s, { spots: [{ seedId: 'sunflower', scoops: 1 }, { treatId: 'seed_bell' }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'suet_cake', scoops: 3 }] }, s.lastTick);
  const f = E.streamForecast(s);
  E.actions.goLive(s, { autoBuy: true }, s.lastTick);
  let wrapAt = null, last = null;
  for (let i = 0; i < 24 * 60 && s.channel.live; i++) {
    E.advance(s, s.lastTick + MIN);
    const info = E.streamInfo(s, s.lastTick);
    if (info && info.wrapAt && !wrapAt) { wrapAt = info.wrapAt; assert.ok(info.remainingMs <= E.TUNING.stream.scrapsMs); }
    if (info) last = info;
  }
  const r = s.channel.recap;
  assert.ok(wrapAt, 'the stream started wrapping up');
  assert.equal(r.reason, 'scraps');
  assert.equal(r.endedAt, wrapAt);
  assert.ok(last.spots.filter(x => x && x.left > 0).length <= 1);
  assert.ok(r.durationMs < f.estMs * 1.3 && r.durationMs > f.estMs * 0.7, `${r.durationMs / HOUR} h vs ${f.estMs / HOUR} h`);
});

test('the forecast shows the bet: earnings, food used, net, and what it does against free mixed seed', (tt) => {
  const st0 = E.TUNING.season.straggler; E.TUNING.season.straggler = 1; tt.after(() => { E.TUNING.season.straggler = st0; });   // the tests' clock is January: no hummingbirds at the nectar
  const s = grown(31);
  const sun = E.streamForecast(s, { spots: fill('tray', { seedId: 'sunflower', scoops: 3 }) });
  assert.equal(sun.net, sun.estCoins - sun.foodCost);
  assert.equal(sun.estCoins, sun.earn.tips + sun.earn.ads + sun.earn.snack + sun.earn.clip);
  assert.ok(sun.foodCost > 0 && sun.foodCost <= sun.value.total);
  assert.equal(sun.bet.coins, 'up');
  assert.ok(sun.vsMixed.coins > 10, JSON.stringify(sun.vsMixed));
  const log = E.streamForecast(s, { spots: [{ seedId: 'sunflower', scoops: 3 }, { seedId: 'suet_cake', scoops: 3 }, { treatId: 'grub_log' }, { seedId: 'sunflower', scoops: 3 }] });
  assert.equal(log.bet.fans, 'up');
  const plain = E.streamForecast(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 3 }) });
  assert.equal(plain.vsMixed, null); assert.equal(plain.bet, null); assert.equal(plain.foodCost, 0);
  // the clip word tells layouts apart: a plain tray is not "high", a rare guest's food is
  assert.notEqual(plain.clipWord, 'high');
  const nectar = E.streamForecast(s, { spots: [{ seedId: 'nectar', scoops: 3 }, { seedId: 'orange_halves', scoops: 3 }, { seedId: 'mealworms', scoops: 3 }, { seedId: 'nectar', scoops: 3 }] });
  assert.ok(nectar.rareChance > plain.rareChance);
  assert.ok(['good', 'high'].includes(nectar.clipWord), nectar.clipWord);
});

test('a slow dish is explained by its real cause: slow to eat, or few birds want it', () => {
  const s = grown(41, 'log_table');
  const bell = E.streamForecast(s, { spots: [{ seedId: 'mixed_seed', scoops: 1 }, { treatId: 'seed_bell' }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'mixed_seed', scoops: 1 }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'mixed_seed', scoops: 1 }] });
  const w = bell.warnings.find(x => x.kind === 'slow');
  assert.ok(w, JSON.stringify(bell.warnings));
  assert.match(w.text, /seed bell is slow to eat/);
  assert.doesNotMatch(w.text, /Few of my birds/);
  const nyjer = E.streamForecast(s, { spots: [{ seedId: 'mixed_seed', scoops: 1 }, { seedId: 'nyjer', scoops: 3 }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'mixed_seed', scoops: 1 }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'mixed_seed', scoops: 1 }] });
  const w2 = nyjer.warnings.find(x => x.kind === 'slow');
  if (w2) assert.match(w2.text, /Few of my birds go for the nyjer \(only the American Goldfinch and the Indigo Bunting\)/);
});

// ---------- the feeder cam (v8): vessels on two layers, decor, locations, critters ----------
/** A channel with coins, fans and every journal bird met, on the given setup. */
function rich(seed, subs = 2000) {
  const s = channel(seed);
  s.coins = 50000; s.trinkets = 500; s.feathers = 50; s.channel.subscribers = subs;
  for (const id of s.homeList) { s.journal[id] ||= { seenHome: true, seenAway: false, visits: 1, firstSeenAt: T0, firstSeenAwayAt: null, lastSeenAt: T0, keepsakeAt: null, photos: [], photoCount: 0, bestQuality: 0 }; s.journal[id].seenHome = true; }
  return s;
}
const keyNums = f => [f.perHour, f.net, f.fans, f.rareChance, f.estMs, f.appeal].map(v => Math.round(v * 1000) / 1000);

test('feeder cam: a vessel\'s shape and its layer change who comes, and the forecast shows it', () => {
  const s = rich(41);
  const t = s.lastTick;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 2 }) }, t);
  const canoe = E.streamForecast(s);
  assert.equal(E.actions.buyVessel(s, { vesselId: 'walnut_row' }, t).ok, true);
  assert.equal(E.actions.setStreamRig(s, { vessels: ['clay_pot', 'walnut_row'] }, t).ok, true);
  const walnut = E.streamForecast(s);
  assert.ok(walnut.styles.perch > canoe.styles.perch, 'the walnut row suits perchers more than the canoe');
  assert.ok(walnut.styles.ground < canoe.styles.ground);
  assert.notDeepEqual(keyNums(walnut), keyNums(canoe));
  // the same small vessel suits clingers more on the back shelf than at the front
  const info = E.setupInfo(s, 'log_table');
  assert.ok(STREAM_LAYERS.back.cling > STREAM_LAYERS.front.cling && STREAM_LAYERS.front.ground > STREAM_LAYERS.back.ground);
  for (const sl of info.slots) if (sl.vessel) assert.equal(sl.suits.cling, VESSEL_BY_ID[sl.vesselId].suits.cling * STREAM_LAYERS[sl.layer].cling);
});

test('feeder cam: buying vessels and crafting the rig are validated', () => {
  const s = channel(42);
  const t = s.lastTick;
  assert.equal(E.actions.buyVessel(s, { vesselId: 'plastic_tub' }, t).error, 'unknown_vessel');
  assert.equal(E.actions.buyVessel(s, { vesselId: 'turtle_basin' }, t).error, 'needs_subscribers');
  s.channel.subscribers = 30; s.coins = 0;
  assert.equal(E.actions.buyVessel(s, { vesselId: 'river_dish' }, t).error, 'cannot_afford');
  s.coins = 1000;
  for (let k = 0; k < 4; k++) assert.equal(E.actions.buyVessel(s, { vesselId: 'river_dish' }, t).ok, true);
  assert.equal(E.actions.buyVessel(s, { vesselId: 'river_dish' }, t).error, 'max_owned');
  assert.equal(E.actions.setStreamRig(s, { vessels: ['river_dish', 'clay_pot'] }, t).error, 'bad_rig', 'a big vessel never goes in a small slot');
  assert.equal(E.actions.setStreamRig(s, { vessels: ['clay_pot'] }, t).error, 'bad_rig');
  assert.equal(E.actions.setStreamRig(s, { vessels: ['clay_pot', 'river_dish'] }, t).ok, true);
  assert.equal(E.actions.setStreamRig(s, { vessels: ['roof_hopper', 'river_dish'] }, t).error, 'not_enough');
  assert.equal(E.actions.buyVessel(s, { vesselId: 'roof_hopper' }, t).ok, true);
  assert.equal(E.actions.setStreamRig(s, { vessels: ['roof_hopper', 'river_dish'], roofs: ['nobody', null] }, t).error, 'unknown_bird');
  const met = s.homeList.find(id => s.journal[id] && s.journal[id].seenHome);
  assert.equal(E.actions.setStreamRig(s, { vessels: ['roof_hopper', 'river_dish'], roofs: [met, null] }, t).ok, true);
  assert.equal(s.channel.rigs.tray.roofs[0], met);
  // taking a vessel away clears the food in its nooks, and that nook can no longer be filled
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 1 }) }, t);
  assert.equal(E.actions.setStreamRig(s, { vessels: [null, 'river_dish'] }, t).ok, true);
  const back = STAGE_BY_ID.tray.slotSpots[0][0];
  assert.equal(s.channel.layout[back], null);
  assert.equal(s.channel.rigs.tray.roofs[0], null, 'no hopper, no roof bird');
  assert.equal(E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 1 }) }, t).error, 'bad_layout');
  assert.equal(E.actions.setStreamRig(s, { location: 'deep_forest' }, t).error, 'location_locked');
  assert.equal(E.actions.buyDecor(s, { decorId: 'moss_tuft' }, t).error, 'already_owned');
  assert.equal(E.actions.buyDecor(s, { decorId: 'neon_sign' }, t).error, 'unknown_decor');
});

test('feeder cam: decor and the carved sign are only for looks', () => {
  const s = rich(43);
  const t = s.lastTick;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 2 }) }, t);
  const before = E.streamForecast(s);
  for (const d of ['wildflowers', 'wood_sign']) assert.equal(E.actions.buyDecor(s, { decorId: d }, t).ok, true);
  assert.equal(E.actions.setStreamRig(s, { decor: ['wildflowers', 'wood_sign', 'moss_tuft'], sign: 'Free seeds!' }, t).ok, true);
  assert.equal(s.channel.sign, 'Free seeds!');
  const after = E.streamForecast(s);
  assert.deepEqual(keyNums(after), keyNums(before));
  assert.deepEqual(after.guests.map(g => g.speciesId), before.guests.map(g => g.speciesId));
  // and a whole stream plays out the same with or without it
  const a = JSON.parse(JSON.stringify(s)), b = JSON.parse(JSON.stringify(s));
  b.channel.rigs.tray.decor = [null, null, null]; b.channel.sign = '';
  for (const x of [a, b]) { assert.equal(E.actions.goLive(x, { autoBuy: true }, t).ok, true); E.advance(x, t + DAY); }
  const strip = r => ({ ...r, decor: undefined, sign: undefined });
  assert.deepEqual(strip(a.channel.recap), strip(b.channel.recap));
});

test('feeder cam: locations unlock with fans and coins, and change the guests', () => {
  const s = rich(44, 30);
  const t = s.lastTick;
  assert.equal(E.actions.unlockLocation(s, { locationId: 'woodland_edge' }, t).error, 'needs_subscribers');
  s.channel.subscribers = 700;
  s.coins = 10;
  assert.equal(E.actions.unlockLocation(s, { locationId: 'woodland_edge' }, t).error, 'cannot_afford');
  s.coins = 50000;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 2 }) }, t);
  const yard = E.streamForecast(s);
  assert.equal(E.actions.unlockLocation(s, { locationId: 'deep_forest' }, t).ok, true);
  assert.equal(s.channel.location, 'deep_forest', 'the cam moves to the new place');
  const forest = E.streamForecast(s);
  assert.ok(forest.rareChance >= yard.rareChance, 'the deep forest never brings fewer rare guests');
  assert.notDeepEqual(keyNums(forest), keyNums(yard), 'a different place, a different stream');
  assert.ok(forest.styles.cling > yard.styles.cling, 'the deep forest is clinger country');
  assert.ok(forest.crashes > yard.crashes, 'and more squirrels');
  assert.equal(E.actions.setStreamRig(s, { location: 'backyard' }, t).ok, true);
  assert.deepEqual(keyNums(E.streamForecast(s)), keyNums(yard));
  assert.equal(E.actions.unlockLocation(s, { locationId: 'deep_forest' }, t).error, 'already_unlocked');
  // a stream remembers where it was filmed
  E.actions.setStreamRig(s, { location: 'deep_forest' }, t);
  E.actions.goLive(s, { autoBuy: true }, t);
  E.actions.setStreamRig(s, { location: 'backyard' }, t);
  assert.equal(E.streamInfo(s, t).location, 'deep_forest');
});

test('feeder cam: squirrels crash the buffet the same way online and offline; birds scatter and a clip is made', () => {
  const s = rich(45, 800);
  const t = s.lastTick;
  E.actions.unlockLocation(s, { locationId: 'deep_forest' }, t);
  E.actions.unlockStage(s, { stageId: 'log_table' }, t);
  E.actions.setStreamLayout(s, { stageId: 'log_table', spots: fill('log_table', { seedId: 'mixed_seed', scoops: 3 }) }, t);
  assert.equal(E.actions.goLive(s, { autoBuy: true }, t).ok, true);
  const a = JSON.parse(JSON.stringify(s)), b = JSON.parse(JSON.stringify(s));
  const { seen } = runStream(a, 40);
  E.advance(b, b.lastTick + 40 * HOUR);
  assert.deepEqual(a.channel.recap, b.channel.recap, 'one long catch-up equals minute-by-minute play');
  const crashes = seen.filter(e => e.type === 'streamCritter');
  assert.ok(crashes.length >= 1, 'a squirrel came by');
  assert.equal(seen.filter(e => e.type === 'streamCritterLeft').length, crashes.length);
  assert.equal(a.channel.recap.critters, crashes.length);
  assert.ok(crashes.every(e => ['red_squirrel', 'grey_squirrel'].includes(e.critter)));
  const scattered = crashes.find(e => e.scared > 0);
  if (scattered) assert.ok(a.channel.recap.clips.some(c => c.kind === 'critter') || a.channel.recap.clips.every(c => c.score >= E.TUNING.stream.critter.score));
  assert.ok(a.channel.recap.clips.filter(c => c.kind === 'critter').length <= 2, 'the recap keeps room for the birds');
  // the same moment is never kept twice (two rare orioles are one clip), and the recap keeps the crafted setup for its still
  const keys = a.channel.recap.clips.filter(c => c.kind !== 'critter').map(c => `${c.kind}:${[c.speciesId, c.other || ''].sort().join('+')}`);
  assert.equal(new Set(keys).size, keys.length, 'no duplicate clips');
  assert.equal(a.channel.recap.decor.length, STAGE_BY_ID.log_table.decor.length);
  assert.equal(typeof a.channel.recap.sign, 'string');
});

test('stream clips: a repeat of the same moment keeps only the better take', () => {
  // a long, rare-heavy stream: the Deep Forest banquet of a big channel brings the same rare bird again and again
  const s = rich(46, 6000);
  const t = s.lastTick;
  E.actions.unlockLocation(s, { locationId: 'deep_forest' }, t);
  for (const id of ['log_table', 'stump_spread', 'garden_buffet', 'grand_banquet']) E.actions.unlockStage(s, { stageId: id }, t);
  E.actions.setStreamLayout(s, { stageId: 'grand_banquet', spots: fill('grand_banquet', { seedId: 'mixed_seed', scoops: 3 }) }, t);
  assert.equal(E.actions.goLive(s, { autoBuy: true }, t).ok, true);
  const { seen } = runStream(s, 40);
  const rares = seen.filter(e => e.type === 'streamClip' && e.clip.kind === 'rare');
  const kept = s.channel.recap.clips.filter(c => c.kind === 'rare');
  assert.equal(new Set(kept.map(c => c.speciesId)).size, kept.length, 'one rare clip per species');
  if (rares.length > new Set(rares.map(e => e.clip.speciesId)).size) assert.ok(kept.length < rares.length, 'repeats were merged');
});

test('feeder cam: the forecast\'s advice is honest (taking it improves the forecast) and agrees with the maths', () => {
  const s = rich(46, 100);
  const t = s.lastTick;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 1 }) }, t);
  const f0 = E.streamForecast(s, { advice: true });
  assert.ok(f0.advice.length >= 1, 'a thin first tray has something to suggest');
  for (const a of f0.advice) {
    const x = JSON.parse(JSON.stringify(s));
    if (a.vessels) { for (const v of a.vessels) if (v && !(x.channel.kit.vessels[v] > 0)) E.actions.buyVessel(x, { vesselId: v }, t); assert.equal(E.actions.setStreamRig(x, { vessels: a.vessels }, t).ok, true); }
    if (a.spots) assert.equal(E.actions.setStreamLayout(x, { spots: a.spots }, t).ok, true);
    const f1 = E.streamForecast(x);
    const score = f => f.net + 0.3 * f.fans;
    assert.ok(score(f1) > score(f0), `"${a.text}" really helps`);
    assert.ok(Math.abs((f1.net - f0.net) - a.gain.coins) <= 2, 'the promised coins match the forecast');
  }
  assert.ok(!f0.tips.some(t => /mix/i.test(t)), 'no generic "mix foods" tip that the maths does not back');
});

test('feeder cam: a new channel gets a rookie boost on tips and the snack fund that fades by 300 fans', () => {
  const run = subs => {
    const s = channel(47);
    s.channel.subscribers = subs;
    E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 2 }) }, s.lastTick);
    E.actions.goLive(s, { autoBuy: true }, s.lastTick);
    E.advance(s, s.lastTick + DAY);
    return s.channel.recap;
  };
  const rookie = run(0), pro = run(E.TUNING.stream.rookieFans);
  assert.ok(rookie.fed > 0 && pro.fed > 0);
  // the snack fund is paid in whole coins: measure the boost on sunflower, where a stream's fund is big enough to round well
  const runSun = subs => {
    const s = channel(47);
    s.channel.subscribers = subs;
    s.pantry.sunflower = 400;
    E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'sunflower', scoops: 2 }) }, s.lastTick);
    E.actions.goLive(s, { autoBuy: true }, s.lastTick);
    E.advance(s, s.lastTick + DAY);
    return s.channel.recap;
  };
  const r2 = runSun(0), p2 = runSun(E.TUNING.stream.rookieFans);
  const ratio = (r2.snack / r2.fed) / (p2.snack / p2.fed);
  assert.ok(ratio > 1.6 && ratio < 2.7, `snack per scoop is boosted x${ratio.toFixed(2)} (whole coins, so roughly x${1 + E.TUNING.stream.rookie})`);
  assert.ok(rookie.net > 15, 'the very first free-seed stream pays a real amount');
});

test('feeder cam: each place brings its own cast (the birds it is known for come more often there)', (tt) => {
  // the seasons are switched off here (T0 is in January, when the oriole is mostly away); migrants have their own tests
  const straggler = E.TUNING.season.straggler; E.TUNING.season.straggler = 1;
  tt.after(() => { E.TUNING.season.straggler = straggler; });
  const s = rich(47, 800);
  const t = s.lastTick;
  s.openingUntil = 0;   // word has got round: rare birds come at their full rate
  for (const id of ['woodland_edge', 'deep_forest']) assert.equal(E.actions.unlockLocation(s, { locationId: id }, t).ok, true);
  E.actions.setStreamLayout(s, { spots: [{ seedId: 'suet_cake', scoops: 3 }, { seedId: 'sunflower', scoops: 3 }, { seedId: 'orange_halves', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }] }, t);
  const rate = (loc, id) => { E.actions.setStreamRig(s, { location: loc }, t); const g = E.streamForecast(s).guests.find(x => x.speciesId === id); return g ? g.perHour : 0; };
  const deep = LOCATION_BY_ID.deep_forest.known, edge = LOCATION_BY_ID.woodland_edge.known;
  assert.ok(deep.includes('pileated_woodpecker') && deep.includes('blue_jay') && edge.includes('baltimore_oriole'));
  assert.ok(rate('deep_forest', 'pileated_woodpecker') > 4 * rate('backyard', 'pileated_woodpecker'), 'the woodpecker belongs to the deep forest');
  // 1.8 before the 2026-12-22 birds; the forest's bigger cast (two nuthatches, the wren, the great tit...) shares its pull, so 1.7;
  // 1.6 since the 2026-12-23 birds: the red-bellied woodpecker, a suet-and-sunflower regular, crowds the jay at the forest's suet
  assert.ok(rate('deep_forest', 'blue_jay') > 1.6 * rate('backyard', 'blue_jay'));
  assert.ok(rate('woodland_edge', 'baltimore_oriole') > 4 * rate('backyard', 'baltimore_oriole'), 'orioles at the woodland edge');
  const goldfinch = ['backyard', 'deep_forest'].map(l => rate(l, 'american_goldfinch'));
  assert.ok(goldfinch[1] < 0.5 * goldfinch[0], 'open-country birds keep out of the deep forest');
  const dove = ['backyard', 'woodland_edge', 'deep_forest'].map(l => rate(l, 'mourning_dove'));
  assert.ok(dove[0] > dove[1] && dove[1] > 2 * dove[2], 'the doves belong to the garden lawn');
  // every place has its own headliners: the top four guests differ from place to place (the chickadee and the
  // titmouse, the two everyday feeder birds since 2026-12-22, lead everywhere, so look one further than the top three)
  const top = loc => { E.actions.setStreamRig(s, { location: loc }, t); return E.streamForecast(s).guests.slice().sort((a, b) => b.perHour - a.perHour).slice(0, 4).map(g => g.speciesId).join(','); };
  const tops = STREAM_LOCATIONS.map(l => top(l.id));
  assert.equal(new Set(tops).size, 3, `three different casts: ${tops.join(' | ')}`);
  for (const l of STREAM_LOCATIONS) for (const id of l.shun || []) assert.ok(BIRD_BY_ID[id] && !(l.known || []).includes(id), `${l.id} shuns a real bird it is not known for: ${id}`);
  for (const l of STREAM_LOCATIONS) for (const id of l.known || []) assert.ok(BIRD_BY_ID[id], `${l.id} knows a real bird: ${id}`);
});

test('feeder cam: a vessel set into an empty slot comes heaped with free mixed seed (it never starts bare)', () => {
  const s = rich(47, 800);
  const t = s.lastTick;
  const st = STAGE_BY_ID[s.channel.stage];
  const back = st.slots.findIndex(sl => sl.layer === 'back');
  const vessels = E.setupInfo(s).rig.vessels.slice();
  vessels[back] = null;
  assert.equal(E.actions.setStreamRig(s, { vessels }, t).ok, true);
  for (const i of st.slotSpots[back]) assert.equal(s.channel.layout[i], null, 'an empty slot holds no food');
  E.actions.buyVessel(s, { vesselId: 'roof_hopper' }, t);
  vessels[back] = 'roof_hopper';
  assert.equal(E.actions.setStreamRig(s, { vessels }, t).ok, true);
  for (const i of st.slotSpots[back]) assert.deepEqual(s.channel.layout[i], { seedId: 'mixed_seed', scoops: E.TUNING.stream.prefillScoops });
  // swapping one vessel for another keeps the food that was in it
  s.channel.layout[st.slotSpots[back][0]] = { seedId: 'sunflower', scoops: 3 };
  vessels[back] = 'clay_pot';
  assert.equal(E.actions.setStreamRig(s, { vessels }, t).ok, true);
  assert.deepEqual(s.channel.layout[st.slotSpots[back][0]], { seedId: 'sunflower', scoops: 3 });
});

test('feeder cam: switching back to an unlocked bigger setup never shows bare vessels (new nooks come heaped)', () => {
  const s = rich(53, 2000);
  const t = s.lastTick;
  for (const id of ['log_table', 'stump_spread', 'garden_buffet']) assert.equal(E.actions.unlockStage(s, { stageId: id }, t).ok, true);
  // back down to the porch step with its own food, then up again with no spots: every vessel of the buffet holds food
  assert.equal(E.actions.setStreamLayout(s, { stageId: 'tray', spots: fill('tray', { seedId: 'sunflower', scoops: 3 }) }, t).ok, true);
  for (const id of ['stump_spread', 'garden_buffet', 'log_table']) {
    assert.equal(E.actions.setStreamLayout(s, { stageId: id }, t).ok, true);
    const rig = E.setupInfo(s).rig;
    STAGE_BY_ID[id].spotSlot.forEach((k, i) => { if (rig.vessels[k]) assert.ok(s.channel.layout[i], `${id} nook ${i} (${rig.vessels[k]}) holds food`); });
    assert.ok(s.channel.layout.some(c => c && c.seedId === 'sunflower'), 'the food carried over stays');
  }
  // re-selecting the setup that is already chosen leaves an emptied nook alone (the player's choice)
  const L = s.channel.layout.slice(); L[0] = null;
  assert.equal(E.actions.setStreamLayout(s, { spots: L }, t).ok, true);
  assert.equal(E.actions.setStreamLayout(s, { stageId: s.channel.stage }, t).ok, true);
  assert.equal(s.channel.layout[0], null);
});

test('pantry: stream leftovers come home even into a full pantry, and pantryInfo says how far over it is', () => {
  const s = channel(57);
  const t = s.lastTick;
  const cap = E.pantryInfo(s).capacity;
  s.pantry.sunflower = cap - 10;
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'sunflower', scoops: 3 }) }, t);
  assert.equal(E.actions.goLive(s, {}, t).ok, true);
  s.pantry.nyjer = 200;   // the pantry fills up again while the stream is on
  E.advance(s, t + 20 * MIN);
  assert.equal(E.actions.endStream(s, {}, t + 20 * MIN).ok, true);
  const p = E.pantryInfo(s);
  assert.ok(p.used > cap, 'nothing was thrown away');
  assert.equal(p.over, p.used - cap);
  assert.equal(p.free, 0);
  assert.ok(E.seedSizes(s, 'sunflower').every(z => !z.fits), 'no more seed fits until the extra is used');
});

test('the hopper roof is offered to the birds I met that can come to the stream, not to those I only saw on a trip', () => {
  const s = channel(58);
  const [brought, spotted] = ['house_finch', 'dark_eyed_junco'];   // both seen on a trip, one came home
  for (const id of [brought, spotted]) s.journal[id] = { ...structuredClone(Object.values(s.journal)[0]), seenHome: false, seenAway: true, visits: 0 };
  s.homeList.push(brought);
  const met = Object.keys(s.journal).filter(id => s.journal[id].seenHome && !BIRD_BY_ID[id].night);
  assert.ok(met.length);
  assert.deepEqual(E.setupInfo(s).roofBirds.sort(), [...met, brought].sort());
  // the stream itself: a cam full of their food, for all to come
  E.actions.setStreamLayout(s, { spots: fill('tray', { seedId: 'mixed_seed', scoops: 3 }) }, s.lastTick);
  const guests = E.streamForecast(s).guests.map(x => x.speciesId);
  assert.ok(guests.includes(brought) && !guests.includes(spotted));
});
