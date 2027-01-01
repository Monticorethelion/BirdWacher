// The cards that open on the porch: a tapped bird's, the feeder's and the ones for new keepsakes. Runs the real porch
// against a stub of a page and reads the cards it opens.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRD_BY_ID } from '../js/data/birds.js';
import { mount } from '../js/screens/porch.js';

const T0 = new Date(2027, 6, 15, 10).getTime();
function game() {
  const s = E.createInitialState(T0, 5);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  return s;
}
// ----- just enough of a page for the porch: a lookup finds the same element every time, and what is added is kept -----
function element(html = '') {
  const found = new Map(), el = {
    html, added: [], dataset: {}, style: { setProperty() {} }, children: [], innerHTML: '', textContent: '', hidden: false, isConnected: true, offsetWidth: 100, className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, getAttribute: () => '', hasAttribute: () => true, removeAttribute() {}, addEventListener() {}, removeEventListener() {}, remove() {}, focus() {},
    appendChild(c) { el.added.push(c); return c; }, append(...c) { el.added.push(...c); }, insertAdjacentHTML() {}, animate: () => ({}), closest: () => null, contains: () => false,
    querySelector: q => { if (!found.has(q)) found.set(q, element()); return found.get(q); }, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }), parentElement: { children: [] },
  };
  return el;
}
/** Open the porch, let `play` use it, and return the cards that opened. The stub is there only meanwhile. */
function cards(t, s, play) {
  const overlay = element(), doc = { body: element(), hidden: false, activeElement: null, addEventListener() {}, removeEventListener() {}, getElementById: id => (id === 'overlay' ? overlay : null), querySelector: () => null, querySelectorAll: () => [],
    createElement: tag => { let made; return tag !== 'template' ? element() : { set innerHTML(html) { made = element(html); }, get content() { return { firstElementChild: made }; } }; } };
  const stub = { window: { addEventListener() {}, removeEventListener() {} }, document: doc, MutationObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ matches: true }) };
  const before = Object.keys(stub).map(k => [k, globalThis[k]]);
  Object.assign(globalThis, stub);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let changed = () => {}, open = true;
  try {
    const page = element();
    const close = mount(page, { now: () => s.lastTick, toast() {}, go() {}, store: { get: () => s, subscribe: fn => { changed = fn; return () => {}; }, onEvent: () => () => {},
      dispatch: (name, payload) => E.actions[name](s, payload, s.lastTick) } });
    const leave = () => { if (open) close(); open = false; };
    play({ porch: page.added[0], opened: overlay.added, wait: ms => t.mock.timers.tick(ms), changed: () => changed(s), leave });
    leave();
    return overlay.added;
  } finally { t.mock.timers.reset(); for (const [k, v] of before) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
}

test('a tapped bird opens its card, but not over another screen when the player has left the porch meanwhile', t => {
  const s = game();
  for (let i = 0; i < 500 && !s.visitors.length; i++) E.advance(s, s.lastTick + 60000);
  const tap = porch => porch.querySelector('.pb-birds').added[0].onclick({ stopPropagation() {} });
  assert.equal(cards(t, s, ({ porch, wait }) => { tap(porch); wait(400); }).length, 1);
  assert.equal(cards(t, s, ({ porch, wait, leave }) => { tap(porch); leave(); wait(400); }).length, 0);
});

test('every new keepsake is shown: only the last card leads to the journal', t => {
  const s = game(), kinds = ['blue_jay', 'mourning_dove', 'american_robin'];
  s.gifts = kinds.map((speciesId, i) => ({ id: 'g' + i, speciesId, at: T0, coins: 5, trinkets: 0, feathers: 0, keepsake: BIRD_BY_ID[speciesId].keepsake.id, itemId: null }));
  const opened = cards(t, s, ({ porch, opened, wait }) => {
    porch.querySelector('.pb-collect').onclick(); wait(600);
    for (let i = 0; i < opened.length; i++) opened[i].querySelector('[data-act="ok"]').onclick();
  });
  assert.deepEqual(opened.map(c => kinds.findIndex(id => c.html.includes(`<h2>${BIRD_BY_ID[id].keepsake.name}</h2>`))), [0, 1, 2]);
  assert.deepEqual(opened.map(c => c.html.includes('data-act="journal"')), [false, false, true]);
});

test('the feeder sheet carries the name of the feeder that hangs now', t => {
  const s = game(), seen = [];
  s.owned.tube_feeder = 1;
  cards(t, s, ({ porch, opened, changed }) => {
    porch.querySelector('.pb-jar').onclick(); seen.push(opened[0].dataset.title);
    assert.equal(E.actions.placeItem(s, { itemId: 'tube_feeder', spot: 'feeder' }, s.lastTick).ok, true);
    changed(); seen.push(opened[0].dataset.title);
  });
  assert.deepEqual(seen, ['Tray Feeder', 'Tube Feeder']);
});
