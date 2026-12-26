// The Journal's bird pages: each one opens, and shows what it should. Runs the real screen against a stub of a page,
// and reads the markup of the card it opens.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS } from '../js/data/birds.js';
import { EXPEDITIONS } from '../js/data/expeditions.js';
import { MIGRANT_MONTHS, RARE_LOOK_NAMES } from '../js/data/seasons.js';
import { mount } from '../js/screens/journal.js';
import * as journal from '../js/screens/journal.js';

const T0 = Date.UTC(2027, 0, 15, 12);

// ----- just enough of a page for the Journal: every lookup finds an element, and nothing is drawn -----
let card = '';   // the markup of the last card that opened
function element() {
  const el = {
    dataset: {}, style: { setProperty() {} }, children: [], className: '', innerHTML: '', textContent: '', scrollTop: 0, offsetTop: 0, offsetWidth: 100, isConnected: true,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild: c => c, append() {}, remove() {}, replaceWith() {}, focus() {}, setAttribute() {}, getAttribute: () => null, hasAttribute: () => false, removeAttribute() {},
    addEventListener() {}, removeEventListener() {}, contains: () => true, matches: () => false, closest: () => null,
    querySelector: () => element(), querySelectorAll: () => [], getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }),
    get parentElement() { return element(); }, get firstElementChild() { return element(); },
  };
  return el;
}
const stub = { window: {}, MutationObserver: class { observe() {} disconnect() {} }, document: {
  body: element(), activeElement: null, hidden: false, addEventListener() {}, removeEventListener() {},
  getElementById: () => element(), querySelector: () => element(), querySelectorAll: () => [],
  createElement(tag) {
    const el = element();
    if (tag !== 'template') return el;
    return { set innerHTML(html) { if (/^<div class="sheet /.test(html)) card = html; }, content: { firstElementChild: el } };
  },
} };
/** Open the Journal at one bird's page and return the page's markup. The stub is there only meanwhile: other tests bring their own. */
function page(state, params) {
  card = '';
  const before = Object.keys(stub).map(k => [k, globalThis[k]]);
  Object.assign(globalThis, stub);
  try { mount(element(), { store: { get: () => state, subscribe: () => () => {}, dispatch() {} }, params, go() {} })(); }
  finally { for (const [k, v] of before) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
  return card;
}
function game() {
  const s = E.createInitialState(T0, 7);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  return s;
}

test('every expedition bird opens its page, found or not', () => {
  for (const ex of EXPEDITIONS) {
    const none = game(), all = game();
    all.expeditions = { ...all.expeditions, [ex.id]: { trips: 6, clues: 0, found: Object.fromEntries(ex.birds.map(id => [id, T0])), keepsakes: {}, souvenir: null, completedAt: T0 } };
    for (const id of ex.birds) for (const [state, found] of [[none, false], [all, true]]) {
      const html = page(state, { expBird: id });
      assert.ok(html.includes(`data-xid="${id}"`), `${id} opens (${found ? 'found' : 'not found'})`);
      assert.equal(html.includes('first found'), found, id);
      assert.ok(!html.includes('Rare look'), `${id}: rare looks belong to birds that visit the porch`);
    }
  }
});

test('an ordinary bird\'s page has its rare look, once it has visited home', () => {
  for (const b of BIRDS) {
    const s = game(), look = E.birdStatus(s, b.id).rareLook, name = RARE_LOOK_NAMES[look].toLowerCase();
    assert.ok(!page(s, { speciesId: b.id }).includes('Rare look'), `${b.id}: not met yet`);
    const entry = s.journal[b.id] = { ...s.journal[b.id], seenHome: true, visits: 3, firstSeenAt: T0, photos: [], photoCount: 0 };
    let html = page(s, { speciesId: b.id });
    assert.ok(html.includes(`data-id="${b.id}"`) && html.includes('>Rare look</h3>') && html.includes('Once in a long while'), `${b.id}: an empty slot`);
    entry.rare = { look, firstAt: T0, seen: 2, photo: null };
    html = page(s, { speciesId: b.id });
    assert.ok(html.includes(`jr-rare-stamp">${name}<`) && html.includes('no photo yet'), `${b.id}: the slot is filled`);
    assert.ok(html.indexOf('Rare look') < html.indexOf('Best photos'), `${b.id}: just above the photos`);
  }
});

test('the last ordinary bird of an expedition is sure to be found next time, and its page says so', () => {
  for (const ex of EXPEDITIONS) {
    const others = ex.birds.filter(id => id !== ex.legend), last = others.at(-1);
    const next = missing => {
      const s = game();
      s.expeditions[ex.id] = { ...s.expeditions[ex.id], trips: 4, found: Object.fromEntries(others.filter(id => !missing.includes(id)).map(id => [id, T0])) };
      return id => /Next expedition: ([^.]+)\./.exec(page(s, { expBird: id }))[1];
    };
    assert.equal(next([last])(last), 'sure this time', last);
    assert.notEqual(next([last])(ex.legend), 'sure this time', ex.legend);
    assert.notEqual(next(others.slice(-2))(last), 'sure this time', `${last}, when one more is missing`);
  }
});

test('a migrant\'s page names every month it is here', () => {
  const line = id => { const s = game(); s.journal[id] = { ...s.journal[id], seenHome: true, visits: 1, firstSeenAt: T0, photos: [], photoCount: 0 }; return /jr-migrant">([^<·]*?) ·/.exec(page(s, { speciesId: id }))[1]; };
  assert.equal(line('western_tanager'), 'here May and August to September');
  assert.equal(line('baltimore_oriole'), 'here May to August');
  assert.equal(line('varied_thrush'), 'here November to February');
  for (const id of Object.keys(MIGRANT_MONTHS)) assert.doesNotMatch(line(id), /(\b[A-Z]\w+) to \1/, id);
});

test('an owl\'s page speaks of "an owl box"', () => {
  const owls = BIRDS.filter(b => b.likes.includes('owl_box')).map(b => b.id), said = new Set();
  assert.ok(owls.length);
  for (const id of owls) for (const owned of [false, true]) for (const visits of [0, 3]) {
    const s = game();
    s.homeList = [...new Set([...s.homeList, id])];
    if (owned) s.owned.owl_box = 1;
    if (visits) s.journal[id] = { ...s.journal[id], seenHome: true, visits, firstSeenAt: T0, photos: [], photoCount: 0 };
    const html = page(s, { speciesId: id });
    assert.doesNotMatch(html, /\ba owl/i, id);
    for (const m of html.matchAll(/[^.>]*\ban owl box/gi)) said.add(m[0].trim());
  }
  assert.ok([...said].some(x => x.startsWith('I own an owl box')) && [...said].some(x => x.startsWith('The guidebook says it likes an owl box')), [...said].join(' | '));
});

test('a page quotes what a bird calls, not how its song is described', () => {
  for (const b of BIRDS) {
    const s = game();
    s.journal[b.id] = { ...s.journal[b.id], seenHome: true, visits: 3, firstSeenAt: T0, photos: [{ id: 'p1', at: T0, pose: 'sing', quality: 3, itemId: null }], photoCount: 1 };
    const quote = /Caught it mid-song[^"&]*(?:"|&quot;)(.*?)(?:"|&quot;), I/.exec(page(s, { speciesId: b.id }));
    assert.ok(quote, `${b.id}: the note is there`);
    assert.doesNotMatch(quote[1], /, an? /, b.id);
  }
});

test('a bird\'s page shows his name and hers, and offers to rename them once they have visited home', async () => {
  const { porchName, NICK_AT } = await import('../js/screens/nicknames.js');
  const s = game(), id = 'northern_cardinal';
  assert.ok(!page(s, { speciesId: id }).includes('data-rename'), 'not met yet: nothing to name');
  const e = s.journal[id] = { ...s.journal[id], seenHome: true, visits: 2, firstSeenAt: T0, photos: [], photoCount: 0, looks: { m: true, f: false } };
  let html = page(s, { speciesId: id });
  assert.ok(html.includes('data-rename') && html.includes('>Give him a nickname<') && !html.includes('known on the porch'), 'can name him, no name yet');
  e.visits = NICK_AT; e.looks.f = true;
  html = page(s, { speciesId: id });
  assert.ok(html.includes(`known on the porch as "${porchName(id, 'm')}"`) && html.includes(`"${porchName(id, 'f')}"`) && html.includes('>Rename<'), 'both names, and Rename');
  assert.ok(html.includes(`calling him ${porchName(id, 'm')} and her ${porchName(id, 'f')}.`), 'the porch note names both');
  e.nick = { f: 'Rosa' };
  html = page(s, { speciesId: id });
  assert.ok(html.includes('"Rosa"') && html.includes(`I call him ${porchName(id, 'm')} and her Rosa.`), 'my own name for her');
});
