// Porch views: every home region has its classic view and two more. A view only changes the scenery, every view has
// its own seasons, the classic view draws exactly as it always did, and the save keeps the player's pick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { backdropSVG, porchLayersSVG, seasonFxSVG, seasonsFor, SCENERY_REGIONS, SCENERY_VIEWS, TIMES_OF_DAY } from '../js/art/scenery.js';
import { VIEWS, VIEWS_BY_REGION, VIEW_BY_ID, viewOf, pickViewId } from '../js/data/views.js';
import { REGIONS } from '../js/data/birds.js';
import * as E from '../js/engine.js';
import { viewPickerHTML } from '../js/screens/travel.js';
import { SAVE_KEY, loadSave, exportSave, readImport } from '../js/save.js';

const T0 = Date.UTC(2027, 0, 5, 12);
const norm = (s) => s.replace(/\b(pbs|cb|cn|cs)\d+/g, '$1#');
function assertClean(svg, what) {
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${what}: one whole <svg>`);
  assert.ok(!/NaN|undefined|Infinity/.test(svg), `${what}: no NaN / undefined / Infinity`);
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${what}: no duplicate ids`);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), `${what}: url(#${ref}) points at a def in the same SVG`);
}
const others = VIEWS.filter((v) => v.id !== v.region);

test('views: three per home region, the classic one first, and every other view has its own art', () => {
  assert.deepEqual(Object.keys(VIEWS_BY_REGION).sort(), REGIONS.map((r) => r.id).sort());
  for (const r of REGIONS) {
    const vs = VIEWS_BY_REGION[r.id];
    assert.equal(vs.length, 3, r.id);
    assert.equal(vs[0].id, r.id, `${r.id}: the classic view keeps the region's id`);
    for (const v of vs) { assert.ok(v.name && v.blurb, v.id); assert.equal(VIEW_BY_ID[v.id], v); }
  }
  assert.deepEqual([...SCENERY_VIEWS].sort(), others.map((v) => v.id).sort(), 'art for exactly the non-classic views');
  assert.equal(viewOf('eastern_backyard', 'eastern_woods'), 'eastern_woods');
  assert.equal(viewOf('eastern_backyard', 'pacific_redwoods'), 'eastern_backyard', "another region's view is the classic");
  assert.equal(pickViewId('eastern_backyard', 'eastern_backyard'), null);
  assert.equal(pickViewId('eastern_backyard', 'nope'), null);
  assert.equal(pickViewId('pacific_coast', 'pacific_mountain'), 'pacific_mountain');
});

test('views: the classic view (or an unknown or foreign view id) draws the region exactly as before', () => {
  for (const r of SCENERY_REGIONS) for (const timeOfDay of ['day', 'night']) {
    const plain = norm(backdropSVG(r, { timeOfDay, season: seasonsFor(r)[0] }));
    for (const view of [r, 'not-a-view', others.find((v) => v.region !== r).id, undefined, null]) {
      assert.equal(norm(backdropSVG(r, { timeOfDay, season: seasonsFor(r)[0], view })), plain, `${r}/${timeOfDay}/${view}`);
    }
    assert.ok(!plain.includes('data-view'));
  }
});

test('views: every view x season x time of day renders cleanly, with the porch, as the view alone and as a photo', () => {
  const items = [{ id: 'porch_swing', spot: 0 }, { id: 'lantern', spot: 1 }, { id: 'wind_chime', spot: 5 }];
  for (const v of others) for (const season of [undefined, ...seasonsFor(v.region)]) for (const timeOfDay of TIMES_OF_DAY) {
    const tag = `${v.id}/${season}/${timeOfDay}`;
    const full = backdropSVG(v.region, { view: v.id, timeOfDay, season, items });
    assertClean(full, `${tag} backdrop`);
    assert.match(full, new RegExp(`data-view="${v.id}"`));
    assertClean(backdropSVG(v.region, { view: v.id, timeOfDay, season, porch: false, foreground: false }), `${tag} view`);
    assertClean(backdropSVG(v.region, { view: v.id, timeOfDay, season, porch: false }), `${tag} photo background`);
    const fx = seasonFxSVG(v.region, { view: v.id, season, timeOfDay });
    assertClean(fx, `${tag} overlay`);
    assert.ok(!/<rect/.test(fx), `${tag}: the overlay stays see-through`);
    assert.ok((fx.match(/class="sfx-fall/g) || []).length < 40, `${tag}: a light overlay`);
  }
});

test('views: each view is its own picture, and the porch in front stays the region\'s', () => {
  for (const r of SCENERY_REGIONS) {
    const looks = VIEWS_BY_REGION[r].map((v) => norm(backdropSVG(r, { view: v.id, porch: false, foreground: false })).replace(/ data-view="[^"]*"/, ''));
    assert.equal(new Set(looks).size, 3, `${r}: three different views`);
    for (const v of VIEWS_BY_REGION[r]) {
      const views = v.id === r ? undefined : v.id;
      // the view's size and scale are the porch's: no view draws outside the shared design box
      assert.match(backdropSVG(r, { view: views }), /viewBox="0 0 390 560"/);
    }
  }
  // porch layers take no view: the porch is the region's whatever is beyond it
  const L = porchLayersSVG({ regionId: 'eastern_backyard', season: 'winter', view: 'eastern_woods' });
  const L0 = porchLayersSVG({ regionId: 'eastern_backyard', season: 'winter' });
  assert.equal(norm(L.floor + L.frame), norm(L0.floor + L0.frame));
});

test('views: every season of every view has a look of its own, by day and by night', () => {
  const look = (v, season, timeOfDay) => norm(backdropSVG(v.region, { view: v.id, season, timeOfDay, porch: false, foreground: false })).replace(/ data-season="[^"]*"/, "");
  for (const v of others) for (const timeOfDay of ['day', 'night']) {
    const seasons = seasonsFor(v.region);
    const seen = new Set(seasons.map((s) => look(v, s, timeOfDay)));
    assert.equal(seen.size, seasons.length, `${v.id}/${timeOfDay}: each season has its own look`);
  }
});

test('views: rendering is deterministic', () => {
  for (const v of others) {
    const season = seasonsFor(v.region)[0];
    assert.equal(norm(backdropSVG(v.region, { view: v.id, season, timeOfDay: 'dusk' })), norm(backdropSVG(v.region, { view: v.id, season, timeOfDay: 'dusk' })));
    assert.equal(seasonFxSVG(v.region, { view: v.id, season }), seasonFxSVG(v.region, { view: v.id, season }));
  }
});

test('engine: a new home can start with any of its views, and a bad view id is the classic one', () => {
  const s = E.createInitialState(T0, 3);
  assert.equal(s.homeView, null);
  assert.ok(E.actions.chooseHome(s, { regionId: 'pacific_coast', viewId: 'pacific_redwoods' }, T0).ok);
  assert.equal(s.homeView, 'pacific_redwoods');
  assert.equal(E.homeViewOf(s), 'pacific_redwoods');
  const s2 = E.createInitialState(T0, 3);
  E.actions.chooseHome(s2, { regionId: 'pacific_coast', viewId: 'eastern_woods' }, T0);
  assert.equal(s2.homeView, null, "another region's view is not taken");
  assert.equal(E.homeViewOf(s2), 'pacific_coast');
  const s3 = E.createInitialState(T0, 3);
  E.actions.chooseHome(s3, { regionId: 'desert_canyon' }, T0);
  assert.equal(s3.homeView, null);
  assert.equal(E.homeViewOf(E.createInitialState(T0, 3)), null, 'no home, no view');
});

test('engine: changing the view is free and changes nothing else', () => {
  const s = E.createInitialState(T0, 5);
  E.actions.chooseHome(s, { regionId: 'english_hedgerow' }, T0);
  const before = JSON.parse(JSON.stringify(s));
  const r = E.actions.setView(s, { viewId: 'hedgerow_seaside' }, T0);
  assert.ok(r.ok);
  assert.equal(s.homeView, 'hedgerow_seaside');
  assert.ok(r.events.some((e) => e.type === 'viewChanged' && e.viewId === 'hedgerow_seaside' && e.from === 'english_hedgerow'));
  const after = JSON.parse(JSON.stringify(s));
  delete after.homeView; delete before.homeView;
  assert.deepEqual(after, before, 'same purse, birds, porch and clock');
  assert.equal(E.actions.setView(s, { viewId: 'hedgerow_seaside' }, T0).error, 'same_view');
  assert.equal(E.actions.setView(s, { viewId: 'eastern_woods' }, T0).error, 'unknown_view');
  assert.equal(E.actions.setView(s, { viewId: 'nope' }, T0).error, 'unknown_view');
  assert.ok(E.actions.setView(s, { viewId: 'english_hedgerow' }, T0).ok, 'back to the classic view');
  assert.equal(s.homeView, null);
  assert.equal(E.actions.setView(E.createInitialState(T0), { viewId: 'english_hedgerow' }, T0).error, 'no_home');
  assert.deepEqual(E.viewOptions(s).map((v) => [v.id, v.current]), [['english_hedgerow', true], ['hedgerow_village', false], ['hedgerow_seaside', false]]);
  assert.deepEqual(E.viewOptions(s, 'outback_station').map((v) => v.current), [true, false, false]);
});

test('engine: moving house picks a view of the new region (its classic one by default)', () => {
  const s = E.createInitialState(T0, 9);
  E.actions.chooseHome(s, { regionId: 'english_hedgerow', viewId: 'hedgerow_village' }, T0);
  s.coins = 100000;
  assert.ok(E.actions.moveHome(s, { regionId: 'eastern_backyard', viewId: 'eastern_shore' }, T0 + 1000).ok);
  assert.equal(s.homeView, 'eastern_shore');
  assert.ok(E.actions.moveHome(s, { regionId: 'outback_station' }, T0 + 2000).ok);
  assert.equal(s.homeView, null, 'no view picked: the classic view, never the old region\'s');
  assert.ok(E.actions.moveHome(s, { regionId: 'desert_canyon', viewId: 'hedgerow_seaside' }, T0 + 3000).ok);
  assert.equal(s.homeView, null);
});

test('save: the view survives a save and load; older saves and bad values get the classic view', () => {
  const s = E.createInitialState(T0, 11);
  E.actions.chooseHome(s, { regionId: 'rainforest_lodge', viewId: 'rainforest_volcano' }, T0);
  const back = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(back.homeView, 'rainforest_volcano');
  const old = JSON.parse(JSON.stringify(s)); delete old.homeView;
  assert.equal(E.migrate(old).homeView, null, 'a save from before views');
  for (const bad of ['eastern_woods', 'rainforest_lodge', 42, {}, 'x']) assert.equal(E.migrate({ ...old, homeView: bad }).homeView, null, String(bad));
  assert.equal(E.migrate({ ...old, homeRegion: undefined, homeView: 'rainforest_volcano' }).homeView, null, 'no home, no view');
});

test('save: the player\'s own bird names and the chosen view both survive saving, loading, import, a view change and a move', () => {
  const s = E.createInitialState(T0, 13);
  assert.ok(E.actions.chooseHome(s, { regionId: 'eastern_backyard', viewId: 'eastern_shore' }, T0).ok);
  const id = 'northern_cardinal';
  s.journal[id] = { ...(s.journal[id] || {}), seenHome: true, visits: 9, firstSeenAt: T0, photos: [], photoCount: 0, looks: { m: true, f: true } };
  assert.ok(E.actions.renameBird(s, { speciesId: id, sex: 'm', name: 'Big Red' }, T0).ok);
  assert.ok(E.actions.renameBird(s, { speciesId: id, sex: 'f', name: 'Rosa' }, T0).ok);
  const check = (st, view, why) => {
    assert.equal(st.homeView, view, why + ': view');
    assert.deepEqual(st.journal[id].nick, { m: 'Big Red', f: 'Rosa' }, why + ': names');
  };
  // stored and read back the way the app does it
  const store = new Map();
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  storage.setItem(SAVE_KEY, JSON.stringify(s));
  const loaded = loadSave(storage, T0 + 1000);
  check(loaded.state, 'eastern_shore', 'load');
  // copied to another phone
  const imp = readImport(exportSave(loaded.state, storage));
  assert.ok(imp.ok);
  check(imp.state, 'eastern_shore', 'import');
  // a view change keeps the names, a move keeps them and takes the new region's view
  const t = imp.state;
  assert.ok(E.actions.setView(t, { viewId: 'eastern_woods' }, t.lastTick).ok);
  check(t, 'eastern_woods', 'setView');
  t.coins = 1e6;
  assert.ok(E.actions.moveHome(t, { regionId: 'pacific_coast', viewId: 'pacific_mountain' }, t.lastTick).ok);
  check(E.migrate(JSON.parse(JSON.stringify(t))), 'pacific_mountain', 'move, then save and load');
});

test('screens: the picker shows each view of the region once, the chosen one pressed', () => {
  const html = viewPickerHTML('eastern_backyard', 'eastern_woods');
  assert.equal((html.match(/data-view="/g) || []).length, 3);
  assert.match(html, /aria-checked="true" data-view="eastern_woods"/);
  assert.equal((html.match(/aria-checked="true"/g) || []).length, 1);
  assert.match(viewPickerHTML('eastern_backyard', 'pacific_redwoods'), /aria-checked="true" data-view="eastern_backyard"/, 'a foreign view falls back to the classic');
  assert.doesNotMatch(html, /undefined|null/);
});
