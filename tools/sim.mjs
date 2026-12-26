#!/usr/bin/env node
// Porchlight Birds — progression simulator. Plays the real engine with scripted player habits and
// prints a timeline, so the tuning table in docs/ENGINE.md can be checked against the targets.
//
//   node tools/sim.mjs                      all three profiles, 45 days, home = eastern_backyard
//   node tools/sim.mjs casual 60 3 desert_canyon     profile, days, seed, home region
//   node tools/sim.mjs all 45 1 eastern_backyard --runs 8     averages of the milestone days over 8 seeds
import { fileURLToPath } from 'node:url';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
import { ITEMS, ITEM_BY_ID, STAGE_BY_ID, STREAM_TREATS } from '../js/data/items.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 0, 5, 7, 0, 0); // day 1, 07:00 "porch time"

/** Player habits. hours = check-in times (hours after 07:00 of each day), sessionMin = how long they watch. */
export const PROFILES = {
  // v14 trips are stays: stay = the length booked, homeDays = days at home between trips (home pauses while away)
  casual: { label: 'casual (4 check-ins a day, 3 min each)', hours: [1, 5.5, 11, 15], sessionMin: 3, skipDay: 0, jitterMin: 25, stay: '2d', homeDays: 1 },
  obsessive: { label: 'obsessive (every 45 min while awake, 6 min each)', hours: Array.from({ length: 22 }, (_, i) => 0.25 + i * 0.75), sessionMin: 6, skipDay: 0, jitterMin: 8, stay: '1d', homeDays: 0.5 },
  neglectful: { label: 'neglectful (once a day at most, 2 min)', hours: [12], sessionMin: 2, skipDay: 0.25, jitterMin: 90, stay: '3d', homeDays: 2 },
};

function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

/** Does the things a sensible player does on opening the app. Uses only public actions and helpers. */
export function playSession(state, now, log, profile = PROFILES.casual) {
  const act = (name, payload) => {
    const r = E.actions[name](state, payload || {}, now);
    if (log) log(name, payload, r);
    return r;
  };
  if (state.away) act('dismissAway');
  if (state.gifts.length) act('collectGifts');
  if (!state.channel.started && E.channelInfo(state, now).canStart) act('startChannel', { name: 'Sim Cam' });
  if (state.channel.recap && !state.channel.recap.seen) act('dismissStreamRecap');
  if (state.channel.started && E.channelInfo(state, now).unclaimed >= 1) act('claimChannel');
  if (state.trip && !state.trip.kind && now >= state.trip.endsAt) act('finishTrip');   // a trip from before v14
  // v14: after a stay, invites still left go to the rarest new bird seen there
  while (state.tripReturn) {
    const id = state.tripReturn.choices.slice().sort((a, b) => BIRD_BY_ID[b].rarity - BIRD_BY_ID[a].rarity)[0];
    if (!act('pickTripBird', { speciesId: id }).ok) break;
  }
  // on a stay: invite the rarest new birds seen there, as many as the stay can bring
  const stay = E.tripStatus(state, now);
  if (stay && stay.stay) {
    for (const id of stay.newSeen.filter(x => !stay.invites.includes(x)).sort((a, b) => BIRD_BY_ID[b].rarity - BIRD_BY_ID[a].rarity)) {
      if (E.tripStatus(state, now).invites.length >= stay.inviteCap) break;
      act('inviteHome', { speciesId: id });
    }
  }
  for (const g of state.grants.active.slice()) if (g.done) act('claimGrant', { grantId: g.id });
  for (const g of state.grants.active.slice()) if (!g.done && now - g.acceptedAt > 4 * DAY) act('abandonGrant', { grantId: g.id });
  for (const o of state.grants.offers.slice()) if (state.grants.active.length < E.TUNING.grantActiveMax) act('acceptGrant', { grantId: o.id });

  // photos: anything not yet well photographed, or wanted by a grant
  const wantsPhotos = state.grants.active.some(g => !g.done && (g.type === 'photo_group' || g.type === 'quality_photo'));
  for (const v of state.visitors.slice()) {
    const e = state.journal[v.speciesId];
    let shots = 0;
    while (state.visitors.includes(v) && v.photos < E.TUNING.maxShots && shots < 2 && ((e?.bestQuality || 0) < 4 || (wantsPhotos && v.photos === 0))) {
      const pose = E.visitorPose(v, now);
      if (pose === 'fly') break;
      act('takePhoto', { visitorId: v.id }); shots++;
    }
  }

  const listed = state.homeList.filter(id => !state.hidden[id]).map(id => BIRD_BY_ID[id]);
  const unseen = b => !state.journal[b.id]?.seenHome;
  const noKeepsake = b => !state.journal[b.id]?.keepsakeAt;
  const birdValue = b => (unseen(b) ? 8 : noKeepsake(b) ? 2 : 1) * E.TUNING.rarityCoin[b.rarity - 1] * E.TUNING.visitsPerHour[b.rarity - 1];
  const reserve = 60;

  // travel: the roster only grows through trips. v14: a trip is a stay (home pauses), so a player spends some days at
  // home between trips (profile.homeDays) and books profile.stay, setting out the home setup there.
  const lastTrip = state.tripLog.at(-1);
  const rested = !lastTrip || now - lastTrip.finishedAt >= (profile.homeDays ?? 1) * DAY;
  const len = profile.stay || '2d';
  if (!state.trip && !state.expedition && rested) {
    const opts = E.tripOptions(state).filter(o => !o.complete).map(o => ({ ...o, l: o.lengths.find(x => x.id === len) })).sort((a, b) => a.l.price.coins - b.l.price.coins);
    if (opts.length && state.coins >= opts[0].l.price.coins + (state.stats.trips ? reserve : 0)) {
      // hire a guide with spare trinkets once the decor basics are bought (rarer birds come more often)
      const decorLeft = ITEMS.some(i => (i.category === 'furniture' || i.category === 'toy') && !state.owned[i.id]);
      const guide = state.trinkets >= opts[0].l.guidePrice.trinkets + (decorLeft ? 80 : 20);
      act('startTrip', { regionId: opts[0].regionId, lengthId: len, guide, setup: 'home' });
    }
  }
  const nextTrip = E.tripOptions(state).filter(o => !o.complete).sort((a, b) => a.cost - b.cost)[0];
  const saving = !state.trip && nextTrip ? nextTrip.lengths.find(x => x.id === len).price.coins : 0;

  // feeders: buy the one that opens food for the most valuable birds we cannot feed yet
  const feeders = ITEMS.filter(i => i.category === 'feeder');
  const canFeed = b => feeders.some(f => state.owned[f.id] && f.accepts.some(s => b.diet.includes(s)));
  const feederGain = f => listed.filter(b => !canFeed(b) && f.accepts.some(s => b.diet.includes(s))).reduce((s, b) => s + birdValue(b), 0)
    + (f.capacity > ITEM_BY_ID[state.porch.feeder.itemId].capacity && state.stats.trips >= 6 ? 5 : 0);
  const wantFeeder = feeders.filter(f => !state.owned[f.id] && feederGain(f) > 0).sort((a, b) => feederGain(b) / b.price.coins - feederGain(a) / a.price.coins)[0];
  if (wantFeeder && (state.trip || state.stats.trips >= 1) && state.coins >= wantFeeder.price.coins + reserve + (state.trip ? 0 : saving * 0.5)) act('buyItem', { itemId: wantFeeder.id });

  // camera gear with feathers
  for (const id of ['point_shoot', 'streaming_kit', 'tripod', 'trail_cam', 'zoom_lens', 'parabolic_mic']) {
    if (state.owned[id]) continue;
    const price = ITEM_BY_ID[id].price;
    if (E.canAfford(state, { feathers: price.feathers, coins: (price.coins || 0) + (price.coins ? reserve : 0) })) act('buyItem', { itemId: id });
    break;
  }

  // furniture and toys with trinkets
  const decor = ITEMS.filter(i => i.category === 'furniture' || i.category === 'toy');
  const decorScore = it => listed.filter(b => b.likes.includes(it.id)).reduce((s, b) => s + birdValue(b), 0) + 0.5;
  for (let guard = 0; guard < 4; guard++) {
    const ownedDecor = decor.filter(i => state.owned[i.id]);
    const spotPrice = E.nextSpotPrice(state);
    if (ownedDecor.length >= state.porch.spots.length && spotPrice && E.canAfford(state, spotPrice)) { act('unlockSpot'); continue; }
    const saveForSpot = ownedDecor.length >= state.porch.spots.length && spotPrice ? spotPrice.trinkets * 0.5 : 0;
    const want = decor.filter(i => !state.owned[i.id] && state.trinkets >= i.price.trinkets + saveForSpot).sort((a, b) => decorScore(b) / b.price.trinkets - decorScore(a) / a.price.trinkets)[0];
    if (want && state.trinkets >= want.price.trinkets + saveForSpot) { act('buyItem', { itemId: want.id }); continue; }
    break;
  }

  // decor upgrades with what is left: the items the wanted birds like first (keepsake hunting)
  const keepTrinkets = (decor.some(i => !state.owned[i.id]) ? 60 : 0) + (E.nextSpotPrice(state) ? 40 : 0) + 30;
  for (let guard = 0; guard < 4; guard++) {
    const ownedDecor = decor.filter(i => state.owned[i.id] && E.upgradePrice(state, i.id));
    const upScore = it => listed.filter(b => b.likes.includes(it.id)).reduce((s, b) => s + birdValue(b), 0) * (state.porch.spots.includes(it.id) ? 2 : 1) / E.upgradePrice(state, it.id).trinkets;
    const up = ownedDecor.sort((a, b) => upScore(b) - upScore(a))[0];
    if (!up || state.trinkets < E.upgradePrice(state, up.id).trinkets + keepTrinkets) break;
    act('upgradeItem', { itemId: up.id });
  }

  // habitat reserves: the long-term sink, once the shop is done or the purse is clearly overflowing
  const shopDone = ITEMS.every(i => i.category === 'seed' || state.owned[i.id]);
  for (let guard = 0; guard < 3; guard++) {
    const opt = E.reserveOptions(state).filter(o => o.price && o.listed).sort((a, b) => a.price.coins - b.price.coins)[0];
    if (!opt || !(shopDone || state.coins > saving * 3 + opt.price.coins)) break;
    if (!E.canAfford(state, { coins: opt.price.coins + saving + reserve, trinkets: opt.price.trinkets, feathers: opt.price.feathers })) break;
    act('sponsorReserve', { regionId: opt.regionId });
  }

  // choose food: chase a bird we have not seen (or whose keepsake is missing), otherwise whatever pays best
  const pairs = [];
  for (const f of feeders.filter(f => state.owned[f.id])) for (const seedId of f.accepts) {
    const seed = ITEM_BY_ID[seedId];
    const pv = E.ratePreview(state, { feederId: f.id, seedId });
    if (!pv.rows.length) continue;
    const same = state.porch.feeder.itemId === f.id && state.porch.feeder.seedId === seedId;
    const need = f.capacity - (same ? E.seedAmount(state, now) : 0);
    const cost = seed.free ? 0 : Math.max(0, Math.ceil((need - (state.pantry[seedId] || 0)) / seed.bagUnits)) * seed.price.coins;
    if (cost > 0 && state.coins - cost < 10) continue;
    // coins per hour this food would bring, minus what the seed itself costs per hour
    let pay = 0, eaten = E.TUNING.spoilPerHour;
    for (const r of pv.rows) { const b = BIRD_BY_ID[r.speciesId]; pay += r.perHour * 3.5 * E.TUNING.rarityCoin[b.rarity - 1] * (r.why === 'food' ? seed.giftMult : 1); eaten += r.perHour * E.TUNING.biteBySize[b.size]; }
    pairs.push({ f, seedId, pv, of: id => pv.rows.find(r => r.speciesId === id)?.perHour || 0, pay: pay - (seed.free ? 0 : eaten / seed.bagUnits * seed.price.coins) });
  }
  const grantBirds = state.grants.active.filter(g => !g.done && g.type === 'log_visits').map(g => g.params.speciesId);
  // (until the first trip is under way, just earn: chasing a rare bird with pricey food starves the purse)
  const targets = !state.stats.trips && !state.trip ? [] : [...listed.filter(unseen), ...listed.filter(b => grantBirds.includes(b.id)), ...(state.stats.trips >= 3 ? listed.filter(noKeepsake) : [])];
  let best = null;
  for (const target of targets) {
    const mine = pairs.filter(p => p.of(target.id) > 0);
    if (!mine.length) continue;
    best = mine.sort((a, b) => b.of(target.id) - a.of(target.id) || b.pay - a.pay)[0];
    break;
  }
  if (!best) best = pairs.sort((a, b) => b.pay - a.pay)[0];
  if (best) {
    if (state.porch.feeder.itemId !== best.f.id) act('placeItem', { itemId: best.f.id });
    const cur = state.porch.feeder.seedId === best.seedId ? E.seedAmount(state, now) : 0;
    if (cur < best.f.capacity * 0.8) act('refillSeed', { seedId: best.seedId, autoBuy: true });
  }
  if (E.seedAmount(state, now) <= 0) { if (state.porch.feeder.itemId !== 'tray_feeder') act('placeItem', { itemId: 'tray_feeder' }); act('refillSeed', { seedId: 'mixed_seed' }); }

  if (state.channel.started && !state.channel.live) streamSetup(state, now, act, saving + reserve);

  // arrange the porch: the owned items that suit the loaded food best
  const loaded = state.porch.feeder.seedId;
  const placeScore = it => listed.filter(b => b.likes.includes(it.id)).reduce((s, b) => s + birdValue(b) * (b.diet.includes(loaded) ? 1 : 0.35), 0) + (it.comfort || 1) * 0.01 + (it.play || 0);
  const wanted = decor.filter(i => state.owned[i.id]).sort((a, b) => placeScore(b) - placeScore(a)).slice(0, state.porch.spots.length);
  for (const it of wanted) {
    if (state.porch.spots.includes(it.id)) continue;
    let spot = state.porch.spots.indexOf(null);
    if (spot < 0) spot = state.porch.spots.findIndex(id => !wanted.some(w => w.id === id));
    if (spot >= 0) act('placeItem', { itemId: it.id, spot });
  }
}

/**
 * The feeder livestream, the way a sensible player runs it: grow the stage when the fans allow, keep the
 * pantry stocked in bulk, lay out the two foods the most of my birds love in patches (plus free mixed seed),
 * a treat as the centrepiece when there is money for it, and go live again whenever the last stream is over.
 * It reads the forecast: foods nobody at home eats are swapped for mixed seed, and of the layout, the layout without its treat and
 * plain mixed seed it goes live with the best bet (forecast net coins + 0.3 x forecast fans).
 */
export function streamSetup(state, now, act, keep = 60) {
  for (const o of E.stageOptions(state)) {
    if (o.canUnlock && state.coins >= (o.price.coins || 0) + keep) act('unlockStage', { stageId: o.stageId });
  }
  const best = E.stageOptions(state).filter(o => o.unlocked).pop();
  if (best && state.channel.stage !== best.stageId) act('setStreamLayout', { stageId: best.stageId });
  const pi = E.pantryInfo(state);
  if (pi.next && E.canAfford(state, { ...pi.next.price, coins: (pi.next.price.coins || 0) * 2 + keep })) act('upgradePantry');
  // the cam setup: new spots for the cam when they open, a new vessel now and then (cheapest first), and the
  // vessel advice from the forecast (it is only given when it pays)
  for (const o of E.setupInfo(state).locations) if (o.canUnlock && state.coins >= (o.price.coins || 0) * 2 + keep) act('unlockLocation', { locationId: o.locationId });
  const buyable = E.setupInfo(state).kit.filter(k => k.canBuy && k.owned < 2).sort((a, b) => (a.price.coins || 0) - (b.price.coins || 0))[0];
  if (buyable && state.coins >= (buyable.price.coins || 0) * 3 + keep) act('buyVessel', { vesselId: buyable.vesselId });
  const st = STAGE_BY_ID[state.channel.stage];
  const n = st.n;
  const listed = state.homeList.filter(id => !state.hidden[id]).map(id => BIRD_BY_ID[id]);
  const value = seedId => listed.filter(b => b.diet.includes(seedId)).reduce((a, b) => a + E.TUNING.hype[b.rarity - 1] + E.TUNING.rarityCoin[b.rarity - 1], 0) * ITEM_BY_ID[seedId].show.hype / Math.sqrt(ITEM_BY_ID[seedId].price.coins || 12);
  const paid = ITEMS.filter(i => i.category === 'seed' && !i.free && value(i.id) > 0).sort((a, b) => value(b.id) - value(a.id)).slice(0, n >= 6 ? 2 : 1).map(i => i.id);
  const rich = state.coins > 250 + keep;
  const foods = [...paid, 'mixed_seed'];             // paid seed is bought in paper bags when short; the forecast decides if it is worth it
  const spots = [];
  for (let i = 0; i < n; i++) spots.push({ seedId: foods[Math.min(foods.length - 1, Math.floor(i * foods.length / n))], scoops: 3 });
  if (rich && st.centre.length && state.coins > 600 + keep) {
    const treat = STREAM_TREATS.map(t => ({ t, v: listed.filter(b => b.diet.some(d => t.eats.includes(d))).length })).sort((a, b) => b.v - a.v)[0].t;
    spots[st.centre[0]] = { treatId: treat.id };
  }
  // stock up in bulk: the biggest sack that fits the pantry and the purse
  for (const id of paid) {
    if (!rich) break;
    const need = spots.filter(c => c.seedId === id).length * st.scoop * 3;
    if ((state.pantry[id] || 0) >= need * 2) continue;
    const size = E.seedSizes(state, id).filter(z => !z.locked && z.fits && state.coins >= z.price.coins + keep * 2).pop();
    if (size) act('buyItem', { itemId: id, size: size.sizeId });
  }
  // read the forecast like a player would: compare the layout with and without its treat and against plain mixed seed,
  // swap foods nobody eats for mixed seed, and pick the best bet (net coins, plus a little for the fans it brings)
  const plain = spots.map(() => ({ seedId: 'mixed_seed', scoops: 3 }));
  const cands = [spots, spots.map(c => (c.treatId ? { seedId: 'mixed_seed', scoops: 3 } : c)), plain];
  let pick = null;
  for (const cand of cands) {
    let f = E.streamForecast(state, { stageId: st.id, spots: cand });
    let lay = cand;
    if (f.idleFoods.length) {
      const idle = new Set(f.idleFoods);
      lay = cand.map(c => (idle.has(c.treatId ? 't:' + c.treatId : c.seedId) ? { seedId: 'mixed_seed', scoops: 3 } : c));
      f = E.streamForecast(state, { stageId: st.id, spots: lay });
    }
    if (f.reason || (!f.ready && f.buyPrice.coins > state.coins - keep)) continue;
    const score = f.net + 0.3 * f.fans;
    if (!pick || score > pick.score) pick = { lay, score };
  }
  act('setStreamLayout', { stageId: st.id, spots: (pick || { lay: plain }).lay });
  // film where this layout does best: each place brings its own cast (the birds it is known for)
  const where = E.setupInfo(state).locations.filter(o => o.unlocked).map(o => {
    const f = E.streamForecast(state, { location: o.locationId });
    return { id: o.locationId, score: f.reason ? -Infinity : f.net + 0.3 * f.fans };
  }).sort((a, b) => b.score - a.score)[0];
  if (where && where.id !== state.channel.location) act('setStreamRig', { location: where.id });
  const adv = E.streamForecast(state, { advice: 'vessel' }).advice[0];
  if (adv) act('setStreamRig', { vessels: adv.vessels });
  if (E.streamForecast(state).reason) return;
  act('goLive', { autoBuy: true });
}

/** Run one profile. Returns { state, days: [snapshot per day], marks: {milestone: dayNumber}, errors }. */
export function simulate({ profile = 'casual', days = 45, seed = 1, home = 'eastern_backyard', check } = {}) {
  const p = typeof profile === 'string' ? PROFILES[profile] : profile;
  const rand = lcg(seed * 7919 + 13);
  const first = T0 + Math.round(p.hours[0] * HOUR);   // the moment the player first opens the game
  const state = E.createInitialState(first, seed);
  E.setTimeZone(state, 0);                             // the phone's clock: T0 is local midnight, so nights fall at night (v13)
  let now = first;
  const marks = {}, errors = [];
  const dayOf = t => (t - T0) / DAY;
  const sinceStart = t => (t - first) / DAY;
  const mark = (k, t) => { if (marks[k] === undefined) marks[k] = sinceStart(t); };
  const log = (name, payload, r) => {
    if (!r.ok) errors.push({ at: dayOf(now), name, payload, error: r.error });
    if (r.ok && name === 'buyItem') mark('firstPurchase', now);
    if (r.ok && name === 'startTrip') mark('firstTripStart', now);
    if (r.ok && name === 'finishTrip') mark('firstTripHome', now);
    if (r.ok && name === 'pickTripBird') mark('firstTripHome', now);
    if (r.ok && name === 'startChannel') mark('channelStart', now);
  };
  const step = (t) => {
    now = t;
    const ev = E.advance(state, now);
    if (check && state.homeRegion) check(state, now, ev);
    if (state.stats.trips >= 1) mark('firstTripHome', now);
    const c = E.journalCompletion(state);
    if (state.stats.visits >= 1) mark('firstBird', now);
    if (c.homeComplete) mark('homeComplete', now);
    if (c.rosterComplete) mark('rosterComplete', now);
    if (c.complete) mark('allSeenAtHome', now);
    if (c.keepsakes === c.total) mark('allKeepsakes', now);
    if (c.photographed === c.total) mark('allPhotographed', now);
    if (ITEMS.every(i => i.category === 'seed' || state.owned[i.id])) mark('allItems', now);
  };
  const session = (start) => {
    step(start);
    if (!state.homeRegion) { E.actions.chooseHome(state, { regionId: home }, now); }
    playSession(state, now, log, p);
    const end = start + p.sessionMin * MIN;
    for (let t = start + 20000; t <= end; t += 20000) { step(t); playSession(state, now, log, p); }
  };
  const snaps = [];
  for (let d = 0; d < days; d++) {
    const skip = d > 0 && rand() < p.skipDay;
    if (!skip) for (const h of p.hours) {
      const t = T0 + d * DAY + Math.round(h * HOUR + (d === 0 && h === p.hours[0] ? 0 : (rand() - 0.5) * 2 * p.jitterMin * MIN));
      if (t > now || d === 0) session(Math.max(t, now + 1000));
    }
    step(Math.max(now + 1, T0 + (d + 1) * DAY - 1));
    const c = E.journalCompletion(state);
    snaps.push({ day: d + 1, coins: state.coins, trinkets: state.trinkets, feathers: state.feathers, listed: c.listed, seenHome: c.seenHome,
      home: c.byRegion[home].seenHome, photographed: c.photographed, keepsakes: c.keepsakes, trips: state.stats.trips, visits: state.stats.visits,
      subs: Math.floor(state.channel.subscribers), income: state.channel.streams, grants: state.grants.completed,
      items: ITEMS.filter(i => i.category !== 'seed' && state.owned[i.id]).length, spots: state.porch.spots.length,
      earned: state.stats.coinsEarned, lost: state.stats.giftsLost, reserves: state.stats.reserves });
  }
  return { state, days: snaps, marks, errors, profile: p };
}

function fmtDay(d) { return d === undefined ? '   —' : d < 1 ? `${(d * 24 * 60).toFixed(1)} min` : `day ${(d + 1).toFixed(1)}`; }

function main(argv) {
  const args = argv.filter(a => !a.startsWith('--'));
  const runsAt = argv.indexOf('--runs');
  const runs = runsAt >= 0 ? Number(argv[runsAt + 1]) || 5 : 0;
  if (runsAt >= 0) args.splice(args.indexOf(argv[runsAt + 1]), 1);
  const [which = 'all', daysArg = '45', seedArg = '1', home = 'eastern_backyard'] = args;
  const names = which === 'all' ? Object.keys(PROFILES) : [which];
  const days = Number(daysArg), seed = Number(seedArg);
  if (!REGIONS.some(r => r.id === home)) { console.error('unknown region', home); process.exit(1); }
  for (const name of names) {
    if (!PROFILES[name]) { console.error('unknown profile', name); process.exit(1); }
    if (runs) {
      const keys = ['firstBird', 'firstPurchase', 'channelStart', 'firstTripStart', 'firstTripHome', 'homeComplete', 'rosterComplete', 'allSeenAtHome', 'allKeepsakes', 'allItems'];
      const acc = Object.fromEntries(keys.map(k => [k, []]));
      for (let i = 0; i < runs; i++) {
        const r = simulate({ profile: name, days, seed: seed + i, home: REGIONS[(REGIONS.findIndex(x => x.id === home) + i) % 6].id });
        for (const k of keys) acc[k].push(r.marks[k]);
      }
      console.log(`\n== ${PROFILES[name].label}: ${runs} runs x ${days} days (homes rotate) ==`);
      for (const k of keys) {
        const got = acc[k].filter(v => v !== undefined).sort((a, b) => a - b);
        const mid = got.length ? got[Math.floor(got.length / 2)] : undefined;
        console.log(`  ${k.padEnd(16)} median ${fmtDay(mid).padEnd(10)} range ${fmtDay(got[0])} .. ${fmtDay(got[got.length - 1])}   (${got.length}/${runs} reached)`);
      }
      continue;
    }
    const r = simulate({ profile: name, days, seed, home });
    console.log(`\n== ${r.profile.label} — home ${home}, seed ${seed} ==`);
    console.log('day  coins trink feath | list seen home photo keep | trips visits  subs strms grants items spots | earned lost resv');
    for (const s of r.days) {
      if (s.day > 10 && s.day % 5 !== 0 && s.day !== days) continue;
      console.log(`${String(s.day).padStart(3)} ${String(s.coins).padStart(6)} ${String(s.trinkets).padStart(5)} ${String(s.feathers).padStart(5)} | ${String(s.listed).padStart(4)} ${String(s.seenHome).padStart(4)} ${String(s.home).padStart(3)}/${BIRDS.filter(b => b.region === home).length} ${String(s.photographed).padStart(5)} ${String(s.keepsakes).padStart(4)} | ${String(s.trips).padStart(5)} ${String(s.visits).padStart(6)} ${String(s.subs).padStart(5)} ${String(s.income).padStart(5)} ${String(s.grants).padStart(6)} ${String(s.items).padStart(5)} ${String(s.spots).padStart(5)} | ${String(s.earned).padStart(6)} ${String(s.lost).padStart(4)} ${String(s.reserves).padStart(4)}`);
    }
    console.log('milestones:');
    for (const k of ['firstBird', 'firstPurchase', 'channelStart', 'firstTripStart', 'firstTripHome', 'homeComplete', 'rosterComplete', 'allSeenAtHome', 'allPhotographed', 'allKeepsakes', 'allItems'])
      console.log(`  ${k.padEnd(16)} ${fmtDay(r.marks[k])}`);
    const errs = {};
    for (const e of r.errors) errs[`${e.name}:${e.error}`] = (errs[`${e.name}:${e.error}`] || 0) + 1;
    if (r.errors.length) console.log('  rejected actions:', JSON.stringify(errs));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
