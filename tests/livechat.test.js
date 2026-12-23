// The live chat on the feeder cam: it talks about the birds a viewer can see. Runs the studio's real live tick
// against a stub of the few page elements it touches, and compares every line with what the cam is showing.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS } from '../js/data/birds.js';
import { STAGE_BY_ID } from '../js/data/items.js';
import { tickLive } from '../js/screens/studio.js';

const T0 = 1_800_000_000_000;
const SEC = 1000, MIN = 60 * SEC;

// ----- just enough of a page for the live panel -----
function element() {
  const el = {
    dataset: {}, style: {}, children: [], parent: null, className: '', innerHTML: '', textContent: '', offsetWidth: 100,
    classList: { add() {}, remove() {}, toggle() {} },
    get isConnected() { return !!el.parent; },
    get firstElementChild() { return el.children[0]; },
    appendChild(c) { c.parent = el; el.children.push(c); return c; },
    remove() { if (el.parent) el.parent.children.splice(el.parent.children.indexOf(el), 1); el.parent = null; },
    querySelector: () => null, closest: () => null,
  };
  return el;
}
globalThis.document = {
  createElement(tag) {
    const el = element();
    if (tag === 'template') Object.defineProperty(el, 'content', { get() { const li = element(); li.innerHTML = el.innerHTML; return { firstElementChild: li }; } });
    return el;
  },
};
/** The live panel: the cam scene (its zoom and two bird layers) and the chat log. `said` keeps every line. */
function livePanel() {
  const zoom = element(), layers = { back: element(), front: element() }, scene = element(), log = element(), said = [];
  scene.querySelector = s => (s === '.cam-zoom' ? zoom : layers[/data-layer="(\w+)"/.exec(s)?.[1]] || null);
  const add = log.appendChild;
  log.appendChild = li => { said.push(li.innerHTML); return add(li); };
  const body = element();
  body.querySelector = s => (s === '.st-live .cam' ? scene : s === '.st-chatlog' ? log : null);
  /** The species drawn on the cam whose middle is inside the frame of the running shot (scene units, 400 x 300). */
  const onCam = (state) => {
    const m = /scale\(([\d.]+)\) translate\((-?[\d.]+)%, (-?[\d.]+)%\)/.exec(zoom.style.transform);
    const z = Number(m[1]), x0 = -Number(m[2]) * 4;
    const byId = new Map(state.channel.live.birds.map(b => [String(b.id), b.speciesId]));
    return new Set([...layers.back.children, ...layers.front.children].filter(el => byId.has(el.dataset.bid))
      .filter(el => { const x = parseFloat(el.style.left) * 4; return x >= x0 && x <= x0 + 400 / z; }).map(el => byId.get(el.dataset.bid)));
  };
  return { body, said, onCam };
}
/** A busy channel, live on a big setup of mixed food. */
function liveStream(seed, stageId) {
  const s = E.createInitialState(T0, seed);
  E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
  let t = T0; while (!s.stats.visits) { t += SEC; E.advance(s, t); }
  E.actions.startChannel(s, {}, t);
  s.channel.subscribers = 60000; s.coins = 1e6; s.trinkets = 1e4; s.feathers = 1e3; s.pantryLevel = 3;
  s.homeList = BIRDS.filter(b => b.region === 'eastern_backyard').map(b => b.id);
  for (const id of ['log_table', 'stump_spread', 'garden_buffet', 'grand_banquet']) E.actions.unlockStage(s, { stageId: id }, t);
  const foods = ['sunflower', 'mixed_seed', 'suet_cake', 'mealworms', 'nyjer'];
  for (const f of foods) s.pantry[f] = 2000;
  const spots = Array.from({ length: STAGE_BY_ID[stageId].n }, (_, i) => ({ seedId: foods[i % foods.length], scoops: 3 }));
  const set = E.actions.setStreamLayout(s, { stageId, spots }, t);
  assert.equal(set.ok, true, JSON.stringify(set));
  s.nextId = seed * 1000;   // every game's stream has its own id, so each one opens its own chat
  const live = E.actions.goLive(s, {}, t);
  assert.equal(live.ok, true, JSON.stringify(live));
  return s;
}
const unescape = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/** What a chat line says, without its markup. A line about the past carries its time ("5m ago"). */
const read = html => ({ past: html.includes('st-ago'), text: unescape(html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<b>.*?<\/b>/, '').replace(/<[^>]+>/g, '')).trim() });
const named = text => BIRDS.filter(b => text.includes(b.name));

for (const stageId of ['stump_spread', 'grand_banquet']) {
  test(`live chat: only names birds the cam is showing (${stageId})`, () => {
    let lines = 0;
    const wrong = [];
    for (const seed of [3, 8]) {
      const s = liveStream(seed, stageId), panel = livePanel();
      let t = s.lastTick;
      for (let i = 0; i < 900 && s.channel.live; i++) {
        t += i % 300 === 299 ? 7 * MIN : SEC;   // now and then the phone was put away for a while
        E.advance(s, t);
        if (!s.channel.live) break;
        const from = panel.said.length;
        tickLive(panel.body, s, t);
        const cam = panel.onCam(s);
        for (const { past, text } of panel.said.slice(from).map(read)) {
          if (past) continue;
          // some of the fixed lines name a kind of bird instead ("you can tell the doves feel at home here")
          const kind = /\b(dove|woodpecker)s?\b/i.exec(text)?.[1].toLowerCase(), birds = named(text);
          if (!kind && !birds.length) continue;
          lines++;
          if (birds.some(b => !cam.has(b.id)) || (kind && ![...cam].some(id => id.includes(kind)))) wrong.push(`"${text}" (on cam: ${[...cam].join(', ') || 'nobody'})`);
        }
      }
    }
    assert.ok(lines >= 40, `the chat still talks about its guests (${lines} lines)`);
    assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${lines} lines name a bird that is not on camera`);
  });
}
