// The daily visit and feeders that hold half (1.32.0, save v16; Monti 2026-12-31: "The goal is to reward daily play",
// and "Rather than cap the AFK time, maybe we reduce how much time a full feeder gives").
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { ITEM_BY_ID } from '../js/data/items.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T0 = Date.UTC(2027, 2, 10, 15);   // a March afternoon, UTC
const T = E.TUNING;

function home(tz = 0, t = T0) {
  const s = E.createInitialState(t - DAY, 5);
  E.setTimeZone(s, tz);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, t - DAY).ok, true);
  E.advance(s, t);
  return s;
}

test('the week: coins, a feather on days 3 and 5, five on day 7; seven feathers a week', () => {
  const r = T.daily.rewards;
  assert.equal(r.length, 7);
  assert.deepEqual(r.map(x => x.feathers || 0), [0, 0, 1, 0, 1, 0, 5]);
  assert.ok(r[0].coins > 0 && r[0].coins <= 50 && !r[0].feathers, 'day 1: a few coins (Monti: "rather than anything crazy")');
  for (const d of [1, 3, 5]) assert.ok(r[d].coins >= 100 && r[d].coins <= 200 && !r[d].feathers && r[d].coins > r[0].coins, `day ${d + 1} pays more coins`);
  assert.equal(r.reduce((n, x) => n + (x.feathers || 0), 0), 7, 'one feather a day on average');
});

test('checking in: once a day, day after day up to 7, then a new week; the reward lands in the purse', () => {
  const s = home();
  const c0 = s.coins, f0 = s.feathers;
  const days = [];
  for (let k = 0; k < 9; k++) {
    const t = T0 + k * DAY;
    const res = E.actions.checkIn(s, {}, t);
    assert.equal(res.ok, true, `day ${k}`);
    days.push(res.day);
    assert.equal(E.actions.checkIn(s, {}, t + 2 * HOUR).error, 'already', 'once a day');
    assert.ok(res.events.some(e => e.type === 'dailyReward' && e.day === res.day));
    E.actions.collectGifts(s, {}, t);
  }
  assert.deepEqual(days, [1, 2, 3, 4, 5, 6, 7, 1, 2]);
  assert.equal(s.stats.feathersEarned - 0 >= 7, true);
  const coins = T.daily.rewards.reduce((n, x) => n + (x.coins || 0), 0) + T.daily.rewards[0].coins + T.daily.rewards[1].coins;
  assert.ok(s.feathers - f0 >= 7, 'the week\'s 7 feathers');
  assert.ok(s.coins - c0 >= coins, 'and its coins (with the porch\'s gifts on top)');
});

test('a skipped day starts the week over; dailyInfo says where you are and what tomorrow brings', () => {
  const s = home();
  assert.equal(E.actions.checkIn(s, {}, T0).day, 1);
  assert.equal(E.actions.checkIn(s, {}, T0 + DAY).day, 2);
  let info = E.dailyInfo(s, T0 + DAY + HOUR);
  assert.deepEqual([info.paid, info.day, info.next.day, info.next.reward.feathers], [true, 2, 3, 1]);
  info = E.dailyInfo(s, T0 + 2 * DAY);
  assert.deepEqual([info.paid, info.day], [false, 3], 'tomorrow is day 3 if you come');
  info = E.dailyInfo(s, T0 + 3 * DAY);
  assert.deepEqual([info.paid, info.day, info.restarted], [false, 1, true], 'a day missed: back to day 1');
  const res = E.actions.checkIn(s, {}, T0 + 3 * DAY);
  assert.deepEqual([res.day, res.restarted], [1, true]);
});

test('days go by the phone\'s calendar: just before and just after local midnight are two days', () => {
  const tz = 300;   // New York in winter: UTC-5
  const s = home(tz);
  const midnight = Date.UTC(2027, 2, 11, 5);   // 0:00 on March 11 in New York
  assert.equal(E.actions.checkIn(s, {}, midnight - 10 * MIN).day, 1);
  assert.equal(E.actions.checkIn(s, {}, midnight + 10 * MIN).day, 2, 'twenty minutes later, but a new day on the phone');
  assert.equal(E.actions.checkIn(s, {}, midnight + 20 * HOUR).error, 'already');
});

test('not before a home, not while a new porch settles in; a clock turned back pays nothing twice', () => {
  const s0 = E.createInitialState(T0, 1);
  assert.equal(E.actions.checkIn(s0, {}, T0).error, 'no_home');
  const s = E.createInitialState(T0, 1);
  E.actions.chooseHome(s, { regionId: 'english_hedgerow' }, T0);
  assert.equal(E.actions.checkIn(s, {}, T0 + 5 * MIN).error, 'too_soon');
  assert.ok(E.dailyInfo(s, T0 + 5 * MIN).opensAt > T0);
  assert.equal(E.actions.checkIn(s, {}, s.openingUntil).ok, true);
  assert.equal(E.dailyInfo(s, s.openingUntil).opensAt, null);
  s.daily.lastDay += 3;   // the phone's clock was ahead and has been put right
  assert.equal(E.actions.checkIn(s, {}, s.lastTick + HOUR).error, 'already');
});

test('saves: v16 keeps the week; older saves start with none; junk is repaired', () => {
  const s = home();
  E.actions.checkIn(s, {}, T0); E.actions.checkIn(s, {}, T0 + DAY);
  const back = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.daily, s.daily);
  assert.equal(E.actions.checkIn(back, {}, T0 + 2 * DAY).day, 3, 'the week carries on after a reload');
  const old = JSON.parse(JSON.stringify(s)); delete old.daily; old.version = 15;
  assert.deepEqual(E.migrate(old).daily, { lastDay: null, day: 0 });
  for (const junk of [{ lastDay: 'x', day: 2 }, { lastDay: 20000, day: 9 }, { lastDay: 1.5, day: 1 }, 'no', null]) {
    const j = JSON.parse(JSON.stringify(s)); j.daily = junk;
    assert.deepEqual(E.migrate(j).daily, { lastDay: null, day: 0 });
  }
  assert.equal(E.VERSION, 16);
});

test('feeders hold half what they did; paid seed that no longer fits goes back to the pantry on update', () => {
  assert.deepEqual(['tray_feeder', 'tube_feeder', 'suet_cage', 'fruit_spike', 'nectar_feeder', 'hopper_feeder'].map(id => ITEM_BY_ID[id].capacity), [90, 120, 120, 110, 120, 180]);
  const s = home();
  s.owned.hopper_feeder = 1;
  const old = JSON.parse(JSON.stringify(s));
  old.version = 15;
  old.porch.feeder = { itemId: 'hopper_feeder', seedId: 'sunflower', amount: 300, base: 300, baseAt: s.lastTick, flurryUntil: 0 };
  old.pantry = { sunflower: 40 };
  const m = E.migrate(old);
  assert.equal(m.porch.feeder.amount, 180);
  assert.equal(m.pantry.sunflower, 40 + 120, 'nobody loses seed they paid for');
  // free seed above the new size is simply not kept
  old.porch.feeder = { itemId: 'hopper_feeder', seedId: 'mixed_seed', amount: 300, base: 300, baseAt: s.lastTick, flurryUntil: 0 };
  old.pantry = {};
  const f = E.migrate(old);
  assert.deepEqual([f.porch.feeder.amount, f.pantry.mixed_seed], [180, undefined]);
  // a second load changes nothing more
  const again = E.migrate(JSON.parse(JSON.stringify(m)));
  assert.deepEqual([again.porch.feeder.amount, again.pantry.sunflower], [180, 160]);
});

test('a tray of free seed filled at 8 AM lasts into the evening, not a whole day (it lasted about 24 hours before 1.32.0)', () => {
  const ms = [];
  for (const seed of [1, 2, 3]) {
    const s = E.createInitialState(T0, seed);
    E.setTimeZone(s, 0);
    E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
    let t = Date.UTC(2027, 2, 12, 8); E.advance(s, t);   // day 2, 8 AM on the porch's clock
    E.actions.refillSeed(s, {}, t);
    let emptyAt = null;
    for (let k = 1; k <= 30 * 6 && emptyAt === null; k++) { const ev = E.advance(s, t + k * 9 * MIN).find(e => e.type === 'seedEmpty'); if (ev) emptyAt = ev.at; }
    assert.ok(emptyAt, `seed ${seed}: the tray ran out within 27 hours`);
    ms.push(emptyAt - t);
  }
  const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
  assert.ok(avg >= 7 * HOUR && avg <= 13 * HOUR, `a tray lasts ${(avg / HOUR).toFixed(1)} hours`);
});
