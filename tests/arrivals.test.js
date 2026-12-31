// The arrival model: every species has its own rate, nobody's rate depends on being the only candidate,
// hiding never concentrates income, revisit pauses, ambient traffic, the gift pile, grants and reserves.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
import { ITEMS, ITEM_BY_ID } from '../js/data/items.js';

const T0 = 1_800_000_000_000;
/** Switch the seasons off for one test (migrants come at their full rate all year). */
const seasonsOff = (tt) => { const was = E.TUNING.season.straggler; E.TUNING.season.straggler = 1; tt.after(() => { E.TUNING.season.straggler = was; }); };
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T = E.TUNING;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0).ok, true);
  return s;
}
function rich(seed, regionId) { const s = start(seed, regionId); s.coins = 1e6; s.trinkets = 1e5; s.feathers = 1e4; return s; }
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

/** A porch set up for one bird: its feeder and food, optional decor, optionally everybody else hidden. The porch is
 *  "established" (chosen newPorchDays ago, so the rarest birds know it) unless established: false. */
function porchFor(seed, home, { feeder = 'tray_feeder', seedId = 'mixed_seed', decor = [], only = null, established = true } = {}) {
  const s = rich(seed, home);
  if (established) s.openingUntil = T0 + T.openingMs - T.newPorchDays * DAY;
  if (feeder !== 'tray_feeder') { E.actions.buyItem(s, { itemId: feeder }, T0); E.actions.placeItem(s, { itemId: feeder }, T0); }
  for (const id of decor) { E.actions.buyItem(s, { itemId: id }, T0); assert.ok(E.actions.placeItem(s, { itemId: id }, T0).ok); }
  if (only) for (const id of s.homeList) if (id !== only) assert.ok(E.actions.setBirdVisible(s, { speciesId: id, enabled: false }, T0).ok);
  assert.ok(E.actions.refillSeed(s, { seedId, autoBuy: true }, T0).ok || s.porch.feeder.seedId === seedId);
  return s;
}
/** Keep the feeder full and the pile collected for `hours`; returns what happened. */
function run(s, hours, { seedId, stepMin = 10, onStep } = {}) {
  const from = s.lastTick, coins0 = s.coins;
  let gifts = 0, feathers = 0;
  const arrivals = {};
  for (let t = from + stepMin * MIN; t <= from + hours * HOUR; t += stepMin * MIN) {
    E.advance(s, t);
    if (s.away) E.actions.dismissAway(s, {}, t);
    if ((t - from) % HOUR === 0) E.actions.refillSeed(s, { seedId: seedId || s.porch.feeder.seedId, autoBuy: true }, t);
    if (s.gifts.length) { const r = E.actions.collectGifts(s, {}, t); gifts += r.coins; feathers += r.feathers; }
    if (onStep) onStep(s, t);
  }
  return { visits: s.stats.visits, gifts, feathers, net: s.coins - coins0, hours };
}
const SPECIALISTS = [
  ['desert_canyon', 'greater_roadrunner', { seedId: 'mealworms' }],
  ['eastern_backyard', 'pileated_woodpecker', { feeder: 'suet_cage', seedId: 'suet_cake' }],
  ['outback_station', 'splendid_fairywren', { seedId: 'mealworms' }],
  ['pacific_coast', 'western_tanager', { feeder: 'fruit_spike', seedId: 'orange_halves' }],
  ['english_hedgerow', 'bohemian_waxwing', { feeder: 'fruit_spike', seedId: 'orange_halves' }],
  ['outback_station', 'galah', {}],
];

test('a sole eligible species never arrives faster than its own formula rate, whatever its rarity', (tt) => {
  seasonsOff(tt);   // T0 is in January: the migrants among these birds have their own tests (seasons.test.js)
  for (const [home, id, setup] of SPECIALISTS) {
    const bird = BIRD_BY_ID[id];
    const formula = T.visitsPerHour[bird.rarity - 1] * ITEM_BY_ID[setup.feeder || 'tray_feeder'].draw;
    let visits = 0, hours = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = porchFor(seed, home, { ...setup, only: id });
      const row = E.visitChances(s).find(r => r.speciesId === id);
      // a rare bird alone runs at exactly its formula rate; a regular alone sits a hair under it (the shared ceiling)
      assert.ok(row.rate <= formula + 1e-9 && row.rate >= formula * (bird.rarity > T.regularMaxRarity ? 1 - 1e-9 : 0.97), `${id}: alone on the list its rate is the formula rate (${row.rate} vs ${formula})`);
      assert.equal(row.share, 1);
      // skip the scripted opening (regulars only), then measure three days
      run(s, 2);
      const before = s.stats.visits;
      run(s, 72);
      assert.deepEqual(Object.keys(s.journal).filter(k => s.journal[k].visits), s.stats.visits ? [id] : []);
      visits += s.stats.visits - before; hours += 72;
    }
    const perHour = visits / hours;
    assert.ok(perHour <= formula * 1.12, `${id} (rarity ${bird.rarity}): ${perHour.toFixed(3)}/h measured, formula ${formula.toFixed(3)}/h`);
    assert.ok(perHour >= formula * 0.25, `${id} still turns up: ${perHour.toFixed(3)}/h`);
    if (bird.rarity === 5) assert.ok(perHour < 0.15, 'a rarity-5 bird is nowhere near six visits an hour');
  }
});

test('the scripted opening only ever lands regulars: hiding all but the rarest bird at minute zero gives no free visits', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = porchFor(seed, 'desert_canyon', { seedId: 'mealworms', only: 'greater_roadrunner' });
    assert.ok(s.nextArrivalAt === null || s.nextArrivalAt - T0 >= T.minGapMs);
    E.advance(s, T0 + 9 * MIN);
    assert.ok(s.stats.visits <= 1, `seed ${seed}: ${s.stats.visits} roadrunner visits in the first 9 minutes`);
  }
  let total = 0;
  for (let seed = 1; seed <= 30; seed++) { const s = porchFor(seed, 'desert_canyon', { seedId: 'mealworms', only: 'greater_roadrunner' }); E.advance(s, T0 + 9 * MIN); total += s.stats.visits; }
  assert.ok(total <= 3, `${total} visits over 30 fresh games (expected about 0.4)`);
});

test('hiding everybody but one bird never earns more than leaving the list alone', () => {
  for (const [home, id, setup] of SPECIALISTS) {
    const alone = [], everyone = [], aloneFeathers = [], everyoneFeathers = [];
    for (let seed = 1; seed <= 8; seed++) {
      const a = run(porchFor(seed, home, { ...setup, only: id }), 48);
      const b = run(porchFor(seed, home, setup), 48);
      alone.push(a.gifts); everyone.push(b.gifts); aloneFeathers.push(a.feathers); everyoneFeathers.push(b.feathers);
    }
    assert.ok(mean(alone) <= mean(everyone), `${id}: gift coins alone ${mean(alone)} vs unhidden ${mean(everyone)}`);
    assert.ok(mean(aloneFeathers) <= mean(everyoneFeathers) + 0.5, `${id}: feathers alone ${mean(aloneFeathers)} vs unhidden ${mean(everyoneFeathers)}`);
  }
});

test('hiding a bird never raises a rare bird\'s rate, and never lifts anyone above their own formula rate', () => {
  for (const r of REGIONS) {
    const s = rich(3, r.id);
    for (const other of REGIONS) if (other.id !== r.id) for (const b of BIRDS.filter(x => x.region === other.id).slice(0, 4)) s.homeList.push(b.id);
    for (const id of ['hopper_feeder', 'flower_box', 'rain_barrel', 'mirror_bell']) { E.actions.buyItem(s, { itemId: id }, T0); E.actions.placeItem(s, { itemId: id }, T0); }
    for (const seedId of ['mixed_seed', 'sunflower', 'mealworms']) {
      E.actions.refillSeed(s, { seedId, autoBuy: true }, T0);
      const before = Object.fromEntries(E.visitChances(s).map(x => [x.speciesId, x.rate]));
      for (const hide of s.homeList.slice(0, 14)) {
        assert.ok(E.actions.setBirdVisible(s, { speciesId: hide, enabled: false }, T0).ok);
        for (const row of E.visitChances(s)) {
          const bird = BIRD_BY_ID[row.speciesId];
          const own = T.visitsPerHour[bird.rarity - 1] * (1 + T.likeBonus * row.likedPlaced.length) * ITEM_BY_ID.hopper_feeder.draw;
          assert.ok(row.rate <= own + 1e-9, `${row.speciesId} above its own rate`);
          if (row.speciesId === hide) assert.equal(row.rate, 0);
          else if (bird.rarity > T.regularMaxRarity) assert.ok(Math.abs(row.rate - before[row.speciesId]) < 1e-9, `${row.speciesId} (rare) changed when ${hide} was hidden`);
          else assert.ok(row.rate >= before[row.speciesId] - 1e-9);
        }
        E.actions.setBirdVisible(s, { speciesId: hide, enabled: true }, T0);
      }
    }
  }
});

test('revisit pause: after leaving, a species stays away at least revisitMs for its rarity', () => {
  for (const [home, id, setup] of [...SPECIALISTS, ['eastern_backyard', null, { seedId: 'sunflower' }], ['rainforest_lodge', null, {}]]) {
    const s = porchFor(5, home, { ...setup, decor: id ? BIRD_BY_ID[id].likes.slice(0, 3) : ['welcome_mat'] });
    const leftAt = {};
    let t = T0, checked = 0;
    for (let i = 0; i < 5000; i++) {
      t += MIN;
      for (const ev of E.advance(s, t)) {
        if (ev.type === 'birdLeft') leftAt[ev.speciesId] = ev.at;
        if (ev.type === 'birdArrived' && leftAt[ev.speciesId] !== undefined && s.stats.visits > T.warmupVisits) {
          const pause = T.revisitMs[BIRD_BY_ID[ev.speciesId].rarity - 1];
          assert.ok(ev.at - leftAt[ev.speciesId] >= pause, `${ev.speciesId} back after ${(ev.at - leftAt[ev.speciesId]) / MIN} min, pause is ${pause / MIN} min`);
          checked++;
        }
      }
      if (i % 60 === 0) E.actions.refillSeed(s, { autoBuy: true }, t);
      if (s.gifts.length > 20) E.actions.collectGifts(s, {}, t);
    }
    assert.ok(checked > 3);
  }
  assert.ok(T.revisitMs[4] >= 2 * HOUR && T.revisitMs[0] < T.revisitMs[2] && T.revisitMs[2] < T.revisitMs[4], 'rarer birds stay away longer; the rarest for hours');
});

test('no fake arrivals: with nobody eligible nothing is scheduled, and it resumes the moment somebody is', () => {
  // the locals' occasional drop-ins (localDraw) are switched off here; they have their own test
  const localDraw = E.TUNING.localDraw; E.TUNING.localDraw = 0;
  try {
    const s = rich(2, 'eastern_backyard');
    E.actions.buyItem(s, { itemId: 'nectar_feeder' }, T0); E.actions.placeItem(s, { itemId: 'nectar_feeder' }, T0);
    E.actions.refillSeed(s, { seedId: 'nectar', autoBuy: true }, T0);
    assert.ok(s.nextArrivalAt !== null, 'the hummingbird eats nectar and three regulars come for the scatter');
    for (const id of s.homeList) if (id !== 'pileated_woodpecker') E.actions.setBirdVisible(s, { speciesId: id, enabled: false }, T0);
    assert.equal(s.nextArrivalAt, null, 'the woodpecker has no reason to come');
    assert.equal(E.trafficRate(s), 0);
    assert.equal(E.advance(s, T0 + 3 * DAY).filter(e => e.type === 'birdArrived').length, 0);
    assert.equal(s.stats.visits, 0);
    E.actions.refillSeed(s, { seedId: 'nectar', autoBuy: true }, s.lastTick);
    E.actions.buyItem(s, { itemId: 'rope_perch' }, s.lastTick);
    assert.equal(s.nextArrivalAt, null, 'owning is not placing');
    E.actions.placeItem(s, { itemId: 'rope_perch' }, s.lastTick);
    assert.ok(s.nextArrivalAt > s.lastTick, 'a liked item on the porch is a reason');
    assert.equal(E.visitChances(s).find(r => r.speciesId === 'pileated_woodpecker').why, 'decor');
    E.actions.removeItem(s, { itemId: 'rope_perch' }, s.lastTick);
    assert.equal(s.nextArrivalAt, null);
    assert.equal(T.retryMs, undefined, 'the flat retry interval is gone');
  } finally { E.TUNING.localDraw = localDraw; }
});

test('trafficRate and ratePreview agree with what the simulation actually does', () => {
  for (const [home, setup] of [['eastern_backyard', {}], ['outback_station', { seedId: 'sunflower' }], ['desert_canyon', { seedId: 'mealworms', decor: ['dust_bath', 'welcome_mat'] }], ['pacific_coast', { feeder: 'fruit_spike', seedId: 'orange_halves' }]]) {
    let visits = 0, hours = 0, rateSum = 0, samples = 0, preview = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = porchFor(seed, home, setup);
      preview = E.ratePreview(s).perHour;
      run(s, 1);
      const before = s.stats.visits;
      // sample trafficRate between flurries only: it reports "right now", flurry included
      run(s, 96, { stepMin: 5, onStep: (st, t) => { if (!E.feederInfo(st, t).flurry) { rateSum += E.trafficRate(st, t); samples++; } } });
      visits += s.stats.visits - before; hours += 96;
    }
    const measured = visits / hours, live = rateSum / samples;
    assert.ok(Math.abs(live - measured) / measured < 0.2, `${home}: average trafficRate ${live.toFixed(2)}/h vs ${measured.toFixed(2)}/h measured`);
    assert.ok(Math.abs(preview - measured) / measured < 0.25, `${home}: ratePreview ${preview.toFixed(2)}/h vs ${measured.toFixed(2)}/h measured`);
  }
});

test('the starter porch is alive: with free seed out a bird is there at least 70% of the time on every home', () => {
  for (const r of REGIONS) {
    let occupied = 0, minutes = 0, arrivals = [];
    // 20 games a home (10 before the 2026-12-23 part 4 birds): the Pacific Coast and the Eastern Backyard now have seven
    // mixed-seed regulars each and sit near 6.9 visits an hour, where 10 games could land either side of 7 by luck
    for (let seed = 1; seed <= 20; seed++) {
      const s = start(seed, r.id);
      let n = 0;
      for (let m = 1; m <= 24 * 60; m++) {
        const t = T0 + m * MIN;
        n += E.advance(s, t).filter(e => e.type === 'birdArrived').length;
        if (m > 10) { minutes++; if (s.visitors.length) occupied++; }
        if (m % 240 === 0) { E.actions.refillSeed(s, {}, t); E.actions.collectGifts(s, {}, t); }
      }
      arrivals.push(n / 24);
    }
    assert.ok(occupied / minutes >= 0.7, `${r.id}: occupied ${(100 * occupied / minutes).toFixed(0)}% of the time`);
    // 7.3 since 1.32.0: a feeder holds half, so a refill every 4 hours more often finds it under half full and starts a flurry
    assert.ok(mean(arrivals) >= 4 && mean(arrivals) <= 7.3, `${r.id}: ${mean(arrivals).toFixed(2)} visits an hour`);
  }
  // minutes 7-60 of a brand-new game: the opening does not die after the scripted birds
  const counts = [], empty = [];
  for (let seed = 1; seed <= 120; seed++) {
    const s = start(seed, REGIONS[seed % 6].id);
    let a = 0, e = 0;
    for (let m = 1; m <= 60; m++) { const ev = E.advance(s, T0 + m * MIN); if (m > 7) { a += ev.filter(x => x.type === 'birdArrived').length; if (!s.visitors.length) e++; } }
    counts.push(a); empty.push(e);
  }
  assert.ok(median(counts) >= 4, `median arrivals in minutes 7-60: ${median(counts)}`);
  assert.ok(counts.filter(c => c === 0).length === 0, 'no game goes silent');
  assert.ok(median(empty) <= 20, `median empty minutes of 53: ${median(empty)}`);
});

test('the same seed plays a different opening on every home region', () => {
  const rhythm = id => { const s = start(1, id); const at = []; for (let t = T0 + 1000; t <= T0 + 10 * MIN; t += 1000) for (const ev of E.advance(s, t)) if (ev.type === 'birdArrived') at.push(ev.at - T0); return at.join(','); };
  const all = REGIONS.map(r => rhythm(r.id));
  assert.equal(new Set(all).size, REGIONS.length);
  assert.equal(rhythm('pacific_coast'), rhythm('pacific_coast'), 'still deterministic');
});

test('paid seed is never a trap: mixed-seed eaters keep trickling in, and better food pays at least as well', () => {
  for (const [home, setup] of [['outback_station', { seedId: 'sunflower' }], ['eastern_backyard', { seedId: 'mealworms' }], ['desert_canyon', { feeder: 'nectar_feeder', seedId: 'nectar' }], ['english_hedgerow', { feeder: 'suet_cage', seedId: 'suet_cake' }], ['rainforest_lodge', { feeder: 'fruit_spike', seedId: 'orange_halves' }], ['pacific_coast', { feeder: 'fruit_spike', seedId: 'orange_halves' }]]) {
    const free = [], paid = [], occupancy = [];
    for (let seed = 1; seed <= 6; seed++) {
      free.push(run(porchFor(seed, home, {}), 48));
      let occ = 0, n = 0;
      paid.push(run(porchFor(seed, home, setup), 48, { onStep: st => { n++; if (st.visitors.length) occ++; } }));
      occupancy.push(occ / n);
    }
    const visitsFree = mean(free.map(r => r.visits)), visitsPaid = mean(paid.map(r => r.visits));
    assert.ok(visitsPaid >= visitsFree * 0.6, `${home} ${setup.seedId}: ${visitsPaid / 48}/h vs ${visitsFree / 48}/h on free seed`);
    assert.ok(mean(occupancy) >= 0.5, `${home} ${setup.seedId}: occupied ${(100 * mean(occupancy)).toFixed(0)}%`);
    if (process.env.PB_VERBOSE) console.log(home, setup.seedId, 'visits/h', (visitsPaid / 48).toFixed(2), 'free', (visitsFree / 48).toFixed(2), 'occupied', mean(occupancy).toFixed(2), 'net/h', (mean(paid.map(r => r.net)) / 48).toFixed(1), 'free', (mean(free.map(r => r.net)) / 48).toFixed(1));
    assert.ok(mean(paid.map(r => r.net)) >= mean(free.map(r => r.net)) * 0.6, `${home} ${setup.seedId}: net ${mean(paid.map(r => r.net)) / 48}/h vs ${mean(free.map(r => r.net)) / 48}/h (seed cost included)`);
  }
});

test('an honest chase of a rarity-5 bird: first visit within a day; its keepsake is a long-tail find that the right setup brings closer', (tt) => {
  seasonsOff(tt);   // T0 is in January: the migrants among these birds have their own tests (seasons.test.js)
  for (const [home, id, setup] of SPECIALISTS.filter(x => BIRD_BY_ID[x[1]].rarity === 5)) {
    const plain = [], cosy = [];
    const likes = BIRD_BY_ID[id].likes.slice(0, 2);
    // 24 games each (12 before the 2026-12-23 part 4 birds): with two more mixed-seed regulars taking seats the
    // woodpecker's true median first visit is about 17 h, and 12 games put the median either side of 24 h by luck
    for (const [out, decor] of [[plain, []], [cosy, likes]]) for (let seed = 1; seed <= 24; seed++) {
      const s = porchFor(seed, home, { ...setup, decor });
      if (out === cosy) for (const it of likes) for (let k = 0; k < 3; k++) assert.ok(E.actions.upgradeItem(s, { itemId: it }, T0).ok);
      let first = null, keep = null;
      run(s, 30 * 24, { stepMin: 30, onStep: (st, t) => { const j = st.journal[id]; if (j?.visits && first === null) first = (t - T0) / HOUR; if (j?.keepsakeAt && keep === null) keep = (j.keepsakeAt - j.firstSeenAt) / DAY; } });
      out.push({ first: first ?? 999, keep: keep ?? 999 });
    }
    const p = { first: median(plain.map(x => x.first)), keep: median(plain.map(x => x.keep)) }, d = { first: median(cosy.map(x => x.first)), keep: median(cosy.map(x => x.keep)) };
    if (process.env.PB_VERBOSE) console.log(id, 'plain', p, 'cosy', d, plain.map(x => x.keep.toFixed(1)).join(' '), '|', cosy.map(x => x.keep.toFixed(1)).join(' '));
    assert.ok(p.first <= 24, `${id}: first visit after ${p.first} h`);
    assert.ok(p.keep >= 2 && p.keep <= 16, `${id}: keepsake ${p.keep} days after its first visit, food kept out`);
    assert.ok(d.keep < p.keep * 0.7, `${id}: with two heirloom favourites out, keepsake after ${d.keep} days (plain ${p.keep})`);
    assert.ok(plain.every(x => x.keep < 30) && cosy.every(x => x.keep < 30), 'the pity in days always delivers within a month');
    assert.ok(plain.filter(x => x.keep < 1).length <= plain.length / 3, 'usually not on the first day');
  }
});

test('gift pile: one unattended fill of any feeder can never overflow it', () => {
  const minBite = Math.min(...Object.values(T.biteBySize));
  for (const f of ITEMS.filter(i => i.category === 'feeder')) assert.ok(f.capacity / minBite <= T.giftPileCap, `${f.id}: ${f.capacity / minBite} visits possible, pile holds ${T.giftPileCap}`);
  // the worst case in practice: the whole roster at home, every seat out, the biggest feeder, left for a week
  for (let seed = 1; seed <= 6; seed++) {
    const s = rich(seed, REGIONS[seed % 6].id);
    for (const b of BIRDS) if (!s.homeList.includes(b.id)) s.homeList.push(b.id);
    E.actions.buyItem(s, { itemId: 'hopper_feeder' }, T0); E.actions.placeItem(s, { itemId: 'hopper_feeder' }, T0);
    for (let i = 0; i < 3; i++) E.actions.unlockSpot(s, {}, T0);
    for (const id of ['bird_bath', 'porch_swing', 'nest_box', 'dust_bath', 'trellis', 'rocking_chair']) { E.actions.buyItem(s, { itemId: id }, T0); E.actions.placeItem(s, { itemId: id }, T0); }
    E.actions.refillSeed(s, { seedId: seed % 2 ? 'sunflower' : 'mixed_seed', autoBuy: true }, T0);
    E.advance(s, T0 + 7 * DAY);
    assert.equal(s.stats.giftsLost, 0);
    assert.equal(s.away.giftsLost, 0);
    assert.equal(s.gifts.length, s.stats.visits);
    assert.ok(s.stats.visits > 60 && s.stats.visits <= ITEM_BY_ID.hopper_feeder.capacity / minBite, `${s.stats.visits} visits from one hopper`);
    assert.ok(E.seedAmount(s) === 0);
  }
});

test('grants are only offered for birds the player can bring in with what they own', () => {
  const canReach = (s, b) => b.night || b.diet.includes('mixed_seed')   // owls come after dark whatever is out
    || ITEMS.some(it => s.owned[it.id] && it.category === 'feeder' && it.accepts.some(x => b.diet.includes(x)))
    || ITEMS.some(it => s.owned[it.id] && (it.category === 'furniture' || it.category === 'toy') && b.likes.includes(it.id));
  let offers = 0, quality = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = start(seed, REGIONS[seed % 6].id);
    if (seed % 2) { E.advance(s, T0 + 2 * MIN); E.actions.startChannel(s, {}, s.lastTick); }
    if (seed % 5 === 0) s.owned.suet_cage = 1;
    if (seed % 7 === 0) Object.assign(s.owned, { point_shoot: 1, zoom_lens: 1, tripod: 1 });
    for (let d = 1; d <= 14; d++) {
      E.advance(s, T0 + d * 8 * HOUR);
      const reach = s.homeList.filter(id => !s.hidden[id]).map(id => BIRD_BY_ID[id]).filter(b => canReach(s, b));
      for (const o of s.grants.offers) {
        offers++;
        if (o.type === 'log_visits') assert.ok(canReach(s, BIRD_BY_ID[o.params.speciesId]), `seed ${seed}: ${o.params.speciesId} needs a feeder the player does not own`);
        if (o.type === 'photo_group') {
          const g = o.params.group;
          const pool = reach.filter(b => g.kind === 'any' || (g.kind === 'region' && b.region === g.value) || (g.kind === 'size' && b.size === g.value) || (g.kind === 'diet' && b.diet.includes(g.value)));
          assert.ok(o.goal <= pool.length, `seed ${seed}: group goal ${o.goal} but only ${pool.length} reachable birds`);
        }
        if (o.type === 'quality_photo') {
          quality++;
          const ok = reach.filter(b => b.rarity >= o.params.minRarity);
          assert.ok(ok.length > 0, `seed ${seed}: no reachable bird of rarity ${o.params.minRarity}+`);
          // the stars asked for are within reach of the gear: a singing bird and decent luck is enough for somebody
          const fake = b => ({ id: 'x', speciesId: b.id, spot: 'feeder', perch: 0, arrivedAt: 0, leaveAt: HOUR, photos: 0, poseSeed: 1 });
          assert.ok(ok.some(b => E.photoOdds(s, fake(b), 30000).max >= o.params.minQuality), `seed ${seed}: ${o.params.minQuality} stars is out of reach`);
        }
      }
      for (const o of s.grants.offers.slice()) E.actions.acceptGrant(s, { grantId: o.id }, s.lastTick);
      for (const g of s.grants.active.slice()) E.actions.abandonGrant(s, { grantId: g.id }, s.lastTick);
    }
  }
  assert.ok(offers > 200 && quality > 5);
});

test('accepted grants free their slot after four days if they went nowhere; finished ones wait for the claim', () => {
  const s = start(3);
  const [a, b] = s.grants.offers;
  E.actions.acceptGrant(s, { grantId: a.id }, T0); E.actions.acceptGrant(s, { grantId: b.id }, T0);
  assert.deepEqual(s.grants.active.map(g => g.expiresAt), [T0 + T.grantActiveTtlMs, T0 + T.grantActiveTtlMs]);
  s.grants.active[0].done = true; s.grants.active[0].progress = s.grants.active[0].goal;
  for (const id of s.homeList) if (id !== s.homeList[0]) s.hidden[id] = true;     // make sure the second one cannot progress much
  s.porch.feeder.base = 0; s.nextArrivalAt = null;
  const events = [];
  for (let t = T0 + HOUR; t <= T0 + 5 * DAY; t += 5 * MIN) events.push(...E.advance(s, t));
  assert.deepEqual(s.grants.active.map(g => g.id), [a.id], 'the finished grant is still there');
  const expired = events.filter(e => e.type === 'grantExpired' && e.grantId === b.id);
  assert.equal(expired.length, 1); assert.equal(expired[0].active, true);
  assert.ok(expired[0].at >= T0 + T.grantActiveTtlMs && expired[0].at <= T0 + T.grantActiveTtlMs + T.grantTickMs);
  assert.equal(E.actions.claimGrant(s, { grantId: a.id }, s.lastTick).ok, true);
});

test('sponsorReserve: an escalating long-term sink that nudges that region\'s birds; every refusal', () => {
  const s = start(4, 'eastern_backyard');
  assert.equal(E.actions.sponsorReserve(E.createInitialState(T0, 1), { regionId: 'eastern_backyard' }, T0).error, 'no_home');
  assert.equal(E.actions.sponsorReserve(s, { regionId: 'atlantis' }, T0).error, 'unknown_region');
  assert.equal(E.actions.sponsorReserve(s, {}, T0).error, 'unknown_region');
  assert.equal(E.actions.sponsorReserve(s, { regionId: 'outback_station' }, T0).error, 'no_birds', 'needs a bird from there on the home list');
  const poor = E.actions.sponsorReserve(s, { regionId: 'eastern_backyard' }, T0);
  assert.equal(poor.error, 'cannot_afford'); assert.deepEqual(poor.price, E.reservePrice(s, 'eastern_backyard'));
  const opts = E.reserveOptions(s);
  assert.equal(opts.length, 6);
  assert.deepEqual(opts.map(o => o.reason), ['cannot_afford', 'no_birds', 'no_birds', 'no_birds', 'no_birds', 'no_birds']);
  assert.deepEqual([opts[0].level, opts[0].maxLevel, opts[0].bonus, opts[0].nextBonus, opts[0].listed], [0, T.reserve.maxLevel, 0, T.reserve.bonus, 20]);   // 19 day birds + the screech-owl
  s.coins = 1e7; s.trinkets = 1e5; s.feathers = 1e4;
  const rateBefore = E.visitChances(s).find(r => r.speciesId === 'mourning_dove').rate;
  let spent = 0, last = 0;
  for (let level = 1; level <= T.reserve.maxLevel; level++) {
    const price = E.reservePrice(s, 'eastern_backyard');
    assert.ok(price.coins > last && price.trinkets > 0 && price.feathers > 0, 'each level costs more');
    last = price.coins;
    const coins = s.coins;
    const r = E.actions.sponsorReserve(s, { regionId: 'eastern_backyard' }, T0);
    assert.deepEqual([r.ok, r.level, r.events.at(-1).type, r.events.at(-1).level], [true, level, 'reserveSponsored', level]);
    assert.equal(coins - s.coins, price.coins); spent += price.coins;
  }
  assert.equal(E.actions.sponsorReserve(s, { regionId: 'eastern_backyard' }, T0).error, 'max_level');
  assert.equal(E.reservePrice(s, 'eastern_backyard'), null);
  assert.equal(E.reserveOptions(s)[0].reason, 'max_level');
  assert.ok(spent > 50000, `one region soaks up ${spent} coins`);
  assert.equal(s.stats.reserves, T.reserve.maxLevel);
  // the bonus: +5% a level on that region's own rate (before the regulars' shared ceiling)
  const rare = E.visitChances(s).find(r => r.speciesId === 'pileated_woodpecker');
  E.actions.buyItem(s, { itemId: 'suet_cage' }, T0); E.actions.placeItem(s, { itemId: 'suet_cage' }, T0); E.actions.refillSeed(s, { autoBuy: true }, T0);
  const fed = E.visitChances(s).find(r => r.speciesId === 'pileated_woodpecker');
  assert.ok(Math.abs(rare.rate - T.visitsPerHour[4] * T.localDraw * E.porchFame(s) * (1 + T.reserve.bonus * T.reserve.maxLevel)) < 1e-9, 'a local drop-in only');
  assert.ok(Math.abs(fed.rate - T.visitsPerHour[4] * E.porchFame(s) * ITEM_BY_ID.suet_cage.draw * (1 + T.reserve.bonus * T.reserve.maxLevel)) < 1e-9);
  assert.ok(E.visitChances(s).find(r => r.speciesId === 'black_capped_chickadee').rate > 0 && rateBefore > 0);
  // survives save/load, and junk levels are clamped
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(s))).reserves, { eastern_backyard: T.reserve.maxLevel });
  assert.deepEqual(E.migrate({ ...JSON.parse(JSON.stringify(s)), reserves: { eastern_backyard: 99, nowhere: 3, pacific_coast: -2 } }).reserves, { eastern_backyard: T.reserve.maxLevel });
});

test('migrate: a version-1 save (no revisit pauses, no reserves, no visit reasons) loads and keeps playing', () => {
  const s = start(8);
  let t = T0;
  for (let i = 0; i < 40; i++) { t += 30000; E.advance(s, t); }
  const old = JSON.parse(JSON.stringify(s));
  old.version = 1; delete old.cooldowns; delete old.reserves; delete old.stats.reserves; old.nextArrivalAt = null;
  for (const v of old.visitors) delete v.why;
  for (const g of old.grants.active) delete g.expiresAt;
  const m = E.migrate(old);
  assert.equal(m.version, E.VERSION);
  assert.deepEqual([m.cooldowns, m.reserves, m.stats.reserves], [{}, {}, 0]);
  assert.ok(m.visitors.every(v => v.why === 'food'));
  assert.ok(m.nextArrivalAt > m.lastTick, 'an arrival is drawn from the real rates, not a fixed retry');
  const visits = m.stats.visits;
  E.advance(m, t + 6 * HOUR);
  assert.ok(m.stats.visits > visits);
});

test('locals: a home bird with nothing out for it still looks in now and then; trip birds do not', () => {
  const s = start(3, 'eastern_backyard');
  s.homeList.push('keel_billed_toucan');
  let t = T0;
  for (let i = 0; i < 20 * 24; i++) { t += HOUR; E.advance(s, t); E.actions.refillSeed(s, { seedId: 'mixed_seed' }, t); if (s.away) E.actions.dismissAway(s, {}, t); }
  // twenty days of plain mixed seed: every home bird has turned up, the toucan (orange halves only) never
  for (const b of BIRDS.filter(b => b.region === 'eastern_backyard' && !b.night)) assert.ok(s.journal[b.id]?.seenHome, `${b.id} looked in`);   // (no clock: no owls)
  assert.equal(s.journal.keel_billed_toucan, undefined);
  const row = E.visitChances(s).find(r => r.speciesId === 'pileated_woodpecker');
  assert.equal(row.why, 'local');
  assert.ok(Math.abs(row.rate - T.visitsPerHour[4] * T.localDraw) < 1e-9, 'a small share of its rate with its food out');
  assert.ok(s.visitors.every(v => ['food', 'scatter', 'decor', 'local'].includes(v.why)));
});
