// Core rules: data integrity, home, arrivals, determinism, offline simulation, save/load.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
import { ITEMS, ITEM_BY_ID } from '../js/data/items.js';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  const r = E.actions.chooseHome(s, { regionId }, T0);
  assert.equal(r.ok, true);
  return s;
}
const strip = s => { const c = JSON.parse(JSON.stringify(s)); delete c.away; return c; };

const FIXED = {
  feeder: ['tray_feeder', 'tube_feeder', 'hopper_feeder', 'suet_cage', 'nectar_feeder', 'fruit_spike'],
  seed: ['mixed_seed', 'sunflower', 'nyjer', 'suet_cake', 'nectar', 'mealworms', 'orange_halves'],
  furniture: ['rocking_chair', 'porch_swing', 'flower_box', 'bird_bath', 'lantern', 'wind_chime', 'rain_barrel', 'potted_fern', 'trellis', 'welcome_mat', 'owl_box'],
  toy: ['mirror_bell', 'rope_perch', 'pinecone_puzzle', 'mini_swing', 'pinwheel', 'dust_bath', 'nest_box', 'wool_ball'],
  camera: ['phone_cam', 'point_shoot', 'zoom_lens', 'tripod', 'trail_cam', 'streaming_kit', 'parabolic_mic'],
};

test('items: every fixed id exists once with the right category and a sane definition', () => {
  const ids = Object.values(FIXED).flat();
  assert.equal(ITEMS.length, ids.length);
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const [category, list] of Object.entries(FIXED)) for (const id of list) {
    const it = ITEM_BY_ID[id];
    assert.ok(it, id);
    assert.equal(it.category, category, id);
    assert.ok(it.name && it.desc && it.desc.length > 15, id);
    assert.equal(typeof it.price, 'object');
    for (const [k, v] of Object.entries(it.price)) { assert.ok(['coins', 'trinkets', 'feathers'].includes(k), id); assert.ok(Number.isInteger(v) && v > 0, id); }
  }
  for (const id of FIXED.feeder) { const f = ITEM_BY_ID[id]; assert.ok(f.capacity > 0 && f.perches >= 1 && f.accepts.length); for (const s of f.accepts) assert.equal(ITEM_BY_ID[s].category, 'seed'); }
  for (const id of FIXED.seed) assert.ok(ITEMS.some(f => f.category === 'feeder' && f.accepts.includes(id)), `${id} fits a feeder`);
  for (const id of [...FIXED.furniture, ...FIXED.toy]) assert.ok(ITEM_BY_ID[id].price.trinkets > 0, `${id} costs trinkets`);
  for (const id of FIXED.camera) if (!ITEM_BY_ID[id].starter) assert.ok(ITEM_BY_ID[id].price.feathers > 0, `${id} costs feathers`);
  for (const id of FIXED.feeder) assert.ok(ITEM_BY_ID[id].starter || ITEM_BY_ID[id].price.coins > 0);
  assert.deepEqual(ITEM_BY_ID.mixed_seed.price, {});
  assert.ok(ITEM_BY_ID.tray_feeder.accepts.includes('mixed_seed'));
});

test('roster: 17 day birds in the Desert Canyon, 18 on the Pacific Coast, in the English Hedgerow, the Rainforest Lodge and the Outback Station and 19 in the Eastern Backyard (12 each before the second wave), 108 in all, plus one owl per region, with the rarity spread', () => {
  const DAY = BIRDS.filter(b => !b.night);
  assert.equal(DAY.length, 108);
  assert.equal(BIRDS.length, 114);
  assert.equal(new Set(BIRDS.map(b => b.id)).size, BIRDS.length);
  // and one night bird per region (1.15.0): an owl, rarity 2 or 3, no seed in its diet
  for (const r of REGIONS) {
    const owls = BIRDS.filter(b => b.region === r.id && b.night);
    assert.equal(owls.length, 1, r.id);
    assert.ok([2, 3].includes(owls[0].rarity) && owls[0].diet.length === 0 && owls[0].likes.length >= 1, owls[0].id);
  }
  // every region: four 1s, three 2s, two 3s, two 4s, one 5 (the 2026-12-22 wave added a 1, 2, 3 and 4 to each);
  // Eastern Backyard has one extra friendly regular (rarity 2, the Carolina wren); the second wave (2026-12-23) added a
  // 1, 2 and 3 to the Eastern Backyard (robin, red-bellied woodpecker, indigo bunting) and the Pacific Coast (scrub-jay,
  // flicker, rufous hummingbird), then to the Desert Canyon (Inca dove, hooded oriole, gilded flicker) and the English
  // Hedgerow (house sparrow, song thrush, Eurasian jay), then to the Rainforest Lodge (rufous-tailed hummingbird,
  // bananaquit, collared aracari) and the Outback Station (cockatiel, spinifex pigeon, crimson chat), then a second 1, 2 and 3
  // to the Eastern Backyard (white-throated sparrow, red-winged blackbird, rose-breasted grosbeak) and the Pacific Coast
  // (golden-crowned sparrow, band-tailed pigeon, Townsend's warbler), then a second 1, 2 and 3 to the English Hedgerow (dunnock,
  // coal tit, Eurasian nuthatch) and a second 1 and 2 to the Desert Canyon (black-throated sparrow, Abert's towhee), then a second
  // 1, 2 and 3 to the Rainforest Lodge (buff-throated saltator, golden-hooded tanager, Hoffmann's woodpecker) and the Outback
  // Station (yellow-throated miner, spiny-cheeked honeyeater, mulga parrot)
  const SIX = [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5];
  const SPREAD = { eastern_backyard: [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5], pacific_coast: [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5], desert_canyon: [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5], english_hedgerow: SIX, rainforest_lodge: SIX, outback_station: SIX };
  for (const r of REGIONS) {
    const rar = DAY.filter(b => b.region === r.id).map(b => b.rarity).sort();
    assert.deepEqual(rar, SPREAD[r.id] || [1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5], r.id);
  }
  assert.equal(BIRD_BY_ID.carolina_wren.region, 'eastern_backyard');
  assert.equal(BIRD_BY_ID.carolina_wren.rarity, 2);
});

test('birds: every diet and like refers to a real item, and every region has free-seed eaters', () => {
  for (const b of BIRDS) {
    for (const d of b.diet) assert.equal(ITEM_BY_ID[d]?.category, 'seed', `${b.id} diet ${d}`);
    for (const l of b.likes) assert.ok(['furniture', 'toy'].includes(ITEM_BY_ID[l]?.category), `${b.id} likes ${l}`);
  }
  for (const r of REGIONS) assert.ok(BIRDS.filter(b => b.region === r.id && b.diet.includes('mixed_seed')).length >= 2, r.id);
});

test('createInitialState: no home yet, starter kit, nothing happens until a home is chosen', () => {
  const s = E.createInitialState(T0, 5);
  assert.equal(s.homeRegion, null);
  assert.deepEqual(s.homeList, []);
  assert.deepEqual(s.owned, { tray_feeder: 1, phone_cam: 1 });
  assert.ok(s.coins > 0 && s.coins < 100);
  assert.deepEqual(E.advance(s, T0 + DAY), []);
  assert.equal(s.lastTick, T0 + DAY);
  assert.equal(s.visitors.length, 0);
  assert.deepEqual(E.tripOptions(s), []);
});

test('chooseHome: sets the region, its home birds (17 in the Desert Canyon, 18 on the Pacific Coast, in the English Hedgerow, the Rainforest Lodge and the Outback Station, 19 in the Eastern Backyard), the starter feeder with seed; rejects bad input', () => {
  for (const r of REGIONS) {
    const s = E.createInitialState(T0, 3);
    assert.equal(E.actions.chooseHome(s, { regionId: 'atlantis' }, T0).error, 'unknown_region');
    assert.equal(E.actions.chooseHome(s, {}, T0).error, 'unknown_region');
    const res = E.actions.chooseHome(s, { regionId: r.id }, T0);
    assert.equal(res.ok, true);
    assert.equal(res.events[0].type, 'homeChosen');
    assert.equal(s.homeRegion, r.id);
    assert.equal(s.homeList.length, ({ eastern_backyard: 19, pacific_coast: 18, english_hedgerow: 18, desert_canyon: 17, rainforest_lodge: 18, outback_station: 18 }[r.id] || 15) + 1);   // + the region's owl
    assert.ok(s.homeList.every(id => BIRD_BY_ID[id].region === r.id));
    assert.equal(s.porch.feeder.itemId, 'tray_feeder');
    assert.equal(s.porch.feeder.seedId, 'mixed_seed');
    assert.equal(s.porch.feeder.amount, ITEM_BY_ID.tray_feeder.capacity);
    assert.equal(s.porch.spots.length, 3);
    assert.ok(s.grants.offers.length >= 1);
    assert.equal(E.actions.chooseHome(s, { regionId: r.id }, T0).error, 'already_home');
  }
});

test('the first bird arrives 30-45 seconds after choosing home, and the first minutes are lively', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = start(seed, REGIONS[seed % 6].id);
    assert.ok(s.nextArrivalAt - T0 >= 30000 && s.nextArrivalAt - T0 <= 45000, `seed ${seed}`);
    let first = null, arrivals = 0, gifts = 0;
    for (let t = T0 + 1000; t <= T0 + 5 * MIN; t += 1000) for (const ev of E.advance(s, t)) {
      if (ev.type === 'birdArrived') { arrivals++; first ??= ev.at - T0; }
      if (ev.type === 'giftLeft') gifts++;
    }
    assert.ok(first >= 30000 && first <= 45000, `seed ${seed}: first bird at ${first}`);
    assert.ok(arrivals >= 3, `seed ${seed}: ${arrivals} arrivals in 5 min`);
    assert.ok(gifts >= 1, `seed ${seed}: a gift within 5 min`);
    // the first gift always carries enough trinkets for the cheapest furniture
    E.actions.collectGifts(s, {}, T0 + 5 * MIN);
    assert.ok(E.canAfford(s, ITEM_BY_ID.welcome_mat.price), `seed ${seed}: welcome mat affordable (${s.trinkets})`);
    assert.ok(E.canAfford(s, ITEM_BY_ID.sunflower.price));
  }
});

function script(seed) {
  const s = start(seed);
  const log = [];
  let t = T0;
  const act = (name, payload) => log.push(name, E.actions[name](s, payload, t).ok);
  for (let i = 0; i < 300; i++) {
    t += 97000;
    log.push(...E.advance(s, t).map(e => e.type + (e.speciesId || '')));
    if (i % 7 === 0) act('collectGifts', {});
    if (i % 5 === 0 && s.visitors[0]) act('takePhoto', { visitorId: s.visitors[0].id });
    if (i === 10) act('startChannel', {});
    if (i === 20) act('buyItem', { itemId: 'welcome_mat' });
    if (i === 21) act('placeItem', { itemId: 'welcome_mat' });
    if (i % 40 === 39) act('refillSeed', {});
    if (i % 50 === 0 && s.grants.offers[0]) act('acceptGrant', { grantId: s.grants.offers[0].id });
  }
  return { s, log };
}
test('determinism: same seed and same inputs give the identical state and event stream', () => {
  const a = script(42), b = script(42), c = script(43);
  assert.deepEqual(a.log, b.log);
  assert.deepEqual(a.s, b.s);
  assert.notDeepEqual(a.log, c.log);
  assert.ok(a.s.stats.visits > 10);
});

function busyState(seed) {
  const s = start(seed);
  let t = T0;
  for (let i = 0; i < 20; i++) { t += 30000; E.advance(s, t); }
  E.actions.startChannel(s, {}, t);
  s.coins += 5000; s.trinkets += 500; s.feathers += 50;
  for (const id of ['hopper_feeder', 'welcome_mat', 'rocking_chair', 'flower_box', 'trail_cam', 'streaming_kit']) assert.ok(E.actions.buyItem(s, { itemId: id }, t).ok, id);
  E.actions.placeItem(s, { itemId: 'hopper_feeder' }, t);
  for (const id of ['welcome_mat', 'rocking_chair', 'flower_box']) E.actions.placeItem(s, { itemId: id }, t);
  E.actions.refillSeed(s, { seedId: 'sunflower', autoBuy: true }, t);
  E.actions.acceptGrant(s, { grantId: s.grants.offers[0].id }, t);
  s.grants.active.push({ id: 'grantX', type: 'footage', params: { hours: 1 }, goal: HOUR, reward: { coins: 50 }, progress: 0, species: [], done: false, acceptedAt: t, expiresAt: t + 4 * DAY });
  assert.ok(E.actions.startTrip(s, { regionId: 'pacific_coast' }, t).ok);
  return { s, t };
}
test('offline equivalence: one big advance equals many small advances exactly (recap aside)', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    for (const gap of [47 * MIN, 9 * HOUR, 3 * DAY]) {
      const a = busyState(seed), b = busyState(seed), c = busyState(seed);
      assert.deepEqual(a.s, b.s);
      E.advance(a.s, a.t + gap);
      for (let t = b.t; t < b.t + gap;) { t = Math.min(b.t + gap, t + 1000 + ((t * 7) % 9000)); E.advance(b.s, t); }
      for (let t = c.t; t < c.t + gap;) { t = Math.min(c.t + gap, t + 25 * MIN); E.advance(c.s, t); }
      assert.deepEqual(strip(a.s), strip(b.s), `seed ${seed} gap ${gap}: big vs 1-10s steps`);
      assert.deepEqual(strip(a.s), strip(c.s), `seed ${seed} gap ${gap}: big vs 25 min steps`);
      assert.ok(a.s.stats.visits > 5);
    }
  }
});

test('offline: long gaps are fast, capped by the seed running out, and leave a tidy porch', () => {
  const s = start(9);
  const before = process.hrtime.bigint();
  const events = E.advance(s, T0 + 30 * DAY);
  const ms = Number(process.hrtime.bigint() - before) / 1e6;
  assert.ok(ms < 500, `30 days took ${ms} ms`);
  assert.equal(s.porch.feeder.amount, 0);
  assert.equal(E.seedAmount(s), 0);
  assert.equal(s.visitors.length, 0);
  assert.equal(s.nextArrivalAt, null);
  assert.ok(s.stats.visits > 5 && s.stats.visits <= ITEM_BY_ID.tray_feeder.capacity / E.TUNING.biteBySize.s, `visits capped by one tray of seed: ${s.stats.visits}`);
  assert.ok(s.gifts.length > 5 && s.gifts.length <= E.TUNING.giftPileCap);
  assert.equal(events.at(-1).type, 'awayRecap');
  const visits = s.stats.visits;
  const t1 = process.hrtime.bigint();
  E.advance(s, T0 + 3 * 365 * DAY);
  assert.ok(Number(process.hrtime.bigint() - t1) / 1e6 < 1500, 'three years in one call');
  assert.equal(s.stats.visits, visits, 'nothing visits an empty feeder');
  // and the player is not stuck: free seed brings them straight back
  assert.ok(E.actions.refillSeed(s, {}, s.lastTick).ok);
  E.advance(s, s.lastTick + HOUR);
  assert.ok(s.stats.visits > visits);
});

test('advance ignores a clock that goes backwards or stands still', () => {
  const s = start(2);
  E.advance(s, T0 + HOUR);
  const snap = JSON.stringify(s);
  assert.deepEqual(E.advance(s, T0 + HOUR), []);
  assert.deepEqual(E.advance(s, T0), []);
  assert.equal(JSON.stringify(s), snap);
});

test('away recap: recorded for long gaps, merged until dismissed, cleared by dismissAway', () => {
  const s = start(4);
  assert.equal(E.actions.dismissAway(s, {}, T0).error, 'no_recap');
  let t = T0;
  for (let i = 0; i < 30; i++) { t += 10000; E.advance(s, t); }
  assert.equal(s.away, null, 'short ticks are not "away"');
  const ev = E.advance(s, t + 3 * HOUR);
  assert.deepEqual(ev.map(e => e.type), ['awayRecap']);
  const r = s.away;
  assert.equal(ev[0].recap, r);
  assert.equal(r.to, t + 3 * HOUR);
  assert.ok(r.visitCount > 3);
  assert.equal(Object.values(r.visits).reduce((a, b) => a + b, 0), r.visitCount);
  for (const id of Object.keys(r.visits)) assert.ok(s.homeList.includes(id));
  const pile = E.giftPileTotal(s);
  assert.ok(r.coins > 0 && r.coins <= pile.coins);
  const first = r.visitCount, from = r.from;
  E.actions.refillSeed(s, {}, t + 3 * HOUR);
  E.advance(s, t + 6 * HOUR);
  assert.equal(s.away.from, from, 'second absence merges into the unread recap');
  assert.ok(s.away.visitCount > first);
  assert.equal(E.actions.dismissAway(s, {}, t + 6 * HOUR).ok, true);
  assert.equal(s.away, null);
  E.advance(s, t + 30 * HOUR);
  assert.equal(s.away.seedEmpty, true);
});

test('save/load: a JSON round trip (through migrate) continues identically', () => {
  const a = busyState(7), b = busyState(7);
  E.advance(a.s, a.t + 2 * HOUR); E.advance(b.s, b.t + 2 * HOUR);
  const loaded = E.migrate(JSON.parse(JSON.stringify(b.s)));
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(b.s)), 'migrate leaves a current save untouched');
  E.advance(a.s, a.t + 2 * DAY); E.advance(loaded, a.t + 2 * DAY);
  E.actions.collectGifts(a.s, {}, a.t + 2 * DAY); E.actions.collectGifts(loaded, {}, a.t + 2 * DAY);
  assert.deepEqual(JSON.parse(JSON.stringify(a.s)), JSON.parse(JSON.stringify(loaded)));
});

test('migrate: tolerates junk, partial and hostile saves', () => {
  for (const junk of [null, undefined, 0, 'x', [], {}, { version: 0 }, { homeRegion: 'nowhere', coins: -50, trinkets: 'lots', feathers: NaN }]) {
    const s = E.migrate(junk);
    assert.equal(s.homeRegion, null);
    assert.ok(s.coins >= 0 && s.trinkets >= 0 && s.feathers >= 0);
    assert.doesNotThrow(() => E.advance(s, T0));
    assert.ok(E.actions.chooseHome(s, { regionId: 'outback_station' }, T0).ok);
    E.advance(s, T0 + HOUR);
    assert.ok(s.stats.visits > 0);
  }
  // an "older" save that only knows a few fields
  const old = { homeRegion: 'desert_canyon', coins: 123.7, lastTick: T0, owned: { tube_feeder: 1, ghost_item: 1, sunflower: 3 }, pantry: { sunflower: 250, gravel: 10 },
    homeList: ['gambels_quail', 'not_a_bird', 'galah', 'galah'], hidden: { galah: true, dodo: true },
    porch: { feeder: { itemId: 'tube_feeder', seedId: 'nyjer', amount: 9999 }, spots: ['welcome_mat', 'bird_bath', 'bird_bath', null, null, null, null, null, null] },
    visitors: [{ id: 'v1', speciesId: 'dodo' }, { id: 'v2', speciesId: 'galah', spot: 5 }], gifts: [{ speciesId: 'galah', coins: -5 }, null],
    journal: { galah: { visits: 3, photos: 'nope' }, dodo: {} }, grants: { offers: [{ id: 'x' }], active: 'no' }, trip: { regionId: 'desert_canyon' }, channel: { started: 1, subscribers: -4 } };
  const s = E.migrate(old);
  assert.equal(s.coins, 123);
  assert.equal(s.homeList.length, 19, '17 home birds + the owl restored + galah');
  assert.ok(!s.homeList.includes('not_a_bird'));
  assert.deepEqual(s.hidden, { galah: true });
  assert.deepEqual(Object.keys(s.owned).sort(), ['phone_cam', 'tray_feeder', 'tube_feeder']);
  // v16: seed above what the feeder holds goes back to the pantry (here a hostile 9999 units of nyjer)
  assert.deepEqual(s.pantry, { sunflower: 250, nyjer: 9999 - ITEM_BY_ID.tube_feeder.capacity });
  assert.equal(s.porch.feeder.amount, ITEM_BY_ID.tube_feeder.capacity);
  assert.ok(s.porch.spots.length <= 6 && s.porch.spots.every(x => x === null), 'unowned furniture is dropped');
  assert.equal(s.visitors.length, 0);
  assert.equal(s.gifts.length, 1); assert.equal(s.gifts[0].coins, 0);
  assert.equal(s.journal.galah.visits, 3); assert.deepEqual(s.journal.galah.photos, []);
  assert.equal(s.trip, null);
  assert.deepEqual(s.grants.offers, []); assert.deepEqual(s.grants.active, []);
  assert.equal(s.channel.subscribers, 0);
  E.advance(s, T0 + 2 * DAY);
  assert.ok(s.stats.visits > 0);
  assert.doesNotThrow(() => JSON.stringify(s));
});

test('timeOfDay follows the local clock', () => {
  const at = h => new Date(2026, 5, 1, h, 30).getTime();
  assert.equal(E.timeOfDay(at(6)), 'dawn');
  assert.equal(E.timeOfDay(at(12)), 'day');
  assert.equal(E.timeOfDay(at(18)), 'dusk');
  assert.equal(E.timeOfDay(at(23)), 'night');
  assert.equal(E.timeOfDay(at(2)), 'night');
});

test('every event has a type and a timestamp inside the simulated window', () => {
  const s = start(12);
  let t = T0;
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const prev = t; t += 20000;
    for (const ev of E.advance(s, t)) { assert.equal(typeof ev.type, 'string'); assert.ok(ev.at > prev - 1 && ev.at <= t, ev.type); seen.add(ev.type); }
    if (i % 300 === 0) E.actions.refillSeed(s, {}, t);
  }
  for (const type of ['birdArrived', 'newSpecies', 'birdLeft', 'giftLeft', 'grantOffered']) assert.ok(seen.has(type), type);
});
