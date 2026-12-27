# Backlog

Ideas, open questions and unbuilt plans. Nothing here is decided. When Monti approves something, it moves to
[DECISIONS.md](DECISIONS.md).

## Open questions for Monti

- **Rare bird chases, economy (1.31.0):** the last critic round said the feather rewards are too small to feel
  "valuable": about 300 coins per feather net, first finds pay 3 to 6, repeats 2, and the Bird Observatory (415
  feathers and 47,500 coins in all, +1 feather per find per level) takes over a year to pay back. Options: scale
  repeat finds to the fare, make the observatory cost mostly coins, or give some levels a non-feather prize (a
  porch trophy, a list title, later the chase-only birds). Also: homes are unequal (with only home birds seen, an
  Eastern home can hear of 10 bird-and-place pairs, Pacific 6, Desert 3, Hedgerow 2, Rainforest 1, Outback 0), and
  a 3-hour chase saves only about 120 coins against a day. Which way should it go? (Offered 2026-12-27.)
- **Hanging poses:** four birds hang upside down in showcase art only. Turn that pose off everywhere? (Offered
  2026-12-03, no answer yet.)
- **Sync on unlock:** should the APK sync also run when the PC is unlocked, not just at login? (Offered 2026-12-11.)
- **Instant delivery:** a direct push from GitHub to the PC so builds arrive the moment they finish. Has a security
  trade-off because the repo is public. (Offered 2026-12-11.)
- **Play Store:** a store release would need a Google developer account. Never discussed beyond a mention.

## Ideas

- **Rare bird chases, later parts** (from Claude's plan doc https://claude.ai/artifact/783FPfqjXW7va12pe7wHmq; not
  approved yet): chase-only birds that never live anywhere in the game (Hoopoe in the Hedgerow, Fork-tailed
  Flycatcher in the East, Snowy Owl on the Pacific coast, Princess Parrot in the Outback, Lovely Cotinga at the
  Rainforest Lodge); home rarities (a wanderer reported at your own home, no trip needed); bird ringing (banding)
  at the observatory's ringing hut as a small mini game; a county list per place.

- **More expedition mini games** (Claude, 2026-12-26; Monti picked Hokkaido's "Signs in the snow" first, built in
  1.30.0; the rest not approved; doc https://claude.ai/artifact/RyYUS4P2qyDdAkPPESdK7n): Andes "Bomarea rounds"
  (watch the spatuletail's flower route, aim the tripod at its next stop; a lead) or "Calling Maria" (worms and a
  soft call; a second look at an antpitta); New Zealand "Radio tracking" (turn the antenna toward the strongest beep;
  a lead) or "Bag check at the wharf" (tap the stowaways before the ferry; a second look). Other reward kinds offered:
  a second look (one extra roll for a bird missed this trip) and a steady shot (more footage on repeats). Open
  questions: should a revisit or a place whose legend is found still offer a game (with a steady shot)? A "Signs"
  journal page that sketches each sign the first time it is seen?
- **Holidays, the rest of the list** (Monti liked Claude's list on 2026-12-25 with the changes in
  [DECISIONS.md](DECISIONS.md); Christmas, New Year, Valentine's Day, Lunar New Year and Easter are built (1.23.0, with the heart petals, the paper dragon and the wobbling egg); May Day, World Migratory Bird Day, Pride and the Fourth of July with their hats in 1.24.0; Wattle Day, the Day of the Dead, Diwali and Halloween (witch hats, bats, a witch) in 1.25.0; Bonfire Night, Thanksgiving and Hanukkah in 1.26.0; that is the whole list). Proposed lengths:
  New Year (December 27 to January 1, fireworks; built in 1.22.0), Lunar New Year (15 days, red lanterns),
  Valentine's Day (3 days, a heart garland), Easter (Good Friday to Easter Monday, painted eggs), Pride (all of June,
  all three US homes), Fourth of July (July 3 to 5, fireworks on the 4th, all three US homes), Halloween (the week up to
  October 31), Day of the Dead (November 1 and 2, Desert Canyon), Diwali (5 days, oil lamps), Hanukkah (8 nights, one
  more candle each night, a switch that starts off), Thanksgiving (a week, harvest display, US homes), May Day and
  Bonfire Night (3 days each, English Hedgerow), Wattle Day (a week from September 1, Outback; Australia Day skipped),
  World Migratory Bird Day (second Saturdays of May and October, paper bird garlands, Rainforest Lodge, no country
  named). Motion ideas, all approved by Monti ("All", 2026-12-25): lights that twinkle (built),
  a bird in a tiny Santa hat (built; December 16 to 30, then a party hat on December 31 and January 1), heart petals drifting (Valentine's), an egg that wobbles when tapped (Easter), a rainbow
  pinwheel or flag in the breeze (Pride), flickering flames (Hanukkah, Diwali), marigold petals and monarchs (Day of
  the Dead), tumbling leaves (Thanksgiving), bats at dusk, a flickering pumpkin and a rare witch across the moon
  (Halloween), a paper dragon gliding past (Lunar New Year), sparklers and distant fireworks (Bonfire Night), a big
  flock crossing the sky (Migratory Bird Day). Big ones stay rare and pass behind the porch like the birds.
  Holiday hats for later holidays, Monti's picks from Claude's list (2026-12-25): "Flower crown seems nice. Price
  rainbow bow is good. 4th of July top hat is good. Explorer hat is good. Leave the rest of for now", then "Witch hat
  is good too". So: a flower crown (May Day), a rainbow bow (Pride), a star-spangled top hat (Fourth of July), a tiny
  explorer's hat (Migratory Bird Day; drawn as a soft birdwatcher's hat after Monti swapped out the first pith helmet) and a witch hat (Halloween), each arriving with its holiday. The rest of the
  list (heart headband, bunny ears, wattle sprig, marigold crown, bobble hat, leaf crown) is left out for now.
- **Random trip pick** (Monti's original idea, 2026-11-29): "Sessions on vacation could randomly select a bird you
  saw and add it to your home list." The game uses a player pick instead (decided 2026-12-19). The engine still
  supports a random pick, so this could come back as an option.
- **Expeditions** (Monti's idea, 2026-12-22: "Maybe destinations that aren't tied to regional start locations but you
  can try to find extremely rare birds"). **Approved 2026-12-22, being built** (see [DECISIONS.md](DECISIONS.md)):
  [new travel and more birds](https://claude.ai/artifact/7HdyXxB7UnY4AWNzEyRqfo). Travel-only places, never a home
  choice, each with 5 or 6 birds and one hard-to-find legend bird. A miss brings back a clue that raises the odds;
  enough clues guarantee the find. Birds stay in an Expeditions journal section (photo, keepsake, a decorative porch
  souvenir per legend bird) rather than visiting the porch. Candidates, recommended first three:
  - Hokkaido Winter Marsh: Blakiston's Fish Owl, Red-crowned Crane, Steller's Sea Eagle, Ural Owl, Whooper Swan,
    Crested Kingfisher
  - Andean Antpitta Farm: Marvelous Spatuletail, Giant Antpitta, Jocotoco Antpitta, Andean Cock-of-the-rock,
    Sword-billed Hummingbird, Plate-billed Mountain-Toucan
  - New Zealand Sanctuary Island: Kākāpō, Takahē, Hihi, Kākā, Kea, North Island Brown Kiwi
  - Later: Shoebill Swamp (Uganda), Birds-of-Paradise Hides (West Papua), Lapland Winter Feeder (Finland)
- **Full new home regions** (Claude, 2026-12-22, not approved): Kenyan Safari Lodge, Japanese Garden, Indian
  Courtyard, Lapland Cabin. About three times the work of an expedition each (12 birds with porch poses, a porch
  scene, a home choice). See the plan linked above.
- **Seasonal and time-of-day birds:** rare birds that only come in certain seasons or at certain times of day.
  Suggested by Claude on 2026-11-28, never approved.
- **Night birds and the porch light** (Monti's idea, 2026-12-23: "We should consider some night birds too. Owls
  showing up at night might be a nice addition to the more boring night scenes."). **Approved 2026-12-23 ("Two parts, owls first"), see [DECISIONS.md](DECISIONS.md). Part 1 (night rules, porch light and moths, Owl Box, six owls) built in 1.15.0; part 2 still to build.** Claude's plan:
  [Night birds and the porch light](https://claude.ai/artifact/Ry3Xc6FU2MkKVMStZax6pU). Day birds mostly roost from
  8 PM to 5 AM (the seed lasts the night); the porch light comes on at dusk with moths round it; the Porch Lantern draws
  moth hunters; a new Owl Box draws box-nesting owls (now and then one dozes in its doorway by day); night birds are
  often "heard" first (journal page with the call written out) and the trail cam takes night shots, so daytime
  players can collect them too. First wave, two per region: Eastern Screech-Owl (grey and red forms) and Common
  Nighthawk; Western Screech-Owl and Northern Saw-whet Owl; Elf Owl and Lesser Nighthawk; Tawny Owl and Barn Owl;
  Black-and-white Owl and Common Pauraque; Tawny Frogmouth and Australian Boobook. The Elf Owl would move here from the
  second-wave list below. Needs the engine to know the local hour (today time of day never changes the rules), so it
  would follow the seasons build.
- **Second wave of new birds** (from the 2026-12-22 research, not approved): the 36 candidates left after the first
  wave of 24 (see [DECISIONS.md](DECISIONS.md), 2026-12-22, and the
  [research doc](https://claude.ai/artifact/QhU59okv1FS6Dnic7J1yVy)), maybe as seasonal visitors:
  - Eastern Backyard: none left (Red-bellied Woodpecker, American Robin, Indigo Bunting, Rose-breasted Grosbeak,
    Red-winged Blackbird and White-throated Sparrow were added 2026-12-23)
  - Pacific Coast: none left (Northern Flicker, Rufous Hummingbird, California Scrub-Jay, Band-tailed Pigeon,
    Golden-crowned Sparrow and Townsend's Warbler were added 2026-12-23)
  - Desert Canyon: none left (Inca Dove, Hooded Oriole, Gilded Flicker, Black-throated Sparrow and Abert's Towhee were
    added 2026-12-23; the Elf Owl came as the desert's owl in 1.15.0)
  - English Hedgerow: none left (House Sparrow, Song Thrush, Eurasian Jay, Dunnock, Coal Tit and Eurasian Nuthatch were
    added 2026-12-23)
  - Rainforest Lodge: none left (Rufous-tailed Hummingbird, Collared Aracari, Bananaquit, Hoffmann's Woodpecker,
    Golden-hooded Tanager and Buff-throated Saltator were added 2026-12-23)
  - Outback Station: none left (Cockatiel, Spinifex Pigeon, Crimson Chat, Yellow-throated Miner, Spiny-cheeked
    Honeyeater and Mulga Parrot were added 2026-12-23)
- **New birds, critic leftovers** (2026-12-22, each batch ended at 7.5 vs Neko Atsume 8.5): the Black-headed Grosbeak
  still reads close to the Baltimore Oriole at porch size; the two nuthatches share one template; dark birds (Willie
  Wagtail, Passerini's Tanager, Phainopepla, Blackbird) lose shape in the fly and fluff poses; the Pyrrhuloxia is drawn
  bigger than the thrasher; the Eurasian Wren and Carolina Wren could be told apart better; the Diamond Dove is pale on
  cream. The cast at the Back Garden and Woodland Edge now has the same two leaders (chickadee and titmouse).
- **Female looks, critic leftovers** (2026-12-22, last score 7.5 vs Neko Atsume 8.5): a "pair moment" where a male
  and female visit together with a shared action and its own photo or stamp; switch the diary text and pronouns to
  match the look shown; a bigger first-female event than a toast; the three hummingbird females still look alike.
  Dark-eyed Junco and Australian Magpie have female art that is not used (judged too close to the male).
- **"On air" badge on the porch** linking to the studio while a stream is live (engine supports it, not built).

- **From the 2026-12-23 "weakest part" review** (Claude's ideas, not approved; Monti picked seasons and rare
  plumages from the same list):
  - **Scrapbook pages:** make-your-own scrapbook pages from photos, stickers and keepsakes, as a late-game way to spend.
  - **Visible porch and yard upgrades:** let the porch and yard grow visibly (plantings, a bigger deck, a pond)
    instead of the invisible habitat reserves.
  - **Night visitors drawn by the porch light:** moths at the light and the birds that come for them. (Owls and night
    birds now have their own plan, "Plan owls and night birds"; Monti chose "Two parts, owls first".)
  - **Alert and badge overload:** fewer and calmer badges and notices (99+ on the Porch tab, dozens on Journal).
- **Seasons and rare plumages, next steps** (Claude's ideas, not approved):
  - Rare looks on expedition birds (a leucistic kea, a pale kiwi), drawn in `js/art/expedition.js`.
  - Baltimore Orioles wintering at the Rainforest Lodge (October to April), so "your oriole went south" becomes a
    story; English Hedgerow and Outback migrants of their own (swallow, chiffchaff, nomadic budgerigar flocks).
  - "Waxwing winters": Bohemian Waxwings come in irruption years only, many some winters and none in others.
  - A light lure for rare looks (a hint in the porch notes, or a winter food that makes them a little likelier), so
    the player can do something about them, as Neko Atsume's goodies draw its rare cats.
  - Tag the months of the second-wave birds as they land (wintering, breeding and passage birds among the 36).

## Critic leftovers (latest round of each part)

- **Rare bird chases (1.31.0), round 3 of 3, 6.5/10** (birder 7.5, design 5.5, engine 8, UI 6.5): the economy
  points are an open question above. Smaller: the news card draws a male, but a female may come (autumn strays are
  often young or female birds); a hummingbird wanderer can sit on a seed-feeder perch; "About fifty" White-throated
  Sparrows in Britain may be high (one source said about 50 to 2022; the critic remembered 35 to 40); Vermilion
  Flycatchers now nest in coastal southern California, so "rare on this coast" reads as the northern coast. The
  critic also reported that `migrate` re-rolls `rng` and `nextNightAt` on some current saves, the same on main
  (not checked).
- **Signs in the snow, critic leftovers** (1.30.0, 2026-12-26). After 3 loops: birder critic 6.5/10 accuracy,
  6.5/10 polish (round 2's critic gave 7 for accuracy); feel 6.5/10, 6 vs Neko Atsume 8.5. Not wowed.
  - The fish owl print still reads as a symmetric X: a K shape (inner front toe longest, back toe shortest, outer toe
    swung to the side) with padded toes.
  - The Ural owl feather lost its bars in the last pass (reads as a fern); 70% of the fish owl feather, bars back,
    fine fringe. The char's fins hang straight down; sweep them back. Trout scales read as bubbles. The swan feather
    is the biggest thing on the bank. The sea eagle print's back toe is too long (reads as a crane). The hare's soft
    edge is a blur filter, not vector. Both pellets share one fibre style.
  - The porch marker's prints read as tiny flying birds at phone size: three prints, the nearest bigger.
  - Feel: it still reads like a quiz with the answer key above; ideas: tap a mark for a big close-up where the edge
    and size tells are drawn large; a toast for the note near the tap (at 360x640 the note shows above, off screen
    after scrolling); a warm line for a round with mistakes too; one name for the fish (char, trout).
**Porch views (1.20.0)**, final critic after 3 loops (out of 10), then a polish pass on the shapes it flagged (not
re-scored): Hardwood woods 6.5, Salt marsh shore 8, Redwood grove 7, Mountain lake 7.5, Adobe town 7.5, Cottonwood
creek 7, Village green 7, Seaside 7.5, Jungle river 7, Volcano view 7, Gum creek 7.5, Bush coast 7.5. Leftovers:
woods' middle trees still a little toy-like and the band busy; redwoods have no open sky and spring is close to
summer; the desert monsoon clouds touch the top-left toy zone; village and seaside crowd their buildings into a band
with an empty lower meadow; jungle river water still reads a little flat; outback creek gum and coast headland fill
part of the top-left zone; a "bush coast" is a loose fit for an "outback station" region (Monti may prefer another
theme). The new views run 100-180 KB per SVG with a season, at or above the classic views' top.

Latest scores, ours vs benchmark, out of 10:

| Part | Score | Benchmark |
| --- | --- | --- |
| Whole game (2026-11-30, before the last fixes) | 6.5 | Neko Atsume 8.5 |
| Livestream feeder cam (2026-12-04) | 6 | Real feeder cams 8 |
| Carolina wren (2026-12-03) | 7 | Neko Atsume 9 |
| Visual QA sweep (2026-12-03) | 8 | (no benchmark) |

What the critics still want:

- **Livestream:** the biggest setups look like a row of vessels on a strip with empty sky above, not a heaped buffet
  that fills the frame. Claude's proposed next loop: rebuild each setup around one big textured log or stump that
  fills the frame. Back Garden and Woodland Edge still look too alike.
- **Carolina wren:** you rarely get a proper "first visit" moment with it, and it looks small at the feeder.
- **Whole game:** common birds crowd the porch, the feeder runs dry if you neglect the game, and the porch is
  always dark for evening players. The whole game hasn't been rescored since the 2026-11-30 fixes.

- **Owls, critic leftovers** (1.15.0, 2026-12-23). Final birder critic after 3 loops: 8/10 polish, 8.5/10 accuracy
  ("nearly, not fully" wowed). Boobook 9/9, Black-and-white 9/8.5, Eastern Screech 9/8.5, Western Screech 8.5/8.5,
  Tawny 8/8, Elf 7.5/8. Still wanted:
  - Peck pose: the three-quarter head lets an ear tuft stick out like a horn and squashes the face.
  - Fly pose: the shared template gives a cape look; the Black-and-white Owl's tail reads like a comb; the Elf Owl's
    head is too big and its wings too long in flight.
  - Tawny Owl: a crisper facial-disc rim and finer mottling. Black-and-white Owl: barring on the nape, a darker iris.
    Elf Owl: the white throat strip; its face sits deep in the Owl Box hole.
  - Gift pose: a pellet should not be carried in the bill, and the gift halo covers the bill.
  - Owl Box at night: the face in the doorway could be dimmed to match the night porch.
  - Tuning question: an owl sleeps in the Owl Box only about once every 4 days (Eastern Backyard, `TUNING.night.roost`
    0.15), which may feel slow for 70 trinkets. Not changed without Monti.
  - Not done by the critics: the night porch with an owl was checked by Claude on screenshots only.
- **Expeditions, critic leftovers** (1.7.0, 2026-12-22). Final scores: rules 8.5/10 safety and 6.5/10 feel; screens
  7/10 vs Neko Atsume 8.5; Hokkaido art 8.5/10 polish and 8.5/10 accuracy (birder critic, "mostly wowed").
  - A finished place has little pull to go back: a revisit returns less than its fare and the legend is caught once.
    Ideas: a rare photo or variant on revisits, a seasonal visitor, or the fish owl's mate (the clues already hint
    at "two of them").
  - The fish owl hunt still leans on the guaranteed 7th clue; a steeper clue ramp would make more finds feel lucky.
    Each hunt-only expedition also costs a scarce feather.
  - Only the trail cam really changes the odds; the zoom lens, tripod and mic mostly raise footage fees.
  - Unfound silhouettes: Steller's Sea Eagle still reads a bit like a parrot, the fish owl and Ural Owl shapes are
    plain. The found eagle's bill looks large for its head; the found swan sits on a dome of water.
  - The crane keepsake is a white feather with a black tip; real crane black is on the tertials (an all-black
    tertial would be truer). The down keepsake reads a little like straw.
  - While field notes are waiting, the top bar shows the pre-notes coins but the shop uses the real amount.
  - The "notes waiting" card still shows the fare chips next to "Open the field notes".
  - tools/sim.mjs bots don't play expeditions, so days-to-complete is not measured.
- **Andean Antpitta Farm, critic leftovers** (1.8.0, 2026-12-23). Final birder critic after 3 loops and a polish
  pass: 8.5/10 polish, 8/10 accuracy ("pleased, not wowed"; the spatuletail reveal is the wow moment).
  - Tree ferns still look a little like palms at scene size: a frond or two angled toward the viewer and a rough,
    scaly trunk edge would help.
  - The Jocotoco's white puff has stacked grey lines that read a little like a folded napkin: one or two soft
    strokes and a more tufted edge.
  - The cock-of-the-rock's crest was reworked in the polish pass after the critic's last look (a rounded dome with
    the bill tip showing); a fresh critic hasn't scored that change yet.
  - The locked "sealed postcard" teaser only shows the first expedition.
- **New Zealand Sanctuary Island, critic leftovers** (1.9.0, 2026-12-23). Facts critic 8/10 accuracy, 8/10 charm.
  Final art critic after 3 loops: 8/10 polish, 8.5/10 accuracy ("close, not wowed"). A polish pass then softened the
  takahē wing (the critic's biggest leftover), the kākāpō barring and the wiper keepsake; not re-scored.
  - The night scene (Whenua Hou) still uses the day scene's layout: sea at left, hill at right, the same tree spot.
  - The kea's scallops are still regular rows; vary them and fade them on the breast and nape.
  - The takahē wing blend uses an SVG blur mask, checked in Chromium only, not yet on an Android WebView.
  - Kākāpō Recovery volunteers apply; the game's framing ("on the roster") is a simplification.

- **Second wave of new birds, part 6, critic leftovers** (1.18.0, 2026-12-23). Final birder critic after 3 loops:
  7/10 polish, 7/10 accuracy (Spiny-cheeked Honeyeater 7.5/7.5, Hoffmann's Woodpecker 7/7.5, Yellow-throated Miner
  7/7, Buff-throated Saltator 7/6.5, Mulga Parrot 6.5/7, Golden-hooded Tanager 6.5/6.5). A polish pass then rebuilt the
  saltator's throat stripe (it read as a crack, and as a mouth in flight), the tanager's mask (a gold helmet with a
  black visor), the miner's mask, the Mulga's tail and head ring, the woodpecker's barring, and the turk's-cap keepsake
  (its bite read as an eye); not re-scored.
  - Hoffmann's Woodpecker: its white rump in flight is faint against the pale body; on the feeder cam it pecks the
    seed dish in the level porch peck pose.
  - Buff-throated Saltator: the turk's-cap it holds in its journal pose is the older drawing, not the new keepsake's.
  - Golden-hooded Tanager: a tiny step where the violet edge crosses the head's rim (seen at 3x).
  - Mulga Parrot: the female's red nape patch is as big as the male's, only duller.
  - The Rainforest Lodge and Outback Station feeder cams still show a "Back Garden" label and a garden backdrop.
- **Second wave of new birds, part 5, critic leftovers** (1.17.0, 2026-12-23). Final birder critic after 3 loops:
  6.8/10 polish, 7/10 accuracy (Dunnock 7.5/8, Eurasian Nuthatch 7.5/8, Black-throated Sparrow 7/7, Abert's Towhee
  6.5/6, Coal Tit 6/6.5). A polish pass then reshaped the coal tit's cheek (it kept reading as a grinning mouth), nape
  and wing bars, gave the towhee a crisp black face, pale pink bill and a real rust undertail, gave the nuthatch legs on
  the bark, moved the towhee's song marks off its face, and fixed the sparrow's face, bib and tail, the dunnock's back
  and ear patch and the beech trunk (its hole read as an eye); not re-scored.
  - Abert's Towhee: the black chin carried below the head shows as a small tab at journal size.
  - Coal Tit: the two rows of wing dots can blur into faint streaks at 64 px.
  - Black-throated Sparrow: the squeezed dust-bath eye next to the black lores can look like an "X" (house style).
  - Dunnock: under the lifted wing in the flick pose the back is plain brown; it keeps the round-head sleep tufts.
- **Shared bird-art style, idea for Monti** (2026-12-23, from the part 5 critic): the critic marked the same
  template faults on every bird, old ones too: head circles with an outline ring, outlined "sticker" wings,
  parallel-tick feather detail, flat plank tails, and ear-like tufts on round sleep heads. Fixing them would change
  every existing bird, so it needs Monti's go-ahead. Also: in the Desert Canyon, the Curve-billed Thrasher lying flat
  in the dust bath with its eyes shut reads as dead at a glance.
- **Second wave of new birds, part 4, critic leftovers** (1.14.0, 2026-12-23). Final birder critic after 3 loops:
  7/10 polish, 7.5/10 accuracy (Grosbeak 7.5/7.5, Townsend's Warbler 7/7.5, White-throated Sparrow 7/6.5,
  Golden-crowned Sparrow 6.5/7, Band-tailed Pigeon 6.5/7, Red-winged Blackbird 6.5/7.5). A polish pass then gave the
  White-throated a brown back, moved the pigeon's white crescent and green patch onto the neck, rebuilt the
  Golden-crowned's crown without a hard cap, gave the blackbird a tall cattail, the warbler separate flank streaks
  and white tail panels, and the grosbeak a rose wedge; not re-scored.
  - Wing bars across the game still read a little like parallel slashes (house style).
  - Heads are drawn as circles; the throat and nape fixes soften the join but the shape stays.
  - The Townsend's Warbler keeps a thin yellow line under the bill (the real bird is black to the bill) so the open
    bill in song doesn't read as a black mouth.
- **Busier porches and keepsake luck, open question** (2026-12-23, found while adding the part 4 birds): with seven
  mixed-seed regulars, the Eastern Backyard and Pacific Coast starter porches now average about 6.8-6.9 visits an hour
  against the test's ceiling of 7, so more birds there may need a tuning decision on the arrival cap. With 97 birds and the seasons, 2 of 8 sixty-day
  Rainforest Lodge test games (seeds 1 and 6) end 2 keepsakes short of the full set (95/97); the test's own game (seed
  4) still completes it. With 11 more birds to come, a stronger keepsake catch-up for long-seen birds may be needed.
  Keepsake part decided 2026-12-23: Monti chose "Let it run longer" (see DECISIONS.md); the test now checks each
  keepsake within 60 days of its bird's first home visit. The arrival-cap part is still open. Arrival margins that moved with part 5: the Desert Canyon starter porch now averages
  6.94 visits an hour against the ceiling of 7, and the roadrunner's honest chase on a cosy porch is 3.27 against the
  test's limit of 3.50.
- **Second wave of new birds, part 3, critic leftovers** (1.13.0, 2026-12-23). Final birder critic after 3 loops:
  6.9/10 polish, 7.4/10 accuracy (Bananaquit 7.5/8, Hummingbird 7/8, Cockatiel 7/7.5, Crimson Chat 7/7.5, Aracari
  6.5/7.5, Spinifex Pigeon 6/6.5). A polish pass then fixed the pigeon's wing bars, breast bands, face stripe and crest,
  the cockatiel's white shoulder and face edge, the aracari's sleeping face, breast spot, band and rump, the chat's mask,
  throat and red "skirt", the hummingbird's belly and tail join and the bananaquit's eyebrow and throat; not re-scored.
  - Collared Aracari: the bill could be longer, the nape collar softer, and the tail one graduated shape; the red rump
    is small in flight; the bird is still dark at phone size.
  - Cockatiel: the tail could be one long graduated point; the female's yellow forehead wash hardly shows at 64 px.
  - Rufous-tailed Hummingbird: a longer, square-ended tail with a dark tip band when perched.
  - Spinifex Pigeon: the fine wing bars read as texture at porch size.
  - Galah (not new): it can stand in front of the outback flower box and hide it.
- **Second wave of new birds, part 2, critic leftovers** (1.12.0, 2026-12-23). Final birder critic after 3 loops:
  7.5/10 polish, 8/10 accuracy (Song Thrush 8.5/9, Inca Dove 8/8.5, Jay, Oriole and Sparrow 7.5/8, Gilded Flicker
  6.5/7.5). A polish pass then redrew the Gilded Flicker's moustache as a straight bar, gave it round spots, and fixed
  the sparrow's wing bar and the gold feather keepsake; not re-scored.
  - Eurasian Jay in flight: the head sinks into the round body; push it forward so the neck shows.
  - Inca Dove sunning: the tail is still a straight grey plank; taper it and show the white edges.
  - Dust-bathers: the flung puff above the back reads a little like a thought bubble; a few low puffs behind the
    tail would be better. On the porch the bather sits on the dust bowl's rim rather than in the dust.
  - Hooded and Baltimore Orioles, fluff pose: the back patch reads like a bandage.
  - The Elf Owl is no longer in this list: Monti chose to build it as a night bird (2026-12-23).
- **Second wave of new birds, part 1, critic leftovers** (1.10.0, 2026-12-23). Final birder critic after 3 loops:
  8.5/10 polish, 8.5/10 accuracy ("close, not wowed").
  - Northern Flicker: in the dust bath and sleep the black bib wraps round the neck like a collar; in sleep and sing
    the male's red moustache runs off the gape and reads a little like a mouth.
  - Indigo Bunting female: the buff wing bars are long slashes; two short faint bars on the shoulder would be truer.
    The male shows no wing in flight.
  - Rufous Hummingbird female: at journal size the orange throat spot sits like a lip under the bill.
  - California Scrub-Jay: the flying tail is a flat paddle. Red-bellied female: the red nasal tuft reads like a
    nose dot.

- **Seasons and rare plumages (2026-12-23, after 3 loops):** seasonal bird looks 8/10, rare plumage art 6.5/10,
  seasonal scenery 7.5/10, screens 6/10, month tables 7.5/10 (birder and Neko Atsume critic; "wowed" on the looks
  and scenery). Left over: the winter male and female goldfinch are close at porch size; the starling's bill should
  turn yellow from January while it is still spotted (split the bill from the spots); leucistic small grey birds
  (chickadee, titmouse, junco) are near-identical pale birds, keep a ghost of their cap or hood; a one-line rare note
  per family instead of one sentence for every species; Pacific Coast summer and autumn, and Eastern Backyard spring,
  are hard to tell apart at phone size (sky and light per season, bare trees in March); the rare moment could still
  be bigger (a chime, a one-off keepsake); the budgie's back should be scalloped, not spotted; on Travel, use a
  colour other than gold for "in season".
- **Stays and wilderness scenes (1.28.0)**, third critic round: Travel 6.5/10, stay porch 7, Hokkaido 7.5, Andes 6,
  New Zealand 7. Left over: "Who comes home?" is still a long list of tall cards (a 3-column grid would help) and its
  dots mean "shy" here but rarity on the desk; the stay postcard shows a heart row, a tally line and "2 of 2 invites
  used" together, which reads as three counts; a desk place card runs past the nav bar before "Plan a stay"; "To the
  porch" could be "See this porch"; the permit doesn't say an expedition brings no invite; the Andes scene still reads
  more as jungle than farm (a tin-roofed shed or feeding-station sign), its legend sign (a small hummingbird squiggle)
  doesn't read (a dropped spatule tail feather would); the Hokkaido low birch branch shows only its dashes and looks
  like a dotted pointer; the New Zealand kākāpō chews look like cotton balls and the tree-fern fronds top right hang
  from nothing; the recap card's tape sits over the title's first line.
- **Streams and grants while travelling (1.29.0)**, third critic round 7/10 (7, 7, 7): on a stay before going live, the
  banner's "ends with your trip in 20h" sits beside "lasts ~3h 25m" and reads as a clash (say the trip limit only when it
  cuts the stream short); the grants page says the pause three times (header, tag, footer) and "due in 67h 49m" should
  read "2d 20h"; the cam tag "Back Garden" next to "Live from the English Hedgerow" reads like the home cam.
  Separate idea from Monti, for its own thread: expedition mini games that help the outcomes.

## Known bugs

- A female bird's card on the porch can show the male's journal note under her own text (seen 2026-12-26 on a female
  Passerini's Tanager: "Black velvet… He sits…").
- A bird on a back-row trellis seat (spot 3) can stand in front of the expedition souvenirs on the railing (seen
  2026-12-23 with the carved owl and the gourd; the trellis's second seat could also cover the third souvenir).
