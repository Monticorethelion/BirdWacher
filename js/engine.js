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
import { ITEMS, ITEM_BY_ID } from './data/items.js';

export const VERSION = 4;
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
  poseBonus: { sing: 0.6, fluff: 0.5, sleep: 0.4, peck: 0.2, perch: 0.1, fly: -0.3 },
  photoLuck: 1.6, shyPhoto: 1.6, zoomShy: 0.4, spookChance: 0.35,
  discoveryCoins: 12, autoPhotoMax: 3,
  // channel
  hype: [0.6, 1.2, 2.5, 6, 14], photoSubs: 0.5,
  incomePerRootSub: 0.3, channelCapHours: 12,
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
  tripSightings: 4, tripPickWeight: [10, 7, 4, 2.5, 1.5],
  // a local guide, paid in trinkets: the trip is shorter and rarer birds are likelier to come home
  guide: { trinketsBase: 15, trinketsPerDist: 10, durationMult: 0.6, rareBoost: 2 },
  // decor upgrades, paid in trinkets: each tier makes an item better at its job
  upgrade: { maxTier: 3, costMult: [0.75, 1.5, 2.5], minCost: 10, attract: 0.25, comfort: 0.08, play: 0.04,
    names: ['Spruced up', 'Hand-painted', 'Heirloom'] },
  souvenir: { coinShare: 1, trinkets: 20, feathers: 1 },   // the fare back, plus the trinkets and a feather
  // reserves (long-term sink): sponsor a region's habitat, its birds visit home a little more often
  reserve: { maxLevel: 10, coinBase: 780, coinGrowth: 1.55, trinketsPerLevel: 15, feathersPerLevel: 2, bonus: 0.05 },
  // away
  awayMs: 10 * MIN,
};

const T = TUNING;
const BIRDS_IN = Object.create(null);
for (const b of BIRDS) (BIRDS_IN[b.region] ||= []).push(b);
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
    openingUntil: 0,                 // ms; the "settling in" opening runs until then (set by chooseHome)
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
    gifts: [],
    journal: {},
    channel: { started: false, name: '', startedAt: null, subscribers: 0, unclaimed: 0, bank: 0, bankAt: now, milestone: 0, footageMs: 0, earned: 0 },
    grants: { offers: [], active: [], nextOfferAt: null, completed: 0 },
    trip: null,
    tripLog: [],
    reserves: {},
    upgrades: {},
    away: null,
    stats: { visits: 0, missed: 0, reserves: 0, giftsLost: 0, photos: 0, trips: 0, coinsEarned: 0, trinketsEarned: 0, feathersEarned: 0 },
  };
}

/** Accepts anything that came out of storage and returns a usable state. Never throws. */
export function migrate(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return createInitialState(0);
  const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
  const base = createInitialState(num(saved.lastTick, num(saved.createdAt, 0)), num(saved.rng, 1));
  const s = { ...base, ...saved };
  s.version = VERSION;
  s.createdAt = Math.floor(num(saved.createdAt, base.createdAt));
  s.lastTick = Math.floor(num(saved.lastTick, base.lastTick));
  s.rng = num(saved.rng, base.rng) >>> 0;
  s.nextId = Math.max(1, Math.floor(num(saved.nextId, 1)));
  s.homeRegion = REGION_BY_ID[saved.homeRegion] ? saved.homeRegion : null;
  // a missing or corrupt purse is 0 once the game is under way (never a free top-up to the starting purse);
  // only a save that never chose a home gets the starting purse back
  for (const c of ['coins', 'trinkets', 'feathers']) s[c] = Math.max(0, Math.floor(num(saved[c], s.homeRegion ? 0 : base[c])));
  s.openingUntil = Math.floor(num(saved.openingUntil, 0));

  s.owned = { ...base.owned };
  if (saved.owned && typeof saved.owned === 'object') for (const id of Object.keys(saved.owned)) if (ITEM_BY_ID[id] && ITEM_BY_ID[id].category !== 'seed' && saved.owned[id]) s.owned[id] = 1;
  s.pantry = {};
  if (saved.pantry && typeof saved.pantry === 'object') for (const id of Object.keys(saved.pantry)) if (ITEM_BY_ID[id]?.category === 'seed' && num(saved.pantry[id]) > 0) s.pantry[id] = Math.floor(saved.pantry[id]);

  const sp = saved.porch && typeof saved.porch === 'object' ? saved.porch : {};
  const sf = sp.feeder && typeof sp.feeder === 'object' ? sp.feeder : {};
  const feederItem = ITEM_BY_ID[sf.itemId]?.category === 'feeder' && s.owned[sf.itemId] ? ITEM_BY_ID[sf.itemId] : ITEM_BY_ID.tray_feeder;
  const seedOk = ITEM_BY_ID[sf.seedId]?.category === 'seed' && feederItem.accepts.includes(sf.seedId);
  const amount = seedOk ? Math.min(feederItem.capacity, Math.max(0, num(sf.base, num(sf.amount, 0)))) : 0;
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
    const onFeeder = v.spot === 'feeder';
    if (!onFeeder && !(Number.isInteger(v.spot) && s.porch.spots[v.spot])) continue;
    const seatN = onFeeder ? Infinity : seatsOf(s.porch.spots[v.spot]);
    const perch = Math.max(0, Math.floor(num(v.perch)));
    if (!onFeeder && (perch >= seatN || s.visitors.some(x => x.spot === v.spot && x.perch === perch))) continue;
    s.visitors.push({ id: v.id, speciesId: v.speciesId, spot: v.spot, perch,
      itemId: onFeeder ? s.porch.feeder.itemId : s.porch.spots[v.spot], seedId: ITEM_BY_ID[v.seedId] ? v.seedId : 'mixed_seed',
      arrivedAt: Math.floor(num(v.arrivedAt, s.lastTick)), leaveAt: Math.floor(num(v.leaveAt, s.lastTick)), stay: 0, liked: !!v.liked, why: ['food', 'scatter', 'decor', 'local'].includes(v.why) ? v.why : 'food', photos: Math.floor(num(v.photos)), poseSeed: num(v.poseSeed) >>> 0 });
    const nv = s.visitors[s.visitors.length - 1];
    nv.stay = Math.max(1, Math.floor(num(v.stay, nv.leaveAt - nv.arrivedAt)));
  }
  s.cooldowns = {};
  if (saved.cooldowns && typeof saved.cooldowns === 'object') for (const id of Object.keys(saved.cooldowns)) if (BIRD_BY_ID[id] && num(saved.cooldowns[id]) > 0) s.cooldowns[id] = Math.floor(saved.cooldowns[id]);
  s.waiting = [];
  if (Array.isArray(saved.waiting)) for (const w of saved.waiting.slice(0, T.waitMax)) {
    if (!w || !BIRD_BY_ID[w.speciesId] || !s.homeList.includes(w.speciesId) || s.waiting.some(x => x.speciesId === w.speciesId)) continue;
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
    if (ne.keepsakeVisits !== undefined) { if (typeof e.keepsakeVisits === 'number' && isFinite(e.keepsakeVisits) && ne.keepsakeAt) ne.keepsakeVisits = Math.max(1, Math.min(ne.visits, Math.floor(e.keepsakeVisits))); else delete ne.keepsakeVisits; }
    ne.photos = Array.isArray(e.photos) ? e.photos.filter(p => p && typeof p === 'object').slice(0, T.photosKept) : [];
    ne.photoCount = Math.max(ne.photos.length, Math.floor(num(e.photoCount)));
    ne.bestQuality = ne.photos.reduce((m, p) => Math.max(m, num(p.quality)), 0);
    s.journal[id] = ne;
  }

  s.channel = { ...base.channel, ...(saved.channel && typeof saved.channel === 'object' ? saved.channel : {}) };
  for (const k of ['subscribers', 'unclaimed', 'bank', 'footageMs', 'earned', 'milestone']) s.channel[k] = Math.max(0, num(s.channel[k]));
  s.channel.bankAt = Math.floor(num(s.channel.bankAt, s.lastTick));
  s.channel.started = !!s.channel.started;
  s.channel.name = typeof s.channel.name === 'string' ? s.channel.name : '';

  const sg = saved.grants && typeof saved.grants === 'object' ? saved.grants : {};
  const okGrant = g => g && typeof g === 'object' && typeof g.id === 'string' && GRANT_TYPES.includes(g.type) && g.params && typeof g.params === 'object' && num(g.goal) > 0 && g.reward && typeof g.reward === 'object' && (g.type !== 'log_visits' || BIRD_BY_ID[g.params.speciesId]);
  s.grants = {
    offers: (Array.isArray(sg.offers) ? sg.offers : []).filter(okGrant).slice(0, T.grantSlots),
    active: (Array.isArray(sg.active) ? sg.active : []).filter(okGrant).slice(0, T.grantActiveMax).map(g => ({ ...g, expiresAt: Math.floor(num(g.expiresAt, num(g.acceptedAt, s.lastTick) + T.grantActiveTtlMs)), progress: Math.max(0, num(g.progress)), species: Array.isArray(g.species) ? g.species : [], done: !!g.done })),
    nextOfferAt: typeof sg.nextOfferAt === 'number' ? Math.floor(sg.nextOfferAt) : (s.homeRegion ? s.lastTick : null),
    completed: Math.max(0, Math.floor(num(sg.completed))),
  };

  const tr = saved.trip;
  if (tr && typeof tr === 'object' && REGION_BY_ID[tr.regionId] && tr.regionId !== s.homeRegion && typeof tr.endsAt === 'number') {
    s.trip = { regionId: tr.regionId, startedAt: Math.floor(num(tr.startedAt)), endsAt: Math.floor(tr.endsAt), cost: Math.max(0, num(tr.cost)), ready: !!tr.ready, guide: !!tr.guide,
      plan: (Array.isArray(tr.plan) ? tr.plan : []).filter(p => p && BIRD_BY_ID[p.speciesId] && typeof p.at === 'number'),
      sightings: (Array.isArray(tr.sightings) ? tr.sightings : []).filter(id => BIRD_BY_ID[id]) };
  } else s.trip = null;
  s.tripLog = Array.isArray(saved.tripLog) ? saved.tripLog.filter(x => x && REGION_BY_ID[x.regionId]) : [];
  s.away = saved.away && typeof saved.away === 'object' && saved.away.visits && typeof saved.away.visits === 'object' ? { ...blankRecap(0, 0), ...saved.away } : null;
  s.stats = { ...base.stats };
  if (saved.stats && typeof saved.stats === 'object') for (const k of Object.keys(base.stats)) s.stats[k] = Math.max(0, num(saved.stats[k]));
  if (s.homeRegion && s.nextArrivalAt === null) scheduleArrival(s, s.lastTick);   // older saves, or a save caught between draws
  sync(s, s.lastTick);
  return s;
}

function blankEntry() {
  return { seenHome: false, seenAway: false, visits: 0, firstSeenAt: null, firstSeenAwayAt: null, lastSeenAt: null, keepsakeAt: null, photos: [], photoCount: 0, bestQuality: 0 };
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
/** A trip bird on the home list that has not visited the porch yet: a standing invitation. */
const isInvited = (state, bird) => bird.region !== state.homeRegion && !state.journal[bird.id]?.seenHome;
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
  for (const id of state.homeList) {
    if (!isEnabled(state, id)) continue;
    const bird = BIRD_BY_ID[id];
    const liked = likedPlaced(bird, spots, state.upgrades);
    let m = 0, why = null;
    if (bird.diet.includes(seedId)) { m = 1 + T.likeBonus * liked; why = 'food'; }
    else if (bird.diet.includes('mixed_seed')) { m = T.scatter * (1 + T.likeBonus * liked); why = 'scatter'; }
    else if (liked) { m = T.decorDraw * liked; why = 'decor'; }
    if (bird.region === state.homeRegion && m < T.localDraw) { m = T.localDraw; why = 'local'; }   // a local looks in now and then
    if (!m) continue;
    const regular = bird.rarity <= T.regularMaxRarity;
    const eager = isInvited(state, bird) ? T.invite.eager : 1;   // a standing invitation: keen to see the place
    const raw = T.visitsPerHour[bird.rarity - 1] * m * eager * (1 + T.reserve.bonus * (state.reserves[bird.region] || 0)) * (bird.rarity >= T.newPorchRarity ? fame : 1);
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
  if (!state.openingUntil) return 1;
  const age = t - (state.openingUntil - T.openingMs);
  return Math.min(1, T.newPorchShare + (1 - T.newPorchShare) * Math.max(0, age) / (T.newPorchDays * DAY));
}
/**
 * The scripted opening, regulars (rarity 1-2) only: 'warm' for the first few visits (quick, short stays),
 * then 'settle' until state.openingUntil (a free regular every minute or two, stays of a few minutes).
 * null once the opening is over, or when no regular eats what is out.
 */
function openingPhase(state, pool, t) {
  if (!(pool.regular > 0)) return null;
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
  if (!state.homeRegion || seedAmount(state, t) <= 0) { state.nextArrivalAt = null; return; }
  if (state.nextArrivalAt !== null && inWarmup(state, poolRates(state, t), t)) return;
  const gap = sampleGap(state, t);
  state.nextArrivalAt = gap === null ? null : t + gap;
}

// ───────────────────────────── channel internals ─────────────────────────────
function streamMult(state) {
  let m = 1;
  for (const it of ITEMS) if (it.category === 'camera' && it.stream && state.owned[it.id]) m += it.stream;
  return m;
}
/** Coins per hour the feeder-cam channel currently pays. */
export function channelIncomeRate(state) {
  const c = state.channel;
  if (!c.started) return 0;
  return T.incomePerRootSub * Math.sqrt(Math.max(0, c.subscribers));
}
function channelCap(state) { return Math.max(10, channelIncomeRate(state) * T.channelCapHours); }
function channelUnclaimed(state, t) {
  const c = state.channel;
  if (!c.started) return 0;
  return Math.min(Math.max(c.bank, channelCap(state)), c.bank + channelIncomeRate(state) * Math.max(0, t - c.bankAt) / HOUR);
}
function rebaseChannel(state, t) { const c = state.channel; c.bank = channelUnclaimed(state, t); c.bankAt = t; }
function addSubs(state, n, t, events) {
  const c = state.channel;
  if (!c.started || n <= 0) return;
  rebaseChannel(state, t);
  c.subscribers += n;
  while (c.milestone < T.milestones.length && c.subscribers >= T.milestones[c.milestone].subs) {
    const m = T.milestones[c.milestone++];
    const reward = { coins: m.coins || 0, trinkets: m.trinkets || 0, feathers: m.feathers || 0 };
    gain(state, reward);
    events.push({ type: 'milestone', at: t, subscribers: m.subs, reward });
  }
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
/** Can the player bring this bird in with what they already own (free mixed seed, an owned feeder, owned decor)? */
function reachable(state, bird) {
  if (bird.diet.includes('mixed_seed')) return true;
  for (const it of ITEMS) {
    if (!state.owned[it.id]) continue;
    if (it.category === 'feeder' && it.accepts.some(sd => bird.diet.includes(sd))) return true;
    if ((it.category === 'furniture' || it.category === 'toy') && bird.likes.includes(it.id)) return true;
  }
  return false;
}
function makeOffer(state, t) {
  const list = state.homeList.filter(id => isEnabled(state, id)).map(id => BIRD_BY_ID[id]).filter(b => reachable(state, b));
  if (!list.length) return null;
  const taken = new Set([...state.grants.offers, ...state.grants.active].map(g => g.type));
  // the best portrait the player's gear can honestly manage (a decent pose, a bit of luck) per rarity floor
  const minRarity = list.some(b => b.rarity >= 3) ? 3 : 2;
  const bestShot = list.filter(b => b.rarity >= minRarity).reduce((m, b) => Math.max(m, photoScore(state, b, 'sing', 0.7, false)), 0);
  let types = GRANT_TYPES.filter(ty => (ty !== 'footage' || state.channel.started) && (ty !== 'quality_photo' || bestShot >= 3));
  const fresh = types.filter(ty => !taken.has(ty));
  if (fresh.length) types = fresh;
  const type = types[Math.floor(rnd(state) * types.length)];
  const scale = 1 + state.homeList.length / 48;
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
function grantTick(state, t, events) {
  const gr = state.grants;
  const kept = [];
  for (const o of gr.offers) {
    if (o.expiresAt <= t) events.push({ type: 'grantExpired', at: t, grantId: o.id });
    else kept.push(o);
  }
  gr.offers = kept;
  for (const g of gr.active.slice()) if (!g.done && g.expiresAt <= t) {     // an accepted grant that went nowhere frees its slot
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
  for (const g of state.grants.active) if (!g.done && g.type === 'log_visits' && g.params.speciesId === speciesId) { g.progress++; grantDone(g, t, events); }
}
function grantsOnPhoto(state, photo, t, events) {
  const bird = BIRD_BY_ID[photo.speciesId];
  for (const g of state.grants.active) {
    if (g.done) continue;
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
/** A seat just came free: the longest-waiting bird on the railing takes it. */
function seatWaiting(state, t, events) {
  dropStaleWaiting(state, t);
  if (!state.waiting.length || seedAmount(state, t) <= 0) return;
  for (const w of state.waiting) {
    const bird = BIRD_BY_ID[w.speciesId];
    if (isPresent(state, bird.id) || !isEnabled(state, bird.id) || !state.homeList.includes(bird.id)) continue;
    const place = pickSpot(state, bird, w.why);
    if (!place) return;
    state.waiting.splice(state.waiting.indexOf(w), 1);
    land(state, bird, w.why, place, openingPhase(state, poolRates(state, t), t), t, events);
    return;
  }
}
function land(state, bird, why, place, phase, t, events) {
  {
    {
      const f = state.porch.feeder;
      const onFeeder = place.spot === 'feeder';
      const itemId = onFeeder ? f.itemId : state.porch.spots[place.spot];
      const item = ITEM_BY_ID[itemId];
      let stay = Math.max(T.minStayMs, between(state, T.stayMs) * (1 - T.shyStay * bird.shy) * itemComfort(state, itemId) * (place.liked ? T.likedStay : 1));
      if (phase === 'warm') stay = Math.min(stay, between(state, T.warmupStayMs) * (1 + T.warmupStayGrow * state.stats.visits));
      // while settling in, short stays; near the end they stretch so the porch is not empty at the hand-off
      else if (phase === 'settle') {
        const short = between(state, T.settleStayMs);
        stay = Math.min(stay, t + short < state.openingUntil ? short : Math.max(short, state.openingUntil + T.settleHandoffMs - t));
      }
      stay = Math.round(stay);
      const v = { id: nextId(state, 'v'), speciesId: bird.id, spot: place.spot, perch: place.perch || 0, itemId, seedId: f.seedId, why,
        arrivedAt: t, leaveAt: t + stay, stay, liked: place.liked, photos: 0, poseSeed: Math.floor(rnd(state) * 4294967296) >>> 0 };
      state.visitors.push(v);
      state.stats.visits++;
      const e = entry(state, bird.id);
      const first = !e.seenHome;
      e.visits++; e.lastSeenAt = t;
      if (first) { e.seenHome = true; e.firstSeenAt = t; }
      events.push({ type: 'birdArrived', at: t, speciesId: bird.id, visitorId: v.id, spot: v.spot, itemId, first, why });
      if (first) events.push({ type: 'newSpecies', at: t, speciesId: bird.id });
      addSubs(state, T.hype[bird.rarity - 1] * streamMult(state), t, events);
      grantsOnVisit(state, bird.id, t, events);
      // every visitor uses up a little seed (eaten, kicked about, carried off)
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
  const first = e.photoCount === 0;
  const isBest = quality > e.bestQuality;
  e.photoCount++; state.stats.photos++;
  e.photos.push(photo);
  e.photos.sort((a, b) => b.quality - a.quality || b.at - a.at);
  const kept = e.photos.length <= T.photosKept || e.photos[e.photos.length - 1] !== photo;
  if (e.photos.length > T.photosKept) e.photos.length = T.photosKept;
  e.bestQuality = Math.max(e.bestQuality, quality);
  return { photo, first, isBest, kept };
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
  const food = (why === 'food' ? 1 : T.keepsakeSideDish) * (why === 'food' && seedId === bird.diet[0] ? T.keepsakeFavFood : 1);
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
  // trail cam: an automatic snap of anybody the player did not photograph
  if (state.owned.trail_cam && v.photos === 0 && rnd(state) < ITEM_BY_ID.trail_cam.autoPhoto) {
    const pose = visitorPose(v, Math.floor((v.arrivedAt + t) / 2));
    const res = storePhoto(state, v, photoScore(state, bird, pose, rnd(state), true), pose, t, true);
    events.push({ type: 'autoPhoto', at: t, speciesId: bird.id, photo: res.photo, first: res.first, isBest: res.isBest });
    if (res.first) discovery(state, bird, t, events);
    grantsOnPhoto(state, res.photo, t, events);
  }
  events.push({ type: 'birdLeft', at: t, speciesId: bird.id, visitorId: v.id, spot: v.spot, reason });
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
    if (!e.keepsakeAt) {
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

// ───────────────────────────── advance ─────────────────────────────
function footageNeed(state) {
  if (!state.channel.started || !state.visitors.length) return null;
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
  const trip = state.trip;
  if (trip && !trip.ready) {
    if (trip.plan.length) offer(trip.plan[0].at, 'sighting');
    offer(trip.endsAt, 'tripEnd');
  }
  const need = footageNeed(state);
  if (need !== null) offer(state.lastTick + need, 'footage');
  offer(state.grants.nextOfferAt, 'grant');
  return best;
}
function accrue(state, dt) {
  if (dt <= 0 || !state.channel.started || !state.visitors.length) return;
  state.channel.footageMs += dt;
  for (const g of state.grants.active) if (g.type === 'footage' && !g.done) g.progress = Math.min(g.goal, g.progress + dt);
}
function sync(state, t) {
  state.porch.feeder.amount = seedAmount(state, t);
  state.channel.unclaimed = channelUnclaimed(state, t);
}
function blankRecap(from, to) {
  return { from, to, visitCount: 0, visits: {}, newSpecies: [], coins: 0, trinkets: 0, feathers: 0, keepsakes: [], autoPhotos: [], giftsLost: 0, seedEmpty: false, sightings: [], tripReady: false, milestones: [], grantsCompleted: [], subscribersGained: 0 };
}
function addToRecap(r, events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'birdArrived': r.visitCount++; r.visits[ev.speciesId] = (r.visits[ev.speciesId] || 0) + 1; break;
      case 'newSpecies': if (!r.newSpecies.includes(ev.speciesId)) r.newSpecies.push(ev.speciesId); break;
      case 'giftLeft': r.coins += ev.coins; r.trinkets += ev.trinkets; r.feathers += ev.feathers; break;
      case 'keepsake': r.keepsakes.push(ev.speciesId); break;
      case 'autoPhoto': r.autoPhotos.push({ speciesId: ev.speciesId, quality: ev.photo.quality }); break;
      case 'giftPileFull': r.giftsLost++; break;
      case 'seedEmpty': r.seedEmpty = true; break;
      case 'tripSighting': r.sightings.push(ev.speciesId); break;
      case 'tripReady': r.tripReady = true; break;
      case 'milestone': r.milestones.push(ev.subscribers); break;
      case 'grantComplete': r.grantsCompleted.push(ev.grantId); break;
    }
  }
}
const recapHasNews = r => r.visitCount > 0 || r.coins > 0 || r.sightings.length > 0 || r.tripReady || r.seedEmpty || r.grantsCompleted.length > 0 || r.milestones.length > 0;

/**
 * Simulate everything from state.lastTick to `now`, mutating state. Returns the events that happened.
 * When the gap is TUNING.awayMs or longer the step counts as "away": the events are folded into
 * state.away (the "while you were away" recap) and only `tripReady` and one `awayRecap` event are returned.
 */
export function advance(state, now) {
  now = Math.floor(now);
  if (!(now > state.lastTick)) return [];
  if (!state.createdAt) state.createdAt = now;
  const from = state.lastTick;
  const events = [];
  const subsBefore = state.channel.subscribers;
  if (state.homeRegion) {
    for (let guard = 0; guard < 500000; guard++) {
      const nx = nextEvent(state);
      if (!nx || nx.t > now) break;
      const t = Math.max(nx.t, state.lastTick);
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
        case 'sighting': {
          const s = state.trip.plan.shift();
          state.trip.sightings.push(s.speciesId);
          const e = entry(state, s.speciesId);
          if (!e.seenAway) { e.seenAway = true; e.firstSeenAwayAt = t; }
          events.push({ type: 'tripSighting', at: t, regionId: state.trip.regionId, speciesId: s.speciesId, isNew: !state.homeList.includes(s.speciesId) });
          break;
        }
        case 'tripEnd': state.trip.ready = true; events.push({ type: 'tripReady', at: t, regionId: state.trip.regionId }); break;
        case 'footage': for (const g of state.grants.active) if (g.type === 'footage') grantDone(g, t, events); break;
        case 'grant': grantTick(state, t, events); break;
      }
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
    if (!recapHasNews(recap)) return events.filter(ev => ev.type === 'tripReady');
    state.away = recap;
    return [...events.filter(ev => ev.type === 'tripReady'), { type: 'awayRecap', at: now, recap }];
  }
  return events;
}

// ───────────────────────────── actions ─────────────────────────────
/** Wraps an action: catches the clock up first, keeps caches fresh, merges events. */
function action(fn) {
  return (state, payload, now) => {
    now = Math.max(Math.floor(now ?? state.lastTick), state.lastTick);
    const pre = now > state.lastTick ? advance(state, now) : [];
    const events = [];
    const res = fn(state, payload || {}, now, events) || {};
    sync(state, now);
    if (res.ok === false) return pre.length ? { ...res, events: pre } : res;
    return { ok: true, ...res, events: [...pre, ...events] };
  };
}
function flush(state, pred, now, events) {
  for (const v of state.visitors.filter(pred)) depart(state, v, now, events, 'spooked');
}

export const actions = {
  /** Pick where home is. Payload {regionId}. Once only. */
  chooseHome: action((state, { regionId }, now, events) => {
    if (state.homeRegion) return fail('already_home');
    if (!REGION_BY_ID[regionId]) return fail('unknown_region');
    state.homeRegion = regionId;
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

  /** Buy an item. Payload {itemId, qty?} (qty only for seed bags). */
  buyItem: action((state, { itemId, qty = 1 }, now, events) => {
    const it = ITEM_BY_ID[itemId];
    if (!it) return fail('unknown_item');
    if (it.category === 'seed') {
      if (it.free) return fail('free_item');
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) return fail('bad_quantity');
      const price = { coins: (it.price.coins || 0) * qty };
      if (!canAfford(state, price)) return fail('cannot_afford', { price });
      pay(state, price);
      state.pantry[itemId] = (state.pantry[itemId] || 0) + it.bagUnits * qty;
      events.push({ type: 'itemBought', at: now, itemId, qty, price });
      return { price };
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
    events.push({ type: 'spotUnlocked', at: now, spots: state.porch.spots.length, price });
    return { spots: state.porch.spots.length, price };
  }),

  /** Top the feeder up. Payload {seedId?, autoBuy?}. seedId defaults to what is loaded (or mixed_seed). */
  refillSeed: action((state, { seedId, autoBuy = false }, now, events) => {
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
    addSubs(state, T.photoSubs * quality * bird.rarity * streamMult(state), now, events);
    grantsOnPhoto(state, res.photo, now, events);
    let spooked = false;
    const lens = state.owned.zoom_lens ? T.zoomShy : 1;
    if (v.leaveAt > now + 1500 && rnd(state) < bird.shy * T.spookChance * lens) {
      spooked = true; v.leaveAt = now + 1500;
      events.push({ type: 'birdSpooked', at: now, speciesId: bird.id, visitorId: v.id });
    }
    return { photo: res.photo, quality, first: res.first, isBest: res.isBest, kept: res.kept, spooked, shotsLeft: T.maxShots - v.photos };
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

  /** Bank the channel's unclaimed coins. No payload. */
  claimChannel: action((state, _p, now, events) => {
    const c = state.channel;
    if (!c.started) return fail('not_started');
    const total = channelUnclaimed(state, now);
    const coins = Math.floor(total);
    if (coins < 1) return fail('nothing_to_claim');
    c.bank = total - coins; c.bankAt = now; c.earned += coins;
    gain(state, { coins });
    events.push({ type: 'channelClaimed', at: now, coins });
    return { coins };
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

  /** Set off on a trip. Payload {regionId, guide?}. Home keeps running. guide: hire a local guide for trinkets. */
  startTrip: action((state, { regionId, guide = false }, now, events) => {
    if (!state.homeRegion) return fail('no_home');
    if (!REGION_BY_ID[regionId]) return fail('unknown_region');
    if (regionId === state.homeRegion) return fail('home_region');
    if (state.trip) return fail('trip_in_progress');
    const invited = openInvites(state);
    if (invited.length >= T.invite.max) return fail('invites_waiting', { waiting: invited });
    guide = !!guide;
    const cost = tripCost(state, regionId), duration = tripDuration(state, regionId, guide);
    const price = { coins: cost, ...(guide ? guidePrice(state, regionId) : {}) };
    if (!canAfford(state, price)) return fail('cannot_afford', { price });
    pay(state, price);
    const birds = BIRDS_IN[regionId];
    const missing = birds.filter(b => !state.homeList.includes(b.id));
    const seen = [];
    const w = b => T.tripPickWeight[b.rarity - 1] * (guide && b.rarity >= 3 ? T.guide.rareBoost : 1);   // a guide finds the rarer birds
    if (missing.length) seen.push(pickWeighted(state, missing, w));   // guarantee: a not-yet-listed bird is always sighted
    while (seen.length < Math.min(T.tripSightings, birds.length)) seen.push(pickWeighted(state, birds.filter(b => !seen.includes(b)), w));
    for (let i = seen.length - 1; i > 0; i--) { const j = Math.floor(rnd(state) * (i + 1)); [seen[i], seen[j]] = [seen[j], seen[i]]; }
    const plan = seen.map((b, i) => ({ speciesId: b.id, at: now + Math.round(duration * (i + 0.25 + rnd(state) * 0.5) / seen.length) }));
    state.trip = { regionId, startedAt: now, endsAt: now + duration, cost, guide, ready: false, plan, sightings: [] };
    events.push({ type: 'tripStarted', at: now, regionId, cost, price, guide, endsAt: now + duration });
    return { cost, price, guide, endsAt: now + duration };
  }),

  /**
   * Come home from a finished trip and bring exactly one new bird along. Payload {speciesId?}: the player may
   * choose any sighted bird of this trip that is not on the home list yet; without a choice one is picked at random.
   */
  finishTrip: action((state, { speciesId: wanted }, now, events) => {
    const trip = state.trip;
    if (!trip) return fail('no_trip');
    if (now < trip.endsAt) return fail('trip_not_finished', { endsAt: trip.endsAt });
    const freshNow = () => [...new Set([...trip.sightings, ...trip.plan.map(p => p.speciesId)])].filter(id => !state.homeList.includes(id));
    if (wanted !== undefined && wanted !== null && !freshNow().includes(wanted)) return fail('not_sighted', { choices: freshNow() });
    // normally advance() has already revealed everything; be tolerant if it has not
    for (const p of trip.plan) { trip.sightings.push(p.speciesId); const e = entry(state, p.speciesId); if (!e.seenAway) { e.seenAway = true; e.firstSeenAwayAt = now; } }
    trip.plan = [];
    // guarantee (also for trips planned by an older version): a new bird is sighted while the region has any left
    const missing = BIRDS_IN[trip.regionId].filter(b => !state.homeList.includes(b.id));
    if (missing.length && !freshNow().length) {
      const b = pickWeighted(state, missing, x => T.tripPickWeight[x.rarity - 1]);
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
function souvenirFor(cost) { return { coins: Math.floor(cost * T.souvenir.coinShare / 5) * 5, trinkets: T.souvenir.trinkets, feathers: T.souvenir.feathers }; }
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
  if (loaded !== bird.diet[0]) tips.push({ kind: 'food', seedId: bird.diet[0] });
  const likedOut = bird.likes.filter(id => state.porch.spots.includes(id));
  for (const id of bird.likes) if (!likedOut.includes(id)) tips.push({ kind: 'seat', itemId: id, owned: !!state.owned[id] });
  for (const id of likedOut) if (tierOf(state, id) < T.upgrade.maxTier) tips.push({ kind: 'upgrade', itemId: id, tier: tierOf(state, id) });
  if (base.has) return { ...base, eligible: false, eligibleAt: null, daysKnown: 0, perVisit: 0, perDay: 0, mood: 'given', factors: null, tips: [] };
  const known = e && e.firstSeenAt !== null;
  const eligibleAt = known ? e.firstSeenAt + T.keepsakeMinHours * HOUR : null;
  const row = poolRates(state, now).rows.find(r => r.bird.id === speciesId);
  const seat = likedOut.slice().sort((a, b) => tierOf(state, b) - tierOf(state, a))[0] || null;
  const f = keepsakeFactors(state, bird, { why: row ? row.why : 'scatter', seedId: loaded, seat, liked: !!seat }, now);
  const perVisit = Math.min(1, T.keepsakeBase[bird.rarity - 1] * f.food * f.seat * f.pity);
  const visitsPerDay = row ? landsPerHour(bird, row.base) * 24 : 0;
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
  const row = poolRates(state, now).rows.find(r => r.bird.id === speciesId);
  return { speciesId, foods, likes, eatsFreeSeed: bird.diet.includes('mixed_seed'), onHomeList: state.homeList.includes(speciesId),
    comesNow: !!row, why: row ? row.why : null };
}
/** Birds waiting on the railing for a seat right now: [{speciesId, why, since, until}] (real birds: one lands as soon as a seat frees). */
export function waitingBirds(state, now = state.lastTick) {
  return state.waiting.filter(w => w.until > now && !isPresent(state, w.speciesId));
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
  const pool = visitor.spot === 'feeder'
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
  return state.homeList.map(id => {
    const bird = BIRD_BY_ID[id];
    const enabled = isEnabled(state, id);
    const row = byId[id];
    const rate = row ? row.base : 0, perHour = row ? landsPerHour(bird, rate) : 0;
    const reason = !enabled ? 'hidden' : !loaded ? 'no_seed' : !row ? 'wrong_food' : null;
    return { speciesId: id, enabled, eats: !!loaded && bird.diet.includes(loaded), likedPlaced: bird.likes.filter(l => state.porch.spots.includes(l)),
      why: row ? row.why : null, rate, perHour, everyMs: perHour > 0 ? Math.round(HOUR / perHour) : null, weight: rate, share: total > 0 ? rate / total : 0,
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
    hasKeepsake: !!e.keepsakeAt, keepsakeAt: e.keepsakeAt, keepsakeVisits: typeof e.keepsakeVisits === 'number' ? e.keepsakeVisits : null, keepsakeMood: keepsakeOdds(state, speciesId).mood, photos: e.photos, bestPhoto: e.photos[0] || null, bestQuality: e.bestQuality, photoCount: e.photoCount,
    present: state.visitors.some(v => v.speciesId === speciesId) };
}
/** Journal progress counters, overall and per region. */
export function journalCompletion(state) {
  const blank = () => ({ total: 0, listed: 0, seenHome: 0, seenAway: 0, photographed: 0, keepsakes: 0, fiveStar: 0 });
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
/** Birds brought home from trips so far. */
export function tripBirds(state) {
  return state.homeList.filter(id => BIRD_BY_ID[id].region !== state.homeRegion).length;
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
  const rows = poolRates(state, now).rows;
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
/** One row per region other than home: cost, duration, which birds are still missing, whether you can go. */
export function tripOptions(state) {
  if (!state.homeRegion) return [];
  const invites = openInvites(state).length;
  return REGIONS.filter(r => r.id !== state.homeRegion).map(r => {
    const birds = BIRDS_IN[r.id];
    const owned = birds.filter(b => state.homeList.includes(b.id)).map(b => b.id);
    const missing = birds.filter(b => !state.homeList.includes(b.id)).map(b => b.id);
    const cost = tripCost(state, r.id);
    const reason = state.trip ? 'trip_in_progress' : invites >= T.invite.max ? 'invites_waiting' : state.coins < cost ? 'cannot_afford' : null;
    const gPrice = guidePrice(state, r.id);
    return { regionId: r.id, region: r, cost, durationMs: tripDuration(state, r.id), owned, missing,
      guidePrice: gPrice, guideDurationMs: tripDuration(state, r.id, true), guideAffordable: !reason && canAfford(state, { coins: cost, ...gPrice }),
      seenAway: missing.filter(id => state.journal[id]?.seenAway), total: birds.length, complete: missing.length === 0,
      fareStep: missing.length ? T.tripCostStep : 0, souvenir: missing.length ? null : souvenirFor(cost),
      affordable: state.coins >= cost, available: !reason, reason };
  });
}
/** The trip in progress (or null): timing plus what has been sighted so far. */
export function tripStatus(state, now = state.lastTick) {
  const t = state.trip;
  if (!t) return null;
  const total = t.endsAt - t.startedAt;
  return { regionId: t.regionId, region: REGION_BY_ID[t.regionId], startedAt: t.startedAt, endsAt: t.endsAt, remainingMs: Math.max(0, t.endsAt - now),
    progress: Math.min(1, Math.max(0, (now - t.startedAt) / total)), ready: now >= t.endsAt, guide: !!t.guide, sightings: t.sightings.slice(),
    newSightings: [...new Set(t.sightings)].filter(id => !state.homeList.includes(id)), sightingsToCome: t.plan.length };
}
/** Channel numbers for display. */
export function channelInfo(state, now = state.lastTick) {
  const c = state.channel;
  const next = T.milestones[c.milestone] || null;
  return { started: c.started, canStart: !c.started && !!state.homeRegion && state.stats.visits >= 1, name: c.name, subscribers: Math.floor(c.subscribers),
    ratePerHour: channelIncomeRate(state), unclaimed: Math.floor(channelUnclaimed(state, now)), cap: Math.floor(channelCap(state)),
    full: c.started && channelUnclaimed(state, now) >= channelCap(state), gearMult: streamMult(state), footageHours: c.footageMs / HOUR,
    live: c.started && state.visitors.length > 0, nextMilestone: next, milestonesReached: c.milestone, earned: c.earned };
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
    return { sponsor: 'County Bird Count', title: `${b.name} tally`, text: `Log ${grant.goal} visits from the ${b.name} at your feeder.` };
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
