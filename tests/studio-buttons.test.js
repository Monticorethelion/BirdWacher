// The food buttons on the Studio's setup page. Runs the real screen against a stub of a page, and taps its buttons.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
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
/** The Studio of a channel on the Stump Spread. tap(act, data) taps a button; notes holds what the page said. */
function studio(t) {
  const s = E.createInitialState(T0, 3);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  for (let at = T0; !s.stats.visits;) E.advance(s, at += 1000);
  const run = (name, payload = {}) => E.actions[name](s, payload, s.lastTick);
  assert.ok(run('startChannel').ok);
  s.channel.subscribers = 1000; s.coins = 5000; s.trinkets = 100;
  assert.ok(run('unlockStage', { stageId: 'stump_spread' }).ok);
  const before = globalThis.window, notes = [], body = element(), el = element();
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  let click;
  body.addEventListener = (type, fn) => { if (type === 'click') click = fn; };
  el.querySelector = q => (q === '.st-body' ? body : element());
  const close = mount(el, { store: { get: () => s, subscribe: () => () => {}, onEvent: () => () => {}, dispatch: run }, toast: x => notes.push(x), now: () => s.lastTick, go() {} });
  t.after(() => { close(); if (before === undefined) delete globalThis.window; else globalThis.window = before; });
  const tap = (act, data = {}) => {
    const b = { dataset: { act, ...data }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), closest: () => null };
    click({ target: { closest: q => (q === '[data-act]' || q === 'button' ? b : null) } });
  };
  const pick = (kind, id) => tap('pick', { kind, id });
  return { s, run, tap, pick, notes, layout: () => s.channel.layout.map(c => c && (c.treatId || `${c.seedId}x${c.scoops}`)) };
}
/** Take the first vessel away; returns which nooks still have one. */
function takeOneAway({ s, run }) {
  const { vessels } = E.setupInfo(s).rig;
  assert.ok(run('setStreamRig', { vessels: [null, ...vessels.slice(1)] }).ok);
  return E.streamForecast(s).rig.open;
}

test('"Fill empty nooks" fills every nook that has a vessel, and leaves the rest alone', t => {
  const p = studio(t), open = takeOneAway(p);
  assert.ok(open.includes(false) && open.includes(true));
  const want = food => open.map(o => (o ? food : null));
  p.tap('clearall');
  p.pick('seed', 'mixed_seed'); p.tap('fillall');
  assert.deepEqual(p.layout(), want('mixed_seedx2'));
  p.tap('clearall');
  p.s.pantry.sunflower = 0;
  p.pick('seed', 'sunflower'); p.tap('fillall');
  assert.deepEqual(p.layout(), want('sunflowerx2'), 'food the pantry is short of may be laid out: going live buys it');
  p.tap('clearall');
  p.pick('treat', 'grub_log'); p.tap('fillall');
  assert.deepEqual(p.layout(), want('mixed_seedx2'), 'one treat is not spread over everything');
  const mine = p.s.channel.layout.map((c, i) => (i === open.lastIndexOf(true) ? { treatId: 'grub_log' } : null));
  assert.ok(p.run('setStreamLayout', { spots: mine }).ok);
  p.pick('seed', 'sunflower'); p.tap('fillall');
  assert.deepEqual(p.layout(), want('sunflowerx2').map((c, i) => (mine[i] ? 'grub_log' : c)), 'a filled nook keeps its food');
  assert.deepEqual(p.notes, []);
});

test('"Fill empty nooks" says why when there is nothing it can do, and Undo still works', t => {
  const p = studio(t), full = p.layout();
  assert.ok(full.every(Boolean));
  p.pick('seed', 'sunflower'); p.tap('fillall');
  assert.deepEqual(p.notes.splice(0), ['Every nook is full already']);
  assert.deepEqual(p.layout(), full);
  p.tap('clearall');
  p.pick('erase', 'erase'); p.tap('fillall');
  assert.deepEqual(p.notes.splice(0), ['Pick a food first']);
  assert.ok(p.layout().every(c => c === null));
  p.tap('undo');
  assert.deepEqual(p.layout(), full);
  assert.deepEqual(p.notes, []);
});
