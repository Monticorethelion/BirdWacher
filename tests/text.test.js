// The words the game puts together itself: "a" or "an", one or many, and chat lines that must be true.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIRDS } from '../js/data/birds.js';
import { EXPEDITIONS, EXPEDITION_BIRDS } from '../js/data/expeditions.js';
import { STAGE_BY_ID } from '../js/data/items.js';
import { count, withA, withThe } from '../js/ui.js';
import * as ui from '../js/ui.js';
import { aBird, starsHTML } from '../js/screens/porch.js';
import { newLookLine, seasonLookLine } from '../js/screens/notify.js';
import * as notify from '../js/screens/notify.js';
import { RARE_LOOK_NAMES, SEASON_LOOKS } from '../js/data/seasons.js';
import { legendWords } from '../js/screens/xwords.js';
import { guestPool, clipLine, clipCaption, layoutLine, grantTask } from '../js/screens/studio.js';

// names that start with a vowel letter but not with a vowel sound: "a European Robin", "a Ural Owl"
const SOUNDS_LIKE_Y = /^(European|Eurasian|Ural) /;
const article = name => (/^[AEIOU]/.test(name) && !SOUNDS_LIKE_Y.test(name) ? 'an' : 'a');
/** Every "a" or "an" in front of the name has to fit it. */
function checkArticles(line, name) {
  for (const m of line.matchAll(/\b(an?) (?=[A-Z])/gi)) {
    if (line.startsWith(name, m.index + m[0].length)) assert.equal(m[1].toLowerCase(), article(name), line);
  }
}

test('text: "a" or "an" fits every bird, on the porch and in the livestream chat', () => {
  for (const b of [...BIRDS, ...EXPEDITION_BIRDS]) assert.equal(withA(b.name), `${article(b.name)} ${b.name}`);
  let lines = 0;
  for (const b of BIRDS) {
    assert.equal(aBird(b.id), `${article(b.name)} ${b.name}`);
    const said = [...guestPool({ ...b, rarity: 3 }, 'suet', 1, null, 'Deep Forest'), ...guestPool(b, 'suet', 3, null)];
    for (const kind of ['first', 'rare']) {
      said.push(clipCaption({ kind, speciesId: b.id }));
      for (let seed = 0; seed < 12; seed++) said.push(clipLine({ kind, speciesId: b.id }, `${b.id}${seed}`));
    }
    for (const line of said) { checkArticles(line, b.name); if (new RegExp(`\\ban? ${b.name}`, 'i').test(line)) lines++; }
  }
  assert.ok(lines >= BIRDS.length * 5, `lines with "a" or "an" were built (${lines})`);
});

test('text: one of a thing is not "1 things"', () => {
  assert.equal(count(1, 'coin'), '1 coin');
  assert.equal(count(1.4, 'coin'), '1 coin');
  assert.equal(count(0, 'coin'), '0 coins');
  assert.equal(count(12500, 'coin'), '12.5k coins');
  assert.match(starsHTML(1), /aria-label="1 star"/);
  assert.match(starsHTML(3), /aria-label="3 stars"/);
});

test('text: a flock of titmice, and regions with "the"', () => {
  assert.equal(clipCaption({ kind: 'flock', speciesId: 'tufted_titmouse', count: 3 }), 'A flock of 3 Tufted Titmice drops in');
  assert.equal(clipCaption({ kind: 'flock', speciesId: 'house_finch', count: 3 }), 'A flock of 3 House Finches drops in');
  assert.match(grantTask({ type: 'photo_group', goal: 3, params: { group: { kind: 'region', value: 'pacific_coast' } } }), /^Photograph 3 different birds from the Pacific Coast\./);
  for (const ex of EXPEDITIONS) {
    const place = withThe(ex.name);
    assert.equal(place, ex.id === 'nz_sanctuary_island' ? ex.name : `the ${ex.name}`);
    assert.ok(legendWords(ex.id, ex.name).kicker.includes(` at ${place}`), legendWords(ex.id, ex.name).kicker);
  }
});

test('live chat: "every dish has a customer" only when every dish has one', () => {
  const stage = STAGE_BY_ID.grand_banquet;
  const spots = Array.from({ length: stage.n }, (_, index) => ({ index, cell: { seedId: 'suet_cake', scoops: 2 }, left: 20, pct: 0.8 }));
  const said = on => {
    const birds = on.map((spot, i) => ({ id: i, speciesId: 'blue_jay', spot, at: 0 }));
    const si = { stage, spots, birds, vessels: [], decor: [], location: 'none', species: 1, guestCount: 5 };
    const lines = new Set();
    for (let seed = 0; seed < 400; seed++) lines.add(layoutLine(si, seed, birds, birds.length));
    return lines;
  };
  // (this one first: the chat does not say the same line twice in a row)
  const crowded = stage.slotSpots.filter(l => l.length > 1).flat().slice(0, 5);   // five birds, but not at every vessel
  assert.ok(crowded.length === 5 && !said(crowded).has('every dish has a customer'));
  const one = stage.slots.map((_, k) => stage.slotSpots[k][0]);   // a bird at each vessel
  assert.ok(said(one).has('every dish has a customer'));
});

test('text: a new look says what it is: a female, or another colour of the same bird', () => {
  assert.equal(newLookLine('northern_cardinal', 'f', true), 'A female Northern Cardinal is on the porch! Now you have seen the pair.');
  assert.equal(newLookLine('northern_cardinal', 'f', false), 'A female Northern Cardinal is on the porch!');
  assert.equal(newLookLine('american_goldfinch', 'w', true), seasonLookLine('american_goldfinch'));
  const forms = BIRDS.filter(b => b.forms);
  assert.ok(forms.length);
  for (const b of forms) assert.equal(newLookLine(b.id, b.forms.variant, true), `A ${b.forms.label} ${b.name} is on the porch! Now you have seen both colours.`);
});

test('text: birds in a seasonal plumage or a rare look', () => {
  assert.equal(seasonLookLine('american_goldfinch'), 'An American Goldfinch in winter plumage! A new look for the journal.');
  for (const id of Object.keys(SEASON_LOOKS)) checkArticles(seasonLookLine(id), BIRDS.find(b => b.id === id).name);
  // the lines about rare looks ("a leucistic Blue Jay") have a fixed "a": a new look that needs "an" has to change them
  for (const name of Object.values(RARE_LOOK_NAMES)) assert.equal(withA(name.toLowerCase()), `a ${name.toLowerCase()}`);
});

test('text: the call in the bubble over a tapped bird is never cut inside a word', () => {
  for (const b of BIRDS) {
    const said = ui.shortCall(b.call), next = b.call.trim().slice(said.length);
    assert.ok(said.length > 0 && said.length <= 18 && b.call.trim().startsWith(said), `${b.id}: ${said}`);
    assert.doesNotMatch(next, /^[\p{L}!?]/u, `${b.id}: "${said}" of "${b.call}"`);
  }
  assert.equal(ui.shortCall('oh sweet canada-canada-canada'), 'oh sweet canada');
  assert.equal(ui.shortCall('kwink-kwink! twen-ty-EIGHT!'), 'kwink-kwink!');
  assert.equal(ui.shortCall('chirp!'), 'chirp!');
});

test('text: the notes about an expedition put "the" only in front of a place that takes one', () => {
  assert.deepEqual(EXPEDITIONS.map(x => notify.expeditionPlace(x.id)), EXPEDITIONS.map(x => withThe(x.name)));
  assert.equal(notify.expeditionPlace('nz_sanctuary_island'), 'New Zealand Sanctuary Island');
  assert.equal(notify.expeditionPlace('hokkaido_marsh'), 'the Hokkaido Winter Marsh');
});
