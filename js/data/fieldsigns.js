// Porchlight Birds — field signs: the "Signs in the snow" mini game on an expedition (1.30.0).
// Monti, 2026-12-26: "We might want to consider some expedition specific mini games that help the outcomes"; he picked
// "Hokkaido: Signs in the snow" first.
//
// Once per expedition, while it is out, you walk the stream bank and tap the signs the legend left among other marks in
// the snow. The round always ends well (it is over when every one of the legend's signs is found); a round with no wrong
// tap ("sharp" to the engine) gives half a clue, any other round a quarter (engine: TUNING.expedition.signs, action trackSigns;
// the engine calls these points "lead"). They add up to clues, so a player who tracks well meets the legend sooner.
// The player only ever reads "clues": never "lead".
//
// SIGN_GAMES[expeditionId] = { title, intro, guide: [lines], done: {stamp, clean}, signs: [Sign] }
// Sign: { id, legend (left by the legend), close (a near lookalike: only in later rounds), name (shown once tapped),
//         note (one line once tapped) }
// signRound(expeditionId, seed, clues) -> { signs: [Sign...] } in screen order (left to right, near to far), or null.
// Ids are final once shipped: the art keys off them.

export const SIGN_GAMES = {
  hokkaido_marsh: {
    title: 'Signs in the snow',
    intro: 'Morning on the stream bank. Something big fished here last night. Tap the signs it left.',
    guide: [
      'Prints as big as my glove, two toes forward and two back',
      'Fish scales on the bank, or a fish with talon holes',
      'Long pellets packed with fish bones',
      'Big barred feathers, stiff at the edge: it hunts fish, so it never needed to fly quietly',
    ],
    done: {   // one warm ending for every round; `clean` is the small gold line for a round with no wrong tap
      stamp: 'Tracked!',
      clean: 'Not one wrong step',
    },
    signs: [
      { id: 'owl_prints', legend: true, close: false, name: 'Huge owl prints',
        note: 'Two toes forward and two back, as big as my glove.' },
      { id: 'trout_scales', legend: true, close: false, name: 'Trout scales',
        note: 'Tiny and glinting. Something ate well here.' },
      { id: 'fish_pellet', legend: true, close: false, name: 'Fish-bone pellet',
        note: 'Longer than my finger, and all fish bones.' },
      { id: 'barred_feather', legend: true, close: false, name: 'Huge barred feather',
        note: 'Stiff at the edge, and far too big for the Ural owl.' },
      { id: 'holed_char', legend: true, close: false, name: 'Char with talon holes',
        note: 'Four deep holes across its back. Dropped on the ice.' },
      { id: 'fox_tracks', legend: false, close: false, name: 'Fox tracks',
        note: 'A neat, straight line of oval prints, one in front of the next. A red fox.' },
      { id: 'crane_prints', legend: false, close: false, name: 'Crane prints',
        note: 'Three long toes pointing forward. A crane walked by.' },
      { id: 'swan_feather', legend: false, close: false, name: 'Swan feather',
        note: 'White and soft. From the swans on the warm water.' },
      { id: 'hare_tracks', legend: false, close: false, name: 'Hare tracks',
        note: 'Two long prints side by side, two small ones behind. A hare.' },
      { id: 'ural_feather', legend: false, close: true, name: 'Ural owl feather',
        note: 'Soft and fringed for silent flight, and too small. The Ural owl\'s.' },
      { id: 'vole_pellet', legend: false, close: true, name: 'Vole pellet',
        note: 'Small, grey and furry: voles, not fish. The Ural owl again.' },
      { id: 'eagle_scraps', legend: false, close: true, name: 'Eagle\'s fish scraps',
        note: 'Torn fish, but three toes forward and one back. The sea eagle.' },
    ],
  },
};

export const SIGN_GAME_IDS = Object.keys(SIGN_GAMES);
export const SIGN_BY_ID = Object.fromEntries(Object.values(SIGN_GAMES).flatMap(g => g.signs.map(s => [s.id, s])));

/** How many of each kind a round lays out: 3 of the legend's and 3 others; later rounds (more clues) bring lookalikes. */
export const ROUND = { legend: 3, others: 3, closeAt: [3, 5] };   // one lookalike from 3 clues, two from 5

function rng(seed) {
  let a = (Math.floor(Number(seed) || 0) ^ 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function pick(r, list, n) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

/**
 * The signs of one round, in screen order. The same expedition, seed and clue count always give the same round, so
 * reopening the game mid-trip shows the same bank. Unknown ids give null.
 */
export function signRound(expeditionId, seed, clues = 0) {
  const g = SIGN_GAMES[expeditionId];
  if (!g) return null;
  const r = rng(seed);
  const close = ROUND.closeAt.filter(c => clues >= c).length;
  const legend = pick(r, g.signs.filter(s => s.legend), ROUND.legend);
  const near = pick(r, g.signs.filter(s => !s.legend && s.close), close);
  const plain = pick(r, g.signs.filter(s => !s.legend && !s.close), ROUND.others - near.length);
  return { signs: pick(r, [...legend, ...near, ...plain], ROUND.legend + ROUND.others) };
}
