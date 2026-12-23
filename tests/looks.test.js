// Female looks (Monti, 2026-12-22): species whose female looks clearly different visit as male or female.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
import { birdVariants, birdSVG } from '../js/art/bird.js';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN;
const FEMALES = ['rose_breasted_grosbeak', 'red_winged_blackbird', 'townsends_warbler', 'cockatiel', 'crimson_chat', 'hooded_oriole', 'gilded_flicker', 'house_sparrow', 'red_bellied_woodpecker', 'indigo_bunting', 'northern_flicker', 'rufous_hummingbird', 'eastern_bluebird', 'black_headed_grosbeak', 'pyrrhuloxia', 'phainopepla', 'eurasian_blackbird', 'passerinis_tanager', 'red_legged_honeycreeper', 'hoffmanns_woodpecker', 'mulga_parrot',
  'northern_cardinal', 'american_goldfinch', 'baltimore_oriole', 'ruby_throated_hummingbird', 'house_finch', 'annas_hummingbird',
  'western_tanager', 'varied_thrush', 'gambels_quail', 'lesser_goldfinch', 'costas_hummingbird', 'vermilion_flycatcher', 'common_chaffinch',
  'eurasian_bullfinch', 'green_honeycreeper', 'white_necked_jacobin', 'resplendent_quetzal', 'zebra_finch', 'splendid_fairywren'];

test('looks: the 19 approved species (and 7 of the first wave and 14 of the second wave of new birds) are marked female, and each has female art that differs from the male', () => {
  assert.deepEqual(BIRDS.filter(b => b.female).map(b => b.id).sort(), [...FEMALES].sort());
  for (const id of FEMALES) {
    assert.ok(birdVariants(id).some(v => v.id === 'f'), `${id} has female art`);
    assert.notEqual(birdSVG(id, { variant: 'f', size: 80 }).replace(/id="[^"]*"|#[a-z]+\d+/g, ''), birdSVG(id, { size: 80 }).replace(/id="[^"]*"|#[a-z]+\d+/g, ''), id);
  }
});

test('lookOf: about half the visits of a female-marked species are female; other species are always the default look', () => {
  let f = 0;
  for (let seed = 0; seed < 4000; seed++) if (E.lookOf('northern_cardinal', (seed * 2654435761) >>> 0) === 'f') f++;
  assert.ok(f > 1800 && f < 2200, `${f} of 4000`);
  for (let seed = 0; seed < 200; seed++) assert.equal(E.lookOf('blue_jay', seed * 7919), '');
  assert.equal(E.lookOf('no_such_bird', 1), '');
});

test('looks: visits record male and female in the journal, photos keep the look, a first female raises newLook once', () => {
  const s = E.createInitialState(T0, 5);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  const newLooks = [];
  let t = T0, femalePhoto = null;
  for (let i = 0; i < 3000 && !femalePhoto; i++) {
    t += 30000;
    for (const ev of E.advance(s, t)) if (ev.type === 'newLook') newLooks.push(ev.speciesId);
    if (i % 30 === 0) E.actions.refillSeed(s, {}, t);
    if (i % 10 === 0) E.actions.collectGifts(s, {}, t);
    for (const v of s.visitors) if (E.lookOf(v.speciesId, v.poseSeed) === 'f') {
      const r = E.actions.takePhoto(s, { visitorId: v.id }, t);
      if (r.ok && r.photo) femalePhoto = r.photo;
      break;
    }
  }
  assert.ok(femalePhoto, 'a female visited and was photographed');
  assert.equal(femalePhoto.look, 'f');
  const e = s.journal[femalePhoto.speciesId];
  assert.equal(e.looks.f, true);
  assert.equal(new Set(newLooks).size, newLooks.length, 'newLook at most once per species');
  for (const id of newLooks) assert.ok(BIRD_BY_ID[id].female && s.journal[id].looks.f);
  for (const [id, je] of Object.entries(s.journal)) if (!BIRD_BY_ID[id].female) assert.equal(je.looks.f, false, id);
  const st = E.birdStatus(s, femalePhoto.speciesId);
  assert.equal(st.female, true);
  assert.equal(st.looks.f, true);
  const c = E.journalCompletion(s);
  assert.equal(c.pairTotal, FEMALES.length);
});

test('looks: an old save (no looks) migrates with every seen bird counted as the male, and keeps working', () => {
  const s = E.createInitialState(T0, 9);
  E.actions.chooseHome(s, { regionId: 'english_hedgerow' }, T0);
  E.advance(s, T0 + 2 * HOUR);
  const old = JSON.parse(JSON.stringify(s));
  old.version = 9;
  for (const e of Object.values(old.journal)) { delete e.looks; for (const p of e.photos) delete p.look; }
  old.journal.common_chaffinch = { ...(old.journal.common_chaffinch || {}), seenHome: true, visits: 3 };
  old.journal.blue_tit = { seenAway: true, visits: 0 };
  const m = E.migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(m.version, E.VERSION);
  assert.deepEqual(m.journal.common_chaffinch.looks, { m: true, f: false });
  assert.deepEqual(m.journal.blue_tit.looks, { m: false, f: false });
  // a hostile looks object cannot mark a female on a species without one
  const h = E.migrate({ ...JSON.parse(JSON.stringify(old)), journal: { blue_tit: { seenHome: true, looks: { m: 1, f: 1 } } } });
  assert.deepEqual(h.journal.blue_tit.looks, { m: true, f: false });
  E.advance(m, T0 + 4 * HOUR);
});

test('looks: every species without a female look has an alikeNote, and female-look species have none', () => {
  for (const b of BIRDS) {
    if (b.female) assert.equal(b.alikeNote, undefined, `${b.id} has a female look, so no alikeNote`);
    else assert.ok(typeof b.alikeNote === 'string' && b.alikeNote.trim().length > 40, `${b.id} needs an alikeNote`);
  }
  assert.equal(BIRDS.filter(b => b.alikeNote).length, BIRDS.length - FEMALES.length);
});
