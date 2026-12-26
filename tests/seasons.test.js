// Seasons and rare plumages (v12, Monti 2026-12-23: "lets do seasons and rare plumage").
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID } from '../js/data/birds.js';
import { MIGRANT_MONTHS, SEASON_LOOKS, RARE_LOOKS, REGION_CLIMATE } from '../js/data/seasons.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const JAN = Date.UTC(2027, 0, 15, 12), JUL = Date.UTC(2027, 6, 15, 12);

const setFeeder = (s, itemId, seedId, t = s.lastTick) => {
  assert.equal(E.actions.buyItem(s, { itemId }, t).ok, true);
  assert.equal(E.actions.placeItem(s, { itemId }, t).ok, true);
  assert.equal(E.actions.refillSeed(s, { seedId, autoBuy: true }, t).ok, true);
};
function home(t, regionId = 'eastern_backyard', seed = 7) {
  const s = E.createInitialState(t, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, t).ok, true);
  s.openingUntil = 0;   // an established porch: rare birds at their full rate
  s.coins = 1e6; s.trinkets = 1e5; s.feathers = 500;
  return s;
}
const rateOf = (s, id, t) => E.visitChances(s, t).find(r => r.speciesId === id)?.rate || 0;

test('seasons: every region has a climate; north, south and tropics turn on the right months', () => {
  for (const r of ['eastern_backyard', 'pacific_coast', 'desert_canyon', 'english_hedgerow', 'rainforest_lodge', 'outback_station']) assert.ok(REGION_CLIMATE[r], r);
  assert.equal(E.seasonOf('eastern_backyard', JAN), 'winter');
  assert.equal(E.seasonOf('eastern_backyard', JUL), 'summer');
  assert.equal(E.seasonOf('outback_station', JAN), 'summer');
  assert.equal(E.seasonOf('outback_station', JUL), 'winter');
  assert.equal(E.seasonOf('rainforest_lodge', JAN), 'green');   // the Caribbean slope: wettest in December and January
  assert.equal(E.seasonOf('rainforest_lodge', Date.UTC(2027, 2, 15)), 'dry');
  assert.equal(E.seasonOf('rainforest_lodge', JUL), 'green');
  assert.equal(E.seasonOf('english_hedgerow', Date.UTC(2027, 9, 3)), 'fall');
  const info = E.seasonInfo('eastern_backyard', Date.UTC(2026, 11, 23));
  assert.equal(info.name, 'Winter');
  assert.deepEqual([info.next.id, info.next.at], ['spring', Date.UTC(2027, 2, 1)]);
});

test('migrants: out of their months they come at the straggler share; in season at full rate; everyone else all year', () => {
  for (const [id, m] of Object.entries(MIGRANT_MONTHS)) { assert.ok(BIRD_BY_ID[id], id); assert.equal(m.length, 12); assert.ok(m.every(x => x >= 0 && x <= 1)); }
  const sJ = home(JAN), sY = home(JUL);
  for (const s of [sJ, sY]) setFeeder(s, 'nectar_feeder', 'nectar');
  const jan = rateOf(sJ, 'ruby_throated_hummingbird', JAN), jul = rateOf(sY, 'ruby_throated_hummingbird', JUL);
  assert.ok(jul > 0);
  assert.ok(Math.abs(jan / jul - E.TUNING.season.straggler) < 1e-9, `${jan} vs ${jul}`);
  // a year-round bird does not care: always present, and level with the other year-round regulars in every month (its
  // absolute rate can still rise in summer, when a winter visitor on the same seed, the white-throated sparrow, has left
  // and the porch's traffic is shared among fewer birds)
  const tJ = home(JAN), tY = home(JUL);
  assert.equal(E.presenceOf('black_capped_chickadee', JAN), 1);
  assert.equal(E.presenceOf('black_capped_chickadee', JUL), 1);
  const lvl = (s, t) => rateOf(s, 'black_capped_chickadee', t) / rateOf(s, 'mourning_dove', t);
  assert.ok(rateOf(tJ, 'black_capped_chickadee', JAN) > 0);
  assert.ok(Math.abs(lvl(tJ, JAN) - lvl(tY, JUL)) < 1e-9);
  const info = E.migrantInfo('ruby_throated_hummingbird', JAN);
  assert.deepEqual([info.away, info.back, info.from, info.to], [true, Date.UTC(2027, 4, 1), 4, 8]);
  assert.equal(E.migrantInfo('blue_jay', JAN), null);
  // the waxwing is the other way round: a winter bird
  assert.equal(E.presenceOf('bohemian_waxwing', JAN), 1);
  assert.equal(E.presenceOf('bohemian_waxwing', JUL), 0);
});

test('seasons: one long jump across month and season boundaries gives exactly the same game as small steps', () => {
  const t0 = Date.UTC(2027, 1, 20, 8);
  const a = home(t0, 'pacific_coast', 11), b = home(t0, 'pacific_coast', 11);
  for (const s of [a, b]) setFeeder(s, 'hopper_feeder', 'sunflower', t0);
  const end = t0 + 20 * DAY;
  E.advance(a, end);
  for (let t = t0; t < end; t += 37 * MIN) E.advance(b, t);
  E.advance(b, end);
  const strip = s => JSON.stringify({ ...s, away: null });
  assert.equal(strip(a), strip(b));
});

test('seasons: the season turns in every time zone, also where dusk, night or morning starts at that very moment', () => {
  // the calendar turns at 0:00 UTC: 8 PM in New York, 5 PM in Los Angeles (summer time) and 8 AM in Perth, when the porch's time of day changes too
  for (const [region, month, tz, season] of [['eastern_backyard', 5, 240, 'summer'], ['eastern_backyard', 11, 300, 'winter'], ['pacific_coast', 8, 420, 'fall'], ['outback_station', 11, -480, 'summer'], ['english_hedgerow', 5, -60, 'summer']]) {
    const turn = Date.UTC(2027, month, 1), start = () => { const s = home(turn - 30 * HOUR + 123457, region); E.setTimeZone(s, tz); return s; };
    const live = start(), seen = [];
    for (let t = live.lastTick + 5 * MIN; t < turn + HOUR; t += 5 * MIN) for (const ev of E.advance(live, t)) if (ev.type === 'seasonTurned') seen.push([ev.season, ev.at]);
    assert.deepEqual(seen, [[season, turn]], `${region}, live`);
    const away = start();
    E.advance(away, turn + 33 * HOUR);
    assert.equal(away.away.season, season, `${region}, after being away`);
  }
  // and the time of day still changes at that moment: at 8 PM in New York the owls' draw starts anew at the night rate
  const s = home(Date.UTC(2027, 5, 1) - 1000);
  E.setTimeZone(s, 240);
  s.homeList.push('eastern_screech_owl');
  const before = s.nextNightAt = Date.UTC(2027, 5, 3);
  E.advance(s, Date.UTC(2027, 5, 1));
  assert.notEqual(s.nextNightAt, before);
});

test('seasons: the season turning and a migrant coming back are events, and the away recap keeps them', () => {
  const t0 = Date.UTC(2027, 1, 27, 9);
  const s = home(t0);
  const seen = [];
  let t = t0;
  for (let i = 0; i < 8; i++) { t += HOUR; for (const ev of E.advance(s, t)) seen.push(ev.type === 'seasonTurned' ? ev.season : ''); E.actions.refillSeed(s, {}, t); }
  assert.ok(!seen.includes('spring'));
  // jump past March 1st in one away step
  E.advance(s, Date.UTC(2027, 2, 2, 9));
  assert.equal(s.away.season, 'spring');
  E.actions.dismissAway(s, {}, s.lastTick);
  // the hummingbird was last here in the autumn: its first visit in May is "back for the season"
  const s2 = home(Date.UTC(2027, 4, 10, 9));
  s2.journal.ruby_throated_hummingbird = { ...s2.journal.ruby_throated_hummingbird, seenHome: true, visits: 4, firstSeenAt: Date.UTC(2026, 6, 1), lastSeenAt: Date.UTC(2026, 8, 20) };
  setFeeder(s2, 'nectar_feeder', 'nectar');
  let back = null;
  for (let i = 0, u = s2.lastTick; i < 24 * 12 * 20 && !back; i++) {
    u += 5 * MIN;
    for (const ev of E.advance(s2, u)) if (ev.type === 'migrantBack') back = ev;
    E.actions.refillSeed(s2, { autoBuy: true }, u);
  }
  assert.ok(back && back.speciesId === 'ruby_throated_hummingbird' && back.awayMs > 60 * DAY, JSON.stringify(back));
});

test('trips: on a stay in January the summer migrants hardly come; in July they are as likely as any bird', () => {
  const count = t => {
    let n = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = home(t, 'english_hedgerow', seed);
      assert.equal(E.actions.startTrip(s, { regionId: 'eastern_backyard', lengthId: '1d' }, t).ok, true);
      E.advance(s, t + 23 * HOUR);
      for (const id of ['ruby_throated_hummingbird', 'baltimore_oriole']) n += s.journal[id]?.awayVisits || 0;   // their visits there
    }
    return n;
  };
  const jan = count(JAN), jul = count(JUL);
  assert.ok(jul > 4 * jan, `jan ${jan} jul ${jul}`);
});

test('grants: never ask to log visits of a bird that is away for the season', () => {
  const s = home(JAN);
  for (let i = 0; i < 400; i++) {
    const t = JAN + i * 4 * HOUR;
    E.advance(s, t);
    for (const g of s.grants.offers) if (g.type === 'log_visits') assert.ok(E.presenceOf(g.params.speciesId, t) >= 0.5, g.params.speciesId);
    s.grants.offers = [];
  }
});

test('seasonal looks: winter goldfinches (males and females), spangled starlings, eclipse fairywrens', () => {
  for (const [id, sl] of Object.entries(SEASON_LOOKS)) { assert.ok(BIRD_BY_ID[id], id); assert.equal(sl.months.length, 12); }
  const tally = (id, t) => { const c = {}; for (let k = 0; k < 4000; k++) { const l = E.lookOf(id, (k * 2654435761) >>> 0, t) || 'm'; c[l] = (c[l] || 0) + 1; } return c; };
  const gJ = tally('american_goldfinch', JAN), gY = tally('american_goldfinch', JUL);
  assert.ok(gJ.w > 1800 && gJ.wf > 1800 && !gJ.m && !gJ.f, JSON.stringify(gJ));
  assert.ok(!gY.w && !gY.wf && gY.m > 1800 && gY.f > 1800, JSON.stringify(gY));
  // her winter look is still the female's: the journal files it as 'f'
  assert.ok(E.femaleLook('wf') && E.femaleLook('f') && !E.femaleLook('w') && !E.femaleLook(''));
  assert.equal(tally('common_starling', JAN).w, 4000);
  assert.equal(tally('common_starling', JUL).w, undefined);
  const fw = tally('splendid_fairywren', Date.UTC(2027, 4, 15));   // austral autumn: some males in eclipse, some still blue
  assert.ok(fw.e > 900 && fw.m > 500 && fw.f > 1800, JSON.stringify(fw));
  // without a time (old callers) there is no seasonal look
  assert.ok(!Object.keys(tally('american_goldfinch')).includes('w'));
});

test('seasonal looks: a winter visit records the look in the journal and raises newLook once', () => {
  const s = home(JAN, 'eastern_backyard', 3);
  let t = JAN, newW = 0;
  for (let i = 0; i < 2000 && !s.journal.american_goldfinch?.looks?.w; i++) {
    t += 5 * MIN;
    for (const ev of E.advance(s, t)) if (ev.type === 'newLook' && ev.look === 'w') newW++;
    if (i % 12 === 0) E.actions.refillSeed(s, {}, t);
  }
  assert.equal(s.journal.american_goldfinch.looks.w, true);
  assert.ok(newW <= 1);
  const st = E.birdStatus(s, 'american_goldfinch');
  assert.deepEqual([st.looks.w, st.seasonLook.variant, st.seasonLook.label], [true, 'w', 'winter']);
});

test('rare looks: one look per species, rolled from the poseSeed at about the tuned chance', () => {
  for (const id of Object.keys(RARE_LOOKS)) assert.ok(BIRD_BY_ID[id], id);
  assert.equal(E.rareLookOf('northern_cardinal'), 'yellow');
  assert.equal(E.rareLookOf('blue_jay'), 'leucistic');
  for (const b of [BIRD_BY_ID.black_capped_chickadee, BIRD_BY_ID.pileated_woodpecker]) {
    const N = 300000;
    let n = 0;
    for (let k = 0; k < N; k++) if (E.rareOf(b.id, (k * 2654435761 + 12345) >>> 0)) n++;
    const want = N * E.TUNING.rare.chance[b.rarity - 1];
    assert.ok(Math.abs(n - want) < 5 * Math.sqrt(want), `${b.id}: ${n} vs ${want}`);
  }
});

test('rare looks: a rare visitor stays longer, leaves a golden feather, and its first photo pays a bonus once', () => {
  const s = home(JUL, 'eastern_backyard', 21);
  E.TUNING.rare.chance = E.TUNING.rare.chance.map(c => c * 40);   // make one turn up quickly
  try {
    let t = JUL, rare = null;
    const evs = [];
    for (let i = 0; i < 5000 && !rare; i++) {
      t += 2 * MIN;
      for (const ev of E.advance(s, t)) { evs.push(ev); if (ev.type === 'rareArrived') rare = ev; }
      if (i % 30 === 0) E.actions.refillSeed(s, {}, t);
    }
    assert.ok(rare, 'a rare visitor came');
    const v = s.visitors.find(x => x.id === rare.visitorId);
    assert.equal(v.morph, E.rareLookOf(v.speciesId));
    assert.ok(v.leaveAt - v.arrivedAt > E.TUNING.stayMs[0] * (1 - E.TUNING.shyStay * BIRD_BY_ID[v.speciesId].shy));
    assert.equal(s.journal[v.speciesId].rare.seen, 1);
    assert.equal(rare.first, true);
    const r1 = E.actions.takePhoto(s, { visitorId: v.id }, t);
    assert.equal(r1.ok, true);
    assert.equal(r1.rareFirst, true);
    assert.equal(r1.photo.morph, v.morph);
    assert.ok(r1.events.some(ev => ev.type === 'rarePhoto' && ev.reward.feathers === E.TUNING.rare.photoFeathers));
    assert.equal(s.journal[v.speciesId].rare.photo.morph, v.morph);
    if (s.visitors.includes(v) && v.photos < E.TUNING.maxShots) {
      const r2 = E.actions.takePhoto(s, { visitorId: v.id }, t + 1000);
      if (r2.ok) assert.ok(!r2.events.some(ev => ev.type === 'rarePhoto'), 'the bonus is paid once');
    }
    // it leaves a golden feather when it goes in its own time
    const gifts0 = s.gifts.length;
    const leaveAt = s.visitors.find(x => x.id === v.id)?.leaveAt;
    if (leaveAt && leaveAt > t + 2000) {
      E.advance(s, leaveAt + 1);
      const g = s.gifts.slice(gifts0).find(x => x.speciesId === v.speciesId);
      assert.ok(g && g.feathers >= 1, 'a golden feather');
    }
    // with the chance raised 40-fold another species may also turn up rare while this one stays: count what was seen
    const rareSeen = Object.values(s.journal).filter(j => j.rare && j.rare.seen > 0).length;
    assert.ok(rareSeen >= 1);
    assert.equal(E.journalCompletion(s).rare, rareSeen);
    assert.equal(E.journalCompletion(s).rarePhotos, 1);
  } finally { E.TUNING.rare.chance = E.TUNING.rare.chance.map(c => c / 40); }
});

test('rare looks: never during the scripted opening, and a casual month brings a few', () => {
  const t0 = JUL;
  const s = E.createInitialState(t0, 99);
  E.actions.chooseHome(s, { regionId: 'outback_station' }, t0);
  let t = t0, early = 0, total = 0;
  for (let i = 0; i < 30 * 4; i++) {
    t += 6 * HOUR;
    const evs = E.advance(s, t);
    if (s.away) { total += (s.away.rareVisits || []).length; if (t - t0 <= 6 * HOUR) early += s.away.rareVisits.length; E.actions.dismissAway(s, {}, t); }
    for (const ev of evs) if (ev.type === 'rareArrived') total++;
    E.actions.collectGifts(s, {}, t);
    E.actions.refillSeed(s, {}, t);
  }
  assert.equal(early, 0);
  assert.ok(total >= 1 && total <= 40, `${total} rare visitors in a month`);
});

test('save upgrade v11 -> v12: journal rare records and seasonal looks are kept or repaired; junk never throws', () => {
  const s = home(JAN);
  E.advance(s, JAN + 6 * HOUR);
  const old = JSON.parse(JSON.stringify(s));
  old.version = 11;
  old.journal.blue_jay = { seenHome: true, visits: 3, firstSeenAt: JAN, lastSeenAt: JAN, photos: [], photoCount: 0, bestQuality: 0, looks: { m: true, f: false },
    rare: { look: 'yellow', firstAt: JAN + HOUR, seen: 'x', photo: { speciesId: 'blue_jay', quality: 9, morph: 'pied' } } };
  old.journal.american_goldfinch = { ...(old.journal.american_goldfinch || {}), seenHome: true, visits: 2, looks: { m: true, f: false, w: true } };
  old.journal.mourning_dove = { seenHome: true, visits: 1, looks: { m: true }, rare: 'junk', photos: [{ quality: 3, morph: 'yellow', speciesId: 'mourning_dove' }] };
  old.visitors = (old.visitors || []).map(v => ({ ...v, morph: 'nonsense' }));
  old.away = { visits: {}, rareVisits: [{ speciesId: 'blue_jay', morph: 'x' }, { speciesId: 'nope' }], migrantsBack: ['blue_jay', 'baltimore_oriole'], season: 'monsoon' };
  const m = E.migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(m.version, E.VERSION);
  assert.deepEqual(m.journal.blue_jay.rare, { look: 'leucistic', firstAt: JAN + HOUR, seen: 1, photo: { speciesId: 'blue_jay', quality: 5, morph: 'leucistic' } });
  assert.equal(m.journal.american_goldfinch.looks.w, true);
  assert.equal(m.journal.mourning_dove.rare, undefined);
  assert.equal(m.journal.mourning_dove.photos[0].morph, undefined);
  for (const v of m.visitors) assert.equal(v.morph, undefined);
  assert.deepEqual(m.away.rareVisits, [{ speciesId: 'blue_jay', morph: 'leucistic', first: false }]);
  assert.deepEqual(m.away.migrantsBack, ['baltimore_oriole']);
  assert.equal(m.away.season, null);
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(m))), m, 'stable');
  for (const junk of [null, 5, 'x', { journal: { blue_jay: { rare: { firstAt: NaN } } } }]) assert.doesNotThrow(() => E.migrate(junk));
});
