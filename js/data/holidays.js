// Porchlight Birds — holidays on the porch.
// Decorations go up on the porch by the phone's own date (local time, not UTC: Christmas Day starts at the player's
// midnight). They are free and only for looks: no birds, prices or luck change. The player can turn each holiday off
// (or, for one that starts off, on) in Settings, "Holiday decorations"; the save keeps only what differs from the
// default (state.holidays, an optional field: { holidayId: true | false }).
//
//   HOLIDAYS          [{ id, name, about, blurb, from: [month, day], to: [month, day] | dates: (year) => [from, to] | null, regions, defaultOn }]
//                     months 1..12; a range whose end comes before its start runs over New Year (Dec 27 to Jan 1);
//                     regions: 'all' or a list of home region ids; about: what the holiday is (the Travel desk's hints),
//                     blurb: what goes up on the porch (Settings)
//   HOLIDAY_BY_ID     { id: holiday }
//   holidayDay(t)     -> { month, day } of the phone's local date at time t (ms)
//   holidayInRange(h, t) -> true when t falls on one of the holiday's days
//   holidayWanted(h, prefs) -> the player's choice for that holiday, else its default
//   holidayOn(regionId, t, prefs) -> the holiday to decorate for at that home and time, or null
//   ALL_HOLIDAYS, holidaysAllOn(prefs) -> the one switch for every holiday at once (prefs.all === false turns them all off)
//   pickHolidayPrefs(saved) -> what a save keeps: known ids with a choice that differs from the default, or null
//   holidayHints(homeRegion, t, prefs) -> holidays kept at other homes, on now or coming soon (the Travel desk)
//   HATS, hatsOn(regionId, t, prefs) -> the hats visiting birds may wear at time t ('santa', 'party')
//
// Monti's dates (2026-12-25): Christmas runs the 12 days before Christmas, Christmas Day and the 26th (December 13
// to 26); New Year takes over on the 27th and runs through January 1, with fireworks on its last two nights.

// Holidays whose date moves each year, worked out on the phone (no network): Easter Sunday by the Gregorian computus
// (the anonymous "Meeus/Jones/Butcher" algorithm), Lunar New Year from a table of its first day in China, checked
// against two published tables (2026 to 2050; outside those years it is not shown).
const LUNAR_NEW_YEAR = { 2026: [2, 17], 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11], 2033: [1, 31],
  2034: [2, 19], 2035: [2, 8], 2036: [1, 28], 2037: [2, 15], 2038: [2, 4], 2039: [1, 24], 2040: [2, 12], 2041: [2, 1], 2042: [1, 22],
  2043: [2, 10], 2044: [1, 30], 2045: [2, 17], 2046: [2, 6], 2047: [1, 26], 2048: [2, 14], 2049: [2, 2], 2050: [1, 23] };
// Diwali (Lakshmi Puja, the main day) for 2026 to 2043: 2026 to 2035 matched across two published lists, 2036 to 2043
// from one (not shown after 2043).
const DIWALI = { 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26], 2031: [11, 14], 2032: [11, 2], 2033: [10, 22],
  2034: [11, 10], 2035: [10, 30], 2036: [10, 19], 2037: [11, 7], 2038: [10, 27], 2039: [10, 17], 2040: [11, 4], 2041: [10, 25], 2042: [11, 12], 2043: [11, 1] };
/** Easter Sunday of a year, [month, day]. */
export function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}
/** [month, day] moved by n days within year y */
// Hanukkah: the first candle is lit on the evening of 24 Kislev; worked out from the fixed Hebrew calendar (the
// arithmetic rules of Calendrical Calculations; checked against hebcal.com for 2024 to 2031).
const hebElapsed = (y) => { const m = Math.floor((235 * y - 234) / 19), parts = 12084 + 13753 * m; let d = 29 * m + Math.floor(parts / 25920); if ((3 * (d + 1)) % 7 < 3) d += 1; return d; };
const hebNewYear = (y) => { const a = hebElapsed(y - 1), b = hebElapsed(y), c = hebElapsed(y + 1); return -1373427 + b + (c - b === 356 ? 2 : b - a === 382 ? 1 : 0); };   // its day number (day 1 = January 1 of year 1)
/** The day Hanukkah's first candle is lit in Gregorian year y (in the evening), [month, day]. */
export function hanukkahFirstCandle(y) {
  const ny = hebNewYear(y + 3761), len = hebNewYear(y + 3762) - ny, kislev24 = ny + 30 + (len % 10 === 5 ? 30 : 29) + 23;
  const d = new Date(1970, 0, 1 + (kislev24 - 719163));
  return [d.getMonth() + 1, d.getDate()];
}
/** Which night of Hanukkah it is at time t (1 to 8; the first runs from the first candle's day), or 0 outside it. */
export function hanukkahNight(t) {
  const d = new Date(t), day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  for (const y of [d.getFullYear(), d.getFullYear() - 1]) { const [m, dd] = hanukkahFirstCandle(y), n = Math.round((day0 - new Date(y, m - 1, dd)) / 864e5) + 1; if (n >= 1 && n <= 8) return n; }
  return 0;
}
/** The fourth Thursday of November in year y (Thanksgiving in the US), [month, day]. */
export function thanksgiving(y) { const first = new Date(y, 10, 1).getDay(); return [11, 1 + ((4 - first + 7) % 7) + 21]; }
/** The second Saturday of a month in year y, [month, day]. */
export function secondSaturday(y, m) { const first = new Date(y, m - 1, 1).getDay(); return [m, 1 + ((6 - first + 7) % 7) + 7]; }
function shift(y, [m, d], n) { const t = new Date(y, m - 1, d + n); return [t.getMonth() + 1, t.getDate()]; }

export const HOLIDAYS = [
  {
    id: 'christmas', name: 'Christmas',
    about: "The Christian feast of Jesus's birth on December 25, now kept far and wide with lights, evergreens and presents.",
    blurb: 'Coloured lights along the beam, a wreath on the post and greenery on the railing, December 13 to 26.',
    from: [12, 13], to: [12, 26], regions: 'all', defaultOn: true, rank: 3,
  },
  {
    id: 'new_year', name: 'New Year',
    about: "The turn of the calendar year: a countdown, fireworks at midnight and a fresh page for the year ahead.",
    blurb: 'A black and gold banner for the new year, white string lights and gold and silver spirals, December 27 to January 1. Fireworks on the last two nights.',
    from: [12, 27], to: [1, 1], regions: 'all', defaultOn: true, rank: 1,
    fireworks: [[12, 31], [1, 1]],   // dusk and night on these days (and the small hours of the 1st), busiest round midnight
  },
  // Batch 1 of the rest (Monti, 2026-12-25: "Let's implement the other holidays and hats too please"). Lengths are
  // Claude's from the list Monti answered. Valentine's Day comes before Lunar New Year so its three days win where the two
  // meet (as in 2027, when the new year's fifteen days run to February 20).
  {
    id: 'valentines', name: "Valentine's Day",
    about: "The feast of St Valentine on February 14, a day for cards, flowers and small kindnesses to the people you love.",
    blurb: "A garland of paper hearts with a doily in the middle, and a few heart petals drifting past, February 13 to 15.",
    from: [2, 13], to: [2, 15], regions: 'all', defaultOn: true,
  },
  {
    id: 'lunar_new_year', name: 'Lunar New Year',
    about: "The new year of the lunar calendar, kept across East and Southeast Asia and beyond with family reunions, red lanterns and dragon dances, ending at the Lantern Festival.",
    blurb: 'Red paper lanterns with gold tassels for the fifteen days of the new year, from its first day to the lantern festival. Now and then a paper dragon glides by.',
    dates: (y) => (LUNAR_NEW_YEAR[y] ? [LUNAR_NEW_YEAR[y], shift(y, LUNAR_NEW_YEAR[y], 14)] : null), regions: 'all', defaultOn: true,
  },
  {
    id: 'easter', name: 'Easter',
    about: "The Christian feast of Jesus's resurrection, on the Sunday after the first full moon from March 21. Painted eggs stand for new life.",
    blurb: 'Painted eggs on twine (tap the big one) and a spring wreath, Good Friday to Easter Monday.',
    dates: (y) => { const e = easterSunday(y); return [shift(y, e, -2), shift(y, e, 1)]; }, regions: 'all', defaultOn: true,
  },
  // Batch 2: the late spring and summer ones, at the homes Monti named ("Let's use pride and 4th of July for all US
  // locations"; regional ones from Claude's list, which Monti liked). Rainforest Lodge's is World Migratory Bird Day, a
  // holiday no country owns (Monti: "I'm hesitant to specify costa Rica").
  {
    id: 'may_day', name: 'May Day',
    about: "An old English welcome to summer on May 1, with garlands of hawthorn (\"may\") blossom, maypoles and Morris dancers in village greens.",
    blurb: 'A May garland of hawthorn blossom, cowslips and bluebells with ribbons streaming from it, April 30 to May 2.',
    from: [4, 30], to: [5, 2], regions: ['english_hedgerow'], defaultOn: true,
  },
  {
    id: 'migratory_bird_day', name: 'World Migratory Bird Day',
    about: "A worldwide day, run with the UN's wildlife treaties, for the birds that cross borders and the stopover places they need on the way. Marked twice a year, in May and October.",
    blurb: 'A mobile of paper birds on a driftwood branch, the second weekend of May and of October. Now and then a big flock passes over.',
    ranges: (y) => [[secondSaturday(y, 5), shift(y, secondSaturday(y, 5), 1)], [secondSaturday(y, 10), shift(y, secondSaturday(y, 10), 1)]],
    regions: ['rainforest_lodge'], defaultOn: true,
  },
  {
    id: 'pride', name: 'Pride',
    about: "A month of marches, parties and remembrance by LGBTQ+ people and their friends, held in June for the 1969 Stonewall uprising in New York.",
    blurb: 'A rainbow windsock with its streamers stirring in the breeze and a rainbow rosette on the post, all of June.',
    from: [6, 1], to: [6, 30], regions: ['eastern_backyard', 'pacific_coast', 'desert_canyon'], defaultOn: true,
  },
  {
    id: 'fourth_of_july', name: 'Fourth of July',
    about: "Independence Day in the United States, for the Declaration of Independence of July 4, 1776: parades, cookouts and fireworks.",
    blurb: 'A pleated fan of red, white and blue bunting and a rosette on the post, July 3 to 5. Fireworks on the night of the Fourth.',
    from: [7, 3], to: [7, 5], regions: ['eastern_backyard', 'pacific_coast', 'desert_canyon'], defaultOn: true,
    fireworksNights: [[7, 4]],   // from dusk on the 4th into the small hours of the 5th
  },
  // Batch 3: early autumn. Where two meet, the shorter wins its days (as Valentine's Day does inside Lunar New Year):
  // the Day of the Dead over Diwali at Desert Canyon, Diwali over the Halloween week; but October 31 itself is always
  // Halloween (wins).
  {
    id: 'wattle_day', name: 'Wattle Day',
    about: "Australia's day for its national flower, the golden wattle, which blooms as winter turns to spring. People wear a sprig of it on September 1.",
    blurb: 'A bunch of golden wattle tied with twine, the first week of September.',
    from: [9, 1], to: [9, 7], regions: ['outback_station'], defaultOn: true,
  },
  {
    id: 'day_of_the_dead', name: 'Day of the Dead',
    about: "Día de Muertos, from Mexico: families welcome back the spirits of loved ones with home altars (ofrendas), marigolds, candles and their favourite foods.",
    blurb: 'Papel picado in bright cut tissue paper and a marigold garland, with marigold petals and monarchs drifting past, November 1 and 2.',
    from: [11, 1], to: [11, 2], regions: ['desert_canyon'], defaultOn: true,
  },
  {
    id: 'diwali', name: 'Diwali',
    about: "The festival of lights kept by Hindus, Sikhs and Jains, celebrating light over darkness with oil lamps, rangoli patterns, sweets and fireworks.",
    blurb: 'A paper star lantern that glows at night and a little clay oil lamp with a flickering flame, for the five days of Diwali.',
    dates: (y) => (DIWALI[y] ? [shift(y, DIWALI[y], -2), shift(y, DIWALI[y], 2)] : null), regions: 'all', defaultOn: true,
  },
  {
    id: 'halloween', name: 'Halloween',
    about: "All Hallows' Eve, with roots in the Celtic festival of Samhain: carved lanterns, costumes and trick-or-treating on the night of October 31.",
    blurb: 'A pumpkin lantern that flickers after dark and two paper bats, the week up to October 31. Bats at dusk, and now and then a witch across the moon.',
    from: [10, 25], to: [10, 31], regions: 'all', defaultOn: true,
    wins: [[10, 31]],   // these days it shows even over a holiday listed before it
  },
  // Batch 4: late autumn and winter. Bonfire Night (three days) wins over Diwali at the hedgerow, as the shorter does.
  {
    id: 'bonfire_night', name: 'Bonfire Night',
    about: "Guy Fawkes Night in Britain, recalling the failed 1605 plot to blow up Parliament, with bonfires and fireworks.",
    blurb: 'An old tin storm lantern with a candle, and fireworks far off after dark, November 4 to 6.',
    from: [11, 4], to: [11, 6], regions: ['english_hedgerow'], defaultOn: true, rank: 4,
    fireworksNights: [[11, 4], [11, 5], [11, 6]],
  },
  {
    id: 'thanksgiving', name: 'Thanksgiving',
    about: "A US harvest holiday on the fourth Thursday of November, when families gather for a big shared meal and give thanks.",
    blurb: 'Ears of dried corn tied in a bundle with oak leaves, and leaves tumbling past, the week of Thanksgiving.',
    dates: (y) => { const t = thanksgiving(y); return [shift(y, t, -3), shift(y, t, 3)]; }, regions: ['eastern_backyard', 'pacific_coast', 'desert_canyon'], defaultOn: true,
  },
  {
    id: 'hanukkah', name: 'Hanukkah',
    about: "The Jewish festival of lights: eight nights recalling the rededication of the Temple in Jerusalem, with one more candle lit on the menorah each night.",
    blurb: 'A garland of blue and white paper stars and a menorah on a shelf, one more candle lit each of the eight nights. Off until you turn it on.',
    dates: (y) => { const a = hanukkahFirstCandle(y); return [a, shift(y, a, 7)]; }, regions: 'all', defaultOn: false, rank: 0,
  },
];
export const HOLIDAY_BY_ID = Object.fromEntries(HOLIDAYS.map(h => [h.id, h]));
// which wins where two meet: those with a rank first, lowest first (Hanukkah, which a player only sees after switching it
// on, keeps all eight nights over New Year and Christmas, New Year's fireworks still going up on its nights; Bonfire Night
// over Diwali), then the rest in the order above
const BY_RANK = HOLIDAYS.map((h, i) => [h, i]).sort((a, b) => (a[0].rank ?? 99) - (b[0].rank ?? 99) || a[1] - b[1]).map(([h]) => h);

/** The phone's local calendar day at time t. */
export function holidayDay(t) {
  const d = new Date(t);
  return { month: d.getMonth() + 1, day: d.getDate() };
}
const key = (m, d) => m * 100 + d;
/** The holiday's [from, to] in year y: fixed dates, or worked out for that year (dates(y); null when unknown). */
export function holidayDates(h, y) { return h.ranges ? h.ranges(y)[0] : h.dates ? h.dates(y) : [h.from, h.to]; }
/** Every [from, to] of the holiday in year y (a holiday may come twice a year, like World Migratory Bird Day). */
export function holidayRanges(h, y) { if (h.ranges) return h.ranges(y); const r = holidayDates(h, y); return r ? [r] : []; }
/** True when time t (local date) is one of the holiday's days, ends included. */
export function holidayInRange(h, t) {
  const { month, day } = holidayDay(t), x = key(month, day);
  return holidayRanges(h, new Date(t).getFullYear()).some((r) => {
    const a = key(...r[0]), b = key(...r[1]);
    return a <= b ? x >= a && x <= b : x >= a || x <= b;
  });
}
/** One switch for every holiday's decorations, hats, Santa and fireworks at once (Monti: "Add the general option to turn
 *  off holiday decorations"). On by default; the save keeps {all: false} only while it is off. */
export const ALL_HOLIDAYS = { id: 'all', name: 'All holidays', blurb: 'Decorations, hats, Santa and fireworks. Turn this off to keep the porch plain all year.', defaultOn: true };
export function holidaysAllOn(prefs) { return !(prefs && typeof prefs === 'object' && prefs.all === false); }
/** The player's choice for a holiday (state.holidays), else its default; nothing while every holiday is switched off. */
export function holidayWanted(h, prefs) {
  if (!holidaysAllOn(prefs)) return false;
  const v = prefs && typeof prefs === 'object' ? prefs[h.id] : undefined;
  return typeof v === 'boolean' ? v : !!h.defaultOn;
}
/** The holiday the porch at this home is dressed for at time t, or null. The first match in HOLIDAYS wins. */
export function holidayOn(regionId, t, prefs) {
  if (!regionId) return null;
  const { month, day } = holidayDay(t);
  for (const h of HOLIDAYS) {
    if (!h.wins || !h.wins.some(([m, d]) => m === month && d === day)) continue;
    if ((h.regions === 'all' || h.regions.includes(regionId)) && holidayWanted(h, prefs) && holidayInRange(h, t)) return h;
  }
  for (const h of BY_RANK) {
    if (h.regions !== 'all' && !h.regions.includes(regionId)) continue;
    if (holidayWanted(h, prefs) && holidayInRange(h, t)) return h;
  }
  return null;
}
/** What a save keeps: { id: bool } for known holidays whose choice differs from the default; null when none do. */
export function pickHolidayPrefs(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const out = {};
  if (saved.all === false) out.all = false;
  for (const h of HOLIDAYS) if (typeof saved[h.id] === 'boolean' && saved[h.id] !== !!h.defaultOn) out[h.id] = saved[h.id];
  return Object.keys(out).length ? out : null;
}

/** Hints at holidays the player's own porch doesn't keep (Monti, 2026-12-25: "Can we drop some hints if there are
 *  holidays going on in other places? Maybe in the travel tab it says something about active holidays or upcoming
 *  ones"). Holidays of other homes only (Pride at the hedgerow, May Day in the US), plus an every-home holiday that starts
 *  off (Hanukkah) while the player hasn't chosen either way. Nothing while every holiday is switched off.
 *  Returns [{ holiday, regions, now, from, to, inDays }] sorted soonest first: from/to are local midnights (ms) of its
 *  first and last day; now: on today; inDays: days until it starts (0 when on). Those on now and those starting within
 *  `soonDays`; when there are none, the next one to come (within a year), so the desk always has something to hint at. */
export function holidayHints(homeRegion, t, prefs, soonDays = 30) {
  if (!holidaysAllOn(prefs)) return [];
  const d = new Date(t), today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const out = [];
  for (const h of HOLIDAYS) {
    let regions;
    if (h.regions === 'all') {
      if (h.defaultOn || (prefs && typeof prefs[h.id] === 'boolean')) continue;   // already on the porch, or a choice made
      regions = 'all';
    } else {
      if (homeRegion && h.regions.includes(homeRegion)) continue;
      regions = h.regions.slice();
    }
    // the soonest of its runs that hasn't ended yet (last year's run may still be going over New Year)
    let best = null;
    for (const y of [d.getFullYear() - 1, d.getFullYear(), d.getFullYear() + 1]) {
      for (const [[fm, fd], [tm, td]] of holidayRanges(h, y)) {
        const from = new Date(y, fm - 1, fd).getTime(), to = new Date(y + (key(tm, td) < key(fm, fd) ? 1 : 0), tm - 1, td).getTime();
        if (to < today) continue;
        if (!best || from < best.from) best = { from, to };
      }
    }
    if (!best) continue;
    const inDays = Math.max(0, Math.round((best.from - today) / 864e5));
    out.push({ holiday: h, regions, now: best.from <= today, from: best.from, to: best.to, inDays });
  }
  out.sort((a, b) => a.inDays - b.inDays || a.from - b.from);
  const shown = out.filter((x) => x.inDays <= soonDays);
  return shown.length ? shown : out.filter((x) => x.inDays <= 366).slice(0, 1);
}

/** Hats some visiting birds wear (about one in four, picked by visitorHat below), never two kinds at once: a Santa
 *  hat in the last half of December up to the 30th, then a paper party hat on December 31 and January 1 (Monti,
 *  2026-12-25: "Christmas hats should last for the last half of December"; "Let's do new year's hats from the 31st
 *  through the 1st. No overlapping hats"). Each goes with its holiday's switch. */
export const HATS = [
  { id: 'santa', holiday: 'christmas', from: [12, 16], to: [12, 30] },
  { id: 'party', holiday: 'new_year', from: [12, 31], to: [1, 1] },
  // Monti's picks for later holidays (2026-12-25): "Flower crown seems nice. Price rainbow bow is good. 4th of July top
  // hat is good. Explorer hat is good"; "Witch hat is good too". Each for its holiday's own days and homes.
  { id: 'flower_crown', holiday: 'may_day' },
  { id: 'birder_hat', holiday: 'migratory_bird_day' },   // Monti swapped the pith helmet first drawn for a soft birdwatcher's hat ("Swap it")
  { id: 'rainbow_bow', holiday: 'pride' },
  { id: 'top_hat', holiday: 'fourth_of_july' },
  { id: 'witch_hat', holiday: 'halloween' },
];
/** The hats birds may wear at time t: a list of hat ids ([] when none). */
export function hatsOn(regionId, t, prefs) {
  if (!regionId) return [];
  return HATS.filter((h) => {
    const hol = HOLIDAY_BY_ID[h.holiday];
    return hol && (hol.regions === 'all' || hol.regions.includes(regionId)) && holidayWanted(hol, prefs) && holidayInRange(h.from ? h : hol, t);
  }).map(h => h.id);
}

// the same string hash as hash01 in js/ui.js (kept here so the engine needn't load the UI)
const hash01 = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % 10000) / 10000; };
/** The hat one visitor wears at time t, or undefined: about one visitor in four, picked by its id, so the same bird
 *  keeps the same hat all visit. `hats` overrides the hats on offer (a preview). Its photos keep the hat. */
export function visitorHat(visitorId, regionId, t, prefs, hats = hatsOn(regionId, t, prefs)) {
  if (!visitorId || !hats.length || hash01(visitorId + 'santahat') >= 0.25) return undefined;
  return hats[Math.floor(hash01(visitorId + 'hatkind') * hats.length)];
}

/** Christmas Eve: Santa's sleigh crosses the sky now and then from 6 PM on December 24 to 6 AM on December 25, by the
 *  phone's clock (Monti, 2026-12-25), wherever Christmas decorations are on. */
export const SANTA_WINDOW = { holiday: 'christmas', from: [12, 24, 18], to: [12, 25, 6] };
export function santaFlying(regionId, t, prefs) {
  const h = HOLIDAY_BY_ID[SANTA_WINDOW.holiday];
  if (!regionId || !h || !holidayWanted(h, prefs)) return false;
  const d = new Date(t), m = d.getMonth() + 1, day = d.getDate(), hr = d.getHours();
  const [fm, fd, fh] = SANTA_WINDOW.from, [tm, td, th] = SANTA_WINDOW.to;
  return (m === fm && day === fd && hr >= fh) || (m === tm && day === td && hr < th);
}

/** Fireworks over the porch at time t: on a holiday's fireworks days, at dusk and night by the phone's clock (5 PM to
 *  5 AM, the porch's own dusk and night), wherever that holiday's decorations are on. Returns
 *  { holiday, busy, finale } (busy: the half hour either side of midnight on New Year's Eve; finale: the first three
 *  minutes of the new year, when the fireworks come in volleys) or null. */
export function fireworksOn(regionId, t, prefs) {
  // the fireworks belong to their night, not to the porch's dress: the holiday on the porch first, then any other of the
  // home's switched-on holidays that is also on tonight (New Year's go up over a porch dressed for Hanukkah)
  const shown = holidayOn(regionId, t, prefs);
  if (!shown) return null;
  for (const h of [shown, ...BY_RANK.filter((x) => x !== shown && (x.regions === 'all' || x.regions.includes(regionId)) && holidayWanted(x, prefs) && holidayInRange(x, t))]) {
    const fw = fireworksFor(h, t); if (fw) return fw;
  }
  return null;
}
function fireworksFor(h, t) {
  if (!(h.fireworks || h.fireworksNights)) return null;
  const d = new Date(t), hr = d.getHours(), m = d.getMonth() + 1, day = d.getDate();
  if (hr >= 5 && hr < 17) return null;
  if (h.fireworksNights) {   // one night: from dusk on the day into the small hours of the next
    const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), on = h.fireworksNights.some(([fm, fd]) => (hr >= 17 ? fm === m && fd === day : fm === prev.getMonth() + 1 && fd === prev.getDate()));
    return on ? { holiday: h.id, busy: hr >= 21 && hr < 23, finale: false } : null;
  }
  if (!h.fireworks.some(([fm, fd]) => fm === m && fd === day)) return null;
  const busy = (m === 12 && day === 31 && hr === 23 && d.getMinutes() >= 30) || (m === 1 && day === 1 && hr === 0 && d.getMinutes() < 30);
  const finale = m === 1 && day === 1 && hr === 0 && d.getMinutes() < 3;   // the first minutes of the year: a volley
  return { holiday: h.id, busy, finale };
}
