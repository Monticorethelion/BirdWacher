// Expeditions (v11): travel-only places with extremely rare birds of their own. Rules, odds, rewards, the shared
// trip slot, offline equivalence and save upgrades.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID } from '../js/data/birds.js';
import { ITEM_BY_ID } from '../js/data/items.js';
import { EXPEDITIONS, EXPEDITION_BY_ID, EXPEDITION_BIRDS, EXPEDITION_BIRD_BY_ID } from '../js/data/expeditions.js';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const X = 'hokkaido_marsh';
const TX = E.TUNING.expedition;
const EX = EXPEDITION_BY_ID[X];

function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0).ok, true);
  return s;
}
/** A game with expeditions open and money to spend. */
function ready(seed = 1) {
  const s = start(seed);
  s.stats.trips = TX.unlockTrips;
  s.coins = 100000; s.trinkets = 10000; s.feathers = 1000;
  return s;
}
/** Start an expedition, run the clock to its end, finish it; returns the finish result. */
function runOne(s, guide = false) {
  const r = E.actions.startExpedition(s, { expeditionId: X, guide }, s.lastTick);
  assert.equal(r.ok, true, r.error);
  E.advance(s, s.expedition.endsAt);
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.equal(f.ok, true, f.error);
  return f;
}

test('expedition data: six real birds, legend first, gear that exists, keepsakes of their own, kept apart from BIRDS', () => {
  assert.ok(EXPEDITIONS.length >= 1);
  const homeKeepsakes = new Set(BIRDS.map(b => b.keepsake.id));
  const seen = new Set();
  for (const ex of EXPEDITIONS) {
    assert.equal(ex.birds[0], ex.legend);
    assert.ok(ex.fare.coins > 0 && ex.fare.feathers >= 0 && ex.durationMs > 0 && ex.guide.trinkets > 0);
    for (const k of ['sky', 'ground', 'accent']) assert.match(ex.palette[k], /^#[0-9a-f]{6}$/i);
    for (const k of ['name', 'tagline', 'travelNote']) assert.ok(typeof ex[k] === 'string' && ex[k].length > 5);
    for (const id of ex.birds) {
      const b = EXPEDITION_BIRD_BY_ID[id];
      assert.ok(b, id);
      assert.equal(b.expedition, ex.id);
      assert.equal(BIRD_BY_ID[id], undefined, `${id} must not be a porch bird`);
      assert.equal(b.legend, id === ex.legend);
      assert.ok(b.find > 0 && b.find < 1);
      if (b.gear) assert.equal(ITEM_BY_ID[b.gear]?.category, 'camera', `${id}: ${b.gear}`);
      for (const k of ['name', 'sci', 'blurb', 'funFact', 'call']) assert.ok(typeof b[k] === 'string' && b[k].length > 2, `${id}.${k}`);
      assert.ok(['s', 'm', 'l', 'xl'].includes(b.size));
      for (const k of [b.keepsake, ...(b.legend ? [b.souvenir] : [])]) {
        assert.ok(k && k.id && k.name && k.note, id);
        assert.ok(!homeKeepsakes.has(k.id) && !seen.has(k.id), `keepsake id ${k.id} is unique`);
        seen.add(k.id);
      }
      if (!b.legend) assert.equal(b.souvenir, undefined);
    }
  }
  assert.equal(EXPEDITION_BIRDS.length, EXPEDITIONS.reduce((n, ex) => n + ex.birds.length, 0));
  assert.deepEqual(EX.birds, ['blakistons_fish_owl', 'red_crowned_crane', 'whooper_swan', 'stellers_sea_eagle', 'crested_kingfisher', 'ural_owl']);
  assert.deepEqual([EX.fare.coins, EX.fare.feathers, EX.durationMs, EX.guide.trinkets], [500, 1, 8 * HOUR, 60]);
  assert.equal(EXPEDITION_BY_ID.__proto__, undefined);
});

test('locked until five regular trips are finished', () => {
  const s = start(1);
  s.coins = 5000; s.feathers = 10; s.trinkets = 500;
  for (let n = 0; n < TX.unlockTrips; n++) {
    s.stats.trips = n;
    assert.equal(E.expeditionsUnlocked(s), false);
    const r = E.actions.startExpedition(s, { expeditionId: X }, T0);
    assert.deepEqual([r.ok, r.error, r.trips, r.need], [false, 'expeditions_locked', n, TX.unlockTrips]);
    assert.equal(E.expeditionOptions(s)[0].reason, 'expeditions_locked');
  }
  assert.equal(s.coins, 5000, 'nothing paid');
  s.stats.trips = TX.unlockTrips;
  assert.equal(E.expeditionsUnlocked(s), true);
  assert.equal(E.expeditionOptions(s)[0].reason, null);
  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, T0).ok, true);
  // no home yet: locked too
  const fresh = E.createInitialState(T0, 1);
  fresh.stats.trips = 9;
  assert.equal(E.actions.startExpedition(fresh, { expeditionId: X }, T0).error, 'expeditions_locked');
});

test('every refusal, and nothing changes on a refusal', () => {
  const s = ready(1);
  for (const bad of [undefined, null, 'moon', '__proto__', 'constructor', 'eastern_backyard', 42, {}]) {
    assert.equal(E.actions.startExpedition(s, { expeditionId: bad }, T0).error, 'unknown_expedition', String(bad));
  }
  assert.equal(E.actions.startExpedition(s, undefined, T0).error, 'unknown_expedition');
  assert.equal(E.actions.finishExpedition(s, {}, T0).error, 'no_expedition');
  // can't afford: coins, then feathers, then the guide's trinkets
  for (const [coins, feathers, trinkets, guide] of [[499, 5, 500, false], [5000, 0, 500, false], [5000, 5, 59, true]]) {
    const p = ready(1);
    Object.assign(p, { coins, feathers, trinkets });
    const before = JSON.stringify(p);
    const r = E.actions.startExpedition(p, { expeditionId: X, guide }, T0);
    assert.equal(r.error, 'cannot_afford');
    assert.deepEqual(r.price, { coins: 500, feathers: 1, ...(guide ? { trinkets: 60 } : {}) });
    assert.equal(JSON.stringify(p), before);
    assert.equal(E.expeditionOptions(p)[0].reason, guide ? null : 'cannot_afford');
    if (guide) assert.equal(E.expeditionOptions(p)[0].guideAffordable, false);
  }
  // one at a time
  const r = E.actions.startExpedition(s, { expeditionId: X }, T0);
  assert.equal(r.ok, true);
  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, T0).error, 'trip_in_progress');
  const early = E.actions.finishExpedition(s, {}, T0 + HOUR);
  assert.deepEqual([early.error, early.endsAt], ['expedition_not_finished', r.endsAt]);
  // complete: no more expeditions there
  const c = ready(2);
  c.expeditions[X].completedAt = T0;
  for (const id of EX.birds) c.expeditions[X].found[id] = T0;
  assert.equal(E.actions.startExpedition(c, { expeditionId: X }, T0).error, 'expedition_complete');
  assert.equal(E.expeditionOptions(c)[0].reason, 'expedition_complete');
});

test('the shared trip slot: no trip during an expedition and no expedition during a trip; open invitations only block trips', () => {
  const s = ready(1);
  assert.ok(E.actions.startTrip(s, { regionId: 'pacific_coast' }, T0).ok);
  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, T0).error, 'trip_in_progress');
  assert.equal(E.expeditionOptions(s)[0].reason, 'trip_in_progress');
  E.advance(s, s.trip.endsAt);
  assert.ok(E.actions.finishTrip(s, {}, s.lastTick).ok);
  const r = E.actions.startExpedition(s, { expeditionId: X }, s.lastTick);
  assert.equal(r.ok, true);
  const t = E.actions.startTrip(s, { regionId: 'desert_canyon' }, s.lastTick);
  assert.deepEqual([t.error, t.expeditionId], ['expedition_in_progress', X]);
  assert.ok(E.tripOptions(s).every(o => o.reason === 'expedition_in_progress' && !o.available));
  E.advance(s, s.expedition.endsAt);
  assert.ok(E.actions.finishExpedition(s, {}, s.lastTick).ok);
  assert.ok(E.tripOptions(s).every(o => o.reason !== 'expedition_in_progress'));
  // two invitations waiting block trips, not expeditions
  const w = ready(3);
  w.homeList.push(...BIRDS.filter(b => b.region === 'pacific_coast').slice(0, 2).map(b => b.id));
  assert.equal(E.openInvites(w).length, 2);
  assert.equal(E.actions.startTrip(w, { regionId: 'desert_canyon' }, T0).error, 'invites_waiting');
  assert.equal(E.actions.startExpedition(w, { expeditionId: X }, T0).ok, true);
});

test('costs are paid: coins and a feather, plus the guide in trinkets; a guide also makes it shorter', () => {
  const s = ready(1);
  const r = E.actions.startExpedition(s, { expeditionId: X }, T0);
  assert.deepEqual(r.price, { coins: 500, feathers: 1 });
  assert.deepEqual([s.coins, s.feathers, s.trinkets], [100000 - 500, 999, 10000]);
  assert.equal(r.endsAt - T0, 8 * HOUR);
  assert.equal(r.durationMs, E.expeditionDuration(X));
  assert.deepEqual(s.expedition.cost, { coins: 500, feathers: 1 });
  assert.equal(r.events.at(-1).type, 'expeditionStarted');
  const g = ready(1);
  const rg = E.actions.startExpedition(g, { expeditionId: X, guide: true }, T0);
  assert.deepEqual(rg.price, { coins: 500, feathers: 1, trinkets: 60 });
  assert.deepEqual([g.coins, g.feathers, g.trinkets], [100000 - 500, 999, 10000 - 60]);
  assert.equal(rg.endsAt - T0, E.expeditionDuration(X, true));
  assert.equal(E.expeditionDuration(X, true), Math.round(8 * HOUR * TX.guide.durationMult / (15 * MIN)) * 15 * MIN);
  assert.equal(g.expedition.guide, true);
  const o = E.expeditionOptions(ready(1))[0];
  assert.deepEqual([o.cost, o.guidePrice, o.durationMs, o.guideDurationMs, o.available, o.affordable, o.guideAffordable],
    [{ coins: 500, feathers: 1 }, { trinkets: 60 }, 8 * HOUR, E.expeditionDuration(X, true), true, true, true]);
  assert.equal(E.expeditionDuration('moon'), 0);
});

test('gear and a guide raise the odds; clues raise the legend; at pityClues the legend is certain; never above 95% otherwise', () => {
  const s = ready(1);
  const base = E.expeditionChances(s, X);
  assert.equal(E.expeditionChances(s, 'moon'), null);
  assert.deepEqual(base.map(c => c.speciesId), EX.birds);
  for (const c of base) assert.equal(c.chance, Math.min(TX.maxChance, EXPEDITION_BIRD_BY_ID[c.speciesId].find));
  const owl = () => E.expeditionChances(s, X)[0];
  assert.equal(owl().chance, 0.06);
  assert.equal(owl().gear, 'trail_cam'); assert.equal(owl().gearOwned, false);
  s.owned.trail_cam = 1;
  assert.ok(Math.abs(owl().chance - 0.06 * TX.gearMult) < 1e-12);
  assert.equal(owl().gearOwned, true);
  const guided = E.expeditionChances(s, X, true);
  assert.ok(Math.abs(guided[0].chance - 0.06 * TX.gearMult * TX.guide.findMult) < 1e-12);
  for (let i = 1; i < guided.length; i++) assert.ok(guided[i].chance > base[i].chance || guided[i].chance === TX.maxChance);
  for (const c of guided) assert.ok(c.chance <= TX.maxChance);
  s.expeditions[X].clues = 2;
  assert.ok(Math.abs(owl().chance - (0.06 + 2 * TX.clueBonus) * TX.gearMult) < 1e-12);
  s.expeditions[X].clues = TX.pityClues;
  assert.deepEqual([owl().chance, owl().pity], [1, true]);
  // gear for the others: zoom lens, tripod, parabolic mic
  const t = ready(2);
  for (const id of ['zoom_lens', 'tripod', 'parabolic_mic']) t.owned[id] = 1;
  const g = E.expeditionChances(t, X);
  for (const [id, gear] of [['stellers_sea_eagle', 'zoom_lens'], ['crested_kingfisher', 'tripod'], ['ural_owl', 'parabolic_mic']]) {
    const row = g.find(c => c.speciesId === id);
    assert.equal(row.gear, gear);
    assert.ok(Math.abs(row.chance - EXPEDITION_BIRD_BY_ID[id].find * TX.gearMult) < 1e-12, id);
  }
  // measured: over many expeditions the guide finds more birds
  const finds = guide => {
    let n = 0;
    for (let seed = 1; seed <= 150; seed++) { const p = ready(seed); n += E.actions.startExpedition(p, { expeditionId: X, guide }, T0).ok ? p.expedition.plan.length : 0; }
    return n;
  };
  assert.ok(finds(true) > finds(false) * 1.15);
});

test('at least one bird every time, a clue on a miss, and the pity rule finds the legend at pityClues', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = ready(seed);
    let misses = 0;
    for (let n = 0; n < 12 && !s.expeditions[X].found[EX.legend]; n++) {
      const cluesBefore = s.expeditions[X].clues;
      assert.ok(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).ok);
      const x = s.expedition;
      assert.ok(x.plan.length >= 1, 'never empty-handed');
      assert.equal(new Set(x.plan.map(p => p.speciesId)).size, x.plan.length);
      const legendComing = x.plan.some(p => p.speciesId === EX.legend);
      assert.equal(x.clue, !legendComing);
      if (cluesBefore >= TX.pityClues) assert.ok(legendComing, 'pity: certain at pityClues');
      E.advance(s, x.endsAt);
      const f = E.actions.finishExpedition(s, {}, s.lastTick);
      assert.equal(f.clueGained, !legendComing);
      if (!legendComing) { misses++; assert.equal(f.clues, cluesBefore + 1); }
      else assert.equal(f.clues, 0);
    }
    assert.ok(s.expeditions[X].found[EX.legend], 'found by the pity rule at the latest');
    assert.ok(misses <= TX.pityClues);
    assert.equal(s.expeditions[X].clues, 0);
  }
  // the fallback: every roll fails -> one non-legend bird, a new one while any is left, else a repeat (never the legend)
  const s = ready(7);
  for (const id of EX.birds.slice(1, 5)) s.expeditions[X].found[id] = T0;   // only the ural owl (and the legend) left
  const orig = EXPEDITION_BIRDS.map(b => b.find);
  try {
    for (const b of EXPEDITION_BIRDS) b.find = 1e-9;
    assert.ok(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).ok);
    assert.deepEqual(s.expedition.plan.map(p => p.speciesId), ['ural_owl']);
    E.advance(s, s.expedition.endsAt);
    assert.deepEqual(E.actions.finishExpedition(s, {}, s.lastTick).newFinds, ['ural_owl']);
    assert.ok(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).ok);
    assert.equal(s.expedition.plan.length, 1);
    assert.notEqual(s.expedition.plan[0].speciesId, EX.legend);
    E.advance(s, s.expedition.endsAt);
    const f = E.actions.finishExpedition(s, {}, s.lastTick);
    assert.deepEqual([f.newFinds, f.clueGained, f.clues], [[], true, 2]);
  } finally { EXPEDITION_BIRDS.forEach((b, i) => { b.find = orig[i]; }); }
});

test('finds: sightings appear during the expedition, first finds give keepsakes; the legend gives its souvenir and feathers once; completion feathers once', () => {
  const s = ready(3);
  s.owned.trail_cam = 1;
  const r = E.actions.startExpedition(s, { expeditionId: X, guide: true }, T0);
  const plan = s.expedition.plan.slice();
  const seen = [];
  let readyN = 0;
  for (let t = T0 + MIN; t <= r.endsAt + MIN; t += MIN) {
    for (const ev of E.advance(s, t)) {
      if (ev.type === 'expeditionSighting') { seen.push(ev.speciesId); assert.equal(ev.expeditionId, X); assert.equal(ev.isNew, true); assert.ok(ev.at > T0 && ev.at < r.endsAt); }
      if (ev.type === 'expeditionReady') readyN++;
      assert.notEqual(ev.type, 'tripSighting');
    }
    if (t < r.endsAt) assert.equal(E.expeditionStatus(s, t).sightings.length, seen.length);
  }
  assert.deepEqual(seen, plan.map(p => p.speciesId));
  assert.equal(readyN, 1);
  assert.equal(E.expeditionStatus(s).ready, true);
  for (const id of seen) assert.equal(s.journal[id], undefined, 'expedition birds never enter the journal');
  const feathers = s.feathers;
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.deepEqual(f.newFinds, seen);
  assert.deepEqual(f.keepsakes, seen.map(id => EXPEDITION_BIRD_BY_ID[id].keepsake.id));
  for (const id of seen) assert.equal(s.expeditions[X].found[id], s.lastTick);
  assert.equal(s.expeditions[X].trips, 1);
  assert.equal(s.expedition, null);
  assert.equal(f.events.at(-1).type, 'expeditionFinished');
  assert.deepEqual(s.expeditionLog.at(-1), { expeditionId: X, startedAt: T0, finishedAt: s.lastTick, sightings: seen, newFinds: seen, guide: true, clueGained: f.clueGained });
  assert.equal(s.homeList.length, 13, 'the home list is untouched');
  assert.equal(s.stats.trips, TX.unlockTrips, 'expeditions do not count as regular trips');
  // play on until complete, counting rewards
  let souvenirs = f.souvenir ? 1 : 0, completions = f.completed ? 1 : 0, featherGain = s.feathers - feathers;
  const legendFirst = f.newFinds.includes(EX.legend);
  if (legendFirst) { assert.deepEqual(f.souvenir, EXPEDITION_BIRD_BY_ID[EX.legend].souvenir); }
  for (let n = 0; n < 40 && !s.expeditions[X].completedAt; n++) {
    const before = s.feathers;
    const g = runOne(s, true);
    assert.equal(s.feathers - before + EX.fare.feathers, g.feathers);
    let expect = 0;
    if (g.newFinds.includes(EX.legend)) { souvenirs++; expect += TX.legendFeathers; assert.ok(g.souvenir); assert.equal(s.expeditions[X].souvenir, s.lastTick); }
    else assert.equal(g.souvenir, null);
    if (g.completed) { completions++; expect += TX.completeFeathers; }
    assert.equal(g.feathers, expect);
    featherGain += g.feathers;
  }
  assert.ok(s.expeditions[X].completedAt, 'completes within 40 expeditions');
  assert.deepEqual([souvenirs, completions], [1, 1]);
  assert.equal(Object.keys(s.expeditions[X].keepsakes).length, EX.birds.length);
  const o = E.expeditionOptions(s)[0];
  assert.deepEqual([o.complete, o.legendFound, o.missing, o.found.length, o.reason], [true, true, [], 6, 'expedition_complete']);
  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).error, 'expedition_complete');
  assert.equal(featherGain, TX.legendFeathers + TX.completeFeathers);
});

test('offline: one jump gives exactly the same expedition as minute-by-minute play; the away recap carries it', () => {
  for (const seed of [4, 5]) {
    const a = ready(seed), b = ready(seed);
    let t = T0;
    for (const s of [a, b]) { E.actions.refillSeed(s, {}, t); assert.ok(E.actions.startExpedition(s, { expeditionId: X, guide: seed === 5 }, t).ok); }
    const end = a.expedition.endsAt + 30 * MIN;
    const evs = E.advance(a, end);
    for (let u = t + MIN; u <= end; u += MIN) E.advance(b, u);
    E.advance(b, end);
    const strip = s => { const c = JSON.parse(JSON.stringify(s)); c.away = null; return c; };
    assert.deepEqual(strip(a), strip(b));
    assert.equal(a.expedition.ready, true);
    assert.deepEqual(evs.map(e => e.type), ['expeditionReady', 'awayRecap']);
    const recap = evs.at(-1).recap;
    assert.equal(recap.expeditionReady, true);
    assert.deepEqual(recap.expeditionSightings, a.expedition.sightings);
    assert.deepEqual(recap.sightings, [], 'trip sightings stay porch-bird only');
    const fa = E.actions.finishExpedition(a, {}, end), fb = E.actions.finishExpedition(b, {}, end);
    assert.deepEqual(fa, fb);
    // and a save mid-expedition survives a JSON round trip and plays on identically
    const c = ready(seed + 10), d = ready(seed + 10);
    for (const s of [c, d]) E.actions.startExpedition(s, { expeditionId: X }, T0);
    E.advance(c, T0 + 3 * HOUR); E.advance(d, T0 + 3 * HOUR);
    const c2 = E.migrate(JSON.parse(JSON.stringify(c)));
    assert.deepEqual(c2, JSON.parse(JSON.stringify(c)));
    E.advance(c2, T0 + 9 * HOUR); E.advance(d, T0 + 9 * HOUR);
    assert.deepEqual(strip(c2), strip(d));
  }
});

test('expedition birds never reach the porch, journal, home list, grants, stream or trip log', () => {
  const s = ready(6);
  s.owned.trail_cam = 1;
  E.actions.refillSeed(s, {}, T0);
  E.actions.startChannel(s, {}, T0);
  for (let i = 0; i < 6; i++) runOne(s, true);
  E.advance(s, s.lastTick + 2 * DAY);
  const ids = new Set(EXPEDITION_BIRDS.map(b => b.id));
  for (const id of [...s.homeList, ...Object.keys(s.journal), ...s.visitors.map(v => v.speciesId), ...s.gifts.map(g => g.speciesId)]) assert.ok(!ids.has(id), id);
  assert.equal(s.tripLog.length, 0);
  assert.equal(E.journalCompletion(s).total, BIRDS.length);
  assert.ok(E.visitChances(s).every(r => !ids.has(r.speciesId)));
  assert.ok(s.expeditionLog.length === 6);
  for (const g of [...s.grants.offers, ...s.grants.active]) assert.ok(!ids.has(g.params.speciesId));
  // the log is capped
  const l = ready(1);
  l.expeditionLog = Array.from({ length: TX.logMax }, (_, i) => ({ expeditionId: X, startedAt: i, finishedAt: i, sightings: [], newFinds: [], guide: false, clueGained: false }));
  runOne(l);
  assert.equal(l.expeditionLog.length, TX.logMax);
  assert.equal(l.expeditionLog[0].startedAt, 1);
});

test('save upgrade v10 -> v11: an old save gets empty expedition records; garbage is repaired and never throws', () => {
  const s0 = start(2);
  E.advance(s0, T0 + HOUR);
  const old = JSON.parse(JSON.stringify(s0));
  old.version = 10;
  delete old.expedition; delete old.expeditions; delete old.expeditionLog;
  if (old.away) { delete old.away.expeditionSightings; delete old.away.expeditionReady; }
  const m = E.migrate(old);
  assert.equal(m.version, E.VERSION);
  assert.equal(E.VERSION, 11);
  assert.equal(m.expedition, null);
  assert.deepEqual(m.expeditionLog, []);
  assert.deepEqual(m.expeditions[X], { trips: 0, clues: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null });
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(m))), JSON.parse(JSON.stringify(m)), 'migrate is stable');
  // a v10 save in the middle of a trip, with an unread recap, keeps it all
  const t = start(3); t.coins = 1000;
  E.actions.startTrip(t, { regionId: 'pacific_coast' }, T0);
  E.advance(t, T0 + 2 * HOUR);
  const ot = JSON.parse(JSON.stringify(t)); ot.version = 10; delete ot.expeditions; delete ot.expedition; delete ot.expeditionLog;
  if (ot.away) { delete ot.away.expeditionSightings; delete ot.away.expeditionReady; }
  const mt = E.migrate(ot);
  assert.deepEqual(mt.trip, t.trip);
  if (mt.away) assert.deepEqual([mt.away.expeditionSightings, mt.away.expeditionReady], [[], false]);

  // garbage
  const junkFields = [
    { expeditions: 'lots', expedition: 7, expeditionLog: 'x' },
    { expeditions: [], expedition: [], expeditionLog: [null, 1, 'a', { expeditionId: 'moon' }] },
    { expeditions: { [X]: null, moon: { trips: 3 } }, expedition: { expeditionId: X } },
    { expeditions: { [X]: { trips: -4, clues: 99, found: { ural_owl: 'yes', red_crowned_crane: NaN, northern_cardinal: T0, __proto__: { x: 1 } }, keepsakes: 'k', souvenir: T0, completedAt: T0 } },
      expedition: { expeditionId: X, endsAt: T0 + HOUR, startedAt: 'then', cost: { coins: -5, feathers: 'one' }, guide: 'yes', ready: 1, clue: 'maybe',
        plan: [null, { speciesId: 'northern_cardinal', at: T0 }, { speciesId: 'ural_owl', at: 'soon' }, { speciesId: 'whooper_swan', at: T0 + 30 * MIN }, { speciesId: 'whooper_swan', at: T0 + 40 * MIN }],
        sightings: ['red_crowned_crane', 'red_crowned_crane', 'blue_jay', 5] },
      expeditionLog: [{ expeditionId: X, startedAt: 'x', sightings: ['ural_owl', 'blue_jay'], newFinds: 'all' }],
      away: { visits: {}, expeditionSightings: 'owl', expeditionReady: 'true' } },
    { expeditions: { [X]: { found: { blakistons_fish_owl: T0, red_crowned_crane: T0 + 5 }, keepsakes: { fish_owl_down: T0 + 1, acorn_cap: T0 }, clues: 3, souvenir: null } } },
  ];
  for (const junk of junkFields) {
    const save = { ...JSON.parse(JSON.stringify(s0)), ...junk };
    let r;
    assert.doesNotThrow(() => { r = E.migrate(save); }, JSON.stringify(junk).slice(0, 80));
    assert.ok(r.expeditions[X] && typeof r.expeditions[X] === 'object');
    const rec = r.expeditions[X];
    assert.ok(Number.isInteger(rec.trips) && rec.trips >= 0);
    assert.ok(rec.clues >= 0 && rec.clues <= TX.pityClues);
    for (const id of Object.keys(rec.found)) { assert.ok(EX.birds.includes(id)); assert.equal(typeof rec.found[id], 'number'); }
    for (const id of Object.keys(rec.keepsakes)) assert.ok(EX.birds.some(b => rec.found[b] !== undefined && EXPEDITION_BIRD_BY_ID[b].keepsake.id === id));
    for (const id of Object.keys(rec.found)) assert.ok(rec.keepsakes[EXPEDITION_BIRD_BY_ID[id].keepsake.id] !== undefined, 'every find has its keepsake');
    assert.equal(rec.souvenir !== null, rec.found[EX.legend] !== undefined);
    if (rec.found[EX.legend] !== undefined) assert.equal(rec.clues, 0);
    assert.equal(rec.completedAt !== null, EX.birds.every(id => rec.found[id] !== undefined));
    assert.ok(!('moon' in r.expeditions));
    assert.ok(Array.isArray(r.expeditionLog));
    for (const l of r.expeditionLog) { assert.equal(l.expeditionId, X); assert.ok(Array.isArray(l.sightings) && Array.isArray(l.newFinds)); assert.ok(l.sightings.every(id => EX.birds.includes(id))); }
    if (r.expedition) {
      assert.ok(r.expedition.plan.every(p => EX.birds.includes(p.speciesId) && Number.isFinite(p.at)));
      assert.ok(r.expedition.sightings.every(id => EX.birds.includes(id)));
      assert.equal(new Set(r.expedition.sightings).size, r.expedition.sightings.length);
      assert.ok(r.expedition.cost.coins >= 0 && r.expedition.cost.feathers >= 0);
      assert.equal(typeof r.expedition.guide, 'boolean'); assert.equal(typeof r.expedition.clue, 'boolean');
    }
    if (r.away) { assert.ok(Array.isArray(r.away.expeditionSightings)); assert.equal(typeof r.away.expeditionReady, 'boolean'); }
    // and it keeps playing: helpers answer, the clock runs, a repaired expedition can be finished
    assert.doesNotThrow(() => { E.expeditionOptions(r); E.expeditionChances(r, X, true); E.expeditionStatus(r); E.advance(r, r.lastTick + DAY); });
    if (r.expedition) assert.equal(E.actions.finishExpedition(r, {}, r.lastTick).ok, true);
    assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(r))), JSON.parse(JSON.stringify(r)));
  }
  // the repaired fourth save: found, keepsakes, souvenir and completion agree
  const four = E.migrate({ ...JSON.parse(JSON.stringify(s0)), ...junkFields[3] });
  assert.deepEqual(four.expeditions[X].found, {});
  assert.equal(four.expeditions[X].completedAt, null);
  assert.equal(four.expedition.sightings.length, 1);
  assert.deepEqual(four.expedition.plan.map(p => p.speciesId), ['whooper_swan']);
  const five = E.migrate({ ...JSON.parse(JSON.stringify(s0)), ...junkFields[4] });
  assert.deepEqual(five.expeditions[X].keepsakes, { fish_owl_down: T0 + 1, crane_plume: T0 + 5 });
  assert.deepEqual([five.expeditions[X].clues, five.expeditions[X].souvenir], [0, T0]);
});
