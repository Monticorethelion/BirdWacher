// Porch nicknames: the names the porch gives its regulars, and the ones the player gives them instead.
// Pure (no DOM): the Journal and the porch's bird card both read it.
//
//  - A species earns a nickname after NICK_AT visits home (the porch's own name, picked from NICKNAMES).
//  - Species whose female looks different (bird.female) get one name for him and another for her. Each shows once
//    that bird has been seen at home. The name a species had before (1.18 and earlier) stays with the male, unless
//    it reads as a female name (Mabel, Rosie...): then she keeps it and he gets a new one, so no old name is lost.
//  - Species whose male and female look alike keep one name for the pair.
//  - The player can rename any bird that has visited home, even before the porch names it. Their names live in the
//    save, in the journal entry: `nick: { m?, f? }` ('m' is also the one name of a look-alike pair). An empty name
//    goes back to the porch's own.
import { BIRDS, BIRD_BY_ID } from '../data/birds.js';
import { SEASON_LOOKS } from '../data/seasons.js';
import { hash01 } from '../ui.js';

export const NICK_AT = 8;
const NICKNAMES = ['Pudding', 'Biscuit', 'Captain Crumb', 'Pip', 'Mrs. Fig', 'Sir Reginald', 'Pebble', 'Juniper',
  'Toast', 'Button', 'Doodle', 'Marmalade', 'Waffle', 'Clementine', 'Bramble', 'Nutmeg', 'The Professor', 'Sprocket',
  'Pickle', 'Mabel', 'Tuppence', 'Sprout', 'Fennel', 'Dumpling', 'Admiral', 'Teacup', 'Scone', 'Gus', 'Hazel', 'Pockets',
  'Little Lord Seed', 'Rosie', 'Bean', 'Duchess', 'Muffin', 'Old Tom', 'Kettle', 'Pepper', 'Wobble', 'Clover', 'Fudge',
  'Ziggy', 'Noodle', 'Peaches', 'Bartholomew', 'Crumpet', 'Twig', 'Maple'];
// the old names that read as a she: on a species with a different-looking female, she keeps it
const HERS = new Set(['Mrs. Fig', 'Mabel', 'Clementine', 'Hazel', 'Rosie', 'Duchess', 'Peaches']);
// new names for the females, and for the few males whose old name went to their female
const FOR_HER = ['Poppy', 'Lady Marigold', 'Nell', 'Aunt Bea', 'Daisy', 'Mrs. Crumbs', 'Primrose', 'Winnie', 'Tilly', 'Dot',
  'Petunia', 'Lulu', 'Matilda', 'Bluebell', 'Honey', 'Mrs. Pennywhistle', 'Pearl', 'Queenie', 'Fern', 'Ivy', 'Biddy',
  'Madame Plume', 'Posy', 'Dolly', 'Mimi', 'Betty', 'Lady Nibbles', 'Peggy', 'Clara', 'Elsie', 'Opal', 'Hattie', 'Mavis',
  'Florence', 'Bunty', 'Gertie', 'Sunny', 'Lottie', 'Edna', 'Trixie', 'Wilhelmina', 'Nan'];
const FOR_HIM = ['Barnaby', 'Sir Percy', 'Uncle Bert', 'Rupert', 'Lord Fluff', 'Bertie', 'Archie', 'Colonel Crumb', 'Fitz', 'Mister Pockets'];
const shuffled = (list, salt) => list.slice().sort((a, b) => hash01(salt + a) - hash01(salt + b));

/** The porch's own names: {m, f} per species ('m' only for look-alike pairs). Birds are only ever added at the end
 *  of BIRDS, so walking it in order keeps every name already given where it was. */
const PORCH_NAMES = (() => {
  const old = shuffled(NICKNAMES, 'nk');
  const her = shuffled(FOR_HER, 'nkf'), him = shuffled(FOR_HIM, 'nkm');
  let hi = 0, mi = 0;
  return Object.fromEntries(BIRDS.map((b, i) => {
    const was = old[i % old.length];
    if (!b.female) return [b.id, { m: was }];
    if (HERS.has(was)) return [b.id, { m: him[mi++ % him.length], f: was }];
    return [b.id, { m: was, f: her[hi++ % her.length] }];
  }));
})();
/** The porch's own name for one bird of a species ('f' for a different-looking female, else 'm'). */
export function porchName(id, sex = 'm') { const p = PORCH_NAMES[id]; return (p && (p[sex] || p.m)) || ''; }

const entryOf = (state, id) => (state && state.journal && state.journal[id]) || null;
/** Has this bird been seen at home? sex 'm' or 'f' on species with a different-looking female, else ''. */
export function seenAtHome(state, id, sex = '') {
  const e = entryOf(state, id), b = BIRD_BY_ID[id];
  if (!e || !e.seenHome || !b) return false;
  if (!b.female || !sex) return true;
  const sl = SEASON_LOOKS[id], lk = e.looks || {};
  if (sex === 'f') return !!(lk.f || (sl && sl.fVariant && lk[sl.fVariant]));
  return !!(lk.m || (sl && sl.who === 'm' && lk[sl.variant]));   // a winter or eclipse male is still the male
}
/** Which birds of a species the player can name now: ['m', 'f'] (those seen) for a different-looking pair, else ['']. */
export function nameable(state, id) {
  const b = BIRD_BY_ID[id];
  if (!b || !seenAtHome(state, id)) return [];
  return b.female ? ['m', 'f'].filter(s => seenAtHome(state, id, s)) : [''];
}
/** The player's own name for one bird ('' when they have not named it). */
export function ownName(state, id, sex = '') {
  const n = entryOf(state, id)?.nick;
  const v = n && typeof n === 'object' ? n[sex === 'f' ? 'f' : 'm'] : '';
  return typeof v === 'string' ? v : '';
}
/**
 * The names a species goes by on the porch now: [{sex, name, own}] with sex 'm'/'f' for a different-looking pair
 * (each once seen at home) or '' for the one name of a look-alike pair. Own names show at once; the porch's own
 * once the species has visited home NICK_AT times.
 */
export function nicknames(state, id) {
  const e = entryOf(state, id), b = BIRD_BY_ID[id];
  if (!e || !b) return [];
  const earned = (e.visits || 0) >= NICK_AT;
  const out = [];
  for (const sex of nameable(state, id)) {
    const own = ownName(state, id, sex);
    if (own) out.push({ sex, name: own, own: true });
    else if (earned) out.push({ sex, name: porchName(id, sex === 'f' ? 'f' : 'm'), own: false });
  }
  return out;
}
/** Every name of a species in one short line: "Biscuit" or "Biscuit & Poppy" ('' when it has none yet). */
export function nickLine(state, id) { return nicknames(state, id).map(n => n.name).join(' & '); }
/** The name of one visiting bird: sex 'f' for a different-looking female, else the male's (or the pair's) name. */
export function nickFor(state, id, sex = '') {
  const b = BIRD_BY_ID[id];
  const want = b && b.female ? (sex === 'f' ? 'f' : 'm') : '';
  return nicknames(state, id).find(n => n.sex === want)?.name || '';
}
