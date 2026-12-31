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

test('the shared trip slot: no trip during an expedition and no expedition during a trip; waiting invitations block neither (v14)', () => {
  const s = ready(1);
  assert.ok(E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: '3h' }, T0).ok);
  assert.equal(startX(s, { expeditionId: X }, T0).error, 'trip_in_progress');
  assert.equal(E.expeditionOptions(s)[0].reason, 'trip_in_progress');
  E.advance(s, s.trip.endsAt);
  assert.equal(s.trip, null, 'a stay ends by itself');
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
  // invitations waiting block nothing
  const w = ready(3);
  w.homeList.push(...BIRDS.filter(b => b.region === 'pacific_coast').slice(0, 2).map(b => b.id));
  assert.equal(E.openInvites(w).length, 2);
  assert.equal(startX(w, { expeditionId: X }, T0).ok, true);
});

test('costs are paid: coins and a feather (the first expedition too), plus the guide in trinkets; every expedition takes 3 hours (v14)', () => {
  const s = ready(1);
  const r = startX(s, { expeditionId: X }, T0);
  assert.deepEqual(r.price, { coins: 500, feathers: 1 }, 'the first expedition there costs the full fare');
  assert.deepEqual([s.coins, s.feathers, s.trinkets], [100000 - 500, 999, 10000]);
  assert.equal(r.endsAt - T0, 3 * HOUR);
  assert.equal(r.durationMs, E.expeditionDuration(X));
  assert.deepEqual(s.expedition.cost, { coins: 500, feathers: 1, trinkets: 0 });
  assert.equal(r.events.at(-1).type, 'expeditionStarted');
  const g = ready(1);
  const rg = startX(g, { expeditionId: X, guide: true }, T0);
  assert.deepEqual(rg.price, { coins: 500, feathers: 1, trinkets: 60 });
  assert.deepEqual([g.coins, g.feathers, g.trinkets], [100000 - 500, 999, 10000 - 60]);
  assert.deepEqual(g.expedition.cost, { coins: 500, feathers: 1, trinkets: 60 }, 'everything paid is remembered (for a refund)');
  assert.equal(rg.endsAt - T0, E.expeditionDuration(X, true));
  assert.equal(E.expeditionDuration(X, true), 3 * HOUR, 'a guide no longer shortens it (Monti: "limited to the 3 hour trip option only")');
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
    [{ coins: 500, feathers: 1 }, { coins: 500, feathers: 1 }, false, { trinkets: 60 }, 3 * HOUR, 3 * HOUR, true, true, true]);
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
  assert.equal(s.homeList.length, 20, 'the home list is untouched');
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
  // a stream on air waits while the expedition is out (1.29.0), then carries on: watched minute by minute, every guest is a porch bird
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
  assert.equal(guests.length, 0, 'the stream is on hold during the expedition');
  assert.ok(expSightings.length >= 1);
  if (s.channel.live) for (let u = s.lastTick + MIN; u <= s.lastTick + 3 * HOUR && s.channel.live; u += MIN) for (const ev of E.advance(s, u)) if (ev.type === 'streamGuest') guests.push(ev.speciesId);
  assert.ok(guests.length >= 3, `${guests.length} stream guests after the expedition`);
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
  assert.ok(E.VERSION >= 11);
  assert.equal(m.expedition, null);
  assert.deepEqual(m.expeditionLog, []);
  assert.deepEqual(m.expeditions[X], { trips: 0, clues: 0, lead: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null });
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
    const x = m.expedition, dur = Math.round(8 * HOUR * TX.guide.durationMult / (15 * MIN)) * 15 * MIN;   // the length it had when it set off (before v14)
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

// ───────────── more than one expedition (the Andean Antpitta Farm, 2026-12) ─────────────

const A = 'andes_antpitta_farm';
const AX = EXPEDITION_BY_ID[A];
/** Run one expedition to `xid` from start to finish (reading any field notes first); returns the finish result. */
function runAt(s, xid, guide = false) {
  if (s.expeditionNotes) E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  const r = E.actions.startExpedition(s, { expeditionId: xid, guide }, s.lastTick);
  assert.equal(r.ok, true, r.error);
  E.advance(s, s.expedition.endsAt);
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.equal(f.ok, true, f.error);
  return f;
}

test('expedition data: the Andean Antpitta Farm, and every id unique across every expedition and BIRDS', () => {
  assert.ok(AX, 'the second expedition exists');
  assert.deepEqual(EXPEDITIONS.map(x => x.id).slice(0, 2), [X, A]);
  assert.deepEqual(AX.birds, ['marvelous_spatuletail', 'andean_cock_of_the_rock', 'giant_antpitta', 'sword_billed_hummingbird', 'jocotoco_antpitta', 'plate_billed_mountain_toucan']);
  assert.deepEqual([AX.fare.coins, AX.fare.feathers, AX.durationMs, AX.guide.trinkets], [650, 1, 9 * HOUR, 70]);
  assert.equal(AX.legend, 'marvelous_spatuletail');
  const xb = id => EXPEDITION_BIRD_BY_ID[id];
  assert.deepEqual(AX.birds.map(id => xb(id).sci), ['Loddigesia mirabilis', 'Rupicola peruvianus', 'Grallaria gigantea', 'Ensifera ensifera', 'Grallaria ridgelyi', 'Andigena laminirostris']);
  assert.deepEqual(AX.birds.map(id => xb(id).find), [0.04, 0.9, 0.75, 0.55, 0.3, 0.25]);
  assert.deepEqual(AX.birds.map(id => xb(id).gear), ['tripod', null, null, 'trail_cam', 'parabolic_mic', 'zoom_lens']);
  // the same spread as Hokkaido: a legend at 0.04, commoners from about 0.9 down to 0.25, in display order
  for (const ex of EXPEDITIONS) {
    const finds = ex.birds.slice(1).map(id => xb(id).find);
    assert.deepEqual(finds, [...finds].sort((a, b) => b - a), `${ex.id}: commoners from easiest to hardest`);
    assert.ok(finds[0] >= 0.85 && finds.at(-1) >= 0.2 && finds.at(-1) <= 0.3, ex.id);
    assert.equal(xb(ex.legend).find, 0.04);
    assert.ok(xb(ex.legend).gear, `${ex.id}: the legend's gear brings pity a clue sooner`);
  }
  // every id unique: expeditions, birds (and not porch birds or regions), keepsakes, souvenirs
  const ids = [...EXPEDITIONS.map(x => x.id), ...EXPEDITION_BIRDS.map(b => b.id), ...BIRDS.map(b => b.id),
    ...EXPEDITION_BIRDS.map(b => b.keepsake.id), ...EXPEDITION_BIRDS.filter(b => b.souvenir).map(b => b.souvenir.id), ...BIRDS.map(b => b.keepsake.id)];
  assert.equal(new Set(ids).size, ids.length, 'no id is used twice');
  // facts kept honest: the swordbill's bill and the spatuletail's four tail feathers; the Jocotoco's dates
  assert.match(xb('sword_billed_hummingbird').funFact, /longer than the rest of its body, not counting the tail/);
  assert.match(xb('marvelous_spatuletail').funFact, /only four tail feathers/);
  assert.match(xb('jocotoco_antpitta').funFact, /1997/); assert.match(xb('jocotoco_antpitta').funFact, /1999/);
  assert.match(xb('andean_cock_of_the_rock').funFact, /national bird of Peru/);
  assert.match(AX.travelNote, /Ecuador/); assert.match(AX.travelNote, /Peru/);
  // the legend's diary: one note per clue, and none of them names it (it stays "the legend" until found)
  const L = xb(AX.legend);
  assert.equal(L.clues.length, TX.pityClues);
  for (const c of L.clues) assert.doesNotMatch(c, /spatuletail|Marvelous/i);
  assert.match(L.clues.join(' '), /Utcubamba/);
  assert.match(L.souvenir.note, /mate burilado/);
});

test('expedition words: every bird has a one-word hint and a longer one, distinct in its place and never naming it; the legend has its own words', async () => {
  const { hintWord, hintLine, shortName, legendWords } = await import('../js/screens/xwords.js');
  for (const ex of EXPEDITIONS) {
    const words = ex.birds.map(id => hintWord(EXPEDITION_BIRD_BY_ID[id]));
    const lines = ex.birds.map(id => hintLine(EXPEDITION_BIRD_BY_ID[id]));
    assert.equal(words[0], 'legend', ex.id);
    assert.equal(new Set(words).size, words.length, `${ex.id}: ${words}`);
    assert.equal(new Set(lines).size, lines.length, `${ex.id}: ${lines}`);
    for (const [i, id] of ex.birds.entries()) {
      const b = EXPEDITION_BIRD_BY_ID[id];
      assert.ok(words[i] && lines[i].length > words[i].length, id);
      assert.ok(lines[i].startsWith(i ? words[i] : ''), `${id}: the line starts with the word`);
      // no word of the bird's name (or its tell-tale bill, sword, toucan, antpitta...) in either hint
      const nameWords = b.name.toLowerCase().split(/[\s-']+/).filter(w => w.length > 3);
      for (const w of [...nameWords, 'sword', 'toucan', 'antpitta', 'hummingbird', 'owl', 'crane', 'swan', 'eagle', 'kingfisher', 'racket', 'parrot', 'kiwi', 'kea', 'stitch', 'rail '])
        assert.ok(!lines[i].toLowerCase().includes(w) && !words[i].toLowerCase().includes(w), `${id}: "${lines[i]}" gives away "${w}"`);
      assert.ok(shortName(b).length <= 16, `${id}: ${shortName(b)}`);
    }
    const lw = legendWords(ex.id, ex.name);
    for (const k of ['spot', 'news', 'sighting', 'kicker', 'veil', 'there', 'missed', 'pieced', 'revisit', 'rumour', 'hidden', 'souvenir']) assert.ok(lw[k], `${ex.id}.${k}`);
    assert.ok(lw.kicker.includes(ex.name));
    assert.doesNotMatch(Object.values(lw).join(' '), new RegExp(EXPEDITION_BIRD_BY_ID[ex.legend].name.split(' ').at(-1), 'i'), `${ex.id}: the legend's words never name it`);
  }
  assert.notEqual(legendWords(X).spot, legendWords(A).spot);
});

test('two expeditions: records are independent (finds, clues, keepsakes, souvenir, trips); one trip or expedition at a time across both', () => {
  const s = ready(31);
  // an older save (v11 with only the Hokkaido record) gets a blank record for the new place; nothing else moves
  const old = JSON.parse(JSON.stringify(s));
  delete old.expeditions[A];
  old.expeditions[X].clues = 3;
  const m = E.migrate(old);
  assert.deepEqual(m.expeditions[A], { trips: 0, clues: 0, lead: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null });
  assert.equal(m.expeditions[X].clues, 3);
  assert.equal(E.expeditionOptions(m).length, EXPEDITIONS.length);
  // one at a time: an expedition to either place blocks the other, and a regular trip
  assert.equal(startX(s, { expeditionId: A }, T0).ok, true);
  const other = startX(s, { expeditionId: X }, T0);
  assert.deepEqual([other.error, other.expeditionId], ['expedition_in_progress', A]);
  assert.deepEqual(E.expeditionOptions(s).map(o => o.reason), EXPEDITIONS.map(() => 'expedition_in_progress'));
  assert.equal(E.actions.startTrip(s, { regionId: 'pacific_coast' }, T0).error, 'expedition_in_progress');
  E.advance(s, s.expedition.endsAt);
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.equal(f.expeditionId, A);
  assert.ok(f.sightings.every(id => AX.birds.includes(id)), 'finds come from the place visited');
  // unopened notes from one place hold back both
  assert.deepEqual(E.expeditionOptions(s).map(o => o.reason), EXPEDITIONS.map(() => 'notes_unopened'));
  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).error, 'notes_unopened');
  E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  // a trip blocks both
  const t = ready(32);
  assert.equal(E.actions.startTrip(t, { regionId: 'pacific_coast' }, T0).ok, true);
  assert.deepEqual(E.expeditionOptions(t).map(o => o.reason), EXPEDITIONS.map(() => 'trip_in_progress'));
  for (const id of EXPEDITIONS.map(x => x.id)) assert.equal(startX(t, { expeditionId: id }, T0).error, 'trip_in_progress');
  // records: playing one place never touches the other
  const before = JSON.stringify(s.expeditions[X]);
  for (let n = 0; n < 12; n++) runAt(s, A, n % 2 === 0);
  assert.equal(JSON.stringify(s.expeditions[X]), before, 'Hokkaido untouched by twelve expeditions to the Andes');
  const rec = s.expeditions[A];
  assert.equal(rec.trips, 13);
  for (const id of Object.keys(rec.found)) assert.ok(AX.birds.includes(id));
  for (const k of Object.keys(rec.keepsakes)) assert.ok(AX.birds.some(id => EXPEDITION_BIRD_BY_ID[id].keepsake.id === k));
  // and the other way round, with the two places' clues apart
  const andesBefore = JSON.stringify(s.expeditions[A]);
  const g = ready(33);
  g.expeditions[A].clues = 4;
  const fx = runAt(g, X);
  assert.equal(g.expeditions[A].clues, 4);
  if (fx.clueGained) {
    assert.equal(g.expeditions[X].clues, 1);
    assert.equal(fx.clueText, EXPEDITION_BIRD_BY_ID[EX.legend].clues[0], 'the clue note is the place\'s own');
  }
  for (let n = 0; n < 3; n++) runAt(s, X);
  assert.equal(JSON.stringify(s.expeditions[A]), andesBefore);
  // the log keeps both places apart
  assert.deepEqual([...new Set(s.expeditionLog.map(l => l.expeditionId))].sort(), [A, X].sort());
  for (const l of s.expeditionLog) assert.ok(l.sightings.every(id => EXPEDITION_BY_ID[l.expeditionId].birds.includes(id)));
});

test('every expedition: a new bird each time until the commoners are found (five at most), its legend\'s pity and gear, and the souvenir and feathers once', () => {
  for (const ex of EXPEDITIONS) {
    const L = EXPEDITION_BIRD_BY_ID[ex.legend];
    const others = ex.birds.filter(id => id !== ex.legend);
    const when = [];
    for (let seed = 1; seed <= 60; seed++) {
      const s = ready(seed);
      if (seed % 2) s.owned[L.gear] = 1;
      const pityAt = seed % 2 ? TX.pityClues - TX.gearPity : TX.pityClues;
      let n = 0, misses = 0, souvenirs = 0;
      while (!s.expeditions[ex.id].completedAt) {
        n++;
        const missing = others.filter(id => s.expeditions[ex.id].found[id] === undefined);
        const f = runAt(s, ex.id, seed % 3 === 0);
        if (missing.length) assert.ok(f.newFinds.some(id => missing.includes(id)), `${ex.id} seed ${seed}: a new commoner`);
        assert.ok(f.newFinds.length || f.clueGained, `${ex.id} seed ${seed}: never home with nothing`);
        if (f.clueGained) misses++;
        if (f.souvenir) { souvenirs++; assert.deepEqual(f.souvenir, L.souvenir); }
        assert.ok(misses <= pityAt, `${ex.id} seed ${seed}: pity at ${pityAt}`);
        assert.ok(n <= 12, `${ex.id} seed ${seed}`);
      }
      assert.equal(souvenirs, 1);
      assert.ok(others.every(id => s.expeditions[ex.id].found[id] !== undefined));
      when.push(n);
    }
    when.sort((a, b) => a - b);
    const median = when[Math.floor(when.length / 2)];
    assert.ok(median >= 5 && median <= 8, `${ex.id}: median ${median}`);
  }
});

test('every expedition: before completion its footage never pays back the fare, and on average a revisit never does', () => {
  const FEATHER_COINS = 500, N = 200;
  for (const ex of EXPEDITIONS) {
    for (const [gear, guide] of [[[], false], [CAMERAS, true]]) {
      let total = 0, fare = null;
      for (let seed = 1; seed <= N; seed++) {
        const c = ready(seed);
        for (const id of gear) c.owned[id] = 1;
        for (const id of ex.birds) c.expeditions[ex.id].found[id] = T0;
        c.expeditions[ex.id].completedAt = T0; c.expeditions[ex.id].souvenir = T0;
        const r = startX(c, { expeditionId: ex.id, guide }, T0);
        fare = r.price;
        c.lastTick = c.expedition.endsAt;
        const f = E.actions.finishExpedition(c, {}, c.lastTick);
        assert.ok(f.ok && f.newFinds.length === 0 && f.sightings.every(id => ex.birds.includes(id)));
        total += f.coins + f.feathers * FEATHER_COINS;
      }
      assert.deepEqual([fare.coins, fare.feathers], [Math.round(ex.fare.coins * TX.revisitCoinShare), 0]);
      assert.ok(total / N < fare.coins * 0.95, `${ex.id}, ${gear.length} cameras, guide ${guide}: ${(total / N).toFixed(1)} vs ${fare.coins}`);
    }
  }
});

// ───────────── a third expedition (New Zealand Sanctuary Island, 2026-12) ─────────────

const N = 'nz_sanctuary_island';
const NX = EXPEDITION_BY_ID[N];

test('expedition data: New Zealand Sanctuary Island, with its own fare, birds, gear, diary and souvenir', () => {
  assert.ok(NX, 'the third expedition exists');
  assert.deepEqual(EXPEDITIONS.map(x => x.id), [X, A, N]);
  assert.deepEqual(NX.birds, ['kakapo', 'takahe', 'hihi', 'kaka', 'kea', 'north_island_brown_kiwi']);
  assert.deepEqual([NX.fare.coins, NX.fare.feathers, NX.durationMs, NX.guide.trinkets], [800, 1, 10 * HOUR, 80]);
  // a step above the Andes, which is a step above Hokkaido
  for (let i = 1; i < EXPEDITIONS.length; i++) {
    const [a, b] = [EXPEDITIONS[i - 1], EXPEDITIONS[i]];
    assert.ok(b.fare.coins > a.fare.coins && b.durationMs > a.durationMs && b.guide.trinkets > a.guide.trinkets, b.id);
    assert.equal(b.fare.feathers, a.fare.feathers);
  }
  assert.equal(NX.legend, 'kakapo');
  const xb = id => EXPEDITION_BIRD_BY_ID[id];
  assert.deepEqual(NX.birds.map(id => xb(id).name), ['Kākāpō', 'Takahē', 'Hihi', 'Kākā', 'Kea', 'North Island Brown Kiwi']);
  assert.deepEqual(NX.birds.map(id => xb(id).sci), ['Strigops habroptilus', 'Porphyrio hochstetteri', 'Notiomystis cincta', 'Nestor meridionalis', 'Nestor notabilis', 'Apteryx mantelli']);
  assert.deepEqual(NX.birds.map(id => xb(id).find), [0.04, 0.9, 0.75, 0.55, 0.4, 0.25]);
  // the legend is heard (the boom), the rest spread the other three cameras as in the other places
  assert.deepEqual(NX.birds.map(id => xb(id).gear), ['parabolic_mic', null, null, 'zoom_lens', 'tripod', 'trail_cam']);
  assert.deepEqual(NX.birds.map(id => fee(id).coins), [150, 15, 20, 25, 35, 55]);
  // facts kept honest
  assert.match(xb('kakapo').funFact, /only flightless parrot/); assert.match(xb('kakapo').funFact, /rimu/);
  assert.match(xb('takahe').funFact, /1948/); assert.match(xb('takahe').funFact, /Murchison Mountains/);
  assert.match(xb('hihi').funFact, /stitchbird/); assert.match(xb('hihi').funFact, /kōkako/);
  assert.match(xb('north_island_brown_kiwi').funFact, /nostrils/);
  assert.match(xb('kea').funFact, /above the tree line/);
  for (const w of ['Tiritiri Matangi', 'Tāwharanui', 'Arthur\'s Pass', 'Ulva Island', 'Stewart Island']) assert.ok(NX.travelNote.includes(w), w);
  // the legend's diary: one note per clue, never naming it; the travel note doesn't name it either
  const L = xb(NX.legend);
  assert.equal(L.clues.length, TX.pityClues);
  for (const c of [...L.clues, NX.travelNote, NX.tagline]) assert.doesNotMatch(c, /kākāpō|kakapo|parrot/i);
  const diary = L.clues.join(' ');
  for (const w of [/[Cc]hews/, /bowl/, /musty/, /ching/, /rimu/, /nest-minder/]) assert.match(diary, w);
  // keepsakes are paper and odds and ends, never a native bird's feather (holding one needs a permit in New Zealand)
  for (const id of NX.birds) assert.doesNotMatch(xb(id).keepsake.name + ' ' + xb(id).keepsake.id, /feather|plume|quill|down\b/i, id);
  assert.match(L.souvenir.note, /rimu/);
  assert.doesNotMatch(L.souvenir.note, /pounamu|greenstone|tiki|taonga/i);
});

test('three expeditions: New Zealand keeps its own record; the others are untouched, and one trip or expedition at a time across all three', () => {
  const s = ready(41);
  // an older save without the NZ record gets a blank one; the other places keep theirs
  const old = JSON.parse(JSON.stringify(s));
  delete old.expeditions[N];
  old.expeditions[A].clues = 2; old.expeditions[X].clues = 5;
  const m = E.migrate(old);
  assert.deepEqual(m.expeditions[N], { trips: 0, clues: 0, lead: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null });
  assert.deepEqual([m.expeditions[X].clues, m.expeditions[A].clues], [5, 2]);
  assert.deepEqual(E.expeditionOptions(m).map(o => o.expeditionId), [X, A, N]);
  const o = E.expeditionOptions(s).find(r => r.expeditionId === N);
  assert.deepEqual([o.cost.coins, o.cost.feathers], [800, 1]);
  // one at a time across all three
  assert.equal(startX(s, { expeditionId: N, guide: true }, T0).ok, true);
  assert.equal(s.expedition.endsAt - s.expedition.startedAt, 3 * HOUR);
  for (const id of [X, A]) assert.deepEqual([startX(s, { expeditionId: id }, T0).error, s.expedition.expeditionId], ['expedition_in_progress', N]);
  E.advance(s, s.expedition.endsAt);
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.equal(f.expeditionId, N);
  assert.ok(f.sightings.every(id => NX.birds.includes(id)));
  // playing New Zealand never touches the other two, and the other two never touch it
  const others = JSON.stringify([s.expeditions[X], s.expeditions[A]]);
  for (let n = 0; n < 10; n++) runAt(s, N, n % 2 === 1);
  assert.equal(JSON.stringify([s.expeditions[X], s.expeditions[A]]), others);
  const rec = s.expeditions[N];
  assert.equal(rec.trips, 11);
  for (const id of Object.keys(rec.found)) assert.ok(NX.birds.includes(id));
  for (const k of Object.keys(rec.keepsakes)) assert.ok(NX.birds.some(id => EXPEDITION_BIRD_BY_ID[id].keepsake.id === k));
  const nz = JSON.stringify(s.expeditions[N]);
  for (let n = 0; n < 2; n++) { runAt(s, X); runAt(s, A); }
  assert.equal(JSON.stringify(s.expeditions[N]), nz);
  // a clue here gets this place's own diary note
  const g = ready(42);
  const fx = runAt(g, N);
  if (fx.clueGained) assert.equal(fx.clueText, EXPEDITION_BIRD_BY_ID.kakapo.clues[0]);
  assert.deepEqual([g.expeditions[X].clues, g.expeditions[A].clues], [0, 0]);
});

test('the porch rail has a place for every expedition\'s souvenir: left to right, none overlapping, all clear of the feeder', async () => {
  const src = await import('node:fs').then(fs => fs.readFileSync(new URL('../js/screens/porch.js', import.meta.url), 'utf8'));
  const num = re => Function(`return (${src.match(re)[1]})`)();
  const SOUV_X = num(/const SOUV_X = ([^,]+),/), SOUV_W = num(/SOUV_W = ([\d.]+);/), STEP = SOUV_W + 0.01;
  const { PORCH_ANCHORS } = await import('../js/art/scenery.js');
  const xs = EXPEDITIONS.map((_, i) => SOUV_X + i * STEP);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= SOUV_W, 'no overlap');
  // the feeder hangs from the corner post's bracket and is about 0.3 of the box wide; the last souvenir stays left of it
  assert.ok(xs.at(-1) + SOUV_W / 2 < PORCH_ANCHORS.feederHook.x - 0.15, `${xs.at(-1)} vs feeder at ${PORCH_ANCHORS.feederHook.x}`);
});

test('expedition art: every place, bird (found and unfound), keepsake and souvenir has its own drawing, none the "?" tag', async () => {
  const A = await import('../js/art/expedition.js');
  for (const ex of EXPEDITIONS) {
    for (const time of ['day', 'night']) { const s = A.expeditionSceneSVG(ex.id, { time }); assert.ok(s.startsWith('<svg') && !s.includes('data-unknown'), `${ex.id} ${time}`); }
    for (const id of ex.birds) {
      const b = EXPEDITION_BIRD_BY_ID[id];
      for (const found of [true, false]) for (const size of [48, 96]) assert.ok(!A.expeditionBirdSVG(id, { size, found }).includes('data-unknown'), `${id} ${found} ${size}`);
      const norm = v => v.replace(/\bxp[0-9a-z]+/g, 'U');
      assert.equal(norm(A.expeditionBirdSVG(id, { size: 96 })), norm(A.expeditionBirdSVG(id, { size: 96 })), `${id}: the same picture every call`);
      assert.ok(!A.expeditionKeepsakeSVG(b.keepsake.id).includes('data-unknown'), b.keepsake.id);
      if (b.souvenir) assert.ok(!A.souvenirSVG(b.souvenir.id).includes('data-unknown'), b.souvenir.id);
    }
  }
  assert.ok(A.expeditionBirdSVG('nope').includes('data-unknown'));
});
