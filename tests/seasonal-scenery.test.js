// The porch view follows the real season: every region x season x time of day renders cleanly, no season still
// looks exactly like the porch always did, and every season of every region has a look of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  backdropSVG, porchLayersSVG, porchSVG, seasonFxSVG, seasonsFor, SEASONS, SEASON_FX_CSS, SCENERY_REGIONS, TIMES_OF_DAY,
} from '../js/art/scenery.js';
import { REGION_CLIMATE, SEASON_BY_MONTH } from '../js/data/seasons.js';

// ids carry a call counter (unique per call), so compare drawings with it taken out
const norm = (s) => s.replace(/\b(pbs|cb|cn|cs)\d+/g, '$1#');
function assertClean(svg, what) {
  assert.ok(svg.startsWith('<svg'), `${what}: starts with <svg`);
  assert.ok(svg.endsWith('</svg>'), `${what}: ends with </svg>`);
  assert.ok(!/NaN|undefined|Infinity/.test(svg), `${what}: no NaN / undefined / Infinity`);
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${what}: no duplicate ids`);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), `${what}: url(#${ref}) points at a def in the same SVG`);
}

test('seasons: the ids, and which regions use which', () => {
  assert.deepEqual(SEASONS, ['winter', 'spring', 'summer', 'fall', 'dry', 'green']);
  for (const r of SCENERY_REGIONS) {
    const used = new Set(SEASON_BY_MONTH[REGION_CLIMATE[r]]);
    assert.deepEqual(new Set(seasonsFor(r)), used, `${r} draws exactly the seasons its calendar uses`);
  }
  assert.deepEqual(seasonsFor('rainforest_lodge'), ['dry', 'green']);
  assert.deepEqual(seasonsFor('outback_station'), ['winter', 'spring', 'summer', 'fall']);
});

test('seasons: every region x season x time of day renders cleanly (backdrop, porch layers, porch, overlay)', () => {
  const items = [{ id: 'porch_swing', spot: 0 }, { id: 'lantern', spot: 1 }, { id: 'wind_chime', spot: 5 }];
  for (const r of SCENERY_REGIONS) for (const season of seasonsFor(r)) for (const timeOfDay of TIMES_OF_DAY) {
    const tag = `${r}/${season}/${timeOfDay}`;
    const full = backdropSVG(r, { timeOfDay, season, items });
    assertClean(full, `${tag} backdrop`);
    assert.match(full, new RegExp(`data-season="${season}"`));
    assertClean(backdropSVG(r, { timeOfDay, season, porch: false, foreground: false }), `${tag} view`);
    assertClean(backdropSVG(r, { timeOfDay, season, porch: false }), `${tag} photo background`);
    const L = porchLayersSVG({ regionId: r, timeOfDay, season, items });
    assertClean(L.floor, `${tag} porch floor`); assertClean(L.frame, `${tag} porch frame`);
    assertClean(porchSVG({ regionId: r, timeOfDay, season, items }), `${tag} porch`);
    assertClean(seasonFxSVG(r, { season, timeOfDay }), `${tag} overlay`);
  }
});

test('seasons: no season draws the porch exactly as before', () => {
  for (const r of SCENERY_REGIONS) for (const timeOfDay of TIMES_OF_DAY) {
    const plain = norm(backdropSVG(r, { timeOfDay }));
    assert.equal(norm(backdropSVG(r, { timeOfDay, season: undefined })), plain, `${r}/${timeOfDay}: season undefined`);
    assert.equal(norm(backdropSVG(r, { timeOfDay, season: 'not-a-season' })), plain, `${r}/${timeOfDay}: an unknown season is ignored`);
    assert.ok(!plain.includes('data-season'));
    const L0 = porchLayersSVG({ regionId: r, timeOfDay }), L1 = porchLayersSVG({ regionId: r, timeOfDay, season: undefined });
    assert.equal(norm(L1.floor + L1.frame), norm(L0.floor + L0.frame));
  }
  // a season with no recipe (an English summer) is still the default look
  const strip = (s) => norm(s).replace(/ data-season="[^"]*"/, '');
  assert.equal(strip(backdropSVG('english_hedgerow', { season: 'summer' })), norm(backdropSVG('english_hedgerow')));
});

test('seasons: the seasons really look different', () => {
  const look = (r, season, timeOfDay = 'day') => norm(backdropSVG(r, { timeOfDay, season }));
  for (const r of SCENERY_REGIONS) {
    for (const timeOfDay of ['day', 'night']) {
      const seen = new Set(seasonsFor(r).map((s) => look(r, s, timeOfDay)));
      assert.equal(seen.size, seasonsFor(r).length, `${r}/${timeOfDay}: each season has its own look`);
    }
  }
  assert.notEqual(look('eastern_backyard', 'winter'), look('eastern_backyard', 'summer'));
  assert.notEqual(look('eastern_backyard', 'winter', 'night'), look('eastern_backyard', 'summer', 'night'));
  assert.notEqual(look('rainforest_lodge', 'green'), look('rainforest_lodge', 'dry'));
  // snow on the Eastern porch rail and eave in winter, none in summer
  const winterPorch = norm(porchSVG({ regionId: 'eastern_backyard', season: 'winter' }));
  assert.notEqual(winterPorch, norm(porchSVG({ regionId: 'eastern_backyard', season: 'summer' })));
  const lw = porchLayersSVG({ regionId: 'eastern_backyard', season: 'winter' }), ls = porchLayersSVG({ regionId: 'eastern_backyard', season: 'summer' });
  assert.notEqual(norm(lw.floor), norm(ls.floor).replace(' data-season="summer"', ' data-season="winter"'), 'snow on the rail');
  assert.ok(lw.frame.length > ls.frame.length + 1000, 'snow and icicles on the eave');
});

test('seasons: rendering is deterministic', () => {
  for (const [r, season] of [['eastern_backyard', 'winter'], ['english_hedgerow', 'spring'], ['outback_station', 'spring'], ['rainforest_lodge', 'green']]) {
    assert.equal(norm(backdropSVG(r, { season, timeOfDay: 'dawn' })), norm(backdropSVG(r, { season, timeOfDay: 'dawn' })));
    assert.equal(seasonFxSVG(r, { season }), seasonFxSVG(r, { season }));
  }
});

test('seasons: the falling-things overlay is transparent, light and CSS-animated', () => {
  for (const r of SCENERY_REGIONS) for (const season of seasonsFor(r)) for (const timeOfDay of TIMES_OF_DAY) {
    const fx = seasonFxSVG(r, { season, timeOfDay });
    assert.match(fx, /preserveAspectRatio="xMidYMax slice"/);
    assert.match(fx, /viewBox="0 0 390 560"/);
    assert.match(fx, /pointer-events:none/);
    assert.ok(!/<rect/.test(fx), `${r}/${season}: no background rect, so it stays see-through`);
    const bits = (fx.match(/class="sfx-fall/g) || []).length;
    assert.ok(bits < 40, `${r}/${season}: ${bits} falling bits`);
    for (const m of fx.matchAll(/class="sfx-fall[^"]*" style="([^"]+)"/g)) assert.match(m[1], /--d:-?[\d.]+s;--t:[\d.]+s;--x:-?[\d.]+px;--y:[\d.]+px/);
    assert.ok(!/<script|on\w+=/.test(fx));
  }
  assert.ok((seasonFxSVG('eastern_backyard', { season: 'winter' }).match(/sfx-snow/g) || []).length >= 20, 'snow in an Eastern winter');
  assert.ok(seasonFxSVG('rainforest_lodge', { season: 'green' }).includes('sfx-rain'), 'rain in the green season');
  assert.ok(!seasonFxSVG('eastern_backyard', { season: 'summer' }).includes('sfx-fall'), 'nothing falls in summer');
  assert.ok(!seasonFxSVG('eastern_backyard').includes('sfx-fall'), 'nothing without a season');
  assert.ok(!seasonFxSVG('eastern_backyard', { season: 'winter', style: false }).includes('<style'));
  assert.match(SEASON_FX_CSS, /prefers-reduced-motion/);
});

test('seasons: the naturalist details', () => {
  const look = (r, season, timeOfDay = 'day') => norm(backdropSVG(r, { timeOfDay, season }));
  const svgLen = (r, season) => look(r, season).length;
  // apples ripen red only in the fall: summer keeps small green fruit
  assert.ok(look('eastern_backyard').includes('#c8402f'), 'the default scene has its red apples');
  assert.ok(!look('eastern_backyard', 'summer').includes('#c8402f'), 'no ripe red apples in summer');
  // the summer/dry-season looks of the regions that used to stand still now differ from the default scene
  for (const [r, s] of [['eastern_backyard', 'summer'], ['pacific_coast', 'summer'], ['outback_station', 'summer'], ['rainforest_lodge', 'dry']]) {
    assert.notEqual(look(r, s).replace(/ data-season="[^"]*"/, ''), look(r), `${r}/${s} has its own look`);
  }
  // the outback's summer thunderhead and the Pacific's winter surf are drawn by day, and left out (or dimmed) at night
  assert.ok(look('outback_station', 'summer', 'night').length < look('outback_station', 'summer').length - 2000, 'no storm tower or haze at night');
  assert.ok(svgLen('pacific_coast', 'winter') > svgLen('pacific_coast', 'fall'));
});

test('seasons: the outback autumn (green flush, water lying) and winter (bleached, dry, cold-clear) are far apart by day', () => {
  const fills = (season, timeOfDay = 'day') => new Set([...backdropSVG('outback_station', { season, timeOfDay }).matchAll(/fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
  for (const timeOfDay of ['day', 'dawn']) {
    const fall = fills('fall', timeOfDay), winter = fills('winter', timeOfDay);
    const shared = [...fall].filter((c) => winter.has(c)).length;
    assert.ok(shared / Math.min(fall.size, winter.size) < 0.4, `${timeOfDay}: the two palettes barely overlap (${shared} of ${Math.min(fall.size, winter.size)} colours shared)`);
  }
  const fall = norm(backdropSVG('outback_station', { season: 'fall' })), winter = norm(backdropSVG('outback_station', { season: 'winter' }));
  assert.ok(Math.abs(fall.length - winter.length) > 1500 || fall.split('<path').length !== winter.split('<path').length, 'different things drawn, not only a recolour');
});

test('seasons: the washing comes in on a winter night', () => {
  const patterns = (season, timeOfDay) => (backdropSVG('eastern_backyard', { season, timeOfDay }).match(/<pattern /g) || []).length;
  assert.equal(patterns('winter', 'night'), patterns('winter', 'day') - 1, 'no gingham shirt on the line on a winter night');
  assert.equal(patterns('summer', 'night'), patterns(undefined, 'night'), 'still out on a summer night');
  assert.equal(patterns('winter', 'dusk'), patterns('winter', 'day'), 'still out by day and dusk in winter');
});

test('seasons: the Pacific winter sea breaks in thin whitecaps, not white slabs', () => {
  const plain = norm(backdropSVG('pacific_coast', { season: 'fall' })), storm = norm(backdropSVG('pacific_coast', { season: 'winter' }));
  // the calm-weather swell lozenges are left out in winter; the breakers are stroked crests and spray dots
  assert.ok((storm.match(/<circle/g) || []).length > (plain.match(/<circle/g) || []).length + 150, 'spray and foam are broken into small drops');
});
