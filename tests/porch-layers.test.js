// The porch's drawing order: placed pieces and swing chains stay behind the birds, in Arrange mode too, and the swing,
// which hangs in front of the railing, does not cut off the birds that wait there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS } from '../js/data/items.js';
import { porchPlacement } from '../js/art/scenery.js';
import { railSpot, tagHang } from '../js/screens/porch.js';

const css = readFileSync(new URL('../styles/porch.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** Everything the stylesheet says about exactly this selector (outside @media blocks the porch does not need one). */
const rule = selector => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].split(',').some(s => s.trim() === selector)).map(m => m[2]).join(';');
const zOf = body => Number(/z-index:\s*(\d+)/.exec(body)?.[1] ?? NaN);

test('porch layers: birds are drawn over every placed piece and the swing chains, in Arrange mode too', () => {
  // porch.js gives each piece the z-index placement.z * 10; the chains are part of the porch frame
  const pieces = ITEMS.filter(i => ['furniture', 'toy'].includes(i.category)).flatMap(i => [0, 1, 2, 3, 4, 5].map(spot => porchPlacement(i.id, spot).z * 10));
  const top = Math.max(...pieces, porchPlacement('tray_feeder', 'feeder').z * 10, zOf(rule('.pb-box > .pb-frame')));
  assert.ok(top >= 10, `the highest piece is at ${top}`);
  assert.ok(zOf(rule('.pb-bird')) > top, 'a bird is above the pieces');
  // fading the birds' layer makes it one stacking layer, so the birds' own z-index no longer counts outside it
  const faded = rule('.arranging .pb-birds');
  assert.match(faded, /opacity/);
  assert.ok(zOf(faded) > top, `the faded birds' layer (z-index ${zOf(faded)}) is above the pieces (${top})`);
  assert.match(rule('.arranging .pb-bird'), /pointer-events:\s*none/, 'a tap while arranging reaches the piece under a bird');
});

test('the "empty!" tag under the feeder keeps clear of an owl on the right end of the railing', () => {
  const owl = perch => ({ speciesId: 'eastern_screech_owl', spot: 'night', perch }), day = { speciesId: 'blue_jay', spot: 'feeder', perch: 1 };
  // the string's place along the tag hangs under the feeder's hook; the tag is about 96 px wide on a scene of 390
  const right = visitors => porchPlacement('hopper_feeder', 'feeder').anchor.x + (1 - tagHang(visitors)) * 96 / 390;
  const owlsLeft = 0.83 - 0.075;   // its feet stand at 0.83, and the widest part of the owl is 0.15
  assert.ok(right([owl(0), owl(1)]) <= owlsLeft, `the tag ends at ${right([owl(1)])}`);
  for (const others of [[], [day], [owl(0)]]) assert.equal(tagHang(others), 0.5, 'else it hangs by its middle');
  for (const sel of ['.pb-empty-note', '.pb-empty-note::before']) assert.match(rule(sel), /var\(--hang/, `${sel} follows it`);
});

/** Fill the railing until nobody else fits: where the birds stand. */
function fill(isFree, swing) {
  const at = [];
  for (;;) {
    const x = railSpot(v => isFree(v) && at.every(o => Math.abs(o - v) >= 0.15), { others: at, swing });
    if (x == null) return at;
    at.push(x);
  }
}

test('the porch swing cuts off no railing bird, and as many birds fit as before', () => {
  const half = 0.32 * 0.17 / 0.235 / 2;   // half the widest railing bird (porch.js: BIRD_W_MAX at the railing's scale)
  for (const [spot, fits] of [[0, 3], [2, 3], [5, 2]]) {   // one spot for each of the swing's three hanging places
    const pl = porchPlacement('porch_swing', spot), swing = pl.anchor.x, post = pl.width * 0.36;   // its posts are this far from its middle
    const at = fill(x => x >= 0.11 && x <= 0.81 && Math.abs(x - swing) >= post + 0.065, swing);
    assert.equal(at.length, fits, `swing in spot ${spot + 1}: birds at ${at}`);
    for (const x of at) assert.ok(Math.abs(x - swing) >= post + half, `swing in spot ${spot + 1}: the bird at ${x} is clear of the swing at ${swing.toFixed(2)}`);
  }
});

test('on a crowded porch the swing makes no railing bird go missing', () => {
  const [left, middle] = [0, 2].map(spot => porchPlacement('porch_swing', spot).anchor.x);
  assert.equal(fill(x => x >= 0.42 && x <= 0.6, left).length, 2, 'a short stretch beside the swing');
  assert.equal(fill(x => (x >= 0.42 && x <= 0.6) || (x >= 0.74 && x <= 0.76), left).length, 3, 'the same with a gap further along');
  assert.equal(fill(x => x <= 0.12 || (x >= 0.58 && x <= 0.81), middle).length, 3, 'only the very end is free on the left');
});

test('porch layers: a bird flying past in the sky goes behind the porch and everything on it, in every view', async () => {
  // the sky layer (fly-bys) sits over the view and under the railing, the porch frame, the feeder and every placed piece
  const sky = zOf(rule('.pb-box > .pb-sky'));
  const under = [zOf(rule('.pb-box > .pb-porch')), zOf(rule('.pb-box > .pb-yard')), zOf(rule('.pb-box > .pb-frame')), porchPlacement('tray_feeder', 'feeder').z * 10,
    ...ITEMS.filter(i => ['furniture', 'toy'].includes(i.category)).flatMap(i => [0, 1, 2, 3, 4, 5].map(spot => porchPlacement(i.id, spot).z * 10))];
  assert.ok(Number.isFinite(sky));
  for (const z of under) assert.ok(sky < z, `fly-bys (z-index ${sky}) are behind a porch layer at ${z}`);
  assert.ok(zOf(rule('.pb-box > .pb-backdrop')) < sky || !rule('.pb-box > .pb-backdrop').includes('z-index'), 'and in front of the view');
  // the view is only the backdrop: whichever porch view is picked, the porch layers on top are the same ones
  const { porchLayersSVG } = await import('../js/art/scenery.js');
  const norm = s => s.replace(/\bpbs\d+/g, 'pbs#');
  const a = porchLayersSVG({ regionId: 'pacific_coast', season: 'summer', view: 'pacific_redwoods' }), b = porchLayersSVG({ regionId: 'pacific_coast', season: 'summer' });
  assert.equal(norm(a.floor + a.frame), norm(b.floor + b.frame));
});
