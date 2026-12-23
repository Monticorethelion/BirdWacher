// The porch view follows the real season: every region x season x time of day renders cleanly, and no season
// (or summer / the dry season) still looks exactly like the porch always did.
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

test('seasons: no season draws the porch exactly as before; summer and the dry season stay that look', () => {
  for (const r of SCENERY_REGIONS) for (const timeOfDay of TIMES_OF_DAY) {
    const plain = norm(backdropSVG(r, { timeOfDay }));
    assert.equal(norm(backdropSVG(r, { timeOfDay, season: undefined })), plain, `${r}/${timeOfDay}: season undefined`);
    assert.equal(norm(backdropSVG(r, { timeOfDay, season: 'not-a-season' })), plain, `${r}/${timeOfDay}: an unknown season is ignored`);
    assert.ok(!plain.includes('data-season'));
    const L0 = porchLayersSVG({ regionId: r, timeOfDay }), L1 = porchLayersSVG({ regionId: r, timeOfDay, season: undefined });
    assert.equal(norm(L1.floor + L1.frame), norm(L0.floor + L0.frame));
  }
  // the default look is the summer (or dry season) look
  const strip = (s) => norm(s).replace(/ data-season="[^"]*"/, '');
  assert.equal(strip(backdropSVG('eastern_backyard', { season: 'summer' })), norm(backdropSVG('eastern_backyard')));
  assert.equal(strip(backdropSVG('rainforest_lodge', { timeOfDay: 'dusk', season: 'dry' })), norm(backdropSVG('rainforest_lodge', { timeOfDay: 'dusk' })));
});

test('seasons: the seasons really look different', () => {
  const look = (r, season, timeOfDay = 'day') => norm(backdropSVG(r, { timeOfDay, season }));
  for (const r of SCENERY_REGIONS) {
    const seen = new Set(seasonsFor(r).filter((s) => !(r === 'outback_station' && s === 'fall')).map((s) => look(r, s)));
    assert.equal(seen.size, seasonsFor(r).filter((s) => !(r === 'outback_station' && s === 'fall')).length, `${r}: each season has its own look`);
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
