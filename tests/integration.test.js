// Integration-round rules: player-chosen trip birds, gentle fares, birds waiting on the railing for a seat,
// a new porch the rarest birds still have to discover, and hostile ids.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T = E.TUNING;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0).ok, true);
  return s;
}

test('finishTrip({speciesId}): the player picks any new bird sighted on the trip; bad picks are refused and change nothing', () => {
  let chosenRare = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = start(seed);
    s.coins = 5000;
    E.actions.startTrip(s, { regionId: 'english_hedgerow' }, T0);
    E.advance(s, s.trip.endsAt);
    const st = E.tripStatus(s);
    assert.ok(st.newSightings.length >= 1, 'a trip always sights at least one new bird');
    const before = JSON.stringify(s);
    assert.equal(E.actions.finishTrip(s, { speciesId: 'northern_cardinal' }, s.lastTick).error, 'not_sighted', 'already home');
    assert.equal(E.actions.finishTrip(s, { speciesId: 'galah' }, s.lastTick).error, 'not_sighted', 'not seen on this trip');
    assert.equal(E.actions.finishTrip(s, { speciesId: '__proto__' }, s.lastTick).error, 'not_sighted');
    assert.equal(JSON.stringify(s), before);
    // choose the rarest new bird on offer
    const pick = st.newSightings.slice().sort((a, b) => BIRD_BY_ID[b].rarity - BIRD_BY_ID[a].rarity)[0];
    const r = E.actions.finishTrip(s, { speciesId: pick }, s.lastTick);
    assert.deepEqual([r.ok, r.speciesId, r.chosen], [true, pick, true]);
    assert.equal(s.homeList.at(-1), pick);
    assert.equal(r.events.at(-1).chosen, true);
    if (BIRD_BY_ID[pick].rarity >= 4) chosenRare++;
  }
  assert.ok(chosenRare > 0, 'a rare bird spotted can be the one that comes home');
});

test('a trip planned by an older version that sighted nothing new still brings a new bird home', () => {
  const s = start(2);
  s.coins = 5000;
  E.actions.startTrip(s, { regionId: 'pacific_coast' }, T0);
  // pretend the plan only held birds already at home (as an old save could)
  s.homeList.push('dark_eyed_junco', 'house_finch', 'chestnut_backed_chickadee', 'stellers_jay');
  s.trip.plan = ['dark_eyed_junco', 'house_finch', 'chestnut_backed_chickadee', 'stellers_jay'].map((speciesId, i) => ({ speciesId, at: T0 + (i + 1) * HOUR }));
  E.advance(s, s.trip.endsAt);
  const r = E.actions.finishTrip(s, {}, s.lastTick);
  assert.ok(r.speciesId && BIRD_BY_ID[r.speciesId].region === 'pacific_coast');
  assert.ok(r.sightings.includes(r.speciesId) && s.journal[r.speciesId].seenAway);
});

test('fares: the first trip is cheap, every bird home from a region adds one fixed step to that region, souvenir trips pay their fare back', () => {
  for (const home of REGIONS) {
    const s = start(3, home.id);
    const near = E.tripOptions(s).sort((a, b) => a.cost - b.cost)[0];
    assert.ok(near.cost <= 200, `${home.id}: nearest fare ${near.cost}`);
    assert.equal(near.fareStep, T.tripCostStep);
  }
  const s = start(4);
  let t = T0, last = null;
  s.coins = 1e6;
  const desertBirds = BIRDS.filter(b => b.region === 'desert_canyon').length;
  for (let i = 0; i < desertBirds; i++) {
    const cost = E.tripCost(s, 'desert_canyon');
    if (last !== null) assert.equal(cost - last, T.tripCostStep, 'a gentle, constant step');
    last = cost;
    E.actions.startTrip(s, { regionId: 'desert_canyon' }, t);
    t = s.trip.endsAt; E.advance(s, t);
    const id = E.actions.finishTrip(s, {}, t).speciesId;
    assert.ok(id);
    s.journal[id] = { ...s.journal[id], seenHome: true, visits: 1, firstSeenAt: t };   // it found the porch
  }
  const opt = E.tripOptions(s).find(o => o.regionId === 'desert_canyon');
  assert.deepEqual([opt.complete, opt.fareStep], [true, 0]);
  assert.deepEqual(opt.souvenir, { coins: Math.floor(opt.cost / 5) * 5, trinkets: T.souvenir.trinkets, feathers: T.souvenir.feathers });
  const paid = E.actions.startTrip(s, { regionId: 'desert_canyon' }, t).cost;
  E.advance(s, s.trip.endsAt);
  const r = E.actions.finishTrip(s, {}, s.lastTick);
  assert.equal(r.speciesId, null);
  assert.ok(r.souvenir.coins <= paid && paid - r.souvenir.coins < 5, 'a souvenir trip pays its fare back (no coin profit, no loss)');
});

test('railing: a bird that finds every seat taken waits for the next free one instead of being lost', () => {
  let waited = 0, landedFromRail = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const s = start(seed, 'english_hedgerow');
    s.openingUntil = T0 - 10 * DAY;   // an established porch
    let t = T0;
    for (let i = 0; i < 6 * 24 * 12; i++) {
      t += 5 * MIN;   // (shorter than an "away" step, so single arrivals are reported)
      const railBefore = s.waiting.map(w => w.speciesId);
      for (const ev of E.advance(s, t)) if (ev.type === 'birdArrived' && railBefore.includes(ev.speciesId)) landedFromRail++;
      if (s.away) E.actions.dismissAway(s, {}, t);
      if (i % 12 === 0) E.actions.refillSeed(s, { seedId: 'mixed_seed' }, t);
      for (const w of E.waitingBirds(s, t)) {
        waited++;
        assert.ok(w.until > t && w.until - w.since === T.waitMs);
        assert.ok(!s.visitors.some(v => v.speciesId === w.speciesId), 'a waiting bird is not also on the porch');
      }
      assert.ok(s.waiting.length <= T.waitMax);
      assert.equal(new Set(s.waiting.map(w => w.speciesId)).size, s.waiting.length);
    }
  }
  assert.ok(waited > 0 && landedFromRail > 0, `${waited} rail sightings, ${landedFromRail} landed from the rail`);
  // hiding a bird sends it off the rail
  const s = start(5);
  s.waiting.push({ speciesId: 'mourning_dove', why: 'food', since: T0, until: T0 + T.waitMs });
  E.actions.setBirdVisible(s, { speciesId: 'mourning_dove', enabled: false }, T0);
  assert.deepEqual(s.waiting, []);
});

test('railing: seats the player makes go to the birds already waiting, longest wait first', () => {
  // a full porch (a bath in spot 0) with somebody on the railing
  const full = seed => {
    const s = start(seed);
    s.coins = 5000; s.trinkets = 500;
    for (const itemId of ['bird_bath', 'welcome_mat', 'tube_feeder', 'suet_cage']) assert.equal(E.actions.buyItem(s, { itemId }, T0).ok, true);
    E.actions.placeItem(s, { itemId: 'bird_bath', spot: 0 }, T0);
    for (let t = T0; t < T0 + 2 * DAY; t += 20000) {
      E.advance(s, t);
      if ((t - T0) % HOUR === 0) E.actions.refillSeed(s, { seedId: 'mixed_seed' }, t);
      if (E.waitingBirds(s, t).length && E.availableSpots(s).freeSeats === 0) return s;
    }
    return null;
  };
  const act = (s, name, payload) => { const r = E.actions[name](s, payload, s.lastTick); assert.equal(r.ok, true, `${name}: ${r.error}`); return r; };
  const ways = {
    'a new piece': s => act(s, 'placeItem', { itemId: 'welcome_mat', spot: 1 }),
    'a moved piece': s => act(s, 'placeItem', { itemId: 'bird_bath', spot: 1 }),
    'another feeder': s => act(s, 'placeItem', { itemId: 'tube_feeder' }),
    'a feeder that needs other seed, then a refill': s => {
      const swap = act(s, 'placeItem', { itemId: 'suet_cage' });
      assert.ok(!swap.events.some(ev => ev.type === 'birdArrived'), 'nobody sits down to an empty feeder');
      s.pantry.suet_cake = 100;
      return act(s, 'refillSeed', { seedId: 'suet_cake' });
    },
  };
  for (const [way, make] of Object.entries(ways)) {
    let porches = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = full(seed);
      if (!s) continue;
      porches++;
      const t = s.lastTick, queue = E.waitingBirds(s, t).map(w => w.speciesId);
      const events = make(s).events, landed = events.filter(ev => ev.type === 'birdArrived');
      assert.ok(landed.length > 0, `${way}, seed ${seed}: ${queue[0]} stays on the railing`);
      assert.deepEqual(landed.map(ev => ev.speciesId), queue.slice(0, landed.length), way);
      assert.ok(landed.every(ev => ev.at === t && s.visitors.some(v => v.id === ev.visitorId)));
      assert.ok(events.findIndex(ev => ev.type === 'itemPlaced' || ev.type === 'seedRefilled') < events.indexOf(landed[0]), 'the seat is there before the bird');
      assert.ok(!E.waitingBirds(s, t).length || E.availableSpots(s).freeSeats === 0, `${way}, seed ${seed}: a bird waits beside a free seat`);
      // one big step from here is the same as many small ones
      const small = structuredClone(s), end = t + T.awayMs - 1;
      E.advance(s, end);
      for (let u = t; u < end;) E.advance(small, u = Math.min(end, u + 7000));
      for (const k of ['visitors', 'waiting', 'nextArrivalAt', 'rng', 'gifts', 'cooldowns']) assert.deepEqual(small[k], s[k], `${way}: ${k}`);
    }
    assert.ok(porches > 0, way);
  }
  // putting a piece away takes its seats along: the bird keeps waiting
  const s = full(1), before = structuredClone(s.waiting);
  act(s, 'removeItem', { spot: 0 });
  assert.deepEqual(s.waiting, before);
});

test('a new porch: the rarest birds take a few days to find it, then come at their full rate', () => {
  const s = start(6);
  assert.equal(E.porchFame(s, T0), T.newPorchShare);
  assert.ok(E.porchFame(s, T0 + DAY) > T.newPorchShare && E.porchFame(s, T0 + DAY) < 1);
  assert.equal(E.porchFame(s, T0 + T.newPorchDays * DAY), 1);
  const rate = t => { E.advance(s, t); E.actions.refillSeed(s, { seedId: 'mixed_seed' }, t); return E.visitChances(s, t).find(r => r.speciesId === 'pileated_woodpecker').rate; };
  const early = rate(T0 + HOUR), later = rate(T0 + T.newPorchDays * DAY + HOUR);
  assert.ok(later > early * 3);
  assert.equal(E.porchFame(E.migrate({ ...JSON.parse(JSON.stringify(s)), openingUntil: undefined }), T0), 1, 'old saves are established porches');
});

test('hostile ids are just unknown: no prototype lookups, strict seed quantities', () => {
  const s = start(7);
  s.coins = 1e5;
  for (const id of ['__proto__', 'toString', 'constructor', 'hasOwnProperty']) {
    assert.equal(E.actions.startTrip(s, { regionId: id }, T0).error, 'unknown_region');
    assert.equal(E.actions.sponsorReserve(s, { regionId: id }, T0).error, 'unknown_region');
    assert.equal(E.actions.buyItem(s, { itemId: id }, T0).error, 'unknown_item');
    assert.equal(E.actions.placeItem(s, { itemId: id }, T0).error, 'unknown_item');
    assert.equal(E.actions.setBirdVisible(s, { speciesId: id, enabled: false }, T0).error, 'unknown_bird');
    assert.equal(E.birdStatus(s, id), null);
    const fresh = E.createInitialState(T0, 1);
    assert.equal(E.actions.chooseHome(fresh, { regionId: id }, T0).error, 'unknown_region');
  }
  for (const qty of [1.5, '1', 0, 21, NaN, null]) assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', qty }, T0).error, 'bad_quantity', String(qty));
  assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', qty: 2 }, T0).ok, true);
  assert.ok(BIRDS.length === 114);   // 108 day birds + 6 owls
});

// ───────────── standing invitations: the porch brings trip birds home ─────────────
test('invitations: a trip bird must be lured to the porch; while two wait, no new trip starts', () => {
  const s = start(11);
  s.coins = 1e5;
  let t = T0;
  assert.ok(E.actions.startTrip(s, { regionId: 'english_hedgerow' }, t).ok);
  t = s.trip.endsAt; E.advance(s, t);
  const a = E.actions.finishTrip(s, {}, t).speciesId;
  assert.deepEqual(E.openInvites(s), s.journal[a]?.seenHome ? [] : [a], 'a new trip bird is invited until it visits');
  // two birds nothing on this porch lures (no orange halves, no suet, none of their things)
  s.homeList = s.homeList.filter(id => id !== a);
  s.homeList.push('bohemian_waxwing', 'long_tailed_tit');
  assert.deepEqual(E.openInvites(s), ['bohemian_waxwing', 'long_tailed_tit']);
  const refused = E.actions.startTrip(s, { regionId: 'pacific_coast' }, t);
  assert.equal(refused.error, 'invites_waiting'); assert.deepEqual(refused.waiting, ['bohemian_waxwing', 'long_tailed_tit']);
  assert.ok(E.tripOptions(s).every(o => o.reason === 'invites_waiting' && !o.available));
  const info = E.inviteInfo(s, t);
  assert.deepEqual(info.map(x => [x.speciesId, x.lured]), [['bohemian_waxwing', false], ['long_tailed_tit', false]]);
  for (const x of info) assert.ok(x.needs && x.needs.foods.length && x.needs.likes.length);
  // hiding one is the player's call: a hidden bird does not hold up travel
  E.actions.setBirdVisible(s, { speciesId: 'bohemian_waxwing', enabled: false }, t);
  assert.deepEqual(E.openInvites(s), ['long_tailed_tit']);
  assert.ok(E.actions.startTrip(s, { regionId: 'pacific_coast' }, t).ok);
});

test('invitations: an invited bird with its lure out comes eagerly, and stops being invited once it visits', () => {
  const s = start(12);
  s.coins = 1e5; s.trinkets = 1e4;
  s.homeList.push('bohemian_waxwing');
  E.actions.buyItem(s, { itemId: 'fruit_spike' }, T0); E.actions.placeItem(s, { itemId: 'fruit_spike' }, T0);
  E.actions.refillSeed(s, { seedId: 'orange_halves', autoBuy: true }, T0);
  const row = () => E.visitChances(s, T0).find(r => r.speciesId === 'bohemian_waxwing');
  assert.equal(E.inviteInfo(s, T0)[0].lured, true);
  const invited = row().rate;
  s.journal.bohemian_waxwing = { ...(s.journal.bohemian_waxwing || {}), seenHome: true, visits: 1, firstSeenAt: T0, photos: [], photoCount: 0, bestQuality: 0 };
  const settled = row().rate;
  assert.ok(Math.abs(invited / settled - T.invite.eager) < 1e-9, `eager x${invited / settled}`);
  assert.deepEqual(E.openInvites(s), []);
});

test('benches and baths seat two birds; every seat is honest in availableSpots', () => {
  const s = start(13, 'english_hedgerow');
  s.trinkets = 1e4; s.coins = 1e5;
  for (const id of ['porch_swing', 'bird_bath', 'wind_chime']) { E.actions.buyItem(s, { itemId: id }, T0); E.actions.placeItem(s, { itemId: id }, T0); }
  const spots = E.availableSpots(s);
  assert.deepEqual(spots.porch.map(p => p.seats), [2, 2, 1]);
  assert.equal(spots.freeSeats, 2 + 5);
  let t = T0, shared = 0;
  for (let i = 0; i < 4000; i++) {
    t += 15000; E.advance(s, t);
    if (i % 200 === 0) E.actions.refillSeed(s, {}, t);
    const bySpot = {};
    for (const v of s.visitors) if (v.spot !== 'feeder') (bySpot[v.spot] ||= []).push(v.perch);
    for (const [spot, perches] of Object.entries(bySpot)) {
      assert.ok(perches.length <= (ITEM_SEATS[s.porch.spots[spot]] || 1));
      assert.equal(new Set(perches).size, perches.length);
      if (perches.length === 2) shared++;
    }
    assert.equal(E.availableSpots(s).freeSeats, 7 - s.visitors.length);
  }
  assert.ok(shared > 0, 'two birds share a bench now and then');
  // a saved state with both seats taken survives a reload
  const copy = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(copy.visitors.length, s.visitors.length);
});
const ITEM_SEATS = { porch_swing: 2, bird_bath: 2, welcome_mat: 2, trellis: 2, dust_bath: 2 };
