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
  const classes = new Set();
  const el = {
    dataset: {}, style: {}, children: [], parent: null, className: '', innerHTML: '', textContent: '', offsetWidth: 100,
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: c => classes.has(c) },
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
  /** The birds (species and look) drawn on the cam whose middle is inside the frame of the running shot (scene units,
   *  400 x 300). One that is fading out is on its way off the picture. */
  const onCam = (state) => {
    const m = /scale\(([\d.]+)\) translate\((-?[\d.]+)%, (-?[\d.]+)%\)/.exec(zoom.style.transform);
    const z = Number(m[1]), x0 = -Number(m[2]) * 4;
    const ids = new Set(state.channel.live.birds.map(b => String(b.id)));
    return [...layers.back.children, ...layers.front.children].filter(el => ids.has(el.dataset.bid) && !el.classList.contains('leave'))
      .filter(el => { const x = parseFloat(el.style.left) * 4; return x >= x0 && x <= x0 + 400 / z; }).map(el => pictured(el.innerHTML));
  };
  return { body, said, onCam };
}
/** Which bird a picture shows, and in which look ('' is the usual one). */
const pictured = html => {
  const id = / data-bird="(\w+)"/.exec(html)?.[1];
  return id ? { id, look: / data-variant="(\w+)"/.exec(html)?.[1] || '' } : null;
};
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
const read = html => ({ pic: pictured(html), past: html.includes('st-ago'), text: unescape(html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<b>.*?<\/b>/, '').replace(/<[^>]+>/g, '')).trim() });
const named = text => BIRDS.filter(b => text.replace('Titmice', 'Titmouse').includes(b.name));

/** Watch a few streams on a setup: every line of the chat that is about now, with the birds in the frame as it was said
 *  (`birds`, and just their species in `cam`), the bird pictured beside it (`pic`) and the number of birds in the frame a
 *  second before (`before`). */
const watched = {};
function watch(stageId) {
  if (watched[stageId]) return watched[stageId];
  const out = [];
  for (const seed of [3, 8]) {
    const s = liveStream(seed, stageId), panel = livePanel();
    let t = s.lastTick, before = 0;
    for (let i = 0; i < 900 && s.channel.live; i++) {
      t += i % 300 === 299 ? 7 * MIN : SEC;   // now and then the phone was put away for a while
      E.advance(s, t);
      if (!s.channel.live) break;
      const from = panel.said.length;
      tickLive(panel.body, s, t);
      const birds = panel.onCam(s), cam = birds.map(b => b.id);
      for (const { past, text, pic } of panel.said.slice(from).map(read)) if (!past) out.push({ text, pic, birds, cam, before });
      before = cam.length;
    }
  }
  return (watched[stageId] = out);
}
const showing = cam => `(on cam: ${cam.join(', ') || 'nobody'})`;

for (const stageId of ['stump_spread', 'grand_banquet']) {
  test(`live chat: only names birds the cam is showing (${stageId})`, () => {
    let lines = 0;
    const wrong = [];
    for (const { text, cam } of watch(stageId)) {
      // some of the fixed lines name a kind of bird instead ("you can tell the doves feel at home here")
      const kind = /\b(dove|woodpecker)s?\b/i.exec(text)?.[1].toLowerCase(), birds = named(text);
      if (!kind && !birds.length) continue;
      lines++;
      if (birds.some(b => !cam.includes(b.id)) || (kind && !cam.some(id => id.includes(kind)))) wrong.push(`"${text}" ${showing(cam)}`);
    }
    assert.ok(lines >= 40, `the chat still talks about its guests (${lines} lines)`);
    assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${lines} lines name a bird that is not on camera`);
  });

  test(`live chat: a number of birds in the picture is the number the cam is showing (${stageId})`, () => {
    // lines about the whole stream ("5 kinds of birds already", "9 birds at once, new record?") are not about the picture
    let lines = 0;
    const wrong = [];
    for (const { text, cam, before } of watch(stageId)) {
      const all = /^(\d+) birds on screen right now/.exec(text), gone = /^(\d+) birds? just vanished/.exec(text);
      const party = /^here come (\d+) | gang x(\d+) |^(\d+) .+ at once, i can't cope|^incoming: (\d+) |^FLOCK INCOMING\. (\d+) /.exec(text);
      if (!all && !gone && !party) continue;
      lines++;
      const said = Number((all || gone || party).slice(1).find(Boolean));
      const there = all ? cam.length : gone ? before : Math.max(0, ...named(text).map(b => cam.filter(id => id === b.id).length));
      // (a party may join others of its kind, so there can be more of them in the picture than it brought)
      if (party ? said > there : said !== there) wrong.push(`"${text}" ${showing(cam)}`);
    }
    assert.ok(lines >= 3, `the chat still counts birds (${lines} lines)`);
    assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} of ${lines} lines count birds that are not on camera`);
  });

  test(`live chat: the picture beside a line has the look of a bird the cam is showing (${stageId})`, () => {
    let female = 0;
    const wrong = [], say = b => `${b.id} (${b.look || 'usual look'})`;
    for (const { text, pic, birds } of watch(stageId)) {
      if (!pic) continue;
      if (E.femaleLook(pic.look)) female++;
      if (!birds.some(b => b.id === pic.id && b.look === pic.look)) wrong.push(`"${text}" pictures ${say(pic)}, on cam: ${birds.map(say).join(', ')}`);
    }
    assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} lines picture a look that is not on camera`);
    assert.ok(female >= 5, `females get their own picture (${female} lines)`);
  });
}
