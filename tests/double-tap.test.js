// "Replace my porch" tapped twice before the page has loaded again: the game that was replaced stays in the kept copy.
// Runs the real store against a stubbed page.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { SAVE_KEY, BACKUP_KEY } from '../js/save.js';

const T0 = Date.UTC(2027, 0, 15, 12);
const game = at => { const s = E.createInitialState(at, 7); E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, at); return s; };

test('a second tap while the page loads again does not replace the kept copy of my own game', async () => {
  const mine = game(T0), other = game(T0 - 5 * 86400000);
  const disk = new Map([[SAVE_KEY, JSON.stringify(mine)]]);
  const localStorage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: k => disk.delete(k) };
  const page = { localStorage, window: { localStorage, addEventListener() {} }, document: { hidden: false, addEventListener() {} }, setInterval() {}, location: { reload() {} } };
  const before = Object.keys(page).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]), { now } = Date;
  for (const k of Object.keys(page)) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true });
  Date.now = () => T0 + 1000;
  try {
    const { store } = await import('../js/store.js?double-tap');
    store.init();
    assert.equal(store.replace(other), true);
    assert.equal(store.replace(other), true, 'the second tap is fine too');
    assert.equal(JSON.parse(disk.get(SAVE_KEY)).createdAt, other.createdAt);
    assert.equal(JSON.parse(disk.get(BACKUP_KEY)).createdAt, mine.createdAt);
  } finally {
    Date.now = now;
    for (const [k, d] of before) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  }
});
