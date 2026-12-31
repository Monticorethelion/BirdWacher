// Night rules and owls (v13, Monti 2026-12-23: "Owls showing up at night might be a nice addition to the more boring night scenes").
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID } from '../js/data/birds.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
// 15 Oct 2027 (no migrant months in the way of the formula checks), at UTC noon; tz 0 makes UTC the porch's own clock
const NOON = Date.UTC(2027, 9, 15, 12);
const at = h => NOON + (h - 12) * HOUR;
const JULY = Date.UTC(2027, 6, 15, 12);

function home(regionId = 'eastern_backyard', seed = 7, tz = 0, t = NOON) {
  const s = E.createInitialState(t, seed);
  if (tz !== null) E.setTimeZone(s, tz);   // null: an old save, no clock yet
  assert.equal(E.actions.chooseHome(s, { regionId }, t).ok, true);
  s.openingUntil = 0;   // an established porch
  s.coins = 1e6; s.trinkets = 1e5; s.feathers = 500;
  return s;
}
const OWL_OF = { eastern_backyard: 'eastern_screech_owl', pacific_coast: 'western_screech_owl', desert_canyon: 'elf_owl',
  english_hedgerow: 'tawny_owl', rainforest_lodge: 'black_and_white_owl', outback_station: 'australian_boobook' };
const hourOf = t => new Date(t).getUTCHours();
/** Run the porch for `days`, logging every landing as {id, at, why, spot, seedId}. */
function run(s, days, step = 20 * MIN) {
  const log = [];
  const end = s.lastTick + days * DAY;
  for (let t = s.lastTick + step; t <= end; t += step) {
    const before = new Set(s.visitors.map(v => v.id));
    E.advance(s, t);
    for (const v of s.visitors) if (!before.has(v.id)) log.push({ id: v.speciesId, at: v.arrivedAt, why: v.why, spot: v.spot, seedId: v.seedId, pose: E.visitorPose(v, v.arrivedAt + v.stay / 2) });
    if (E.feederInfo(s, t).pct < 0.5) E.actions.refillSeed(s, { seedId: s.porch.feeder.seedId || 'mixed_seed', autoBuy: true }, t);
  }
  return log;
}

test('night birds: one owl per region, night-only, eat no seed, sit on no feeder', () => {
  const owls = BIRDS.filter(b => b.night);
  assert.equal(owls.length, 6);
  for (const [region, id] of Object.entries(OWL_OF)) {
    const b = BIRD_BY_ID[id];
    assert.ok(b && b.night && b.region === region, id);
    assert.deepEqual(b.diet, []);
    assert.ok(b.keepsake && b.keepsake.id, id);
  }
  // the Owl Box is a furniture item the owls that nest in holes like
  assert.ok(BIRD_BY_ID.eastern_screech_owl.likes.includes('owl_box'));
});

test('no clock, no night: a save without the phone\'s time zone keeps the old all-day rules and no owls', () => {
  const s = home('eastern_backyard', 3, null);
  assert.equal(s.tzOffset, null);
  assert.equal(E.porchTime(s), null);
  assert.equal(s.nextNightAt, null);
  const log = run(s, 2);
  assert.ok(log.length > 20);
  assert.ok(!log.some(l => BIRD_BY_ID[l.id].night), 'no owl without a clock');
  const row = E.visitChances(s).find(r => r.speciesId === 'eastern_screech_owl');
  assert.equal(row.reason, 'no_clock');
});

test('porchTime follows the phone\'s local hour: dawn 5-8, day 8-17, dusk 17-20, night 20-5', () => {
  const s = home();
  for (const [h, band] of [[4, 'night'], [5, 'dawn'], [7, 'dawn'], [8, 'day'], [16, 'day'], [17, 'dusk'], [19, 'dusk'], [20, 'night'], [23, 'night']]) assert.equal(E.porchTime(s, at(h)), band, `${h}:00`);
  // New York in winter is UTC-5 (getTimezoneOffset 300): 01:00 UTC is 20:00 there
  E.setTimeZone(s, 300);
  assert.equal(E.porchTime(s, Date.UTC(2027, 9, 16, 1)), 'night');
  assert.equal(E.porchTime(s, Date.UTC(2027, 9, 15, 23)), 'dusk');
  assert.equal(E.setTimeZone(s, 300), false, 'no change, no redraw');
  assert.equal(E.setTimeZone(s, 'later'), true); assert.equal(s.tzOffset, null, 'nonsense is "unknown"');
});

test('day birds mostly roost at night: each one\'s rate is TUNING.night.dayShare of its day rate', () => {
  const s = home();
  E.actions.refillSeed(s, { seedId: 'mixed_seed', autoBuy: true }, NOON);
  const day = E.trafficRate(s, NOON), night = E.trafficRate(s, at(23));
  assert.ok(day > 0 && night > 0);
  // (the porch's crowding curve flattens a busy day, so the total falls a little less than each bird's own rate)
  assert.ok(night < day * 2 * E.TUNING.night.dayShare, `${night} / ${day}`);
  const rate = (t, id) => E.visitChances(s, t).find(r => r.speciesId === id).rate;
  for (const id of ['mourning_dove', 'black_capped_chickadee']) assert.ok(rate(at(23), id) < rate(NOON, id) * 2 * E.TUNING.night.dayShare, id);
  assert.equal(E.trafficRate(s, at(18)), day, 'dusk is still bird time');
});

test('owls come at dusk, night and dawn, sit on the night perches, take no seed, and leave the day to the day birds', () => {
  let owlVisits = 0;
  for (const region of Object.keys(OWL_OF)) {
    const s = home(region, 11, 0, JULY);   // July: the Elf Owl is in from Mexico
    E.actions.refillSeed(s, { seedId: 'mixed_seed', autoBuy: true }, JULY);
    const log = run(s, 4);
    const owls = log.filter(l => BIRD_BY_ID[l.id].night);
    assert.ok(owls.length >= 4, `${region}: ${owls.length} owl visits in 4 nights`);
    owlVisits += owls.length;
    for (const o of owls) {
      assert.equal(o.id, OWL_OF[region]);
      const band = E.porchTime(s, o.at);
      assert.notEqual(band, 'day', `${region}: an owl landed at ${hourOf(o.at)}:00 without an owl box`);
      assert.equal(o.spot, 'night'); assert.equal(o.why, 'night'); assert.equal(o.seedId, null);
    }
    // day birds still come by day, and far fewer by night
    const dayBirds = log.filter(l => !BIRD_BY_ID[l.id].night);
    const perHour = band => dayBirds.filter(l => E.porchTime(s, l.at) === band).length / ({ day: 9, night: 9 }[band] * 4);
    assert.ok(perHour('night') < perHour('day') * 0.5, `${region}: ${perHour('night').toFixed(2)}/h at night vs ${perHour('day').toFixed(2)}/h by day`);
  }
  assert.ok(owlVisits >= 30);
});

test('owl perches: at most two owls at once, never on a feeder seat, and the stays are long', () => {
  const s = home('eastern_backyard', 5);
  run(s, 1, 10 * MIN);
  for (let t = s.lastTick + 10 * MIN, end = s.lastTick + 3 * DAY; t <= end; t += 10 * MIN) {
    E.advance(s, t);
    const owls = s.visitors.filter(v => BIRD_BY_ID[v.speciesId].night);
    assert.ok(owls.length <= E.TUNING.night.perches);
    for (const v of owls) {
      assert.equal(v.spot, 'night');
      assert.ok(v.perch >= 0 && v.perch < E.TUNING.night.perches);
      assert.ok(v.stay >= E.TUNING.night.stayMs[0] - 1 && v.stay <= E.TUNING.night.stayMs[1] + 1, `${v.stay}`);
    }
  }
});

test('the Owl Box: by day a screech-owl may sleep in it (a roost), mostly with its eyes shut', () => {
  // three games of 12 days: a roost comes about every 4 or 5 days, so one game alone can go without (1.32.0)
  const roosts = [];
  let nights = 0;
  for (const seed of [9, 2, 4]) {
    const s = home('eastern_backyard', seed);
    assert.equal(E.actions.buyItem(s, { itemId: 'owl_box' }, NOON).ok, true);
    assert.equal(E.actions.placeItem(s, { itemId: 'owl_box' }, NOON).ok, true);
    const box = s.porch.spots.indexOf('owl_box');
    assert.ok(box >= 0);
    const row = E.visitChances(s, NOON).find(r => r.speciesId === 'eastern_screech_owl');
    assert.equal(row.why, 'roost');
    const log = run(s, 12);
    for (const r of log.filter(l => l.why === 'roost')) { assert.equal(r.id, 'eastern_screech_owl'); assert.equal(r.spot, box); assert.equal(E.porchTime(s, r.at), 'day'); roosts.push(r); }
    nights += log.filter(l => l.why === 'night').length;
  }
  assert.ok(roosts.length >= 5, `${roosts.length} day roosts in 3 games of 12 days`);
  assert.ok(roosts.filter(r => r.pose === 'sleep').length >= roosts.length / 2, 'roosting owls doze');
  // the night visits still happen, on the night perches
  assert.ok(nights > 0);
});

test('the band change redraws arrivals: an owl can come the first evening without anything else happening', () => {
  const s = home('english_hedgerow', 4);
  assert.equal(s.nextNightAt, null, 'midday, no owl box: no owl is due');
  E.advance(s, at(17) + MIN);
  assert.ok(s.nextNightAt > at(17), 'dusk: the tawny owl is on its way');
});

test('owls in the journal: they need no food, keepsakes still come, and the odds know it comes at night', () => {
  const s = home();
  const n = E.birdNeeds(s, 'eastern_screech_owl', at(23));
  assert.deepEqual(n.foods, []);
  assert.equal(n.night, true);
  assert.equal(n.comesNow, true);
  assert.equal(E.birdNeeds(s, 'eastern_screech_owl', NOON).comesNow, false);
  E.advance(s, NOON + 2 * DAY);
  const odds = E.keepsakeOdds(s, 'eastern_screech_owl');
  assert.ok(odds.has || odds.perDay > 0, 'an owl that visits most nights has a keepsake to give');
  assert.equal(E.visitChances(s, NOON).find(r => r.speciesId === 'eastern_screech_owl').reason, 'daytime');
});

test('colour forms: about a third of eastern screech-owls are red, kept in the journal as their own look', () => {
  let red = 0;
  for (let i = 0; i < 4000; i++) if (E.lookOf('eastern_screech_owl', (i * 2654435761) >>> 0, NOON) === 'r') red++;
  const share = red / 4000;
  assert.ok(Math.abs(share - BIRD_BY_ID.eastern_screech_owl.forms.share) < 0.04, `red share ${share}`);
  assert.equal(E.lookOf('tawny_owl', 12345, NOON) === 'r', false, 'only birds with forms');
  const s = home('eastern_backyard', 2);
  run(s, 8);
  const st = E.birdStatus(s, 'eastern_screech_owl');
  assert.ok(st.seenHome);
  assert.ok('r' in st.looks, 'the red form has a slot in the journal');
  // a red one seen stays seen through a save and load
  s.journal.eastern_screech_owl.looks.r = true;
  assert.equal(E.birdStatus(E.migrate(JSON.parse(JSON.stringify(s))), 'eastern_screech_owl').looks.r, true);
});

test('save upgrade v12 -> v13: no clock yet (null), no owl visitors, then the first tick sets the clock', () => {
  const s = home('eastern_backyard', 6, null);
  run(s, 1);
  const old = JSON.parse(JSON.stringify(s));
  old.version = 12; delete old.tzOffset; delete old.nextNightAt;
  const m = E.migrate(old);
  assert.equal(m.version, E.VERSION);
  assert.equal(m.tzOffset, null); assert.equal(m.nextNightAt, null);
  assert.ok(m.homeList.includes('eastern_screech_owl'), 'the region\'s owl joins the home list');
  // a bogus owl visitor in an old save is dropped rather than left on a seat it can't have
  const bad = JSON.parse(JSON.stringify(old));
  bad.visitors.push({ ...(bad.visitors[0] || {}), id: 'v999', speciesId: 'eastern_screech_owl', spot: 0, perch: 0, why: 'food' });
  assert.ok(!E.migrate(bad).visitors.some(v => v.speciesId === 'eastern_screech_owl' && v.spot !== 'night'));
  E.setTimeZone(m, 0);
  assert.equal(m.tzOffset, 0);
});

test('moving house (1.16.0): the new region\'s owl comes along as a local and visits at night; the old owl stays only if seen', () => {
  const s = home('english_hedgerow', 7, 0, JULY);
  run(s, 3);
  const tawnySeen = !!s.journal.tawny_owl?.seenHome;
  const t = Math.ceil(s.lastTick / DAY) * DAY + 22 * HOUR;   // move at 10 PM
  E.advance(s, t);
  const r = E.actions.moveHome(s, { regionId: 'eastern_backyard' }, t);
  assert.equal(r.ok, true);
  assert.ok(s.homeList.includes('eastern_screech_owl'));
  assert.equal(s.homeList.includes('tawny_owl'), tawnySeen);
  assert.ok(s.nextNightAt !== null, 'the night draw is booked for the new porch');
  const log = run(s, 4);
  assert.ok(log.some(x => x.id === 'eastern_screech_owl' && x.spot === 'night'), 'the new owl visits');
  for (const x of log) assert.ok(s.homeList.includes(x.id), x.id);
  for (const x of log) if (BIRD_BY_ID[x.id].night) assert.equal(x.spot, 'night');
});
