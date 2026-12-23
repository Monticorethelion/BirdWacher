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
const L0 = EXPEDITION_BIRD_BY_ID[EX.legend].find;   // the legend's base find chance
const CAMERAS = ['trail_cam', 'zoom_lens', 'tripod', 'parabolic_mic'];
/** The footage fee for one repeat sighting, by the documented rule. */
const fee = id => { const b = EXPEDITION_BIRD_BY_ID[id]; return b.legend ? { ...TX.legendFootage } : { coins: Math.max(5, Math.round(TX.footageK / b.find / 5) * 5), feathers: 0 }; };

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
/** startExpedition after reading any field notes still waiting (the player opens them first). */
function startX(s, payload, now) {
  if (s.expeditionNotes) E.actions.seenExpeditionNotes(s, {}, now);
  return E.actions.startExpedition(s, payload, now);
}
function runOne(s, guide = false) {
  if (s.expeditionNotes) E.actions.seenExpeditionNotes(s, {}, s.lastTick);   // the player reads the last field notes first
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
      if (b.legend) {
        assert.ok(Array.isArray(b.clues) && b.clues.length >= TX.pityClues, `${id}: a diary note for every clue`);
        for (const c of b.clues) assert.ok(typeof c === 'string' && c.length > 20);
        assert.equal(new Set(b.clues).size, b.clues.length);
      } else assert.equal(b.clues, undefined);
    }
  }
  assert.equal(EXPEDITION_BIRDS.length, EXPEDITIONS.reduce((n, ex) => n + ex.birds.length, 0));
  assert.deepEqual(EX.birds, ['blakistons_fish_owl', 'red_crowned_crane', 'whooper_swan', 'stellers_sea_eagle', 'crested_kingfisher', 'ural_owl']);
  assert.deepEqual([EX.fare.coins, EX.fare.feathers, EX.durationMs, EX.guide.trinkets], [500, 1, 8 * HOUR, 60]);
  assert.equal(EXPEDITION_BY_ID.__proto__, undefined);
  // facts: near-certain birds in winter (the sea eagles off Rausu too), no banana-sized beak, one night in the hide
  assert.deepEqual(EX.birds.map(id => EXPEDITION_BIRD_BY_ID[id].find), [0.04, 0.9, 0.8, 0.6, 0.3, 0.25]);
  assert.doesNotMatch(EXPEDITION_BIRD_BY_ID.stellers_sea_eagle.blurb, /banana/);
  assert.match(EXPEDITION_BIRD_BY_ID.stellers_sea_eagle.blurb, /yellow-orange beak/);
  assert.doesNotMatch(EXPEDITION_BIRD_BY_ID.blakistons_fish_owl.blurb, /Night three/);
  // the fish owl's clue notes: big fish (and frogs in spring), not tiny ones; two toes forward and two back; enough notes
  // for every clue a player can hold (pityClues without the trail cam)
  const owl = EXPEDITION_BIRD_BY_ID.blakistons_fish_owl;
  assert.equal(owl.clues.length, TX.pityClues);
  const notes = owl.clues.join(' ');
  assert.doesNotMatch(notes, /tiny fish|four toes/);
  assert.match(notes, /two toes pointing forward and two back/);
  assert.match(notes, /fish bones/); assert.match(notes, /frog/); assert.match(notes, /[Tt]rout|char/);
  assert.match(owl.souvenir.note, /Kotan kor kamuy/); assert.match(owl.souvenir.note, /Hokkaido/);
});

test('locked until five regular trips are finished', () => {
  const s = start(1);
  s.coins = 5000; s.feathers = 10; s.trinkets = 500;
  for (let n = 0; n < TX.unlockTrips; n++) {
    s.stats.trips = n;
    assert.equal(E.expeditionsUnlocked(s), false);
    const r = startX(s, { expeditionId: X }, T0);
    assert.deepEqual([r.ok, r.error, r.trips, r.need], [false, 'expeditions_locked', n, TX.unlockTrips]);
    assert.equal(E.expeditionOptions(s)[0].reason, 'expeditions_locked');
  }
  assert.equal(s.coins, 5000, 'nothing paid');
  s.stats.trips = TX.unlockTrips;
  assert.equal(E.expeditionsUnlocked(s), true);
  assert.equal(E.expeditionOptions(s)[0].reason, null);
  assert.equal(startX(s, { expeditionId: X }, T0).ok, true);
  // no home yet: locked too
  const fresh = E.createInitialState(T0, 1);
  fresh.stats.trips = 9;
  assert.equal(startX(fresh, { expeditionId: X }, T0).error, 'expeditions_locked');
});

test('every refusal, and nothing changes on a refusal', () => {
  const s = ready(1);
  for (const bad of [undefined, null, 'moon', '__proto__', 'constructor', 'eastern_backyard', 42, {}]) {
    assert.equal(startX(s, { expeditionId: bad }, T0).error, 'unknown_expedition', String(bad));
  }
  assert.equal(startX(s, undefined, T0).error, 'unknown_expedition');
  assert.equal(E.actions.finishExpedition(s, {}, T0).error, 'no_expedition');
  // can't afford: coins, then the feather (the first expedition there included), then the guide's trinkets
  for (const [coins, feathers, trinkets, guide] of [[499, 5, 500, false], [5000, 0, 500, false], [5000, 5, 59, true]]) {
    const p = ready(1);
    Object.assign(p, { coins, feathers, trinkets });
    const before = JSON.stringify(p);
    const r = startX(p, { expeditionId: X, guide }, T0);
    assert.equal(r.error, 'cannot_afford');
    assert.deepEqual(r.price, { coins: 500, feathers: 1, ...(guide ? { trinkets: 60 } : {}) });
    assert.equal(JSON.stringify(p), before);
    assert.equal(E.expeditionOptions(p)[0].reason, guide ? null : 'cannot_afford');
    if (guide) assert.equal(E.expeditionOptions(p)[0].guideAffordable, false);
  }
  // one at a time
  const r = startX(s, { expeditionId: X }, T0);
  assert.equal(r.ok, true);
  const twice = startX(s, { expeditionId: X }, T0);
  assert.deepEqual([twice.error, twice.expeditionId], ['expedition_in_progress', X]);
  assert.equal(E.expeditionOptions(s)[0].reason, 'expedition_in_progress');
  const early = E.actions.finishExpedition(s, {}, T0 + HOUR);
  assert.deepEqual([early.error, early.endsAt], ['expedition_not_finished', r.endsAt]);
  // complete is no refusal any more: a revisit (see its own test)
  const c = ready(2);
  c.expeditions[X].completedAt = T0;
  for (const id of EX.birds) c.expeditions[X].found[id] = T0;
  assert.equal(E.expeditionOptions(c)[0].reason, null);
  assert.equal(startX(c, { expeditionId: X }, T0).ok, true);
});

test('the shared trip slot: no trip during an expedition and no expedition during a trip; open invitations only block trips', () => {
  const s = ready(1);
  assert.ok(E.actions.startTrip(s, { regionId: 'pacific_coast' }, T0).ok);
  assert.equal(startX(s, { expeditionId: X }, T0).error, 'trip_in_progress');
  assert.equal(E.expeditionOptions(s)[0].reason, 'trip_in_progress');
  E.advance(s, s.trip.endsAt);
  assert.ok(E.actions.finishTrip(s, {}, s.lastTick).ok);
  const r = startX(s, { expeditionId: X }, s.lastTick);
  assert.equal(r.ok, true);
  assert.equal(startX(s, { expeditionId: X }, s.lastTick).error, 'expedition_in_progress');
  assert.equal(E.expeditionOptions(s)[0].reason, 'expedition_in_progress');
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
  assert.equal(startX(w, { expeditionId: X }, T0).ok, true);
});

test('costs are paid: coins and a feather (the first expedition too), plus the guide in trinkets; a guide also makes it shorter', () => {
  const s = ready(1);
  const r = startX(s, { expeditionId: X }, T0);
  assert.deepEqual(r.price, { coins: 500, feathers: 1 }, 'the first expedition there costs the full fare');
  assert.deepEqual([s.coins, s.feathers, s.trinkets], [100000 - 500, 999, 10000]);
  assert.equal(r.endsAt - T0, 8 * HOUR);
  assert.equal(r.durationMs, E.expeditionDuration(X));
  assert.deepEqual(s.expedition.cost, { coins: 500, feathers: 1, trinkets: 0 });
  assert.equal(r.events.at(-1).type, 'expeditionStarted');
  const g = ready(1);
  const rg = startX(g, { expeditionId: X, guide: true }, T0);
  assert.deepEqual(rg.price, { coins: 500, feathers: 1, trinkets: 60 });
  assert.deepEqual([g.coins, g.feathers, g.trinkets], [100000 - 500, 999, 10000 - 60]);
  assert.deepEqual(g.expedition.cost, { coins: 500, feathers: 1, trinkets: 60 }, 'everything paid is remembered (for a refund)');
  assert.equal(rg.endsAt - T0, E.expeditionDuration(X, true));
  assert.equal(E.expeditionDuration(X, true), Math.round(8 * HOUR * TX.guide.durationMult / (15 * MIN)) * 15 * MIN);
  assert.equal(g.expedition.guide, true);
  // any truthy guide flag hires the guide, like startTrip
  for (const flag of [1, 'yes']) {
    const t = ready(1);
    const rt = startX(t, { expeditionId: X, guide: flag }, T0);
    assert.deepEqual([rt.guide, rt.price.trinkets, t.expedition.guide, rt.durationMs], [true, 60, true, E.expeditionDuration(X, true)]);
  }
  assert.equal(E.expeditionChances(g, X, 1)[1].guideMult, TX.guide.findMult);
  const o = E.expeditionOptions(ready(1))[0];
  assert.deepEqual([o.cost, o.fullFare, o.revisit, o.guidePrice, o.durationMs, o.guideDurationMs, o.available, o.affordable, o.guideAffordable],
    [{ coins: 500, feathers: 1 }, { coins: 500, feathers: 1 }, false, { trinkets: 60 }, 8 * HOUR, E.expeditionDuration(X, true), true, true, true]);
  assert.equal('firstVisit' in o, false);
  assert.equal(E.expeditionDuration('moon'), 0);
});

test('gear and a guide raise the odds; clues raise the legend; at pityClues the legend is certain; never above 95% otherwise', () => {
  const s = ready(1);
  const base = E.expeditionChances(s, X);
  assert.equal(E.expeditionChances(s, 'moon'), null);
  assert.deepEqual(base.map(c => c.speciesId), EX.birds);
  for (const c of base) assert.equal(c.chance, Math.min(TX.maxChance, EXPEDITION_BIRD_BY_ID[c.speciesId].find));
  const owl = () => E.expeditionChances(s, X)[0];
  assert.equal(owl().chance, L0);
  assert.equal(owl().gear, 'trail_cam'); assert.equal(owl().gearOwned, false);
  s.owned.trail_cam = 1;
  assert.ok(Math.abs(owl().chance - L0 * TX.gearMult) < 1e-12);
  assert.equal(owl().gearOwned, true);
  const guided = E.expeditionChances(s, X, true);
  assert.ok(Math.abs(guided[0].chance - L0 * TX.gearMult * TX.guide.findMult) < 1e-12);
  for (let i = 1; i < guided.length; i++) assert.ok(guided[i].chance > base[i].chance || guided[i].chance === TX.maxChance);
  for (const c of guided) assert.ok(c.chance <= TX.maxChance);
  s.expeditions[X].clues = 2;
  assert.ok(Math.abs(owl().chance - (L0 + 2 * TX.clueBonus) * TX.gearMult) < 1e-12);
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
    for (let seed = 1; seed <= 150; seed++) { const p = ready(seed); n += startX(p, { expeditionId: X, guide }, T0).ok ? p.expedition.plan.length : 0; }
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
      assert.ok(startX(s, { expeditionId: X }, s.lastTick).ok);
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
    assert.ok(startX(s, { expeditionId: X }, s.lastTick).ok);
    assert.deepEqual(s.expedition.plan.map(p => p.speciesId), ['ural_owl']);
    E.advance(s, s.expedition.endsAt);
    assert.deepEqual(E.actions.finishExpedition(s, {}, s.lastTick).newFinds, ['ural_owl']);
    assert.ok(startX(s, { expeditionId: X }, s.lastTick).ok);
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
  const r = startX(s, { expeditionId: X, guide: true }, T0);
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
  let souvenirs = f.souvenir ? 1 : 0, completions = f.completed ? 1 : 0, featherGain = s.feathers - feathers, footageFeathers = 0;
  const legendFirst = f.newFinds.includes(EX.legend);
  if (legendFirst) { assert.deepEqual(f.souvenir, EXPEDITION_BIRD_BY_ID[EX.legend].souvenir); }
  for (let n = 0; n < 40 && !s.expeditions[X].completedAt; n++) {
    const before = s.feathers;
    const g = runOne(s, true);
    assert.equal(s.feathers - before + EX.fare.feathers, g.feathers);
    let expect = g.footage.reduce((n, x) => n + x.feathers, 0);   // a repeat sighting of the legend brings a feather
    footageFeathers += expect;
    if (g.newFinds.includes(EX.legend)) { souvenirs++; expect += TX.legendFeathers; assert.ok(g.souvenir); assert.equal(s.expeditions[X].souvenir, s.lastTick); }
    else assert.equal(g.souvenir, null);
    if (g.completed) { completions++; expect += TX.completeFeathers; }
    assert.equal(g.feathers, expect);
    featherGain += g.feathers;
  }
  assert.ok(s.expeditions[X].completedAt, 'completes within 40 expeditions');
  assert.deepEqual([souvenirs, completions], [1, 1]);
  assert.equal(Object.keys(s.expeditions[X].keepsakes).length, EX.birds.length);
  E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  const o = E.expeditionOptions(s)[0];
  assert.deepEqual([o.complete, o.legendFound, o.missing, o.found.length, o.reason, o.revisit], [true, true, [], 6, null, true]);
  assert.equal(featherGain, TX.legendFeathers + TX.completeFeathers + footageFeathers);
});

test('offline: one jump reveals the finds at exactly the same moments as minute-by-minute play (reveal timing: the outcome is rolled at the start); the away recap carries it', () => {
  for (const seed of [4, 5]) {
    const a = ready(seed), b = ready(seed);
    let t = T0;
    for (const s of [a, b]) { E.actions.refillSeed(s, {}, t); assert.ok(startX(s, { expeditionId: X, guide: seed === 5 }, t).ok); }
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
    for (const s of [c, d]) startX(s, { expeditionId: X }, T0);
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
  const ids = new Set(EXPEDITION_BIRDS.map(b => b.id));
  // the stream really is on air while the expedition is out: watched minute by minute, every guest is a porch bird
  let t = T0;
  while (!s.stats.visits) { t += 1000; E.advance(s, t); }
  assert.equal(E.actions.startChannel(s, {}, t).ok, true);
  assert.equal(E.actions.goLive(s, {}, t).ok, true);
  assert.equal(startX(s, { expeditionId: X, guide: true }, t).ok, true);
  const guests = [], expSightings = [];
  for (let u = t + MIN; u <= s.expedition.endsAt; u += MIN) {
    for (const ev of E.advance(s, u)) {
      if (ev.type === 'streamGuest') guests.push(ev.speciesId);
      if (ev.type === 'expeditionSighting') expSightings.push(ev.speciesId);
    }
  }
  assert.ok(guests.length >= 5, `${guests.length} stream guests during the expedition`);
  assert.ok(expSightings.length >= 1);
  assert.ok(guests.every(id => BIRD_BY_ID[id] && !ids.has(id)), 'stream guests are porch birds');
  const recap = s.channel.recap || null, live = s.channel.live || null;
  for (const r of [recap, live]) if (r) {
    for (const id of Object.keys(r.guests || {})) assert.ok(!ids.has(id), id);
    for (const c of r.clips || []) assert.ok(!ids.has(c.speciesId), c.speciesId);
  }
  assert.ok(E.actions.finishExpedition(s, {}, s.lastTick).ok);
  for (let i = 0; i < 5; i++) runOne(s, true);
  E.advance(s, s.lastTick + 2 * DAY);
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
    { expeditions: { [X]: { trips: -4, clues: 99, found: Object.assign(JSON.parse('{"__proto__": {"x": 1}}'), { ural_owl: 'yes', red_crowned_crane: NaN, northern_cardinal: T0 }), keepsakes: 'k', souvenir: T0, completedAt: T0 } },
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
    assert.ok(!Object.keys(rec.found).includes('__proto__') && Object.getPrototypeOf(rec.found) === Object.prototype);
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
  assert.ok(Object.keys(junkFields[3].expeditions[X].found).includes('__proto__'), 'the junk really has an own __proto__ key');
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

// ───────────── loops 2-3: a new bird every time, footage fees by rarity, revisits, gear pity, clue notes, a rarer legend ─────────────

test('a new bird every expedition while any commoner bird is missing; the five commoners come in five expeditions at most', () => {
  const others = EX.birds.filter(id => id !== EX.legend);
  for (let seed = 1; seed <= 60; seed++) {
    const s = ready(seed);
    let n = 0;
    while (others.some(id => s.expeditions[X].found[id] === undefined)) {
      n++;
      const missingBefore = others.filter(id => s.expeditions[X].found[id] === undefined);
      const f = runOne(s, seed % 3 === 0);
      assert.ok(f.newFinds.some(id => missingBefore.includes(id)), `seed ${seed}, expedition ${n}: a new commoner bird`);
    }
    assert.ok(n <= others.length, `seed ${seed}: ${n}`);
  }
  // even when every roll fails: the new bird is picked weighted by find (scaled down so nothing rolls), never the legend
  const orig = EXPEDITION_BIRDS.map(b => b.find);
  try {
    EXPEDITION_BIRDS.forEach((b, i) => { b.find = orig[i] * 1e-9; });
    const tally = {};
    for (let seed = 1; seed <= 400; seed++) {
      const s = ready(seed);
      startX(s, { expeditionId: X }, T0);
      assert.equal(s.expedition.plan.length, 1);
      const id = s.expedition.plan[0].speciesId;
      tally[id] = (tally[id] || 0) + 1;
    }
    assert.equal(tally[EX.legend], undefined);
    assert.ok(tally.red_crowned_crane > tally.crested_kingfisher && tally.whooper_swan > tally.ural_owl, JSON.stringify(tally));
  } finally { EXPEDITION_BIRDS.forEach((b, i) => { b.find = orig[i]; }); }
});

test('footage fees: a repeat sighting pays round5(footageK / find) coins, the rarer the better; the legend pays its own; before completion an expedition never pays back its coins', () => {
  assert.equal(TX.footageK, 14);
  assert.deepEqual(TX.legendFootage, { coins: 150, feathers: 1 });
  assert.equal(TX.footageCoins, undefined, 'the flat fee is gone');
  // crane 15, swan 20, sea eagle 25, kingfisher 45, Ural owl 55: the hard birds are worth filming again
  assert.deepEqual(EX.birds.map(id => fee(id).coins), [150, 15, 20, 25, 45, 55]);
  const rows = E.expeditionChances(ready(1), X), opt = E.expeditionOptions(ready(1))[0];
  for (const [i, id] of EX.birds.entries()) {
    assert.deepEqual(rows[i].footage, fee(id));
    assert.deepEqual(opt.footage[i], { speciesId: id, ...fee(id) });
  }
  assert.equal(opt.footageCoins, undefined);
  for (const ex of EXPEDITIONS) {
    // before completion at least one bird is still unfound, so the best case is every other bird repeating
    const fees = ex.birds.map(fee).sort((a, b) => b.coins - a.coins);
    const best = fees.slice(0, ex.birds.length - 1).reduce((n, f) => n + f.coins, 0);
    assert.ok(best < ex.fare.coins, `${ex.id}: before completion the fees (${best} at best) never cover the ${ex.fare.coins}-coin fare`);
    assert.ok(fees.slice(0, ex.birds.length - 1).reduce((n, f) => n + f.feathers, 0) <= ex.fare.feathers, `${ex.id}: nor make feathers`);
  }
  // played: the first expedition has no repeats; later ones pay each repeat's own fee, listed in `footage`
  const s = ready(8);
  const first = runOne(s);
  assert.deepEqual([first.repeats, first.footage, first.coins], [[], [], 0]);
  for (let n = 0; n < 10; n++) {
    const foundBefore = { ...s.expeditions[X].found };
    const earned = s.stats.coinsEarned;
    const r = startX(s, { expeditionId: X }, s.lastTick);
    E.advance(s, s.expedition.endsAt);
    const mid = s.coins;
    const f = E.actions.finishExpedition(s, {}, s.lastTick);
    assert.deepEqual(f.repeats, f.sightings.filter(id => foundBefore[id] !== undefined));
    assert.deepEqual(f.newFinds, f.sightings.filter(id => foundBefore[id] === undefined));
    assert.deepEqual(f.footage, f.repeats.map(id => ({ speciesId: id, ...fee(id) })));
    assert.equal(f.coins, f.footage.reduce((c, x) => c + x.coins, 0));
    assert.equal(s.coins - mid, f.coins);
    assert.equal(f.events.at(-1).coins, f.coins);
    if (!r.price.feathers) assert.ok(f.repeats.length >= 1, 'a revisit always films at least one bird');
    assert.ok(s.stats.coinsEarned - earned >= f.coins);
  }
});

test('footage fees: on average a revisit never pays back its fare, for every gear and guide setup (deterministic sample)', () => {
  // a golden feather is valued generously at 500 coins (a casual porch earns roughly 300-500 coins per feather a day);
  // the guide's trinkets are left out of the fare, which only makes the bound stricter
  const FEATHER_COINS = 500, N = 400;
  const setups = [[[], false], [['trail_cam'], false], [CAMERAS, false], [[], true], [CAMERAS, true]];
  let lucky = 0;
  for (const [gear, guide] of setups) {
    let coins = 0, feathers = 0, fare = null;
    for (let seed = 1; seed <= N; seed++) {
      const c = ready(seed);
      for (const id of gear) c.owned[id] = 1;
      for (const id of EX.birds) c.expeditions[X].found[id] = T0;
      c.expeditions[X].completedAt = T0; c.expeditions[X].souvenir = T0;
      const r = startX(c, { expeditionId: X, guide }, T0);
      fare = r.price;
      c.lastTick = c.expedition.endsAt;   // the outcome was rolled at the start: skip the porch to keep the test quick
      const f = E.actions.finishExpedition(c, {}, c.lastTick);
      assert.ok(f.ok && f.repeats.length >= 1 && f.newFinds.length === 0);
      coins += f.coins; feathers += f.feathers;
      if (f.coins + f.feathers * FEATHER_COINS > fare.coins) lucky++;
    }
    const avg = (coins + feathers * FEATHER_COINS) / N;
    assert.deepEqual([fare.coins, fare.feathers], [250, 0]);
    assert.ok(avg < fare.coins * 0.95, `${gear.length} cameras, guide ${guide}: average return ${avg.toFixed(1)} vs fare ${fare.coins}`);
    assert.ok(coins / N > 60, 'and still worth something');
  }
  assert.ok(lucky > 0, 'a single lucky revisit (the fish owl again) can beat the fare');
});

test('revisits: a completed expedition can be visited again for half the coins and no feather; nothing new, footage fees and the joy of it', () => {
  const s = ready(9);
  for (let n = 0; n < 40 && !s.expeditions[X].completedAt; n++) runOne(s, true);
  const rec = s.expeditions[X];
  assert.ok(rec.completedAt);
  const snapshot = JSON.stringify({ found: rec.found, keepsakes: rec.keepsakes, souvenir: rec.souvenir, completedAt: rec.completedAt });
  E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  const o = E.expeditionOptions(s)[0];
  assert.deepEqual([o.revisit, o.cost, o.available, o.reason, o.newBirdSure], [true, { coins: 250, feathers: 0 }, true, null, false]);
  const tripsBefore = rec.trips, feathers = s.feathers, coins = s.coins;
  const r = startX(s, { expeditionId: X }, s.lastTick);
  assert.equal(r.ok, true);
  assert.deepEqual(r.price, { coins: 250, feathers: 0 });
  assert.equal(s.coins, coins - 250);
  assert.equal(s.expedition.clue, false, 'no clues once the legend is found');
  E.advance(s, s.expedition.endsAt);
  const mid = s.coins;
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.ok(f.sightings.length >= 1);
  assert.deepEqual([f.newFinds, f.keepsakes, f.clueGained, f.clueText, f.souvenir, f.completed], [[], [], false, null, null, false]);
  assert.deepEqual(f.repeats, f.sightings);
  assert.equal(f.coins, f.sightings.reduce((n, id) => n + fee(id).coins, 0));
  assert.equal(f.feathers, f.sightings.reduce((n, id) => n + fee(id).feathers, 0), 'only a repeat sighting of the legend brings a feather');
  assert.equal(s.coins, mid + f.coins);
  assert.equal(s.feathers - feathers, f.feathers);
  assert.equal(rec.trips, tripsBefore + 1);
  assert.equal(JSON.stringify({ found: rec.found, keepsakes: rec.keepsakes, souvenir: rec.souvenir, completedAt: rec.completedAt }), snapshot);
  // the legend seen again: its own reward, in the result, the event and the purse
  let legendAgain = null;
  for (let seed = 1; seed <= 300 && !legendAgain; seed++) {
    const c = ready(seed);
    for (const id of EX.birds) c.expeditions[X].found[id] = T0;
    c.expeditions[X].completedAt = T0; c.expeditions[X].souvenir = T0;
    startX(c, { expeditionId: X, guide: true }, T0);
    if (!c.expedition.plan.some(p => p.speciesId === EX.legend)) continue;
    E.advance(c, c.expedition.endsAt);
    const before = [c.coins, c.feathers];
    legendAgain = E.actions.finishExpedition(c, {}, c.lastTick);
    assert.deepEqual([c.coins - before[0], c.feathers - before[1]], [legendAgain.coins, legendAgain.feathers]);
  }
  assert.ok(legendAgain, 'the fish owl turns up again on some revisit');
  assert.deepEqual(legendAgain.footage.find(x => x.speciesId === EX.legend), { speciesId: EX.legend, ...TX.legendFootage });
  assert.equal(legendAgain.feathers, TX.legendFootage.feathers);
  assert.equal(legendAgain.souvenir, null, 'the souvenir comes once');
  assert.deepEqual(legendAgain.events.at(-1).footage, legendAgain.footage);
  // a guide on a revisit: half the coins, no feather, the guide's trinkets
  assert.deepEqual(startX(s, { expeditionId: X, guide: true }, s.lastTick).price, { coins: 250, feathers: 0, trinkets: 60 });
  // and a revisit still needs the coins
  const p = ready(9);
  for (const id of EX.birds) p.expeditions[X].found[id] = T0;
  p.expeditions[X].completedAt = T0;
  p.coins = 249;
  assert.equal(startX(p, { expeditionId: X }, T0).error, 'cannot_afford');
  assert.equal(E.expeditionOptions(p)[0].reason, 'cannot_afford');
});

test('the legend\'s gear counts: with the trail cam the legend is certain one clue sooner', () => {
  const s = ready(1);
  const owl = () => E.expeditionChances(s, X)[0];
  assert.deepEqual([owl().pityAt, owl().gearPity], [TX.pityClues, false]);
  assert.ok(E.expeditionChances(s, X).slice(1).every(c => c.pityAt === null && c.gearPity === false));
  s.expeditions[X].clues = TX.pityClues - 1;
  assert.equal(owl().pity, false);
  assert.ok(owl().chance < 1);
  let o = E.expeditionOptions(s)[0];
  assert.deepEqual([o.pityAt, o.gearPity, o.newBirdSure], [TX.pityClues, false, true]);
  s.owned.trail_cam = 1;
  assert.deepEqual([owl().pityAt, owl().gearPity, owl().pity, owl().chance], [TX.pityClues - TX.gearPity, true, true, 1]);
  o = E.expeditionOptions(s)[0];
  assert.deepEqual([o.pityAt, o.gearPity], [TX.pityClues - 1, true]);
  // played: with the trail cam the legend never takes more than pityClues - 1 misses
  for (let seed = 1; seed <= 60; seed++) {
    const p = ready(seed);
    p.owned.trail_cam = 1;
    let misses = 0;
    while (!p.expeditions[X].found[EX.legend]) {
      const f = runOne(p);
      if (f.clueGained) misses++;
      assert.ok(misses <= TX.pityClues - 1, `seed ${seed}`);
    }
  }
  // only the legend has a new bird for sure when the commoners are all found and its pity is due
  const q = ready(2);
  for (const id of EX.birds.slice(1)) q.expeditions[X].found[id] = T0;
  q.expeditions[X].clues = TX.pityClues - 2;
  assert.equal(E.expeditionOptions(q)[0].newBirdSure, false);
  q.owned.trail_cam = 1; q.expeditions[X].clues = TX.pityClues - 1;
  assert.equal(E.expeditionOptions(q)[0].newBirdSure, true);
});

test('the legend is extremely rare: about the 7th expedition (8th at worst) with no gear; clue notes come in order, and every note is readable once it is found', () => {
  const notes = EXPEDITION_BIRD_BY_ID[EX.legend].clues;
  const seenIdx = new Set(), when = [];
  for (let seed = 1; seed <= 120; seed++) {
    const s = ready(seed);
    while (!s.expeditions[X].found[EX.legend]) {
      const f = runOne(s);
      const ev = f.events.at(-1);
      if (f.clueGained) {
        assert.equal(f.clueIndex, f.clues - 1);
        assert.equal(f.clueText, notes[f.clues - 1]);
        assert.deepEqual([ev.clueIndex, ev.clueText], [f.clueIndex, f.clueText]);
        seenIdx.add(f.clueIndex);
        assert.deepEqual(E.expeditionOptions(s)[0].clueNotes, notes.slice(0, f.clues));
      } else assert.deepEqual([f.clueIndex, f.clueText], [null, null]);
    }
    when.push(s.expeditions[X].trips);
    // found: the whole diary is there to read, even the pages this player's luck skipped
    assert.deepEqual(E.expeditionOptions(s)[0].clueNotes, notes);
  }
  assert.deepEqual([...seenIdx].sort((a, b) => a - b), notes.map((_, i) => i), 'every note turns up');
  when.sort((a, b) => a - b);
  const median = when[Math.floor(when.length / 2)];
  assert.ok(median >= 6 && median <= 8, `median ${median}`);
  assert.equal(Math.max(...when), TX.pityClues + 1, 'worst: the pity rule');
  assert.ok(when.filter(n => n <= 3).length < when.length * 0.3, 'rarely early (about 17% by the 3rd expedition)');
  // the trail cam path holds at most pityClues - 1 clues, yet its player can read every note too
  const g = ready(3);
  g.owned.trail_cam = 1;
  g.expeditions[X].clues = TX.pityClues - 1;
  runOne(g);
  assert.ok(g.expeditions[X].found[EX.legend]);
  assert.deepEqual(E.expeditionOptions(g)[0].clueNotes, notes);
});

// ───────────── loop 2: save safety ─────────────

/** A mid-expedition save (JSON) to corrupt. */
function midSave(seed = 21, guide = true) {
  const s = ready(seed);
  startX(s, { expeditionId: X, guide }, T0);
  E.advance(s, T0 + HOUR);
  return JSON.parse(JSON.stringify(s));
}
const purse = s => [s.coins, s.feathers, s.trinkets];

test('migrate: a save with both a trip and an expedition keeps the trip, drops the expedition and refunds everything paid', () => {
  const save = midSave();
  const t = ready(22);
  E.actions.startTrip(t, { regionId: 'pacific_coast' }, T0);
  save.trip = JSON.parse(JSON.stringify(t.trip));
  const before = purse(save);
  const m = E.migrate(JSON.parse(JSON.stringify(save)));
  assert.equal(m.expedition, null);
  assert.deepEqual(m.trip, save.trip);
  assert.deepEqual(purse(m), [before[0] + 500, before[1] + 1, before[2] + 60]);
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(m))), JSON.parse(JSON.stringify(m)), 'refunded once');
  // a loop-1 expedition (no trinkets in its cost) with a guide refunds the guide's trinkets too
  const old = JSON.parse(JSON.stringify(save));
  old.expedition.cost = { coins: 500, feathers: 1 };
  assert.deepEqual(purse(E.migrate(old)), [before[0] + 500, before[1] + 1, before[2] + EX.guide.trinkets]);
  // a loop-1 expedition kept: its cost picks up the guide's trinkets
  const kept = JSON.parse(JSON.stringify(save));
  delete kept.trip; kept.trip = null; kept.expedition.cost = { coins: 500, feathers: 1 };
  assert.deepEqual(E.migrate(kept).expedition.cost, { coins: 500, feathers: 1, trinkets: 60 });
});

test('migrate: a refund is never more than that expedition\'s fare plus its guide (an unknown one: the dearest there is)', () => {
  const huge = { coins: 1e15, feathers: 9999, trinkets: 9999 };
  const own = { coins: EX.fare.coins, feathers: EX.fare.feathers, trinkets: EX.guide.trinkets };
  const dearest = { coins: Math.max(...EXPEDITIONS.map(x => x.fare.coins)), feathers: Math.max(...EXPEDITIONS.map(x => x.fare.feathers)),
    trinkets: Math.max(...EXPEDITIONS.map(x => x.guide.trinkets)) };
  const t = ready(22);
  E.actions.startTrip(t, { regionId: 'pacific_coast' }, T0);
  for (const [change, cap] of [[{}, own], [{ expeditionId: 'moon' }, dearest], [{ endsAt: 'later' }, own], [{ guide: false }, own]]) {
    const save = midSave();
    save.trip = JSON.parse(JSON.stringify(t.trip));   // a trip is out too: the expedition is dropped and refunded
    Object.assign(save.expedition, change, { cost: { ...huge } });
    const before = purse(save);
    const m = E.migrate(save);
    assert.equal(m.expedition, null);
    assert.deepEqual(purse(m), [before[0] + cap.coins, before[1] + cap.feathers, before[2] + cap.trinkets], JSON.stringify(change));
  }
  // kept: the remembered cost is capped too, so a later refund can't mint money either
  const kept = midSave();
  kept.expedition.cost = { ...huge };
  assert.deepEqual(E.migrate(kept).expedition.cost, own);
});

test('migrate: an expedition can never be stuck: endsAt within its duration, startedAt no later than the clock or its end, plan inside', () => {
  for (const [startedAt, endsAt] of [[T0, 8.64e15], ['x', 8.64e15], [8.64e15, 8.64e15], [T0 + 50 * DAY, T0 + 51 * DAY], [T0 - 40 * DAY, T0 - 39 * DAY]]) {
    const save = midSave();
    Object.assign(save.expedition, { startedAt, endsAt });
    save.expedition.plan = save.expedition.plan.map((p, i) => ({ ...p, at: i % 2 ? -1e15 : 9e15 }));
    const m = E.migrate(save);
    const x = m.expedition, dur = E.expeditionDuration(X, true);
    assert.ok(x, JSON.stringify([startedAt, endsAt]));
    assert.ok(x.startedAt <= m.lastTick && x.startedAt <= x.endsAt);
    assert.ok(x.endsAt <= x.startedAt + dur);
    for (const p of x.plan) assert.ok(p.at >= x.startedAt && p.at <= x.endsAt);
    for (let i = 1; i < x.plan.length; i++) assert.ok(x.plan[i - 1].at <= x.plan[i].at);
    assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(m))), JSON.parse(JSON.stringify(m)));
    E.advance(m, m.lastTick + dur + MIN);
    assert.equal(m.expedition.ready, true);
    assert.equal(m.expedition.plan.length, 0);
    assert.equal(E.actions.finishExpedition(m, {}, m.lastTick).ok, true);
  }
});

test('migrate: ready only once the clock has reached endsAt', () => {
  const save = midSave();
  save.expedition.ready = true;   // lastTick is an hour in, endsAt is later
  const m = E.migrate(save);
  assert.equal(m.expedition.ready, false);
  assert.ok(m.expedition.plan.length + m.expedition.sightings.length >= 1);
  const evs = E.advance(m, m.expedition.endsAt);
  assert.ok(evs.some(e => e.type === 'expeditionReady'));
  // a genuinely finished one stays ready, and anything still planned counts as revealed
  const done = midSave();
  done.lastTick = done.expedition.endsAt + MIN;
  done.expedition.ready = true;
  const d = E.migrate(done);
  assert.equal(d.expedition.ready, true);
  assert.deepEqual(d.expedition.plan, []);
  assert.ok(d.expedition.sightings.length >= 1);
});

test('migrate: a dropped expedition refunds its fare; one with nothing planned and nothing seen gets one find, never empty-handed', () => {
  for (const change of [{ expeditionId: 'moon' }, { expeditionId: '__proto__' }, { endsAt: 'later' }, { endsAt: NaN }, { endsAt: null }]) {
    const save = midSave();
    const before = purse(save);
    Object.assign(save.expedition, change);
    const m = E.migrate(save);
    assert.equal(m.expedition, null, JSON.stringify(change));
    assert.deepEqual(purse(m), [before[0] + 500, before[1] + 1, before[2] + 60]);
  }
  // junk costs refund nothing odd
  const junk = midSave();
  const jb = purse(junk);
  Object.assign(junk.expedition, { expeditionId: 'moon', cost: { coins: -5, feathers: 'two', trinkets: Infinity } });
  assert.deepEqual(purse(E.migrate(junk)), jb);
  // empty-handed: the first missing commoner bird, halfway through
  const e = midSave();
  e.expedition.plan = []; e.expedition.sightings = [];
  e.expeditions[X].found = { red_crowned_crane: T0 - DAY };
  const m = E.migrate(e);
  assert.deepEqual(m.expedition.plan, [{ at: m.expedition.startedAt + Math.floor((m.expedition.endsAt - m.expedition.startedAt) / 2), speciesId: 'whooper_swan' }]);
  E.advance(m, m.expedition.endsAt);
  assert.deepEqual(E.actions.finishExpedition(m, {}, m.lastTick).newFinds, ['whooper_swan']);
  // every commoner found: the first commoner bird (a repeat, with its footage fee)
  const r = midSave();
  r.expedition.plan = 'gone'; r.expedition.sightings = null;
  for (const id of EX.birds.slice(1)) r.expeditions[X].found[id] = T0 - DAY;
  const mr = E.migrate(r);
  assert.deepEqual(mr.expedition.plan.map(p => p.speciesId), ['red_crowned_crane']);
  E.advance(mr, mr.expedition.endsAt);
  assert.equal(E.actions.finishExpedition(mr, {}, mr.lastTick).coins, fee('red_crowned_crane').coins);
});

test('migrate: record times are never later than the save\'s clock; log sightings and new finds are unique', () => {
  const save = midSave();
  const far = save.lastTick + 100 * DAY;
  save.expeditions[X] = { trips: 3, clues: 0, found: Object.fromEntries(EX.birds.map(id => [id, far])),
    keepsakes: Object.fromEntries(EX.birds.map(id => [EXPEDITION_BIRD_BY_ID[id].keepsake.id, far])), souvenir: far, completedAt: far };
  save.expeditionLog = [{ expeditionId: X, startedAt: T0, finishedAt: T0, sightings: ['ural_owl', 'ural_owl', 'whooper_swan', 'ural_owl'], newFinds: ['ural_owl', 'ural_owl'], guide: false, clueGained: false }];
  const m = E.migrate(save);
  const rec = m.expeditions[X];
  for (const v of [...Object.values(rec.found), ...Object.values(rec.keepsakes), rec.souvenir, rec.completedAt]) assert.equal(v, m.lastTick);
  assert.deepEqual(m.expeditionLog[0].sightings, ['ural_owl', 'whooper_swan']);
  assert.deepEqual(m.expeditionLog[0].newFinds, ['ural_owl']);
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(m))), JSON.parse(JSON.stringify(m)));
});

test('field notes: finishExpedition keeps them in the save until seenExpeditionNotes; they survive a reload unchanged', () => {
  const s = ready(5);
  assert.equal(s.expeditionNotes, null, 'a new game has no field notes waiting');
  assert.equal(E.actions.seenExpeditionNotes(s, {}, s.lastTick).error, 'no_notes');
  s.expeditions[X].clues = 2;
  const f = runOne(s);
  const n = s.expeditionNotes;
  const fields = ['expeditionId', 'sightings', 'newFinds', 'repeats', 'footage', 'coins', 'keepsakes', 'clueGained', 'clueIndex', 'clueText', 'clues', 'souvenir', 'feathers', 'completed'];
  for (const k of fields) assert.deepEqual(n[k], f[k], k);
  assert.deepEqual([n.finishedAt, n.trips, n.prevClues], [s.lastTick, 1, 2]);
  // an app kill while the notes are up: the reloaded save has them, exactly
  const back = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.expeditionNotes, JSON.parse(JSON.stringify(n)));
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(back))))), JSON.parse(JSON.stringify(back)), 'migrate is stable');
  // opening them clears them and changes nothing else (everything was given on the way home)
  const before = JSON.parse(JSON.stringify(s));
  const r = E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  assert.deepEqual([r.ok, r.expeditionId], [true, X]);
  assert.equal(s.expeditionNotes, null);
  before.expeditionNotes = null;
  assert.deepEqual(JSON.parse(JSON.stringify(s)), before);
  assert.equal(E.actions.seenExpeditionNotes(s, {}, s.lastTick).error, 'no_notes');
  // unopened notes block the next expedition, so a legend reveal can never be overwritten
  runOne(s); const first = s.expeditionNotes.finishedAt;
  s.coins += 10000; s.feathers += 10;
  const blocked = E.actions.startExpedition(s, { expeditionId: X }, s.lastTick);
  assert.deepEqual([blocked.ok, blocked.error, blocked.expeditionId], [false, 'notes_unopened', X]);
  assert.equal(E.expeditionOptions(s).find(o => o.expeditionId === X).reason, 'notes_unopened');
  assert.equal(s.expeditionNotes.finishedAt, first, 'the waiting notes are untouched');
  runOne(s);
  assert.ok(s.expeditionNotes.finishedAt > first);
  assert.equal(s.expeditionNotes.trips, 3);
});

test('field notes: the legend\'s first find, its souvenir and completion all come back after a reload', () => {
  const s = ready(6);
  s.owned.trail_cam = 1;
  const rec = s.expeditions[X];
  for (const id of EX.birds) if (id !== EX.legend) { rec.found[id] = T0; rec.keepsakes[EXPEDITION_BIRD_BY_ID[id].keepsake.id] = T0; }
  rec.clues = 6; rec.trips = 7;
  const f = runOne(s);
  assert.ok(f.newFinds.includes(EX.legend) && f.completed && f.souvenir);
  const back = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.expeditionNotes, JSON.parse(JSON.stringify(s.expeditionNotes)));
  assert.equal(back.expeditionNotes.prevClues, 6);
  assert.equal(back.expeditionNotes.feathers, f.feathers);
});

test('field notes: a save\'s notes are repaired from the record and the rules; garbage never throws', () => {
  const s = ready(7);
  s.expeditions[X].found.red_crowned_crane = T0; s.expeditions[X].keepsakes[EXPEDITION_BIRD_BY_ID.red_crowned_crane.keepsake.id] = T0;
  runOne(s);
  const good = JSON.parse(JSON.stringify(s.expeditionNotes));
  const migrateWith = notes => { const o = JSON.parse(JSON.stringify(s)); o.expeditionNotes = notes; return E.migrate(o); };
  // forged rewards are worked out again (the notes only tell; nothing is given when they are opened)
  const forged = migrateWith({ ...good, coins: 99999, feathers: 500, footage: [{ speciesId: 'red_crowned_crane', coins: 9999, feathers: 9 }], souvenir: { id: 'x' }, completed: true, clueText: '<b>hi</b>', trips: 900 });
  assert.deepEqual(forged.expeditionNotes, good);
  // a first find the record does not hold is dropped; one not seen at all is not invented
  const lost = migrateWith({ ...good, newFinds: [...good.newFinds, EX.legend], sightings: [...good.sightings, EX.legend, 'ghost'] });
  assert.ok(!lost.expeditionNotes.newFinds.includes(EX.legend) && !lost.expeditionNotes.sightings.includes(EX.legend));
  assert.equal(lost.expeditionNotes.souvenir, null);
  // unusable notes are dropped
  for (const junk of [7, 'x', [], [good], { expeditionId: 'moon' }, { expeditionId: X }, { expeditionId: X, sightings: 'a', newFinds: null }, { ...good, sightings: [], newFinds: [] }])
    assert.equal(migrateWith(junk).expeditionNotes, null, JSON.stringify(junk).slice(0, 60));
  for (const junk of [undefined, null, NaN, { expeditionId: X, sightings: [EX.birds[1]], prevClues: 'lots', finishedAt: 'soon', clueGained: 'yes' }, { __proto__: null, expeditionId: X }]) {
    const m = migrateWith(junk);
    const n = m.expeditionNotes;
    if (n) {
      assert.ok(Number.isFinite(n.prevClues) && n.prevClues >= 0 && Number.isFinite(n.finishedAt) && n.finishedAt <= m.lastTick);
      assert.equal(typeof n.clueGained, 'boolean');
    }
  }
  // a v10 save has none
  const old = JSON.parse(JSON.stringify(s)); old.version = 10; delete old.expeditionNotes;
  assert.equal(E.migrate(old).expeditionNotes, null);
});
