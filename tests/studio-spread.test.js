// The Studio's "Try it" and "Fill it for me". Runs the real screen against a stub of a page, and taps its buttons.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRD_BY_ID } from '../js/data/birds.js';
import { mount } from '../js/screens/studio.js';

const T0 = 1_800_000_000_000;

// ----- just enough of a page for the Studio: every lookup finds an element, and nothing is drawn -----
function element() {
  return {
    dataset: {}, style: { setProperty() {} }, children: [], innerHTML: '', textContent: '', scrollTop: 0, scrollLeft: 0, offsetHeight: 0, offsetWidth: 100, clientHeight: 800, isConnected: true,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, addEventListener() {}, focus() {}, scrollIntoView() {}, querySelector: () => element(), querySelectorAll: () => [],
    get parentElement() { return element(); }, get firstElementChild() { return element(); },
  };
}
/** The Studio of a channel on the Stump Spread. tap(act, data) taps a button; notes holds what the page said; ready() is the row with Undo. */
function studio(t, prepare = () => {}) {
  const s = E.createInitialState(T0, 3);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  for (let at = T0; !s.stats.visits;) E.advance(s, at += 1000);
  const run = (name, payload = {}) => E.actions[name](s, payload, s.lastTick);
  assert.ok(run('startChannel').ok);
  s.channel.subscribers = 1000; s.coins = 5000; s.trinkets = 100;
  assert.ok(run('unlockStage', { stageId: 'stump_spread' }).ok);
  prepare(s, run);
  const before = globalThis.window, notes = [], body = element(), el = element(), ready = element();
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  let click;
  body.addEventListener = (type, fn) => { if (type === 'click') click = fn; };
  body.querySelector = q => (q === '[data-part="ready"]' ? ready : element());
  el.querySelector = q => (q === '.st-body' ? body : element());
  const close = mount(el, { store: { get: () => s, subscribe: () => () => {}, onEvent: () => () => {}, dispatch: run }, toast: x => notes.push(x), now: () => s.lastTick, go() {} });
  t.after(() => { close(); if (before === undefined) delete globalThis.window; else globalThis.window = before; });
  const tap = (act, data = {}) => {
    const b = { dataset: { act, ...data }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), closest: () => null };
    click({ target: { closest: q => (q === '[data-act]' || q === 'button' ? b : null) } });
  };
  return { s, run, tap, notes, ready: () => ready.innerHTML, layout: () => s.channel.layout.map(c => c && { ...c }) };
}

test('"Try it" can be undone, one step at a time', t => {
  const p = studio(t);
  const tip = () => { const i = E.streamForecast(p.s, { advice: true }).advice.slice(0, 2).findIndex(a => a.spots); assert.ok(i >= 0, 'there is a tip about the food'); return { i: String(i) }; };
  const first = p.layout();
  p.tap('advice', tip());
  assert.notDeepEqual(p.layout(), first);
  assert.ok(p.ready().includes('data-act="undo"'), 'Undo shows');
  p.tap('undo');
  assert.deepEqual(p.layout(), first);
  // an earlier change stays when only the tip is taken back
  p.s.pantry.sunflower = 400;
  p.tap('readymade');
  const second = p.layout();
  assert.notDeepEqual(second, first);
  p.tap('advice', tip());
  assert.notDeepEqual(p.layout(), second);
  p.tap('undo');
  assert.deepEqual(p.layout(), second);
  assert.deepEqual(p.notes, []);
});

test('"Fill it for me" says why when it lays nothing out', async t => {
  const says = (name, note, prepare, taps = 1) => t.test(name, t => {
    const p = studio(t, prepare);
    for (let k = 1; k < taps; k++) p.tap('readymade');
    const before = p.layout();
    p.tap('readymade');
    assert.deepEqual(p.layout(), before);
    assert.deepEqual(p.notes, [note]);
  });
  await says('no vessels', 'Put a vessel on the stage first', (s, run) => assert.ok(run('setStreamRig', { vessels: E.setupInfo(s).rig.vessels.map(() => null) }).ok));
  await says('only birds that eat none of the seed I have', 'Not enough in my pantry that my birds eat', s => {
    const have = ['mixed_seed', ...Object.keys(s.pantry).filter(k => s.pantry[k] > 0)];
    const left = s.homeList.filter(id => !BIRD_BY_ID[id].diet.some(d => have.includes(d)));
    assert.ok(left.length);
    s.hidden = Object.fromEntries(s.homeList.filter(id => !left.includes(id)).map(id => [id, true]));
  });
  await says('the best spread is out already', 'What is out now does better', undefined, 2);
});
