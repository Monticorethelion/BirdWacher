// The leucistic (pale) look: the browns and blacks fade all over the bird, also where the head joins the body.
import test from 'node:test';
import assert from 'node:assert/strict';
import { birdSVG } from '../js/art/bird.js';

const draw = (id, variant, morph) => birdSVG(id, { size: 80, props: false, edge: false, variant, morph });

test('a pale bird keeps none of the dark feathers round its neck and on its throat', () => {
  for (const [id, variant, dark] of [['crimson_chat', undefined, '#77604a'], ['rose_breasted_grosbeak', undefined, '#2d2826'], ['rose_breasted_grosbeak', 'f', '#8a6c4e'], ['townsends_warbler', undefined, '#2d2826'],
    ['golden_crowned_sparrow', undefined, '#86643f'], ['white_throated_sparrow', undefined, '#93694a'], ['pileated_woodpecker', undefined, '#2d2826'], ['gambels_quail', undefined, '#8d98a1'], ['red_winged_blackbird', 'f', '#34261c']]) {
    const count = svg => svg.split(dark).length - 1, left = count(draw(id, variant, 'leucistic'));
    assert.ok(count(draw(id, variant)) > 0, `${id} has ${dark}`);
    assert.equal(left, 0, `the pale ${id} still has ${dark}`);
  }
});

test('brown birds turn pale too: their brown is no orange that stays', () => {
  for (const id of ['spinifex_pigeon', 'apostlebird', 'house_sparrow', 'aberts_towhee', 'eurasian_nuthatch']) {
    const colours = svg => new Set(svg.match(/#[0-9a-f]{6}/g)), plain = colours(draw(id));
    for (const c of colours(draw(id, undefined, 'leucistic'))) {
      if (plain.has(c)) continue;   // eyes, bill and legs keep their colour
      const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
      assert.ok(r - b < 70, `the pale ${id} still has the brown ${c}`);
    }
  }
});

test('a pale white-throated sparrow has no rusty shoulder, but keeps its yellow spot', () => {
  const pale = draw('white_throated_sparrow', undefined, 'leucistic');
  for (const c of ['#b87d53', '#be8a60']) assert.ok(!pale.includes(c), `rust ${c}`);
  assert.ok(pale.includes('#e9cc64'), 'the yellow spot');
});

test('the edge line of a pale bird\'s head fades with the head', () => {
  assert.ok(draw('cockatiel').includes('#c9a21c'));
  assert.ok(!draw('cockatiel', undefined, 'leucistic').includes('#c9a21c'));
});
