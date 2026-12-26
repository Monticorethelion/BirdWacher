// What the screens say after moving house, and around it. Runs the real screens against a stub of a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID } from '../js/data/birds.js';
import { mount as journal } from '../js/screens/journal.js';
import { mount as porch } from '../js/screens/porch.js';
import { mount as travel } from '../js/screens/travel.js';

const T0 = Date.UTC(2027, 0, 15, 12), MIN = 60000;

// ----- just enough of a page: a lookup finds the same element every time, and what is added stays until it is cleared -----
function element(html = '') {
  const found = new Map();
  let inner = '';
  const el = {
    html, on: {}, parent: null, children: [], dataset: {}, style: { setProperty() {} }, textContent: '', className: '', hidden: false, scrollTop: 0, offsetTop: 0, offsetWidth: 100,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, getAttribute: () => '', hasAttribute: () => false, removeAttribute() {}, focus() {}, animate: () => ({}),
    get innerHTML() { return inner; }, set innerHTML(v) { inner = v; for (const c of el.children) c.parent = null; el.children = []; },
    get isConnected() { return !!el.root || !!el.parent?.isConnected; }, get parentElement() { return el.parent || element(); },
    appendChild(c) { c.parent = el; el.children.push(c); return c; }, append(...c) { c.forEach(el.appendChild); }, insertAdjacentHTML() {}, remove() {}, replaceWith() {},
    addEventListener(type, fn) { el.on[type] = fn; }, removeEventListener() {}, contains: () => true, matches: () => false, closest: () => null,
    querySelector(q) { if (!found.has(q)) found.set(q, element()); return found.get(q); }, querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  };
  return el;
}
/** Open a screen on game `s` and hand `use` what a player has: the page, the cards over it, taps and time. The stub is there only meanwhile. */
function open(mount, s, use, params = {}) {
  const page = Object.assign(element(), { root: true }), overlay = Object.assign(element(), { root: true });
  const changed = [], later = [], went = [];
  const update = () => { for (const fn of changed) fn(s); };
  const stub = {
    window: { addEventListener() {}, removeEventListener() {} }, MutationObserver: class { observe() {} }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ matches: true }), setTimeout(fn) { later.push(fn); return 0; }, clearTimeout() {},
    document: { body: element(), hidden: false, activeElement: null, addEventListener() {}, removeEventListener() {}, getElementById: id => (id === 'overlay' ? overlay : null), querySelector: () => null, querySelectorAll: () => [],
      createElement: () => { let made; return { set innerHTML(html) { made = element(html); }, get content() { return { firstElementChild: made }; } }; } },
  };
  const before = Object.keys(stub).map(k => [k, globalThis[k]]);
  Object.assign(globalThis, stub);
  try {
    const close = mount(page, { params, now: () => s.lastTick, toast() {}, go: id => went.push(id), store: { get: () => s, onEvent: () => () => {}, subscribe(fn) { changed.push(fn); return () => {}; },
      dispatch(name, payload) { const res = E.actions[name](s, payload, s.lastTick); update(); return res; } } });
    const root = page.children[0];
    const tap = (el, sel, dataset) => el.on.click({ target: { closest: q => (q === sel ? { dataset } : null) } });
    use({ part: q => root.querySelector(q), update, overlay, went, close, tap: (sel, dataset) => tap(root, sel, dataset), tapCard: act => tap(overlay.children[0], '[data-act]', { act }), wait() { for (const fn of later.splice(0)) fn(); } });
  } finally { for (const [k, v] of before) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
}
/** A game at the English hedgerow with coins to spare and a first few birds met at the porch. */
function game() {
  const s = E.createInitialState(T0, 7);
  E.setTimeZone(s, 0);
  assert.equal(E.actions.chooseHome(s, { regionId: 'english_hedgerow' }, T0).ok, true);
  s.coins = 50000;
  for (let i = 0; i < 60; i++) E.advance(s, s.lastTick + MIN);
  return s;
}
const act = (s, name, payload) => { const r = E.actions[name](s, payload, s.lastTick); assert.equal(r.ok, true, `${name}: ${r.error}`); return r; };
function trip(s, regionId) {
  const before = new Set(s.homeList);
  const { endsAt } = act(s, 'startTrip', { regionId, lengthId: '1d' });
  while (s.lastTick < endsAt) {
    E.advance(s, Math.min(endsAt, s.lastTick + 15 * MIN));
    const st = E.tripStatus(s);
    if (st && st.newSeen.length && !st.invites.length) act(s, 'inviteHome', { speciesId: st.newSeen[0] });
  }
  const brought = s.homeList.find(id => !before.has(id));
  assert.ok(brought, 'stay brought a bird home');
  return brought;
}

test('only birds from trips count as brought home after a move', () => {
  const s = game(), bird = trip(s, 'pacific_coast');
  const tally = () => { let out; open(travel, s, ({ part }) => { out = /<b>(\d+) \/ (\d+)<\/b>/.exec(part('.tv-head').innerHTML).slice(1).map(Number); }); return out; };
  const list = () => { let out; open(journal, s, ({ part }) => {
    out = Object.fromEntries(part('.jr-body').innerHTML.split('<h3 class="jr-list-h">').slice(1).map(x => [x.slice(0, x.indexOf('<')), [...x.matchAll(/class="jr-row [^"]*" data-id="(\w+)"/g)].map(m => m[1])]));
  }, { view: 'list' }); return out; };
  const away = BIRDS.filter(b => b.region !== 'english_hedgerow').length;
  assert.deepEqual(tally(), [1, away]);
  assert.deepEqual(Object.keys(list()), ['From around home', 'Brought home from trips']);

  const { keep } = act(s, 'moveHome', { regionId: 'desert_canyon' });
  assert.ok(keep.length > 1, 'some birds of the old home stay on the list');
  assert.deepEqual(tally(), [1, 1 + BIRDS.length - s.homeList.length], 'the one bird from a trip, of those a trip can still bring');
  let rows = list();
  assert.deepEqual(rows['Brought home from trips'], [bird]);
  assert.deepEqual(rows['From an earlier home'], keep);
  assert.ok(rows['From around home'].every(id => BIRD_BY_ID[id].region === 'desert_canyon'));
  assert.equal(Object.values(rows).flat().length, s.homeList.length, 'everyone is in the list once');

  // a move to where the bird came from: it is a local now, and still one I brought home
  act(s, 'moveHome', { regionId: 'pacific_coast' });
  rows = list();
  assert.equal(tally()[0], 1);
  assert.ok(rows['From around home'].includes(bird) && !rows['Brought home from trips']);
});

test('a screen left open follows a move made in another tab', () => {
  const s = game();
  s.homeList.push('galah');   // a bird from there already, so the reserves offer the same as before
  const regions = part => [...part('.jr-body').innerHTML.matchAll(/<section class="jr-page[^>]* data-region="(\w+)"/g)].map(m => m[1]);
  const marked = part => /<b>([^<]+) <span class="note">\(home\)/.exec(part('.tv-res-wrap').innerHTML)[1];
  open(porch, s, p => open(journal, s, j => open(travel, s, t => {
    const shows = () => ({ scenery: ['english_hedgerow', 'outback_station'].find(r => p.part('.pb-backdrop').dataset.key.startsWith(r)), firstInJournal: regions(j.part)[0], homeReserve: marked(t.part) });
    assert.deepEqual(shows(), { scenery: 'english_hedgerow', firstInJournal: 'english_hedgerow', homeReserve: 'English Hedgerow' });
    act(s, 'moveHome', { regionId: 'outback_station' });
    for (const screen of [p, j, t]) screen.update();
    assert.deepEqual(shows(), { scenery: 'outback_station', firstInJournal: 'outback_station', homeReserve: 'Outback Station' });
    assert.equal(p.part('.pb-where').textContent, 'Outback Station', 'the name over the porch');
  }), { view: 'birds' }));
});

test('after a move the porch opens by itself, unless the player has closed the card', () => {
  for (const [how, leave, ends] of [['waits', () => {}, ['porch']], ['taps beside the card', p => p.overlay.onclick({ target: p.overlay }), []], ['opens another screen', p => p.close(), []]]) {
    const s = game();
    open(travel, s, p => {
      p.tap('[data-move]', { move: 'desert_canyon' });
      p.tapCard('move');
      assert.equal(s.homeRegion, 'desert_canyon');
      leave(p); p.wait();
      assert.deepEqual(p.went, ends, how);
      assert.equal(p.overlay.children.length, 0, 'the card is gone');
    });
  }
});

test('a region with a finished trip to unpack is not "visiting right now"', () => {
  const s = game();
  const endsAt = s.lastTick + 60 * MIN;
  // an older (pre-v14) trip saved before stays: blocks only its own region until unpacked
  s.trip = { regionId: 'pacific_coast', startedAt: s.lastTick, endsAt, cost: 100, ready: false, guide: false, plan: [], sightings: [] };
  open(travel, s, ({ part, update }) => {
    const says = () => [...part('.tv-move-wrap').innerHTML.matchAll(/<span class="tv-short">([^<]+)</g)].map(m => m[1]);
    assert.deepEqual(says(), ["you're visiting right now"]);
    E.advance(s, endsAt - 1); update();
    assert.deepEqual(says(), ["you're visiting right now"]);
    E.advance(s, endsAt); update();
    assert.deepEqual(says(), ['unpack from your trip first'], 'the page was open when the trip ended');
    assert.equal(/class="stamp tv-here">([^<]+)</.exec(part('.tv-dest-wrap').innerHTML)[1], 'Trip over', 'the stamp on its card too');
  });
});
