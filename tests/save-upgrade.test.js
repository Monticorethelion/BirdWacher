// Save upgrades: hand-built saves in the shapes older versions wrote must load with nothing the player
// earned lost (purse, birds on the list, journal, photos, keepsakes), and the save slot rules must hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRD_BY_ID } from '../js/data/birds.js';
import { SAVE_KEY, BACKUP_KEY, CORRUPT_KEY, loadSave, readImport, writeImport, exportSave, summarize } from '../js/save.js';

const T0 = 1_790_000_000_000;
const HOUR = 3600000, DAY = 24 * HOUR;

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

test('save upgrade: owned furniture, its spot and the feeder setup carry over', () => {
  const s = E.migrate(fixtureV1());
  assert.equal(s.owned.flower_box, 1);
  assert.equal(s.owned.tube_feeder, 1);
  assert.deepEqual(s.porch.spots.slice(0, 1), ['flower_box']);
  assert.equal(s.porch.feeder.itemId, 'tube_feeder');
  assert.equal(s.porch.feeder.seedId, 'sunflower');
  assert.equal(s.pantry.sunflower, 50);
});
