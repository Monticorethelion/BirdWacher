// v15: rare bird chases and the Bird Observatory. After the 5th trip, "Rare bird news" reports a bird you know from
// home turning up somewhere it doesn't belong (a real kind of wanderer). Chasing it is a short stay there; finding it
// pays golden feathers, and a good photo gets the record accepted. The observatory turns feathers and coins into more,
// longer-lasting news (Monti, 2026-12-26: "include the observatory with feather upgrades").
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { CHASES, CHASE_BY_ID, OBSERVATORY_LEVELS } from '../js/data/chases.js';
import { BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
const REGION_BY_ID = Object.fromEntries(REGIONS.map(r => [r.id, r]));

const T0 = Date.UTC(2027, 10, 9, 14);   // a November afternoon: the busy time for wanderers
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T = E.TUNING, C = T.chase;

const entry = () => ({ seenHome: false, seenAway: false, visits: 0, awayVisits: 0, firstSeenAt: null, firstSeenAwayAt: null, lastSeenAt: null, keepsakeAt: null,
  photos: [], photoCount: 0, bestQuality: 0, looks: { m: false, f: false } });
/** A player at home in the Eastern Backyard with every local seen, `trips` trips made and plenty saved. */
function start(seed = 1, { trips = 5, regionId = 'eastern_backyard' } = {}) {
  const s = E.createInitialState(T0 - DAY, seed);
  E.setTimeZone(s, 0);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0 - DAY).ok, true);
  s.coins = 1e5; s.trinkets = 1e4; s.feathers = 500;
  for (const id of Object.keys(BIRD_BY_ID)) if (BIRD_BY_ID[id].region === regionId) s.journal[id] = { ...entry(), ...(s.journal[id] || {}), seenHome: true, firstSeenAt: T0 - DAY };
  s.stats.trips = trips;
  E.advance(s, T0);
  E.actions.refillSeed(s, {}, T0);
  return s;
}
/** Steps under the 10-minute recap line, so the events come back. */
function run(s, to, step = 5 * MIN) {
  const evs = [];
  for (let t = s.lastTick; t < to;) { t = Math.min(to, t + step); evs.push(...E.advance(s, t)); }
  return evs;
}
/** Makes a report for `chaseId` straight away (the clock would post one within a few days). */
function report(s, chaseId) {
  const r = { id: `rTest${chaseId}`, chaseId, postedAt: s.lastTick, expiresAt: s.lastTick + 3 * DAY };
  s.chases.reports.push(r);
  return r;
}

test('data: 22 real wanderers of birds we already have, each far from its own home, in a view of its place', () => {
  assert.equal(CHASES.length, 22);
  const ids = new Set();
  for (const c of CHASES) {
    assert.ok(!ids.has(c.id), c.id); ids.add(c.id);
    const b = BIRD_BY_ID[c.speciesId];
    assert.ok(b, c.id);
    assert.ok(REGION_BY_ID[c.regionId], c.id);
    assert.notEqual(b.region, c.regionId, `${c.id}: a wanderer comes from somewhere else`);
    assert.ok(c.months.length && c.months.every(m => Number.isInteger(m) && m >= 0 && m < 12), c.id);
    assert.ok(c.feathers >= 3 && c.feathers <= 6, c.id);
    assert.ok(c.where && c.why, c.id);
    assert.equal(CHASE_BY_ID[c.id], c);
  }
  assert.equal(CHASE_BY_ID.dark_eyed_junco, undefined);
  assert.equal(CHASE_BY_ID.deju_hedgerow.form, 's', 'the junco that reaches Britain is the grey Slate-colored kind');
  assert.equal(OBSERVATORY_LEVELS.length, C.observatory.feathers.length);
  assert.equal(C.observatory.coins.length, C.observatory.feathers.length);
});

test('unlock: no news before the 5th trip; the first report comes about 6 hours after it', () => {
  const s = start(1, { trips: 4 });
  run(s, T0 + 3 * DAY, 9 * MIN);
  assert.deepEqual([s.chases.reports.length, s.chases.nextReportAt], [0, null]);
  const st = E.chaseStatus(s);
  assert.deepEqual([st.unlocked, st.tripsNeeded], [false, 1]);
  assert.equal(E.actions.sponsorObservatory(s, {}, s.lastTick).error, 'chases_locked');
  s.stats.trips = 5;
  const t1 = s.lastTick;
  E.advance(s, t1 + MIN);
  assert.equal(s.chases.nextReportAt, t1 + C.firstReportMs, 'the clock starts when the game sees the 5th trip');
  const evs = run(s, t1 + C.firstReportMs + MIN);
  const ev = evs.find(e => e.type === 'chaseReported');
  assert.ok(ev, 'the first report is posted');
  assert.equal(s.chases.reports.length, 1);
  const r = s.chases.reports[0], def = CHASE_BY_ID[r.chaseId];
  assert.notEqual(def.regionId, 'eastern_backyard');
  assert.ok(r.expiresAt - r.postedAt >= C.reportMs[0] && r.expiresAt - r.postedAt <= C.reportMs[1]);
  assert.ok(s.chases.nextReportAt - r.postedAt >= C.reportGapMs[0] && s.chases.nextReportAt - r.postedAt <= C.reportGapMs[1]);
});

test('reports: any bird in the wrong place, in its months, home included, one per species, at most 2 open; then they lapse', () => {
  const s = start(2);
  const pool = E.chaseCandidates(s, s.lastTick);
  assert.ok(pool.length >= 3, 'an Eastern player in November has wanderers to hear about');
  assert.ok(pool.some(d => d.regionId === 'eastern_backyard'), 'news near home too (Monti 2026-12-27)');
  for (const d of pool) {
    assert.ok(d.months.includes(E.monthOf(s.lastTick)));
  }
  const fresh = start(2); for (const id of Object.keys(fresh.journal)) fresh.journal[id].seenHome = false;
  assert.deepEqual(E.chaseCandidates(fresh, fresh.lastTick), pool, 'any bird in the wrong place is news, met or not (Monti 2026-12-27)');
  const outback = start(2, { regionId: 'outback_station' });
  outback.chases.reports = []; const quiet = start(2); quiet.chases.reports = [];   // reports already open are left out of the pool
  assert.deepEqual(E.chaseCandidates(outback, outback.lastTick), E.chaseCandidates(quiet, quiet.lastTick), 'an Outback home hears of every wanderer in season');
  // a month with nothing for this player is quiet
  const june = start(2); june.lastTick = Date.UTC(2027, 5, 15);
  assert.ok(E.chaseCandidates(june, june.lastTick).length < pool.length);
  // many weeks of news: never two reports of one species, never more than 2 open, each lapses on time
  const t0 = s.lastTick, seen = new Set(), gone = [];
  let most = 0;
  for (let t = t0; t < t0 + 60 * DAY;) {
    t += 9 * MIN;
    for (const e of E.advance(s, t)) { if (e.type === 'chaseReported') seen.add(e.chaseId); if (e.type === 'chaseGone') gone.push(e); }
    const sp = s.chases.reports.map(r => CHASE_BY_ID[r.chaseId].speciesId);
    assert.equal(new Set(sp).size, sp.length, 'one open report per species');
    assert.ok(s.chases.reports.every(r => r.expiresAt > s.lastTick), 'lapsed reports are gone');
    most = Math.max(most, s.chases.reports.length);
  }
  assert.ok(most <= C.maxOpen);
  assert.ok(seen.size >= 3, `several different wanderers in two months (${seen.size})`);
  assert.ok(gone.length >= 3, 'unchased reports lapse');
});

test('price and chance: a day beats 3 hours, a tip-off helps, stale news is a longer shot; errors', () => {
  const s = start(3);
  const r = report(s, 'baor_hedgerow');
  const dist = E.tripDistance(s, 'english_hedgerow');
  for (const id of ['3h', '1d']) {
    const notice = Math.round((C.notice.base + C.notice.perDist * dist) / 5) * 5;
    assert.equal(E.chasePrice(s, r, id).coins, E.stayPrice(s, 'english_hedgerow', id).coins + notice, id);
    assert.equal(E.chasePrice(s, r, id, true).coins, E.chasePrice(s, r, id).coins + C.tip.coins, id);
  }
  assert.equal(E.chasePrice(s, r, '2d'), null, 'chases are short stays');
  const c3 = E.chaseChance(s, r, '3h', false, r.postedAt), c1 = E.chaseChance(s, r, '1d', false, r.postedAt);
  assert.deepEqual([c3, c1], [C.chance['3h'], C.chance['1d']]);
  assert.ok(Math.abs(E.chaseChance(s, r, '3h', true, r.postedAt) - (C.chance['3h'] + C.tip.chance)) < 1e-9);
  assert.equal(E.chaseChance(s, r, '1d', true, r.postedAt), C.chanceMax, 'capped: never quite sure');
  assert.ok(E.chaseChance(s, r, '1d', false, r.expiresAt - 1) < c1 * (1 - C.stale) + 1e-6, 'news on its last day is a longer shot');
  const row = E.chaseStatus(s).reports.find(x => x.id === r.id);
  assert.deepEqual([row.available, row.reason, row.firstFind, row.feathers], [true, null, true, CHASE_BY_ID.baor_hedgerow.feathers * C.firstMult]);
  // errors
  assert.equal(E.actions.startChase(s, { reportId: 'nope', lengthId: '1d' }, s.lastTick).error, 'unknown_report');
  assert.equal(E.actions.startChase(s, { reportId: r.id, lengthId: '7d' }, s.lastTick).error, 'unknown_length');
  const poor = start(3); poor.coins = 10; const rp = report(poor, 'baor_hedgerow');
  assert.equal(E.actions.startChase(poor, { reportId: rp.id, lengthId: '3h' }, poor.lastTick).error, 'cannot_afford');
  assert.equal(E.chaseStatus(poor).reports[0].reason, 'cannot_afford');
  const late = start(3); const rl = report(late, 'baor_hedgerow');
  assert.equal(E.actions.startChase(late, { reportId: rl.id, lengthId: '3h' }, rl.expiresAt).error, 'unknown_report', 'too late: it moved on');
  const busy = start(3); const rb = report(busy, 'baor_hedgerow');
  assert.ok(E.actions.startTrip(busy, { regionId: 'desert_canyon', lengthId: '3h' }, busy.lastTick).ok);
  assert.equal(E.actions.startChase(busy, { reportId: rb.id, lengthId: '3h' }, busy.lastTick).error, 'trip_in_progress');
  assert.equal(E.chaseStatus(busy).reports[0].reason, 'trip_in_progress');
});

test('a chase: the fare is paid, the porch moves there, the wanderer shows, pays feathers, comes and goes, and the stay ends found', () => {
  const s = start(4);
  s.chases.dips.baor_hedgerow = C.sureAfterDips;   // sure, so the test does not hang on luck
  const r = report(s, 'baor_hedgerow');
  const c0 = s.coins, f0 = s.feathers, trips0 = s.stats.trips, price = E.chasePrice(s, r, '1d').coins;
  const res = E.actions.startChase(s, { reportId: r.id, lengthId: '1d' }, s.lastTick);
  assert.equal(res.ok, true);
  assert.deepEqual([res.sure, res.chance, s.coins], [true, 1, c0 - price]);
  assert.ok(!s.chases.reports.some(x => x.id === r.id), 'the report is used up');
  assert.deepEqual([s.trip.kind, s.trip.regionId, s.trip.viewId || s.trip.regionId, s.trip.chase.chaseId], ['stay', 'english_hedgerow', CHASE_BY_ID.baor_hedgerow.viewId, 'baor_hedgerow']);
  // within the first half of the day's showing window, or, when that fell at night, pushed to just after first light
  assert.ok(s.trip.chase.showAt > s.lastTick && (s.trip.chase.showAt <= s.lastTick + C.showCapMs * C.showMs[1] + 1 || E.porchTime(s, s.trip.chase.showAt - C.dawnMs) === 'dawn'));
  const evs = run(s, s.trip.endsAt + MIN);
  const found = evs.filter(e => e.type === 'wandererFound');
  assert.equal(found.length, 1, 'found once per chase');
  assert.deepEqual([found[0].first, found[0].reward.feathers], [true, CHASE_BY_ID.baor_hedgerow.feathers * C.firstMult]);
  const arrivals = evs.filter(e => e.type === 'wandererArrived');
  assert.ok(arrivals.length >= 3, `it comes back through the day (${arrivals.length})`);
  assert.deepEqual(arrivals.map(a => a.again), arrivals.map((_, i) => i > 0));
  const over = evs.find(e => e.type === 'chaseOver');
  assert.deepEqual([over.found, over.first, over.dips], [true, true, 0]);
  assert.equal(s.trip, null);
  assert.equal(s.stats.trips, trips0 + 1, 'a chase counts as a trip');
  assert.equal(s.chases.dips.baor_hedgerow, undefined, 'a find clears the dips');
  assert.equal(s.chases.far.baor_hedgerow.finds, 1);
  assert.ok(s.feathers >= f0 + CHASE_BY_ID.baor_hedgerow.feathers * C.firstMult);
  assert.equal(s.tripLog[s.tripLog.length - 1].chaseId, 'baor_hedgerow');
  assert.equal(s.tripLog[s.tripLog.length - 1].chaseFound, true);
  assert.deepEqual(E.farFromHome(s, 'baltimore_oriole').map(x => x.chaseId), ['baor_hedgerow']);
  // a second find of the same bird+place pays the repeat rate, and the news weighs it half
  const r2 = report(s, 'baor_hedgerow'), row = E.chaseStatus(s).reports.find(x => x.id === r2.id);
  assert.equal(row.firstFind, false);
  for (const l of row.lengths) assert.equal(l.feathers, Math.max(C.repeatMin, Math.round(l.price.coins / C.repeatPerCoins)), 'a repeat pays by the fare');
  assert.ok(row.lengths.every(l => l.feathers >= 4), 'a repeat is worth a few feathers');
});

test('the wanderer never wears a rare plumage, keeps its own form, and the junco in Britain is the grey kind', () => {
  const s = start(5, { regionId: 'pacific_coast' });
  s.chases.dips.deju_hedgerow = C.sureAfterDips;
  const r = report(s, 'deju_hedgerow');
  assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '1d' }, s.lastTick).ok);
  let v = null;
  for (let t = s.lastTick; !v && t < s.trip.endsAt;) { t += 2 * MIN; E.advance(s, t); v = s.visitors.find(x => x.wanderer); }
  assert.ok(v, 'it showed');
  assert.deepEqual([v.wanderer, v.form, E.visitorLook(v), v.morph], ['deju_hedgerow', 's', 's', undefined]);
  // a reload keeps it a wanderer with its form
  const m = E.migrate(JSON.parse(JSON.stringify(s)));
  const mv = m.visitors.find(x => x.id === v.id);
  assert.deepEqual([mv.wanderer, mv.form], ['deju_hedgerow', 's']);
  assert.deepEqual(m, JSON.parse(JSON.stringify(s)), 'migrate leaves a current chase save untouched');
});

test('record accepted: a photo of 3 stars or more pays 2 feathers once; the best photo is kept', () => {
  let accepted = 0, tried = 0;
  for (let seed = 1; seed <= 6 && accepted < 2; seed++) {
    const s = start(10 + seed);
    s.chases.dips.wtsp_hedgerow = C.sureAfterDips;
    const r = report(s, 'wtsp_hedgerow');
    assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '1d' }, s.lastTick).ok);
    let v = null;
    for (let t = s.lastTick; !v && t < s.trip.endsAt;) { t += 2 * MIN; E.advance(s, t); v = s.visitors.find(x => x.wanderer); }
    assert.ok(v);
    let paid = 0, best = 0;
    for (let i = 0; i < 40; i++) {
      v.photos = 0; v.leaveAt = s.lastTick + HOUR;   // keep it at the feeder for the test
      const f0 = s.feathers;
      const res = E.actions.takePhoto(s, { visitorId: v.id }, s.lastTick + i * 1000);
      tried++;
      best = Math.max(best, res.quality);
      assert.equal(res.photo.far, 'wtsp_hedgerow');
      if (res.record) { paid++; assert.equal(s.feathers - f0, C.recordFeathers); assert.ok(res.quality >= C.recordQuality); }
      else if (res.quality >= C.recordQuality) assert.equal(paid, 1, 'only once');
    }
    const f = s.chases.far.wtsp_hedgerow;
    assert.equal(f.photo.quality, best, 'the best photo is kept on its entry');
    assert.equal(f.accepted, best >= C.recordQuality);
    if (f.accepted) { accepted++; assert.equal(paid, 1); }
  }
  assert.ok(accepted >= 1, `some record got accepted in ${tried} photos`);
});

test('dips: a chase that misses is a dip; two in a row and the next one is sure', () => {
  const s = start(6);
  for (let i = 1; i <= C.sureAfterDips; i++) {
    const r = report(s, 'rbgr_hedgerow');
    assert.equal(E.chaseStatus(s).reports[0].sure, false);
    assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '3h' }, s.lastTick).ok);
    s.trip.chase.showAt = null;   // this time it doesn't show
    const evs = run(s, s.trip.endsAt + MIN);
    const over = evs.find(e => e.type === 'chaseOver');
    assert.deepEqual([over.found, over.dips, over.sureNext], [false, i, i >= C.sureAfterDips]);
    assert.equal(evs.filter(e => e.type === 'wandererFound').length, 0);
  }
  const morning = Date.UTC(2027, 10, 11, 9);
  assert.ok(s.lastTick < morning);
  E.advance(s, morning);
  const r = report(s, 'rbgr_hedgerow');
  const row = E.chaseStatus(s).reports.find(x => x.id === r.id);
  assert.equal(row.sure, true);
  assert.ok(row.lengths.every(l => l.chance === 1 && l.tip.chance === 1));
  const res = E.actions.startChase(s, { reportId: r.id, lengthId: '3h' }, s.lastTick);
  assert.deepEqual([res.sure, s.trip.chase.showAt !== null], [true, true]);
  assert.ok(s.trip.chase.showAt < s.trip.endsAt, 'it shows inside the 3 hours');
  // going home early is no dip (it never had a fair chance), but it is logged
  const t = start(7);
  const r2 = report(t, 'amro_hedgerow');
  E.actions.startChase(t, { reportId: r2.id, lengthId: '1d' }, t.lastTick);
  t.trip.chase.showAt = null;
  const res2 = E.actions.goHome(t, {}, t.lastTick + HOUR);
  assert.ok(res2.ok);
  assert.equal(t.chases.dips.amro_hedgerow, undefined);
  assert.equal(t.chases.log[t.chases.log.length - 1].early, true);
});

test('Bird Observatory: six levels for feathers and coins, each makes the news come oftener and last longer', () => {
  const s = start(8);
  s.feathers = 0;
  assert.equal(E.actions.sponsorObservatory(s, {}, s.lastTick).error, 'cannot_afford');
  s.feathers = 1e4; s.coins = 1e6;
  const tip0 = E.chaseTipCoins(s), info0 = E.observatoryInfo(s);
  assert.deepEqual([info0.level, info0.max, info0.next.price.feathers, info0.next.price.coins], [0, 6, C.observatory.feathers[0], C.observatory.coins[0]]);
  for (let L = 1; L <= 6; L++) {
    const f0 = s.feathers, c0 = s.coins;
    const res = E.actions.sponsorObservatory(s, {}, s.lastTick);
    assert.equal(res.ok, true);
    assert.deepEqual([res.level, f0 - s.feathers, c0 - s.coins], [L, C.observatory.feathers[L - 1], C.observatory.coins[L - 1]]);
  }
  assert.equal(E.actions.sponsorObservatory(s, {}, s.lastTick).error, 'max_level');
  const info = E.observatoryInfo(s);
  assert.equal(info.next, null);
  assert.equal(info.now.maxOpen, C.maxOpen + 2, 'one more report at a time at levels 3 and 6');
  assert.ok(info.now.reportEveryDays[0] < info0.now.reportEveryDays[0] && info.now.reportDays[0] > info0.now.reportDays[0]);
  assert.ok(E.chaseTipCoins(s) < tip0, 'a tip-off is cheaper with a warden about');
  const r = report(s, 'baor_hedgerow');
  assert.ok(Math.abs(E.chaseChance(s, r, '3h', false, r.postedAt) - (C.chance['3h'] + 6 * C.observatory.chancePerLevel)) < 1e-9);
  // a full observatory brings more news over two months than none (same seed)
  const count = obs => {
    const x = start(9); x.chases.observatory = obs;
    let n = 0;
    const t0 = x.lastTick;
    for (let t = t0; t < t0 + 60 * DAY;) { t += 9 * MIN; n += E.advance(x, t).filter(e => e.type === 'chaseReported').length; }
    return n;
  };
  assert.ok(count(6) > count(0));
});

test('saves: a v14 save gets empty chases; junk is repaired; a chase stay round-trips and plays on identically', () => {
  const s = start(20);
  const old = JSON.parse(JSON.stringify(s));
  old.version = 14; delete old.chases;
  for (const v of old.visitors) { delete v.wanderer; delete v.form; }
  const m = E.migrate(old);
  assert.equal(m.version, E.VERSION);
  assert.ok(E.VERSION >= 15);
  assert.deepEqual({ ...m.chases, nextReportAt: null }, { reports: [], nextReportAt: null, far: {}, dips: {}, log: [], observatory: 0 });
  assert.equal(m.chases.nextReportAt, m.lastTick + C.firstReportMs, 'a player past the 5th trip hears news soon after updating');
  // junk
  const j = JSON.parse(JSON.stringify(s));
  j.chases = { reports: [{ id: 'a', chaseId: 'baor_hedgerow', postedAt: 'x', expiresAt: 5 }, { id: 'b', chaseId: 'baor_pacific', postedAt: 1, expiresAt: 2 }, { id: 'c', chaseId: 'dodo_mars' }, null],
    far: { baor_hedgerow: { firstAt: 1, finds: -3, accepted: 'yes', photo: { speciesId: 'blue_jay' } }, nope: {} }, dips: { baor_hedgerow: 2, griffin: 4, wtsp_hedgerow: -1 },
    log: [{ chaseId: 'nope' }, null, 4], observatory: 99, nextReportAt: 'soon' };
  j.visitors.push({ ...j.visitors[0] || {}, id: 'vX', wanderer: 'dodo_mars', form: 'zz' });
  const mj = E.migrate(j);
  assert.deepEqual(mj.chases.reports.map(r => r.id), ['a'], 'one report per species, known chases only');
  assert.deepEqual(Object.keys(mj.chases.far), ['baor_hedgerow']);
  assert.deepEqual([mj.chases.far.baor_hedgerow.finds, mj.chases.far.baor_hedgerow.accepted, mj.chases.far.baor_hedgerow.photo], [1, false, null]);
  assert.deepEqual(mj.chases.dips, { baor_hedgerow: 2 });
  assert.deepEqual([mj.chases.log, mj.chases.observatory], [[], 6]);
  assert.ok(Number.isFinite(mj.chases.nextReportAt));
  assert.ok(mj.visitors.every(v => !v.wanderer && !v.form), 'an unknown wanderer is an ordinary visitor');
  assert.doesNotThrow(() => E.migrate({ ...JSON.parse(JSON.stringify(s)), chases: 'garbage' }));
  assert.doesNotThrow(() => E.migrate({ ...JSON.parse(JSON.stringify(s)), chases: [] }));
  // a chase whose place doesn't match the stay is dropped (the stay goes on as an ordinary one)
  const w = start(21); const rw = report(w, 'baor_hedgerow');
  E.actions.startChase(w, { reportId: rw.id, lengthId: '1d' }, w.lastTick);
  const wj = JSON.parse(JSON.stringify(w)); wj.trip.chase.chaseId = 'inbu_desert';
  const mw = E.migrate(wj);
  assert.equal(mw.trip.kind, 'stay');
  assert.ok(!mw.trip.chase);
  // round trip mid-chase
  const a = start(22), b = start(22);
  for (const x of [a, b]) { x.chases.dips.baor_hedgerow = 2; const r = report(x, 'baor_hedgerow'); E.actions.startChase(x, { reportId: r.id, lengthId: '1d' }, x.lastTick); run(x, x.lastTick + 3 * HOUR); }
  const c = E.migrate(JSON.parse(JSON.stringify(a)));
  assert.deepEqual(c, JSON.parse(JSON.stringify(a)));
  const strip = x => { const y = JSON.parse(JSON.stringify(x)); y.away = null; return y; };
  E.advance(c, T0 + 4 * DAY); E.advance(b, T0 + 4 * DAY);
  assert.deepEqual(strip(c), strip(b));
});

test('offline equivalence: weeks of news and a chase play out the same in one big advance as in many small ones', () => {
  for (const seed of [31, 32, 33]) {
    const mk = () => { const s = start(seed); s.chases.observatory = 2; return s; };
    const a = mk(), b = mk(), c = mk();
    const t0 = a.lastTick, gap = 12 * DAY;
    E.advance(a, t0 + gap);
    for (let t = t0; t < t0 + gap;) { t = Math.min(t0 + gap, t + 7 * MIN + ((t / 1000) % 300) * 1000); E.advance(b, t); }
    for (let t = t0; t < t0 + gap;) { t = Math.min(t0 + gap, t + 25 * MIN); E.advance(c, t); }
    const strip = x => { const y = JSON.parse(JSON.stringify(x)); y.away = null; return y; };
    assert.deepEqual(strip(a), strip(b), `seed ${seed}: big vs small steps`);
    assert.deepEqual(strip(a), strip(c), `seed ${seed}: big vs 25 min steps`);
    assert.ok(a.chases.reports.length + a.chases.log.length > 0 || a.chases.nextReportAt > t0, `seed ${seed}: the news clock ran`);
    // and a chase in the middle
    const d = mk(), e = mk();
    for (const x of [d, e]) { x.chases.dips.baor_hedgerow = 2; const r = report(x, 'baor_hedgerow'); assert.ok(E.actions.startChase(x, { reportId: r.id, lengthId: '1d' }, x.lastTick).ok); }
    E.advance(d, t0 + 2 * DAY);
    run(e, t0 + 2 * DAY, 3 * MIN);
    assert.deepEqual(strip(d), strip(e), `seed ${seed}: a chase, big vs small steps`);
    assert.ok(d.chases.far.baor_hedgerow, `seed ${seed}: found`);
  }
});

test('round 2 rules: a day bird, a paid-back stay only, dips per place, the observatory pays more per find, "no sign"', () => {
  // the wanderer only comes in the light, whatever time the chase is booked
  for (const seed of [41, 42, 43, 44, 45, 46]) {
    const s = start(seed);
    E.advance(s, Date.UTC(2027, 10, 9, 21));   // 9 pm
    s.chases.dips.baor_hedgerow = C.sureAfterDips;
    const r = report(s, 'baor_hedgerow');
    assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '1d' }, s.lastTick).ok);
    const evs = run(s, s.trip.endsAt + MIN);
    const arr = evs.filter(e => e.type === 'wandererArrived');
    assert.ok(arr.length >= 1, `seed ${seed}: it showed`);
    for (const a of arr) assert.notEqual(E.porchTime(s, a.at), 'night', `seed ${seed}: not at night (${new Date(a.at).toISOString()})`);
  }
  const dark = start(51); E.advance(dark, Date.UTC(2027, 10, 9, 22));
  const rd = report(dark, 'baor_hedgerow'); dark.chases.dips.baor_hedgerow = 2;
  const dl = E.chaseStatus(dark).reports.find(x => x.id === rd.id).lengths;
  assert.deepEqual(dl.map(l => [l.id, l.chance > 0]), [['3h', false], ['1d', true]], 'a 3-hour chase after dark is over before first light');
  // a finished place pays back the stay's part of the fare, not the short notice or the tip-off
  const s = start(47);
  const r = report(s, 'baor_hedgerow');
  s.trip = null;
  const stayPart = E.stayPrice(s, 'english_hedgerow', '3h').coins;
  const price = E.chasePrice(s, r, '3h', true).coins;
  for (const id of Object.keys(BIRD_BY_ID)) if (BIRD_BY_ID[id].region === 'english_hedgerow') s.journal[id] = { ...entry(), seenAway: true };
  assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '3h', tip: true }, s.lastTick).ok);
  const complete = s.trip.complete;
  const home = run(s, s.trip.endsAt + MIN).find(e => e.type === 'tripHome');
  if (complete) {
    assert.ok(home.souvenir, 'a finished place pays something back');
    assert.ok(home.souvenir.coins <= stayPart && home.souvenir.coins < price, `paid back ${home.souvenir.coins} of ${price}`);
  }
  // dips are per bird and place: two Pacific dips don't make the Hedgerow sure
  const d = start(48, { regionId: 'english_hedgerow' });
  d.chases.dips.wtsp_pacific = 2;
  const rp = report(d, 'wtsp_pacific');
  assert.equal(E.chaseStatus(d).reports.find(x => x.id === rp.id).sure, true);
  const e2 = start(48);
  e2.chases.dips.wtsp_pacific = 2;
  const rh = report(e2, 'wtsp_hedgerow');
  assert.equal(E.chaseStatus(e2).reports.find(x => x.id === rh.id).sure, false);
  // the observatory: every find pays feathersPerLevel more per level
  const o = start(49); o.chases.observatory = 4;
  const ro = report(o, 'amro_hedgerow');
  assert.equal(E.chaseStatus(o).reports.find(x => x.id === ro.id).feathers, CHASE_BY_ID.amro_hedgerow.feathers * C.firstMult + 4 * C.observatory.feathersPerLevel);
  o.chases.dips.amro_hedgerow = 2;
  const f0 = o.feathers;
  E.actions.startChase(o, { reportId: ro.id, lengthId: '3h' }, o.lastTick);
  const found = run(o, o.trip.endsAt + MIN).find(e => e.type === 'wandererFound');
  assert.equal(found.reward.feathers, CHASE_BY_ID.amro_hedgerow.feathers * C.firstMult + 4);
  assert.ok(o.feathers >= f0 + found.reward.feathers);
  // no sign of it, once its hours are over on a miss
  const n = start(50);
  const rn = report(n, 'rbgr_hedgerow');
  E.actions.startChase(n, { reportId: rn.id, lengthId: '1d' }, n.lastTick);
  n.trip.chase.showAt = null;
  assert.equal(E.chaseOfTrip(n).noSign, false, 'too early to tell');
  run(n, n.lastTick + 13 * HOUR);
  assert.equal(E.chaseOfTrip(n).noSign, true);
  assert.ok(E.actions.goHome(n, {}, n.lastTick).ok);
  assert.equal(n.chases.dips.rbgr_hedgerow, 1, 'going home after "no sign" still counts toward a sure find');
});

test('round 3 rules: no booking a chase that cannot succeed, the wanderer gets a seat, news of a new home is dropped', () => {
  const dark = start(60); E.advance(dark, Date.UTC(2027, 10, 9, 23));
  const rd = report(dark, 'baor_hedgerow');
  assert.equal(E.actions.startChase(dark, { reportId: rd.id, lengthId: '3h' }, dark.lastTick).error, 'dark');
  assert.ok(E.actions.startChase(dark, { reportId: rd.id, lengthId: '1d' }, dark.lastTick).ok, 'a day chase waits for first light');
  // a full porch makes way: a sure chase is found on every seed even with every seat taken
  for (const seed of [61, 62, 63, 64, 65]) {
    const s = start(seed);
    s.chases.dips.wtsp_hedgerow = 2;
    const r = report(s, 'wtsp_hedgerow');
    assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '3h' }, s.lastTick).ok);
    const at = s.trip.chase.showAt;
    run(s, at - MIN, 2 * MIN);
    // fill every seat with locals
    for (let i = 0; i < 40 && !s.trip.chase.foundAt; i++) E.advance(s, s.lastTick + 1000);
    const evs = run(s, s.trip.endsAt + MIN);
    assert.ok(s.chases.far.wtsp_hedgerow, `seed ${seed}: a sure chase finds it`);
    assert.equal(evs.filter(e => e.type === 'chaseOver')[0].found, true);
  }
  // moving to the place of an open report drops that report
  const m = start(66);
  report(m, 'baor_hedgerow');
  m.coins = 1e6; m.feathers = 1e4; m.trinkets = 1e5;
  const mv = E.actions.moveHome(m, { regionId: 'english_hedgerow' }, m.lastTick);
  assert.ok(mv.ok, mv.error);
  assert.ok(!m.chases.reports.some(r => r.chaseId === 'baor_hedgerow'));
});

test('news from anywhere: an Outback player can chase a bird it has never met, and meets it', () => {
  const s = start(70, { regionId: 'outback_station' });
  assert.ok(!s.journal.white_throated_sparrow || !s.journal.white_throated_sparrow.seenAway);
  s.chases.dips.wtsp_hedgerow = 2;
  const r = report(s, 'wtsp_hedgerow');
  assert.ok(E.actions.startChase(s, { reportId: r.id, lengthId: '1d' }, s.lastTick).ok);
  const evs = run(s, s.trip.endsAt + MIN);
  const f = evs.find(e => e.type === 'wandererFound');
  assert.ok(f && f.first);
  assert.equal(f.reward.feathers, CHASE_BY_ID.wtsp_hedgerow.feathers * C.firstMult);
  assert.equal(s.journal.white_throated_sparrow.seenAway, true, 'it goes in the journal as a bird met away');
  assert.ok(!s.homeList.includes('white_throated_sparrow'), 'a wanderer is never an invite');
});

test('reported near you: no trip, the bird may just drop in at your own porch for a small reward (Monti 2026-12-27)', () => {
  const s = start(80);
  const t0 = Date.UTC(2027, 10, 10, 10);
  E.advance(s, t0);
  E.actions.refillSeed(s, {}, t0);
  const r = { id: 'rHome', chaseId: 'ruhu_eastern', postedAt: t0, expiresAt: t0 + 3 * DAY, home: true, showAt: t0 + HOUR, foundAt: null };
  s.chases.reports.push(r);
  assert.equal(E.actions.startChase(s, { reportId: 'rHome', lengthId: '1d' }, t0).error, 'home_region', 'no trip to your own home');
  const row = E.chaseStatus(s).reports.find(x => x.id === 'rHome');
  assert.deepEqual([row.home, row.homeFound, row.feathers, row.recordFeathers], [true, false, C.home.firstFeathers, C.home.recordFeathers]);
  const f0 = s.feathers;
  const evs = run(s, t0 + 2 * DAY);
  const found = evs.filter(e => e.type === 'wandererFound');
  assert.equal(found.length, 1);
  assert.deepEqual([found[0].home, found[0].first, found[0].reward.feathers], [true, true, C.home.firstFeathers]);
  assert.ok(s.feathers >= f0 + C.home.firstFeathers);
  const arr = evs.filter(e => e.type === 'wandererArrived');
  assert.ok(arr.length >= 2, 'it looks in again while it is about');
  for (const a of arr) assert.notEqual(E.porchTime(s, a.at), 'night');
  assert.ok(s.chases.far.ruhu_eastern, 'on the "Far from home" list');
  // round trip
  const m = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(m.chases, JSON.parse(JSON.stringify(s.chases)));
  // while you're away (home paused) it doesn't come; it tries again once you're back
  const a = start(81); E.advance(a, t0); E.actions.refillSeed(a, {}, t0);
  a.chases.reports.push({ id: 'rH2', chaseId: 'vath_eastern', postedAt: t0, expiresAt: t0 + 4 * DAY, home: true, showAt: t0 + HOUR, foundAt: null });
  assert.ok(E.actions.startTrip(a, { regionId: 'desert_canyon', lengthId: '1d' }, t0).ok);
  const away = run(a, a.trip.endsAt + MIN);
  assert.equal(away.filter(e => e.type === 'wandererFound').length, 0, 'not while home is paused');
  const back = run(a, t0 + 3 * DAY);
  assert.equal(back.filter(e => e.type === 'wandererFound').length, 1, 'it drops in after you are back');
  // the clock posts home reports by itself, and about chance x of them show
  let posted = 0, shows = 0;
  for (const seed of [82, 83, 84, 85, 86, 87, 88, 89]) {
    const x = start(seed);
    for (let t = x.lastTick, end = x.lastTick + 60 * DAY; t < end;) {
      t += 9 * MIN;
      for (const e of E.advance(x, t)) if (e.type === 'chaseReported' && e.regionId === 'eastern_backyard') { posted++; if (x.chases.reports.find(q => q.id === e.reportId).showAt !== null) shows++; }
    }
  }
  assert.ok(posted >= 5, `home reports happen (${posted})`);
  assert.ok(shows > 0 && shows < posted, `some show, some don't (${shows} of ${posted})`);
});
