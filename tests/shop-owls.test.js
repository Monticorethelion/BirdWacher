// The Shop's cards of things that owls like. Runs the real screen against a stub of a page and reads the cards it draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { mount } from '../js/screens/shop.js';

const T0 = Date.UTC(2027, 9, 15, 12), OWL = 'eastern_screech_owl';
function home() {
  const s = E.createInitialState(T0, 7);
  E.setTimeZone(s, 0);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  assert.ok(s.homeList.includes(OWL));
  return s;
}
// ----- just enough of a page for the Shop: every lookup finds the same kind of element, and all markup is kept -----
function page(state, category) {
  let html = '';
  const element = () => ({
    dataset: {}, style: { setProperty() {} }, children: [], textContent: '', scrollTop: 0, scrollLeft: 0, offsetWidth: 100, isConnected: true,
    set innerHTML(x) { html += x; }, get innerHTML() { return ''; },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, removeAttribute() {}, addEventListener() {}, removeEventListener() {}, focus() {}, scrollIntoView() {}, scrollTo() {},
    appendChild: c => c, remove() {}, closest: () => null, contains: () => false, insertAdjacentHTML(_, x) { html += x; },
    querySelector: () => element(), querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), get parentElement() { return element(); },
  });
  const before = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = () => 0;
  const close = mount(element(), { store: { get: () => state, subscribe: () => () => {}, onEvent: () => () => {}, dispatch() {} }, params: { category }, toast() {}, now: () => state.lastTick, go() {} });
  close();
  if (before === undefined) delete globalThis.requestAnimationFrame; else globalThis.requestAnimationFrame = before;
  return html;
}
const card = (html, name) => html.split('<button class="sh-card').find(x => x.includes(`<span class="sh-name">${name}<`)) || '';

test('the Owl Box card says that the owl comes more often', () => {
  const box = card(page(home(), 'furniture'), 'Owl Box');
  assert.ok(box);
  assert.doesNotMatch(box, /no new visitors yet/);
  assert.match(box, /more visits from 1</);
});
