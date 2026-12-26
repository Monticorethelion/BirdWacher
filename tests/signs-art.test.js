// "Signs in the snow" (1.30.0): the art (js/art/signs.js) and the screen helpers (js/screens/signs.js, beforeNotes).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { SIGN_GAMES, SIGN_BY_ID, ROUND } from '../js/data/fieldsigns.js';
import { signSVG, SIGN_ART_IDS, bankSVG, BANK_SLOTS, bankMarkSVG, BANK_MARK } from '../js/art/signs.js';
import { clueShare, clueBit, leadMeterHTML, leadNotesHTML, SIGN_LEGEND } from '../js/screens/signs.js';
import { beforeNotes } from '../js/screens/xwords.js';
import { WILD_SPOTS, WILD_Q } from '../js/art/wilderness.js';

const noIds = s => s.replace(/sg[0-9a-z]+/g, 'ID');

test('every sign has its own drawing: non-empty, the same every call, never throws on an unknown id', () => {
  assert.deepEqual([...SIGN_ART_IDS].sort(), Object.keys(SIGN_BY_ID).sort());
  for (const id of Object.keys(SIGN_BY_ID)) {
    const a = signSVG(id), b = signSVG(id, { size: 64 });
    assert.ok(a.length > 1500, `${id} draws something`);
    assert.match(a, /^<svg [^>]*viewBox="0 0 100 100"/);
    assert.doesNotMatch(a, /NaN|undefined/, id);
    assert.equal(noIds(a), noIds(signSVG(id)), `${id} is deterministic`);
    assert.match(b, /width="64"/);
  }
  for (const bad of ['nope', '', null, undefined, 42, '__proto__', 'constructor']) {
    const s = signSVG(bad);
    assert.match(s, /^<svg [^>]*><\/svg>$/, String(bad));
  }
});

test('the bank: drawn for every place with a sign game, six slots that never overlap and stay on the bank', () => {
  for (const id of Object.keys(SIGN_GAMES)) {
    for (const tod of ['dawn', 'day', 'dusk', 'night', 'bogus']) {
      const s = bankSVG(id, { timeOfDay: tod });
      assert.ok(s.length > 3000 && !/NaN|undefined/.test(s), `${id} ${tod}`);
    }
    const slots = BANK_SLOTS[id];
    assert.equal(slots.length, ROUND.legend + ROUND.others);
    for (const p of slots) {
      assert.ok(p.s >= 96, 'big enough to read and tap at phone size');
      assert.ok(p.x - p.s / 2 >= 0 && p.x + p.s / 2 <= 360 && p.y - p.s / 2 >= 66 && p.y + p.s / 2 <= 330, 'on the snow, below the stream');
    }
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i], b = slots[j];
      const apart = Math.abs(a.x - b.x) >= (a.s + b.s) / 2 - 4 || Math.abs(a.y - b.y) >= (a.s + b.s) / 2 - 4;
      assert.ok(apart, `slots ${i} and ${j} overlap`);
    }
    // the porch's marker (a line of prints with a see-through button over them) sits on the near bank: the whole
    // button, not only its centre, stays clear of every bird's spot and of the legend's "?"
    const m = BANK_MARK[id];
    assert.ok(m && bankMarkSVG(id).includes('<svg'));
    assert.ok(m.w * 390 >= 44 && m.h * 560 >= 44, 'the button is a full tap target');
    assert.ok(m.y > 420 / 560 && m.y < 462 / 560, 'centred on the near bank, between the river and the sill');
    const q = WILD_Q[id];
    assert.ok(Math.hypot((m.x - q.x) * 390, (m.y - q.y) * 560) > 60);
    for (const [bird, sp] of Object.entries(WILD_SPOTS[id])) {
      const hh = sp.w * 390 / 560;
      const overlapX = m.x + m.w / 2 > sp.x - sp.w / 2 && m.x - m.w / 2 < sp.x + sp.w / 2, overlapY = m.y + m.h / 2 > sp.y - hh && m.y - m.h / 2 < sp.y;
      assert.ok(!(overlapX && overlapY), `the marker overlaps ${bird}'s box`);
    }
    // no text in the scene, and the prints are dimmed at night
    assert.doesNotMatch(bankMarkSVG(id), /<text/);
    assert.match(bankMarkSVG(id, { timeOfDay: 'night' }), /feColorMatrix/);
    assert.doesNotMatch(bankMarkSVG(id, { timeOfDay: 'day' }), /feColorMatrix/);
  }
  assert.match(bankSVG('nowhere'), /^<svg [^>]*><\/svg>$/);
  assert.equal(bankMarkSVG('nowhere'), '');
  assert.ok(SIGN_LEGEND.hokkaido_marsh);
});

test('the words for tracking: the player reads parts of a clue, never "lead"', () => {
  const S = E.TUNING.expedition.signs;
  assert.equal(clueShare(S.sharp, S.perClue), 'half a clue');
  assert.equal(clueShare(S.clumsy, S.perClue), 'a quarter of a clue');
  assert.equal(clueShare(3), 'three quarters of a clue');
  assert.equal(clueBit(S.clumsy, S.perClue), 'a quarter clue');
  const o = { signGame: true, legendFound: false, lead: 2, clues: 2, pityAt: 7, leadPerClue: S.perClue };
  assert.match(leadMeterHTML(o), /and half a clue from tracking/);
  assert.equal(leadMeterHTML({ ...o, lead: 0 }), '');
  assert.equal(leadMeterHTML({ ...o, legendFound: true }), '');
  assert.equal(leadMeterHTML({ ...o, clues: 7 }), '');
  assert.equal(leadNotesHTML({ leadPoints: 0 }), '');
  assert.match(leadNotesHTML({ leadPoints: 1, lead: 3, leadClue: false }), /Tracking on the bank: a quarter clue toward the next one\./);
  assert.match(leadNotesHTML({ leadPoints: 2, lead: 2, leadClue: false }), /Tracking on the bank: half a clue toward the next one\./);
  const page = leadNotesHTML({ leadPoints: 2, lead: 0, leadClue: true, leadClueIndex: 4, leadClueText: 'A <big> feather' });
  assert.match(page, /Tracking on the bank added up to another clue:/);
  assert.match(page, /diary scrap 5/);
  assert.match(page, /A &lt;big&gt; feather/);
  // nothing the player reads says "lead"
  for (const html of [leadMeterHTML(o), leadNotesHTML({ leadPoints: 1, lead: 1 }), page]) assert.doesNotMatch(html.replace(/class="[^"]*"/g, ''), /\blead/i);
  for (const g of Object.values(SIGN_GAMES)) {
    for (const t of [g.title, g.intro, ...g.guide, g.done.sharp, g.done.clumsy, ...g.signs.flatMap(x => [x.name, x.note])]) assert.doesNotMatch(t, /\blead/i, t);
    assert.ok(!g.signs.some(x => /barred owl/i.test(x.name)), 'no sign is named after the barred owl (a real species)');
  }
});

test('before the field notes, the desk shows the lead as it was (a lead that made a clue too)', () => {
  const T0 = 1_800_000_000_000, X = 'hokkaido_marsh';
  for (const [start, wrong, wantBefore] of [[2, 0, 2], [0, 2, 0], [3, 0, 3], [1, 1, 1]]) {
    const s = E.createInitialState(T0, 5);
    E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0);
    s.stats.trips = E.TUNING.expedition.unlockTrips; s.coins = 1e5; s.feathers = 100; s.trinkets = 1000;
    s.expeditions[X].lead = start;
    assert.equal(E.actions.startExpedition(s, { expeditionId: X }, T0).ok, true);
    const x = s.expedition;
    x.plan = x.plan.filter(p => p.speciesId !== 'blakistons_fish_owl'); x.clue = true;
    assert.equal(E.actions.trackSigns(s, { wrong }, T0 + 60000).ok, true);
    E.advance(s, x.endsAt);
    const f = E.actions.finishExpedition(s, {}, x.endsAt);
    assert.equal(f.ok, true);
    const before = beforeNotes(s).expeditions[X];
    assert.equal(before.lead, wantBefore, `start ${start}, wrong ${wrong}`);
    assert.equal(before.clues, s.expeditionNotes.prevClues);
  }
});
