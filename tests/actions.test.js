// Every action: success path, every failure code, and what it does to the state.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../js/data/birds.js';
import { ITEMS, ITEM_BY_ID } from '../js/data/items.js';

const T0 = 1_800_000_000_000;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
function start(seed = 1, regionId = 'eastern_backyard') {
  const s = E.createInitialState(T0, seed);
  assert.equal(E.actions.chooseHome(s, { regionId }, T0).ok, true);
  return s;
}
function rich(seed = 1, regionId) { const s = start(seed, regionId); s.coins = 100000; s.trinkets = 10000; s.feathers = 1000; return s; }
/** Advance in 1 s steps until pred(state) is true; returns the time. */
function until(s, pred, max = 6 * HOUR) {
  for (let t = s.lastTick + 1000; t <= s.lastTick + max; t += 1000) { E.advance(s, t); if (pred(s)) return t; }
  assert.fail('condition never met');
}

test('actions never throw on a missing payload and always answer {ok}', () => {
  const s = start(1);
  for (const name of Object.keys(E.actions)) {
    const r = E.actions[name](s, undefined, T0 + 1000);
    assert.equal(typeof r.ok, 'boolean', name);
    if (!r.ok) assert.equal(typeof r.error, 'string', name);
  }
  const fresh = E.createInitialState(T0, 1);
  for (const name of Object.keys(E.actions)) if (name !== 'chooseHome') assert.equal(typeof E.actions[name](fresh, {}, T0).ok, 'boolean', name);
});

test('actions catch the clock up first and hand back what happened meanwhile', () => {
  const s = start(1);
  const r = E.actions.collectGifts(s, {}, T0 + 5 * MIN);
  assert.equal(s.lastTick, T0 + 5 * MIN);
  assert.ok(r.events.some(e => e.type === 'birdArrived'));
  assert.equal(r.events.at(-1).type, 'giftsCollected');
});

test('buyItem: unique items, seed bags, and every refusal', () => {
  const s = start(1);
  assert.equal(E.actions.buyItem(s, { itemId: 'jetpack' }, T0).error, 'unknown_item');
  assert.equal(E.actions.buyItem(s, { itemId: 'mixed_seed' }, T0).error, 'free_item');
  assert.equal(E.actions.buyItem(s, { itemId: 'tray_feeder' }, T0).error, 'already_owned');
  const poor = E.actions.buyItem(s, { itemId: 'hopper_feeder' }, T0);
  assert.equal(poor.error, 'cannot_afford'); assert.deepEqual(poor.price, ITEM_BY_ID.hopper_feeder.price);
  assert.equal(E.actions.buyItem(s, { itemId: 'point_shoot' }, T0).error, 'cannot_afford');
  assert.equal(E.actions.buyItem(s, { itemId: 'bird_bath' }, T0).error, 'cannot_afford');
  for (const qty of [0, -1, 21, 1.5 - 2, NaN]) assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', qty }, T0).error, 'bad_quantity');
  assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', qty: 2 }, T0).error, 'cannot_afford');
  const coins = s.coins;
  const ok = E.actions.buyItem(s, { itemId: 'sunflower' }, T0);
  assert.equal(ok.ok, true);
  assert.equal(s.coins, coins - ITEM_BY_ID.sunflower.price.coins);
  assert.equal(s.pantry.sunflower, 100);
  assert.equal(ok.events[0].type, 'itemBought');
  s.coins = 5000; s.trinkets = 500; s.feathers = 50;
  assert.equal(E.actions.buyItem(s, { itemId: 'sunflower', qty: 3 }, T0).ok, true);
  assert.equal(s.pantry.sunflower, 400);
  assert.equal(E.actions.buyItem(s, { itemId: 'streaming_kit' }, T0).ok, true);
  assert.equal(s.feathers, 50 - ITEM_BY_ID.streaming_kit.price.feathers);
  assert.equal(s.coins, 5000 - 3 * 24 - ITEM_BY_ID.streaming_kit.price.coins);
  assert.equal(E.actions.buyItem(s, { itemId: 'bird_bath' }, T0).ok, true);
  assert.equal(s.trinkets, 500 - ITEM_BY_ID.bird_bath.price.trinkets);
  assert.equal(E.actions.buyItem(s, { itemId: 'bird_bath' }, T0).error, 'already_owned');
  assert.equal(E.isOwned(s, 'bird_bath'), true); assert.equal(E.isOwned(s, 'trellis'), false);
  assert.equal(E.isOwned(s, 'mixed_seed'), true); assert.equal(E.isOwned(s, 'sunflower'), true); assert.equal(E.isOwned(s, 'nectar'), false);
});

test('every item in the shop can be bought with enough money, each exactly once', () => {
  const s = rich(1);
  for (const it of ITEMS) {
    if (it.starter) continue;
    assert.equal(E.actions.buyItem(s, { itemId: it.id }, T0).ok, true, it.id);
    if (it.category !== 'seed') assert.equal(E.actions.buyItem(s, { itemId: it.id }, T0).error, 'already_owned', it.id);
  }
  assert.ok(E.shopCatalog(s).every(r => r.owned || r.category === 'seed'));
});

test('placeItem / removeItem: porch spots, moving, swapping and refusals', () => {
  const s = rich(1);
  assert.equal(E.actions.placeItem(s, { itemId: 'nope' }, T0).error, 'unknown_item');
  assert.equal(E.actions.placeItem(s, { itemId: 'bird_bath' }, T0).error, 'not_owned');
  assert.equal(E.actions.placeItem(s, { itemId: 'phone_cam' }, T0).error, 'not_placeable');
  for (const id of ['bird_bath', 'welcome_mat', 'pinwheel', 'lantern']) E.actions.buyItem(s, { itemId: id }, T0);
  const r = E.actions.placeItem(s, { itemId: 'bird_bath' }, T0);
  assert.deepEqual([r.ok, r.spot, r.replaced], [true, 0, null]);
  assert.equal(E.placedAt(s, 'bird_bath'), 0);
  assert.equal(E.actions.placeItem(s, { itemId: 'bird_bath' }, T0).error, 'already_placed');
  assert.equal(E.actions.placeItem(s, { itemId: 'bird_bath', spot: 0 }, T0).error, 'already_placed');
  for (const spot of [-1, 3, 1.5, 'left']) assert.equal(E.actions.placeItem(s, { itemId: 'welcome_mat', spot }, T0).error, 'bad_spot');
  assert.equal(E.actions.placeItem(s, { itemId: 'bird_bath', spot: 2 }, T0).ok, true, 'move');
  assert.deepEqual(s.porch.spots, [null, null, 'bird_bath']);
  assert.equal(E.actions.placeItem(s, { itemId: 'welcome_mat', spot: 2 }, T0).replaced, 'bird_bath', 'swap in');
  assert.deepEqual(s.porch.spots, [null, null, 'welcome_mat']);
  assert.equal(E.placedAt(s, 'bird_bath'), null);
  E.actions.placeItem(s, { itemId: 'bird_bath' }, T0); E.actions.placeItem(s, { itemId: 'pinwheel' }, T0);
  assert.equal(E.actions.placeItem(s, { itemId: 'lantern' }, T0).error, 'no_free_spot');
  assert.equal(E.actions.placeItem(s, { itemId: 'tray_feeder', spot: 1 }, T0).error, 'wrong_spot');
  assert.equal(E.actions.placeItem(s, { itemId: 'tray_feeder' }, T0).error, 'already_placed');

  assert.equal(E.actions.removeItem(s, { spot: 'feeder' }, T0).error, 'feeder_required');
  assert.equal(E.actions.removeItem(s, { itemId: 'tray_feeder' }, T0).error, 'feeder_required');
  assert.equal(E.actions.removeItem(s, { spot: 9 }, T0).error, 'bad_spot');
  assert.equal(E.actions.removeItem(s, { itemId: 'lantern' }, T0).error, 'not_placed');
  assert.equal(E.actions.removeItem(s, {}, T0).error, 'bad_spot');
  const rm = E.actions.removeItem(s, { itemId: 'pinwheel' }, T0);
  assert.equal(rm.ok, true); assert.equal(rm.itemId, 'pinwheel');
  assert.equal(E.actions.removeItem(s, { spot: rm.spot }, T0).error, 'empty_spot');
  assert.equal(s.owned.pinwheel, 1, 'removed items stay owned');
  assert.equal(new Set(s.porch.spots.filter(Boolean)).size, s.porch.spots.filter(Boolean).length);
});

test('removing or replacing an item sends its bird off with a gift', () => {
  const s = rich(3, 'english_hedgerow');
  for (const id of ['welcome_mat', 'flower_box', 'nest_box']) { E.actions.buyItem(s, { itemId: id }, T0); E.actions.placeItem(s, { itemId: id }, T0); }
  const t = until(s, st => st.visitors.some(v => v.spot !== 'feeder'));
  const v = s.visitors.find(x => x.spot !== 'feeder');
  const gifts = s.gifts.length;
  const r = E.actions.removeItem(s, { spot: v.spot }, t);
  assert.ok(r.events.some(e => e.type === 'birdLeft' && e.visitorId === v.id && e.reason === 'spooked'));
  assert.ok(!s.visitors.includes(v));
  assert.equal(s.gifts.length, gifts + 1);
});

test('feeders: swapping returns unsuitable seed to the pantry and trims overflow', () => {
  const s = rich(1);
  for (const id of ['hopper_feeder', 'suet_cage', 'tube_feeder']) E.actions.buyItem(s, { itemId: id }, T0);
  assert.equal(E.actions.placeItem(s, { itemId: 'hopper_feeder' }, T0).replaced, 'tray_feeder');
  const cap = id => ITEM_BY_ID[id].capacity;
  assert.equal(s.porch.feeder.amount, cap('tray_feeder'), 'mixed seed carries over');
  const bags = Math.ceil(cap('hopper_feeder') / 100);
  assert.equal(E.actions.refillSeed(s, { seedId: 'sunflower', autoBuy: true }, T0).bought, bags);
  assert.equal(s.porch.feeder.amount, cap('hopper_feeder')); assert.equal(s.pantry.sunflower, bags * 100 - cap('hopper_feeder'));
  E.actions.placeItem(s, { itemId: 'tube_feeder' }, T0);
  assert.equal(s.porch.feeder.amount, cap('tube_feeder')); assert.equal(s.pantry.sunflower, bags * 100 - cap('tube_feeder'), 'overflow goes back');
  E.actions.placeItem(s, { itemId: 'suet_cage' }, T0);
  assert.equal(s.porch.feeder.seedId, null); assert.equal(s.porch.feeder.amount, 0);
  assert.equal(s.pantry.sunflower, bags * 100, 'nothing is lost');
  assert.equal(s.nextArrivalAt, null);
  assert.equal(E.feederInfo(s).empty, true);
  assert.equal(E.actions.refillSeed(s, {}, T0).error, 'no_seed', 'defaults to suet, none in the pantry');
  assert.equal(E.actions.refillSeed(s, { autoBuy: true }, T0).ok, true);
  assert.equal(s.porch.feeder.seedId, 'suet_cake');
});

test('refillSeed: free seed, pantry seed, auto-buy, flurry and refusals', () => {
  const s = start(1);
  assert.equal(E.actions.refillSeed(s, {}, T0).error, 'feeder_full');
  assert.equal(E.actions.refillSeed(s, { seedId: 'gravel' }, T0).error, 'unknown_seed');
  assert.equal(E.actions.refillSeed(s, { seedId: 'tray_feeder' }, T0).error, 'unknown_seed');
  const wrong = E.actions.refillSeed(s, { seedId: 'nectar' }, T0);
  assert.equal(wrong.error, 'wrong_feeder'); assert.deepEqual(wrong.accepts, ITEM_BY_ID.tray_feeder.accepts);
  assert.equal(E.actions.refillSeed(s, { seedId: 'sunflower' }, T0).error, 'no_seed');
  s.coins = 10;
  assert.equal(E.actions.refillSeed(s, { seedId: 'sunflower', autoBuy: true }, T0).error, 'cannot_afford');
  assert.equal(s.coins, 10); assert.equal(s.porch.feeder.seedId, 'mixed_seed');
  s.coins = 30;
  const r = E.actions.refillSeed(s, { seedId: 'sunflower', autoBuy: true }, T0);
  // one bag is 100 units and the tray holds 90 (v16): the rest stays in the pantry
  assert.deepEqual([r.ok, r.added, r.bought, r.price.coins, r.flurry], [true, ITEM_BY_ID.tray_feeder.capacity, 1, 24, true]);
  assert.equal(s.coins, 6); assert.equal(s.porch.feeder.seedId, 'sunflower'); assert.equal(s.pantry.sunflower, 100 - ITEM_BY_ID.tray_feeder.capacity);
  // later: top up with what is in the pantry only
  E.advance(s, T0 + 3 * HOUR);
  const left = s.porch.feeder.amount;
  assert.ok(left < ITEM_BY_ID.tray_feeder.capacity);
  s.pantry.sunflower = 10;
  const top = E.actions.refillSeed(s, {}, T0 + 3 * HOUR);
  assert.equal(top.added, 10); assert.ok(Math.abs(s.porch.feeder.amount - (left + 10)) < 1e-9);
  // switching back to the free seed keeps the leftovers
  const back = E.actions.refillSeed(s, { seedId: 'mixed_seed' }, T0 + 3 * HOUR);
  assert.equal(back.added, ITEM_BY_ID.tray_feeder.capacity); assert.equal(s.pantry.sunflower, Math.floor(left + 10));
  assert.equal(s.coins, 6);
});

test('refill flurry: fresh seed brings a bird quickly, but cannot be farmed', () => {
  let quick = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = start(seed);
    E.advance(s, T0 + 2 * DAY);
    const t = s.lastTick;
    const r = E.actions.refillSeed(s, {}, t);
    assert.equal(r.flurry, true);
    assert.ok(E.feederInfo(s, t).flurry);
    if (s.nextArrivalAt - t <= 3 * MIN) quick++;
    // an immediate second switch does not start another flurry or pull the arrival closer
    s.coins = 100;
    const next = s.nextArrivalAt;
    const again = E.actions.refillSeed(s, { seedId: 'sunflower', autoBuy: true }, t + 1000);
    assert.equal(again.flurry, false);
    assert.ok(s.nextArrivalAt >= Math.min(next, t + 1000 + E.TUNING.minGapMs));
  }
  assert.ok(quick >= 24, `a bird within 3 min of a refill in ${quick}/40 runs`);
});

test('unlockSpot: three extra spots, then no more', () => {
  const s = start(1);
  assert.equal(E.actions.unlockSpot(s, {}, T0).error, 'cannot_afford');
  s.trinkets = 1000; s.coins = 5000;
  const [p4, p5, p6] = E.TUNING.spotPrices;
  assert.equal(E.actions.unlockSpot(s, {}, T0).spots, 4);
  assert.equal(E.actions.unlockSpot(s, {}, T0).spots, 5);
  assert.equal(E.actions.unlockSpot(s, {}, T0).error, 'cannot_afford', 'the sixth needs feathers');
  s.feathers = p6.feathers;
  assert.equal(E.actions.unlockSpot(s, {}, T0).spots, 6);
  assert.equal(s.feathers, 0); assert.equal(s.trinkets, 1000 - p4.trinkets - p5.trinkets - p6.trinkets);
  assert.equal(s.coins, 5000 - p4.coins - p5.coins - p6.coins);
  assert.equal(E.actions.unlockSpot(s, {}, T0).error, 'max_spots');
  assert.equal(E.nextSpotPrice(s), null);
  const spots = E.availableSpots(s);
  assert.equal(spots.unlocked, 6); assert.equal(spots.max, 6); assert.deepEqual(spots.emptySpots, [0, 1, 2, 3, 4, 5]);
});

test('collectGifts: all at once or one by one; totals add up', () => {
  const s = start(5);
  assert.equal(E.actions.collectGifts(s, {}, T0).error, 'no_gifts');
  E.advance(s, T0 + 2 * HOUR);
  assert.ok(s.gifts.length >= 3);
  assert.equal(E.actions.collectGifts(s, { giftId: 'zzz' }, s.lastTick).error, 'unknown_gift');
  const pile = E.giftPileTotal(s);
  const one = s.gifts[1];
  const before = { coins: s.coins, trinkets: s.trinkets, feathers: s.feathers };
  const r1 = E.actions.collectGifts(s, { giftId: one.id }, s.lastTick);
  assert.deepEqual([r1.count, r1.coins, r1.trinkets], [1, one.coins, one.trinkets]);
  assert.ok(!s.gifts.includes(one));
  const r2 = E.actions.collectGifts(s, {}, s.lastTick);
  assert.equal(r2.count, pile.count - 1);
  assert.equal(s.coins, before.coins + pile.coins);
  assert.equal(s.trinkets, before.trinkets + pile.trinkets);
  assert.equal(s.feathers, before.feathers + pile.feathers);
  assert.equal(s.gifts.length, 0);
  assert.equal(s.stats.coinsEarned, pile.coins);
});

test('gift pile: capped, later birds leave nothing, keepsakes are not burned while it is full', () => {
  const s = rich(2);
  E.actions.buyItem(s, { itemId: 'hopper_feeder' }, T0); E.actions.placeItem(s, { itemId: 'hopper_feeder' }, T0);
  let t = T0, full = false;
  for (let i = 0; i < 200; i++) {
    t += HOUR;
    for (const ev of E.advance(s, t)) if (ev.type === 'giftPileFull') full = true;
    E.actions.refillSeed(s, {}, t);
    assert.ok(s.gifts.length <= E.TUNING.giftPileCap);
  }
  assert.equal(s.gifts.length, E.TUNING.giftPileCap);
  assert.ok(s.stats.giftsLost > 0);
  const total = E.giftPileTotal(s);
  assert.equal(total.full, true);
  const keepsakesInJournal = Object.values(s.journal).filter(e => e.keepsakeAt).length;
  assert.equal(keepsakesInJournal, total.keepsakes, 'every keepsake awarded is sitting in the pile');
  void full;
});

test('setBirdVisible: toggles, refuses strangers and the last enabled bird', () => {
  const s = start(1);
  assert.equal(E.actions.setBirdVisible(s, { speciesId: 'dodo', enabled: false }, T0).error, 'unknown_bird');
  assert.equal(E.actions.setBirdVisible(s, { speciesId: 'galah', enabled: false }, T0).error, 'not_on_list');
  const same = E.actions.setBirdVisible(s, { speciesId: 'blue_jay', enabled: true }, T0);
  assert.deepEqual([same.ok, same.changed], [true, false]);
  for (const id of s.homeList.slice(1)) assert.equal(E.actions.setBirdVisible(s, { speciesId: id, enabled: false }, T0).ok, true);
  assert.equal(E.actions.setBirdVisible(s, { speciesId: s.homeList[0], enabled: false }, T0).error, 'last_bird');
  assert.equal(Object.keys(s.hidden).length, s.homeList.length - 1);
  assert.equal(E.actions.setBirdVisible(s, { speciesId: 'blue_jay', enabled: true }, T0).changed, true);
  assert.equal(s.hidden.blue_jay, undefined);
  assert.equal(E.birdStatus(s, 'blue_jay').enabled, true);
  assert.equal(E.birdStatus(s, 'mourning_dove').enabled, false);
});

test('show/hide and diet are respected: hidden birds never arrive, and every arrival has a reason to be there', () => {
  // the locals' occasional drop-ins (localDraw) are switched off here; they have their own test. So are the seasons
  // (T0 is in January, when the hummingbird is mostly away): migrants have their own tests in seasons.test.js
  const localDraw = E.TUNING.localDraw; E.TUNING.localDraw = 0;
  const straggler = E.TUNING.season.straggler; E.TUNING.season.straggler = 1;
  try {
    const s = rich(6);
    for (const id of ['black_capped_chickadee', 'american_goldfinch', 'carolina_wren', 'tufted_titmouse', 'white_throated_sparrow', 'red_winged_blackbird']) E.actions.setBirdVisible(s, { speciesId: id, enabled: false }, T0);
    let t = T0;
    const visited = () => Object.keys(s.journal).filter(id => s.journal[id].visits > 0).sort();
    for (let i = 0; i < 80; i++) { t += 30 * MIN; E.advance(s, t); E.actions.refillSeed(s, {}, t); if (s.away) E.actions.dismissAway(s, {}, t); }
    assert.ok(s.stats.visits > 20);
    assert.deepEqual(visited(), ['mourning_dove'], 'the only enabled mixed-seed eater');
    // switch food: sunflower eaters arrive, the dove keeps coming for the scatter, hidden ones still stay away
    E.actions.refillSeed(s, { seedId: 'sunflower', autoBuy: true }, t);
    const doves = s.journal.mourning_dove.visits;
    const whys = {};
    for (let i = 0; i < 160; i++) { t += 30 * MIN; for (const ev of E.advance(s, t)) if (ev.type === 'awayRecap') E.actions.dismissAway(s, {}, t); E.actions.refillSeed(s, { autoBuy: true }, t); for (const v of s.visitors) whys[v.speciesId] = v.why; }
    assert.deepEqual(visited(), ['blue_jay', 'downy_woodpecker', 'mourning_dove', 'northern_cardinal', 'red_bellied_woodpecker', 'rose_breasted_grosbeak', 'white_breasted_nuthatch']);
    assert.ok(s.journal.mourning_dove.visits > doves, 'mixed-seed eaters still come for the scatter');
    assert.deepEqual(whys, { blue_jay: 'food', downy_woodpecker: 'food', mourning_dove: 'scatter', northern_cardinal: 'food', red_bellied_woodpecker: 'food', rose_breasted_grosbeak: 'food', white_breasted_nuthatch: 'food' });
    assert.ok(s.journal.mourning_dove.visits - doves < s.journal.northern_cardinal.visits + s.journal.blue_jay.visits + doves, 'scatter is a trickle, not the main draw');
    // decor draws in a bird whose food is not out; nothing draws in a hidden one
    for (const id of ['flower_box', 'pinwheel']) { E.actions.buyItem(s, { itemId: id }, t); E.actions.placeItem(s, { itemId: id }, t); }
    const row = E.visitChances(s, t).find(r => r.speciesId === 'ruby_throated_hummingbird');
    assert.deepEqual([row.why, row.reason, row.likedPlaced.length], ['decor', null, 2]);
    assert.ok(Math.abs(row.rate - E.TUNING.visitsPerHour[3] * E.TUNING.decorDraw * 2) < 1e-9);
    assert.equal(E.visitChances(s, t).find(r => r.speciesId === 'american_goldfinch').rate, 0, 'hidden: likes the flower box, still stays away');
    for (let i = 0; i < 400 && !s.journal.ruby_throated_hummingbird?.visits; i++) { t += 30 * MIN; E.advance(s, t); E.actions.refillSeed(s, { autoBuy: true }, t); }
    assert.ok(s.journal.ruby_throated_hummingbird.visits >= 1, 'the hummingbird came for the flowers');
    assert.equal(s.journal.american_goldfinch, undefined); assert.equal(s.journal.black_capped_chickadee, undefined);
    // a porch with nothing any enabled bird wants attracts nobody, and re-enabling fixes it
    E.actions.removeItem(s, { itemId: 'flower_box' }, t); E.actions.removeItem(s, { itemId: 'pinwheel' }, t);
    for (const id of ['blue_jay', 'northern_cardinal', 'mourning_dove', 'downy_woodpecker', 'white_breasted_nuthatch', 'red_bellied_woodpecker', 'rose_breasted_grosbeak']) E.actions.setBirdVisible(s, { speciesId: id, enabled: false }, t);
    t += HOUR; E.advance(s, t);    // let whoever is on the porch leave
    const visits = s.stats.visits;
    assert.equal(s.nextArrivalAt, null, 'nothing is scheduled: there is no fake "retry" arrival');
    t += 12 * HOUR; E.advance(s, t);
    assert.equal(s.stats.visits, visits);
    assert.equal(E.trafficRate(s), 0);
    E.actions.setBirdVisible(s, { speciesId: 'american_goldfinch', enabled: true }, t);
    E.actions.refillSeed(s, { autoBuy: true }, t);
    assert.ok(s.nextArrivalAt > t);
    t += 3 * HOUR; E.advance(s, t);
    assert.ok(s.journal.american_goldfinch?.seenHome);
  } finally { E.TUNING.localDraw = localDraw; E.TUNING.season.straggler = straggler; }
});

test('porch seats: never more birds than perches + placed items, one species at a time, one bird per item', () => {
  const s = rich(8, 'outback_station');
  for (const id of ['mini_swing', 'rope_perch', 'wind_chime']) { E.actions.buyItem(s, { itemId: id }, T0); E.actions.placeItem(s, { itemId: id }, T0); }
  let t = T0, max = 0, onItems = 0;
  for (let i = 0; i < 3000; i++) {
    t += 15000; E.advance(s, t);
    if (i % 200 === 0) E.actions.refillSeed(s, {}, t);
    const feeder = s.visitors.filter(v => v.spot === 'feeder');
    assert.ok(feeder.length <= 2);
    assert.equal(new Set(feeder.map(v => v.perch)).size, feeder.length);
    const items = s.visitors.filter(v => v.spot !== 'feeder');
    assert.equal(new Set(items.map(v => v.spot)).size, items.length);
    for (const v of items) assert.equal(s.porch.spots[v.spot], v.itemId);
    assert.equal(new Set(s.visitors.map(v => v.speciesId)).size, s.visitors.length);
    max = Math.max(max, s.visitors.length); onItems += items.length;
    const seats = E.availableSpots(s);
    assert.equal(seats.freeSeats, 5 - s.visitors.length);
  }
  assert.ok(max >= 3 && max <= 5, `peak ${max}`);
  assert.ok(onItems > 0, 'birds use the furniture');
});

test('dismissAway and renameChannel edge cases', () => {
  const s = start(1);
  assert.equal(E.actions.renameChannel(s, { name: 'x' }, T0).error, 'not_started');
  assert.equal(E.actions.startChannel(s, {}, T0).error, 'no_visitors_yet');
  E.advance(s, T0 + 2 * MIN);
  assert.equal(E.actions.startChannel(s, { name: '  <b>Robin TV</b>  ' }, s.lastTick).name, 'bRobin TV/b');
  assert.equal(E.actions.renameChannel(s, { name: '   ' }, s.lastTick).error, 'bad_name');
  assert.equal(E.actions.renameChannel(s, { name: 'A'.repeat(80) }, s.lastTick).name.length, 28);
});

test('no dead ends: broke, empty feeder, everything hidden but one - free seed still brings birds and coins', () => {
  for (const r of REGIONS) {
    const s = start(3, r.id);
    s.coins = 0; s.trinkets = 0; s.feathers = 0;
    E.advance(s, T0 + 3 * DAY);
    E.actions.collectGifts(s, {}, s.lastTick); s.coins = 0;
    assert.equal(s.porch.feeder.amount, 0);
    assert.equal(E.actions.refillSeed(s, {}, s.lastTick).ok, true);
    E.advance(s, s.lastTick + 4 * HOUR);
    assert.equal(E.actions.collectGifts(s, {}, s.lastTick).ok, true);
    assert.ok(s.coins > 0, r.id);
  }
});

test('moveHome: new locals join, seen old locals stay, unseen ones go back to being trip finds', () => {
  const s = start(3, 'english_hedgerow');
  const t = until(s, x => Object.values(x.journal).some(e => e.seenHome));
  const old = BIRDS.filter(b => b.region === 'english_hedgerow').map(b => b.id);
  const seen = old.filter(id => s.journal[id]?.seenHome), unseen = old.filter(id => !s.journal[id]?.seenHome);
  assert.ok(seen.length && unseen.length);
  const east = BIRDS.filter(b => b.region === 'eastern_backyard').map(b => b.id);
  s.homeList.push(east[0]);                       // one brought home on a trip earlier
  s.hidden[unseen[0]] = true;
  const plan = E.movePlan(s, 'eastern_backyard');
  assert.deepEqual(plan.gain, east.slice(1));
  assert.deepEqual(plan.keep, seen); assert.deepEqual(plan.drop, unseen);
  assert.equal(plan.price.coins, E.TUNING.move.coinBase + E.TUNING.move.perNewBird * (east.length - 1));
  // refusals
  assert.equal(E.actions.moveHome(s, { regionId: 'atlantis' }, t).error, 'unknown_region');
  assert.equal(E.actions.moveHome(s, { regionId: 'english_hedgerow' }, t).error, 'home_region');
  s.coins = 0;
  assert.equal(E.actions.moveHome(s, { regionId: 'eastern_backyard' }, t).error, 'cannot_afford');
  s.coins = 5000;
  const visitors = s.visitors.length, gifts = s.gifts.length;
  const r = E.actions.moveHome(s, { regionId: 'eastern_backyard' }, t);
  assert.equal(r.ok, true);
  assert.equal(s.homeRegion, 'eastern_backyard');
  assert.equal(s.coins, 5000 - plan.price.coins);
  for (const id of east) assert.ok(s.homeList.includes(id), id);
  for (const id of seen) assert.ok(s.homeList.includes(id), id);
  for (const id of unseen) assert.ok(!s.homeList.includes(id), id);
  assert.ok(!s.hidden[unseen[0]]);
  assert.equal(s.visitors.length, 0);
  assert.equal(s.gifts.length, Math.min(E.TUNING.giftPileCap, gifts + visitors));   // the porch birds saw you off with gifts
  assert.equal(s.stats.moves, 1);
  assert.ok(r.events.some(e => e.type === 'homeMoved' && e.from === 'english_hedgerow'));
  assert.equal(E.openInvites(s).length, 0);        // kept old locals were seen, so none of them is an invitation
  // the old home is now a destination, the new one is not
  const dests = E.tripOptions(s).map(o => o.regionId);
  assert.ok(dests.includes('english_hedgerow')); assert.ok(!dests.includes('eastern_backyard'));
  assert.ok(E.moveOptions(s).some(o => o.regionId === 'english_hedgerow'));
  // a save after the move loads the same
  const back = E.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(back.homeRegion, 'eastern_backyard'); assert.deepEqual(back.homeList, s.homeList);
  // birds keep coming at the new porch
  const t2 = until(s, x => x.visitors.length > 0, 3 * HOUR);
  assert.ok(t2 > t);
});

test('moveHome: grants for birds that leave the list go, the others stay', () => {
  const s = rich(3, 'english_hedgerow');
  const t = until(s, x => Object.values(x.journal).some(e => e.seenHome));
  const { keep, drop } = E.movePlan(s, 'desert_canyon');
  assert.ok(keep.length && drop.length);
  const grant = (id, type, params, goal, more) => ({ id, type, params, goal, reward: { coins: 50 }, offeredAt: t, expiresAt: t + DAY, progress: 0, species: [], done: false, ...more });
  const hedgerow = { group: { kind: 'region', value: 'english_hedgerow' } }, canyon = { group: { kind: 'region', value: 'desert_canyon' } };
  const grants = [
    grant('gone', 'log_visits', { speciesId: drop[0] }, 4), grant('kept', 'log_visits', { speciesId: keep[0] }, 4),
    grant('too_few', 'photo_group', hedgerow, keep.length + 1), grant('enough', 'photo_group', hedgerow, keep.length), grant('new_home', 'photo_group', canyon, 2),
    grant('portrait', 'quality_photo', { minQuality: 3, minRarity: 3 }, 1), grant('footage', 'footage', { hours: 2 }, 2 * HOUR),
  ];
  const begun = [grant('begun', 'photo_group', hedgerow, keep.length + 1, { progress: 1, species: [keep[0]] }), grant('done', 'photo_group', hedgerow, 1, { progress: 1, species: [keep[0]], done: true })];
  s.grants.offers = structuredClone(grants); s.grants.active = structuredClone([...grants, ...begun]);
  assert.equal(E.actions.moveHome(s, { regionId: 'desert_canyon' }, t).ok, true);
  const stay = ['kept', 'enough', 'new_home', 'portrait', 'footage'];
  assert.deepEqual(s.grants.offers.map(g => g.id), stay);
  assert.deepEqual(s.grants.active.map(g => g.id), [...stay, 'begun', 'done'], 'nothing the player has begun is taken away');
});

test('moveHome: no move while you are away on a trip (v14); an older trip still blocks only its own region', () => {
  const s = rich(4);
  assert.equal(E.actions.startTrip(s, { regionId: 'pacific_coast', lengthId: '3h' }, T0).ok, true);
  assert.equal(E.actions.moveHome(s, { regionId: 'pacific_coast' }, T0 + 1000).error, 'away');
  assert.equal(E.actions.moveHome(s, { regionId: 'desert_canyon' }, T0 + 1000).error, 'away');
  assert.ok(E.moveOptions(s).every(o => o.reason === 'away'));
  assert.equal(E.actions.goHome(s, {}, T0 + 2000).ok, true);
  assert.equal(E.actions.moveHome(s, { regionId: 'desert_canyon' }, T0 + 3000).ok, true);
  // a trip planned before v14 (no stay): home keeps running, so a move elsewhere is fine
  const o = rich(6);
  o.trip = { regionId: 'pacific_coast', startedAt: T0, endsAt: T0 + 5 * HOUR, cost: 100, ready: false, guide: false, plan: [], sightings: [] };
  assert.equal(E.actions.moveHome(o, { regionId: 'pacific_coast' }, T0 + 1000).error, 'trip_there');
  assert.equal(E.actions.moveHome(o, { regionId: 'desert_canyon' }, T0 + 1000).ok, true);
  assert.ok(o.trip && o.trip.regionId === 'pacific_coast');   // the old trip carries on
});

test('moveHome: seasons follow the new home\'s calendar, with no false "season turned" note', () => {
  const s = rich(5, 'english_hedgerow');
  assert.equal(E.seasonOf(s.homeRegion, T0), 'winter');
  assert.equal(E.actions.moveHome(s, { regionId: 'outback_station' }, T0 + MIN).ok, true);
  assert.equal(E.seasonOf(s.homeRegion, T0 + MIN), 'summer');
  const r = E.actions.collectGifts(s, {}, T0 + 2 * HOUR);
  assert.ok(!r.events.some(e => e.type === 'seasonTurned'));
});
