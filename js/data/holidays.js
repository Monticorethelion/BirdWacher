// Porchlight Birds — holidays on the porch.
// Decorations go up on the porch by the phone's own date (local time, not UTC: Christmas Day starts at the player's
// midnight). They are free and only for looks: no birds, prices or luck change. The player can turn each holiday off
// (or, for one that starts off, on) in Settings, "Holiday decorations"; the save keeps only what differs from the
// default (state.holidays, an optional field: { holidayId: true | false }).
//
//   HOLIDAYS          [{ id, name, blurb, from: [month, day], to: [month, day], regions, defaultOn }]
//                     months 1..12; a range whose end comes before its start runs over New Year (Dec 27 to Jan 1);
//                     regions: 'all' or a list of home region ids
//   HOLIDAY_BY_ID     { id: holiday }
//   holidayDay(t)     -> { month, day } of the phone's local date at time t (ms)
//   holidayInRange(h, t) -> true when t falls on one of the holiday's days
//   holidayWanted(h, prefs) -> the player's choice for that holiday, else its default
//   holidayOn(regionId, t, prefs) -> the holiday to decorate for at that home and time, or null
//   pickHolidayPrefs(saved) -> what a save keeps: known ids with a choice that differs from the default, or null
//
// Monti's dates (2026-12-25): Christmas runs the 12 days before Christmas, Christmas Day and the 26th (December 13
// to 26); New Year takes over on the 27th and runs through January 1 (to come).

export const HOLIDAYS = [
  {
    id: 'christmas', name: 'Christmas',
    blurb: 'Coloured lights along the beam, a wreath on the post and greenery on the railing, December 13 to 26.',
    from: [12, 13], to: [12, 26], regions: 'all', defaultOn: true,
  },
];
export const HOLIDAY_BY_ID = Object.fromEntries(HOLIDAYS.map(h => [h.id, h]));

/** The phone's local calendar day at time t. */
export function holidayDay(t) {
  const d = new Date(t);
  return { month: d.getMonth() + 1, day: d.getDate() };
}
const key = (m, d) => m * 100 + d;
/** True when time t (local date) is one of the holiday's days, ends included. */
export function holidayInRange(h, t) {
  const { month, day } = holidayDay(t), x = key(month, day), a = key(...h.from), b = key(...h.to);
  return a <= b ? x >= a && x <= b : x >= a || x <= b;
}
/** The player's choice for a holiday (state.holidays), else its default. */
export function holidayWanted(h, prefs) {
  const v = prefs && typeof prefs === 'object' ? prefs[h.id] : undefined;
  return typeof v === 'boolean' ? v : !!h.defaultOn;
}
/** The holiday the porch at this home is dressed for at time t, or null. The first match in HOLIDAYS wins. */
export function holidayOn(regionId, t, prefs) {
  if (!regionId) return null;
  for (const h of HOLIDAYS) {
    if (h.regions !== 'all' && !h.regions.includes(regionId)) continue;
    if (holidayWanted(h, prefs) && holidayInRange(h, t)) return h;
  }
  return null;
}
/** What a save keeps: { id: bool } for known holidays whose choice differs from the default; null when none do. */
export function pickHolidayPrefs(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const out = {};
  for (const h of HOLIDAYS) if (typeof saved[h.id] === 'boolean' && saved[h.id] !== !!h.defaultOn) out[h.id] = saved[h.id];
  return Object.keys(out).length ? out : null;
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
