// Porchlight Birds — the calendar: seasons per region, migrants, seasonal plumage and rare plumages (v12, 1.10).
// Kept apart from birds.js so the roster and its art can grow without touching this table (and vice versa).
// Months are calendar months, January = index 0, read in UTC by the engine (a few hours either side of midnight on
// the 1st never matter). Every table is keyed by species id; a species missing from a table simply has no entry.

/** How each home region's year turns. 'north' and 'south' are the temperate hemispheres; 'tropic' is the lodge on
 *  Costa Rica's Caribbean slope (its birds are Caribbean-slope birds): wet nearly all year, with two drier spells,
 *  February to April and September to October ('dry'); the rest is the green, rainy season, wettest in December. */
export const REGION_CLIMATE = {
  eastern_backyard: 'north',
  pacific_coast: 'north',
  desert_canyon: 'north',
  english_hedgerow: 'north',
  rainforest_lodge: 'tropic',
  outback_station: 'south',
};

/** Season ids per climate, one per calendar month (Jan..Dec). */
const W = 'winter', SP = 'spring', SU = 'summer', FA = 'fall', DRY = 'dry', GREEN = 'green';
export const SEASON_BY_MONTH = {
  north: [W, W, SP, SP, SP, SU, SU, SU, FA, FA, FA, W],
  south: [SU, SU, FA, FA, FA, W, W, W, SP, SP, SP, SU],
  tropic: [GREEN, DRY, DRY, DRY, GREEN, GREEN, GREEN, GREEN, DRY, DRY, GREEN, GREEN],
};
export const SEASON_NAMES = { winter: 'Winter', spring: 'Spring', summer: 'Summer', fall: 'Autumn', dry: 'Dry season', green: 'Green season' };

/**
 * Migrants: how much of the population is around in each calendar month at the bird's own region (1 = all here,
 * 0 = gone). Outside its months a migrant still turns up now and then (TUNING.season.straggler: a few stay behind),
 * so nothing is ever impossible, only rarer. Sources: Cornell's Birds of the World / All About Birds range and
 * timing notes, Audubon's guide, the BTO for the waxwing.
 */
export const MIGRANT_MONTHS = {
  //                           J  F  M   A   M  J  J  A  S   O   N   D
  ruby_throated_hummingbird: [0, 0, 0, 0.5, 1, 1, 1, 1, 1, 0.1, 0, 0],      // arrives in April, most gone south by the end of September
  baltimore_oriole:          [0, 0, 0, 0.5, 1, 1, 1, 1, 0.5, 0, 0, 0],      // first orioles at the jelly late April, gone by September
  western_tanager:           [0, 0, 0, 0.5, 1, 0.2, 0.2, 1, 1, 0.3, 0, 0],  // lowland yards see them on passage: May, then August and September
  black_headed_grosbeak:     [0, 0, 0, 0.5, 1, 1, 1, 1, 0.5, 0, 0, 0],      // April to August, then off to Mexico
  costas_hummingbird:        [0.5, 1, 1, 1, 1, 0.5, 0, 0, 0, 0, 0.3, 0.5], // nests in the desert in late winter and spring, leaves the summer heat
  varied_thrush:             [1, 1, 0.5, 0, 0, 0, 0, 0, 0, 0.5, 1, 1],      // comes down to lowland yards in the cold months
  phainopepla:               [1, 1, 1, 1, 0.5, 0, 0, 0, 0, 0.5, 1, 1],      // winters on desert mistletoe, summers in cooler canyons
  indigo_bunting:            [0, 0, 0, 0.3, 1, 1, 1, 1, 1, 0.4, 0, 0],      // (1.10.0 bird) May to September, winters in Central America
  rufous_hummingbird:        [0, 0.3, 0.8, 1, 1, 1, 1, 0.5, 0.3, 0, 0, 0],    // (1.10.0 bird) first hummer back in early spring, heads south from late summer
  white_winged_dove:         [0.3, 0.3, 0.6, 1, 1, 1, 1, 1, 0.8, 0.5, 0.3, 0.3], // pours into the Sonoran desert for the saguaro bloom and fruit; a few now stay the winter in town
  bohemian_waxwing:          [1, 1, 0.5, 0, 0, 0, 0, 0, 0, 0.2, 1, 1],      // a winter irruption from Scandinavia, late October to March
  hooded_oriole:             [0, 0, 0.5, 1, 1, 1, 1, 1, 0.5, 0.1, 0, 0],    // (1.12.0 bird) back from Mexico in March to the palms, gone south by September
  white_throated_sparrow:    [1, 1, 1, 0.8, 0.2, 0, 0, 0, 0.1, 0.7, 1, 1],    // (1.14.0 bird) a winter visitor from the northern forests, October to early May
  rose_breasted_grosbeak:    [0, 0, 0, 0.3, 1, 1, 1, 1, 0.6, 0.1, 0, 0],     // (1.14.0 bird) arrives in late April or May, gone to the tropics by early October
  golden_crowned_sparrow:    [1, 1, 1, 1, 0.4, 0, 0, 0, 0.3, 1, 1, 1],       // (1.14.0 bird) winters on the coast from late September, back north to Alaska in early May
  townsends_warbler:         [1, 1, 1, 0.6, 0.2, 0, 0, 0, 0.4, 1, 1, 1],     // (1.14.0 bird) a winter warbler on the coast, September to April; breeds in the northern conifers
  elf_owl:                   [0, 0, 0.5, 1, 1, 1, 1, 1, 0.6, 0.2, 0, 0],    // (1.15.0 night bird) back from Mexico in March, gone by October as the insects fade
};

/**
 * Seasonal plumage: the art variant a bird wears in some months, and the share of visitors that wear it per month.
 * `who`: 'm' = males only (a female keeps her own look), 'all' = every bird of the species.
 * `fVariant` (optional): the females' own seasonal look, drawn in the same months; the journal files it as the female.
 */
export const SEASON_LOOKS = {
  // males moult to a dull olive-brown with black wings and buff wingbars; bright again by April
  american_goldfinch: { variant: 'w', fVariant: 'wf', label: 'winter', who: 'm', months: [1, 1, 0.7, 0.3, 0, 0, 0, 0, 0, 0.4, 1, 1] },
  // fresh autumn feathers have white and buff tips (the "stars"), worn away by spring; the bill goes dark in winter
  common_starling: { variant: 'w', label: 'winter', who: 'all', months: [1, 0.6, 0.3, 0, 0, 0, 0, 0, 0.6, 1, 1, 1] },
  // after breeding many males moult to brown "eclipse" plumage (blue tail and wings, a black bill); older males may stay blue
  splendid_fairywren: { variant: 'e', label: 'eclipse', who: 'm', months: [0.1, 0.2, 0.3, 0.6, 0.6, 0.6, 0.4, 0.2, 0, 0, 0, 0] },
};

/** What the seasonal look is, in the player's notebook voice (journal "Through the year", the porch card). */
export const SEASON_NOTES = {
  american_goldfinch: 'In winter he trades his lemon suit and black cap for olive-brown, and only the yellow on his shoulder gives him away. She goes even plainer, a brown-grey bird with buff wing bars.',
  common_starling: 'New autumn feathers have white tips, so in winter it is covered in stars. They wear off by spring, and the bill turns yellow again.',
  splendid_fairywren: 'After breeding, many males go brown like the females, keeping only a blue tail and a black bill. Old males often stay blue all year.',
};

/**
 * Rare plumages. Every species can turn up in one rare look; this table names the look when it is not leucistic.
 * leucistic: pale all over, the pigment washed out to cream, eyes still dark (the commonest colour aberration).
 * pied: patchy white (partial leucism), as in the familiar white-flecked blackbirds of British gardens.
 * yellow: xanthochroism, yellow where the bird should be red (the famous yellow cardinals).
 * blue: a wild budgerigar with the blue mutation (every wild budgie is green; pet blues come from this rare gene).
 */
export const RARE_LOOKS = {
  northern_cardinal: 'yellow',
  house_finch: 'yellow',
  vermilion_flycatcher: 'yellow',
  eurasian_blackbird: 'pied',
  common_starling: 'pied',
  clay_colored_thrush: 'pied',
  budgerigar: 'blue',
};
export const RARE_LOOK_DEFAULT = 'leucistic';
export const RARE_LOOK_NAMES = { leucistic: 'Leucistic', pied: 'Pied', yellow: 'Yellow', blue: 'Blue' };
export const RARE_LOOK_NOTES = {
  leucistic: 'Leucistic: no dark pigment in its feathers, so it is pale as a ghost, but its eyes stay dark.',
  pied: 'Pied: patches of feathers grew in without pigment, so it is splashed with white.',
  yellow: 'Xanthochroic: a quirk turns its red pigment yellow.',
  blue: 'Wild budgies are green; a rare gene keeps the yellow out and leaves it blue.',
};
