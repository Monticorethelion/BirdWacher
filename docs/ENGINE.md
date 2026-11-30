# Porchlight Birds — engine reference

`js/engine.js` holds every rule of the game. It is pure and deterministic: no DOM, no `Date.now()`,
no `Math.random()`. It runs unchanged in the browser and in Node. `js/data/items.js` holds the item
catalogue. This file is the contract screens code against. Everything here is covered by `npm test`.

```js
import * as E from './engine.js';                  // from a screen: '../engine.js'
import { ITEMS, ITEM_BY_ID, ITEMS_BY_CATEGORY } from './data/items.js';

E.createInitialState(now, seed?) -> state          // homeRegion null until chooseHome
E.advance(state, now)            -> events[]       // simulate lastTick..now (offline gaps too), mutates state
E.actions.name(state, payload, now) -> { ok: true, events, ...result } | { ok: false, error, ... }
E.migrate(saved)                 -> state          // never throws, repairs anything (a corrupt currency becomes 0;
                                                   // only a save that never chose a home gets the starting purse)
E.TUNING                                           // every number in one object
```

Screens never call `advance` or `actions` directly. They call `store.dispatch(name, payload)` (which
returns the action result) and read `store.get()`. Helpers (selectors) are called directly with the
state: `E.feederInfo(store.get(), ctx.now())`.

## How time works

- All timestamps are epoch milliseconds from `clock.now()`.
- The simulation is event-driven. Every random draw happens at a scheduled moment stored on the
  state (`nextArrivalAt`, each visitor's `leaveAt`, the trip plan, `grants.nextOfferAt`). So one
  `advance` over 3 days gives **exactly** the same state as thousands of 1 s ticks (tested).
- A long gap is cheap: nothing happens once the feeder is empty, so offline progress is capped by
  the seed running out (plus the channel cap). The gift pile is sized so one unattended fill of any
  feeder always fits.
- Arrivals are memoryless. Whenever the porch changes (seed, feeder, items, show/hide, a new bird, a
  reserve level) the next arrival is redrawn from the new rates. `nextArrivalAt` is `null` whenever
  nobody at all could come; there is no fixed "retry" arrival.
- `advance` with `now <= state.lastTick` does nothing (a clock set backwards freezes the game until
  time catches up; it never corrupts it).
- Every action first catches the clock up to `now`, so `result.events` may start with ordinary
  simulation events (a bird arriving) before the action's own events.
- Random numbers come from `state.rng` (mulberry32). Same seed + same calls at the same times = same game.

### "Away" steps

When one `advance` covers `TUNING.awayMs` (10 min) or more, the step counts as *away*:

- the events of that step are folded into `state.away` (the "while you were away" recap), merging
  with an unread recap if there is one;
- `advance` returns only `tripReady` (if it happened) and one `awayRecap` event, **not** the
  hundreds of individual events, so the UI does not toast a flood;
- if nothing at all happened, `state.away` stays `null` and no `awayRecap` is returned.

Show the recap when `state.away` is non-null, then dispatch `dismissAway`.

## State shape

Treat the state as read-only outside the engine. It is plain JSON (safe to `JSON.stringify`).

```js
{
  version: 4,                     // migrate() upgrades any older save; the storage key never changes (see "Saves")
  createdAt, lastTick,            // ms
  rng,                            // uint32 PRNG state
  nextId,                         // counter behind every generated id
  homeRegion: null | regionId,
  openingUntil,                   // ms; the "settling in" opening runs until then (chooseHome + 30 min), 0 before a home
  coins, trinkets, feathers,      // integers, never negative

  owned: { [itemId]: 1 },         // feeders, furniture, toys, camera gear the player owns (not seed)
  pantry: { [seedId]: units },    // bought seed waiting to be loaded, whole units; mixed_seed is never here (it is free and endless)

  porch: {
    feeder: {
      itemId,                     // the placed feeder (always one)
      seedId: null | seedId,      // what is loaded (stays set when it runs empty)
      amount,                     // units in the feeder at lastTick (float). Display this.
      base, baseAt,               // internal anchor for the spoil maths - do not use
      flurryUntil,                // ms; fresh-seed flurry is on while now < flurryUntil
    },
    spots: [itemId | null, ...],  // porch spots, length 3..6; index = spot number
  },

  homeList: [speciesId, ...],     // birds allowed to visit home: the 8 home birds, then trip birds in the order they came
  hidden: { [speciesId]: true },  // show/hide list: present = switched off

  visitors: [{
    id,                           // 'v12'
    speciesId,
    spot,                         // 'feeder' or a porch spot index
    perch,                        // 0..perches-1 when spot === 'feeder' (else 0)
    itemId,                       // the item it sits on (feeder id or furniture/toy id)
    seedId,                       // what was loaded when it came
    arrivedAt, leaveAt,           // ms (leaveAt moves earlier if the bird is spooked)
    stay,                         // ms it planned to stay when it came; a bird hurried off leaves a smaller gift
    why,                          // what drew it in: 'food' (eats the loaded seed) | 'scatter' (mixed-seed eater picking up spill) | 'decor' (came for a liked item) | 'local' (a home bird just passing by, see "Locals")
    liked,                        // true when it sits on an item it likes
    photos,                       // shots taken of this visit (max 3)
    poseSeed,                     // use E.visitorPose(visitor, now)
  }],
  cooldowns: { [speciesId]: ms }, // revisit pause: that species cannot land again before this time (stale entries are harmless)
  waiting: [{ speciesId, why, since, until }],  // up to 3 birds on the railing waiting for a free seat (see "Seats"); use E.waitingBirds
  nextArrivalAt: null | ms,       // next arrival attempt; null while the feeder is empty or nobody could come

  gifts: [{ id, speciesId, at, coins, trinkets, feathers, keepsake: null | keepsakeId, itemId }],  // the pile, max 360

  journal: { [speciesId]: {       // only species the player has met; use E.birdStatus for a safe view
    seenHome, seenAway,           // booleans
    visits,                       // home visits
    firstSeenAt, firstSeenAwayAt, lastSeenAt,   // ms or null
    keepsakeAt,                   // ms when the keepsake was left, or null
    keepsakeVisits,               // home visits at that moment (absent on saves older than v4)
    photos: [photo, ...],         // best 4, best first
    photoCount, bestQuality,
  } },
  // photo = { id, speciesId, at, pose, spot, itemId, quality (1..5), timeOfDay, auto (true = trail cam) }

  channel: {
    started, name, startedAt,
    subscribers,                  // float; show Math.floor
    unclaimed,                    // coins waiting at lastTick (float); use E.channelInfo for display
    bank, bankAt,                 // internal anchor - do not use
    milestone,                    // how many TUNING.milestones have been paid
    footageMs,                    // total time with the channel live and a bird in frame
    earned,                       // coins ever claimed
  },

  grants: {
    offers: [grant, ...],         // up to 3, each with offeredAt, expiresAt
    active: [grant, ...],         // up to 2, each with acceptedAt, expiresAt (4 days after accepting), progress, species[], done
    nextOfferAt, completed,
  },
  // grant = { id, type, params, goal, reward: {coins?, trinkets?, feathers?}, ... }  see "Grants"

  trip: null | {
    regionId, startedAt, endsAt, cost,
    guide,                        // true when a local guide was hired (shorter trip, rarer birds likelier)
    ready,                        // true once advance() has passed endsAt
    plan: [{ speciesId, at }],    // sightings still to come - do not show (spoilers)
    sightings: [speciesId, ...],  // seen so far on this trip
  },
  tripLog: [{ regionId, startedAt, finishedAt, speciesId: brought home | null, sightings, guide }],

  reserves: { [regionId]: level },  // habitat sponsorship levels 1..10 (absent = 0)
  upgrades: { [itemId]: tier },     // furniture/toy upgrade tiers 1..3 (absent = 0); see "Decor upgrades"

  away: null | {                  // the "while you were away" recap
    from, to,
    visitCount, visits: { [speciesId]: n },
    newSpecies: [speciesId],      // first-ever home visits
    coins, trinkets, feathers,    // left in the gift pile during the absence (not yet collected)
    keepsakes: [speciesId],
    autoPhotos: [{ speciesId, quality }],
    giftsLost,                    // birds that left nothing because the pile was full
    seedEmpty,                    // the feeder ran out
    sightings: [speciesId],       // trip sightings
    tripReady,
    milestones: [subscriberCount],
    grantsCompleted: [grantId],
    subscribersGained,
  },

  stats: { visits, missed, reserves, giftsLost, photos, trips, coinsEarned, trinketsEarned, feathersEarned },
}
```

## Rules in short

**Home.** `chooseHome` sets the region; its 8 birds become the home list. Starter kit: `tray_feeder`
placed and full of `mixed_seed` (120 units), `phone_cam`, 40 coins, 6 trinkets, 3 empty porch spots,
2 grant offers, and 30 minutes of "settling in" (see Stay). The same seed plays a different opening on each home region.

**Feeder and seed.** One feeder is always placed. Each feeder `accepts` certain seeds, holds
`capacity` units and seats `perches` birds. Seed drops by 2 units an hour (wind, damp, squirrels)
and by 1 / 2 / 3 units per small / medium / large visitor (every visitor, whatever drew it in).
A starter tray lasts about 11 hours of normal traffic. `mixed_seed` is free and endless, so
nobody is ever stuck. Other seed is bought in 100-unit bags into the pantry and loaded with
`refillSeed`; changing seed or feeder puts the leftovers back in the pantry.

**Who visits.** Only birds on `homeList` that are not hidden, and only while the feeder holds seed.
Every such species has **its own arrival rate**, in arrivals per hour:

```
rate = visitsPerHour[rarity] x drawIn x (1 + 0.05 x reserve level of its region) x feeder.draw
visitsPerHour = 3.6 / 1.5 / 0.45 / 0.16 / 0.065   for rarity 1..5
drawIn = 1 + 0.8 x (liked items placed)             it eats the loaded seed              why 'food'
       = 0.5 x (1 + 0.8 x liked items placed)       it eats mixed seed, other food is loaded   why 'scatter'
       = 0.25 x (liked items placed)                its food is not out, a liked item is       why 'decor'
       = 0.15                                       a home-region bird whose food is not out   why 'local'
       = 0                                          otherwise (visitChances reason 'wrong_food')
```

- *Locals*: a bird of the home region always passes by now and then (`localDraw` 0.15 of its rate),
  even when nothing on the porch is for it. A new player therefore meets the whole home region on
  free seed alone; the right food or decor is still what makes a bird a regular.
- *New porch* (`porchFame`): rarity 3-5 birds have to discover a new porch. Their rate starts at
  10% and climbs linearly to 100% over the first 4 days after `chooseHome` (`newPorchShare`,
  `newPorchDays`). Regulars are unaffected. Saves without `openingUntil` count as established.

- *Scatter*: mixed seed is always spilled about the porch, so mixed-seed eaters keep trickling in at
  half rate when the feeder holds special food. Paid seed never empties the porch.
- *Decor*: furniture and toys pull in the birds that like them even without their food (at a quarter
  rate per item), and nearly double a bird's rate when its food is out too. An upgraded item counts as
  `1 + 0.25 x tier` liked items (an Heirloom favourite counts 1.75). Decor is the key to a
  specific bird: a rarity-5 bird with its food and two favourite things out comes 2.6x as often.
- *Regulars* (rarity 1-2) share a ceiling: their summed rate `R` is squeezed to
  `R / cbrt(1 + (R / 12)^3)` (so never more than 12 an hour x `feeder.draw`), each keeping its share.
  Only regulars speed up (x4) during a fresh-seed flurry. Rare birds (rarity 3-5) always run at
  exactly their own rate.
- *Revisit pause*: after leaving, a species cannot land again for 1.5 min / 3 min / 15 min / 45 min /
  2 h (rarity 1..5).
- The next arrival attempt comes after an exponential gap drawn from the **sum of all those rates,
  including species that are on the porch or pausing**. A species is then drawn in proportion to its
  rate; if it is already here, pausing, or there is no seat, nobody comes this time and a fresh gap is
  drawn. So a species never arrives faster than its own rate, however few others are eligible.
  **Hiding birds never speeds up a rare bird**; hiding regulars only lets the remaining regulars
  crowd each other less (each still capped at its own rate), and always lowers total traffic and
  income. The show/hide list is for curating who you see, not for farming.
- Trip birds follow the same rules at home.

`visitChances` gives every species' `rate` and the honest `perHour` (visits you would count with a
stopwatch: `1 / (1/rate + average stay + revisit pause)`); `ratePreview` answers "what if I loaded
this instead"; `trafficRate` is the summed rate of everybody who could land this very minute.
Measured on the starter porch (free seed, no decor): about 4.8 visits an hour and a bird present
75% of the time, on every home.

**Seats.** A visitor sits on a feeder perch or on a placed furniture/toy item. Most items seat one
bird; the porch swing, bird bath, trellis, welcome mat and dust bath (`item.seats: 2`) seat two, so a
grown porch shows more birds at once. A bird on an item has `perch` 0 or 1 (its seat on that item).
Empty porch spots seat nobody. A bird prefers a free item it likes (70%; always when it came for the
decor), then the feeder, then any free item. No free seat: it waits on the railing (`state.waiting`,
at most 3 birds, for up to 20 minutes) and takes the next seat that frees up, before any new arrival.
A bird that gives up waiting, or finds the railing full, counts in `stats.missed`. A waiting species
is not drawn again while it waits (so traffic numbers stay honest). The porch draws waiting birds on
the railing; that is the only "yard" bird the porch should show.

**Stay.** 12-28 minutes, shorter for shy birds (`x (1 - 0.65 * shy)`), longer on comfy furniture
(`item.comfort`, +0.08 per upgrade tier) and on a liked item (x1.25). The very first bird arrives
30-42 s after `chooseHome`. The opening is scripted to feel alive, and only ever lands regulars
(rarity 1-2), so it cannot be used to summon a rare bird:

- *warm-up*: the first 6 visits come 30-75 s apart with short stays that grow
  (70-130 s x (1 + 0.45 x visits so far));
- *settling in*: after that, until `state.openingUntil` (30 min after `chooseHome`), a free regular
  (not on the porch, past its revisit pause) drops by every 45-110 s and stays 2.5-5.5 min; stays
  stretch towards the end so birds are still there at the hand-off (`min(normal stay,
  max(2.5-5.5 min, openingUntil + 10 min - now))`). Measured on 12 seeds: the porch is never empty
  for more than about a minute between minute 2 and 30, and at most about 7 min in minutes 30-60
  (was up to 15 min).

Then normal rules apply.

**Gifts.** On leaving, a bird drops a gift in the pile: coins always (`1-3 x rarityCoin`, x
`seed.giftMult` when it came for the food, x1.2 from a liked item), trinkets often (15% base, +10% on
a liked item, + the toy's `play`, +0.04 per toy upgrade tier), a golden feather rarely (0.4% / 1% /
3% / 8% / 20% by rarity), and very occasionally its keepsake (see "Keepsakes").

*Cut short*: a bird that leaves before its planned `stay` is up (spooked by a photo, flushed by a
feeder swap, or its item moved or removed) scales its coins and its trinket, feather and keepsake
chances by the share of the stay it got (at least 20%). Cut-short coins are rounded stochastically
(floor + chance of the fraction), so a hurried bird can leave 0 coins and spam never earns a minimum. Hurrying birds along therefore never pays:
measured over 6 h on 6 seeds, gift coins were honest 1,320, photo-spam 1,052, decor shuffling 853,
feeder swapping 931 (tested: none may beat honest play by more than 5%).

The pile holds 360 gifts, which
is at least `capacity / smallest bite` for every feeder: **one unattended fill can never overflow it**
(tested). Only a player who keeps refilling without collecting can fill it; then birds still visit
but leave nothing (and no keepsake is spent). The journal marks the keepsake (`keepsakeAt`) when it
is left; the gift carries its id for display.

**Keepsakes (a long-tail find).** Each species has exactly one keepsake. It is a rare, surprising
memento, not a receipt for a few visits: when a bird leaves, there is a small chance it leaves its
keepsake,

```
chance = keepsakeBase[rarity] x food x seat x pity x (share of its stay, see "Cut short")
keepsakeBase = 0.45% / 0.8% / 1.3% / 2.5% / 4.2%   (rarity 1..5; commoner birds visit far more often)
food = 1 when it came for the loaded food, 0.6 when it only came for the spill or the decor,
       x1.6 more when the loaded food is its favourite (bird.diet[0])
seat = 1.6 + 0.3 x upgrade tier when it sat on an item it likes, else 1
pity = 1 + 0.3 x (days since its first home visit - 10), from day 10 on
```

never before its 2nd visit and never in the first 4 hours after its first home visit. The pity is
measured in **days**, not visits, so a species nobody is feeding still gets there in the end, and a
casual player keeps finding new keepsakes weeks after the roster is listed. Measured (casual bot,
12 runs, 50 days): days from a species' first home visit to its keepsake, median 8 / 12 / 7.5 / 10.5 /
11 by rarity (10% of them inside 1-2 days, 10% after 15-20 days); keepsakes trail the home list by
5-14 through days 5-35; about 15-20 new keepsakes turn up in days 21-42; the set completes around
day 45-55. A rarity-5 bird chased honestly (its food kept out day and night): median 6-13 days;
with two of its favourite things placed and upgraded to Heirloom, about 1.5-2.5 days.
`keepsakeOdds` tells the player how warm a bird is and what would help (see Helpers).

**Photos.** `takePhoto` on a present visitor, up to 3 shots per visit. Stars =
`round(body + lens + steady + poseBonus + luck(0..1.6) - shy * 1.6 (x0.4 with a zoom lens))`, clamped 1-5.
`body` is the best camera owned (phone 1.6, point-and-shoot 2.4), `lens` 0.9 with the zoom lens,
`steady` 0.6 with the tripod. Pose bonus: sing 0.6, fluff 0.5, sleep 0.4, peck 0.2, perch 0.1, fly -0.3.
A phone alone can never score 5. A shot may spook a shy bird (`shy * 35%`, x0.4 with the zoom lens):
it leaves 1.5 s later, still leaving its gift. The first photo of a species pays a discovery bonus
(`12 x rarityCoin` coins, +1 feather for rarity 4-5). The journal keeps the best 4 photos per species.
With a `trail_cam`, any visitor the player did not photograph has a 40% chance of an automatic photo
as it leaves (1-3 stars, `auto: true`); this is what fills the journal while away.

**Channel.** `startChannel` is possible after the first visit. Each arrival adds
`hype[rarity] (0.6, 1.2, 2.5, 6, 14) x gear` subscribers, each player photo adds `0.5 x stars x rarity x gear`.
Gear multiplier = 1 + trail cam 0.1 + streaming kit 0.5 + parabolic mic 0.4. The channel pays
`0.3 x sqrt(subscribers)` coins an hour, banked up to 12 hours' worth (minimum cap 10), collected with
`claimChannel`. It is a real second income: about a third of a casual player's coins (measured: gifts
264k, channel 189k, grants 90k over 50 days). Subscriber milestones pay their bonus automatically (event `milestone`).

**Grants.** Up to 3 offers; a new one appears every 4 h while a slot is free, unaccepted offers expire
after 24 h. Up to 2 accepted at a time. An accepted grant has 4 days (`expiresAt`): if it is not
finished by then it is dropped at the next 4 h tick (`grantExpired` with `active: true`) and the slot
is free again. A finished grant waits for its claim for ever. Progress counts from acceptance.

**Travel.** One trip at a time; home keeps running. A trip sights 4 different birds of the region
at moments spread over the trip (`tripSighting` events, journal `seenAway`). At least one sighted bird
is always one that is not yet on the home list (`finishTrip` re-checks this, so even an old save's
plan cannot come back empty-handed). `finishTrip({speciesId?})` (once `now >= endsAt`) brings exactly
one new bird home:

- with `speciesId`: **the player's choice** among the sighted birds not yet on the home list; any other
  id (already home, not sighted, unknown, `__proto__`) fails with `not_sighted` plus `choices` and
  changes nothing;
- without it: a weighted random pick among those birds (weights 10 / 7 / 4 / 2.5 / 1.5 by rarity).

Either way it is appended to `homeList`: never a repeat, always a new bird while the region has any
left, so 8 trips complete a region and 40 trips complete the roster.

**Standing invitations (the porch brings trip birds home).** A trip bird on the home list that has not
visited the porch yet is *invited* (`openInvites(state)`; hidden birds are left out). It only comes the
usual ways (its food out, the spill if it eats mixed seed, or a liked item placed; trip birds never pass
by as locals), but while invited it comes `TUNING.invite.eager` (x3) as often, so setting the porch up for
it pays off within hours (a rarity-5 bird with its food out: about 4-5 h; with only a liked item: much
longer). While `TUNING.invite.max` (2) invitations are open, `startTrip` fails with `invites_waiting`
(+`waiting`: the ids) and every `tripOptions` row has `reason: 'invites_waiting'`. Picking the rarest bird
on the reveal is therefore a real trade: it holds a slot until it finally finds the porch.
`inviteInfo(state)` gives one row per invitation: `{speciesId, since, lured, why, perHour, everyMs, needs}`
(`needs` = `birdNeeds`). The result and the
`tripFinished` event carry `chosen: true|false`. A fully collected region gives a souvenir instead
that **pays the fare back** (coins rounded down to 5, so never more than the fare, never 5 or more
short) plus 20 trinkets and 1 feather.

**Fares.** `tripCost = round5((100 + 35 x distance rank) x rich) + 40 x (birds of THAT region already on
the home list)` (`tripBaseFare` is the first part). Distance decides a fare; a region only gets a little
dearer as you collect it (at most +280), so there is no global treadmill and no single cheap region to
farm. First fares are 135-415 (`tripOptions` rows carry `fareStep`). All 40 trips cost about 16,000 coins;
the coins that used to go on fares go into porch growth (spots, feeders, reserves).

**Trip guides (trinkets).** `startTrip({regionId, guide: true})` also pays a local guide in trinkets
(`15 + 10 x distance rank`, rounded to 5: 25 / 35 / 45 / 55 / 65). The trip takes 60% as long (rounded
to 15 min) and rarity 3-5 birds are twice as likely to be among the sightings (and, for a random pick,
weigh double). Optional; a
guide never changes the "always a new bird" guarantee. About 1,800 trinkets over 40 trips.

**Decor upgrades (trinkets).** `upgradeItem({itemId})` raises an owned furniture/toy item one tier
(max 3: *Spruced up*, *Hand-painted*, *Heirloom*) for `price.trinkets x 0.75 / 1.5 / 2.5` (min 10,
rounded to 5; e.g. bird bath 85, 165, 275). Each tier: the item counts `+0.25` liked items for the
birds that like it (more visits), furniture `comfort +0.08` (longer stays), toys `play +0.04` (more
trinkets), and a bird sitting on it that likes it is `+0.3` likelier to leave its keepsake. Upgrading
everything costs about 4,800 trinkets: the trinket sink that runs alongside the keepsake hunt.
Measured (casual bot): trinkets in hand stay under about 200 for the whole game instead of piling up
past 1,900.

**Reserves (the long game).** `sponsorReserve({regionId})` raises a region's habitat sponsorship one
level (max 10) for coins, trinkets and feathers that climb steeply: 780, 1210, 1875, 2905, 4500, 6980,
10815, 16765, 25985, 40280 coins, plus `15 x level` trinkets and `2 x level` feathers. Each level makes
that region's birds visit home 5% more often (their own rate, before the regulars' ceiling). Any
region with at least one bird on the home list can be sponsored, home included. All six regions to
level 10 cost about 673,000 coins, 4,950 trinkets and 660 feathers: this is where a finished
collection's income goes.

## Actions

All through `store.dispatch(name, payload)`. Success: `{ ok: true, events: [...], ...result }`.
Failure: `{ ok: false, error: 'code', ... }` and the state is unchanged (apart from the clock catching up).

| Action | Payload | Result fields | Error codes |
| --- | --- | --- | --- |
| `chooseHome` | `{regionId}` | — | `already_home`, `unknown_region` |
| `buyItem` | `{itemId, qty?}` (`qty` 1-20, seed bags only) | `price` | `unknown_item`, `free_item` (mixed seed), `bad_quantity`, `already_owned`, `cannot_afford` (+`price`) |
| `placeItem` | `{itemId, spot?}`; feeders go to `'feeder'`; furniture/toys to a spot index, default first empty spot | `spot`, `replaced` (item that was there, or null) | `unknown_item`, `not_owned`, `not_placeable` (camera, seed), `wrong_spot` (feeder on a porch spot), `already_placed`, `no_free_spot`, `bad_spot` |
| `removeItem` | `{spot}` or `{itemId}` | `itemId`, `spot` | `feeder_required` (the feeder can only be swapped), `bad_spot`, `not_placed`, `empty_spot` |
| `unlockSpot` | — | `spots` (new count), `price` | `max_spots`, `cannot_afford` (+`price`) |
| `upgradeItem` | `{itemId}` (owned furniture or toy) | `itemId`, `tier` (new, 1-3), `tierName`, `price` | `unknown_item`, `not_upgradable` (feeder, seed, camera), `not_owned`, `max_tier`, `cannot_afford` (+`price`) |
| `refillSeed` | `{seedId?, autoBuy?}`; `seedId` defaults to the loaded seed, else the feeder's first accepted seed | `seedId`, `added`, `amount`, `bought` (bags), `price` (`{coins}` spent), `flurry` | `unknown_seed`, `wrong_feeder` (+`accepts`), `feeder_full`, `no_seed` (pantry empty, `autoBuy` off), `cannot_afford` (`autoBuy` on, not one bag affordable) |
| `collectGifts` | `{giftId?}` (omit = everything) | `count`, `coins`, `trinkets`, `feathers`, `keepsakes: [{speciesId, keepsakeId}]`, `gifts` | `no_gifts`, `unknown_gift` |
| `takePhoto` | `{visitorId}` | `photo`, `quality`, `first`, `isBest`, `kept` (made the best-4), `spooked`, `shotsLeft` | `bird_gone`, `no_more_shots` |
| `setBirdVisible` | `{speciesId, enabled}` | `speciesId`, `enabled`, `changed` | `unknown_bird`, `not_on_list`, `last_bird` (cannot hide the last enabled bird) |
| `startChannel` | `{name?}` | `name` | `already_started`, `no_home`, `no_visitors_yet` |
| `renameChannel` | `{name}` (trimmed, max 28 chars, `<>` removed) | `name` | `not_started`, `bad_name` |
| `claimChannel` | — | `coins` | `not_started`, `nothing_to_claim` |
| `acceptGrant` | `{grantId}` (an offer) | `grant` | `unknown_grant`, `too_many_grants` |
| `abandonGrant` | `{grantId}` (active) | — | `unknown_grant` |
| `claimGrant` | `{grantId}` (active and done) | `reward` | `unknown_grant`, `not_complete` |
| `startTrip` | `{regionId, guide?}` (`guide: true` hires a guide for trinkets) | `cost` (coins), `price` (`{coins, trinkets?}` paid), `guide`, `endsAt` | `no_home`, `unknown_region`, `home_region`, `trip_in_progress`, `invites_waiting` (+`waiting`), `cannot_afford` (+`price`: the coins, plus the guide's trinkets when asked) |
| `finishTrip` | `{speciesId?}` (the player's pick among the new birds sighted; omit for a random pick) | `regionId`, `speciesId` (the new bird, or null), `chosen` (true when the pick was the player's), `sightings`, `souvenir` (`{coins, trinkets, feathers}` or null) | `no_trip`, `trip_not_finished` (+`endsAt`), `not_sighted` (+`choices`: the ids that may be picked) |
| `sponsorReserve` | `{regionId}` | `regionId`, `level` (new), `price` | `no_home`, `unknown_region`, `max_level`, `no_birds` (no bird of that region on the home list), `cannot_afford` (+`price`) |
| `dismissAway` | — | — | `no_recap` |

Notes:

- `placeItem` with a new feeder swaps feeders: birds on the feeder fly off (leaving gifts); seed the
  new feeder does not accept, or cannot hold, goes back to the pantry (free seed is just dropped).
  If nothing suitable is loaded the feeder is empty until `refillSeed`.
- `placeItem` onto an occupied spot replaces that item (it stays owned). Placing an item that is
  already on another spot moves it. `removeItem` / replacing an item sends its bird off with a gift
  (`birdLeft` with `reason: 'spooked'`).
- `refillSeed` with `autoBuy: true` buys just enough bags to fill the feeder (as many as the player can
  afford) and loads them in one go; this is the one-tap "Refill" button. Paid seed moves in whole units.
  A refill of a feeder below half (or a change of seed) starts a 4-minute flurry (regulars arrive x4
  as often), at most once every 20 minutes after the previous flurry ends. So topping up on opening
  the game brings somebody within a minute or two.
- A hidden bird that is already on the porch stays until it leaves.
- Any action that hurries a bird off (`takePhoto` spooking it, a feeder swap, moving/removing its item)
  makes its gift smaller in proportion to the stay it got (see "Cut short"). Say so gently in the UI
  if you like ("it left in a hurry"); `birdLeft.reason` is `'spooked'` for the porch actions.

## Events

Returned by `advance` and inside action results; delivered to `store.onEvent(fn)`. Every event has
`type` and `at` (ms).

| Type | Extra fields | When |
| --- | --- | --- |
| `homeChosen` | `regionId` | `chooseHome` |
| `birdArrived` | `speciesId`, `visitorId`, `spot`, `itemId`, `first` (first ever home visit), `why` (`'food'` \| `'scatter'` \| `'decor'`) | a bird lands |
| `newSpecies` | `speciesId` | right after `birdArrived` when `first` |
| `birdLeft` | `speciesId`, `visitorId`, `spot`, `reason` (`'left'` or `'spooked'`) | a bird leaves |
| `giftLeft` | `giftId`, `speciesId`, `coins`, `trinkets`, `feathers`, `keepsake` (id or null) | with `birdLeft` |
| `keepsake` | `speciesId`, `keepsakeId` | the species' keepsake was left (just before its `giftLeft`). Rare: worth a big moment in the UI. |
| `giftPileFull` | `speciesId` | a bird left nothing because the pile is full |
| `seedEmpty` | `seedId` | the feeder ran out |
| `autoPhoto` | `speciesId`, `photo`, `first`, `isBest` | trail cam snap |
| `photoTaken` | `speciesId`, `visitorId`, `photo`, `first`, `isBest`, `kept` | `takePhoto` |
| `discovery` | `speciesId`, `reward` | first photo of a species (already paid) |
| `birdSpooked` | `speciesId`, `visitorId` | a photo flushed the bird; it leaves in 1.5 s |
| `milestone` | `subscribers` (the threshold), `reward` | channel milestone (already paid) |
| `channelStarted` | `name` | `startChannel` |
| `channelClaimed` | `coins` | `claimChannel` |
| `grantOffered` | `grantId`, `grant` | a new offer appeared |
| `grantExpired` | `grantId`, `active` (`true` only for an accepted grant) | an unaccepted offer timed out, or an accepted grant ran out of its 4 days |
| `grantAccepted` | `grantId`, `grant` | `acceptGrant` |
| `grantComplete` | `grantId`, `grant` | an accepted grant reached its goal (claim it) |
| `grantAbandoned` | `grantId` | `abandonGrant` |
| `grantClaimed` | `grantId`, `reward` | `claimGrant` |
| `tripStarted` | `regionId`, `cost`, `price`, `guide`, `endsAt` | `startTrip` |
| `tripSighting` | `regionId`, `speciesId`, `isNew` (not on the home list) | during a trip |
| `tripReady` | `regionId` | the trip is over; call `finishTrip` |
| `tripFinished` | `regionId`, `speciesId` (or null), `chosen`, `sightings`, `souvenir` (or null) | `finishTrip` |
| `itemBought` | `itemId`, `qty`, `price` | `buyItem` |
| `itemPlaced` | `itemId`, `spot`, `replaced` | `placeItem` |
| `itemRemoved` | `itemId`, `spot` | `removeItem` |
| `spotUnlocked` | `spots`, `price` | `unlockSpot` |
| `itemUpgraded` | `itemId`, `tier`, `tierName`, `price` | `upgradeItem` |
| `reserveSponsored` | `regionId`, `level`, `price` | `sponsorReserve` |
| `seedRefilled` | `seedId`, `added`, `amount`, `bought`, `price`, `flurry` | `refillSeed` |
| `giftsCollected` | `count`, `coins`, `trinkets`, `feathers`, `keepsakes` | `collectGifts` |
| `birdVisibility` | `speciesId`, `enabled` | `setBirdVisible` changed something |
| `awayRecap` | `recap` (same object as `state.away`) | an away step with news (see "Away steps") |

## Helpers (all exported from `js/engine.js`)

`now` arguments default to `state.lastTick`; pass `ctx.now()` for smooth per-second display.

| Helper | Returns |
| --- | --- |
| `timeOfDay(now)` | `'dawn'` (5-8h) \| `'day'` (8-17h) \| `'dusk'` (17-20h) \| `'night'`, device local time. Feed it to `backdropSVG`. |
| `canAfford(state, price)` | boolean for `{coins?, trinkets?, feathers?}` |
| `isOwned(state, itemId)` | boolean (seed: free or in the pantry) |
| `placedAt(state, itemId)` | `'feeder'`, a spot index, or `null` |
| `seedAmount(state, now?)` | units of seed in the feeder at `now` |
| `feederInfo(state, now?)` | `{itemId, item, seedId, seed, amount, capacity, pct (0..1), empty, perches, perchesUsed, accepts, flurry, emptyAt}` (`emptyAt`: when it runs dry if nobody eats, or null) |
| `refillOptions(state, now?)` | per accepted seed: `{seedId, seed, loaded, need, stock, bagsNeeded, buyCost, canRefill, birds}` (`birds` = enabled listed species that eat it; `stock` is `Infinity` for mixed seed) |
| `availableSpots(state)` | `{feeder: {itemId, perches, used, free, visitorIds}, porch: [{index, itemId, visitorId (first), visitorIds, seats, freeSeats, free}], emptySpots: [index], freeSeats, unlocked, max, nextPrice}` |
| `nextSpotPrice(state)` | price of the next porch spot or `null` |
| `visitorPose(visitor, now)` | `'perch' \| 'peck' \| 'sing' \| 'fluff' \| 'fly' \| 'sleep'`. Stable for 12 s slots; `'fly'` for the first and last 1.5 s. Feeder birds peck/perch/sing/fluff; birds on items perch/sing/fluff/sleep. The pose at the moment of `takePhoto` is the pose in the photo and affects its stars. |
| `photoOdds(state, visitor, now?)` | `{pose, min, max, shotsLeft}`: star range a shot would get right now |
| `shopCatalog(state, category?)` | rows `{item, id, category, price, owned, stock, placed, loaded, affordable, tier, upgradePrice, canBuy, feeders}` (`feeders`: for seed, the feeder ids that accept it; `tier` 0-3 and `upgradePrice` (`{trinkets}` or null) for furniture/toys) |
| `upgradePrice(state, itemId)` | `{trinkets}` for the next tier, or `null` (not furniture/toy, or already tier 3) |
| `upgradeInfo(state, itemId)` | `null` for non-decor, else `{itemId, tier, tierName (null at 0), nextTierName, maxTier, nextPrice, canUpgrade, comfort, play, attract (counts as this many liked items), keepsakeSeat (keepsake multiplier for a bird that likes it)}` |
| `keepsakeOdds(state, speciesId, now?)` | `null` for an unknown id, else `{speciesId, has, keepsakeAt, eligible, eligibleAt, daysKnown, perVisit, perDay, mood, factors: {food, seat, pity} \| null, tips}`. `perVisit`: chance if it came now (best free liked seat assumed); `perDay`: over a day of its usual visits with the porch as it is. `mood`: `'given'`, `'stranger'` (not met yet, or in its first 4 h), `'wary'` (perDay < 4%), `'curious'` (< 12%), `'fond'` (< 30%), `'devoted'`. `tips`, best first: `{kind: 'food', seedId}` (its favourite food is not out), `{kind: 'seat', itemId, owned}` (a liked item not placed), `{kind: 'upgrade', itemId, tier}` (a placed liked item below tier 3). Show the mood as a warm word ("getting fond of you"), not as a percentage. |
| `birdNeeds(state, speciesId, now?)` | `null` for an unknown id, else `{speciesId, foods: [{seedId, favourite, feeders: [feederId], feederOwned, loaded}], likes: [{itemId, owned, placed, tier}], eatsFreeSeed, onHomeList, comesNow, why}`: the plain "what this bird wants" card. `comesNow` = it can arrive with the porch as it is. |
| `attractionPreview(state, itemId)` | who an item brings: `{itemId, listed: [speciesId], hidden: [speciesId], newToJournal: [speciesId], elsewhere, total}`. Seed: birds that eat it. Furniture/toy: birds that like it. Feeder: birds that eat anything it accepts. `listed` = on the home list and enabled; `elsewhere` = count of matching birds not yet brought home. |
| `visitChances(state, now?)` | per home-list bird: `{speciesId, enabled, eats, likedPlaced: [itemId], why, rate, perHour, everyMs, weight, share (0..1), reason, present, coolingUntil}`. `why` is `'food'`, `'scatter'`, `'decor'`, `'local'` or `null`; `rate` is its own arrivals/h (what the simulation draws from); `perHour` the visits/h that really works out to (stay and revisit pause counted) and `everyMs` the same as "one visit every ..."; `weight` = `rate`, `share` = its part of the summed rates; `reason` is `null`, `'hidden'`, `'no_seed'` or `'wrong_food'` (nothing out that it wants); `coolingUntil` is the end of its revisit pause or `null`. Show `everyMs` / `perHour` to players. |
| `trafficRate(state, now?)` | expected arrivals per hour **right now**: the summed rates of every species that could land this minute (not present, not pausing, a seat free; flurry included). 0 with an empty feeder. Its time average equals the measured arrival rate (tested). |
| `ratePreview(state, {feederId?, seedId?, spots?})` | "what if": `{feederId, seedId, rate, perHour, rows: [{speciesId, rate, perHour, why}]}` for a feeder / seed / array of placed item ids (each defaults to what is out now). `perHour` is the honest steady visits/h (within about 20% of a long measurement, tested). Ignores who is present, pauses and flurries. Use it for "who would this bring" on seed, feeder and decor cards. |
| `reserveOptions(state)` | one row per region (home included): `{regionId, region, level, maxLevel, bonus (0.05 x level), nextBonus, price ({coins, trinkets, feathers} or null), listed (birds of that region on the home list), affordable, available, reason}`; `reason` is `null`, `'max_level'`, `'no_birds'` or `'cannot_afford'` |
| `reservePrice(state, regionId)` | price of that region's next sponsorship level, or `null` at level 10 |
| `birdStatus(state, speciesId)` | `{speciesId, bird, onHomeList, enabled, known, seenHome, seenAway, visits, firstSeenAt, firstSeenAwayAt, lastSeenAt, hasKeepsake, keepsakeAt, keepsakeMood (see keepsakeOdds), photos, bestPhoto, bestQuality, photoCount, present}`, safe for any species; `null` for an unknown id. `known` = worth showing in the journal (listed or seen anywhere). |
| `journalCompletion(state)` | `{total: 48, listed, seenHome, seenAway, photographed, keepsakes, fiveStar, byRegion: {[regionId]: same counters}, homeComplete, rosterComplete, complete}` |
| `giftPileTotal(state)` | `{count, coins, trinkets, feathers, keepsakes, cap (240), full}` |
| `tripBirds(state)` | birds on the home list that came from trips |
| `tripBaseFare(state, regionId)` | a region's fare before any of its birds are home |
| `openInvites(state)` | trip birds on the home list (enabled) that have not visited the porch yet, oldest first (see "Standing invitations") |
| `inviteInfo(state, now?)` | per open invitation: `{speciesId, since, lured, why, perHour, everyMs, needs}` |
| `waitingBirds(state, now?)` | `[{speciesId, why, since, until}]`: birds on the railing waiting for a seat |
| `porchFame(state, t?)` | 0.1 .. 1: how far rarity 3-5 birds have discovered this porch (1 after 4 days, and for old saves) |
| `tripOptions(state)` | one row per other region: `{regionId, region, cost, durationMs, owned: [speciesId], missing: [speciesId], seenAway: [speciesId] (missing ones already sighted), total: 8, complete, affordable, available, reason, guidePrice: {trinkets}, guideDurationMs, guideAffordable, fareStep (coins each new bird adds to every fare; 0 once complete), souvenir ({coins, trinkets, feathers} when complete, else null)}`; `reason` is `null`, `'trip_in_progress'` or `'cannot_afford'` |
| `tripCost(state, regionId)`, `tripDuration(state, regionId, guide?)`, `tripDistance(state, regionId)`, `guidePrice(state, regionId)` | coins, ms (shorter with a guide), distance rank 1 (nearest) .. 5, `{trinkets}` for a guide |
| `tripStatus(state, now?)` | `null` or `{regionId, region, startedAt, endsAt, remainingMs, progress (0..1), ready, guide, sightings, newSightings, sightingsToCome}` |
| `channelIncomeRate(state)` | coins per hour (0 before the channel starts) |
| `channelInfo(state, now?)` | `{started, canStart, name, subscribers, ratePerHour, unclaimed, cap, full, gearMult, footageHours, live, nextMilestone: {subs, coins?, trinkets?, feathers?} \| null, milestonesReached, earned}` |
| `describeGrant(grant)` | `{sponsor, title, text}` ready to print |
| `grantProgress(grant)` | `{progress, goal, pct (0..1), done}` (footage grants in hours) |

Tab badges: `state.gifts.length` (porch), finished grants + `channelInfo().full` (studio),
`state.trip && state.lastTick >= state.trip.endsAt` (travel).

## Grants

| `type` | `params` | `goal` | Progress | Reward |
| --- | --- | --- | --- | --- |
| `log_visits` | `{speciesId}` (an enabled, reachable home-list bird) | 8 / 6 / 4 / 3 / 2 visits by rarity | each arrival of that species | `45 x rarityCoin x scale` coins + 6 trinkets (rarity 1-2) or 1 feather (rarity 3+) |
| `photo_group` | `{group: {kind: 'any' \| 'region' \| 'size' \| 'diet', value}}` | 2-4 different species | each new species of the group photographed (trail cam counts); `grant.species` lists them | `35 x goal x scale` coins + 1 feather (goal 3+) or 8 trinkets |
| `quality_photo` | `{minQuality, minRarity}` | 1 | a photo with at least those stars of a bird at least that rare | `40 x (minQuality - 1) x scale` coins + 2 feathers (4+ stars) or 1 |
| `footage` | `{hours}` (2-5) | `hours` in ms | time with the channel live and a bird on the porch | `30 x hours x scale` coins + 1 feather (4+ h) or 5 trinkets |

`scale = 1 + homeList.length / 48`. What "achievable" means, exactly (tested):

- Grants only ever name **reachable** birds: enabled, on the home list, and attractable with what the
  player already owns, i.e. the bird eats free mixed seed, or an owned feeder accepts something it
  eats, or an owned furniture/toy item is one it likes. A bird that needs a feeder the player has
  not bought is never asked for. (The seed itself may still have to be bought: 24-52 coins a bag.)
- `photo_group` goals never exceed the number of reachable birds in the group.
- `quality_photo` asks for a rarity-3 bird if one is reachable, else rarity 2, and for no more stars
  than the player's gear gives a singing bird of that rarity with decent luck (3 with a phone, 4 with
  better gear, 5 only sometimes when 5 is within reach). It is not offered at all if 3 stars is out of reach.
- `footage` is offered only once the channel exists.
- An accepted grant that still goes nowhere expires after 4 days, so slots cannot stay clogged.

Use `describeGrant` for wording.

## Items (`js/data/items.js`)

`ITEMS` (array), `ITEM_BY_ID`, `ITEMS_BY_CATEGORY`. Every item: `{id, category, name, desc, price, ...effects}`;
`starter: true` marks the three things the player begins with. Prices: coins for feeders and seed,
trinkets for furniture and toys, feathers for camera gear.

| Id | Name | Price | Effects |
| --- | --- | --- | --- |
| `tray_feeder` | Tray Feeder | starter | capacity 120, perches 2, draw 1, accepts mixed_seed, sunflower, mealworms |
| `tube_feeder` | Tube Feeder | 200 coins | capacity 180, perches 3, draw 1.1, accepts mixed_seed, sunflower, nyjer |
| `suet_cage` | Suet Cage | 380 coins | capacity 180, perches 2, draw 1.05, accepts suet_cake |
| `fruit_spike` | Fruit Spike | 450 coins | capacity 160, perches 2, draw 1.05, accepts orange_halves, mealworms |
| `nectar_feeder` | Nectar Feeder | 520 coins | capacity 180, perches 3, draw 1.05, accepts nectar |
| `hopper_feeder` | Hopper Feeder | 820 coins | capacity 240, perches 4, draw 1.2, accepts mixed_seed, sunflower, mealworms |
| `mixed_seed` | Mixed Seed | free, endless | giftMult 1 |
| `sunflower` | Black Sunflower | 24 coins / 100 units | giftMult 1.25 |
| `nyjer` | Nyjer | 30 coins / 100 units | giftMult 1.35 |
| `suet_cake` | Suet Cake | 34 coins / 100 units | giftMult 1.35 |
| `nectar` | Nectar | 38 coins / 100 units | giftMult 1.45 |
| `orange_halves` | Orange Halves | 42 coins / 100 units | giftMult 1.45 |
| `mealworms` | Mealworms | 52 coins / 100 units | giftMult 1.6 |
| `welcome_mat` | Welcome Mat | 8 trinkets | comfort 1.1 |
| `potted_fern` | Potted Fern | 20 trinkets | comfort 1.2 |
| `flower_box` | Flower Box | 32 trinkets | comfort 1.15 |
| `wind_chime` | Wind Chime | 40 trinkets | comfort 1.1 |
| `lantern` | Porch Lantern | 50 trinkets | comfort 1.15 |
| `rocking_chair` | Rocking Chair | 62 trinkets | comfort 1.3 |
| `rain_barrel` | Rain Barrel | 75 trinkets | comfort 1.2 |
| `trellis` | Trellis | 90 trinkets | comfort 1.25 |
| `bird_bath` | Bird Bath | 110 trinkets | comfort 1.45 |
| `porch_swing` | Porch Swing | 140 trinkets | comfort 1.4 |
| `pinwheel` | Pinwheel | 12 trinkets | play 0.12 |
| `wool_ball` | Wool Ball | 24 trinkets | play 0.14 |
| `pinecone_puzzle` | Pinecone Puzzle | 30 trinkets | play 0.16 |
| `rope_perch` | Rope Perch | 38 trinkets | play 0.16 |
| `mirror_bell` | Mirror & Bell | 48 trinkets | play 0.2 |
| `mini_swing` | Mini Swing | 60 trinkets | play 0.2 |
| `dust_bath` | Dust Bath | 70 trinkets | play 0.22 |
| `nest_box` | Nest Box | 95 trinkets | play 0.25 |
| `phone_cam` | Phone Camera | starter | photo body 1.6 |
| `point_shoot` | Point-and-Shoot | 5 feathers | photo body 2.4 |
| `tripod` | Tripod | 8 feathers | photo steady 0.6 |
| `trail_cam` | Trail Cam | 12 feathers | autoPhoto 0.4, stream +0.1 |
| `streaming_kit` | Streaming Kit | 14 feathers + 200 coins | stream +0.5 |
| `zoom_lens` | Zoom Lens | 20 feathers | photo lens 0.9 (also x0.4 shyness and spooking) |
| `parabolic_mic` | Parabolic Mic | 26 feathers | stream +0.4 |

Effect fields: feeder `capacity`, `perches`, `draw` (multiplies every species' rate), `accepts`; seed `bagUnits`,
`giftMult` (coin multiplier on gifts from birds that came for that food), `free`; furniture `comfort` (stay multiplier for the bird on it);
toy `play` (added trinket chance for the bird on it); camera `photo: {body?, lens?, steady?}`,
`autoPhoto` (chance), `stream` (added to the subscriber multiplier). Every furniture and toy item also
seats one bird and attracts the birds that list it in `likes` (see "Who visits"). Each can be owned once
and upgraded three times (see "Decor upgrades"); the tier lives in `state.upgrades`, not on the item.

Porch spots: 3 to start; the 4th costs 120 coins + 15 trinkets, the 5th 450 coins + 40 trinkets, the 6th
1,100 coins + 80 trinkets + 3 feathers (porch growth is a coin sink now that fares no longer climb).

## Tuning table (`E.TUNING`)

| Key | Value | Meaning |
| --- | --- | --- |
| `start` | 40 coins, 6 trinkets, 0 feathers | starting purse |
| `startSpots` / `spotPrices` | 3 / see Items | porch spots |
| `giftPileCap` | 360 | gifts that can wait (>= biggest feeder capacity / smallest bite) |
| `spoilPerHour` | 1 | seed units lost per hour |
| `biteBySize` | s 1, m 2, l 3 | seed units per visit |
| `flurryMs`, `flurryMult`, `flurryCooldownMs`, `flurryBelow` | 4 min, x4 (regulars only), 20 min, 0.5 | fresh-seed flurry |
| `firstArrivalMs` | 30-42 s | the very first bird |
| `warmupVisits`, `warmupGapMs`, `warmupStayMs`, `warmupStayGrow` | 6, 30-75 s, 70-130 s, 0.45 | scripted opening (regulars only) |
| `openingMs`, `settleGapMs`, `settleStayMs`, `settleHandoffMs` | 30 min, 45-110 s, 150-330 s, 10 min | "settling in" after the warm-up (regulars only) |
| `visitsPerHour` | 3.6, 1.5, 0.45, 0.16, 0.065 | a species' own arrivals/h by rarity 1..5 with its food out |
| `regularMaxRarity`, `crowdCap` | 2, 12 | regulars (rarity 1-2) together never exceed 12 arrivals/h x draw |
| `likeBonus` | 0.8 | rate x (1 + 0.8 x placed liked items) |
| `scatter` | 0.5 | share of its rate a mixed-seed eater keeps when other food is loaded |
| `decorDraw` | 0.25 | share of its rate per placed liked item when its food is not out |
| `revisitMs` | 1.5 min, 3 min, 15 min, 45 min, 2 h | pause before a species can land again, by rarity |
| `minGapMs` | 5 s | shortest gap between two arrival attempts |
| `waitMs`, `waitMax` | 20 min, 3 | railing queue: how long a bird waits for a seat, how many can wait |
| `localDraw` | 0.15 | share of its rate a home-region bird keeps when nothing on the porch is for it |
| `newPorchRarity`, `newPorchShare`, `newPorchDays` | 3, 0.1, 4 | new-porch fame ramp for rarity 3+ |
| `stayMs`, `shyStay`, `likedStay`, `minStayMs` | 12-28 min, 0.65, 1.25, 45 s | visit length |
| `coinBase`, `rarityCoin`, `likedGift` | 1-3, [1, 1.6, 2.6, 4.5, 8], 1.2 | gift coins |
| `cutShort` | 0.2 | a bird hurried off scales its gift by the share of its stay, at least this |
| `trinketChance`, `likedTrinket` | 0.15, 0.1 | gift trinkets (1, +1 with chance 0.2 x rarity, +1 for rarity 4-5) |
| `featherChance` | 0.004, 0.01, 0.03, 0.08, 0.2 | golden feather by rarity |
| `keepsakeBase` | 0.0045, 0.008, 0.013, 0.025, 0.042 | keepsake chance per visit by rarity |
| `keepsakeMinHours` | 4 | no keepsake this soon after a species' first home visit |
| `keepsakeSideDish`, `keepsakeFavFood` | 0.6, 1.6 | x for a spill/decor visit; x for its favourite food (diet[0]) |
| `keepsakeLikedSeat`, `keepsakeTier` | 1.6, 0.3 | x for sitting on a liked item, + per upgrade tier of it |
| `keepsakePityDays`, `keepsakePityPerDay` | 10, 0.3 | pity: x(1 + 0.3 per day past day 10 since first seen) |
| `maxShots`, `photosKept`, `poseMs` | 3, 4, 12 s | photos |
| `poseBonus`, `photoLuck`, `shyPhoto`, `zoomShy`, `spookChance` | see Photos | photo quality |
| `discoveryCoins`, `autoPhotoMax` | 12, 3 | discovery bonus base, trail cam star cap |
| `hype`, `photoSubs` | [0.6, 1.2, 2.5, 6, 14], 0.5 | subscriber gains |
| `incomePerRootSub`, `channelCapHours` | 0.3, 12 | channel income and bank cap |
| `milestones` | 10: 20c · 25: 30c+5t · 50: 50c · 100: 80c+1f · 250: 150c+10t · 500: 300c+1f · 1k: 450c+2f · 2.5k: 700c+20t · 5k: 1000c+2f · 10k: 1500c+3f · 25k: 2500c+3f · 50k: 4000c+4f · 100k: 6000c+5f | subscriber milestones |
| `grantSlots`, `grantActiveMax`, `grantTickMs`, `grantOfferTtlMs`, `grantActiveTtlMs` | 3, 2, 4 h, 24 h, 4 days | grants |
| `travel` | map position `x, y` and `rich` per region (1, 1.05, 1.1, 1.25, 1.4, 1.5 in region order) | trip pricing inputs |
| `tripCostBase`, `tripCostPerDist`, `tripCostStep` | 100, 35, 40 | cost = round5((100 + 35 x rank) x rich) + 40 x birds of that region already home |
| `invite` | max 2, eager 3 | standing invitations: open ones block a new trip at `max`; invited birds come x`eager` |
| `grantCoins` | 0.5 | scale on every grant's coin reward |
| `tripMsBase`, `tripMsPerDist` | 2.5 h, 1 h | duration = 2.5 h + 1 h x rank (3.5-7.5 h) |
| `tripSightings`, `tripPickWeight` | 4, [10, 7, 4, 2.5, 1.5] | sightings per trip, bring-home weights |
| `souvenir` | the fare back (rounded down to 5), 20 trinkets, 1 feather | fully collected region |
| `guide` | trinketsBase 15, trinketsPerDist 10, durationMult 0.6, rareBoost 2 | trip guide (see "Trip guides") |
| `upgrade` | maxTier 3, costMult [0.75, 1.5, 2.5], minCost 10, attract 0.25, comfort 0.08, play 0.04, names | decor upgrades (see "Decor upgrades") |
| `reserve` | maxLevel 10, coinBase 780, coinGrowth 1.55, trinketsPerLevel 15, feathersPerLevel 2, bonus 0.05 | habitat sponsorship (see "Reserves") |
| `awayMs` | 10 min | gap that counts as "away" |

First-trip fare / duration by home, nearest first (with a guide: 25 / 35 / 45 / 55 / 65 trinkets and
1.75 / 2.5 / 3 / 3.5 / 4.25 h):

| Home | | | | | |
| --- | --- | --- | --- | --- | --- |
| `eastern_backyard` | desert 150 / 3h | pacific 180 / 4h | rainforest 285 / 5h | english 300 / 6h | outback 415 / 7h |
| `pacific_coast` | desert 150 / 3h | eastern 170 / 4h | rainforest 285 / 5h | english 300 / 6h | outback 415 / 7h |
| `desert_canyon` | eastern 135 / 3h | pacific 180 / 4h | rainforest 285 / 5h | english 300 / 6h | outback 415 / 7h |
| `english_hedgerow` | eastern 135 / 3h | desert 185 / 4h | rainforest 285 / 5h | pacific 250 / 6h | outback 415 / 7h |
| `rainforest_lodge` | desert 150 / 3h | eastern 170 / 4h | pacific 215 / 5h | english 300 / 6h | outback 415 / 7h |
| `outback_station` | rainforest 190 / 3h | english 215 / 4h | eastern 205 / 5h | desert 265 / 6h | pacific 290 / 7h |

Durations are now 3.5-7.5 h (2.5 h + 1 h x rank). Each bird brought home from a region adds 40 coins to
that region's fare only (`fareStep`). All 40 trips cost about 16,000 coins. The nearest first fare is always 200 or
less, so the first trip is affordable inside the first session or two.

## Pacing (measured with `tools/sim.mjs`)

`node tools/sim.mjs [profile|all] [days] [seed] [homeRegion] [--runs N]` plays the real engine with a
scripted player and prints a day-by-day timeline and milestone days. "day N" is the calendar day (day 1
is the day the game starts). Medians of 6 runs (homes rotate), current tuning (v4 save shape; invitations,
region-only fare steps and two-seat items):

| Milestone | casual (4 check-ins/day, 3 min) | obsessive (every 45 min, 6 min) | neglectful (≤ 1 check-in/day) |
| --- | --- | --- | --- |
| first bird | 30-42 s | 30-42 s | 30-42 s |
| first purchase | 2 min | 2 min | 2 min .. day 2 |
| channel started | first minute | first minute | first minute |
| first trip started | 4.5 h (range 3 min .. 4.6 h) | 5 min (.. 1.4 h) | day 2 |
| home region: all 8 seen at home | day 4.2 (range day 2.4 .. 6.2) | day 3.5 (2.2 .. 4.4) | day 4.5 (2.5 .. 6) |
| all 48 on the home list | day 19.4 (18.4 .. 20.2) | day 15.7 (15.3 .. 17.3) | 36-45 of 48 by day 45 (was 34) |
| all 48 seen at home | day 19.6 | day 16.0 | — |
| all 48 keepsakes | day 39.4 (36.6 .. 42.4) | day 39.2 | — |
| every item bought | day 25 | day 20 | — |
| gifts lost to a full pile | 0 | 0 | 0 |

Coin sources, casual bot over 50 days: gifts 264k, channel 189k, grants 90k (the channel is about a
third). Opening the app shows 3.6 birds on average (casual), the feeder is dry at almost no casual
opening and at about half of a neglectful player's. Long quiet stretches in the news only appear
after the roster is complete (2-5 days around day 39+).

Keepsakes against the home list, casual bot (`list/keepsakes`, 6 runs, homes rotate; before this
tuning they tracked the list one for one):

| day | 1 | 5 | 10 | 20 | 30 | 40 | 50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| typical | 9 / 0-2 | 15 / 2-6 | 22 / 8-11 | 32 / 18-21 | 42 / 29-35 | 48 / 39-44 | 48 / 44-48 |

The scripted player is an efficient collector (always chases the next unseen bird, always travels
when it can afford to), so real casual players will land later inside the 4-7 week target.
Something is affordable from the first second (a bag of sunflower seed, 24 of the 40 starting coins)
and the welcome mat after the first gift, which always carries at least 2 trinkets.

What the porch feels like (measured with v3 tuning, feeder kept topped up; v4 stays are longer and home birds also pass by as locals, so presence is a little higher now):

| Setup | Visits/h | Bird present | Notes |
| --- | --- | --- | --- |
| starter tray + free mixed seed, any home | 4.8 | 75% | 3 regulars eat it; a new game: about 12 arrivals in the first hour, porch never empty more than ~1 min in minutes 2-30 |
| tray + sunflower (Outback) | 4.6 | 74% | paid seed adds the sunflower birds, the mixed-seed birds keep coming |
| fruit spike + orange halves (Pacific, one rarity-5 eater) | 3.6 | 62% | the leanest specialist setup in the game |
| casual player opening the game (4 check-ins a day, 30 days) | — | 82-89% of openings | feeder dry on about 1 opening in 10 |

Chasing a rarity-5 bird honestly (its food kept out, median): first visit after about 8-15 h,
keepsake 6-13 days after that first visit; with two of its favourite things placed and upgraded to
Heirloom, first visit after about 2.5 h and keepsake after about 1.5-2.5 days. Hiding every other bird changes none of that: the lone rarity-5 bird
still comes about 0.07 times an hour and the porch earns about a tenth of what it does unhidden.

## Saves (`js/save.js`, `js/store.js`)

- The save lives under `porchlight.save.v1` for ever; the key never changes. `engine.migrate` takes any
  older shape (tested with hand-built v1, v2 and v3 saves in `tests/save-upgrade.test.js`: purse, home
  list, journal, photos and keepsakes all survive) and never throws.
- Loading a save whose `version` is older than `VERSION` first copies the original text to
  `porchlight.save.backup`.
- A save that does not parse, or is not a Porchlight save, is copied to `porchlight.save.corrupt`
  before a fresh game starts, and the player gets a toast. If even that copy cannot be written, the
  store goes read-only for the session so the damaged save is never overwritten.
- Settings (the gear in the HUD): export (copy, show text, download .json), import (paste or open a
  file; checked with `readImport`, which runs `migrate`, then confirmed; the save it replaces goes to
  the backup slot), "put back" for the backup, a copy button for a damaged save, and the game version.

## Known gaps and notes for other parts

- `store.dispatch` calls `engine.advance` itself and drops those events before running the action;
  actions also catch up internally, so nothing is lost in the state, but a toast for something that
  happened in the last second before a tap can be missed.
- `timeOfDay` uses the device's local clock; it only labels photos and picks backdrops, it never
  changes the simulation.
- Keepsakes are now rare and slow (weeks, not hours). The journal should make the hunt visible:
  `birdStatus().keepsakeMood` / `keepsakeOdds()` give a warm word per bird and `tips` say what would
  help (its favourite food, a favourite seat, upgrading that seat). The `keepsake` event deserves a
  proper celebration, it is one of the rarest things that happens.
- New trinket uses for screens: decor upgrades (`upgradeItem`, `upgradeInfo`, `shopCatalog().tier`)
  belong in the shop or on a porch item's sheet; the trip guide toggle (`tripOptions().guidePrice`,
  `startTrip({regionId, guide: true})`) belongs on the travel screen. Item art has no tier variants;
  a small tier label or stars next to the item is enough.
- `birdNeeds` is a ready-made "what this bird wants" card (foods + feeders, liked items, comes now?).
- Endgame: once the roster, keepsakes and shop are done, income goes into habitat reserves
  (`sponsorReserve`, about 673k coins for everything). The studio or travel screen needs a small
  panel for it (`reserveOptions`); until one exists the action is simply unused and nothing breaks.
- `visitor.why` and `birdArrived.why` let the porch say why a bird came ("for the mealworms",
  "pecking at the spill", "for the bird bath"). Optional.
- The gift pile can hold 360 gifts. The porch draws it as one tappable basket with a count.
- `npm test` is `node --test tests/`; on Node 22 a directory argument resolves to `tests/index.js`,
  which imports every `*.test.js`.
