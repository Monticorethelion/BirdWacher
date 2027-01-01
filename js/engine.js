// Porchlight Birds — rules engine. Pure and deterministic: no DOM, no Date.now(), no Math.random().
// Runs unchanged in the browser and in Node. docs/ENGINE.md is the full reference for this file.
//
//   createInitialState(now, seed?) -> state
//   advance(state, now)            -> events[]   (simulates lastTick..now, offline gaps included)
//   actions.name(state, payload, now) -> { ok, error?, events?, ... }
//   migrate(saved)                 -> state
//
// The simulation is event-driven: every random draw happens at a scheduled event time that is stored
// on the state, so advancing in one big jump or in a thousand small steps gives the same result.
import { BIRDS, BIRD_BY_ID, REGIONS } from './data/birds.js';
import { EXPEDITIONS, EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from './data/expeditions.js';
import { SIGN_GAMES } from './data/fieldsigns.js';
import { CHASES, CHASE_BY_ID, OBSERVATORY_LEVELS } from './data/chases.js';
import { VIEW_BY_ID, VIEWS_BY_REGION, pickViewId } from './data/views.js';
import { HOLIDAY_BY_ID, ALL_HOLIDAYS, HATS, holidayOn, pickHolidayPrefs, visitorHat } from './data/holidays.js';
import { REGION_CLIMATE, SEASON_BY_MONTH, SEASON_NAMES, MIGRANT_MONTHS, SEASON_LOOKS, RARE_LOOKS, RARE_LOOK_DEFAULT } from './data/seasons.js';
import { ITEMS, ITEM_BY_ID, SEED_SIZES, SIZE_BY_ID, PANTRY_LEVELS, STREAM_TREATS, TREAT_BY_ID, STREAM_TREAT_MAX, STREAM_STAGES, STAGE_BY_ID,
  STREAM_VESSELS, VESSEL_BY_ID, VESSEL_MAX, STREAM_DECOR, DECOR_BY_ID, STREAM_LOCATIONS, LOCATION_BY_ID, CRITTER_BY_ID, STREAM_LAYERS, STREAM_STYLE_OF } from './data/items.js';

export const VERSION = 16;
const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;

// ───────────────────────────── tuning ─────────────────────────────
export const TUNING = {
  start: { coins: 40, trinkets: 6, feathers: 0 },
  // porch
  startSpots: 3,
  // 4th, 5th, 6th spot: mostly coins (porch growth is where coins go once fares stop climbing), a few trinkets
  spotPrices: [{ coins: 120, trinkets: 15 }, { coins: 450, trinkets: 40 }, { coins: 1100, trinkets: 80, feathers: 3 }],
  giftPileCap: 360,                      // >= biggest feeder capacity / smallest bite: one unattended fill never overflows
  // seed
  spoilPerHour: 1,                       // units lost to wind, damp and squirrels per hour
  biteBySize: { s: 1, m: 2, l: 3 },      // units used up per visit (every visitor, whatever drew it in)
  flurryMs: 4 * MIN, flurryMult: 4, flurryCooldownMs: 20 * MIN, flurryBelow: 0.5,
  // arrivals: every species has its own rate; nobody's rate ever goes UP because others are missing
  firstArrivalMs: [30000, 42000],        // the very first bird
  warmupVisits: 6, warmupGapMs: [30000, 75000], warmupStayMs: [70000, 130000], warmupStayGrow: 0.45,
  // "settling in": after the scripted opening, until openingMs after chooseHome, a free regular drops by
  // every settleGapMs and stays settleStayMs, so a new player who keeps watching never sits at an empty porch
  openingMs: 30 * MIN, settleGapMs: [45000, 110000], settleStayMs: [150000, 330000], settleHandoffMs: 10 * MIN,
  visitsPerHour: [3.6, 1.5, 0.45, 0.16, 0.065], // own rate by rarity 1..5 with the right food out
  regularMaxRarity: 2,                   // rarity 1-2 are "regulars": they crowd each other and join flurries
  crowdCap: 12,                          // regulars together never exceed this many arrivals/h (x feeder.draw)
  likeBonus: 0.8,                        // rate x (1 + likeBonus * liked items placed)
  scatter: 0.5,                          // mixed-seed eaters still come at this share when other food is loaded
  decorDraw: 0.25,                        // a bird whose food is not out still drops by for each liked item, at this share
  // word gets around: on a brand-new porch the rarest birds (rarity >= newPorchRarity) come at newPorchShare of
  // their rate, rising evenly to the full rate over newPorchDays after chooseHome
  newPorchRarity: 3, newPorchShare: 0.1, newPorchDays: 4,
  localDraw: 0.15,                        // a bird of the home region with nothing out for it still looks in now and then, at this share
  revisitMs: [90000, 3 * MIN, 15 * MIN, 45 * MIN, 2 * HOUR], // after leaving, a species stays away this long (by rarity)
  minGapMs: 5000,
  waitMs: 20 * MIN, waitMax: 3,          // a bird that finds no free seat waits on the railing this long for one (at most 3 wait)
  // stays
  stayMs: [12 * MIN, 28 * MIN], shyStay: 0.65, likedStay: 1.25, minStayMs: 45000,
  // gifts
  coinBase: [1, 3], rarityCoin: [1, 1.6, 2.6, 4.5, 8], likedGift: 1.2,
  trinketChance: 0.15, likedTrinket: 0.1,
  featherChance: [0.004, 0.01, 0.03, 0.08, 0.2],
  // a bird that leaves before its stay is up (photo spook, feeder swap, decor moved) leaves a smaller gift
  cutShort: 0.2,                         // gift share at least this; otherwise the share of the stay it got
  // keepsakes: a rare, long-tail memento. A small chance on each visit (from the 2nd, and never in the first
  // keepsakeMinHours after its first home visit), raised by the right setup, with a soft pity in DAYS
  keepsakeBase: [0.0045, 0.008, 0.013, 0.025, 0.042],  // per-visit chance by rarity on a plain visit for its food
  keepsakeMinHours: 4,
  keepsakeSideDish: 0.6,                 // x when it only came for the spill ('scatter') or the decor ('decor')
  keepsakeFavFood: 1.6,                  // x when its favourite food (diet[0]) is what it ate
  keepsakeLikedSeat: 1.6,                // x when it sat on a liked item ...
  keepsakeTier: 0.3,                     // ... + this per upgrade tier of that item
  keepsakePityDays: 10, keepsakePityPerDay: 0.3,  // after 10 days since first seen, x(1 + 0.3 per extra day)
  // photos
  maxShots: 3, photosKept: 4, poseMs: 12000,
  femaleShare: 0.5,                      // share of visits that are the female, for species whose female looks different (bird.female)
  poseBonus: { sing: 0.6, fluff: 0.5, sleep: 0.4, peck: 0.2, perch: 0.1, fly: -0.3 },
  photoLuck: 1.6, shyPhoto: 1.6, zoomShy: 0.4, spookChance: 0.35,
  discoveryCoins: 12, autoPhotoMax: 3,
  // channel
  hype: [0.6, 1.2, 2.5, 6, 14], photoSubs: 0.5,
  // the feeder livestream: a stage of seed piles in front of the camera, live for as long as the seed lasts.
  // Guests come in parties (small flocks of the common birds), stay a few minutes, hop between neighbouring
  // dishes and nibble the pile they sit on, so a good layout reads as a busy feeder, not a still life.
  stream: {
    rate: [2, 1.6, 0.6, 0.6, 0.6],    // a species' own party arrivals/h = rate[rarity] x visitsPerHour[rarity] x sqrt(food weight on the stage)
    favWeight: 1, sideWeight: 0.65, treatWeight: 1.4,   // food weight of one spot: its favourite food / another food it eats / a treat
    treatPull: 2.2,                      // a guest picks a treat dish this much more readily than a plain one (the best thing on the table goes first)
    cluster: 0.2,                        // x(1 + cluster) per neighbouring spot with the same food (a patch birds settle into)
    baseAppeal: 0.7, varietyAppeal: 0.1, mixAppeal: 0.04, mixAppealMax: 0.4, treatAppeal: 0.12, centreAppeal: 0.25,
    rareVariety: 0.08, rareTreat: 0.1, rareCentre: 0.4,   // rare guests (rarity 3+): x(1 + ...) for variety, treats and a centrepiece
    nibble: { s: 4.5, m: 7, l: 9 },        // units a guest eats an hour from the pile it sits on (x the food's show.bite)
    drainPerHour: 1.5,                   // every spot also spoils slowly (wind, damp, a cheeky squirrel)
    stayMs: [3 * MIN, 8.5 * MIN], shyStay: 0.5,   // how long a guest stays (shy birds less)
    coolMult: 0.5,                       // after a party lands, that species keeps away for revisitMs x coolMult (rare ones also while on stage)
    hopMs: [35000, 95000], hopChance: 0.6,   // a guest looks around every so often and may hop to a free neighbouring dish it likes
    firstGuestMs: [15000, 45000],        // the first guest after going live
    quietMs: 2 * HOUR, bareQuiet: 0.15,  // nobody on the stage for quietMs x max(bareQuiet, share of dishes left ^ 2): the viewers drift off and the stream ends
    maxMs: 20 * HOUR, maxScoops: 3,
    tip: 0.075, tipRootDiv: 200,           // coins per guest: tip x rarityCoin x show.tips x (1 + sqrt(subs)/tipRootDiv)
    adPerRootSub: 0.03,                  // ad money per hour while live: x sqrt(subs) x appeal x stage.viewers
    subs: 0.2,                           // subscribers per guest: hype[rarity] x gear x show.hype x appeal x subs
    viewersBase: 3, viewersPerRootSub: 1.6, viewersPerBird: 0.06,
    squabble: 0.04, squabbleMixed: 1.6,  // chance of a squabble clip when a guest lands next to another bird (x show.clip)
    clipCoins: 2.5, clipRootDiv: 80, clipFeather: [8, 18, 0.5],   // best clip: clipCoins x score x (1 + sqrt(subs)/clipRootDiv) coins; a golden feather with chance (score - 8) / 18, at most 50%
    treatBack: 0.6,                      // a treat with at least this share left goes back on the shelf when the stream ends
    // the snack fund: viewers chip in show.pay coins for every unit a guest eats on camera (spoiled food pays nothing)
    scrapsShare: 0.25, scrapsMs: 45 * MIN,   // once only a quarter of the dishes (at least 1) still hold food anyone eats, the stream wraps up scrapsMs later
    logMax: 40,                          // recent stage happenings kept for the live chat (live.log)
    // the cam setup (v8): vessels on two layers suit feeding styles (data: STREAM_VESSELS, STREAM_LAYERS, STREAM_LOCATIONS)
    charmMax: 0.3,                       // cute vessels add their charm to the viewer appeal, at most this much
    roofDraw: 1.2,
    shunDraw: 0.3,                       // a bird a location is shunned by (location.shun: open-country birds in the deep forest ...) comes this much as often there
    specialistDraw: 2.5, specialistRare: 6,   // a bird a location is known for (location.known) comes this much more often there (rarity 3+: specialistRare): the forest brings its own cast
    prefillScoops: 2,                    // unlocking a setup heaps its new nooks with this many heaps of free mixed seed                       // a species carved on a hopper roof drops in this much more often ("who is that handsome stranger?")
    // a critter crashing the buffet: arrives at location.critterPerHour (x treatMult with a treat out), never in the first
    // firstMs; scares every bird off, helps itself to `bite` units (at most half a pile), stays stayMs; birds come back
    // calmMs after it leaves. Makes a 'critter' clip: score + perScared per bird it scared off (max scoreMax).
    critter: { firstMs: 12 * MIN, stayMs: [50000, 120000], bite: 5, treatMult: 1.4, score: 5.5, perScared: 0.7, scoreMax: 11, emptyScore: 2.5, calmMs: 20000 },
    // a new channel gets a little help: tips, the snack fund and ad money x(1 + rookie x (1 - fans / rookieFans)) until rookieFans
    rookie: 1.2, rookieFans: 300,
    // a stream from a trip porch (1.29.0): somewhere new draws a crowd. Viewers, fans, tips and ad money x awayBuzz
    awayBuzz: 1.5,
  },
  milestones: [
    { subs: 10, coins: 20 }, { subs: 25, coins: 30, trinkets: 5 }, { subs: 50, coins: 50 },
    { subs: 100, coins: 80, feathers: 1 }, { subs: 250, coins: 150, trinkets: 10 },
    { subs: 500, coins: 300, feathers: 1 }, { subs: 1000, coins: 450, feathers: 2 },
    { subs: 2500, coins: 700, trinkets: 20 }, { subs: 5000, coins: 1000, feathers: 2 },
    { subs: 10000, coins: 1500, feathers: 3 }, { subs: 25000, coins: 2500, feathers: 3 },
    { subs: 50000, coins: 4000, feathers: 4 }, { subs: 100000, coins: 6000, feathers: 5 },
  ],
  // grants
  grantCoins: 0.5,                       // scales every grant's coin reward
  grantSlots: 3, grantActiveMax: 2, grantTickMs: 4 * HOUR, grantOfferTtlMs: 24 * HOUR, grantActiveTtlMs: 4 * DAY,
  // travel
  travel: {
    eastern_backyard: { x: 2, y: 0, rich: 1 },
    pacific_coast: { x: 0, y: 0, rich: 1.05 },
    desert_canyon: { x: 1, y: -1.5, rich: 1.1 },
    english_hedgerow: { x: 5.5, y: 1, rich: 1.25 },
    rainforest_lodge: { x: 2.5, y: -3.5, rich: 1.4 },
    outback_station: { x: 9, y: -5, rich: 1.5 },
  },
  // fare = (tripCostBase + tripCostPerDist x distance rank) x rich, rounded to 5, + tripCostStep x birds already brought home FROM THAT REGION
  // (distance decides the fare; a region gets a little dearer as you collect it, so no single cheap region is farmed)
  tripCostBase: 100, tripCostPerDist: 35, tripCostStep: 40,
  // standing invitations: a bird brought home from a trip has to be lured to the porch (its food or a liked item out).
  // Until its first home visit it comes `eager` x as often as usual; while `max` invitations are open no new trip can start.
  invite: { max: 2, eager: 3 },
  tripMsBase: 2.5 * HOUR, tripMsPerDist: 1 * HOUR,
  // moving house: price = coinBase + perNewBird x the new region's birds not yet on the list (a trip brings one bird,
  // a move brings a whole region, so it is priced like several trips). keep: which of the old home's birds stay on
  // the list: 'seen' (those seen at the porch), 'all', or 'none'.
  move: { coinBase: 300, perNewBird: 60, keep: 'seen' },
  tripSightings: 4, tripPickWeight: [10, 7, 4, 2.5, 1.5],
  // a local guide, paid in trinkets: the trip is shorter and rarer birds are likelier to come home
  guide: { trinketsBase: 15, trinketsPerDist: 10, durationMult: 0.6, rareBoost: 2 },
  // decor upgrades, paid in trinkets: each tier makes an item better at its job
  upgrade: { maxTier: 3, costMult: [0.75, 1.5, 2.5], minCost: 10, attract: 0.25, comfort: 0.08, play: 0.04,
    names: ['Spruced up', 'Hand-painted', 'Heirloom'] },
  souvenir: { coinShare: 1, trinkets: 20, feathers: 1 },   // the fare back, plus the trinkets and a feather
  // reserves (long-term sink): sponsor a region's habitat, its birds visit home a little more often
  reserve: { maxLevel: 10, coinBase: 780, coinGrowth: 1.55, trinketsPerLevel: 15, feathersPerLevel: 2, bonus: 0.05 },
  // expeditions (v11): travel-only places with extremely rare birds of their own (js/data/expeditions.js). They share the
  // one trip slot with regular trips. Fares, durations and guide prices live in the data; these are the rules.
  expedition: {
    unlockTrips: 5,                      // finished regular trips (stats.trips) before expeditions open
    gearMult: 1.4,                       // a bird's find chance x this when its camera gear is owned
    guide: { durationMult: 0.6, findMult: 1.6 },   // a local guide: shorter, and every bird likelier
    maxChance: 0.95,                     // no bird is ever certain (except the legend at pityClues)
    clueBonus: 0.02,                     // added to the legend's base chance per clue held (small: the legend stays a surprise)
    pityClues: 7,                        // holding this many clues makes the legend certain on the next expedition there
    gearPity: 1,                         // owning the legend's gear makes it certain this many clues sooner
    // footage fees, paid at the finish for each repeat sighting (a bird found on an earlier expedition): round5(footageK /
    // find) coins, so the rarer the bird the better the footage (crane 15, Ural owl 55); the legend pays legendFootage.
    // On average a revisit never pays back its fare (tested for every gear and guide setup).
    footageK: 14,
    legendFootage: { coins: 150, feathers: 1 },
    revisitCoinShare: 0.5,               // a completed expedition can be revisited for this share of the coin fare and no feather
    legendFeathers: 3, completeFeathers: 5,
    logMax: 60,                          // expeditionLog keeps the latest this many
    // "Signs in the snow" (1.30.0, js/data/fieldsigns.js): once per expedition, while the legend is still unfound, a round of
    // tracking gives lead points, counted at the finish when the legend was missed; perClue points make one more clue.
    // A sharp round (no wrong tap) is a whole lead, half a clue; any other round half a lead. Never a loss.
    signs: { sharp: 2, clumsy: 1, perClue: 4 },
  },
  // seasons (v12): the real calendar, per region (js/data/seasons.js)
  season: {
    straggler: 0.1,                      // a migrant out of its months still comes at this share of its rate (a few stay behind)
    backAfterDays: 60,                   // a migrant's first visit after this long away, in its months, is "back for the season"
  },
  // rare plumages (v12): now and then a visitor is leucistic, pied, yellow or blue (one rare look per species)
  rare: {
    chance: [1 / 2100, 1 / 1050, 1 / 470, 1 / 210, 1 / 100],   // per home visit, by rarity (rarer birds roll more often: they visit far less)
    stayMult: 1.5,                       // a rare-look bird stays this much longer, so the player has a chance to see it
    photoCoins: 60,                      // its first photo pays photoCoins x rarityCoin coins ...
    photoFeathers: 2,                    // ... and this many golden feathers
  },
  // night (v13): the porch keeps the phone's hours (state.tzOffset). Day birds roost after dark; night birds (bird.night:
  // the owls) keep their own arrival draw, which needs no seed, and sit on the night perches by the porch light.
  night: {
    dayShare: 0.1,                       // a day bird's rate from 8 PM to 5 AM (a few still drop in; the seed lasts the night)
    draw: 0.4,                           // a night bird's own rate = visitsPerHour[rarity] x draw x (1 + likeBonus x liked items) at night ...
    twilight: 0.35,                      // ... x this at dusk and dawn, and nothing by day ...
    roost: 0.15,                         // ... except an owl that likes the Owl Box, which dozes in its doorway by day at this share
    perches: 2,                          // night perches: 0 the railing post, 1 the beam by the porch light
    stayMs: [15 * MIN, 35 * MIN],        // owls sit a good while
    roostStayMs: [60 * MIN, 150 * MIN],  // a day roost is a long doze
  },
  // away
  awayMs: 10 * MIN,
  // the daily visit (1.32.0, save v16; Monti 2026-12-31: "The goal is to reward daily play"). The first time the game is open on
  // a new day by the phone's calendar it pays the next day of a 7-day week: a few coins on day 1 (Monti: "like a few coins
  // rather than anything crazy"), more on days 2, 4 and 6, a feather on days 3 and 5 and 5 feathers on day 7 (7 a week,
  // "basically ... one feather per day"). Then the week starts over. Skip a day and it starts over at day 1.
  daily: {
    rewards: [{ coins: 25 }, { coins: 100 }, { feathers: 1 }, { coins: 150 }, { feathers: 1 }, { coins: 200 }, { feathers: 5 }],
  },
  // trips as stays (v14, Monti 2026-12-25: "I thought the travel feature would change your porch location and view for a
  // certain amount of time"). A trip moves the porch to the place for a length the player picks; home pauses meanwhile
  // (Monti: "Home pauses."). Invites are counted in halves: a 3-hour stay earns half an invite, every full day one
  // (Monti: "1 for full day trips, but two 3 hour trips gets you a bird too ... 1 per day"). Going home early keeps only
  // the full days stayed. fareMult x the region's trip fare (tripCost); a longer stay is cheaper per day.
  stay: {
    lengths: [
      { id: '3h', ms: 3 * HOUR, halves: 1, fareMult: 0.6, name: '3 hours' },
      { id: '1d', ms: 1 * DAY, halves: 2, fareMult: 1, name: '1 day' },
      { id: '2d', ms: 2 * DAY, halves: 4, fareMult: 1.6, name: '2 days' },
      { id: '3d', ms: 3 * DAY, halves: 6, fareMult: 2.2, name: '3 days' },
      { id: '7d', ms: 7 * DAY, halves: 14, fareMult: 4.6, name: '1 week' },
    ],
    firstNewMs: [8 * MIN, 25 * MIN],    // a bird not on your list yet always drops in this soon after you arrive
    rareBoost: 2,                        // a local guide: rarer birds (rarity 3+) come this much more often
  },
  expeditionMs: 3 * HOUR,                // v14: every expedition is a 3-hour wilderness trip (Monti: "limited to the 3 hour trip option only")
  // rare bird chases (1.31.0, save v15; Monti 2026-12-27: "Chasing a rarity", and a way to turn gold into feathers late in the
  // game). A report names a bird you know from home that has turned up somewhere it doesn't belong (js/data/chases.js); a
  // chase is a 3-hour or 1-day stay there with that bird to look for. Coins pay for it, golden feathers come back.
  chase: {
    unlockTrips: 5,                      // chases open with the expeditions, after the 5th trip
    firstReportMs: 6 * HOUR,             // the first report comes this long after they open
    reportGapMs: [4 * DAY, 8 * DAY],     // between reports (x (1 - gapPerLevel x observatory level))
    reportMs: [2 * DAY, 4 * DAY],        // how long the bird is likely to stay (+ dayPerLevel x observatory level)
    maxOpen: 2,                          // reports open at once (+1 at observatory levels 3 and 6)
    lengths: ['3h', '1d'],               // a chase is a short stay
    notice: { base: 350, perDist: 100 }, // coins on top of the stay's fare, for going at short notice: + perDist x distance rank
    chance: { '3h': 0.55, '1d': 0.8 },   // that the bird shows on a chase booked as the report comes in ...
    stale: 0.3,                          // ... less this share of it by the report's last moment
    tip: { coins: 300, chance: 0.2 },    // a local birder's tip-off: coins (less tipPerLevel x observatory level) for + chance
    chanceMax: 0.97,
    sureAfterDips: 2,                    // dipped (missed) this bird at this place twice in a row (full stays): the next chase of it is sure
    firstMult: 2,                        // a first find of a bird at a place pays its `feathers` (3..6) x this (Monti 2026-12-27: "more is okay")
    repeatPerCoins: 150, repeatMin: 3,   // finding it there again: 1 feather per this many coins of the fare, at least repeatMin
    recordFeathers: 5, recordQuality: 3, // a photo of recordQuality stars or more gets the record accepted, once per bird and place
    showMs: [0.05, 0.5],                 // the first showing, as a share of the stay (counted over at most showCapMs) ...
    showCapMs: 24 * HOUR,                // (so a day's chase can take most of the day, and 3 hours is the quick answer)
    stayMs: [35 * MIN, 70 * MIN],        // ... it stays a good while ...
    returnMs: [60 * MIN, 150 * MIN],     // ... and comes back this long after it leaves, while the stay lasts
    seatWaitMs: 10 * MIN,                // every seat taken when it comes: it tries again this much later
    dawnMs: 40 * MIN,                    // a day bird: a showing that would fall at night comes this long after first light
    logMax: 60,
    home: {                              // a report at your own home: no trip, no fare, the bird may just drop in (Monti 2026-12-27)
      chance: 0.6,                       // that it shows while the report is open (+ observatory chancePerLevel per level)
      firstFeathers: 2, repeatFeathers: 1, recordFeathers: 2,   // "a casual reward ... nothing too special since the investment was... well, none"
      returnMs: [2 * HOUR, 5 * HOUR],    // it comes back now and then while the report is open
      awayRetryMs: 30 * MIN,             // you're away (home paused): it looks in again a little later
    },
    observatory: {                       // the Bird Observatory, sponsored with feathers (and some coins), 6 levels
      feathers: [15, 30, 50, 75, 105, 140],
      coins: [1500, 3000, 5000, 8000, 12000, 18000],
      gapPerLevel: 0.08,                 // reports come more often ...
      dayPerLevel: 0.5 * DAY,            // ... the birds stay longer ...
      chancePerLevel: 0.02,              // ... the local news is better ...
      tipPerLevel: 0.1,                  // ... a tip-off costs less ...
      feathersPerLevel: 1,               // ... and every find pays this many more feathers per level (late coins into feathers)
    },
  },
};

const T = TUNING;
const STAY_LENGTH_BY_ID = Object.assign(Object.create(null), Object.fromEntries(T.stay.lengths.map(l => [l.id, l])));
const uniq = (id, i, a) => a.indexOf(id) === i;
const BIRDS_IN = Object.create(null);
for (const b of BIRDS) (BIRDS_IN[b.region] ||= []).push(b);
const BIRD_IDS_IN = Object.create(null);
for (const r of Object.keys(BIRDS_IN)) BIRD_IDS_IN[r] = BIRDS_IN[r].map(b => b.id);
const REGION_BY_ID = Object.assign(Object.create(null), Object.fromEntries(REGIONS.map(r => [r.id, r])));
const SIZE_NAME = { s: 'small', m: 'medium', l: 'large' };

// ───────────────────────────── rng ─────────────────────────────
function rnd(state) {
  let t = (state.rng = (state.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (state, [a, b]) => a + rnd(state) * (b - a);
function pickWeighted(state, list, weightOf) {
  let total = 0;
  for (const x of list) total += weightOf(x);
  let r = rnd(state) * total;
  for (const x of list) { r -= weightOf(x); if (r < 0) return x; }
  return list[list.length - 1];
}
function hashInt(a, b) {
  let x = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; x = Math.imul(x, 0x297A2D39); x ^= x >>> 15;
  return x >>> 0;
}
const round5 = n => Math.max(5, Math.round(n / 5) * 5);
const fail = (error, extra) => ({ ok: false, error, ...(extra || {}) });
const nextId = (state, prefix) => prefix + (state.nextId++);

// ───────────────────────────── state ─────────────────────────────
/** A fresh save. `seed` (uint32) is optional; by default it is derived from `now`. */
export function createInitialState(now = 0, seed) {
  now = Math.floor(now) || 0;
  return {
    version: VERSION,
    createdAt: now,
    lastTick: now,
    rng: (seed === undefined ? hashInt(now % 2147483647, Math.floor(now / 2147483647)) : seed) >>> 0,
    nextId: 1,
    homeRegion: null,
    homeView: null,                  // the porch view (js/data/views.js): null = the region's classic view. Scenery only.
    holidays: null,                  // holiday decorations the player turned off (or on): {holidayId: bool}, null = defaults (js/data/holidays.js). Looks only.
    openingUntil: 0,                 // ms; the "settling in" opening runs until then (set by chooseHome)
    daily: { lastDay: null, day: 0 },  // v16: the daily visit: the phone's calendar day it last paid (days since 1970, local) and which day of the week that was (1..7)
    coins: T.start.coins, trinkets: T.start.trinkets, feathers: T.start.feathers,
    owned: { tray_feeder: 1, phone_cam: 1 },
    pantry: {},
    porch: {
      feeder: { itemId: 'tray_feeder', seedId: null, amount: 0, base: 0, baseAt: now, flurryUntil: 0 },
      spots: new Array(T.startSpots).fill(null),
    },
    homeList: [],
    hidden: {},
    visitors: [],
    cooldowns: {},
    waiting: [],
    nextArrivalAt: null,
    tzOffset: null,                  // v13: the phone's time-zone offset in minutes (Date#getTimezoneOffset), kept by the shell; null = unknown (no night rules)
    nextNightAt: null,               // v13: the next night-bird arrival attempt
    gifts: [],
    journal: {},
    pantryLevel: 0,                  // index into PANTRY_LEVELS: how much paid seed the pantry holds
    treats: {},                      // stream treats on the shelf: {treatId: count}
    channel: blankChannel(now),
    grants: { offers: [], active: [], nextOfferAt: null, completed: 0 },
    trip: null,
    tripLog: [],
    homeStash: null,                 // v14: while a stay or an expedition is out, the home porch as it was left: {spots, at, seed?}; home pauses
    tripReturn: null,                // v14: a stay just over with invites still to give: {regionId, choices: [speciesId], at}
    inviteHalves: 0,                 // v14: invites kept for later, in halves (a 3-hour stay earns one half)
    expedition: null,                // the expedition under way (v11; shares the one trip slot with `trip`)
    expeditions: blankExpeditions(), // per expedition: trips, clues, finds, keepsakes, souvenir, completedAt
    expeditionLog: [],
    expeditionNotes: null,           // the last expedition's field notes until they have been opened (v11; see "Expeditions")
    chases: blankChases(),           // v15: rare bird reports, the "Far from home" list, dips, the chase log and the Bird Observatory
    reserves: {},
    upgrades: {},
    away: null,
    stats: { visits: 0, missed: 0, reserves: 0, giftsLost: 0, photos: 0, trips: 0, moves: 0, coinsEarned: 0, trinketsEarned: 0, feathersEarned: 0 },
  };
}

/**
 * Seed for a feeder that holds `capacity`: at most that much, and whole units of paid seed above it go back to the pantry (v16:
 * every feeder holds half what it did, and nobody loses seed they paid for). Free seed above it is simply not kept.
 */
function keepSeed(s, seedId, capacity, amount) {
  amount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  if (amount <= capacity) return amount;
  const extra = Math.floor(amount - capacity);
  if (extra >= 1 && ITEM_BY_ID[seedId] && !ITEM_BY_ID[seedId].free) s.pantry[seedId] = (s.pantry[seedId] || 0) + extra;
  return capacity;
}
/** Accepts anything that came out of storage and returns a usable state. Never throws. */
export function migrate(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return createInitialState(0);
  const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
  if (num(saved.version, 1) < 9) saved = refitV8Setups(saved, num);
  const base = createInitialState(num(saved.lastTick, num(saved.createdAt, 0)), num(saved.rng, 1));
  const s = { ...base, ...saved };
  s.version = VERSION;
  s.createdAt = Math.floor(num(saved.createdAt, base.createdAt));
  s.lastTick = Math.floor(num(saved.lastTick, base.lastTick));
  s.rng = num(saved.rng, base.rng) >>> 0;
  s.nextId = Math.max(1, Math.floor(num(saved.nextId, 1)));
  s.homeRegion = REGION_BY_ID[saved.homeRegion] ? saved.homeRegion : null;
  s.homeView = pickViewId(s.homeRegion, saved.homeView);   // a view of another region (or none) is the classic view
  s.holidays = pickHolidayPrefs(saved.holidays);            // unknown holidays and choices that match the default drop out
  // a missing or corrupt purse is 0 once the game is under way (never a free top-up to the starting purse);
  // only a save that never chose a home gets the starting purse back
  for (const c of ['coins', 'trinkets', 'feathers']) s[c] = Math.max(0, Math.floor(num(saved[c], s.homeRegion ? 0 : base[c])));
  s.openingUntil = Math.floor(num(saved.openingUntil, 0));
  const dv = saved.daily && typeof saved.daily === 'object' ? saved.daily : {};   // v16
  s.daily = Number.isInteger(dv.lastDay) && Number.isInteger(dv.day) && dv.day >= 1 && dv.day <= T.daily.rewards.length ? { lastDay: dv.lastDay, day: dv.day } : { lastDay: null, day: 0 };

  s.owned = { ...base.owned };
  if (saved.owned && typeof saved.owned === 'object') for (const id of Object.keys(saved.owned)) if (ITEM_BY_ID[id] && ITEM_BY_ID[id].category !== 'seed' && saved.owned[id]) s.owned[id] = 1;
  s.pantry = {};
  if (saved.pantry && typeof saved.pantry === 'object') for (const id of Object.keys(saved.pantry)) if (ITEM_BY_ID[id]?.category === 'seed' && num(saved.pantry[id]) > 0) s.pantry[id] = Math.floor(saved.pantry[id]);

  const sp = saved.porch && typeof saved.porch === 'object' ? saved.porch : {};
  const sf = sp.feeder && typeof sp.feeder === 'object' ? sp.feeder : {};
  const feederItem = ITEM_BY_ID[sf.itemId]?.category === 'feeder' && s.owned[sf.itemId] ? ITEM_BY_ID[sf.itemId] : ITEM_BY_ID.tray_feeder;
  const seedOk = ITEM_BY_ID[sf.seedId]?.category === 'seed' && feederItem.accepts.includes(sf.seedId);
  const amount = seedOk ? keepSeed(s, sf.seedId, feederItem.capacity, num(sf.base, num(sf.amount, 0))) : 0;   // v16: feeders hold half: what no longer fits goes back to the pantry
  s.porch = {
    feeder: { itemId: feederItem.id, seedId: seedOk ? sf.seedId : null, amount, base: amount, baseAt: Math.floor(num(sf.baseAt, s.lastTick)), flurryUntil: num(sf.flurryUntil, 0) },
    spots: [],
  };
  const maxSpots = T.startSpots + T.spotPrices.length;
  const rawSpots = Array.isArray(sp.spots) ? sp.spots.slice(0, maxSpots) : [];
  while (rawSpots.length < T.startSpots) rawSpots.push(null);
  const seenItems = new Set();
  s.porch.spots = rawSpots.map(id => {
    const it = ITEM_BY_ID[id];
    if (!it || (it.category !== 'furniture' && it.category !== 'toy') || !s.owned[id] || seenItems.has(id)) return null;
    seenItems.add(id); return id;
  });

  s.homeList = [];
  if (Array.isArray(saved.homeList)) for (const id of saved.homeList) if (BIRD_BY_ID[id] && !s.homeList.includes(id)) s.homeList.push(id);
  if (s.homeRegion) for (const b of BIRDS_IN[s.homeRegion]) if (!s.homeList.includes(b.id)) s.homeList.push(b.id);
  s.hidden = {};
  if (saved.hidden && typeof saved.hidden === 'object') for (const id of Object.keys(saved.hidden)) if (saved.hidden[id] && s.homeList.includes(id)) s.hidden[id] = true;
  if (s.homeList.length && s.homeList.every(id => s.hidden[id])) delete s.hidden[s.homeList[0]];

  s.visitors = [];
  if (Array.isArray(saved.visitors)) for (const v of saved.visitors) {
    if (!v || !BIRD_BY_ID[v.speciesId] || typeof v.id !== 'string') continue;
    const onFeeder = v.spot === 'feeder', onNight = v.spot === 'night', owl = !!BIRD_BY_ID[v.speciesId].night;
    if (owl ? !onNight && !(Number.isInteger(v.spot) && s.porch.spots[v.spot] === 'owl_box') : onNight) continue;   // v13: owls on the night perches or in the owl box only
    if (!onFeeder && !onNight && !(Number.isInteger(v.spot) && s.porch.spots[v.spot])) continue;
    const seatN = onFeeder ? Infinity : onNight ? T.night.perches : seatsOf(s.porch.spots[v.spot]);
    const perch = Math.max(0, Math.floor(num(v.perch)));
    if (!onFeeder && (perch >= seatN || s.visitors.some(x => x.spot === v.spot && x.perch === perch))) continue;
    const whys = owl ? ['night', 'roost'] : ['food', 'scatter', 'decor', 'local'];
    s.visitors.push({ id: v.id, speciesId: v.speciesId, spot: v.spot, perch,
      itemId: onFeeder ? s.porch.feeder.itemId : onNight ? null : s.porch.spots[v.spot], seedId: owl ? null : ITEM_BY_ID[v.seedId] ? v.seedId : 'mixed_seed',
      arrivedAt: Math.floor(num(v.arrivedAt, s.lastTick)), leaveAt: Math.floor(num(v.leaveAt, s.lastTick)), stay: 0, liked: !!v.liked, why: whys.includes(v.why) ? v.why : whys[0], photos: Math.floor(num(v.photos)), poseSeed: num(v.poseSeed) >>> 0 });
    const nv = s.visitors[s.visitors.length - 1];
    if (v.morph && v.morph === rareLookOf(v.speciesId)) nv.morph = v.morph;   // v12: a rare-look visitor stays rare
    const wdef = typeof v.wanderer === 'string' && CHASE_BY_ID[v.wanderer];   // v15: the chased wanderer stays one (with its own form)
    if (wdef && wdef.speciesId === v.speciesId && !nv.morph) { nv.wanderer = wdef.id; if (wdef.form) nv.form = wdef.form; }
    nv.stay = Math.max(1, Math.floor(num(v.stay, nv.leaveAt - nv.arrivedAt)));
  }
  s.cooldowns = {};
  if (saved.cooldowns && typeof saved.cooldowns === 'object') for (const id of Object.keys(saved.cooldowns)) if (BIRD_BY_ID[id] && num(saved.cooldowns[id]) > 0) s.cooldowns[id] = Math.floor(saved.cooldowns[id]);
  s.waiting = [];
  if (Array.isArray(saved.waiting)) for (const w of saved.waiting.slice(0, T.waitMax)) {
    const onStay = saved.trip && saved.trip.kind === 'stay' && saved.homeStash && BIRD_BY_ID[w?.speciesId]?.region === saved.trip.regionId;   // v14: waiting at the trip porch
    if (!w || !BIRD_BY_ID[w.speciesId] || BIRD_BY_ID[w.speciesId].night || !(onStay || s.homeList.includes(w.speciesId)) || s.waiting.some(x => x.speciesId === w.speciesId)) continue;
    s.waiting.push({ speciesId: w.speciesId, why: ['food', 'scatter', 'decor', 'local'].includes(w.why) ? w.why : 'food', since: Math.floor(num(w.since, s.lastTick)), until: Math.floor(num(w.until, s.lastTick)) });
  }
  s.reserves = {};
  if (saved.reserves && typeof saved.reserves === 'object') for (const r of REGIONS) { const lv = Math.min(T.reserve.maxLevel, Math.floor(num(saved.reserves[r.id]))); if (lv > 0) s.reserves[r.id] = lv; }
  s.upgrades = {};
  if (saved.upgrades && typeof saved.upgrades === 'object') for (const id of Object.keys(saved.upgrades)) {
    const tier = Math.min(T.upgrade.maxTier, Math.floor(num(saved.upgrades[id])));
    if (tier > 0 && s.owned[id] && (ITEM_BY_ID[id].category === 'furniture' || ITEM_BY_ID[id].category === 'toy')) s.upgrades[id] = tier;
  }
  s.nextArrivalAt = typeof saved.nextArrivalAt === 'number' ? Math.floor(saved.nextArrivalAt) : null;
  s.tzOffset = okTz(saved.tzOffset) ? Math.round(saved.tzOffset) : null;                        // v13
  s.nextNightAt = typeof saved.nextNightAt === 'number' && s.tzOffset !== null ? Math.floor(saved.nextNightAt) : null;

  s.gifts = [];
  if (Array.isArray(saved.gifts)) for (const g of saved.gifts.slice(0, T.giftPileCap)) {
    if (!g || !BIRD_BY_ID[g.speciesId]) continue;
    s.gifts.push({ id: String(g.id ?? nextId(s, 'g')), speciesId: g.speciesId, at: num(g.at), coins: Math.max(0, Math.floor(num(g.coins))), trinkets: Math.max(0, Math.floor(num(g.trinkets))), feathers: Math.max(0, Math.floor(num(g.feathers))), keepsake: g.keepsake || null, itemId: g.itemId || null });
  }

  s.journal = {};
  if (saved.journal && typeof saved.journal === 'object') for (const id of Object.keys(saved.journal)) {
    const e = saved.journal[id];
    if (!BIRD_BY_ID[id] || !e || typeof e !== 'object') continue;
    const ne = { ...blankEntry(), ...e };
    ne.visits = Math.max(0, Math.floor(num(e.visits)));
    ne.awayVisits = Math.max(0, Math.floor(num(e.awayVisits)));   // v14: visits to the porch on a stay
    if (ne.keepsakeVisits !== undefined) { if (typeof e.keepsakeVisits === 'number' && isFinite(e.keepsakeVisits) && ne.keepsakeAt) ne.keepsakeVisits = Math.max(1, Math.min(ne.visits, Math.floor(e.keepsakeVisits))); else delete ne.keepsakeVisits; }
    ne.photos = Array.isArray(e.photos) ? e.photos.filter(p => p && typeof p === 'object').slice(0, T.photosKept) : [];
    ne.photoCount = Math.max(ne.photos.length, Math.floor(num(e.photoCount)));
    ne.bestQuality = ne.photos.reduce((m, p) => Math.max(m, num(p.quality)), 0);
    // saves from before female looks: every bird seen at home so far was drawn as the male
    const lk = e.looks && typeof e.looks === 'object' ? e.looks : null;
    ne.looks = { m: lk ? !!lk.m : !!ne.seenHome, f: lk ? !!lk.f && !!BIRD_BY_ID[id].female : false };
    const sl = SEASON_LOOKS[id];                   // v12: a seasonal look (winter, eclipse) once it has visited in it
    if (sl && lk && lk[sl.variant]) ne.looks[sl.variant] = true;
    if (sl && sl.fVariant && lk && lk[sl.fVariant] && ne.looks.f) ne.looks[sl.fVariant] = true;
    const fm = BIRD_BY_ID[id].forms;   // v13: a colour form seen (the red screech-owl)
    if (fm && lk && lk[fm.variant]) ne.looks[fm.variant] = true;
    // v12: the species' rare look, once one has visited: {look, firstAt, seen, photo (its best photo, or null)}
    const r = e.rare;
    if (r && typeof r === 'object' && typeof r.firstAt === 'number' && isFinite(r.firstAt)) {
      const ph = r.photo && typeof r.photo === 'object' && r.photo.speciesId === id && num(r.photo.quality) >= 1 ? { ...r.photo, morph: rareLookOf(id), quality: Math.min(5, Math.floor(num(r.photo.quality))) } : null;
      ne.rare = { look: rareLookOf(id), firstAt: Math.min(Math.floor(r.firstAt), s.lastTick), seen: Math.max(1, Math.floor(num(r.seen, 1))), photo: ph };
    } else delete ne.rare;
    for (const p of ne.photos) if (p.morph && p.morph !== rareLookOf(id)) delete p.morph;
    for (const p of [...ne.photos, ne.rare?.photo]) if (p && p.hat !== undefined && !HATS.some(h => h.id === p.hat)) delete p.hat;   // 1.22.2: a hat kept in a photo
    for (const p of [...ne.photos, ne.rare?.photo]) if (p && p.view !== undefined && !VIEW_BY_ID[p.view]) delete p.view;   // v14: a photo taken on a trip
    // 1.19: the player's own nicknames, {m, f} ('m' is also the one name of a look-alike pair). No save version
    // change: saves without it simply have none, and the porch names its regulars as before.
    delete ne.nick;
    if (e.nick && typeof e.nick === 'object') {
      const nk = {};
      for (const k of BIRD_BY_ID[id].female ? ['m', 'f'] : ['m']) { const v = cleanNick(e.nick[k]); if (v) nk[k] = v; }
      if (nk.m || nk.f) ne.nick = nk;
    }
    s.journal[id] = ne;
  }

  s.channel = migrateChannel(saved, s, num);
  s.pantryLevel = Math.floor(num(saved.pantryLevel, -1));
  if (s.pantryLevel < 0) {                         // saves from before the pantry had shelves: room for what they already keep
    const stock = Object.values(s.pantry).reduce((a, b) => a + b, 0);
    s.pantryLevel = stock > PANTRY_LEVELS[0].capacity ? 1 : 0;
  }
  s.pantryLevel = Math.min(PANTRY_LEVELS.length - 1, s.pantryLevel);
  s.treats = {};
  if (saved.treats && typeof saved.treats === 'object') for (const id of Object.keys(saved.treats)) {
    const n = Math.min(STREAM_TREAT_MAX, Math.floor(num(saved.treats[id])));
    if (TREAT_BY_ID[id] && n > 0) s.treats[id] = n;
  }

  const sg = saved.grants && typeof saved.grants === 'object' ? saved.grants : {};
  const okGrant = g => g && typeof g === 'object' && typeof g.id === 'string' && GRANT_TYPES.includes(g.type) && g.params && typeof g.params === 'object' && num(g.goal) > 0 && g.reward && typeof g.reward === 'object' && (g.type !== 'log_visits' || BIRD_BY_ID[g.params.speciesId]);
  s.grants = {
    offers: (Array.isArray(sg.offers) ? sg.offers : []).filter(okGrant).slice(0, T.grantSlots),
    active: (Array.isArray(sg.active) ? sg.active : []).filter(okGrant).slice(0, T.grantActiveMax).map(g => ({ ...g, expiresAt: Math.floor(num(g.expiresAt, num(g.acceptedAt, s.lastTick) + T.grantActiveTtlMs)), progress: Math.max(0, num(g.progress)), species: Array.isArray(g.species) ? g.species : [], done: !!g.done })),
    nextOfferAt: typeof sg.nextOfferAt === 'number' ? Math.floor(sg.nextOfferAt) : (s.homeRegion ? s.lastTick : null),
    completed: Math.max(0, Math.floor(num(sg.completed))),
  };

  const tr = saved.trip;
  const stashSpots = (raw) => {                    // v14: the home porch kept while away: owned furniture and toys, each once
    const seen = new Set(), out = (Array.isArray(raw) ? raw : []).slice(0, s.porch.spots.length).map(id => {
      const it = ITEM_BY_ID[id];
      if (!it || (it.category !== 'furniture' && it.category !== 'toy') || !s.owned[id] || seen.has(id)) return null;
      seen.add(id); return id;
    });
    while (out.length < s.porch.spots.length) out.push(null);
    return out;
  };
  const hs = saved.homeStash && typeof saved.homeStash === 'object' ? saved.homeStash : null;
  s.homeStash = null;
  if (tr && typeof tr === 'object' && tr.kind === 'stay' && REGION_BY_ID[tr.regionId] && tr.regionId !== s.homeRegion && typeof tr.endsAt === 'number' && isFinite(tr.endsAt) && hs) {
    // v14: a stay. Its length is one of the lengths; it never ends later than its own length from its start
    const len = STAY_LENGTH_BY_ID[tr.lengthId] || STAY_LENGTH_BY_ID['3h'];
    const startedAt = Math.min(Math.floor(num(tr.startedAt, s.lastTick)), s.lastTick);
    const endsAt = Math.min(Math.floor(tr.endsAt), startedAt + len.ms);
    const listed = id => typeof id === 'string' && BIRD_BY_ID[id] && BIRD_BY_ID[id].region === tr.regionId;
    const seen = (Array.isArray(tr.seen) ? tr.seen : []).filter(listed).filter(uniq);
    s.trip = { kind: 'stay', regionId: tr.regionId, viewId: pickViewId(tr.regionId, tr.viewId), lengthId: len.id, startedAt, endsAt,
      cost: Math.max(0, Math.floor(num(tr.cost))), guide: !!tr.guide, complete: tr.complete === true, seen,
      invites: (Array.isArray(tr.invites) ? tr.invites : []).filter(id => seen.includes(id) && !s.homeList.includes(id)).filter(uniq),
      firstNewAt: typeof tr.firstNewAt === 'number' && isFinite(tr.firstNewAt) ? Math.floor(tr.firstNewAt) : null };
    s.homeStash = { spots: stashSpots(hs.spots), at: Math.min(Math.floor(num(hs.at, startedAt)), s.lastTick) };
  } else if (tr && typeof tr === 'object' && !tr.kind && REGION_BY_ID[tr.regionId] && tr.regionId !== s.homeRegion && typeof tr.endsAt === 'number') {
    // a trip planned before v14 finishes the old way: home keeps running and one bird is picked at the end
    s.trip = { regionId: tr.regionId, startedAt: Math.floor(num(tr.startedAt)), endsAt: Math.floor(tr.endsAt), cost: Math.max(0, num(tr.cost)), ready: !!tr.ready, guide: !!tr.guide,
      plan: (Array.isArray(tr.plan) ? tr.plan : []).filter(p => p && BIRD_BY_ID[p.speciesId] && typeof p.at === 'number'),
      sightings: (Array.isArray(tr.sightings) ? tr.sightings : []).filter(id => BIRD_BY_ID[id]) };
  } else s.trip = null;
  s.inviteHalves = Math.max(0, Math.min(2 * 14, Math.floor(num(saved.inviteHalves))));
  const rt = saved.tripReturn && typeof saved.tripReturn === 'object' ? saved.tripReturn : null;
  s.tripReturn = rt && REGION_BY_ID[rt.regionId] ? { regionId: rt.regionId, at: Math.floor(num(rt.at, s.lastTick)),
    choices: (Array.isArray(rt.choices) ? rt.choices : []).filter(id => BIRD_BY_ID[id] && BIRD_BY_ID[id].region === rt.regionId && !s.homeList.includes(id)).filter(uniq) } : null;
  if (s.tripReturn && (!s.tripReturn.choices.length || s.inviteHalves < 2)) s.tripReturn = null;
  s.tripLog = Array.isArray(saved.tripLog) ? saved.tripLog.filter(x => x && REGION_BY_ID[x.regionId]) : [];
  migrateExpeditions(saved, s, num);
  migrateChases(saved, s, num);                    // v15: rare bird chases and the observatory
  // v14: an expedition set off from v14 on is a wilderness trip: home pauses, its porch and seed kept as they were
  if (s.expedition && saved.expedition && saved.expedition.away === true && (s.expedition.ready || (hs && !s.homeStash))) s.expedition.away = true;
  if (!s.homeStash && hs && s.expedition && !s.expedition.ready && s.expedition.away) {
    s.homeStash = { spots: stashSpots(hs.spots), at: Math.min(Math.floor(num(hs.at, s.expedition.startedAt)), s.lastTick),
      seed: s.porch.feeder.seedId ? keepSeed(s, s.porch.feeder.seedId, ITEM_BY_ID[s.porch.feeder.itemId].capacity, num(hs.seed)) : 0 };
    s.porch.spots = s.porch.spots.map(() => null);
    s.visitors = [];
  }
  if (hs && !s.homeStash) {                        // away, but the trip is gone: home as it was left
    s.porch.spots = stashSpots(hs.spots);
    s.visitors = s.visitors.filter(v => v.spot === 'feeder' || v.spot === 'night' || s.porch.spots[v.spot] === v.itemId);
    if (typeof hs.seed === 'number' && s.porch.feeder.seedId) setSeed(s, keepSeed(s, s.porch.feeder.seedId, ITEM_BY_ID[s.porch.feeder.itemId].capacity, hs.seed), s.lastTick);
  }
  if (s.channel.live) {                            // 1.29.0: a trip stream needs its trip; a stream on hold needs its expedition
    const L = s.channel.live, st = stayOf(s);
    if (L.region && !(st && st.regionId === L.region)) L.region = null;
    if (L.pausedAt != null && !onExpedition(s)) resumeStream(s, s.lastTick);
  }
  s.away = saved.away && typeof saved.away === 'object' && saved.away.visits && typeof saved.away.visits === 'object' ? { ...blankRecap(0, 0), ...saved.away } : null;
  if (s.away) {
    s.away.expeditionSightings = Array.isArray(s.away.expeditionSightings) ? s.away.expeditionSightings.filter(id => EXPEDITION_BIRD_BY_ID[id]) : [];
    s.away.expeditionReady = s.away.expeditionReady === true;
    s.away.rareVisits = Array.isArray(s.away.rareVisits) ? s.away.rareVisits.filter(x => x && BIRD_BY_ID[x.speciesId]).map(x => ({ speciesId: x.speciesId, morph: rareLookOf(x.speciesId), first: !!x.first })) : [];
    s.away.migrantsBack = Array.isArray(s.away.migrantsBack) ? s.away.migrantsBack.filter(id => MIGRANT_MONTHS[id]) : [];
    s.away.season = SEASON_NAMES[s.away.season] ? s.away.season : null;
    s.away.staySightings = Array.isArray(s.away.staySightings) ? s.away.staySightings.filter(id => BIRD_BY_ID[id]) : [];   // v14
    s.away.awayVisitCount = Math.max(0, Math.min(s.away.visitCount || 0, Math.floor(Number(s.away.awayVisitCount) || 0)));   // v14: visits at a trip porch
    const th = s.away.tripHome;
    s.away.tripHome = th && typeof th === 'object' && REGION_BY_ID[th.regionId] ? { regionId: th.regionId, early: !!th.early,
      invited: (Array.isArray(th.invited) ? th.invited : []).filter(id => BIRD_BY_ID[id]), choices: (Array.isArray(th.choices) ? th.choices : []).filter(id => BIRD_BY_ID[id]),
      dropped: (Array.isArray(th.dropped) ? th.dropped : []).filter(id => BIRD_BY_ID[id]), sightings: (Array.isArray(th.sightings) ? th.sightings : []).filter(id => BIRD_BY_ID[id]),
      halves: Math.max(0, Math.floor(num(th.halves))),
      souvenir: th.souvenir && typeof th.souvenir === 'object' ? th.souvenir : null, invitesLeft: Math.max(0, Math.floor(num(th.invitesLeft))),
      chase: th.chase && typeof th.chase === 'object' && CHASE_BY_ID[th.chase.chaseId] ? { ...th.chase, speciesId: CHASE_BY_ID[th.chase.chaseId].speciesId, regionId: CHASE_BY_ID[th.chase.chaseId].regionId, found: !!th.chase.found } : null } : null;
    const okChase = x => x && typeof x === 'object' && CHASE_BY_ID[x.chaseId];   // v15
    const tidy = x => ({ ...x, speciesId: CHASE_BY_ID[x.chaseId].speciesId, regionId: CHASE_BY_ID[x.chaseId].regionId });
    s.away.chaseReports = (Array.isArray(s.away.chaseReports) ? s.away.chaseReports : []).filter(okChase).map(tidy);
    s.away.wanderers = (Array.isArray(s.away.wanderers) ? s.away.wanderers : []).filter(okChase).map(x => ({ ...tidy(x), first: !!x.first, feathers: Math.max(0, Math.floor(num(x.feathers))) }));
    s.away.records = (Array.isArray(s.away.records) ? s.away.records : []).filter(okChase).map(x => ({ ...tidy(x), feathers: Math.max(0, Math.floor(num(x.feathers))) }));
  }
  s.stats = { ...base.stats };
  if (saved.stats && typeof saved.stats === 'object') for (const k of Object.keys(base.stats)) s.stats[k] = Math.max(0, num(saved.stats[k]));
  if (s.homeRegion && s.nextArrivalAt === null) scheduleArrival(s, s.lastTick);   // older saves, or a save caught between draws
  else if (s.homeRegion && s.tzOffset !== null && s.nextNightAt === null) scheduleNight(s, s.lastTick);
  sync(s, s.lastTick);
  return s;
}

// ───────────── v10 -> v11: expeditions ─────────────
function blankExpeditionRecord() { return { trips: 0, clues: 0, lead: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null }; }
function blankExpeditions() {
  const out = {};
  for (const x of EXPEDITIONS) out[x.id] = blankExpeditionRecord();
  return out;
}
/**
 * Older saves get empty expedition records; anything corrupt is repaired so the records always agree with themselves.
 * Times are never later than the save's lastTick. An expedition under way that cannot be kept (unknown place, no
 * numeric endsAt, or a regular trip is out too: the one travel slot keeps the trip) is dropped and its fare refunded.
 */
function migrateExpeditions(saved, s, num) {
  const time = v => (typeof v === 'number' && isFinite(v) ? Math.min(Math.floor(v), s.lastTick) : null);
  const src = saved.expeditions && typeof saved.expeditions === 'object' && !Array.isArray(saved.expeditions) ? saved.expeditions : {};
  s.expeditions = {};
  for (const x of EXPEDITIONS) {
    const r = src[x.id] && typeof src[x.id] === 'object' ? src[x.id] : {};
    const rec = blankExpeditionRecord();
    rec.trips = Math.max(0, Math.floor(num(r.trips)));
    const found = r.found && typeof r.found === 'object' ? r.found : {};
    for (const id of x.birds) { const at = time(found[id]); if (at !== null) rec.found[id] = at; }
    const ks = r.keepsakes && typeof r.keepsakes === 'object' ? r.keepsakes : {};
    for (const id of x.birds) {                   // a keepsake belongs to a find: kept only with it, and never missing from it
      if (rec.found[id] === undefined) continue;
      const kid = EXPEDITION_BIRD_BY_ID[id].keepsake.id;
      rec.keepsakes[kid] = time(ks[kid]) ?? rec.found[id];
    }
    const legendAt = rec.found[x.legend];
    rec.clues = legendAt === undefined ? Math.min(T.expedition.pityClues, Math.max(0, Math.floor(num(r.clues)))) : 0;
    rec.lead = legendAt === undefined && SIGN_GAMES[x.id] ? Math.min(T.expedition.signs.perClue - 1, Math.max(0, Math.floor(num(r.lead)))) : 0;   // 1.30.0
    rec.souvenir = legendAt === undefined ? null : time(r.souvenir) ?? legendAt;
    const all = x.birds.every(id => rec.found[id] !== undefined);
    rec.completedAt = all ? time(r.completedAt) ?? Math.max(...x.birds.map(id => rec.found[id])) : null;
    s.expeditions[x.id] = rec;
  }
  const ex = saved.expedition && typeof saved.expedition === 'object' && !Array.isArray(saved.expedition) ? saved.expedition : null;
  const def = ex && typeof ex.expeditionId === 'string' ? EXPEDITION_BY_ID[ex.expeditionId] : null;
  const guide = !!ex && !!ex.guide;
  // what was paid: coins, feathers and (v11 loop 2) the guide's trinkets; an older v11 expedition with a guide paid its trinkets too.
  // Never more than that expedition's fare plus its guide (an unknown one: the dearest fare and guide there are), so a
  // refund can't mint money.
  const sc = ex && ex.cost && typeof ex.cost === 'object' ? ex.cost : {};
  const cap = expeditionCostCap(def);
  const amount = (v, c) => Math.min(cap[c], Math.max(0, Math.floor(num(v))));
  const cost = { coins: amount(sc.coins, 'coins'), feathers: amount(sc.feathers, 'feathers'),
    trinkets: typeof sc.trinkets === 'number' ? amount(sc.trinkets, 'trinkets') : guide && def ? def.guide.trinkets || 0 : 0 };
  const endsAt0 = ex && typeof ex.endsAt === 'number' && isFinite(ex.endsAt) ? Math.floor(ex.endsAt) : null;
  if (def && endsAt0 !== null && !s.trip) {
    const mine = id => typeof id === 'string' && def.birds.includes(id);
    // never stuck: started no later than the save's clock and its own end, and no longer than its own duration (an
    // expedition set off before v14 keeps the length it had then)
    const duration = Math.max(expeditionDuration(def.id, guide), Math.round(def.durationMs * (guide ? T.expedition.guide.durationMult : 1) / (15 * MIN)) * 15 * MIN);
    const startedAt = Math.min(time(ex.startedAt) ?? endsAt0 - duration, s.lastTick, endsAt0);
    const endsAt = Math.min(endsAt0, startedAt + duration);
    const ready = ex.ready === true && s.lastTick >= endsAt;
    const sightings = (Array.isArray(ex.sightings) ? ex.sightings : []).filter(mine).filter(uniq);
    let plan = (Array.isArray(ex.plan) ? ex.plan : []).filter(p => p && mine(p.speciesId) && typeof p.at === 'number' && isFinite(p.at) && !sightings.includes(p.speciesId))
      .map(p => ({ at: Math.min(endsAt, Math.max(startedAt, Math.floor(p.at))), speciesId: p.speciesId }))
      .filter((p, i, a) => a.findIndex(q => q.speciesId === p.speciesId) === i).sort((a, b) => a.at - b.at);
    if (!plan.length && !sightings.length) {      // never home empty-handed: the first missing commoner bird, else the first commoner bird
      const others = def.birds.filter(id => id !== def.legend), rec = s.expeditions[def.id];
      plan = [{ at: startedAt + Math.floor((endsAt - startedAt) / 2), speciesId: others.find(id => rec.found[id] === undefined) ?? others[0] }];
    }
    if (ready) { sightings.push(...plan.map(p => p.speciesId)); plan = []; }   // over: everything planned has been revealed
    s.expedition = { expeditionId: def.id, startedAt, endsAt, cost, guide, ready, plan, sightings,
      clue: ex.clue === true && s.expeditions[def.id].found[def.legend] === undefined && !sightings.includes(def.legend) && !plan.some(p => p.speciesId === def.legend),
      signs: migrateSigns(ex.signs, def, startedAt, endsAt, num) };
  } else {
    s.expedition = null;
    if (ex) for (const c of ['coins', 'feathers', 'trinkets']) s[c] += cost[c];   // dropped: the fare comes back
  }
  s.expeditionNotes = migrateExpeditionNotes(saved.expeditionNotes, s, num, time);
  s.expeditionLog = (Array.isArray(saved.expeditionLog) ? saved.expeditionLog : [])
    .filter(x => x && typeof x === 'object' && typeof x.expeditionId === 'string' && EXPEDITION_BY_ID[x.expeditionId]).slice(-T.expedition.logMax)
    .map(x => {
      const mine = id => EXPEDITION_BY_ID[x.expeditionId].birds.includes(id);
      return { expeditionId: x.expeditionId, startedAt: Math.floor(num(x.startedAt)), finishedAt: Math.floor(num(x.finishedAt)),
        sightings: (Array.isArray(x.sightings) ? x.sightings : []).filter(mine).filter(uniq),
        newFinds: (Array.isArray(x.newFinds) ? x.newFinds : []).filter(mine).filter(uniq),
        guide: !!x.guide, clueGained: x.clueGained === true };
    });
}
/**
 * Unopened field notes from a save. They only tell (nothing is given when they are opened), so everything but the
 * finds and `prevClues` is worked out again from the record and the rules: a first find the record does not hold is
 * dropped, footage fees and feathers follow the rules, and the clue, clue note, souvenir and completion must match the
 * record. Anything unusable gives null.
 */
/** A round of tracking played on this expedition (1.30.0), or null: only where the place has a sign game. */
function migrateSigns(g, def, startedAt, endsAt, num) {
  if (!g || typeof g !== 'object' || Array.isArray(g) || !SIGN_GAMES[def.id]) return null;
  const S = T.expedition.signs, wrong = Math.max(0, Math.floor(num(g.wrong)));
  return { at: Math.min(endsAt, Math.max(startedAt, Math.floor(num(g.at, startedAt)))), wrong, points: wrong ? S.clumsy : S.sharp };
}
function migrateExpeditionNotes(n, s, num, time) {
  if (!n || typeof n !== 'object' || Array.isArray(n)) return null;
  const def = typeof n.expeditionId === 'string' ? EXPEDITION_BY_ID[n.expeditionId] : null;
  const rec = def && s.expeditions[def.id];
  if (!rec) return null;
  const ids = v => (Array.isArray(v) ? v : []).filter((id, i, a) => typeof id === 'string' && def.birds.includes(id) && a.indexOf(id) === i);
  const newFinds = ids(n.newFinds).filter(id => rec.found[id] !== undefined);
  const sightings = ids(n.sightings).filter(id => rec.found[id] !== undefined);   // every sighting is found once home
  for (const id of newFinds) if (!sightings.includes(id)) sightings.push(id);
  if (!sightings.length) return null;
  const repeats = sightings.filter(id => !newFinds.includes(id));
  const footage = repeats.map(id => ({ speciesId: id, ...footageFee(EXPEDITION_BIRD_BY_ID[id]) }));
  const legendNew = newFinds.includes(def.legend);
  const completed = n.completed === true && rec.completedAt !== null;
  const notes = EXPEDITION_BIRD_BY_ID[def.legend].clues || [];
  const clueGained = n.clueGained === true && !legendNew && rec.found[def.legend] === undefined && rec.clues > 0;
  const lead = migrateNotesLead(n, def, rec, notes, clueGained, num);   // 1.30.0: a lead's diary page comes after the trip's own clue
  const clueIndex = clueGained && notes.length ? Math.min(rec.clues - (lead.leadClue ? 1 : 0), notes.length) - 1 : null;
  return { expeditionId: def.id, sightings, newFinds, repeats, footage, coins: footage.reduce((a, f) => a + f.coins, 0),
    keepsakes: newFinds.map(id => EXPEDITION_BIRD_BY_ID[id].keepsake.id).filter(k => rec.keepsakes[k] !== undefined),
    clueGained, clueIndex, clueText: clueIndex === null ? null : notes[clueIndex], clues: rec.clues,
    souvenir: legendNew && rec.souvenir !== null ? { ...EXPEDITION_BIRD_BY_ID[def.legend].souvenir } : null,
    feathers: footage.reduce((a, f) => a + f.feathers, 0) + (legendNew ? T.expedition.legendFeathers : 0) + (completed ? T.expedition.completeFeathers : 0),
    completed, finishedAt: time(n.finishedAt) ?? s.lastTick, trips: Math.max(1, rec.trips),
    prevClues: Math.min(T.expedition.pityClues, Math.max(0, Math.floor(num(n.prevClues)))),
    ...lead };
}
/** The tracking part of older field notes (1.30.0): what the round gave, and the diary page a lead made, if any. */
function migrateNotesLead(n, def, rec, notes, clueGained, num) {
  const S = T.expedition.signs;
  const points = SIGN_GAMES[def.id] && rec.found[def.legend] === undefined ? Math.min(S.sharp, Math.max(0, Math.floor(num(n.leadPoints)))) : 0;
  const lc = points > 0 && n.leadClue === true && rec.clues > (clueGained ? 1 : 0);
  const leadClueIndex = lc && notes.length ? Math.min(rec.clues, notes.length) - 1 : null;
  return { leadPoints: points, lead: rec.lead, leadClue: lc, leadClueIndex, leadClueText: leadClueIndex === null ? null : notes[leadClueIndex] };
}
/** The most an expedition can have cost: its fare plus its guide; for an unknown one, the dearest of each there is. */
function expeditionCostCap(def) {
  const one = d => ({ coins: d.fare.coins || 0, feathers: d.fare.feathers || 0, trinkets: d.guide.trinkets || 0 });
  if (def) return one(def);
  const all = EXPEDITIONS.map(one);
  return { coins: Math.max(0, ...all.map(c => c.coins)), feathers: Math.max(0, ...all.map(c => c.feathers)), trinkets: Math.max(0, ...all.map(c => c.trinkets)) };
}

// ───────────── v8 -> v9: the setups got fewer, bigger vessels ─────────────
// The v8 slots of every setup ([layer, size, nooks, starting vessel]) and how many decor spots it had. v9 has fewer
// slots (STREAM_STAGES); an old save's vessels, food, decor and a stream on air are carried over by layer: a vessel goes
// to a new slot of its size on the same layer, its food with it; food that has no vessel any more fills the empty nooks
// of that layer in order. Vessels that no longer have a slot simply stay in the kit (they are owned, nothing is lost);
// food of a stream on air that finds no nook goes back to the pantry (seed) or the treat shelf (a treat 60%+ left).
const V8_SETUPS = {
  tray: { slots: [['back', 'small', 1, 'clay_pot'], ['front', 'big', 3, 'bark_canoe']], decor: ['front', 'front', 'back'] },
  log_table: { slots: [['back', 'small', 1, 'clay_pot'], ['back', 'small', 1, 'clay_pot'], ['back', 'small', 1, 'roof_hopper'], ['front', 'big', 3, 'bark_canoe']], decor: ['front', 'front', 'back', 'back'] },
  stump_spread: { slots: [['back', 'small', 1, 'coconut_cup'], ['back', 'small', 1, 'clay_pot'], ['back', 'small', 1, 'roof_hopper'], ['front', 'big', 3, 'bark_canoe'], ['front', 'big', 3, 'fox_trough']],
    decor: ['front', 'front', 'back', 'back', 'back'] },
  garden_buffet: { slots: [['back', 'small', 1, 'coconut_cup'], ['back', 'small', 1, 'roof_hopper'], ['back', 'small', 1, 'seashell_dish'], ['back', 'small', 1, 'coconut_cup'], ['front', 'big', 4, 'walnut_row'], ['front', 'big', 4, 'hedgehog_log']],
    decor: ['front', 'front', 'front', 'back', 'back', 'back'] },
  grand_banquet: { slots: [['back', 'small', 1, 'owl_basket'], ['back', 'big', 4, 'bark_canoe'], ['back', 'small', 1, 'roof_hopper'], ['front', 'small', 1, 'frog_bowl'], ['front', 'big', 4, 'turtle_basin'], ['front', 'big', 4, 'fox_trough'], ['front', 'small', 1, 'gourd_lantern']],
    decor: ['front', 'back', 'back', 'back', 'back'] },
};
/** Old spot list of a v8 setup: [{slot, nook, layer}], back layer first (slots in order), then the front. */
function v8Spots(old) {
  const out = [];
  for (const layer of ['back', 'front']) old.slots.forEach((sl, k) => { if (sl[0] === layer) for (let j = 0; j < sl[2]; j++) out.push({ slot: k, nook: j, layer }); });
  return out;
}
/**
 * Carry one v8 arrangement over to the v9 stage: {vessels, roofs, decor, spotMap (old spot -> new spot or -1)}.
 * vessels / roofs / decor are the old arrays (missing = the v8 defaults); the result still goes through cleanRig.
 */
function refitV8Rig(stageId, r) {
  const old = V8_SETUPS[stageId], st = STAGE_BY_ID[stageId];
  const ov = old.slots.map((sl, k) => (r && Array.isArray(r.vessels) && k < r.vessels.length ? r.vessels[k] : sl[3]));
  const or = old.slots.map((_, k) => (r && Array.isArray(r.roofs) ? r.roofs[k] ?? null : null));
  const slotOf = st.slots.map(() => -1), taken = new Set();
  st.slots.forEach((sl, k) => {
    // a vessel of the slot's size on the same layer first, then one of its size from the other layer
    let m = old.slots.findIndex((o, j) => !taken.has(j) && o[0] === sl.layer && o[1] === sl.size && ov[j]);
    if (m < 0) m = old.slots.findIndex((o, j) => !taken.has(j) && o[1] === sl.size && ov[j]);
    if (m >= 0) { taken.add(m); slotOf[k] = m; }
  });
  const vessels = st.slots.map((sl, k) => (slotOf[k] >= 0 ? ov[slotOf[k]] : sl.v));
  const roofs = st.slots.map((_, k) => (slotOf[k] >= 0 ? or[slotOf[k]] : null));
  const os = v8Spots(old), spotMap = os.map(() => -1), used = new Set();
  // food follows its vessel nook by nook
  os.forEach((o, i) => {
    const k = slotOf.indexOf(o.slot);
    if (k >= 0 && o.nook < st.slots[k].nooks) { const to = st.slotSpots[k][o.nook]; spotMap[i] = to; used.add(to); }
  });
  // the rest fills the free nooks of its layer, left to right
  os.forEach((o, i) => {
    if (spotMap[i] >= 0) return;
    for (let to = 0; to < st.n; to++) if (!used.has(to) && st.slots[st.spotSlot[to]].layer === o.layer) { spotMap[i] = to; used.add(to); return; }
  });
  const od = r && Array.isArray(r.decor) ? r.decor : [];
  const decor = st.decor.map(() => null);
  for (const layer of ['back', 'front']) {
    const src = old.decor.map((l, k) => (l === layer ? od[k] : undefined)).filter(d => d);
    let j = 0;
    st.decor.forEach((d, k) => { if (d.layer === layer && j < src.length) decor[k] = src[j++]; });
  }
  return { vessels, roofs, decor, spotMap };
}
/** The v8 -> v9 pre-pass over a raw save (returns a shallow copy with channel, pantry and treats refitted). */
function refitV8Setups(saved, num) {
  const sc = saved.channel;
  if (!sc || typeof sc !== 'object') return saved;
  const out = { ...saved, channel: { ...sc }, pantry: { ...(saved.pantry && typeof saved.pantry === 'object' ? saved.pantry : {}) }, treats: { ...(saved.treats && typeof saved.treats === 'object' ? saved.treats : {}) } };
  const ch = out.channel;
  if (sc.rigs && typeof sc.rigs === 'object') {
    ch.rigs = {};
    for (const id of Object.keys(sc.rigs)) if (V8_SETUPS[id]) { const x = refitV8Rig(id, sc.rigs[id]); ch.rigs[id] = { vessels: x.vessels, roofs: x.roofs, decor: x.decor }; }
  }
  if (V8_SETUPS[sc.stage] && Array.isArray(sc.layout)) {
    const x = refitV8Rig(sc.stage, sc.rigs && sc.rigs[sc.stage]), lay = new Array(STAGE_BY_ID[sc.stage].n).fill(null);
    x.spotMap.forEach((to, i) => { if (to >= 0) lay[to] = sc.layout[i] ?? null; });
    // a long vessel that grew a nook: heap it with what its neighbour holds (it is only the plan; going live takes it from the pantry)
    const st = STAGE_BY_ID[sc.stage];
    st.slotSpots.forEach(sp => { for (let j = 1; j < sp.length; j++) if (!lay[sp[j]] && lay[sp[j - 1]] && !lay[sp[j - 1]].treatId) lay[sp[j]] = { ...lay[sp[j - 1]] }; });
    ch.layout = lay;
  }
  const sl = sc.live;
  if (sl && typeof sl === 'object' && V8_SETUPS[sl.stage] && Array.isArray(sl.spots)) {
    const x = refitV8Rig(sl.stage, { vessels: sl.vessels, roofs: sl.roofs, decor: sl.decor }), st = STAGE_BY_ID[sl.stage];
    const spots = new Array(st.n).fill(null);
    sl.spots.forEach((sp, i) => {
      if (!sp || typeof sp !== 'object' || !sp.cell) return;
      const to = i < x.spotMap.length ? x.spotMap[i] : -1;
      if (to >= 0) { spots[to] = sp; return; }
      // no nook for it any more: back where it came from, like at the end of a stream
      const left = Math.max(0, num(sp.left)), units = Math.max(0, num(sp.units));
      if (sp.cell.treatId && TREAT_BY_ID[sp.cell.treatId]) { if (units > 0 && left / units >= T.stream.treatBack) out.treats[sp.cell.treatId] = Math.min(STREAM_TREAT_MAX, Math.floor(num(out.treats[sp.cell.treatId])) + 1); }
      else if (ITEM_BY_ID[sp.cell.seedId] && !ITEM_BY_ID[sp.cell.seedId].free && left >= 1) out.pantry[sp.cell.seedId] = Math.floor(num(out.pantry[sp.cell.seedId])) + Math.floor(left);
    });
    const remap = i => (Number.isInteger(i) && i >= 0 && i < x.spotMap.length ? x.spotMap[i] : -1);
    ch.live = { ...sl, spots, vessels: x.vessels, roofs: x.roofs, decor: x.decor,
      birds: (Array.isArray(sl.birds) ? sl.birds : []).filter(b => b && remap(b.spot) >= 0).map(b => ({ ...b, spot: remap(b.spot) })),
      crit: sl.crit && typeof sl.crit === 'object' && remap(sl.crit.spot) >= 0 ? { ...sl.crit, spot: remap(sl.crit.spot) } : null };
  }
  return out;
}

/** A stage's starting arrangement: the vessels its slots come with, no roof birds yet, a moss tuft and pinecones. */
function blankRig(stage) {
  return { vessels: stage.slots.map(sl => sl.v), roofs: stage.slots.map(() => null), decor: stage.decor.map((_, i) => (i === 0 ? 'moss_tuft' : i === 1 ? 'pinecones' : null)) };
}
/** A stage hands over the vessels its slots start with: top up the kit so its default arrangement can always be set out. */
function kitTopUp(kit, stage) {
  const need = {};
  for (const sl of stage.slots) need[sl.v] = (need[sl.v] || 0) + 1;
  for (const id of Object.keys(need)) kit.vessels[id] = Math.min(VESSEL_MAX, Math.max(kit.vessels[id] || 0, need[id]));
}
function blankKit() {
  const kit = { vessels: {}, decor: {} };
  for (const v of STREAM_VESSELS) if (v.starter) kit.vessels[v.id] = 1;
  for (const d of STREAM_DECOR) if (d.starter) kit.decor[d.id] = 1;
  kitTopUp(kit, STAGE_BY_ID.tray);
  return kit;
}
function blankChannel(now) {
  return { started: false, name: '', startedAt: null, subscribers: 0, unclaimed: 0, bank: 0, bankAt: now, milestone: 0, footageMs: 0, earned: 0,
    stage: 'tray', stages: { tray: 1 }, layout: new Array(STAGE_BY_ID.tray.n).fill(null),
    rigs: { tray: blankRig(STAGE_BY_ID.tray) }, kit: blankKit(), location: 'backyard', locations: { backyard: 1 }, sign: '',
    live: null, recap: null, streams: 0, guestbook: {} };
}
/** A clean stage arrangement (vessels a slot can take and the kit has enough of; roofs only on roof vessels; owned decor). */
function cleanRig(r, stage, kit) {
  const out = blankRig(stage);
  if (!r || typeof r !== 'object') return out;
  const used = {};
  if (Array.isArray(r.vessels)) stage.slots.forEach((sl, k) => {
    const v = r.vessels[k];
    if (v === null) { out.vessels[k] = null; return; }
    const vs = VESSEL_BY_ID[v];
    if (vs && vs.size === sl.size && (used[v] || 0) < (kit.vessels[v] || 0)) out.vessels[k] = v;
  });
  // a default that no longer fits the kit (the player swapped it elsewhere) leaves the slot empty instead of double-booking
  out.vessels = out.vessels.map(v => { if (!v) return null; if ((used[v] || 0) >= (kit.vessels[v] || 0)) return null; used[v] = (used[v] || 0) + 1; return v; });
  if (Array.isArray(r.roofs)) stage.slots.forEach((_, k) => { const b = r.roofs[k]; out.roofs[k] = VESSEL_BY_ID[out.vessels[k]]?.roof && BIRD_BY_ID[b] ? b : null; });
  if (Array.isArray(r.decor)) stage.decor.forEach((_, k) => { const d = r.decor[k]; out.decor[k] = DECOR_BY_ID[d] && kit.decor[d] ? d : null; });
  return out;
}
const cleanSign = t => (typeof t === 'string' ? t.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) : '');
/** The channel part of migrate(): old passive-income channels keep their name, fans and jar; stream state is repaired. */
function migrateChannel(saved, s, num) {
  const sc = saved.channel && typeof saved.channel === 'object' ? saved.channel : {};
  const ch = blankChannel(s.lastTick);
  ch.started = !!sc.started;
  ch.name = typeof sc.name === 'string' ? sc.name : '';
  ch.startedAt = typeof sc.startedAt === 'number' && isFinite(sc.startedAt) ? sc.startedAt : null;
  for (const k of ['subscribers', 'footageMs', 'earned']) ch[k] = Math.max(0, num(sc[k]));
  ch.milestone = Math.min(T.milestones.length, Math.max(0, Math.floor(num(sc.milestone))));
  ch.streams = Math.max(0, Math.floor(num(sc.streams)));
  ch.bankAt = Math.floor(num(sc.bankAt, s.lastTick));
  if (num(saved.version, 1) < 5) {
    // the old channel paid ad money into a jar (capped at 12 h of 0.3 x sqrt(fans) an hour): keep what was waiting in it
    const rate = 0.3 * Math.sqrt(ch.subscribers);
    let jar = Math.max(0, num(sc.unclaimed));
    if (typeof sc.bank === 'number' && isFinite(sc.bank)) jar = Math.max(jar, Math.min(Math.max(sc.bank, Math.max(10, rate * 12)), sc.bank + rate * Math.max(0, s.lastTick - ch.bankAt) / HOUR));
    ch.bank = ch.started ? jar : 0;
    // loyal channels: every stage their audience already qualifies for is theirs
    if (ch.started) for (const st of STREAM_STAGES) if (ch.subscribers >= st.subs) { ch.stages[st.id] = 1; ch.stage = st.id; }
  } else {
    ch.bank = ch.started ? Math.max(0, num(sc.bank)) : 0;
    if (sc.stages && typeof sc.stages === 'object') for (const id of Object.keys(sc.stages)) if (STAGE_BY_ID[id] && sc.stages[id]) ch.stages[id] = 1;
    if (STAGE_BY_ID[sc.stage] && ch.stages[sc.stage]) ch.stage = sc.stage;
  }
  // v8: the cam setup. Every unlocked stage hands over its vessels; arrangements, decor, location and sign are cleaned.
  const sk = sc.kit && typeof sc.kit === 'object' ? sc.kit : {};
  if (sk.vessels && typeof sk.vessels === 'object') for (const id of Object.keys(sk.vessels)) if (VESSEL_BY_ID[id]) ch.kit.vessels[id] = Math.min(VESSEL_MAX, Math.max(ch.kit.vessels[id] || 0, Math.floor(num(sk.vessels[id]))));
  if (sk.decor && typeof sk.decor === 'object') for (const id of Object.keys(sk.decor)) if (DECOR_BY_ID[id] && sk.decor[id]) ch.kit.decor[id] = 1;
  for (const id of Object.keys(ch.stages)) kitTopUp(ch.kit, STAGE_BY_ID[id]);
  for (const id of Object.keys(ch.kit.vessels)) if (!(ch.kit.vessels[id] > 0)) delete ch.kit.vessels[id];
  ch.rigs = {};
  for (const id of Object.keys(ch.stages)) ch.rigs[id] = cleanRig(sc.rigs && sc.rigs[id], STAGE_BY_ID[id], ch.kit);
  if (sc.locations && typeof sc.locations === 'object') for (const id of Object.keys(sc.locations)) if (LOCATION_BY_ID[id] && sc.locations[id]) ch.locations[id] = 1;
  if (LOCATION_BY_ID[sc.location] && ch.locations[sc.location]) ch.location = sc.location;
  ch.sign = cleanSign(sc.sign);
  const stage = STAGE_BY_ID[ch.stage], n = stage.n;
  ch.layout = new Array(n).fill(null);
  if (Array.isArray(sc.layout)) for (let i = 0; i < n; i++) ch.layout[i] = cleanCell(sc.layout[i]);
  const rig0 = rigOf(stage, ch.rigs[ch.stage], ch.location);
  ch.layout = ch.layout.map((c, i) => (rig0.open[i] ? c : null));
  if (sc.guestbook && typeof sc.guestbook === 'object') for (const id of Object.keys(sc.guestbook)) if (BIRD_BY_ID[id] && num(sc.guestbook[id]) > 0) ch.guestbook[id] = Math.floor(sc.guestbook[id]);
  const sl = sc.live;
  if (ch.started && sl && typeof sl === 'object' && STAGE_BY_ID[sl.stage] && Array.isArray(sl.spots)) {
    const st = STAGE_BY_ID[sl.stage], m = st.n;
    const spots = [];
    for (let i = 0; i < m; i++) {
      const x = sl.spots[i], cell = x && typeof x === 'object' ? cleanCell(x.cell) : null;
      spots.push(cell ? { cell, units: Math.max(0, num(x.units)), left: Math.max(0, num(x.left)) } : null);
    }
    const obj = (o, f) => { const out = {}; if (o && typeof o === 'object') for (const k of Object.keys(o)) if (BIRD_BY_ID[k] && num(o[k]) > 0) out[k] = f(o[k]); return out; };
    if (spots.some(Boolean)) ch.live = {
      id: String(sl.id ?? 'stream'), stage: sl.stage, startedAt: Math.floor(num(sl.startedAt, s.lastTick)), lastAt: Math.floor(num(sl.lastAt, s.lastTick)),
      nextAt: typeof sl.nextAt === 'number' && isFinite(sl.nextAt) ? Math.floor(sl.nextAt) : null, spots,
      birds: (Array.isArray(sl.birds) ? sl.birds : []).filter(b => b && BIRD_BY_ID[b.speciesId] && Number.isInteger(b.spot) && b.spot >= 0 && b.spot < m && typeof b.until === 'number')
        .map((b, k) => ({ id: Math.floor(num(b.id, k + 1)), speciesId: b.speciesId, spot: b.spot, at: Math.floor(num(b.at, s.lastTick)), landedAt: Math.floor(num(b.landedAt, num(b.at, s.lastTick))),
          until: Math.floor(b.until), hopAt: typeof b.hopAt === 'number' && isFinite(b.hopAt) && b.hopAt < b.until ? Math.floor(b.hopAt) : null, poseSeed: num(b.poseSeed) >>> 0 })),
      cool: obj(sl.cool, v => Math.floor(v)), guests: obj(sl.guests, v => Math.floor(v)),
      guestCount: Math.max(0, Math.floor(num(sl.guestCount))), missed: Math.max(0, Math.floor(num(sl.missed))),
      peak: Math.max(0, Math.floor(num(sl.peak))), subs: Math.max(0, num(sl.subs)), coins: Math.max(0, num(sl.coins)),
      clips: (Array.isArray(sl.clips) ? sl.clips : []).filter(c => c && typeof c === 'object' && typeof c.kind === 'string' && BIRD_BY_ID[c.speciesId] && typeof c.score === 'number').slice(0, 5).map(c => ({ ...c })),
      appeal: Math.max(0.1, num(sl.appeal, 1)), units: Math.max(0, num(sl.units)), crowd: !!sl.crowd, flockClips: num(sl.flockClips) ? 1 : 0,
      seq: Math.max(Math.floor(num(sl.seq)), Array.isArray(sl.birds) ? sl.birds.length : 0), cost: Math.max(0, num(sl.cost)),
      quietFrom: typeof sl.quietFrom === 'number' && isFinite(sl.quietFrom) ? Math.floor(sl.quietFrom) : null,
      fed: Math.max(0, num(sl.fed)), snack: Math.max(0, num(sl.snack)), ads: Math.max(0, num(sl.ads)),
      scrapsAt: typeof sl.scrapsAt === 'number' && isFinite(sl.scrapsAt) ? Math.floor(sl.scrapsAt) : null,
      log: (Array.isArray(sl.log) ? sl.log : []).filter(e => e && typeof e === 'object' && typeof e.t === 'number' && typeof e.k === 'string' && BIRD_BY_ID[e.sp]).slice(-T.stream.logMax).map(e => ({ ...e })),
    };
    // v7 -> v8: a stream on air keeps its stage's starting vessels in the back garden (no critter on the way)
    if (ch.live) {
      const L = ch.live, lr = cleanRig({ vessels: sl.vessels, roofs: sl.roofs, decor: sl.decor }, st, { vessels: Object.fromEntries(STREAM_VESSELS.map(v => [v.id, VESSEL_MAX])), decor: Object.fromEntries(STREAM_DECOR.map(d => [d.id, 1])) });
      L.vessels = lr.vessels; L.roofs = lr.roofs; L.decor = lr.decor;
      L.loc = LOCATION_BY_ID[sl.loc] ? sl.loc : 'backyard';
      L.sign = cleanSign(sl.sign);
      L.critters = Math.max(0, Math.floor(num(sl.critters)));
      L.critN = Math.max(0, Math.floor(num(sl.critN)));
      L.critAt = typeof sl.critAt === 'number' && isFinite(sl.critAt) ? Math.floor(sl.critAt) : null;
      L.region = REGION_BY_ID[sl.region] ? sl.region : null;   // 1.29.0: started at a trip porch (its birds, its buzz; ends with the trip)
      L.pausedAt = typeof sl.pausedAt === 'number' && isFinite(sl.pausedAt) ? Math.floor(sl.pausedAt) : null;   // 1.29.0: on hold for an expedition
      const cr = sl.crit;
      L.crit = cr && typeof cr === 'object' && CRITTER_BY_ID[cr.kind] && Number.isInteger(cr.spot) && cr.spot >= 0 && cr.spot < m && typeof cr.until === 'number' && isFinite(cr.until)
        ? { kind: cr.kind, spot: cr.spot, at: Math.floor(num(cr.at, cr.until)), until: Math.floor(cr.until) } : null;
      // spots whose vessel is gone hold nothing
      const lrig = liveRig(L);
      L.spots = L.spots.map((x, i) => (lrig.open[i] ? x : null));
      L.birds = L.birds.filter(b => L.spots[b.spot]);
      if (!L.spots.some(Boolean)) ch.live = null;
    }
    if (ch.live && !ch.live.birds.length && ch.live.quietFrom === null) ch.live.quietFrom = ch.live.lastAt;
    if (ch.live && ch.live.birds.length) ch.live.quietFrom = null;
    // v6 -> v7: a stream already down to its scraps starts wrapping up now (the snack fund starts from here)
    if (ch.live && ch.live.scrapsAt === null) {
      const L = ch.live;
      if (L.spots.some(x => x && x.left <= 0) && eatenDishes(s, liveRig(L), liveCells(L), L.lastAt) <= scrapsAt(L.spots.filter(Boolean).length)) L.scrapsAt = Math.max(L.lastAt, s.lastTick) + T.stream.scrapsMs;
    }
  }
  const sr = sc.recap;
  ch.recap = ch.started && sr && typeof sr === 'object' && !Array.isArray(sr) && STAGE_BY_ID[sr.stage] ? JSON.parse(JSON.stringify(sr)) : null;
  if (ch.recap) ch.recap.seen = !!ch.recap.seen;
  ch.unclaimed = ch.bank;
  return ch;
}
function blankEntry() {
  return { seenHome: false, seenAway: false, visits: 0, awayVisits: 0, firstSeenAt: null, firstSeenAwayAt: null, lastSeenAt: null, keepsakeAt: null, photos: [], photoCount: 0, bestQuality: 0, looks: { m: false, f: false } };
}
/**
 * Which plumage a visiting bird wears: 'f' for a female of a species whose female looks different (bird.female);
 * with a time `t`, a seasonal look in its months ('w' winter, 'e' eclipse; see SEASON_LOOKS); else '' (the male, or
 * the species' only look). Derived from the bird's poseSeed (and the month), so it needs no extra save field and never
 * touches the game's random stream. Pass the visit's arrival time, so a bird never changes plumage mid-visit.
 */
export function lookOf(speciesId, poseSeed, t) {
  const bird = BIRD_BY_ID[speciesId];
  const female = !!bird?.female && hashInt(poseSeed >>> 0, 0x5EED) / 4294967296 < T.femaleShare;
  const sl = t === undefined || t === null ? null : SEASON_LOOKS[speciesId];
  const inSeason = !!sl && hashInt(poseSeed >>> 0, 0x5EA5) / 4294967296 < sl.months[monthOf(t)];
  if (female) return inSeason && sl.fVariant ? sl.fVariant : 'f';
  if (inSeason && (sl.who === 'all' || sl.who === 'm')) return sl.variant;
  // a colour form (v13, the screech-owl's red form): a fixed share of the species, whatever the sex or month
  if (bird?.forms && hashInt(poseSeed >>> 0, 0xF0F0) / 4294967296 < bird.forms.share) return bird.forms.variant;
  return '';
}
/** Is this look one of the female's (her own, or her seasonal one such as the goldfinch's 'wf')? */
export function femaleLook(look) { return look === 'f' || (!!look && Object.values(SEASON_LOOKS).some((sl) => sl.fVariant === look)); }
/** The journal's name for a look: a female's seasonal look is filed as the female. */
function journalLook(look) { return femaleLook(look) ? 'f' : look; }
/** The look a visitor (or a photo) wears: lookOf at the moment it arrived. */
export function visitorLook(v) { return v ? v.form || lookOf(v.speciesId, v.poseSeed, v.arrivedAt) : ''; }   // v15: a wanderer's own form (the grey junco)
/**
 * The rare look a visit would roll from its poseSeed: 'leucistic' | 'pied' | 'yellow' | 'blue', or '' (almost always).
 * The engine stores the result on the visitor as `morph` (it is only rolled once the opening is over).
 */
export function rareOf(speciesId, poseSeed) {
  const bird = BIRD_BY_ID[speciesId];
  if (!bird) return '';
  return hashInt(poseSeed >>> 0, 0xA1B105) / 4294967296 < T.rare.chance[bird.rarity - 1] ? rareLookOf(speciesId) : '';
}
/** The one rare look a species can turn up in. */
export function rareLookOf(speciesId) { return RARE_LOOKS[speciesId] || RARE_LOOK_DEFAULT; }

// ───────────────────────────── the calendar (v12) ─────────────────────────────
/** Calendar month 0..11 of a timestamp, in UTC (deterministic everywhere; a few hours at midnight on the 1st never matter). */
export function monthOf(t) { return new Date(t).getUTCMonth(); }
/** The first instant of the next calendar month after t (UTC). */
function nextMonthAt(t) { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
/** The season id at a region: 'winter' | 'spring' | 'summer' | 'fall', or 'dry' | 'green' in the tropics. */
export function seasonOf(regionId, t) {
  return SEASON_BY_MONTH[REGION_CLIMATE[regionId] || 'north'][monthOf(t)];
}
/** A region's season for screens: {id, name, climate, month, next: {id, name, at}} (when the season next turns). */
export function seasonInfo(regionId, t) {
  const climate = REGION_CLIMATE[regionId] || 'north', id = seasonOf(regionId, t);
  let at = t;
  for (let i = 0; i < 12; i++) { at = nextMonthAt(at); if (seasonOf(regionId, at) !== id) break; }
  const nid = seasonOf(regionId, at);
  return { id, name: SEASON_NAMES[id], climate, month: monthOf(t), next: { id: nid, name: SEASON_NAMES[nid], at } };
}
/** 0..1: how much of a species is around this month (1 for every bird that is not a migrant). */
export function presenceOf(speciesId, t) {
  const m = MIGRANT_MONTHS[speciesId];
  return m ? m[monthOf(t)] : 1;
}
/** The multiplier on a species' rate at t: its presence, never below the straggler share. */
function seasonMult(bird, t) {
  const m = MIGRANT_MONTHS[bird.id];
  return m ? Math.max(T.season.straggler, m[monthOf(t)]) : 1;
}
/** seasonMult for screens (by species id): what the season does to a bird's rate and its trip odds at t. */
export function seasonMultOf(speciesId, t) { return BIRD_BY_ID[speciesId] ? seasonMult(BIRD_BY_ID[speciesId], t) : 1; }
/**
 * A migrant's calendar for screens, or null for a bird that is here all year:
 * {here: 0..1 now, away: true when out of its months, months: [12 weights], from, to (first and last month it is
 * fully here, 0..11), back: when it is next fully here (ms; null while here), leaves: when it next starts to leave
 * (ms; null while away)}.
 */
export function migrantInfo(speciesId, t) {
  const m = MIGRANT_MONTHS[speciesId];
  if (!m) return null;
  const now = m[monthOf(t)];
  const full = m.map(x => x >= 1);
  let from = full.findIndex((x, i) => x && !full[(i + 11) % 12]), to = full.findIndex((x, i) => x && !full[(i + 1) % 12]);
  let back = null, leaves = null, at = t;
  for (let i = 0; i < 12; i++) {
    at = nextMonthAt(at);
    if (back === null && now < 1 && m[monthOf(at)] >= 1) back = at;
    if (leaves === null && now >= 1 && m[monthOf(at)] < 1) leaves = at;
  }
  return { here: now, away: now === 0, months: m.slice(), from, to, back, leaves };
}
function entry(state, speciesId) { return (state.journal[speciesId] ||= blankEntry()); }

// ───────────────────────────── small helpers (exported) ─────────────────────────────
/** 'dawn' | 'day' | 'dusk' | 'night' for a timestamp, in the device's local time. */
export function timeOfDay(now) {
  const h = new Date(now).getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}
/** 'dawn' | 'day' | 'dusk' | 'night' for a local hour 0..23 (the same bands as timeOfDay). */
function bandOfHour(h) {
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}
const BAND_STARTS = [5, 8, 17, 20];
const okTz = o => typeof o === 'number' && isFinite(o) && Math.abs(o) <= 16 * 60;
/**
 * The porch's time of day by the rules (v13): 'dawn' | 'day' | 'dusk' | 'night' at t, in the phone's local time as the
 * shell last reported it (state.tzOffset), or null while that is unknown (then there are no night rules at all: day
 * birds keep their daytime rates and night birds never come). Screens keep using timeOfDay() for pictures.
 */
export function porchTime(state, t = state.lastTick) {
  if (!okTz(state.tzOffset)) return null;
  return bandOfHour(new Date(t - state.tzOffset * MIN).getUTCHours());
}
/** The next instant after t when the porch's time of day changes (5, 8, 17 or 20 o'clock local), or null. */
function nextBandAt(state, t) {
  if (!okTz(state.tzOffset)) return null;
  const off = state.tzOffset * MIN, local = t - off, day0 = Math.floor(local / DAY) * DAY;
  for (const k of [0, 1]) for (const h of BAND_STARTS) { const at = day0 + k * DAY + h * HOUR; if (at > local) return at + off; }
  return null;
}
/** Night bird: rate share by the porch's time of day (day: 0; see TUNING.night.roost for the owl box). */
const NIGHT_SHARE = { night: 1, dusk: T.night.twilight, dawn: T.night.twilight, day: 0 };
/**
 * Night birds' own arrival rates (v13). Needs no seed. At night and in twilight every enabled night bird on the home list
 * comes at visitsPerHour[rarity] x night.draw x (1 + likeBonus x liked items) (x its usual invitation, reserve, new-porch and
 * season factors); by day only an owl that likes a placed Owl Box comes, to roost in it ('roost').
 */
function nightPool(state, t) {
  const tod = porchTime(state, t), rows = [];
  if (!tod || !state.homeRegion) return { rows, total: 0 };
  const box = state.porch.spots.indexOf('owl_box');
  const fame = porchFame(state, t);
  let total = 0;
  for (const id of porchList(state)) {
    const bird = BIRD_BY_ID[id];
    if (!bird.night || !canCome(state, id)) continue;
    const liked = likedPlaced(bird, state.porch.spots, state.upgrades);
    let m = NIGHT_SHARE[tod] * (1 + T.likeBonus * liked), why = 'night';
    if (tod === 'day') { if (box >= 0 && bird.likes.includes('owl_box')) { m = T.night.roost; why = 'roost'; } }
    if (!m) continue;
    const eager = isInvited(state, bird) ? T.invite.eager : 1;
    const rate = T.visitsPerHour[bird.rarity - 1] * T.night.draw * m * eager * (1 + T.reserve.bonus * (state.reserves[bird.region] || 0))
      * (bird.rarity >= T.newPorchRarity ? fame : 1) * seasonMult(bird, t);
    rows.push({ bird, why, regular: false, liked, raw: rate, base: rate, rate });
    total += rate;
  }
  return { rows, total };
}
/** (Re)draw the next night-bird arrival from the current rates (memoryless, so a redraw is exact). */
function scheduleNight(state, t) {
  const pool = nightPool(state, t);
  state.nextNightAt = pool.total > 0 ? t + Math.max(T.minGapMs, Math.round(-Math.log(1 - rnd(state)) / pool.total * HOUR)) : null;
}
/**
 * A night bird's visits in an average day (v13), for keepsake odds and journal hints: its night rate over the 9 night
 * hours and the twilight share over the 6 dusk and dawn hours (each visit counted with its stay and revisit pause), plus
 * the day roosts when an Owl Box it likes is out. Independent of the hour it is asked at. `spots`: what if these were out.
 */
export function nightVisitsPerDay(state, bird, spots = state.porch.spots) {
  if (!state.homeList.includes(bird.id) || !isEnabled(state, bird.id)) return 0;
  const liked = likedPlaced(bird, spots, state.upgrades);
  const base = T.visitsPerHour[bird.rarity - 1] * T.night.draw * (1 + T.reserve.bonus * (state.reserves[bird.region] || 0)) * seasonMult(bird, state.lastTick);
  const stay = (T.night.stayMs[0] + T.night.stayMs[1]) / 2, pause = T.revisitMs[bird.rarity - 1];
  const lands = (r, st) => (r > 0 ? HOUR / (HOUR / r + st + pause) : 0);
  const night = base * (1 + T.likeBonus * liked);
  let n = 9 * lands(night, stay) + 6 * lands(night * T.night.twilight, stay);
  if (spots.includes('owl_box') && bird.likes.includes('owl_box')) n += 9 * lands(base * T.night.roost, (T.night.roostStayMs[0] + T.night.roostStayMs[1]) / 2);
  return n;
}
/** A free night perch (0..night.perches-1), or -1. */
function freeNightPerch(state) {
  const used = new Set(state.visitors.filter(v => v.spot === 'night').map(v => v.perch));
  for (let i = 0; i < T.night.perches; i++) if (!used.has(i)) return i;
  return -1;
}
function arriveNight(state, t, events) {
  state.nextNightAt = null;
  for (const id of Object.keys(state.cooldowns)) if (state.cooldowns[id] <= t) delete state.cooldowns[id];
  const pool = nightPool(state, t);
  if (pool.rows.length) {
    const row = pickWeighted(state, pool.rows, r => r.rate), bird = row.bird;
    if (!isPresent(state, bird.id) && !isCooling(state, bird.id, t)) {
      let place = null;
      if (row.why === 'roost') {
        const i = state.porch.spots.indexOf('owl_box'), k = i >= 0 ? freeSeat(state, i) : -1;
        if (k >= 0) place = { spot: i, perch: k, liked: true };
      } else {
        const k = freeNightPerch(state);
        if (k >= 0) place = { spot: 'night', perch: k, liked: row.liked > 0 };
      }
      if (place) land(state, bird, row.why, place, null, t, events);
    }
  }
  scheduleNight(state, t);
}
/**
 * The shell reports the phone's time-zone offset (minutes, as Date#getTimezoneOffset gives it) before it advances the
 * clock, and again whenever it changes (travel, daylight saving). The arrival draws are redone from the new rates.
 * Not an action: it never advances the clock. Returns true when it changed anything.
 */
export function setTimeZone(state, offset) {
  const o = okTz(offset) ? Math.round(offset) : null;
  if (state.tzOffset === o) return false;
  state.tzOffset = o;
  if (state.homeRegion) scheduleArrival(state, state.lastTick);
  return true;
}
/** The phone's calendar day at t (whole days since 1970 in the phone's time zone as last reported; UTC while unknown). */
export function localDay(state, t) { return Math.floor((t - (okTz(state.tzOffset) ? state.tzOffset * MIN : 0)) / DAY); }
/**
 * The daily visit (v16) for the screens: {day: the day of the week that paid today (1..7) or would pay on a check-in now,
 * paid: today has paid, rewards: the week's rewards, next: {day, reward} tomorrow's if you come back, restarted: a check-in
 * now starts the week over after a day was skipped, opensAt: when today's can first be had (the opening settling in), null once it can}.
 */
export function dailyInfo(state, now = state.lastTick) {
  const week = T.daily.rewards.length, d = state.daily, today = localDay(state, now);
  const paid = d.lastDay !== null && d.lastDay >= today;
  const day = paid ? d.day : d.lastDay === today - 1 ? (d.day % week) + 1 : 1;
  const nextDay = (day % week) + 1;
  return { day, paid, rewards: T.daily.rewards.map(r => ({ coins: 0, trinkets: 0, feathers: 0, ...r })), next: { day: nextDay, reward: { coins: 0, trinkets: 0, feathers: 0, ...T.daily.rewards[nextDay - 1] } },
    restarted: !paid && d.lastDay !== null && d.lastDay < today - 1,
    opensAt: state.homeRegion && now < state.openingUntil ? state.openingUntil : null };
}
/** True when the state holds at least `price` ({coins?, trinkets?, feathers?}). */
export function canAfford(state, price) {
  if (!price) return true;
  return (state.coins >= (price.coins || 0)) && (state.trinkets >= (price.trinkets || 0)) && (state.feathers >= (price.feathers || 0));
}
function pay(state, price) {
  state.coins -= price.coins || 0; state.trinkets -= price.trinkets || 0; state.feathers -= price.feathers || 0;
}
function gain(state, reward) {
  if (!reward) return;
  for (const c of ['coins', 'trinkets', 'feathers']) if (reward[c]) { state[c] += reward[c]; state.stats[c + 'Earned'] += reward[c]; }
}
export function isOwned(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return false;
  if (it.category === 'seed') return !!it.free || (state.pantry[itemId] || 0) > 0;
  return !!state.owned[itemId];
}
/** Where an item is placed: 'feeder', a porch spot index, or null. */
export function placedAt(state, itemId) {
  if (state.porch.feeder.itemId === itemId) return 'feeder';
  const i = state.porch.spots.indexOf(itemId);
  return i >= 0 ? i : null;
}
/** Seed units in the feeder at time `now` (defaults to the last tick). */
export function seedAmount(state, now = state.lastTick) {
  const f = state.porch.feeder;
  if (!f.seedId || f.base <= 0) return 0;
  return Math.max(0, f.base - T.spoilPerHour * Math.max(0, now - f.baseAt) / HOUR);
}
function seedEmptyAt(state) {
  const f = state.porch.feeder;
  if (!f.seedId || f.base <= 0) return null;
  return f.baseAt + Math.ceil(f.base / T.spoilPerHour * HOUR);
}
function setSeed(state, amount, t) {
  const f = state.porch.feeder;
  f.base = Math.max(0, amount); f.baseAt = t; f.amount = f.base;
}
const placedItems = state => state.porch.spots.filter(Boolean);
const isEnabled = (state, id) => !state.hidden[id];
const tierOf = (state, itemId) => (state.upgrades && state.upgrades[itemId]) || 0;
/** Stay multiplier of the item a bird sits on (furniture comfort, raised by upgrades). */
function itemComfort(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return 1;
  return (it.comfort || 1) + (it.category === 'furniture' ? T.upgrade.comfort * tierOf(state, itemId) : 0);
}
/** Extra trinket chance from the item a bird sat on (toy play, raised by upgrades). */
function itemPlay(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return 0;
  return (it.play || 0) + (it.category === 'toy' ? T.upgrade.play * tierOf(state, itemId) : 0);
}

/** Liked items placed, each counted 1 + upgrade.attract x its upgrade tier. */
function likedPlaced(bird, spots, upgrades = {}) {
  let n = 0;
  for (const id of bird.likes) if (spots.includes(id)) n += 1 + T.upgrade.attract * (upgrades[id] || 0);
  return n;
}
const isPresent = (state, id) => state.visitors.some(v => v.speciesId === id);
const seatsOf = itemId => (ITEM_BY_ID[itemId] && ITEM_BY_ID[itemId].seats) || 1;
// ── v14: where the porch is ──
/** The stay under way (a trip that moved the porch to another place), or null. */
const stayOf = state => (state.trip && state.trip.kind === 'stay' && state.homeStash ? state.trip : null);
/** True on a v14 expedition (a wilderness trip: no feeder, none of your things). */
export const onExpedition = state => !!(state.expedition && state.expedition.away && state.homeStash);
/** True while the player is away from home on a stay or a v14 expedition: home pauses. */
export const awayFromHome = state => !!state.homeStash;
/** The region whose birds, seasons and holidays the porch has right now: the stay's place, else home. */
export function porchRegionOf(state) { const st = stayOf(state); return st ? st.regionId : state.homeRegion; }
/** The porch view to draw right now: the stay's view, else the home view (null with no home). */
export function porchViewOf(state) { const st = stayOf(state); return st ? st.viewId || st.regionId : homeViewOf(state); }
/** Species that can come to the porch right now: every bird of the stay's place, else the home list (none on an expedition). */
function porchList(state) {
  const st = stayOf(state);
  if (st) return BIRD_IDS_IN[st.regionId];
  return state.homeStash ? [] : state.homeList;
}
/** On a stay every bird of the place may come (the show/hide list is for home). */
const canCome = (state, id) => (stayOf(state) ? true : isEnabled(state, id));
/** A trip bird on the home list that has not visited the porch yet: a standing invitation. */
const isInvited = (state, bird) => !stayOf(state) && bird.region !== state.homeRegion && !state.journal[bird.id]?.seenHome;
const isCooling = (state, id, t) => (state.cooldowns[id] || 0) > t;
/**
 * The arrival model. Every enabled home-list species gets its OWN arrivals-per-hour:
 *   visitsPerHour[rarity] x draw-in x reserve bonus x feeder.draw
 * where draw-in is  (1 + likeBonus x liked items)            when it eats the loaded seed        ('food')
 *                   scatter x (1 + likeBonus x liked items)  when it eats mixed seed only        ('scatter')
 *                   decorDraw x liked items                  when only its favourite things are out ('decor')
 * Regulars (rarity 1-2) share a ceiling (crowdCap) and are the only ones sped up by a flurry.
 * Present and cooling-down species stay in the pool on purpose: the total never depends on who is missing.
 */
function poolRates(state, t, over) {
  const f = state.porch.feeder;
  const feeder = ITEM_BY_ID[(over && over.feederId) || f.itemId];
  const seedId = over && over.seedId !== undefined ? over.seedId : (seedAmount(state, t) > 0 ? f.seedId : null);
  const spots = (over && over.spots) || state.porch.spots;
  const rows = [];
  if (!seedId) return { rows, total: 0, regular: 0, rare: 0 };
  let regSum = 0;
  const fame = porchFame(state, t);
  const roost = porchTime(state, t) === 'night' ? T.night.dayShare : 1;   // v13: day birds roost after dark
  const stay = stayOf(state), here = porchRegionOf(state);
  for (const id of porchList(state)) {
    if (!canCome(state, id)) continue;
    const bird = BIRD_BY_ID[id];
    if (bird.night) continue;                                    // night birds have their own draw (nightPool)
    const liked = likedPlaced(bird, spots, state.upgrades);
    let m = 0, why = null;
    if (bird.diet.includes(seedId)) { m = 1 + T.likeBonus * liked; why = 'food'; }
    else if (bird.diet.includes('mixed_seed')) { m = T.scatter * (1 + T.likeBonus * liked); why = 'scatter'; }
    else if (liked) { m = T.decorDraw * liked; why = 'decor'; }
    if (bird.region === here && m < T.localDraw) { m = T.localDraw; why = 'local'; }   // a local looks in now and then
    if (!m) continue;
    const regular = bird.rarity <= T.regularMaxRarity;
    const eager = isInvited(state, bird) ? T.invite.eager : 1;   // a standing invitation: keen to see the place
    const guided = stay && stay.guide && bird.rarity >= 3 ? T.stay.rareBoost : 1;   // v14: a local guide finds the rarer birds
    const raw = T.visitsPerHour[bird.rarity - 1] * m * eager * guided * (1 + T.reserve.bonus * (state.reserves[bird.region] || 0)) * (bird.rarity >= T.newPorchRarity ? fame : 1)
      * seasonMult(bird, t) * roost;                             // migrants: mostly away outside their months (v12)
    if (regular) regSum += raw;
    rows.push({ bird, why, regular, liked, raw, base: 0, rate: 0 });
  }
  const crowd = 1 / Math.cbrt(1 + Math.pow(regSum / T.crowdCap, 3));
  const flurry = !over && t < f.flurryUntil ? T.flurryMult : 1;
  let regular = 0, rare = 0;
  for (const r of rows) {
    r.base = r.raw * (r.regular ? crowd : 1) * feeder.draw;      // steady arrivals/h for this species
    r.rate = r.base * (r.regular ? flurry : 1);                  // right now
    if (r.regular) regular += r.base; else rare += r.base;
  }
  return { rows, total: regular * flurry + rare, regular, rare };
}
/** 0..1: how well known a new porch is to the rarest birds (see TUNING.newPorchDays). */
export function porchFame(state, t = state.lastTick) {
  if (!state.openingUntil || stayOf(state)) return 1;          // v14: on a stay the birds there come as they would anywhere
  const age = t - (state.openingUntil - T.openingMs);
  return Math.min(1, T.newPorchShare + (1 - T.newPorchShare) * Math.max(0, age) / (T.newPorchDays * DAY));
}
/**
 * The scripted opening, regulars (rarity 1-2) only: 'warm' for the first few visits (quick, short stays),
 * then 'settle' until state.openingUntil (a free regular every minute or two, stays of a few minutes).
 * null once the opening is over, or when no regular eats what is out.
 */
function openingPhase(state, pool, t) {
  if (!(pool.regular > 0) || state.homeStash) return null;     // v14: never on a trip (it has its own first new bird)
  if (state.stats.visits < T.warmupVisits) return 'warm';
  if (t < (state.openingUntil || 0)) return 'settle';
  return null;
}
const inWarmup = (state, pool, t) => openingPhase(state, pool, t) !== null;
/**
 * Visits per hour a species really manages at own rate `rate`: between visits it waits 1/rate, then sits
 * for its stay, then keeps away for its revisit pause. This is what a player would count with a stopwatch.
 */
function landsPerHour(bird, rate) {
  if (!(rate > 0)) return 0;
  const stay = (T.stayMs[0] + T.stayMs[1]) / 2 * (1 - T.shyStay * bird.shy);
  return HOUR / (HOUR / rate + stay + T.revisitMs[bird.rarity - 1]);
}
/** ms until the next arrival attempt, or null when nobody at all could come. */
function sampleGap(state, t) {
  const pool = poolRates(state, t);
  if (!(pool.total > 0)) return null;
  const phase = openingPhase(state, pool, t);
  if (phase === 'warm') return Math.round(between(state, T.warmupGapMs));
  if (phase === 'settle') return Math.round(between(state, T.settleGapMs));
  let budget = -Math.log(1 - rnd(state));                       // exponential "hazard" to spend
  const fast = pool.total / HOUR, slow = (pool.regular + pool.rare) / HOUR;
  let gap = budget / fast;
  const flurryLeft = state.porch.feeder.flurryUntil - t;
  if (flurryLeft > 0 && gap > flurryLeft) gap = flurryLeft + (budget - flurryLeft * fast) / slow;   // the flurry ends before the bird comes
  return Math.max(T.minGapMs, Math.round(gap));
}
/**
 * (Re)draw the next arrival. Called whenever the porch changes (seed, feeder, items, show/hide, a new bird):
 * arrivals are memoryless, so a fresh draw from the new rates is exact. During the scripted opening an
 * arrival that is already booked is kept, so fiddling with the porch can never delay the first birds.
 */
function scheduleArrival(state, t) {
  if (state.homeRegion) scheduleNight(state, t); else state.nextNightAt = null;   // v13: the owls' own draw, seed or no seed
  if (!state.homeRegion || seedAmount(state, t) <= 0) { state.nextArrivalAt = null; return; }
  if (state.nextArrivalAt !== null && inWarmup(state, poolRates(state, t), t)) return;
  const gap = sampleGap(state, t);
  state.nextArrivalAt = gap === null ? null : t + gap;
}

// ───────────────────────────── channel internals ─────────────────────────────
// The channel earns while a stream is LIVE: viewers tip for every guest on the stage and ad money ticks along
// while the seed lasts. Everything lands in the jar (channel.bank) when the stream ends; claimChannel empties it.
function streamMult(state) {
  let m = 1;
  for (const it of ITEMS) if (it.category === 'camera' && it.stream && state.owned[it.id]) m += it.stream;
  return m;
}
/** Ad money per hour right now: only while a stream is live (0 otherwise). */
export function channelIncomeRate(state) {
  const L = state.channel.live;
  if (!state.channel.started || !L || L.pausedAt != null) return 0;
  return T.stream.adPerRootSub * Math.sqrt(Math.max(0, state.channel.subscribers)) * L.appeal * (STAGE_BY_ID[L.stage]?.viewers || 1)
    * (LOCATION_BY_ID[L.loc]?.viewers || 1) * rookieMult(state) * streamBuzz(L);
}
function channelUnclaimed(state) { return state.channel.started ? state.channel.bank : 0; }
function addSubs(state, n, t, events) {
  const c = state.channel;
  if (!c.started || n <= 0) return;
  if (c.live) streamSettle(state, t);            // ad money so far is paid at the old audience size
  c.subscribers += n;
  if (c.live) c.live.subs += n;
  while (c.milestone < T.milestones.length && c.subscribers >= T.milestones[c.milestone].subs) {
    const m = T.milestones[c.milestone++];
    const reward = { coins: m.coins || 0, trinkets: m.trinkets || 0, feathers: m.feathers || 0 };
    gain(state, reward);
    events.push({ type: 'milestone', at: t, subscribers: m.subs, reward });
  }
}

// ───────────────────────────── the feeder livestream (stage, guests, clips) ─────────────────────────────
const cellKey = c => (c ? (c.treatId ? 't:' + c.treatId : c.seedId) : null);
const cellEats = c => (c ? (c.treatId ? TREAT_BY_ID[c.treatId].eats : [c.seedId]) : []);
const cellShow = c => (c.treatId ? TREAT_BY_ID[c.treatId].show : ITEM_BY_ID[c.seedId].show);
/** Units a layout cell puts on the stage. */
function cellUnits(stage, c) { return !c ? 0 : c.treatId ? TREAT_BY_ID[c.treatId].units : stage.scoop * c.scoops; }
/** Spots next to spot i: nooks side by side in one vessel, the end nooks of neighbouring vessels on a layer, and a back nook with the front nook below it. */
function neighbours(stage, i) { return (stage.nbr || stageNbr(stage))[i] || []; }
const NBR_CACHE = Object.create(null);
/** The x of every spot in the 400-wide cam scene (big vessels lay their nooks out side by side). */
export function spotX(stage, i) {
  const sl = stage.slots[stage.spotSlot[i]], j = stage.spotNook[i];
  const step = sl.nooks >= 4 ? 30 : 38;
  return sl.x + (j - (sl.nooks - 1) / 2) * step;
}
function stageNbr(stage) {
  if (NBR_CACHE[stage.id]) return NBR_CACHE[stage.id];
  const n = stage.n, out = Array.from({ length: n }, () => new Set());
  const link = (a, b) => { if (a !== b && a >= 0 && b >= 0) { out[a].add(b); out[b].add(a); } };
  stage.slotSpots.forEach(sp => { for (let j = 1; j < sp.length; j++) link(sp[j - 1], sp[j]); });
  for (const layer of ['back', 'front']) {
    const ks = stage.slots.map((sl, k) => k).filter(k => stage.slots[k].layer === layer).sort((a, b) => stage.slots[a].x - stage.slots[b].x);
    for (let j = 1; j < ks.length; j++) { const a = stage.slotSpots[ks[j - 1]], b = stage.slotSpots[ks[j]]; link(a[a.length - 1], b[0]); }
  }
  const front = [], back = [];
  for (let i = 0; i < n; i++) (stage.slots[stage.spotSlot[i]].layer === 'front' ? front : back).push(i);
  for (const b of back) {
    let best = -1, d = Infinity;
    for (const f of front) { const x = Math.abs(spotX(stage, f) - spotX(stage, b)); if (x < d) { d = x; best = f; } }
    if (best >= 0 && d <= 80) link(b, best);
  }
  return (NBR_CACHE[stage.id] = out.map(x => [...x].sort((a, b) => a - b)));
}
/** How a species feeds on the stream: 'ground' | 'perch' | 'cling' (decides which vessels and layer suit it). */
export const streamStyle = speciesId => STREAM_STYLE_OF[speciesId] || 'perch';
const RIG_CACHE = new Map();
/**
 * A stage as it is arranged: its vessels (one per slot, null = empty slot), roof birds and the location.
 * {...stage, vessels, roofs, loc (location object), open[spot] (the nook has a vessel), fit[spot] {ground, perch, cling} | null,
 *  roofOf[spot], charm (viewer appeal from the vessels, capped), nbr}. Cached: treat as read-only.
 */
function rigOf(stage, r, locId) {
  const vessels = stage.slots.map((_, k) => (r && Array.isArray(r.vessels) && VESSEL_BY_ID[r.vessels[k]] ? r.vessels[k] : null));
  const roofs = stage.slots.map((_, k) => (r && Array.isArray(r.roofs) && BIRD_BY_ID[r.roofs[k]] && VESSEL_BY_ID[vessels[k]]?.roof ? r.roofs[k] : null));
  const loc = LOCATION_BY_ID[locId] || LOCATION_BY_ID.backyard;
  const key = `${stage.id}|${vessels.join(',')}|${roofs.join(',')}|${loc.id}`;
  let rig = RIG_CACHE.get(key);
  if (rig) return rig;
  const open = [], fit = [], roofOf = [];
  let charm = 0;
  for (const v of vessels) if (v) charm += VESSEL_BY_ID[v].charm || 0;
  for (let i = 0; i < stage.n; i++) {
    const k = stage.spotSlot[i], v = VESSEL_BY_ID[vessels[k]], lay = STREAM_LAYERS[stage.slots[k].layer];
    open.push(!!v);
    fit.push(v ? { ground: v.suits.ground * lay.ground, perch: v.suits.perch * lay.perch, cling: v.suits.cling * lay.cling } : null);
    roofOf.push(v && v.roof ? roofs[k] : null);
  }
  rig = { ...stage, vessels, roofs, loc, open, fit, roofOf, charm: Math.min(T.stream.charmMax, Math.round(charm * 1000) / 1000), nbr: stageNbr(stage), rigKey: key };
  if (RIG_CACHE.size > 400) RIG_CACHE.clear();
  RIG_CACHE.set(key, rig);
  return rig;
}
/** The arrangement on air. */
const liveRig = L => rigOf(STAGE_BY_ID[L.stage], { vessels: L.vessels, roofs: L.roofs }, L.loc);
/** The draft arrangement for a stage (default: the selected one). */
function draftRig(state, stageId) {
  const c = state.channel, st = STAGE_BY_ID[stageId] || STAGE_BY_ID[c.stage] || STAGE_BY_ID.tray;
  return rigOf(st, (c.rigs && c.rigs[st.id]) || blankRig(st), c.location);
}
/** How well spot i suits a bird (vessel x layer for its feeding style); 1 without a rig. */
const fitOf = (rig, i, bird) => (rig.fit ? (rig.fit[i] ? rig.fit[i][streamStyle(bird.id)] : 0) : 1);
/** The early-channel help on tips, the snack fund and ads. */
const rookieMult = state => 1 + T.stream.rookie * Math.max(0, 1 - state.channel.subscribers / T.stream.rookieFans);
/** A clean layout cell, or null for anything that is not one. */
function cleanCell(c) {
  if (!c || typeof c !== 'object') return null;
  if (typeof c.treatId === 'string' && TREAT_BY_ID[c.treatId]) return { treatId: c.treatId };
  if (typeof c.seedId === 'string' && ITEM_BY_ID[c.seedId]?.category === 'seed') {
    const scoops = Math.floor(Number(c.scoops) || 1);
    return { seedId: c.seedId, scoops: Math.max(1, Math.min(T.stream.maxScoops, scoops)) };
  }
  return null;
}
/**
 * Everything the stage arrangement decides: per species its own arrivals/h (food weight under a square root,
 * favourite food, clustering, treats), plus the viewer appeal and the rare-bird boost.
 * cells: one entry per stage spot, null or a layout cell (live spots that are eaten up are passed as null).
 */
function stagePool(state, stage, cells, t) {
  const S = T.stream, n = stage.n;
  const keys = [], same = [];
  for (let i = 0; i < n; i++) keys.push(cellKey(cells[i] || null));
  let mixPairs = 0, sameEdges = 0;
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (const j of neighbours(stage, i)) {
      if (!keys[i] || !keys[j]) continue;
      if (keys[j] === keys[i]) k++;
      else if (j > i) mixPairs++;
      if (keys[j] === keys[i] && j > i) sameEdges++;
    }
    same.push(k);
  }
  const used = cells.slice(0, n).filter(Boolean);
  const distinct = new Set(used.map(cellKey)).size;
  const treats = used.filter(c => c.treatId).length;
  const centrepiece = stage.centre.some(i => cells[i] && cells[i].treatId);
  const appeal = S.baseAppeal + S.varietyAppeal * Math.min(distinct, 6) + Math.min(S.mixAppealMax, S.mixAppeal * mixPairs)
    + S.treatAppeal * Math.min(treats, 3) + (centrepiece ? S.centreAppeal : 0) + (stage.charm || 0);
  const rareBoost = 1 + S.rareVariety * Math.max(0, distinct - 1) + S.rareTreat * Math.min(treats, 3) + (centrepiece ? S.rareCentre : 0);
  const fame = porchFame(state, t);
  const rows = [];
  let total = 0;
  if (used.length) for (const id of streamBirds(state)) {
    const bird = BIRD_BY_ID[id];
    let food = 0, favourite = false;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (!c || !cellEats(c).some(e => bird.diet.includes(e))) continue;
      const fav = c.treatId ? false : bird.diet[0] === c.seedId;
      if (fav || (c.treatId && cellEats(c).includes(bird.diet[0]))) favourite = true;
      food += (c.treatId ? S.treatWeight : fav ? S.favWeight : S.sideWeight) * (1 + S.cluster * same[i]) * fitOf(stage, i, bird);
    }
    if (!food) continue;
    const rare = bird.rarity >= T.newPorchRarity;
    const loc = stage.loc, style = streamStyle(bird.id);
    const where = loc ? loc.style[style] * (rare ? loc.rare : 1) : 1;
    const roof = stage.roofOf && stage.roofOf.includes(bird.id) ? S.roofDraw : 1;
    const known = loc && loc.known && loc.known.includes(bird.id) ? (rare ? S.specialistRare : S.specialistDraw) : loc && loc.shun && loc.shun.includes(bird.id) ? S.shunDraw : 1;
    const rate = S.rate[bird.rarity - 1] * T.visitsPerHour[bird.rarity - 1] * Math.sqrt(food) * (1 + T.reserve.bonus * (state.reserves[bird.region] || 0))
      * (rare ? rareBoost * fame : 1) * where * roof * known * seasonMult(bird, t);
    rows.push({ bird, rate, food, favourite });
    total += rate;
  }
  return { rows, total, appeal, rareBoost, distinct, treats, centrepiece, mixPairs, sameEdges };
}
/** How many birds of a species can land together: the common small birds come in little flocks, rare ones alone. */
export function streamFlock(bird) {
  if (!bird || bird.rarity >= 3) return 1;
  if (bird.size === 'l') return bird.rarity === 1 ? 2 : 1;
  if (bird.size === 's') return bird.rarity === 1 ? 4 : 3;
  return bird.rarity === 1 ? 3 : 2;
}
/** Average stay of a stream guest (ms), used for honest "per hour" numbers. */
const streamStay = bird => (T.stream.stayMs[0] + T.stream.stayMs[1]) / 2 * (1 - T.stream.shyStay * bird.shy);
const streamCool = bird => T.revisitMs[bird.rarity - 1] * T.stream.coolMult;
/** Parties a species really manages per hour at own rate r: it keeps away a while after landing (rare ones also while on stage). */
const streamPerHour = (bird, r) => (r > 0 ? HOUR / (HOUR / r + streamCool(bird) + (bird.rarity >= 3 ? streamStay(bird) : 0)) : 0);
/** The live spots as layout cells, eaten-up spots as null. */
function liveCells(L) { return L.spots.map(s => (s && s.left > 1e-9 ? s.cell : null)); }
/** Units an hour a guest eats from the pile it sits on. */
const nibbleOf = (bird, cell) => T.stream.nibble[bird.size] * cellShow(cell).bite;
/** Units an hour leaving spot i right now: the slow spoil plus every guest on it nibbling. */
function spotRate(L, i) {
  const s = L.spots[i];
  if (!s || s.left <= 0) return 0;
  let r = T.stream.drainPerHour;
  for (const b of L.birds) if (b.spot === i) r += nibbleOf(BIRD_BY_ID[b.speciesId], s.cell);
  return r;
}
/** Spot amount at time t (between stream events every pile goes down in a straight line). */
const spotLeft = (L, i, t) => { const s = L.spots[i]; return !s || s.left <= 0 ? 0 : Math.max(0, s.left - spotRate(L, i) * Math.max(0, t - L.lastAt) / HOUR); };
/** Catch the stream up to t: the piles go down and the ad money so far goes into the stream's takings. */
function streamSettle(state, t) {
  const L = state.channel.live;
  if (!L || L.pausedAt != null || t <= L.lastAt) return;
  const adNow = channelIncomeRate(state) * (t - L.lastAt) / HOUR;
  L.coins += adNow; L.ads = (L.ads || 0) + adNow;
  const left = L.spots.map((s, i) => spotLeft(L, i, t));
  // the snack fund: what the guests ate (not what spoiled) pays its food's show.pay a unit
  L.spots.forEach((s, i) => {
    if (!s || s.left <= 0) return;
    const r = spotRate(L, i), used = s.left - left[i];
    if (!(r > 0) || !(used > 0)) return;
    const ate = used * (r - T.stream.drainPerHour) / r;
    if (ate > 0) { L.fed = (L.fed || 0) + ate; const pay = ate * (cellShow(s.cell).pay || 0) * rookieMult(state); L.snack = (L.snack || 0) + pay; L.coins += pay; }
  });
  L.spots.forEach((s, i) => { if (s) s.left = left[i] <= 1e-6 ? 0 : left[i]; });
  L.lastAt = t;
}
/** Dishes on the stage that still hold food somebody on the list eats. */
function eatenDishes(state, stage, cells, t) {
  const pool = stagePool(state, stage, cells, t);
  let n = 0;
  cells.forEach(cell => { if (cell && pool.rows.some(r => cellEats(cell).some(e => r.bird.diet.includes(e)))) n++; });
  return n;
}
/** How many dishes may still hold food when the stream starts wrapping up (a quarter of the stage's dishes, at least 1). */
const scrapsAt = all => (all >= 2 ? Math.max(1, Math.floor(all * T.stream.scrapsShare)) : 0);
/** When the next pile runs out. */
function streamSpotEmptyAt(L) {
  let best = null;
  L.spots.forEach((s, i) => {
    if (!s || s.left <= 0) return;
    const at = L.lastAt + Math.ceil(s.left / spotRate(L, i) * HOUR);
    if (best === null || at < best) best = at;
  });
  return best;
}
function streamViewers(state, L, birdsOnStage) {
  const S = T.stream, stage = STAGE_BY_ID[L.stage];
  return Math.max(1, Math.round((S.viewersBase + S.viewersPerRootSub * Math.sqrt(state.channel.subscribers)) * L.appeal * stage.viewers * (LOCATION_BY_ID[L.loc]?.viewers || 1)
    * Math.sqrt(streamMult(state)) * (1 + S.viewersPerBird * birdsOnStage) * streamBuzz(L)));
}
/** A stream from a trip porch draws extra buzz (1.29.0; Monti: "Streams while traveling should generate some additional buzz"). */
const streamBuzz = L => (L && L.region ? T.stream.awayBuzz : 1);
/** For a forecast: the stay a stream would run in (the one on air, if it started there; else the one you are on), or null. */
function tripOfStream(state) {
  const st = stayOf(state), L = state.channel.live;
  return st && (L ? L.region : true) ? st : null;
}
/** The birds a stream draws on: a trip porch's own birds for a stream started there (or being planned there), else your home list. */
function streamBirds(state) {
  const L = state.channel.live, st = stayOf(state);
  const r = L ? L.region : st ? st.regionId : null;
  return r ? BIRDS_IN[r].map(b => b.id) : state.homeList.filter(id => isEnabled(state, id));
}
/** An expedition puts a stream on hold (1.29.0; Monti: "Expeditions should pause all grants and streams"). */
function pauseStream(state, t) {
  const L = state.channel.live;
  if (!L || L.pausedAt != null) return;
  streamSettle(state, t);
  L.pausedAt = t;
}
/** Back from the expedition: the stream picks up where it was, every clock on it moved on by the time away. */
function resumeStream(state, t) {
  const L = state.channel.live;
  if (!L || L.pausedAt == null) return;
  const d = Math.max(0, t - L.pausedAt);
  const mv = x => (typeof x === 'number' ? x + d : x);
  L.startedAt += d; L.lastAt = mv(L.lastAt); L.nextAt = mv(L.nextAt); L.quietFrom = mv(L.quietFrom); L.scrapsAt = mv(L.scrapsAt); L.critAt = mv(L.critAt);
  if (L.crit) { L.crit.at += d; L.crit.until += d; }
  for (const b of L.birds) { b.at += d; b.landedAt += d; b.until += d; b.hopAt = mv(b.hopAt); }
  for (const k of Object.keys(L.cool)) L.cool[k] += d;
  L.pausedAt = null;
}
function scheduleGuest(state, t, total) {
  const L = state.channel.live;
  L.nextAt = total > 0 ? t + Math.max(T.minGapMs, Math.round(-Math.log(1 - rnd(state)) / total * HOUR)) : null;
}
const clipKey = c => (c.kind === 'critter' ? `critter@${c.at}` : `${c.kind}:${[c.speciesId, c.other || ''].sort().join('+')}`);
function addClip(L, clip, events) {
  // the same moment twice (a second rare oriole, the same two birds squabbling again) is one clip: the better take wins
  const key = clipKey(clip), twin = L.clips.findIndex(c => clipKey(c) === key);
  if (twin < 0) L.clips.push(clip);
  else if (clip.score > L.clips[twin].score) L.clips[twin] = clip;
  L.clips.sort((a, b) => b.score - a.score || a.at - b.at);
  // at most two squirrel clips are kept: a stream full of crashers still remembers its birds
  let crit = 0;
  L.clips = L.clips.filter(c => c.kind !== 'critter' || ++crit <= 2);
  if (L.clips.length > 5) L.clips.length = 5;
  streamLog(L, { t: clip.at, k: 'clip', sp: clip.speciesId, clip: clip.kind, other: clip.other || null, n: clip.count || 0 });
  events.push({ type: 'streamClip', at: clip.at, clip });
}
/** Recent happenings on the stage, for the live chat (also after a long time away). */
function streamLog(L, e) {
  (L.log ||= []).push(e);
  if (L.log.length > T.stream.logMax) L.log.splice(0, L.log.length - T.stream.logMax);
}
/** How much a guest fancies a dish: its favourite food, a treat, and a full pile over a picked-over one. */
const spotWeight = (bird, cell, s, fit = 1) => (cell.seedId === bird.diet[0] ? 1.6 : 1) * (cell.treatId ? T.stream.treatPull : 1) * (s && s.units > 0 ? 0.25 + Math.max(0, s.left) / s.units : 1) * fit;
function streamArrive(state, t, events) {
  const c = state.channel, L = c.live, S = T.stream, stage = liveRig(L);
  streamSettle(state, t);
  L.nextAt = null;
  if (L.crit && L.crit.until > t) { L.nextAt = L.crit.until + S.critter.calmMs; return; }   // nobody lands while a squirrel is in the buffet
  const pool = stagePool(state, stage, liveCells(L), t);
  if (!(pool.total > 0)) { endStream(state, t, events, 'eaten'); return; }
  const row = pickWeighted(state, pool.rows, r => r.rate);
  const bird = row.bird;
  const blocked = (L.cool[bird.id] || 0) > t || (bird.rarity >= 3 && L.birds.some(b => b.speciesId === bird.id));
  if (!blocked) {
    const cells = liveCells(L);
    const taken = new Set(L.birds.map(b => b.spot));
    const eats = i => cells[i] && !taken.has(i) && cellEats(cells[i]).some(e => bird.diet.includes(e));
    let free = cells.map((_, i) => i).filter(eats);
    if (!free.length) L.missed++;
    else {
      // a party: the first one picks a dish, the rest of the flock settles on free dishes next to it if they can
      const want = 1 + Math.min(streamFlock(bird) - 1, Math.floor(rnd(state) * streamFlock(bird)));
      const spots = [];
      while (spots.length < want && free.length) {
        const near = new Set(spots.flatMap(i => neighbours(stage, i)));
        const spot = pickWeighted(state, free, i => spotWeight(bird, cells[i], L.spots[i], fitOf(stage, i, bird)) * (spots.length && near.has(i) ? 4 : 1));
        spots.push(spot); taken.add(spot);
        free = free.filter(i => i !== spot);
      }
      const r = bird.rarity - 1;
      L.cool[bird.id] = t + Math.round(streamCool(bird));
      const party = [];
      for (const spot of spots) {
        const s = L.spots[spot], show = cellShow(s.cell);
        const stay = Math.round(Math.max(60000, between(state, S.stayMs) * (1 - S.shyStay * bird.shy)));
        const b = { id: (L.seq = (L.seq || 0) + 1), speciesId: bird.id, spot, at: t, landedAt: t, until: t + stay,
          hopAt: t + Math.round(between(state, S.hopMs)), poseSeed: Math.floor(rnd(state) * 4294967296) >>> 0 };
        if (b.hopAt >= b.until) b.hopAt = null;
        L.birds.push(b); party.push(b);
        L.guests[bird.id] = (L.guests[bird.id] || 0) + 1;
        L.guestCount++;
        const first = !c.guestbook[bird.id];
        c.guestbook[bird.id] = (c.guestbook[bird.id] || 0) + 1;
        L.coins += S.tip * T.rarityCoin[r] * show.tips * (1 + Math.sqrt(c.subscribers) / S.tipRootDiv) * rookieMult(state) * streamBuzz(L);
        events.push({ type: 'streamGuest', at: t, speciesId: bird.id, spot, first, cell: s.cell, flock: spots.length });
        addSubs(state, T.hype[r] * streamMult(state) * show.hype * L.appeal * S.subs * streamBuzz(L), t, events);
        // memorable moments: the best one of the stream is its "clip of the day" and pays a bonus at the end
        if (first) addClip(L, { kind: 'first', speciesId: bird.id, at: t, score: 2 + bird.rarity }, events);
        if (bird.rarity >= 3) addClip(L, { kind: 'rare', speciesId: bird.id, at: t, score: Math.round(bird.rarity * 1.5 * show.clip * 10) / 10 }, events);
      }
      L.quietFrom = null;
      streamLog(L, { t, k: 'land', sp: bird.id, n: party.length, spot: spots[0], food: cellKey(L.spots[spots[0]].cell) });
      const s0 = L.spots[spots[0]];
      const near = L.birds.filter(b => b.speciesId !== bird.id && spots.some(i => neighbours(stage, i).includes(b.spot)));
      if (near.length) {
        const other = near[0];
        const mixed = cellKey(L.spots[other.spot].cell) !== cellKey(s0.cell);
        if (rnd(state) < S.squabble * cellShow(s0.cell).clip * (mixed ? S.squabbleMixed : 1)) {
          const ob = BIRD_BY_ID[other.speciesId];
          addClip(L, { kind: 'squabble', speciesId: bird.id, other: ob.id, at: t, score: Math.round((2 + (bird.rarity + ob.rarity) / 2) * cellShow(s0.cell).clip * 10) / 10 }, events);
        }
      }
      if (party.length >= 3 && !(L.flockClips || 0)) {
        L.flockClips = 1;
        addClip(L, { kind: 'flock', speciesId: bird.id, at: t, score: 1 + party.length / 2, count: party.length }, events);
      }
      L.peak = Math.max(L.peak, streamViewers(state, L, L.birds.length));
      const n = L.spots.filter(Boolean).length;
      if (!L.crowd && L.birds.length >= Math.max(4, n - 1)) {
        L.crowd = true;
        addClip(L, { kind: 'crowd', speciesId: bird.id, at: t, score: 1 + L.birds.length / 2, count: L.birds.length }, events);
      }
    }
  }
  const after = stagePool(state, stage, liveCells(L), t);
  if (!(after.total > 0)) { endStream(state, t, events, 'eaten'); return; }
  scheduleGuest(state, t, after.total);
}
/** How long an empty stage keeps its viewers: a picked-over table (few dishes left) loses them sooner. */
function streamQuietMs(L) {
  const all = L.spots.filter(Boolean).length, left = L.spots.filter(s => s && s.left > 0).length;
  const frac = all ? left / all : 0;
  return Math.round(T.stream.quietMs * Math.max(T.stream.bareQuiet, frac * frac));
}
/** Guests whose time is up fly off. */
function streamLeave(state, t, events) {
  const L = state.channel.live;
  streamSettle(state, t);
  const keep = [];
  for (const b of L.birds) {
    if (b.until <= t) events.push({ type: 'streamGuestLeft', at: t, speciesId: b.speciesId, spot: b.spot });
    else keep.push(b);
  }
  L.birds = keep;
  if (!keep.length && L.quietFrom == null) L.quietFrom = t;
}
/** A guest may hop to a free neighbouring dish with food it eats (birds working their way along the table). */
function streamHop(state, t, events, force = false) {
  const L = state.channel.live, S = T.stream, stage = liveRig(L);
  streamSettle(state, t);
  for (const b of L.birds) {
    const onEmpty = !(L.spots[b.spot]?.left > 0);
    if (!onEmpty && !(b.hopAt !== null && b.hopAt <= t)) continue;
    const bird = BIRD_BY_ID[b.speciesId];
    const taken = new Set(L.birds.map(x => x.spot));
    const opts = neighbours(stage, b.spot).filter(i => !taken.has(i) && L.spots[i] && L.spots[i].left > 0 && cellEats(L.spots[i].cell).some(e => bird.diet.includes(e)));
    if (onEmpty && !opts.length) { b.until = t; b.hopAt = null; continue; }   // the dish is licked clean and nothing next door: off it goes
    if (opts.length && (onEmpty || rnd(state) < S.hopChance)) {
      const to = pickWeighted(state, opts, i => spotWeight(bird, L.spots[i].cell, L.spots[i], fitOf(stage, i, bird)));
      events.push({ type: 'streamHop', at: t, speciesId: b.speciesId, from: b.spot, to, birdId: b.id });
      streamLog(L, { t, k: 'hop', sp: b.speciesId, from: b.spot, spot: to, food: cellKey(L.spots[to].cell) });
      b.spot = to; b.landedAt = t;
    }
    const next = t + Math.round(between(state, S.hopMs));
    b.hopAt = next < b.until ? next : null;
  }
  if (L.birds.some(b => b.until <= t)) streamLeave(state, t, events);
}
/** A pile ran out: guests on it move along or leave; the stream ends when nothing is left that anyone eats. */
function streamSpotEmpty(state, t, events) {
  const L = state.channel.live;
  streamSettle(state, t);
  streamHop(state, t, events, true);
  if (!state.channel.live) return;
  if (L.spots.every(s => !s || s.left <= 0)) { endStream(state, t, events, 'eaten'); return; }
  const stage = liveRig(L);
  const pool = stagePool(state, stage, liveCells(L), t);
  if (!(pool.total > 0)) { endStream(state, t, events, 'eaten'); return; }
  // only scraps left (a quarter of the dishes or fewer): the viewers start saying goodbye, the stream wraps up soon
  if (L.scrapsAt == null && eatenDishes(state, stage, liveCells(L), t) <= scrapsAt(L.spots.filter(Boolean).length)) L.scrapsAt = t + T.stream.scrapsMs;
}
/** Critters an hour at this location with what is on the stage (a treat out draws them more). */
function critterRate(L) {
  const loc = LOCATION_BY_ID[L.loc] || LOCATION_BY_ID.backyard;
  const treat = L.spots.some(s => s && s.cell.treatId && s.left > 0);
  return loc.critterPerHour * (treat ? T.stream.critter.treatMult : 1);
}
/** Critters draw from their own little stream of numbers (seeded by the stream), so they never shift the porch's luck. */
function critRnd(L) { L.critN = (L.critN || 0) + 1; return hashInt((L.startedAt >>> 0) ^ 0x5bd1e995, L.critN * 7919 + 17) / 4294967296; }
function scheduleCritter(state, L, from) {
  const r = critterRate(L);
  L.critAt = r > 0 ? from + Math.max(T.minGapMs, Math.round(-Math.log(1 - critRnd(L)) / r * HOUR)) : null;
}
/** A squirrel (or a chipmunk) crashes the buffet: every bird bolts, it helps itself, the chat explodes, a clip is made. */
function streamCritter(state, t, events) {
  const L = state.channel.live, CR = T.stream.critter;
  streamSettle(state, t);
  L.critAt = null;
  const rig = liveRig(L);
  const withFood = L.spots.map((x, i) => (x && x.left > 1 ? i : -1)).filter(i => i >= 0);
  if (!withFood.length) return;
  const front = withFood.filter(i => rig.slots[rig.spotSlot[i]].layer === 'front');
  const opts = front.length ? front : withFood;
  let roll = critRnd(L) * opts.reduce((a, i) => a + L.spots[i].left, 0), spot = opts[opts.length - 1];
  for (const i of opts) { roll -= L.spots[i].left; if (roll <= 0) { spot = i; break; } }
  const loc = LOCATION_BY_ID[L.loc] || LOCATION_BY_ID.backyard;
  const kind = loc.critters[Math.floor(critRnd(L) * loc.critters.length) % loc.critters.length];
  const scared = L.birds.filter(b => b.until > t);
  for (const b of scared) { b.until = t; b.hopAt = null; }
  const sp0 = L.spots[spot];
  sp0.left = Math.max(0, sp0.left - Math.min(CR.bite, sp0.left * 0.5));
  const stay = Math.round(CR.stayMs[0] + critRnd(L) * (CR.stayMs[1] - CR.stayMs[0]));
  L.crit = { kind, spot, at: t, until: t + stay };
  L.critters = (L.critters || 0) + 1;
  if (L.nextAt !== null && L.nextAt < t + stay + CR.calmMs) L.nextAt = t + stay + CR.calmMs;
  const last = (L.log || []).length ? L.log[L.log.length - 1].sp : null;
  const sp = scared.length ? scared[0].speciesId : BIRD_BY_ID[last] ? last : state.homeList.find(id => BIRD_BY_ID[id]) || BIRDS[0].id;
  events.push({ type: 'streamCritter', at: t, critter: kind, spot, scared: scared.length, speciesId: sp });
  streamLog(L, { t, k: 'critter', sp, crit: kind, n: scared.length, spot });
  addClip(L, { kind: 'critter', speciesId: sp, critter: kind, count: scared.length, at: t, score: scared.length ? Math.round(Math.min(CR.scoreMax, CR.score + CR.perScared * scared.length) * 10) / 10 : CR.emptyScore }, events);
  streamLeave(state, t, events);
}
function streamCritterGo(state, t, events) {
  const L = state.channel.live;
  streamSettle(state, t);
  const kind = L.crit ? L.crit.kind : null;
  L.crit = null;
  events.push({ type: 'streamCritterLeft', at: t, critter: kind });
  scheduleCritter(state, L, t);
}
/** The stream is over: leftovers go back to the pantry, the takings and the clip-of-the-day bonus go to the jar. */
function endStream(state, t, events, reason) {
  const c = state.channel, L = c.live, S = T.stream;
  if (!L) return null;
  streamSettle(state, t);
  const returned = {}, treatsBack = {};
  let used = 0;                                    // list price of the food used up (eaten or spoiled; a treat that does not come back counts whole)
  for (const s of L.spots) {
    if (!s) continue;
    if (s.cell.treatId) {
      if (s.units > 0 && s.left / s.units >= S.treatBack && (state.treats[s.cell.treatId] || 0) < STREAM_TREAT_MAX) {
        state.treats[s.cell.treatId] = (state.treats[s.cell.treatId] || 0) + 1;
        treatsBack[s.cell.treatId] = (treatsBack[s.cell.treatId] || 0) + 1;
      } else used += TREAT_BY_ID[s.cell.treatId].price.coins;
      continue;
    }
    const seed = ITEM_BY_ID[s.cell.seedId];
    const back = Math.floor(s.left);
    if (!seed.free && back >= 1) { state.pantry[seed.id] = (state.pantry[seed.id] || 0) + back; returned[seed.id] = (returned[seed.id] || 0) + back; }
    if (!seed.free) used += (s.units - (back >= 1 ? back : 0)) * (seed.price.coins || 0) / seed.bagUnits;
  }
  used = Math.round(used);
  const best = L.clips[0] || null;
  const bonus = { coins: 0, feathers: 0 };
  if (best) {
    bonus.coins = Math.round(S.clipCoins * best.score * (1 + Math.sqrt(c.subscribers) / S.clipRootDiv));
    bonus.feathers = rnd(state) < Math.min(S.clipFeather[2], (best.score - S.clipFeather[0]) / S.clipFeather[1]) ? 1 : 0;
  }
  const tips = Math.floor(L.coins);
  c.bank += tips + bonus.coins;
  if (bonus.feathers) gain(state, { feathers: bonus.feathers });
  c.streams++;
  for (const b of L.birds) events.push({ type: 'streamGuestLeft', at: t, speciesId: b.speciesId, spot: b.spot });
  const recap = { id: L.id, stage: L.stage, startedAt: L.startedAt, endedAt: t, durationMs: t - L.startedAt, reason,
    peak: L.peak, guestCount: L.guestCount, guests: { ...L.guests }, species: Object.keys(L.guests).length, missed: L.missed,
    subs: Math.round(L.subs * 10) / 10, coins: tips, bonus, total: tips + bonus.coins, bestClip: best, clips: L.clips.slice(),
    layout: L.spots.map(s => (s ? { ...s.cell } : null)), units: L.units, returned, treatsBack, appeal: L.appeal, cost: L.cost || 0,
    snack: Math.floor(L.snack || 0), ads: Math.floor(L.ads || 0), fed: Math.round(L.fed || 0), used, net: tips + bonus.coins - used,
    region: L.region || null, loc: L.loc || 'backyard', vessels: (L.vessels || []).slice(), roofs: (L.roofs || []).slice(), decor: (L.decor || []).slice(), sign: L.sign || '', critters: L.critters || 0, seen: false };
  c.recap = recap;
  c.live = null;
  events.push({ type: 'streamEnded', at: t, recap });
  return recap;
}
/** Paid seed units in the pantry (mixed seed is free and never stored). */
function pantryUsed(state) { let n = 0; for (const k of Object.keys(state.pantry)) n += state.pantry[k]; return n; }
function pantryCapacity(state) { return PANTRY_LEVELS[Math.min(PANTRY_LEVELS.length - 1, state.pantryLevel || 0)].capacity; }
/** Price of `qty` of a seed in a sack size: bigger sacks are cheaper per unit. */
export function seedPrice(seedId, sizeId = 'bag', qty = 1) {
  const seed = ITEM_BY_ID[seedId], size = SIZE_BY_ID[sizeId];
  if (!seed || seed.category !== 'seed' || seed.free || !size) return null;
  return { coins: Math.round((seed.price.coins || 0) * size.units / seed.bagUnits * (1 - size.discount)) * qty };
}
/** What a layout needs from the pantry: {units: {seedId: n}, treats: {treatId: n}, total}. Mixed seed counts too (it is free). */
function layoutNeeds(stage, cells) {
  const units = {}, treats = {};
  let total = 0;
  for (const c of cells) {
    if (!c) continue;
    if (c.treatId) treats[c.treatId] = (treats[c.treatId] || 0) + 1;
    else units[c.seedId] = (units[c.seedId] || 0) + cellUnits(stage, c);
    total += cellUnits(stage, c);
  }
  return { units, treats, total };
}
/** What is missing from the pantry for a layout, and the cheapest way to buy it right now (paper bags / single treats). */
function layoutShortfall(state, needs) {
  const missing = {}, missingTreats = {};
  let coins = 0;
  for (const id of Object.keys(needs.units)) {
    const seed = ITEM_BY_ID[id];
    if (seed.free) continue;
    const short = needs.units[id] - (state.pantry[id] || 0);
    if (short > 0) { missing[id] = short; coins += Math.ceil(short / seed.bagUnits) * seed.price.coins; }
  }
  for (const id of Object.keys(needs.treats)) {
    const short = needs.treats[id] - (state.treats[id] || 0);
    if (short > 0) { missingTreats[id] = short; coins += short * TREAT_BY_ID[id].price.coins; }
  }
  return { missing, missingTreats, price: { coins }, ok: !Object.keys(missing).length && !Object.keys(missingTreats).length };
}
/** What a layout's food is worth at list price (coins): {seed, treats, total}. Mixed seed is free. */
function layoutValue(needs) {
  let seed = 0, treats = 0;
  for (const id of Object.keys(needs.units)) { const it = ITEM_BY_ID[id]; if (!it.free) seed += needs.units[id] * (it.price.coins || 0) / it.bagUnits; }
  for (const id of Object.keys(needs.treats)) treats += needs.treats[id] * TREAT_BY_ID[id].price.coins;
  return { seed: Math.round(seed), treats, total: Math.round(seed) + treats };
}

// ───────────────────────────── grants internals ─────────────────────────────
const GRANT_TYPES = ['log_visits', 'photo_group', 'quality_photo', 'footage'];
function groupHas(group, bird) {
  if (!group || group.kind === 'any') return true;
  if (group.kind === 'region') return bird.region === group.value;
  if (group.kind === 'size') return bird.size === group.value;
  if (group.kind === 'diet') return bird.diet.includes(group.value);
  return false;
}
/** Are the birds a grant asks for on the home list, enough of them? */
function grantFits(state, g) {
  if (g.type === 'log_visits') return state.homeList.includes(g.params.speciesId);
  return g.type !== 'photo_group' || state.homeList.filter(id => groupHas(g.params.group, BIRD_BY_ID[id])).length >= g.goal;
}
/** Can the player bring this bird in with what they already own (free mixed seed, an owned feeder, owned decor)? */
function reachable(state, bird) {
  if (bird.night || bird.diet.includes('mixed_seed')) return true;   // owls come after dark whatever is out
  for (const it of ITEMS) {
    if (!state.owned[it.id]) continue;
    if (it.category === 'feeder' && it.accepts.some(sd => bird.diet.includes(sd))) return true;
    if ((it.category === 'furniture' || it.category === 'toy') && bird.likes.includes(it.id)) return true;
  }
  return false;
}
function makeOffer(state, t) {
  const list = state.homeList.filter(id => isEnabled(state, id)).map(id => BIRD_BY_ID[id]).filter(b => reachable(state, b) && seasonMult(b, t) >= 0.5);
  if (!list.length) return null;
  const taken = new Set([...state.grants.offers, ...state.grants.active].map(g => g.type));
  // the best portrait the player's gear can honestly manage (a decent pose, a bit of luck) per rarity floor
  const minRarity = list.some(b => b.rarity >= 3) ? 3 : 2;
  const bestShot = list.filter(b => b.rarity >= minRarity).reduce((m, b) => Math.max(m, photoScore(state, b, 'sing', 0.7, false)), 0);
  let types = GRANT_TYPES.filter(ty => (ty !== 'footage' || state.channel.started) && (ty !== 'quality_photo' || bestShot >= 3) && !(state.homeStash && ty === 'log_visits'));
  const fresh = types.filter(ty => !taken.has(ty));
  if (fresh.length) types = fresh;
  const type = types[Math.floor(rnd(state) * types.length)];
  const scale = 1 + state.homeList.length / BIRDS.length;
  const g = { id: nextId(state, 'grant'), type, params: {}, goal: 1, reward: {}, offeredAt: t, expiresAt: t + T.grantOfferTtlMs };
  if (type === 'log_visits') {
    const bird = pickWeighted(state, list, b => [6, 5, 3, 1.5, 0.6][b.rarity - 1]);
    g.params = { speciesId: bird.id };
    g.goal = [8, 6, 4, 3, 2][bird.rarity - 1];
    g.reward = { coins: round5(45 * T.grantCoins * T.rarityCoin[bird.rarity - 1] * scale) };
    if (bird.rarity >= 3) g.reward.feathers = 1; else g.reward.trinkets = 6;
  } else if (type === 'photo_group') {
    const groups = [{ kind: 'any' }];
    const count = {};
    for (const b of list) {
      count['region:' + b.region] = (count['region:' + b.region] || 0) + 1;
      count['size:' + b.size] = (count['size:' + b.size] || 0) + 1;
      for (const d of b.diet) count['diet:' + d] = (count['diet:' + d] || 0) + 1;
    }
    for (const key of Object.keys(count)) if (count[key] >= 2) { const [kind, value] = key.split(':'); groups.push({ kind, value }); }
    const group = groups[Math.floor(rnd(state) * groups.length)];
    const pool = list.filter(b => groupHas(group, b)).length;
    g.params = { group };
    g.goal = Math.max(1, Math.min(pool, 2 + Math.floor(rnd(state) * 3)));
    g.reward = { coins: round5(35 * T.grantCoins * g.goal * scale) };
    if (g.goal >= 3) g.reward.feathers = 1; else g.reward.trinkets = 8;
  } else if (type === 'quality_photo') {
    const minQuality = bestShot >= 5 ? (rnd(state) < 0.4 ? 5 : 4) : Math.min(4, bestShot);
    g.params = { minQuality, minRarity };
    g.reward = { coins: round5(40 * T.grantCoins * (minQuality - 1) * scale), feathers: minQuality >= 4 ? 2 : 1 };
  } else {
    const hours = 2 + Math.floor(rnd(state) * 4);
    g.params = { hours };
    g.goal = hours * HOUR;
    g.reward = { coins: round5(30 * T.grantCoins * hours * scale), feathers: hours >= 4 ? 1 : 0, trinkets: hours >= 4 ? 0 : 5 };
  }
  return g;
}
/**
 * A grant tied to the home porch (1.29.0): logging visits of one home bird (or photos of one region's birds) can only
 * be done at home, so it waits while you travel. Photos of a kind of bird, a fine portrait and feeder-cam footage can be
 * done anywhere. Monti: "Grants that can be completed anywhere should be able to be completed. Any specific region
 * grants should pause and resume when you return home."
 */
export const grantAtHomeOnly = g => !!g && (g.type === 'log_visits' || (g.type === 'photo_group' && g.params && g.params.group && g.params.group.kind === 'region'));
/** Everything about grants waits: on an expedition (Monti: "Expeditions should pause all grants and streams"). */
const grantsAllPaused = state => onExpedition(state);
/** This grant waits right now: everything on an expedition, the home-only ones on a stay. */
const grantWaits = (state, g) => grantsAllPaused(state) || (!!state.homeStash && grantAtHomeOnly(g));
function grantTick(state, t, events) {
  const gr = state.grants;
  const kept = [];
  for (const o of gr.offers) {
    if (o.expiresAt <= t && !grantWaits(state, o)) events.push({ type: 'grantExpired', at: t, grantId: o.id });
    else kept.push(o);
  }
  gr.offers = kept;
  for (const g of gr.active.slice()) if (!g.done && g.expiresAt <= t && !grantWaits(state, g)) {     // an accepted grant that went nowhere frees its slot
    gr.active.splice(gr.active.indexOf(g), 1);
    events.push({ type: 'grantExpired', at: t, grantId: g.id, active: true });
  }
  if (gr.offers.length < T.grantSlots) {
    const o = makeOffer(state, t);
    if (o) { gr.offers.push(o); events.push({ type: 'grantOffered', at: t, grantId: o.id, grant: o }); }
  }
  gr.nextOfferAt = t + T.grantTickMs;
}
function grantDone(g, t, events) {
  if (g.done || g.progress < g.goal) return;
  g.progress = g.goal; g.done = true;
  events.push({ type: 'grantComplete', at: t, grantId: g.id, grant: g });
}
function grantsOnVisit(state, speciesId, t, events) {
  if (state.homeStash) return;                                  // a home bird's visits count at home only (they wait while you travel)
  for (const g of state.grants.active) if (!g.done && g.type === 'log_visits' && g.params.speciesId === speciesId) { g.progress++; grantDone(g, t, events); }
}
function grantsOnPhoto(state, photo, t, events) {
  if (grantsAllPaused(state)) return;                           // 1.29.0: photos from a trip porch count too, except for home-only grants
  const bird = BIRD_BY_ID[photo.speciesId];
  for (const g of state.grants.active) {
    if (g.done || grantWaits(state, g)) continue;
    if (g.type === 'photo_group' && groupHas(g.params.group, bird) && !g.species.includes(bird.id)) { g.species.push(bird.id); g.progress = g.species.length; grantDone(g, t, events); }
    if (g.type === 'quality_photo' && photo.quality >= g.params.minQuality && bird.rarity >= g.params.minRarity) { g.progress = 1; g.species = [bird.id]; grantDone(g, t, events); }
  }
}

// ───────────────────────────── visits ─────────────────────────────
function pickSpot(state, bird, why) {
  const feeder = ITEM_BY_ID[state.porch.feeder.itemId];
  const usedPerches = new Set(state.visitors.filter(v => v.spot === 'feeder').map(v => v.perch));
  let perch = -1;
  for (let i = 0; i < feeder.perches; i++) if (!usedPerches.has(i)) { perch = i; break; }
  const liked = [], other = [];
  state.porch.spots.forEach((id, i) => { if (id && freeSeat(state, i) >= 0) (bird.likes.includes(id) ? liked : other).push(i); });
  const seat = spot => ({ spot, perch: freeSeat(state, spot) });
  // a bird that came for the decor goes straight to it; one that came to eat still prefers a favourite seat
  if (liked.length && (perch < 0 || why === 'decor' || rnd(state) < 0.7)) return { ...seat(liked[Math.floor(rnd(state) * liked.length)]), liked: true };
  if (perch >= 0) return { spot: 'feeder', perch, liked: false };
  if (other.length) return { ...seat(other[Math.floor(rnd(state) * other.length)]), liked: false };
  return null;
}
/** The first free seat on porch spot i (benches, baths and mats seat two), or -1. */
function freeSeat(state, i) {
  const id = state.porch.spots[i];
  if (!id) return -1;
  const used = new Set(state.visitors.filter(v => v.spot === i).map(v => v.perch || 0));
  for (let k = 0; k < seatsOf(id); k++) if (!used.has(k)) return k;
  return -1;
}
function arrive(state, t, events) {
  state.nextArrivalAt = null;
  if (seedAmount(state, t) <= 0) return;
  for (const id of Object.keys(state.cooldowns)) if (state.cooldowns[id] <= t) delete state.cooldowns[id];
  const pool = poolRates(state, t);
  const phase = openingPhase(state, pool, t), warm = phase !== null;
  let rows = pool.rows;
  // the scripted opening lands a regular whenever one is free (while settling in, one past its revisit pause)
  if (warm) rows = rows.filter(r => r.regular && !isPresent(state, r.bird.id) && !isWaiting(state, r.bird.id, t) && (phase === 'warm' || !isCooling(state, r.bird.id, t)));
  if (rows.length) {
    const row = pickWeighted(state, rows, r => r.rate);
    const bird = row.bird;
    // The draw is over the whole pool. If the bird drawn is already here or was here too recently, nobody
    // comes this time: that is what keeps each species at (or under) its own rate however few are eligible.
    const blocked = !warm && (isPresent(state, bird.id) || isCooling(state, bird.id, t) || isWaiting(state, bird.id, t));
    const place = blocked ? null : pickSpot(state, bird, row.why);
    // no free seat: it waits on the railing for a while and takes the next seat that comes free
    if (!blocked && !place) {
      dropStaleWaiting(state, t);
      if (state.waiting.length < T.waitMax) state.waiting.push({ speciesId: bird.id, why: row.why, since: t, until: t + T.waitMs });
      else state.stats.missed++;
    }
    if (place) land(state, bird, row.why, place, phase, t, events);
  }
  scheduleArrival(state, t);
}
const isWaiting = (state, id, t) => state.waiting.some(w => w.speciesId === id && w.until > t);
function dropStaleWaiting(state, t) {
  const keep = state.waiting.filter(w => w.until > t);
  state.stats.missed += state.waiting.length - keep.length;
  state.waiting = keep;
}
/** Birds on the railing take the free seats, the longest-waiting first. Runs after a bird leaves and after every player action. */
function seatWaiting(state, t, events) {
  dropStaleWaiting(state, t);
  for (const w of state.waiting.slice()) {
    if (seedAmount(state, t) <= 0) return;
    const bird = BIRD_BY_ID[w.speciesId];
    if (isPresent(state, bird.id) || !canCome(state, bird.id) || !porchList(state).includes(bird.id)) continue;
    const place = pickSpot(state, bird, w.why);
    if (!place) return;
    state.waiting.splice(state.waiting.indexOf(w), 1);
    land(state, bird, w.why, place, openingPhase(state, poolRates(state, t), t), t, events);
  }
}
function land(state, bird, why, place, phase, t, events, form = '') {
  {
    {
      const f = state.porch.feeder;
      const onFeeder = place.spot === 'feeder';
      const itemId = onFeeder ? f.itemId : place.spot === 'night' ? null : state.porch.spots[place.spot];
      let stay = bird.night   // v13: owls sit a good while, and a day roost in the owl box is a long doze
        ? between(state, why === 'roost' ? T.night.roostStayMs : T.night.stayMs) * (place.liked && why !== 'roost' ? T.likedStay : 1)
        : Math.max(T.minStayMs, between(state, T.stayMs) * (1 - T.shyStay * bird.shy) * itemComfort(state, itemId) * (place.liked ? T.likedStay : 1));
      if (bird.night) { /* never part of the scripted opening */ }
      else if (phase === 'warm') stay = Math.min(stay, between(state, T.warmupStayMs) * (1 + T.warmupStayGrow * state.stats.visits));
      // while settling in, short stays; near the end they stretch so the porch is not empty at the hand-off
      else if (phase === 'settle') {
        const short = between(state, T.settleStayMs);
        stay = Math.min(stay, t + short < state.openingUntil ? short : Math.max(short, state.openingUntil + T.settleHandoffMs - t));
      }
      stay = Math.round(stay);
      const v = { id: nextId(state, 'v'), speciesId: bird.id, spot: place.spot, perch: place.perch || 0, itemId, seedId: bird.night ? null : f.seedId, why,
        arrivedAt: t, leaveAt: t + stay, stay, liked: place.liked, photos: 0, poseSeed: Math.floor(rnd(state) * 4294967296) >>> 0 };
      // a rare plumage (v12): rolled from the poseSeed once the scripted opening is over; it stays longer
      const morph = phase ? '' : rareOf(bird.id, v.poseSeed);
      if (form) v.form = form;   // v15: a wanderer's own form (the grey junco): its own look, not a journal tile
      if (morph) { v.morph = morph; v.stay = Math.round(stay * T.rare.stayMult); v.leaveAt = t + v.stay; }
      state.visitors.push(v);
      state.stats.visits++;
      const e = entry(state, bird.id);
      const st = stayOf(state);
      // v14: on a stay a visit fills the journal as a bird seen away (home visits, keepsakes and invitations are for home)
      const outOfPlace = st || phase === 'chase';   // v15: a wanderer, even at home, is a sighting, not a home visit (no keepsake, no home list)
      const first = outOfPlace ? !e.seenHome && !e.seenAway : !e.seenHome;
      const lastSeen = e.lastSeenAt;
      if (outOfPlace) {
        e.awayVisits = (e.awayVisits || 0) + 1;
        if (!e.seenAway) { e.seenAway = true; e.firstSeenAwayAt = t; }
        if (st && phase !== 'chase' && !st.seen.includes(bird.id)) {   // v15: the wanderer is not one of the place's birds (no sighting, no invite)
          st.seen.push(bird.id);
          events.push({ type: 'staySighting', at: t, regionId: st.regionId, speciesId: bird.id, isNew: !state.homeList.includes(bird.id) });
        }
      } else {
        e.visits++; e.lastSeenAt = t;
        if (first) { e.seenHome = true; e.firstSeenAt = t; }
      }
      const look = v.form || lookOf(bird.id, v.poseSeed, t), jl = journalLook(look);
      e.looks ||= { m: false, f: false };            // entries made before female looks (or by hand) get the field on first use
      const newLook = !v.form && !first && !!jl && !e.looks[jl];
      if (!v.form) e.looks[jl || 'm'] = true;
      if (!v.form && jl !== look) e.looks[look] = true;          // a female's seasonal look ('wf') is the female, and its own tile too
      events.push({ type: 'birdArrived', at: t, speciesId: bird.id, visitorId: v.id, spot: v.spot, itemId, first, why, look, ...(morph ? { morph } : {}), ...(st ? { away: true } : {}) });
      if (first) events.push({ type: 'newSpecies', at: t, speciesId: bird.id, look, ...(st ? { away: true } : {}) });   // v14 away: met on a trip
      if (newLook) events.push({ type: 'newLook', at: t, speciesId: bird.id, look: jl });
      if (morph) {
        const rareFirst = !e.rare;
        e.rare ||= { look: morph, firstAt: t, seen: 0, photo: null };
        e.rare.seen++;
        events.push({ type: 'rareArrived', at: t, speciesId: bird.id, visitorId: v.id, morph, first: rareFirst, leaveAt: v.leaveAt });
      }
      // a migrant's first visit after a long time away, in its months: back for the season
      if (!st && !first && MIGRANT_MONTHS[bird.id] && presenceOf(bird.id, t) >= 0.5 && lastSeen !== null && t - lastSeen > T.season.backAfterDays * DAY) {
        events.push({ type: 'migrantBack', at: t, speciesId: bird.id, awayMs: t - lastSeen });
      }
      grantsOnVisit(state, bird.id, t, events);
      // every visitor uses up a little seed (eaten, kicked about, carried off); the owls eat none of it
      if (bird.night) return;
      const left = seedAmount(state, t) - T.biteBySize[bird.size];
      if (left <= 0) { setSeed(state, 0, t); events.push({ type: 'seedEmpty', at: t, seedId: f.seedId }); }
      else setSeed(state, left, t);
    }
  }
}
function photoScore(state, bird, pose, luck, auto) {
  let body = 0, lens = 0, steady = 0;
  for (const it of ITEMS) if (it.photo && state.owned[it.id]) { body = Math.max(body, it.photo.body || 0); lens += it.photo.lens || 0; steady += it.photo.steady || 0; }
  if (auto) return Math.min(T.autoPhotoMax, Math.max(1, Math.round(1.3 + (T.poseBonus[pose] || 0) + luck * T.photoLuck - bird.shy * 0.5)));
  const shy = bird.shy * T.shyPhoto * (lens > 0 ? T.zoomShy : 1);
  return Math.min(5, Math.max(1, Math.round(body + lens + steady + (T.poseBonus[pose] || 0) + luck * T.photoLuck - shy)));
}
function storePhoto(state, v, quality, pose, t, auto) {
  const e = entry(state, v.speciesId);
  const photo = { id: nextId(state, 'p'), speciesId: v.speciesId, at: t, pose, spot: v.spot, itemId: v.itemId, quality, timeOfDay: timeOfDay(t), auto };
  const look = visitorLook(v);
  if (look) photo.look = look;
  const where = porchRegionOf(state);
  if (where) photo.season = seasonOf(where, t);   // v12: the photo's backdrop keeps its season
  if (stayOf(state)) photo.view = porchViewOf(state);   // v14: a photo taken on a trip keeps that place's view
  // 1.22.2: a bird in a holiday hat keeps it in its photo, also after the holiday (Monti: "Santa hats are not making
  // their way into pictures either ... players might expect to see that in the photo"). No save version change.
  const hat = visitorHat(v.id, where, t, state.holidays);
  if (hat) photo.hat = hat;
  let rareFirst = false;
  if (v.morph) {                                   // a rare look's best photo is kept on its own (it never crowds the album)
    photo.morph = v.morph;
    e.rare ||= { look: v.morph, firstAt: v.arrivedAt, seen: 1, photo: null };
    rareFirst = !e.rare.photo;
    if (rareFirst || quality > e.rare.photo.quality) e.rare.photo = { ...photo };
  }
  const first = e.photoCount === 0;
  const isBest = quality > e.bestQuality;
  e.photoCount++; state.stats.photos++;
  e.photos.push(photo);
  e.photos.sort((a, b) => b.quality - a.quality || b.at - a.at);
  const kept = e.photos.length <= T.photosKept || e.photos[e.photos.length - 1] !== photo;
  if (e.photos.length > T.photosKept) e.photos.length = T.photosKept;
  e.bestQuality = Math.max(e.bestQuality, quality);
  return { photo, first, isBest, kept, rareFirst };
}
/** The first photo of a species' rare look pays a bonus (coins by rarity and golden feathers). */
function rareBonus(state, bird, photo, t, events) {
  const reward = { coins: Math.round(T.rare.photoCoins * T.rarityCoin[bird.rarity - 1]), trinkets: 0, feathers: T.rare.photoFeathers };
  gain(state, reward);
  events.push({ type: 'rarePhoto', at: t, speciesId: bird.id, morph: photo.morph, photo, reward });
}
function discovery(state, bird, t, events) {
  const reward = { coins: Math.round(T.discoveryCoins * T.rarityCoin[bird.rarity - 1]), trinkets: 0, feathers: bird.rarity >= 4 ? 1 : 0 };
  gain(state, reward);
  events.push({ type: 'discovery', at: t, speciesId: bird.id, reward });
}
/**
 * The chance that this visit ends with the species' keepsake. 0 before its 2nd visit and within
 * keepsakeMinHours of its first home visit. Otherwise keepsakeBase[rarity] x setup x pity, where setup
 * rewards its favourite food and a favourite (upgraded) seat, and pity grows with DAYS since first seen.
 */
function keepsakeVisitChance(state, bird, v, t) {
  const e = state.journal[bird.id];
  if (!e || e.keepsakeAt || e.visits < 2 || e.firstSeenAt === null || t - e.firstSeenAt < T.keepsakeMinHours * HOUR) return 0;
  const f = keepsakeFactors(state, bird, { why: v.why, seedId: v.seedId, seat: v.spot === 'feeder' ? null : v.itemId, liked: v.liked }, t);
  return Math.min(1, T.keepsakeBase[bird.rarity - 1] * f.food * f.seat * f.pity);
}
/** The multipliers behind a keepsake roll (shared by the simulation and the keepsakeOdds helper). */
function keepsakeFactors(state, bird, { why, seedId, seat, liked }, t) {
  const e = state.journal[bird.id];
  const days = e && e.firstSeenAt !== null ? Math.max(0, (t - e.firstSeenAt) / DAY) : 0;
  const food = bird.night ? T.keepsakeFavFood   // v13: an owl comes for the night itself (the moths, the mice), always its favourite
    : (why === 'food' ? 1 : T.keepsakeSideDish) * (why === 'food' && seedId === bird.diet[0] ? T.keepsakeFavFood : 1);
  const seatMult = liked && seat ? T.keepsakeLikedSeat + T.keepsakeTier * tierOf(state, seat) : 1;
  const pity = 1 + T.keepsakePityPerDay * Math.max(0, days - T.keepsakePityDays);
  return { food, seat: seatMult, pity, days };
}
function depart(state, v, t, events, reason = 'left') {
  const i = state.visitors.indexOf(v);
  if (i < 0) return;
  state.visitors.splice(i, 1);
  const bird = BIRD_BY_ID[v.speciesId];
  state.cooldowns[bird.id] = t + T.revisitMs[bird.rarity - 1];
  const e = entry(state, bird.id);
  e.wore = { look: visitorLook(v), morph: v.morph || '' };   // for the railing, where it may rest a while (restingLook)
  // trail cam: an automatic snap of anybody the player did not photograph
  if (state.owned.trail_cam && v.photos === 0 && rnd(state) < ITEM_BY_ID.trail_cam.autoPhoto) {
    const pose = visitorPose(v, Math.floor((v.arrivedAt + t) / 2));
    const res = storePhoto(state, v, photoScore(state, bird, pose, rnd(state), true), pose, t, true);
    events.push({ type: 'autoPhoto', at: t, speciesId: bird.id, photo: res.photo, first: res.first, isBest: res.isBest });
    if (res.first) discovery(state, bird, t, events);
    if (res.rareFirst) rareBonus(state, bird, res.photo, t, events);
    chaseOnPhoto(state, v, res.photo, t, events);
    grantsOnPhoto(state, res.photo, t, events);
  }
  events.push({ type: 'birdLeft', at: t, speciesId: bird.id, visitorId: v.id, spot: v.spot, reason, ...(v.wanderer ? { wanderer: v.wanderer } : {}) });
  if (v.wanderer) chaseLeft(state, v, t, reason);
  if (state.gifts.length >= T.giftPileCap) {
    state.stats.giftsLost++;
    events.push({ type: 'giftPileFull', at: t, speciesId: bird.id });
  } else {
    const r = bird.rarity - 1;
    // a bird hurried off before its stay was up leaves a smaller gift (no farming by spooking or reshuffling)
    const share = Math.min(1, Math.max(T.cutShort, (t - v.arrivedAt) / Math.max(1, v.stay || (v.leaveAt - v.arrivedAt))));
    const mult = T.rarityCoin[r] * (v.why === 'food' || !v.why ? ITEM_BY_ID[v.seedId]?.giftMult || 1 : 1) * (v.liked ? T.likedGift : 1);
    // a full stay always leaves at least a coin; a cut-short one rounds by chance, so hurrying birds never earns more
    const rawCoins = between(state, T.coinBase) * mult * share;
    const coins = share < 1 ? Math.floor(rawCoins + rnd(state)) : Math.max(1, Math.round(rawCoins));
    const gift = { id: nextId(state, 'g'), speciesId: bird.id, at: t, coins, trinkets: 0, feathers: 0, keepsake: null, itemId: v.itemId };
    const early = state.stats.visits <= 3 && state.stats.trinketsEarned === 0 && !state.gifts.some(g => g.trinkets);
    if (early || rnd(state) < (T.trinketChance + itemPlay(state, v.itemId) + (v.liked ? T.likedTrinket : 0)) * share) {
      gift.trinkets = 1 + (rnd(state) < 0.2 * bird.rarity ? 1 : 0) + (bird.rarity >= 4 ? 1 : 0) + (early ? 1 : 0);
    }
    if (rnd(state) < T.featherChance[r] * share) gift.feathers = 1;
    if (v.morph && share >= 0.5) gift.feathers = Math.max(gift.feathers, 1);   // a rare-look bird that was not hurried off leaves a golden feather
    if (!e.keepsakeAt && !stayOf(state)) {                      // v14: keepsakes only come at home
      const chance = keepsakeVisitChance(state, bird, v, t) * share;
      if (chance > 0 && rnd(state) < chance) {
        e.keepsakeAt = t; e.keepsakeVisits = e.visits; gift.keepsake = bird.keepsake.id;
        events.push({ type: 'keepsake', at: t, speciesId: bird.id, keepsakeId: bird.keepsake.id });
      }
    }
    state.gifts.push(gift);
    events.push({ type: 'giftLeft', at: t, giftId: gift.id, speciesId: bird.id, coins: gift.coins, trinkets: gift.trinkets, feathers: gift.feathers, keepsake: gift.keepsake });
  }
}

// ───────────────────────────── v14: away from home ─────────────────────────────
/**
 * Leave home for a stay or an expedition. The birds on the porch see you off (they leave their gifts), the porch as it
 * is goes into state.homeStash, and home pauses until returnHome. `keepSpots`: the trip porch starts with the home
 * setup (else bare). `freezeSeed`: the feeder stays home with its seed as it is (an expedition takes no feeder).
 */
function leaveHome(state, t, events, { keepSpots = false, freezeSeed = false } = {}) {
  for (const v of state.visitors.slice()) depart(state, v, t, events, 'travel');
  state.waiting = [];
  state.homeStash = { spots: state.porch.spots.slice(), at: t };
  if (freezeSeed) { state.homeStash.seed = seedAmount(state, t); setSeed(state, 0, t); }
  if (!keepSpots) state.porch.spots = state.porch.spots.map(() => null);
  state.nextArrivalAt = null; state.nextNightAt = null;
}
/**
 * Come home: the birds at the trip porch leave their gifts, the home porch is set out as it was left, and everything
 * home pauses for (grant timers, a new porch's fame) picks up where it was.
 */
function returnHome(state, t, events, { wild = false } = {}) {
  const hs = state.homeStash;
  if (!hs) return;
  // a stream started at the trip porch ends with the trip (Monti: "capped by any travel time limits"); one on hold resumes
  if (state.channel.live && state.channel.live.region) endStream(state, t, events, 'tripOver');
  if (state.channel.live && state.channel.live.pausedAt != null) resumeStream(state, t);
  for (const v of state.visitors.slice()) depart(state, v, t, events, 'tripOver');
  state.waiting = [];
  const spots = hs.spots.slice(0, state.porch.spots.length);
  while (spots.length < state.porch.spots.length) spots.push(null);
  state.porch.spots = spots;
  if (typeof hs.seed === 'number' && state.porch.feeder.seedId) setSeed(state, Math.min(ITEM_BY_ID[state.porch.feeder.itemId].capacity, hs.seed), t);
  state.homeStash = null;
  // grants that waited move on by the time away: all of them after an expedition, the home-only ones after a stay
  const away = Math.max(0, t - hs.at), gr = state.grants;
  for (const g of gr.offers) if (wild || grantAtHomeOnly(g)) g.expiresAt += away;
  for (const g of gr.active) if (!g.done && (wild || grantAtHomeOnly(g))) g.expiresAt += away;
  if (wild && typeof gr.nextOfferAt === 'number') gr.nextOfferAt += away;
  if (state.openingUntil && hs.at < state.openingUntil - T.openingMs + T.newPorchDays * DAY) state.openingUntil += away;
  scheduleArrival(state, t);
}
/** A bird not on your list yet drops in soon after you arrive somewhere (unless one already has). */
function stayNewBird(state, t, events) {
  const st = stayOf(state);
  if (!st) return;
  st.firstNewAt = null;
  if (st.seen.some(id => !state.homeList.includes(id))) return;
  const night = porchTime(state, t) === 'night';
  const missing = BIRDS_IN[st.regionId].filter(b => !state.homeList.includes(b.id) && !isPresent(state, b.id));
  const fit = missing.filter(b => !!b.night === night);
  const pool = fit.length ? fit : missing;
  if (!pool.length) return;
  const bird = pickWeighted(state, pool, b => T.tripPickWeight[b.rarity - 1] * (st.guide && b.rarity >= 3 ? T.stay.rareBoost : 1) * Math.max(0.05, seasonMult(b, t)));
  if (bird.night) {
    const k = freeNightPerch(state);
    if (k >= 0) land(state, bird, 'night', { spot: 'night', perch: k, liked: false }, null, t, events);
    return;
  }
  const why = bird.diet.includes(state.porch.feeder.seedId) ? 'food' : 'local';
  const place = pickSpot(state, bird, why);
  if (place) land(state, bird, why, place, null, t, events);
  else state.waiting.unshift({ speciesId: bird.id, why, since: t, until: t + T.waitMs });   // no seat: first in line on the railing
}
const lengthOf = st => STAY_LENGTH_BY_ID[st.lengthId] || STAY_LENGTH_BY_ID['3h'];
/** Set off on a stay (startTrip, and a chase from v15): leave home, move the porch there, fill an empty feeder with mixed seed. */
function beginStay(state, { regionId, len, viewId, guide, setup, price }, now, events) {
  state.tripReturn = null;                                    // invites still unspent from the last trip stay kept (inviteHalves)
  const complete = !BIRDS_IN[regionId].some(b => !state.homeList.includes(b.id));
  leaveHome(state, now, events, { keepSpots: setup === 'home' });
  const f = state.porch.feeder, feeder = ITEM_BY_ID[f.itemId];   // an empty feeder is filled with free mixed seed when you get there
  if (seedAmount(state, now) <= 0 && feeder.accepts.includes('mixed_seed')) { f.seedId = 'mixed_seed'; setSeed(state, feeder.capacity, now); }
  state.trip = { kind: 'stay', regionId, viewId: pickViewId(regionId, viewId), lengthId: len.id, startedAt: now, endsAt: now + len.ms, cost: price.coins,
    guide, seen: [], invites: [], complete, firstNewAt: complete ? null : now + Math.round(between(state, T.stay.firstNewMs)) };
  scheduleArrival(state, now);
  events.push({ type: 'tripStarted', at: now, regionId, lengthId: len.id, cost: price.coins, price, guide, endsAt: now + len.ms });
}
/**
 * End a stay (at its end, or early with "Go home"): come home, give the invites earned and keep any left over. A full stay
 * earns its length's halves; going home early keeps only the full days stayed. Birds marked "Invite home" come first, in
 * the order they were marked; invites still left can go to any other new bird seen there (state.tripReturn) or be kept.
 */
function endStay(state, t, events, full) {
  const st = stayOf(state);
  if (!st) return null;
  const len = lengthOf(st);
  const stayed = Math.max(0, Math.min(t, st.endsAt) - st.startedAt);
  const earned = full ? len.halves : 2 * Math.floor(stayed / DAY);
  returnHome(state, t, events);
  const chase = endChase(state, st, t, events, full);   // v15: found the wanderer, or a dip
  let halves = Math.min(T.stay.lengths[T.stay.lengths.length - 1].halves * 2, state.inviteHalves + earned);
  const invited = [];
  for (const id of st.invites) {
    if (halves < 2) break;
    if (state.homeList.includes(id)) continue;
    state.homeList.push(id); invited.push(id); halves -= 2;
  }
  const dropped = st.invites.filter(id => !state.homeList.includes(id));
  state.inviteHalves = halves;
  const choices = st.seen.filter(id => !state.homeList.includes(id));
  let souvenir = null;
  if (full && st.complete) { souvenir = souvenirFor(chase ? Math.min(st.cost, stayPrice(state, st.regionId, len.id).coins) : st.cost); gain(state, souvenir); }   // a finished region pays back the fare (v15: of a chase, only the stay's part)
  state.tripReturn = halves >= 2 && choices.length ? { regionId: st.regionId, choices, at: t } : null;
  state.tripLog.push({ regionId: st.regionId, startedAt: st.startedAt, finishedAt: t, speciesId: invited[0] ?? null, invited: invited.slice(),
    sightings: st.seen.slice(), guide: !!st.guide, lengthId: len.id, early: !full, ...(chase ? { chaseId: chase.chaseId, chaseFound: chase.found } : {}) });
  state.stats.trips++;
  state.trip = null;
  scheduleArrival(state, t);
  const out = { regionId: st.regionId, invited, dropped, choices: state.tripReturn ? choices.slice() : [], early: !full, souvenir,
    invitesLeft: Math.floor(halves / 2), halves, sightings: st.seen.slice(), chase };
  events.push({ type: 'tripHome', at: t, ...out });
  return out;
}

// ───────────────────────────── v15: rare bird chases ─────────────────────────────
// A report names a bird you have seen at home that has turned up in another region where it doesn't belong
// (js/data/chases.js). A chase is a 3-hour or 1-day stay there (startChase): whether the bird shows is rolled when you
// set off, from the report's freshness, the stay's length, a tip-off and the observatory. It comes to the feeder, stays a
// good while and comes back while the stay lasts. The first sighting pays feathers (more for a bird+place found for the
// first time); a photo of 3 stars or more gets the record accepted (more feathers, once per bird and place). Missing it is
// a "dip": two in a row make the next chase of that bird sure.
function blankChases() { return { reports: [], nextReportAt: null, far: {}, dips: {}, log: [], observatory: 0 }; }
/** Chases (and the observatory) open after TUNING.chase.unlockTrips finished trips, like the expeditions. */
export function chasesUnlocked(state) { return !!state.homeRegion && (state.stats.trips || 0) >= T.chase.unlockTrips; }
const obsLevel = state => Math.max(0, Math.min(T.chase.observatory.feathers.length, Math.floor(state.chases.observatory || 0)));
function chaseMaxOpen(state) { const L = obsLevel(state); return T.chase.maxOpen + (L >= 3 ? 1 : 0) + (L >= 6 ? 1 : 0); }
/** Start the report clock once chases open (no random draw: it can run anywhere). */
function chaseClock(state, t) {
  const c = state.chases;
  if (c && c.nextReportAt === null && chasesUnlocked(state)) c.nextReportAt = t + T.chase.firstReportMs;
}
/** The wanderers that could be reported at t: birds seen at home, in their months at a place that is not home, not already reported or chased. */
export function chaseCandidates(state, t = state.lastTick) {
  const c = state.chases, m = monthOf(t);
  const busy = new Set(c.reports.map(r => CHASE_BY_ID[r.chaseId].speciesId));
  if (state.trip && state.trip.chase) busy.add(state.trip.chase.speciesId);
  // any bird in the wrong place is news to anyone, your own home included (Monti 2026-12-27)
  return CHASES.filter(d => d.months.includes(m) && !busy.has(d.speciesId));
}
function postReport(state, t, events) {
  const c = state.chases, L = obsLevel(state), O = T.chase.observatory;
  c.nextReportAt = t + Math.round(between(state, T.chase.reportGapMs) * (1 - O.gapPerLevel * L));
  if (c.reports.length >= chaseMaxOpen(state)) return;
  const pool = chaseCandidates(state, t);
  if (!pool.length) return;
  const def = pickWeighted(state, pool, d => (c.far[d.id] ? 1 : 2));   // a bird+place not on the "Far from home" list yet weighs double
  const r = { id: nextId(state, 'r'), chaseId: def.id, postedAt: t, expiresAt: t + Math.round(between(state, T.chase.reportMs) + O.dayPerLevel * L) };
  if (def.regionId === state.homeRegion) {   // reported near you: whether and when it drops in at your porch is rolled now
    const roll = rnd(state), share = between(state, [0.02, 0.5]);
    const at = roll < T.chase.home.chance + O.chancePerLevel * L ? byDay(state, t + Math.round((r.expiresAt - t) * share), r.expiresAt) : null;
    r.home = true; r.showAt = at; r.foundAt = null;
  }
  c.reports.push(r);
  events.push({ type: 'chaseReported', at: t, reportId: r.id, chaseId: def.id, speciesId: def.speciesId, regionId: def.regionId, expiresAt: r.expiresAt });
}
function expireReports(state, t, events) {
  const c = state.chases;
  for (const r of c.reports.filter(x => x.expiresAt <= t)) events.push({ type: 'chaseGone', at: t, reportId: r.id, chaseId: r.chaseId, speciesId: CHASE_BY_ID[r.chaseId].speciesId });
  c.reports = c.reports.filter(x => x.expiresAt > t);
}
/** The chance (0..1) that the bird of `report` shows on a chase of `lengthId` set off at `now`, with or without a tip-off. */
export function chaseChance(state, report, lengthId, tip = false, now = state.lastTick) {
  const def = report && CHASE_BY_ID[report.chaseId];
  if (!def || !T.chase.chance[lengthId]) return 0;
  if (chaseInDark(state, lengthId, now)) return 0;   // over before first light: it is roosting somewhere in the dark
  if ((state.chases.dips[def.id] || 0) >= T.chase.sureAfterDips) return 1;
  const age = Math.min(1, Math.max(0, (now - report.postedAt) / Math.max(1, report.expiresAt - report.postedAt)));
  return Math.min(T.chase.chanceMax, T.chase.chance[lengthId] * (1 - T.chase.stale * age) + (tip ? T.chase.tip.chance : 0) + T.chase.observatory.chancePerLevel * obsLevel(state));
}
/** Coins a tip-off from a local birder costs. */
export function chaseTipCoins(state) { return round5(T.chase.tip.coins * (1 - T.chase.observatory.tipPerLevel * obsLevel(state))); }
/** What a chase costs: {coins} = the stay's fare + the short-notice part (+ the tip-off). null for a length chases don't offer. */
export function chasePrice(state, report, lengthId, tip = false) {
  const def = report && CHASE_BY_ID[report.chaseId];
  if (!def || !T.chase.lengths.includes(lengthId) || !state.homeRegion || def.regionId === state.homeRegion) return null;
  const stay = stayPrice(state, def.regionId, lengthId);
  return { coins: stay.coins + round5(T.chase.notice.base + T.chase.notice.perDist * tripDistance(state, def.regionId)) + (tip ? chaseTipCoins(state) : 0) };
}
/** The wanderer drops in at the trip porch (it waits a few minutes when every seat is taken). */
function chaseShow(state, t, events) {
  const st = stayOf(state), ch = st && st.chase;
  if (!ch) return;
  ch.showAt = null;
  const bird = BIRD_BY_ID[ch.speciesId], def = CHASE_BY_ID[ch.chaseId];
  const why = bird.diet.includes(state.porch.feeder.seedId) ? 'food' : 'local';
  const place = isPresent(state, bird.id) ? null : pickSpot(state, bird, why) || makeRoom(state, bird, why, t, events);
  if (!place) { const at = chaseRetryAt(st, t); ch.showAt = at === null ? null : byDay(state, at, st.endsAt); return; }   // one of its own kind is in the way: it waits nearby
  land(state, bird, why, place, 'chase', t, events, def.form || '');   // a phase: no rare plumage on top of a rarity
  const v = state.visitors[state.visitors.length - 1];
  v.wanderer = def.id;
  v.stay = Math.round(between(state, T.chase.stayMs)); v.leaveAt = t + v.stay;
  const again = !!ch.foundAt;
  if (!again) {
    ch.foundAt = t;
    const c = state.chases, f = (c.far[def.id] ||= { firstAt: t, finds: 0, accepted: false, acceptedAt: null, photo: null });
    f.finds++;
    delete c.dips[def.id];
    const reward = { coins: 0, trinkets: 0, feathers: chaseFindFeathers(state, def, f.finds === 1, st.cost) };
    gain(state, reward);
    events.push({ type: 'wandererFound', at: t, chaseId: def.id, speciesId: bird.id, regionId: def.regionId, visitorId: v.id, first: f.finds === 1, reward });
  }
  events.push({ type: 'wandererArrived', at: t, chaseId: def.id, speciesId: bird.id, regionId: def.regionId, visitorId: v.id, leaveAt: v.leaveAt, again });
}
/** v15: a bird reported near you drops in at your own porch (no trip, no fare); while you're away it tries again later. */
function homeWanderShow(state, t, events) {
  for (const r of state.chases.reports.filter(x => x.showAt != null && x.showAt <= t)) {
    r.showAt = null;
    const def = CHASE_BY_ID[r.chaseId];
    if (def.regionId !== state.homeRegion || r.expiresAt <= t) continue;   // you moved house: the porch it was near is not yours now
    if (state.homeStash || state.expedition) { const at = t + T.chase.home.awayRetryMs; r.showAt = at < r.expiresAt ? byDay(state, at, r.expiresAt) : null; continue; }
    const bird = BIRD_BY_ID[def.speciesId];
    const why = bird.diet.includes(state.porch.feeder.seedId) ? 'food' : 'local';
    const place = isPresent(state, bird.id) ? null : pickSpot(state, bird, why) || makeRoom(state, bird, why, t, events);
    if (!place) { const at = t + T.chase.seatWaitMs; r.showAt = at < r.expiresAt ? byDay(state, at, r.expiresAt) : null; continue; }
    land(state, bird, why, place, 'chase', t, events, def.form || '');
    const v = state.visitors[state.visitors.length - 1];
    v.wanderer = def.id;
    v.stay = Math.round(between(state, T.chase.stayMs)); v.leaveAt = t + v.stay;
    const again = !!r.foundAt;
    if (!again) {
      r.foundAt = t;
      const c = state.chases, f = (c.far[def.id] ||= { firstAt: t, finds: 0, accepted: false, acceptedAt: null, photo: null });
      f.finds++;
      const reward = { coins: 0, trinkets: 0, feathers: f.finds === 1 ? T.chase.home.firstFeathers : T.chase.home.repeatFeathers };
      gain(state, reward);
      events.push({ type: 'wandererFound', at: t, chaseId: def.id, speciesId: bird.id, regionId: def.regionId, visitorId: v.id, first: f.finds === 1, reward, home: true });
    }
    events.push({ type: 'wandererArrived', at: t, chaseId: def.id, speciesId: bird.id, regionId: def.regionId, visitorId: v.id, leaveAt: v.leaveAt, again, home: true });
  }
}
/** The wanderer left: it comes back a while later, as long as the stay lasts (or, at home, while its report is open). */
function chaseLeft(state, v, t, reason) {
  const r = !stayOf(state) && state.chases.reports.find(x => x.home && x.chaseId === v.wanderer && CHASE_BY_ID[x.chaseId].regionId === state.homeRegion);
  if (r) { if (reason !== 'moved') { const at = byDay(state, t + Math.round(between(state, T.chase.home.returnMs)), r.expiresAt); r.showAt = at !== null && at < r.expiresAt ? at : null; } return; }
  const st = stayOf(state), ch = st && st.chase;
  if (!ch || ch.chaseId !== v.wanderer || reason === 'tripOver' || reason === 'travel') return;
  const at = byDay(state, t + Math.round(between(state, T.chase.returnMs)), st.endsAt);
  ch.showAt = at !== null && at < st.endsAt ? at : null;
}
/** v15: what finding a wanderer pays: a first find at a place x2 its feathers, a repeat by the fare paid; + observatory level. */
export function chaseFindFeathers(state, def, first, fareCoins) {
  const base = first ? def.feathers * T.chase.firstMult : Math.max(T.chase.repeatMin, Math.round(Math.max(0, fareCoins || 0) / T.chase.repeatPerCoins));
  return base + T.chase.observatory.feathersPerLevel * obsLevel(state);
}
/** v15: every seat is taken when the wanderer comes: the commonest ordinary visitors make way (up to 3), then it takes a seat. */
function makeRoom(state, bird, why, t, events) {
  const movable = state.visitors.filter(v => !v.wanderer && !v.morph && !BIRD_BY_ID[v.speciesId].night)
    .sort((a, b) => BIRD_BY_ID[a.speciesId].rarity - BIRD_BY_ID[b.speciesId].rarity || a.arrivedAt - b.arrivedAt);
  for (const v of movable.slice(0, 3)) {
    depart(state, v, t, events, 'left');
    const place = pickSpot(state, bird, why);
    if (place) return place;
  }
  return null;
}
/** v15: the next try when the wanderer can't come down yet: 10 minutes on, or, near the end, sooner so it still shows. */
function chaseRetryAt(st, t) {
  const at = t + T.chase.seatWaitMs;
  if (at < st.endsAt) return at;
  const late = t + Math.floor((st.endsAt - t) / 2);
  return late > t && late < st.endsAt ? late : null;
}
/** v15: a wanderer is a day bird: a time that falls at night moves to first light; null if that is not before `endBy`. */
function byDay(state, at, endBy) {
  if (porchTime(state, at) !== 'night') return at;
  let x = at;
  for (let i = 0; i < 4 && porchTime(state, x) === 'night'; i++) { const n = nextBandAt(state, x); if (n === null) return at; x = n; }
  return x + T.chase.dawnMs < endBy ? x + T.chase.dawnMs : null;
}
/** v15: when a wanderer that will show first comes: a share of the first hours, in daylight (before dark if dark comes first). */
function firstShowAt(state, now, len, share) {
  const at = byDay(state, now + Math.round(Math.min(len.ms, T.chase.showCapMs) * share), now + len.ms);
  if (at !== null || porchTime(state, now) === 'night') return at;
  let dark = now;
  for (let i = 0; i < 4 && porchTime(state, dark) !== 'night'; i++) { const n = nextBandAt(state, dark); if (n === null) return null; dark = n; }
  return now + Math.round((dark - now) * share);
}
/** v15: true when a chase of `lengthId` set off at `now` would be over before first light (a short chase after dark). */
export function chaseInDark(state, lengthId, now = state.lastTick) {
  const len = STAY_LENGTH_BY_ID[lengthId];
  return !!len && byDay(state, now, now + len.ms) === null;
}
/** A photo of a wanderer: the best is kept on its "Far from home" entry, and 3 stars or more gets the record accepted. */
function chaseOnPhoto(state, v, photo, t, events) {
  const f = v.wanderer && state.chases.far[v.wanderer];
  if (!f) return null;
  const def = CHASE_BY_ID[v.wanderer];
  photo.far = def.id;
  if (!f.photo || photo.quality > f.photo.quality) f.photo = { ...photo };
  if (f.accepted || photo.quality < T.chase.recordQuality) return null;
  f.accepted = true; f.acceptedAt = t;
  const reward = { coins: 0, trinkets: 0, feathers: def.regionId === state.homeRegion && !stayOf(state) ? T.chase.home.recordFeathers : T.chase.recordFeathers };
  gain(state, reward);
  const ev = { type: 'recordAccepted', at: t, chaseId: def.id, speciesId: def.speciesId, regionId: def.regionId, quality: photo.quality, reward };
  events.push(ev);
  return ev;
}
/** End of a chase stay: found it, or a dip (two in a row make the next chase of that bird sure). */
function endChase(state, st, t, events, full) {
  const ch = st.chase;
  if (!ch) return null;
  const c = state.chases, def = CHASE_BY_ID[ch.chaseId], found = !!ch.foundAt;
  // a miss is a dip: at the end of the stay, or going home once its hours were over with no sign of it (earlier is not)
  const settled = full || (ch.showAt === null && t > st.startedAt + Math.min(lengthOf(st).ms, T.chase.showCapMs) * T.chase.showMs[1]);
  if (found) delete c.dips[def.id]; else if (settled) c.dips[def.id] = (c.dips[def.id] || 0) + 1;
  const dips = c.dips[def.id] || 0;
  c.log.push({ chaseId: def.id, startedAt: st.startedAt, endedAt: t, lengthId: st.lengthId, tip: !!ch.tip, found, early: !full });
  if (c.log.length > T.chase.logMax) c.log.splice(0, c.log.length - T.chase.logMax);
  const out = { chaseId: def.id, speciesId: def.speciesId, regionId: def.regionId, found, first: found && c.far[def.id].finds === 1, accepted: !!c.far[def.id]?.accepted,
    dips, dipped: !found && settled, sureNext: dips >= T.chase.sureAfterDips };
  events.push({ type: 'chaseOver', at: t, ...out });
  return out;
}
/** The observatory's next level: {level, name, note, price: {feathers, coins}}, or null at the top. */
export function observatoryNext(state) {
  const L = obsLevel(state), O = T.chase.observatory;
  if (L >= O.feathers.length) return null;
  return { ...OBSERVATORY_LEVELS[L], price: { coins: O.coins[L], feathers: O.feathers[L] } };
}
/** The Bird Observatory for screens: level, what it does now and what the next level costs and does. */
export function observatoryInfo(state) {
  const L = obsLevel(state), O = T.chase.observatory, max = O.feathers.length;
  const at = lv => ({ reportEveryDays: T.chase.reportGapMs.map(x => x * (1 - O.gapPerLevel * lv) / DAY), reportDays: T.chase.reportMs.map(x => (x + O.dayPerLevel * lv) / DAY),
    chanceBonus: O.chancePerLevel * lv, tipCoins: round5(T.chase.tip.coins * (1 - O.tipPerLevel * lv)), findBonus: O.feathersPerLevel * lv, maxOpen: T.chase.maxOpen + (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) });
  const next = observatoryNext(state);
  return { unlocked: chasesUnlocked(state), level: L, max, levels: OBSERVATORY_LEVELS.map(x => ({ ...x, built: x.level <= L })), now: at(L),
    next: next ? { ...next, effects: at(L + 1), affordable: canAfford(state, next.price) } : null };
}
/**
 * Rare bird chases for screens: {unlocked, tripsNeeded, reports: [row], nextReportAt, quiet (no wanderer is about this
 * month for this player), farCount, dips}. A report row: {id, chaseId, chase (the data entry), speciesId, regionId,
 * viewId, postedAt, expiresAt, remainingMs, firstFind (not on the "Far from home" list yet), feathers (what finding it
 * pays), sure, lengths: [{id, name, ms, price, chance, affordable, tip: {price, chance, affordable}}], available, reason}.
 * `reason`: null, 'trip_in_progress', 'expedition_in_progress', 'cannot_afford' or 'home_region' (you moved there).
 */
export function chaseStatus(state, now = state.lastTick) {
  const c = state.chases, unlocked = chasesUnlocked(state);
  const busy = state.trip ? 'trip_in_progress' : state.expedition ? 'expedition_in_progress' : null;
  const reports = c.reports.filter(r => r.expiresAt > now).map(r => {
    const def = CHASE_BY_ID[r.chaseId];
    const lengths = T.chase.lengths.map(id => {
      const len = STAY_LENGTH_BY_ID[id];
      const price = chasePrice(state, r, id), tipPrice = chasePrice(state, r, id, true);
      const first = !c.far[def.id];
      return { id, name: len.name, ms: len.ms, price, chance: chaseChance(state, r, id, false, now), affordable: !!price && canAfford(state, price), dark: chaseInDark(state, id, now),
        feathers: chaseFindFeathers(state, def, first, price ? price.coins : 0),
        tip: { price: tipPrice, chance: chaseChance(state, r, id, true, now), affordable: !!tipPrice && canAfford(state, tipPrice), feathers: chaseFindFeathers(state, def, first, tipPrice ? tipPrice.coins : 0) } };
    });
    const home = def.regionId === state.homeRegion;
    const reason = home ? 'home_region' : busy || (lengths.some(l => l.affordable) ? null : 'cannot_afford');
    return { id: r.id, chaseId: def.id, chase: def, speciesId: def.speciesId, regionId: def.regionId, viewId: def.viewId, postedAt: r.postedAt, expiresAt: r.expiresAt,
      remainingMs: Math.max(0, r.expiresAt - now), firstFind: !c.far[def.id], accepted: !!c.far[def.id]?.accepted, feathers: home ? (c.far[def.id] ? T.chase.home.repeatFeathers : T.chase.home.firstFeathers) : Math.min(...lengths.map(l => l.feathers)),
      home, homeFound: home && !!r.foundAt, recordFeathers: home ? T.chase.home.recordFeathers : T.chase.recordFeathers,
      sure: (c.dips[def.id] || 0) >= T.chase.sureAfterDips, lengths, available: !reason, reason };
  });
  return { unlocked, tripsNeeded: Math.max(0, T.chase.unlockTrips - (state.stats.trips || 0)), reports, nextReportAt: c.nextReportAt,
    quiet: unlocked && !chaseCandidates(state, now).length && !reports.length,
    anyEver: CHASES.some(d => d.regionId !== state.homeRegion),
    reachable: CHASES.filter(d => d.regionId !== state.homeRegion).length, farCount: Object.keys(c.far).filter(id => CHASE_BY_ID[id] && CHASE_BY_ID[id].regionId !== state.homeRegion).length, total: CHASES.length,
    recordFeathers: T.chase.recordFeathers, recordQuality: T.chase.recordQuality, dips: { ...c.dips } };
}
/** The "Far from home" list: one row per bird and place found, newest first: {chaseId, chase, speciesId, regionId, firstAt, finds, accepted, acceptedAt, photo}. */
export function farFromHome(state, speciesId = null) {
  return Object.entries(state.chases.far).filter(([id]) => CHASE_BY_ID[id] && (!speciesId || CHASE_BY_ID[id].speciesId === speciesId))
    .map(([id, f]) => ({ chaseId: id, chase: CHASE_BY_ID[id], speciesId: CHASE_BY_ID[id].speciesId, regionId: CHASE_BY_ID[id].regionId, ...f }))
    .sort((a, b) => b.firstAt - a.firstAt);
}
/** The chase on the stay under way, for screens: {chaseId, chase, speciesId, regionId, found, foundAt, here (the visitor, if it is at the porch now), tip, sure}, or null. */
export function chaseOfTrip(state) {
  const st = stayOf(state), ch = st && st.chase;
  if (!ch) return null;
  const here = state.visitors.find(v => v.wanderer === ch.chaseId) || null;
  return { chaseId: ch.chaseId, chase: CHASE_BY_ID[ch.chaseId], speciesId: ch.speciesId, regionId: st.regionId, found: !!ch.foundAt, foundAt: ch.foundAt,
    here: here ? { visitorId: here.id, leaveAt: here.leaveAt } : null, tip: !!ch.tip, sure: !!ch.sure, accepted: !!state.chases.far[ch.chaseId]?.accepted,
    // no sign of it once the hours it would have come in are over (it is not coming this time)
    noSign: !ch.foundAt && ch.showAt === null && state.lastTick > st.startedAt + Math.min(lengthOf(st).ms, T.chase.showCapMs) * T.chase.showMs[1] };
}
function migrateChases(saved, s, num) {
  const c = saved.chases && typeof saved.chases === 'object' && !Array.isArray(saved.chases) ? saved.chases : {};
  const out = blankChases();
  const L = T.chase.observatory.feathers.length;
  out.observatory = Math.max(0, Math.min(L, Math.floor(num(c.observatory))));
  const seen = new Set();
  out.reports = (Array.isArray(c.reports) ? c.reports : []).filter(r => r && CHASE_BY_ID[r.chaseId] && typeof r.id === 'string' && !seen.has(CHASE_BY_ID[r.chaseId].speciesId) && seen.add(CHASE_BY_ID[r.chaseId].speciesId))
    .map(r => {
      const o = { id: r.id, chaseId: r.chaseId, postedAt: Math.floor(num(r.postedAt, s.lastTick)), expiresAt: Math.floor(num(r.expiresAt, s.lastTick)) };
      if (r.home === true) { o.home = true; o.showAt = r.showAt == null ? null : Math.floor(num(r.showAt, s.lastTick)); o.foundAt = r.foundAt == null ? null : Math.floor(num(r.foundAt, s.lastTick)); }
      return o;
    });
  if (c.far && typeof c.far === 'object') for (const [id, f] of Object.entries(c.far)) {
    if (!CHASE_BY_ID[id] || !f || typeof f !== 'object') continue;
    out.far[id] = { firstAt: Math.floor(num(f.firstAt, s.lastTick)), finds: Math.max(1, Math.floor(num(f.finds, 1))), accepted: f.accepted === true,
      acceptedAt: f.accepted === true ? Math.floor(num(f.acceptedAt, s.lastTick)) : null,
      photo: f.photo && typeof f.photo === 'object' && f.photo.speciesId === CHASE_BY_ID[id].speciesId ? f.photo : null };
  }
  if (c.dips && typeof c.dips === 'object') for (const [id, n] of Object.entries(c.dips)) if (CHASE_BY_ID[id] && num(n) > 0) out.dips[id] = Math.floor(num(n));
  out.log = (Array.isArray(c.log) ? c.log : []).filter(x => x && CHASE_BY_ID[x.chaseId]).slice(-T.chase.logMax);
  out.nextReportAt = c.nextReportAt === null || c.nextReportAt === undefined ? null : Math.floor(num(c.nextReportAt, s.lastTick));
  s.chases = out;
  // a chase stay needs its chase to be one we know (an unknown one is an ordinary stay)
  const ch = s.trip && s.trip.kind === 'stay' && saved.trip && typeof saved.trip === 'object' ? saved.trip.chase : null;   // the stay's own migrate keeps only its fields
  if (ch !== undefined && ch !== null) {
    const def = typeof ch === 'object' ? CHASE_BY_ID[ch.chaseId] : null;
    s.trip.chase = def && def.regionId === s.trip.regionId ? { reportId: String(ch.reportId || ''), chaseId: def.id, speciesId: def.speciesId, tip: !!ch.tip,
      chance: Math.max(0, Math.min(1, num(ch.chance))), sure: !!ch.sure, showAt: ch.showAt === null || ch.showAt === undefined ? null : Math.floor(num(ch.showAt, s.lastTick)),
      foundAt: ch.foundAt === null || ch.foundAt === undefined ? null : Math.floor(num(ch.foundAt, s.lastTick)) } : null;
    if (!s.trip.chase) delete s.trip.chase;
  }
  if (out.nextReportAt === null) chaseClock(s, s.lastTick);
}

// ───────────────────────────── advance ─────────────────────────────
const onAir = state => !!(state.channel.started && state.channel.live && state.channel.live.pausedAt == null && state.channel.live.birds.length);
function footageNeed(state) {
  if (!onAir(state) || grantsAllPaused(state)) return null;
  let need = null;
  for (const g of state.grants.active) if (g.type === 'footage' && !g.done) need = need === null ? g.goal - g.progress : Math.min(need, g.goal - g.progress);
  return need;
}
function nextEvent(state) {
  let best = null;
  const offer = (t, kind, ref) => { if (t !== null && t !== undefined && (best === null || t < best.t)) best = { t, kind, ref }; };
  for (const v of state.visitors) offer(v.leaveAt, 'leave', v);
  offer(seedEmptyAt(state), 'empty');
  offer(state.nextArrivalAt, 'arrive');
  offer(state.nextNightAt, 'nightArrive');                   // v13: the owls' own draw
  offer(nextBandAt(state, state.lastTick), 'band');          // v13: dusk, night, dawn, day: the rates change
  const trip = state.trip;
  if (trip && trip.kind === 'stay') {
    if (state.homeStash) { offer(trip.firstNewAt, 'stayNew'); offer(trip.endsAt, 'stayEnd'); if (trip.chase) offer(trip.chase.showAt, 'chaseShow'); }
  } else if (trip && !trip.ready) {                            // a trip planned before v14
    if (trip.plan.length) offer(trip.plan[0].at, 'sighting');
    offer(trip.endsAt, 'tripEnd');
  }
  const exp = state.expedition;
  if (exp && !exp.ready) {
    if (exp.plan.length) offer(exp.plan[0].at, 'expSighting');
    offer(exp.endsAt, 'expEnd');
  }
  const need = footageNeed(state);
  if (need !== null) offer(state.lastTick + need, 'footage');
  if (!grantsAllPaused(state)) offer(state.grants.nextOfferAt, 'grant');   // 1.29.0: grants carry on during a stay (home-only ones wait), all wait on an expedition
  offer(nextMonthAt(state.lastTick), 'month');               // the calendar turns a page (v12): migrants come and go
  const ch = state.chases;                                   // v15: rare bird news comes in and goes stale
  offer(ch.nextReportAt, 'chaseReport');
  for (const r of ch.reports) { offer(r.expiresAt, 'chaseExpire'); if (r.showAt != null) offer(r.showAt, 'homeWander'); }
  const L = state.channel.live;
  if (L && L.pausedAt == null) {
    offer(L.nextAt, 'streamArrive');
    for (const b of L.birds) { offer(b.until, 'streamLeave'); offer(b.hopAt, 'streamHop'); }
    offer(streamSpotEmptyAt(L), 'streamSpot');
    if (!L.birds.length && L.quietFrom != null) offer(L.quietFrom + streamQuietMs(L), 'streamQuiet');
    offer(L.scrapsAt, 'streamScraps');
    offer(L.startedAt + T.stream.maxMs, 'streamCap');
    offer(L.critAt, 'streamCritter');
    if (L.crit) offer(L.crit.until, 'streamCritterGo');
  }
  return best;
}
/**
 * A new calendar month (v12). When a migrant's share of the month changes for a bird that could visit, the next arrival is
 * redrawn from the new rates (arrivals are memoryless, so that is exact). When the home region's season changes, a
 * `seasonTurned` event says so.
 */
function monthTurns(state, t, events) {
  const before = t - 1;
  if (porchList(state).some(id => MIGRANT_MONTHS[id] && canCome(state, id) && MIGRANT_MONTHS[id][monthOf(before)] !== MIGRANT_MONTHS[id][monthOf(t)])) scheduleArrival(state, t);
  const was = seasonOf(state.homeRegion, before), now = seasonOf(state.homeRegion, t);
  if (was !== now) events.push({ type: 'seasonTurned', at: t, regionId: state.homeRegion, season: now, from: was });
}
function accrue(state, dt) {
  if (dt <= 0 || !onAir(state)) return;
  state.channel.footageMs += dt;
  if (!grantsAllPaused(state)) for (const g of state.grants.active) if (g.type === 'footage' && !g.done) g.progress = Math.min(g.goal, g.progress + dt);
}
function sync(state, t) {
  state.porch.feeder.amount = seedAmount(state, t);
  state.channel.unclaimed = channelUnclaimed(state);
}
function blankRecap(from, to) {
  return { from, to, visitCount: 0, visits: {}, newSpecies: [], coins: 0, trinkets: 0, feathers: 0, keepsakes: [], autoPhotos: [], giftsLost: 0, seedEmpty: false, sightings: [], tripReady: false, expeditionSightings: [], expeditionReady: false, milestones: [], grantsCompleted: [], subscribersGained: 0, streams: [],
    streamGuests: 0, streamSpecies: {}, streamClips: [], onAir: null, rareVisits: [], migrantsBack: [], season: null, staySightings: [], tripHome: null, awayVisitCount: 0,
    chaseReports: [], wanderers: [], records: [] };
}
function addToRecap(r, events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'birdArrived': r.visitCount++; if (ev.away) r.awayVisitCount = (r.awayVisitCount || 0) + 1; r.visits[ev.speciesId] = (r.visits[ev.speciesId] || 0) + 1; break;
      case 'newSpecies': if (!r.newSpecies.includes(ev.speciesId)) r.newSpecies.push(ev.speciesId); break;
      case 'giftLeft': r.coins += ev.coins; r.trinkets += ev.trinkets; r.feathers += ev.feathers; break;
      case 'keepsake': r.keepsakes.push(ev.speciesId); break;
      case 'autoPhoto': r.autoPhotos.push({ speciesId: ev.speciesId, quality: ev.photo.quality }); break;
      case 'giftPileFull': r.giftsLost++; break;
      case 'seedEmpty': r.seedEmpty = true; break;
      case 'tripSighting': r.sightings.push(ev.speciesId); break;
      case 'tripReady': r.tripReady = true; break;
      case 'staySighting': if (ev.isNew && !(r.staySightings ||= []).includes(ev.speciesId)) r.staySightings.push(ev.speciesId); break;   // v14
      case 'tripHome': r.tripHome = { regionId: ev.regionId, invited: ev.invited.slice(), dropped: ev.dropped.slice(), choices: ev.choices.slice(), sightings: ev.sightings.slice(), early: ev.early, souvenir: ev.souvenir, invitesLeft: ev.invitesLeft, halves: ev.halves, chase: ev.chase || null }; break;
      case 'expeditionSighting': (r.expeditionSightings ||= []).push(ev.speciesId); break;
      case 'expeditionReady': r.expeditionReady = true; break;
      case 'milestone': r.milestones.push(ev.subscribers); break;
      case 'rareArrived': (r.rareVisits ||= []).push({ speciesId: ev.speciesId, morph: ev.morph, first: ev.first }); break;
      case 'chaseReported': (r.chaseReports ||= []).push({ chaseId: ev.chaseId, speciesId: ev.speciesId, regionId: ev.regionId }); break;   // v15
      case 'wandererFound': (r.wanderers ||= []).push({ chaseId: ev.chaseId, speciesId: ev.speciesId, regionId: ev.regionId, first: ev.first, feathers: ev.reward.feathers }); r.feathers += ev.reward.feathers; break;
      case 'recordAccepted': (r.records ||= []).push({ chaseId: ev.chaseId, speciesId: ev.speciesId, regionId: ev.regionId, feathers: ev.reward.feathers }); r.feathers += ev.reward.feathers; break;
      case 'migrantBack': if (!(r.migrantsBack ||= []).includes(ev.speciesId)) r.migrantsBack.push(ev.speciesId); break;
      case 'seasonTurned': r.season = ev.season; break;
      case 'grantComplete': r.grantsCompleted.push(ev.grantId); break;
      case 'streamGuest': r.streamGuests = (r.streamGuests || 0) + 1; (r.streamSpecies ||= {})[ev.speciesId] = (r.streamSpecies[ev.speciesId] || 0) + 1; break;
      case 'streamClip': (r.streamClips ||= []).push({ ...ev.clip }); r.streamClips.sort((a, b) => b.score - a.score || a.at - b.at); if (r.streamClips.length > 3) r.streamClips.length = 3; break;
      case 'streamEnded': (r.streams ||= []).push({ id: ev.recap.id, endedAt: ev.at, peak: ev.recap.peak, guestCount: ev.recap.guestCount, durationMs: ev.recap.durationMs, coins: ev.recap.coins, bonus: ev.recap.bonus.coins, total: ev.recap.total, feathers: ev.recap.bonus.feathers, bestClip: ev.recap.bestClip, stage: ev.recap.stage, reason: ev.recap.reason, region: ev.recap.region || null }); break;
    }
  }
}
const recapHasNews = r => r.visitCount > 0 || (r.chaseReports || []).length > 0 || (r.wanderers || []).length > 0 || (r.records || []).length > 0 || !!r.tripHome || (r.staySightings || []).length > 0 || (r.rareVisits || []).length > 0 || !!r.season || r.coins > 0 || r.sightings.length > 0 || r.tripReady || (r.expeditionSightings || []).length > 0 || !!r.expeditionReady || r.seedEmpty || r.grantsCompleted.length > 0 || r.milestones.length > 0 || (r.streams || []).length > 0 || (r.streamGuests || 0) > 0;

/**
 * Simulate everything from state.lastTick to `now`, mutating state. Returns the events that happened.
 * When the gap is TUNING.awayMs or longer the step counts as "away": the events are folded into
 * state.away (the "while you were away" recap) and only `tripReady` / `expeditionReady` and one `awayRecap` event are returned.
 */
export function advance(state, now) {
  now = Math.floor(now);
  if (!(now > state.lastTick)) return [];
  if (!state.createdAt) state.createdAt = now;
  const from = state.lastTick;
  const events = [];
  const subsBefore = state.channel.subscribers;
  if (state.homeRegion) {
    chaseClock(state, state.lastTick);
    for (let guard = 0; guard < 500000; guard++) {
      const nx = nextEvent(state);
      if (!nx || nx.t > now) break;
      const t = Math.max(nx.t, state.lastTick);
      // read before the clock moves on: both can fall on this very moment, together (8 PM in New York is 0:00 UTC) or with another event
      const bandAt = nextBandAt(state, state.lastTick), monthAt = nextMonthAt(state.lastTick);
      accrue(state, t - state.lastTick);
      state.lastTick = t;
      switch (nx.kind) {
        case 'leave': depart(state, nx.ref, t, events); seatWaiting(state, t, events); break;
        case 'empty': {
          const seedId = state.porch.feeder.seedId;
          setSeed(state, 0, t); state.nextArrivalAt = null;
          events.push({ type: 'seedEmpty', at: t, seedId });
          break;
        }
        case 'arrive': arrive(state, t, events); break;
        case 'nightArrive': arriveNight(state, t, events); break;
        case 'sighting': {
          const s = state.trip.plan.shift();
          state.trip.sightings.push(s.speciesId);
          const e = entry(state, s.speciesId);
          if (!e.seenAway) { e.seenAway = true; e.firstSeenAwayAt = t; }
          events.push({ type: 'tripSighting', at: t, regionId: state.trip.regionId, speciesId: s.speciesId, isNew: !state.homeList.includes(s.speciesId) });
          break;
        }
        case 'tripEnd': state.trip.ready = true; events.push({ type: 'tripReady', at: t, regionId: state.trip.regionId }); break;
        case 'expSighting': {
          const x = state.expedition, p = x.plan.shift();
          x.sightings.push(p.speciesId);
          events.push({ type: 'expeditionSighting', at: t, expeditionId: x.expeditionId, speciesId: p.speciesId, isNew: state.expeditions[x.expeditionId].found[p.speciesId] === undefined });
          break;
        }
        case 'expEnd':
          state.expedition.ready = true;
          if (state.expedition.away) returnHome(state, t, events, { wild: true });   // v14: back from the wilderness, home picks up where it was
          events.push({ type: 'expeditionReady', at: t, expeditionId: state.expedition.expeditionId });
          break;
        case 'stayNew': stayNewBird(state, t, events); break;
        case 'stayEnd': endStay(state, t, events, true); chaseClock(state, t); break;
        case 'chaseShow': chaseShow(state, t, events); break;
        case 'chaseReport': postReport(state, t, events); break;
        case 'chaseExpire': expireReports(state, t, events); break;
        case 'homeWander': homeWanderShow(state, t, events); break;
        case 'footage': for (const g of state.grants.active) if (g.type === 'footage') grantDone(g, t, events); break;
        case 'grant': grantTick(state, t, events); break;
        case 'streamArrive': streamArrive(state, t, events); break;
        case 'streamLeave': streamLeave(state, t, events); break;
        case 'streamHop': streamHop(state, t, events); break;
        case 'streamSpot': streamSpotEmpty(state, t, events); break;
        case 'streamCritter': streamCritter(state, t, events); break;
        case 'streamCritterGo': streamCritterGo(state, t, events); break;
        case 'streamQuiet': case 'streamCap': case 'streamScraps': endStream(state, t, events, nx.kind === 'streamCap' ? 'tired' : nx.kind === 'streamScraps' ? 'scraps' : 'quiet'); break;
      }
      if (t === bandAt) scheduleArrival(state, t);   // a new time of day: redraw both arrivals from the new rates
      if (t === monthAt) monthTurns(state, t, events);
    }
    accrue(state, now - state.lastTick);
  }
  state.lastTick = now;
  sync(state, now);
  if (now - from >= T.awayMs && state.homeRegion) {
    const recap = state.away || blankRecap(from, now);
    recap.to = now;
    addToRecap(recap, events);
    recap.subscribersGained += state.channel.subscribers - subsBefore;
    // a stream still on air: what it looks like right now (the stream's own recap comes when it ends)
    const si = streamInfo(state, now);
    recap.onAir = si ? { id: si.id, stageId: si.stageId, startedAt: si.startedAt, guestCount: si.guestCount, species: si.species, viewers: si.viewers,
      birds: si.birds.length, remainingMs: si.remainingMs, coins: si.coins, bestClip: si.bestClip } : null;
    const ready = events.filter(ev => ev.type === 'tripReady' || ev.type === 'expeditionReady' || ev.type === 'tripHome');
    if (!recapHasNews(recap)) return ready;
    state.away = recap;
    return [...ready, { type: 'awayRecap', at: now, recap }];
  }
  return events;
}

// ───────────────────────────── actions ─────────────────────────────
/** Wraps an action: catches the clock up first, seats waiting birds if it made room, keeps caches fresh, merges events. */
function action(fn) {
  return (state, payload, now) => {
    now = Math.max(Math.floor(now ?? state.lastTick), state.lastTick);
    const pre = now > state.lastTick ? advance(state, now) : [];
    const events = [];
    const res = fn(state, payload || {}, now, events) || {};
    if (res.ok !== false) seatWaiting(state, now, events);
    sync(state, now);
    if (res.ok === false) return pre.length ? { ...res, events: pre } : res;
    return { ok: true, ...res, events: [...pre, ...events] };
  };
}
function flush(state, pred, now, events) {
  for (const v of state.visitors.filter(pred)) depart(state, v, now, events, 'spooked');
}

export const actions = {
  /**
   * The daily visit (v16). The first call on a new day by the phone's calendar pays the next day of the week (TUNING.daily);
   * a skipped day starts the week over at day 1, and after day 7 a new week starts. Not before a home is chosen or while
   * the opening is still settling in. Fails with 'already' on a day that has paid. The shell calls it while the game is in view.
   */
  checkIn: action((state, payload, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    if (now < state.openingUntil) return fail('too_soon');
    const today = localDay(state, now), d = state.daily;
    if (d.lastDay !== null && today <= d.lastDay) return fail('already');
    const week = T.daily.rewards.length;
    const day = d.lastDay === today - 1 ? (d.day % week) + 1 : 1;
    const reward = { coins: 0, trinkets: 0, feathers: 0, ...T.daily.rewards[day - 1] };
    const restarted = d.lastDay !== null && d.lastDay < today - 1;
    state.daily = { lastDay: today, day };
    gain(state, reward);
    events.push({ type: 'dailyReward', at: now, day, reward, restarted });
    return { day, reward, restarted };
  }),

  /** Pick where home is. Payload {regionId, viewId?} (viewId: one of that region's porch views; default the classic). Once only. */
  chooseHome: action((state, { regionId, viewId }, now, events) => {
    if (state.homeRegion) return fail('already_home');
    if (!REGION_BY_ID[regionId]) return fail('unknown_region');
    state.homeRegion = regionId;
    state.homeView = pickViewId(regionId, viewId);
    state.rng = hashInt(state.rng, REGIONS.findIndex(r => r.id === regionId) + 1);   // every home gets its own opening rhythm
    state.homeList = BIRDS_IN[regionId].map(b => b.id);
    state.hidden = {};
    state.porch.feeder.seedId = 'mixed_seed';
    setSeed(state, ITEM_BY_ID[state.porch.feeder.itemId].capacity, now);
    state.nextArrivalAt = now + Math.round(between(state, T.firstArrivalMs));
    state.openingUntil = now + T.openingMs;
    grantTick(state, now, events); grantTick(state, now, events);
    events.unshift({ type: 'homeChosen', at: now, regionId });
    return {};
  }),

  /**
   * Move house to another region. Payload {regionId}. The porch (feeder, furniture, pantry, stream), purse and journal
   * come along; the new region's birds all join the list as locals; the old home's birds stay or go by TUNING.move.keep
   * and the old home becomes a trip destination. Birds on the porch at the time see you off (they leave their gifts).
   * viewId (optional): which of the new region's porch views; default its classic view.
   */
  moveHome: action((state, { regionId, viewId }, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    if (!REGION_BY_ID[regionId]) return fail('unknown_region');
    if (regionId === state.homeRegion) return fail('home_region');
    if (state.homeStash) return fail('away');                   // v14: not in the middle of a trip
    if (state.trip && state.trip.regionId === regionId) return fail('trip_there');
    const plan = movePlan(state, regionId);
    if (!canAfford(state, plan.price)) return fail('cannot_afford', { price: plan.price });
    pay(state, plan.price);
    const from = state.homeRegion;
    for (const v of state.visitors.slice()) depart(state, v, now, events, 'moved');
    state.waiting = [];
    state.homeRegion = regionId;
    state.chases.reports = state.chases.reports.filter(r => CHASE_BY_ID[r.chaseId].regionId !== regionId && !r.home);   // v15: news of the old or new home is stale
    state.homeView = pickViewId(regionId, viewId);
    state.homeList = state.homeList.filter(id => !plan.drop.includes(id));
    for (const id of plan.gain) state.homeList.push(id);
    for (const id of plan.drop) delete state.hidden[id];
    if (state.homeList.every(id => state.hidden[id])) delete state.hidden[state.homeList[0]];
    // grants for birds that left the list can't be finished any more. One with photos in it already stays, like a finished one
    state.grants.offers = state.grants.offers.filter(g => grantFits(state, g));
    state.grants.active = state.grants.active.filter(g => g.done || g.progress > 0 || grantFits(state, g));
    if (state.tripReturn) {                                     // v14: a bird that just became a local is no longer a choice
      state.tripReturn.choices = state.tripReturn.choices.filter(id => !state.homeList.includes(id));
      if (!state.tripReturn.choices.length) state.tripReturn = null;
    }
    state.stats.moves = (state.stats.moves || 0) + 1;
    scheduleArrival(state, now);
    events.push({ type: 'homeMoved', at: now, from, regionId, gain: plan.gain, keep: plan.keep, drop: plan.drop, price: plan.price });
    return { from, regionId, gain: plan.gain, keep: plan.keep, drop: plan.drop, price: plan.price };
  }),

  /**
   * Change the view from the porch to another of the home region's views. Payload {viewId} (the region's own id is its
   * classic view). Free, and nothing else changes: same birds, same porch, same everything.
   */
  setView: action((state, { viewId }, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    const v = VIEW_BY_ID[viewId];
    const st = stayOf(state);
    if (st) {                                                   // v14: on a stay, the view there (Monti: "change at will like a temp home")
      if (!v || v.region !== st.regionId) return fail('unknown_view');
      const was = st.viewId || st.regionId;
      if (was === v.id) return fail('same_view');
      st.viewId = pickViewId(st.regionId, v.id);
      events.push({ type: 'viewChanged', at: now, from: was, viewId: v.id, away: true });
      return { from: was, viewId: v.id, away: true };
    }
    if (!v || v.region !== state.homeRegion) return fail('unknown_view');
    const from = state.homeView || state.homeRegion;
    if (from === v.id) return fail('same_view');
    state.homeView = pickViewId(state.homeRegion, v.id);
    events.push({ type: 'viewChanged', at: now, from, viewId: v.id });
    return { from, viewId: v.id };
  }),

  /**
   * Turn a holiday's porch decorations on or off. Payload {holidayId, on}; holidayId 'all' is the one switch for every holiday. Free, looks only; works before a home is
   * chosen too. The save keeps only choices that differ from the holiday's default.
   */
  setHoliday: action((state, { holidayId, on }, now, events) => {
    if (!HOLIDAY_BY_ID[holidayId] && holidayId !== ALL_HOLIDAYS.id) return fail('unknown_holiday');
    if (typeof on !== 'boolean') return fail('bad_choice');
    state.holidays = pickHolidayPrefs({ ...(state.holidays || {}), [holidayId]: on });
    events.push({ type: 'holidayChanged', at: now, holidayId, on });
    return { holidayId, on };
  }),

  /** Buy an item. Payload {itemId, qty?, size?} (qty and size only for seed: size 'bag' | 'sack' | 'crate'). */
  buyItem: action((state, { itemId, qty = 1, size = 'bag' }, now, events) => {
    const it = ITEM_BY_ID[itemId];
    if (!it) return fail('unknown_item');
    if (it.category === 'seed') {
      if (it.free) return fail('free_item');
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) return fail('bad_quantity');
      const sz = SIZE_BY_ID[size || 'bag'];
      if (!sz) return fail('unknown_size');
      if (sz.pantryLevel && (state.pantryLevel || 0) < sz.pantryLevel) return fail('size_locked', { pantryLevel: sz.pantryLevel });
      const units = sz.units * qty;
      const room = pantryCapacity(state) - pantryUsed(state);
      if (units > room) return fail('pantry_full', { room: Math.max(0, room) });
      const price = seedPrice(itemId, sz.id, qty);
      if (!canAfford(state, price)) return fail('cannot_afford', { price });
      pay(state, price);
      state.pantry[itemId] = (state.pantry[itemId] || 0) + units;
      events.push({ type: 'itemBought', at: now, itemId, qty, size: sz.id, units, price });
      return { price, units, size: sz.id };
    }
    if (state.owned[itemId]) return fail('already_owned');
    if (!canAfford(state, it.price)) return fail('cannot_afford', { price: it.price });
    pay(state, it.price);
    state.owned[itemId] = 1;
    events.push({ type: 'itemBought', at: now, itemId, qty: 1, price: it.price });
    return { price: it.price };
  }),

  /** Put an owned feeder in the feeder spot, or furniture/a toy on a porch spot. Payload {itemId, spot?}. */
  placeItem: action((state, { itemId, spot }, now, events) => {
    if (onExpedition(state)) return fail('on_expedition');      // v14: your things stay home on an expedition
    const it = ITEM_BY_ID[itemId];
    if (!it) return fail('unknown_item');
    if (!state.owned[itemId]) return fail('not_owned');
    if (it.category === 'feeder') {
      if (spot !== undefined && spot !== null && spot !== 'feeder') return fail('wrong_spot');
      const f = state.porch.feeder;
      if (f.itemId === itemId) return fail('already_placed');
      flush(state, v => v.spot === 'feeder', now, events);
      let amount = seedAmount(state, now);
      const back = (units) => { if (f.seedId && !ITEM_BY_ID[f.seedId].free && units >= 1) state.pantry[f.seedId] = (state.pantry[f.seedId] || 0) + Math.floor(units); };
      const previous = f.itemId;
      f.itemId = itemId;
      if (f.seedId && !it.accepts.includes(f.seedId)) { back(amount); f.seedId = null; amount = 0; }
      else if (amount > it.capacity) { back(amount - it.capacity); amount = it.capacity; }
      setSeed(state, amount, now);
      scheduleArrival(state, now);
      events.push({ type: 'itemPlaced', at: now, itemId, spot: 'feeder', replaced: previous });
      return { spot: 'feeder', replaced: previous };
    }
    if (it.category !== 'furniture' && it.category !== 'toy') return fail('not_placeable');
    const spots = state.porch.spots;
    const cur = spots.indexOf(itemId);
    if (spot === undefined || spot === null) {
      if (cur >= 0) return fail('already_placed');
      spot = spots.indexOf(null);
      if (spot < 0) return fail('no_free_spot');
    }
    if (!Number.isInteger(spot) || spot < 0 || spot >= spots.length) return fail('bad_spot');
    if (cur === spot) return fail('already_placed');
    const replaced = spots[spot];
    flush(state, v => v.spot === spot || (cur >= 0 && v.spot === cur), now, events);
    if (cur >= 0) spots[cur] = null;
    spots[spot] = itemId;
    scheduleArrival(state, now);
    events.push({ type: 'itemPlaced', at: now, itemId, spot, replaced });
    return { spot, replaced };
  }),

  /** Take furniture or a toy off the porch (it stays owned). Payload {spot} or {itemId}. */
  removeItem: action((state, { spot, itemId }, now, events) => {
    if (onExpedition(state)) return fail('on_expedition');
    if (spot === 'feeder' || (itemId && ITEM_BY_ID[itemId]?.category === 'feeder')) return fail('feeder_required');
    if (spot === undefined || spot === null) spot = state.porch.spots.indexOf(itemId);
    if (!Number.isInteger(spot) || spot < 0 || spot >= state.porch.spots.length) return fail(itemId ? 'not_placed' : 'bad_spot');
    const removed = state.porch.spots[spot];
    if (!removed) return fail('empty_spot');
    flush(state, v => v.spot === spot, now, events);
    state.porch.spots[spot] = null;
    scheduleArrival(state, now);
    events.push({ type: 'itemRemoved', at: now, itemId: removed, spot });
    return { itemId: removed, spot };
  }),

  /** Upgrade an owned furniture/toy item one tier (max 3) for trinkets. Payload {itemId}. */
  upgradeItem: action((state, { itemId }, now, events) => {
    const it = ITEM_BY_ID[itemId];
    if (!it) return fail('unknown_item');
    if (it.category !== 'furniture' && it.category !== 'toy') return fail('not_upgradable');
    if (!state.owned[itemId]) return fail('not_owned');
    const price = upgradePrice(state, itemId);
    if (!price) return fail('max_tier');
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    const tier = state.upgrades[itemId] = tierOf(state, itemId) + 1;
    scheduleArrival(state, now);
    events.push({ type: 'itemUpgraded', at: now, itemId, tier, tierName: T.upgrade.names[tier - 1], price });
    return { itemId, tier, tierName: T.upgrade.names[tier - 1], price };
  }),

  /** Unlock the next porch spot. No payload. */
  unlockSpot: action((state, _p, now, events) => {
    const price = nextSpotPrice(state);
    if (!price) return fail('max_spots');
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    state.porch.spots.push(null);
    if (state.homeStash) state.homeStash.spots.push(null);      // v14: the spot is there at home too
    events.push({ type: 'spotUnlocked', at: now, spots: state.porch.spots.length, price });
    return { spots: state.porch.spots.length, price };
  }),

  /** Top the feeder up. Payload {seedId?, autoBuy?}. seedId defaults to what is loaded (or mixed_seed). */
  refillSeed: action((state, { seedId, autoBuy = false }, now, events) => {
    if (onExpedition(state)) return fail('on_expedition');
    const f = state.porch.feeder;
    const feeder = ITEM_BY_ID[f.itemId];
    seedId = seedId || (f.seedId && feeder.accepts.includes(f.seedId) ? f.seedId : feeder.accepts[0]);
    const seed = ITEM_BY_ID[seedId];
    if (!seed || seed.category !== 'seed') return fail('unknown_seed');
    if (!feeder.accepts.includes(seedId)) return fail('wrong_feeder', { accepts: feeder.accepts });
    const switching = f.seedId !== seedId;
    const before = switching ? 0 : seedAmount(state, now);
    const need = feeder.capacity - before;
    if (need < 1) return fail('feeder_full');
    let bought = 0, price = { coins: 0 };
    if (!seed.free) {
      let have = state.pantry[seedId] || 0;
      if (have < need && autoBuy) {
        const bags = Math.min(Math.ceil((need - have) / seed.bagUnits), Math.floor(state.coins / (seed.price.coins || 1)));
        if (bags > 0) { price = { coins: bags * seed.price.coins }; pay(state, price); bought = bags; have += bags * seed.bagUnits; state.pantry[seedId] = have; }
      }
      if (have < 1) return fail(autoBuy ? 'cannot_afford' : 'no_seed', { price: seed.price });
    }
    if (switching && f.seedId) {
      const old = seedAmount(state, now);
      if (!ITEM_BY_ID[f.seedId].free && old >= 1) state.pantry[f.seedId] = (state.pantry[f.seedId] || 0) + Math.floor(old);
    }
    const added = seed.free ? need : Math.min(Math.floor(need), state.pantry[seedId]);   // paid seed moves in whole units
    if (!seed.free) { state.pantry[seedId] -= added; if (state.pantry[seedId] <= 0) delete state.pantry[seedId]; }
    f.seedId = seedId;
    setSeed(state, before + added, now);
    const flurry = (switching || before < feeder.capacity * T.flurryBelow) && now >= f.flurryUntil + T.flurryCooldownMs;
    if (flurry) f.flurryUntil = now + T.flurryMs;
    scheduleArrival(state, now);
    events.push({ type: 'seedRefilled', at: now, seedId, added, amount: before + added, bought, price, flurry });
    return { seedId, added, amount: before + added, bought, price, flurry };
  }),

  /** Pick up gifts from the pile. Payload {giftId?} (omit to collect everything). */
  collectGifts: action((state, { giftId }, now, events) => {
    const take = giftId ? state.gifts.filter(g => g.id === giftId) : state.gifts.slice();
    if (!take.length) return fail(giftId ? 'unknown_gift' : 'no_gifts');
    const total = { coins: 0, trinkets: 0, feathers: 0 };
    const keepsakes = [];
    for (const g of take) {
      total.coins += g.coins; total.trinkets += g.trinkets; total.feathers += g.feathers;
      if (g.keepsake) keepsakes.push({ speciesId: g.speciesId, keepsakeId: g.keepsake });
    }
    gain(state, total);
    state.gifts = giftId ? state.gifts.filter(g => g.id !== giftId) : [];
    events.push({ type: 'giftsCollected', at: now, count: take.length, ...total, keepsakes });
    return { count: take.length, ...total, keepsakes, gifts: take };
  }),

  /** Photograph a bird that is on the porch. Payload {visitorId}. */
  takePhoto: action((state, { visitorId }, now, events) => {
    const v = state.visitors.find(x => x.id === visitorId);
    if (!v) return fail('bird_gone');
    if (v.photos >= T.maxShots) return fail('no_more_shots');
    const bird = BIRD_BY_ID[v.speciesId];
    const pose = visitorPose(v, now);
    const quality = photoScore(state, bird, pose, rnd(state), false);
    v.photos++;
    const res = storePhoto(state, v, quality, pose, now, false);
    events.push({ type: 'photoTaken', at: now, speciesId: bird.id, visitorId: v.id, photo: res.photo, first: res.first, isBest: res.isBest, kept: res.kept });
    if (res.first) discovery(state, bird, now, events);
    if (res.rareFirst) rareBonus(state, bird, res.photo, now, events);
    const record = chaseOnPhoto(state, v, res.photo, now, events);   // v15: a wanderer's photo can get its record accepted
    addSubs(state, T.photoSubs * quality * bird.rarity * streamMult(state), now, events);
    grantsOnPhoto(state, res.photo, now, events);
    let spooked = false;
    const lens = state.owned.zoom_lens ? T.zoomShy : 1;
    if (v.leaveAt > now + 1500 && rnd(state) < bird.shy * T.spookChance * lens) {
      spooked = true; v.leaveAt = now + 1500;
      events.push({ type: 'birdSpooked', at: now, speciesId: bird.id, visitorId: v.id });
    }
    return { photo: res.photo, quality, first: res.first, isBest: res.isBest, kept: res.kept, rareFirst: res.rareFirst, record, spooked, shotsLeft: T.maxShots - v.photos };
  }),

  /** Show or hide a species on the home visiting list. Payload {speciesId, enabled}. */
  setBirdVisible: action((state, { speciesId, enabled }, now, events) => {
    if (!BIRD_BY_ID[speciesId]) return fail('unknown_bird');
    if (!state.homeList.includes(speciesId)) return fail('not_on_list');
    enabled = !!enabled;
    if (enabled === isEnabled(state, speciesId)) return { speciesId, enabled, changed: false };
    if (!enabled && state.homeList.filter(id => isEnabled(state, id)).length <= 1) return fail('last_bird');
    if (enabled) delete state.hidden[speciesId]; else { state.hidden[speciesId] = true; state.waiting = state.waiting.filter(w => w.speciesId !== speciesId); }
    scheduleArrival(state, now);
    events.push({ type: 'birdVisibility', at: now, speciesId, enabled });
    return { speciesId, enabled, changed: true };
  }),

  /** Go live with the feeder cam. Payload {name?}. Needs at least one bird visit. */
  startChannel: action((state, { name }, now, events) => {
    const c = state.channel;
    if (c.started) return fail('already_started');
    if (!state.homeRegion) return fail('no_home');
    if (state.stats.visits < 1) return fail('no_visitors_yet');
    c.started = true; c.startedAt = now; c.bank = 0; c.bankAt = now;
    c.name = cleanName(name) || 'Porchlight Feeder Cam';
    // a starter arrangement so the very first stream is one tap away: free mixed seed on every spot of the tray
    if (!c.layout.some(Boolean)) c.layout = c.layout.map(() => ({ seedId: 'mixed_seed', scoops: 2 }));
    events.push({ type: 'channelStarted', at: now, name: c.name });
    addSubs(state, 3, now, events);
    return { name: c.name };
  }),

  /** Rename the channel. Payload {name}. */
  renameChannel: action((state, { name }) => {
    if (!state.channel.started) return fail('not_started');
    const clean = cleanName(name);
    if (!clean) return fail('bad_name');
    state.channel.name = clean;
    return { name: clean };
  }),

  /**
   * Give a bird its own nickname, or take it back. Payload {speciesId, sex, name}: sex 'f' names the female of a
   * species whose female looks different (once she has visited home), anything else the male, or the one name of a
   * look-alike pair. An empty name goes back to the porch's own nickname. The bird must have visited home.
   */
  renameBird: action((state, { speciesId, sex, name }) => {
    const b = BIRD_BY_ID[speciesId], e = state.journal[speciesId];
    if (!b || !e || !e.seenHome) return fail('not_seen');
    const k = sex === 'f' ? 'f' : 'm';
    if (k === 'f') {
      const sl = SEASON_LOOKS[speciesId];
      if (!b.female) return fail('no_female_look');
      if (!(e.looks?.f || (sl && sl.fVariant && e.looks?.[sl.fVariant]))) return fail('not_seen');
    }
    if (typeof name !== 'string') return fail('bad_name');
    const clean = cleanNick(name);
    if (name.trim() && !clean) return fail('bad_name');
    const nk = { ...(e.nick || {}) };
    if (clean) nk[k] = clean; else delete nk[k];
    if (nk.m || nk.f) e.nick = nk; else delete e.nick;
    return { speciesId, sex: k, name: clean };
  }),

  /** Bank the channel's jar (stream takings and clip bonuses). No payload. */
  claimChannel: action((state, _p, now, events) => {
    const c = state.channel;
    if (!c.started) return fail('not_started');
    const coins = Math.floor(c.bank);
    if (coins < 1) return fail('nothing_to_claim');
    c.bank -= coins; c.bankAt = now; c.earned += coins;
    gain(state, { coins });
    events.push({ type: 'channelClaimed', at: now, coins });
    return { coins };
  }),

  /** Put up bigger pantry shelves (more paid seed can be stored). No payload. */
  upgradePantry: action((state, _p, now, events) => {
    const next = PANTRY_LEVELS[(state.pantryLevel || 0) + 1];
    if (!next) return fail('max_level');
    if (!canAfford(state, next.price)) return fail('cannot_afford', { price: next.price });
    pay(state, next.price);
    state.pantryLevel = next.level;
    events.push({ type: 'pantryUpgraded', at: now, level: next.level, capacity: next.capacity, price: next.price });
    return { level: next.level, capacity: next.capacity, price: next.price };
  }),

  /** Buy stream treats for the treat shelf. Payload {treatId, qty?} (qty 1-9, the shelf holds 9 of each). */
  buyTreat: action((state, { treatId, qty = 1 }, now, events) => {
    const tr = TREAT_BY_ID[treatId];
    if (!tr) return fail('unknown_treat');
    if (!Number.isInteger(qty) || qty < 1 || qty > STREAM_TREAT_MAX) return fail('bad_quantity');
    if ((state.treats[treatId] || 0) + qty > STREAM_TREAT_MAX) return fail('shelf_full', { room: STREAM_TREAT_MAX - (state.treats[treatId] || 0) });
    const price = { coins: tr.price.coins * qty };
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    state.treats[treatId] = (state.treats[treatId] || 0) + qty;
    events.push({ type: 'treatBought', at: now, treatId, qty, price });
    return { price, count: state.treats[treatId] };
  }),

  /** Unlock a bigger stream stage (needs the subscribers and the price) and switch to it. Payload {stageId}. */
  unlockStage: action((state, { stageId }, now, events) => {
    const st = STAGE_BY_ID[stageId];
    const c = state.channel;
    if (!st) return fail('unknown_stage');
    if (!c.started) return fail('not_started');
    if (c.stages[stageId]) return fail('already_unlocked');
    if (c.subscribers < st.subs) return fail('needs_subscribers', { subs: st.subs });
    if (!canAfford(state, st.price)) return fail('cannot_afford', { price: st.price });
    pay(state, st.price);
    c.stages[stageId] = 1;
    kitTopUp(c.kit, st);
    c.rigs[stageId] = blankRig(st);
    c.layout = refitLayout(c.layout, STAGE_BY_ID[c.stage], st);
    c.stage = stageId;
    c.layout = openOnly(draftRig(state), c.layout);
    // a bigger setup must look fuller at once: every new nook comes heaped with free mixed seed
    const open = draftRig(state).open;
    c.layout = c.layout.map((cell, i) => (cell || !open[i] ? cell : { seedId: 'mixed_seed', scoops: T.stream.prefillScoops }));
    events.push({ type: 'stageUnlocked', at: now, stageId, price: st.price });
    return { stageId, price: st.price };
  }),

  /**
   * Arrange the stream stage (the draft that goLive will put out). Payload {stageId?, spots?}: stageId must be
   * unlocked (default: the current one); spots is one entry per spot: null, {seedId, scoops 1-3} or {treatId}.
   * Without spots, switching stage carries the current arrangement over row by row.
   */
  setStreamLayout: action((state, { stageId, spots }) => {
    const c = state.channel;
    if (!c.started) return fail('not_started');
    stageId = stageId || c.stage;
    const st = STAGE_BY_ID[stageId];
    if (!st) return fail('unknown_stage');
    if (!c.stages[stageId]) return fail('stage_locked');
    const n = st.n, rig = draftRig(state, stageId);
    let layout;
    if (spots === undefined) {
      layout = openOnly(rig, refitLayout(c.layout, STAGE_BY_ID[c.stage], st));
      // switching to another setup never shows bare vessels: every nook the carried-over food leaves empty comes
      // heaped with free mixed seed, like unlocking it did (re-selecting the same setup changes nothing)
      if (stageId !== c.stage) layout = layout.map((cell, i) => (cell || !rig.open[i] ? cell : { seedId: 'mixed_seed', scoops: T.stream.prefillScoops }));
    } else {
      if (!Array.isArray(spots) || spots.length !== n) return fail('bad_layout', { spots: n });
      layout = spots.map(cleanCell);
      for (let i = 0; i < n; i++) if (spots[i] !== null && spots[i] !== undefined && (!layout[i] || !rig.open[i])) return fail('bad_layout', { spot: i });
    }
    c.stage = stageId; c.layout = layout;
    return { stageId, layout: layout.map(x => (x ? { ...x } : null)) };
  }),

  /**
   * Go live with the arranged stage. Payload {autoBuy?}: with autoBuy, missing seed (paper bags) and treats are
   * bought on the spot. The seed leaves the pantry now; whatever is not eaten comes back when the stream ends.
   */
  goLive: action((state, { autoBuy = false }, now, events) => {
    const c = state.channel;
    if (!c.started) return fail('not_started');
    if (c.live) return fail('already_live');
    if (onExpedition(state)) return fail('away');               // 1.29.0: no stream from the wilderness; from a stay's porch, yes
    const st = draftRig(state);
    const cells = openOnly(st, c.layout);
    if (!cells.some(Boolean)) return fail('empty_layout');
    const pool = stagePool(state, st, cells, now);
    if (!(pool.total > 0)) return fail('no_guests');
    const needs = layoutNeeds(st, cells);
    let short = layoutShortfall(state, needs);
    let bought = null;
    if (!short.ok) {
      if (!autoBuy) return fail('no_stock', { missing: short.missing, missingTreats: short.missingTreats, price: short.price });
      if (!canAfford(state, short.price)) return fail('cannot_afford', { price: short.price, missing: short.missing, missingTreats: short.missingTreats });
      pay(state, short.price);
      bought = { units: {}, treats: { ...short.missingTreats }, price: short.price };
      for (const id of Object.keys(short.missing)) {
        const bags = Math.ceil(short.missing[id] / ITEM_BY_ID[id].bagUnits);
        state.pantry[id] = (state.pantry[id] || 0) + bags * ITEM_BY_ID[id].bagUnits;   // the spare of the last bag stays in the pantry
        bought.units[id] = bags * ITEM_BY_ID[id].bagUnits;
      }
      for (const id of Object.keys(short.missingTreats)) state.treats[id] = (state.treats[id] || 0) + short.missingTreats[id];
    }
    for (const id of Object.keys(needs.units)) {
      if (ITEM_BY_ID[id].free) continue;
      state.pantry[id] -= needs.units[id];
      if (state.pantry[id] <= 0) delete state.pantry[id];
    }
    for (const id of Object.keys(needs.treats)) { state.treats[id] -= needs.treats[id]; if (state.treats[id] <= 0) delete state.treats[id]; }
    const L = c.live = {
      id: nextId(state, 's'), stage: st.id, startedAt: now, lastAt: now, nextAt: null,
      spots: cells.map(cell => (cell ? { cell: { ...cell }, units: cellUnits(st, cell), left: cellUnits(st, cell) } : null)),
      birds: [], cool: {}, guests: {}, guestCount: 0, missed: 0, peak: 0, subs: 0, coins: 0, clips: [],
      appeal: Math.round(pool.appeal * 1000) / 1000, units: needs.total, crowd: false, flockClips: 0,
      seq: 0, quietFrom: now, log: [], cost: layoutValue(needs).total, fed: 0, snack: 0, ads: 0, scrapsAt: null,
      vessels: st.vessels.slice(), roofs: st.roofs.slice(), decor: (c.rigs[st.id]?.decor || []).slice(), loc: st.loc.id, sign: c.sign || '',
      crit: null, critAt: null, critters: 0, critN: 0,
      region: stayOf(state) ? stayOf(state).regionId : null, pausedAt: null,
    };
    L.peak = streamViewers(state, L, 0);
    L.nextAt = now + Math.round(between(state, T.stream.firstGuestMs));   // somebody is always quick to notice fresh food
    scheduleCritter(state, L, now + T.stream.critter.firstMs);
    const forecast = streamForecast(state, { stageId: st.id, spots: cells });
    events.push({ type: 'streamStarted', at: now, stageId: st.id, units: needs.total, bought, estMs: forecast.estMs, location: st.loc.id });
    return { stageId: st.id, units: needs.total, bought, estMs: forecast.estMs };
  }),

  /** Wrap the stream up early: the uneaten seed goes back into the pantry, the takings into the jar. No payload. */
  endStream: action((state, _p, now, events) => {
    if (!state.channel.live) return fail('not_live');
    const recap = endStream(state, now, events, 'stopped');
    return { recap };
  }),

  /** Buy one more of a feeder-cam vessel (needs the fans and the price; up to VESSEL_MAX of each). Payload {vesselId}. */
  buyVessel: action((state, { vesselId }, now, events) => {
    const v = VESSEL_BY_ID[vesselId], c = state.channel;
    if (!v) return fail('unknown_vessel');
    if (!c.started) return fail('not_started');
    if ((c.kit.vessels[vesselId] || 0) >= VESSEL_MAX) return fail('max_owned');
    if (c.subscribers < v.subs) return fail('needs_subscribers', { subs: v.subs });
    if (!canAfford(state, v.price)) return fail('cannot_afford', { price: v.price });
    pay(state, v.price);
    c.kit.vessels[vesselId] = (c.kit.vessels[vesselId] || 0) + 1;
    events.push({ type: 'vesselBought', at: now, vesselId, price: v.price, count: c.kit.vessels[vesselId] });
    return { vesselId, price: v.price, count: c.kit.vessels[vesselId] };
  }),

  /** Buy a piece of cam decor (purely for looks; owned once, placed as often as I like). Payload {decorId}. */
  buyDecor: action((state, { decorId }, now, events) => {
    const d = DECOR_BY_ID[decorId], c = state.channel;
    if (!d) return fail('unknown_decor');
    if (!c.started) return fail('not_started');
    if (c.kit.decor[decorId]) return fail('already_owned');
    if (!canAfford(state, d.price)) return fail('cannot_afford', { price: d.price });
    pay(state, d.price);
    c.kit.decor[decorId] = 1;
    events.push({ type: 'decorBought', at: now, decorId, price: d.price });
    return { decorId, price: d.price };
  }),

  /** Open up a new spot for the feeder cam (needs the fans and the price) and move the cam there. Payload {locationId}. */
  unlockLocation: action((state, { locationId }, now, events) => {
    const loc = LOCATION_BY_ID[locationId], c = state.channel;
    if (!loc) return fail('unknown_location');
    if (!c.started) return fail('not_started');
    if (c.locations[locationId]) return fail('already_unlocked');
    if (c.subscribers < loc.subs) return fail('needs_subscribers', { subs: loc.subs });
    if (!canAfford(state, loc.price)) return fail('cannot_afford', { price: loc.price });
    pay(state, loc.price);
    c.locations[locationId] = 1;
    c.location = locationId;
    events.push({ type: 'locationUnlocked', at: now, locationId, price: loc.price });
    return { locationId, price: loc.price };
  }),

  /**
   * Craft the cam setup (the draft the next goLive puts out). Payload {stageId?, vessels?, roofs?, decor?, sign?, location?}:
   * vessels: one entry per slot of the stage, a vessel id of the slot's size or null (the kit must have enough of each);
   * roofs: per slot, a species from the journal for a roof hopper (or null); decor: per decor spot, an owned decor id or null;
   * sign: the carved sign's text; location: an unlocked location. Nooks of a slot left empty lose their food in the layout.
   */
  setStreamRig: action((state, { stageId, vessels, roofs, decor, sign, location }) => {
    const c = state.channel;
    if (!c.started) return fail('not_started');
    stageId = stageId || c.stage;
    const st = STAGE_BY_ID[stageId];
    if (!st) return fail('unknown_stage');
    if (!c.stages[stageId]) return fail('stage_locked');
    const cur = c.rigs[stageId] || blankRig(st);
    const next = { vessels: cur.vessels.slice(), roofs: cur.roofs.slice(), decor: cur.decor.slice() };
    if (vessels !== undefined) {
      if (!Array.isArray(vessels) || vessels.length !== st.slots.length) return fail('bad_rig', { slots: st.slots.length });
      const used = {};
      for (let k = 0; k < vessels.length; k++) {
        const v = vessels[k];
        if (v === null || v === undefined) { next.vessels[k] = null; continue; }
        const vs = VESSEL_BY_ID[v];
        if (!vs || vs.size !== st.slots[k].size) return fail('bad_rig', { slot: k });
        used[v] = (used[v] || 0) + 1;
        if (used[v] > (c.kit.vessels[v] || 0)) return fail('not_enough', { vesselId: v, have: c.kit.vessels[v] || 0 });
        next.vessels[k] = v;
      }
    }
    if (roofs !== undefined) {
      if (!Array.isArray(roofs) || roofs.length !== st.slots.length) return fail('bad_rig', { slots: st.slots.length });
      for (let k = 0; k < roofs.length; k++) {
        const b = roofs[k];
        if (b === null || b === undefined) { next.roofs[k] = null; continue; }
        const e = state.journal[b];
        if (!BIRD_BY_ID[b] || !e || !(e.seenHome || e.seenAway)) return fail('unknown_bird', { slot: k });
        next.roofs[k] = b;
      }
    }
    next.roofs = next.roofs.map((b, k) => (VESSEL_BY_ID[next.vessels[k]]?.roof ? b : null));
    if (decor !== undefined) {
      if (!Array.isArray(decor) || decor.length !== st.decor.length) return fail('bad_rig', { decor: st.decor.length });
      for (let k = 0; k < decor.length; k++) {
        const d = decor[k];
        if (d === null || d === undefined) { next.decor[k] = null; continue; }
        if (!DECOR_BY_ID[d] || !c.kit.decor[d]) return fail('bad_rig', { decorSpot: k });
        next.decor[k] = d;
      }
    }
    if (location !== undefined) {
      if (!LOCATION_BY_ID[location]) return fail('unknown_location');
      if (!c.locations[location]) return fail('location_locked');
      c.location = location;
    }
    if (sign !== undefined) c.sign = cleanSign(sign);
    c.rigs[stageId] = next;
    if (stageId === c.stage) {
      // a vessel set into an empty slot comes heaped with free mixed seed, like a new setup: it never starts out bare
      const before = rigOf(st, cur, c.location).open, after = draftRig(state).open;
      c.layout = openOnly(draftRig(state), c.layout).map((cell, i) => (cell || !after[i] || before[i] ? cell : { seedId: 'mixed_seed', scoops: T.stream.prefillScoops }));
    }
    return { stageId, rig: { vessels: next.vessels.slice(), roofs: next.roofs.slice(), decor: next.decor.slice() }, location: c.location, sign: c.sign };
  }),

  /** Mark the last stream's recap card as read. No payload. */
  dismissStreamRecap: action((state) => {
    const r = state.channel.recap;
    if (!r || r.seen) return fail('no_recap');
    r.seen = true;
    return {};
  }),

  /** Accept a grant offer. Payload {grantId}. */
  acceptGrant: action((state, { grantId }, now, events) => {
    const gr = state.grants;
    const i = gr.offers.findIndex(g => g.id === grantId);
    if (i < 0) return fail('unknown_grant');
    if (gr.active.length >= T.grantActiveMax) return fail('too_many_grants');
    const g = { ...gr.offers[i], acceptedAt: now, expiresAt: now + T.grantActiveTtlMs, progress: 0, species: [], done: false };
    gr.offers.splice(i, 1);
    gr.active.push(g);
    events.push({ type: 'grantAccepted', at: now, grantId, grant: g });
    return { grant: g };
  }),

  /** Give up an accepted grant. Payload {grantId}. */
  abandonGrant: action((state, { grantId }, now, events) => {
    const i = state.grants.active.findIndex(g => g.id === grantId);
    if (i < 0) return fail('unknown_grant');
    state.grants.active.splice(i, 1);
    events.push({ type: 'grantAbandoned', at: now, grantId });
    return {};
  }),

  /** Collect the reward of a finished grant. Payload {grantId}. */
  claimGrant: action((state, { grantId }, now, events) => {
    const i = state.grants.active.findIndex(g => g.id === grantId);
    if (i < 0) return fail('unknown_grant');
    const g = state.grants.active[i];
    if (!g.done) return fail('not_complete');
    state.grants.active.splice(i, 1);
    state.grants.completed++;
    const reward = { coins: g.reward.coins || 0, trinkets: g.reward.trinkets || 0, feathers: g.reward.feathers || 0 };
    gain(state, reward);
    events.push({ type: 'grantClaimed', at: now, grantId, reward });
    return { reward };
  }),

  /**
   * Set off on a trip (v14: a stay). Payload {regionId, lengthId, viewId?, guide?, setup?}. The porch moves to the place
   * for the length picked (TUNING.stay.lengths: '3h', '1d', '2d', '3d', '7d'); home pauses until you are back. Your feeder
   * and seed come along; the porch there starts bare unless setup is 'home' (your home setup, set out again). viewId: one
   * of the place's views (default its classic one), changed any time there with setView. guide: a local guide (trinkets)
   * makes the rarer birds come more often.
   */
  startTrip: action((state, { regionId, lengthId = '1d', viewId, guide = false, setup = 'bare' }, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    if (!REGION_BY_ID[regionId]) return fail('unknown_region');
    if (regionId === state.homeRegion) return fail('home_region');
    if (state.trip) return fail('trip_in_progress');
    if (state.expedition) return fail('expedition_in_progress', { expeditionId: state.expedition.expeditionId });
    const len = typeof lengthId === 'string' ? STAY_LENGTH_BY_ID[lengthId] : null;
    if (!len) return fail('unknown_length');
    if (viewId !== undefined && viewId !== null && (!VIEW_BY_ID[viewId] || VIEW_BY_ID[viewId].region !== regionId)) return fail('unknown_view');
    guide = !!guide;
    const price = stayPrice(state, regionId, len.id, guide);
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    beginStay(state, { regionId, len, viewId, guide, setup, price }, now, events);
    return { cost: price.coins, price, guide, lengthId: len.id, endsAt: now + len.ms };
  }),

  /**
   * v15: go after a reported wanderer. Payload {reportId, lengthId ('3h' | '1d'), tip?, setup?}. A short stay at the place of
   * the report, on its view; the report closes. Whether the bird shows is rolled now (chaseChance); it is sure after two dips.
   */
  startChase: action((state, { reportId, lengthId = '3h', tip = false, setup = 'bare' }, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    const c = state.chases, r = c.reports.find(x => x.id === reportId);
    if (!r || r.expiresAt <= now) return fail('unknown_report');
    const def = CHASE_BY_ID[r.chaseId];
    if (def.regionId === state.homeRegion) return fail('home_region');
    if (state.trip) return fail('trip_in_progress');
    if (state.expedition) return fail('expedition_in_progress', { expeditionId: state.expedition.expeditionId });
    if (!T.chase.lengths.includes(lengthId)) return fail('unknown_length');
    if (chaseInDark(state, lengthId, now)) return fail('dark');   // over before first light: it could not succeed
    tip = !!tip;
    const price = chasePrice(state, r, lengthId, tip);
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    const chance = chaseChance(state, r, lengthId, tip, now), sure = chance >= 1;
    pay(state, price);
    const len = STAY_LENGTH_BY_ID[lengthId];
    beginStay(state, { regionId: def.regionId, len, viewId: def.viewId, guide: false, setup, price }, now, events);
    const roll = rnd(state), share = between(state, T.chase.showMs);   // both drawn every time, so a tip-off never reshuffles the rest
    const shows = sure || roll < chance;
    state.trip.chase = { reportId: r.id, chaseId: def.id, speciesId: def.speciesId, tip, chance, sure,
      showAt: shows ? firstShowAt(state, now, len, share) : null, foundAt: null };
    c.reports = c.reports.filter(x => x !== r);
    events.push({ type: 'chaseStarted', at: now, chaseId: def.id, speciesId: def.speciesId, regionId: def.regionId, lengthId, tip, price, sure });
    return { chaseId: def.id, cost: price.coins, price, lengthId, tip, chance, sure, endsAt: now + len.ms };
  }),

  /** v15: sponsor the Bird Observatory one level (feathers and coins; see TUNING.chase.observatory). No payload. */
  sponsorObservatory: action((state, _p, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    if (!chasesUnlocked(state)) return fail('chases_locked', { trips: state.stats.trips || 0, need: T.chase.unlockTrips });
    const next = observatoryNext(state);
    if (!next) return fail('max_level');
    if (!canAfford(state, next.price)) return fail('cannot_afford', { price: next.price });
    pay(state, next.price);
    state.chases.observatory = next.level;
    events.push({ type: 'observatoryUpgraded', at: now, level: next.level, name: next.name, price: next.price });
    return { level: next.level, price: next.price };
  }),

  /** End a stay early ("Go home"). No payload. Only the full days stayed earn invites (see endStay). */
  goHome: action((state, _p, now, events) => {
    if (!stayOf(state)) return fail('no_stay');
    return endStay(state, now, events, false);
  }),

  /**
   * On a stay, mark a bird seen there to come home ("Invite home"). Payload {speciesId}. It is confirmed when the stay
   * ends, as long as the invites earned by then cover it. Never more marks than the stay (plus invites kept) can earn.
   */
  inviteHome: action((state, { speciesId }, now, events) => {
    const st = stayOf(state);
    if (!st) return fail('no_stay');
    if (typeof speciesId !== 'string' || !BIRD_BY_ID[speciesId]) return fail('unknown_bird');
    if (state.homeList.includes(speciesId)) return fail('already_home');
    if (!st.seen.includes(speciesId)) return fail('not_seen');
    if (st.invites.includes(speciesId)) return fail('already_invited');
    if (st.invites.length >= stayInviteCap(state, st)) return fail('no_invites_left');
    st.invites.push(speciesId);
    events.push({ type: 'birdInvited', at: now, speciesId });
    return { speciesId, invites: st.invites.slice() };
  }),

  /** Take back an "Invite home" mark on a stay. Payload {speciesId}. */
  uninviteHome: action((state, { speciesId }, now, events) => {
    const st = stayOf(state);
    if (!st) return fail('no_stay');
    const i = st.invites.indexOf(speciesId);
    if (i < 0) return fail('not_invited');
    st.invites.splice(i, 1);
    events.push({ type: 'birdUninvited', at: now, speciesId });
    return { speciesId, invites: st.invites.slice() };
  }),

  /** After a stay, give a kept invite to one of the new birds seen there. Payload {speciesId}. */
  pickTripBird: action((state, { speciesId }, now, events) => {
    const r = state.tripReturn;
    if (!r) return fail('no_choice');
    if (!r.choices.includes(speciesId) || state.homeList.includes(speciesId)) return fail('not_a_choice', { choices: r.choices.slice() });
    if (state.inviteHalves < 2) { state.tripReturn = null; return fail('no_invites_left'); }
    state.homeList.push(speciesId);
    state.inviteHalves -= 2;
    r.choices = r.choices.filter(id => id !== speciesId);
    const log = state.tripLog[state.tripLog.length - 1];
    if (log && log.regionId === r.regionId) { (log.invited ||= []).push(speciesId); if (!log.speciesId) log.speciesId = speciesId; }
    if (state.inviteHalves < 2 || !r.choices.length) state.tripReturn = null;
    scheduleArrival(state, now);
    events.push({ type: 'tripBirdPicked', at: now, speciesId, regionId: r.regionId });
    return { speciesId, invitesLeft: Math.floor(state.inviteHalves / 2) };
  }),

  /** After a stay, keep the invites still left for another trip. No payload. */
  keepTripInvites: action((state) => {
    if (!state.tripReturn) return fail('no_choice');
    state.tripReturn = null;
    return { invitesLeft: Math.floor(state.inviteHalves / 2) };
  }),

  /** On a stay, set out your home setup on the porch there (it replaces what is out). No payload. */
  useHomeSetup: action((state, _p, now, events) => {
    if (!stayOf(state)) return fail('no_stay');
    const want = state.homeStash.spots;
    const changed = state.porch.spots.map((id, i) => id !== (want[i] ?? null));
    if (!changed.some(Boolean)) return fail('same_setup');
    flush(state, v => Number.isInteger(v.spot) && changed[v.spot], now, events);
    state.porch.spots = state.porch.spots.map((_, i) => want[i] ?? null);
    scheduleArrival(state, now);
    events.push({ type: 'setupCopied', at: now });
    return {};
  }),

  /**
   * Come home from a finished trip and bring exactly one new bird along. Payload {speciesId?}: the player may
   * choose any sighted bird of this trip that is not on the home list yet; without a choice one is picked at random.
   */
  finishTrip: action((state, { speciesId: wanted }, now, events) => {
    const trip = state.trip;
    if (!trip) return fail('no_trip');
    if (trip.kind === 'stay') return fail('stay');                // v14 stays end by themselves (or with goHome)
    if (now < trip.endsAt) return fail('trip_not_finished', { endsAt: trip.endsAt });
    const freshNow = () => [...new Set([...trip.sightings, ...trip.plan.map(p => p.speciesId)])].filter(id => !state.homeList.includes(id));
    if (wanted !== undefined && wanted !== null && !freshNow().includes(wanted)) return fail('not_sighted', { choices: freshNow() });
    // normally advance() has already revealed everything; be tolerant if it has not
    for (const p of trip.plan) { trip.sightings.push(p.speciesId); const e = entry(state, p.speciesId); if (!e.seenAway) { e.seenAway = true; e.firstSeenAwayAt = now; } }
    trip.plan = [];
    // guarantee (also for trips planned by an older version): a new bird is sighted while the region has any left
    const missing = BIRDS_IN[trip.regionId].filter(b => !state.homeList.includes(b.id));
    if (missing.length && !freshNow().length) {
      const b = pickWeighted(state, missing, x => T.tripPickWeight[x.rarity - 1] * seasonMult(x, trip.startedAt));
      trip.sightings.push(b.id);
      const e = entry(state, b.id); if (!e.seenAway) { e.seenAway = true; e.firstSeenAwayAt = now; }
    }
    const fresh = freshNow().map(id => BIRD_BY_ID[id]);
    let speciesId = null, souvenir = null;
    if (fresh.length) {
      speciesId = wanted || pickWeighted(state, fresh, b => T.tripPickWeight[b.rarity - 1] * (trip.guide && b.rarity >= 3 ? T.guide.rareBoost : 1)).id;
      state.homeList.push(speciesId);
    } else {
      souvenir = souvenirFor(trip.cost);
      gain(state, souvenir);
    }
    const sightings = trip.sightings.slice();
    state.tripLog.push({ regionId: trip.regionId, startedAt: trip.startedAt, finishedAt: now, speciesId, sightings, guide: !!trip.guide });
    state.stats.trips++;
    state.trip = null;
    scheduleArrival(state, now);
    events.push({ type: 'tripFinished', at: now, regionId: trip.regionId, speciesId, sightings, souvenir, chosen: !!wanted });
    return { regionId: trip.regionId, speciesId, sightings, souvenir, chosen: !!wanted };
  }),

  /**
   * Set off on an expedition (a travel-only place with very rare birds). Payload {expeditionId, guide?}. Shares the one
   * trip slot with regular trips; open invitations do not block it. The whole outcome is rolled now (deterministic):
   * every bird is found or not, and the finds are revealed at moments spread over the expedition. A completed place can
   * be revisited for a lower fare (see expeditionPrice).
   */
  startExpedition: action((state, { expeditionId, guide = false }, now, events) => {
    const ex = typeof expeditionId === 'string' ? EXPEDITION_BY_ID[expeditionId] : null;
    if (!ex) return fail('unknown_expedition');
    if (!expeditionsUnlocked(state)) return fail('expeditions_locked', { trips: state.stats.trips, need: T.expedition.unlockTrips });
    if (state.expedition) return fail('expedition_in_progress', { expeditionId: state.expedition.expeditionId });
    if (state.trip) return fail('trip_in_progress');
    // unopened field notes would be overwritten by the next expedition's (and a legend reveal lost): open them first
    if (state.expeditionNotes) return fail('notes_unopened', { expeditionId: state.expeditionNotes.expeditionId });
    const rec = expeditionRecord(state, ex.id);
    guide = !!guide;
    const price = expeditionPrice(state, ex, guide);
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    leaveHome(state, now, events, { freezeSeed: true });        // v14: a wilderness trip; home pauses, your things stay there
    pauseStream(state, now);                                   // 1.29.0: and a stream on air waits for you too
    const chances = expeditionChances(state, ex.id, guide);
    const found = [];
    for (const c of chances) if (rnd(state) < c.chance) found.push(c.speciesId);   // one draw per bird, in display order
    // a new bird every time while any of the commoner ones is missing (the legend keeps its own clue path), and never
    // home empty-handed: one of the commoner birds, weighted by find
    const others = ex.birds.filter(id => id !== ex.legend);
    const fresh = others.filter(id => rec.found[id] === undefined);
    if (fresh.length && !found.some(id => fresh.includes(id))) found.push(pickWeighted(state, fresh, id => EXPEDITION_BIRD_BY_ID[id].find));
    else if (!found.length) found.push(pickWeighted(state, others, id => EXPEDITION_BIRD_BY_ID[id].find));
    for (let i = found.length - 1; i > 0; i--) { const j = Math.floor(rnd(state) * (i + 1)); [found[i], found[j]] = [found[j], found[i]]; }
    const duration = expeditionDuration(ex.id, guide);
    const plan = found.map((id, i) => ({ at: now + Math.round(duration * (i + 0.25 + rnd(state) * 0.5) / found.length), speciesId: id }));
    const clue = !found.includes(ex.legend) && rec.found[ex.legend] === undefined;
    state.expedition = { expeditionId: ex.id, startedAt: now, endsAt: now + duration,
      cost: { coins: price.coins, feathers: price.feathers, trinkets: price.trinkets || 0 }, guide, ready: false, plan, sightings: [], clue, away: true, signs: null };
    events.push({ type: 'expeditionStarted', at: now, expeditionId: ex.id, price, guide, endsAt: now + duration });
    return { expeditionId: ex.id, price, guide, endsAt: now + duration, durationMs: duration };
  }),

  /**
   * Come home from a finished expedition. No payload. Records first finds (each with its keepsake), pays footage fees
   * for repeat sightings (rarer birds pay more; the legend pays coins and a feather), gives a clue (with its diary note)
   * when the legend stayed hidden, the legend's souvenir and feathers on its first find, and the completion feathers.
   */
  finishExpedition: action((state, payload, now, events) => {
    const x = state.expedition;
    if (!x) return fail('no_expedition');
    if (now < x.endsAt) return fail('expedition_not_finished', { endsAt: x.endsAt });
    const ex = EXPEDITION_BY_ID[x.expeditionId];
    const rec = expeditionRecord(state, ex.id);
    const prevClues = rec.clues;
    // normally advance() has already revealed everything; be tolerant if it has not
    for (const p of x.plan) if (!x.sightings.includes(p.speciesId)) x.sightings.push(p.speciesId);
    x.plan = [];
    const sightings = x.sightings.slice();
    const newFinds = sightings.filter(id => rec.found[id] === undefined);
    const repeats = sightings.filter(id => rec.found[id] !== undefined);   // found on an earlier expedition: footage fees
    const footage = repeats.map(id => ({ speciesId: id, ...footageFee(EXPEDITION_BIRD_BY_ID[id]) }));
    const coins = footage.reduce((n, f) => n + f.coins, 0);
    const keepsakes = [];
    for (const id of newFinds) {
      rec.found[id] = now;
      const k = EXPEDITION_BIRD_BY_ID[id].keepsake;
      if (k && rec.keepsakes[k.id] === undefined) { rec.keepsakes[k.id] = now; keepsakes.push(k.id); }
    }
    let clueGained = false, clueIndex = null, clueText = null, souvenir = null, completed = false;
    let feathers = footage.reduce((n, f) => n + f.feathers, 0);
    if (rec.found[ex.legend] !== undefined) rec.clues = 0;
    else if (x.clue) {
      rec.clues = Math.min(T.expedition.pityClues, rec.clues + 1);
      clueGained = true;
      const notes = EXPEDITION_BIRD_BY_ID[ex.legend].clues || [];
      if (notes.length) { clueIndex = Math.min(rec.clues, notes.length) - 1; clueText = notes[clueIndex]; }   // the nth clue: notes[n - 1]
    }
    // 1.30.0: a round of tracking ("Signs in the snow") counts only when the legend was missed; enough lead points make
    // one more clue, with its own diary page after the trip's own. Once the legend is found, leads are moot.
    let leadPoints = 0, leadClue = false, leadClueIndex = null, leadClueText = null;
    if (rec.found[ex.legend] !== undefined) rec.lead = 0;
    else if (x.clue && x.signs && SIGN_GAMES[ex.id]) {
      const S = T.expedition.signs;
      leadPoints = x.signs.points;
      rec.lead = (rec.lead || 0) + leadPoints;
      if (rec.lead >= S.perClue && rec.clues < T.expedition.pityClues) {
        rec.lead -= S.perClue;
        rec.clues++;
        leadClue = true;
        const notes = EXPEDITION_BIRD_BY_ID[ex.legend].clues || [];
        if (notes.length) { leadClueIndex = Math.min(rec.clues, notes.length) - 1; leadClueText = notes[leadClueIndex]; }
      }
      rec.lead = Math.min(S.perClue - 1, rec.lead);   // at the pity cap the next trip is sure anyway: the lead waits, never overflows
    }
    if (newFinds.includes(ex.legend)) {
      rec.souvenir = now;
      souvenir = { ...EXPEDITION_BIRD_BY_ID[ex.legend].souvenir };
      feathers += T.expedition.legendFeathers;
    }
    if (rec.completedAt === null && ex.birds.every(id => rec.found[id] !== undefined)) {
      rec.completedAt = now;
      completed = true;
      feathers += T.expedition.completeFeathers;
    }
    gain(state, { coins, feathers });
    rec.trips++;
    state.expeditionLog.push({ expeditionId: ex.id, startedAt: x.startedAt, finishedAt: now, sightings, newFinds, guide: !!x.guide, clueGained });
    if (state.expeditionLog.length > T.expedition.logMax) state.expeditionLog.splice(0, state.expeditionLog.length - T.expedition.logMax);
    state.expedition = null;
    const out = { expeditionId: ex.id, sightings, newFinds, repeats, footage, coins, keepsakes, clueGained, clueIndex, clueText, clues: rec.clues, souvenir, feathers, completed,
      leadPoints, lead: rec.lead, leadClue, leadClueIndex, leadClueText };
    // the field notes wait in the save until they have been opened (seenExpeditionNotes), so the moment survives a kill
    state.expeditionNotes = { ...JSON.parse(JSON.stringify(out)), finishedAt: now, trips: rec.trips, prevClues };
    events.push({ type: 'expeditionFinished', at: now, ...out });
    return out;
  }),

  /**
   * The field notes of the last expedition have been opened (for a first-found legend: the reveal was tapped). No
   * payload. Clears `expeditionNotes`; nothing else changes (everything was given by finishExpedition).
   */
  seenExpeditionNotes: action((state) => {
    const n = state.expeditionNotes;
    if (!n) return fail('no_notes');
    state.expeditionNotes = null;
    return { expeditionId: n.expeditionId };
  }),

  /**
   * A round of "Signs in the snow" was played on the expedition under way (1.30.0). Payload {wrong}: how many wrong
   * taps (the round always ends with every one of the legend's signs found). Once per expedition, only while the
   * legend there is still unfound. The lead points are kept with the expedition and counted at the finish, and only if
   * the legend was missed, so the round never gives away what the trip will bring.
   */
  trackSigns: action((state, { wrong = 0 } = {}, now, events) => {
    const x = state.expedition;
    if (!x) return fail('no_expedition');
    if (!SIGN_GAMES[x.expeditionId]) return fail('no_sign_game');
    if (x.ready || now >= x.endsAt) return fail('expedition_over');
    if (x.signs) return fail('already_tracked');
    const ex = EXPEDITION_BY_ID[x.expeditionId];
    if (readRecord(state, ex.id).found[ex.legend] !== undefined) return fail('legend_found');
    const w = typeof wrong === 'number' && isFinite(wrong) ? Math.max(0, Math.floor(wrong)) : 0;
    const S = T.expedition.signs, points = w ? S.clumsy : S.sharp;
    x.signs = { at: now, wrong: w, points };
    events.push({ type: 'signsTracked', at: now, expeditionId: ex.id, wrong: w, points, sharp: !w });
    return { expeditionId: ex.id, wrong: w, points, sharp: !w };
  }),

  /** Sponsor a region's habitat reserve one level up: its birds visit home more often. Payload {regionId}. */
  sponsorReserve: action((state, { regionId }, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    if (!REGION_BY_ID[regionId]) return fail('unknown_region');
    const price = reservePrice(state, regionId);
    if (!price) return fail('max_level');
    if (!BIRDS_IN[regionId].some(b => state.homeList.includes(b.id))) return fail('no_birds');
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    const level = state.reserves[regionId] = (state.reserves[regionId] || 0) + 1;
    state.stats.reserves++;
    scheduleArrival(state, now);
    events.push({ type: 'reserveSponsored', at: now, regionId, level, price });
    return { regionId, level, price };
  }),

  /** Clear the "while you were away" recap once the player has read it. No payload. */
  dismissAway: action((state) => {
    if (!state.away) return fail('no_recap');
    state.away = null;
    return {};
  }),
};
/** Carry an arrangement over to another stage, layer by layer (the back nooks in order onto the back, the front onto the front). */
function refitLayout(layout, from, to) {
  const out = new Array(to.n).fill(null);
  for (const layer of ['back', 'front']) {
    const src = [], dst = [];
    for (let i = 0; i < from.n; i++) if (from.slots[from.spotSlot[i]].layer === layer) src.push(i);
    for (let i = 0; i < to.n; i++) if (to.slots[to.spotSlot[i]].layer === layer) dst.push(i);
    dst.forEach((d, j) => { if (j < src.length) out[d] = cleanCell((layout || [])[src[j]]); });
  }
  return out;
}
/** Food only in nooks that have a vessel. */
const openOnly = (rig, cells) => rig.open.map((o, i) => (o ? cleanCell((cells || [])[i]) : null));
function souvenirFor(cost) { return { coins: Math.floor(cost * T.souvenir.coinShare / 5) * 5, trinkets: T.souvenir.trinkets, feathers: T.souvenir.feathers }; }
/** A bird's nickname as the player typed it: no control characters or angle brackets, at most NICK_MAX long. */
export const NICK_MAX = 24;
function cleanNick(name) { return typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX).trim() : ''; }
function cleanName(name) { return typeof name === 'string' ? name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 28) : ''; }

// ───────────────────────────── selectors / UI helpers ─────────────────────────────
/** Trinket price of the next upgrade tier of a furniture/toy item, or null (not upgradable or already Heirloom). */
export function upgradePrice(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it || (it.category !== 'furniture' && it.category !== 'toy')) return null;
  const tier = tierOf(state, itemId);
  if (tier >= T.upgrade.maxTier) return null;
  return { trinkets: round5(Math.max(T.upgrade.minCost, (it.price.trinkets || 0) * T.upgrade.costMult[tier])) };
}
/** Upgrade standing of a furniture/toy item: {itemId, tier, tierName, maxTier, nextPrice, canUpgrade, comfort, play, attract}. */
export function upgradeInfo(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it || (it.category !== 'furniture' && it.category !== 'toy')) return null;
  const tier = tierOf(state, itemId), nextPrice = upgradePrice(state, itemId);
  return { itemId, tier, tierName: tier ? T.upgrade.names[tier - 1] : null, nextTierName: nextPrice ? T.upgrade.names[tier] : null, maxTier: T.upgrade.maxTier,
    nextPrice, canUpgrade: !!state.owned[itemId] && !!nextPrice && canAfford(state, nextPrice),
    comfort: itemComfort(state, itemId), play: itemPlay(state, itemId), attract: 1 + T.upgrade.attract * tier,
    keepsakeSeat: T.keepsakeLikedSeat + T.keepsakeTier * tier };
}
/**
 * How close a species is to leaving its keepsake, on the porch as it is right now.
 * {speciesId, has, keepsakeAt, eligible, eligibleAt, daysKnown, perVisit, perDay, mood, factors: {food, seat, pity}, tips}
 * perVisit = the chance if it came now (its best free liked seat assumed), perDay = the same over a day of its usual visits.
 * mood: 'given' | 'stranger' (not met / too soon) | 'wary' | 'curious' | 'fond' | 'devoted' (perDay < 4%, < 12%, < 30%, more).
 * tips: what would raise it, best first: {kind: 'food', seedId} | {kind: 'seat', itemId, owned} | {kind: 'upgrade', itemId, tier}.
 */
export function keepsakeOdds(state, speciesId, now = state.lastTick) {
  const bird = BIRD_BY_ID[speciesId];
  if (!bird) return null;
  const e = state.journal[speciesId];
  const base = { speciesId, has: !!e?.keepsakeAt, keepsakeAt: e?.keepsakeAt || null };
  const tips = [];
  const loaded = seedAmount(state, now) > 0 ? state.porch.feeder.seedId : null;
  if (!bird.night && loaded !== bird.diet[0]) tips.push({ kind: 'food', seedId: bird.diet[0] });
  const likedOut = bird.likes.filter(id => state.porch.spots.includes(id));
  for (const id of bird.likes) if (!likedOut.includes(id)) tips.push({ kind: 'seat', itemId: id, owned: !!state.owned[id] });
  for (const id of likedOut) if (tierOf(state, id) < T.upgrade.maxTier) tips.push({ kind: 'upgrade', itemId: id, tier: tierOf(state, id) });
  if (base.has) return { ...base, eligible: false, eligibleAt: null, daysKnown: 0, perVisit: 0, perDay: 0, mood: 'given', factors: null, tips: [] };
  const known = e && e.firstSeenAt !== null;
  const eligibleAt = known ? e.firstSeenAt + T.keepsakeMinHours * HOUR : null;
  const row = poolRates(state, now).rows.find(r => r.bird.id === speciesId);
  const seat = bird.night ? null : likedOut.slice().sort((a, b) => tierOf(state, b) - tierOf(state, a))[0] || null;   // an owl sits on a night perch
  const f = keepsakeFactors(state, bird, { why: row ? row.why : 'scatter', seedId: loaded, seat, liked: !!seat }, now);
  const perVisit = Math.min(1, T.keepsakeBase[bird.rarity - 1] * f.food * f.seat * f.pity);
  const visitsPerDay = bird.night ? nightVisitsPerDay(state, bird) : row ? landsPerHour(bird, row.base) * 24 : 0;
  const eligible = !!known && e.visits >= 1 && now >= eligibleAt;
  const perDay = eligible ? 1 - Math.pow(1 - perVisit, visitsPerDay) : 0;
  const mood = !eligible ? 'stranger' : perDay < 0.04 ? 'wary' : perDay < 0.12 ? 'curious' : perDay < 0.3 ? 'fond' : 'devoted';
  return { ...base, eligible, eligibleAt, daysKnown: f.days, perVisit, perDay, mood, factors: { food: f.food, seat: f.seat, pity: f.pity }, tips };
}
/**
 * Plain-language needs of a species, for "what does this bird want?" cards.
 * {speciesId, foods: [{seedId, favourite, feeders: [feederId], feederOwned, loaded}], likes: [{itemId, owned, placed, tier}],
 *  eatsFreeSeed, onHomeList, comesNow (it could arrive with the porch as it is), why ('food'|'scatter'|'decor'|null)}
 */
export function birdNeeds(state, speciesId, now = state.lastTick) {
  const bird = BIRD_BY_ID[speciesId];
  if (!bird) return null;
  const loaded = seedAmount(state, now) > 0 ? state.porch.feeder.seedId : null;
  const foods = bird.diet.map((seedId, i) => {
    const feeders = ITEMS.filter(f => f.category === 'feeder' && f.accepts.includes(seedId)).map(f => f.id);
    return { seedId, favourite: i === 0, feeders, feederOwned: feeders.some(id => state.owned[id]), loaded: loaded === seedId };
  });
  const likes = bird.likes.map(itemId => ({ itemId, owned: !!state.owned[itemId], placed: state.porch.spots.includes(itemId), tier: tierOf(state, itemId) }));
  const row = (bird.night ? nightPool(state, now) : poolRates(state, now)).rows.find(r => r.bird.id === speciesId);
  return { speciesId, foods, likes, eatsFreeSeed: bird.diet.includes('mixed_seed'), onHomeList: state.homeList.includes(speciesId),
    comesNow: !!row, why: row ? row.why : null, night: !!bird.night };
}
/** Birds waiting on the railing for a seat right now: [{speciesId, why, since, until}] (real birds: one lands as soon as a seat frees). */
export function waitingBirds(state, now = state.lastTick) {
  return state.waiting.filter(w => w.until > now && !isPresent(state, w.speciesId));
}
/**
 * What a bird on the railing wears: {look, morph}. One that rests there wears what it wore on its last visit; one that
 * waits for a seat (or whose last visit was not written down) has a look that fits its species and the month.
 */
export function restingLook(state, speciesId, now = state.lastTick) {
  const e = state.journal[speciesId], wore = e?.wore;
  if (wore && !isWaiting(state, speciesId, now) && (wore.look === '' || e.looks[wore.look] === true)) return { look: wore.look, morph: wore.morph ? rareLookOf(speciesId) : '' };
  return { look: lookOf(speciesId, hashInt(e?.lastSeenAt || 0, e?.visits || 0), now), morph: '' };
}
/** Price of the next porch spot, or null when all are unlocked. */
export function nextSpotPrice(state) {
  return T.spotPrices[state.porch.spots.length - T.startSpots] || null;
}
/** Everything about the feeder for display. */
export function feederInfo(state, now = state.lastTick) {
  const f = state.porch.feeder;
  const item = ITEM_BY_ID[f.itemId];
  const amount = seedAmount(state, now);
  const used = state.visitors.filter(v => v.spot === 'feeder').length;
  return { itemId: f.itemId, item, seedId: f.seedId, seed: f.seedId ? ITEM_BY_ID[f.seedId] : null, amount, capacity: item.capacity, pct: amount / item.capacity,
    empty: amount <= 0, perches: item.perches, perchesUsed: used, accepts: item.accepts, flurry: now < f.flurryUntil,
    emptyAt: amount > 0 ? seedEmptyAt(state) : null };
}
/** Where birds can sit and who is sitting there. */
export function availableSpots(state) {
  const feeder = ITEM_BY_ID[state.porch.feeder.itemId];
  const onFeeder = state.visitors.filter(v => v.spot === 'feeder');
  const porch = state.porch.spots.map((itemId, index) => {
    const vs = state.visitors.filter(x => x.spot === index);
    const seats = itemId ? seatsOf(itemId) : 0;
    return { index, itemId, visitorId: vs[0] ? vs[0].id : null, visitorIds: vs.map(v => v.id), seats, freeSeats: Math.max(0, seats - vs.length), free: !!itemId && vs.length < seats };
  });
  return {
    feeder: { itemId: feeder.id, perches: feeder.perches, used: onFeeder.length, free: Math.max(0, feeder.perches - onFeeder.length), visitorIds: onFeeder.map(v => v.id) },
    porch,
    emptySpots: porch.filter(p => !p.itemId).map(p => p.index),
    freeSeats: Math.max(0, feeder.perches - onFeeder.length) + porch.reduce((n, p) => n + p.freeSeats, 0),
    unlocked: state.porch.spots.length, max: T.startSpots + T.spotPrices.length, nextPrice: nextSpotPrice(state),
  };
}
/** The pose a visitor is striking at `now`: 'perch' | 'peck' | 'sing' | 'fluff' | 'fly' | 'sleep'. Changes every TUNING.poseMs. */
export function visitorPose(visitor, now) {
  if (now - visitor.arrivedAt < 1500 || visitor.leaveAt - now < 1500) return 'fly';
  const slot = Math.floor((now - visitor.arrivedAt) / T.poseMs);
  if (visitor.why === 'roost') return hashInt(visitor.poseSeed, slot) % 6 ? 'sleep' : 'fluff';   // an owl dozing in the box doorway by day
  const pool = BIRD_BY_ID[visitor.speciesId]?.night ? ['perch', 'perch', 'perch', 'peck', 'peck', 'sing', 'fluff']   // an owl at night: watching the lawn, now and then calling
    : visitor.spot === 'feeder'
    ? ['peck', 'peck', 'peck', 'perch', 'perch', 'sing', 'fluff']
    : ['perch', 'perch', 'perch', 'sing', 'sing', 'fluff', 'fluff', 'sleep'];
  return pool[hashInt(visitor.poseSeed, slot) % pool.length];
}
/** Range of stars a photo of this visitor could get right now: {min, max, shotsLeft}. */
export function photoOdds(state, visitor, now = state.lastTick) {
  const bird = BIRD_BY_ID[visitor.speciesId];
  const pose = visitorPose(visitor, now);
  return { pose, min: photoScore(state, bird, pose, 0, false), max: photoScore(state, bird, pose, 0.999, false), shotsLeft: Math.max(0, T.maxShots - visitor.photos) };
}
/** Shop rows: every item with owned/placed/affordable flags. Optional category filter. */
export function shopCatalog(state, category) {
  return ITEMS.filter(it => !category || it.category === category).map(it => ({
    item: it, id: it.id, category: it.category, price: it.price,
    owned: it.category === 'seed' ? !!it.free : !!state.owned[it.id],
    stock: it.category === 'seed' ? (it.free ? Infinity : state.pantry[it.id] || 0) : (state.owned[it.id] ? 1 : 0),
    placed: placedAt(state, it.id), loaded: state.porch.feeder.seedId === it.id,
    affordable: canAfford(state, it.price),
    tier: tierOf(state, it.id), upgradePrice: upgradePrice(state, it.id),
    canBuy: it.category === 'seed' ? !it.free && canAfford(state, it.price) : !state.owned[it.id] && canAfford(state, it.price),
    feeders: it.category === 'seed' ? ITEMS.filter(f => f.category === 'feeder' && f.accepts.includes(it.id)).map(f => f.id) : undefined,
    sizes: it.category === 'seed' ? seedSizes(state, it.id) : undefined,
  }));
}
/**
 * Which birds an item or seed brings in. For a seed: birds that eat it. For furniture/toys: birds that like it.
 * For a feeder: birds that eat any seed it accepts. Returns species ids split by where the player stands with them.
 */
export function attractionPreview(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return null;
  const match = b => it.category === 'seed' ? b.diet.includes(itemId)
    : it.category === 'feeder' ? b.diet.some(d => it.accepts.includes(d))
    : b.likes.includes(itemId);
  const all = BIRDS.filter(match);
  const listed = all.filter(b => state.homeList.includes(b.id));
  return {
    itemId,
    listed: listed.filter(b => isEnabled(state, b.id)).map(b => b.id),        // on the home list and allowed to visit
    hidden: listed.filter(b => !isEnabled(state, b.id)).map(b => b.id),       // on the home list but switched off
    newToJournal: listed.filter(b => !state.journal[b.id]?.seenHome).map(b => b.id), // listed, not yet seen at home
    elsewhere: all.length - listed.length,                                     // birds out in the world you have not brought home
    total: all.length,
  };
}
/**
 * For every bird on the home list: how often it comes with the porch as it is, and if it cannot, why.
 * rate is the species' own arrival rate (what the simulation draws from); perHour is the visits per hour that
 * really works out to once its stay and revisit pause are counted; why is 'food' | 'scatter' | 'decor' | null.
 */
export function visitChances(state, now = state.lastTick) {
  const f = state.porch.feeder;
  const loaded = seedAmount(state, now) > 0 ? f.seedId : null;
  const pool = poolRates(state, now);
  const byId = Object.fromEntries(pool.rows.map(r => [r.bird.id, r]));
  const total = pool.regular + pool.rare;
  const nightById = Object.fromEntries(nightPool(state, now).rows.map(r => [r.bird.id, r]));
  return porchList(state).map(id => {                          // v14: on a stay, the birds of the place
    const bird = BIRD_BY_ID[id];
    const enabled = canCome(state, id);
    const row = bird.night ? nightById[id] : byId[id];
    const rate = row ? row.base : 0;
    const perHour = !row ? 0 : bird.night ? HOUR / (HOUR / rate + (row.why === 'roost' ? (T.night.roostStayMs[0] + T.night.roostStayMs[1]) / 2 : (T.night.stayMs[0] + T.night.stayMs[1]) / 2) + T.revisitMs[bird.rarity - 1]) : landsPerHour(bird, rate);
    // v13: a night bird has no food; out of its hours it is 'daytime' (or 'no_clock' before the phone's time is known)
    const reason = !enabled ? 'hidden' : bird.night ? (row ? null : porchTime(state, now) ? 'daytime' : 'no_clock') : !loaded ? 'no_seed' : !row ? 'wrong_food' : null;
    return { speciesId: id, enabled, eats: !!loaded && bird.diet.includes(loaded), likedPlaced: bird.likes.filter(l => state.porch.spots.includes(l)),
      why: row ? row.why : null, rate, perHour, everyMs: perHour > 0 ? Math.round(HOUR / perHour) : null, weight: rate, share: total > 0 && !bird.night ? rate / total : 0, night: !!bird.night,
      reason, present: isPresent(state, id), coolingUntil: isCooling(state, id, now) ? state.cooldowns[id] : null };
  });
}
/**
 * Expected arrivals per hour right now: the summed rates of every species that could actually land this
 * minute (not already here, not inside its revisit pause, a seat free). 0 when the feeder is empty.
 */
export function trafficRate(state, now = state.lastTick) {
  let sum = 0;   // (with every seat taken a newcomer waits on the railing for the next free one, so it still counts)
  for (const r of poolRates(state, now).rows) if (!isPresent(state, r.bird.id) && !isCooling(state, r.bird.id, now) && !isWaiting(state, r.bird.id, now)) sum += r.rate;
  return sum;
}
/**
 * "What if" traffic: who would come, and how often, with a given feeder / seed / set of placed items
 * (each defaults to what is out now). Ignores who is on the porch, revisit pauses and flurries.
 * Returns { feederId, seedId, rate, perHour, rows: [{speciesId, rate, perHour, why}] }, most frequent first.
 * perHour is the honest "visits you will count" figure; rate is the raw formula rate behind it.
 */
export function ratePreview(state, { feederId, seedId, spots } = {}) {
  const feeder = ITEM_BY_ID[feederId || state.porch.feeder.itemId];
  if (seedId === undefined) seedId = feeder.accepts.includes(state.porch.feeder.seedId) ? state.porch.feeder.seedId : feeder.accepts[0];
  const pool = poolRates(state, state.lastTick, { feederId: feeder.id, seedId, spots });
  const rows = pool.rows.map(r => ({ speciesId: r.bird.id, rate: r.base, perHour: landsPerHour(r.bird, r.base), why: r.why })).sort((a, b) => b.perHour - a.perHour);
  return { feederId: feeder.id, seedId, rate: pool.regular + pool.rare, perHour: rows.reduce((sum, r) => sum + r.perHour, 0), rows };
}
/** Price of the next habitat sponsorship level for a region, or null at the top level. */
export function reservePrice(state, regionId) {
  const level = state.reserves[regionId] || 0;
  if (!REGION_BY_ID[regionId] || level >= T.reserve.maxLevel) return null;
  const next = level + 1;
  const price = { coins: round5(T.reserve.coinBase * Math.pow(T.reserve.coinGrowth, level)), trinkets: T.reserve.trinketsPerLevel * next, feathers: T.reserve.feathersPerLevel * next };
  return price;
}
/** One row per region: sponsorship level, what the next level costs, and whether it can be bought now. */
export function reserveOptions(state) {
  return REGIONS.map(r => {
    const level = state.reserves[r.id] || 0;
    const price = reservePrice(state, r.id);
    const listed = BIRDS_IN[r.id].filter(b => state.homeList.includes(b.id)).length;
    const reason = !price ? 'max_level' : !listed ? 'no_birds' : !canAfford(state, price) ? 'cannot_afford' : null;
    return { regionId: r.id, region: r, level, maxLevel: T.reserve.maxLevel, bonus: T.reserve.bonus * level, nextBonus: price ? T.reserve.bonus * (level + 1) : null,
      price, listed, affordable: !!price && canAfford(state, price), available: !reason, reason };
  });
}
/** One species' standing with the player. */
export function birdStatus(state, speciesId) {
  const bird = BIRD_BY_ID[speciesId];
  if (!bird) return null;
  const e = state.journal[speciesId] || blankEntry();
  const onHomeList = state.homeList.includes(speciesId);
  return { speciesId, bird, onHomeList, enabled: onHomeList && isEnabled(state, speciesId), known: e.seenHome || e.seenAway || onHomeList,
    seenHome: e.seenHome, seenAway: e.seenAway, visits: e.visits, firstSeenAt: e.firstSeenAt, firstSeenAwayAt: e.firstSeenAwayAt, lastSeenAt: e.lastSeenAt,
    looks: { m: !!e.looks?.m, f: !!e.looks?.f, ...(SEASON_LOOKS[speciesId] ? { [SEASON_LOOKS[speciesId].variant]: !!e.looks?.[SEASON_LOOKS[speciesId].variant] } : {}), ...(SEASON_LOOKS[speciesId]?.fVariant ? { [SEASON_LOOKS[speciesId].fVariant]: !!e.looks?.[SEASON_LOOKS[speciesId].fVariant] } : {}), ...(bird.forms ? { [bird.forms.variant]: !!e.looks?.[bird.forms.variant] } : {}) }, female: !!bird.female,
    seasonLook: SEASON_LOOKS[speciesId] ? { variant: SEASON_LOOKS[speciesId].variant, label: SEASON_LOOKS[speciesId].label, who: SEASON_LOOKS[speciesId].who, fVariant: SEASON_LOOKS[speciesId].fVariant || null, months: SEASON_LOOKS[speciesId].months.slice() } : null,
    migrant: migrantInfo(speciesId, state.lastTick),
    rareLook: rareLookOf(speciesId), rare: e.rare ? { look: e.rare.look, firstAt: e.rare.firstAt, seen: e.rare.seen, photo: e.rare.photo || null } : null,
    hasKeepsake: !!e.keepsakeAt, keepsakeAt: e.keepsakeAt, keepsakeVisits: typeof e.keepsakeVisits === 'number' ? e.keepsakeVisits : null, keepsakeMood: keepsakeOdds(state, speciesId).mood, photos: e.photos, bestPhoto: e.photos[0] || null, bestQuality: e.bestQuality, photoCount: e.photoCount,
    present: state.visitors.some(v => v.speciesId === speciesId) };
}
/** Journal progress counters, overall and per region. */
export function journalCompletion(state) {
  const blank = () => ({ total: 0, listed: 0, seenHome: 0, seenAway: 0, photographed: 0, keepsakes: 0, fiveStar: 0, pairs: 0, pairTotal: 0, rare: 0, rarePhotos: 0, seasonLooks: 0, seasonLookTotal: 0 });
  const all = blank(), byRegion = {};
  for (const b of BIRDS) {
    const r = (byRegion[b.region] ||= blank());
    const e = state.journal[b.id];
    for (const o of [all, r]) {
      o.total++;
      if (state.homeList.includes(b.id)) o.listed++;
      if (e?.seenHome) o.seenHome++;
      if (e?.seenAway) o.seenAway++;
      if (e?.photoCount) o.photographed++;
      if (e?.keepsakeAt) o.keepsakes++;
      if (e?.bestQuality >= 5) o.fiveStar++;
      if (b.female) { o.pairTotal++; const sl = SEASON_LOOKS[b.id]; if ((e?.looks?.m || (sl && sl.who === 'm' && e?.looks?.[sl.variant])) && e?.looks?.f) o.pairs++; }
      if (e?.rare) { o.rare++; if (e.rare.photo) o.rarePhotos++; }
      if (SEASON_LOOKS[b.id]) { o.seasonLookTotal++; if (e?.looks?.[SEASON_LOOKS[b.id].variant]) o.seasonLooks++; }
    }
  }
  return { ...all, byRegion, homeComplete: !!state.homeRegion && byRegion[state.homeRegion].seenHome === byRegion[state.homeRegion].total, rosterComplete: all.listed === all.total, complete: all.seenHome === all.total };
}
/** How far a region is from home, as a rank: 1 = the nearest of the five destinations .. 5 = the farthest. */
export function tripDistance(state, regionId) {
  const home = T.travel[state.homeRegion];
  const d = id => Math.hypot(home.x - T.travel[id].x, home.y - T.travel[id].y);
  const order = REGIONS.map(r => r.id).filter(id => id !== state.homeRegion).sort((a, b) => d(a) - d(b));
  return order.indexOf(regionId) + 1;
}
/** Coin cost of a trip to `regionId` right now. */
export function tripCost(state, regionId) {
  return tripBaseFare(state, regionId) + T.tripCostStep * BIRDS_IN[regionId].filter(b => state.homeList.includes(b.id)).length;
}
/** The fare to a region before any of its birds are home: distance and how dear the region is. */
export function tripBaseFare(state, regionId) {
  return round5((T.tripCostBase + T.tripCostPerDist * tripDistance(state, regionId)) * T.travel[regionId].rich);
}
/** Birds on the home list that were brought home from a trip: [speciesId]. A bird kept from an earlier home was not. */
export function tripBirds(state) {
  const brought = new Set(state.tripLog.map(x => x.speciesId));
  return state.homeList.filter(id => brought.has(id));
}
/**
 * Standing invitations: trip birds on the home list (enabled) that have not visited the porch yet, oldest first.
 * While TUNING.invite.max are open, no new trip can start: the porch has to bring them in.
 */
export function openInvites(state) {
  return state.homeList.filter(id => !state.hidden[id] && isInvited(state, BIRD_BY_ID[id]));
}
/** One row per open invitation: what would lure it, and whether the porch already does. */
export function inviteInfo(state, now = state.lastTick) {
  const rows = poolRates(state, now).rows.concat(nightPool(state, now).rows);   // an owl brought home comes by night
  return openInvites(state).map(id => {
    const row = rows.find(r => r.bird.id === id);
    const log = state.tripLog.slice().reverse().find(x => x.speciesId === id);
    return { speciesId: id, since: log ? log.finishedAt : null, lured: !!row, why: row ? row.why : null,
      perHour: row ? landsPerHour(row.bird, row.base) : 0, everyMs: row ? HOUR / landsPerHour(row.bird, row.base) : null, needs: birdNeeds(state, id, now) };
  });
}
/** Real-time length of a trip to `regionId`, in ms. */
export function tripDuration(state, regionId, guide = false) {
  return Math.round((T.tripMsBase + T.tripMsPerDist * tripDistance(state, regionId)) * (guide ? T.guide.durationMult : 1) / (15 * MIN)) * 15 * MIN;
}
/** Trinkets a local guide costs for a trip to `regionId`: {trinkets}. */
export function guidePrice(state, regionId) {
  return { trinkets: round5(T.guide.trinketsBase + T.guide.trinketsPerDist * tripDistance(state, regionId)) };
}
/** v14: what a stay of `lengthId` at `regionId` costs: {coins} (the region's fare x the length's fareMult), plus the guide's {trinkets}. */
export function stayPrice(state, regionId, lengthId, guide = false) {
  const len = STAY_LENGTH_BY_ID[lengthId];
  if (!len || !REGION_BY_ID[regionId] || !state.homeRegion) return null;
  const coins = round5(tripCost(state, regionId) * len.fareMult);
  return guide ? { coins, trinkets: round5(guidePrice(state, regionId).trinkets * len.fareMult) } : { coins };
}
/** v14: the most "Invite home" marks a stay can hold: what the full stay earns plus the invites kept, in whole invites. */
function stayInviteCap(state, st) { return Math.floor((state.inviteHalves + lengthOf(st).halves) / 2); }
/** v14: the stay lengths, each {id, name, ms, halves (invites in halves a full stay earns), invites (whole invites it can bring with those kept)}. */
export function stayLengths(state) {
  return T.stay.lengths.map(l => ({ id: l.id, name: l.name, ms: l.ms, halves: l.halves, totalHalves: (state.inviteHalves || 0) + l.halves, invites: Math.floor(((state.inviteHalves || 0) + l.halves) / 2) }));
}
/**
 * One row per region other than home: its fare, the price of each stay length, which birds are still missing, whether you
 * can go. `lengths`: [{id, name, ms, halves, invites, price ({coins}), guidePrice ({coins, trinkets}), affordable, guideAffordable}].
 * `reason`: null, 'trip_in_progress', 'expedition_in_progress' or 'cannot_afford' (not even the shortest stay).
 */
export function tripOptions(state) {
  if (!state.homeRegion) return [];
  return REGIONS.filter(r => r.id !== state.homeRegion).map(r => {
    const birds = BIRDS_IN[r.id];
    const owned = birds.filter(b => state.homeList.includes(b.id)).map(b => b.id);
    const missing = birds.filter(b => !state.homeList.includes(b.id)).map(b => b.id);
    const cost = tripCost(state, r.id);
    const lengths = stayLengths(state).map(l => {
      const price = stayPrice(state, r.id, l.id), withGuide = stayPrice(state, r.id, l.id, true);
      return { ...l, price, guidePrice: withGuide, affordable: canAfford(state, price), guideAffordable: canAfford(state, withGuide) };
    });
    const busy = state.trip ? 'trip_in_progress' : state.expedition ? 'expedition_in_progress' : null;
    const reason = busy || (lengths.some(l => l.affordable) ? null : 'cannot_afford');
    const gPrice = guidePrice(state, r.id);
    return { regionId: r.id, region: r, cost, lengths, owned, missing, guidePrice: gPrice,
      seenAway: missing.filter(id => state.journal[id]?.seenAway), total: birds.length, complete: missing.length === 0,
      fareStep: missing.length ? T.tripCostStep : 0, souvenir: missing.length ? null : souvenirFor(cost),
      affordable: lengths.some(l => l.affordable), available: !reason, reason, views: viewOptions(state, r.id) };
  });
}
/**
 * What a move to `regionId` would do: gain = its birds not yet on the list, keep / drop = the current home's birds
 * that stay on the list or leave it (see TUNING.move.keep), price = {coins}.
 */
export function movePlan(state, regionId) {
  const gain = BIRDS_IN[regionId].map(b => b.id).filter(id => !state.homeList.includes(id));
  const old = state.homeRegion ? BIRDS_IN[state.homeRegion].map(b => b.id).filter(id => state.homeList.includes(id)) : [];
  const stays = id => T.move.keep === 'all' || (T.move.keep !== 'none' && !!state.journal[id]?.seenHome);
  const keep = old.filter(stays), drop = old.filter(id => !stays(id));
  return { regionId, gain, keep, drop, price: { coins: round5(T.move.coinBase + T.move.perNewBird * gain.length) } };
}
/** One row per region you could move to: movePlan plus whether you can go now and why not. */
export function moveOptions(state) {
  if (!state.homeRegion) return [];
  return REGIONS.filter(r => r.id !== state.homeRegion).map(r => {
    const plan = movePlan(state, r.id);
    const affordable = canAfford(state, plan.price);
    const reason = state.homeStash ? 'away' : state.trip && state.trip.regionId === r.id ? 'trip_there' : !affordable ? 'cannot_afford' : null;   // v14: not mid-trip
    return { ...plan, region: r, affordable, available: !reason, reason };
  });
}
// ───────────── porch views ─────────────
/** The holiday the home porch is dressed for at time t (the phone's local date), or null. */
export function holidayOf(state, t) { return onExpedition(state) ? null : holidayOn(porchRegionOf(state), t, state.holidays); }   // v14: the place you are staying keeps its own holidays
/** The porch view to draw: state.homeView, or the home region's classic view (its region id); null with no home. */
export function homeViewOf(state) { return state.homeRegion ? state.homeView || state.homeRegion : null; }
/** The home region's porch views in display order, each `{...view, current}`. Changing among them is free (setView). */
export function viewOptions(state, regionId = state.homeRegion) {
  if (!regionId) return [];
  const st = stayOf(state);
  const cur = regionId === state.homeRegion ? homeViewOf(state) : st && st.regionId === regionId ? st.viewId || regionId : regionId;
  return (VIEWS_BY_REGION[regionId] || []).map(v => ({ ...v, current: v.id === cur }));
}
/**
 * The trip in progress (or null): timing plus what has been seen so far. A v14 stay has `stay: true` and
 * {lengthId, length, viewId, seen, newSeen (seen there, not on your list), invites (marked "Invite home"), inviteCap (most
 * marks), earnedNow (invites a "Go home" now would give, kept ones included), invitesAtEnd, keptHalves, setupDiffers}.
 */
export function tripStatus(state, now = state.lastTick) {
  const t = state.trip;
  if (!t) return null;
  const total = t.endsAt - t.startedAt;
  if (t.kind === 'stay') {
    const len = lengthOf(t), stayed = Math.max(0, Math.min(now, t.endsAt) - t.startedAt);
    const kept = state.inviteHalves || 0;
    return { stay: true, regionId: t.regionId, region: REGION_BY_ID[t.regionId], lengthId: len.id, length: len, viewId: t.viewId || t.regionId,
      startedAt: t.startedAt, endsAt: t.endsAt, remainingMs: Math.max(0, t.endsAt - now), progress: Math.min(1, Math.max(0, (now - t.startedAt) / total)),
      ready: now >= t.endsAt, guide: !!t.guide, seen: t.seen.slice(), newSeen: t.seen.filter(id => !state.homeList.includes(id)), invites: t.invites.slice(),
      inviteCap: stayInviteCap(state, t), earnedNow: Math.floor((kept + 2 * Math.floor(stayed / DAY)) / 2), invitesAtEnd: Math.floor((kept + len.halves) / 2),
      keptHalves: kept, complete: !!t.complete,
      setupDiffers: !!state.homeStash && state.porch.spots.some((id, i) => id !== (state.homeStash.spots[i] ?? null)),
      sightings: t.seen.slice(), newSightings: t.seen.filter(id => !state.homeList.includes(id)), sightingsToCome: 0 };
  }
  return { regionId: t.regionId, region: REGION_BY_ID[t.regionId], startedAt: t.startedAt, endsAt: t.endsAt, remainingMs: Math.max(0, t.endsAt - now),
    progress: Math.min(1, Math.max(0, (now - t.startedAt) / total)), ready: now >= t.endsAt, guide: !!t.guide, sightings: t.sightings.slice(),
    newSightings: [...new Set(t.sightings)].filter(id => !state.homeList.includes(id)), sightingsToCome: t.plan.length };
}
// ───────────── expeditions (v11) ─────────────
/** Expeditions open after TUNING.expedition.unlockTrips finished regular trips. */
export function expeditionsUnlocked(state) {
  return !!state.homeRegion && (state.stats.trips || 0) >= T.expedition.unlockTrips;
}
/** The save's record of one expedition (created if a save somehow lacks it). */
function expeditionRecord(state, expeditionId) {
  if (!state.expeditions || typeof state.expeditions !== 'object') state.expeditions = {};
  return (state.expeditions[expeditionId] ||= blankExpeditionRecord());
}
const readRecord = (state, expeditionId) => (state.expeditions && state.expeditions[expeditionId]) || blankExpeditionRecord();
const isComplete = rec => rec.completedAt !== null && rec.completedAt !== undefined;
/**
 * What the next expedition there costs: `{coins, feathers}` plus the guide's `trinkets` when one is hired. The full fare
 * until the place is complete; then a revisit: `revisitCoinShare` of the coins and no feather.
 */
function expeditionPrice(state, ex, guide) {
  const rec = readRecord(state, ex.id), TX = T.expedition;
  const revisit = isComplete(rec);
  const coins = revisit ? Math.round((ex.fare.coins || 0) * TX.revisitCoinShare) : ex.fare.coins || 0;
  const feathers = revisit ? 0 : ex.fare.feathers || 0;
  return { coins, feathers, ...(guide ? { trinkets: ex.guide.trinkets || 0 } : {}) };
}
/** What a repeat sighting of an expedition bird pays: `{coins, feathers}` (round5(footageK / find) coins; the legend: legendFootage). */
function footageFee(bird) {
  const TX = T.expedition;
  return bird.legend ? { coins: TX.legendFootage.coins || 0, feathers: TX.legendFootage.feathers || 0 } : { coins: round5(TX.footageK / bird.find), feathers: 0 };
}
/** Clues needed before the legend is certain: pityClues, or gearPity fewer when the legend's gear is owned. */
function pityAt(state, legend) {
  const TX = T.expedition;
  return Math.max(1, TX.pityClues - (legend.gear && state.owned[legend.gear] ? TX.gearPity : 0));
}
/**
 * Real-time length of an expedition, in ms: 3 hours, guide or not (v14, Monti: "They are limited to the 3 hour trip
 * option only"). `guide` is kept for callers; a guide no longer shortens it.
 */
export function expeditionDuration(expeditionId, guide = false) {
  return EXPEDITION_BY_ID[expeditionId] ? T.expeditionMs : 0;
}
/**
 * The odds of finding each bird on the next expedition there: one row per bird in display order,
 * `{speciesId, bird, legend, found, base, gear, gearOwned, gearMult, guide, guideMult, clues, clueBonus, pityAt, gearPity,
 * pity, chance, footage}` (`footage`: `{coins, feathers}` a repeat sighting of it pays). `null` for an unknown expedition. `gear` is the camera item that helps (or null): show "the trail cam
 * helps here". On the legend's row `pityAt` is the clue count that makes it certain (one fewer when its gear is owned:
 * `gearPity`); null on the other rows. These are the rolled odds only: the new-bird guarantee comes on top.
 */
export function expeditionChances(state, expeditionId, guide = false) {
  const ex = typeof expeditionId === 'string' ? EXPEDITION_BY_ID[expeditionId] : null;
  if (!ex) return null;
  const rec = readRecord(state, ex.id), TX = T.expedition;
  guide = !!guide;
  return ex.birds.map(id => {
    const b = EXPEDITION_BIRD_BY_ID[id];
    const gearOwned = !!(b.gear && state.owned[b.gear]);
    const gearMult = gearOwned ? TX.gearMult : 1, guideMult = guide ? TX.guide.findMult : 1;
    const clueBonus = b.legend ? rec.clues * TX.clueBonus : 0;
    const need = b.legend ? pityAt(state, b) : null;
    const pity = !!b.legend && rec.clues >= need;
    const chance = pity ? 1 : Math.min(TX.maxChance, (b.find + clueBonus) * gearMult * guideMult);
    return { speciesId: id, bird: b, legend: !!b.legend, found: rec.found[id] !== undefined, base: b.find, gear: b.gear || null, gearOwned, gearMult,
      guide, guideMult, clues: b.legend ? rec.clues : 0, clueBonus, pityAt: need, gearPity: !!b.legend && gearOwned, pity, chance, footage: footageFee(b) };
  });
}
/**
 * One row per expedition: `{expeditionId, expedition, cost ({coins, feathers}: what the next one costs), fullFare
 * ({coins, feathers}: the data fare), revisit (complete: the lower fare), durationMs, guidePrice ({trinkets}),
 * guideDurationMs, found: [speciesId], missing: [speciesId], newBirdSure (a new bird is certain), clues, pityClues,
 * pityAt (clues that make the legend certain, one fewer with its gear), gearPity, clueNotes ([text]: the diary notes of
 * the clues held; every note once the legend is found), footage ([{speciesId, coins, feathers}]: what a repeat sighting
 * of each bird pays, in display order), legend, legendFound, complete, trips, unlockTrips, available, reason, affordable,
 * guideAffordable}`. `reason`: null, 'expeditions_locked', 'trip_in_progress', 'expedition_in_progress', 'notes_unopened' or 'cannot_afford'.
 */
export function expeditionOptions(state) {
  const unlocked = expeditionsUnlocked(state);
  const busy = state.trip ? 'trip_in_progress' : state.expedition ? 'expedition_in_progress' : state.expeditionNotes ? 'notes_unopened' : null;
  return EXPEDITIONS.map(ex => {
    const rec = readRecord(state, ex.id), legend = EXPEDITION_BIRD_BY_ID[ex.legend];
    const cost = expeditionPrice(state, ex, false), withGuide = expeditionPrice(state, ex, true);
    const found = ex.birds.filter(id => rec.found[id] !== undefined), missing = ex.birds.filter(id => rec.found[id] === undefined);
    const complete = isComplete(rec);
    const affordable = canAfford(state, cost);
    const reason = !unlocked ? 'expeditions_locked' : busy || (!affordable ? 'cannot_afford' : null);
    const need = pityAt(state, legend);
    return { expeditionId: ex.id, expedition: ex, cost, fullFare: { coins: ex.fare.coins || 0, feathers: ex.fare.feathers || 0 },
      revisit: complete, durationMs: expeditionDuration(ex.id), guidePrice: { trinkets: withGuide.trinkets },
      guideDurationMs: expeditionDuration(ex.id, true), found, missing, newBirdSure: missing.some(id => id !== ex.legend) || (missing.includes(ex.legend) && rec.clues >= need),
      clues: rec.clues, pityClues: T.expedition.pityClues, pityAt: need, gearPity: need < T.expedition.pityClues,
      signGame: !!SIGN_GAMES[ex.id], lead: rec.lead || 0, leadPerClue: T.expedition.signs.perClue,
      clueNotes: (legend.clues || []).slice(0, rec.found[ex.legend] !== undefined ? undefined : rec.clues),
      footage: ex.birds.map(id => ({ speciesId: id, ...footageFee(EXPEDITION_BIRD_BY_ID[id]) })),
      legend: ex.legend, legendFound: rec.found[ex.legend] !== undefined, complete, trips: rec.trips, unlockTrips: T.expedition.unlockTrips,
      available: !reason, reason, affordable, guideAffordable: !reason && canAfford(state, withGuide) };
  });
}
/** The expedition under way (or null): timing plus what has been found so far (the plan itself stays a secret). */
export function expeditionStatus(state, now = state.lastTick) {
  const x = state.expedition;
  if (!x) return null;
  const rec = readRecord(state, x.expeditionId);
  const total = Math.max(1, x.endsAt - x.startedAt);
  return { expeditionId: x.expeditionId, expedition: EXPEDITION_BY_ID[x.expeditionId], startedAt: x.startedAt, endsAt: x.endsAt,
    remainingMs: Math.max(0, x.endsAt - now), progress: Math.min(1, Math.max(0, (now - x.startedAt) / total)), ready: now >= x.endsAt, guide: !!x.guide,
    sightings: x.sightings.slice(), newSightings: x.sightings.filter(id => rec.found[id] === undefined),
    signs: signsStatus(state, x, now) };
}
/**
 * The expedition's round of tracking (1.30.0): null where the place has no sign game, else `{available, played, wrong,
 * points, reason}`; `reason` is null, 'already_tracked', 'expedition_over' or 'legend_found'. The round itself:
 * signRound(expeditionId, startedAt, clues) in js/data/fieldsigns.js.
 */
function signsStatus(state, x, now) {
  if (!SIGN_GAMES[x.expeditionId]) return null;
  const ex = EXPEDITION_BY_ID[x.expeditionId], rec = readRecord(state, ex.id);
  const reason = x.signs ? 'already_tracked' : x.ready || now >= x.endsAt ? 'expedition_over' : rec.found[ex.legend] !== undefined ? 'legend_found' : null;
  return { available: !reason, played: !!x.signs, wrong: x.signs ? x.signs.wrong : null, points: x.signs ? x.signs.points : null, reason,
    clues: rec.clues, lead: rec.lead || 0, leadPerClue: T.expedition.signs.perClue };
}

/** Channel numbers for display. */
export function channelInfo(state, now = state.lastTick) {
  const c = state.channel;
  const next = T.milestones[c.milestone] || null;
  const unclaimed = Math.floor(channelUnclaimed(state));
  return { started: c.started, canStart: !c.started && !!state.homeRegion && state.stats.visits >= 1, name: c.name, subscribers: Math.floor(c.subscribers),
    ratePerHour: channelIncomeRate(state), unclaimed, cap: null, full: false, gearMult: streamMult(state), footageHours: c.footageMs / HOUR,
    live: !!(c.started && c.live), stage: c.stage, streams: c.streams, recapWaiting: !!(c.recap && !c.recap.seen),
    nextMilestone: next, milestonesReached: c.milestone, earned: c.earned };
}
/** The pantry: {level, name, capacity, used, free, over (units above capacity: stream leftovers squeezed in), stock: [{seedId, units}], treats: [{treatId, count}], next: {level, name, capacity, price, affordable} | null}. */
export function pantryInfo(state) {
  const lv = PANTRY_LEVELS[Math.min(PANTRY_LEVELS.length - 1, state.pantryLevel || 0)];
  const used = pantryUsed(state);
  const nx = PANTRY_LEVELS[lv.level + 1] || null;
  return { level: lv.level, name: lv.name, desc: lv.desc, capacity: lv.capacity, used, free: Math.max(0, lv.capacity - used),
    over: Math.max(0, used - lv.capacity),   // stream leftovers always come home, even into a full pantry (nothing is thrown away)
    stock: ITEMS.filter(it => it.category === 'seed' && !it.free).map(it => ({ seedId: it.id, units: state.pantry[it.id] || 0 })),
    treats: STREAM_TREATS.map(t => ({ treatId: t.id, count: state.treats[t.id] || 0, max: STREAM_TREAT_MAX })),
    next: nx ? { level: nx.level, name: nx.name, desc: nx.desc, capacity: nx.capacity, price: nx.price, affordable: canAfford(state, nx.price) } : null };
}
/** Sack sizes for a seed: [{size, sizeId, units, price, perUnit, discount, locked, fits, affordable}] (fits: room in the pantry). */
export function seedSizes(state, seedId) {
  const seed = ITEM_BY_ID[seedId];
  if (!seed || seed.category !== 'seed' || seed.free) return [];
  const room = pantryCapacity(state) - pantryUsed(state);
  return SEED_SIZES.map(sz => {
    const price = seedPrice(seedId, sz.id, 1);
    return { size: sz, sizeId: sz.id, units: sz.units, price, perUnit: price.coins / sz.units, discount: sz.discount,
      locked: !!(sz.pantryLevel && (state.pantryLevel || 0) < sz.pantryLevel), fits: sz.units <= room, affordable: canAfford(state, price) };
  });
}
/** One row per stream stage: {stage, stageId, unlocked, selected, subs, price, canUnlock, reason ('needs_subscribers' | 'cannot_afford' | null)}. */
export function stageOptions(state) {
  const c = state.channel;
  return STREAM_STAGES.map(st => {
    const unlocked = !!c.stages[st.id];
    const reason = unlocked ? null : c.subscribers < st.subs ? 'needs_subscribers' : !canAfford(state, st.price) ? 'cannot_afford' : null;
    return { stage: st, stageId: st.id, unlocked, selected: c.stage === st.id, subs: st.subs, price: st.price, canUnlock: c.started && !unlocked && !reason, reason };
  });
}
/**
 * Everything the cam-setup screen needs for a stage (default: the selected one):
 * {stage, rig: {vessels, roofs, decor}, slots: [{index, layer, size, nooks, x, feature, vesselId, vessel, roof, spots: [spot], suits: {ground, perch, cling} (vessel x layer)}],
 *  kit: [{vessel, vesselId, owned, used (in this stage's slots), free, max, subs, price, canBuy, reason}],
 *  decor: [{decor, decorId, owned, price, canBuy}], decorSpots: [{index, layer, x, decorId}], sign,
 *  locations: [{location, locationId, unlocked, selected, subs, price, canUnlock, reason}], location,
 *  roofBirds: [speciesId] (species I have met, for a hopper roof; only birds that can come to the stream: on the home list, no owls)}
 */
export function setupInfo(state, stageId) {
  const c = state.channel;
  const st = STAGE_BY_ID[stageId] || STAGE_BY_ID[c.stage] || STAGE_BY_ID.tray;
  const r = (c.rigs && c.rigs[st.id]) || blankRig(st);
  const rig = rigOf(st, r, c.location);
  const used = {};
  for (const v of rig.vessels) if (v) used[v] = (used[v] || 0) + 1;
  const why = (subs, price) => (c.subscribers < subs ? 'needs_subscribers' : !canAfford(state, price) ? 'cannot_afford' : null);
  return {
    stage: st, rig: { vessels: rig.vessels.slice(), roofs: rig.roofs.slice(), decor: r.decor.slice() },
    slots: st.slots.map((sl, k) => {
      const v = VESSEL_BY_ID[rig.vessels[k]] || null, lay = STREAM_LAYERS[sl.layer];
      return { index: k, layer: sl.layer, size: sl.size, nooks: sl.nooks, x: sl.x, feature: sl.feature, vesselId: v ? v.id : null, vessel: v, roof: rig.roofs[k],
        spots: st.slotSpots[k].slice(), suits: v ? { ground: v.suits.ground * lay.ground, perch: v.suits.perch * lay.perch, cling: v.suits.cling * lay.cling } : null };
    }),
    kit: STREAM_VESSELS.map(v => {
      const owned = (c.kit && c.kit.vessels[v.id]) || 0, reason = owned >= VESSEL_MAX ? 'max_owned' : why(v.subs, v.price);
      return { vessel: v, vesselId: v.id, owned, used: used[v.id] || 0, free: Math.max(0, owned - (used[v.id] || 0)), max: VESSEL_MAX, subs: v.subs, price: v.price,
        canBuy: c.started && !reason, reason };
    }),
    decor: STREAM_DECOR.map(d => ({ decor: d, decorId: d.id, owned: !!(c.kit && c.kit.decor[d.id]), price: d.price, canBuy: c.started && !(c.kit && c.kit.decor[d.id]) && canAfford(state, d.price) })),
    decorSpots: st.decor.map((d, k) => ({ index: k, layer: d.layer, x: d.x, decorId: r.decor[k] || null })),
    sign: c.sign || '',
    locations: STREAM_LOCATIONS.map(l => {
      const unlocked = !!c.locations[l.id], reason = unlocked ? null : why(l.subs, l.price);
      return { location: l, locationId: l.id, unlocked, selected: c.location === l.id, subs: l.subs, price: l.price, canUnlock: c.started && !unlocked && !reason, reason };
    }),
    location: c.location,
    roofBirds: Object.keys(state.journal).filter(id => state.homeList.includes(id) && !BIRD_BY_ID[id].night && (state.journal[id].seenHome || state.journal[id].seenAway)),
  };
}
/** Stage neighbours of a spot (for the UI and tests): nooks side by side, vessel to vessel along a layer, back to front. */
export function stageNeighbours(stageId, spot) { const st = STAGE_BY_ID[stageId]; return st ? neighbours(st, spot).slice() : []; }
const APPEAL_WORDS = [[0.95, 'quiet'], [1.15, 'pleasant'], [1.35, 'lively'], [1.6, 'buzzing'], [Infinity, 'irresistible']];
const BUSY_WORDS = [[0.12, 'mostly empty'], [0.3, 'a few birds'], [0.5, 'busy'], [0.7, 'bustling'], [Infinity, 'packed']];
const foodName = key => (key && key.startsWith('t:') ? TREAT_BY_ID[key.slice(2)]?.name : ITEM_BY_ID[key]?.name) || 'that';
/**
 * The live forecast while arranging the stage. layout defaults to the saved draft: {stageId?, spots?}.
 * {stageId, stage, spots, filled, units: {seedId: n}, treats: {treatId: n}, totalUnits, ready, missing, missingTreats, buyPrice,
 *  guests: [{speciesId, perHour, parties, rate, share, rarity, favourite, flock}], perHour, onStage, busy, busyWord, estMs, appeal, appealWord,
 *  rareChance, clipChance, clipWord, estCoins, earn: {tips, ads, snack, clip}, foodCost, net, fans, fansPerHour, value: {seed, treats, total},
 *  vsMixed: {coins, fans, ms} | null, bet: {coins, fans} ('up' | 'down' | 'same'), idleFoods: [key], warnings: [{kind, text}],
 *  mood, centrepiece, distinct, mixPairs, sameEdges, reason ('empty_layout' | 'no_guests' | null), tips: [string]}
 * perHour = honest guests (birds) an hour; onStage = birds on the stage on average; estMs = how long the stream should run;
 * rareChance = expected rare guests (rarity 3+) per stream; estCoins = tips + ad money + snack fund + the likely clip bonus;
 * foodCost = list price of the food the stream should use up (leftover seed goes back); net = estCoins - foodCost;
 * vsMixed = this layout against the same dishes heaped with free mixed seed (null when it is all mixed seed).
 */
export function streamForecast(state, { stageId, spots, rig: rigIn, location, advice = false } = {}, now = state.lastTick, lefts = null, live = null) {
  const c = state.channel;
  const st0 = STAGE_BY_ID[stageId] || STAGE_BY_ID[c.stage] || STAGE_BY_ID.tray;
  const st = rigIn && rigIn.rigKey ? rigIn : rigOf(st0, rigIn || (c.rigs && c.rigs[st0.id]) || blankRig(st0), location || c.location);
  const n = st.n;
  const cells = [];
  for (let i = 0; i < n; i++) cells.push(st.open[i] ? cleanCell((spots || c.layout)[i]) : null);
  const est = streamEstimate(state, st, cells, lefts, now, live);
  const { pool, run, hours } = est;
  const needs = layoutNeeds(st, cells);
  const short = layoutShortfall(state, needs);
  const filled = cells.filter(Boolean).length;
  const eaten = est.eaten;
  const idleFoods = [...new Set(cells.map((cell, i) => (cell && !eaten[i] ? cellKey(cell) : null)).filter(Boolean))];
  const guests = est.guests;
  const perHour = est.perHour;
  // the mood of the chat: the food that is most of the stage
  const moodW = {};
  for (const cell of cells) if (cell) { const m = cellShow(cell).mood; moodW[m] = (moodW[m] || 0) + cellUnits(st, cell); }
  const mood = Object.keys(moodW).sort((a, b) => moodW[b] - moodW[a])[0] || null;
  // rare guests make the big clips; squabbles are small ones (they only nudge the word)
  const clipWeight = run.rare + 0.15 * Math.min(6, est.squabbles);
  const clipWord = perHour < 1 ? 'long shot' : clipWeight >= 2.5 ? 'high' : clipWeight >= 1 ? 'good' : clipWeight >= 0.3 ? 'some' : 'low';
  const value = layoutValue(needs);
  const busy = n ? run.peak / Math.max(1, st.open.filter(Boolean).length) : 0;
  const lasts = run.lasts.map(x => (x === null ? null : Math.round(x)));
  // the bet: the same dishes heaped with free mixed seed instead
  let vsMixed = null;
  const paid = cells.some(cell => cell && (cell.treatId || !ITEM_BY_ID[cell.seedId].free));
  if (!lefts && paid && pool.rows.length) {
    const plain = cells.map(cell => (cell ? { seedId: 'mixed_seed', scoops: cell.scoops || 2 } : null));
    const base = streamEstimate(state, st, plain, null, now, null);
    if (base.pool.rows.length) vsMixed = { coins: Math.round(est.net - base.net), fans: Math.round(run.fans - base.run.fans), ms: run.ms - base.run.ms, net: Math.round(base.net), fansBase: Math.round(base.run.fans) };
    else vsMixed = { coins: Math.round(est.net), fans: Math.round(run.fans), ms: run.ms, net: 0, fansBase: 0 };
  }
  const dir = (d, tol) => (d > tol ? 'up' : d < -tol ? 'down' : 'same');
  const bet = vsMixed ? { coins: dir(vsMixed.coins, 2), fans: dir(vsMixed.fans, Math.max(1, vsMixed.fansBase * 0.08)) } : null;
  const tips = [], warnings = [];
  if (!filled) tips.push('Pick a food from the pantry, then tap a spot to put a heap there.');
  else {
    for (const key of idleFoods) warnings.push({ kind: 'idle', food: key, text: `Nobody at home eats ${foodName(key).toLowerCase()} yet: those dishes will just sit there.` });
    if (pool.rows.length && perHour < 2) {
      const who = pool.rows.map(r => r.bird);
      const names = who.length <= 2 ? `Only the ${who.map(b => b.name).join(' and the ')} ${who.length > 1 ? 'eat' : 'eats'} this${who.every(b => b.rarity >= 3) ? `, and ${who.length > 1 ? 'they are' : 'it is'} rare` : ''}` : 'Hardly anyone comes for this';
      warnings.push({ kind: 'dead', text: `${names} (${perHour < 1 ? 'a bird every few hours at best' : `about ${Math.round(perHour) === 1 ? '1 bird' : `${Math.round(perHour)} birds`} an hour`}): the stage will stand empty most of the time.` });
    }
    if (!lefts && pool.rows.length && est.foodCost > 0 && est.net < 0) {
      const fansUp = vsMixed && vsMixed.fans > 0 ? `; it does bring about ${fmtInt(vsMixed.fans)} more fans than mixed seed would` : '';
      warnings.push({ kind: 'loss', text: `This uses about ${fmtInt(est.foodCost)} coins of food and should bring in about ${fmtInt(est.estCoins)}: roughly ${fmtInt(-est.net)} coin${fmtInt(-est.net) === '1' ? '' : 's'} short${fansUp}.` });
    }
    if (!lefts && run.ms > 0) {
      // a dish that will sit there long after the rest: say why (a food few birds want, or one they only peck at)
      // (the stream wraps up once only scraps are left, so such a dish is still well stocked at the end)
      const still = cells.map((cell, i) => (cell && eaten[i] && run.lasts[i] === null ? run.left[i] / Math.max(1, cellUnits(st, cell)) : 0));
      const done = cells.filter((cell, i) => cell && eaten[i] && run.lasts[i] !== null).length;
      let slowI = -1;
      if (done >= 2) still.forEach((x, i) => { if (x >= 0.35 && (slowI < 0 || x > still[slowI])) slowI = i; });
      if (slowI >= 0) {
        const pct = Math.round(still[slowI] * 100);
        const cell = cells[slowI], key = cellKey(cell), name = foodName(key).toLowerCase();
        const eaters = pool.rows.filter(r => cellEats(cell).some(e => r.bird.diet.includes(e)));
        const eaterShare = eaters.reduce((a, r) => a + (run.species[r.bird.id]?.birds || 0), 0) / Math.max(1e-9, run.birds);
        const slowBite = !!cell.treatId || cellShow(cell).bite <= 0.85;   // one bird at a time pecks at a treat
        const gone = !cell.treatId ? 'the rest goes back to the pantry'
          : still[slowI] >= T.stream.treatBack ? 'the treat goes back on the shelf' : `a treat with less than ${Math.round(T.stream.treatBack * 100)}% left does not come back`;
        const few = eaters.length <= 2 || eaterShare < 0.3;
        const why = few ? `Few of my birds go for the ${name} (${eaters.length <= 2 ? `only the ${eaters.map(r => r.bird.name).join(' and the ')}` : 'a small share of the guests'})`
          : slowBite ? `The ${name} is slow to eat (one bird at a time pecks at it, and the other dishes go faster)`
          : `The ${name} is a bigger heap than the other dishes`;
        const text = `${why}: it will still be about ${pct}% full when the other dishes are gone and the stream wraps up (${gone}).`;
        warnings.push({ kind: 'slow', food: key, text });
      }
    }
    const open = st.open.filter(Boolean).length;
    if (filled < open) tips.push(`${open - filled} empty nook${open - filled === 1 ? '' : 's'}: more food means more birds and a longer show.`);
  }
  // advice the maths agrees with: every suggestion is a real change tried through the same forecast, kept only if it pays
  const advise = advice && !lefts && filled && pool.rows.length ? streamAdvice(state, st, cells, now, est, advice) : [];
  // 1.29.0: a stream from a trip porch ends with the trip (Monti: "capped by any travel time limits"), and draws extra buzz
  const stay0 = tripOfStream(state), tripStream = !!stay0;
  const tripCapMs = tripStream ? Math.max(0, stay0.endsAt - now) : null;
  return { stageId: st.id, stage: st, spots: cells, filled, units: needs.units, treats: needs.treats, totalUnits: needs.total,
    ready: short.ok, missing: short.missing, missingTreats: short.missingTreats, buyPrice: short.price,
    guests, perHour, onStage: run.onStage, peakOnStage: run.peak, busy, busyWord: BUSY_WORDS.find(([v]) => busy < v)[1], estMs: tripCapMs === null ? run.ms : Math.min(run.ms, tripCapMs), busyMs: run.busyMs, lasts,
    tripCapMs, buzz: tripStream ? T.stream.awayBuzz : 1,
    appeal: pool.appeal, appealWord: APPEAL_WORDS.find(([v]) => pool.appeal < v)[1],
    rareChance: run.rare, clipChance: est.clipChance, clipWord, estCoins: est.estCoins, earn: est.earn, foodCost: est.foodCost, net: est.net,
    fans: run.fans, fansPerHour: hours > 0 ? run.fans / hours : 0, value, vsMixed, bet, idleFoods, warnings,
    mood, centrepiece: pool.centrepiece, distinct: pool.distinct, mixPairs: pool.mixPairs, sameEdges: pool.sameEdges,
    reason: onExpedition(state) && !live ? 'away' : !filled ? 'empty_layout' : !pool.rows.length ? 'no_guests' : null, tips, advice: advise,
    rig: { vessels: st.vessels.slice(), roofs: st.roofs.slice(), location: st.loc.id, charm: st.charm, open: st.open.slice() },
    crashes: est.crashes, styles: est.styles };
}
const fmtInt = v => String(Math.max(0, Math.round(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** The money side of a layout's expected run (shared by the forecast and its free-mixed-seed comparison). */
function streamEstimate(state, st, cells, lefts, now, live) {
  const S = T.stream, c = state.channel, n = cells.length;
  const pool = stagePool(state, st, cells, now);
  const eatsCell = (bird, cell) => !!cell && cellEats(cell).some(e => bird.diet.includes(e));
  const eaten = cells.map(cell => !!cell && pool.rows.some(r => eatsCell(r.bird, cell)));
  const run = streamFluid(state, st, cells, lefts || cells.map(cell => cellUnits(st, cell)), now, live);
  const hours = run.ms / HOUR;
  const guests = pool.rows.map(r => {
    const g = run.species[r.bird.id] || { birds: 0, parties: 0 };
    return { speciesId: r.bird.id, rarity: r.bird.rarity, rate: r.rate, favourite: r.favourite, flock: streamFlock(r.bird),
      perHour: hours > 0 ? g.birds / hours : 0, parties: hours > 0 ? g.parties / hours : 0, total: g.birds };
  });
  const perHour = hours > 0 ? run.birds / hours : 0;
  for (const g of guests) g.share = run.birds > 0 ? g.total / run.birds : 0;
  guests.sort((a, b) => b.perHour - a.perHour || a.rarity - b.rarity);
  let clipW = 0, clipN = 0;
  cells.forEach((cell, i) => { if (cell && eaten[i]) { clipW += cellShow(cell).clip; clipN++; } });
  const clip = clipN ? clipW / clipN : 0;
  // a clip worth keeping: a rare guest or a squabble between neighbours (first-timers come on top of that)
  const squabbles = run.birds * S.squabble * clip * Math.min(1, run.onStage / Math.max(1, n)) * 1.5;
  const clipsExpected = run.rare + squabbles;
  const clipChance = Math.min(0.99, 1 - Math.exp(-clipsExpected));
  // the likely clip of the day, for the earnings estimate
  let bestScore = 0;
  for (const g of guests) {
    if (g.rarity >= 3 && g.total >= 0.6) bestScore = Math.max(bestScore, g.rarity * 1.5 * clip);
    if (!c.guestbook[g.speciesId] && g.total >= 0.8) bestScore = Math.max(bestScore, 2 + g.rarity);
    if (g.flock >= 3 && g.parties * hours >= 2) bestScore = Math.max(bestScore, 2.5);
  }
  if (squabbles >= 0.7) bestScore = Math.max(bestScore, (2 + 1.5) * clip);
  // a critter crashing the buffet: expected crashes over the run (none in the first critter.firstMs)
  const CR = S.critter, treat = cells.some(cell => cell && cell.treatId);
  const crashes = st.loc ? st.loc.critterPerHour * (treat ? CR.treatMult : 1) * Math.max(0, hours - CR.firstMs / HOUR) : 0;
  if (crashes >= 0.7 && run.onStage >= 1) bestScore = Math.max(bestScore, Math.min(CR.scoreMax, CR.score + CR.perScared * run.onStage));
  const rook = rookieMult(state);
  const ad = S.adPerRootSub * Math.sqrt(Math.max(0, c.subscribers)) * pool.appeal * st.viewers * (st.loc ? st.loc.viewers : 1) * rook * (tripOfStream(state) ? S.awayBuzz : 1);
  const clipCoins = bestScore ? S.clipCoins * bestScore * (1 + Math.sqrt(c.subscribers) / S.clipRootDiv) : 0;
  const earn = { tips: Math.round(run.tips), ads: Math.round(ad * hours), snack: Math.round(run.snack), clip: Math.round(clipCoins) };
  const estCoins = earn.tips + earn.ads + earn.snack + earn.clip;
  // the food the run uses up, at list price: leftover seed goes back to the pantry, a barely touched treat back on the shelf
  let foodCost = 0;
  if (!lefts) cells.forEach((cell, i) => {
    if (!cell) return;
    if (cell.treatId) { const u = cellUnits(st, cell); if (!(u > 0 && run.left[i] / u >= S.treatBack)) foodCost += TREAT_BY_ID[cell.treatId].price.coins; return; }
    const seed = ITEM_BY_ID[cell.seedId];
    if (!seed.free) foodCost += (cellUnits(st, cell) - Math.floor(run.left[i])) * (seed.price.coins || 0) / seed.bagUnits;
  });
  foodCost = Math.round(foodCost);
  // who the setup suits: the share of guests by feeding style
  const styles = { ground: 0, perch: 0, cling: 0 };
  for (const g of guests) styles[streamStyle(g.speciesId)] += g.share || 0;
  return { pool, run, hours, eaten, guests, perHour, clipsExpected, squabbles, clipChance, estCoins, earn, foodCost, net: estCoins - foodCost, crashes, styles };
}
/** The score advice is judged by: what the stream nets in coins plus a little for the fans it brings (same as tools/sim.mjs). */
const adviceScore = e => e.net + 0.3 * e.run.fans;
/**
 * Suggestions the forecast agrees with: each is a real change tried through the same estimate and kept only if it
 * scores better (net coins + 0.3 x fans). [{kind: 'food' | 'heap' | 'vessel', text, gain: {coins, fans, birds, score}, spots?, vessels?}]
 * best first, at most one of each kind. spots / vessels are the whole changed arrangement, ready for setStreamLayout / setStreamRig.
 */
function streamAdvice(state, rig, cells, now, est0, only = true) {
  const want = k => only === true || only === k;
  const base = adviceScore(est0), tol = Math.max(3, Math.abs(base) * 0.06);
  const name = cell => (foodName(cellKey(cell)) || 'that').toLowerCase();
  const gainOf = e => ({ coins: Math.round(e.net - est0.net), fans: Math.round(e.run.fans - est0.run.fans), birds: Math.round((e.perHour - est0.perHour) * 10) / 10, score: adviceScore(e) - base });
  const best = {};
  const consider = (kind, r, cs, text, extra) => {
    const e = streamEstimate(state, r, cs, null, now, null);
    if (!e.pool.rows.length) return;
    const g = gainOf(e);
    if (g.score > tol && (!best[kind] || g.score > best[kind].gain.score)) best[kind] = { kind, text, gain: g, ...extra };
  };
  const foods = [...ITEMS.filter(it => it.category === 'seed').map(it => ({ seedId: it.id, scoops: 2 })), ...STREAM_TREATS.map(t => ({ treatId: t.id }))];
  const empty = want('food') ? cells.findIndex((x, i) => rig.open[i] && !x) : -1;
  if (empty >= 0) for (const cand of foods) { const cs = cells.slice(); cs[empty] = cand; consider('food', rig, cs, `Fill the empty nook with ${name(cand)}`, { spots: cs }); }
  const byKey = {};
  cells.forEach((x, i) => { if (x) (byKey[cellKey(x)] ||= []).push(i); });
  if (want('food')) for (const k of Object.keys(byKey).sort((a, b) => byKey[b].length - byKey[a].length).slice(0, 2)) {
    const i = byKey[k][byKey[k].length - 1], was = cells[i];
    for (const cand of foods) {
      if (cellKey(cand) === k) continue;
      const cs = cells.slice(); cs[i] = cand.seedId ? { seedId: cand.seedId, scoops: was.scoops || 2 } : cand;
      consider('food', rig, cs, `Swap one ${name(was)} nook for ${name(cand)}`, { spots: cs });
    }
  }
  if (want('heap') && cells.some(x => x && x.seedId && x.scoops < T.stream.maxScoops)) {
    const cs = cells.map(x => (x && x.seedId ? { seedId: x.seedId, scoops: T.stream.maxScoops } : x));
    consider('heap', rig, cs, `Heap every seed nook up to ${T.stream.maxScoops}`, { spots: cs });
  }
  // vessels: swap two of a size round, or bring out a spare one from the kit
  const kit = state.channel.kit ? state.channel.kit.vessels : {};
  const slots = rig.slots, vs = rig.vessels;
  const used = {};
  for (const v of vs) if (v) used[v] = (used[v] || 0) + 1;
  const where = k => `${slots[k].layer === 'back' ? 'on the back shelf' : 'at the front'}`;
  if (want('vessel')) for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
    if (!vs[a] || !vs[b] || vs[a] === vs[b] || slots[a].size !== slots[b].size) continue;
    const nv = vs.slice(); nv[a] = vs[b]; nv[b] = vs[a];
    const nr = rig.roofs.slice(); nr[a] = rig.roofs[b]; nr[b] = rig.roofs[a];
    consider('vessel', rigOf(STAGE_BY_ID[rig.id], { vessels: nv, roofs: nr }, rig.loc.id), cells, `Swap the ${VESSEL_BY_ID[vs[a]].name} and the ${VESSEL_BY_ID[vs[b]].name} round`, { vessels: nv });
  }
  if (want('vessel')) for (const v of STREAM_VESSELS) {
    if ((kit[v.id] || 0) <= (used[v.id] || 0)) continue;
    slots.forEach((sl, k) => {
      if (!vs[k] || vs[k] === v.id || sl.size !== v.size) return;
      const nv = vs.slice(); nv[k] = v.id;
      consider('vessel', rigOf(STAGE_BY_ID[rig.id], { vessels: nv, roofs: rig.roofs }, rig.loc.id), cells, `Put the ${v.name} ${where(k)} instead of the ${VESSEL_BY_ID[vs[k]].name}`, { vessels: nv });
    });
  }
  return Object.values(best).sort((a, b) => b.gain.score - a.gain.score);
}
const DISH_SEAT = 0.9;   // a dish seats one bird; with comings and goings it is busy at most this share of the time
/**
 * The expected run of a stage, dish by dish: the guests share themselves over the dishes they eat (favourite food,
 * fuller piles), each dish goes down at its own pace, and when one is licked clean the rest are re-shared.
 * Ends when nothing anyone eats is left, the stage is likely to stand empty long enough to lose the viewers,
 * scrapsMs after only scraps are left (the same rule as the live stream), or at maxMs.
 * live: {all (dishes the stream started with), scrapsLeftMs (null until it is wrapping up), elapsedMs} for a stream on air.
 * {ms, birds, parties, species: {id: {birds, parties}}, rare, tips, snack, fed, fans, onStage (average), peak (birds on the stage at the start),
 *  busyMs (until the first dish is gone), lasts: [ms | null per spot], left: [units per spot at the end]}
 */
function streamFluid(state, st, cells, lefts, now, live = null) {
  const S = T.stream, c = state.channel, n = cells.length;
  const left = cells.map((cell, i) => (cell ? Math.max(0, lefts[i] || 0) : 0));
  const full = cells.map(cell => cellUnits(st, cell) || 1);
  const out = { ms: 0, birds: 0, parties: 0, species: {}, rare: 0, tips: 0, snack: 0, fed: 0, fans: 0, onStage: 0, peak: 0, busyMs: null, lasts: cells.map(() => null), left };
  const trip = tripOfStream(state), buzz = trip ? S.awayBuzz : 1;   // 1.29.0: a trip stream draws extra buzz and ends with the trip
  const rook = rookieMult(state), tipMult = (1 + Math.sqrt(c.subscribers) / S.tipRootDiv) * rook * buzz, mult = streamMult(state) * buzz;
  const all = live ? live.all : cells.filter(Boolean).length;
  const thr = scrapsAt(all);
  let scraps = live && live.scrapsLeftMs != null ? Math.max(0, live.scrapsLeftMs) / HOUR : null;
  const capH = Math.min((S.maxMs - (live ? live.elapsedMs || 0 : 0)) / HOUR, trip ? Math.max(0, trip.endsAt - now) / HOUR : Infinity);
  let t = 0, occ = 0;
  for (let phase = 0; phase <= n; phase++) {
    const liveCells_ = cells.map((cell, i) => (cell && left[i] > 1e-6 ? cell : null));
    const pool = stagePool(state, st, liveCells_, now);
    if (!pool.rows.length) break;
    // each species: parties an hour, birds per party, and how it spreads over the dishes it eats
    const rows = pool.rows.map(r => {
      const dishes = [];
      let w = 0;
      liveCells_.forEach((cell, i) => { if (cell && cellEats(cell).some(e => r.bird.diet.includes(e))) { const x = spotWeight(r.bird, cell, { units: full[i], left: left[i] }, fitOf(st, i, r.bird)); if (x > 0) { dishes.push([i, x]); w += x; } } });
      const parties = streamPerHour(r.bird, r.rate);
      return { bird: r.bird, parties, size: Math.min((1 + streamFlock(r.bird)) / 2, dishes.length), stayH: streamStay(r.bird) / HOUR, dishes, w };
    });
    const eatenSet = new Set(rows.flatMap(r => r.dishes.map(d => d[0])));
    const m = eatenSet.size;
    if (scraps === null && phase > 0 && m <= thr) scraps = S.scrapsMs / HOUR;   // only scraps left: the stream wraps up soon
    const want = rows.reduce((a, r) => a + r.parties * r.size * r.stayH, 0);
    const onStage = m && want > 0 ? m * (1 - Math.exp(-want / m)) : 0;
    const room = want > 0 ? onStage / want : 0;
    const rate = cells.map((cell, i) => (eatenSet.has(i) ? S.drainPerHour : 0));
    const ate = cells.map(() => 0);
    let birdsH = 0, partiesH = 0;
    // who sits where: each species spreads over its dishes by preference, but a dish seats one bird at a time,
    // so a favourite dish (a treat) that is always taken sends the rest of its fans to their other dishes
    const share = rows.map(r => r.dishes.map(([, x]) => x / r.w));
    for (let pass = 0; pass < 3; pass++) {
      const occ = cells.map(() => 0);
      rows.forEach((r, k) => { const bo = r.parties * r.size * room * r.stayH; r.dishes.forEach(([i], j) => { occ[i] += bo * share[k][j]; }); });
      const cap = cells.map((_, i) => (occ[i] > DISH_SEAT ? DISH_SEAT / occ[i] : 1));
      if (cap.every(c => c === 1)) break;
      rows.forEach((r, k) => {
        let lost = 0, open = 0;
        r.dishes.forEach(([i], j) => { if (cap[i] < 1) { lost += share[k][j] * (1 - cap[i]); share[k][j] *= cap[i]; } else open += share[k][j]; });
        if (lost > 0 && open > 0) r.dishes.forEach(([i], j) => { if (cap[i] === 1) share[k][j] += lost * share[k][j] / open; });
      });
    }
    rows.forEach((r, k) => {
      const bh = r.parties * r.size * room;   // birds an hour that find a seat
      birdsH += bh; partiesH += r.parties * room;
      r.dishes.forEach(([i], j) => { const e = bh * r.stayH * share[k][j] * nibbleOf(r.bird, cells[i]); rate[i] += e; ate[i] += e; });
      r.share = share[k];
    });
    if (phase === 0) out.peak = onStage;
    // the next dish to run out
    let dt = Infinity, gone = -1;
    for (const i of eatenSet) { const d = left[i] / rate[i]; if (d < dt) { dt = d; gone = i; } }
    // a thin trickle of birds: the stage is likely to stand empty long enough for the viewers to drift off
    const frac = all ? m / all : 0;
    const q = S.quietMs / HOUR * Math.max(S.bareQuiet, frac * frac), lam = partiesH * q;
    let stop = false;
    if (lam < 12) { const tq = partiesH > 0 ? (Math.exp(lam) - 1) / partiesH + q * 0.5 : q; if (tq < dt) { dt = tq; stop = true; } }
    if (scraps !== null && scraps <= dt) { dt = scraps; stop = true; }
    if (capH - t <= dt) { dt = capH - t; stop = true; }
    if (!(dt > 0) || !isFinite(dt)) break;
    for (const r of rows) {
      const bh = r.parties * r.size * room * dt;
      const g = (out.species[r.bird.id] ||= { birds: 0, parties: 0 });
      g.birds += bh; g.parties += r.parties * room * dt;
      if (r.bird.rarity >= 3) out.rare += bh;
      let tips = 0, hype = 0, sum = 0;
      r.dishes.forEach(([i], j) => { const sh = cellShow(cells[i]), w = r.share[j]; tips += sh.tips * w; hype += sh.hype * w; sum += w; });
      if (sum > 0) { tips /= sum; hype /= sum; }
      out.tips += bh * S.tip * T.rarityCoin[r.bird.rarity - 1] * tips * tipMult;
      out.fans += bh * T.hype[r.bird.rarity - 1] * mult * hype * pool.appeal * S.subs;
    }
    for (const i of eatenSet) { const e = ate[i] * dt; out.fed += e; out.snack += e * (cellShow(cells[i]).pay || 0) * rook; }
    out.birds += birdsH * dt; out.parties += partiesH * dt;
    occ += onStage * dt;
    for (const i of eatenSet) left[i] = Math.max(0, left[i] - rate[i] * dt);
    t += dt;
    if (scraps !== null) scraps -= dt;
    if (out.busyMs === null) out.busyMs = t * HOUR;
    if (stop) break;
    left[gone] = 0;
    for (const i of eatenSet) if (left[i] <= 1e-6 * full[i]) { left[i] = 0; out.lasts[i] = t * HOUR; }
  }
  out.ms = Math.round(t * HOUR);
  out.onStage = t > 0 ? occ / t : 0;
  if (out.busyMs === null) out.busyMs = 0;
  return out;
}
/**
 * The live stream right now, for the stream view. null when not live.
 * {id, stageId, stage, startedAt, elapsedMs, spots: [{index, cell, units, left, pct} | null], birds: [{id, speciesId, spot, at, landedAt, until, pose}],
 *  viewers, peak, guestCount, guests, species, subs, coins (takings so far incl. ad money), clips, bestClip, appeal,
 *  perHour, estEndAt, remainingMs, unitsLeft, wrapAt (when it wraps up: only scraps left; null before), snack (snack fund so far, in coins),
 *  cost (list price of the food put out), log: [{t, k: 'land' | 'hop' | 'clip', sp, n?, spot?, food?, clip?, other?}]}
 */
export function streamInfo(state, now = state.lastTick) {
  const L = state.channel.live;
  if (!L) return null;
  if (L.pausedAt != null) now = L.pausedAt;                    // 1.29.0: on hold for an expedition, frozen where it was
  const st = STAGE_BY_ID[L.stage];
  const spots = L.spots.map((s, i) => { if (!s) return null; const left = spotLeft(L, i, now); return { index: i, cell: { ...s.cell }, units: s.units, left, pct: s.units ? left / s.units : 0 }; });
  const birds = L.birds.filter(b => b.until > now).map(b => ({ ...b, pose: streamPose(b, now) }));
  const cells = spots.map(s => (s && s.left > 1e-9 ? s.cell : null));
  const unitsLeft = spots.reduce((a, s) => a + (s ? s.left : 0), 0);
  // what is left, at the pace the forecast expects for what is left
  const wrapAt = L.scrapsAt ?? null;
  const f = streamForecast(state, { stageId: L.stage, spots: cells, rig: liveRig(L) }, now, spots.map(s => (s ? s.left : 0)),
    { all: L.spots.filter(Boolean).length, scrapsLeftMs: wrapAt === null ? null : wrapAt - now, elapsedMs: now - L.startedAt });
  const remainingMs = Math.max(0, Math.min(f.estMs, L.startedAt + T.stream.maxMs - now, wrapAt === null ? Infinity : wrapAt - now));
  const wobble = 0.9 + 0.2 * (hashInt(Math.floor(now / 7000), L.startedAt % 100000) / 4294967296);
  let ad = channelIncomeRate(state) * Math.max(0, now - L.lastAt) / HOUR;
  let snack = L.snack || 0;
  if (now > L.lastAt) L.spots.forEach((s, i) => {   // the snack fund since the last stage event (not yet settled)
    if (!s || s.left <= 0) return;
    const r = spotRate(L, i), used = s.left - spots[i].left;
    if (r > 0 && used > 0) { const p = used * (r - T.stream.drainPerHour) / r * (cellShow(s.cell).pay || 0) * rookieMult(state); ad += p; snack += p; }
  });
  return { id: L.id, stageId: L.stage, stage: st, startedAt: L.startedAt, elapsedMs: Math.max(0, now - L.startedAt), spots, birds,
    viewers: Math.max(1, Math.round(streamViewers(state, L, birds.length) * wobble)), peak: L.peak, guestCount: L.guestCount, guests: { ...L.guests },
    species: Object.keys(L.guests).length, subs: L.subs, coins: Math.floor(L.coins + ad), clips: L.clips.slice(), bestClip: L.clips[0] || null,
    appeal: L.appeal, perHour: f.perHour, estEndAt: now + remainingMs, remainingMs, unitsLeft, wrapAt, snack: Math.floor(snack), cost: L.cost || 0,
    log: (L.log || []).map(e => ({ ...e })),
    vessels: (L.vessels || []).slice(), roofs: (L.roofs || []).slice(), decor: (L.decor || []).slice(), location: L.loc || 'backyard', sign: L.sign || '',
    critter: L.crit && L.crit.until > now ? { ...L.crit } : null, critters: L.critters || 0,
    paused: L.pausedAt != null, region: L.region || null, buzz: streamBuzz(L), tripEndsAt: L.region && stayOf(state) ? stayOf(state).endsAt : null };
}
/** A stream guest's pose: 'fly' as it lands and leaves, otherwise peck / perch / sing / fluff in 12 s slots. */
export function streamPose(b, now) {
  if (now - (b.landedAt ?? b.at) < 1500 || b.until - now < 1500) return 'fly';
  const slot = Math.floor((now - b.at) / T.poseMs);
  const r = hashInt(b.poseSeed, slot) / 4294967296;
  return r < 0.5 ? 'peck' : r < 0.72 ? 'perch' : r < 0.88 ? 'sing' : 'fluff';
}
/** Progress of an accepted grant: {progress, goal, pct, done}. Footage grants are reported in hours. */
export function grantProgress(grant) {
  const div = grant.type === 'footage' ? HOUR : 1;
  const progress = (grant.progress || 0) / div, goal = grant.goal / div;
  return { progress: grant.type === 'footage' ? Math.floor(progress * 10) / 10 : progress, goal, pct: Math.min(1, (grant.progress || 0) / grant.goal), done: !!grant.done };
}
/** Human text for a grant or offer: {title, text, sponsor}. */
export function describeGrant(grant) {
  const p = grant.params || {};
  if (grant.type === 'log_visits') {
    const b = BIRD_BY_ID[p.speciesId];
    return { sponsor: 'County Bird Count', title: `${b.name} tally`, text: `Log ${grant.goal} visits from the ${b.name} ${b.night ? 'on your porch after dark' : 'at your feeder'}.` };
  }
  if (grant.type === 'photo_group') {
    const g = p.group || { kind: 'any' };
    const what = g.kind === 'region' ? `birds of the ${REGION_BY_ID[g.value]?.name || g.value}`
      : g.kind === 'size' ? `${SIZE_NAME[g.value] || g.value} birds`
      : g.kind === 'diet' ? `birds that eat ${(ITEM_BY_ID[g.value]?.name || g.value).toLowerCase()}`
      : 'species';
    return { sponsor: 'Field Guide Society', title: g.kind === 'any' ? 'Porch portrait survey' : `Survey: ${what}`, text: `Photograph ${grant.goal} different ${what}.` };
  }
  if (grant.type === 'quality_photo') {
    const rare = p.minRarity >= 3 ? 'rare bird (3 dots or rarer)' : 'uncommon bird (2 dots or rarer)';
    return { sponsor: 'Natural History Museum', title: `${p.minQuality}-star portrait`, text: `Capture a ${p.minQuality}-star or better photo of a ${rare}.` };
  }
  return { sponsor: 'Ornithology Lab', title: 'Feeder footage', text: `Record ${p.hours} hours of feeder-cam footage with birds in frame.` };
}
/** Sum of everything waiting in the gift pile. */
export function giftPileTotal(state) {
  const t = { count: state.gifts.length, coins: 0, trinkets: 0, feathers: 0, keepsakes: 0, cap: T.giftPileCap, full: state.gifts.length >= T.giftPileCap };
  for (const g of state.gifts) { t.coins += g.coins; t.trinkets += g.trinkets; t.feathers += g.feathers; if (g.keepsake) t.keepsakes++; }
  return t;
}
/** Seeds the placed feeder accepts, with stock and whether a refill is possible now. */
export function refillOptions(state, now = state.lastTick) {
  const f = state.porch.feeder;
  const feeder = ITEM_BY_ID[f.itemId];
  return feeder.accepts.map(seedId => {
    const seed = ITEM_BY_ID[seedId];
    const current = f.seedId === seedId ? seedAmount(state, now) : 0;
    const need = Math.max(0, feeder.capacity - current);
    const stock = seed.free ? Infinity : state.pantry[seedId] || 0;
    const bags = seed.free ? 0 : Math.max(0, Math.ceil((need - stock) / seed.bagUnits));
    return { seedId, seed, loaded: f.seedId === seedId, need, stock, bagsNeeded: bags, buyCost: bags * (seed.price.coins || 0),
      canRefill: need >= 1 && (seed.free || stock >= 1 || state.coins >= (seed.price.coins || 0)),
      birds: attractionPreview(state, seedId).listed };
  });
}
