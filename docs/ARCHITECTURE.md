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
(Caveat) for labels and headings, `var(--font-body)` (Patrick Hand) for text. Both are subsets of
the upstream google/fonts files (Caveat 2.000, Patrick Hand 1.003): the same characters as Google Fonts' latin
subset plus the macron vowels (ā ē ī ō ū, upper and lower case) and the combining macron, for te reo Māori names
(Kākāpō, Takahē); re-subset with `pyftsubset` rather than swapping in another cut. Things should sit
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
| `js/art/paper.js` | shared | what every art module draws with: rounding, seeded random streams, colours, smooth paths, remembered drawings |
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
- `furniture`: `rocking_chair`, `porch_swing`, `flower_box`, `bird_bath`, `lantern`, `wind_chime`, `rain_barrel`, `potted_fern`, `trellis`, `welcome_mat`, `owl_box` (1.15.0)
- `toy`: `mirror_bell`, `rope_perch`, `pinecone_puzzle`, `mini_swing`, `pinwheel`, `dust_bath`, `nest_box`, `wool_ball`
- `camera` (gear, owned not placed): `phone_cam` (starter), `point_shoot`, `zoom_lens`, `tripod`, `trail_cam`, `streaming_kit`, `parabolic_mic`

## Bird data (`js/data/birds.js`)

```js
export const REGIONS = [{ id, name, tagline, palette: {sky, ground, accent}, travelNote }]; // the 6 ids above, in that order
export const BIRDS = [{
  id,            // snake_case, unique, e.g. 'northern_cardinal'
  name, sci,     // common + scientific name (real species)
  region,        // region id; 17 birds in the Desert Canyon, 18 on the Pacific Coast, in the English Hedgerow, the
                 // Rainforest Lodge and the Outback Station, 19 in the Eastern Backyard since the second wave
                 // (12 before): 108 total
  rarity,        // 1 common .. 5 very rare; each region: four 1s, three 2s, two 3s, two 4s, one 5
                 // (eastern_backyard has an extra 2, the Carolina wren; the second wave adds a 1, 2 and 3 to
                 // every region, a second 1, 2 and 3 to eastern_backyard, pacific_coast, english_hedgerow, rainforest_lodge and
                 // outback_station, and a
                 // second 1 and 2 to desert_canyon). Code and copy never hard-code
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
scrapbook look. Also `keepsakeSVG(keepsakeId, {size})` for the 114 keepsakes (one per species, owls included).

## Owls (1.15.0, `js/art/owl.js`)

The six owls' art lives in `js/art/owl.js` (`owlSVG`, `owlAnchor`, `owlSignaturePose`, `OWL_KEEPSAKES`,
`OWL_VARIANTS`, `owlDoorwaySVG`); `bird.js` hands every owl id to it, so screens keep calling `birdSVG` /
`keepsakeSVG` as before. `itemSVG('owl_box', { occupant, pose, variant })` draws a sleeping owl's face in the box's
doorway (`OWL_BOX_DOOR` gives the door's place in the item's box, for the porch). Review page: `demo/owls.html`.

## Seasons and rare looks (1.11.0)

- `js/data/seasons.js`: climates, season names, migrant months, seasonal looks, rare looks (see ENGINE.md, "Seasons
  and rare looks").
- `birdSVG(id, { variant, morph })`: `variant` takes the seasonal looks (`american_goldfinch` `w` / `wf`,
  `common_starling` `w`, `splendid_fairywren` `e`); `morph` is `'leucistic' | 'pied' | 'yellow' | 'blue'` and redraws
  any look in its rare colours (`BIRD_MORPHS`; `blue` is the budgie's own variant).
- `backdropSVG / porchLayersSVG / porchSVG(region, { season })` draw the seasonal scene (no `season`: exactly the old
  scene); `seasonFxSVG(region, { season, timeOfDay })` is the falling snow, leaves or rain layer (`SEASON_FX_CSS`).

## Expedition art (`js/art/expedition.js`)

Expedition birds are not in `BIRDS` and have no `birdSVG` art. Every screen draws expedition things only through this
module. Unknown ids draw a dashed "?" tag (`data-unknown="1"`), never throw.

The drawings are dedicated cut-paper pictures in the paper language of `bird.js` (flat layered paper with wobbly
hand-cut edges, a thin shadow under each layer, darker cut edges, eyes with bird.js's two highlights), not bird.js's
parametric songbird rig: an owl the size of a fire hydrant, a crane, a swan and a sea eagle need their own shapes.
`bird.js` is untouched. Each bird has one signature pose on its own little prop, chosen to show its field marks (the
fish owl face-on on a stream rock, the crane standing and calling, the whooper swan swimming, the sea eagle hunched on
drift ice, the kingfisher and the Ural owl on snowy branches). The paper wobble is seeded by the id, so a picture is the
same on every call; ids inside an SVG are unique per call. Two drawing rules: a head is never a separately outlined
ball on a neck (the crane's and swan's neck and head are one piece; the kingfisher's crest and head are one piece and
its white throat runs on into the collar with no cut edge), and props never end in square cuts (water is a torn-paper
pool with soft ends inside x ~4-96, see `pool()`). The scene's far figures (`farCrane`, `farSwan`) are drawn in a local
box scaled per figure. The carved owl souvenir is Ainu work: unpainted wood, knife-cut light and dark planes, incised
aiushi (thorn) and moreu (spiral) patterns, an inaw (shaved willow wand) beside it.

The Andean Antpitta Farm's birds: the spatuletail hovers at a red bottle feeder (the legend's "hovering at the feeder"),
its two bare tail wires (about twice its body) crossing once, then swinging apart to two flat violet-blue rackets; the
cock-of-the-rock bows on a mossy branch (the crest a rounded dome from the nape down and forward over the bill, with a
small yellow bill tip showing beneath it; in a silhouette the crest is drawn about 10% taller so it reads at 48 px);
the Giant Antpitta is the big round one, standing on the muddy trail with a worm (drawn with `limb()` so it shows in
the silhouette); the Jocotoco is the slimmer one striding through Chusquea bamboo, with a rounded white puff on the
lores and cheek below the eye; the swordbill hovers under a hanging pink passionflower with its bill up the tube (the
bill about as long as the whole bird, nearly straight with a slight upturn); the mountain-toucan perches with a palm
fruit. Branches there are `bough()`s (a rounded snapped stub at one end, a
tapered tip at the other, optional moss) and hovering wings are `whirr()` (a wing and two paler ghosts; one flat wing in
a silhouette). The scene: steep ridges in valley mist, tree ferns, a big mossy tree with bromeliads (a toucan and a
cock-of-the-rock on it by day), Maria at the worm dish by the bench, a feeder shed with local hummingbirds (Sparkling
Violetears and a Chestnut-breasted Coronet, never a North American look) and broad umbrella-crowned tree ferns with
fiddleheads and a skirt of dead fronds; at night (misty
pre-dawn) a lamp under the shed lights a tiny dark hummingbird trailing two discs. The day scene never shows the legend.
The carved gourd souvenir is a mate burilado: a golden gourd toned by burning, a lid cut round the stalk, incised
zig-zag bands, a spatuletail at a trumpet flower on the front, on a coiled straw ring.

The New Zealand Sanctuary Island's birds: the kākāpō walks along a forest-floor track out of the ferns (a rimu fruit on
the track), tipped well forward and squat (a broad dome of a back, the big round head pushed out in front, the belly
slung low, short legs), moss-green with sparse, soft dark olive vermiculation and a few yellow flecks (`mottle()`: seeded
broken bars, faint on the body, closer on the wing, whose leading edge melts into the shoulder), a soft pale disc of bristly feathers round the face drawn inside the body piece (never a cut-out mask, so
it is not an owl), a big pale hooked bill with whiskers, big grey feet and a worn tail dragging low on the ground; the
takahē grazes on the lawn with a beakful of grass (indigo head, neck and breast, olive-and-teal back and wings, the red
bill a deep, blunt cone with a straight ridge and the frontal shield running back over the forehead, the eye in the
blue just behind it, stout red legs, one short rounded tail cocked up with the white undertail along its underside);
the male hihi stands at a sugar-water feeder (an upturned bottle over a dish on a shelf) with his tail cocked, a fine
short bill and his white ear tufts, a few fine feathery plumes, raised back and up from behind and below the eye, never
above the crown (part of the outline, so they show in a silhouette); the kākā perches in the canopy, its big head and bill holding a
wide, flat, ragged strip of torn bark (its pale fibrous inner face showing, the brown outer bark rolled along one
edge), a short square-ended tail (grey-white crown, orange-brown cheeks, a crimson collar on the nape with a few soft
crimson strokes, a crimson-brown belly and rump, every feather edged darker with `scallops()`, fainter on the belly); the kea stands on a wet
alpine rock with its long down-curved bill on my tripod leg's lock and one wing half raised to show the orange-red
lining and the yellow-barred flight feathers, a flat, broad tail fanned to a notched end, its plainer olive-brown head
unscalloped and the rest edged dark green with `jscallops()` (seeded, a little uneven, fading over the lower body); the kiwi probes the leaf litter with its long ivory bill, whiskers fanned
at its base, a dark-brown pear with the rump its highest point, shaggy hair-like streaks lying lengthwise front to back
and a fringe at its back, no wings or tail. `frond()` draws a fern frond. The day scene is Tiritiri Matangi: a gnarled
pōhutukawa in crimson flower framing the left (kinked, tapering limbs cut with `gnarl()`, a few aerial roots; the crown
`pohutukawa()`), the Hauraki Gulf with an old volcanic cone and the ferry coming in, the white lighthouse (black
lantern roof over pale glass) on the island's grassy top with two chunky takahē grazing (`farTakahe`), nīkau palms
(`nikau()`: a bulging crownshaft, a stiff shuttlecock of rising fronds, pink flowers under it) and tree ferns over the
bush, a track past the hihi feeder, harakeke flax with its flower stalks in front (`harakeke()`). The night scene is
Whenua Hou, the kākāpō's island: no lighthouse, no lawn and no feeder, forest to the top of the island and down to the
shore on the left, dark rimu (`rimu()`: weeping tassels) standing out of the canopy and in place of the nīkau and the
cliff-edge pōhutukawa, a southern rātā with a smaller, more open crown in place of the big pōhutukawa, the long low hills of Rakiura across
the water with one tiny light on a headland, the Southern Cross and its Pointers up, and a dim red torch beam lighting
the ground just ahead of something heavy and moss-green, a hunched dome with its head raised, a pale face disc and
hooked bill, big pale grey feet and a short broad tail dragging on the ground.
The carved rimu kākāpō souvenir is reddish-brown rimu with a dark streaky grain and knife facets (no pounamu, no Māori
designs): squat, wider than tall, leaning forward with a dome of a back, the short tail flat on the base, a big round
head with its facial disc carved as a ring of radiating grooves (left out at 64 px and under, where the tail sticks out
further and the feet are bigger, so it reads as a parrot), a rounded bulbous bill, standing on an offcut of the
floorboard it came from, its tongue-and-groove ends and an old nail hole showing.

- `expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false })`: the bird in a 100x100 box facing right,
  transparent background, feet (or the swan's waterline) near the bottom at y ~88-94 (like `birdSVG`'s perch).
  `found: false` is a flat ink silhouette of the bird alone (no prop, no colours, no markings: one ink colour), so its
  true outline is the hint; screens dim it and add their own "?". Up to 60 px a bird is drawn at low detail (no layer
  shadows, bolder edges, fewer and bigger marks); up to 64 px a found bird gets bird.js's cream die-cut rim.
- `expeditionSceneSVG(expeditionId, { w = 390, h = 150, time = 'day' | 'night' })`: a torn-paper landscape band for the
  place (viewBox 400x150, `preserveAspectRatio="xMidYMid slice"`; keep the story inside y 15-135, the journal shows it
  at 400x120). Night is the legend's time (the fish owl's dark shape sits on the elm over the stream).
- `expeditionKeepsakeSVG(keepsakeId, { size = 64 })`: a 64x64 keepsake for an expedition bird, in `keepsakeSVG`'s
  look (bird.js's `keepsakeSVG` does not know these ids).
- `souvenirSVG(souvenirId, { size = 64 })`: a porch souvenir (the carved fish owl, the carved gourd, the carved rimu
  kākāpō), 64x64, its base's bottom at y ~60: the porch stands it on the railing.

A new expedition adds its birds to `BIRD_ART`, its place to `SCENES` and its keepsakes and souvenir to `KEEP` / `SOUV`
in `expedition.js`.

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
