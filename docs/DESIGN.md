# Porchlight Birds: how the game works

This page describes the game as it is now (version 1.6.2). It has no history: for why things are the way they
are, see [DECISIONS.md](DECISIONS.md). For exact numbers and formulas, see [ENGINE.md](ENGINE.md); for the code
layout, see [ARCHITECTURE.md](ARCHITECTURE.md).

## In one paragraph

A cozy idle birdwatching game for phones, in a scrapbook style. You pick where home is, put out a feeder and seed
on your porch, and wait. Birds arrive in real time, even while the app is closed. They leave coins, trinkets, rare
golden feathers and, very rarely, a keepsake of their own. You photograph them for your journal, run a bird-feeder
livestream, and take on science grants. Money buys seed, feeders, porch furniture, toys and camera gear, and pays
for trips to other regions, where you meet new birds and bring one home each trip.

## Look and feel

- Cozy scrapbook: paper textures, washi tape, die-cut stickers, polaroids, handwritten labels, stamps. Things sit
  slightly crooked and feel pasted in by hand.
- Original art only. Other games and real feeder cams are inspiration, never something to copy.
- Phone first, portrait (built for 390 x 844, works down to 360 x 640).
- Birds are drawn at their real relative size everywhere: a goldfinch or wren is about half a cardinal, a dove is
  bigger. Hummingbirds stay big enough to tap and the biggest birds are capped so they fit.
- Birds stand upright on the porch, in close-ups and in photos. A few species (American goldfinch,
  chestnut-backed chickadee, blue tit, galah) hang upside down only in showcase art, where they have their own branch.

## Screens

Five tabs, plus onboarding and a Settings sheet behind the gear. Tapping a count at the top of the screen
explains that currency: where it comes from and what it buys (`js/help.js`).

| Screen | What you do there |
| --- | --- |
| Onboarding | Choose your home region (shown once, until a home is chosen) |
| Porch | Watch visitors, collect gifts, take photos, place items, refill the feeder |
| Shop | Buy seed (bag, sack, crate), feeders, furniture, toys, camera gear, stream treats; upgrade decor |
| Studio | The livestream: craft the setup, fill it with food, go live, read recaps; science grants |
| Journal | Bird catalog with photos, keepsake shelf, show/hide list for home visitors, and an Expeditions tab (one page per expedition, kept apart from the porch catalog) |
| Travel | Plan trips, see sightings, bring a new bird home; plan expeditions (after the 5th trip), follow one while out, and open the field notes when it comes home |
| Settings | Export and import your save; "How the porch works" |

## Regions and birds

- Six regions: Eastern Backyard, Pacific Coast, Desert Canyon, English Hedgerow, Rainforest Lodge, Outback Station.
- 108 real day species: 12 per region, plus a 13th in the Eastern Backyard (the Carolina wren), plus the second wave of
  backlog birds so far: American Robin, Red-bellied Woodpecker, Indigo Bunting, White-throated Sparrow, Red-winged
  Blackbird and Rose-breasted Grosbeak in the Eastern Backyard (19 birds), Northern Flicker (the red-shafted western
  form), Rufous Hummingbird, California Scrub-Jay, Golden-crowned Sparrow, Band-tailed Pigeon and Townsend's Warbler on
  the Pacific Coast (18),
  Inca Dove, Hooded Oriole, Gilded Flicker, Black-throated Sparrow and Abert's Towhee in the Desert Canyon (17), House
  Sparrow, Song Thrush, Eurasian Jay, Dunnock, Coal Tit and Eurasian Nuthatch in the English Hedgerow (18), Rufous-tailed
  Hummingbird, Bananaquit, Collared Aracari, Buff-throated Saltator, Golden-hooded Tanager and Hoffmann's Woodpecker at
  the Rainforest Lodge (18), Cockatiel, Spinifex Pigeon, Crimson Chat, Yellow-throated Miner, Spiny-cheeked Honeyeater
  and Mulga Parrot at the Outback Station (18).
- Plus six night birds, one owl per region (1.15.0, see "Night and owls"), 114 in all.
  24 were added in 1.6.0 (four per region; see [DECISIONS.md](DECISIONS.md), 2026-12-22). Rarity per region: four 1s,
  three 2s, two 3s, two 4s and one 5; the second wave adds a 1, a 2 and a 3 to each region (twice to the Eastern
  Backyard, the Pacific Coast, the English Hedgerow, the Rainforest Lodge and the Outback Station), and a second 1 and 2
  to the Desert Canyon (its third
  backlog bird, the Elf Owl, is left for the night birds).
- Each bird has a rarity from 1 (common) to 5 (very rare), favourite foods, favourite furniture or toys, a shyness,
  a keepsake, a journal note, a fun fact and a call.
- **Look-alike pairs (1.6.1):** the other 68 species carry an `alikeNote`: once the bird has visited home, its journal page shows a "Male & female · look alike" section with a diary line on how the pair really differ (size, song, a small mark) or that they don't.
- **Male and female (1.6.0):** 40 species (19 of the first 49, 7 of the 1.6.0 birds, 14 of the second wave: Red-bellied
  Woodpecker, Indigo Bunting, Northern Flicker, Rufous Hummingbird, Hooded Oriole, Gilded Flicker, House Sparrow,
  Cockatiel, Crimson Chat, Red-winged Blackbird, Rose-breasted Grosbeak, Townsend's Warbler, Hoffmann's Woodpecker,
  Mulga Parrot) whose female looks clearly different (`female: true` in the bird data) visit
  as male or female, about half each. She is drawn in her own plumage on the porch, the bird card, photos and the
  feeder cam. Both share one journal page, which has a "Male & female" section (tap a look to show it big), a diary
  line about her, and a "pair seen" stamp once both have visited home. The journal grid marks ♂ and ♀ after the name.
- **Nicknames (1.19.0):** after 8 visits home the porch gives a species a nickname. A species whose female looks
  different gets one for him and one for her, each shown once that bird has visited home (the journal page reads
  "known on the porch as "Tuppence" ♂ and "Biddy" ♀", the grid "Tuppence & Biddy", and the porch's bird card
  shows the name of the one that is visiting). Look-alike pairs keep one name. The old names stay with the male,
  except the seven that read as a she, which go to the female. "Rename" on the journal page (or "Give it a
  nickname" before the porch names it) opens a field for each bird seen; an empty field goes back to the porch's
  name. Own names are saved in the journal entry (`nick: {m, f}`; `m` is also the one name of a look-alike pair) and
  kept by updates and exports. Names and rules live in `js/screens/nicknames.js`.
- Your home region's birds are your starting list. Every other bird has to come home from a trip.

## The porch (the main idle loop)

- **Start:** a tray feeder full of free mixed seed, a phone camera, a few coins and trinkets, three empty porch
  spots. The first bird lands within a minute, and the first half hour is kept lively on purpose.
- **Feeder and seed:** one feeder is always out. Each feeder takes certain seeds. Seed runs down slowly on its own
  and faster with every visitor. Mixed seed is free and never runs out in the pantry, so you are never stuck.
  Other seed is bought and kept in the pantry.
- **Who comes:** only birds on your home list that you haven't hidden, and only while the feeder has seed.
  A bird comes when its food is out, when it eats spilled mixed seed, or when a favourite item of it is placed.
  Home birds also pass by now and then on their own. Rare birds take a few days to discover a new porch.
- **Seats:** birds sit on the feeder or on placed furniture and toys. Some items seat two. If there's no seat,
  a bird waits on the railing for a while.
- **Gifts:** a bird leaving drops coins, often a trinket, sometimes a golden feather. Hurrying birds away never
  pays more than letting them stay.
- **Keepsakes:** each species has one keepsake. It's a rare find that takes days to weeks per bird, helped by its
  favourite food and favourite seat. The journal shows how warm each bird is and what would help.
- **Photos:** up to 3 shots per visit, rated 1 to 5 stars by your camera gear, the bird's pose and shyness, and
  luck. A phone alone can never get 5 stars. A trail cam takes photos for you while you're away.
- **Away recap:** when you come back after 10 minutes or more, one "while you were away" card sums up what
  happened.
- **How long a feeder lasts (1.32.0):** every feeder holds half what it did before, so a fill lasts about a workday
  or a night's sleep, not a whole day: a tray of free seed filled at 8 AM runs out in the evening (about 9 to 10 hours),
  one filled in the evening lasts the night (birds eat little in the dark), and the Hopper lasts longest. Checking in
  morning and evening keeps the birds coming. Updating keeps paid seed: what no longer fits goes back to the pantry.
- **Daily visit (1.32.0):** the first time you open the game on a new day (by the phone's calendar) a card pays the
  next day of a 7-day week: 25 coins on day 1, 100 on day 2, a golden feather on day 3, 150 coins on day 4, a feather
  on day 5, 200 coins on day 6 and 5 feathers on day 7, then a new week. Skip a day and the week starts over at day 1.
  It waits until the first half hour of a new porch is over, and comes after the "while you were away" card.
- **Phone alerts (1.32.0, Android app only):** the phone tells you when rare bird news comes in (a report, a reported
  bird dropping in at your porch, or the bird you went chasing showing up), when the feeder runs empty and when a
  livestream wraps up (not one you stopped yourself; Monti: "Can we add notifications for stream ending?"). The game
  works these out ahead on the phone (its rules play out the same way every time from the save), so they need no
  internet. Each kind has a switch in Settings, "Phone alerts"; quiet hours hold alerts back till they end (10 PM to 8 AM
  unless the player picks other whole hours, which may sit inside one day for night shifters, or turns them off;
  Monti: "Night shifters might want different hours"), and alerts due at the same moment become one. Nothing pops up while the game is on screen, and opening the game clears
  the old ones. The game asks once, with its own card, before Android's yes-or-no prompt.

## Items and upgrades

- **Feeders:** tray (starter), tube, hopper, suet cage, nectar feeder, fruit spike.
- **Seed:** mixed (free), sunflower, nyjer, suet cake, nectar, mealworms, orange halves.
- **Furniture:** rocking chair, porch swing, flower box, bird bath, lantern, wind chime, rain barrel, potted fern,
  trellis, welcome mat.
- **Toys:** mirror bell, rope perch, pinecone puzzle, mini swing, pinwheel, dust bath, nest box, wool ball.
- **Camera gear:** phone (starter), point-and-shoot, zoom lens, tripod, trail cam, streaming kit, parabolic mic.
- **Decor upgrades:** furniture and toys can be upgraded three times with trinkets (Spruced up, Hand-painted,
  Heirloom). Upgrades bring their birds more often, keep them longer, and raise keepsake odds.
  The level shows in the piece's own art on the porch (for example the pinwheel: a brass pin and stitched edges, then
  painted dots and a bigger head, then streamers), never as a badge; lists and cards still name it.
- **Pantry:** holds bought seed. It grows from Kitchen shelf to Seed bins, Potting shed and Seed barn. Seed comes in
  bags, sacks (cheaper) and crates (cheapest).
- **Currencies:** coins (seed, feeders, travel), trinkets (furniture, toys, upgrades, guides, decor), golden
  feathers (camera gear and special things).

## Travel

Trips are **stays** since 1.28.0. Monti: "The goal in my mind is to be able to change your scenery as well as see other
birds and invite some home."

- **Booking:** pick a place, a length (3 hours, 1 day, 2 days, 3 days or 1 week; `TUNING.stay.lengths`) and the view
  there (the place's three porch views). Distance sets the fare; longer stays cost a little more per night (`fareMult`).
  A local guide (trinkets) makes rarer birds come more often (`TUNING.stay.rareBoost`); it no longer shortens anything.
- **Your porch moves there:** for the stay the porch shows the place's scenery, season, holidays and birds (day and night
  follow the phone's clock). The view can be changed at will on the stay postcard, like a temporary home. The trip
  porch starts bare: feeder and seed come along (an empty feeder is filled with mixed seed), and you lay your things out
  again, or tap "Set out my home setup" (or tick it when booking). A luggage tag on the porch shows time left and
  "Home paused". Photos work as at home. Even a 3-hour stay shows you a bird you don't have yet, early on.
- **Home pauses:** no visits, gifts or keepsakes at home while away (Monti: "Home pauses."). You can't move house
  during a stay.
- **Streams and grants on a stay (1.29.0):** you can go live from the trip porch. That place's birds come to the stage,
  the new place draws extra buzz (viewers, fans, tips and ad money x1.5, `TUNING.stream.awayBuzz`), and the stream
  ends with the trip (reason `tripOver`). A stream started at home keeps running through a stay with your home birds.
  Grants you can do anywhere (photos of a kind of bird, a fine portrait, feeder-cam footage) carry on and can be
  finished from the trip porch, and new offers still come; grants tied to home (logging one home bird's visits,
  `grantAtHomeOnly`) wait, their clocks stopped, and pick up where they were when you're home. Before 1.29.0 every
  grant paused and no new stream could start while away.
- **Invites:** "1 for full day trips, but two 3 hour trips gets you a bird too. Additional days let you get additional
  birds based on how many days you spend there. 1 per day." (Monti). Counted in halves: a 3-hour stay earns half an
  invite, each full day one; halves carry over between trips (`inviteHalves`, capped at 14 invites). Tap "Invite home"
  on a bird's card (on the porch or on the stay postcard) to mark it; marked birds come home when the stay ends, in the
  order you marked them. Unused invites wait on the Travel desk ("Who comes home?").
- **Go home early:** the Travel tab's "Go home" button ends the stay. Only full days count; marked birds past that wait
  there for another trip. The fare is not paid back.
- **Coming home:** the home porch is put back as you left it; the birds you invited still have to find your porch
  through its food or a favourite item. A place whose birds all live with you pays the fare back as a souvenir when you
  stay the whole time. Trip birds leave coins and trinkets; keepsakes come only at home.
- The old "two open invitations block another trip" rule is gone. A trip that was under way when 1.28.0 arrived
  finishes the old way.

**Before 1.28.0 (archived):**

  - One trip at a time, and home keeps running while you're away.
  - A trip sights 4 birds of that region. At least one is always a bird you don't have yet.
  - When the trip ends, **you pick** one of the new birds to bring home. It's never a repeat, so every bird can be
    collected (one trip per bird).
  - A new trip bird is *invited*: it still has to find your porch, through its food or a favourite item. While two
    invitations are open, you can't start another trip.
  - Fares depend on distance and grow a little as you collect a region. A local guide (paid in trinkets) makes a trip
    shorter and rare birds likelier. A finished region pays back the fare as a souvenir.

- **Moving house (1.16.0):** the Travel screen's "Move house" panel makes another region home. It costs coins
  (`TUNING.move`: 300 + 60 per new local). The new region's birds all join the list as locals; the old home's birds
  you have seen at the porch stay, and the ones you never saw go back to being trip finds (Monti's choice;
  `TUNING.move.keep` is 'seen'). Feeder, furniture, pantry, stream, purse and journal come along; the birds on the porch
  see you off and leave their gifts. The old home becomes a trip destination. You can't move to the region you are
  visiting on a trip right now. Seasons follow the new home's calendar.

- **Porch views (1.20.0):** each home region has three views from the porch: its classic one and two more
  (`js/data/views.js`). A view is only the scenery past the railing; the porch itself, the birds, prices, seasons and
  luck stay the region's. The view is picked on the "Make this home" page and in the Move house sheet (default: the
  new region's classic view), and changed any time, free, in the Travel screen's "Porch view" panel (`setView`).
  The save keeps `homeView` (null = the classic view; a view of another region is ignored). Art: one file per region
  in `js/art/views/`, registered at the bottom of `js/art/scenery.js`; every view has its own season recipes and
  falling things, and keeps the two calm zones (top left under the beam, behind the feeder).

## Expeditions

- **Since 1.28.0:** every expedition takes 3 hours (Monti: "They are limited to the 3 hour trip option only"), and a
  guide makes birds likelier but no longer shortens it. It is "a bit more of a Wilderness trip": the porch screen
  becomes a wilderness scene of the place (a plank hide over the Hokkaido marsh, the Andes farm's worm stump and
  cloud forest, a bush track on the New Zealand island), with no feeder and none of your things; rare birds found so
  far appear in it, a first find stays a dark silhouette with a "?" until its field notes, and the legend shows only
  as signs of it. Home pauses as on a stay, and so do every grant (no offers either) and any stream on air, which
  waits frozen and carries on when you're back (1.29.0). The durations below are from before 1.28.0.
- **Signs in the snow (1.30.0, Hokkaido only):** once per expedition, while the fish owl is still unfound, a line of
  fresh prints on the bank and a "Walk the bank · once this trip" button open a snowy stream bank with six marks:
  three left by the legend (from huge two-forward-two-back prints, trout scales, a fish-bone pellet, a huge barred
  feather with a stiff edge, a char with four talon holes) and three others (fox, crane and hare tracks, a swan
  feather; from 3 clues one lookalike and from 5 two: the Ural owl's soft fringed feather and its vole pellet, the
  sea eagle's print by torn fish). A field guide (open on the first round and whenever a lookalike is out, else a tab)
  says what to look for. Tapping a mark turns it over to its name and a note; the legend's get an ink owl stamp,
  others fade gently. No timer, no fail: the round ends when all three are found, with one "Tracked!" stamp, the clue
  pips with the new part filling in, and "Half a clue" (no wrong tap, plus "Not one wrong step") or "A quarter of a
  clue" toward the night visitor. The round never names the legend. It counts when the trip ends and only if the
  legend was missed, so it never hints at what the trip brings; four quarters make a clue, with its own diary page in
  the field notes after the trip's own ("Tracking on the bank added up to another clue"). The travel card's pips show
  the part held. After scoring, the other marks can be read freely. Closing midway keeps nothing; reopening shows the
  same bank. So a player who tracks well every time meets the legend by the 6th trip at worst instead of the 8th.
  Data in `js/data/fieldsigns.js`, art in `js/art/signs.js`, the sheet in `js/screens/signs.js`.
- Special trips to places that are nobody's home, to look for extremely rare birds. They open after your fifth trip.
- The first is the **Hokkaido Winter Marsh** (Japan, in winter): Red-crowned Crane, Whooper Swan, Steller's Sea Eagle,
  Crested Kingfisher, Ural Owl, and the legend, **Blakiston's Fish Owl**. It costs 500 coins and a golden feather and
  takes 8 hours. A guide (60 trinkets) makes it shorter and every bird likelier.
- The second is the **Andean Antpitta Farm**, a cloud-forest journey along the Andes: the Paz family's farm near
  Mindo in northwest Ecuador (Refugio Paz de las Aves, where Angel Paz taught wild antpittas to come out for worms and a
  lek of cocks-of-the-rock shrieks at dawn), the bamboo slopes of Tapichalaca in the far south, where the Jocotoco
  Antpitta is fed the same way, and over the border into northern Peru for the hummingbird feeders at Huembo. Andean
  Cock-of-the-rock, Giant Antpitta (the farm's famous "Maria"), Sword-billed Hummingbird, Jocotoco Antpitta,
  Plate-billed Mountain-Toucan, and the legend, the **Marvelous Spatuletail**, which lives in one valley of northern
  Peru and nowhere else. It costs 650 coins and a golden feather and takes 9 hours; a guide costs 70 trinkets.
  Its diary scraps: a map of the Utcubamba valley, a row of red Bomarea flowers it does the rounds of, a female
  without the rackets, a buzzy call from the lek, a bare display twig, a drawing of the four-feathered tail, and a
  flicker of blue discs at first light. It brings home a carved gourd (a Peruvian mate burilado) with a hummingbird
  on it for the porch.
- The third is **New Zealand Sanctuary Island**, sanctuary to sanctuary down the length of New Zealand, where the rarest
  birds thrive where the predators are gone: the ferry to Tiritiri Matangi in the Hauraki Gulf (bags checked for
  seeds and stowaway mice at the wharf; takahē grazing by the lighthouse, hihi at the sugar-water feeders), a kiwi
  night walk at Tāwharanui north of Auckland, the wet road over Arthur's Pass for kea, the water taxi to Ulva Island
  off Stewart Island / Rakiura for kākā, and last a volunteer stint with the Kākāpō Recovery team on Whenua Hou /
  Codfish Island, an island nobody may land on without a permit (Ngāi Tahu and DOC have looked after the kākāpō
  together since 1995, and the first clue says so). Takahē, Hihi, Kākā, Kea, North Island Brown Kiwi, and the legend, the
  **Kākāpō**, the world's only flightless parrot, which lives on a few predator-free islands and is out at night. The
  names are the ones New Zealanders use, with macrons. It costs 800 coins and a golden feather and takes 10 hours; a
  guide costs 80 trinkets. Its diary scraps: the island map and the roster (every bird has a name and a transmitter),
  chewed fern "chews" hanging off the fronds, a swept bowl on a ridge with tracks running out of it, a sweet musty
  smell on the track, a green feather barred with black and yellow (drawn and left where it lay), the boom and the
  "ching" from the ridge in a rimu year, and a night on the nest-minder roster. Its keepsakes are paper and odds and
  ends (a checked ferry ticket, a hihi sketch, a pencil a kākā chewed, a kea-chewed wiper rubber, the red cellophane
  from a kiwi walk, a page of the nest-minder's log), never a native bird's feather, which in New Zealand needs a
  permit to keep. It brings home a little kākāpō a volunteer whittled from an old rimu floorboard: rimu is the tree
  whose fruit tells the kākāpō when to breed, and a volunteer's carving keeps clear of pounamu and of Māori designs,
  which are not ours to make into trinkets.
- Expeditions use the same travel slot as trips: one trip or one expedition at a time. Birds waiting for an
  invitation never hold an expedition back.
- Each bird has its own odds. The right camera gear helps with some (the trail cam for the fish owl, the zoom lens
  for the sea eagle, the tripod for the kingfisher, the parabolic mic for the Ural owl; in the Andes the tripod for
  the spatuletail at the feeder, the trail cam on the passionflowers for the swordbill, the parabolic mic for the
  Jocotoco and the zoom lens for the mountain-toucan up in the canopy; in New Zealand the parabolic mic for the
  kākāpō's boom, the zoom lens for the kākā in the canopy, the tripod for the kea (which tries to take it apart) and
  the trail cam for the kiwi at night).
- Each place's records are its own: its finds, clues, keepsakes and souvenir. Still one trip or one expedition at a
  time, wherever it goes.
- **Every expedition brings home a new bird** while any of the five commoner birds is still missing, and you always
  find at least one bird. So the five come in five expeditions at most.
- Expedition birds stay where they live: they never come to the porch, the feeder cam or the home list. Your first
  find of each brings home a keepsake for it. Seeing a bird you already found pays a **footage fee**, and the rarer
  the bird the more its footage is worth: 15 coins for a crane, 20 for a swan, 25 for the sea eagle, 45 for the
  kingfisher, 55 for the Ural owl, and 150 coins and a golden feather for the fish owl again.
- The fish owl is **extremely rare**. Missing it gives you a **clue**, and each clue is a new page in the diary: big
  trout scales on the snowy bank, prints with two toes forward and two back, a pellet full of fish bones, a char
  dropped on the ice with talon holes in it, a huge stiff feather, a deep duet on the recorder, the old hollow tree
  where a pair nested last spring. Each clue makes the owl a little likelier, and after seven clues the next
  expedition finds it for sure; with the trail cam, after six. Once you find it, every page of the diary is there to
  read, even the ones your luck skipped. It brings home a carved fish owl for the porch (the Ainu call the fish owl
  Kotan kor kamuy, the god who protects the village) and 3 golden feathers; finding all six birds gives 5 more.
- **On screen.** The travel desk has an Expeditions section after the regions. Before the 5th trip it is one sealed,
  frosted postcard that says how many trips are left and teases the place without naming its birds. After that, each
  expedition is a card: its name and tagline, its six birds (found ones in colour; the rest as silhouettes with a
  one-word hint that tells them apart without naming them: tall, heavy, fierce, quick, pale (in the Andes: showy, round, nimble, shy, bold; in New Zealand: stout, busy, noisy, cheeky, snuffly), and "legend"; never their
  call), the legend's clue meter (pips only, the sure pip marked) with one line under it: the chance next time in words
  and when it is sure ("Next time a very long shot, a long shot with a guide. Each miss adds a clue, sure at 6 (trail
  cam)."; while an expedition is out there: "I'm out there now. This one might be it..."), a "Field kit and notes" fold
  with the latest diary scrap in full and which camera gear helps which bird (birds not found yet stay unnamed), the
  fare and the time, and a Plan button (or why not: a trip is out, an expedition is out, not enough saved). Planning opens an
  expedition permit (expedition no., time, fare, what is promised, and the legend's chance in words, with or without
  the guide; the permit is where the guide is offered). Chances are always words, never numbers: "a very long shot", "a
  long shot", "maybe", "likely", "sure this time". While out, the expedition is a postcard like a trip's, with the
  finds revealed so far right under "Wish you were here!" (up to six on a row), then the route, the time left and the
  letter.
- **Every first find is a surprise until the field notes.** While an expedition is out (and until the field notes are
  opened) a bird found for the first time is never named: a commoner is its silhouette and a hint ("a pale bird",
  "something tall, out on the snowfield") on the postcard, in the notes and in the away recap; birds found before are
  named and "filmed again". A fish owl found for the first time is not even drawn: the postcard shows a glowing "?"
  ("something at the stream"), the note says "something huge came down to the stream last night...", and the away
  recap says "Something happened at the stream". The field notes are kept in the save until they are opened, so
  closing the app (even with the owl still in the dark) brings them back the next time the travel desk is opened (the
  travel tab keeps its "!", and a note on any other screen says they are waiting). Until then nothing else gives the
  finds away: the top bar, the journal (its badge and pages), the porch's carved owl and the desk's card all show the
  game as it was before the notes; the coins and feathers land as the legend's stamp does (or when the notes are
  closed). Coming home opens the field notes: the first find big, with its keepsake, then the other finds, the clue
  and its diary scrap, the footage fees, the completion bonus and what it all came to. A new commoner's silhouette
  develops into colour like a print, then its name and the "First find" stamp. The fish owl gets a two-step moment:
  the lights go down on the night scene and a dark shape wades into the stream (its call in a bubble); a tap ("Look
  closer") brings the lights up over about a second, the owl's colour with them, gold rays burst, the name comes in
  and one stamp lands ("The legend!"), then its keepsake and the carved owl. Both steps share one frame, so the card
  never jumps. The travel tab shows "!" when an expedition is back, a note says so on any screen but the travel desk
  (the postcard says it there), and the away recap shows the expedition's finds as cards ("4 birds on the
  expedition") and one closing line when it is over, with "Open the field notes" (a recap with only expedition news
  is never an empty card;
  its buttons stay in view however long it is).
- **In the journal:** an Expeditions tab with one page per expedition (its birds, keepsakes and diary scraps). A
  found bird's page has its picture, blurb, call, fun fact, first-found date, how many expeditions it was seen on, what
  its footage pays, and its keepsake. Birds not found yet are silhouettes with a hint ("tall, out on the snowfield")
  and their chance next time in words; their call is kept for when they are found. The legend's page lists the diary
  scraps found so far (empty slots for the rest) and its souvenir. Expedition birds stay out of the porch
  catalog, its counts, the visiting list and the keepsake shelf.
- **On the porch:** once found, the carved fish owl stands at the far left of the railing, clear of the corner post
  (tap it for a line about it), and the Andes' carved gourd and New Zealand's rimu kākāpō each have their own place to
  its right, in that order, so they never overlap and none moves when another arrives; all three stay well left of
  the feeder. The first time the porch shows a souvenir, it glows and hops and
  a note says where it came from. Railing birds keep clear of them.
- Every expedition bird, keepsake, scene and souvenir has its own drawing in `js/art/expedition.js` (Hokkaido in
  1.7.0, the Andean Antpitta Farm in 1.8.0, New Zealand Sanctuary Island in 1.9.0). An unknown id draws a dashed "?" placeholder: New Zealand Sanctuary
  Island has no art yet.
- The screens' words for a legend still in the dark (where it shows up, the reveal, the revisit's promise) are each
  place's own: "something at the stream" for the fish owl, "something at the feeders" for the spatuletail,
  "something on the night track" for the kākāpō
  (`legendWords` in `js/screens/xwords.js`).
- A finished expedition can be **revisited** for half the coins and no feather: no new birds, but footage fees, the
  chance of the fish owl again, and the joy of watching cranes dance. On average a revisit costs more than it brings
  home; a lucky one can come out ahead.
- Odds: with no gear and no guide the fish owl comes on the 7th expedition (median; 8th at worst), and so does the
  whole set, since the other five come in five expeditions at most. With the trail cam, the 6th (7th at worst); with
  every camera and a guide, the 4th (7th at worst). About 1 in 25 players find it on their very first expedition. No
  expedition ever comes home with nothing: a new bird or a clue every time. The Andes measure the same (the legend's
  odds and the pity rule are the same; the tripod plays the trail cam's part), and so does New Zealand (the parabolic
  mic plays it there).

## Rare bird chases and the Bird Observatory

Added in 1.31.0 (save v15). Monti picked "Chasing a rarity" from a list of things real birders do, asked for "the
right explanation and reward ... especially for birds they already have" and a way to turn coins ("Good") into
feathers, then approved the plan with "looks good. include the observatory with feather upgrades".

- **Unlock:** after the 5th trip. The first report comes about 6 hours later.
- **Rare bird news:** every 4 to 8 days a report appears at the top of the Travel desk: a bird you know from home
  has turned up somewhere it does not belong, a real kind of wanderer (`js/data/chases.js`, 22 of them: American
  birds blown across to the English Hedgerow, western birds wintering in the East, waxwings irrupting south, and a
  few others). Any bird in the wrong place is news to anyone (Monti, 2026-12-27: "Shouldn't the news come from
  anywhere? Any bird in the wrong location is cause for anyone to go see them, right?"), so every wanderer can be
  reported to every player, only in its real months, one report per species, at most 2 open.
- **Reported near you:** a report at your own home needs no trip (Monti, 2026-12-27: "You shouldn't have to "go on a
  trip" to your same region to see them. Theyshould just appear"). Its card says "Reported near you" and has no
  Chase button. When the report comes in, the game rolls whether the bird drops in at your porch (60%, +2% per
  observatory level) and when (in daylight, in the first half of the report). It stays 35 to 70 minutes and looks in
  again every 2 to 5 hours while the report is open; while you're away it waits for you. The reward is casual ("a
  casual reward for it just showing up. nothing too special since the investment was... well, none"): 2 feathers
  the first time at that place, 1 after that, and 2 for an accepted record. Regions that get few wanderers get few
  reports until chase-only birds are built in. Each card says where it was seen, why that is remarkable there (`why`), how you know the bird (from your
  porch, from your travels, or not yet) and why it counts ("birders keep a list for every place"). A chase can be
  how you meet a bird for the first time; it goes in the journal as a bird seen away (never an invite). A report lasts 2 to 4 days.
- **A chase is a short stay:** 3 hours or a day at the place of the report, in the view where it was seen. The fare
  is the stay's price plus a short-notice part (350 + 100 per step of distance). It works like any stay: home
  pauses, the place's birds come, invites work as usual. Options: your home setup, and a tip-off from a local
  birder (300 coins, +20% chance).
- **The chance:** 55% for 3 hours, 80% for a day, less as the news gets old (down to 70% of that on its last day),
  +2% per observatory level, never more than 97%. Whether it shows is rolled at booking. If it does, it drops in
  somewhere in the first half of the stay (so 3 hours is the quick answer and a day gives it time), stays 35 to 70 minutes and keeps coming back every 1 to 2.5 hours while you are there.
  It is a day bird: a showing that would fall at night moves to just after first light, so a 3-hour chase can't be
  booked after dark (the pass says so). When every seat is taken, the commonest locals make way for it. Once its hours are over on a miss, the stay's postcard says there is
  no sign of it. The game says "maybe", "likely" and so on, never a number.
- **Dips:** a chase that misses is a dip (birders' word), counted per bird and place: at the end of the stay, or on
  going home once the postcard says there is no sign of it (going home earlier is no dip). Two dips in a row and the next chase of that bird at that place is sure.
- **Rewards (feathers, not coins):** the first find of a bird at a place pays 6 to 12 golden feathers (rarer pairs
  pay more) and puts it on its journal page under "Far from home". Finding it there again pays 1 feather per 150 coins of the fare, at least 3 (about 4 to 12). Each observatory
  level adds 1 more to every find. A finished place pays back only the stay's part of a chase fare. A photo of 3
  stars or more gets the record accepted: 5 more feathers, once per bird and place. (Rewards doubled on Monti's "I
  think more is okay", 2026-12-27; the repeat rate by the fare was the last critic's idea.) The wanderer never wears a rare
  plumage on top. The junco in Britain is the grey Slate-colored kind (its own look, `variant: 's'`).
- **On screen:** news clippings on the Travel desk, the chase pass, a chase strip on the stay postcard, a "far from
  home" airmail tag and postmark ring on the porch, a stamp and a short note on the bird card, a "record accepted"
  stamp on the photo, notes and away-recap lines, and the journal's "Far from home" block and head count.
- **Bird Observatory (the late-game sink):** six levels sponsored on the Travel desk, each for golden feathers and
  coins (15/1,500, 30/3,000, 50/5,000, 75/8,000, 105/12,000, 140/18,000; 415 feathers and 47,500 coins in all).
  Each level makes reports come 8% oftener, birds stay half a day longer, chases 2% likelier, a tip-off 10%
  cheaper and every find 1 feather richer; levels 3 and 6 allow one more open report each. Names: a notice board, a rare bird line, a ringing
  hut, a seawatch hide, a warden, its own bird report.
- **Why feathers:** sims showed feathers and coins both pile up late (coins only stay in check while habitat
  reserves soak them up). Chases cost coins and pay feathers; the observatory costs both.

## The livestream (feeder cam)

An eye-level camera on a feeding setup you craft, filmed in front of a blurred place.

- **Setups:** Porch Step, Mossy Log, Stump Spread, Woodland Buffet, Forest Banquet. Bigger ones unlock with fans
  and coins. Each has at most two big vessels at the front and up to three small ones on a shelf behind.
- **Crafting:** you pick a vessel for every slot, on two layers (front and back), then a food for every nook.
  Vessels are cute and made of natural materials: Bark Canoe, River-Stone Dish, Sleeping Fox, Walnut-Shell Row,
  Pinecone Hedgehog, Stone Turtle, Tipped Clay Pot, Carved-Bird Hopper, Coconut Cup, Big Scallop Shell, Willow Owl,
  Stone Frog, Gourd House. Low dishes at the front suit ground feeders, the shelf suits perching and clinging birds.
- **Carved-Bird Hopper:** its roof carving shows a bird you pick from your journal, and that bird comes a bit more often.
- **Decor:** moss, pinecones, acorns, pebbles, birch bark, wildflowers, toadstools, a carved sign with your channel
  name, a water dip, a blue feather. Decor is purely for looks and never changes the results.
- **Places:** Back Garden (your home region's own garden), Woodland Edge, Deep Forest. Each looks different and
  draws its own specialist birds; some birds avoid some places.
- **Food:** seeds and treats (Seed Bell, Peanut Wreath, Fruit Wreath, Grub Log) each draw different birds and
  bring something different to the show (fans, tips, drama). A treat on the starred pedestal is a centrepiece.
  Undo puts back food you just cleared or replaced.
- **Forecast:** before going live you see how long it will run, birds per hour, likely profit, who might come
  (unmet birds are silhouettes), and suggestions that would really improve it.
- **Going live:** the stream runs until the food is eaten, the stage stays empty too long, only scraps are left,
  or 20 hours pass, even with the app closed. Guests come in flocks, hop between dishes and nibble the food down.
  Squirrels and chipmunks sometimes crash the buffet. The cam cuts between a wide shot and close-ups.
- **Earnings:** tips, ad money and a snack fund for food eaten on camera, plus a bonus for the best clip. A recap
  shows the clip of the day. Fans grow from streams and photos, and fan milestones pay bonuses.
- Stream guests are separate from porch visitors: they don't leave gifts or fill the journal.

## Science grants

Up to 3 offers at a time, up to 2 accepted, 4 days to finish each. Types: log visits of a bird, photograph a group
of species, take a high-quality photo, or stream a number of hours with birds on camera. Grants only ask for birds
you can actually attract with what you own.

## Seasons and rare plumages

Added in 1.11.0 (Monti, 2026-12-23: "lets do seasons and rare plumage").

**Seasons follow the real calendar** of the home region. The Eastern Backyard, Pacific Coast, Desert Canyon and
English Hedgerow have a northern year (winter December to February, spring March to May, summer June to August,
autumn September to November). The Outback Station has the southern year (summer in December). The Rainforest Lodge
sits on Costa Rica's Caribbean slope: a green, rainy season most of the year and two drier spells, February to April
and September to October. The porch header names the season ("winter night"), and the porch view changes with it:
snow, blossom, autumn colour, dry gold grass, monsoon clouds, storm surf, a lodge waterfall in flood, with falling
snow, leaves or rain on top (still when the phone asks for reduced motion).

**Migrants** come mostly in their own months and leave for the rest of the year. Out of season a few stragglers still
turn up (one tenth of the usual rate; this rate was the coordinator's pick, see [DECISIONS.md](DECISIONS.md)). The
migrants: Ruby-throated Hummingbird, Baltimore Oriole, Indigo Bunting (Eastern Backyard); Western Tanager,
Black-headed Grosbeak, Rufous Hummingbird (Pacific Coast); Costa's Hummingbird and Phainopepla (desert, winter and
spring), Varied Thrush (down to lowland yards in winter), Bohemian Waxwing (an English winter visitor), and the
White-winged Dove (pours into the desert from spring to early autumn, a few stay the winter), and since 1.13.0 the
Hooded Oriole (desert, March to September); since 1.14.0 the Rose-breasted Grosbeak (Eastern summer), and three
winter visitors: the White-throated Sparrow (Eastern Backyard), the Golden-crowned Sparrow and Townsend's Warbler
(Pacific Coast). Months are in
`js/data/seasons.js`. A migrant's journal page says when it is around; the Travel desk says what is in season at
each place and what is away; trip odds follow the season at the place you visit. When a migrant comes back after
two months away, a note says so, and the turn of a season gets its own note.

**Seasonal plumage.** Some birds change with the season and the journal keeps each look under "Through the year":
the American Goldfinch in winter (the male olive-brown with only his yellow shoulder, the female even plainer), the
Common Starling in winter (covered in white "stars", dark bill), and the male Splendid Fairywren in eclipse (brown
like the female, but a blue tail and a black bill) in the austral autumn and winter. A male only ever seen in his
winter dress still counts for the pair.

**Rare plumages.** Now and then a visitor turns up in a rare look: leucistic for most species (no dark pigment, so
pale as a ghost, but yellows, oranges and reds that come from food pigments stay), pied for the Eurasian Blackbird,
Common Starling and Clay-colored Thrush, yellow (xanthochroic) for the Northern Cardinal, House Finch and Vermilion
Flycatcher, and the blue budgie. It is rolled from the visit itself, so it costs nothing and never shows in the
scripted opening. About two a week turn up in a casual month (the first in the first week or so); rarer birds roll a
little more often, since they visit far less. A rare visitor glows gold on the porch with a breathing halo and
twinkles, a gold ring opens when it lands, and a note says "Something unusual is at the feeder". It stays half as
long again, leaves at least one golden feather, and its first photo pays a bonus (60 coins times the bird's rarity
coin, plus 2 golden feathers) on a gold-edged print. Each species has a "Rare look" slot in its journal page with
the best photo, the first date and the number of visits; the journal header counts rare looks.

## Night and owls

Added in 1.15.0 (Monti, 2026-12-23: "We should consider some night birds too. Owls showing up at night might be a
nice addition to the more boring night scenes." Monti chose "Two parts, owls first"; this is part 1).

- **The porch keeps the phone's hours.** From 8 PM to 5 AM local time the day birds mostly roost: about a tenth as
  many come. Dawn (5-8) and dusk (5-8 PM) are still busy. The seed on the feeder lasts the night.
- **The porch light** comes on at dusk. Moths flutter round the string lights, and round any Porch Lantern.
- **Owls**, one per region, on your home list from the start: Eastern Screech-Owl (Eastern Backyard), Western
  Screech-Owl (Pacific Coast), Elf Owl (Desert Canyon, mostly April to August), Tawny Owl (English Hedgerow),
  Black-and-white Owl (Rainforest Lodge) and Australian Boobook (Outback Station). They come at dusk, at night and at
  dawn, sit on the railing ends (at most two at once), want no seed and take no feeder seat. Owls of other regions can
  be brought home from trips like any bird. They leave gifts and keepsakes and can be photographed.
- **The Owl Box** (furniture, 70 trinkets): by day an owl that likes it may sleep in it, and you see its face in the
  doorway.
- **Grey and red:** about a third of Eastern Screech-Owls are the red (rufous) form. The journal page has a slot for
  each, like the male and female pages.
- **Journal:** owls show an "After dark" chip instead of foods, and their hints say "comes after dark".
- **Without the phone's clock** (an old save before its first tick) there is no night: the porch plays as before.
- **Part 2, still to build:** the other six night birds (nighthawks, pauraque, frogmouth, saw-whet, barn owl),
  "heard" journal pages, and the trail cam's night look.

## Holidays

Added in 1.21.0 (Monti, 2026-12-25: "Can we include holiday decorations on the porches? I'm thinking it would be nice
to have some Christmas lights. We could also do other holidays celebrated in the regions. So major holidays plus
regional."). Christmas comes first; the rest of the agreed list follows in date order (see [BACKLOG.md](BACKLOG.md)).

- **By the phone's date.** Decorations go up on the player's own local calendar (not UTC), free and only for looks:
  no birds, prices or luck change. The list and dates are in `js/data/holidays.js`.
- **Christmas, December 13 to 26** (Monti's dates: "the 12 days before and up till Christmas and the 26th"). New Year
  takes over on the 27th (to come). Every home gets a strand of coloured bulbs along the beam in place of the warm
  porch lights (coloured glass by day; at dusk and night they glow and slowly twinkle, each out of step), a wreath on
  the corner post above the feeder bracket and swags of greenery with red bows on the face of the railing (the top,
  where birds stand, stays clear). Each home dresses it its own way: a fir wreath and garland in the Eastern Backyard,
  pine cones on the Pacific Coast wreath, holly in England, a red chile wreath and paper-bag luminarias along the foot
  of the wall at the Desert Canyon, poinsettias and broad leaves at the Rainforest Lodge, a gum-leaf wreath and gold
  tinsel with baubles for the Outback's summer Christmas. Decorations are drawn with their own random stream, so
  nothing of the porch moves.
- **Santa on Christmas Eve.** From 6 PM on December 24 to 6 AM on December 25 (phone time; Monti's window) Santa's
  sleigh and four reindeer, the lead one with a glowing red nose, cross the sky every minute or two, far off and behind
  the porch frame like the birds. Not with reduced motion, and not with Christmas switched off.
- **Holiday hats.** From December 16 to 30 (Monti: "the last half of December", with no overlap) about one visitor in four wears a little red Santa hat for its whole visit, and on December 31 and January 1 a paper party hat instead (a striped cone with a paper tuft, one of four colourings per species). Each goes with its holiday's switch, and a preview shows its holiday's hat. The hat is shown on the porch and on the bird's card, and a photo of a bird in a hat keeps the hat for good, also after the holiday (Monti: "Santa hats are not making their way into pictures either. Not a huge deal but players might expect to see that in the photo"); photos taken before 1.22.2 have no hat. Owls stay as they are. It has a cream paper edge, goes a deeper crimson on red birds, sits forward on crested birds so the crest still shows, and is one plain shape, like a chocolate kiss bent over once, with a pom-pom on the point and a white fur band along the bottom, and no lines inside the red (Monti: "Santa hat should be one bent hershey kiss shape with pompom and fur lining on the hat"). The hat sits on the highest point of the head in every pose (Monti: "make sure the hat stays on top of their head when the move around"). It stays upright, except that when the head is thrown back (like the kookaburra laughing) it tips back toward the tail with it (Monti: "The hats should tilt back and left on top of the kookaburra pose"). It leans forward a little to peck and squashes in a fluff.
- **New Year, December 27 to January 1** (Monti: "New year's can take over on the 27th through the first"), in silver
  and gold (Monti: "Let's go with a silver and gold look like sparkles. Keep hanging items simple and make sure it all
  focuses on the 2027 banner. Keep some white string lights involved."). The same at every home: white string lights
  in small scallops along the beam (clear glass by day, glowing at dusk and night, in place of the warm porch lights),
  the year banner in the middle on a gold cord (black swallowtail flags trimmed in silver foil, with big gold-foil digits
  and a fringe of glitter; from
  December 27 it shows next year) hung from a gold and a silver pleated paper-fan rosette, gold and white glints and soft dots
  clustered round it, thinning out away from it, and a pair of thin gold and silver spirals either side. A loose swag of small white lights on the railing; the
  floor stays clear (no confetti, no balloons: Monti, "They might be better left out"). The set is centred on the
  opening; at the Pacific coast, whose moon sits further left, it slides left, and a spiral above the sun or moon
  stops short of it. After dark the gold and silver take only a touch of the night tint.
  For shine (Monti: "Do shine now") the gold and silver are foil gradients with a bright band and a darker fold,
  the rosettes have a bright edge, and a few glints round the banner twinkle slowly (not with reduced motion).
  From each rosette a dense twist of gold and silver tinsel with white glints swags out to the beam's corner, behind
  the lights. (Monti: "Do a few rounds, starting from the original(shine) and only make one change at a time." Each
  change was kept only if a fresh critic, shown the version before and after unlabelled, picked it: the tinsel, then
  denser foil tinsel, then the paper-fan rosettes in place of petal pom-poms, then the fireworks below. A warm glow
  behind the banner was tried and dropped, because it greyed the black flags.)
- **Fireworks** (Monti: "Fireworks for 4th of July and new years") on December 31 and January 1 from 5 PM to 5 AM
  (the porch's dusk and night), bursting far off in the sky behind the porch frame every few seconds, faster in the
  half hour either side of midnight on New Year's Eve (often two at once), and in quick volleys in the first three
  minutes of the new year. Each shell rises as a spark with a wavy tail, then bursts in cut paper: three kinds
  (a starburst of thin rays from a bright flash with a star at each tip, or a willow). For New Year's the ones on the
  left are big and gold, the ones on the right small and silver-white, each with a soft round glow behind it, one or two at a time, taking turns below the spirals out to the left and below the banner's right end. A burst keeps its full colour as it drifts and shrinks, then winks out in two quick steps, so it
  never turns grey over the night sky. Apart from that soft glow they stay crisp paper, and fade in steps. They burst
  in the open sky, higher out to the left and lower under the banner, clear of the rosettes and the moon
  (`js/art/fireworks.js`, to be shared with the Fourth of July). Not with reduced motion.
- **The rest of the year, batch 1** (Monti: "Let's implement the other holidays and hats too please"; on the first
  pictures: "Holidays look pretty good"). Each keeps to what Monti chose for New Year's: one clear piece in the middle
  of the beam (centred like the year banner, sliding left where the sun sits further left), at most one small piece on
  the post, nothing on the floor, real materials. Lengths are Claude's, from the list Monti answered. Every home.
  - **Valentine's Day, February 13 to 15:** a twine garland of five cut-paper hearts in reds, pinks and cream, the big
    middle one on a white paper doily with a scalloped, pierced edge; a heart of twigs tied with a red bow on the post.
    A few heart-shaped petals drift past (`holidayFxSVG`, in its own layer in front of the view). Porch lights as usual.
  - **Lunar New Year, its first fifteen days** (to the lantern festival): three round red paper lanterns with gold caps
    and long gold tassels, the middle one bigger, with a gold paper-cut window flower; a red diamond with a gold paper-cut
    flower on the post. The lanterns glow at dusk and night in place of the warm porch lights. Every few minutes (rare)
    a red and gold paper dragon with a pearl glides across the sky behind the porch (`js/art/dragon.js`; its head redrawn as a parade dragon's after Monti: "Redraw the head. Looks like a Carp": open jaws with teeth, a long snout with a curled nose, a big eye under a heavy gold brow, branching horns, long whiskers, a beard and a flowing mane over the neck); its preview
    sends one every 15 seconds. Where Valentine's Day falls inside it (as in 2027), the hearts show for their three days
    and then the lanterns come back.
  - **Easter, Good Friday to Easter Monday:** seven painted eggs on twine (bands, zigzags, dots), the big middle one
    painted in bands like a pysanka; tap it and it wobbles on its string. A spring wreath of willow twigs with daffodils,
    pink tulips and two eggs on the post.
  - Dates that move are worked out on the phone with no network: Easter Sunday by the Gregorian computus, Lunar New Year
    from a table of its first day in China for 2026 to 2050, checked against two published tables (not shown after 2050).
  - Each change was kept only if a fresh critic, shown the version before and after unlabelled, picked it (scores 6.5,
    6.5 and 7 out of 10). The lanterns on one shared cord were tried and dropped.
- **Batch 2, late spring and summer**, at the homes Monti named or picked from Claude's list. Lengths are Claude's.
  - **May Day, April 30 to May 2, English Hedgerow:** a May garland, three hoops bound crosswise into a ball and wound
    with greenery, hawthorn blossom, cowslips and bluebells, hung from a pink ribbon, with six ribbons streaming from its
    foot that sway in the breeze; a posy of bluebells and cowslips tied with a ribbon on the post.
  - **World Migratory Bird Day, the second weekend of May and of October, Rainforest Lodge** (a holiday no country owns;
    Monti: "I'm hesitant to specify costa Rica"): a mobile of five cut-paper swallows in flight on a bleached driftwood
    branch, each turning slowly on its thread. Every few minutes (rare) a big loose flock crosses the sky behind the
    porch; its preview sends one every 15 seconds.
  - **Pride, all of June, the three US homes** (Monti: "Let's use pride and 4th of July for all US locations"): a
    rainbow windsock on a swivel, an open cloth tube in six bands with six long streamers stirring in the breeze; a
    rainbow ribbon rosette on the post.
  - **Fourth of July, July 3 to 5, the three US homes:** a pleated half-round fan of bunting (a blue band of white stars,
    then white, red, white and red, with a rosette at the top) that hangs in front of the porch lights; a red, white and
    blue rosette on the post. Fireworks in red, white and blue on the night of the Fourth, from 5 PM into the small hours
    of the 5th (Monti: "New year's and fourth of July could use similar fireworks"), busiest from 9 to 11 PM.
  - Settings lists only the holidays the player's home keeps (switches and previews).
  - **Hats** (Monti's picks: "Flower crown seems nice. Price rainbow bow is good. 4th of July top hat is good. Explorer
    hat is good"), on about one visitor in four during their holiday at its homes, kept in photos like the Santa hat: a
    crown of hawthorn blossom and buttercups with a bluebell sprig at the back (May Day), a rainbow ribbon bow (Pride), a
    small star-spangled top hat (Fourth of July) and a soft, floppy birdwatcher's hat in sage cotton with a feather in
    its band (World Migratory Bird Day; it replaced a pith helmet, which some link with colonial times: Monti, "Swap it").
    The witch hat (Monti: "Witch hat is good too") is drawn and comes with Halloween.
  - Critic scores: Fourth of July 8, the bird mobile 7.5, Pride 7 (after the open mouth won its unlabelled pick),
    May Day 6.5 (the third hoop won; flowers on the inner hoops and leafy hoops each lost); hats: top hat 8.5, witch hat
    8, flower crown 7.5 (a tidier band of five lost), rainbow bow 7, the pith helmet it replaced 7; the birdwatcher's hat 6.5 to 7 (a brim drooping all round won 7 to 6
    over a flatter one; a round crown lost 6 to 6.5 to the dented one).
- **Batch 3, early autumn** (lengths and homes from Claude's list, which Monti liked):
  - **Wattle Day, September 1 to 7, Outback Station:** a generous bunch of golden wattle (fluffy yellow flower balls,
    grey-green leaves) hung head-down from the middle of the beam to dry, tied with twine and a green bow.
  - **Day of the Dead, November 1 and 2, Desert Canyon:** papel picado, seven cut tissue-paper flags in bright colours
    with a flower and a border of diamonds cut out, on a string in front of the porch lights, each stirring a little; a
    garland of ruffled marigolds in orange and gold down the post to the railing. Marigold petals drift past, and by day
    three monarch butterflies flutter slowly across.
  - **Diwali, its five days (two either side of the main day), every home:** an akash kandil, a folded paper star
    lantern with paper tails, glowing from inside at dusk and night with a flicker; a clay oil lamp on a little shelf on
    the post, its flame flickering. Dates from a table of the main day for 2026 to 2043 (2026 to 2035 checked against
    two published lists, the rest from one; not shown after 2043).
  - **Halloween, October 25 to 31, every home:** a ribbed paper pumpkin lantern with a cut face, lit from inside after
    dark with a flicker, and two cut-paper bats on threads that sway (in lighter grey paper after dark). At dusk and
    night a few bats flap across the sky every minute or two; at night, rarely (every quarter hour or so at most), a
    witch on her broom crosses at the height of the moon. Some visitors wear the witch hat.
  - Where they meet, the shorter holiday wins its days, as Valentine's Day does: the Day of the Dead over Diwali at
    Desert Canyon, Diwali over the Halloween week (as in 2027); but October 31 itself is always Halloween.
  - Critic scores after one-change-at-a-time unlabelled picks: Wattle Day 7.5, Day of the Dead 7.5 (the fuller marigold
    garland won), Diwali 7 (the folded star won), Halloween 7 (the ribbed pumpkin won), the fly-bys 7 (bats with ears
    and scalloped wings, a wider witch's brim).
- **Batch 4, late autumn and winter** (lengths and homes from Claude's list, which Monti liked):
  - **Bonfire Night, November 4 to 6, English Hedgerow:** an old tin storm lantern with a candle hung from the middle of
    the beam, lit after dark with a glow; a little tin pail of sparklers on a shelf on the post, one lit and crackling
    from dusk; a bonfire far off in the view after dusk (in a field, on the village green or on the beach, by view), its
    flames dancing and sparks rising; small fireworks far off over the village from dusk on each of the three nights.
  - **Thanksgiving, the week round the fourth Thursday of November (three days either side), the three US homes:** a
    bundle of three ears of dried flint corn in red, gold and purple, their husks fanned up behind them, tied with oak
    leaves and a bow, hung in front of the porch lights. Autumn leaves tumble past.
  - **Hanukkah, its eight nights, every home, a switch that starts off** (Monti: "Hanukkah could be a toggle option"): a
    garland of blue and white folded paper stars of David on twine, the end ones on longer strings so they clear the
    porch lights; a small brass menorah on a shelf on the post with one more candle lit each night, from right to left,
    the helper candle always lit (all eight in a preview). The dates are worked out on the phone from the Hebrew
    calendar (checked against hebcal.com for 2024 to 2031), so they never run out.
  - Where they meet: Hanukkah, once a player switches it on, keeps all eight nights over Christmas and New Year (in 2027
    they run December 24 to 31), with New Year's fireworks still going up in the sky on New Year's Eve; Bonfire Night wins
    over Diwali (as in 2029).
  - Critic scores: Thanksgiving 7 (a teardrop cob packed with rows of kernels, the husks fanned up behind, won 6.5 to 5
    over round cobs), Hanukkah 7 (folded paper stars won 7 to 5 over flat ones), Bonfire Night 6 (the lantern alone read
    as any cozy evening; the sparklers then won 5 to 3.5, and the far bonfire 6 to 4.5).
- **Settings, "Holiday decorations":** one "All holidays" switch (Monti: "Add the general option to turn off holiday
  decorations"; on by default), and under it, while it is on, a switch per holiday (Christmas on by default). With it
  off there are no decorations, hats, Santa or fireworks; the previews still work. The save keeps only choices that
  differ from the default (`holidays`, an optional field, `{all: false}` while everything is off; no save version change).
- **Preview on the porch** (Settings): show any holiday at dawn, day, dusk or night right away, or "Christmas Eve, with
  Santa", which sends the sleigh over every 15 seconds. Scenery only (the birds keep the real time), never saved; a
  bar on the porch says what is shown and "Done" goes back to the real day.

## Long game

Once the roster, keepsakes and shop are done, coins go into habitat reserves: sponsoring a region (10 levels each)
makes its birds visit home a little more often.

## Saves and the Android app

- The game saves on the device and keeps progress through every update. Old saves are upgraded automatically and
  backed up first. Settings can export and import a save.
- The Android app installs over the old version without uninstalling. See [ANDROID.md](ANDROID.md).
