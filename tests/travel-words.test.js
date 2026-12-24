// What the travel desk says and offers. Reads the cards the screen puts together.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS_BY_REGION } from '../js/data/birds.js';
import * as travel from '../js/screens/travel.js';

const T0 = Date.UTC(2027, 5, 1, 12);
const words = html => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
function game() {
  const s = E.createInitialState(T0, 7);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  Object.assign(s, { coins: 50000, trinkets: 900, feathers: 90 });
  s.stats.trips = 9;
  return s;
}

test('a holiday is offered only when it can start', () => {
  const s = game(), [there, other] = E.tripOptions(s).map(o => o.regionId);
  for (const b of BIRDS_BY_REGION[there]) { s.homeList.push(b.id); s.journal[b.id] = { ...s.journal[b.id], seenHome: true, visits: 1 }; }
  const card = () => { const o = E.tripOptions(s).find(x => x.regionId === there); assert.ok(o.complete); return { html: travel.doneCardHTML(s, o), starts: E.actions.startTrip(structuredClone(s), { regionId: there }, T0).ok }; };
  let c = card();
  assert.ok(c.starts && c.html.includes('data-book'));
  s.homeList.push(...BIRDS_BY_REGION[other].slice(0, E.TUNING.invite.max).map(b => b.id));   // guests that have not visited yet
  c = card();
  assert.equal(c.starts, false);
  assert.ok(!c.html.includes('data-book'), 'no button');
  assert.match(words(c.html), /guests first$/);
});
