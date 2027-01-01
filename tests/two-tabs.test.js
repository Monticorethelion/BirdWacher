// The game open in two browser tabs: what the player did last, in either tab, stays.
// Runs the real store once per tab. The tabs share one stubbed localStorage; each has its own page, timers and memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { SAVE_KEY, NEWER_KEY } from '../js/save.js';
import { ITEMS } from '../js/data/items.js';

const T0 = Date.UTC(2027, 0, 15, 12);
const LEDGER_KEY = 'porchlight.journal.ledger';
let time, disk, tabs, opened = 0;

const localStorage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => { disk.set(k, String(v)); }, removeItem: k => { disk.delete(k); } };
const onDisk = () => JSON.parse(disk.get(SAVE_KEY));

/** Run fn as this tab. The page's globals are there only meanwhile: other tests bring their own. */
function as(tab, fn) {
  const page = { localStorage, sessionStorage: tab.session, window: tab.window, document: tab.document, location: { reload() { tab.reloads++; } },
    setInterval(f) { tab.beat = f; }, setTimeout(f) { tab.later.set(++tab.ids, f); return tab.ids; }, clearTimeout(id) { tab.later.delete(id); } };
  const before = Object.keys(page).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]), realNow = Date.now;
  for (const k of Object.keys(page)) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true });
  Date.now = () => time;
  const restore = () => { Date.now = realNow; for (const [k, d] of before) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; };
  let out;
  try { out = fn(); } catch (e) { restore(); throw e; }
  if (out instanceof Promise) return out.finally(restore);
  restore();
  return out;
}
/** Open the game in a new tab. `path` is the store it runs; a query gives the tab a copy of its own. */
async function open(path = `../js/store.js?tab=${++opened}`, session) {
  const listeners = [];
  const target = { addEventListener(type, fn) { listeners.push([type, fn]); } };
  const kept = new Map(); session ??= { getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, v); }, removeItem: k => { kept.delete(k); } };
  const tab = { session, window: { ...target, localStorage }, document: { ...target, hidden: false }, later: new Map(), ids: 0, reloads: 0, beat: null };
  tab.fire = (type, ev = {}) => as(tab, () => { for (const [t, fn] of listeners) if (t === type) fn(ev); });
  tab.hide = hidden => { tab.document.hidden = hidden; tab.fire('visibilitychange'); };
  tab.store = (await import(path)).store;
  tab.do = (name, payload) => as(tab, () => tab.store.dispatch(name, payload));
  as(tab, () => tab.store.init());
  tabs.push(tab);
  return tab;
}
/** Let n seconds pass: every open tab ticks, then runs what it had put off. */
function seconds(n) {
  for (let i = 0; i < n; i++) for (const step of ['beat', 'later']) {
    time += 500;
    for (const tab of tabs) as(tab, () => {
      if (step === 'beat') return tab.beat();
      const due = [...tab.later.values()]; tab.later.clear(); for (const f of due) f();
    });
  }
}
function newGame() {
  time = T0; tabs = [];
  const s = E.createInitialState(T0, 7);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  s.channel.started = true; s.channel.name = 'Porch Cam';
  disk = new Map([[SAVE_KEY, JSON.stringify(s)]]);
}

test('what the player does in the newer tab stays, with the older one in the background', async () => {
  newGame();
  const old = await open(); old.hide(true);
  const played = await open();
  assert.equal(played.do('renameChannel', { name: 'Tab two' }).ok, true);
  seconds(3);
  assert.equal(onDisk().channel.name, 'Tab two');
  assert.equal(played.store.get().channel.name, 'Tab two');
  // the newer tab closes; the old one is brought back after hours and carries on from there
  played.fire('pagehide'); tabs = [old];
  time += 5 * 3600_000; old.hide(false); seconds(2);
  assert.equal(onDisk().channel.name, 'Tab two');
  assert.equal(old.store.get().channel.name, 'Tab two');
});

test('with both tabs in view, each keeps what was done in the other', async () => {
  newGame();
  const a = await open(), b = await open();
  a.do('renameChannel', { name: 'From A' });
  assert.equal(b.do('renameChannel', { name: '' }).ok, false);   // even a refused action starts from the newer save
  seconds(2);
  assert.equal(onDisk().channel.name, 'From A');
  b.do('renameChannel', { name: 'From B' }); a.fire('pagehide'); seconds(2);
  assert.equal(onDisk().channel.name, 'From B');
  assert.equal(a.store.get().channel.name, 'From B');
});

test('some tab always saves, also when all are in the background', async () => {
  newGame();
  const a = await open(), b = await open();
  a.hide(true); b.hide(true);
  const saves = () => { const from = onDisk().lastTick; seconds(3); return onDisk().lastTick - from; };
  assert.ok(saves() >= 2000, 'two tabs in the background');
  tabs = [b];
  assert.ok(saves() >= 1000, 'the tab that is left');
  tabs = [a];
  assert.ok(saves() >= 1000, 'the other one');
});

test('an import or a reset in one tab is not undone by the other', async () => {
  newGame();
  const a = await open(), b = await open();
  const next = E.createInitialState(T0 - 1000, 9);
  E.actions.chooseHome(next, { regionId: 'eastern_backyard' }, T0);
  as(b, () => b.store.replace(next)); tabs = [a]; seconds(1); a.fire('pagehide');
  assert.equal(onDisk().createdAt, T0 - 1000);
  assert.equal(a.reloads, 1, 'the other tab opens the imported game');

  newGame();
  const c = await open(), d = await open();
  as(d, () => d.store.reset()); tabs = [c]; seconds(1); c.fire('pagehide');
  assert.equal(disk.has(SAVE_KEY), false);
  assert.equal(c.reloads, 1);
});

test('a save that turns unreadable under an open game is replaced by the open game', async () => {
  newGame();
  const a = await open();
  disk.set(SAVE_KEY, '{"coins":'); seconds(1);
  assert.equal(onDisk().createdAt, T0);
  assert.equal(a.reloads, 0);
});

test('porch notes written in the newer tab stay', async () => {
  newGame();
  const a = await open('../js/store.js');   // the store the journal imports
  await as(a, () => import('../js/screens/journal.js?two-tabs'));
  seconds(3); a.fire('pagehide');
  const notes = JSON.parse(disk.get(LEDGER_KEY));
  notes.b.blue_jay = { n: 24 };   // the other tab watched a blue jay
  disk.set(LEDGER_KEY, JSON.stringify(notes)); a.fire('storage', { key: LEDGER_KEY });
  seconds(120); a.fire('pagehide');
  assert.equal(JSON.parse(disk.get(LEDGER_KEY)).b.blue_jay.n, 24);
});

test('what was looked at or wished for in the newer tab stays', async () => {
  newGame();
  const s = onDisk(); s.coins = 5000; s.journal.blue_jay = { seenHome: true, visits: 2, photos: [], photoCount: 0 };
  s.journal.mourning_dove = { seenHome: true, visits: 2, photos: [], photoCount: 0 };
  disk.set(SAVE_KEY, JSON.stringify(s));
  const a = await open();
  const [journal, shop, travel] = await as(a, () => Promise.all(['journal', 'shop', 'travel'].map(f => import(`../js/screens/${f}.js?marks`))));
  const badges = () => as(a, () => [journal, shop].map(m => m.badge(a.store.get())));
  const before = badges();
  assert.ok(before[0] > 1 && before[1], 'things to look at');
  const other = (key, value) => { const newValue = JSON.stringify(value); disk.set(key, newValue); a.fire('storage', { key, newValue }); };
  other('porchlight.journal.viewed', { blue_jay: 7 });
  other('porchlight.shop.seenAffordable', ITEMS.map(i => i.id));
  other('pb-travel-wanted', { pacific_coast: 'stellers_jay' });
  assert.deepEqual(badges(), [before[0] - 1, ''], 'the other tab looked at a bird and at the shop');
  // the player taps a wanted bird on the Travel page of the older tab
  let click;
  const part = () => ({ dataset: {}, style: { setProperty() {} }, children: [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, setAttribute() {}, removeAttribute() {}, focus() {},
    querySelector: part, querySelectorAll: () => [], closest: () => null, contains: () => true, matches: () => false, getBoundingClientRect: () => ({ top: 0, bottom: 0, height: 0 }), addEventListener(type, fn) { if (type === 'click') click ??= fn; }, removeEventListener() {} });
  Object.assign(a.document, { createElement: () => ({ content: { firstElementChild: part() } }), getElementById: part, querySelector: part, querySelectorAll: () => [], body: part() });
  as(a, () => {
    const leave = travel.mount(part(), { store: a.store, now: () => time, params: {}, go() {}, toast() {} });
    click({ target: { closest: sel => (sel === '[data-want]' ? { dataset: { want: 'english_hedgerow|european_robin' } } : null) } });
    leave?.();
  });
  assert.deepEqual(JSON.parse(disk.get('pb-travel-wanted')), { pacific_coast: 'stellers_jay', english_hedgerow: 'european_robin' });
});

test('a tab from before an update never writes the newer save back without its new birds', async () => {
  newGame();
  const old = await open(); seconds(2);
  // the updated game, in another tab, meets a bird that this version doesn't know
  const meet = () => { const s = onDisk(); s.lastTick = time; s.journal.moon_owl = { seenHome: true, visits: (s.journal.moon_owl?.visits || 0) + 1, photos: [], photoCount: 0 }; disk.set(SAVE_KEY, JSON.stringify(s)); };
  meet(); seconds(3); old.do('renameChannel', { name: 'Old tab' }); old.fire('pagehide');
  assert.equal(onDisk().journal.moon_owl?.visits, 1);
  assert.equal(old.reloads, 1, 'it reloads to get the update');
  // the reload still brings the old files: the tab stays as it is, and leaves the save alone
  const again = await open(undefined, old.session); tabs = [again];
  assert.equal(as(again, () => again.store.takeNotice()), 'outdated');
  meet(); seconds(5); again.do('renameChannel', { name: 'Old tab' }); again.fire('pagehide');
  assert.equal(onDisk().journal.moon_owl.visits, 2);
  assert.equal(again.reloads, 0, 'no going round in circles');
  assert.equal(disk.has(NEWER_KEY), false, 'nothing was dropped, so no copy either');
});
