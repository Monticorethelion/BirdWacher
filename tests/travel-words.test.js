// What the travel desk says and offers. Reads the cards the screen puts together.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS_BY_REGION } from '../js/data/birds.js';
import { EXPEDITIONS } from '../js/data/expeditions.js';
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
  const card = () => { const o = E.tripOptions(s).find(x => x.regionId === there); assert.ok(o.complete); return { html: travel.doneCardHTML(s, o), starts: E.actions.startTrip(structuredClone(s), { regionId: there, lengthId: '1d' }, T0).ok }; };
  let c = card();
  assert.ok(c.starts && c.html.includes('data-book'));
  // while away on another trip, no new holiday button is offered
  assert.equal(E.actions.startTrip(s, { regionId: other, lengthId: '3h' }, T0).ok, true);
  c = card();
  assert.equal(c.starts, false);
  assert.ok(!c.html.includes('data-book'), 'no button while away');
});

const X = EXPEDITIONS[0], find = (s, ids, trips) => { s.expeditions[X.id] = { ...s.expeditions[X.id], trips, found: Object.fromEntries(ids.map(id => [id, T0])) }; };

test('the permit promises a clue to the legend only until the legend is found', () => {
  const permit = s => words(travel.expPermitHTML(s, E.expeditionOptions(s).find(o => o.expeditionId === X.id), false));
  const s = game();
  assert.match(permit(s), /haven’t found yet\. If the legend stays hidden, a clue for the diary\./);
  find(s, [X.legend], 2);
  assert.match(permit(s), /At least one bird you haven’t found yet\./);
  assert.doesNotMatch(permit(s), /legend stays hidden|clue/);
});

test('the field notes speak of the very first expedition only when it was', () => {
  const s = game(), res = { expeditionId: X.id, newFinds: [X.legend], sightings: [X.legend], keepsakes: [], coins: 0, feathers: 0, footage: [] };
  const line = () => /tv-x-legendline">([^<]*)</.exec(travel.expResultHTML(s, res, { clues: 0 }))[1];
  find(s, [X.legend], 1);
  assert.match(line(), /^On my very first expedition, there it was/);
  s.expeditions[EXPEDITIONS[1].id].trips = 6;
  assert.match(line(), /^On my very first visit, there it was/);
  find(s, [X.legend], 3);
  assert.match(line(), /^3 expeditions, and there it was/);
});

test('the stamp of an expedition says when it is over', () => {
  const s = game();
  s.feathers = 999;
  const id = EXPEDITIONS[0].id, r = E.actions.startExpedition(s, { expeditionId: id }, T0);
  assert.equal(r.ok, true, r.error);
  const stamp = () => /class="stamp tv-here">([^<]+)</.exec(travel.expCardHTML(s, E.expeditionOptions(s).find(o => o.expeditionId === id)))[1];
  assert.equal(stamp(), "You're there");
  E.advance(s, s.expedition.endsAt);
  assert.equal(stamp(), 'Trip over');
});
