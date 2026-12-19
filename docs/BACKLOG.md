# Backlog

Ideas, open questions and unbuilt plans. Nothing here is decided. When Monti approves something, it moves to
[DECISIONS.md](DECISIONS.md).

## Next up (approved, not done yet)

- **Drop "debug" from the APK file name** and update the PC sync script (`Game Files\apk-sync\games.json`) to match.
- **Make `main` the default branch** on GitHub (Settings → General → Default branch). Claude can't change repo
  settings from here.

## Open questions for Monti

- **Hanging poses:** four birds hang upside down in showcase art only. Turn that pose off everywhere? (Offered
  2026-12-03, no answer yet.)
- **Sync on unlock:** should the APK sync also run when the PC is unlocked, not just at login? (Offered 2026-12-11.)
- **Instant delivery:** a direct push from GitHub to the PC so builds arrive the moment they finish. Has a security
  trade-off because the repo is public. (Offered 2026-12-11.)
- **Play Store:** a store release would need a Google developer account. Never discussed beyond a mention.

## Ideas

- **Random trip pick** (Monti's original idea, 2026-11-29): "Sessions on vacation could randomly select a bird you
  saw and add it to your home list." The game uses a player pick instead (decided 2026-12-19). The engine still
  supports a random pick, so this could come back as an option.
- **Seasonal and time-of-day birds:** rare birds that only come in certain seasons or at certain times of day.
  Suggested by Claude on 2026-11-28, never approved.
- **"On air" badge on the porch** linking to the studio while a stream is live (engine supports it, not built).

## Critic leftovers (latest round of each part)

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
  fills the frame. Back Garden and Woodland Edge still look too alike. The chat sometimes names a bird that isn't
  on camera.
- **Carolina wren:** you rarely get a proper "first visit" moment with it, and it looks small at the feeder.
- **Whole game:** common birds crowd the porch, the feeder runs dry if you neglect the game, and the porch is
  always dark for evening players. The whole game hasn't been rescored since the 2026-11-30 fixes.

## Known bugs

- The shop's stream-treat note still says "One per stage spot. On a ★ spot a treat is a centrepiece". It should
  say one per nook, and a centrepiece on the ★ pedestal (`js/screens/shop.js:261`).
- A swing chain was once seen drawn over a dove. Couldn't reproduce; a screenshot would help.
