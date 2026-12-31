// Photos, journal, keepsakes, livestream channel, grants, travel, helpers, fuzzing and the long-run economy.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
import { ITEMS, ITEM_BY_ID } from '../js/data/items.js';
import { simulate } from '../tools/sim.mjs';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0).ok, true);
  return s;
}
function rich(seed = 1, regionId) { const s = start(seed, regionId); s.coins = 1e6; s.trinkets = 1e5; s.feathers = 1e4; return s; }
function until(s, pred, max = 8 * HOUR) {
  for (let t = s.lastTick + 1000; t <= s.lastTick + max; t += 1000) { E.advance(s, t); if (pred(s)) return t; }
  assert.fail('condition never met');
}
/** Checks that must hold after every step of any play-through. */
function invariants(s) {
  for (const c of ['coins', 'trinkets', 'feathers']) assert.ok(Number.isInteger(s[c]) && s[c] >= 0, `${c} = ${s[c]}`);
  const feeder = ITEM_BY_ID[s.porch.feeder.itemId];
  assert.equal(feeder.category, 'feeder');
  assert.ok(s.owned[feeder.id]);
  assert.ok(s.porch.feeder.amount >= 0 && s.porch.feeder.amount <= feeder.capacity + 1e-9, `seed ${s.porch.feeder.amount}`);
  if (s.porch.feeder.seedId) assert.ok(feeder.accepts.includes(s.porch.feeder.seedId));
  for (const [id, n] of Object.entries(s.pantry)) { assert.equal(ITEM_BY_ID[id].category, 'seed'); assert.ok(Number.isInteger(n) && n > 0, `pantry ${id}=${n}`); }
  assert.ok(s.porch.spots.length >= 3 && s.porch.spots.length <= 6);
  const placed = s.porch.spots.filter(Boolean);
  assert.equal(new Set(placed).size, placed.length);
  for (const id of placed) { assert.ok(s.owned[id]); assert.ok(['furniture', 'toy'].includes(ITEM_BY_ID[id].category)); }
  assert.equal(new Set(s.homeList).size, s.homeList.length);
  assert.ok(s.homeList.length >= 8 && s.homeList.length <= BIRDS.length);
  assert.ok(s.homeList.some(id => !s.hidden[id]), 'at least one bird enabled');
  for (const id of BIRDS.filter(b => b.region === s.homeRegion)) assert.ok(s.homeList.includes(id.id));
  const feederBirds = s.visitors.filter(v => v.spot === 'feeder');
  assert.ok(feederBirds.length <= feeder.perches);
  assert.equal(new Set(s.visitors.map(v => v.spot === 'feeder' ? 'f' + v.perch : v.spot + ':' + v.perch)).size, s.visitors.length);
  for (const v of s.visitors) if (v.spot !== 'feeder') assert.ok(v.perch >= 0 && v.perch < (v.spot === 'night' ? E.TUNING.night.perches : ITEM_BY_ID[s.porch.spots[v.spot]].seats || 1), 'a seat the item has');
  for (const v of s.visitors) assert.equal(v.spot === 'night' || v.why === 'roost', !!BIRD_BY_ID[v.speciesId].night, 'owls on the night perches or roosting in the owl box, day birds never');
  assert.equal(new Set(s.visitors.map(v => v.speciesId)).size, s.visitors.length);
  const stay = s.trip && s.trip.kind === 'stay' ? s.trip : null;
  for (const v of s.visitors) {
    assert.ok(v.wanderer || (stay ? BIRD_BY_ID[v.speciesId].region === stay.regionId : s.homeList.includes(v.speciesId)), 'home birds at home, the place\'s birds on a stay (v15: a rare wanderer is out of place by definition)');
    assert.ok(v.leaveAt >= s.lastTick, 'no overdue visitors');
    if (v.spot !== 'feeder' && v.spot !== 'night') assert.ok(s.porch.spots[v.spot]);
  }
  assert.ok(s.gifts.length <= E.TUNING.giftPileCap);
  for (const g of s.gifts) assert.ok(g.coins >= 0 && g.trinkets >= 0 && g.feathers >= 0);
  for (const [id, e] of Object.entries(s.journal)) {
    assert.ok(BIRD_BY_ID[id]);
    assert.ok(e.photos.length <= E.TUNING.photosKept && e.photos.length <= e.photoCount);
    for (let i = 0; i < e.photos.length; i++) { assert.ok(e.photos[i].quality >= 1 && e.photos[i].quality <= 5); if (i) assert.ok(e.photos[i - 1].quality >= e.photos[i].quality); }
    if (e.visits > 0) assert.ok(e.seenHome && s.homeList.includes(id));
    if (e.keepsakeAt) assert.ok(e.visits >= 2);
  }
  assert.ok(s.channel.subscribers >= 0 && s.channel.unclaimed >= 0);
  for (const n of Object.values(s.treats)) assert.ok(Number.isInteger(n) && n > 0 && n <= 9);
  const L = s.channel.live;
  if (L) {
    assert.ok(s.channel.stages[L.stage]);
    for (const sp of L.spots) if (sp) assert.ok(sp.left >= 0 && sp.left <= sp.units);
    assert.equal(new Set(L.birds.map(b => b.spot)).size, L.birds.length, 'one guest per spot');
    for (const b of L.birds) assert.ok(b.until > (L.pausedAt ?? s.lastTick) - 1 && L.spots[b.spot]);   // a stream on hold (expedition) is frozen at pausedAt
    if (L.pausedAt != null) assert.ok(E.onExpedition(s), 'a stream is only on hold during an expedition');
    if (L.region) assert.equal(s.trip && s.trip.kind === 'stay' && s.trip.regionId, L.region, 'a trip stream needs its trip');
  }
  assert.ok(s.grants.offers.length <= E.TUNING.grantSlots && s.grants.active.length <= E.TUNING.grantActiveMax);
  for (const g of s.grants.active) assert.ok(g.progress >= 0 && g.progress <= g.goal);
  if (s.trip && !stay) { assert.notEqual(s.trip.regionId, s.homeRegion); assert.ok(s.trip.sightings.length + s.trip.plan.length === E.TUNING.tripSightings); }
  // v14: a stay or an expedition keeps the home porch in homeStash; home pauses
  assert.equal(!!s.homeStash, !!stay || !!(s.expedition && s.expedition.away && !s.expedition.ready));
  if (stay) {
    assert.notEqual(stay.regionId, s.homeRegion);
    assert.ok(stay.endsAt > s.lastTick, 'a stay over is a stay ended');
    assert.ok(stay.seen.every(id => BIRD_BY_ID[id].region === stay.regionId));
    assert.ok(stay.invites.every(id => stay.seen.includes(id) && !s.homeList.includes(id)));
    assert.ok(stay.invites.length <= E.tripStatus(s).inviteCap);
  }
  if (s.homeStash) {
    assert.equal(s.homeStash.spots.length, s.porch.spots.length);
    const hs = s.homeStash.spots.filter(Boolean);
    assert.equal(new Set(hs).size, hs.length);
    for (const id of hs) assert.ok(s.owned[id]);
    if (!stay) { assert.ok(s.porch.spots.every(x => x === null)); assert.deepEqual(s.visitors, []); }
  }
  assert.ok(Number.isInteger(s.inviteHalves) && s.inviteHalves >= 0);
  if (s.tripReturn) assert.ok(s.inviteHalves >= 2 && s.tripReturn.choices.length && s.tripReturn.choices.every(id => !s.homeList.includes(id)));
  if (s.nextArrivalAt !== null) assert.ok(s.nextArrivalAt >= s.lastTick);
}

// ───────────── photos & journal ─────────────
test('takePhoto: quality 1-5, discovery bonus once, shot limit, best photos kept in order', () => {
  const s = start(3);
  assert.equal(E.actions.takePhoto(s, { visitorId: 'v999' }, T0).error, 'bird_gone');
  assert.equal(E.actions.takePhoto(s, {}, T0).error, 'bird_gone');
  let t = until(s, st => st.visitors.length > 0) + 5000;
  const v = s.visitors[0];
  const bird = BIRD_BY_ID[v.speciesId];
  const coins = s.coins;
  const odds = E.photoOdds(s, v, t);
  const r = E.actions.takePhoto(s, { visitorId: v.id }, t);
  assert.equal(r.ok, true);
  assert.ok(r.quality >= odds.min && r.quality <= odds.max && r.quality >= 1 && r.quality <= 5);
  assert.equal(r.first, true); assert.equal(r.isBest, true);
  assert.deepEqual(Object.keys(r.photo).sort(), ['at', 'auto', 'id', 'itemId', 'pose', 'quality', 'season', 'speciesId', 'spot', 'timeOfDay']);
  assert.equal(r.photo.pose, E.visitorPose(v, t)); assert.equal(r.photo.at, t); assert.equal(r.photo.auto, false);
  assert.equal(r.photo.itemId, v.itemId);
  const types = r.events.map(e => e.type);
  assert.ok(types.includes('photoTaken') && types.includes('discovery'));
  const bonus = r.events.find(e => e.type === 'discovery').reward;
  assert.equal(s.coins, coins + bonus.coins);
  assert.equal(bonus.coins, Math.round(E.TUNING.discoveryCoins * E.TUNING.rarityCoin[bird.rarity - 1]));
  const st = E.birdStatus(s, bird.id);
  assert.equal(st.photoCount, 1); assert.equal(st.bestPhoto, r.photo); assert.equal(st.bestQuality, r.quality);
  if (s.visitors.includes(v) && v.leaveAt > t + 3000) {
    const r2 = E.actions.takePhoto(s, { visitorId: v.id }, t + 1000);
    assert.ok(!r2.events.some(e => e.type === 'discovery'), 'discovery pays once');
    assert.equal(s.coins, coins + bonus.coins);
  }
  // shot limit and journal cap, with a calm bird
  const calm = start(11, 'english_hedgerow');
  let shots = 0, tt = T0;
  for (let i = 0; i < 400 && shots < 12; i++) {
    tt = until(calm, st => st.visitors.some(x => x.speciesId === 'european_robin' && x.photos === 0)) + 3000;
    const robin = calm.visitors.find(x => x.speciesId === 'european_robin');
    for (let k = 0; k < 3; k++) if (calm.visitors.includes(robin)) { assert.equal(E.actions.takePhoto(calm, { visitorId: robin.id }, tt + k * 100).ok, true); shots++; }
    if (calm.visitors.includes(robin)) assert.equal(E.actions.takePhoto(calm, { visitorId: robin.id }, tt + 400).error, 'no_more_shots');
    if (calm.porch.feeder.amount < 30) E.actions.refillSeed(calm, {}, calm.lastTick);
  }
  const e = calm.journal.european_robin;
  assert.equal(e.photoCount, shots);
  assert.equal(e.photos.length, 4);
  assert.equal(e.bestQuality, e.photos[0].quality);
  invariants(calm);
});

function averageQuality(gear, speciesId, n = 300) {
  const s = start(5, BIRD_BY_ID[speciesId].region);
  for (const g of gear) s.owned[g] = 1;
  let sum = 0;
  const v = { id: 'vx', speciesId, spot: 'feeder', perch: 0, itemId: 'tray_feeder', seedId: 'mixed_seed', arrivedAt: T0, leaveAt: T0 + DAY, liked: false, photos: 0, poseSeed: 7 };
  s.visitors.push(v);
  for (let i = 0; i < n; i++) { v.photos = 0; v.leaveAt = T0 + DAY; const r = E.actions.takePhoto(s, { visitorId: v.id }, T0 + 2000 + i * 13000); assert.ok(r.ok); sum += r.quality; }
  return sum / n;
}
test('photo quality: better gear helps, shy birds are harder, a zoom lens tames shyness', () => {
  const phone = averageQuality([], 'european_robin');
  const compact = averageQuality(['point_shoot'], 'european_robin');
  const full = averageQuality(['point_shoot', 'zoom_lens', 'tripod'], 'european_robin');
  assert.ok(phone < compact && compact < full, `${phone} < ${compact} < ${full}`);
  assert.ok(phone >= 1.5 && phone <= 3.5); assert.ok(full >= 4.2);
  const shyPhone = averageQuality([], 'bohemian_waxwing');
  const shyZoom = averageQuality(['zoom_lens'], 'bohemian_waxwing');
  assert.ok(shyPhone < phone - 0.6, `shy ${shyPhone} vs calm ${phone}`);
  assert.ok(shyZoom > shyPhone + 1.2);
  // phone alone can never get 5 stars; full kit can on anything
  const s = start(1); const b = { speciesId: 'european_robin', spot: 0, arrivedAt: T0, leaveAt: T0 + DAY, photos: 0, poseSeed: 1 };
  for (let k = 0; k < 50; k++) assert.ok(E.photoOdds(s, b, T0 + 5000 + k * 12000).max <= 4);
  Object.assign(s.owned, { point_shoot: 1, zoom_lens: 1, tripod: 1 });
  assert.equal(E.photoOdds(s, { ...b, speciesId: 'resplendent_quetzal' }, T0 + 60000).max, 5);
});

test('visitorPose: flies in and out, otherwise a stable pose per 12 s slot from the known set', () => {
  const v = { spot: 'feeder', arrivedAt: T0, leaveAt: T0 + 10 * MIN, poseSeed: 12345 };
  assert.equal(E.visitorPose(v, T0 + 500), 'fly');
  assert.equal(E.visitorPose(v, T0 + 10 * MIN - 500), 'fly');
  const seen = new Set();
  for (let t = T0 + 2000; t < T0 + 10 * MIN - 2000; t += 1000) {
    const p = E.visitorPose(v, t);
    assert.ok(['perch', 'peck', 'sing', 'fluff', 'sleep'].includes(p));
    assert.equal(p, E.visitorPose(v, Math.floor((t - T0) / 12000) * 12000 + T0 + 11999 > T0 + 10 * MIN - 1500 ? t : Math.max(T0 + 1500, Math.floor((t - T0) / 12000) * 12000 + T0)));
    seen.add(p);
  }
  assert.ok(seen.size >= 3);
  assert.ok(!seen.has('sleep'), 'nobody sleeps on the feeder');
});

test('spooking: photographing a very shy bird can flush it; it leaves at once and still leaves a gift', () => {
  let spooks = 0, shots = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = start(seed, 'rainforest_lodge');
    const v = { id: 'vq', speciesId: 'resplendent_quetzal', spot: 'feeder', perch: 1, itemId: 'tray_feeder', seedId: 'mealworms', arrivedAt: T0, leaveAt: T0 + 10 * MIN, liked: false, photos: 0, poseSeed: seed };
    s.visitors.push(v);
    const r = E.actions.takePhoto(s, { visitorId: 'vq' }, T0 + 5000);
    shots++;
    if (r.spooked) {
      spooks++;
      assert.ok(r.events.some(e => e.type === 'birdSpooked'));
      assert.equal(v.leaveAt, T0 + 6500);
      const ev = E.advance(s, T0 + 7000);
      assert.ok(ev.some(e => e.type === 'birdLeft' && e.visitorId === 'vq'));
      assert.ok(ev.some(e => e.type === 'giftLeft' && e.speciesId === 'resplendent_quetzal'));
    }
  }
  assert.ok(spooks > shots * 0.15 && spooks < shots * 0.55, `${spooks}/${shots}`);
});

test('trail cam: automatic photos of unphotographed visitors, never better than 3 stars, discovery still paid', () => {
  const s = start(4);
  s.owned.trail_cam = 1;
  const ev = E.advance(s, T0 + 4 * HOUR);
  const recap = ev.at(-1).recap;
  assert.ok(recap.autoPhotos.length >= 2, `${recap.autoPhotos.length} auto photos`);
  let photos = 0;
  for (const e of Object.values(s.journal)) for (const p of e.photos) { photos++; assert.equal(p.auto, true); assert.ok(p.quality <= 3 && p.quality >= 1); }
  assert.ok(photos >= 2);
  assert.ok(s.coins > E.TUNING.start.coins, 'discovery bonuses arrived');
  const without = start(4);
  E.advance(without, T0 + 4 * HOUR);
  assert.equal(without.stats.photos, 0);
});

test('journal: visits, first seen, completion counters and bird status', () => {
  const s = start(2);
  const before = E.journalCompletion(s);
  assert.deepEqual([before.total, before.listed, before.seenHome, before.homeComplete, before.rosterComplete], [BIRDS.length, 20, 0, false, false]);
  assert.equal(before.byRegion.eastern_backyard.listed, 20);   // 19 day birds + the screech-owl
  assert.equal(before.byRegion.outback_station.listed, 0);
  const t = until(s, st => st.stats.visits >= 4);
  const c = E.journalCompletion(s);
  assert.ok(c.seenHome >= 1 && c.seenHome <= 4);
  let visits = 0;
  for (const [id, e] of Object.entries(s.journal)) {
    visits += e.visits;
    assert.ok(e.firstSeenAt > T0 && e.firstSeenAt <= t && e.lastSeenAt >= e.firstSeenAt);
    const st = E.birdStatus(s, id);
    assert.deepEqual([st.onHomeList, st.enabled, st.seenHome, st.visits, st.hasKeepsake], [true, true, true, e.visits, false]);
  }
  assert.equal(visits, s.stats.visits);
  const stranger = E.birdStatus(s, 'galah');
  assert.deepEqual([stranger.onHomeList, stranger.known, stranger.seenHome, stranger.visits, stranger.bestPhoto], [false, false, false, 0, null]);
  assert.equal(E.birdStatus(s, 'dodo'), null);
});

test('keepsakes: every species eventually gives its one keepsake, exactly once, never early', (tt) => {
  // a test of the keepsake rules, not of the calendar: T0 is January, and a summer migrant with quiet nights (v13) can
  // take longer than the test's 105 days, so seasons are off here (as in the long-tail pacing test)
  const st0 = E.TUNING.season.straggler; E.TUNING.season.straggler = 1; tt.after(() => { E.TUNING.season.straggler = st0; });
  for (const region of REGIONS) {
    const s = rich(7, region.id);
    E.setTimeZone(s, 0);   // the phone's clock: nights fall, so the region's owl comes too
    for (const id of ITEMS.filter(i => i.category === 'feeder' && !i.starter)) E.actions.buyItem(s, { itemId: id.id }, T0);
    let t = T0; const got = {}; const n = BIRDS.filter(b => b.region === region.id).length;
    const plans = [['tray_feeder', 'mixed_seed'], ['tray_feeder', 'mealworms'], ['tube_feeder', 'nyjer'], ['tube_feeder', 'sunflower'], ['suet_cage', 'suet_cake'], ['nectar_feeder', 'nectar'], ['fruit_spike', 'orange_halves']];
    for (let round = 0; round < 60 && Object.keys(got).length < n; round++) {
      for (const [feeder, seed] of plans) {
        if (s.porch.feeder.itemId !== feeder) E.actions.placeItem(s, { itemId: feeder }, t);
        E.actions.refillSeed(s, { seedId: seed, autoBuy: true }, t);
        t += 6 * HOUR;
        E.advance(s, t);
        const r = E.actions.collectGifts(s, {}, t);
        for (const k of r.keepsakes || []) { assert.equal(got[k.speciesId], undefined, 'never twice'); assert.equal(k.keepsakeId, BIRD_BY_ID[k.speciesId].keepsake.id); got[k.speciesId] = true; }
      }
    }
    assert.equal(Object.keys(got).length, n, `${region.id}: ${Object.keys(got).length}/${n} keepsakes`);
    for (const id of s.homeList) {
      const e = s.journal[id];
      assert.ok(e.keepsakeAt, id);
      assert.ok(e.visits >= 2);
      assert.ok(e.keepsakeAt - e.firstSeenAt >= E.TUNING.keepsakeMinHours * HOUR, `${id}: not within its first hours`);
      assert.equal(E.keepsakeOdds(s, id).mood, 'given');
    }
    assert.ok((t - T0) / DAY > 3, 'a whole home set takes days, not hours');
    assert.equal(E.journalCompletion(s).byRegion[region.id].keepsakes, n);
    assert.equal(E.journalCompletion(s).homeComplete, true);
    invariants(s);
  }
});

test('gifts: coins always, trinkets often, feathers rarely and more from rare birds; liked items attract', () => {
  const s = rich(21, 'desert_canyon');
  for (const id of ['dust_bath', 'welcome_mat', 'mirror_bell']) { E.actions.buyItem(s, { itemId: id }, T0); E.actions.placeItem(s, { itemId: id }, T0); }
  const plain = rich(21, 'desert_canyon');
  const by = {}; let t = T0;
  for (let i = 0; i < 1200; i++) {
    t += 2 * HOUR;
    for (const st of [s, plain]) { E.advance(st, t); E.actions.refillSeed(st, { seedId: 'mealworms', autoBuy: true }, t); if (st.away) E.actions.dismissAway(st, {}, t); }
    for (const g of s.gifts) { const r = BIRD_BY_ID[g.speciesId].rarity; const b = (by[r] ||= { n: 0, coins: 0, trinkets: 0, feathers: 0 }); b.n++; b.coins += g.coins; b.trinkets += g.trinkets > 0; b.feathers += g.feathers; assert.ok(g.coins >= 1); }
    E.actions.collectGifts(s, {}, t); E.actions.collectGifts(plain, {}, t);
  }
  assert.ok(by[2].n > 300 && by[5].n > 50, JSON.stringify(by));
  assert.ok(by[5].coins / by[5].n > 3 * by[2].coins / by[2].n, 'rare birds pay more');
  assert.ok(by[2].trinkets / by[2].n > 0.15 && by[2].trinkets / by[2].n < 0.6, 'trinkets often');
  assert.ok(by[5].feathers / by[5].n > 0.1 && by[5].feathers / by[5].n < 0.35, 'feathers from rare birds');
  assert.ok(by[2].feathers / by[2].n < 0.04, 'feathers rarely from common birds');
  // the roadrunner likes all three placed items: it visits clearly more often than on a bare porch
  assert.ok(s.journal.greater_roadrunner.visits > 1.5 * plain.journal.greater_roadrunner.visits, `${s.journal.greater_roadrunner.visits} vs ${plain.journal.greater_roadrunner.visits}`);
  const chances = E.visitChances(s).find(r => r.speciesId === 'greater_roadrunner');
  assert.deepEqual(chances.likedPlaced.sort(), ['dust_bath', 'mirror_bell', 'welcome_mat']);
});

// ───────────── channel ─────────────
// (the feeder livestream channel has its own file: tests/stream.test.js)

// ───────────── grants ─────────────
test('grants: offers rotate over time, accept/abandon/claim and their refusals', () => {
  const s = start(10);
  assert.equal(s.grants.offers.length, 2);
  assert.equal(E.actions.acceptGrant(s, { grantId: 'nope' }, T0).error, 'unknown_grant');
  assert.equal(E.actions.claimGrant(s, { grantId: 'nope' }, T0).error, 'unknown_grant');
  assert.equal(E.actions.abandonGrant(s, { grantId: 'nope' }, T0).error, 'unknown_grant');
  for (const o of s.grants.offers) { const d = E.describeGrant(o); assert.ok(d.title && d.text && d.sponsor); assert.ok(o.reward.coins > 0); assert.equal(o.expiresAt, T0 + DAY); }
  const [a, b] = s.grants.offers;
  const acc = E.actions.acceptGrant(s, { grantId: a.id }, T0);
  assert.equal(acc.ok, true); assert.deepEqual([acc.grant.progress, acc.grant.done, acc.grant.acceptedAt], [0, false, T0]);
  assert.equal(E.actions.acceptGrant(s, { grantId: a.id }, T0).error, 'unknown_grant');
  assert.equal(E.actions.claimGrant(s, { grantId: a.id }, T0).error, 'not_complete');
  assert.equal(E.actions.acceptGrant(s, { grantId: b.id }, T0).ok, true);
  E.advance(s, T0 + 4 * HOUR + 1);
  assert.equal(s.grants.offers.length, 1, 'a new offer every tick');
  assert.equal(E.actions.acceptGrant(s, { grantId: s.grants.offers[0].id }, s.lastTick).error, 'too_many_grants');
  assert.equal(E.actions.abandonGrant(s, { grantId: b.id }, s.lastTick).ok, true);
  assert.equal(s.grants.active.length, 1);
  // offers fill up to the slot count, then old ones expire and are replaced
  E.advance(s, T0 + 20 * HOUR);
  assert.equal(s.grants.offers.length, 3);
  const ids = s.grants.offers.map(o => o.id);
  E.advance(s, T0 + 3 * DAY);
  assert.equal(s.grants.offers.length, 3);
  assert.ok(s.grants.offers.every(o => !ids.includes(o.id)), 'stale offers were replaced');
  assert.ok(s.grants.offers.every(o => o.expiresAt > s.lastTick));
  // an accepted grant has 4 days; one that is finished waits for its claim for ever, one that is not frees its slot
  assert.equal(s.grants.active.length, 1);
  assert.equal(s.grants.active[0].expiresAt, T0 + E.TUNING.grantActiveTtlMs);
  const done = s.grants.active[0].done;
  const ev = E.advance(s, T0 + 4 * DAY + 4 * HOUR + 1);
  assert.equal(s.grants.active.length, done ? 1 : 0);
  if (!done) assert.ok(s.away || ev.some(e => e.type === 'grantExpired'));
});

function withGrant(s, g) {
  const grant = { id: 'gt' + s.nextId++, reward: { coins: 100, feathers: 1 }, progress: 0, species: [], done: false, acceptedAt: s.lastTick, goal: 1, params: {}, ...g };
  s.grants.active = [grant];
  return grant;
}
test('grant types: visits, group photos, quality photo and footage all track, complete and pay', () => {
  // log_visits
  let s = start(13);
  let g = withGrant(s, { type: 'log_visits', params: { speciesId: 'mourning_dove' }, goal: 3 });
  let done = [];
  for (let t = T0 + 1000; !g.done; t += 1000) { for (const ev of E.advance(s, t)) if (ev.type === 'grantComplete') done.push(ev); if (t > T0 + 6 * HOUR) assert.fail('never completed'); }
  assert.equal(done.length, 1); assert.equal(done[0].grantId, g.id);
  assert.equal(s.journal.mourning_dove.visits, 3);
  assert.deepEqual(E.grantProgress(g), { progress: 3, goal: 3, pct: 1, done: true });
  const coins = s.coins, feathers = s.feathers;
  const claim = E.actions.claimGrant(s, { grantId: g.id }, s.lastTick);
  assert.deepEqual(claim.reward, { coins: 100, trinkets: 0, feathers: 1 });
  assert.deepEqual([s.coins, s.feathers, s.grants.completed, s.grants.active.length], [coins + 100, feathers + 1, 1, 0]);

  // photo_group: distinct species inside the group only
  s = start(14);
  g = withGrant(s, { type: 'photo_group', params: { group: { kind: 'size', value: 's' } }, goal: 2 });
  const snapped = new Set();
  for (let i = 0; i < 4000 && !g.done; i++) {
    const t = s.lastTick + 5000; E.advance(s, t);
    for (const v of s.visitors.slice()) if (v.photos === 0 && E.visitorPose(v, t) !== 'fly') { E.actions.takePhoto(s, { visitorId: v.id }, t); snapped.add(v.speciesId); }
    if (s.porch.feeder.amount < 20) E.actions.refillSeed(s, {}, t);
  }
  assert.equal(g.done, true);
  assert.equal(g.species.length, 2); assert.ok(g.species.every(id => BIRD_BY_ID[id].size === 's'));
  assert.ok(E.describeGrant(g).text.includes('small'));

  // quality_photo: needs the stars and the rarity
  s = start(15);
  g = withGrant(s, { type: 'quality_photo', params: { minQuality: 4, minRarity: 2 } });
  Object.assign(s.owned, { point_shoot: 1, zoom_lens: 1, tripod: 1 });
  const mk = (speciesId, id) => { const v = { id, speciesId, spot: 'feeder', perch: 0, itemId: 'tray_feeder', seedId: 'sunflower', arrivedAt: T0, leaveAt: T0 + HOUR, liked: false, photos: 0, poseSeed: 3 }; s.visitors.push(v); return v; };
  mk('black_capped_chickadee', 'va');
  for (let k = 0; k < 3; k++) E.actions.takePhoto(s, { visitorId: 'va' }, T0 + 5000 + k);
  assert.equal(g.done, false, 'a common bird does not count');
  mk('northern_cardinal', 'vb').perch = 1;
  let res;
  for (let k = 0; k < 3 && !g.done; k++) res = E.actions.takePhoto(s, { visitorId: 'vb' }, T0 + 6000 + k);
  assert.equal(g.done, true);
  assert.ok(res.events.some(e => e.type === 'grantComplete'));
  assert.ok(res.quality >= 4);

  // footage: only counts while the channel is live with a bird in frame
  s = start(16);
  let t = until(s, st => st.stats.visits >= 1);
  g = withGrant(s, { type: 'footage', params: { hours: 1 }, goal: HOUR });
  E.advance(s, t + 30 * MIN);
  assert.equal(g.progress, 0, 'no channel, no footage');
  E.actions.startChannel(s, {}, s.lastTick);
  E.advance(s, s.lastTick + 20 * MIN);
  assert.equal(g.progress, 0, 'a channel that is not streaming films nothing');
  const f0 = s.channel.footageMs;
  let completeAt = null;
  for (t = s.lastTick + 1000; !completeAt && t < T0 + 3 * DAY; t += 1000) {
    for (const ev of E.advance(s, t)) if (ev.type === 'grantComplete') completeAt = ev.at;
    if (!s.channel.live) assert.ok(E.actions.goLive(s, {}, t).ok);
  }
  assert.ok(completeAt, 'an hour of birds on the stage completes it');
  assert.ok(s.channel.footageMs - f0 <= HOUR + (s.lastTick - completeAt));
  assert.equal(g.progress, HOUR); assert.equal(E.grantProgress(g).progress, 1);
  assert.ok(completeAt - T0 > HOUR);
});

test('grant offers are always achievable with the current list and gear', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = start(seed, REGIONS[seed % 6].id);
    if (seed % 2) { E.advance(s, T0 + 2 * MIN); E.actions.startChannel(s, {}, s.lastTick); }
    if (seed % 3 === 0) Object.assign(s.owned, { point_shoot: 1, zoom_lens: 1 });
    for (let d = 1; d <= 12; d++) {
      E.advance(s, T0 + d * 8 * HOUR);
      for (const o of s.grants.offers) {
        const list = s.homeList.map(id => BIRD_BY_ID[id]);
        const d2 = E.describeGrant(o); assert.ok(d2.text.length > 10);
        if (o.type === 'log_visits') { assert.ok(s.homeList.includes(o.params.speciesId)); assert.ok(o.goal >= 2 && o.goal <= 8); }
        if (o.type === 'photo_group') {
          const g = o.params.group;
          const pool = list.filter(b => g.kind === 'any' || (g.kind === 'region' && b.region === g.value) || (g.kind === 'size' && b.size === g.value) || (g.kind === 'diet' && b.diet.includes(g.value)));
          assert.ok(o.goal >= 2 && o.goal <= pool.length, `${JSON.stringify(g)} goal ${o.goal} pool ${pool.length}`);
        }
        if (o.type === 'quality_photo') { assert.ok(list.some(b => b.rarity >= o.params.minRarity)); if (!s.owned.point_shoot && !s.owned.zoom_lens) assert.equal(o.params.minQuality, 3); }
        if (o.type === 'footage') { assert.ok(s.channel.started); assert.equal(o.goal, o.params.hours * HOUR); }
        assert.ok(o.reward.coins >= 5 && (o.reward.feathers || 0) <= 2);
      }
      for (const o of s.grants.offers.slice()) E.actions.acceptGrant(s, { grantId: o.id }, s.lastTick);
      for (const g of s.grants.active.slice()) E.actions.abandonGrant(s, { grantId: g.id }, s.lastTick);
    }
  }
});

// ───────────── travel ─────────────
test('startTrip: a stay of a length you pick; costs coins, refuses bad requests', () => {
  const s = start(1);
  const fresh = E.createInitialState(T0, 1);
  assert.equal(E.actions.startTrip(fresh, { regionId: 'pacific_coast' }, T0).error, 'no_home');
  assert.equal(E.actions.startTrip(s, { regionId: 'moon' }, T0).error, 'unknown_region');
  assert.equal(E.actions.startTrip(s, { regionId: 'eastern_backyard' }, T0).error, 'home_region');
  assert.equal(E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: 'forever' }, T0).error, 'unknown_length');
  assert.equal(E.actions.finishTrip(s, {}, T0).error, 'no_trip');
  assert.equal(E.actions.goHome(s, {}, T0).error, 'no_stay');
  const opts = E.tripOptions(s);
  assert.equal(opts.length, 5);
  s.coins = 0;
  for (const o of E.tripOptions(s)) {
    assert.equal(o.cost, E.tripCost(s, o.regionId));
    const n = BIRDS.filter(b => b.region === o.regionId).length;
    assert.deepEqual([o.missing.length, o.owned.length, o.total, o.complete, o.affordable, o.available, o.reason], [n, 0, n, false, false, false, 'cannot_afford']);
    assert.deepEqual(o.lengths.map(l => l.id), ['3h', '1d', '2d', '3d', '7d']);
    assert.equal(o.views.length, 3);
  }
  const poor = E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: '1d' }, T0);
  assert.equal(poor.error, 'cannot_afford'); assert.equal(poor.price.coins, E.stayPrice(s, 'pacific_coast', '1d').coins);
  s.coins = 5000;
  const cost = E.stayPrice(s, 'pacific_coast', '1d').coins;
  const r = E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: '1d' }, T0);
  assert.equal(r.ok, true); assert.equal(r.cost, cost); assert.equal(s.coins, 5000 - cost);
  assert.equal(r.endsAt, T0 + DAY);
  assert.equal(E.actions.startTrip(s, { regionId: 'desert_canyon', lengthId: '3h' }, T0).error, 'trip_in_progress');
  assert.ok(E.tripOptions(s).every(o => o.reason === 'trip_in_progress' && !o.available));
  assert.equal(E.actions.finishTrip(s, {}, T0 + HOUR).error, 'stay');
  const st = E.tripStatus(s, T0 + HOUR);
  assert.deepEqual([st.stay, st.regionId, st.ready, st.remainingMs, st.lengthId], [true, 'pacific_coast', false, r.endsAt - T0 - HOUR, '1d']);
  assert.ok(st.progress > 0 && st.progress < 1);
  assert.equal(E.tripStatus(start(2)), null);
});

test('trip costs: farther and richer regions cost more and take longer; a bird brought home from a region adds a small step to that region only', () => {
  const s = start(1, 'eastern_backyard');
  const cost = id => E.tripCost(s, id), dur = id => E.tripDuration(s, id);
  assert.ok(cost('outback_station') > cost('rainforest_lodge') && cost('rainforest_lodge') > cost('pacific_coast'));
  assert.ok(cost('english_hedgerow') > cost('desert_canyon'));
  assert.ok(dur('outback_station') > dur('english_hedgerow') && dur('english_hedgerow') > dur('desert_canyon'));
  const before = E.tripOptions(s).map(o => o.cost);
  s.homeList.push('house_finch');   // a Pacific Coast bird
  assert.deepEqual(E.tripOptions(s).map(o => o.cost), E.tripOptions(s).map((o, i) => before[i] + (o.regionId === 'pacific_coast' ? E.TUNING.tripCostStep : 0)), 'only that region gets dearer');
  assert.ok(E.tripOptions(s).every(o => o.fareStep === E.TUNING.tripCostStep && o.souvenir === null));
  assert.ok(E.TUNING.tripCostStep <= 0.4 * Math.min(...before), 'fares rise gently, never doubling');
  for (const o of E.tripOptions(s)) assert.ok(o.cost <= E.tripBaseFare(s, o.regionId) + 7 * E.TUNING.tripCostStep, 'never a treadmill: a fare depends on its region alone');
  for (const home of REGIONS) {
    const h = start(1, home.id);
    const fares = E.tripOptions(h).map(o => o.cost);
    assert.ok(Math.min(...fares) <= 200, `${home.id}: the nearest trip is cheap (${Math.min(...fares)})`);
    for (const c of fares) assert.ok(c >= 100 && c <= 600, `${home.id} ${c}`);
  }
});

test('stays: home pauses, the place\'s birds come to your porch there and are marked seen-away', () => {
  const s = start(5);
  s.coins = 5000;
  E.actions.startTrip(s, { regionId: 'rainforest_lodge', lengthId: '3h' }, T0);
  const end = s.trip.endsAt;
  const sightings = [];
  let home = 0;
  for (let t = T0 + MIN; t <= end + MIN; t += MIN) {
    for (const ev of E.advance(s, t)) {
      if (ev.type === 'staySighting') { sightings.push(ev); assert.equal(ev.regionId, 'rainforest_lodge'); assert.equal(ev.isNew, true); assert.ok(ev.at > T0 && ev.at < end); }
      if (ev.type === 'tripHome') home++;
    }
    if (t < end) assert.equal(E.tripStatus(s, t).seen.length, sightings.length);
  }
  assert.equal(home, 1);
  assert.ok(sightings.length >= 3, `${sightings.length} kinds of bird in 3 hours`);
  assert.equal(new Set(sightings.map(e => e.speciesId)).size, sightings.length);
  for (const ev of sightings) {
    assert.equal(BIRD_BY_ID[ev.speciesId].region, 'rainforest_lodge');
    const st = E.birdStatus(s, ev.speciesId);
    assert.deepEqual([st.seenAway, st.seenHome, st.onHomeList, st.known], [true, false, false, true]);
    assert.equal(st.firstSeenAwayAt, ev.at);
  }
  assert.equal(E.journalCompletion(s).seenAway, sightings.length);
  assert.equal(s.trip, null);
  assert.deepEqual(s.tripLog.at(-1), { regionId: 'rainforest_lodge', startedAt: T0, finishedAt: end, speciesId: null, invited: [], sightings: sightings.map(e => e.speciesId), guide: false, lengthId: '3h', early: false });
  assert.equal(s.inviteHalves, 1, 'half an invite for 3 hours');
  assert.equal(s.homeList.length, 20);   // 19 Eastern Backyard birds + the owl
});

test('stays never repeat a bird: one day per bird completes a region, then the roster, then souvenirs', () => {
  for (const seed of [1, 2]) for (const home of [REGIONS[seed % 6].id, REGIONS[(seed + 3) % 6].id]) {
    const s = start(seed, home);
    let t = T0, trips = 0;
    const order = REGIONS.filter(r => r.id !== home);
    while (E.journalCompletion(s).listed < BIRDS.length) {
      const region = order[(trips * 7 + seed) % 5].id;
      const opt = E.tripOptions(s).find(o => o.regionId === region);
      if (opt.complete) { trips++; order.push(order.shift()); continue; }
      const price = opt.lengths.find(l => l.id === '1d').price.coins;
      s.coins = price;
      const before = s.homeList.slice();
      assert.equal(E.actions.startTrip(s, { regionId: region, lengthId: '1d', setup: 'home' }, t).ok, true);
      assert.equal(s.coins, 0);
      // sometimes the app stayed closed for the whole stay, sometimes it ticked along (and the player invited a bird)
      if (trips % 2) {
        for (let x = s.lastTick + 20 * MIN; x < s.trip.endsAt - HOUR; x += 20 * MIN) E.advance(s, x);
        const id = E.tripStatus(s).newSeen[0];
        if (id) assert.equal(E.actions.inviteHome(s, { speciesId: id }, s.lastTick).ok, true);
      }
      const end = s.trip.endsAt;
      E.advance(s, end + (trips % 3) * HOUR);
      const log = s.tripLog.at(-1);
      let got = log.invited[0];
      if (!got) {
        assert.ok(s.tripReturn && s.tripReturn.choices.length, 'a new bird is always seen while the region is incomplete');
        got = s.tripReturn.choices[0];
        assert.equal(E.actions.pickTripBird(s, { speciesId: got }, s.lastTick).ok, true);
      }
      assert.ok(!before.includes(got), 'never a repeat');
      assert.equal(BIRD_BY_ID[got].region, region);
      assert.ok(log.sightings.includes(got));
      assert.equal(s.homeList.length, before.length + 1, 'one bird per day');
      assert.equal(s.inviteHalves, 0);
      t = s.lastTick + MIN;
      trips++;
      assert.ok(trips < 400);
    }
    const away = BIRDS.filter(b => b.region !== home).length;
    assert.equal(s.stats.trips, away, `exactly one bird per day away: ${away} stays for ${away} birds`);
    assert.equal(new Set(s.homeList).size, BIRDS.length);
    assert.equal(E.journalCompletion(s).rosterComplete, true);
    assert.ok(E.tripOptions(s).every(o => o.complete && o.missing.length === 0));
    // a fully collected region gives a souvenir at the end of a stay
    const region = order[0].id;
    const paid = E.stayPrice(s, region, '1d').coins;
    s.coins = paid;
    E.actions.startTrip(s, { regionId: region, lengthId: '1d' }, t);
    const ev = E.advance(s, s.trip.endsAt).find(e => e.type === 'tripHome');
    assert.deepEqual(ev.invited, []);
    assert.ok(ev.souvenir.coins > 0 && ev.souvenir.coins <= paid, 'souvenirs give the fare back but cannot be farmed for coins');
    assert.ok(paid - ev.souvenir.coins < 5, 'a souvenir trip loses no money');
    assert.equal(s.homeList.length, BIRDS.length);
    invariants(s);
  }
});

test('stays: rarer birds are less likely to be the first new bird that drops in', () => {
  const firstPick = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const N = 400;
  for (let seed = 1; seed <= N; seed++) {
    const s = start(seed, 'eastern_backyard');
    s.coins = 5000;
    E.actions.startTrip(s, { regionId: 'english_hedgerow', lengthId: '3h' }, T0);
    E.advance(s, T0 + 40 * MIN);
    const id = s.trip.seen[0];
    firstPick[BIRD_BY_ID[id].rarity]++;
  }
  // per bird: divide by how many English Hedgerow birds have each rarity (five 1s, four 2s, three 3s, two 4s, one 5 since the second wave)
  const n = r => BIRDS.filter(b => b.region === 'english_hedgerow' && b.rarity === r).length;
  const per = { 1: firstPick[1] / n(1), 2: firstPick[2] / n(2), 3: firstPick[3] / n(3), 4: firstPick[4] / n(4), 5: firstPick[5] / n(5) };
  assert.ok(per[1] > per[3] && per[3] > per[5], JSON.stringify(per));
  assert.ok(per[1] > 2.5 * per[5], JSON.stringify(per));
  assert.ok(firstPick[5] > 0 && firstPick[4] > 0, 'but every bird can turn up');
});

test('trip birds visiting home still need the right food', () => {
  const s = rich(4, 'eastern_backyard');
  s.homeList.push('keel_billed_toucan', 'galah'); // as if brought home from trips
  E.advance(s, T0 + 3 * DAY - 1);
  let t = T0 + 3 * DAY;
  for (let i = 0; i < 40; i++) { E.actions.refillSeed(s, {}, t); t += 4 * HOUR; E.advance(s, t); }
  assert.ok(s.journal.galah.visits > 0, 'the galah eats mixed seed');
  assert.equal(s.journal.keel_billed_toucan, undefined, 'the toucan does not');
  const row = E.visitChances(s).find(r => r.speciesId === 'keel_billed_toucan');
  E.actions.refillSeed(s, {}, t);
  assert.equal(E.visitChances(s).find(r => r.speciesId === 'keel_billed_toucan').reason, 'wrong_food');
  void row;
  for (const id of ['fruit_spike']) { E.actions.buyItem(s, { itemId: id }, t); E.actions.placeItem(s, { itemId: id }, t); }
  for (let i = 0; i < 60 && !s.journal.keel_billed_toucan; i++) { E.actions.refillSeed(s, { seedId: 'orange_halves', autoBuy: true }, t); t += 4 * HOUR; E.advance(s, t); }
  assert.ok(s.journal.keel_billed_toucan.seenHome);
});

// ───────────── helpers ─────────────
test('helpers: canAfford, attractionPreview, visitChances, refillOptions, shopCatalog, feederInfo', (tt) => {
  // seasons off: T0 is in January and this checks the plain formula (migrants have their own tests in seasons.test.js)
  const straggler = E.TUNING.season.straggler; E.TUNING.season.straggler = 1; tt.after(() => { E.TUNING.season.straggler = straggler; });
  const s = start(1);
  assert.equal(E.canAfford(s, {}), true); assert.equal(E.canAfford(s, undefined), true);
  assert.equal(E.canAfford(s, { coins: 40 }), true); assert.equal(E.canAfford(s, { coins: 41 }), false);
  assert.equal(E.canAfford(s, { coins: 1, trinkets: 6 }), true); assert.equal(E.canAfford(s, { coins: 1, feathers: 1 }), false);

  const seed = E.attractionPreview(s, 'suet_cake');
  const suetHome = BIRDS.filter(b => b.region === 'eastern_backyard' && b.diet.includes('suet_cake')).map(b => b.id).sort();
  assert.deepEqual(seed.listed.sort(), suetHome);
  assert.ok(suetHome.includes('blue_jay') && suetHome.includes('carolina_wren'));
  assert.equal(seed.total, BIRDS.filter(b => b.diet.includes('suet_cake')).length);
  assert.equal(seed.elsewhere, seed.total - suetHome.length);
  assert.deepEqual(seed.newToJournal.sort(), seed.listed);
  E.actions.setBirdVisible(s, { speciesId: 'blue_jay', enabled: false }, T0);
  const again = E.attractionPreview(s, 'suet_cake');
  assert.deepEqual(again.hidden, ['blue_jay']); assert.equal(again.listed.length, suetHome.length - 1);
  assert.deepEqual(E.attractionPreview(s, 'flower_box').listed.sort(), ['american_goldfinch', 'carolina_wren', 'indigo_bunting', 'ruby_throated_hummingbird']);
  assert.ok(E.attractionPreview(s, 'nectar_feeder').listed.includes('ruby_throated_hummingbird'));
  assert.equal(E.attractionPreview(s, 'nope'), null);
  for (const it of ITEMS) if (it.category !== 'camera') assert.ok(E.attractionPreview(s, it.id).total > 0, `${it.id} attracts somebody`);

  const chances = E.visitChances(s);
  assert.equal(chances.length, BIRDS.filter(b => b.region === 'eastern_backyard').length);
  assert.ok(Math.abs(chances.reduce((a, r) => a + r.share, 0) - 1) < 1e-9);
  // a home bird whose food is not out still looks in now and then (a "local"), at localDraw of its rate
  const cardinal = chances.find(r => r.speciesId === 'northern_cardinal');
  assert.deepEqual([cardinal.reason, cardinal.why, cardinal.eats], [null, 'local', false]);
  assert.ok(cardinal.rate > 0 && cardinal.rate <= E.TUNING.visitsPerHour[1] * E.TUNING.localDraw + 1e-9, 'a regular, so gently crowded');
  s.homeList.push('keel_billed_toucan');   // a trip bird gets no such favour
  assert.equal(E.visitChances(s).find(r => r.speciesId === 'keel_billed_toucan').reason, 'wrong_food');
  s.homeList.pop();
  assert.equal(chances.find(r => r.speciesId === 'blue_jay').reason, 'hidden');
  assert.equal(chances.find(r => r.speciesId === 'mourning_dove').reason, null);
  // nobody is on the porch yet, so "right now" equals the formula: the home birds that eat mixed seed at their rate,
  // plus the local regulars (rarity 1-2) looking in, gently crowded, plus the rare locals (3+) at their own rate
  const V = E.TUNING.visitsPerHour, L = E.TUNING.localDraw;
  const home = BIRDS.filter(b => b.region === 'eastern_backyard' && b.id !== 'blue_jay' && !b.night);   // blue jay is hidden; the owl keeps its own draw
  const eaters = home.filter(b => b.diet.includes('mixed_seed')), locals = home.filter(b => !b.diet.includes('mixed_seed'));
  assert.deepEqual(eaters.map(b => b.rarity).sort(), [1, 1, 1, 1, 1, 2, 2]);   // chickadee, dove, goldfinch, titmouse, white-throated sparrow; the wren, red-winged blackbird
  const raw = eaters.reduce((a, b) => a + V[b.rarity - 1], 0) + locals.filter(b => b.rarity <= 2).reduce((a, b) => a + V[b.rarity - 1] * L, 0);
  const crowd = 1 / Math.cbrt(1 + (raw / E.TUNING.crowdCap) ** 3);
  const rare = locals.filter(b => b.rarity >= 3).reduce((a, b) => a + V[b.rarity - 1], 0);
  assert.ok(Math.abs(E.trafficRate(s) - (raw * crowd + rare * E.porchFame(s) * L)) < 1e-9, 'the rarest locals still getting to know a new porch');
  const dove = chances.find(r => r.speciesId === 'mourning_dove');
  assert.deepEqual([dove.why, dove.present, dove.coolingUntil], ['food', false, null]);
  assert.ok(dove.perHour > 0 && dove.perHour < dove.rate && Math.abs(dove.everyMs - HOUR / dove.perHour) < 1);

  const refill = E.refillOptions(s);
  assert.deepEqual(refill.map(r => r.seedId), ITEM_BY_ID.tray_feeder.accepts);
  assert.deepEqual([refill[0].loaded, refill[0].need, refill[0].canRefill, refill[0].stock], [true, 0, false, Infinity]);
  const cap = ITEM_BY_ID.tray_feeder.capacity;
  assert.deepEqual([refill[1].loaded, refill[1].need, refill[1].bagsNeeded, refill[1].buyCost, refill[1].canRefill], [false, cap, Math.ceil(cap / 100), Math.ceil(cap / 100) * 24, true]);

  const shop = E.shopCatalog(s);
  assert.equal(shop.length, ITEMS.length);
  assert.equal(E.shopCatalog(s, 'toy').length, 8);
  const tray = shop.find(r => r.id === 'tray_feeder');
  assert.deepEqual([tray.owned, tray.placed, tray.canBuy], [true, 'feeder', false]);
  assert.equal(shop.find(r => r.id === 'mixed_seed').loaded, true);
  assert.deepEqual(shop.find(r => r.id === 'nyjer').feeders, ['tube_feeder']);
  assert.equal(shop.find(r => r.id === 'sunflower').canBuy, true);

  const f = E.feederInfo(s);
  assert.deepEqual([f.itemId, f.seedId, f.amount, f.capacity, f.pct, f.empty, f.perches, f.perchesUsed], ['tray_feeder', 'mixed_seed', cap, cap, 1, false, 2, 0]);
  assert.equal(f.emptyAt, T0 + cap / E.TUNING.spoilPerHour * HOUR, 'a full tray spoils away slowly with nobody eating');
  assert.ok(E.seedAmount(s, T0 + 2 * HOUR) === cap - 2 * E.TUNING.spoilPerHour);
});

// ───────────── fuzz & long-run ─────────────
test('fuzz: random actions at random times never break an invariant or make a currency negative', () => {
  const names = Object.keys(E.actions).filter(n => n !== 'chooseHome');
  for (let seed = 1; seed <= 12; seed++) {
    let x = seed * 2654435761 >>> 0;
    const rnd = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
    const pick = a => a[Math.floor(rnd() * a.length)];
    const s = start(seed, REGIONS[seed % 6].id);
    let t = T0;
    for (let i = 0; i < 2500; i++) {
      t += pick([1000, 5000, 30000, 2 * MIN, 20 * MIN, 3 * HOUR, 11 * HOUR]);
      E.advance(s, t);
      invariants(s);
      if (rnd() < 0.02) { s.coins += 2000; s.trinkets += 200; s.feathers += 20; } // a windfall, so every branch gets exercised
      const name = pick(names);
      const payload = {
        itemId: pick(ITEMS).id, qty: pick([1, 1, 2, 30, -1]), spot: pick([undefined, 0, 1, 2, 3, 5, 'feeder', 9]), seedId: pick([undefined, ...ITEMS.filter(i => i.category === 'seed').map(i => i.id)]),
        autoBuy: rnd() < 0.5, giftId: rnd() < 0.3 ? s.gifts[0]?.id : undefined, visitorId: pick(s.visitors)?.id, speciesId: pick(BIRDS).id, enabled: rnd() < 0.5,
        grantId: pick([...s.grants.offers, ...s.grants.active])?.id, regionId: pick(REGIONS).id, name: 'Cam ' + i,
        lengthId: pick(['3h', '3h', '1d', '2d', '7d', 'x']), setup: pick(['home', 'bare', undefined]), guide: rnd() < 0.3,
        viewId: pick([undefined, 'outback_creek', 'pacific_redwoods', 'hedgerow_seaside', 'rainforest_river', 'desert_town', 'eastern_woods']),
        expeditionId: pick(['hokkaido_marsh', 'andes_antpitta_farm', 'nz_sanctuary_island', 'moon']),
        stageId: pick([undefined, 'tray', 'log_table', 'stump_spread', 'garden_buffet', 'grand_banquet', 'moon']), treatId: pick(['seed_bell', 'fruit_wreath', 'grub_log', 'cake']),
        size: pick([undefined, 'bag', 'sack', 'crate', 'tub']),
        spots: rnd() < 0.5 ? undefined : Array.from({ length: pick([4, 6, 9, 12, 16]) }, () => pick([null, { seedId: pick(ITEMS.filter(i => i.category === 'seed')).id, scoops: pick([1, 2, 3, 7]) }, { treatId: 'grub_log' }, { seedId: 'nope' }])),
      };
      if (name === 'removeItem' && rnd() < 0.5) delete payload.itemId;
      if ((name === 'inviteHome' || name === 'uninviteHome') && s.trip?.seen?.length && rnd() < 0.7) payload.speciesId = pick(s.trip.seen);
      if (name === 'pickTripBird' && s.tripReturn && rnd() < 0.7) payload.speciesId = pick(s.tripReturn.choices);
      if (name === 'startExpedition' && rnd() < 0.5) s.stats.trips = Math.max(s.stats.trips, 5);
      const r = E.actions[name](s, payload, t);
      assert.equal(typeof r.ok, 'boolean');
      if (!r.ok) assert.equal(typeof r.error, 'string');
      invariants(s);
    }
    const copy = E.migrate(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(copy, JSON.parse(JSON.stringify(s)), 'fuzzed state survives save/load unchanged');
    assert.ok(s.stats.visits > 50);
  }
});

test('economy: a casual player reaches the pacing targets (simulated 50 days, 4 homes)', () => {
  const reached = { home: [], trip: [], roster: [] };
  for (const [i, home] of ['eastern_backyard', 'desert_canyon', 'rainforest_lodge', 'outback_station'].entries()) {
    let steps = 0;
    const r = simulate({ profile: 'casual', days: 50, seed: 100 + i, home, check: (s) => { if (steps++ % 7 === 0) invariants(s); } });
    assert.ok(r.marks.firstBird * 24 * 3600 <= 62, `first bird within 45 s, seen at the next 20 s sim step (${home}: ${r.marks.firstBird * 24 * 3600})`);
    assert.ok(r.marks.firstPurchase * 24 * 60 <= 3.5, `something bought in the first minutes (${home}: ${r.marks.firstPurchase * 24 * 60})`);
    assert.ok(r.marks.channelStart * 24 * 60 <= 3, 'channel started in the first session');
    assert.ok(r.marks.firstTripStart <= 2, `first trip by day 2 (${home}: ${r.marks.firstTripStart})`);
    // v14: home pauses on a trip, so the home region fills in a little later than when it ran on meanwhile. 1.29.0: grants
    // and trip streams change how the purse grows, and one run of an eastern home took 21.6 days (Monti doesn't set
    // pacing by this, 2026-12-26: "I'm not making decisions based on that"), so the guard is 25 days
    assert.ok(r.marks.homeComplete >= 0.75 && r.marks.homeComplete <= 25, `home region seen in days (${home}: ${r.marks.homeComplete})`);
    // v14: one bird per day away (Monti: "1 per day"), so the roster is a months-long goal: by day 50 the casual player
    // (2-day stays, a day at home between) has about half of it, and has been on a trip every few days
    const listed = r.days[49].listed;
    assert.ok(listed >= 40 && listed <= 75 && listed < BIRDS.length, `about half the birds listed by day 50 (${home}: ${listed})`);
    assert.ok(r.days[19].listed > r.days[9].listed && r.days[49].listed > r.days[29].listed, 'the roster keeps growing');
    assert.ok(r.state.stats.trips >= 10, `${home}: ${r.state.stats.trips} trips`);
    reached.home.push(r.marks.homeComplete); reached.trip.push(r.marks.firstTripStart); reached.roster.push(listed);
    const bad = r.errors.filter(e => !['cannot_afford', 'no_more_shots', 'bird_gone', 'feeder_full'].includes(e.error));
    assert.deepEqual(bad, [], 'the scripted player never hits an unexpected refusal');
    // an idle curve, not a wall: income per day keeps growing
    assert.ok(r.days[29].earned - r.days[19].earned > r.days[9].earned - r.days[0].earned);
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(avg(reached.home) >= 2 && avg(reached.home) <= 12, `home complete on average in 2-12 days: ${avg(reached.home)}`);
  assert.ok(avg(reached.roster) >= 45 && avg(reached.roster) <= 65, `listed by day 50 on average: ${avg(reached.roster)}`);
});

test('economy: obsessive players are faster, neglectful players still progress and never get stuck', (tt) => {
  // pacing, not the calendar: the Pacific rarity-5 Western Tanager is out of season all of the sim's January and
  // February, and a once-a-day player with quiet nights (v13) may not see it in 30 days, so seasons are off here
  const st0 = E.TUNING.season.straggler; E.TUNING.season.straggler = 1; tt.after(() => { E.TUNING.season.straggler = st0; });
  const fast = simulate({ profile: 'obsessive', days: 40, seed: 7, home: 'pacific_coast', check: (s, now) => { if (now % 13 === 0) invariants(s); } });
  const slow = simulate({ profile: 'neglectful', days: 40, seed: 7, home: 'pacific_coast' });
  assert.ok(fast.days[39].listed > slow.days[39].listed + 3, `obsessive players list birds faster (${fast.days[39].listed} vs ${slow.days[39].listed})`);
  assert.ok(fast.marks.firstTripStart <= 1.5);
  assert.ok(slow.marks.firstTripStart <= 8, `neglectful first trip: ${slow.marks.firstTripStart}`);
  assert.ok(slow.state.stats.trips >= 4 && slow.state.homeList.length < BIRDS.length, `neglectful trips: ${slow.state.stats.trips}`);
  // the home page fills within a month for a typical neglectful player. One seed alone is luck: the Western Tanager
  // (rarity 5) can stay away for weeks, and a tiny change elsewhere flips it, so take the middle of three runs (1.29.0)
  const homeDays = [1, 2, 3].map(seed => simulate({ profile: 'neglectful', days: 40, seed, home: 'pacific_coast' }).marks.homeComplete ?? Infinity).sort((a, b) => a - b);
  assert.ok(homeDays[1] <= 30, `neglectful home page filled on days ${homeDays.map(d => d.toFixed(1)).join(', ')}`);
  invariants(slow.state); invariants(fast.state);
  for (let d = 1; d < slow.days.length; d++) assert.ok(slow.days[d].earned >= slow.days[d - 1].earned);
});
