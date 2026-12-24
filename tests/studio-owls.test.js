// Owls in the Studio. They come after dark, eat no seed and never visit the livestream, and the page must say so.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { attractSteps, grantHelp, grantWants } from '../js/screens/studio.js';
import { BIRD_BY_ID } from '../js/data/birds.js';

const T0 = Date.UTC(2027, 9, 15, 12), OWL = 'eastern_screech_owl';
function home() {
  const s = E.createInitialState(T0, 7);
  E.setTimeZone(s, 0);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  assert.ok(s.homeList.includes(OWL));
  return s;
}
const tally = { id: 'g1', type: 'log_visits', goal: 6, progress: 0, params: { speciesId: OWL }, reward: { coins: 50 } };

test('a grant for visits of an owl is doable with nothing more than the dark, even with the feeder empty', () => {
  const s = home();
  for (const amount of [100, 0]) {
    Object.assign(s.porch.feeder, { seedId: 'mixed_seed', amount, base: amount, baseAt: s.lastTick });
    assert.equal(E.feederInfo(s).empty, !amount);
    const help = grantHelp(s, tally, s.lastTick);
    assert.equal(help.ready, true);
    assert.deepEqual(help.lines, ['It comes to your porch after dark.']);
    assert.deepEqual(help.birds, [{ id: OWL, comes: true }]);
  }
  s.grants.offers = [tally];
  assert.equal(grantWants(s).size, 0, 'the shop asks for nothing on its account');
  s.hidden[OWL] = true;
  assert.equal(grantHelp(s, tally, s.lastTick).ready, false, 'an owl switched off in the journal does not come');
});

test('an Owl Box is "an", and other steps keep their "a"', () => {
  const text = attractSteps(home(), OWL).filter(x => x.kind === 'decor').map(x => x.text);
  assert.ok(text.includes('An Owl Box tempts it over now and then'), text.join('; '));
  assert.ok(text.includes('A Porch Lantern tempts it over now and then'), text.join('; '));
});

test('the hopper roof is not offered to owls: they never come to the livestream', () => {
  const s = home();
  for (const id of [OWL, 'tawny_owl', 'blue_jay']) s.journal[id] = { ...s.journal[id], seenHome: true };
  const birds = E.setupInfo(s).roofBirds;
  assert.ok(birds.includes('blue_jay'));
  assert.deepEqual(birds.filter(id => BIRD_BY_ID[id].night), []);
});
