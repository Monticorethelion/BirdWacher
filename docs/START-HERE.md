# Porchlight Birds: start here

**What it is:** a cozy idle birdwatching game for Android phones, in a scrapbook style. Put out a feeder on your
porch, wait for birds, photograph them, run a bird-feeder livestream, and travel to bring new birds home.
114 real species across 6 regions (6 of them owls that come at night), plus 18 rare birds on 3 expeditions. Plain web code (no build step) wrapped as a signed Android app.

## Status (2026-12-31)

- **Version 1.32.0** (2026-12-31): **phone alerts, a daily visit and feeders that hold half** (save v16). In the
  Android app the phone tells you when rare bird news comes in (a report, a reported bird at your porch, the bird you
  went chasing), when the feeder runs empty and when a livestream wraps up, worked out ahead on the phone with no internet; a switch for each in
  Settings, quiet from 10 PM to 8 AM unless the player picks other hours or turns them off. It is the app's first permission (notifications). The first visit of each day
  pays the next day of a 7-day week (25 coins, 100 coins, a feather, 150 coins, a feather, 200 coins, 5 feathers);
  skip a day and it starts over. Every feeder holds half, so a fill lasts a workday or a night, not a whole day (paid
  seed that no longer fits goes back to the pantry). See [DESIGN.md](DESIGN.md), "The porch".
- **Version 1.31.0** (2026-12-27): **rare bird chases and the Bird Observatory** (save v15). After the 5th trip,
  "Rare bird news" on the Travel desk reports a bird you know from home turning up somewhere it doesn't belong (22
  real wanderers). Chase it on a 3-hour or one-day stay there; finding it pays golden feathers and puts it on its
  journal page under "Far from home", and a 3-star photo gets the record accepted. The Bird Observatory (six levels,
  feathers and coins) brings more news that lasts longer. See [DESIGN.md](DESIGN.md), "Rare bird chases".
- **Version 1.30.0** (2026-12-26): **Signs in the snow**, the first expedition mini game (Hokkaido). Once per
  Hokkaido expedition, while its legend is still unfound, "Walk the bank" (or the fresh prints on the bank) opens a
  snowy stream bank with six marks; tap the three the night visitor left, with a field guide. No timer, no fail: the
  round ends when all three are found. No wrong tap is half a clue toward the legend, otherwise a quarter, counted
  when the trip ends and only if the legend was missed (so it never gives the trip away); parts add up to whole clues
  with their own diary pages. No save version change (old saves get the new fields empty). See
  [DESIGN.md](DESIGN.md), "Expeditions". The Andes and New Zealand games are ideas in [BACKLOG.md](BACKLOG.md).
- **Version 1.29.0** (2026-12-26): streams and grants while travelling. On a stay you can go live: the place's birds
  come, a new place draws extra buzz (x1.5), and the stream ends with the trip. Grants you can do anywhere carry on;
  ones tied to home wait till you're back. An expedition puts every grant and any stream on hold. No save version
  change. See [DESIGN.md](DESIGN.md), "Travel".
- **Version 1.28.0** (2026-12-26): **trips are stays.** Book 3 hours, 1, 2 or 3 days or a week; your porch moves to
  that place (its view, which you can change any time, its seasons, holidays and birds), starts bare with an option to
  set out your home setup, and home pauses (grants too). Each full day earns one invite home, 3 hours earns half, and
  halves carry over; tap "Invite home" on a bird. "Go home" on the Travel tab ends a stay early (full days count).
  Expeditions are now 3-hour wilderness trips with a scene per place instead of the porch. Save version 14 (old saves
  upgrade; a trip under way finishes the old way). See [DESIGN.md](DESIGN.md), "Travel".
- **Version 1.27.0** (2026-12-25): the Travel desk hints at holidays kept at other homes. A "Holidays elsewhere" card
  lists those on now and those starting within a month (or, when none are, the next one), with where, when and a
  short line on what each holiday is; destination cards add "Pride on now" or "Bonfire Night in 3 days". Hanukkah is
  hinted at everywhere until the player turns it on or off. Nothing shows while every holiday is switched off. No save
  version change.
- **Version 1.26.0** (2026-12-25): three more holidays: Bonfire Night at the English Hedgerow (a tin storm lantern,
  sparklers, a bonfire far off, small fireworks over the village), Thanksgiving at the three US homes (a bundle of dried corn, tumbling leaves) and
  Hanukkah at every home behind a switch that starts off (a paper star garland, a menorah that lights one more candle
  each night). No save version change.
- **Version 1.25.0** (2026-12-25): four autumn holidays: Wattle Day at the Outback Station (golden wattle), the Day
  of the Dead at Desert Canyon (papel picado, marigolds, monarchs), Diwali (a paper star lantern, an oil lamp) and
  Halloween (a pumpkin lantern, paper bats, bats and a rare witch in the sky, witch hats) at every home. No save version
  change.
- **Version 1.24.0** (2026-12-25): four more holidays with their hats: May Day at the English Hedgerow (a May garland,
  flower crowns), World Migratory Bird Day at the Rainforest Lodge (a paper bird mobile, a rare flock, soft birdwatcher's hats),
  Pride (a rainbow windsock, rainbow bows) and the Fourth of July (bunting, top hats, red, white and blue fireworks) at
  the three US homes. Settings shows only the home's own holidays. No save version change.
- **Version 1.23.0** (2026-12-25): three more holidays on the porch, every home: Valentine's Day (a paper heart
  garland, heart petals drifting past), Lunar New Year (red paper lanterns that glow at night, a rare paper dragon) and
  Easter (painted eggs, tap the big one to make it wobble, a spring wreath). Easter and Lunar New Year move each year
  and are worked out on the phone. No save version change.
- **Version 1.22.3** (2026-12-25): song marks fixed (Monti: "let's check bird singing lines. They appear to be
  backwards"). A bird facing left drew its notes, coos and shout lines the wrong way round, back over its own head;
  now they leave the bill the same way as on a bird facing right. And where a long bill reaches the edge of the
  drawing (the blue jay, doves, thrashers), the marks rise above the bill instead of being pushed back over the
  face. No save version change.
- **Version 1.22.2** (2026-12-25): a bird in a holiday hat keeps the hat in its photos, also after the holiday
  (Monti: "Santa hats are not making their way into pictures either ... players might expect to see that in the
  photo"). Older photos look as before. No save version change.
- **Version 1.22.1** (2026-12-25): New Year's redrawn in silver and gold (Monti: "Let's go with a silver and gold
  look like sparkles"): a black and gold year banner as the focus, white string lights on the beam and the railing,
  thin gold and silver spirals, gold and white fireworks, nothing on the floor. Settings has one "All holidays"
  switch that turns every holiday off. No save version change.
- **Version 1.22.0** (2026-12-25): **New Year** on the porch from December 27 to January 1 (streamers, a year banner,
  a paper chain and confetti) with fireworks on New Year's Eve and New Year's night, and about one visitor in four
  comes in a hat: a Santa hat from December 16 to 30, a party hat on December 31 and January 1. Both have a switch and a preview in Settings. No save change. See
  [DESIGN.md](DESIGN.md), "Holidays".

- **Version 1.21.0** (2026-12-25): **holiday decorations**, starting with Christmas. From December 13 to 26 by the
  phone's date every porch gets coloured bulbs along the beam (they twinkle after dark), a wreath on the corner post
  and greenery with bows on the railing, each home its own way (holly in England, a chile wreath and luminarias in the
  desert, poinsettias at the lodge, gum leaves and tinsel in the Outback). Santa's sleigh crosses the sky from 6 PM on
  Christmas Eve to 6 AM on Christmas morning. Settings has a switch per holiday and a "Preview on the porch" to see
  any holiday and time of day at once, Santa included. No save version change (an optional `holidays` field). See
  [DESIGN.md](DESIGN.md), "Holidays"; the rest of the holiday list is in [BACKLOG.md](BACKLOG.md).
- **Version 1.20.0** (2026-12-25): **porch views**. Every home region has two new views from the porch beside the one
  it always had, 18 in all, each with its own seasons: Eastern Backyard (Hardwood woods, Salt marsh shore), Pacific
  Coast (Redwood grove, Mountain lake), Desert Canyon (Adobe town, Cottonwood creek), English Hedgerow (Village green,
  Seaside), Rainforest Lodge (Jungle river, Volcano view) and Outback Station (Gum creek, Bush coast). You pick one
  when you choose a home or move house, and can change it any time for free on the Travel screen ("Porch view").
  A view is scenery only: birds, prices and seasons stay the region's. Current players keep the view they have. No
  save version change (an optional `homeView` field). Birds flying past stay behind the porch and everything on it
  in every view (tested). Built over 3 builder and critic loops per region, then a final critic and a polish pass:
  final scores 6.5 to 8 of 10 (see [BACKLOG.md](BACKLOG.md)). See [DESIGN.md](DESIGN.md), "Porch views".
- **Version 1.19.0** (2026-12-25): male and female nicknames. A species whose female looks different now has a
  nickname for him and another for her, and the player can rename any bird from its journal page (or name it before
  the porch does). The porch's bird card shows the visiting bird's own name. Names are kept in the save (an optional
  `nick` field on journal entries, no save version change).
- **Version 1.18.2** (2026-12-25): the star tag under fixed-up porch pieces is gone. Each of the 19 furniture pieces and
  toys now shows its level in its own art, in three small steps (Spruced up, Hand-painted, Heirloom): for example
  the pinwheel gets a brass pin, then painted dots and a slightly bigger head, then streamers; the rocking chair a
  knitted throw, then painted flowers, then a gilded rail. The pieces keep their size and perches. The Shop and the
  piece's card show the upgraded look and still name the level. No save change. Fresh critic over 3 loops: 6 → 6.5
  → 6.5/10, then a polish pass on its must-fix points (not re-scored).
- **Version 1.18.1** (2026-12-24): Remorce's PR 34. "Download .json" on Android no longer closes the app and leaves an
  empty file on a long game (the text waits in a temp file in the app's private cache); an import keeps both games
  (new kept slot `porchlight.save.before-update`), a full phone leaves storage as it was, and "Put this one back" brings
  its porch notes. Also the season note in every time zone, Studio fixes (sideways, Undo after "Try it", "Fill it for
  me" reasons), true owl text in the Studio and Shop, and pale birds pale all over. No save change.
- **Version 1.18.0** (2026-12-23): the second wave of new birds, part 6 of 6, the last of the backlog birds: three
  more each for the Rainforest Lodge (Buff-throated Saltator, Golden-hooded Tanager, Hoffmann's Woodpecker) and the
  Outback Station (Yellow-throated Miner, Spiny-cheeked Honeyeater, Mulga Parrot), 108 day birds and 114 in all.
  Hoffmann's Woodpecker and the Mulga Parrot have female looks. New signature poses: the saltator holding a
  turk's-cap flower, the woodpecker at a banana on a post, the miner mobbing a falcon, the honeyeater probing an emu
  bush, the Mulga picking seeds from a grass tuft. No save change. Birder critic over 3 loops: 6 → 6.2 → 7/10 polish and
  6.5 → 6.7 → 7/10 accuracy, then a polish pass on its must-fix points (not re-scored). Leftovers are in
  [BACKLOG.md](BACKLOG.md).
- **Version 1.17.0** (2026-12-23): the second wave of new birds, part 5 of 6: two more for the Desert Canyon
  (Black-throated Sparrow, Abert's Towhee) and three more for the English Hedgerow (Dunnock, Coal Tit, Eurasian
  Nuthatch), 102 day birds and 108 in all. No female looks and no migrants in this set. New signature poses: the towhee
  scratch-kicks in leaf litter, the dunnock flicks a wing, the coal tit hangs under a spruce twig and the nuthatch climbs
  head-down a beech trunk by its mud-collared nest hole. No save change. Birder critic over 3 loops: 6 → 6 → 6.8/10
  polish and 6.5 → 6.5 → 7/10 accuracy, then a polish pass on its must-fix points (not re-scored). Leftovers and a
  shared art-style note are in [BACKLOG.md](BACKLOG.md).
- **Version 1.16.1** (2026-12-23): Remorce's PR 31. Fixes the 1.15.0 crash at "Who comes home with you?" when a
  trip spotted an owl and another new bird (it blocked all travel; a stuck save recovers with this version), owl
  cards after a trip, two open tabs undoing progress, the Refill price, "Go live again" with coins in the tip jar,
  "Fill empty nooks" with a nook missing its vessel, and railing birds taking a new seat at once. The long keepsake
  test now allows until day 75 (Monti approved): the seat fix moved one sample game from day 64 to day 71. No save change.
- **Version 1.16.0** (2026-12-23): **moving house**. A "Move house" panel at the bottom of the Travel screen makes
  another region home, for coins (300 + 60 per new local). The new region's birds (and its owl) join as locals; old
  locals you've seen at the porch stay (Monti's choice), unseen ones go back to being trip finds; the old home
  becomes a trip. See [DESIGN.md](DESIGN.md), "Travel".
- **Version 1.15.0** (2026-12-23): **night and owls**, part 1 of Monti's night birds. The porch keeps the phone's
  hours: from 8 PM to 5 AM most day birds roost, the porch light draws moths, and an owl comes to the railing (one per
  region: Eastern and Western Screech-Owls, Elf Owl, Tawny Owl, Black-and-white Owl, Australian Boobook). A new Owl
  Box lets an owl sleep on the porch by day; Eastern Screech-Owls come grey or red. Save version 13. Owl art after 3
  loops, birder critic: 8/10 polish, 8.5/10 accuracy. See [DESIGN.md](DESIGN.md), "Night and owls". Part 2 (six
  other night birds, "heard" pages, night trail cam) comes later.
- **Version 1.14.0** (2026-12-23): the second wave of new birds, part 4 of 6: three more each for the Eastern
  Backyard (White-throated Sparrow, Red-winged Blackbird, Rose-breasted Grosbeak) and the Pacific Coast
  (Golden-crowned Sparrow, Band-tailed Pigeon, Townsend's Warbler), 97 in all; the blackbird, grosbeak and warbler have
  female looks. A cattail perch for the blackbird. No save change. Birder critic over 3 loops: 7 → 7 → 7/10 polish
  and 7 → 7 → 7.5/10 accuracy, then a polish pass on its main points (not re-scored). Four of them are migrants
  (the grosbeak in summer; the two sparrows and the warbler in winter). Two busy-porch tests now run more games; see
  [BACKLOG.md](BACKLOG.md).
- **Version 1.13.0** (2026-12-23): the second wave of new birds, part 3 of 6: three each for the Rainforest Lodge
  (Rufous-tailed Hummingbird, Collared Aracari, Bananaquit) and the Outback Station (Cockatiel, Crimson Chat,
  Spinifex Pigeon), 91 in all; the Cockatiel and Crimson Chat have female looks. The dust bath lost its sign post for
  a small "dust" tag, its puffs are soft, and a bird fluttering over it sits a little higher. No save change. Birder
  critic over 3 loops: 6 → 6.5 → 6.9/10 polish and 6.5 → 7.2 → 7.4/10 accuracy, then a polish pass on its main
  points (not re-scored). Leftovers are in [BACKLOG.md](BACKLOG.md).
- **Version 1.12.1** (2026-12-23): Remorce's second batch. Fixes the 1.11.0 Journal crash on expedition birds and
  shows "Rare look" on ordinary birds (#25); railing birds clear of the porch swing (#21); livestream chat counts and
  draws only birds on camera, in their real look (#15); grammar ("an American Robin", "1 coin") (#20); "Download
  .json" saves a real file on Android through Android's own "save as" screen, plus large-text fixes (#16); and the
  Studio set up one part at a time, with "Fill it for me" and a Backstage tab (#22, merged last on its own so it can
  be reverted). No save change.
- **Version 1.12.0** (2026-12-23): the second wave of new birds, part 2 of 6: three each for the Desert Canyon
  (Inca Dove, Hooded Oriole, Gilded Flicker) and the English Hedgerow (House Sparrow, Song Thrush, Eurasian Jay),
  85 in all; three of them have female looks. Dust-bathers now lie belly-down in the dust, and big birds holding an
  acorn or snail get more room on the feeder tray. No save change. Birder critic after 3 loops and a polish pass:
  7.5/10 polish, 8/10 accuracy (the Gilded Flicker's moustache was redrawn after that score).
- **Version 1.11.0** (2026-12-23): **seasons and rare plumages**. The year follows the real calendar in every home
  region (southern for the outback, wet and drier spells at the lodge), with seasonal porch scenery, 11 migrants that
  come mostly in their months, winter goldfinches and starlings and eclipse fairywrens, and rare looks (leucistic,
  pied, yellow, blue budgie) that glow gold on the porch and fill a slot in the journal. Save version 12. Critics
  after 3 loops: seasonal looks 8, rare art 6.5, scenery 7.5, screens 6, month tables 7.5 (of 10). See
  [DESIGN.md](DESIGN.md), "Seasons and rare plumages".
- **Version 1.10.0** (2026-12-23): the second wave of new birds, part 1 of 6: three each for the Eastern Backyard
  (American Robin, Red-bellied Woodpecker, Indigo Bunting) and the Pacific Coast (Northern Flicker, Rufous
  Hummingbird, California Scrub-Jay), 79 in all; four of them have female looks. Bathing birds now fluff up dry when
  they are away from a bird bath or dust bath. No save change. Birder critic after 3 loops: 8.5/10 polish,
  8.5/10 accuracy. See [DESIGN.md](DESIGN.md), "Regions and birds".
- **Version 1.9.0** (2026-12-23): the third expedition, **New Zealand Sanctuary Island** (Tiritiri Matangi, a kiwi
  night walk at Tāwharanui, Arthur's Pass, Ulva Island, and a volunteer stint with Kākāpō Recovery on Whenua Hou;
  the legend is the Kākāpō, with Takahē, Hihi, Kākā, Kea and North Island Brown Kiwi). Ngāi Tahu, who run Kākāpō
  Recovery with DOC, are credited in the first clue. Its souvenir is a kākāpō whittled from a rimu floorboard. The
  game fonts now include macron vowels. No save change (still version 11). New Zealand birder critics: facts 8/10
  accuracy, 8/10 charm; art after 3 loops 8/10 polish, 8.5/10 accuracy. The 36 backlog birds come next.
- **Version 1.8.1** (2026-12-23): Remorce's #9 and #10 (merged through #14): easier to read text and buttons in
  reach on every screen, asks before Studio purchases, Android Back closes the open card, the page stays clear of the
  system bars and keyboard on Android 15+, plus currency help cards and "How the porch works". Remorce's #11 (undo for
  livestream food) and #12 (livestream chat and swing chain fixes) went in just before 1.8.0. No save change.
- **Version 1.8.0** (2026-12-23): the second expedition, the **Andean Antpitta Farm** (cloud forest from Mindo in
  Ecuador to Huembo in Peru; the legend is the Marvelous Spatuletail, with the Andean Cock-of-the-rock, Giant and
  Jocotoco Antpittas, Sword-billed Hummingbird and Plate-billed Mountain-Toucan). Its souvenir is a carved gourd on the
  porch rail. No save change (still version 11). Birder critic after 3 art loops: 8.5/10 polish, 8/10 accuracy.
- **Version 1.7.0** (2026-12-22): **expeditions**, Monti's idea of travel-only places where you try to find extremely
  rare birds. The first one is the Hokkaido Winter Marsh (six birds; the legend is Blakiston's Fish Owl, found after
  about 6 to 8 expeditions, with a clue on every miss and a sure find at 7 clues). It unlocks after 5 trips; its birds
  live in a new Expeditions tab in the journal, and the fish owl leaves a carved Ainu-style owl on the porch rail.
  Save version 11. See [DESIGN.md](DESIGN.md), "Expeditions". Andean Antpitta Farm and New Zealand Sanctuary Island
  come next, then the 36 backlog birds.
- **Version 1.6.3** (2026-12-22): the last two art flaws from the 1.6.1 review. White-necked Jacobin gets a fanned tail and a white collar on the back of the neck, and its female a scaly throat. The male Splendid Fairywren gets a clear black breast band and nape band.
- **Version 1.6.2** (2026-12-22): security pass. The APK now asks the phone for no permissions at all (internet removed, the game never used it), and the build checks that. See [ANDROID.md](ANDROID.md), "What the app can touch".
- **Version 1.6.1** (PR 4, 2026-12-22): bird art polish to Monti's "a birder should recognise them" standard (every bird and pose checked; birder critic 7 to 8.5/10), plus a diary note on every look-alike bird's journal page saying how he and she differ.
- **Version 1.6.0** (in PR 3, 2026-12-22): female looks for 26 species and 24 new birds, 73 in all. The full test suite
  (147 tests) passes. Before that, 1.5.0 (2026-12-04, porch birds drawn at real size).
- Everything is built: porch, shop, studio livestream (feeder cam), journal, travel, grants, reserves, save
  export/import, upgrade-safe APK.
- The critics still score it below the benchmarks (whole game 6.5 vs Neko Atsume 8.5; livestream 6 vs real feeder
  cams 8). See [BACKLOG.md](BACKLOG.md).
- Work now lands as pull requests into `main`, the default branch.

## Next steps

1. Monti: pick the next build loop from [BACKLOG.md](BACKLOG.md). The top candidate is a livestream setup that
   fills the frame with one big log or stump.
2. Monti: answer the open questions in [BACKLOG.md](BACKLOG.md) (hanging poses, syncing on unlock).

## How we work

- Builder agents per small part, a fresh harsh critic per part, up to 3 loops, always report critic scores.
  Livestream critics compare against real feeder cams, not Neko Atsume.
- Run at most one or two builder/critic chains at a time and push after each part. Monti says "pause" if usage
  gets near 90%.
- After a change is merged and its Android build passes, run `schtasks /run /tn "Game APK sync"` on Monti's PC
  through Remote Control. Never copy APKs by hand.

## Docs

| Doc | What's in it |
| --- | --- |
| [DESIGN.md](DESIGN.md) | How the game works now |
| [DECISIONS.md](DECISIONS.md) | What Monti decided, with dates and reasons |
| [BACKLOG.md](BACKLOG.md) | Ideas, open questions, critic leftovers, known bugs |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Code layout, shared ids and data shapes (for builders) |
| [ENGINE.md](ENGINE.md) | Exact rules, state, actions and tuning numbers (for builders; includes version history) |
| [ANDROID.md](ANDROID.md) | APK build, signing key and upgrade safety |

## Elsewhere

- Repo: [Monticorethelion/BirdWacher](https://github.com/Monticorethelion/BirdWacher), APKs under Actions →
  "Android APK" → artifact `porchlight-birds-apk`.
- Release signing key: project files `birds-android-key/` (keep a backup; it can never change).
- Feeder-cam reference screenshots: project files `uploads/`.
- On Monti's PC: `OneDrive\Documents\Game Files` (APKs, `old`, `apk-sync`). Birds arrives as
  `PorchlightBirds.apk`, synced only from builds on `main`.
