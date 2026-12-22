// Shared words for the expedition screens (travel desk, journal): odds as words, never numbers, and a hint for each
// bird not found yet that tells them apart without naming them (no calls: "whoop-a" all but says "Whooper").

/** A chance (0..1) as a word: "a long shot", "maybe", "likely", "sure this time". */
export function chanceWord(p) {
  const v = p || 0;
  if (v >= 0.995) return 'sure this time';
  if (v >= 0.7) return 'likely';
  if (v >= 0.35) return 'maybe';
  if (v >= 0.12) return 'a long shot';
  return 'a very long shot';
}

// one word for the slot under a silhouette, and a longer hint for pages and labels. "huge" is the legend's alone.
const HINTS = {
  blakistons_fish_owl: ['legend', 'huge, out after dark'],
  red_crowned_crane: ['tall', 'tall, out on the snowfield'],
  whooper_swan: ['heavy', 'heavy, on the open water'],
  stellers_sea_eagle: ['fierce', 'fierce, over the drift ice'],
  crested_kingfisher: ['quick', 'quick, by the rapids'],
  ural_owl: ['pale', 'pale, in the woods at dusk'],
};
const SIZE = { s: 'small', m: 'mid-sized', l: 'big', xl: 'big' };

/** The one-word hint under an unfound bird's silhouette. */
export function hintWord(bird) {
  if (!bird) return '';
  return (HINTS[bird.id] || [])[0] || (bird.legend ? 'legend' : SIZE[bird.size] || '');
}
/** The longer hint: "tall, out on the snowfield". */
export function hintLine(bird) {
  if (!bird) return '';
  return (HINTS[bird.id] || [])[1] || (bird.legend ? 'huge, out after dark' : SIZE[bird.size] || '');
}
