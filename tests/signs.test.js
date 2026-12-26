// "Signs in the snow" (1.30.0): the Hokkaido expedition's tracking round. Once per expedition, never a loss, counted at
// the finish only when the legend was missed; lead points add up to clues with their own diary pages; saves keep it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { EXPEDITIONS, EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../js/data/expeditions.js';
import { SIGN_GAMES, SIGN_GAME_IDS, SIGN_BY_ID, signRound, ROUND } from '../js/data/fieldsigns.js';

const T0 = 1_800_000_000_000;
const X = 'hokkaido_marsh';
const EX = EXPEDITION_BY_ID[X];
const TX = E.TUNING.expedition, S = TX.signs;
const NOTES = EXPEDITION_BIRD_BY_ID[EX.legend].clues;

function ready(seed = 1) {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  s.stats.trips = TX.unlockTrips;
  s.coins = 100000; s.trinkets = 10000; s.feathers = 1000;
  return s;
}
/** Start an expedition with the legend planned (or kept out), optionally track, run it out and finish it. */
function trip(s, { legend = false, wrong = null, id = X } = {}) {
  if (s.expeditionNotes) E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  const r = E.actions.startExpedition(s, { expeditionId: id }, s.lastTick);
  assert.equal(r.ok, true, r.error);
  const x = s.expedition, ex = EXPEDITION_BY_ID[id];
  // force the legend in or out of the plan, so the test does not hang on luck
  x.plan = x.plan.filter(p => p.speciesId !== ex.legend);
  if (!x.plan.length) x.plan.push({ at: x.startedAt + 1000, speciesId: ex.birds[1] });
  if (legend) x.plan.push({ at: x.endsAt - 1000, speciesId: ex.legend });
  x.clue = !legend && s.expeditions[id].found[ex.legend] === undefined;
  let t = null;
  if (wrong !== null) { t = E.actions.trackSigns(s, { wrong }, x.startedAt + 60000); assert.equal(t.ok, true, t.error); }
  E.advance(s, x.endsAt);
  const f = E.actions.finishExpedition(s, {}, s.lastTick);
  assert.equal(f.ok, true, f.error);
  return { t, f };
}

test('sign data: Hokkaido has a game; every round is 3 of the legend\'s signs and 3 others, lookalikes later', () => {
  assert.deepEqual(SIGN_GAME_IDS, [X]);
  for (const [id, g] of Object.entries(SIGN_GAMES)) {
    assert.ok(EXPEDITION_BY_ID[id], id);
    for (const k of ['title', 'intro']) assert.ok(g[k].length > 5);
    assert.ok(g.guide.length >= 3 && g.done.sharp && g.done.clumsy);
    assert.ok(g.signs.filter(x => x.legend).length >= ROUND.legend);
    assert.ok(g.signs.filter(x => !x.legend && !x.close).length >= ROUND.others);
    assert.ok(g.signs.filter(x => x.close).length >= ROUND.closeAt.length);
    for (const x of g.signs) { assert.ok(!(x.legend && x.close)); assert.ok(x.name && x.note && SIGN_BY_ID[x.id] === x); }
  }
  for (let seed = 0; seed < 200; seed++) {
    for (const clues of [0, 3, 5, 7]) {
      const r = signRound(X, T0 + seed * 7919, clues);
      assert.equal(r.signs.length, 6);
      assert.equal(new Set(r.signs.map(x => x.id)).size, 6);
      assert.equal(r.signs.filter(x => x.legend).length, 3);
      assert.equal(r.signs.filter(x => x.close).length, ROUND.closeAt.filter(c => clues >= c).length);
    }
    assert.deepEqual(signRound(X, seed, 2), signRound(X, seed, 2), 'the same bank when reopened');
  }
  assert.equal(signRound('andes_antpitta_farm', 1, 0), null);
  assert.equal(signRound('nowhere', 1, 0), null);
});

test('trackSigns: once per expedition, only out on Hokkaido, only while the legend is unfound; never touches the plan', () => {
  const s = ready();
  assert.equal(E.actions.trackSigns(s, { wrong: 0 }, s.lastTick).error, 'no_expedition');
  assert.equal(E.actions.startExpedition(s, { expeditionId: 'andes_antpitta_farm' }, s.lastTick).ok, true);
  assert.equal(E.expeditionStatus(s).signs, null);
  assert.equal(E.actions.trackSigns(s, { wrong: 0 }, s.lastTick).error, 'no_sign_game');
  E.advance(s, s.expedition.endsAt); E.actions.finishExpedition(s, {}, s.lastTick); E.actions.seenExpeditionNotes(s, {}, s.lastTick);

  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).ok, true);
  const plan = JSON.stringify(s.expedition.plan), clue = s.expedition.clue;
  assert.deepEqual(E.expeditionStatus(s).signs, { available: true, played: false, wrong: null, points: null, reason: null, clues: 0, lead: 0, leadPerClue: S.perClue });
  const r = E.actions.trackSigns(s, { wrong: 2 }, s.lastTick + 1000);
  assert.equal(r.ok, true);
  assert.equal(r.points, S.clumsy); assert.equal(r.sharp, false);
  assert.equal(JSON.stringify(s.expedition.plan), plan, 'the plan is untouched');
  assert.equal(s.expedition.clue, clue);
  assert.equal(E.actions.trackSigns(s, { wrong: 0 }, s.lastTick + 2000).error, 'already_tracked');
  assert.equal(E.expeditionStatus(s, s.lastTick).signs.reason, 'already_tracked');

  const s2 = ready(2);
  assert.equal(E.actions.startExpedition(s2, { expeditionId: X }, s2.lastTick).ok, true);
  assert.equal(E.actions.trackSigns(s2, { wrong: 0 }, s2.expedition.endsAt).error, 'expedition_over');
  const s3 = ready(3);
  s3.expeditions[X].found[EX.legend] = T0;
  assert.equal(E.actions.startExpedition(s3, { expeditionId: X }, s3.lastTick).ok, true);
  assert.equal(E.actions.trackSigns(s3, { wrong: 0 }, s3.lastTick).error, 'legend_found');
  assert.equal(E.expeditionStatus(s3).signs.available, false);
  // odd payloads count as no wrong taps, never as a negative
  const s4 = ready(4);
  assert.equal(E.actions.startExpedition(s4, { expeditionId: X }, s4.lastTick).ok, true);
  assert.equal(E.actions.trackSigns(s4, { wrong: -3 }, s4.lastTick).points, S.sharp);
});

test('leads: a sharp round is half a clue, a clumsy one a quarter; they make clues with their own diary pages', () => {
  const s = ready();
  let { f } = trip(s, { wrong: 0 });
  assert.equal(f.clueGained, true); assert.equal(f.clues, 1);
  assert.equal(f.leadPoints, S.sharp); assert.equal(f.lead, 2); assert.equal(f.leadClue, false);
  ({ f } = trip(s, { wrong: 0 }));
  assert.equal(f.clues, 3, 'its own clue and one from two sharp leads');
  assert.equal(f.leadClue, true); assert.equal(f.lead, 0);
  assert.equal(f.clueText, NOTES[1]); assert.equal(f.leadClueText, NOTES[2], 'the lead\'s page comes after the trip\'s own');
  ({ f } = trip(s, { wrong: 3 }));
  assert.equal(f.clues, 4); assert.equal(f.lead, S.clumsy); assert.equal(f.leadClue, false);
  ({ f } = trip(s));                                   // skipped: exactly today's rules
  assert.equal(f.clues, 5); assert.equal(f.lead, S.clumsy); assert.equal(f.leadPoints, 0);
  const o = E.expeditionOptions(s).find(r => r.expeditionId === X);
  assert.equal(o.lead, S.clumsy); assert.equal(o.signGame, true); assert.equal(o.clueNotes.length, 5);
  assert.equal(E.expeditionOptions(s).find(r => r.expeditionId === 'kakapo' || r.expeditionId === 'nz_sanctuary_island').signGame, false);
});

test('leads: counted only when the legend was missed; finding it clears them; never past the pity cap', () => {
  const s = ready();
  trip(s, { wrong: 0 });
  assert.equal(s.expeditions[X].lead, 2);
  const { f } = trip(s, { legend: true, wrong: 0 });
  assert.ok(f.newFinds.includes(EX.legend));
  assert.equal(f.leadPoints, 0); assert.equal(f.leadClue, false);
  assert.equal(s.expeditions[X].lead, 0); assert.equal(s.expeditions[X].clues, 0);

  const p = ready(5);
  p.expeditions[X].clues = TX.pityClues - 1; p.expeditions[X].lead = 3;
  // the legend is sure now, but force it out to check the cap
  const { f: g } = trip(p, { wrong: 0 });
  assert.equal(g.clues, TX.pityClues);
  assert.equal(g.leadClue, false, 'no clue past the cap');
  assert.ok(p.expeditions[X].lead <= S.perClue - 1);
});

test('a sharp tracker meets the legend by the 6th Hokkaido trip at worst (8th without)', () => {
  for (const wrong of [0, null]) {
    const s = ready(9);
    let n = 0, found = false;
    while (!found && n < 20) {
      n++;
      if (s.expeditionNotes) E.actions.seenExpeditionNotes(s, {}, s.lastTick);
      assert.equal(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).ok, true);
      const x = s.expedition;
      const sure = s.expeditions[X].clues >= E.expeditionOptions(s).find(r => r.expeditionId === X).pityAt;
      x.plan = x.plan.filter(q => q.speciesId !== EX.legend);   // the worst luck: never found by chance
      if (!x.plan.length) x.plan.push({ at: x.startedAt + 1000, speciesId: EX.birds[1] });
      if (sure) x.plan.push({ at: x.endsAt - 1000, speciesId: EX.legend });
      x.clue = !sure;
      if (wrong !== null) assert.equal(E.actions.trackSigns(s, { wrong }, x.startedAt + 1000).ok, true);
      E.advance(s, x.endsAt);
      found = E.actions.finishExpedition(s, {}, s.lastTick).newFinds.includes(EX.legend);
    }
    assert.equal(n, wrong === null ? TX.pityClues + 1 : 6);
  }
});

test('saves: a round played mid-trip and the leads held survive a round trip; junk is repaired', () => {
  const s = ready();
  trip(s, { wrong: 0 });
  E.actions.seenExpeditionNotes(s, {}, s.lastTick);
  assert.equal(E.actions.startExpedition(s, { expeditionId: X }, s.lastTick).ok, true);
  E.actions.trackSigns(s, { wrong: 1 }, s.lastTick + 5000);
  const c = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(c.expedition.signs, s.expedition.signs);
  assert.equal(c.expeditions[X].lead, 2);
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(c))), JSON.parse(JSON.stringify(c)), 'migrate is stable');

  const j = JSON.parse(JSON.stringify(s));
  j.expeditions[X].lead = 99; j.expedition.signs = { wrong: 'x', points: 50 };
  const m = E.migrate(j);
  assert.equal(m.expeditions[X].lead, S.perClue - 1);
  assert.equal(m.expedition.signs.points, S.sharp);
  const old = JSON.parse(JSON.stringify(s));
  delete old.expeditions[X].lead; delete old.expedition.signs;
  const o = E.migrate(old);
  assert.equal(o.expeditions[X].lead, 0); assert.equal(o.expedition.signs, null);

  // field notes waiting with a lead's page survive too
  const t = ready(6);
  trip(t, { wrong: 0 }); E.actions.seenExpeditionNotes(t, {}, t.lastTick);
  const { f } = trip(t, { wrong: 0 });
  assert.equal(f.leadClue, true);
  const n = E.migrate(JSON.parse(JSON.stringify(t))).expeditionNotes;
  assert.equal(n.leadClue, true); assert.equal(n.leadClueText, f.leadClueText); assert.equal(n.clueText, f.clueText);
  for (const ex of EXPEDITIONS) if (!SIGN_GAMES[ex.id]) assert.equal(E.migrate(JSON.parse(JSON.stringify(t))).expeditions[ex.id].lead, 0);
});
