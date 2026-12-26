// v14: trips are stays. A trip moves the porch to the place for a length the player picks (3 hours to a week), home
// pauses meanwhile, birds there visit your feeder and things, and you invite some home (Monti, 2026-12-25).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRD_BY_ID } from '../js/data/birds.js';
import { VIEWS_BY_REGION } from '../js/data/views.js';

const T0 = Date.UTC(2027, 3, 12, 14);   // an April afternoon
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T = E.TUNING;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0 - 3 * DAY, seed);
  E.setTimeZone(s, 0);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0 - 3 * DAY).ok, true);
  s.coins = 1e5; s.trinkets = 1e4; s.feathers = 100;
  for (const id of ['rocking_chair', 'bird_bath', 'pinwheel', 'wind_chime']) E.actions.buyItem(s, { itemId: id }, T0 - 3 * DAY);
  for (const id of ['rocking_chair', 'bird_bath', 'pinwheel']) E.actions.placeItem(s, { itemId: id }, T0 - 3 * DAY);
  E.advance(s, T0);
  E.actions.refillSeed(s, {}, T0);
  return s;
}

test('lengths: 3 hours, 1, 2 and 3 days, a week; each earns its invites; a longer stay costs more but less per day', () => {
  assert.deepEqual(T.stay.lengths.map(l => [l.id, l.ms / HOUR, l.halves]), [['3h', 3, 1], ['1d', 24, 2], ['2d', 48, 4], ['3d', 72, 6], ['7d', 168, 14]]);
  const s = start(1);
  const o = E.tripOptions(s).find(x => x.regionId === 'rainforest_lodge');
  assert.deepEqual(o.lengths.map(l => l.invites), [0, 1, 2, 3, 7]);
  for (const l of o.lengths) assert.equal(l.price.coins, E.stayPrice(s, 'rainforest_lodge', l.id).coins);
  assert.equal(E.actions.startTrip(s, { regionId: 'rainforest_lodge', lengthId: '5d' }, T0).error, 'unknown_length');
  assert.equal(E.actions.startTrip(s, { regionId: 'rainforest_lodge', lengthId: '1d', viewId: 'pacific_redwoods' }, T0).error, 'unknown_view');
  const poor = start(2); poor.coins = 10;
  assert.equal(E.actions.startTrip(poor, { regionId: 'rainforest_lodge', lengthId: '3h' }, T0).error, 'cannot_afford');
  assert.equal(E.tripOptions(poor)[0].reason, 'cannot_afford');
  const c0 = s.coins;
  const r = E.actions.startTrip(s, { regionId: 'rainforest_lodge', lengthId: '2d' }, T0);
  assert.equal(r.ok, true);
  assert.deepEqual([s.coins, r.endsAt], [c0 - o.lengths[2].price.coins, T0 + 2 * DAY]);
  assert.equal(E.actions.startTrip(s, { regionId: 'desert_canyon', lengthId: '3h' }, T0).error, 'trip_in_progress');
});

test('leaving: the birds see you off, the trip porch starts bare (or with your home setup), the feeder comes along', () => {
  const s = start(3);
  E.advance(s, T0 + 20 * MIN);
  const home = s.porch.spots.slice(), seed = E.seedAmount(s, s.lastTick), feeder = s.porch.feeder.itemId;
  const r = E.actions.startTrip(s, { regionId: 'english_hedgerow', lengthId: '1d' }, s.lastTick);
  assert.ok(r.events.filter(e => e.type === 'birdLeft').every(e => e.reason === 'travel'));
  assert.deepEqual(s.visitors, []);
  assert.deepEqual(s.porch.spots, home.map(() => null), 'bare');
  assert.deepEqual(s.homeStash.spots, home);
  assert.equal(s.porch.feeder.itemId, feeder);
  assert.ok(Math.abs(E.seedAmount(s, s.lastTick) - seed) < 1e-6, 'the same feeder, the same seed');
  // set your home things out again, one by one or all at once
  assert.equal(E.actions.placeItem(s, { itemId: 'pinwheel', spot: 2 }, s.lastTick).ok, true);
  assert.equal(E.tripStatus(s).setupDiffers, true);
  assert.equal(E.actions.useHomeSetup(s, {}, s.lastTick).ok, true);
  assert.deepEqual(s.porch.spots, home);
  assert.equal(E.tripStatus(s).setupDiffers, false);
  assert.equal(E.actions.useHomeSetup(s, {}, s.lastTick).error, 'same_setup');
  // or start with it
  const h = start(3);
  E.actions.startTrip(h, { regionId: 'english_hedgerow', lengthId: '1d', setup: 'home' }, T0);
  assert.deepEqual(h.porch.spots, h.homeStash.spots);
  // an empty feeder is filled with free mixed seed when you get there
  const e = start(4);
  E.advance(e, T0 + 5 * DAY);
  assert.equal(E.seedAmount(e, e.lastTick), 0);
  E.actions.startTrip(e, { regionId: 'pacific_coast', lengthId: '3h' }, e.lastTick);
  assert.equal(e.porch.feeder.seedId, 'mixed_seed');
  assert.ok(E.seedAmount(e, e.lastTick) > 0);
});

test('on a stay: the birds of the place come (and only they), a new one soon; home pauses; no keepsakes there', () => {
  for (const seed of [1, 2, 3]) {
    const s = start(seed);
    const homeVisits = s.stats.visits, journal = JSON.stringify(Object.fromEntries(s.homeList.map(id => [id, s.journal[id]?.visits || 0])));
    E.actions.startTrip(s, { regionId: 'outback_station', lengthId: '1d', setup: 'home' }, T0);
    let firstNew = null;
    for (let t = T0 + 5 * MIN; t < T0 + 23 * HOUR; t += 5 * MIN) {
      for (const ev of E.advance(s, t)) {
        if (ev.type === 'birdArrived') assert.equal(BIRD_BY_ID[ev.speciesId].region, 'outback_station', ev.speciesId);
        if (ev.type === 'staySighting' && ev.isNew && firstNew === null) firstNew = t - T0;
        assert.notEqual(ev.type, 'keepsake');
      }
      if (t % (2 * HOUR) < 5 * MIN) E.actions.refillSeed(s, {}, t);
    }
    assert.ok(firstNew !== null && firstNew <= T.stay.firstNewMs[1] + 5 * MIN, `a new bird within the first half hour (${firstNew / MIN} min)`);
    const st = E.tripStatus(s);
    assert.ok(st.seen.length >= 6, `${st.seen.length} kinds of bird in a day`);
    assert.ok(s.stats.visits - homeVisits > 40);
    for (const id of st.seen) { assert.ok(s.journal[id].seenAway && s.journal[id].awayVisits > 0); assert.equal(s.journal[id].seenHome, false); }
    assert.equal(JSON.stringify(Object.fromEntries(s.homeList.map(id => [id, s.journal[id]?.visits || 0]))), journal, 'no home visits while away');
  }
});

test('grants on a stay: ones you can do anywhere carry on, home-only ones wait and pick up where they were', () => {
  // 1.29.0, Monti: "Grants that can be completed anywhere should be able to be completed. Any specific region grants
  // should pause and resume when you return home."
  const s = start(5);
  E.advance(s, T0 + 4 * HOUR);
  const t0 = s.lastTick;
  const home = { id: 'gh', type: 'log_visits', params: { speciesId: s.homeList[0] }, goal: 3, progress: 1, reward: { coins: 50 }, offeredAt: t0, expiresAt: t0 + 2 * DAY, accepted: true, done: false, species: [] };
  const anywhere = { id: 'ga', type: 'quality_photo', params: { minQuality: 1, minRarity: 1 }, goal: 1, progress: 0, reward: { coins: 50 }, offeredAt: t0, expiresAt: t0 + 6 * DAY, accepted: true, done: false, species: [] };
  const soon = { id: 'gs', type: 'photo_group', params: { group: { kind: 'any' } }, goal: 99, progress: 0, reward: { coins: 50 }, offeredAt: t0, expiresAt: t0 + DAY, accepted: true, done: false, species: [] };
  s.grants.active = [home, anywhere, soon];
  assert.equal(E.grantAtHomeOnly(home), true);
  assert.equal(E.grantAtHomeOnly(anywhere), false);
  E.actions.startTrip(s, { regionId: 'desert_canyon', lengthId: '3d' }, t0);
  for (let t = t0 + HOUR; t < t0 + 3 * DAY; t += HOUR) E.advance(s, t);
  const g = id => s.grants.active.find(x => x.id === id);
  assert.equal(g('gh').progress, 1, 'a home bird\'s visits wait for home');
  assert.ok(g('gh'), 'a home-only grant does not run out while you are away');
  assert.ok(!g('gs'), 'a grant you could do anywhere runs out on its own clock');
  assert.ok(s.grants.offers.some(o => o.offeredAt > t0), 'new offers still come');
  assert.ok(!s.grants.offers.some(o => o.offeredAt > t0 && o.type === 'log_visits'), 'no home-only offers while away');
  // a portrait at the trip porch counts
  const v = s.visitors[0] || (E.advance(s, s.lastTick + HOUR), s.visitors[0]);
  if (v) { const r = E.actions.takePhoto(s, { visitorId: v.id }, s.lastTick); if (r.ok) assert.equal(g('ga').done, true, 'a photo from the trip porch completes it'); }
  E.advance(s, t0 + 3 * DAY);
  assert.equal(s.trip, null);
  assert.equal(g('gh').expiresAt - s.lastTick, 2 * DAY, 'the same time left as when you set off');
});

test('grants on an expedition: everything waits, no offers, and every clock picks up where it was', () => {
  const s = start(15);
  s.stats.trips = T.expedition.unlockTrips;
  E.advance(s, T0 + 4 * HOUR);
  assert.ok(s.grants.offers.length);
  E.actions.acceptGrant(s, { grantId: s.grants.offers[0].id }, s.lastTick);
  const t0 = s.lastTick;
  const left = [...s.grants.offers, ...s.grants.active].map(g => [g.id, g.expiresAt - t0]);
  const next = s.grants.nextOfferAt - t0;
  assert.equal(E.actions.startExpedition(s, { expeditionId: 'hokkaido_marsh' }, t0).ok, true);
  const evs = [];
  for (let t = t0 + 5 * MIN; t <= t0 + 3 * HOUR; t += 5 * MIN) evs.push(...E.advance(s, t));
  assert.ok(!evs.some(e => e.type === 'grantOffered' || e.type === 'grantExpired' || e.type === 'grantComplete'));
  const now = s.lastTick;
  for (const [id, ms] of left) assert.equal([...s.grants.offers, ...s.grants.active].find(x => x.id === id).expiresAt - now, ms, id);
  assert.equal(s.grants.nextOfferAt - now, next);
});

test('coming home: the trip birds leave their gifts, your home porch is back as it was, home runs again', () => {
  const s = start(6);
  const home = s.porch.spots.slice();
  E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: '3h' }, T0);
  E.actions.removeItem(s, { spot: 0 }, T0 + MIN);
  E.actions.placeItem(s, { itemId: 'wind_chime', spot: 0 }, T0 + MIN);
  E.advance(s, T0 + 2 * HOUR + 55 * MIN);
  const gifts = s.gifts.length, guests = s.visitors.length;
  const ev = E.advance(s, T0 + 3 * HOUR);
  assert.ok(ev.filter(e => e.type === 'birdLeft' && e.reason === 'tripOver').length >= 1);
  assert.equal(s.visitors.length, 0);
  assert.equal(s.gifts.length, gifts + ev.filter(e => e.type === 'birdLeft').length, 'each bird leaves its gift');
  assert.ok(guests >= 0);
  assert.deepEqual(s.porch.spots, home);
  assert.equal(s.homeStash, null);
  E.advance(s, T0 + 5 * HOUR);
  assert.ok(s.visitors.every(v => BIRD_BY_ID[v.speciesId].region === 'eastern_backyard' || s.homeList.includes(v.speciesId)));
  assert.ok(s.stats.visits > 0);
});

test('the view: picked when you book, changed any time there, kept in photos; seasons and holidays are the place\'s', () => {
  const s = start(7, 'english_hedgerow');
  const views = VIEWS_BY_REGION.outback_station.map(v => v.id);
  E.actions.startTrip(s, { regionId: 'outback_station', lengthId: '2d', viewId: views[1] }, T0);
  assert.equal(E.porchViewOf(s), views[1]);
  assert.equal(E.porchRegionOf(s), 'outback_station');
  assert.equal(E.actions.setView(s, { viewId: views[2] }, T0 + MIN).ok, true);
  assert.equal(E.porchViewOf(s), views[2]);
  assert.equal(s.homeView, null, 'the home view is untouched');
  assert.equal(E.actions.setView(s, { viewId: 'english_hedgerow' }, T0 + MIN).error, 'unknown_view');
  assert.equal(E.viewOptions(s, 'outback_station').find(v => v.current).id, views[2]);
  // photos keep the place, its season and its view
  E.advance(s, T0 + 2 * HOUR);
  const v = s.visitors.find(x => E.visitorPose(x, s.lastTick) !== 'fly') || s.visitors[0];
  assert.ok(v);
  const r = E.actions.takePhoto(s, { visitorId: v.id }, s.lastTick);
  assert.equal(r.ok, true, r.error);
  const p = s.journal[v.speciesId].photos.find(x => x.at === s.lastTick);
  assert.deepEqual([p.view, p.season], [views[2], E.seasonOf('outback_station', s.lastTick)]);
  // holidays: Wattle Day (September 1) is kept at the Outback Station, not in England
  const w = start(8, 'english_hedgerow');
  const sept = Date.UTC(2027, 8, 1, 10);
  w.lastTick = sept - HOUR;
  E.actions.startTrip(w, { regionId: 'outback_station', lengthId: '1d' }, sept - HOUR);
  assert.equal(E.holidayOf(w, sept)?.id, 'wattle_day');
  E.actions.goHome(w, {}, sept);
  assert.notEqual(E.holidayOf(w, sept)?.id, 'wattle_day');
});

test('while away: no moving house; the porch helpers describe the place you are at', () => {
  const s = start(9);
  E.actions.startTrip(s, { regionId: 'rainforest_lodge', lengthId: '3h' }, T0);
  assert.equal(E.actions.moveHome(s, { regionId: 'desert_canyon' }, T0).error, 'away');
  assert.ok(E.visitChances(s, T0).every(r => BIRD_BY_ID[r.speciesId].region === 'rainforest_lodge'));
  assert.equal(E.actions.finishTrip(s, {}, T0 + MIN).error, 'stay');
});

test('a stream from a stay: the place\'s birds come, it draws extra buzz, and it ends with the trip', () => {
  // 1.29.0, Monti: "streams should still work and be capped by any travel time limits. Streams while traveling should
  // generate some additional buzz considering the new exciting location."
  const s = start(9);
  E.advance(s, T0 + HOUR);
  assert.equal(E.actions.startChannel(s, { name: 'Cam' }, s.lastTick).ok, true);
  const t0 = s.lastTick;
  E.actions.startTrip(s, { regionId: 'rainforest_lodge', lengthId: '3h' }, t0);
  const f = E.streamForecast(s);
  assert.ok(f.tripCapMs <= 3 * HOUR && f.estMs <= f.tripCapMs, 'the forecast knows the trip ends');
  assert.equal(f.buzz, T.stream.awayBuzz);
  const r = E.actions.goLive(s, { autoBuy: true }, t0);
  assert.equal(r.ok, true, r.error);
  assert.equal(s.channel.live.region, 'rainforest_lodge');
  const info = E.streamInfo(s, t0);
  assert.equal(info.buzz, T.stream.awayBuzz);
  assert.ok(info.remainingMs <= 3 * HOUR);
  const guests = [], ended = [];
  for (let t = t0 + MIN; t <= t0 + 3 * HOUR + MIN; t += MIN) for (const ev of E.advance(s, t)) {
    if (ev.type === 'streamGuest') guests.push(ev.speciesId);
    if (ev.type === 'streamEnded') ended.push(ev.recap);
  }
  assert.ok(guests.length >= 3, `${guests.length} guests`);
  assert.ok(guests.every(id => BIRD_BY_ID[id].region === 'rainforest_lodge'), 'the guests are the place\'s birds');
  assert.equal(ended.length, 1);
  assert.ok(ended[0].endedAt <= t0 + 3 * HOUR);
  assert.equal(s.channel.live, null);
  // a stream started at home keeps going through a stay, with your home birds
  const h = start(19);
  E.advance(h, T0 + HOUR);
  E.actions.startChannel(h, { name: 'Cam' }, h.lastTick);
  assert.equal(E.actions.goLive(h, { autoBuy: true }, h.lastTick).ok, true);
  assert.equal(h.channel.live.region, null);
  E.actions.startTrip(h, { regionId: 'rainforest_lodge', lengthId: '1d' }, h.lastTick);
  E.advance(h, h.lastTick + 30 * MIN);
  assert.ok(h.channel.live, 'still on air');
  assert.equal(E.streamInfo(h).buzz, 1);
});

test('unlocking a porch spot while away adds it at home too', () => {
  const s = start(10);
  E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: '3h' }, T0);
  const n = s.porch.spots.length;
  assert.equal(E.actions.unlockSpot(s, {}, T0).ok, true);
  assert.deepEqual([s.porch.spots.length, s.homeStash.spots.length], [n + 1, n + 1]);
  E.advance(s, T0 + 3 * HOUR);
  assert.equal(s.porch.spots.length, n + 1);
});

test('expeditions are wilderness trips: home pauses, your things and feeder stay home, nothing can be set out', () => {
  const s = start(11);
  s.stats.trips = T.expedition.unlockTrips;
  E.advance(s, T0 + 30 * MIN);
  const home = s.porch.spots.slice(), seed = E.seedAmount(s, s.lastTick), t0 = s.lastTick;
  const r = E.actions.startExpedition(s, { expeditionId: 'hokkaido_marsh' }, t0);
  assert.equal(r.ok, true);
  assert.equal(r.durationMs, 3 * HOUR);
  assert.equal(E.onExpedition(s), true);
  assert.deepEqual(s.porch.spots, home.map(() => null));
  assert.deepEqual([s.visitors, s.waiting], [[], []]);
  for (const [name, p] of [['placeItem', { itemId: 'wind_chime' }], ['removeItem', { spot: 0 }], ['refillSeed', {}]]) assert.equal(E.actions[name](s, p, t0 + MIN).error, 'on_expedition', name);
  const v0 = s.stats.visits;
  E.advance(s, t0 + 2 * HOUR);
  assert.equal(s.stats.visits, v0, 'nobody visits while you are out in the wild');
  E.advance(s, t0 + 3 * HOUR);
  assert.equal(s.expedition.ready, true);
  assert.equal(s.homeStash, null);
  assert.deepEqual(s.porch.spots, home);
  assert.ok(Math.abs(E.seedAmount(s, s.lastTick) - seed) < 1e-6, 'the seed waited at home');
  assert.equal(E.actions.finishExpedition(s, {}, s.lastTick).ok, true);
});

test('saves: a stay and an expedition survive a JSON round trip and play on identically; junk is repaired', () => {
  for (const kind of ['stay', 'expedition']) {
    const a = start(12), b = start(12);
    for (const s of [a, b]) {
      if (kind === 'stay') { E.actions.startTrip(s, { regionId: 'english_hedgerow', lengthId: '2d' }, T0); E.advance(s, T0 + 5 * HOUR); E.actions.inviteHome(s, { speciesId: E.tripStatus(s).newSeen[0] }, s.lastTick); }
      else { s.stats.trips = 5; E.actions.startExpedition(s, { expeditionId: 'andes_antpitta_farm' }, T0); E.advance(s, T0 + HOUR); }
    }
    const c = E.migrate(JSON.parse(JSON.stringify(a)));
    assert.deepEqual(c, JSON.parse(JSON.stringify(a)), `${kind}: migrate leaves a current save untouched`);
    E.advance(c, T0 + 3 * DAY); E.advance(b, T0 + 3 * DAY);
    const strip = s => { const x = JSON.parse(JSON.stringify(s)); x.away = null; return x; };
    assert.deepEqual(strip(c), strip(b), kind);
    assert.equal(c.homeStash, null);
  }
  // junk: a stash without its trip puts the home porch back; a bad trip is dropped
  const s = start(13);
  E.actions.startTrip(s, { regionId: 'english_hedgerow', lengthId: '1d' }, T0);
  const home = s.homeStash.spots.slice();
  const j = JSON.parse(JSON.stringify(s));
  j.trip.regionId = 'atlantis';
  const m = E.migrate(j);
  assert.deepEqual([m.trip, m.homeStash, m.porch.spots], [null, null, home]);
  const j2 = JSON.parse(JSON.stringify(s));
  Object.assign(j2.trip, { endsAt: T0 + 400 * DAY, lengthId: '9y', invites: ['galah', 'dodo'], seen: ['galah', 'dodo', 'robin'] });
  j2.inviteHalves = 1e9; j2.homeStash.spots = ['ghost', 'pinwheel', 'pinwheel'];
  const m2 = E.migrate(j2);
  assert.ok(m2.trip.endsAt <= m2.trip.startedAt + 3 * HOUR, 'never longer than its length');
  assert.deepEqual(m2.trip.seen, []);
  assert.deepEqual(m2.trip.invites, []);
  assert.ok(m2.inviteHalves <= 28);
  assert.deepEqual(m2.homeStash.spots.slice(0, 3), [null, 'pinwheel', null]);
  assert.doesNotThrow(() => E.advance(m2, T0 + DAY));
  assert.equal(m2.trip, null);
});
