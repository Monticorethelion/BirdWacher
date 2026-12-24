// The Studio's setup with one part open: the picture stays at the top only where it leaves room for the choices.
// Runs the real screen against a stub of a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { mount } from '../js/screens/studio.js';

const T0 = 1_800_000_000_000, PICTURE = 170;

// ----- just enough of a page for the Studio: drawing the setup makes a new picture, as a browser does -----
function element() {
  const classes = new Set(), on = {};
  return {
    dataset: {}, children: [], textContent: '', innerHTML: '', scrollTop: 0, offsetTop: 0, on,
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle: (c, yes) => (yes ? classes.add(c) : classes.delete(c)) },
    addEventListener(type, fn) { on[type] = fn; }, removeEventListener() {}, setAttribute() {},
    querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({}),
  };
}
/** Open the setup's place part on a screen this high, then let coins arrive. Returns the picture before and after. */
function placeOpen(height) {
  const s = E.createInitialState(T0, 3);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  for (let t = T0; !s.stats.visits;) E.advance(s, t += 1000);
  assert.ok(E.actions.startChannel(s, {}, s.lastTick).ok);
  let pin = null, changed;
  const screen = element(), body = element(), tabs = element();
  Object.defineProperty(body, 'innerHTML', { set(html) { pin = html.includes('class="st-pin"') ? Object.assign(element(), { offsetHeight: PICTURE }) : null; } });
  body.querySelector = q => (q === '.st-pin' ? pin : null);
  tabs.querySelector = () => Object.assign(element(), { parentElement: element() });
  Object.assign(screen, { clientHeight: height, firstElementChild: element(), querySelector: q => (q === '.st-body' ? body : tabs) });
  const before = globalThis.window;
  globalThis.window = element();
  try {
    const leave = mount(screen, { params: {}, now: () => s.lastTick, go() {}, toast() {}, store: { get: () => s, dispatch() {}, onEvent: () => () => {}, subscribe(fn) { changed = fn; return () => {}; } } });
    const button = { dataset: { act: 'mode', id: 'place' }, getBoundingClientRect: () => ({}) };
    body.on.click({ target: { closest: q => (q === '[data-act]' ? button : null) } });
    const opened = pin;
    screen.scrollTop = 260;
    s.coins += 25; changed();
    const redrawn = pin;
    assert.ok(opened && redrawn && redrawn !== opened, 'the setup was drawn again');
    assert.equal(screen.scrollTop, 260, 'the page stays where it was');
    leave();
    return [opened, redrawn].map(p => p.classList.contains('loose'));
  } finally { if (before === undefined) delete globalThis.window; else globalThis.window = before; }
}

test('on a phone held sideways the picture scrolls along, also after the page draws again', () => {
  assert.deepEqual(placeOpen(300), [true, true]);
});

test('on an upright phone the picture stays at the top', () => {
  assert.deepEqual(placeOpen(750), [false, false]);
});
