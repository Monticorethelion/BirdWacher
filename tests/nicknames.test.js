// Porch nicknames: him and her named apart where they look different, and names of the player's own that stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID } from '../js/data/birds.js';
import { loadSave } from '../js/save.js';
import { NICK_AT, porchName, nicknames, nickLine, nickFor, nameable } from '../js/screens/nicknames.js';

const T0 = Date.UTC(2027, 0, 15, 12);
function game() {
  const s = E.createInitialState(T0, 7);
  assert.equal(E.actions.chooseHome(s, { regionId: 'eastern_backyard' }, T0).ok, true);
  return s;
}
function met(s, id, looks, visits = NICK_AT) {
  s.journal[id] = { ...(s.journal[id] || {}), seenHome: true, visits, firstSeenAt: T0, photos: [], photoCount: 0, looks: { m: false, f: false, ...looks } };
  return s.journal[id];
}
const PAIRS = BIRDS.filter(b => b.female), ALIKE = BIRDS.filter(b => !b.female);
// the porch's names up to 1.18.1, one per species: each must still be in the game, on him or on her
const OLD = ['Pudding', 'Biscuit', 'Captain Crumb', 'Pip', 'Mrs. Fig', 'Sir Reginald', 'Pebble', 'Juniper', 'Toast', 'Button', 'Doodle', 'Marmalade', 'Waffle', 'Clementine', 'Bramble', 'Nutmeg', 'The Professor', 'Sprocket', 'Pickle', 'Mabel', 'Tuppence', 'Sprout', 'Fennel', 'Dumpling', 'Admiral', 'Teacup', 'Scone', 'Gus', 'Hazel', 'Pockets', 'Little Lord Seed', 'Rosie', 'Bean', 'Duchess', 'Muffin', 'Old Tom', 'Kettle', 'Pepper', 'Wobble', 'Clover', 'Fudge', 'Ziggy', 'Noodle', 'Peaches', 'Bartholomew', 'Crumpet', 'Twig', 'Maple'];

test('a pair that looks different has a name for him and another for her; a look-alike pair keeps its one name', () => {
  for (const b of PAIRS) {
    const m = porchName(b.id, 'm'), f = porchName(b.id, 'f');
    assert.ok(m && f && m !== f, `${b.id}: ${m} / ${f}`);
  }
  for (const b of ALIKE) assert.equal(porchName(b.id, 'f'), porchName(b.id, 'm'), b.id);
  // no species' old name is lost: it stays with the pair, or with him, or (a she-name like Mabel) with her
  for (const b of BIRDS) { const n = [porchName(b.id, 'm'), porchName(b.id, 'f')]; assert.ok(n.some(x => OLD.includes(x)), `${b.id}: ${n}`); }
  for (const b of PAIRS) if (['Mabel', 'Rosie', 'Clementine', 'Hazel', 'Peaches', 'Mrs. Fig', 'Duchess'].includes(porchName(b.id, 'f'))) assert.ok(!OLD.includes(porchName(b.id, 'm')), `${b.id}: he gets a new name`);
  // females' names differ from species to species while there are names to go round
  const her = PAIRS.map(b => porchName(b.id, 'f'));
  assert.equal(new Set(her).size, her.length, 'every female has her own name');
});

test('each name shows once that bird has visited home, after the porch has had time to name them', () => {
  const b = PAIRS.find(x => x.id === 'northern_cardinal');
  const s = game();
  met(s, b.id, { m: true }, NICK_AT - 1);
  assert.deepEqual(nicknames(s, b.id), [], 'not named yet');
  assert.deepEqual(nameable(s, b.id), ['m'], 'but I can name him myself');
  met(s, b.id, { m: true });
  assert.deepEqual(nicknames(s, b.id).map(n => [n.sex, n.name]), [['m', porchName(b.id, 'm')]], 'only he has been seen');
  met(s, b.id, { m: true, f: true });
  assert.equal(nickLine(s, b.id), `${porchName(b.id, 'm')} & ${porchName(b.id, 'f')}`);
  assert.equal(nickFor(s, b.id, 'f'), porchName(b.id, 'f'));
  assert.equal(nickFor(s, b.id, 'm'), porchName(b.id, 'm'));
  const a = ALIKE[0];
  met(s, a.id, { m: true });
  assert.deepEqual(nicknames(s, a.id).map(n => [n.sex, n.name]), [['', porchName(a.id)]]);
  assert.equal(nickFor(s, a.id, 'f'), porchName(a.id), 'a look-alike female goes by the pair\'s name');
});

test('the player can name him, her, or a look-alike pair, and take a name back', () => {
  const s = game(), id = 'northern_cardinal', alike = ALIKE[0].id;
  assert.equal(E.actions.renameBird(s, { speciesId: id, sex: 'm', name: 'Red' }, T0).ok, false, 'not met yet');
  met(s, id, { m: true }, 2);
  assert.equal(E.actions.renameBird(s, { speciesId: id, sex: 'f', name: 'Rosa' }, T0).ok, false, 'she has not been seen');
  let r = E.actions.renameBird(s, { speciesId: id, sex: 'm', name: '  Big   <Red>\n ' }, T0);
  assert.equal(r.ok, true); assert.equal(r.name, 'Big Red');
  assert.deepEqual(nicknames(s, id), [{ sex: 'm', name: 'Big Red', own: true }], 'my own name shows before the porch names him');
  met(s, id, { m: true, f: true }, NICK_AT + 2);
  assert.equal(E.actions.renameBird(s, { speciesId: id, sex: 'f', name: 'Rosa' }, T0).ok, true);
  assert.equal(nickLine(s, id), 'Big Red & Rosa');
  assert.equal(E.actions.renameBird(s, { speciesId: id, sex: 'f', name: 'x'.repeat(60) }, T0).name.length, E.NICK_MAX);
  assert.equal(E.actions.renameBird(s, { speciesId: id, sex: 'f', name: '<>' }, T0).ok, false, 'nothing left of it');
  assert.equal(E.actions.renameBird(s, { speciesId: id, sex: 'm', name: '' }, T0).ok, true);
  assert.equal(nickFor(s, id, 'm'), porchName(id, 'm'), 'back to the porch\'s name');
  E.actions.renameBird(s, { speciesId: id, sex: 'f', name: '' }, T0);
  assert.equal(s.journal[id].nick, undefined, 'no empty field left behind');
  met(s, alike, { m: true }, 1);
  assert.equal(E.actions.renameBird(s, { speciesId: alike, sex: 'f', name: 'Nope' }, T0).ok, false, 'a look-alike pair has one name');
  assert.equal(E.actions.renameBird(s, { speciesId: alike, sex: '', name: 'Dot' }, T0).ok, true);
  assert.equal(nickLine(s, alike), 'Dot');
});

test('names are kept through a save, an update and an export; junk is dropped', () => {
  const s = game(), id = 'northern_cardinal', alike = ALIKE[0].id;
  met(s, id, { m: true, f: true }); met(s, alike, { m: true });
  E.actions.renameBird(s, { speciesId: id, sex: 'm', name: 'Red' }, T0);
  E.actions.renameBird(s, { speciesId: id, sex: 'f', name: 'Rosa' }, T0);
  E.actions.renameBird(s, { speciesId: alike, sex: '', name: 'Dot' }, T0);
  const store = new Map([['porchlight.save.v1', JSON.stringify(s)]]);
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const back = loadSave(storage, T0 + 1000).state;
  assert.deepEqual(back.journal[id].nick, { m: 'Red', f: 'Rosa' });
  assert.deepEqual(back.journal[alike].nick, { m: 'Dot' });
  // a hand-edited or damaged save
  const raw = JSON.parse(JSON.stringify(s));
  raw.journal[id].nick = { m: 42, f: '<b>Ro\u0007sa</b>', x: 'what' };
  raw.journal[alike].nick = { f: 'Her' };
  const fixed = E.migrate(raw);
  assert.deepEqual(fixed.journal[id].nick, { f: 'bRosa/b' });
  assert.equal(fixed.journal[alike].nick, undefined, 'a look-alike pair keeps no female name');
  assert.ok(BIRD_BY_ID[id].female && !BIRD_BY_ID[alike].female);
});
