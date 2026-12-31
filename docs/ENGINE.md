# Porchlight Birds — engine reference

`js/engine.js` holds every rule of the game. It is pure and deterministic: no DOM, no `Date.now()`,
no `Math.random()`. It runs unchanged in the browser and in Node. `js/data/items.js` holds the item
catalogue. This file is the contract screens code against. Everything here is covered by `npm test`.

```js
import * as E from './engine.js';                  // from a screen: '../engine.js'
import { ITEMS, ITEM_BY_ID, ITEMS_BY_CATEGORY } from './data/items.js';
import { SEED_SIZES, PANTRY_LEVELS, STREAM_TREATS, STREAM_STAGES } from './data/items.js';   // the livestream catalogue
import { STREAM_VESSELS, STREAM_DECOR, STREAM_LOCATIONS, STREAM_LAYERS } from './data/items.js';  // the feeder cam (v8)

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
  the seed running out (and a livestream by its stage running out). The gift pile is sized so one unattended fill of any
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
- `advance` returns only `tripReady` / `expeditionReady` (if they happened) and one `awayRecap` event, **not** the
  hundreds of individual events, so the UI does not toast a flood;
- if nothing at all happened, `state.away` stays `null` and no `awayRecap` is returned.

Show the recap when `state.away` is non-null, then dispatch `dismissAway`.

## State shape

Treat the state as read-only outside the engine. It is plain JSON (safe to `JSON.stringify`).

```js
{
  version: 13,                    // migrate() upgrades any older save; the storage key never changes (see "Saves")
  tzOffset: null | minutes,       // v13: the phone's Date#getTimezoneOffset, set by the store each tick; null = no clock, no night rules
  nextNightAt: null | ms,         // v13: the next owl arrival (its own memoryless process beside the day birds')
  createdAt, lastTick,            // ms
  rng,                            // uint32 PRNG state
  nextId,                         // counter behind every generated id
  homeRegion: null | regionId,
  openingUntil,                   // ms; the "settling in" opening runs until then (chooseHome + 30 min), 0 before a home
  coins, trinkets, feathers,      // integers, never negative

  owned: { [itemId]: 1 },         // feeders, furniture, toys, camera gear the player owns (not seed)
  pantry: { [seedId]: units },    // bought seed waiting to be loaded, whole units; mixed_seed is never here (it is free and endless)
  pantryLevel,                    // 0..3, index into PANTRY_LEVELS (how much paid seed the pantry holds); use E.pantryInfo
  treats: { [treatId]: count },   // stream treats on the treat shelf (max 9 each)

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

  homeList: [speciesId, ...],     // birds allowed to visit home: the home region's birds (8, or 9 for eastern_backyard), then trip birds in the order they came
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
    subscribers,                  // float ("fans" in the UI); show Math.floor
    unclaimed,                    // legacy mirror, ignore; use E.channelInfo().unclaimed
    bank, bankAt,                 // the tip jar: stream takings + clip bonuses waiting for claimChannel (float)
    milestone,                    // how many TUNING.milestones have been paid
    footageMs,                    // total time on air with a bird on the stage
    earned,                       // coins ever claimed
    stage,                        // selected setup id (STREAM_STAGES; the UI says "setup")
    stages: { [stageId]: 1 },     // unlocked setups ('tray' always)
    layout: [cell | null, ...],   // the food, one entry per nook (stage.n; see "The feeder cam"); cell = {seedId, scoops 1-3} | {treatId}
                                  // a nook whose slot has no vessel is always null
    rigs: { [stageId]: { vessels: [vesselId | null per slot], roofs: [speciesId | null per slot], decor: [decorId | null per decor spot] } },
                                  // the crafted setup of every unlocked setup (v8)
    kit: { vessels: { [vesselId]: count (1-4) }, decor: { [decorId]: 1 } },   // vessel cards and decor owned (v8)
    location,                     // where the cam films: 'backyard' | 'woodland_edge' | 'deep_forest' (v8)
    locations: { [locationId]: 1 },   // unlocked places ('backyard' always)
    sign,                         // the carved sign's words (max 24 characters, only shown with the wood_sign decor)
    live: null | {                // the stream on air - use E.streamInfo
      id, stage, startedAt, lastAt, nextAt,
      spots: [{ cell, units, left } | null],   // units put out / left at lastAt (between events every pile goes down in a straight line)
      birds: [{ id, speciesId, spot, at, landedAt, until, hopAt, poseSeed }],   // one bird per dish; landedAt moves when it hops
      cool, guests: { [speciesId]: n }, guestCount, missed, peak, subs, coins, clips, appeal, units, crowd, flockClips,
      seq,                        // bird ids
      quietFrom,                  // when the stage last went empty (null while birds are on it)
      log: [{ t, k: 'land' | 'hop' | 'clip' | 'critter', sp, n?, spot?, from?, food?, clip?, other?, crit? }],  // the last 40 happenings, for the live chat
      cost,                       // what the food put out was worth at list price (coins)
      fed, snack, ads,            // units guests have eaten, the snack fund they paid (coins), ad money so far (all floats, already in coins)
      scrapsAt,                   // null, or when the stream wraps up because only scraps are left (see "Channel")
      vessels, roofs, decor, loc, sign,   // the crafted setup it went live with (v8; changing the setup later does not touch it)
      critters, critN,            // buffet crashers so far, and the critter dice counter
      critAt,                     // when the next critter comes (null: none due)
      crit: null | { kind, spot, at, until },   // a squirrel / chipmunk at the buffet right now
    },
    recap: null | recap,          // the last stream's recap card (see streamEnded); seen: true once dismissed
    streams,                      // streams finished
    guestbook: { [speciesId]: n },  // stream guests ever (first-ever guests make a clip)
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

  expedition: null | {            // the expedition under way (v11; shares the one trip slot with `trip`, see "Expeditions")
    expeditionId, startedAt, endsAt,
    cost: { coins, feathers, trinkets },   // everything paid, the guide's trinkets included (refunded if a save upgrade drops it;
                                  // never more than the fare plus the guide)
    guide,                        // true when a guide was hired (shorter, every bird likelier; any truthy `guide` payload hires one)
    ready,                        // true once advance() has passed endsAt
    plan: [{ at, speciesId }],    // finds still to be revealed, rolled at the start - do not show (spoilers)
    sightings: [speciesId, ...],  // revealed so far (expedition bird ids, never porch birds)
    clue,                         // the legend was not rolled and is not found yet: finishing gives a clue
    signs: null | { at, wrong, points },   // 1.30.0: the round of "Signs in the snow" played on this expedition (once; see `trackSigns`)
  },
  expeditions: { [expeditionId]: {   // one record per expedition in EXPEDITIONS, always present
    trips,                        // expeditions finished there
    clues,                        // 0..pityClues; back to 0 once the legend is found
    lead,                         // 1.30.0: tracking points toward the next clue (0..signs.perClue-1); 0 where there is no sign game or once the legend is found
    found: { [speciesId]: firstFoundAt },
    keepsakes: { [keepsakeId]: at },   // one per found bird
    souvenir: null | at,          // the legend's porch souvenir
    completedAt: null | ms,       // every bird of the expedition found
  } },
  expeditionLog: [{ expeditionId, startedAt, finishedAt, sightings, newFinds, guide, clueGained }],  // the latest 60
  expeditionNotes: null | {       // the last expedition's field notes, kept until they are opened (v11, screens loop 3; see "Expeditions")
    expeditionId, sightings, newFinds, repeats, footage, coins, keepsakes, clueGained, clueIndex, clueText, clues,
    souvenir, feathers, completed,  // the finishExpedition result, as it was
    finishedAt, trips,            // when it came home; expeditions finished there, this one included
    prevClues,                    // clues held before it (the legend's "N expeditions and N clues" line)
  },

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
    expeditionSightings: [speciesId],   // expedition finds revealed while away (expedition bird ids; v11)
    expeditionReady,              // the expedition came to an end while away (v11)
    milestones: [subscriberCount],
    grantsCompleted: [grantId],
    subscribersGained,
    streams: [{ id, stage, endedAt, durationMs, peak, guestCount, coins, bonus, total, feathers, bestClip }],  // streams that ended while away
    streamGuests, streamSpecies: { [speciesId]: n }, streamClips: [clip],   // stream guests and the best 3 clips while away
    onAir: null | { id, stageId, startedAt, guestCount, species, viewers, birds, remainingMs, coins, bestClip },  // a stream still live when the recap was made
                                  // (a snapshot: when showing the recap later, read E.streamInfo for the numbers now)
  },

  stats: { visits, missed, reserves, giftsLost, photos, trips, coinsEarned, trinketsEarned, feathersEarned },
}
```

## Rules in short

**Home.** `chooseHome` sets the region; its birds (8, or 9 in Eastern Backyard) become the home list. Starter kit: `tray_feeder`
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
5-14 through days 5-35; about 15-20 new keepsakes turn up in days 21-42; the set completed around
day 45-55 with the first 73 birds. With 108 birds (1.17.0) each new bird reaches the home list later, so the set
completes around day 56-84 (24 casual games, seeds 1-8 in three homes), and the slowest bird in those games took 54
days from its first home visit to its keepsake. Monti chose "Let it run longer" (2026-12-23): the long-tail test
checks that every keepsake comes within 60 days of its bird's first home visit, not that the set closes by a day. A rarity-5 bird chased honestly (its food kept out day and night): median 6-13 days;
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

**Channel (the feeder livestream).** `startChannel` is possible after the first visit; it pays 3 fans and
prefills the Porch Step (a bark canoe at the front, a clay pot on the shelf behind) with free mixed seed (2 heaps a
nook) so the first stream is one tap away. The
channel only earns **while a stream is live**; porch arrivals no longer add fans (photos still do:
`0.5 x stars x rarity x gear`). Gear multiplier = 1 + trail cam 0.1 + streaming kit 0.5 + parabolic mic 0.4.

*Setting up.* A setup is a set of vessels with nooks (`STREAM_STAGES`, see "The feeder cam"); a nook is what this
section calls a dish. The player picks a food and taps a nook:
a seed dish holds 1-3 heaps (`stage.scoop` units each; the UI calls one unit a "scoop" everywhere, pantry and
feeder included, and a dish's 1-3 steps "heaps"), a treat (`STREAM_TREATS`, bought onto the treat shelf, 9 max
each) is one dish. `setStreamLayout` saves the arrangement; `streamForecast` reads it back live. What the layout decides:

- who comes (diet): a species is in the pool when some dish holds a food it eats; its own party rate is
  `rate[rarity] x visitsPerHour[rarity] x sqrt(food weight) x reserve bonus (x rareBoost x porch fame for rarity 3+)`,
  `rate` = 2 / 1.6 / 0.6 / 0.6 / 0.6 by rarity. Food weight per dish: favourite food 1, another food it eats 0.65,
  a treat 1.4, each x(1 + 0.2 per neighbouring dish with the same food) (clusters are patches flocks settle into);
- viewer appeal (fans, viewers, ad money): 0.7 + 0.1 per distinct food (max 6) + 0.04 per mixed neighbour
  pair (max 0.4) + 0.12 per treat (max 3) + 0.25 for a centrepiece (a treat on a starred spot);
- rare boost (rarity 3+): 1 + 0.08 per extra food + 0.1 per treat + 0.4 for a centrepiece;
- what each food brings to the show (`seed.show` / `treat.show`: `hype` fans, `tips`, `clip` drama,
  `bite` how fast it goes, `pay` the snack fund per unit eaten, `mood` of the chat): mixed seed is cosy and free but
  earns little, sunflower is the all-rounder, nyjer is calm with big tips, suet is steady and slow to eat, nectar
  gives gasps (clips), oranges are bright, mealworms are hype (fans) but vanish fast.

*The money decision (v7).* Every unit a guest eats on camera pays its food's `show.pay` into the takings (the
**snack fund**: viewers chip in for the food; units that spoil pay nothing, leftovers go back to the pantry).
Mixed seed pays 0.05 a unit; paid seed pays 2.2-2.7x its list price a unit (sunflower 0.65 for 0.24, nyjer 0.8 for 0.30,
suet 0.85 for 0.34, nectar 1.0 for 0.38, oranges 1.05 for 0.42, mealworms 1.15 for 0.52) and treats about 1.7x
(seed bell 1.4, fruit wreath 2.3, grub log 2.4 a unit). So paid food that goes to birds that eat it clearly beats
free mixed seed in net coins (tested: sunflower, nyjer and suet trays net 1.4x+ of a mixed tray; a grub log in the mix
pays for itself and brings 1.3x+ the fans), while a food few of my birds eat mostly spoils and the forecast shows the
loss. Measured on the Seed Tray, 3 heaps a dish, Eastern Backyard birds, 60 fans (net = takings + clip bonus - food used):
mixed 27, sunflower 55, nyjer 44 (10.6 h), suet 58, mealworms 37 (only the wren: +fans, same coins), sunflower + suet
+ grub log 71 with 4x the fans of mixed seed. A grub log or fruit wreath sits on one dish, so a guest picks a treat
dish `treatPull` (2.2) x more readily than a plain one.

*The forecast* runs the layout dish by dish (`streamFluid`): guests spread over the dishes they eat (favourite
food x1.6, treat x`treatPull`, fuller piles first; a dish seats one bird, so a dish busier than 90% of the time
sends the rest to their other dishes), each dish goes down at its own pace, and when one is licked clean the
rest are re-shared; it applies the same quiet, scraps and 20 h rules as the live stream. That gives `estMs`
(tested: real runs land at 0.8-1.3x of it, slow treats and suet included), `perHour` (birds an hour),
`peakOnStage` (birds on the stage at the start; `busyWord` 'mostly empty' .. 'packed'), `onStage` (the average),
`estCoins` = `earn.tips + earn.ads + earn.snack + earn.clip` (the likely clip bonus; tested within 0.75-1.3x of real),
`foodCost` (list price of the food the run should use up: leftover seed goes back, a treat counts whole unless 60%
of it is left), `net` (`estCoins - foodCost`), `fans`, `vsMixed` (`{coins, fans, ms, net, fansBase}`: this layout
against the same dishes heaped with free mixed seed; null for an all-mixed layout) and `bet`
(`{coins, fans}`: 'up' | 'down' | 'same'), `lasts` (when each dish runs out), `clipWord` ('long shot' when fewer than
one bird an hour comes, else low/some/good/high by expected rare guests + 0.15 x squabbles (at most 6)) and
`warnings: [{kind, text}]`: `idle` (a food nobody at home eats yet, named), `dead` (fewer than 2 birds an hour,
naming the one or two birds that would come), `loss` (`net` below 0: "uses about X coins of food and should bring in
about Y", plus the extra fans if any), `slow` (a dish still 35%+ full when the rest is gone and the stream wraps up,
with its real cause: few of my birds eat it (2 species or fewer, or under 30% of the guests), it is slow to eat
(a treat, or bite 0.85 or less: one bird at a time pecks at it), or it is simply a bigger heap).

*Going live.* `goLive` takes the seed out of the pantry (`autoBuy` buys what is short in paper bags,
the spare of the last bag stays in the pantry). The stream runs until nothing anyone eats is left, the stage
stands empty long enough to lose the viewers (`quietMs` 2 h x max(0.15, share of dishes left^2): a picked-over
table loses them sooner; reason `quiet`), only scraps are left (once a dish runs out and at most a quarter of the
dishes, at least 1, still hold food anyone eats, the stream wraps up `scrapsMs` 45 min later: `live.scrapsAt`,
`streamInfo().wrapAt`; reason `scraps`; this replaces the long dead tail of a slow dish), or 20 h (`tired`), even offline (event-driven like the porch; one advance
over a day == thousands of ticks, tested). Guests are separate from porch visitors and the stage reads as a busy feeder:

- **parties**: a common bird can land with its flock (`streamFlock`: rarity 1 small 4, rarity 1 medium 3,
  rarity 1 large 2, rarity 2 small 3, rarity 2 medium 2, rarity 2 large / rarity 3+ alone), 1..flock birds, each on
  its own free dish with food it eats, the flock preferring dishes next to each other. After a party lands the
  species keeps away for `revisitMs x 0.5` (rare ones also while one is on the stage).
- **one bird per dish**, stays 3-8.5 min (shy birds less) and **nibbles** its dish at `nibble[size] x show.bite`
  units an hour (s 4.5, m 7, l 9), on top of the slow spoil of every dish (1.5 units/h).
- **hops**: every 35-95 s a guest may (60%) hop to a free neighbouring dish with food it eats (event
  `streamHop`); a guest whose dish runs out moves next door or flies off.

Every guest (each bird of a party) pays a tip into the stream's takings (`0.075 x rarityCoin x show.tips x
(1 + sqrt(fans)/200)`) and fans (`hype[rarity] x gear x show.hype x appeal x 0.2`); what it eats pays the snack
fund (above); ad money runs at `0.03 x sqrt(fans) x appeal x stage.viewers` an hour while live. Viewers =
`(3 + 1.6 sqrt(fans)) x appeal x stage.viewers x sqrt(gear) x (1 + 0.06 per bird on stage)`.
A good layout keeps most dishes busy: the 12-dish Garden Buffet with sunflower, nyjer, mixed seed and a grub
log (starting Eastern Backyard birds) averages 5+ birds on stage over its first 5 hours, peaks at 12, and with a
grown roster runs at 9-12 of 12; the free starter tray averages about 3 of 4 (tested in `tests/stream.test.js`).

*Clips.* First-ever guests (`first`), rarity 3+ guests (`rare`), a squabble when a party lands next to a
different bird (4% x show.clip, x1.6 if they are on different foods), a flock of 3+ (`flock`, once) and a full
stage (`crowd`, once) make clips; the best 5 are kept, the best is the clip of the day. The same moment is kept
once: a second clip of the same kind and bird(s) (a second rare oriole, the same pair squabbling again) replaces the
first only if it scores higher (critter clips are each their own moment, at most two). When the stream ends its
takings plus a clip bonus (`2.5 x score x (1 + sqrt(fans)/80)` coins, and a golden feather with chance
`(score - 8)/18`, max 50%) go into the tip jar (`claimChannel`); leftover paid seed goes back into the
pantry and a treat with at least 60% left goes back on the treat shelf (`recap.treatsBack`). `endStream` wraps
up early. The recap waits in `channel.recap` until `dismissStreamRecap`.

*Progression.* Bigger setups need fans and coins (`unlockStage`; every nook of the new setup that the carried-over
layout leaves empty comes heaped with `prefillScoops` 2 heaps of free mixed seed, so an upgrade never looks emptier): Porch Step (4 nooks, free), Mossy Log
(6 nooks, 40 fans, 180c, a pedestal on the branch), Stump Spread (9, 250 fans, 700c + 20t), Woodland Buffet (12, 1,200 fans,
2,200c + 3f), Forest Banquet (14, 5,000 fans, 6,000c + 6f, 22 units a heap); each pulls more viewers (x1.1 .. x1.7). Places to film
(`unlockLocation`) and vessel cards (`buyVessel`) grow alongside (see "The feeder cam").
Each setup comes with its own vessels (slot `v`, handed over into the kit on unlock), so every tier looks different
at once. v9 made the big setups simpler and prettier: **at most two hero vessels at the front and three on the shelf
behind** (2 / 3 / 3 / 4 / 5 slots), long vessels with four generous heaps instead of rows of little ones, so each setup
reads as a composed picture with room around it: Porch Step a bark canoe and a tipped pot; Mossy Log a four-heap canoe
on a fallen log, a pot (the pedestal) and a Carved-Bird Hopper on the branch; Stump Spread a canoe and a Sleeping Fox on
two stumps, one coconut cup (the pedestal) behind; Woodland Buffet a Pinecone Hedgehog and a canoe on a plank, a
Walnut-Shell Row and a Big Scallop Shell (the pedestal) on the shelf; Forest Banquet a Stone Turtle and the fox on a giant
log, a Pinecone Hedgehog (the pedestal) between a Willow Owl and a Gourd House on the lashed branches. The player still
picks the vessel, the food and the decor for every slot (fewer slots, the same choice).
Fan milestones pay their bonus automatically (event `milestone`). The channel is about a third of a
casual player's coins (see Pacing).

**The feeder cam (v8).** The stream is an eye-level camera on a crafted setup in front of a blurred location
backdrop. A setup (`STREAM_STAGES`) has **slots** on two layers: `front` (close, big, low) and `back` (a shelf or
branch behind, higher and smaller). Every slot takes one **vessel** of its size (`big`: long, 3-4 nooks; `small`:
1 nook), and every nook holds one food cell. The engine's spots are the nooks, numbered back layer first (slots in
order, nooks left to right), then front; `stage.n` nooks in all (4 / 6 / 9 / 12 / 14 since v9). Derived per stage: `spotSlot`, `spotNook`, `slotSpots`, `centre` (the nooks of a
`feature` slot: the ★ pedestal where a treat is a centrepiece), `decor` (`[{layer, x}]` decor anchors).
Neighbours (`E.stageNeighbours`): nooks side by side in a vessel, the end nooks of the next slot on the same layer,
and each back nook to the nearest front nook within 80 units (hops and patches use these).

- *Vessels* (`STREAM_VESSELS`, natural materials only): each has `suits: {ground, perch, cling}` and a little
  `charm` (viewer appeal, total at most +0.3). Feeding style per species: `E.streamStyle(id)` (`STREAM_STYLE_OF`:
  doves, sparrows, juncos, towhees, quail ... are `ground`; woodpeckers, nuthatches, creepers, chickadee-like
  hangers are `cling`; everyone else `perch`). Layer multipliers (`STREAM_LAYERS`): front ground 1.15 / perch 1 /
  cling 0.9, back 0.85 / 1.1 / 1.15. A nook's **fit** for a bird = `vessel.suits[style] x layer[style]`; it multiplies
  that nook's food weight in the pool (who comes) and the dish choice when a guest lands or hops. So a low stone dish
  at the front pulls doves, a walnut row on the back shelf pulls finches and chickadees.
- *Carved-Bird Hopper* (id `roof_hopper`, `roof: true`, small; a little plank hopper with a seed window and a bark-shingle
  roof, and on its ridge a small carved, hand-painted wooden bird on a peg): the player picks a species from their
  journal (seen at home or away) for the carving (`rig.roofs[slot]`). That species' rate is x`roofDraw` 1.2 while the
  hopper is out. (v9 renamed it from Bird Totem Stump and redrew it; the id and the rules are unchanged.)
- *A vessel set into an empty slot* (`setStreamRig`) comes heaped with `prefillScoops` free mixed seed in each of its
  nooks, like a new setup, so a newly bought vessel never stands there bare; swapping one vessel for another keeps the
  food that was in the slot.
- *Decor* (`STREAM_DECOR`): moss tuft and pinecones free, the rest 4-16 trinkets (`buyDecor`); placed on decor
  anchors on either layer. **No gameplay effect at all** (tested: forecast and whole streams are identical). The
  carved sign shows `channel.sign`.
- *Locations* (`STREAM_LOCATIONS`), three clearly different places (v9): the **Back Garden** (free; ground x1.15,
  cling x0.9; critters 0.3/h: chipmunk, grey squirrel; a fence, the painted shed, a flower border: the doves' and
  finches' lawn), the **Woodland Edge** (60 fans + 300c; ground x0.85, perch x1.25, rare x1.3, viewers x1.1; 0.4/h:
  chipmunk, red squirrel; a sunny meadow with tall grass and a berry hedge: bright songbirds, fruit and nectar birds)
  and the **Deep Forest** (600 fans + 1,400c + 20t; ground x0.85, perch x1.1, cling x1.4, rare x1.7, viewers x1.25;
  0.5/h: red and grey squirrels; dim, mossy, tall trunks and light shafts: woodpeckers, jays, wrens, tits and the shy
  ones). The style multiplier scales each guest's rate, `rare` scales rarity 3+ birds. A stream keeps the place it
  went live at (`live.loc`). Each place beyond the garden is **known for** its specialists (`location.known`, picked
  from every region so each home has two to four there, mostly birds the porch rarely gets; only the ones on my list
  matter): they come x`specialistDraw` 2.5 more often, rarity 3+ x`specialistRare` 6. Each place also has birds that
  **shun** it (`location.shun`: open-country doves, finches, quail, budgies and hummingbirds keep out of the deep
  forest; the big forest birds keep out of the garden): x`shunDraw` 0.3. So moving the cam changes the cast, like
  pulling the feeder sled to a new clearing. Measured on a grown Forest Banquet, every food, 22 h, word got round
  (4 runs, `kinds`, then guests a stream): Eastern Backyard: Back Garden 8 kinds, goldfinches 366, doves 78, orioles 15,
  hummingbirds 5, no woodpecker; Woodland Edge 8 kinds, orioles 86 (6x), cardinals 52 (1.7x), hummingbirds 21 (4x);
  Deep Forest 9 kinds, chickadees 527, wrens 228, jays 93, goldfinches 139 (a third), doves 12 (a sixth), the pileated
  woodpecker. English Hedgerow: the edge brings 2x the goldfinches and 5x the bullfinches, the forest 6x the great
  spotted woodpecker and 2x the long-tailed tits.
- *Place moments* (studio only, no gameplay): every 9 min on air there is a 70% chance of a little moment only that
  place has (deterministic from the stream id): a butterfly over the garden or a wind chime, a deer stepping along the
  back of the meadow or a butterfly, a sunbeam sweeping the forest or an owl off camera; the chat reacts.
- *Critters* (`STREAM_CRITTERS`): from 12 min after going live, a squirrel or chipmunk comes at the location's rate
  (v10 doubled the rates to 0.3 / 0.4 / 0.5 an hour: a crasher was too rare to be seen on a normal stream)
  (x1.4 when a treat is out). It picks a front nook with food (weighted by what is left), scares every bird off,
  eats `min(5, half the pile)`, stays 50-120 s and blocks arrivals until 20 s after it leaves. It makes a `critter`
  clip (score 5.5 + 0.7 per bird scared, max 11; 2.5 if nobody was there) and a log line, so the chat explodes and
  the recap lists it; at most two critter clips are kept per stream. Critter dice come from their own hash of
  (stream start, `critN`), so they never shift the porch's random numbers; offline catch-up equals live play (tested).
- *How the cam draws it* (art only, no gameplay; `js/art/items.js`, `js/art/scenery.js`, `js/screens/studio.js`):
  every guest is drawn by its **real length** on a straight line (`camBirdLen`: 4 scene units a cm on a layer of
  scale 1, the 4-heap canoe being about 38 cm; above a dove's 30 cm the giants grow at 0.3x so they still stand on a
  vessel), so a goldfinch is about half a cardinal and under half a dove, a hummingbird under a third of a dove
  (tested in `tests/cam-art.test.js`). Critters too (`camCritterW`): a chipmunk a bit shorter than a dove, a grey
  squirrel a quarter longer and much bulkier. Guests stand on the rim and the heap's shoulder, never sunk in it; the
  heaps are low and wide. The cam never draws birds on top of each other: one that would overlap a bird already
  drawn waits on a **perch of the stand** (a rail end, the shelf between vessels: `camPerchPoints`) or just out of
  shot; the draw cap is 3 / 5 / 6 / 7 / 8 per setup. The **place dresses the stand**: the setup decides its shape (step,
  log, stumps, plank, giant log), the place its material and what grows around it (Back Garden: honey wood, a
  painted shelf with a lavender pot behind, geranium pots, clover; Woodland Edge: sun-bleached silver wood, a
  split-rail fence behind, tall grass with poppies and cornflowers; Deep Forest: dark damp wood under a moss blanket,
  a fallen mossy branch behind, bracket fungus, hanging lichen, toadstools). The Back Garden backdrop is the
  **home region's own garden** (Eastern board fence and red shed; Pacific cedar fence, firs and a rhododendron;
  Desert adobe wall, turquoise gate and saguaro; English dry-stone wall, potting shed and foxgloves; Rainforest bamboo
  fence, lodge veranda and heliconias; Outback homestead verandah, gum trees and wattle).
- *Rookie help*: tips, the snack fund and ad money are x`(1 + 1.2 x (1 - fans/300))` below 300 fans, so the very
  first free stream on the Porch Step nets about 30-40 coins.
- *Advice*: `streamForecast(state, {advice: true})` tries real changes (heap seed nooks, swap one food, a treat on
  the pedestal, a better vessel from the kit or the shop, moving foods between layers) through the same estimate and
  returns only those that raise `net + 0.3 x fans` (`advice: [{kind, text, gain: {coins, fans, birds, score},
  spots? | vessels?}]`, ready for `setStreamLayout` / `setStreamRig`). The old generic "mix your foods" tips are
  gone; what the UI says now always agrees with the numbers (tested).

**Pantry and sack sizes.** Paid seed waits in the pantry, which holds 600 units (Kitchen shelf); upgrades
(`upgradePantry`): Seed bins 1,500 (300c), Potting shed 4,000 (1,200c + 30t), Seed barn 10,000 (4,000c +
4f). Seed comes in sizes (`buyItem {size}`): bag 100 units at list price, sack 500 at 15% off, crate 2,000 at
30% off (needs the Potting shed). `refillSeed` for the porch takes from the pantry first and only buys
paper bags for what is short (`autoBuy`). Mixed seed is free and never takes room.
Stream leftovers always come home (`recap.returned`), even into a full pantry, so the pantry can stand **over**
its capacity: `pantryInfo().over` is how far (`free` is then 0 and no sack `fits` until the extra is used up). Nothing
is ever thrown away; the studio shows "full · 600 scoops + N squeezed in" and says why.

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
left, so one trip per bird completes a region (8 trips, 9 for Eastern Backyard) and 40 trips complete the
roster (41 when Eastern Backyard is a destination rather than home).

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

**Expeditions (v11).** See "Expeditions" below: travel-only places with very rare birds of their own, sharing the
one trip slot with regular trips.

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
| `buyItem` | `{itemId, qty?, size?}` (`qty` 1-20 and `size` `'bag'` (default) \| `'sack'` \| `'crate'`, seed only) | `price`; seed also `units`, `size` | `unknown_item`, `free_item` (mixed seed), `bad_quantity`, `unknown_size`, `size_locked` (+`pantryLevel`), `pantry_full` (+`room`), `already_owned`, `cannot_afford` (+`price`) |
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
| `claimChannel` | — (empties the tip jar) | `coins` | `not_started`, `nothing_to_claim` |
| `upgradePantry` | — | `level`, `capacity`, `price` | `max_level`, `cannot_afford` (+`price`) |
| `buyTreat` | `{treatId, qty?}` (1-9) | `price`, `count` | `unknown_treat`, `bad_quantity`, `shelf_full` (+`room`), `cannot_afford` (+`price`) |
| `unlockStage` | `{stageId}` (also selects it and gives it a default rig; the starter vessels it needs go in the kit; the layout is carried over by layer and every other nook is heaped with free mixed seed) | `stageId`, `price` | `unknown_stage`, `not_started`, `already_unlocked`, `needs_subscribers` (+`subs`), `cannot_afford` (+`price`) |
| `setStreamLayout` | `{stageId?, spots?}`: `spots` one entry per spot, `null` \| `{seedId, scoops}` \| `{treatId}`; without `spots` a stage switch carries the layout over, and every nook of the new setup it leaves empty (with a vessel) is heaped with `prefillScoops` free mixed seed, like `unlockStage` (re-selecting the current setup changes nothing) | `stageId`, `layout` | `not_started`, `unknown_stage`, `stage_locked`, `bad_layout` (+`spots` or `spot`) |
| `goLive` | `{autoBuy?}` (buy what is short: paper bags and treats) | `stageId`, `units`, `bought` (`{units, treats, price}` or null), `estMs` | `not_started`, `already_live`, `empty_layout`, `no_guests` (nobody on the list eats it), `no_stock` (+`missing`, `missingTreats`, `price`), `cannot_afford` (+`price`) |
| `endStream` | — (wrap up early) | `recap` | `not_live` |
| `dismissStreamRecap` | — | — | `no_recap` |
| `buyVessel` | `{vesselId}` (one more card of it; max 4 of each) | `vesselId`, `count`, `price` | `unknown_vessel`, `not_started`, `max_owned`, `needs_subscribers` (+`subs`), `cannot_afford` (+`price`) |
| `buyDecor` | `{decorId}` | `decorId`, `price` | `unknown_decor`, `not_started`, `already_owned`, `cannot_afford` |
| `unlockLocation` | `{locationId}` (also moves the cam there) | `locationId`, `price` | `unknown_location`, `not_started`, `already_unlocked`, `needs_subscribers` (+`subs`), `cannot_afford` (+`price`) |
| `setStreamRig` | `{stageId?, vessels?, roofs?, decor?, sign?, location?}`: whole arrays per slot / decor spot, `null` = empty; food in nooks without a vessel is cleared | `stageId`, `rig`, `location`, `sign` | `not_started`, `unknown_stage`, `stage_locked`, `bad_rig` (wrong length or size), `not_enough` (more of a vessel than owned), `unknown_bird` (roof bird not in the journal), `unknown_location`, `location_locked` |
| `acceptGrant` | `{grantId}` (an offer) | `grant` | `unknown_grant`, `too_many_grants` |
| `abandonGrant` | `{grantId}` (active) | — | `unknown_grant` |
| `claimGrant` | `{grantId}` (active and done) | `reward` | `unknown_grant`, `not_complete` |
| `startTrip` | `{regionId, guide?}` (`guide: true` hires a guide for trinkets) | `cost` (coins), `price` (`{coins, trinkets?}` paid), `guide`, `endsAt` | `no_home`, `unknown_region`, `home_region`, `trip_in_progress`, `expedition_in_progress` (+`expeditionId`; v11), `invites_waiting` (+`waiting`), `cannot_afford` (+`price`: the coins, plus the guide's trinkets when asked) |
| `finishTrip` | `{speciesId?}` (the player's pick among the new birds sighted; omit for a random pick) | `regionId`, `speciesId` (the new bird, or null), `chosen` (true when the pick was the player's), `sightings`, `souvenir` (`{coins, trinkets, feathers}` or null) | `no_trip`, `trip_not_finished` (+`endsAt`), `not_sighted` (+`choices`: the ids that may be picked) |
| `startExpedition` | `{expeditionId, guide?}` (a truthy `guide` hires a guide for trinkets, like `startTrip`) | `expeditionId`, `price` (`{coins, feathers, trinkets?}` paid: the full fare until the place is complete, the first expedition included; half the coins and no feather on a revisit), `guide`, `endsAt`, `durationMs` | `unknown_expedition`, `expeditions_locked` (+`trips`, `need`), `expedition_in_progress` (+`expeditionId`), `trip_in_progress` (a regular trip is out), `notes_unopened` (+`expeditionId`: the last expedition's field notes are still unopened; opening them first keeps a legend reveal from being overwritten), `cannot_afford` (+`price`) |
| `finishExpedition` | — (also keeps the result in `expeditionNotes`, with `finishedAt`, `trips`, `prevClues`, until `seenExpeditionNotes`) | `expeditionId`, `sightings`, `newFinds` (first finds), `repeats` (sightings found on an earlier expedition), `footage` (`[{speciesId, coins, feathers}]`, one per repeat: its footage fee), `coins` (the footage fees together), `keepsakes` (keepsake ids given), `clueGained`, `clueIndex` / `clueText` (the diary note of the clue just gained: the legend's `clues[n - 1]` for the nth clue; null without a clue), `clues` (now), `souvenir` (`{id, name, note}` on the legend's first find, else null), `feathers` (all given: the legend's re-sighting fee, its first-find feathers and the completion feathers), `completed` | `no_expedition`, `expedition_not_finished` (+`endsAt`) |
| `seenExpeditionNotes` | — | `expeditionId` (clears `expeditionNotes`; nothing else changes: everything was given by `finishExpedition`) | `no_notes` |
| `trackSigns` | `{wrong}` (wrong taps in a round of "Signs in the snow"; the round always ends with every legend sign found) | `expeditionId`, `wrong`, `points` (`signs.sharp` with no wrong tap, else `signs.clumsy`), `sharp`. Kept as `expedition.signs` `{at, wrong, points}` and counted by `finishExpedition` only when the legend was missed: points go to the record's `lead`, and `signs.perClue` of them make one more clue (never past `pityClues`). `finishExpedition` (and `expeditionNotes`) add `leadPoints`, `lead`, `leadClue`, `leadClueIndex` / `leadClueText` (that clue's diary note, the page after the trip's own) (1.30.0) | `no_expedition`, `no_sign_game` (only places in `SIGN_GAMES`, js/data/fieldsigns.js), `expedition_over`, `already_tracked` (once per expedition), `legend_found` |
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
| `streamStarted` | `stageId`, `units`, `bought`, `estMs` | `goLive` |
| `streamGuest` | `speciesId`, `spot`, `first` (first time on the stream ever), `cell`, `flock` (birds in its party) | a guest lands on the stage (one event per bird of a party) |
| `streamHop` | `speciesId`, `from`, `to`, `birdId` | a guest hops to a neighbouring dish |
| `streamGuestLeft` | `speciesId`, `spot` | a guest leaves |
| `streamClip` | `clip` (`{kind: 'first' \| 'rare' \| 'squabble' \| 'flock' \| 'crowd' \| 'critter', speciesId, other?, count?, critter?, at, score}`) | a memorable moment |
| `streamCritter` | `critter`, `spot`, `scared` (birds that fled), `speciesId` (one of them, for the clip art) | a squirrel crashes the buffet |
| `streamCritterLeft` | `critter` | it scampers off |
| `locationUnlocked` | `locationId`, `price` | `unlockLocation` |
| `streamEnded` | `recap` (`{id, stage, startedAt, endedAt, durationMs, reason ('eaten' \| 'stopped' \| 'quiet' (the stage stood empty too long) \| 'scraps' (only scraps were left) \| 'tired' (20 h)), peak, guestCount, guests, species, missed, subs, coins (tips + ads + snack fund), snack, ads, fed (units eaten), bonus: {coins, feathers}, total, used (list price of the food used up), net (total - used), bestClip, clips, layout, units, returned, treatsBack, appeal, cost (list price of all the food put out), loc, vessels, roofs, decor, sign, critters, seen}`; recaps from before v7 have no snack/ads/fed/used/net, from before v8 no loc/vessels/roofs/critters; `decor` and `sign` (the setup's decor and sign, for the recap's still of the clip of the day) are newer still and may be missing) | the food ran out, `endStream`, a quiet stage, only scraps left, or 20 h |
| `pantryUpgraded` | `level`, `capacity`, `price` | `upgradePantry` |
| `treatBought` | `treatId`, `qty`, `price` | `buyTreat` |
| `stageUnlocked` | `stageId`, `price` | `unlockStage` |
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
| `expeditionStarted` | `expeditionId`, `price`, `guide`, `endsAt` | `startExpedition` |
| `expeditionSighting` | `expeditionId`, `speciesId`, `isNew` (not found on an earlier expedition) | a find is revealed during an expedition |
| `expeditionReady` | `expeditionId` | the expedition is over; call `finishExpedition` (comes through away steps like `tripReady`) |
| `expeditionFinished` | the `finishExpedition` result fields | `finishExpedition` |
| `signsTracked` | `expeditionId`, `wrong`, `points`, `sharp` | `trackSigns` |
| `itemBought` | `itemId`, `qty`, `price` (seed also `size`, `units`) | `buyItem` |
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
| `journalCompletion(state)` | `{total: 49, listed, seenHome, seenAway, photographed, keepsakes, fiveStar, byRegion: {[regionId]: same counters}, homeComplete, rosterComplete, complete}` |
| `giftPileTotal(state)` | `{count, coins, trinkets, feathers, keepsakes, cap (240), full}` |
| `tripBirds(state)` | birds on the home list that came from trips |
| `tripBaseFare(state, regionId)` | a region's fare before any of its birds are home |
| `openInvites(state)` | trip birds on the home list (enabled) that have not visited the porch yet, oldest first (see "Standing invitations") |
| `inviteInfo(state, now?)` | per open invitation: `{speciesId, since, lured, why, perHour, everyMs, needs}` |
| `waitingBirds(state, now?)` | `[{speciesId, why, since, until}]`: birds on the railing waiting for a seat |
| `porchFame(state, t?)` | 0.1 .. 1: how far rarity 3-5 birds have discovered this porch (1 after 4 days, and for old saves) |
| `tripOptions(state)` | one row per other region: `{regionId, region, cost, durationMs, owned: [speciesId], missing: [speciesId], seenAway: [speciesId] (missing ones already sighted), total: 8, complete, affordable, available, reason, guidePrice: {trinkets}, guideDurationMs, guideAffordable, fareStep (coins each new bird adds to every fare; 0 once complete), souvenir ({coins, trinkets, feathers} when complete, else null)}`; `reason` is `null`, `'trip_in_progress'`, `'expedition_in_progress'`, `'invites_waiting'` or `'cannot_afford'` |
| `tripCost(state, regionId)`, `tripDuration(state, regionId, guide?)`, `tripDistance(state, regionId)`, `guidePrice(state, regionId)` | coins, ms (shorter with a guide), distance rank 1 (nearest) .. 5, `{trinkets}` for a guide |
| `tripStatus(state, now?)` | `null` or `{regionId, region, startedAt, endsAt, remainingMs, progress (0..1), ready, guide, sightings, newSightings, sightingsToCome}` |
| `expeditionsUnlocked(state)` | true once a home is chosen and `stats.trips >= TUNING.expedition.unlockTrips` (5) |
| `expeditionOptions(state)` | one row per expedition: `{expeditionId, expedition, cost ({coins, feathers}: what the next one costs), fullFare ({coins, feathers}: the data fare), revisit (complete: the lower fare), durationMs, guidePrice ({trinkets}), guideDurationMs, found: [speciesId], missing: [speciesId], newBirdSure (the next one is sure to bring a new bird), clues, pityClues, pityAt (clues that make the legend certain: one fewer with its gear), gearPity (its gear is owned), signGame, lead, leadPerClue (1.30.0: tracking points held toward the next clue), clueNotes ([text]: the diary notes of the clues held; **every** note once the legend is found, so a player whose luck or trail cam skipped some pages can still read them), footage ([{speciesId, coins, feathers}] in display order: what a repeat sighting of each bird pays), legend, legendFound, complete, trips, unlockTrips, available, reason, affordable, guideAffordable}`; `reason` is `null`, `'expeditions_locked'`, `'trip_in_progress'` (a regular trip is out), `'expedition_in_progress'` (an expedition is out), `'notes_unopened'` (field notes waiting) or `'cannot_afford'` |
| `expeditionChances(state, expeditionId, guide?)` | `null` for an unknown id, else one row per bird in display order: `{speciesId, bird, legend, found, base, gear (camera item id or null), gearOwned, gearMult, guide, guideMult, clues, clueBonus, pityAt (legend row: clues that make it certain; null elsewhere), gearPity (legend row: its gear is owned, so pity comes a clue sooner), pity, chance, footage ({coins, feathers}: what a repeat sighting pays)}`. Use it for "the trail cam helps here" and to show the odds a guide would give. These are the rolled odds; the new-bird guarantee comes on top. |
| `expeditionDuration(expeditionId, guide?)` | ms (rounded to 15 min; 0 for an unknown id) |
| `expeditionStatus(state, now?)` | `null` or `{expeditionId, expedition, startedAt, endsAt, remainingMs, progress (0..1), ready, guide, sightings, newSightings, signs (1.30.0: null where the place has no sign game, else {available, played, wrong, points, reason (null, already_tracked, expedition_over, legend_found), clues, lead, leadPerClue}; the round itself is signRound(expeditionId, startedAt, clues) in js/data/fieldsigns.js)}` (no count of finds still to come: that would be a spoiler) |
| `channelIncomeRate(state)` | ad money per hour; 0 unless a stream is live |
| `channelInfo(state, now?)` | `{started, canStart, name, subscribers, ratePerHour, unclaimed (the tip jar), cap (null), full (false), gearMult, footageHours, live, stage, streams, recapWaiting, nextMilestone: {subs, coins?, trinkets?, feathers?} \| null, milestonesReached, earned}` |
| `pantryInfo(state)` | `{level, name, desc, capacity, used, free, stock: [{seedId, units}], treats: [{treatId, count, max}], next: {level, name, desc, capacity, price, affordable} \| null}` |
| `seedSizes(state, seedId)` | `[{size, sizeId, units, price, perUnit, discount, locked, fits, affordable}]` (`[]` for mixed seed); `fits` = room in the pantry |
| `seedPrice(seedId, sizeId?, qty?)` | `{coins}` |
| `stageOptions(state)` | per stage: `{stage, stageId, unlocked, selected, subs, price, canUnlock, reason ('needs_subscribers' \| 'cannot_afford' \| null)}` |
| `setupInfo(state, stageId?)` | the crafting screen in one call: `{stage, rig, slots: [{index, layer, size, nooks, x, feature, vesselId, vessel, roof, spots, suits (vessel x layer)}], kit: [{vessel, owned, used, free, max, subs, price, canBuy, reason}], decor: [{decorId, decor, owned, price}], decorSpots: [{layer, x, decorId}], sign, locations: [{location, locationId, unlocked, selected, canUnlock, reason}], location, roofBirds (journal birds for the hopper roof)}` |
| `stageNeighbours(stageId, spot)` | the nooks next to a nook (see "The feeder cam") |
| `streamStyle(speciesId)` | `'ground' \| 'perch' \| 'cling'` |
| `spotX(stage, spot)` | legacy helper: an x position for a nook |
| `streamForecast(state, {stageId?, spots?, rig?, location?, advice?}, now?)` | the live forecast of an arrangement (default: the saved one): `{stageId, stage, spots, filled, units, treats, totalUnits, ready, missing, missingTreats, buyPrice, guests: [{speciesId, rarity, rate, perHour (birds/h), parties, flock, total, share, favourite}], perHour, onStage, peakOnStage, busy, busyWord ('mostly empty' .. 'packed'), estMs, busyMs, lasts: [ms \| null per dish], appeal, appealWord ('quiet' .. 'irresistible'), rareChance (rare guests expected over the run), clipChance, clipWord ('long shot' \| 'low' .. 'high'), estCoins, earn: {tips, ads, snack, clip}, foodCost, net, fans, fansPerHour, vsMixed: {coins, fans, ms, net, fansBase} \| null, bet: {coins, fans} ('up' \| 'down' \| 'same') \| null, value: {seed, treats, total} (list price of all the food), idleFoods, warnings: [{kind: 'idle' \| 'dead' \| 'loss' \| 'slow', text, food?}], mood, centrepiece, distinct, mixPairs, sameEdges, reason ('empty_layout' \| 'no_guests' \| null), tips: [string], rig (the rig it used), styles: {ground, perch, cling} (share of guests), crashes (critter visits expected), advice (with `advice: true \| 'food' \| 'heap' \| 'vessel'`)}` (see "Channel" and "The feeder cam"). `estMs` is honest: real runs land at about 0.8 .. 1.3x of it, and `estCoins` at 0.75 .. 1.3x (tested). |
| `streamInfo(state, now?)` | `null` when not live, else `{id, stageId, stage, startedAt, elapsedMs, spots: [{index, cell, units, left, pct} \| null], birds: [{id, speciesId, spot, at, landedAt, until, hopAt, pose}], viewers (wobbles a little every 7 s), peak, guestCount, guests, species, subs, coins (takings so far, snack fund and ad money included), snack, cost, clips, bestClip, appeal, perHour, estEndAt, remainingMs (until the seed runs out, or until it wraps up), wrapAt (null, or when it wraps up on its scraps), unitsLeft, log: [{t, k, sp, n?, spot?, food?, clip?, other?, crit?}], vessels, roofs, decor, location, sign, critter ({kind, spot, at, until} while one is at the buffet, else null), critters}` (the log is what the live chat replays after time away) |
| `streamFlock(bird)` | how many birds of a species can land together on the stage (1-4) |
| `streamPose(bird, now)` | `'fly' \| 'peck' \| 'perch' \| 'sing' \| 'fluff'` for a stream guest |
| `describeGrant(grant)` | `{sponsor, title, text}` ready to print |
| `grantProgress(grant)` | `{progress, goal, pct (0..1), done}` (footage grants in hours) |

Tab badges: `state.gifts.length` (porch), finished grants + an unseen stream recap (studio),
`state.trip && state.lastTick >= state.trip.endsAt` or `state.expedition && state.lastTick >= state.expedition.endsAt` (travel).

## Seasons and rare looks (v12, 1.11.0)

Data in `js/data/seasons.js`: `REGION_CLIMATE` (north / south / tropic), `SEASON_BY_MONTH`, `SEASON_NAMES`,
`MIGRANT_MONTHS` (12 weights per migrant, January first), `SEASON_LOOKS` (`{variant, fVariant?, label, who, months}`),
`SEASON_NOTES`, `RARE_LOOKS` (species whose rare look is not leucistic), `RARE_LOOK_DEFAULT`, `RARE_LOOK_NAMES`,
`RARE_LOOK_NOTES`. Months are UTC calendar months.

- **Season:** `seasonOf(regionId, t)`, `seasonInfo(regionId, t)` → `{id, name, climate, month, next: {id, name, at}}`.
  `nextEvent` wakes at each month boundary ('month'); if a migrant's weight changes, the next arrival is redrawn, so
  results do not depend on step size. `seasonTurned {regionId, season, from}` fires when the home season turns.
- **Migrants:** a migrant's rate is multiplied by `max(TUNING.season.straggler, weight)` (0.1) in the home pool, the
  stream pool, trip odds (`startTrip`, at the trip's start) and grant offers (only birds at 0.5 or more).
  `presenceOf(id, t)`, `seasonMultOf(id, t)`, `migrantInfo(id, t)` → `{here, away, months, from, to, back, leaves}`.
  `migrantBack {speciesId}` fires when a migrant lands in its months after more than `backAfterDays` (60) unseen.
- **Seasonal looks:** `lookOf(id, poseSeed, t)` returns the seasonal variant (`'w'`, `'e'`, the female's `'wf'`) in its
  months by a hash of the poseSeed (no RNG used); without `t` there is none (old callers). `visitorLook(v)` uses
  `v.arrivedAt`. `femaleLook(look)` is true for `'f'` and a female's seasonal look; the journal files `'wf'` as `f`
  (and as `wf`). Photos keep `look` and `season`.
- **Rare looks:** `rareOf(id, poseSeed)` rolls `TUNING.rare.chance[rarity - 1]` (1/2100, 1/1050, 1/470, 1/210, 1/100) by a
  hash of the poseSeed, never during the scripted opening; `rareLookOf(id)`. A rare visitor carries `morph`, stays
  `stayMult` (1.5) times longer and gives at least one feather. Events: `rareArrived {speciesId, visitorId, morph,
  first, leaveAt}`; `birdArrived` carries `morph`; `rarePhoto {speciesId, morph, reward}` on the first photo of the
  look (by hand or the trail cam): `photoCoins` (60) × the rarity coin and `photoFeathers` (2). `takePhoto` returns
  `rareFirst`. The journal entry's `rare` keeps the best photo of the look.
- **Recap:** the away recap adds `rareVisits [{speciesId, morph}]`, `migrantsBack [speciesId]` and `season` (counts as
  news). `birdStatus` adds `looks` (with the seasonal ones), `seasonLook`, `migrant`, `rareLook`, `rare`;
  `journalCompletion` adds `rare`, `rarePhotos`, `seasonLooks`, `seasonLookTotal`.
- **Pacing** (casual sim, 30 days): about 7 to 14 rare visits a month (2 to 3 a week, many while away), the first
  in days 1 to 10.

## Night and owls (v13, 1.15.0)

Monti, 2026-12-23: "Owls showing up at night might be a nice addition to the more boring night scenes."

- **The porch's clock:** `setTimeZone(state, offset)` (not an action; the store calls it at load and on every tick with
  `new Date(now).getTimezoneOffset()`) stores `tzOffset` and redraws the arrivals when it changes. `porchTime(state, t)`
  is the local band: `dawn` 5-8, `day` 8-17, `dusk` 17-20, `night` 20-5, or `null` with no clock. With no clock
  (`tzOffset` null: old saves before their first tick, and tests that never set it) the night rules are off and the
  game plays exactly as before. `nextEvent` wakes at each band change ('band') and redraws arrivals (memoryless, so
  the step size never changes results).
- **Day birds at night:** every day bird's rate is multiplied by `TUNING.night.dayShare` (0.1) in the `night` band.
  Seed still spoils and the gift pile still fills, so a casual player earns about 11% less by day 30 (see Pacing).
- **Night birds** (`bird.night: true`, `diet: []`): the six owls, one per region. They are not in `poolRates` but in
  `nightPool(state, t)`: rate = `visitsPerHour[rarity - 1] × night.draw (0.4) × share × (1 + likeBonus × liked) ×
  invite × reserve × fame (rarity 3+) × season`, where share is 1 at night, `night.twilight` (0.35) at dusk and dawn
  and 0 by day. They land on their own spot `'night'`, perches 0 and 1 (`night.perches`, the two railing ends), stay
  `night.stayMs` (15-35 min), take no seed and use no feeder seat; gifts, photos, keepsakes, grants and the journal
  treat them like any home bird. An owl is always `why: 'night'`.
- **The Owl Box** (`owl_box`, furniture, 70 trinkets): by day an owl that likes it may roost in it (`why: 'roost'`,
  share `night.roost` 0.15, stay `night.roostStayMs` 1-2.5 h, spot = the box's porch spot). `visitorPose` keeps a
  roosting owl mostly `sleep`; the porch draws only its face in the box's doorway (`OWL_BOX_DOOR`).
- **Colour forms:** `bird.forms` (`{variant, share, label, base, note}`, only the Eastern Screech-Owl: red, 0.35)
  makes `lookOf` return the variant for that share of visitors by a hash of the poseSeed (no RNG). The journal keeps
  `looks.r`; `birdStatus().looks` has the slot.
- **Helpers:** `birdNeeds` adds `night` (and `comesNow` follows the hour); `visitChances` gives owls `reason`
  `'daytime'` (wrong hour) or `'no_clock'`, `share` 0, and `perHour` from the night stay; `keepsakeOdds` counts an
  owl's visits per day over the night and twilight hours (`nightVisitsPerDay`) and gives it no food tip; `inviteInfo`
  reads owls from the night pool.
- **Pacing:** with tz 0 and the sim's 07:00 start, an Eastern Screech-Owl comes about 6 to 10 times a night and sits
  for about 25 minutes, so most nights have an owl on the railing for a few hours.

## The daily visit (v16, 1.32.0)

- `state.daily = {lastDay, day}`: the phone's calendar day that last paid (`localDay(state, t)`: whole days since 1970
  in `tzOffset`, UTC while that is unknown) and which day of the week it was (1..7, 0 before the first).
- `actions.checkIn` (no payload): the first call on a new calendar day pays `TUNING.daily.rewards[day - 1]` and emits
  `dailyReward {day, reward, restarted}`. `day` is the last one + 1 when that was yesterday (after 7: 1, a new week),
  else 1 (`restarted` when a day was skipped). Fails `no_home`, `too_soon` (before `openingUntil`), `already` (today, or
  a day before the last one paid: a clock put back). The shell calls it while the game is in view
  (`js/screens/daily.js`); the engine never calls it by itself, and `tools/sim.mjs` does not.
- `dailyInfo(state, now?)`: `{day, paid, rewards, next: {day, reward}, opensAt}` for the card.
- Rewards: 25 coins, 100 coins, 1 feather, 150 coins, 1 feather, 200 coins, 5 feathers (7 feathers a week).

## Rare bird chases and the observatory (v15, 1.31.0)

Data: `js/data/chases.js`. `CHASES` (22 entries `{id, speciesId, regionId, viewId, months, feathers, form?, where,
why, homeText?}`: a bird we already have, a place that is not its own, the real months it turns up there, the first-find
feathers 3..6, an optional look such as the junco's `'s'`), `CHASE_BY_ID` and `OBSERVATORY_LEVELS` (6 x `{level,
name, note}`).

State: `state.chases = {reports: [{id, chaseId, postedAt, expiresAt}], nextReportAt (null until unlocked), far:
{[chaseId]: {firstAt, finds, accepted, acceptedAt, photo}}, dips: {[chaseId]: n}, log: [{chaseId, startedAt,
endedAt, lengthId, tip, found, early}] (last 60), observatory: 0..6}`. A chase stay is an ordinary stay
(`trip.kind 'stay'`) with `trip.chase = {reportId, chaseId, speciesId, tip, chance, sure, showAt, foundAt}`.
A visitor that is the wanderer carries `wanderer` (the chase id) and, for a chase with a `form`, `form`;
`visitorLook(v)` returns `v.form` first. A photo of it gets `far` (the chase id).

Rules:
- Unlocked when `stats.trips >= 5` (`chasesUnlocked`). `chaseClock` sets `nextReportAt = t + firstReportMs`
  (6 h) the first time it sees the game unlocked (top of `advance`, after a stay ends, and in `migrate`).
- `chaseReport` (at `nextReportAt`): schedules the next one (`reportGapMs` 4..8 days x (1 - 0.08 x level)), then,
  if fewer than `chaseMaxOpen` (2, +1 at levels 3 and 6) are open, picks from `chaseCandidates(state, t)`: chases
  of any species at any place, home included (news comes from anywhere), whose `months` hold this month, with no open report or
  chase of that species. A pair not yet on the "Far from home" list weighs 2, else 1. The report lasts `reportMs`
  2..4 days + 0.5 day per level. `chaseExpire` drops it at `expiresAt` (`chaseGone`). `moveHome` drops reports of the new home and the old home's home reports.
- A report at home (`home: true, showAt, foundAt`): at posting, `rnd` < `home.chance` (0.6) + 0.02 x level decides
  if it shows and `showAt = byDay(t + (expiresAt - t) x U(0.02, 0.5))`. `homeWander` (at `showAt`): away (a stay or
  expedition) retries in `awayRetryMs` 30 min; else it lands like a chase wanderer (`makeRoom` if full), first time
  per report `wandererFound {home: true}` with `home.firstFeathers` 2 (or `repeatFeathers` 1 if on the list), and
  leaving schedules a return in `home.returnMs` 2..5 h (daylight) while the report is open. A record photo at home
  pays `home.recordFeathers` 2. A wanderer, at home too, is journaled as a sighting (`seenAway`, `awayVisits`), never
  a home visit (no keepsake, no home list). `startChase` refuses it (`home_region`). Rows carry `home`, `homeFound`,
  `recordFeathers`.
- `chaseChance(state, report, lengthId, tip, now)`: `chance[len]` (3h 0.55, 1d 0.8) x (1 - 0.3 x age share) +
  0.2 with a tip + 0.02 per level, capped at 0.97; 1 when `dips[chaseId] >= 2`; 0 when `chaseInDark` (a chase that
  would be over before first light, by `porchTime`; no night rules while the time zone is unknown).
- `chasePrice(state, report, lengthId, tip)`: `stayPrice` + round5(350 + 100 x `tripDistance`) (+
  `chaseTipCoins` = round5(300 x (1 - 0.1 x level))). null for a length chases don't offer or a report at home.
- `startChase` refuses a length that `chaseInDark` (`dark`), then pays, starts the stay (`beginStay`, shared with `startTrip`), and draws two numbers every time (the
  roll and the arrival share, so a tip never reshuffles the rest): if it shows, `showAt = now + min(len, showCapMs) x
  U(0.05, 0.5)` (`firstShowAt`: a time at night moves to first light + `dawnMs` 40 min; if that is after the stay,
  a share of the light left before dark). The report is used up.
- `chaseShow` (at `showAt`): lands the bird with phase `'chase'` (no rare plumage, not added to the stay's `seen`,
  no journal look tile for its `form`), stays 35..70 min. If every seat is taken, the commonest ordinary visitors
  (not a wanderer, rare look or owl) leave to make room, up to 3 (`makeRoom`); if one of its kind is already there
  it tries again 10 minutes later (near the end, halfway to the end; moved to first light at night). The first showing of the chase is the
  find: `far[id].finds++`, dips cleared, `chaseFindFeathers`: `feathers` x `firstMult` (2) on a first find, else
  max(`repeatMin` 3, round(fare / `repeatPerCoins` 150)), + `feathersPerLevel` x level, event `wandererFound`; every showing gives `wandererArrived {again}`. When it leaves (not because the stay
  ended) it comes back in 60..150 min, moved to first light if that falls at night, if that is before the stay ends.
- `chaseOnPhoto` (from `takePhoto` and the trail cam): keeps the best photo on `far[id].photo`; a photo of 3 stars
  or more accepts the record once: +5 feathers, `recordAccepted`.
- `endChase` (from `endStay`, full or early): a miss adds a dip at the end of the stay, or going home once
  its hours are over (`noSign`); going home earlier adds none, a find
  clears them; logs it; `chaseOver {found,
  first, accepted, dips, sureNext}`; the trip log row gets `chaseId` and `chaseFound`, `tripHome` gets `chase`.

| Action | Payload | Returns | Errors |
| --- | --- | --- | --- |
| `startChase` | `{reportId, lengthId: '3h' \| '1d', tip?, setup?: 'bare' \| 'home'}` | `chaseId`, `cost`, `price`, `lengthId`, `tip`, `chance`, `sure`, `endsAt` | `no_home`, `unknown_report` (gone or lapsed), `home_region`, `trip_in_progress`, `expedition_in_progress`, `unknown_length`, `dark` (over before first light), `cannot_afford` (+`price`) |
| `sponsorObservatory` | `{}` | `level`, `price` (`{coins, feathers}`) | `no_home`, `chases_locked` (+`trips`, `need`), `max_level`, `cannot_afford` (+`price`) |

Events: `chaseReported {reportId, chaseId, speciesId, regionId, expiresAt}`, `chaseGone`, `chaseStarted`,
`wandererFound {chaseId, speciesId, regionId, visitorId, first, reward}`, `wandererArrived {..., leaveAt, again}`,
`recordAccepted {chaseId, speciesId, regionId, quality, reward}`, `chaseOver`, `observatoryUpgraded {level, name,
price}`. `birdLeft` carries `wanderer` for the wanderer. The away recap adds `chaseReports`, `wanderers` and
`records`.

Helpers: `chasesUnlocked`, `chaseCandidates`, `chaseChance`, `chasePrice`, `chaseTipCoins`, `chaseStatus(state,
now)` (for screens: `{unlocked, tripsNeeded, reports: [row], nextReportAt, quiet, farCount, total, dips, ...}`, a
row has `lengths` with prices, chances and tip-off variants, `firstFind`, `feathers`, `sure`, `available`,
`reason`, `accepted`, lengths' `dark`; plus `anyEver`: some chase could ever be about for this player),
`farFromHome(state, speciesId?)`, `chaseOfTrip(state)` (+ `noSign` once a miss is past its hours), `chaseInDark`,
`observatoryNext`, `observatoryInfo` (effects include `findBonus`). On a finished place the souvenir pays back only
the stay's part of a chase fare.

Tuning (`TUNING.chase`): unlockTrips 5, firstReportMs 6 h, reportGapMs 4..8 d, reportMs 2..4 d, maxOpen 2, lengths
3h and 1d, notice {base 350, perDist 100}, chance {3h 0.55, 1d 0.8}, stale 0.3, tip {coins 300, chance 0.2},
chanceMax 0.97, sureAfterDips 2, firstMult 2, repeatPerCoins 150, repeatMin 3, recordFeathers 5, recordQuality 3, showMs 0.05..0.5, showCapMs
24 h, stayMs 35..70 min, returnMs 60..150 min, seatWaitMs 10 min, dawnMs 40 min, logMax 60, observatory {feathers [15, 30, 50, 75,
105, 140], coins [1500, 3000, 5000, 8000, 12000, 18000], gapPerLevel 0.08, dayPerLevel 0.5 d, chancePerLevel 0.02,
tipPerLevel 0.1, feathersPerLevel 1}. Tested in `tests/chases.test.js`.

## Expeditions

Monti, 2026-12-22: "destinations that aren't tied to regional start locations but you can try to find extremely rare
birds". An expedition is a travel-only place (`js/data/expeditions.js`: `EXPEDITIONS`, `EXPEDITION_BY_ID`,
`EXPEDITION_BIRDS`, `EXPEDITION_BIRD_BY_ID`). It is never a home choice. Its birds are **not** in `BIRDS`: they never
visit the porch or the livestream, never go on the home list, into `state.journal`, grants, reserves or `tripLog`, and
`journalCompletion` does not count them. They live in their own state (`expedition`, `expeditions`, `expeditionLog`).

The first expedition is `hokkaido_marsh`, "Hokkaido Winter Marsh" (eastern Hokkaido in winter: the Kushiro marshes and
the crane sanctuary, and a fish-owl hide by a stream on the Shiretoko Peninsula). Fare 500 coins + 1 feather (every
time until complete; 250 coins and no feather once complete), 8 h (4 h 45 min with a guide), guide 60 trinkets. Its
birds, base find chance, the camera gear that helps and what a repeat sighting pays:

| Bird | find | gear | footage fee |
| --- | --- | --- | --- |
| Blakiston's Fish Owl (the legend) | 0.04 | trail cam | 150 coins + 1 feather |
| Red-crowned Crane | 0.9 | — | 15 |
| Whooper Swan | 0.8 | — | 20 |
| Steller's Sea Eagle | 0.6 | zoom lens | 25 |
| Crested Kingfisher | 0.3 | tripod | 45 |
| Ural Owl | 0.25 | parabolic mic | 55 |

(Loop 3: the sea eagle went from 0.45 to 0.6, since it is near-certain on the winter boats off Rausu; the kingfisher
and the Ural owl stay the hard commoners. The fish owl went from 0.06 to 0.04: see the odds below.)

The second expedition is `andes_antpitta_farm`, "Andean Antpitta Farm" (2026-12): a cloud-forest journey along the
Andes, from the Paz family's farm near Mindo in northwest Ecuador (Refugio Paz de las Aves: worm-fed antpittas, with
the Giant Antpitta "Maria", and an Andean Cock-of-the-rock lek at dawn) south to Tapichalaca (the Jocotoco Antpitta,
fed the same way) and over the border to the Huembo reserve in northern Peru (the Marvelous Spatuletail at the
feeders). Fare 650 coins + 1 feather (325 coins and no feather once complete), 9 h (5 h 30 min with a guide), guide
70 trinkets. The same rules; only the data differ:

| Bird | find | gear | footage fee |
| --- | --- | --- | --- |
| Marvelous Spatuletail (the legend) | 0.04 | tripod | 150 coins + 1 feather |
| Andean Cock-of-the-rock | 0.9 | — | 15 |
| Giant Antpitta | 0.75 | — | 20 |
| Sword-billed Hummingbird | 0.55 | trail cam | 25 |
| Jocotoco Antpitta | 0.3 | parabolic mic | 45 |
| Plate-billed Mountain-Toucan | 0.25 | zoom lens | 55 |

(The lek is near-certain at dawn; Maria comes to the worms most mornings; the swordbill is filmed on the
passionflowers; the Jocotoco is harder, and the mountain-toucan is uncommon. Before completion the best footage is
150 + 55 + 45 + 25 + 20 = 295 < 650 coins.) Every id (place, birds, keepsakes, souvenir `carved_hummingbird_gourd`) is
unique across every place and `BIRDS` (tested). Each place keeps its own record in `state.expeditions`; an older v11
save gets a blank record for a new place from `migrateExpeditions` (it builds one per `EXPEDITIONS` entry), with no
version bump. The porch gives each place's souvenir its own spot on the rail (`SOUV_X + index x SOUV_STEP` in
`js/screens/porch.js`, by `EXPEDITIONS` order). The screens' words for a legend still in the dark are per place
(`legendWords(expeditionId)` in `js/screens/xwords.js`), and so are the slot hints (`HINTS`) and short names (`shortName`).

The third expedition is `nz_sanctuary_island`, "New Zealand Sanctuary Island" (2026-12): predator-free islands and
sanctuaries down the length of New Zealand, from Tiritiri Matangi in the Hauraki Gulf (takahē by the lighthouse, hihi
at the sugar-water feeders) and a kiwi night walk at Tāwharanui north of Auckland, over Arthur's Pass (kea) to Ulva
Island off Stewart Island / Rakiura (kākā), and last a volunteer stint with Kākāpō Recovery on Whenua Hou / Codfish
Island, which only permitted staff and volunteers may land on (Ngāi Tahu and DOC have run Kākāpō Recovery together
since 1995; the first clue says so) (the kākāpō as a rostered nest-minder, at night). Fare
800 coins + 1 feather (400 coins and no feather once complete), 10 h (6 h with a guide), guide 80 trinkets. The same
rules; only the data differ:

| Bird | find | gear | footage fee |
| --- | --- | --- | --- |
| Kākāpō (the legend) | 0.04 | parabolic mic | 150 coins + 1 feather |
| Takahē | 0.9 | — | 15 |
| Hihi | 0.75 | — | 20 |
| Kākā | 0.55 | zoom lens | 25 |
| Kea | 0.4 | tripod | 35 |
| North Island Brown Kiwi | 0.25 | trail cam | 55 |

(The takahē graze in the open by the Tiritiri lighthouse; the hihi come to the feeders most days; the kākā are up in
the Ulva canopy; the kea are likely at Arthur's Pass village and Death's Corner, though they come and go with the
weather; the kiwi is a
night-walk bird, hence the trail cam; the kākāpō's boom is what the parabolic mic is for. Before completion the best
footage is 285 < 800 coins.) The names are the ones New Zealanders use, with macrons. The kākāpō's scientific
name is `Strigops habroptilus`, the spelling of the New Zealand checklist (Birds New Zealand 2022) and NZ Birds Online
(the 2023 Bulletin of Zoological Nomenclature note holds it is the valid one); IOC and eBird spell it `habroptila`.
No keepsake is a native bird's feather (holding one needs a permit in New Zealand); the souvenir `carved_rimu_kakapo`
is a volunteer's whittled kākāpō from an old rimu floorboard, deliberately not pounamu or a Māori design (tested). Its
porch spot is the third on the rail (`SOUV_X + 2 x SOUV_STEP`, about 0.38 of the design box), still well left of the
feeder (tested).

**Rules.**

- **Unlock:** after `unlockTrips` (5) finished regular trips (`stats.trips`). Expeditions do not count as trips.
- **One slot:** expeditions share the single trip slot. `startExpedition` fails with `expedition_in_progress`
  (+`expeditionId`) while an expedition is out and `trip_in_progress` while a regular trip is out; `startTrip` fails
  with `expedition_in_progress` while an expedition is out. `tripOptions` and `expeditionOptions` rows give the same
  two reasons. Open invitations (`invite.max`) do **not** block expeditions.
- **Price** (`expeditionOptions` `cost`): the full fare (`{coins, feathers}`) every time until the place is complete,
  the first expedition included (loop 3 dropped loop 2's "first one costs no feather": it saved one feather and added a
  code path), plus the guide's trinkets with a truthy `guide`. A **completed** place can be **revisited** for
  `revisitCoinShare` (half) of the coins and no feather (the guide still costs its trinkets). There is no
  `expedition_complete` refusal. Everything paid is kept in `expedition.cost`.
- **The whole outcome is rolled at the start** (deterministic, from `state.rng`): one draw per bird in display order.
  A bird's chance is `min(maxChance 0.95, find x gearMult 1.4 if its gear is owned x guide findMult 1.6 if guided)`; the
  legend's is `min(0.95, (find + clues x clueBonus 0.02) x the same multipliers)`, and **certain** once
  `clues >= pityAt`: `pityClues` (7), or `pityClues - gearPity` (6) when the legend's own gear (the trail cam) is owned.
- **A new bird every time** while any non-legend bird is missing: if no missing non-legend bird rolled, one is added
  (weighted by `find`). Once the non-legend birds are all found and nothing rolled, one non-legend bird is added anyway
  (weighted by `find`), so an expedition is never empty-handed. The legend never comes from these: it keeps its own
  clue/pity path. The found birds are shuffled and revealed at moments spread over the expedition like trip sightings
  (`expeditionSighting`), then `expeditionReady` at `endsAt`. `clue` is set when the legend was not rolled and has not
  been found before.
- **`finishExpedition`** (once `now >= endsAt`): reveals anything left, records first finds (`found[id] = now`) and
  gives each newly found bird's keepsake; each **repeat sighting** (a bird found on an earlier expedition) pays a
  **footage fee by rarity**: `round5(footageK / find)` coins (`footageK` 14: crane 15, swan 20, sea eagle 25,
  kingfisher 45, Ural owl 55), and the legend's re-sighting pays `legendFootage` (150 coins + 1 feather). The fee
  uses the base `find`, so gear and guides change how often a bird is filmed, not what its footage is worth. Not a
  coin farm: **on average a revisit never pays back its fare** for any gear or guide setup, valuing a feather
  generously at 500 coins and leaving the guide's trinkets out (tested on a fixed 400-seed sample per setup; numbers
  below). A single lucky revisit can beat it (every bird including the fish owl: 310 coins + 1 feather), which is the
  point. Before completion at least one bird is still unfound, so the best case is 150 + 55 + 45 + 25 + 20 = 295 <
  500 coins and at most the 1 feather the fare cost (tested for every expedition). A clue is added if `clue` (max
  `pityClues`; clues go back to 0 once the legend is found), with its **diary note**: the nth clue gets the legend's
  `clues[n - 1]` (`clueIndex`, `clueText` in the result and the `expeditionFinished` event; `expeditionOptions` lists
  the notes held as `clueNotes`, and every note once the legend is found). The legend has `pityClues` (7) notes, one
  for every clue a player can hold. The legend's first find gives its
  **souvenir** (a purely decorative porch keepsake, `souvenir: {id, name, note}` on the bird) and `legendFeathers` (3);
  finding the last bird of the expedition sets `completedAt` and gives `completeFeathers` (5). Both feather rewards come
  once. `trips` goes up and the expedition is logged in `expeditionLog` (the latest `logMax` 60 are kept).
- **Field notes (screens loop 3).** `finishExpedition` also keeps its result in `state.expeditionNotes` (plus `finishedAt`,
  `trips` and `prevClues`, the clues held before it), and `seenExpeditionNotes` clears it. Everything is still given
  by `finishExpedition` at once (the purse, the records, the log); the notes only **tell**, so the screens can keep the
  homecoming a surprise until the player opens them, and an app kill with the notes up (or the legend still in the
  dark) brings them back on the next visit. The next `finishExpedition` replaces notes nobody opened. The screens
  show the game as it was before the notes until they are opened (`beforeNotes` in `js/screens/xwords.js`: the
  notes' coins and feathers taken off the top bar, their first finds, keepsakes, souvenir, completion and the log line
  taken back, clues back to `prevClues`); that is display only.
- **Odds (measured, 10,000 games each, `finishExpedition` until complete; loop 3).** No expedition comes home with
  nothing: every one brings a new bird or a clue (none of the measured expeditions brought neither). The ones without a new bird are
  the legend hunt after the other five are found; each gives a clue and now pays footage fees.

  | | new bird | legend: median / 90th / worst (on the 1st) | all six: median / 90th / 99th / worst (mean) | a revisit: average return vs fare |
  | --- | --- | --- | --- | --- |
  | no gear, no guide | 59.0% | 7 / 8 / 8 (3.9%) | 7 / 8 / 8 / 8 (6.28) | 78 coins + 0.04 feathers vs 250 coins |
  | trail cam only | 67.3% | 6 / 7 / 7 (5.5%) | 6 / 7 / 7 / 7 (5.42) | 81 coins + 0.06 feathers vs 250 coins |
  | every camera, no guide | 61.0% | 6 / 7 / 7 (5.5%) | 6 / 7 / 7 / 7 (5.32) | 97 coins + 0.06 feathers vs 250 coins |
  | no gear + guide | 55.1% | 5 / 8 / 8 (6.3%) | 5 / 8 / 8 / 8 (5.37) | 110 coins + 0.07 feathers vs 250 coins + 60 trinkets |
  | every camera + guide | 57.5% | 4 / 7 / 7 (8.9%) | 4 / 7 / 7 / 7 (4.54) | 132 coins + 0.09 feathers vs 250 coins + 60 trinkets |

  ("new bird" is the share of expeditions, until completion, that brought at least one first find.)

  The Andean Antpitta Farm, measured the same way (2026-12, 10,000 games each; its legend's gear is the tripod):

  | | new bird | legend: median / 90th / worst (on the 1st) | all six: median / 90th / 99th / worst (mean) | a revisit: average return vs fare |
  | --- | --- | --- | --- | --- |
  | no gear, no guide | 59.9% | 7 / 8 / 8 (3.9%) | 7 / 8 / 8 / 8 (6.30) | 76 coins + 0.04 feathers vs 325 coins |
  | tripod only | 68.3% | 6 / 7 / 7 (5.5%) | 6 / 7 / 7 / 7 (5.43) | 78 coins + 0.06 feathers vs 325 coins |
  | every camera, no guide | 62.0% | 6 / 7 / 7 (5.5%) | 6 / 7 / 7 / 7 (5.34) | 95 coins + 0.06 feathers vs 325 coins |
  | no gear + guide | 55.6% | 5 / 8 / 8 (6.3%) | 5 / 8 / 8 / 8 (5.39) | 108 coins + 0.07 feathers vs 325 coins + 70 trinkets |
  | every camera + guide | 57.5% | 4 / 7 / 7 (8.9%) | 4 / 7 / 7 / 7 (4.54) | 132 coins + 0.09 feathers vs 325 coins + 70 trinkets |

  The legend's odds match Hokkaido's (same base chance, clue bonus and pity); a revisit there pays back even less of
  its larger fare. No expedition brought neither a new bird nor a clue.

  New Zealand Sanctuary Island, measured the same way (2026-12, 10,000 games each; its legend's gear is the parabolic
  mic):

  | | new bird | legend: median / 90th / worst (on the 1st) | all six: median / 90th / 99th / worst (mean) | a revisit: average return vs fare |
  | --- | --- | --- | --- | --- |
  | no gear, no guide | 58.2% | 7 / 8 / 8 (3.9%) | 7 / 8 / 8 / 8 (6.29) | 76 coins + 0.04 feathers vs 400 coins |
  | parabolic mic only | 66.6% | 6 / 7 / 7 (5.5%) | 6 / 7 / 7 / 7 (5.42) | 79 coins + 0.06 feathers vs 400 coins |
  | every camera, no guide | 59.8% | 6 / 7 / 7 (5.5%) | 6 / 7 / 7 / 7 (5.33) | 95 coins + 0.06 feathers vs 400 coins |
  | no gear + guide | 53.2% | 5 / 8 / 8 (6.3%) | 5 / 8 / 8 / 8 (5.38) | 110 coins + 0.07 feathers vs 400 coins + 80 trinkets |
  | every camera + guide | 54.3% | 4 / 7 / 7 (8.9%) | 4 / 7 / 7 / 7 (4.51) | 133 coins + 0.09 feathers vs 400 coins + 80 trinkets |

  The legend's odds are the Andes' (same base chance, clue bonus and pity). The kea is easier than the Andes' fourth
  bird (0.4, after a New Zealand birder's review: kea are likely at Arthur's Pass), so slightly fewer expeditions
  bring a new bird once it is found early. A revisit pays back the least of the three. No expedition brought neither
  a new bird nor a clue.

  At Hokkaido, loop 2's legend
  came on a schedule (pity on the 5th expedition, median 4, the same expedition that completed the set). Loop 3 made it
  rarer: `pityClues` 4 -> 7, `clueBonus` 0.08 -> 0.02 and the fish owl's `find` 0.06 -> 0.04. The asked-for 0.06 /
  0.03 measured 6 / 8 / 8 with no gear but only 5 with the trail cam and 4 with every camera and a guide; 0.04 / 0.02
  keeps the no-gear median at 7 and moves each geared setup up one. With every camera and a guide the median is
  still 4 (mean 4.45): the guide's 1.6x applies to the legend too, which is what makes it worth hiring for the hunt.
  The five commoners still come in five expeditions at most, so the set now waits on the legend: the 1-3 expeditions
  after the commoners bring a clue each and footage fees rather than a new bird (hence the lower "new bird" share).
  Measured with a throwaway script that skips the porch between start and finish (the outcome is rolled at the
  start); the tests check the same bounds on played games.
- Expedition bird ids, keepsake ids and souvenir ids are unique across the game (tested).

**Economy (measured with `tools/sim.mjs` bots, loop 3, 2026-12-22, seeds 1-8).** `tools/sim.mjs` does not play
expeditions (its bots never start one), so these numbers come from its bots' porch economy, read through its `check`
hook at the moment of the 5th trip; nothing in them depends on expedition tuning. The 5th trip comes on day 2.6-3.5
for the casual bot (day 2.2-2.4 obsessive, day 7.5-11.5 neglectful). By then the casual bot has earned 1,660-2,490
coins and 3-7 feathers in all (90-320 coins and 1-5 feathers in hand) and earns about 880-1,660 coins and 0-4 feathers
in the next 24 hours, so an expedition is about half a day's coins and one of the day's feathers. A player who banks
everything from the unlock on (hand + earnings since) can pay the full first fare (500 coins + 1 feather) on day
3.0-4.0 casual, 2.4-2.5 obsessive, 9.5-12.5 neglectful; neglectful bots earn very unevenly by then (20-1,040 coins in
a day), so for them an expedition is about a day's coins or more. The camera gear that helps (tripod 8, trail cam 12,
zoom lens 20, parabolic mic 26 feathers) comes later, so the odds improve as the porch grows. With loop 3 the first
expedition costs its feather again (as in loop 1), and footage fees do not touch the first expedition, so no bot
number depends on the loop 2 or loop 3 changes. A bot that plays expeditions has not been written: the time to
complete Hokkaido in days (7 expeditions at the median, each 8 h of the shared travel slot plus saving for the fare)
is not measured.

## Grants

| `type` | `params` | `goal` | Progress | Reward |
| --- | --- | --- | --- | --- |
| `log_visits` | `{speciesId}` (an enabled, reachable home-list bird) | 8 / 6 / 4 / 3 / 2 visits by rarity | each arrival of that species | `45 x rarityCoin x scale` coins + 6 trinkets (rarity 1-2) or 1 feather (rarity 3+) |
| `photo_group` | `{group: {kind: 'any' \| 'region' \| 'size' \| 'diet', value}}` | 2-4 different species | each new species of the group photographed (trail cam counts); `grant.species` lists them | `35 x goal x scale` coins + 1 feather (goal 3+) or 8 trinkets |
| `quality_photo` | `{minQuality, minRarity}` | 1 | a photo with at least those stars of a bird at least that rare | `40 x (minQuality - 1) x scale` coins + 2 feathers (4+ stars) or 1 |
| `footage` | `{hours}` (2-5) | `hours` in ms | time on air (a stream live) with a guest on the stage | `30 x hours x scale` coins + 1 feather (4+ h) or 5 trinkets |

`scale = 1 + homeList.length / BIRDS.length` (49). What "achievable" means, exactly (tested):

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
| `tray_feeder` | Tray Feeder | starter | capacity 90, perches 2, draw 1, accepts mixed_seed, sunflower, mealworms |
| `tube_feeder` | Tube Feeder | 200 coins | capacity 120, perches 3, draw 1.1, accepts mixed_seed, sunflower, nyjer |
| `suet_cage` | Suet Cage | 380 coins | capacity 120, perches 2, draw 1.05, accepts suet_cake |
| `fruit_spike` | Fruit Spike | 450 coins | capacity 110, perches 2, draw 1.05, accepts orange_halves, mealworms |
| `nectar_feeder` | Nectar Feeder | 520 coins | capacity 120, perches 3, draw 1.05, accepts nectar |
| `hopper_feeder` | Hopper Feeder | 820 coins | capacity 180, perches 4, draw 1.2, accepts mixed_seed, sunflower, mealworms |

Since 1.32.0 (save v16) every feeder holds half what it did (Monti 2026-12-31: "Rather than cap the AFK time, maybe we
reduce how much time a full feeder gives"): a tray of free seed filled at 8 AM runs out in the evening, about 9 to 10
hours, where it lasted about a day before.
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

Livestream catalogue (also in `js/data/items.js`): every seed has `show: {hype, tips, clip, bite, pay, mood}`
(multipliers for a stream, and `pay` = snack-fund coins per unit a guest eats; see "Channel"). `SEED_SIZES` / `SIZE_BY_ID`: bag 100 units list price, sack 500
units 15% off, crate 2,000 units 30% off (`pantryLevel: 2`). `PANTRY_LEVELS`: `{level, name, desc, capacity,
price}` 600 / 1,500 / 4,000 / 10,000. `STREAM_TREATS` / `TREAT_BY_ID` (`STREAM_TREAT_MAX` 9 each): Seed Bell
30c (mixed, sunflower, nyjer eaters; 36 units, pay 1.4), Fruit Wreath 45c (orange, nectar; 35, pay 2.3), Grub Log 55c
(suet, mealworms; 40, pay 2.4), each with its own `show` (v7 made them smaller so one bird at a time can finish them
in a typical stream: a treat with less than 60% left at the end is used up); v8 adds the Peanut Wreath 38c (sunflower and
suet eaters; 36 units, pay 1.9, cheery). `STREAM_STAGES` / `STAGE_BY_ID` (v8, slots simplified in v9): `{id, name, desc, scoop, subs, price, viewers,
slots: [{layer, size, nooks, x, v (default vessel), feature}], decor: [{layer, x}], n, spotSlot, spotNook, slotSpots, centre}`
(`cols` / `rows` are gone). `STREAM_VESSELS` / `VESSEL_BY_ID` (`{id, size, name, material, price, subs, suits, charm, desc,
starter?, roof?}`; `VESSEL_MAX` 4 of each): big Bark Canoe (starter), River-Stone Dish 60c, Sleeping Fox 220c + 10t,
Walnut-Shell Row 380c, Pinecone Hedgehog 650c + 20t, Stone Turtle 1,200c + 2f; small Tipped Clay Pot (starter),
Carved-Bird Hopper 45c, Coconut Cup 70c, Big Scallop Shell 120c + 5t, Willow Owl 400c + 15t, Stone Frog 700c + 20t,
Gourd House 1,600c + 2f (each also needs a few fans: 8 .. 1,500). `STREAM_DECOR` / `DECOR_BY_ID`, `STREAM_LOCATIONS` /
`LOCATION_BY_ID`, `STREAM_CRITTERS` / `CRITTER_BY_ID`, `STREAM_STYLES`, `STREAM_STYLE_OF`, `STYLE_WORD`, `STREAM_LAYERS`.

Porch spots: 3 to start; the 4th costs 120 coins + 15 trinkets, the 5th 450 coins + 40 trinkets, the 6th
1,100 coins + 80 trinkets + 3 feathers (porch growth is a coin sink now that fares no longer climb).

## Tuning table (`E.TUNING`)

| Key | Value | Meaning |
| --- | --- | --- |
| `start` | 40 coins, 6 trinkets, 0 feathers | starting purse |
| `startSpots` / `spotPrices` | 3 / see Items | porch spots |
| `giftPileCap` | 360 | gifts that can wait (>= biggest feeder capacity / smallest bite) |
| `spoilPerHour` | 1 | seed units lost per hour |
| `night` | dayShare 0.1, draw 0.4, twilight 0.35, roost 0.15, perches 2, stayMs 15-35 min, roostStayMs 1-2.5 h | night and owls (v13), see "Night and owls" |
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
| `stream` | rate 2 / 1.6 / 0.6 / 0.6 / 0.6 by rarity; favWeight 1, sideWeight 0.65, treatWeight 1.4, treatPull 2.2, cluster 0.2; appeal 0.7 + variety 0.1 + mix 0.04 (max 0.4) + treat 0.12 + centre 0.25; rareVariety 0.08, rareTreat 0.1, rareCentre 0.4; nibble s4.5 m7 l9 an hour; drainPerHour 1.5; stay 3-8.5 min, shyStay 0.5, coolMult 0.5; hops every 35-95 s, 60%; firstGuest 15-45 s; quiet 2 h (x max(0.15, dishes left share^2)); max 20 h, 3 heaps; scraps: a quarter of the dishes (at least 1) left -> wrap up 45 min later; tip 0.075 / tipRootDiv 200; adPerRootSub 0.03; snack fund = show.pay a unit eaten; subs 0.2; viewers 3 + 1.6 sqrt(fans), +0.06 per bird; squabble 0.04, x1.6 mixed; clipCoins 2.5 / clipRootDiv 80; clipFeather (score-8)/18 max 0.5; treatBack 0.6; logMax 40; v8: charmMax 0.3, roofDraw 1.2, critter {firstMs 12 min, stay 50-120 s, bite 5, treatMult 1.4, score 5.5 + 0.7 per bird scared (max 11; 2.5 empty), calmMs 20 s}, rookie 1.2 until rookieFans 300, specialistDraw 2.5, specialistRare 6, shunDraw 0.3 (v9), prefillScoops 2 | the livestream (see "Channel") |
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
| `expedition` | unlockTrips 5, gearMult 1.4, guide {durationMult 0.6, findMult 1.6}, maxChance 0.95, clueBonus 0.02, pityClues 7, gearPity 1, footageK 14 (a repeat sighting pays round5(14 / find) coins), legendFootage {coins 150, feathers 1}, revisitCoinShare 0.5, legendFeathers 3, completeFeathers 5, logMax 60 | expeditions (fares, durations and guide prices are in `js/data/expeditions.js`; see "Expeditions") |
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

**Night and owls, 103 birds** (`node tools/sim.mjs casual 40 1 eastern_backyard`, the sim now sets tz 0, 2026-12-23,
compared with main at 1.14.0, 97 birds, no night): home region complete day 7.2 (5.0); all 103 on the home list day
37.4 (97 birds: day 31.4); coins earned by day 30 63,118 (82,357), visits 8,838 (10,708). One seed only: an earlier
run at 91 vs 85 birds showed 11% fewer coins, this one 23%. Six more birds add about five days of trips. No tuning
was changed. Tests that check keepsake and pacing rules (not the calendar) switch seasons off, as the long-tail test
already did; the long-tail test now runs 70 days (the set closes between day 60 and 70).

**79 birds, second wave part 1** (same command, 2026-12-23): home region complete day 5.0 casual / 3.3 obsessive /
6.5 neglectful; all 79 on the home list day 26.6 casual (25.2 .. 27.6), 23.2 obsessive (22.2 .. 24.3), not reached
by neglectful in 70 days (as with 73); all keepsakes day 52.2 casual, 43.2 obsessive; every item day 18 casual. No
tuning was changed: six more birds cost well under a day on the roster, about six days on the keepsakes.

**1.6.0, 73 birds** (`node tools/sim.mjs all 70 1 eastern_backyard --runs 4`, 2026-12-22): home region complete day 4.2
casual / 4.0 obsessive / 6.5 neglectful (as before); all 73 on the home list day 26.2 casual (23.0 .. 26.4), 22.2
obsessive; all keepsakes day 46.2 casual, 42.0 obsessive; every item day 21 casual. No tuning was changed: the roster
simply takes about a week longer than with 49 birds (day 19-20). The tables below are the older 49-bird measurements.

`node tools/sim.mjs [profile|all] [days] [seed] [homeRegion] [--runs N]` plays the real engine with a
scripted player and prints a day-by-day timeline and milestone days. "day N" is the calendar day (day 1
is the day the game starts). Medians of 6 runs (homes rotate), current tuning (v4 save shape; invitations,
region-only fare steps and two-seat items). The three roster rows were re-measured with 49 birds (Carolina
wren added; `node tools/sim.mjs all 50 1 eastern_backyard --runs 6`); the other rows barely moved:

| Milestone | casual (4 check-ins/day, 3 min) | obsessive (every 45 min, 6 min) | neglectful (≤ 1 check-in/day) |
| --- | --- | --- | --- |
| first bird | 30-42 s | 30-42 s | 30-42 s |
| first purchase | 2 min | 2 min | 2 min .. day 2 |
| channel started | first minute | first minute | first minute |
| first trip started | 4.5 h (range 3 min .. 4.6 h) | 5 min (.. 1.4 h) | day 2 |
| home region: all its birds (8, or 9) seen at home | day 4.2 (range day 2.4 .. 6.2) | day 3.5 (2.2 .. 4.4) | day 4.5 (2.5 .. 6) |
| all 49 on the home list | day 19.0 (17.4 .. 20.0) | day 15.6 (15.3 .. 16.3) | 1 of 6 by day 50 (day 49) |
| all 49 seen at home | day 19.2 | day 15.7 | — |
| all 49 keepsakes | day 39.2 (36.4 .. 42.0) | day 34.0 (32.0 .. 39.0) | — |
| every item bought | day 25 | day 20 | — |
| gifts lost to a full pile | 0 | 0 | 0 |

Re-measured with the v6 livestream (flocks, hops, nibbling; `node tools/sim.mjs all 50 1 eastern_backyard --runs 4`):
casual roster day 20.6 (18.2 .. 21.4), all keepsakes day 37.2 (36 .. 40), every item day 21.6; obsessive roster day 16.6,
keepsakes day 39, every item day 21; neglectful as before
(no roster by day 50). The bots stream with `streamSetup` in `tools/sim.mjs`: unlock stages and pantry levels as
they can, put their best paid seeds in patches with mixed seed around them, a treat on the centre spot when rich,
buy sacks, go live with `autoBuy`, swap foods nobody at home eats for mixed seed, and (v7) go live with whichever of
the layout, the layout without its treat and plain mixed seed has the best forecast `net + 0.3 x fans`.

Coin sources, casual bot over 50 days, v6 (4 homes): gifts and grants as before, stream tips + ad money 33-44k,
fan milestones 6.8k; stream seed and treats cost 7-9k. The channel is 34-38% of coins gross and 30-33% net of
the seed it eats (about a third). Casual bots run ~75-85 streams in 50 days (streams are longer now: a busy
buffet lasts 12-16 h), reach 28-35k fans, the Garden Buffet or Woodland Banquet and the Potting shed or Seed barn.
Obsessive players get about half their coins from the channel (52-54% gross), neglectful ones about 30% gross /
22% net (their streams keep running while they are away). Opening the app shows 3.6 birds on the porch on average
(casual), the feeder is dry at almost no casual opening and at about half of a neglectful player's. Long quiet
stretches in the news only appear after the roster is complete (2-5 days around day 39+).

Re-measured with the v7 stream economy (snack fund, wrap-up on scraps, smaller treats; casual bot, 50 days, 6 homes,
seeds 1-2 each; `tools/sim.mjs` bots now compare their layout, the layout without its treat and plain mixed seed by
forecast `net + 0.3 x fans` and buy paper bags of paid seed whenever that bet wins): stream takings 41-51k (snack fund
22-27k, tips 8-10k, ads 6-8k, clip bonuses ~5k) + fan milestones 6.8-10.8k; the food the streams used up 12.5-15k.
The channel is 38-44% of coins gross and 31-37% net of its food (about a third); 11-20% of the coins of the first
5 days (it was mostly porch before). ~100 streams in 50 days (8-9 h each; about a third end on their scraps), 42-53k
fans, the Woodland Banquet by day 50. Obsessive: 44-45% gross / 38% net; neglectful: 31-34% gross / 25-27% net.
Roster day 18-19.4, every item day 19-32 (median ~22), all keepsakes median day 43-45 (range 34-51: wide; the same
harness with the stream paid the v6 way (no snack fund, v6 tips and ads) gives 41 (38-43), so the stream rework
does not move it materially).

Re-measured with the v8 feeder cam (vessels on two layers, locations, critters, the rookie boost, the trial-based
advice; casual bot, 50 days, Eastern Backyard, seeds 1-3; obsessive and neglectful seed 1). `streamSetup` in
`tools/sim.mjs` now also unlocks places when it has twice their price spare, buys the cheapest vessel card it can
(up to 2 of each) when it has three times the price spare, and takes the forecast's vessel advice. Casual: ~100
streams, takings 43-50k (snack fund 21-24k), food used 12-14k, so 33-37% of coins gross and 24-26% net; 45-56k fans;
Mossy Log day 2.4-6, Stump Spread day 14-23, Woodland Buffet day 27-32, Forest Banquet day 49-50; Woodland Edge day
12-24, Deep Forest day 33-36; about 2 critter visits a stream (1.9-2.3). The very first free stream on the Porch Step
(rookie boost) runs ~5.4 h and nets 38-49 coins with 30-37 fans (v7: about 25 coins). Obsessive: 41% gross / 30% net,
Banquet day 42, Deep Forest day 29. Neglectful: 23% gross / 16% net, Stump Spread day 24, Woodland Edge day 31.
Milestones from `node tools/sim.mjs all 50 1`: casual roster day 17.6, all keepsakes day 35 (measure.mjs runs: roster
day 18-18.4, keepsakes day 39-40), every item day 17-21; obsessive roster day 15-16, keepsakes 33-37.5.

Keepsakes against the home list, casual bot (`list/keepsakes`, 6 runs, homes rotate, measured with 48
birds; before this tuning they tracked the list one for one):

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
- New home-region birds reach old saves through `migrate`: every bird of `homeRegion` that is missing
  from `homeList` is appended (enabled, journal untouched). That is how an existing Eastern Backyard
  player gets the Carolina wren (the 49th bird) without a reset or a version bump; players with another
  home meet it on an Eastern Backyard trip like any other bird (tested in `tests/save-upgrade.test.js`).
- v4 -> v5 (the livestream): the old banked channel money becomes the tip jar (the larger of the saved
  `unclaimed` and what the old formula owed, so nobody loses coins); channel name, fans, milestones,
  footage and earnings are kept; the stage starts as the Seed Tray with every bigger stage the player
  already has the fans for unlocked free; the pantry keeps its seed and starts at Seed bins (level 1) if
  it held more than 600 units, else the Kitchen shelf; `treats` starts empty. Live, recap, layout and
  guestbook of a v5 save are sanitised on load (tested in `tests/save-upgrade.test.js`).
- v5 -> v6 (the busy stage: flocks, hops, nibbling): nothing to convert for the player; a stream on air keeps
  running. Its birds get an `id`, `landedAt` (= `at`) and `hopAt: null`; `seq`, `quietFrom`, `log` (empty) and
  `cost` (0) are added. Channel name, fans, jar, stages, layout, pantry and treats are untouched (tested).
- v6 -> v7 (the snack fund and the wrap-up on scraps): channel name, fans, milestones, jar, stages, layout, pantry and
  treats are untouched; a stream on air keeps running and gets `fed`, `snack`, `ads` (0: the snack fund pays from the
  upgrade on) and `scrapsAt` (null, or 45 min from loading when it is already down to its scraps). Older recap cards keep
  their shape (no snack/used/net; the studio shows them as before). Tested in `tests/save-upgrade.test.js`.
- v7 -> v8 (the feeder cam): channel name, fans, jar, stages, layout, pantry and treats are untouched. The channel
  gets a kit with the starter vessels and the default vessels of every setup it has unlocked (so every old nook still
  has a vessel and the layout stays as it was), a default rig per unlocked setup, the free decor, `location:
  'backyard'`, `locations: {backyard: 1}` and an empty sign. A stream on air keeps running with the default vessels in
  the back garden, no critter scheduled (`critAt: null`), `critters: 0`. Junk in a v8 save (unknown vessels or decor,
  negative counts, a wrong-sized vessel in a slot, an unknown roof bird or place, a long sign) is repaired, never
  thrown away. Tested in `tests/save-upgrade.test.js`.
- v8 -> v9 (simpler setups): the big setups have fewer slots (Mossy Log 3, Stump Spread 3, Woodland Buffet 4, Forest
  Banquet 5 with 14 nooks). Before anything else `migrate` refits the raw save (`refitV8Setups`, from a frozen table of
  the v8 slots): in every rig each new slot takes an old vessel of its size from the same layer (else the other layer,
  else its default), the roof bird with it; food follows its vessel nook by nook, food whose vessel has no slot any more
  fills the free nooks of its layer, and a long vessel that grew a nook gets its neighbour's heap (the plan only).
  Decor keeps its layer. Vessels left without a slot simply stay in the kit (counts are untouched: nothing is lost).
  A stream on air is refitted the same way; food that finds no nook goes back to the pantry (paid seed) or the treat
  shelf (a treat 60%+ left), and birds on a vessel that is gone fly off. Tested in `tests/save-upgrade.test.js`.
- v9 -> v10 (female looks, 1.6.0): every journal entry gets `looks: {m, f}`. Old entries count as `m: true` when the
  bird was seen at home (every bird was drawn as the male until then) and `f: false`; `f` can only be true for a species
  with `female: true`. Photos may carry `look: 'f'`; older photos have none and stay male. Which look a visitor wears is
  `lookOf(speciesId, poseSeed)` (a hash of its poseSeed vs `TUNING.femaleShare` 0.5), so visitors and stream birds need
  no new field and the random stream is untouched. Event `newLook` fires the first time a female visits a species
  already seen. Tested in `tests/looks.test.js`.
- v10 -> v11 (expeditions): every save gets `expedition: null`, an empty record per expedition (`trips 0, clues 0,
  found {}, keepsakes {}, souvenir null, completedAt null`) and `expeditionLog: []`; an unread away recap gets
  `expeditionSightings: []` and `expeditionReady: false`. Nothing else changes. Junk is repaired, never thrown: unknown
  expeditions and birds are dropped, finds need a numeric time, every find has its keepsake and nothing else does, clues
  are 0..`pityClues` (0 once the legend is found), the souvenir follows the legend's find and `completedAt` follows
  "every bird found"; an expedition under way keeps only its own birds (sightings unique, plan sorted, no bird both
  sighted and planned) and is dropped without a numeric `endsAt`. Tested in `tests/expeditions.test.js` and
  `tests/save-upgrade.test.js`.
  Loop 2 (same v11): record times (`found`, `keepsakes`, `souvenir`, `completedAt`) are clamped to `lastTick`, and log
  `sightings` / `newFinds` are de-duplicated. An expedition under way is **dropped and its fare refunded** (`cost`
  coins, feathers and trinkets back to the purse; a loop-1 `cost` without `trinkets` but with `guide: true` refunds the
  guide's trinkets) when its place is unknown, its `endsAt` is not a finite number, or a regular `trip` is out too (the
  trip keeps the slot). A kept one can never be stuck: `startedAt` is at most `lastTick` and `endsAt` (missing:
  `endsAt - duration`), `endsAt` at most `startedAt + expeditionDuration(id, guide)`, and every plan `at` lies in
  `[startedAt, endsAt]`. `ready` only when `ready === true` and `lastTick >= endsAt`; a ready one has its plan moved
  to `sightings` (it has all been revealed). One with an empty plan and no sightings gets **one find** (not a refund):
  the first missing non-legend bird in display order, else the first non-legend bird, halfway through. Migration
  stays stable (`migrate(migrate(x))` equals `migrate(x)`, so a refund happens once).
  Loop 3 (same v11): `cost` is capped per currency at that expedition's fare plus its guide (coins at `fare.coins`,
  feathers at `fare.feathers`, trinkets at `guide.trinkets`; an unknown expedition: the largest of each in
  `EXPEDITIONS`), so a refund never pays back more than an expedition can cost (a save with
  `cost {coins: 1e15, feathers: 9999, trinkets: 9999}` refunds 500 / 1 / 60). `guide` is read as `!!guide` (like
  trips). Clues are clamped to the new `pityClues` (7).
  Screens loop 3 (same v11, the field was simply added; VERSION stays 11): every save gets `expeditionNotes` (null when absent).
- v15 -> v16 (daily visit and smaller feeders, 1.32.0): `daily` is added (`{lastDay: null, day: 0}` for an old save;
  a value that is not whole numbers with `day` 1..7 is reset the same way). Every feeder holds half what it did, so
  seed above the feeder's new capacity (in the porch feeder, and in `homeStash.seed` while away) is cut to it, and
  whole units of paid seed above it go back to the pantry (`keepSeed`); free mixed seed above it is not kept. Tested in
  `tests/daily.test.js`.
- v14 -> v15 (rare bird chases, 1.31.0): `chases` is added (blank for an old save) and repaired: reports must
  name a known chase, one per species; `far` keeps known chases only (`finds` at least 1, `accepted` only when
  `true`, a photo only of that species); `dips` keep known chases with a positive count; `observatory` is clamped
  to 0..6; `nextReportAt` is a finite time or null. A stay's `chase` must be a known chase at the stay's own place,
  else it is dropped and the stay goes on as an ordinary one. A visitor keeps `wanderer` (and the chase's `form`)
  only for a known chase of its own species and no rare plumage. Tested in `tests/chases.test.js`.
- v12 -> v13 (night and owls, 1.15.0): `tzOffset` (a finite offset within ±16 h, else null) and `nextNightAt` (finite
  or null) are added; the store sets the clock on the first tick. Each home region's owl joins the home list of a save
  whose region has one (old home lists are just region birds plus trip birds). Visitors: an owl is kept only on spot
  `'night'` (perch 0 or 1, `why: 'night'`) or roosting in a placed Owl Box (`why: 'roost'`), else dropped; no owl is
  left in `waiting`. Tested in `tests/night.test.js` and `tests/save-upgrade.test.js`.
- v11 -> v12 (seasons and rare plumages, 1.11.0): no new top-level fields. Journal entries keep a seasonal look
  (`looks.w`, `looks.e`, `looks.wf`) only for a species in `SEASON_LOOKS` (`wf`, the winter female, only with `f`).
  `e.rare` (`{look, firstAt, seen, photo}`) is repaired: `look` is always `rareLookOf(id)`, `firstAt` must be a finite
  number (else the slot is dropped) and is clamped to `lastTick`, `seen` is at least 1, and `photo` must be this
  species' photo (quality clamped to 1..5, `morph` set to the species' look) or null. Photos and visitors keep a
  `morph` only when it is the species' own rare look. An unread away recap gets `rareVisits`, `migrantsBack` (unique)
  and `season` repaired. Stable under `migrate(migrate(x))`. Tested in `tests/seasons.test.js`.
  Saved notes are repaired from the record and the rules, never trusted (they only tell, so nothing can be minted
  through them): an unknown expedition, a non-object or notes with no sighting the record holds give `null`; ids are
  de-duplicated and kept to that expedition's birds; a first find the record does not hold is dropped; every sighting
  that is not a first find is a repeat; `footage`, `coins` and `feathers` follow the footage rule, `legendFeathers`
  (legend among the first finds) and `completeFeathers` (`completed` only if the record is complete); `keepsakes` are
  the first finds' keepsakes the record holds; `clueGained` needs the legend unfound and clues > 0, and `clueIndex` /
  `clueText` come from the legend's notes as `finishExpedition` would give them; `souvenir` follows the legend's first
  find; `clues` and `trips` are the record's; `finishedAt` is clamped to `lastTick`; `prevClues` is 0..`pityClues`.
  Notes straight from `finishExpedition` come through unchanged (tested in `tests/expeditions.test.js`).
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
- `timeOfDay` uses the device's local clock; it only labels photos and picks backdrops. Since v13 the simulation's
  own clock is `porchTime(state, t)`, from the saved `tzOffset` (see "Night and owls").
- Keepsakes are now rare and slow (weeks, not hours). The journal should make the hunt visible:
  `birdStatus().keepsakeMood` / `keepsakeOdds()` give a warm word per bird and `tips` say what would
  help (its favourite food, a favourite seat, upgrading that seat). The `keepsake` event deserves a
  proper celebration, it is one of the rarest things that happens.
- New trinket uses for screens: decor upgrades (`upgradeItem`, `upgradeInfo`, `shopCatalog().tier`)
  belong in the shop or on a porch item's sheet; the trip guide toggle (`tripOptions().guidePrice`,
  `startTrip({regionId, guide: true})`) belongs on the travel screen. Item art has no tier variants;
  a small tier label or stars next to the item is enough.
- `birdNeeds` is a ready-made "what this bird wants" card (foods + feeders, liked items, comes now?).
- Expeditions (v11) have no UI yet. The travel screen needs: a list from `expeditionOptions` (locked until 5 trips,
  with `unlockTrips` to say so), the odds from `expeditionChances` (say which camera helps: `gear`), the guide toggle,
  `startExpedition` / `finishExpedition`, a status card from `expeditionStatus`, the clue count against `pityClues`,
  the keepsakes and the legend's souvenir. `travel.js`'s tab badge only checks `state.trip`; with an expedition out its
  "Book trip" button leads to `startTrip` failing with the new `expedition_in_progress` code. `notify.js` ignores the new
  event types (its switch has no default) and does not yet show `away.expeditionSightings` / `away.expeditionReady`.
  Expedition birds and their keepsakes and souvenirs have no art (`birdSVG` / `keepsakeSVG` do not know their ids).
- Endgame: once the roster, keepsakes and shop are done, income goes into habitat reserves
  (`sponsorReserve`, about 673k coins for everything). The studio or travel screen needs a small
  panel for it (`reserveOptions`); until one exists the action is simply unused and nothing breaks.
- `visitor.why` and `birdArrived.why` let the porch say why a bird came ("for the mealworms",
  "pecking at the spill", "for the bird bath"). Optional.
- The gift pile can hold 360 gifts. The porch draws it as one tappable basket with a count.
- Livestream: stream guests are their own thing. They do not count as porch visits, do not leave gifts,
  do not fill the journal or keepsakes and do not count for grants other than `footage`. The porch screen
  could show a small "on air" badge (`channelInfo().live`) linking to the studio; `streamEnded` is toasted
  by notify.js when the player is elsewhere, and away recaps list the streams that ended. A stream still on
  air during an away recap is in `away.onAir` (+ `streamGuests`, `streamSpecies`, `streamClips`); notify.js
  says so in the recap sheet, reading the stream's numbers *now* from `streamInfo` (a recap can be shown a while
  after it was made, and `onAir` is only a snapshot), with the total guests so far and the share while away.
  If a second away stretch happens while that sheet is still open (the engine starts a fresh `state.away`
  once the first was dismissed), notify.js folds the new recap into the open sheet (counts added, `to` moved
  on) and the stream line keeps following `streamInfo` every tick, so the card never shows old stream numbers.
  UI text says "fans" for `channel.subscribers` everywhere (the state key keeps its name).
- v7 removed nothing from the forecast but changed the meaning of the `loss` warning (now: the layout's `net` is
  below 0) and of `slow` (a dish still 35%+ full at the wrap-up, with its real cause). `estCoins` now includes the
  snack fund; screens should show `net` and `vsMixed` next to it (the studio does).
- Removed tuning keys: `incomePerRootSub`, `channelCapHours` (the channel no longer earns while idle);
  `channelInfo().cap` is always `null` and `full` always `false` (kept so old screens do not break).
- Stream treats and stages are separate exports of `js/data/items.js` (`STREAM_TREATS`, `STREAM_STAGES`),
  not entries of `ITEMS`, so the item vocabulary in ARCHITECTURE.md is unchanged. Art:
  `seedPileSVG(seedId)` and `treatSVG(treatId)` in `js/art/items.js`.
- `npm test` is `node --test tests/`; on Node 22 a directory argument resolves to `tests/index.js`,
  which imports every `*.test.js`.
- v8 feeder cam: `js/screens/shop.js` (not owned by the stream part) still describes stream treats as "One per stage
  spot. On a ★ spot a treat is a centrepiece"; with v8 that reads "one per nook; on the ★ pedestal a treat is a
  centrepiece". The art helpers `seedPileSVG` / `treatSVG` stay exported for the shop; the studio's piles use
  `camFoodSVG` / `camFoodInner` (each food has its own look). `notify.js` does not toast `streamCritter` (the studio
  shows a banner and a chat burst; recaps list the crasher as a moment).

**The live feeder cam (UI only, `js/screens/studio.js`; no engine effect).** The live frame is taller (400 x 285 of the
400 x 300 scene) and a small "director" cuts between shots: a wide shot of the whole setup and one close shot per front
vessel (zoom 1.2 on the Porch Step up to about 1.6 on the Forest Banquet, keeping the back shelf's birds and the front
food line in frame). Shots hold 12-18 s (wide 7-10 s, every fourth cut and an empty stage go wide); a buffet crasher or
a squabble cuts straight to it. **Birds are drawn at their real relative size** (`camBirdW(speciesId, scale)` in
`js/art/items.js`: each species' length in cm, gently compressed, against vessels of a real size, so a goldfinch or wren
is clearly smaller than a cardinal or jay and a dove bigger, and even the first canoe looks calm), back-shelf birds a
touch smaller again. The cam draws a calm picture: about one bird for every other nook of a long vessel in the wide
shot (one a nook up close), one on a small vessel, and at most 3 / 4 / 5 / 6 / 7 birds on the five setups (one more in
a close shot); the rest are still counted ("at the dishes"), just out of shot. Squabble clips make the two birds tussle
on the cam. Food heaps (`camFoodInner`) stand proud of the rim with their own silhouette per food (golden mixed-seed
mound with millet, milo and corn; striped sunflower heap; steep black nyjer cone; wriggly mealworm tangle; tipped orange
halves; suet block; nectar saucer). Each place has its own backdrop (`camPlaceSVG`), its own out-of-focus frame by the
lens (`camPlaceFrontSVG`: garden daisies, meadow grass, forest ferns) and its own light on the setup (`camPlaceLight`:
the garden plain and soft, the meadow warm and golden, the forest dim and green with a shaft of light). A fan milestone
reached while the studio is open is a stamp on the cam and a cheer in the chat (notify.js leaves it to the studio), so
no note covers the live panel. The recap's clip of the day is a still of the
actual setup (from `recap.vessels/layout/roofs/decor/loc`) with the moment's birds or crasher on it; recaps too old to
carry a setup fall back to the sticker polaroid.
