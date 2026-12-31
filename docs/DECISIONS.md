# Decisions

What Monti decided, newest first, and why. Quotes are Monti's own words from the project chat. Only things Monti
clearly asked for or approved are here; ideas and open questions live in [BACKLOG.md](BACKLOG.md).

## 2026-12-31

- **Notifications, shorter feeders and a daily reward (1.32.0):** "Let's implement notifications for now." "I think a
  login reward is also something worth considering. If you log in two consecutive days, you get some coins, then day
  3 is a father, then coins, feather. There's a week bonus of a few feathers that basically make it one feather per
  day. So day 3 and 5 give a feather and day 7 gives 5. The goal is to reward daily play." Notifications: "Rare bird
  sightings would have notifications, maybe your seed running out too." Monti okayed the coordinator's recap ("Yeah.
  Looks good. Let's do it!"): each kind has its own switch, nothing from 10 PM to 8 AM, the app's first permission
  (notifications), still offline; missing a day starts the week over, a day is the phone's calendar day.
- **Stream alerts (1.32.0, before merge):** "Can we add notifications for stream ending?" A third kind of alert with
  its own switch, same quiet hours.
- **Quiet hours the player sets (1.32.0, before merge):** "Can we adjust quiet hours manually? Night shifters might
  want different hours". A start and an end hour in Settings (whole hours; they may sit inside one day, like 9 AM to
  5 PM), 10 PM to 8 AM by default, and a switch to turn quiet hours off. Kept on the phone, not in the save.
- **Day 1 of the daily reward:** "Day one should give something, but like a few coins rather than anything crazy.
  Layer days as we stated". The amounts (25, 100, 150 and 200 coins) are Claude's.
- **Feeders instead of a time cap:** Monti first asked to cap rewards for time away at about 12 hours, then: "We don't
  want to stop the active seed or live streams. Rather than cap the AFK time, maybe we reduce how much time a full
  feeder gives." Every feeder now holds half (the coordinator's suggestion, approved with the rest). Livestreams and
  trips are unchanged.
- **Still only plans:** payments and slowing feathers down (Monti: "Slow feather generation is what i meant. Take like a
  one or two off to incentivize purchases") are not built.

## 2026-12-27

- **Rare bird chases, rewards and news (1.31.0, before merge):** "what did the critic want the rewards to be? I
  think more is okay. Shouldn't the news come from anywhere? Any bird in the wrong location is cause for anyone to go
  see them, right?" So every wanderer can be news to every player (not only birds seen at home), and the rewards
  went up: first finds 6 to 12 feathers (were 3 to 6), repeats 1 per 150 coins of fare, at least 3 (were 2), record
  accepted 5 (was 2). The exact numbers are Claude's.
- **Rare birds near home (1.31.0, before merge):** "reports should also happen in your home region for awareness,
  although it may be harder or easier to spot traveling birds from the region. Regions that don't get a lot of
  traveling birds wont get them very often until we build them in. You shouldn't have to "go on a trip" to your same
  region to see them. Theyshould just appear" and "yeah, you get a casual reward for it just showing up. nothing too
  special since the investment was... well, none". Claude's numbers: it shows 60% of the time (+2% per observatory
  level), pays 2 feathers the first time at that place, 1 after, 2 for an accepted record.
- **Rare bird chases (1.31.0):** Monti picked "Chasing a rarity" from the coordinator's list of things real birders
  do, and asked: "Do we have some birds we could make for this or should we just make them currently available
  birds who get a special moment?" Then: "I think the right explanation and reward is important here, especially
  for birds they already have. Maybe there is a good to feather conversion opportunity here. Good becomes less
  important later so ways to turn it into feathers and valuable". Claude's plan (doc
  https://claude.ai/artifact/783FPfqjXW7va12pe7wHmq); Monti: "looks good. include the observatory with feather
  upgrades". That settled the plan's open questions: a chase is a short stay; the first version uses the birds we
  already have (22 real wanderers); chases open after the 5th trip; new chase-only birds come later; the Bird
  Observatory is in, with feather upgrades. Claude's numbers, not Monti's: report timing, chances, fares, feather
  rewards, the observatory's six prices and effects (see [DESIGN.md](DESIGN.md), "Rare bird chases").

## 2026-12-26

- **Expedition mini games:** "We might want to consider some expedition specific mini games that help the
  outcomes". Claude offered one game per expedition (ideas doc https://claude.ai/artifact/RyYUS4P2qyDdAkPPESdK7n);
  Monti picked "Hokkaido: Signs in the snow" to build first. Built in 1.30.0. Claude's choices: once per expedition,
  only while the legend is unfound; no timer or fail state; a round with no wrong tap is half a clue, any other a
  quarter, counted at the finish only when the legend was missed; the round never names the legend ("the night
  visitor"); after scoring the other marks can be read freely.
- **Streams and grants while travelling (1.29.0):** "What stops in travel? I think streams should still work and be
  capped by any travel time limits. Streams while traveling should generate some additional buzz considering the new
  exciting location. Grants that can be completed anywhere should be able to be completed. Any specific region grants
  shouldpause and resume when you return home. Expeditions should pause all grants and streams. We might want to
  consider some expedition specific mini games that help the outcomes". Claude's readings, not Monti's words: "capped
  by any travel time limits" means a stream started on a trip ends when the trip does; the buzz is x1.5; a stream
  started at home keeps going through a stay; grants tied to home are the ones that log one home bird's visits. The
  expedition mini games are an idea for their own thread.

## 2026-12-25

- **Trips become stays (1.28.0):** "I thought the travel feature would change your porch location and view for a
  certain amount of time, not just passively give your their birds after a few hours. The goal in my mind is to be
  able to change your scenery as well as see other birds and invite some home." Lengths: "Durations should be a few
  hours like currently, then a full day, multiples of days, then a week." Grants: "I think pause is the best way."
  A "go home" button on the travel tab; porch items come along but are laid out again, with an option to use the
  current setup; "Pictures work like normal". On Claude's questions: "1. Home pauses. 2. The main point is to change
  scenery and see some different birds, so I think 1 for full day trips, but two 3 hour trips gets you a bird too.
  Additional days let you get additional birds based on how many days you spend there. 1 per day. 3. i think the
  "porch" should change for those but you don't get your items and it's a bit more of a Wilderness trip. They are
  limited to the 3 hour trip option only. 4. Yes, you choose the view and should be able to change at will like a
  temp home. Assumptions are good." Then: "Invites for two 3 hours trips sounds good". The assumptions Monti
  accepted (Claude's): distance sets the fare and longer stays add a little per night; trip birds leave coins and
  trinkets, keepsakes only at home; even a 3-hour stay shows a new bird; the place's own seasons and holidays; the
  guide makes rare birds likelier; a running livestream keeps going but none can start while away; no moving house
  mid-trip; a trip under way at the update finishes the old way. Claude's own choices: going home early keeps only
  full days, the fares and length multipliers, the invite cap, and dropping the two-open-invitations block. Pacing
  note: at one invite per day, collecting every bird takes about 5 months of play against 2.5 to 7 weeks before.
  Monti on that (2026-12-26): "Not really concerned with pacing or competing the game in x amount of time. It's
  valuable to know but I'm not making decisions based on that". One invite per day stays.
- **Hints at other homes' holidays:** "Can we drop some hints if there are holidays going on in other places? Maybe in
  the travel tab it says something about active holidays or upcoming ones? Ideally there are some descriptions about
  them that are tasteful and informative but also short". Built in 1.27.0. The 30-day window, the wording of each
  holiday's description and showing Hanukkah while it is off are Claude's.
- **The rest of the holidays now:** "Let's implement the other holidays and hats too please", then on the first three
  (Valentine's Day, Lunar New Year, Easter): "Holidays look pretty good". Built in date order, in batches; batch 1 in
  1.23.0. Lengths are Claude's from the list Monti answered. Where Valentine's Day falls during Lunar New Year, the
  hearts show for their three days and then the lanterns come back (told to Monti in the project chat, no objection).
- **The bird day hat swapped:** asked whether to replace the pith helmet first drawn for World Migratory Bird Day (which
  some people link with colonial times) with a soft, wide-brimmed birdwatcher's hat: "Swap it". In 1.24.0; the hat's
  look (sage cotton, stitched brim, a feather in the band) is Claude's.
- **The Lunar New Year dragon's head redrawn:** "Redraw the head. Looks like a Carp". Now a parade dragon's head; the body
  is unchanged (in 1.23.0).
- **Hats in photos:** "Santa hats are not making their way into pictures either. Not a huge deal but players might
  expect to see that in the photo". Built in 1.22.2: the photo keeps the hat the bird wore when it was taken, also
  after the holiday. Keeping it after the holiday, and party hats too, is how the request was read, not Monti's words.
- **Holiday decorations on the porch:** "Can we include holiday decorations on the porches? I'm thinking it would be
  nice to have some Christmas lights. We could also do other holidays celebrated in the regions. So major holidays
  plus regional." On Claude's proposed list: "Let's use pride and 4th of July for all US locations. How long should
  each holiday last? I'm thinking 12 days of Christmas. New year's and fourth of July could use similar fireworks.
  Hanukkah could be a toggle option." For the lodge: "I'm hesitant to specify costa Rica, so maybe we find a new
  general regional holiday or just leave our regional if necessary." Dates: "Christmas should be the 12 days before
  and up till Christmas and the 26th. New year's can take over on the 27th through the first. I like the ideas though
  and would love to start on Christmas". Christmas (December 13 to 26) built in 1.21.0; the rest is in
  [BACKLOG.md](BACKLOG.md), "Holidays". Claude's choices, not Monti's: the start on the 13th (read as 12 days before
  the 25th), each home's own Christmas dress, and the switch per holiday in Settings.
- **Santa and a preview:** "Maybe a little Santa flying by on the evening of the 24th and into the early morning of
  the 25th. Maybe like 6pm to 6am." Built in 1.21.0, with a holiday preview in Settings so the fly-by can be seen
  outside its window (Monti's message asked for a way to check it after the window had passed). Fireworks for the
  Fourth of July and New Year come with those holidays.
- **Holiday hats:** on the Santa hat's look: "Keep a triangular classic look without the over the back style please.
  Maybe a little bit of curve backwards. More recognizable than the curvy s looking hat right now." With a picture:
  "This might even be too much. But this idea. Don't get complicated with it", then "can we move the pompous up and
  back a little, and draw a little line like the attached picture to separate the parts of the hat visually" and
  "Redraw the whole thing vs making minor corrections please." Then: "Santa hat should be one bent hershey kiss shape
  with pompom and fur lining on the hat. Right now it's a blob with weirdly placed lines inside it. Redraw again
  please" (built that way). Dates: "Christmas hats should last for the last half
  of December", and on New Year hats: "Let's do new year's hats from the 31st through the 1st. No overlapping hats".
  Built: Santa hats December 16 to 30, paper party hats December 31 and January 1. The party hat's look (a striped
  cone with a paper tuft) is Claude's.
- **New Year's look:** "Let's push new years up a bit. Balloons are very small in comparison with everything else,
  which might be a good decision so they aren't huge and dominate the frame. They might be better left out." The
  balloons are gone; the year banner is bigger and the fireworks spread across the sky (Claude's polish).
  Then "Let's push new years at least to 7", and after seeing the colourful paper version: "The decorations look a lot
  like toys. Let's go with a silver and gold look like sparkles. Keep hanging items simple and make sure it all focuses
  on the 2027 banner. Keep some white string lights involved." (with two reference pictures of gold and black party
  kits). Monti confirmed the plan ("Assumed correctly"): a black and gold year banner, white string lights, a few thin
  gold and silver spirals; the pink swags, coloured rosettes, coloured paper chain and floor confetti go; the fireworks
  turn gold, silver and white; balloons stay out and the party hats stay as they are.
- **One switch for every holiday:** "Add the general option to turn off holiday decorations". Settings has an "All
  holidays" switch above the per-holiday ones; off means no decorations, hats, Santa or fireworks.
- **More porch views per region:** "I would like to make a bunch more porch views pet [per] region. Different styles of
  porch views based on views in the region. Eastern backyard could have a forest view, maybe a coastal view. Moving
  house could offer different views in the same region. The goal is to match views to any players general
  situation. Let's start with two additional views per livable region with seasonal changes for all." Built in
  1.20.0. The other choices are Claude's, not Monti's: the view themes besides the Eastern forest and coast; a view
  is scenery only (birds, prices and seasons stay the region's); the view is picked when choosing a home or moving
  and can be changed free at any time; current players keep their view. Monti also asked that birds flying by go
  behind the porch objects in the new views ("Make sure to test birds flying by go behind the porch objects too!");
  there is a test for it.
- **Male and female nicknames:** "Bird nicknames stay static even with male and female birds. Make and female should
  get unique nicknames and the player should have the option to rename them as they see fit." Built in 1.19.0 (see
  [DESIGN.md](DESIGN.md), "Nicknames"). These parts are Claude's choices, not yet confirmed by Monti: the old nickname
  stays with the male, except the seven that read as a she (Mabel, Rosie, Clementine, Hazel, Peaches, Mrs. Fig,
  Duchess), which go to the female while he gets a new name; look-alike pairs keep one name; any bird can be named
  once it has visited home, even before the porch names it at 8 visits; renaming is on the bird's journal page.
- **Porch upgrades show in the piece itself, not as a star tag:** "the star icon on trinkets on the porch is bright
  white background with the star icon and looks out of place. Either remove the star and white background entirely
  or figure out how to include it without [intruding on] the space." Then: "what if the actual item for a change
  rather than increasing stars? Small regular pinwheel at first becomes a bit bigger and more exciting, then
  eventually gets streamers or something. Changes should be small and not dominate the space, but visual difference
  feels nice". The ✦ tag is gone from the porch; each of the 19 pieces gets three small art steps (1.18.2). Lists and
  cards still name the level.

## 2026-12-23

- **Keepsakes may take longer as birds are added:** on Claude's card "Should keepsake collection take longer now
  that there are more birds?" Monti chose "Let it run longer". No balance change; the long-tail test now checks that
  each bird's keepsake comes within 60 days of its first visit home instead of the full set by a fixed day (it had
  moved from day 60 to 70 to 75 as birds were added). With 108 birds a casual player finishes the set around day
  56-84.
- **Moving house:** "Can we make a way to stay in a location? Let's say i started in hedgerow but want to move to
  Eastern backyard." Built in 1.16.0 as a "Move house" option on the Travel screen (see [DESIGN.md](DESIGN.md)).
  On Claude's card Monti chose "Keep the ones you've seen": the old home's birds you have seen at the porch stay on
  the list, and the ones you never saw go back to being trip finds. The price is Claude's, not Monti's.
- **Night birds:** "We should consider some night birds too. Owls showing up at night might be a nice addition to
  the more boring night scenes." On Claude's [plan](https://claude.ai/artifact/Ry3Xc6FU2MkKVMStZax6pU) Monti chose
  "Two parts, owls first": part 1 is the night rules, the porch light and moths, the Owl Box and six owls (one per
  home region); part 2 is the other six night birds (nighthawks, pauraque, frogmouth and the rest), "heard" journal
  pages and the night trail-cam look. The card noted that day birds roosting at night means about a third fewer coins
  overnight. Building starts after the seasons work merges, since both change the visit rules.
- **Seasons and rare plumages:** after Claude's "weakest part" review (verdict: the long game), Monti said "lets do
  seasons and rare plumage". Built in 1.11.0 as planned by Claude (see [DESIGN.md](DESIGN.md), "Seasons and rare
  plumages"): real-calendar seasons per region, migrants, seasonal plumage, seasonal porch scenery, and rare looks
  (leucistic, pied, yellow, blue budgie) with a journal slot per species. Rare looks on expedition birds are not built
  yet (see [BACKLOG.md](BACKLOG.md)).
- **Migrants out of season "mostly leave, rare stragglers"** (one tenth of their usual rate). This was **the
  coordinator's pick, not Monti's**: Claude offered "mostly leave" or "leave completely" and the coordinator chose
  the first while Monti was away. Monti can change it (`TUNING.season.straggler` in `js/engine.js`).

## 2026-12-22

- **Expeditions for extremely rare birds:** "Maybe destinations that aren't tied to regional start locations but you
  can try to find extremely rare birds." On Claude's [plan](https://claude.ai/artifact/7HdyXxB7UnY4AWNzEyRqfo) Monti
  chose "Three expeditions, then 36 birds": build Hokkaido Winter Marsh, Andean Antpitta Farm and New Zealand
  Sanctuary Island first (travel-only, never a home choice), then the 36 backlog birds for the current six regions
  (see [BACKLOG.md](BACKLOG.md)). The plan's details (clues on a miss, a guaranteed find, birds kept in their own
  journal section with a porch souvenir instead of visiting the porch) are Claude's proposal, shown on the card;
  Monti did not object.

- **Art direction for birds:** "The goal for me is to keep things slightly stylized but a real bird person should be
  able to recognize them, or be close, by sight." and "Let's get the visuals looking pristine!" Asked after spotting
  that the nuthatches' head-down journal pose looked broken; Monti wanted it redrawn (kept head-down, as nuthatches
  really do) and every other bird checked for the same kind of problem. Critics for bird art judge by this standard.

- **Female varieties and new birds:** Monti asked for research on "female varieties for the current birds" and up to 10
  new species per region, judged by Claude and three outside agents. All four said yes to females and "in waves" to
  new species ([research doc](https://claude.ai/artifact/QhU59okv1FS6Dnic7J1yVy)). Monti approved: "Start steps one
  and two please", meaning (1) female looks for the 19 species whose females clearly differ, sharing one journal page,
  visits randomly male or female; (2) 4 new birds per region, 24 in all (49 to 73). The other 36 candidates stay in
  [BACKLOG.md](BACKLOG.md), maybe as seasonal visitors.

## 2026-12-19

- **Trip birds: you pick the bird to bring home.** Keeps what is built: after a trip the player chooses one of the
  new birds, and it still has to be lured to the porch. This replaces the original idea of a random pick (now in
  the backlog). Why: it's already built, gives more control, and every bird can still be collected.
- **APKs go to `Game Files`, not the Birds folder.** `Birds\Older APKs` is retired (left in place, no longer used).
  `Game Files\old` does the same job.
- **Add a `main` branch.** Changes land as pull requests into `main`, so "after a change is merged" in the APK rule
  has something to point at. `main` became the default branch the same day.
- **Drop "debug" from the APK name and update the PC sync script to match.** It's a signed release build, so
  the name was misleading. Done the same day: Birds now arrives as `PorchlightBirds.apk`, synced only from `main`.
- **Project docs set:** START HERE, DESIGN, DECISIONS and BACKLOG in `docs/`, next to the technical references.

## 2026-12-11

- **APK delivery:** "After a change is merged and its Android build passes on GitHub, run this on my PC (ZDesktop)
  through Remote Control: `schtasks /run /tn "Game APK sync"`. It copies the newest APK of every game into
  OneDrive\Documents\Game Files under that game's own name, and moves the previous build to Game Files\old.
  Don't copy APKs by hand." The script and game list are in `Game Files\apk-sync` (`Sync-Apks.ps1`, `games.json`).
  To add a game, add a line to `games.json` (name, repo, branch, artifact name). The task also runs at login.
- **One sync for all games, no timers:** "I don't want timers, just triggered after changes are made." The sync
  set up in another project already covers Birds, so the Birds-only one was removed.

## 2026-12-04

- **Porch birds use real sizes too:** "We fixed some bird sizes with the live stream. can we do that for the main
  game as well?"
- **Livestream polish:** "Let's consider bird sizes and tweak them to be a bit better. Let's consider simplifying
  complicated setups to make them prettier. We want to keep some ability to customize though. Let's consider
  making each location more unique."
- **Livestream critics compare against real feeder cams:** "Have the critic use these videos and others to compare
  against rather than compare against neko atsume." References: a traveling feeder sled in the woods, a 24/7
  backyard cardinal feeder cam, and a forest "bird buffet" (screenshots are in the project's uploads).
- **Inspiration, not copying:** "Don't copy them, but take inspiration from them. Cute non- standard vessels.
  Animal shaped feeders and the like."
- **Craft the setup in layers:** "If there are options to pick from, even better. It might be fun to craft a setup.
  Maybe even foreground, midground and background, or just two layers for space and screen reasons." Monti left
  two vs three to Claude; Claude chose two editable layers (front and back) with the place as a fixed third,
  because three got cramped on a phone.
- **Purely decorative options:** "Purely esthetic options too. It doesn't need to have a game purpose"
- **Natural materials:** "I think a focus on natural materials is a good idea too. It's for the birds after all."
- **Bird-shaped roofs:** Monti shared a feeder with bird-shaped roofs: "This is a fun idea too." Built as the
  Carved-Bird Hopper.

## 2026-12-03

- **Add the Carolina wren:** "We really like the local Carolina wrens and would love to see them in the game. They
  are also very cute."
- **Livestream becomes a seed-layout mini game:** "have the live stream have an initial setup process with the bird
  seed layout, then the steam goes for however long the seed lasts. Makes it more interactive and purchasing
  different bird seed might have different results." Also "a bulk bird seed purchase and or storage option" and
  "the stream setup gets bigger and bigger seed setups as you get deeper into this mini game". Run through the same
  build and critic loops.
- **One more loop** on the livestream and the wren: "Run one more loop to fix those issues and rescore."
- **Visual fixes:** birds clipping the top of the screen and distant birds flying in front of the porch pillar must
  be fixed, plus "Check for other visual issues too please". The sweep waited for the other build and was redone on
  top of it: "please redo any work in that new build vs using this work".

## 2026-11-30

- **Build it:** "Build a birdwatching phone idle game so that it beats Neko Atsume." Split into small, checkable
  parts; builder agents per part; "a separate harsh critic sub-agent with no prior attachment to the draft" compares
  blind against Neko Atsume and sends back the biggest flaw. "Keep looping on each part until the critic is
  genuinely wowed and judges our version better than the benchmark—or until 3 loops pass. Then run a final
  integration check across the whole project. Always include critic scores in outputs." Include the details from
  the earlier idea notes (home and travel, money sources, upgrades, show/hide list, catalog).
- **Art style:** "Make the art style for the app look like a cozy scrapbook style."
- **Usage pause:** "please pause all progress if my usage reaches 90%". Claude can't read the usage meter, so work
  is pushed at checkpoints and Monti says "pause" when close.
- **Model:** threads use Opus from now on, including the build that was running.
- **Android APK:** "Can we make it an apk for android?"
- **Upgrades keep progress:** "Previously in another app we had issues updating new versions. Please ensure it can
  be upgraded without a forced uninstall and saves any progress already underway." This is why the app id, signing
  key and save key never change (see [ANDROID.md](ANDROID.md)). The signing key is stored as GitHub repository secrets.
- **Resume leaner after the usage limit:** after the 5-hour limit was hit, Monti chose to resume with one or two
  builder/critic chains at a time, pushing after each.
- **Porch scenery:** "Porch scenery should at least hit 7 or better. Loop that at most 2 more times." (It reached 7.5.)

## 2026-11-29

- **Home and travel** (idea notes that the 2026-11-30 build was told to include): "You're home location sets what
  birds you see as a baseline." Ways to make money: "a YouTube channel where you live stream birds like a bird
  feeder cam setup", "grants from scientific sources looking for footage of birds", and "the birds give you money
  and other special currency". Upgrades: "better camera equipment, better bird seed and toys". "Money let's you
  travel to different locations and see other types of birds." "a selectable list of which birds you want to see
  or hide". "A catalog of birds would be nice too with a picture element like neko atsume." (How trip birds come
  home was changed on 2026-12-19.)

## 2026-11-28

- **The concept:** "Birdwatching game - in the gameplay style of neko atsume - set up bird feeder on your porch.
  Wait for birds to arrive - birds leave trinkets which allow you to upgrade your porch furniture"
