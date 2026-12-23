// The porch's drawing order: placed pieces and swing chains stay behind the birds, in Arrange mode too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS } from '../js/data/items.js';
import { porchPlacement } from '../js/art/scenery.js';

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
