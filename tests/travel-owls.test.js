// Coming home from a trip that spotted an owl. Owls eat no seed, so nothing on these cards may ask for their food.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID } from '../js/data/birds.js';
import { choiceHTML } from '../js/screens/travel.js';

const T0 = Date.UTC(2026, 5, 1, 12);

test('every bird a trip can spot is drawn as a choice for the way home, owls too', () => {
  const s = E.createInitialState(T0, 7);
  assert.ok(BIRDS.some(b => b.night), 'there are owls to check');
  for (const b of BIRDS) {
    const html = choiceHTML(s, b.id);
    assert.ok(html.includes(`data-pick="${b.id}"`) && html.includes('<small>'), b.id);
    assert.doesNotMatch(html, /undefined|null/, b.id);
  }
  assert.match(choiceHTML(s, 'western_screech_owl'), /hunts moths and mice after dark/);
});
