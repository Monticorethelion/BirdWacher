// Settings, "Open a .json file": every choice of a file is checked, also the same file twice. Runs the real sheet against a stub of a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { openSettings } from '../js/settings.js';

const T0 = Date.UTC(2027, 0, 15, 12);

test('the same file can be chosen again after "Not now", and a save from a newer version waits for the update', async () => {
  const s = E.createInitialState(T0, 7);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  const parts = new Map();   // one element per selector
  const element = () => ({ innerHTML: '', value: '', dataset: {}, children: [], style: {}, classList: { add() {}, toggle() {} }, setAttribute() {}, hasAttribute: () => true, getAttribute: () => '', addEventListener(type, fn) { this['on' + type] = fn; },
    appendChild() {}, contains: () => true, focus() {}, querySelector(q) { if (!parts.has(q)) parts.set(q, element()); return parts.get(q); }, parentElement: { children: [] } });
  const sheet = element(), page = { document: { getElementById: element, activeElement: null, addEventListener() {}, createElement: () => ({ content: { firstElementChild: sheet } }) }, MutationObserver: class { observe() {} } };
  const before = Object.keys(page).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const k of Object.keys(page)) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true });
  try {
    openSettings({ store: { get: () => s } });
    const input = parts.get('[data-file]'), out = parts.get('[data-out="check"]');
    const file = { text: async () => JSON.stringify(s) };
    const tap = act => sheet.onclick({ target: { closest: () => ({ dataset: { act } }) } });
    let picked;
    input.click = () => { if (input.value === 'my-save.json') return; input.value = 'my-save.json'; input.files = [file]; picked = input.onchange(); };   // a browser says nothing when the choice stays the same
    for (const time of ['first', 'second']) {
      await tap('file'); await picked;
      assert.match(out.innerHTML, /Replace my porch/, `the ${time} time`);
      await tap('cancel');
      assert.equal(out.innerHTML, '');
    }
    // a save with a bird that only a newer version knows: it would be dropped, so the save stays out
    file.text = async () => JSON.stringify({ ...s, homeList: [...s.homeList, 'moon_owl'] });
    await tap('file'); await picked;
    assert.match(out.innerHTML, /Update the game first/);
    assert.doesNotMatch(out.innerHTML, /Replace my porch/);
  } finally { for (const [k, d] of before) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
});
