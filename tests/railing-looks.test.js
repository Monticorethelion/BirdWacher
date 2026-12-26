// The birds that rest on the porch railing look as they did on the porch. Runs the real screen against a stub of a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { birdSVG } from '../js/art/bird.js';
import { mount } from '../js/screens/porch.js';

const MIN = 60000, HOUR = 60 * MIN;
const at = (month, hour) => new Date(2027, month, 15, hour).getTime();   // the phone's own clock, as the porch reads it

// ----- just enough of a page for the porch: a lookup finds the same element every time, and what is added is kept -----
function element(html = '') {
  const found = new Map(), el = {
    html, added: [], dataset: {}, style: { setProperty() {} }, children: [], innerHTML: '', textContent: '', hidden: false, isConnected: true, offsetWidth: 100, className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, getAttribute: () => '', removeAttribute() {}, addEventListener() {}, removeEventListener() {}, remove() {}, focus() {},
    appendChild(c) { el.added.push(c); return c; }, append(...c) { el.added.push(...c); }, insertAdjacentHTML() {}, animate: () => ({}), closest: () => null, contains: () => false,
    querySelector: q => { if (!found.has(q)) found.set(q, element()); return found.get(q); }, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  };
  return el;
}
/** Open the porch and return what stands on the railing: [{species, colours}]. The stub is there only meanwhile. */
function railing(s) {
  const doc = { body: element(), hidden: false, activeElement: null, addEventListener() {}, removeEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    createElement: () => { let made; return { set innerHTML(html) { made = element(html); }, get content() { return { firstElementChild: made }; } }; } };
  const stub = { window: { addEventListener() {}, removeEventListener() {} }, document: doc, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ matches: true }) };
  const before = Object.keys(stub).map(k => [k, globalThis[k]]);
  Object.assign(globalThis, stub);
  try {
    const page = element();
    const close = mount(page, { now: () => s.lastTick, store: { get: () => s, subscribe: () => () => {}, onEvent: () => () => {}, dispatch() {} }, toast() {}, go() {} });
    const birds = page.added[0].querySelector('.pb-yard').added;
    close();
    return birds.map(b => ({ species: /data-species="(\w+)"/.exec(b.html)[1], colours: colours(b.querySelector('.pb-bird-art').innerHTML), pose: b.dataset.pose }));
  } finally { for (const [k, v] of before) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
}
const colours = svg => [...new Set(svg.match(/#[0-9a-f]{6}\b/gi))].sort().join();
const drawn = (id, pose, variant, morph) => colours(birdSVG(id, { pose, size: 56, props: false, variant: variant || undefined, morph: morph || undefined }));

function home(t, seed) {
  const s = E.createInitialState(t, seed);
  E.setTimeZone(s, new Date(t).getTimezoneOffset());
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, t).ok, true);
  s.openingUntil = 0;
  return s;
}
/** Play until a visitor passes `want`, then until it has left. Only that bird rests nearby then. */
function visitOf(s, want) {
  for (let i = 0; i < 20000; i++) {
    if (i % 60 === 0) E.actions.refillSeed(s, {}, s.lastTick);
    E.advance(s, s.lastTick + 3 * MIN);
    const v = s.visitors.find(want);
    if (!v) continue;
    const was = { ...v, look: E.visitorLook(v) };
    E.actions.refillSeed(s, {}, s.lastTick);
    E.advance(s, v.leaveAt + 1000);
    s.visitors = []; s.waiting = []; s.away = null;
    s.cooldowns = { [v.speciesId]: s.cooldowns[v.speciesId] };
    assert.ok(s.cooldowns[v.speciesId] > s.lastTick);
    return was;
  }
  assert.fail('no such visit');
}

test('a bird resting on the railing wears what it wore on the porch', () => {
  const day = v => { const h = new Date(v.leaveAt).getHours(); return h >= 9 && h < 16; };
  const seen = new Set();
  for (const [month, id, look] of [[0, 'american_goldfinch', 'w'], [0, 'american_goldfinch', 'wf'], [6, 'northern_cardinal', 'f'], [6, 'northern_cardinal', '']]) {
    const s = home(at(month, 8), 5);
    visitOf(s, v => v.speciesId === id && day(v) && !v.morph && E.visitorLook(v) === look);
    const [bird] = railing(s);
    assert.equal(bird?.species, id);
    assert.equal(bird.colours, drawn(id, bird.pose, look), `${id} '${look}'`);
    seen.add(bird.colours);
  }
  assert.equal(seen.size, 4, 'four different plumages');
  const s = home(at(6, 8), 4), v = visitOf(s, x => x.morph && day(x)), [bird] = railing(s);
  assert.equal(bird?.species, v.speciesId);
  assert.equal(bird.colours, drawn(v.speciesId, bird.pose, v.look, v.morph), `a ${v.morph} ${v.speciesId}`);
});

test('a bird waiting for a seat is dressed for the season', () => {
  const s = home(at(0, 12), 5);
  s.visitors = []; s.cooldowns = {};
  E.actions.refillSeed(s, {}, s.lastTick);
  s.waiting = [{ speciesId: 'american_goldfinch', why: 'food', since: s.lastTick, until: s.lastTick + HOUR }];
  const [bird] = railing(s);
  assert.equal(bird?.species, 'american_goldfinch');
  assert.ok(['w', 'wf'].some(l => bird.colours === drawn('american_goldfinch', bird.pose, l)));
});

test('an owl that has left is gone: it does not doze on the railing', () => {
  const s = home(at(9, 20), 5);
  visitOf(s, v => v.speciesId === 'eastern_screech_owl');
  assert.deepEqual(railing(s), []);
});
