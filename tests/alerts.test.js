// Phone alerts (1.32.0, Monti 2026-12-31: "Rare bird sightings would have notifications, maybe your seed running out
// too"). The game plays a copy of itself forward to find what will happen while it is closed (js/alerts.js).
process.env.TZ = 'UTC';   // quiet hours go by the phone's clock: make it UTC, like the porch's (tz 0) below
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { planAlerts, deliverAt, alertPrefs, setAlertPref, quietOf, quietWords, isQuietHour, QUIET, MAX_ALERTS } from '../js/alerts.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T0 = Date.UTC(2027, 10, 9, 9);   // a November morning, 9 AM: wanderers about
const ON = { rare: true, seed: true };

function home(seed = 3, { trips = 0, regionId = 'eastern_backyard', t = T0 } = {}) {
  const s = E.createInitialState(t - DAY, seed);
  E.setTimeZone(s, 0);
  assert.equal(E.actions.chooseHome(s, { regionId }, t - DAY).ok, true);
  s.coins = 1e5;
  E.advance(s, t);
  E.actions.refillSeed(s, {}, t);
  s.stats.trips = trips;   // chases open now: the first report comes 6 hours on
  return s;
}
/** What really happens if the game is left alone: the same copy, run in steps under the recap line. */
function play(s, to) {
  const evs = [];
  for (let t = s.lastTick; t < to;) { t = Math.min(to, t + 5 * MIN); evs.push(...E.advance(s, t)); }
  return evs;
}

test('quiet hours: 10 PM to 8 AM waits till 8; daytime is untouched', () => {
  const day = Date.UTC(2027, 10, 9);
  assert.equal(deliverAt(day + 14 * HOUR), day + 14 * HOUR);
  assert.equal(deliverAt(day + 8 * HOUR), day + 8 * HOUR);
  assert.equal(deliverAt(day + 21 * HOUR + 59 * MIN), day + 21 * HOUR + 59 * MIN);
  assert.equal(deliverAt(day + 22 * HOUR), day + DAY + QUIET.to * HOUR, '10 PM: tomorrow morning');
  assert.equal(deliverAt(day + 3 * HOUR), day + QUIET.to * HOUR, '3 AM: this morning');
});

test('quiet hours the player sets (Monti 2026-12-31: "Night shifters might want different hours")', () => {
  const day = Date.UTC(2027, 10, 9);
  // a night shifter sleeping 9 AM to 5 PM: inside one day
  const sleep = { from: 9, to: 17 };
  assert.equal(deliverAt(day + 3 * HOUR, sleep), day + 3 * HOUR, '3 AM is their daytime');
  assert.equal(deliverAt(day + 23 * HOUR, sleep), day + 23 * HOUR);
  assert.equal(deliverAt(day + 9 * HOUR, sleep), day + 17 * HOUR, '9 AM waits till 5 PM the same day');
  assert.equal(deliverAt(day + 16 * HOUR + 59 * MIN, sleep), day + 17 * HOUR);
  assert.equal(deliverAt(day + 17 * HOUR, sleep), day + 17 * HOUR);
  // crossing midnight the other way round, and none at all
  assert.equal(deliverAt(day + 23 * HOUR + 30 * MIN, { from: 23, to: 6 }), day + DAY + 6 * HOUR);
  assert.equal(deliverAt(day + 1 * HOUR, { from: 23, to: 6 }), day + 6 * HOUR);
  assert.equal(deliverAt(day + 3 * HOUR, null), day + 3 * HOUR, 'off: right away');
  assert.equal(isQuietHour(5, { from: 5, to: 5 }), false, 'same start and end: nothing held back');
  // from the prefs
  assert.deepEqual(quietOf({ quiet: true, quietFrom: 9, quietTo: 17 }), sleep);
  assert.equal(quietOf({ quiet: false, quietFrom: 9, quietTo: 17 }), null);
  assert.equal(quietOf({ quiet: true, quietFrom: 4, quietTo: 4 }), null);
  assert.deepEqual(quietOf({}), QUIET, 'default 10 PM to 8 AM');
  assert.equal(quietWords({ quietFrom: 0, quietTo: 12 }), 'Quiet from midnight to noon');
  assert.equal(quietWords({ quiet: false }), 'No quiet hours');
  // remembered on the phone; junk hours are ignored
  const box = new Map(), storage = { getItem: k => (box.has(k) ? box.get(k) : null), setItem: (k, v) => box.set(k, String(v)) };
  setAlertPref('quietFrom', '9', storage);   // a <select> hands back a string
  setAlertPref('quietTo', 17, storage);
  setAlertPref('quietTo', 24, storage);
  setAlertPref('quietFrom', 'noon', storage);
  let p = alertPrefs(storage);
  assert.equal(p.quietFrom, 9); assert.equal(p.quietTo, 17); assert.equal(p.quiet, true);
  setAlertPref('quiet', false, storage);
  assert.equal(alertPrefs(storage).quiet, false);
  storage.setItem('porchlight.alerts', JSON.stringify({ quietFrom: 3.5, quietTo: -1 }));
  p = alertPrefs(storage);
  assert.equal(p.quietFrom, 22); assert.equal(p.quietTo, 8);
});

test('the plan keeps to the player\'s quiet hours, or to none', () => {
  const s = home(3, { t: Date.UTC(2027, 10, 9, 21, 30) });
  Object.assign(s.porch.feeder, { base: 6, amount: 6, baseAt: s.lastTick });   // a few hours of seed left at bedtime
  const real = play(structuredClone(s), s.lastTick + DAY).find(e => e.type === 'seedEmpty');
  assert.ok(real, 'the feeder runs empty');
  const t = real.at;
  const h = new Date(t).getHours();
  const at = prefs => planAlerts(s, s.lastTick, { seed: true, ...prefs }).find(a => a.kinds.includes('seed'))?.at;
  assert.equal(at({ quiet: false }), t, 'off: the moment it happens');
  const q = { quiet: true, quietFrom: (h + 22) % 24, quietTo: (h + 3) % 24 };
  assert.equal(new Date(at(q)).getHours(), q.quietTo, 'held till the player\'s quiet hours end');
  assert.equal(at({ quiet: true, quietFrom: (h + 4) % 24, quietTo: (h + 8) % 24 }), t, 'outside them: right away');
});

test('an empty feeder: one alert, when it really runs out (or at 8 AM if that is at night)', () => {
  const s = home();
  const before = JSON.stringify(s);
  const plan = planAlerts(s, s.lastTick, ON);
  assert.equal(JSON.stringify(s), before, 'planning never changes the game');
  const seed = plan.filter(a => a.kinds.includes('seed'));
  assert.equal(seed.length, 1, 'one alert, not one per hour of empty feeder');
  const real = play(s, s.lastTick + 2 * DAY).find(e => e.type === 'seedEmpty');
  assert.ok(real, 'the feeder does run out');
  assert.equal(seed[0].at, deliverAt(real.at), 'the plan knew exactly when');
  assert.equal(seed[0].channel, seed[0].kinds.includes('rare') ? 'rare' : 'seed');
  assert.ok(/empty/i.test(seed[0].title + seed[0].body));
});

test('rare bird news: reports, and one turning up at your own porch, come as alerts; switched off, they do not', () => {
  const s = home(3, { trips: 5 });
  const plan = planAlerts(s, s.lastTick, ON);
  const real = play(JSON.parse(JSON.stringify(s)), s.lastTick + E.TUNING.chase.firstReportMs + HOUR).find(e => e.type === 'chaseReported');
  assert.ok(real, 'the first report comes about 6 hours after chases open');
  const a = plan.find(x => x.kinds.includes('rare'));
  assert.ok(a, 'and the plan has it');
  assert.equal(a.at, deliverAt(real.at));
  assert.ok(/rare bird/i.test(a.title), a.title);
  assert.ok(planAlerts(s, s.lastTick, { rare: false, seed: true }).every(x => !x.kinds.includes('rare')));
  assert.ok(planAlerts(s, s.lastTick, { rare: true, seed: false }).every(x => !x.kinds.includes('seed')));
  assert.deepEqual(planAlerts(s, s.lastTick, { rare: false, seed: false, stream: false }), []);
  // a wanderer reported near home that will drop in: the plan says when it lands
  const r = { id: 'rT', chaseId: 'towa_eastern', postedAt: s.lastTick, expiresAt: s.lastTick + 3 * DAY, home: true, showAt: s.lastTick + 3 * HOUR, foundAt: null };
  s.chases.reports = [r];
  const p2 = planAlerts(s, s.lastTick, { rare: true, seed: false });
  const drop = p2.find(x => /at your porch/.test(x.title));
  assert.ok(drop, JSON.stringify(p2.map(x => x.title)));
  assert.ok(drop.at >= r.showAt && drop.at < r.showAt + HOUR);
});

test('the plan: in time order, at most 12, never in the quiet hours, nothing already past, nothing before a home', () => {
  const s = home(5, { trips: 5 });
  s.chases.observatory = 6;   // lots of news
  const plan = planAlerts(s, s.lastTick, ON);
  assert.ok(plan.length >= 1 && plan.length <= MAX_ALERTS);
  for (let i = 0; i < plan.length; i++) {
    const h = new Date(plan[i].at).getHours();
    assert.ok(h >= QUIET.to && h < QUIET.from, `alert at ${h}:00`);
    assert.ok(plan[i].at > s.lastTick);
    if (i) assert.ok(plan[i].at >= plan[i - 1].at);
    assert.ok(plan[i].title && plan[i].body && ['rare', 'seed'].includes(plan[i].channel));
  }
  assert.deepEqual(planAlerts(E.createInitialState(T0, 1), T0, ON), []);
});

test('two alerts due at once (the 8 AM pile-up) come as one', () => {
  const s = home(3, { trips: 5, t: Date.UTC(2027, 10, 9, 21, 30) });
  s.chases.nextReportAt = Date.UTC(2027, 10, 10, 2);   // news in the night, and the feeder empties overnight too
  Object.assign(s.porch.feeder, { base: 6, amount: 6, baseAt: s.lastTick });   // a few hours of seed left at bedtime
  const plan = planAlerts(s, s.lastTick, ON);
  const morning = plan.filter(a => a.at === Date.UTC(2027, 10, 10, 8));
  assert.equal(morning.length, 1, JSON.stringify(plan.map(a => [new Date(a.at).toISOString(), a.kinds])));
  assert.deepEqual(morning[0].kinds.sort(), ['rare', 'seed']);
  assert.equal(morning[0].channel, 'rare');
  assert.equal(morning[0].title, 'News from the porch');
  assert.ok(/ and /.test(morning[0].body) && morning[0].body.length < 140, `one short line for both: ${morning[0].body}`);
});

test('switches live on the phone (not in the save): on by default, remembered when changed', () => {
  const box = new Map(), storage = { getItem: k => (box.has(k) ? box.get(k) : null), setItem: (k, v) => box.set(k, String(v)) };
  assert.deepEqual(alertPrefs(storage), { rare: true, seed: true, stream: true, asked: false, quiet: true, quietFrom: 22, quietTo: 8 });
  setAlertPref('seed', false, storage);
  setAlertPref('nonsense', true, storage);
  assert.deepEqual(alertPrefs(storage), { rare: true, seed: false, stream: true, asked: false, quiet: true, quietFrom: 22, quietTo: 8 });
  storage.setItem('porchlight.alerts', '{broken');
  assert.deepEqual(alertPrefs(storage), { rare: true, seed: true, stream: true, asked: false, quiet: true, quietFrom: 22, quietTo: 8 });
});

test('a livestream that wraps up while the game is closed: one alert, when it really ends; its own switch', () => {
  const s = home(4);
  let t = s.lastTick; while (!s.stats.visits) { t += 1000; E.advance(s, t); }
  assert.equal(E.actions.startChannel(s, {}, t).ok, true);
  assert.equal(E.actions.goLive(s, {}, t).ok, true, 'a starter tray of free seed on the stage');
  const plan = planAlerts(s, s.lastTick, { rare: true, seed: false, stream: true });
  const a = plan.filter(x => x.kinds.includes('stream'));
  assert.equal(a.length, 1);
  const real = play(JSON.parse(JSON.stringify(s)), s.lastTick + DAY).find(e => e.type === 'streamEnded');
  assert.ok(real && real.recap.reason !== 'stopped');
  assert.equal(a[0].at, deliverAt(real.at));
  assert.equal(a[0].title, 'Stream over');
  assert.ok(/guest/.test(a[0].body) && /studio/.test(a[0].body), a[0].body);
  assert.ok(planAlerts(s, s.lastTick, { rare: true, seed: true, stream: false }).every(x => !x.kinds.includes('stream')));
  // stopped by the player: they were there, no alert
  const st = JSON.parse(JSON.stringify(s));
  E.actions.endStream(st, {}, st.lastTick + MIN);
  assert.ok(planAlerts(st, st.lastTick, { rare: false, seed: false, stream: true }).every(x => !x.kinds.includes('stream')));
});
