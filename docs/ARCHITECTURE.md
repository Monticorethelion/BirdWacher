# Porchlight Birds — architecture & contract

> New here? Read [START-HERE.md](START-HERE.md) first. How the game plays is in [DESIGN.md](DESIGN.md).

A cozy idle birdwatching game. Phone-first web app (PWA), **no build step**: plain ES modules,
plain CSS, inline SVG art. Open `index.html` through any static server (`npm start`).
Everything must work offline with no network requests and no external libraries.

This is an **original** game. Do not copy the name, characters, art, UI layout or look of any
existing game.

## The game in one paragraph

You keep a scrapbook about the birds that visit your porch. You pick where home is (that decides
your starting regional birds), put out a feeder and seed, and wait. Birds arrive over real time,
even while the app is closed. They leave coins, trinkets and (rarely) golden feathers, plus one
signature keepsake per species. You photograph them for your journal, run a feeder livestream
channel, and win science grants for footage. Money buys better seed, feeders, porch furniture,
toys and camera gear, and pays for trips to other regions. Every trip lets you invite one bird you
saw there (never a repeat) onto your visiting list; it then has to be lured to the porch with its food or
a favourite thing before the next trips open up, so every species is eventually collectible and the
porch stays the engine of discovery.
A show/hide list controls which species are allowed to visit home.

## Look: cozy scrapbook

Paper textures, washi tape, die-cut stickers, polaroids, handwritten labels, pencil notes, stamps.
Use the tokens and building blocks in `styles/base.css` (`.paper`, `.tape`, `.sticker`,
`.polaroid`, `.label`, `.note`, `.stamp`, `.btn`, `.chip`, `.sheet`). Fonts: `var(--font-hand)`
(Caveat) for labels and headings, `var(--font-body)` (Patrick Hand) for text. Things should sit
slightly crooked, overlap, and feel pasted in by hand. Motion is soft and springy.
Target viewport: 390x844 portrait; must also work at 360x640. Tap targets at least 44px.

## Files and who owns them

| Path | Owner part | What |
| --- | --- | --- |
| `index.html`, `styles/base.css`, `js/main.js`, `js/store.js`, `js/clock.js`, `js/ui.js`, `js/save.js`, `js/settings.js`, `js/art/icons.js`, `sw.js`, `manifest.webmanifest` | foundation | shell. **Do not edit** from another part. |
| `js/data/birds.js`, `js/art/bird.js`, `demo/birds.html` | birds | roster + bird illustrations |
| `js/data/expeditions.js`, `js/art/expedition.js` | birds | expedition places and birds (v11) + their art (placeholders until the art step) |
| `js/data/items.js`, `js/engine.js`, `tests/*.test.js`, `docs/ENGINE.md`, `tools/sim.mjs` | engine | rules, economy, simulation |
| `js/art/items.js`, `js/art/scenery.js`, `demo/items.html` | item-art | item + backdrop illustrations |
| `js/screens/porch.js`, `js/screens/notify.js`, `styles/porch.css` | porch | main porch scene; global event toasts / away recap / big moments (notify.js exports `install(ctx)`, called once at startup) |
| `js/screens/shop.js`, `js/screens/studio.js`, `styles/shop.css` | shop | shop + livestream channel + grants |
| `js/screens/journal.js`, `styles/journal.css` | journal | catalog, photos, show/hide list, keepsakes |
| `js/screens/travel.js`, `js/screens/onboarding.js`, `styles/travel.css` | travel | home pick, trips, bring-home reveal |

Only edit files your part owns. If you need something from another part, code against the
contract below and report the gap in your summary.

## Shell API (already built)

- `js/store.js`: `store.get()` (read-only state), `store.dispatch(name, payload)` -> `{ok, error?, events?, ...}`,
  `store.subscribe(fn)` (fires on every change and every 1s tick; returns unsubscribe),
  `store.onEvent(fn(event, state))` (engine events), `store.reset()`, `store.replace(state)` (import),
  `store.takeNotice()`, `store.readOnly`.
- `js/save.js`: the save slot rules (key `porchlight.save.v1` never changes; backup and corrupt slots),
  `loadSave`, `readImport`, `writeImport`, `exportSave`. `js/settings.js`: the Settings sheet behind the HUD gear.
- `js/clock.js`: `now()`. **Never call `Date.now()` in game code.**
- `js/ui.js`: `h(html)`, `esc`, `toast(text)`, `openSheet(html, {center, modal, onClose})` -> `{el, close}`,
  `closeSheet()`, `fmtNum`, `fmtDuration(ms)`, `hash01(str)`.
- `js/art/icons.js`: `ICONS` (porch, shop, studio, journal, travel, coin, trinket, feather, camera, eye, eyeOff, lock, star, close).
- Screen module: `export function mount(el, ctx)` returning an optional cleanup function, and an
  optional `export function badge(state)` returning a small number/string for the tab badge.
  `ctx = { store, now, toast, go(screenId, params), ICONS, params }`. Screen ids: `porch`, `shop`,
  `studio`, `journal`, `travel`, `onboarding`. A screen must unsubscribe from the store in its cleanup.
  Because the store fires every second, **screens must not rebuild their whole DOM on every tick**
  (it kills animations and taps): update only what changed.
- The shell shows `onboarding` (no HUD, no tabs) while `state.homeRegion` is null; onboarding
  finishes by dispatching `chooseHome` then `ctx.go('porch')`.
- Debug hooks in the browser console: `game.skip(ms)` jumps the clock, `game.store`, `game.go(id)`.

## Fixed ids (shared vocabulary)

Regions (6; the player picks any one as home, the other five are trips):
`eastern_backyard`, `pacific_coast`, `desert_canyon`, `english_hedgerow`, `rainforest_lodge`, `outback_station`.

Currencies on state: `coins`, `trinkets`, `feathers` (golden feathers, the rare special currency).
Trinkets are mainly for porch furniture and toys; coins for seed, feeders and travel; feathers for camera gear and special things.

Items (`js/data/items.js` owns names, prices, effects; ids and categories are fixed here):

- `feeder`: `tray_feeder` (starter), `tube_feeder`, `hopper_feeder`, `suet_cage`, `nectar_feeder`, `fruit_spike`
- `seed` (consumable): `mixed_seed` (starter), `sunflower`, `nyjer`, `suet_cake`, `nectar`, `mealworms`, `orange_halves`
- `furniture`: `rocking_chair`, `porch_swing`, `flower_box`, `bird_bath`, `lantern`, `wind_chime`, `rain_barrel`, `potted_fern`, `trellis`, `welcome_mat`
- `toy`: `mirror_bell`, `rope_perch`, `pinecone_puzzle`, `mini_swing`, `pinwheel`, `dust_bath`, `nest_box`, `wool_ball`
- `camera` (gear, owned not placed): `phone_cam` (starter), `point_shoot`, `zoom_lens`, `tripod`, `trail_cam`, `streaming_kit`, `parabolic_mic`

## Bird data (`js/data/birds.js`)

```js
export const REGIONS = [{ id, name, tagline, palette: {sky, ground, accent}, travelNote }]; // the 6 ids above, in that order
export const BIRDS = [{
  id,            // snake_case, unique, e.g. 'northern_cardinal'
  name, sci,     // common + scientific name (real species)
  region,        // region id; 8 birds per region, except eastern_backyard with 9 (the Carolina wren): 49 total
  rarity,        // 1 common .. 5 very rare; each region: three 1s, two 2s, one 3, one 4, one 5
                 // (eastern_backyard has a third 2, the Carolina wren). Code and copy never hard-code
                 // a per-region or total count: use BIRDS.length / BIRDS_BY_REGION[id].length
  size,          // 's' | 'm' | 'l'
  diet,          // array of seed item ids it comes for (1-3)
  likes,         // array of furniture/toy item ids that attract it (1-3)
  shy,           // 0..1 (shy birds leave sooner and are harder to photograph)
  keepsake: { id, name, note }, // signature gift, e.g. {id:'red_button', name:'Red coat button', note:'...'}
  blurb,         // 1-2 sentence handwritten journal note, warm and specific, first person
  funFact,       // one true fact
  call,          // onomatopoeia e.g. 'cheer, cheer, cheer!'
}];
export const BIRD_BY_ID; export const BIRDS_BY_REGION; // lookups
```

## Bird art (`js/art/bird.js`)

`birdSVG(speciesId, { pose = 'perch', size = 96, flip = false } = {})` -> SVG string.
Poses: `perch`, `peck`, `sing`, `fluff`, `fly`, `sleep`. Each species must be recognisable and
distinct (colour blocks, markings, silhouette) in a cut-paper / sticker style consistent with the
scrapbook look. Also `keepsakeSVG(keepsakeId, {size})` for the 49 keepsakes (one per species).

## Expedition art (`js/art/expedition.js`)

Expedition birds are not in `BIRDS` and have no `birdSVG` art. Every screen draws expedition things only through this
module, so the art step can replace the drawings without touching a screen. Today they are placeholders (each SVG has
`data-placeholder="1"`); unknown ids draw a dashed "?" tag (`data-unknown="1"`), never throw.

- `expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false })`: the bird standing in a 100x100 box,
  transparent background, feet near the bottom (like `birdSVG`'s perch). `found: false` must be a flat ink silhouette
  that gives nothing away (no colours); screens dim it and add their own "?".
- `expeditionSceneSVG(expeditionId, { w = 390, h = 150, time = 'day' | 'night' })`: a landscape band for the place,
  `preserveAspectRatio="xMidYMid slice"` (shown as a ~92-150 px tall postcard photo; night for the legend's moment).
- `expeditionKeepsakeSVG(keepsakeId, { size = 64 })`: a 64x64 keepsake for an expedition bird (bird.js's
  `keepsakeSVG` does not know these ids).
- `souvenirSVG(souvenirId, { size = 64 })`: a porch souvenir (the carved fish owl), 64x64, standing on its base near
  the bottom edge: the porch stands it on the railing.

Screen hooks for expeditions: `ctx.go('journal', { view: 'exp', expBird })` opens the journal's Expeditions tab (and
that bird's page); `travel.js` exports `expeditionImage(expeditionId, time)` (the scene as a cached image URL). The
porch shows owned souvenirs on the railing (`porch.js`, `porchSouvenirs`).

## Item art (`js/art/items.js`, `js/art/scenery.js`)

`itemSVG(itemId, { size = 96 } = {})` for every item id above. `backdropSVG(regionId, { timeOfDay })`
(`dawn` | `day` | `dusk` | `night`) returns a full-bleed scrapbook collage backdrop for a porch/region.

## Engine (`js/engine.js`) — pure, deterministic, no DOM, no Date.now()

```js
createInitialState(now) -> state           // homeRegion: null until chooseHome
advance(state, now) -> events[]            // simulate everything from state.lastTick to now (offline too), mutating state
actions = { name(state, payload, now) -> {ok, error?, events?, ...} }
migrate(saved) -> state                    // tolerate older saves
```

`docs/ENGINE.md` (written by the engine part) is the authority on the exact state shape, every
action, every event type, and tuning numbers. Screens read it before coding.
Random numbers come from a seeded PRNG stored on the state so that tests are reproducible.
