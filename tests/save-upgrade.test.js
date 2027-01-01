// Save upgrades: hand-built saves in the shapes older versions wrote must load with nothing the player
// earned lost (purse, birds on the list, journal, photos, keepsakes), and the save slot rules must hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRD_BY_ID } from '../js/data/birds.js';
import { STAGE_BY_ID, VESSEL_BY_ID } from '../js/data/items.js';
import { SAVE_KEY, BACKUP_KEY, UPDATE_KEY, NEWER_KEY, CORRUPT_KEY, loadSave, readImport, writeImport, exportSave, summarize } from '../js/save.js';
import { noticeText } from '../js/settings.js';

const T0 = 1_790_000_000_000;
const MIN = 60000, HOUR = 3600000, DAY = 24 * HOUR;

function photo(id, speciesId, at, quality, extra = {}) { return { id, speciesId, at, pose: 'perched', spot: 'feeder', itemId: 'tray_feeder', quality, timeOfDay: 'day', ...extra }; }

// v1: the first public shape. No opening, no railing queue, no reserves/upgrades, no grants, a bare channel,
// photos without the `auto` flag, a pending keepsake gift.
function fixtureV1() {
  return {
    version: 1, createdAt: T0, lastTick: T0 + 3 * DAY, rng: 12345, nextId: 40,
    homeRegion: 'eastern_backyard',
    coins: 812, trinkets: 9, feathers: 3,
    owned: { tray_feeder: 1, phone_cam: 1, tube_feeder: 1, flower_box: 1 },
    pantry: { sunflower: 50 },
    porch: { feeder: { itemId: 'tube_feeder', seedId: 'sunflower', amount: 90 }, spots: ['flower_box', null, null] },
    homeList: ['black_capped_chickadee', 'mourning_dove', 'american_goldfinch', 'northern_cardinal', 'blue_jay', 'baltimore_oriole', 'ruby_throated_hummingbird', 'pileated_woodpecker'],
    visitors: [],
    cooldowns: { blue_jay: T0 + 3 * DAY + HOUR },
    gifts: [
      { id: 'g31', speciesId: 'northern_cardinal', at: T0 + 2 * DAY, coins: 7, trinkets: 0, feathers: 0, keepsake: null },
      { id: 'g32', speciesId: 'blue_jay', at: T0 + 2.5 * DAY, coins: 4, trinkets: 1, feathers: 0, keepsake: 'smooth_pebble' },
    ],
    journal: {
      black_capped_chickadee: { seenHome: true, visits: 31, firstSeenAt: T0 + HOUR, lastSeenAt: T0 + 2 * DAY, keepsakeAt: T0 + 2 * DAY, photos: [photo('p3', 'black_capped_chickadee', T0 + 3 * HOUR, 4), photo('p5', 'black_capped_chickadee', T0 + 5 * HOUR, 2)], photoCount: 6 },
      northern_cardinal: { seenHome: true, visits: 12, firstSeenAt: T0 + 2 * HOUR, lastSeenAt: T0 + 2 * DAY, keepsakeAt: null, photos: [photo('p9', 'northern_cardinal', T0 + 9 * HOUR, 3)], photoCount: 1 },
      blue_jay: { seenHome: true, visits: 4, firstSeenAt: T0 + 20 * HOUR, keepsakeAt: T0 + 2.5 * DAY, photos: [], photoCount: 0 },
    },
    channel: { started: true, name: 'Back Step TV', subscribers: 140, unclaimed: 12 },
    trip: null,
    stats: { visits: 47, missed: 3, photos: 7 },
    oldUnusedField: 'left over from v1',
  };
}
// v2: added the channel bank, grants and the trip log; a trip is under way.
function fixtureV2() {
  const s = fixtureV1();
  s.version = 2;
  s.lastTick = T0 + 6 * DAY;
  s.coins = 1530; s.trinkets = 22; s.feathers = 8;
  s.channel = { ...s.channel, subscribers: 420, bank: 33, bankAt: T0 + 6 * DAY - HOUR, footageMs: 5 * 60000, earned: 610, milestone: 1 };
  s.grants = { offers: [{ id: 'gr1', type: 'log_visits', params: { speciesId: 'northern_cardinal' }, goal: 5, reward: { coins: 60 } }], active: [], nextOfferAt: T0 + 7 * DAY, completed: 2 };
  s.trip = { regionId: 'english_hedgerow', startedAt: T0 + 6 * DAY - 2 * HOUR, endsAt: T0 + 6 * DAY + 2 * HOUR, cost: 135, ready: false, sightings: ['european_robin'] };
  s.tripLog = [{ regionId: 'pacific_coast', at: T0 + 4 * DAY, speciesId: 'dark_eyed_junco' }];
  s.homeList = [...s.homeList, 'dark_eyed_junco'];
  s.journal.dark_eyed_junco = { seenHome: true, seenAway: true, visits: 2, firstSeenAt: T0 + 4 * DAY, firstSeenAwayAt: T0 + 4 * DAY, keepsakeAt: null, photos: [photo('p30', 'dark_eyed_junco', T0 + 5 * DAY, 5, { auto: false })], photoCount: 1 };
  return s;
}
// v3: added reserves, upgrades, the opening, sighting plans and hidden birds. No railing queue yet.
function fixtureV3() {
  const s = fixtureV2();
  s.version = 3;
  s.lastTick = T0 + 9 * DAY;
  s.coins = 2210; s.trinkets = 41; s.feathers = 15;
  s.openingUntil = T0 + 2 * DAY;
  s.reserves = { eastern_backyard: 2 };
  s.upgrades = { flower_box: 1 };
  s.hidden = { mourning_dove: true };
  s.trip = { ...s.trip, startedAt: T0 + 9 * DAY - HOUR, endsAt: T0 + 9 * DAY + 3 * HOUR, plan: [{ speciesId: 'blue_tit', at: T0 + 9 * DAY + HOUR }], guide: false };
  s.nextArrivalAt = T0 + 9 * DAY + 60000;
  s.away = { from: T0 + 8 * DAY, to: T0 + 9 * DAY, visits: { northern_cardinal: 2 }, gifts: 3, coins: 20, trinkets: 1, feathers: 0, keepsakes: [], missed: 0 };
  return s;
}

const FIXTURES = { v1: fixtureV1, v2: fixtureV2, v3: fixtureV3 };

function keepsakesOf(s) {
  const fromJournal = Object.keys(s.journal).filter(id => s.journal[id].keepsakeAt).sort();
  const inGifts = s.gifts.filter(g => g.keepsake).map(g => g.keepsake).sort();
  return { fromJournal, inGifts };
}

for (const [name, make] of Object.entries(FIXTURES)) {
  test(`save upgrade ${name}: purse, birds, journal, photos and keepsakes all survive`, () => {
    const old = make();
    const s = E.migrate(JSON.parse(JSON.stringify(old)));
    assert.equal(s.version, E.VERSION);
    for (const c of ['coins', 'trinkets', 'feathers']) assert.equal(s[c], old[c], `${c} kept`);
    assert.equal(s.homeRegion, old.homeRegion);
    for (const id of old.homeList) assert.ok(s.homeList.includes(id), `${id} still on the home list`);
    for (const id of Object.keys(old.journal)) {
      const a = old.journal[id], b = s.journal[id];
      assert.ok(b, `journal page for ${id}`);
      assert.equal(b.visits, a.visits);
      assert.equal(b.firstSeenAt, a.firstSeenAt);
      assert.equal(b.keepsakeAt, a.keepsakeAt ?? null);
      assert.equal(b.photoCount, a.photoCount);
      assert.deepEqual(b.photos.map(p => [p.id, p.quality]), a.photos.map(p => [p.id, p.quality]));
      assert.equal(b.bestQuality, Math.max(0, ...a.photos.map(p => p.quality)));
    }
    assert.deepEqual(keepsakesOf(s), keepsakesOf(old));
    assert.deepEqual(s.gifts.map(g => [g.id, g.coins, g.trinkets, g.keepsake]), old.gifts.map(g => [g.id, g.coins, g.trinkets, g.keepsake]));
    assert.equal(s.channel.started, true);
    assert.equal(s.channel.name, old.channel.name);
    assert.ok(s.channel.subscribers >= old.channel.subscribers);
    // new fields arrive in a usable shape
    assert.ok(Array.isArray(s.waiting));
    assert.equal(typeof s.openingUntil, 'number');
    assert.ok(s.grants && Array.isArray(s.grants.offers));
    // the upgraded save plays on and survives a save/load round trip unchanged
    const events = E.advance(s, s.lastTick + 2 * HOUR);
    assert.ok(Array.isArray(events));
    const again = E.migrate(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(JSON.parse(JSON.stringify(again)), JSON.parse(JSON.stringify(s)));
  });
}

test('save upgrade v2/v3: a trip under way and the trip log survive; a v3 trip can still be finished', () => {
  const s2 = E.migrate(fixtureV2());
  assert.equal(s2.trip.regionId, 'english_hedgerow');
  assert.deepEqual(s2.trip.sightings, ['european_robin']);
  assert.equal(s2.tripLog.length, 1);
  const s3 = E.migrate(fixtureV3());
  assert.deepEqual(s3.reserves, { eastern_backyard: 2 });
  assert.deepEqual(s3.upgrades, { flower_box: 1 });
  assert.equal(s3.hidden.mourning_dove, true);
  E.advance(s3, s3.trip.endsAt + 1);
  const r = E.actions.finishTrip(s3, {}, s3.lastTick);
  assert.equal(r.ok, true, r.error);
  assert.ok(BIRD_BY_ID[r.speciesId] && BIRD_BY_ID[r.speciesId].region === 'english_hedgerow');
  assert.ok(s3.homeList.includes(r.speciesId));
});

function memoryStorage(init = {}, { failWrites = false } = {}) {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: k => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (failWrites) throw new Error('quota'); m.set(k, String(v)); }, removeItem: k => m.delete(k) };
}

test('save slot: the key never changes; an older save is backed up before it is rewritten', () => {
  assert.equal(SAVE_KEY, 'porchlight.save.v1');
  for (const make of Object.values(FIXTURES)) {
    const raw = JSON.stringify(make());
    const st = memoryStorage({ [SAVE_KEY]: raw });
    const r = loadSave(st, T0 + 20 * DAY);
    assert.equal(r.notice, 'upgraded');
    assert.equal(r.readOnly, false);
    assert.equal(st.getItem(BACKUP_KEY), raw, 'the original text is kept byte for byte');
    assert.equal(st.getItem(SAVE_KEY), raw, 'loading alone never rewrites the slot');
    assert.equal(r.state.coins, make().coins);
  }
  // a current-version save loads without a backup or a notice
  const cur = E.migrate(fixtureV3());
  const st = memoryStorage({ [SAVE_KEY]: JSON.stringify(cur) });
  const r = loadSave(st, T0 + 20 * DAY);
  assert.equal(r.notice, null);
  assert.equal(st.getItem(BACKUP_KEY), null);
  // no save at all: a fresh start, quietly
  const empty = loadSave(memoryStorage(), T0);
  assert.equal(empty.notice, null);
  assert.equal(empty.state.homeRegion, null);
});

test('save slot: an unreadable save is set aside under the corrupt key, never silently lost', () => {
  for (const raw of ['{"coins": 12, "homeRegion": "eastern_bac', 'null', '[1,2,3]', '"hello"', '{"hello":"world"}']) {
    const st = memoryStorage({ [SAVE_KEY]: raw });
    const r = loadSave(st, T0);
    assert.equal(r.notice, 'corrupt', raw);
    assert.equal(r.readOnly, false);
    assert.equal(st.getItem(CORRUPT_KEY), raw);
    assert.equal(r.state.homeRegion, null, 'a fresh porch');
  }
  // when even the copy cannot be written, the store must go read-only so the damaged save stays put
  const locked = memoryStorage({ [SAVE_KEY]: '{oops' }, { failWrites: true });
  const r = loadSave(locked, T0);
  assert.equal(r.notice, 'corrupt-unsaved');
  assert.equal(r.readOnly, true);
  assert.equal(locked.getItem(SAVE_KEY), '{oops');
});

test('export/import: a save survives the round trip; junk and porch-less saves are refused; import keeps a backup', () => {
  const s = E.migrate(fixtureV3());
  const text = exportSave(s);
  const r = readImport(text);
  assert.equal(r.ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(r.state)), JSON.parse(JSON.stringify(s)));
  assert.deepEqual(r.summary, summarize(s));
  assert.equal(r.summary.keepsakes, 2);
  assert.equal(r.summary.photos, 8);
  // older saves import too (and are upgraded on the way in)
  assert.equal(readImport(JSON.stringify(fixtureV1())).ok, true);
  for (const bad of ['', 'not json', '[]', '{"a":1}', JSON.stringify(E.createInitialState(T0))]) assert.equal(readImport(bad).ok, false, bad);
  const st = memoryStorage({ [SAVE_KEY]: 'the old save' });
  assert.equal(writeImport(st, r.state), true);
  assert.equal(st.getItem(BACKUP_KEY), 'the old save');
  assert.equal(JSON.parse(st.getItem(SAVE_KEY)).coins, s.coins);
});

test('export/import: the journal porch-notes ledger travels with the save to another phone', () => {
  const s = E.migrate(fixtureV3());
  const ledger = JSON.stringify({ v: 1, game: s.createdAt, b: { mourning_dove: { n: 12 } }, recap: null });
  const phoneA = memoryStorage({ [SAVE_KEY]: JSON.stringify(s), 'porchlight.journal.ledger': ledger });
  const text = exportSave(s, phoneA);
  const r = readImport(text);
  assert.equal(r.ok, true);
  assert.equal(r.state.porchlightExtras, undefined, 'the notes never leak into the game state');
  assert.deepEqual(r.extras, { 'porchlight.journal.ledger': ledger });
  const phoneB = memoryStorage({});
  assert.equal(writeImport(phoneB, r.state, r.extras), true);
  assert.equal(phoneB.getItem('porchlight.journal.ledger'), ledger);
  // a plain export (no notes yet) still round-trips, and junk extras are ignored
  assert.equal(readImport(exportSave(s, memoryStorage({}))).ok, true);
  const junk = readImport(JSON.stringify({ ...s, porchlightExtras: { 'porchlight.save.v1': 'x', 'porchlight.journal.ledger': 5 } }));
  assert.deepEqual(junk.extras, {});
});

test('import and "Put this one back": the first game returns with its porch notes', () => {
  const LEDGER = 'porchlight.journal.ledger';
  const notes = (s, id) => JSON.stringify({ v: 1, game: s.createdAt, b: { [id]: { n: 12 } }, recap: null });
  const mine = E.migrate(fixtureV3()), other = E.migrate({ ...fixtureV3(), createdAt: T0 + HOUR, coins: 5 });
  const st = memoryStorage({ [SAVE_KEY]: JSON.stringify(mine), [LEDGER]: notes(mine, 'mourning_dove') });
  assert.equal(writeImport(st, other, {}), true);
  st.setItem(LEDGER, notes(other, 'blue_jay'));   // an hour in the other game
  const kept = readImport(st.getItem(BACKUP_KEY));
  assert.equal(writeImport(st, kept.state, kept.extras), true);
  assert.equal(JSON.parse(st.getItem(SAVE_KEY)).coins, mine.coins);
  assert.equal(st.getItem(LEDGER), notes(mine, 'mourning_dove'));
  // and the other game's notes are in the copy kept now
  assert.equal(readImport(st.getItem(BACKUP_KEY)).extras[LEDGER], notes(other, 'blue_jay'));
});

test('an import that does not fit is refused, and nothing is changed', () => {
  const LEDGER = 'porchlight.journal.ledger';
  const mine = E.migrate(fixtureV3()), other = E.migrate({ ...fixtureV3(), createdAt: T0 + HOUR, coins: 5 });
  const slots = { [SAVE_KEY]: JSON.stringify(mine), [LEDGER]: 'my notes', [BACKUP_KEY]: JSON.stringify(E.migrate(fixtureV2())) };
  for (const full of [BACKUP_KEY, LEDGER, SAVE_KEY]) for (const kept of [true, false]) {
    const st = memoryStorage(slots);
    if (!kept) st.removeItem(BACKUP_KEY);
    const before = [...st.map].sort(), put = st.setItem;
    st.setItem = (k, v) => { if (k === full && v !== slots[k]) throw new Error('quota'); put(k, v); };   // the new text does not fit, the old one does
    assert.equal(writeImport(st, other, { [LEDGER]: 'their notes' }), false, `no room for ${full}`);
    assert.deepEqual([...st.map].sort(), before, `no room for ${full}`);
  }
});

test('a game that an import replaced stays kept when the game is updated', () => {
  const mine = E.migrate(fixtureV3()), other = { ...fixtureV2(), createdAt: T0 + HOUR, coins: 5 };
  const st = memoryStorage({ [SAVE_KEY]: JSON.stringify(mine) });
  writeImport(st, other, {});   // imported and played in an older version, then the update comes
  const old = st.getItem(SAVE_KEY);
  assert.equal(loadSave(st, T0 + 20 * DAY).notice, 'upgraded');
  assert.equal(readImport(st.getItem(BACKUP_KEY)).state.createdAt, mine.createdAt, 'the game from before the import');
  assert.equal(st.getItem(UPDATE_KEY), old, 'the text from before the update');
  // putting one of them back leaves the other alone
  const back = readImport(old);
  assert.equal(writeImport(st, back.state, back.extras, UPDATE_KEY), true);
  assert.equal(readImport(st.getItem(BACKUP_KEY)).state.createdAt, mine.createdAt);
});

test('a save from a newer version is set aside whole before this version drops what it does not know', () => {
  const s = E.migrate(fixtureV3());
  const met = (birds, version = E.VERSION) => JSON.stringify({ ...s, version, journal: { ...s.journal, ...Object.fromEntries(birds.map(id => [id, { seenHome: true, visits: 9, photos: [], photoCount: 0 }])) } });
  // new birds usually come without a new save version
  for (const text of [met(['moon_owl']), met(['moon_owl'], E.VERSION + 1), JSON.stringify({ ...s, version: E.VERSION + 1 }), JSON.stringify({ ...s, homeList: [...s.homeList, 'moon_owl'] })]) {
    const st = memoryStorage({ [SAVE_KEY]: text });
    const r = loadSave(st, T0 + 20 * DAY);
    assert.equal(r.notice, 'newer');
    assert.match(noticeText(r.notice), /set aside/);
    assert.equal(st.getItem(NEWER_KEY), text);
    assert.equal(readImport(text).newer, true);
    // what is left of it plays on without another word, and the next update comes: the whole save is still there
    st.setItem(SAVE_KEY, JSON.stringify(r.state));
    assert.equal(loadSave(st, T0 + 21 * DAY).notice, null);
    st.setItem(SAVE_KEY, JSON.stringify({ ...r.state, version: E.VERSION - 1 }));
    assert.equal(loadSave(st, T0 + 22 * DAY).notice, 'upgraded');
    assert.equal(st.getItem(NEWER_KEY), text);
  }
  // a second one, without the first one's bird, does not take its place either
  const st = memoryStorage({ [SAVE_KEY]: met(['moon_owl']) });
  loadSave(st, T0);
  st.setItem(SAVE_KEY, met(['sun_owl'])); loadSave(st, T0);
  assert.equal(st.getItem(NEWER_KEY), met(['moon_owl']));
  assert.equal(st.getItem(BACKUP_KEY), met(['sun_owl']));
});

test('a damaged journal entry or list does not pass for a newer version', () => {
  const s = E.migrate(fixtureV3());
  for (const damage of [{ journal: { ...s.journal, x1: { visits: 2 }, '': { visits: 1 }, undefined: null, junk: 'text' } }, { homeList: [...s.homeList, null, 7, 'NaN', {}] }, { journal: null }, { homeList: null }]) {
    const st = memoryStorage({ [SAVE_KEY]: JSON.stringify({ ...s, ...damage }) });
    assert.equal(loadSave(st, T0 + 20 * DAY).notice, null);
    assert.equal(st.getItem(NEWER_KEY), null);
  }
});

test('a newer save that cannot be set aside stays as it is, and the player hears why nothing is saved', () => {
  const s = E.migrate(fixtureV3()), text = JSON.stringify({ ...s, homeList: [...s.homeList, 'moon_owl'] });
  const full = memoryStorage({ [SAVE_KEY]: text }, { failWrites: true });
  const r = loadSave(full, T0 + 20 * DAY);
  assert.equal(r.readOnly, true);
  assert.match(noticeText(r.notice), /no room/);
  assert.equal(full.getItem(SAVE_KEY), text);
});

test('save upgrade: owned furniture, its spot and the feeder setup carry over', () => {
  const s = E.migrate(fixtureV1());
  assert.equal(s.owned.flower_box, 1);
  assert.equal(s.owned.tube_feeder, 1);
  assert.deepEqual(s.porch.spots.slice(0, 1), ['flower_box']);
  assert.equal(s.porch.feeder.itemId, 'tube_feeder');
  assert.equal(s.porch.feeder.seedId, 'sunflower');
  assert.equal(s.pantry.sunflower, 50);
});

test('save upgrade: an Eastern Backyard player from before the Carolina wren gets it (and the 2026-12-22 and 2026-12-23 birds) on the home list, nobody else does', () => {
  // a current-version save written before the 49th bird existed: 8 Eastern Backyard birds + a trip bird, one bird hidden
  const NEW = ['carolina_wren', 'tufted_titmouse', 'downy_woodpecker', 'white_breasted_nuthatch', 'eastern_bluebird', 'american_robin', 'red_bellied_woodpecker', 'indigo_bunting', 'white_throated_sparrow', 'red_winged_blackbird', 'rose_breasted_grosbeak', 'eastern_screech_owl'];
  const cur = E.migrate(fixtureV3());
  const before = JSON.parse(JSON.stringify(cur));
  before.homeList = before.homeList.filter(id => !NEW.includes(id));
  before.hidden = { mourning_dove: true };
  assert.equal(before.homeList.length, 9);
  const s = E.migrate(JSON.parse(JSON.stringify(before)));
  assert.equal(s.version, E.VERSION);
  assert.deepEqual(s.homeList, [...before.homeList, ...NEW], 'old order kept, the new home birds appended');
  assert.deepEqual(s.hidden, { mourning_dove: true }, 'the show/hide list is untouched and the wren is allowed to visit');
  assert.equal(E.birdStatus(s, 'carolina_wren').enabled, true);
  assert.equal(s.journal.carolina_wren, undefined, 'not marked as seen: the player still gets to discover it');
  assert.equal(E.journalCompletion(s).byRegion.eastern_backyard.total, 20);
  // it actually turns up on the old porch
  let t = s.lastTick;
  E.actions.placeItem(s, { itemId: 'tray_feeder' }, t);
  for (let i = 0; i < 60 && !s.journal.carolina_wren?.seenHome; i++) {
    E.actions.refillSeed(s, { seedId: 'mixed_seed' }, t);
    t += 2 * HOUR; E.advance(s, t);
    if (s.away) E.actions.dismissAway(s, {}, t);
    E.actions.collectGifts(s, {}, t);
  }
  assert.ok(s.journal.carolina_wren?.seenHome, 'the wren visits an upgraded Eastern Backyard porch');
  // a player whose home is elsewhere only meets it by travelling
  const away = JSON.parse(JSON.stringify(before));
  away.homeRegion = 'pacific_coast';
  away.homeList = ['dark_eyed_junco', 'house_finch'];
  away.hidden = {};
  const p = E.migrate(away);
  assert.ok(!p.homeList.includes('carolina_wren'));
  assert.ok(E.tripOptions(p).find(o => o.regionId === 'eastern_backyard').missing.includes('carolina_wren'));
});

// v4: the passive-income channel (ad money banked into a 12-hour jar), seed bags kept in a pantry with no shelves.
test('save upgrade v4 -> v5: the channel keeps its name, fans and jar; seed stock stays in the pantry; streaming works', () => {
  const old = fixtureV3();
  old.version = 4;
  old.lastTick = T0 + 12 * DAY;
  old.pantry = { sunflower: 650, nyjer: 300, mealworms: 40 };
  old.channel = { started: true, name: 'Back Step TV', startedAt: T0 + HOUR, subscribers: 1300, unclaimed: 31.2, bank: 20, bankAt: T0 + 12 * DAY - 3 * HOUR, milestone: 7, footageMs: 40 * HOUR, earned: 2400 };
  const s = E.migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(s.version, E.VERSION);
  assert.ok(E.VERSION >= 5);
  const c = s.channel;
  assert.deepEqual([c.started, c.name, c.subscribers, c.milestone, c.earned, c.footageMs], [true, 'Back Step TV', 1300, 7, 2400, 40 * HOUR]);
  // the jar: 20 banked + 3 h of 0.3 x sqrt(1300) coins, the same as the old game would have shown
  const jar = 20 + 0.3 * Math.sqrt(1300) * 3;
  assert.ok(Math.abs(c.bank - jar) < 1e-6, `${c.bank} vs ${jar}`);
  assert.equal(E.channelInfo(s).unclaimed, Math.floor(jar));
  assert.equal(E.actions.claimChannel(s, {}, s.lastTick).coins, Math.floor(jar));
  // every seed unit is still in the pantry; a pantry fuller than the kitchen shelf gets the seed bins
  assert.deepEqual(s.pantry, old.pantry);
  assert.equal(s.pantryLevel, 1);
  assert.ok(E.pantryInfo(s).capacity >= 990);
  // a loyal channel keeps every stage its audience already earned
  assert.deepEqual(Object.keys(c.stages).sort(), ['garden_buffet', 'log_table', 'stump_spread', 'tray']);
  assert.equal(c.stage, 'garden_buffet');
  assert.equal(c.live, null); assert.equal(c.recap, null);
  assert.equal(c.layout.length, 12);
  // and it streams
  c.layout = c.layout.map((_, i) => ({ seedId: i < 6 ? 'sunflower' : 'mixed_seed', scoops: 3 }));
  const live = E.actions.goLive(s, {}, s.lastTick);
  assert.equal(live.ok, true, live.error);
  assert.equal(s.pantry.sunflower, 650 - 6 * 3 * 18);
  E.advance(s, s.lastTick + 2 * DAY);
  assert.ok(s.channel.recap && s.channel.recap.guestCount > 0);
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(s))))), JSON.parse(JSON.stringify(s)));
  // a v1 channel with only an `unclaimed` figure keeps it too
  const v1 = E.migrate(fixtureV1());
  assert.equal(v1.channel.bank, 12);
  assert.equal(v1.pantryLevel, 0);
  assert.deepEqual(v1.pantry, { sunflower: 50 });
  // garbage stream state is repaired, never thrown on
  const junk = JSON.parse(JSON.stringify(s));
  junk.channel.live = { stage: 'tray', spots: [{ cell: { seedId: 'gravel' } }, 'x', null, { cell: { treatId: 'grub_log' }, units: 'lots', left: -3 }], birds: [{ speciesId: 'dodo' }], clips: 'none' };
  junk.channel.layout = 'nope'; junk.channel.stages = { moon_base: 1 }; junk.pantryLevel = 99; junk.treats = { grub_log: 400, cake: 2 };
  const fixed = E.migrate(junk);
  assert.equal(fixed.channel.live.spots.filter(Boolean).length, 1);
  assert.deepEqual(fixed.channel.live.birds, []);
  assert.equal(fixed.pantryLevel, 3);
  assert.deepEqual(fixed.treats, { grub_log: 9 });
  assert.ok(Array.isArray(fixed.channel.layout));
  E.advance(fixed, fixed.lastTick + DAY);
  assert.equal(fixed.channel.live, null);
});

// v5: a stream on air in the first livestream shape (one bird per species, no hops, no chat log).
test('save upgrade v5 -> v6: a stream on air keeps running with flocks and hops', () => {
  const s0 = E.createInitialState(T0, 9);
  E.actions.chooseHome(s0, { regionId: 'eastern_backyard' }, T0);
  let t = T0; while (!s0.stats.visits) { t += 1000; E.advance(s0, t); }
  E.actions.startChannel(s0, { name: 'Old Rail' }, t);
  E.actions.goLive(s0, {}, t);
  E.advance(s0, t + 10 * MIN);
  const old = JSON.parse(JSON.stringify(s0));
  old.version = 5;
  const L = old.channel.live;
  L.birds = [{ speciesId: 'mourning_dove', spot: 1, at: t + 9 * MIN, until: t + 14 * MIN, poseSeed: 7 }];
  for (const k of ['seq', 'quietFrom', 'log', 'cost', 'flockClips']) delete L[k];
  const s = E.migrate(old);
  assert.equal(s.version, E.VERSION);
  assert.ok(E.VERSION >= 6);
  assert.equal(s.channel.name, 'Old Rail');
  const b = s.channel.live.birds[0];
  assert.deepEqual([b.speciesId, b.spot, b.landedAt, b.hopAt, typeof b.id], ['mourning_dove', 1, t + 9 * MIN, null, 'number']);
  assert.deepEqual(s.channel.live.log, []);
  const info = E.streamInfo(s, s.lastTick);
  assert.equal(info.birds.length, 1);
  E.advance(s, s.lastTick + 2 * DAY);
  assert.equal(s.channel.live, null);
  assert.ok(s.channel.recap.guestCount > 1);
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(s))))), JSON.parse(JSON.stringify(s)));
});

// v6: a stream on air from before the snack fund and the wrap-up rule; the channel and pantry must carry over untouched.
test('save upgrade v6 -> v7: a stream on air keeps running, earns the snack fund from here on and wraps up on its scraps', () => {
  const s0 = E.createInitialState(T0, 19);
  E.actions.chooseHome(s0, { regionId: 'eastern_backyard' }, T0);
  let t = T0; while (!s0.stats.visits) { t += 1000; E.advance(s0, t); }
  E.actions.startChannel(s0, { name: 'Six Rail' }, t);
  s0.coins = 2000; s0.channel.subscribers = 140; s0.channel.bank = 37.5;
  E.actions.buyItem(s0, { itemId: 'sunflower', size: 'sack' }, t);
  E.actions.buyItem(s0, { itemId: 'nyjer' }, t);
  E.actions.setStreamLayout(s0, { spots: [{ seedId: 'sunflower', scoops: 1 }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'sunflower', scoops: 1 }, { seedId: 'suet_cake', scoops: 3 }] }, t);
  assert.equal(E.actions.goLive(s0, { autoBuy: true }, t).ok, true);
  E.advance(s0, t + 20 * MIN);
  const old = JSON.parse(JSON.stringify(s0));
  old.version = 6;
  for (const k of ['fed', 'snack', 'ads', 'scrapsAt']) delete old.channel.live[k];
  old.channel.recap = { id: 's1', stage: 'tray', startedAt: t - DAY, endedAt: t - DAY + 5 * HOUR, durationMs: 5 * HOUR, reason: 'eaten', peak: 9, guestCount: 40, guests: { mourning_dove: 40 }, species: 1,
    missed: 0, subs: 6, coins: 20, bonus: { coins: 5, feathers: 0 }, total: 25, bestClip: null, clips: [], layout: [null, null, null, null], units: 80, returned: {}, treatsBack: {}, appeal: 0.8, cost: 0, seen: true };
  const pantry = { ...old.pantry };
  const s = E.migrate(old);
  assert.equal(s.version, E.VERSION);
  assert.ok(E.VERSION >= 7);
  assert.deepEqual([s.channel.name, s.channel.subscribers, s.channel.bank, s.channel.milestone], ['Six Rail', old.channel.subscribers, old.channel.bank, old.channel.milestone]);
  assert.deepEqual(s.pantry, pantry, 'the pantry is untouched');
  assert.deepEqual([s.channel.live.fed, s.channel.live.snack, s.channel.live.ads, s.channel.live.scrapsAt], [0, 0, 0, null]);
  assert.equal(s.channel.recap.snack, undefined, 'an old recap card is kept as it was');
  E.advance(s, s.lastTick + 2 * DAY);
  const r = s.channel.recap;
  assert.equal(s.channel.live, null);
  assert.ok(r.snack > 0 && r.fed > 0, 'the snack fund paid for what was eaten after the upgrade');
  assert.ok(['scraps', 'eaten', 'quiet'].includes(r.reason));
  assert.equal(r.net, r.total - r.used);
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(s))))), JSON.parse(JSON.stringify(s)));
  // a v6 stream already down to its last dish starts wrapping up on load instead of idling for hours
  const tail = JSON.parse(JSON.stringify(old));
  tail.channel.live.spots.forEach((x, i) => { if (x && i < 3) x.left = 0; });
  const s2 = E.migrate(tail);
  assert.equal(s2.channel.live.scrapsAt, s2.lastTick + E.TUNING.stream.scrapsMs);
  E.advance(s2, s2.lastTick + E.TUNING.stream.scrapsMs + MIN);
  assert.equal(s2.channel.live, null);
  assert.ok(['scraps', 'eaten', 'quiet'].includes(s2.channel.recap.reason));
});

// v7: no feeder-cam rig yet (no vessels, decor, locations or critters); a stream on air must keep running at the backyard.
test('save upgrade v7 -> v9: the channel gets a starter kit and rigs, a stream on air keeps running, junk is repaired', () => {
  const s0 = E.createInitialState(T0, 23);
  E.actions.chooseHome(s0, { regionId: 'eastern_backyard' }, T0);
  let t = T0; while (!s0.stats.visits) { t += 1000; E.advance(s0, t); }
  E.actions.startChannel(s0, { name: 'Seven Rail' }, t);
  s0.coins = 3000; s0.channel.subscribers = 80;
  assert.equal(E.actions.unlockStage(s0, { stageId: 'log_table' }, t).ok, true);
  E.actions.setStreamLayout(s0, { stageId: 'log_table', spots: [{ seedId: 'mixed_seed', scoops: 2 }, null, { seedId: 'mixed_seed', scoops: 1 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }, { seedId: 'mixed_seed', scoops: 3 }] }, t);
  assert.equal(E.actions.goLive(s0, { autoBuy: true }, t).ok, true);
  E.advance(s0, t + 15 * MIN);
  const old = JSON.parse(JSON.stringify(s0));
  old.version = 7;
  const c = old.channel;
  for (const k of ['rigs', 'kit', 'location', 'locations', 'sign']) delete c[k];
  for (const k of ['vessels', 'roofs', 'decor', 'loc', 'sign', 'critters', 'critN', 'critAt', 'crit']) delete c.live[k];
  const layout = JSON.parse(JSON.stringify(c.layout));
  const live = JSON.parse(JSON.stringify(c.live));
  const s = E.migrate(old);
  assert.equal(s.version, E.VERSION);
  assert.ok(E.VERSION >= 8);
  const ch = s.channel;
  assert.deepEqual([ch.name, ch.subscribers, ch.stage], ['Seven Rail', c.subscribers, 'log_table']);
  assert.equal(ch.location, 'backyard');
  assert.deepEqual(ch.locations, { backyard: 1 });
  assert.equal(ch.sign, '');
  // the kit holds at least the default vessels of every unlocked setup, and every unlocked setup has a full rig
  for (const id of Object.keys(ch.stages)) {
    const st = STAGE_BY_ID[id], r = ch.rigs[id];
    assert.equal(r.vessels.length, st.slots.length);
    assert.equal(r.decor.length, st.decor.length);
    const need = {};
    for (const v of r.vessels) if (v) need[v] = (need[v] || 0) + 1;
    for (const [v, n] of Object.entries(need)) assert.ok((ch.kit.vessels[v] || 0) >= n, `${v} x${n} in the kit`);
  }
  // v9 simplified the Mossy Log (two small vessels on the branch and a four-nook canoe instead of three and three):
  // the food follows its vessel, the canoe's new fourth nook is heaped like its neighbour, the third back pot is gone
  assert.deepEqual(ch.layout, [layout[0], layout[1], layout[3], layout[4], layout[5], layout[5]], 'the stage layout is carried over vessel by vessel');
  // the stream on air carries on in the backyard, its food on the same vessels, no critter scheduled mid-stream
  const L = s.channel.live;
  assert.equal(L.loc, 'backyard');
  assert.deepEqual(L.vessels, ['clay_pot', 'clay_pot', 'bark_canoe'], 'the two back pots and the canoe it went live with');
  assert.equal(L.critAt, null);
  assert.equal(L.crit, null);
  assert.equal(L.critters, 0);
  assert.deepEqual(L.spots.map(x => x && x.left), [live.spots[0], live.spots[1], live.spots[3], live.spots[4], live.spots[5], null].map(x => x && x.left), 'the food out is untouched');
  E.advance(s, s.lastTick + 2 * DAY);
  assert.equal(s.channel.live, null);
  assert.equal(s.channel.recap.loc, 'backyard');
  assert.equal(s.channel.recap.critters, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(s))))), JSON.parse(JSON.stringify(s)), 'migrating twice changes nothing');
  // a v8 save with junk in it is repaired, not lost
  const junk = JSON.parse(JSON.stringify(s));
  junk.channel.kit = { vessels: { bark_canoe: -4, plastic_tub: 3, river_dish: 99 }, decor: { moss_tuft: 1, neon_sign: 1 } };
  junk.channel.rigs = { tray: { vessels: ['plastic_tub', 'clay_pot'], roofs: ['nobody', null], decor: ['neon_sign'] }, nowhere: {} };
  junk.channel.location = 'the_moon'; junk.channel.locations = { the_moon: 1 };
  junk.channel.sign = 'x'.repeat(200);
  const fixed = E.migrate(junk);
  const fc = fixed.channel;
  assert.equal(fc.location, 'backyard');
  assert.deepEqual(fc.locations, { backyard: 1 });
  assert.ok(fc.sign.length <= 24);
  assert.equal(fc.kit.decor.neon_sign, undefined);
  assert.equal(fc.kit.vessels.plastic_tub, undefined);
  assert.ok(fc.kit.vessels.river_dish <= 4);
  assert.ok(fc.kit.vessels.bark_canoe >= 1, 'the starter vessels are given back');
  assert.equal(fc.rigs.nowhere, undefined);
  for (const id of Object.keys(fc.stages)) {
    const st = STAGE_BY_ID[id], r = fc.rigs[id];
    assert.equal(r.vessels.length, st.slots.length);
    r.vessels.forEach((v, k) => assert.ok(v === null || VESSEL_BY_ID[v].size === st.slots[k].size));
    r.roofs.forEach(b => assert.ok(b === null || BIRD_BY_ID[b]));
  }
  assert.equal(E.streamForecast(fixed).reason ?? null, E.streamForecast(fixed).reason ?? null);
});

test('save upgrade v8 -> v9: big setups with fewer slots keep every vessel, the food and a stream on air (nothing lost)', () => {
  const s0 = E.createInitialState(T0, 29);
  E.actions.chooseHome(s0, { regionId: 'eastern_backyard' }, T0);
  let t = T0; while (!s0.stats.visits) { t += 1000; E.advance(s0, t); }
  E.actions.startChannel(s0, { name: 'Eight Rail' }, t);
  s0.coins = 50000; s0.trinkets = 500; s0.feathers = 50; s0.channel.subscribers = 6000;
  for (const id of ['log_table', 'stump_spread', 'garden_buffet', 'grand_banquet']) assert.equal(E.actions.unlockStage(s0, { stageId: id }, t).ok, true);
  for (const v of ['frog_bowl', 'gourd_lantern', 'roof_hopper', 'coconut_cup', 'walnut_row']) E.actions.buyVessel(s0, { vesselId: v }, t);
  for (const d of ['wildflowers', 'mushrooms', 'acorns', 'pebble_stack']) assert.equal(E.actions.buyDecor(s0, { decorId: d }, t).ok, true);
  s0.pantry = { sunflower: 300, nyjer: 300 }; s0.treats = { grub_log: 2 };
  assert.equal(E.actions.goLive(s0, { autoBuy: true }, t).ok, true);
  const old = JSON.parse(JSON.stringify(s0));
  old.version = 8;
  const c = old.channel;
  const kitBefore = JSON.parse(JSON.stringify(c.kit));
  // the v8 Forest Banquet: owl, canoe (4), totem | frog, turtle (4), fox (4), gourd = 16 nooks; decor on 1 front + 4 back spots
  const v8Vessels = ['owl_basket', 'bark_canoe', 'roof_hopper', 'frog_bowl', 'turtle_basin', 'fox_trough', 'gourd_lantern'];
  c.rigs.grand_banquet = { vessels: v8Vessels, roofs: [null, null, 'mourning_dove', null, null, null, null], decor: ['wildflowers', 'mushrooms', 'acorns', 'pebble_stack', 'moss_tuft'] };
  c.rigs.garden_buffet = { vessels: ['coconut_cup', 'roof_hopper', 'seashell_dish', 'coconut_cup', 'walnut_row', 'hedgehog_log'], roofs: [null, null, null, null, null, null], decor: [null, null, null, 'acorns', null, null] };
  const sun = n => ({ seedId: 'sunflower', scoops: n }), nyj = { seedId: 'nyjer', scoops: 2 }, mix = { seedId: 'mixed_seed', scoops: 3 };
  c.stage = 'grand_banquet';
  c.layout = [sun(1), mix, mix, mix, mix, sun(2), { treatId: 'grub_log' }, sun(3), sun(3), mix, mix, nyj, nyj, mix, mix, nyj];
  // a stream on air on the v8 banquet: grub log on the frog 75% left, nyjer on the gourd with 20 units left, birds on the frog, the gourd and the turtle
  const L0 = c.live;
  L0.stage = 'grand_banquet';
  L0.vessels = v8Vessels.slice(); L0.roofs = [null, null, null, null, null, null, null]; L0.decor = ['wildflowers', null, null, null, 'moss_tuft'];
  L0.spots = c.layout.map(cell => ({ cell, units: cell.treatId ? 40 : 22 * cell.scoops, left: cell.treatId ? 30 : 20 }));
  L0.birds = [6, 15, 7].map((spot, k) => ({ id: k + 1, speciesId: 'blue_jay', spot, at: t, landedAt: t, until: t + 5 * MIN, hopAt: null, poseSeed: 1 }));
  L0.seq = 3;
  const pantryBefore = { ...old.pantry }, treatsBefore = { ...old.treats };
  const s = E.migrate(old);
  const ch = s.channel;
  assert.equal(s.version, E.VERSION);
  assert.deepEqual(ch.kit, kitBefore, 'every vessel card and decor piece is still owned');
  const st = STAGE_BY_ID.grand_banquet;
  assert.equal(ch.rigs.grand_banquet.vessels.length, st.slots.length);
  assert.deepEqual(ch.rigs.grand_banquet.vessels, ['owl_basket', 'bark_canoe', 'roof_hopper', 'turtle_basin', 'fox_trough'], 'each vessel kept its layer and size where a slot is left');
  assert.equal(ch.rigs.grand_banquet.roofs[2], 'mourning_dove', 'the carved roof bird moves with its hopper');
  assert.deepEqual(ch.rigs.grand_banquet.decor, ['wildflowers', null, 'mushrooms', 'acorns'], 'decor keeps its layer');
  assert.equal(ch.rigs.garden_buffet.vessels.length, STAGE_BY_ID.garden_buffet.slots.length);
  for (const id of Object.keys(ch.rigs)) { const r = ch.rigs[id], need = {}; for (const v of r.vessels) if (v) need[v] = (need[v] || 0) + 1; for (const [v, n] of Object.entries(need)) assert.ok(ch.kit.vessels[v] >= n, `${id}: ${v} x${n} is owned`); }
  // the plan: food follows its vessel; the frog's treat and the gourd's nyjer have no nook any more
  assert.equal(ch.layout.length, st.n);
  assert.deepEqual(ch.layout.slice(0, 6), [sun(1), mix, mix, mix, mix, sun(2)]);
  assert.deepEqual(ch.layout.slice(6), [sun(3), sun(3), mix, mix, nyj, nyj, mix, mix]);
  // the stream on air: its food is where its vessels went; what found no nook went back to the pantry and the treat shelf
  const L = ch.live;
  assert.ok(L, 'the stream is still on air');
  assert.equal(L.spots.length, st.n);
  assert.deepEqual(L.vessels, ['owl_basket', 'bark_canoe', 'roof_hopper', 'turtle_basin', 'fox_trough']);
  assert.deepEqual(L.decor, ['wildflowers', null, 'moss_tuft', null]);
  assert.equal(L.spots[6].cell.seedId, 'sunflower');
  assert.equal(s.pantry.nyjer, (pantryBefore.nyjer || 0) + 20, 'the nyjer left on the gourd went back to the pantry');
  assert.equal(s.treats.grub_log, (treatsBefore.grub_log || 0) + 1, 'the grub log (75% left) went back on the shelf');
  assert.deepEqual(L.birds.map(b => b.spot), [6], 'the birds on vessels that are gone flew off; the one on the turtle stayed');
  E.advance(s, s.lastTick + 2 * DAY);
  assert.equal(s.channel.live, null, 'the migrated stream runs to its end');
  assert.ok(s.channel.recap && s.channel.recap.vessels.length === st.slots.length);
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(s))))), JSON.parse(JSON.stringify(s)), 'migrating twice changes nothing');
  // and a v8 save that is not live, on the Woodland Buffet, keeps its plan
  const old2 = JSON.parse(JSON.stringify(old));
  old2.channel.live = null; old2.channel.stage = 'garden_buffet';
  old2.channel.layout = [sun(1), sun(1), nyj, nyj, mix, mix, mix, mix, sun(2), sun(2), sun(2), sun(2)];
  const s2 = E.migrate(old2);
  assert.equal(s2.channel.layout.length, STAGE_BY_ID.garden_buffet.n);
  assert.ok(s2.channel.layout.filter(Boolean).length >= 10, 'a setup with fewer slots still comes out well filled');
  assert.deepEqual(s2.channel.kit, kitBefore);
  assert.equal(E.streamForecast(s2).reason, null);
});

// v10: before expeditions. A game with trips behind it, a trip under way and an unread away recap.
test('save upgrade v10 -> v11: expeditions start empty; the trip, the recap and the purse carry over; expeditions open after five trips', () => {
  const s0 = E.createInitialState(T0, 31);
  E.actions.chooseHome(s0, { regionId: 'eastern_backyard' }, T0);
  E.actions.refillSeed(s0, {}, T0);
  s0.coins = 2000; s0.feathers = 4; s0.stats.trips = 5;
  // a v10 trip (the old kind: a timer while home keeps running)
  s0.trip = { regionId: 'pacific_coast', startedAt: T0, endsAt: T0 + 4.5 * HOUR, cost: 180, guide: false, ready: false,
    plan: [{ speciesId: 'stellers_jay', at: T0 + HOUR }, { speciesId: 'annas_hummingbird', at: T0 + 3 * HOUR }].filter(p => BIRD_BY_ID[p.speciesId]), sightings: [] };
  E.advance(s0, T0 + 2 * HOUR);
  const old = JSON.parse(JSON.stringify(s0));
  old.version = 10;
  for (const k of ['homeStash', 'tripReturn', 'inviteHalves']) delete old[k];
  for (const k of ['expedition', 'expeditions', 'expeditionLog']) delete old[k];
  if (old.away) { delete old.away.expeditionSightings; delete old.away.expeditionReady; }
  const raw = JSON.stringify(old);
  const st = memoryStorage({ [SAVE_KEY]: raw });
  const r = loadSave(st, T0 + 2 * HOUR);
  assert.equal(r.notice, 'upgraded');
  assert.equal(st.getItem(BACKUP_KEY), raw);
  const s = r.state;
  assert.equal(s.version, E.VERSION);
  assert.ok(E.VERSION >= 11);
  assert.deepEqual([s.coins, s.feathers, s.stats.trips], [s0.coins, 4, 5]);
  assert.deepEqual(s.trip, s0.trip);
  assert.equal(s.expedition, null);
  assert.deepEqual(s.expeditionLog, []);
  assert.deepEqual(s.expeditions.hokkaido_marsh, { trips: 0, clues: 0, lead: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null });
  if (s.away) assert.deepEqual([s.away.expeditionSightings, s.away.expeditionReady], [[], false]);
  assert.equal(E.expeditionsUnlocked(s), true);
  assert.equal(E.actions.startExpedition(s, { expeditionId: 'hokkaido_marsh' }, s.lastTick).error, 'trip_in_progress');
  E.advance(s, s.trip.endsAt);
  assert.equal(E.actions.finishTrip(s, {}, s.lastTick).ok, true);
  assert.equal(E.actions.startExpedition(s, { expeditionId: 'hokkaido_marsh' }, s.lastTick).ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(E.migrate(JSON.parse(JSON.stringify(s))))), JSON.parse(JSON.stringify(s)), 'migrating twice changes nothing');
});
