// Shared words for the expedition screens (travel desk, journal): odds as words, never numbers, and a hint for each
// bird not found yet that tells them apart without naming them (no calls: "whoop-a" all but says "Whooper").
import { TUNING } from '../engine.js';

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
  marvelous_spatuletail: ['legend', 'tiny, in one valley only'],
  andean_cock_of_the_rock: ['showy', 'showy, in the gully at first light'],
  giant_antpitta: ['round', 'round, hopping out for worms'],
  sword_billed_hummingbird: ['nimble', 'nimble, at the long pink flowers'],
  jocotoco_antpitta: ['shy', 'shy, in the bamboo down south'],
  plate_billed_mountain_toucan: ['bold', 'bold, high in the fruiting trees'],
  kakapo: ['legend', 'heavy, on an island you need a permit for'],
  takahe: ['stout', 'stout, in the grass by the lighthouse'],
  hihi: ['busy', 'busy, at the sugar-water feeders'],
  kaka: ['noisy', 'noisy, in the island treetops'],
  kea: ['cheeky', 'cheeky, up on the mountain pass'],
  north_island_brown_kiwi: ['snuffly', 'snuffly, in the leaf litter at night'],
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

// a found bird's name under its slot on the travel desk card, short enough for a sixth of the card
const SHORT = {
  blakistons_fish_owl: 'Fish Owl', red_crowned_crane: 'Crane', whooper_swan: 'Swan', stellers_sea_eagle: 'Sea Eagle',
  crested_kingfisher: 'Kingfisher', ural_owl: 'Ural Owl',
  marvelous_spatuletail: 'Spatuletail', andean_cock_of_the_rock: 'Cock-of-the-rock', giant_antpitta: 'Giant Antpitta',
  sword_billed_hummingbird: 'Swordbill', jocotoco_antpitta: 'Jocotoco', plate_billed_mountain_toucan: 'Mountain-Toucan',
  kakapo: 'Kākāpō', takahe: 'Takahē', hihi: 'Hihi', kaka: 'Kākā', kea: 'Kea', north_island_brown_kiwi: 'Brown Kiwi',
};
/** A found expedition bird's short name: "Sea Eagle", "Swordbill". */
export function shortName(bird) {
  if (!bird) return '';
  return SHORT[bird.id] || bird.name;
}

// What the screens say about an expedition's legend before it is named (its first find stays a surprise until the field
// notes): where it shows up, the night (or dawn) of the reveal, and the revisit's promise. One entry per expedition.
const LEGEND_WORDS = {
  hokkaido_marsh: {
    spot: 'something at the stream',                                   // the postcard sticker and the away recap card
    news: 'Something happened at the stream.',                         // the away recap line
    sighting: 'something huge came down to the stream last night...',  // the note when it is found while away
    kicker: 'The last night at the {name}, down by the stream...',     // field notes, before "Look closer"
    veil: 'Something huge is wading into the water...',
    there: 'wading into the stream for its supper',                    // "... and there it was: wading into the stream for its supper."
    missed: 'Not tonight...',                                          // field notes with a clue
    pieced: 'after the night by the stream',                           // the journal's full diary once it is found
    revisit: 'and the cranes still dance',                             // the permit's promise on a revisit
    rumour: 'Everyone at the guesthouse talks about it, and nobody has a photo. Something huge that only comes down to the water after dark.',   // the journal, not found yet
    hidden: 'Every night it stays hidden, I find a clue.',
    souvenir: 'the night I find it',                                   // "Something for the porch, the night I find it."
  },
  andes_antpitta_farm: {
    spot: 'something at the feeders',
    news: 'Something happened at the feeders.',
    sighting: 'something tiny came to the feeders at first light...',
    kicker: 'The last morning at the {name}, by the feeders at first light...',
    veil: 'Something tiny is hovering at the feeder...',
    there: 'hovering at the feeder, waving its tail at me',
    missed: 'Not this time...',
    pieced: 'after the morning at the feeders',
    revisit: 'and the antpittas still come out for their worms',
    rumour: 'Everyone at the lodges talks about it, and everyone hopes for a photo. Something tiny that lives in one valley and nowhere else.',
    hidden: 'Every morning it stays hidden, I find a clue.',
    souvenir: 'the day I find it',
  },
  nz_sanctuary_island: {
    spot: 'something on the night track',
    news: 'Something happened on the island.',
    sighting: 'something big and green came walking up the track last night...',
    kicker: 'The last night at {name}, out on the island track...',
    veil: 'Something heavy is walking up the track...',
    there: 'waddling up the track in the dark, smelling sweet and musty',
    missed: 'Not tonight...',
    pieced: 'after the night on the island track',
    revisit: 'and the takahē still graze by the lighthouse',
    rumour: 'Everyone on the volunteer roster talks about it, and you can\'t just go and see one. Something heavy that walks the island tracks after dark.',
    hidden: 'Every night it stays hidden, I find a clue.',
    souvenir: 'the night I find it',
  },
};
const LEGEND_DEFAULT = {
  spot: 'something out there', news: 'Something happened out there.', sighting: 'something very rare showed itself...',
  kicker: 'The last day at the {name}...', veil: 'Something is out there...', there: 'right in front of me',
  missed: 'Not this time...', pieced: 'after the expedition', revisit: 'and every bird is still there',
  rumour: 'Everyone talks about it, and hardly anyone has seen it.', hidden: 'Every time it stays hidden, I find a clue.', souvenir: 'the day I find it',
};
/** The legend's words for an expedition (`name` fills {name}). */
export function legendWords(expeditionId, name = '') {
  const w = { ...LEGEND_DEFAULT, ...(Object.prototype.hasOwnProperty.call(LEGEND_WORDS, expeditionId) ? LEGEND_WORDS[expeditionId] : {}) };
  w.kicker = w.kicker.replace('{name}', name);
  return w;
}

/**
 * The game as it looked before the expedition's field notes (state.expeditionNotes, waiting until they are opened):
 * the top bar, the badges, the journal, the porch and the travel desk show this, so neither a jump in coins and
 * feathers nor a new journal page gives the finds away before the notes (and the legend's "Look closer") do.
 * Display only: actions always use the real state.
 */
export function beforeNotes(state) {
  const n = state && state.expeditionNotes;
  const rec = n && state.expeditions && state.expeditions[n.expeditionId];
  if (!rec) return state;
  const found = { ...rec.found }, keepsakes = { ...rec.keepsakes };
  for (const id of n.newFinds || []) delete found[id];
  for (const k of n.keepsakes || []) delete keepsakes[k];
  // 1.30.0: the lead from the snow as it stood before the trip's tracking was counted (a lead that made a clue gave up perClue points)
  const per = TUNING.expedition.signs?.perClue || 4;
  const lead = n.leadPoints > 0 ? Math.max(0, Math.min(per - 1, (rec.lead || 0) - n.leadPoints + (n.leadClue ? per : 0))) : rec.lead;
  const r = { ...rec, found, keepsakes, lead, trips: Math.max(0, rec.trips - 1), clues: typeof n.prevClues === 'number' ? n.prevClues : rec.clues,
    souvenir: n.souvenir ? null : rec.souvenir, completedAt: n.completed ? null : rec.completedAt };
  const log = state.expeditionLog || [];
  return { ...state, coins: Math.max(0, state.coins - (n.coins || 0)), feathers: Math.max(0, state.feathers - (n.feathers || 0)),
    expeditions: { ...state.expeditions, [n.expeditionId]: r },
    expeditionLog: log.length && log[log.length - 1].finishedAt === n.finishedAt ? log.slice(0, -1) : log };
}
