// Storage full or blocked: the game tells the player once that nothing is being saved, and again only if it happens again later.
// Runs the real store against a stubbed page and a stubbed localStorage that can refuse to write.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { SAVE_KEY } from '../js/save.js';

const T0 = Date.UTC(2027, 0, 15, 12);

test('when saves stop going through, the player is told once per spell', async () => {
  const s = E.createInitialState(T0, 7);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  const disk = new Map([[SAVE_KEY, JSON.stringify(s)]]);
  let full = false, time = T0, beat;
  const localStorage = { getItem: k => disk.get(k) ?? null, setItem(k, v) { if (full) throw new Error('quota'); disk.set(k, v); }, removeItem: k => disk.delete(k) };
  const page = { localStorage, window: { localStorage, addEventListener() {} }, document: { hidden: false, addEventListener() {} }, setInterval(f) { beat = f; } };
  const before = Object.keys(page).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]), { now } = Date, { warn } = console;
  for (const k of Object.keys(page)) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true });
  Date.now = () => time; console.warn = () => {};
  try {
    const { store } = await import('../js/store.js?storage-full');
    let told = 0;
    const seconds = n => { for (let i = 0; i < n; i++) { time += 1000; beat(); if (store.takeFailing()) told++; } };
    store.init(); seconds(5);
    assert.equal(told, 0, 'all is well');
    full = true; seconds(30);
    assert.equal(told, 1, 'said once, not every second');
    assert.equal(store.failing, true);
    for (let i = 0; i < 5; i++) { full = false; seconds(3); full = true; seconds(3); }
    assert.equal(told, 1, 'not again while it comes and goes');
    full = false; seconds(2);
    assert.equal(store.failing, false);
    assert.equal(JSON.parse(disk.get(SAVE_KEY)).lastTick, time, 'saving again by itself');
    seconds(90); full = true; seconds(5);
    assert.equal(told, 2, 'a new spell');
  } finally {
    Date.now = now; console.warn = warn;
    for (const [k, d] of before) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
});
