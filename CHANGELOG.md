## 0.75.1 · 2026-12-28 · `fix` · Apex stops redrawing itself, Live page loads

- Apex rewrote unchanged text on Home, server pages and Upcoming. Its own page watcher saw each write and ran it again, every frame, so the phone never rested. Text is now written only when it changes.
- The Live page called `queue.run`, but `createApiQueue` returns a function, so every signed-in load ended in "Couldn't reach TipBot".
- Tests: `tests/live_page_reads.test.js`, e2e `apex-idle.spec.mjs`.

## 0.75.0 · 2026-12-28 · `feat` · Paste tip sheet: log historical tips silently

- Admin Tools → Paste tip sheet gains **Log historical tips (no Discord post)**: upload or paste a history CSV, preview settled vs pending counts, then **Confirm log** with `log_only: true` (no channel post). Live **Post live tips** is unchanged.
- Historical template: `GET /api/owner/tipsheet-template?mode=history`; file picker loads CSV into the textarea client-side.
- Tests: `tests/tipsheet_history.test.js`; `tests/split.test.js` (`bindPasteSheetUi`).

## 0.74.9 · 2026-12-28 · `feat` · Choose how recaps look in Discord

- The Recaps switches have a look for the daily and weekly posts: **Card** (default) or **Unit count** (7 and 30 days, dollars, all-time chart). Needs TipBot 0.123.1; an older one keeps posting the card.
- Preview sends the look picked on screen, so it can be seen before saving.
- Tests: `tests/features_recap.test.js`, e2e `features-recap.spec.mjs`.

## 0.74.8 · 2026-12-28 · `feat` · Recap card on the server page

- New **Recap** section above the Units calendar: the daily and weekly result laid out like the Discord post, with arrows to step through earlier days and weeks. Free and premium results show when the server has tip tiers on.
- It loads only when opened (`GET /api/auto-recap/card`, TipBot 0.122.1+). On an older TipBot it says recaps aren't available yet.
- Tests: `tests/recap_card.test.js`, e2e `recap-card.spec.mjs`.

## 0.74.7 · 2026-12-27 · `fix` · No new tabs, clearer errors, fewer racing calls

- Links in the terms window, the legal pages and the Black Book menu item open in the same window. They opened a new tab, which breaks the home-screen app.
- Any server error (500 and up) while starting now says "Couldn't reach the bot". A plain 500 showed a bare sign-in screen, as if you had been signed out.
- Home shares one next-races answer for a minute; it asked 2 to 3 times per start.
- A tip settled as a **Partial Win** shows as settled with its profit. It showed as Pending with grading buttons that always failed.
- Someone who only follows a server sees that its upcoming bets are for the team, instead of a load error that Retry could never fix.
- The bottom bar is hidden on the sign-in screen, where its buttons did nothing.
- Tests: `tests/web_audit_0747.test.js`.

## 0.74.6 · 2026-12-27 · `feat` · An imported slip and its tip are matched

- A tip scheduled from an imported slip sends `slipimport:<import id>:<random>` as its idempotency key instead of only the random part. TipBot 0.119.1 uses it to link the tip to its slip image in the owner's Bet Log. Retries still reuse the same key, so a tip can't post twice. Older TipBot versions treat it as any other key.
- Tests: `tests/slip_import_key.test.js`.

## 0.74.5 · 2026-12-26 · `perf` · Live page asks TipBot for far less

- `/live/` refetched the server list and the whole server page every 45 seconds. Those two add up every settled tip, so one open tab was the dearest thing on the site. They are now reused for up to 5 minutes; live tips, prop counts, fixtures and player stats still refresh every 45 seconds. The Refresh button fetches everything. Without it, a tip posted or settled in the meantime can take up to 5 minutes to appear on, or leave, `/live/`.
- The wet track shortlist skips its 2-minute refresh while the tab is hidden.
- Tests: `tests/live_page_reads.test.js`.

## 0.74.4 · 2026-11-30 · `fix` · Home Total profit shows your own units

- The big **Total profit** number at the top of Home (and its small chart) now shows the signed-in user's own units from the tips they reacted to or followed, across all their servers. It comes from `my_stats` on `GET /api/servers` (TipBot 0.109.1+). Someone who followed nothing sees +0.0u, not the server's record.
- Server cards are unchanged: each still shows that server's W–L, profit and ROI.
- If TipBot doesn't send `my_stats` yet, the top number falls back to the old sum of the server cards. A lite list without it keeps the last known figure; it is also kept in the boot cache so the number doesn't flicker on load.
- The owner's "Viewing as" preview never shows the owner's own figure; it keeps the server-card sum, because `/api/servers` has no data for the previewed person.
- Tests: `tests/home_my_stats.test.js`, e2e `home-my-stats.spec.mjs` (followed nothing, followed some, older TipBot, view-as).

## 0.74.3 · 2026-11-30 · `feat` · Units calendar redesign: week totals and month total

- The Units calendar has a new look: a WEEK column with each week's total units, a big MONTH total in the top corner, and a "Daily profit · U" heading. Day tiles are brighter the bigger the day (up or down), with the units large and centred to two decimals (for example +12.35).
- Zero days show as a neutral slate tile. Days with no tips stay faint. The footer reads "Brighter = a bigger day · numbers are units", with the active day and tip count on the right.
- Tapping a day still opens the day list, and the month arrows and collapsible header work as before. The follower calendars use the same component.
- Desktop tiles are 5:4. On phones (Apex) the eight columns fit at 375px and 390px with every value readable.
- Tests: `tests/units_cal_mobile.test.js`, e2e `units-cal-mobile.spec.mjs` updated for 2-decimal units and 5:4 tiles.

## 0.74.2 · 2026-11-28 · `fix` · Horses and the race list say "Refreshing" instead of loading forever

- **Stats → Horses** now shows its checkbox and a "Refreshing results…" line straight away, and asks again every 3 seconds, when TipBot says its results copy is still warming up after a restart. Before, only grey cards showed until the results arrived.
- **The race picker** shows "Refreshing races…" in the same case and fills in on its own.
- Pairs with TipBot 0.107.2, which serves these pages from a warm copy so they stop waiting on the database. Nothing else changes: with results loaded the page is exactly as before.
- Tests: `tests/horse_results.test.js` (warming shows the checkbox and refreshing line, then retries into the list).
## 0.74.1 · 2026-11-28 · `feat` · Wet track shortlist on the Horses page

- A "Wet track shortlist" checkbox shows on Horses for the signed-in owner. Ticked, it swaps the results list for every Australian race today, run or not, in three columns (With, Without, Agree) from TipBot `GET /api/owner/horse/wet-shortlist` (TipBot 0.107.1+). Run races show a tick for a winner and a cross for the rest, with the winner's name, and each column has a day tally (W-L and units, 1u win on its first pick at the closing price).
- Read-only. Nothing is posted and no tip is created. Unticking brings the normal list back. It refreshes every two minutes while ticked, or with the Refresh button.
- `assets/wet-shortlist.js` is a private asset (kept out of the public build). The Horses page only gets a generic optional extra view, so the public script holds no owner routes.
- Tests: `tests/wet_shortlist.test.js`, e2e `wet-shortlist.spec.mjs` at 390 and 1280 with a mocked API. Screenshots `/workspace/samples/wet-shortlist/`.

## 0.73.4 · 2026-11-28 · `fix` · Units calendar readable on phones

- On phones, Units calendar day cells are tall enough for the day's units (for example +1.2 / -0.8) to show in full, and the month header keeps the previous/next controls on one row at a normal size. Desktop layout is unchanged.
- Apex only: styles are scoped to the calendar component under a mobile media query in `theme-apex.css`.
- Tests: e2e `units-cal-mobile.spec.mjs` at 390×844, 375×667 and 1280×800. Screenshots `/workspace/samples/units-cal-mobile-*.png`.

## 0.73.3 · 2026-11-24 · `feat` · Change units on a posted tip until the start

- Bet cards on a server page and in Upcoming Bets show ✎ Units on your own posted, pending tip until its first game, race or leg starts. It asks for the new units and saves through TipBot `POST /api/tip-units` (TipBot 0.102.1+). The Discord post redraws with the new units.
- TipBot decides who may edit (`can_edit_units`) and when it locks (`units_lock_at`, shown on hover). After the start TipBot answers 409 and the button goes away.
- Tests: `tests/tip_units.test.js`.

## 0.73.2 · 2026-11-19 · `feat` · Open Black Book in the owner menu

- The account menu shows Open Black Book for the platform owner, with a small book icon. It opens https://www.neilldata.com/blackbook/ in a new tab. The session value is URI-encoded in the URL fragment only.
- The row is left out when the owner check fails, in view-as, and when there is no session value. It does not touch any other menu row.
- Tests: `tests/open_blackbook.test.js`.

## 0.73.1 · 2026-11-13 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.73.0 · 2026-11-10 · `feat` · Tipster markers on the follower racetrack

- Followed tipsters who have a pick in the same race show on the follower's Game view track (parade and sim): server icon above a triangle marker on that horse. Several tipsters on one horse stack side by side (capped with +N at 390 px); scratched horses get none. A win shows a gold ring on that tipster's icon. Display only — no stats, units or bankroll change.
- Consumes TipBot 0.92.26+ `tipster_markers` on the 60 s `/api/racing/event/<id>` poll. Icons are Discord CDN only (`cdn.discordapp.com` / `media.discordapp.net`).
- Marker toggle is Sponsor Studio, not Features: Settings → Studio (server owner/mod) and TipBot Sponsor Studio → Track (brand owner, per tipster). Same `feat.racetrack_marker` flag (default on); unlisted from Features so there is one place to set it. Tipsters who are not the brand owner use Settings → Studio — minimal per-server Studio access without opening the brand-owner studio.
- Server settings (Command access / Studio / …): extra bottom padding + safe-area so Apex bottom nav no longer covers controls (stat-tracker Save / All on). Screenshot `/workspace/samples/stat-tracker-nav-fix.png`.
- Tests: `racing_track.test.js` tipster grouping/sameField; e2e `tipster-markers.spec.mjs` at 390 px; `tipster-marker-toggle.spec.mjs` opens Settings → Studio. Screenshots under `/workspace/samples/tipster-markers-*.png` and `studio-marker-toggle.png`.

## 0.72.2 · 2026-11-10 · `feat` · Stat tracker: choose which predictor models count

- Server settings → Command access gets a "Stat tracker" section (shown only when the server has a Predictor connector). One switch per model: With-price, Without-price, Agree, Pub sheet, Best pick of the day, each with its recent record, or "Not tracked" when off. A totals line covers the tracked models only; a warning shows when none are tracked.
- The owner or a server admin can change it (Save tracker / All on). Others see it read-only. Backed by TipBot 0.92.25 (`GET /api/server/predictor-tracker`, `POST /api/server/predictor-tracking`). Default is every model on.
- It is a filter on the tally only. Stored picks and posted cards are never changed.
- Tests: unit tests for the record/dirty/render helpers; e2e for the owner save flow, the read-only view and the hidden state with no connector.

## 0.72.1 · 2026-11-10 · `fix` · Empty boards dark, partial gate trim, Flemington infield nudge

- Published (follower) Game view: empty stand-top (`rooftop_A`/`rooftop_B`) and infield boards, plus empty gate panels, use the dark `#0D1419` backing like the empty LEDs, rail, tall and finish panels already did. "YOUR LOGO HERE" stays in the Sponsor Studio editor only.
- Partial barrier-stall gate banners: panel width = `6.0 m × stalls_covered / stalls_per_banner`, centred on those stalls, same texture px; the image is fitted (not stretched) onto the backing. Moonee Valley `gate_4` is 4.5 m; a 17-stall generic start's `gate_5` is 1.5 m. Removes the leftover 0.75 m overlap.
- Flemington (and every named course) infield board moves ~4 m further into the infield (`(18, 71)`), so at 390 px its bottom edge clears the R7 label while staying in frame and clear of the race leader and tipped horse.
- Tests: empty-slot dark backing covers every slot type; partial gate widths and letterboxing; gate pairs no longer overlap on the four named courses.

## 0.72.0 · 2026-11-10 · `feat` · Simulated race after the jump

- Before the jump the field still parades. Once the race has jumped (a post-jump status, or the start time passing; a timer fires at the start time), the horses break from their barrier stalls and run the race distance: on a named course along the matching start's own route (chute included) via `racecourse-lib.js` `distanceToWorld` / `barrierStalls`, the nearest start when the distance has none; on the generic ellipse the race starts that many metres before the post. Past the post they pull up in finishing order. Abandoned races don't run.
- Finish order: results/positions once any are in (`results` rows by runner number or id, or a runner's own `result`), else the Predictor's With-price `model_rank` (TipBot 0.92.24+), else barrier order. Scratched runners never run. When results land on a later read the race re-runs in result order.
- The run (`assets/venues/sim-race.js`, pure): race pace 16.5 m/s at 2x playback (1200 m in ~37 s), a standing start, a bounded seeded mid-race reshuffle (same race on every replay), each runner passing the post at its place's time.
- The Grandstand view follows the leader with a side-on tracking shot (eased); other camera presets stay put. During the race horses are drawn at a size where neighbouring stalls don't overlap.
- A bar above the runner list says which order is running (Result / Model / Barrier order) with a Replay button. Reduced motion shows the finish straight away.
- The shared ground is larger so chute starts (Flemington's straight) sit on grass.
- In the gates the horses stand inside their barrier stalls: stall-sized (85% of the stall width, 90% of its depth) and set back so each body is centred in its stall behind the start line, then they grow to race size over the first 60 m. All four named courses and the generic loop.
- Header: "Running" from the break to the post and "Result" once the field is home and pulled up, from the sim's own state (never the game's live flag, so never "Upcoming" after the jump). A board refresh keeps it; the parade before the jump keeps the game's own header.
- Named-course boards: sizes per type (`NAMED_BOARD_SCALES`): rail, LED and tall 1.6 x (floor 1.35), finish 1.6 x (as 0.71.0), gate banners 1:1; texture px unchanged. LED strips turned towards the stand step back into the infield until no corner crosses the inside rail (at 1.6 x a turned strip poked ~3 m onto the track).
- Stand-top boards fit the 390 px hero: both 2 m lower, rooftop_A 4 m along the roof (clear of the back button), and the Grandstand look-at raised from y 2 to 10, so both sit fully in frame with at least 12 px clear at the top.
- Published view: empty rail, tall and finish panels show the LED's dark backing (#0D1419) instead of a white slab; "YOUR LOGO HERE" stays in the Sponsor Studio editor.
- Generic loop: the infield board moves to (5, 75) so it never hides a horse (leader, followed or tipped) during the sim race on any camera preset or the follow shot, nor a parading horse, and stays whole in the 390 px hero.
- Tests: `tests/sim_race.test.js` (order, jump, run maths, start routes and stalls on all four courses, horses inside their stalls, the generic mapping, the infield board never hiding a sim-race horse), `tests/racing_track.test.js` (board sizes, nothing crossing a rail or overlapping on the four courses, stand-top boards in the 390 px hero, dark empty panels) and `tests/e2e/simrace.spec.mjs` (390 px, mocked API: model order with a scratching, results replacing the model, parade before the jump, the generic loop, Running/Result on all four courses).

## 0.71.0 · 2026-11-10 · `feat` · Game view racetrack for followed races

- A followed racing tip opens its race on the Game view track. The race comes from the leg's `event_id` / `meeting_name` / `race_number` / `runner_number` (TipBot 0.92.20+); an older bot falls back to the meeting in the game name. The meeting picks the course model: Flemington, Caulfield, Moonee Valley or Sandown Hillside (`TBVenues.courseFor`, with aliases such as "The Valley"). Any other meeting, or a course that fails to load, gets the generic ellipse.
- Course models and definitions ship in `assets/venues/racecourses/` (meshopt GLB + JSON), loaded with the existing glTF + meshopt loader and fitted into the shared frame, so the stand, cameras and still are shared.
- The whole field parades at a canter before the jump in barrier order, starting in front of the stand; the tipped runner has a marker. `/api/racing/event/<id>` is read every 60 s while the page is shown (paused when the tab is hidden). Scratched runners drop off the track and the legend. A runner legend under the track lists number, name, barrier and silk.
- Jockeys are Cinna's rider model (`assets/venues/riders/jockey.glb`, `jockey-lod1.glb` on phones or fields over 8), seated in horse-group space at (0, 2.05, −0.05) × 1.3 with the body bob, gallop clip locked to each horse's own stride. Each jockey wears the runner's real silk through TipBot's `/api/racing/silk` proxy (`flipY` off for the model's UVs); no silk means the runner's colour, then grey. The box jockey is only the fallback when the model fails to load.
- Billboards on every track, from Cinna's racetrack-billboards library (`assets/venues/billboards-lib.js`): named courses use her per-course rules (`racecourses/billboards.json`); the generic ellipse uses her ellipse mapping (`makeEllipseLoop({a: 248, b: 98, direction: 'clockwise', postAngleRad: π/2})` on the inside rail, `track_width_m` 24, `cameraPoint` {0, 142} at the stand) plus the follower rooftop and infield boards. The ellipse's ~50 LED segments sell as 6 slots (`led_1`…`led_6`): each run of consecutive segments shares one slot id and repeats its 1920×120 image, so the geometry is unchanged. Board frames merge into a few meshes. Sponsor Studio slot art arrives in `/api/ground/scene` `billboards` (TipBot 0.92.21) and is matched to `SponsorPatch*` meshes by slot id; lit boards keep their own glow and an empty LED slot stays a dark plain board.
- Cinna's follower rooftop and infield boards (`rooftop_A`, `rooftop_B`, `infield_C`) now go on every track: the rooftop pair on the shared stand roof, the infield board deep in the infield on the right of the Grandstand shot, facing the camera: (18, 75) on the named courses, which run anticlockwise, so it stays clear of the field for the whole lap, and (-20, 72) on the clockwise generic loop, which keeps the parade clear on load. The spot is checked against each course's rail outline. A unit test projects the board and the parade field through the Grandstand camera and fails if they overlap. Named-course rail, LED, tall and finish boards are built at 1.6× in the course frame (~0.63–0.9× real size after fitting) so they read from the Grandstand camera; gate banners stay 1:1.
- `assets/venues/racecourses/billboard-slots.json` lists every track's Sponsor Studio slot ids. TipBot keeps an identical copy; a test checks it against what each track builds.
- Horses are instanced boxes on shared geometry; the renderer pauses with the tab.
- Tests: `tests/racing_track.test.js` (course pick, field and scratchings, legend, jockey LOD and seat, ellipse and course billboard slots against the Studio slot list, frame merge) and `tests/e2e/racetrack.spec.mjs` (390 px: Flemington, unknown course on the generic track, a scratching, billboards).

## 0.70.0 · 2026-11-03 · `feat` · Race predictor gets its own menu section

- New "Race predictor" item in the account menu, next to Settings, opening `#/predictor`. Only the TipBot operator account sees it; anyone else is sent home.
- The predictor panel (picks, results sheet, model compare, pub sheet, best pick preview) now mounts there instead of inside Settings. If TipBot hasn't sent the menu item yet, Settings keeps showing it as before.
- Apex (main theme): Predictor sits in the desktop rail and as a 4th phone tab, both with an Owner badge, only when the menu item is present.
- The section opens on a landing card: today's best pick plus Results, Final stats, Compare and Pub sheet shortcuts, with both disclaimer lines.
- Tests in `tests/predictor_section.test.js`.

## 0.69.2 · 2026-11-03 · `fix` · Slip scanner: market text no longer leaks into the player name

- Non-Sportsbet slips (bet365, Ladbrokes, PointsBet) that print the market on the player's line now split it: "Jaime Jaquez Jr. Points + Rebounds Over 19.5", "Jaime Jaquez Jr. 20+ Points & Rebounds" and "Jaime Jaquez Jr. To Score 20+ Points & Rebounds" all read player "Jaime Jaquez Jr.", market Points + Rebounds, the right line and Over.
- Generic multi-leg slips: a one-line "<Player> 20+ <Stat>" or "<Player> Over 19.5 <Stat>" leg is read instead of flagged as an unknown market, and market words are trimmed off player names.
- Four new text fixtures and `tests/slip_name_market_leak.test.js`. Slip harness unchanged (real 307/307, synthetic 230/231).

## 0.69.1 · 2026-11-01 · `fix` · Slip scanner: no phantom leg from the game header, review diagnostics

- Sportsbet's game header ("Philadelphia 76ers At Charlotte Hornets") is read as the event, not a leg. Before this, it added an extra leg, so a 2-leg Same Game Multi read as 3 and singles read as 2-leg multis.
- A market line repeated under its title ("20+ Points & Rebounds" then "Points & Rebounds") stays with that leg.
- The "Slip says N legs but M were read" check is unchanged and still warns on a mismatch.
- When "Review imported slip" opens, one diagnostics report is sent per import (keyed by an import id, not per re-render). It carries the slip image, the legs, odds and warnings that were read. TipBot posts it server-side.
- The four NBA prop screenshots were added as image fixtures next to their text fixtures, with an SGM text fixture for the header case.
- Tests in `tests/slip_review_diag.test.js`.

## 0.69.0 · 2026-10-31 · `feature` · Slip scanner: more NBA prop layouts and bulk import

- Under/Over bets that print the line in brackets, e.g. "Maxey Under (+4.5)", read as the prop line with the Under side kept. It is not treated as a handicap or an Over.
- "Pts + Reb + Ast" reads as PRA. Points + Rebounds + Assists combos with three parts are recognised.
- Four new NBA prop text fixtures (Under rebounds and points with a bracketed line, a 20+ Points & Rebounds milestone in another bookie layout, Under PRA). The screenshots will be added next to them later.
- Build → Import from screenshot takes several images at once. Each screenshot becomes its own tip in a review list showing status, odds and event. Open a row to edit its fields and schedule it, go back to the list for the rest, or remove one. A single image goes straight to review as before. Up to 20 per batch.
- Tests in `tests/slip_nba_props.test.js` and `tests/slip_bulk_import.test.js`.

## 0.68.3 · 2026-10-31 · `fix` · Apex renders fully visible, motion is opt-in

- Apex entrance, stagger, reveal-on-scroll, card-flip and tab view-transition animations are now off by default. Cards and tabs render fully visible on load. Hover colour changes are unchanged.
- The animation code is kept behind `<html data-apex-motion="on">` (or `localStorage.tb_apex_motion = "on"`) so it can be turned back on.
- Fixes black/cut-off patches: below-the-fold cards waited at `opacity:0` for an IntersectionObserver that could miss them, tab switches snapshotted pages through View Transitions, and the always-on `will-change` glow and blurred rail added extra compositing layers. All are off by default.

## 0.68.2 · 2026-10-31 · `fix` · Horse predictor shows in owner Settings

- Owner Settings mounts the horse predictor from the owner extras TipBot sends (TipBot 0.72.3). The public site is unchanged.

## 0.68.1 · 2026-10-31 · `feature` · Sportsbet link paste button

- When a server has **Sportsbet link** on (TipBot 0.72.1, `settings.features.sportsbet_link`), pending Sportsbet tips get a "🔗 Sportsbet link" button on their bet card. Paste the betslip's share link and it's saved through `POST /api/sportsbet/paste`, so the Discord post gets a **Bet on Sportsbet** button. Hidden unless the feature is explicitly on. The Features page has a help line for the new toggle.
- Tests in `tests/sportsbet_link.test.js`.
- For the owner, the per-server Sportsbet link switch is listed under Settings → Features → Owner with the other owner switches. Server admins still see it under Tips.

## 0.67.1 · 2026-10-31 · `feature` · Owner horse profile and race predictor in Settings

- Owner-only Settings card (`assets/owner-horse.js`, lazy loaded, kept out of the public build) for TipBot 0.71.1: search upcoming thoroughbred races, see the race predictor with an "Assuming <going> track / <weather>" banner, per-runner reasoning, sorting (finish, price, score, place, number, barrier) and T-10/T-2 price moves, and download the race prediction or a horse profile as a PDF (browser Save as PDF). Labelled "Prediction only — not betting advice". Tests in `tests/owner_horse.test.js`.

## 0.66.27 · 2026-10-28 · `update` · Update dashboard

- The server page button that has TipBot DM you the bets list is now "✉ DM me today's bets". Its tooltip says it sends only the bets logged today, Sydney time (TipBot 0.70.53 does the filtering). The old label said every open bet and the latest results, which is no longer what it sends. Test updated in `tests/bets_list_button.test.js`.

## 0.66.26 · 2026-10-27 · `update` · Update dashboard

- Server cards on the servers list now show a picture instead of the letters: the Discord server icon when the server has one, else the server owner's avatar (`owner_avatar_url` from `/api/servers`), else the letter monogram. Same circle and size as before, `loading="lazy"`, `referrerpolicy="no-referrer"`. A picture that fails to load falls to the next one, then to the monogram.
- Only `https://cdn.discordapp.com` image URLs are used (`GuildProfile.cdnUrl`). The old rule that let any http(s) icon URL through is gone.
- New `scripts/live-diagnostic.mjs`: checks the page's API base is TipBot, that `/healthz` and `/api/servers` answer, and with `TIPDASH_SESSION_TOKEN` set that `/api/me` and `/api/servers` succeed with a real session. Tests: `tests/server_avatar.test.js`, `tests/live_diagnostic.test.js`.

## 0.66.25 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.24 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.23 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.22 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.21 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.20 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.19 · 2026-10-27 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.18 · 2026-10-25 · `update` · Update dashboard

- Build tab player rows on phones: Over/Under (or Yes/No) now gets its own full-width row, and period, Odds and Add sit on the next row with proper spacing. Under is no longer clipped.

## 0.66.17 · 2026-10-25 · `update` · Update dashboard

- Each connector row in Settings → Connectors has a Send test tip button. It asks first, then posts one TEST tip in the connector's channel and says where it landed. Needs the matching bot update; an older bot answers with a plain message.

## 0.66.16 · 2026-10-25 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.15 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.14 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.13 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.12 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.11 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.10 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.9 · 2026-10-24 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.8 · 2026-10-22 · `update` · Update dashboard

- Maintenance / Internal updates.

## 0.66.7 · 2026-10-18 · `test-tidy` · Test tidy

- Game view has a row of camera presets.
- Followers, My Tips and Discover now load when opened, so the dashboard starts faster.
- Removed unused code. Under the Apex theme, the Sport routing table header no longer covers the first row.
- Test tidy.
- Post settings can set each tip channel to Free or Premium with a daily free-tip limit. A blank limit turns tiers off. The tip form can send Free or Premium; Auto sends no tier.
- Settings → Channels shows tip channel tiers for anyone who can edit the server: a daily free-tip limit, and Off, Free or Premium on the tips channel and the channels tips are routed to. Any other text channel can be added.
- On main, the public leak check fails if the private guild id list is empty, and if a built file still contains the version placeholder.
- Game view for NBA, WNBA and NBL games shows the score as points, the quarter and clock ("Q3 5:32"), and each team's quarter scores. Bet cards show the stat with the numbers, for example 18/25 PTS. A leg TipBot can't match in the box score says why.
- A collapsible Box score sits under the bets for basketball games: a tab for each team, and MIN, PTS, REB, AST, 3PM, STL, BLK and PRA columns. Tap a column to sort by it. Players you hold a leg on are highlighted. The table scrolls inside its own box on a phone.
- Basketball games show an indoor court instead of the MCG, with Broadcast, Baseline, Wing and Overhead cameras. The chosen camera is saved separately from the MCG's. Without WebGL a still of the court shows. The court is built in code with three.js and only its module loads.
- Settings has a Player animations switch. It is off by default and is saved on this device. It turns the running players on the AFL ground on or off straight away. They never run on a basketball court, or when the device asks for reduced motion.

- Maintenance / Internal updates.
- Game view keeps the legs of one multi together in a single Multi card with the total odds shown once. Each leg shows its own price only when known, and names its market, for example Over 19.5 Points.
Tests: `tests/follower_multi.test.js`, `tests/basketball_view.test.js`, `tests/e2e/basketball-game.spec.mjs`, `tests/game_view_cameras.test.js`, `tests/e2e/game-view-cameras.spec.mjs`.

## 0.66.6 · 2026-10-18 · `phone-nav` · The bottom bar stays at the bottom of the screen

- The Home, Build and Upcoming bar stays on the bottom of the screen while you scroll, including on a server's Settings page.

Tests: `tests/e2e/phone-nav.spec.mjs`, `tests/tabbar_order.test.js`.

## 0.66.5 · 2026-10-18 · `tidy` · Internal tidy-up

- Internal tidy-up.

## 0.66.4 · 2026-10-18 · `guild-rename` · A renamed server shows its new name and icon

- The server list and an open server page paint from the saved copy first, then replace the name and icon when `/api/servers` or `/api/server` comes back. That new name and icon are written into `tipdash_boot_v1` and `tipdash_detail_v1`.
- Coming back to the tab after 60 seconds fetches the server list and updates the name and icon on the page already open. The server page is not rebuilt, so live prop progress stays. A failed fetch waits 60 seconds before the next try. The open page is checked with the same cache key it was stored under.

Tests: `tests/guild_profile.test.js`.

## 0.66.3 · 2026-10-17 · `logo-keystone` · Ground logos show a real tilt, and the ground paints first

- A ground logo at an angle stands up toward the Game view camera. The near edge stays on the turf and the far edge rises, shorter than the near edge, so the picture is a real keystone. Angle 0 is unchanged. The still photo uses that same quad.
- Game view draws the stadium, the ground and any cached sponsor logos as soon as it opens. The bet list fills in afterwards and does not hold the ground back. `flive-open` and `flive-ground` marks time that paint.

Tests: `tests/ground_logos.test.js`.

## 0.66.2 · 2026-10-17 · `sponsor-angle` · Ground logos tilt, and the game ground is cached

- A ground logo has an angle. Zero leaves it flat on the turf. A larger angle tips the face up toward the broadcast camera, like a board standing up off the turf. The still photo uses that same tilted quad.
- Game view loads the ground picture, the ground model and the sponsor scene as the dashboard opens, and keeps the logo files in the browser cache. A layout change uses a new file address.

Tests: `tests/ground_logos.test.js`.

## 0.66.1 · 2026-10-17 · `sponsor-studio` · Sponsors on the ground, boards and ball, with fireworks on a win

- Game view reads one sponsor feed for the game (`/api/ground/scene?game=`): ground logos, LED banners and the ball skin from the new sponsor studio. The flat logo overlay that sat on a second 400 × 220 grid is gone; logos are drawn once, in 3D, at the metres set in the studio.
- When a bet from a server linked to a logo lands, fireworks burst over that logo and a +units hologram rises from it. Hits are checked every 10 seconds and whenever a leg on the page wins. Several at once play 1.5 seconds apart. Hits from before the page opened don't replay. With reduced motion the label shows in place, no sparks.
- Sponsor banners replace the house slides on the boundary ring and stand ribbons, each for its own seconds. With no live banners the house slides play.
- The match ball carries the sponsor's ball skin when one is set for the game.
- Without WebGL, logos sit on the still photo by projecting their metres through the same broadcast camera, and a hit shows as a rising label.

Tests: `tests/ground_logos.test.js`.

## 0.65.2 · 2026-10-17 · `admin-tools` · Dashboard loads more reliably

- Dashboard loads more reliably.

Tests: `tests/split.test.js`, `tests/public_build.test.js`.

## 0.65.1 · 2026-10-17 · `post-settings` · Post settings on a connector

- Connector setup has a Post settings section: toggles for the lines on a posted tip, a bookmaker choice, and a live preview of the post.
- That section loads from an owner-only script. The public site build leaves it out.
- Grading confirms the result updates in the tips channel.

Tests: `tests/post_settings.test.js`.

## 0.64.3 · 2026-10-16 · `ground-logos` · A ground logo lights up on a winning bet

- A sponsor logo placed on the ground keeps its position, size, and rotation on Game view, including the still photo when the 3D ground cannot start.
- It lights up when one of the servers assigned to that logo has a winning bet on the game. The logo stays the size and place it was given on the field, with a small pulse around it.

Tests: `tests/ground_logos.test.js`.

## 0.64.2 · 2026-10-16 · `slip-note` · Slip notes stay off the public site

- A hand-filled or skipped slip leg is sent on only after /api/me says this session may use owner tools.
- The public site build removes that request, so the published pages never post it.

Tests: `tests/slip_stake.test.js`, `tests/public_build.test.js`.

## 0.64.1 · 2026-10-16 · `units-game-slip` · Units, game view, dollar stakes

- A follower community opens with all-time units, green with a plus or red with a minus, and a line of cumulative units for the period in Showing. The sample live demo button is gone from that page.
- Game view is a button on Home, on a community, on a tip card and on Upcoming. The ground is centred on a phone with no sideways scroll. Bets on a game that has not started yet stay on the list. Whenever a game is live, players run on the field.
- Screenshot import takes a stake in dollars or units. Dollars convert with the server unit size when one is set. A leg that did not match a game, player, market or line is highlighted until it is filled in or skipped.
- A follower community leads with the all-time units figure, with a filled line and a zero baseline. Discover and My Tips sit at the end of that page. A tip card opens Game view from one line. A game card shows the leg, the live count, and the bounce time before the game.

Tests: `tests/follower_units.test.js`, `tests/follower_live.test.js`, `tests/slip_stake.test.js`.

## 0.63.2 · 2026-10-16 · `push-secret` · Push secret on each connector

- Connector settings include a Push secret row for each connector. It shows the connector ID, with copy, and whether a secret is set. Generating or rotating shows the connector ID and the new secret once, each with copy. Rotating asks first, because the previous secret stops working.
- That row, and the rest of the connectors settings shell, load from owner-only scripts. The public site build leaves those scripts out.

Tests: `tests/push_secret.test.js`.

## 0.63.1 · 2026-10-15 · `game-view` · Pinned ground, owner demo, real game view

- The ground, scoreboard, Back and LIVE badge stay fixed while the bet list scrolls underneath, including on an iPhone home-screen app. The list clears the bottom tabs.
- Live demo (the sample game at #/demo/game) is only on screen for the platform owner, the same check as the other owner controls. Anyone else who opens that link lands on their server page.
- Game view, in the same spot, opens that ground for everyone with their own upcoming and live slips. Bets stay grouped by tipster. Several games show the next one plus a switcher. None yet keeps the ground and a short empty note. Before the bounce, an unsettled leg says Upcoming, in the same purple, with no bar and no Now line.

Tests: `tests/follower_live.test.js`, `tests/e2e/follower-live.spec.mjs`.

## 0.62.1 · 2026-10-15 · `live-game` · Follower live game matches the ground drawing

- The live game page is the night MCG with its sponsor boards, then bet cards under each tipster (name and avatar) in two columns, one column under 340px. Pending is purple, a win is green, a loss is red, each with a bar toward the line.
- `#/demo/game` walks a sample game from the opening bounce through mixed results to the final score. Play, pause and reset sit on the ground. Owners and followers both open it from Live demo, and it stays in the app.
- When a server has a game in progress, a full-width LIVE NOW bar at the top of that server opens the follower page for that game. One row per live game. Full time stays off the bar.
- If WebGL cannot start (the failure on iPhone Safari), the same ground is shown as a still image.
- AFLW uses the same page. TipBot already loads AFLW fixtures and live player stats; a small TipBot change keeps tips tagged AFLW on the live list.

Tests: `tests/follower_live.test.js`, `tests/e2e/follower-live.spec.mjs`.

## 0.61.1 · 2026-10-15 · `follower-live` · Live game for the bets you follow

- Opening a game from Upcoming, Live tips, or your followed bets shows only the legs you hold on that game.
- The top of the page is the existing 3D ground with its sponsor boards.
- Bet cards sit in two columns (one on a very narrow phone), under the tipster's name and picture. Pending is purple, a win is green, a loss is red, with a bar toward the line.
- A leg that has just won plays the existing win animation. Back stays in the app.

Tests: `tests/follower_live.test.js`.

## 0.60.4 · 2026-10-15 · `slip-espn` · Screenshot import links basketball and NFL

- Import from screenshot loads fixtures for the sport on the slip. NBA, NBL, WNBA and NFL games match the scoreboard (slip date, and the day either side) instead of falling through to a custom game. A matched game sends `league`, `espn_event_id` and the kickoff time.
- Player props for those leagues (points, rebounds, assists, threes, PRA, steals, blocks, NFL yards and touchdowns, anytime TD), plus head to head, line and total, are real legs. A recognised prop with no line or side stays custom on that game, so the tip is not rejected. Anything else is custom only when nothing matches.
- "Today", "Tomorrow" and "Tonight" are the date line, not an extra leg, and that start time is sent with the tip.

Tests: `tests/slip_ocr.test.js`.

## 0.60.3 · 2026-10-15 · `charts` · Record charts use uPlot and ECharts

- Units-over-time, sparklines and the home profit line are drawn with self-hosted uPlot. Monthly P&L and the bookie/sport donuts use a modular Apache ECharts build (pie, bar, grid, tooltip, canvas only). No chart CDN.
- Profit is green and a loss is red. Axes show units (or $ when the series is money). Tooltips follow a finger as well as a mouse. Empty series stay on the empty line. Charts below the fold wait until they are near the screen.
- Chart code on first paint was `svg-charts.js` at 9.4 KB (3.2 KB gzip). It is now `tb-charts.js` at 24.9 KB (7.5 KB gzip). A line chart then loads uPlot, 51.1 KB (22.0 KB gzip). A bar or donut loads the ECharts build, 491.6 KB (165.0 KB gzip). Those libraries load only when a chart of that kind is about to be shown.

Tests: `tests/charts.test.js`, `tests/server_view.test.js`.

## 0.60.2 · 2026-10-15 · `schedule-note` · Schedule warning shown once

- Build → Schedule tip shows an error in the line under the button. The progress label no longer repeats that sentence.
- TipBot 0.62.9's missed player id (`Couldn't match a player id for … — saved the name to grade later`) is a yellow note after the tip is saved, not a red error, and it is shown once.

Tests: `tests/schedule_note.test.js`.

## 0.60.1 · 2026-10-14 · `menus` · Menu visibility

- Marketplace and Build can be switched off for everyone; when off, their menu entries, nav button and routes hide. Flags come from `GET /api/config` or `GET /api/me` (`global_flags`); a missing value stays on.
- Owner-only panels load on demand from the bot, so nothing about them ships in the public site.

Tests: `tests/global_flags.test.js`.

## 0.59.1 · 2026-10-14 · `settings-tab` · Server settings tab

- More detail in the extra server settings tab. Its panel still loads on demand from the bot, so nothing about it ships in the public site.

## 0.58.2 · 2026-10-14 · `discover-sports` · Sport filters on Discover

- Discover tipsters: chips for All and each sport the listed tipsters tip, more than one at a time, laid out for a phone. Each card shows that tipster's top sports.
- Chips and tags read the per-tipster `sports` array from `GET /api/discover` (TipBot 0.61.2).

Tests: `tests/discover_sports.test.js`, `tests/e2e/discover-sports.spec.mjs` (390×844).

## 0.58.1 · 2026-10-14 · `settings-tab` · Server settings tab

- Server settings can show an extra tab for accounts with access to it. Others never see it, and the page makes no extra calls for them.
- Its panel loads on demand from the bot, so nothing about it ships in the public site.

## 0.57.9 · 2026-10-14 · `follow-emoji` · Pick a server emoji for follows

- Settings → General: the follow emoji has a Choose picker showing this server's emojis (static and animated) plus standard emojis. Server emojis save as `<:name:id>` / `<a:name:id>`; the field fits long names. Older saved values still show and save. A note shows when the saved server emoji no longer exists.

Tests: `tests/emoji_picker.test.js`.

## 0.57.8 · 2026-10-14 · `features-recaps` · Faster feature list, recaps beside Daily

- The per-server feature list paints straight away from memory, with a placeholder while the first response is still on its way, instead of waiting out a round trip every time it is opened.
- Daily, weekly and monthly recap switches sit together in that list, with skip-empty and a preview for each period. They save through the existing recap endpoints and keep the Sydney 9:00am schedule (Monday, and the 1st). Nothing posts until a switch is turned on.
- The separate recap block on Settings → General is gone.

Tests: `tests/features_recap.test.js`, `tests/e2e/features-recap.spec.mjs` (390×844).

## 0.57.7 · 2026-10-14 · `auto-recaps` · Auto recaps settings

- Settings → General gains Auto recaps: independent daily / weekly / monthly toggles, Sydney post time, target channel, skip-empty option, and an admin-only “Send preview now” button. Nothing posts until a server turns a period on.

Tests: TipBot `tests/test_auto_recaps.py` (embed, empty, toggles, timezone, idempotency, preview auth).

## 0.57.6 · 2026-10-14 · `slip-ocr` · Import a bet slip from a screenshot

- Build gains "Import from screenshot": the image is read in the browser (tesseract.js, nothing uploaded for OCR) and turned into a tip draft: bet type, total odds, event, time, sport and each leg as player/team, stat, line, over/under and odds. Same-game and cross-game multis, singles and racing are supported; `v` and `@` events, dark-mode screenshots and truncated labels are handled.
- Low-confidence or missing fields are highlighted on the review screen for editing; stake is always asked for.
- Fixture harness: `npm run test:slips` runs the browser OCR pipeline headless over 16 slip images (7 real, 9 synthetic) and reports per-field pass rates.

Tests: `tests/slip_ocr.test.js`, `tests/slip-harness/run.mjs`, `tests/e2e/slip-import.spec.mjs` (390×844).

## 0.57.5 · 2026-10-13 · `build-mobile` · Build: compact multi tray, Anytime TD filter

- The multi tray is a compact "Review multi (N)" bar; tap to expand the legs, combined odds and same-game warning. The builder pads its bottom while the tray is open so every card's controls scroll clear.
- NFL props gain an Anytime TD tab with an All/QB/RB/WR/TE position filter (default All, HB/FB count as RB); QBs are listed first.

Tests: `tests/anytime_td_filter.test.js`, `tests/e2e/build-tray.spec.mjs` (390×844).

## 0.57.4 · 2026-10-13 · `stats-window` · Stats loads only the selected window

- Stats requests settled rows with `settled_since` for the chosen window (7d, 30d, season) and refetches when the window changes.

Tests: `tests/stats_window.test.js`.

## 0.57.3 · 2026-10-13 · `lazy-js` · Lighter first paint

- Stats and Horses scripts (`assets/stats.js`, `assets/horse-results.js`) are no longer blocking tags; they load on first use or when the browser is idle. Opening `#/stats` or `#/stats/horses` directly waits for them.

Tests: `tests/lazy_scripts.test.js`.

## 0.57.2 · 2026-10-13 · `theme-manual` · Theme is a manual choice only

- Removed the automatic theme options (time of day, follow device) from Settings, the stored preferences and the page pre-paint; no theme listeners or timers remain.
- A saved automatic preference migrates once to the theme it was showing (or the default if unknown) and is saved, locally and to the account. Shared logic: `TBTime.manualTheme` in `assets/tbtime.js`.

Tests: `tests/manual_theme.test.js`.

## 0.57.1 · 2026-10-13 · `stats-rows` · Stats keep their full settled history

- Stats asks for its settled rows explicitly (`settled_limit=2000`), so it is unaffected by TipBot 0.60.4 lowering the settled summary default to 200.

## 0.57.0 · 2026-10-13 · `terms` · Terms & Conditions acceptance

- Legal pages: `/terms/`, `/privacy/`, `/refund/`, `/renewal/`, `/cookies/`, `/accessibility/`, `/age/`, `/content-licence/` load their text from TipBot (`GET /api/legal/<slug>`, `assets/legal-page.js` + safe markdown renderer `assets/legal-md.js`), linked from a small footer.
- 18+ confirmation checkbox on the acceptance prompt; Accept stays disabled until ticked and the POST sends `age_confirmed: true`.
- Cookie consent banner (`assets/cookie-consent.js`), built but off (`COOKIE_BANNER_ENABLED=false`): no cookies are used yet.
- Accessibility: alt text on all images, icons marked decorative or labelled, aria-labels on icon-only buttons.
- Signed-in users accept the current Terms & Conditions before using the dashboard, and again when the terms version changes. Text and version come from TipBot (`GET /api/terms`); acceptance via `/api/terms/status` and `POST /api/terms/accept`. Plain styling in `assets/terms-gate.css`. Small "Terms vX" line at the bottom.

Tests: `tests/e2e/terms-gate.spec.mjs`.

## 0.56.7 · 2026-10-13 · `server-stats-ui` · Chart hovers, click-to-filter, Lockdown preset

- **Units over time:** crosshair and tooltip with cumulative units and date on hover or touch-drag along the line.
- **Monthly P&amp;L:** tooltip shows month, units, bet count and win rate; clicking a bar filters the server view to that month (clear chip).
- **Bets by bookie / Bets by sport:** sport donut beside bookie; legend rows and donut slices filter stats and recent tips (clear chip).
- **Form strip:** when the API sends `form.entries`, hovering (or tap on mobile) a square shows selection, market, odds, stake, result and date.
- **Command access:** **Lockdown** preset (admin-only every command) merged when the API has not shipped it yet; short description under each command from the API or a local fallback map. Preset cards show their blurb inline.

Tests: `tests/server_view.test.js`, `tests/form_badges.test.js`.

## 0.56.6 · 2026-10-13 · `copy` · Wording tidy-up

- Plainer wording in a few messages and settings notes.

## 0.56.5 · 2026-10-12 · `desktop-nav` · Desktop sidebar matches phone tabs

- **Apex desktop rail** uses the same `hasServerContext()` split as the phone tab bar: Home · Build · Upcoming when you're in a server; Home · Servers · Upcoming · Settings on the overview with no server open. Removed Live from the rail.

## 0.56.4 · 2026-10-11 · `ops-presence` · Who's online via TipBot owner path

- **Who's online** panel loads only through TipBot `/api/ops/ext.js` (platform owner). Removed the public `TD.load("owner-presence")` path so `assets/owner-presence.js` stays out of the public build and returns 404 on tipdashhq.com.

## 0.56.3 · 2026-10-11 · `ops-presence` · Under-the-hood connection improvements

- **Presence:** Clients gracefully ping `/api/presence` every 60s while the tipdash tab is visible to improve connection stability and tracking. Returns 404 cleanly on unsupported backends.

## 0.56.2 · 2026-10-11 · `next-label` · Home hero: "Next game" (not "Next start")

- **Home hero fact** renamed from **Next start** to **Next game**. It counts the soonest upcoming sport fixture (AFL/ESPN via `/api/upcoming` and cached upcoming context) and never included racing, so it could disagree with the Racing tile's next-to-go (e.g. a horse race minutes away vs a game in 2h). The label now names exactly what it counts; the Racing tile stays the source for next-to-go races.

## 0.56.1 · 2026-10-10 · `horses` · Horse results under Stats

- **Horses:** Stats links to `#/stats/horses`. Placings for today and yesterday come from `GET /api/racing/results` (meetings, races, and every runner). Newest meetings first, with major tracks ahead of the others on the same day. Meetings collapse. The finishing order marks 1st, 2nd and 3rd, reuses the racing silk and number, and greys out scratched runners. Filter by track or day, and search by horse name.
- If that endpoint is missing (HTTP 404), the page says "Results coming soon".
- While the page is open it refreshes every few minutes with `?since`.
- Reduced motion stays still. Tap targets stay at least 44px.

Tests: `tests/horse_results.test.js`.

## 0.55.3 · 2026-10-10 · `ci` · CI, Stats summary, jumper contrast

- **Stats:** Home Stats loads settled tips from `GET /api/server/settled-summary` per server, falling back to `/api/server` when the summary endpoint is missing or empty.
- **Guernseys:** Jumper numbers on white-striped clubs (Carlton, Collingwood, Geelong, North, St Kilda, Bulldogs) sit on a primary-colour plate for contrast.
- **CI:** Pull-request workflow runs `node --test`, a public-build leak guard, API-base assertion, and an optional private scan whose term list lives in CI secrets (`TIPDASH_SCAN_TERMS`, `TIPDASH_SCAN_ID_1`; skipped with a notice when absent).
- **E2E:** Playwright 390px smoke tests (Home, Build, Upcoming, Stats, Racing) against a mocked API — scroll width and console errors.
- **Logout:** Settings → Log out calls `POST /api/logout` before clearing the token.
- **Rate limits:** HTTP 429 responses show a friendly toast and honour `Retry-After` before retrying.
- **Reachability:** Follower-only users keep phone tabs on the follower view and get Stats / Racing shortcuts when they follow a single community.

## 0.55.2 · 2026-10-10 · `afl-marks` · AFL/AFLW guernsey marks

- **AFL / AFLW builder:** Stylised guernsey SVGs (club colours + generic stripe/sash patterns, no logos) on player rows and on AFL legs in the tray, review, and batch slip — jumper number when known. Subtle entrance animation aligned with racing tray chips; honours `prefers-reduced-motion`. Tests: `tests/afl_guernseys.test.js`.

## 0.55.1 · 2026-10-10 · `racing-builder` · Racing legs, multis, places

- **Racing builder:** Real `racing` legs (win, place, top-N) in the tray and on post — no Custom fallback. Multis across meetings mix with sports; combined opening odds in the tray. Extra-places pref in Settings; track maps for major AU tracks; parallax horse hero; animated silk chips in the slip tray.

## 0.54.5 · 2026-10-10 · `gestures` · Phone swipe-back

- **Phone swipe-back:** Swipe from the left screen edge on phones to go back (same path as **← Back** / history). Panel follows your finger with a light edge shadow; reduced motion skips the travel. Ignored on horizontal chip rows, form fields, and while the settings drawer is open.
- Tests: `tests/swipe_back.test.js`.

## 0.54.4 · 2026-10-10 · `lists` · Only listed guilds on Home

- Defence in depth for TipBot 0.58.6: `listedOnly()` filters `/api/servers` `servers` and `follower_servers` (both the lite and full loads), dropping any entry without a `guild_id` or flagged `hidden` / `listed:false`, before Home, Stats, the Racing tile or the pickers see them.
- **Build:** Removed the Sport / Game / Market / Confirm step bar in Apex (step logic unchanged). Build opens straight into Sports; Racing is on the Home tile and a **Racing** chip in the sports picker.
- **Phone tabs:** Home | Build | Upcoming stay hidden until a server is selected; Build and Upcoming tab taps are ignored without server context.

Tests: `tests/listed_guilds.test.js`.

## 0.54.3 · 2026-10-10 · `quality` · Tests and perf pass, no visual change

- **Tests:** mocked flows for Upcoming `navRoute` / failed server load, leaving Build mid-flow (tray legs preserved), racing 503 unavailable copy, and theme persistence across all five Apex variants plus legacy navy/day/ochre (`tests/flows_mock.test.js`).
- **Perf (headless Chrome, 390×844, mocked API, `scripts/perf-headless.mjs`):** coalesced Apex `resize` repaints through `requestAnimationFrame`, cached phone/desktop nav shells for `paintNav`, tightened builder step marking, lazy-loaded follower avatars and bookie SVG marks, and fewer repeated Settings `querySelector` calls in `TB.theme.sync`. Measured **~320 → ~32** `getBoundingClientRect` calls over a burst of 200 `resize` events; first paint **~89 ms → ~83 ms**.
## 0.54.2 · 2026-10-10 · `home` · Home for everyone, Stats dedupe

- **Home for everyone**: Single-server tipsters and follower-only users land on Home (not straight into server or follower detail), so the Racing next-to-go tile and Stats entry are always reachable.
- **Home Racing tile**: Shown for every signed-in user with a community (managed server or follow); uses the first managed server for Build when present.
- **Stats dedupe**: When you both run and follow the same server, settled tips are counted once by `tip_id`.
- **Tests**: `tests/home.test.js` covers no auto-jump, the one-tap server card, Stats and Racing tiles for single-server users; Stats dedupe fixture.

## 0.54.1 · 2026-10-09 · `racing` · Gallops and harness, opening prices

- **Chooser**: Build opens on Sports vs Racing, with a next-to-go strip. Countdown chips are computed client-side; racing APIs are not polled. The countdown stops itself once no badge is on screen.
- **Home Racing tile** (Cinna's design): a small next-to-go strip (start times, one read, no polling) for anyone who manages a server; tapping it opens Racing in Build. Deep links `#/s/<gid>/build/racing` and `/build/sports` route.
- **Gallops & harness only**: Categories T and H. Greyhounds (G) are excluded — TipBot returns 400 and the UI says so.
- **Opening prices**: Race-card odds are labelled Opening and read from TipBot's `runner.fixed` (the opening price it captures once). Tips lock to the opening win. No flucs sparkline and no live-odds refresh.
- **Hero**: Galloping horse on thoroughbred (T) race cards only. Harness has no hero. Reduced motion skips the open animation.
- **Results**: Placings and win/place dividends show after the race is final, from TipBot's `results` / `dividends` lists.
- **Unavailable state**: while the feed is off (`/api/racing/*` 503) the strip, meetings and race cards say "Racing data is currently unavailable. Please try again later." and Home says "Racing is unavailable right now."
- Review fixes against TipBot 0.58.1: meetings now send `category=T|H&date=<Sydney today>` (All = both, merged; it 400'd before), race cards read `{event}` (not `{race}`), jockey/driver read `jockey_or_driver`, next-to-go no longer prints a bare "m" with no distance, and opening Sports keeps legs already in the tray (the 0.53.x preserve rule).

Tests: `tests/racing.test.js`, plus the `tests/split.test.js` smoke now uses TipBot's real payload shapes (incl. a final race with results and dividends).

## 0.53.4 · 2026-10-09 · Home Stats screen

- **Stats screen.** A new Home Stats view (`#/stats`) with 7d / 30d / season units and ROI, a handwritten cumulative-units line, win rate by sport, best and worst markets, current and longest streaks, average odds, a monthly bar chart, and a per-server breakdown. Figures are computed in the browser from the `/api/server` and `/api/follower` payloads the dashboard already loads — no new endpoints.
- Reach it from the Stats tile on Home (and the header button when your one server page is Home). No top-bar link and no tab: the phone tab bar stays Home | Build | Upcoming. `stats` is in `panel()`'s fixed list.
- Empty, loading/skeleton and error states; charts stay still when reduced motion is on; phone-first layout that goes two-up on desktop.
- `/api/server` sends at most the latest 25 settled tips per server, so a full list shows a small "based on the latest settled tips" note.
- Fix: a month whose running total passed through 0 (e.g. a void first) drew a duplicate monthly bar.

Tests: `tests/stats.test.js`, including a hand-computed fixture (admin + follower payloads, 7d / 30d / season). Checked against the 6 Oct settled-tips export: season units, staked and ROI match the bot's own server_stats formula.

## 0.53.3 · 2026-10-09 · Phone-first UI audit

Phone-first audit. The 15 shipped fixes:

- **Upcoming was a hidden screen.** `panel()` never listed `upcoming`, so Home | Build | Upcoming could not show Upcoming. The tab now unhides `#upcoming`.
- **Upcoming bounced to the server page.** Opening Upcoming with no prior load called `loadDetail` and left the new screen. It now stays on Upcoming, paints a skeleton, and loads queued tips (with retry on error).
- **Deep link `#/s/<gid>/upcoming` was ignored** and reloads landed on the server page. Routed.
- **Upcoming with no servers was a dead tab.** Empty state plus `TBOpenUpcoming` for the phone bar.
- **Server page threw on missing tips/stats.** `renderDetail` now treats missing `tips`/`stats`/`settings` as empty and shows an error if there is no guild id.
- **Tip cards printed `undefinedu @ undefined`** and crashed on a null tip. Units/odds omit when missing; null rows are skipped.
- **Home cards were mouse-only.** Server and follower cards are `role="button"` with Enter/Space.
- **Empty home was a faint one-liner.** Illustrated “No communities yet” status region.
- **Tap targets under 44px:** gear (32/38), back, primary buttons, tabs, theme swatches, accent dots, topnav, menu rows, batch clear, Add on the builder.
- **Contrast:** `.empty` uses `--muted`; Light / Black / Mono `--faint` lifted to the muted ink so captions pass on those shells.
- **Stats period `<select>` had no label.** `for`/`aria-label` on `#monthsel`.
- **Stale cache-busting** on favicons, the web manifest, `players.json`, and `bookies.json`.
- **Focus:** `select`, `textarea`, and `[role="button"]` get the same visible ring; toggles have `aria-label` / `aria-pressed`.
- **Long names overflowed home cards** at 360–430px. Names wrap; name columns `min-width: 0`.
- **Apex header actions and glow could widen the page.** Actions wrap; Upcoming/detail/builder clip sideways; the tab indicator reads layout once via `getBoundingClientRect`.

Tests: `tests/upcoming_screen.test.js`, `tests/edge_data.test.js`, `tests/phone_a11y.test.js`, plus a missing-payload case in `tests/server_view.test.js`.

## 0.53.2 · 2026-10-09 · Phone tab bar: Home | Build | Upcoming

- The phone tab bar follows the TABS order, and Build sits in the centre column of a three-column grid, so it is centred and no longer clipped at the edge.

## 0.53.1 · 2026-10-09 · `tipdash` · Cleaner navigation and new theme names

- **WON/LOST stamp overlap.** The tilted WON/LOST stamp covers the +/- units figure (e.g. +0.8085u, -0.23u). Keep the stamp, since the owner likes it, but move or shrink it so the units are always fully readable at 360–430px and on desktop. For example, put the stamp behind the units at low opacity, or beside the Win/Loss pill, never on top of the number.
- **Themes.**
   - Move the old themes (Navy, Day, Ochre) into a collapsed 'Legacy themes' section at the bottom of the Appearance settings. They still work, but they're tucked away.
   - The Apex family becomes the main themes with plain names: Apex → 'Midnight', Apex Light → 'Light', Apex OLED → 'Black', Apex Mono → 'Mono'.
   - Add a new Apex variant, 'Ochre', a warm amber/ochre take built on the Apex shell (data-theme="apex" with data-apex-variant="ochre", following the existing variant pattern).
   - Keep the stored theme ids backward compatible (apex, apex-light, apex-oled, apex-mono, plus the new apex-ochre). Only the labels change.
   - The user-facing UI must not use the word 'Apex' anymore.
- **Bottom tab bar.** It becomes exactly three items: Home | Build | Upcoming, with Build as the centred raised primary button.
   - Remove Live from the bar and hide the Live view entirely for now, but keep the code.
   - Remove Settings from the tab bar. Settings is reached only from the gear in the top right, and that gear shows only on the Home screen.
- **Upcoming as its own screen.** Upcoming opens as a full screen with its own header and back navigation, not as a tab panel swapped in place.
- **Bug: pressing Upcoming halfway through building a tip glitches.** Fix the navigation so leaving the Build flow mid-way is clean: no overlapping panels or broken state. The draft tip should be preserved if that's easy, otherwise discarded cleanly. Add a test.

## 0.52.5 · 2026-10-09 · P0: dashboard API base restored

- 0.52.3 set `const API=""` in index.html, so every dashboard call went to tipdashhq.com and failed ("Couldn't load that server."). Restored `https://afl-tipster-bot.onrender.com` and added a test.

## 0.52.4 · 2026-10-09 · Apex variants get the Apex shell

- Added /logo-lab/ preview page with 4 animated logo concepts.

- apex-light, apex-oled and apex-mono now render as `data-theme="apex"` plus `data-apex-variant` (light, oled, mono), so the tab bar, glow and animations apply. Saved names and TipBot theme prefs are unchanged.
- The Apex tab indicator slide stops under reduced motion.

# Changelog: toxieon/tipbot-dashboard (tipdash)

## 0.52.3 · 2026-10-09 · `apex-delight` · Apex theme delight layer

Added a delight layer to the Apex theme, enhancing the premium feel without compromising performance or accessibility.

- **Win moment**: Settled wins now trigger a subtle celebratory burst (confetti) and a green pulse on the profit number.
- **Streak flame**: A small animated flame chip appears on the home screen and server tiles for 3+ consecutive wins.
- **Skeleton loaders**: Replaced spinners and blank states on home, server tiles, and Upcoming with shimmering skeletons matching the final layout to remove layout shift.
- **Micro-interactions**: Added press-scale on buttons and tiles, spring easing on the bottom-tab indicator, a pull-to-refresh style shimmer on Upcoming, and smooth count-up on stat tiles.
- **Empty states**: Added friendly illustrated empty states (inline SVGs) for no upcoming tips, no results yet, and no servers.
- **Accessibility**: All animations respect `prefers-reduced-motion` and use only transform/opacity for performance. Tests added for streak calculation and reduced-motion handling.

## 0.52.2 · 2026-10-09 · Apex glow fits phone screens

- Keep the Apex hero glow inside the screen on phones (scrollWidth was 455 at 390px)

## 0.52.1 · 2026-10-09 · `theme-variants` · Theme variants and accent picker

- Add Apex Light, Apex OLED, and Apex Mono theme variants
- Add Accent colour picker (Blue, Green, Orange, Crimson, Violet, Gold)
- Add Follow System theme mode
- Support short View Transitions on theme and accent changes
- Fix horizontal scroll overflow on narrow screens caused by the Apex hero background glow

## 0.51.3 · 2026-10-09 · `ext-fix` · Program-owner panel loads from the bot, not a public file

`assets/ext.js` 404'd on the live site: `scripts/build-public.mjs` has always excluded it, so `window.TBOwner` (and the custom games controls) never loaded for the program owner. The file is now deleted from this repo — it's public on GitHub — and the companion endpoint `GET {API_BASE}/api/ops/ext.js` (TipBot, program-owner-only, 404 to everyone else, `Authorization: Bearer` session auth same as `/api/ops/ui.js`) replaces it.

- `ensureExt()` still gates on `/api/me` returning `ops===true` first. On a go-ahead it fetches that endpoint and runs the response from a blob URL (no inline eval). A 404 or any network failure fails silently — no console output, no visible error.
- TipBot's matching endpoint is live.
- Tests: `tests/public_build.test.js` now asserts `assets/ext.js` is gone and no public file names it.

## 0.51.2 · 2026-10-09 · `settings-drawer` · Settings panel on phones

The settings menu was opening off the left edge of a phone when the header wrapped, so Appearance could not be reached. The server tier mark was a stretched box outside Apex.

- On a phone the drawer is fixed to the viewport, at most the screen width, and it scrolls. The gear stays on the right. This applies in navy, day, ochre, and Apex.
- The tier mark is a small pill in every theme.
- Tests: `tests/settings_drawer.test.js`.

## 0.51.1 · 2026-10-08 · `apex` · Apex app shell

Apex is the default for a new visitor (`APEX_DEFAULT`, on). Navy, day and ochre stay selectable. The same pages, data and actions remain.

- Desktop gets a fixed section rail (Home, Servers, Upcoming, Live, Build, Settings) with a moving indicator. A phone gets a bottom tab bar and a raised Build button. Page changes use the View Transitions API when it exists.
- Home opens with total profit, a drawn units line, and queued / live / next. Server cards carry a mini chart and rise as they enter view.
- A server page leads with the name, units and ROI. The timeframe is a segmented control. Stat tiles sit in a bento grid. Tipster rows keep initials and reorder in place.
- Upcoming and live games group under sticky day headers, with team initial lockups, the countdown ring, and Win / Loss / Push as one segmented control.
- Build a tip shows Sport, Game, Market, Confirm. Sport chips are the first step. Every sport chip, filter, and game label uses one shared mark (`assets/sport-marks.js`).
- Buttons press in, tiles lift on a fine pointer, skeletons shimmer, toasts slide, and figures tick when the value changes. Motion stays on transform and opacity, and reduced motion jumps to the end state.
- Tests: `tests/apex_theme.test.js`.

## 0.50.1 · 2026-10-08 · `apex` · Apex theme

Navy, day and ochre are unchanged. Apex is an extra appearance, dark by default. With Auto on, Apex is light from 7 am to 7 pm Sydney time and dark after that, until midnight hands the choice back the way the other themes already do.

- Tokens live on `html[data-theme="apex"]` everywhere the other themes do, including a light set for the day-time variant. The swatch is in Settings → Appearance.
- Motion is in `assets/theme-apex.js` and `assets/theme-apex.css`, loaded only while Apex is on. Geist and Instrument Sans are self-hosted (SIL OFL).
- Settled win and loss cards stamp once per tip per session. Last-10 form tiles flip in, a three-win run shows a flame, the units line draws on first view, upcoming tips get a countdown ring, and ranked rows slide when their order changes.
- If the account server does not store Apex yet, the dashboard keeps the local choice instead of clearing it.
- The glow sits behind the title and does not push the page down. On a phone the header is one row. Form tiles are squares with the streak chip, and the home tier mark is a small pill.
- Tests: `tests/apex_theme.test.js`.

## 0.49.2 · 2026-10-08 · `custom-games` · Owner controls for custom games

Needs TipBot 0.55.1. The program-owner panel lives in `assets/ext.js` and loads only after `/api/me` says `ops: true`. The public copy does not include that file, and it does not name it.

- **Allow custom games** reads and sets `enabled` on `GET` and `POST /api/ops/custom-games`. The value sent is a JSON boolean.
- **Servers.** Each listed server shows its name when TipBot knows it, plus Remove. Add a server by its id with `POST /api/ops/custom-games/whitelist`.
- The controls are not requested or drawn for anyone else. A 404 leaves them off the page.
- One note: custom bet lines on fixture games still work when the switch is off.
- The tip builder shows `Custom games aren't available in this server.` when a submit is refused with that message, including a batch.
- Tests: `tests/public_build.test.js`.

## 0.49.1 · 2026-10-08 · `audit` · Phone load, layout, and session gates

- A deep link (settings, a server, results) is kept when the account has one server. The home shortcut no longer overwrites it.
- Dashboard reads are not reused from the browser cache. The wake ping is shared, so opening the page does not call it three times.
- Script addresses include the version, so an update replaces the previous files. The dashboard scripts sit after the page shell so the first paint is not blocked on them.
- On a narrow phone, the header backdrop, the batch bar, and the server cards stay inside the screen.
- Platform tools load only after the session confirms them, and they are left out of the public copy.
- Tests: `tests/public_build.test.js`.

## 0.48.1 · 2026-10-08 · `compare` · Compare a player prop across bookies

Compare is back in the tip builder. The section starts closed, like the others.

- Pick a player and a line, such as Errol Gulden 25+ disposals, then tap Compare.
- The panel ranks each bookie's price for that exact line and highlights the best one.
- Nearby lines, such as 20+ or 30+, sit underneath so you can see where the value is.
- A bookie with no price is left out. If nothing is saved for the prop, the panel says so.
- One line at the top of the panel explains what Compare does.
- Tests: `tests/compare_ui.test.js`.

## 0.47.1 · 2026-10-08 · `live-cards` · Live player cards

- **`/live`** shows games in progress for the signed-in server. Each game has the score and the clock. Each active tip leg is a player card: name, market and line (such as under 19.5 disposals), the live count against that line with a progress bar, on track / at risk / hit / miss, plus the tip's units and odds.
- The page only reads endpoints the dashboard already uses: `/api/servers`, `/api/live-tips`, `/api/server`, `/api/server/prop-counts`, `/api/fixtures` and `/api/live-stats`. A count those payloads don't include stays blank. The clock is the phase label or clock already on those payloads. Historical imports are left out.
- Refreshes every 45s while the tab is visible, and pauses while it is hidden. Phone layout, 44px controls, no sideways scroll. `?sample=1` paints the sample cards with no sign-in.
- Tests: `tests/live_cards.test.js`.
- The previous live board (all sports, game and flat views, heatmap) is kept at `/live/board/`, linked as Board from `/live`.

## 0.46.1 · 2026-10-08 · `public-build` · Public build + admin tools loader

- The pages that ship are an allowlisted copy in `dist/`. After sign-in, a session with admin access gets an Admin tools tab that loads its bundle from TipBot.
- Tests: `tests/public_build.test.js`.

## 0.45.3 · 2026-10-08 · `hotfix` · Pricing page kept, unlinked

- `/pricing/` restored but reachable by direct URL only: nothing links to it. No prices on `/welcome/` or tipster pages.
- `Home` link removed from the public page headers and the 404 page. Developer notes removed from public page copy.

## 0.45.2 · 2026-10-08 · `hotfix` · Pricing page removed

- `/pricing/` removed, along with every link to it (nav, buttons, 404 page) and the price band on `/welcome/`. Plan stub script and its test removed.

## 0.45.1 · 2026-10-06 · `public-site` · Public landing and verified tipster pages

The dashboard at `/` is the same app. These pages sit beside it: static HTML, no backend, no build.

- **`/welcome/`** — landing page. Hero, “Add TipBot to your server”, and short sections for verified tips, auto-grading, follower bankroll and P&L, form and streak, and leaderboards. Links to the dashboard (`/`). tipdash has no Discord bot invite yet, so `BOT_INVITE_URL` in `assets/site/site.js` is the placeholder until an OAuth URL exists.
- **`/t/<handle>`** — public verified tipster page (avatar, record, units chart, last-10 dots, streak, recent tips). GitHub Pages can’t rewrite, so `404.html` renders any `/t/<handle>` path and every other unknown path stays a normal 404. `/t/index.html?handle=` is the fallback that returns 200. Stats are computed from tip rows and skip historical imports. The page shows example data (labelled) until `GET /api/public/tipster/<handle>` exists.
- Settings menu gains a Public site link. `TD.version` is 0.45.1.
- Tests: `tests/tipster_stats.test.js`.

## 0.44.1 · 2026-10-06 · `server-view` · Server page matches the stat cards, charts and tip list

The server page (open a Discord server) now leads with the same kind of record Cinna mocked up: units, ROI, strike rate and the W–L record with pushes, form dots and the hot streak when the server sends form, a units-over-time line and a monthly P&L bar chart, then the recent tips in that tighter list. Charts are hand-drawn SVG and follow the day, night and ochre colours already in the app.

Bets by bookie is a donut, and it only appears when tips actually carry a bookie. Per-tipster units in this server are added up from the tips already on the page (no new API). Tips marked as a historical import are left out of those sums when the list is complete enough to recompute; otherwise the cards stay on the figures `/api/server` already sent. Month picker, calendar, Upcoming and Finished, Scheduled Tips, settings, owner tools and the Form list are unchanged.

- Tests: `tests/server_view.test.js`.

## 0.43.6 · 2026-10-06 · `form-badges` · Tipster form shows as dots and a streak

Needs TipBot 0.52.1. A server only sends form when its form-badges flag is on. When that object is there, Discover cards (including the featured tipster), the server page, each follower row, and the follower profile show up to 10 small dots — win green, loss red, push or void grey, newest on the left — plus a hot pill (`🔥 3W`) or a quiet streak (`W3` / `L2`). If form is missing, those spots stay as they were. The server page also loads a short Form list of tipsters (hot first) through the same database queue as the other server calls.

- Tests: `tests/form_badges.test.js`.

## 0.43.5 · 2026-10-06 · `master-confirm` · Master confirms sit on top, and one consensus save keeps every field

- **Master → Forwarding → Servers:** turning a server's Forward switch on opened "Turn forwarding on for this server?" behind the page, so the click looked like it did nothing. Confirms and sheets on the master page now open on top of the page, and the confirm button is focused. The same sheet is used for the other confirms there (master beta, set as master, lockdown, consensus).
- **Master → Consensus:** setting Minimum servers to 2, turning Consensus on and confirming saved the switch but put Minimum servers back to 3. That confirm posted only the switch, before the number box was read. One save now posts every current field (on, dry run, paused, minimum servers, and the rest) to `POST /api/consensus/settings`.
- Tests: `tests/master_sheet.test.js`, `tests/consensus_ui.test.js`.

## 0.43.4 · 2026-10-06 · `db-queue` · Server page stops crowding the bot, and Upcoming counts only upcoming tips

- **One database at a time.** Opening a server fired 6–8 requests together, and the 30 s scheduled-tips poll landed on the same second as the 90 s live-tips poll. TipBot answered 503 `db_busy`, and after three tries the page said "Couldn't reach the bot". Database calls now wait in a short queue (about 2 at a time). Fixtures, upcoming, master config and odds skip that queue. A 503 waits `retry_after` plus a random 0–1 s. The two polls are offset so they don't fire together, and they pause while the tab is hidden. "Couldn't reach the bot" shows only after the retries are used up.
- **Upcoming Bets count.** The header counted every pending tip ("1 queued") even after that tip had moved to Finished games, so the body said "No upcoming bets". The header now counts upcoming tips only ("0 upcoming"). Finished games has its own badge ("1 to settle"). If nothing is upcoming but a finished tip is waiting to be graded, the empty line says so. A start stored as a date only (such as NBA-2026-037, `2026-10-03`) is the end of that local day.
- Tests: `tests/db_queue.test.js`, `tests/upcoming_split.test.js`.

## 0.43.3 · 2026-10-06 · `ft-grade-load` · Full-time auto-grade switches stay unknown when the read fails

- **Settings → General:** a failed, 503 `db_busy`, or missing-flag read of the full-time switches is retried (honouring `retry_after`). If it still doesn't load, that switch stays disabled with "Couldn't load, retry" and is never shown as off, so a reload can't be saved as off by mistake. A toggle does nothing until that sport's real on or off state has loaded. AFL still comes from `/api/auto-push`; NFL and NBA/WNBA still come from `/api/feature-flags`. A late auto-push response can't paint the other two off.
- Tests: `tests/ft_autograde.test.js`.

## 0.43.2 · 2026-10-06 · `ft-autograde` · AFL, NFL and NBA/WNBA full-time auto-grade are separate switches

Needs TipBot 0.47.1. Nothing is turned on: each flag still defaults off.

- **Settings → General** (server admins): the full-time control is three switches, the same toggle as before. **Auto-grade AFL at full time** still saves `feat.auto_push_ft` through `/api/auto-push`. **Auto-grade NFL at full time** (`feat.auto_push_ft_nfl`) and **Auto-grade NBA/WNBA at full time** (`feat.auto_push_ft_nba`) each save only that flag through `/api/feature-flags`.
- **Admin Tools → Features** (platform owner): the list still follows TipBot's registry order. Those three rows use the same Auto-grade labels, with NFL and NBA/WNBA next to AFL. A note says NFL also needs `ESPN_AUTO_PUSH_FT` and NBA/WNBA also needs `ESPN_AUTO_PUSH_FT_NBA`; the toggle alone won't grade if that server env switch is off. If the API includes the env-gate state, the note shows on or off.
- Tests: `tests/ft_autograde.test.js`.

## 0.43.1 · 2026-10-06 · `apple-design` · Press feedback, sheets and undo, in-app Back, and the design system

One feature release on top of 0.42.3 (the simple TipBot tile stays the mark).

- **Bug fixes:** one `toast(msg, kind, {action})` (error / success / warn), Day-theme ink tokens, safe areas, hover only on fine pointers, promo chip pulses twice, day-sheet focus trap, toggle uses `transform`.
- **Press feel:** controls and cards react on pointer-down; the gear menu grows from the gear; trays enter and leave along one path; the switch has a physical overshoot; adding a leg bumps the tray count (and a short haptic tick on Android). Reduced motion drops movement and keeps fades.
- **Sheets and undo:** `assets/tb-motion.js` (`TBMotion` spring + `TBSheet`, drag to dismiss). Native `confirm()` is gone: trial mode and clearing a batch undo from a toast; destructive actions use a sheet; God-delete of a settled tip is a 1.2 s hold. Grade undo is on by default (4 s, ⚙ to turn off).
- **Back stays in the app:** views and sheets push history, so Back / swipe-back steps through TipDash and closes a sheet first. Deep links `#/s/<id>`, `#/settings`, and the other view hashes. One sticky header (Dashboard · Live) shared with `/live`. Owner settings is its own view. Sticky headers stick (`overflow-x: clip`). Restoring a builder draft no longer throws when the title sits in `.dhead`. The builder search box is no longer ~160 px tall on a phone.
- **Design system:** 8-step rem type scale, radius tokens (nested corners concentric), frosted trays / menu / toast with reduced-transparency and high-contrast fallbacks, theme changes cross-fade, switches expose `role="switch"`. Home screen: `display: standalone` on the existing manifest, using the 0.42.3 tile icons.
- **Review fixes:** `tb-motion.js` is cache-busted with `?v=` like the other modules. If that script fails to load, confirms fall back to the browser dialog (dashboard and Master) and the day sheet falls back to an alert. A grade waiting out the 4 s undo window is sent immediately on `pagehide` or when the tab is hidden (`fetch` keepalive, same bearer token); a second toast cannot drop or double-post that grade.
- Tests: `tests/toast_single.test.js`, `tests/day_theme_tokens.test.js`, `tests/apple_design.test.js`.

## 0.42.3 · 2026-10-06 · `logo-simple` · Cinna's simple TipBot tile is the default mark

- Favicon is the TB monogram (`assets/favicon.svg`, the 16/32 mark). The header slot is 30 px and the Live brand mark is 18 px, so they use that monogram. Login and the loading panel are 46 px, so they use the TipBot wordmark tile (`assets/logo.svg`).
- Apple touch icon is a 180 px raster of the solid tile. `assets/favicon.ico` (16/32/48/256) and the solid PWA icons (192 and 512) are linked from the dashboard, Live, Master and Compare. `manifest.webmanifest` carries the name and the tile colour `#0F1420`.
- Bookie marks stay as they are.

## 0.42.2 · 2026-10-02 · `busy-recovery` · Scheduled Tips no longer sticks on "warming"; AFL Upcoming Bets keeps its start times (works with TipBot 0.44.1 or older)

- **Scheduled Tips panel:** when TipBot answered 503 (`{"error":"warming"}` or `{"error":"db_busy"}`, which happens during a restart or a busy DB), the panel showed the raw word "warming" until the next 30 s poll, and every remount whose first load got a 503 showed it again. Brandon hit this on 2 Oct around 19:38–19:47, when TipBot logs show `/api/scheduled-tips` 503s and two health-check restarts. Now a 503 shows "TipBot is busy or starting up. Retrying…", keeps any list already loaded, and retries after `retry_after` (2–10 s, default 4 s), up to 6 times, before it waits for the normal poll.
- **Upcoming Bets "time TBC":** `fetchUpcomingCtx` switched `/api/upcoming` off for the whole session after a single network error. That only happens when TipBot restarts mid-request (19:42:01 on 2 Oct), and the fallback fetches failed during the restart too, so AFL tips such as GWS v Essendon (AFL-2026-036) showed "time TBC" until the page was reloaded. Now a network error falls back for that load only, and only a real 404 marks an older TipBot.
- **AFL tips carry their start:** the builder now sends `game_start`, the fixture's start (Squiggle `unixtime`) as ISO UTC, for AFL fixture games on the single, batch and queue payloads, so a tip's start no longer depends on `/api/upcoming` alone. TipBot already accepts `game_start` (ISO datetime). ESPN and custom games are unchanged.
- Tests: `tests/busy_recovery.test.js` (new).

## 0.42.1 · 2026-10-01 · `csv-template` · Paste tip sheet: owner-only "Download CSV template" (needs TipBot 0.43.1)

- Admin Tools → Paste tip sheet (owner-only panel) gains **Download CSV template**. It fetches TipBot's `GET /api/owner/tipsheet-template` (owner-only) and saves `tipsheet-template.csv`: notes lines (`#`, allowed values), the header with exactly the columns the importer reads, and one example row. Older TipBot: "This needs TipBot's latest deploy" (press the button again once it's live).
- The Paste sheet now also reads that CSV: a sheet whose first line starts `kind,` (no tab) is read as CSV (quoted cells allowed); `#` lines are notes. TSV / two-space sheets are read exactly as before. Same rule as TipBot's parser.
- Tests: `tests/tipsheet_template.test.js` (4; the template is the shared fixture `tests/fixtures/tipsheet_template.csv`, checked byte-for-byte against TipBot's generator in TipBot's tests). `tests/split.test.js`: new admin entry point `pasteSheetTemplate`.

## 0.41.2 · 2026-10-01 · `light-server-rosters` · Server page and builder load less (needs TipBot 0.42.3 for the full gain)

- **Server page:** `/api/server` no longer carries live/FT prop counts (TipBot 0.42.3). They load right after the page paints from `GET /api/server/prop-counts` and are merged into the tip legs (`current`, `emoji`, `status`, `line`, `side`), then the page repaints once. An older TipBot has no such endpoint, but its `/api/server` still includes the counts, so the miss is ignored.
- **Builder:** the games list asks for `/api/fixtures?rosters=0` (no players: a few KB instead of a few hundred). Picking a game fetches only that game's players from `/api/fixtures/roster?game=` (cached 2 min per game) and shows "Loading players…" meanwhile. Older TipBot: it ignores `?rosters=0` (players already present, nothing extra fetched) or 404s the roster endpoint, and the builder falls back to the full `/api/fixtures` payload. Also used for the 3-min games poll and the old-TipBot upcoming fallback.
- `assets/light-data.js` (browser `TBLight` + node export). Tests: `tests/light_data.test.js` (6). No visual changes.

## 0.41.1 · 2026-09-30 · `scheduled-tips` · Server page: Scheduled Tips (cancel, adjust odds, edit before posting)

- New **Scheduled Tips** section on the server page (open by default): the server's queued / scheduled tips that haven't posted yet, with when each posts ("⏰ Posts Wed 10:30 pm (in 9 min)"), legs, odds, stake, bookmaker, an image badge and "↗ forwarded" when the master already has the scheduled copy. Refreshes every 30 s.
- Actions (same sign-in as the builder): **Cancel tip** (confirm), **Adjust odds**, **Edit** (leg text, odds, stake, bookmaker). They go through TipBot `POST /api/scheduled-tip` (list: `GET /api/scheduled-tips`), which updates the queued tip and the forwarded master copy. A tip that already posted comes back with TipBot's clear "already posted" message and drops off the list.
- `assets/scheduled-tips.js` (browser `TBScheduled` + node export). Tests: `tests/scheduled_tips.test.js` (9). Needs TipBot 0.41.1; older TipBot shows "needs TipBot's latest deploy".

## 0.40.3 · 2026-09-30 · `stats-flicker` · Server stats stop flashing to 0; the builder loads its data in parallel (perf deep dive quick fixes)

- Home: the fast `lite=1` server list has no stats, so it now keeps the stats already shown (saved boot copy / current state) and saves those, instead of overwriting them with nothing. Cards with no stats yet show "…" instead of 0.
- The lite list only re-renders home when home is showing. It no longer pulls you off a server page back to home.
- Server page: a saved copy (memory or disk) paints with "Updating…" for Tips Queued (tile and summary) until fresh `/api/server` data arrives. Disk copies older than 10 min aren't painted at all. If the refresh fails, the last known count shows again.
- Builder: `players.json`, `bookies.json` and `/api/fixtures` load in parallel (`prefetchBuilderData`), and are warmed once a server page has loaded, so opening the builder reuses them.

## 0.40.2 · 2026-09-29 · `lazy-builder` · The tip builder and Paste sheet load on first open (Claude, Phase 2.2b)

No visual or behaviour changes. The first page load no longer downloads or parses the tip builder or Admin Tools' Paste tip sheet.
- **What moved:** 88 top-level declarations of the builder (AFL games/players, custom tips, ESPN NFL/NBA/WNBA picker, tray, review, schedule, batch, drafts) to `assets/builder.js`, and the 8 of Paste tip sheet (parse, preview, confirm) to `assets/admin.js`, **byte-for-byte**: every one of the main script's 425 top-level declarations is still there exactly once across index.html + the two files (checked by parsing all three).
- **How:** index.html's main script was never a closure but a top-level classic script, so its `const`/`let`/`function` names (`BUILD`, `BATCH`, `STATE`, `$`, `esc`, `api` …) are shared with any other classic script on the page. The two files are plain scripts in that same scope, so the moved code runs unchanged. The one small namespace is `window.TD`: `TD.load(name)` adds `<script src="./assets/<name>.js?v=<VERSION>">` once (cache-busted every release, `TD.version` must equal `VERSION`), and index.html keeps a placeholder for each entry point the rest of the app calls (`openBuilder`, `openCustom`, `pasteSheetPreview`, `pasteSheetConfirm`). A placeholder loads its file, then the real function the file declares replaces it. A failed load shows "Couldn't load the tip builder/admin tools. Check your connection and try again." and a retry fetches again.
- **Kept in index.html** (used outside the builder): the Results view, `teamName` / `aflLogoHtml` / `fmtGameWhen` and their helpers, the batch tray (`renderBatchTray`, `syncTrayStack`, `clearBatch`: every server open calls it), and the Compare-pick listeners that register at load (`applyComparePick`, `compareHref`). **God mode stays too:** it isn't a separate block but part of `renderDetail` and the shared grading every tip card uses, so moving it would make ordinary server views load a lazy file.
- **Measured** (first load, mocked API, local server): index.html **513 KB → 406 KB raw, 137 KB → 109 KB gzip** (−28 KB on the wire; builder.js is 27 KB gzip, admin.js 4.5 KB, fetched only when used). DOMContentLoaded median over 15 runs: 191 → 175 ms unthrottled, 670 → 570 ms with 4× CPU throttling (a mid-range phone).
- **Browser check** (Playwright, mocked API, 390 and 1280 px): home, server page, builder, custom tip, the NBA prop picker (Add puts a leg in the tray) and Paste sheet Preview, on 0.40.1 and 0.40.2: 0 page errors; screenshots pixel-identical (one 1280 px server-page strip differed only run to run, on both builds); home and server pages fetch neither file; opening the builder fetches `builder.js?v=…` once and Preview fetches `admin.js?v=…` once.
- Tests: **50 → 56 passing** (+6 `split.test.js`: the lazy files compile, stay sloppy-mode and aren't in any `<script src>`; `TD.version` = `VERSION`; placeholders vs real entry points and no name clashes; the loader run for real (one fetch for a double click, arguments passed, failed load toasts and can retry, no loop when a file lacks its function); and a smoke run of the real page scripts plus the lazy files in a fake DOM with a mocked API: home, server page, builder, custom tip, NBA picker and Paste preview open, lazy files fetched only on first use). `lines.test.js` and `espn_props.test.js` now read the builder code from `assets/builder.js`, with the same assertions.

## 0.40.1 · 2026-09-29 · `nba-props` · NBA/WNBA player props in the builder (Claude, Phase 2.1)

Needs TipBot 0.40.1 for the props; older TipBot keeps working (see below). Grading is TipBot's and ships OFF there.
- **The NFL prop picker is reused for NBA and WNBA.** Opening an NBA/WNBA game now loads the roster from TipBot `GET /api/espn/players?league=…&event=…` and shows the same tabs, sliders, Over/Under and Add row as NFL, with the five markets TipBot grades: Points, Rebounds, Assists, Threes Made, Points + Rebounds + Assists. Legs carry `player_id`, `prop`, `line`, `side`, `league`, `espn_event_id` and `game_id`, the same shape as NFL legs, and get the half-point rule like every player prop. "＋ Free text" still opens the match-pick box for free-text selections on the same game.
- **Older TipBot:** if `/api/espn/players` isn't there (404), the game opens the free-text pick as before, with "player props need TipBot's latest deploy" and Retry.
- **Fixed (NFL too):** the prop picker's Add buttons were never wired. Since `f5a94cf` the wiring loop read an undeclared `q` and threw right after the rows were drawn. The render and the wiring now share one player list (`visiblePlayers`), so search can't shift which row a button belongs to.
- League differences live in `assets/espn-props.js` (`TBEspnProps`): prop tables (NFL values unchanged), roster URL, the NFL-only skill-position filter, and the leg builder. No theme or design work.
- Tests: **42 → 50 passing** (+8 `espn_props.test.js`: prop tables, roster URLs, player lists, leg shape, market labels, index wiring and the missing-endpoint fallback, plus the real `paintEspnNflPlayers` run against a fake DOM for NBA and NFL; the NFL case throws "q is not defined" on 0.39.2).

## 0.39.2 · 2026-09-29 · `hide-master-home` · TipBot Master Server hidden from the home servers list

- The home servers list (and the one-server auto-open) skips one configured server. A saved value covers the first paint, and that server is never matched by name. Other pages are unchanged, so it stays reachable there.

## 0.39.1 · 2026-09-28 · `slip-import` · Slip import card (Claude, Phase 1.3)

Needs TipBot 0.39.1. Off by default.
- **Master → Overview → Slip import** card (`assets/slip-ui.js`): the Slip import on/off switch, the #slips channel picker (master server channels), the default target server (with its unit size), and status: vision key set yes/no, model, drafts today and approximate spend (today and this month). Saves to `POST /api/owner/slip-import/settings`. A missing endpoint shows "This needs TipBot’s latest deploy." with Retry.
- No theme or design work: existing master card, switch, select and stats styles.
- Tests: **38 → 42 passing** (+4 `slip_ui.test.js`). Mocked browser check of the Overview tab at 390 and 1280 px: 0 page errors, no horizontal scroll.

## 0.38.1 · 2026-09-28 · `consensus` · Consensus tab + shared half-point helper (Claude, Phase 1.2)

Needs TipBot 0.38.1. Consensus ships OFF (on = false, dry run = true).
- **Master → Consensus tab** (`assets/consensus-ui.js`) replaces the placeholder: the Consensus on / Dry run / Paused switches (each with a confirm; turning dry run off needs the beta on and a verified master), the settings form (minimum servers, minimum % of active servers, window, line tolerance, before-start rule, multi legs, sports, what the post shows) and a **live "what would qualify right now" preview** (`GET /api/consensus/preview` with the unsaved values). A missing endpoint shows "This needs TipBot’s latest deploy." with Retry. The Overview status pill shows Consensus on only when it is on with dry run off.
- **Half-point rule moved to `assets/lines.js`** unchanged (`applyHalfPointLine`, `normalizePropLines`, `lineAdjustNote`); `index.html` calls it, so builder behaviour is identical. TipBot now has a Python twin, checked by the shared `tests/fixtures/half_point_vectors.json` (same bytes in both repos).
- No theme or design work: existing master card, switch, pill, stats and table styles.
- Tests: **28 → 38 passing** (+4 `lines.test.js`: shared vectors + wiring; +6 `consensus_ui.test.js`: form validation, preview query, missing endpoint, rendering, tab wiring). Mocked browser check of the Consensus tab at 390 and 1280 px: 0 page errors, no horizontal scroll.

## 0.37.1 · 2026-09-28 · `sport-routing` · Sport routing popups + settings (Claude, Phase 1.1)

Needs TipBot 0.37.1. **Nothing changes until a server turns on sport routing** (`feat.sport_routing`, default off).
- **Post-time decisions** (`assets/routing.js`). Before the confirm step of Review/Schedule, custom tips and batches, tipdash asks `POST /api/routing/preview` where each tip goes. One channel: no popup, just a chip on the confirm (“→ #afl-plays”). Rules clash (several tags/channels, not “post to all”): a popup lists each candidate channel with why it matched, checkboxes, and “Remember this choice” (admins). More than one channel in the end (including a “post to all” rule): a confirm popup lists the channels. Nothing matched: “Post to #tips (default) / pick a channel / cancel”. The choice travels with the tip as `route`; TipBot re-checks it. Batches ask per tip, only where needed.
- If routing is off, the endpoint is missing (older TipBot) or the preview fails, the tip is sent exactly as before (no `route`, TipBot decides).
- **Settings → Channels → Sport routing (beta)**, below the existing routing list: the “Enable sport routing (beta)” switch (existing feature-flags endpoint), the default channel (the Tips picker), a tag table (on/off, channels, keywords, priority, “Ask” / “Post to all”), add/delete custom tags, the multi-sport mode, the non-interactive rule, remembered choices with Delete, and a test box. Saves to `POST /api/routing` (server admins). A missing endpoint shows “This needs TipBot’s latest deploy.” with Retry.
- `assets/sport-keywords.js`: the keyword matcher, identical to TipBot’s (shared vectors in `tests/fixtures/sport_keywords_vectors.json`), used for live keyword validation (50 terms, 60 characters).
- No theme or design work: the popups reuse the countdown-confirm sheet styles (`NDCountdownConfirm.injectStyles` is now exported), and the settings reuse the existing panel/feature-row/select styles.
- Tests: `node --test tests/*.test.js` **15 → 28 passing** (+4 `sport_keywords.test.js`, +9 `routing.test.js`: single, conflict, multi-confirm, none, cancel, batch, and missing endpoint / routing off / network error). Local mocked browser check at 390 and 1280 px: 0 page errors.

## 0.36.1 · 2026-09-28 · `forwarding-1c` · Forwarding tab (Claude, Block 1C)

- `master/index.html`: the placeholder **Forwarding** tab (previously labelled "phase 1C") now shows the global **Forwarding on** and **Paused** switches (`POST /api/master/config`, each with a confirm), a status panel (forwarded / queued / retrying / gave up / queue depth / duplicates found / last error) and a per-server table (channel, Active or No Longer Active, per-server toggle via `POST /api/master/forward/source`, last forward, counts).
- If `/api/master/forward/status` is missing (TipBot not deployed yet) or errors, the tab shows "This needs TipBot's latest deploy." with a Retry button. The switches are disabled while `MASTER_BETA_DISABLE` is set, beta is off or no master is verified.
- No theme or design changes; it reuses the existing card, stats and access-table styles.
- **Versioning (new).** `VERSION` file (`0.36.1`) and `VERSIONING.md` (the bump rule for every merge to `main`). The version shows at the bottom of the ⚙ Settings menu (`tipdash v0.36.1`). History replay put `main` at 0.35.3 after #88, so this merge is 0.36.1.
- Tests: `node --test tests/*.test.js` **13 → 15 passing** (+2 in `tests/version.test.js`: VERSION format, and the Settings-menu label and CHANGELOG match it). Local mocked browser smoke at 375 and 1280 px (normal, toggles, 404): no horizontal scroll, 0 page errors, and the two POST bodies were as expected.

## 2026-09-28 · `p3-dash-notes` · Phase 3 assessment + remaining list (Husker)

- **#5 (split the builder/admin JS): assessed, not done.** `index.html` is 510 KB raw but **139 KB gzip on the wire** (Pages sends `content-encoding: gzip`, `max-age=600`). The 431 KB main script is one closure: 347 top-level functions, and the builder alone references `BUILD` 436×, interleaved with shared `STATE`, `api`, `$` and `esc`. Moving it to on-demand assets safely means first exposing that shared state through a small module boundary, then a browser pass over every builder/admin flow with an owner token. That is a ~1–1.5M block, not a small safe change for an unattended night, so it is scoped in REMAINING.md.
- `REMAINING.md` updated after phases 2/3.
- No code changes; tests still **13 passing**.

## 2026-09-28 · `p2-dash-request-pool` · Fewer overlapping requests (Husker, P2b)

- **All communities** now loads at most 4 communities at a time (`ROLLUP_CONCURRENCY`) instead of firing `/api/follower` for every follow at once. Results keep their order, so the merged rollup is unchanged.
- **In-flight GET dedupe** in `api()`: identical plain GETs (same path, token, retries and timeout) already in flight share one request, and each caller gets its own `Response.clone()`. Mutations, custom headers and signals, and `onAttempt` callers are never shared. Finished requests are not cached, so the next call hits the network as before.
- **Builder live refresh** no longer stacks. A 30 s poll tick or a ↻ tap while the previous refresh for the same game is still running waits on that one instead of starting another.
- The helpers live in `assets/req-pool.js` (`mapLimit`, `createDedupe`, `singleFlight`). `index.html` falls back to the old behaviour if the file fails to load.
- Tests: `node --test tests/*.test.js` **13 passing** (+5 in `tests/req_pool.test.js`). Local mocked browser smoke at 375 and 1280 px: 7 follows → 7 requests, peak 4 in flight, rollup rendered, 0 page errors.

## 2026-09-27 · `b2-landing` · Landing (Husker)

Landed Claude's feature-pass UI and Codex's Master access/audit tabs on top of `f98decb`. There are no tipdash code changes of my own. What I checked:
- `FEATURE_COMPARE` and `FEATURE_HEATMAPS` still default to `false`. They can only be turned on per browser with `?compare=1` / `?heatmaps=1`.
- The master beta switch, "Set as master", lockdown apply and whitelist removal each ask for a `confirm()`.
- The Master page's `?api=` override only works on localhost.
- Codex's CRLF line endings were converted back to LF in CHANGELOG/REMAINING.
- `node --test tests/*.test.js`: **8 passing**. TipBot backend lands first (828 passing on Linux with libsql).

## 2026-09-27 · `master-access-ui` · Phase 1B companion (Codex)

The Master page now has functional Lockdown & access and Audit log tabs, using the existing theme tokens and owner-only backend.

**Changes**
- Separate default-role checkbox, per-channel human-readable permission diff, explicit apply confirmation and expiring review token. Changing the choice or whitelist invalidates the shown review.
- Whitelist add/edit/remove, default read-only, channel/category/source scope IDs kept as strings, queued-action status refresh and pause-repair control.
- Administrator bypass warning, member count, audit-event filter and pagination. Missing endpoints show a deploy-needed message; network failures are handled.
- Beta switch confirmation added; mobile whitelist entries stack without page overflow. No existing theme was redesigned.

**Validation**
- `node --test "tests/*.test.js"`: **8 passing** (5 inherited + 3 new); tests cover exact ID parsing and escaping.
- Headless Chrome 375px/1280px: preview/confirm/apply, queue status, whitelist DELETE, audit, missing endpoint; clean console on normal flows and no page overflow. All API responses mocked locally.
- Companion TipBot suite: 819 passing.

**Unplanned / extra**
- Brandon authorized local snapshot + Claude overlay as the base. No GitHub main merge was assumed.
- These two tabs were brought forward from block 3 to make block 1B usable. Beta confirmation covers one of Husker's planned landing fixes.

**Skipped / deferred**
- Forwarding and Consensus tabs remain placeholders for their corresponding backend blocks.
- No PR/deployment, live flag changes, domain edits or visual redesign. Real Discord behavior needs Ray's M3–M7 test-guild script.
- Source scopes take effect when phase 1C creates forwarding mappings. Whitelist expiry remains an unapproved proposal.


## Summary of this build (2026-09-27 AEST, Claude)

- **Base:** `f98decb` (PR #84). **Tests:** `node --test` 5 passing (new harness for the clock helper). Browser-checked at 375 px, 1200 px and in all three themes.
- **Flags left OFF:** `FEATURE_COMPARE`, `FEATURE_HEATMAPS` (both have `?x=1` dev overrides). The master beta is off on TipBot, so the Master page shows everything off.
- **Codex:** all new UI uses existing tokens and semantic classes, with no inline colours. See each PR's "UI notes for Codex".
- **Known gaps:** see `REMAINING.md`.

---

## 2026-09-27 · `trial-mode` · Feature G UI
- Server detail (**owner only**):
  - "Trial mode (follower tracking off)" switch, plus an expiry date (a Sydney day; the trial ends at the end of that day) and an "On expiry" select;
  - a Save button;
  - confirm dialogs that explain follows are kept, and that there's no backfill.
- Badges `.badge.trial` ("TRIAL · expires 12 Oct") and `.badge.trial-expired` on the server list card and the switch label.
- Follower view: `.trial-banner` "Tracking is off during this server's trial…".
- Calls `POST /api/server/trial`.
- **Skipped:** no header badge outside the switch row (the card badge plus the switch label cover it).

## 2026-09-27 · `master-page` · Master page (Phase 1-UI, first slice)
- New **`master/index.html`** (owner only; non-owners get "Owner only").
- Tabs:
  - **Overview:** beta switch, status pills (lockdown, forwarding and consensus show "not built yet"), sources count, and the master plus when it was verified.
  - **Master server:** candidate list (ineligible greyed with the reason; OLD MASTER / CURRENT tags), Run verification, the ✅ / ❌ / ⚠️ / ℹ️ checklist with fix hints, and **Set as master** (enabled only when every required check passes; TipBot re-verifies).
  - **Lockdown**, **Forwarding**, **Consensus** and **Audit** are placeholder tabs saying "not built yet".
- Owner gear → "Master server (beta)" link (`#dd-master`, owner only).
- UI classes for Codex: `.tabs .tab[aria-selected] .soon`, `.card`, `.pills .pill.on/.off/.todo`, `.stats`, `.switch`, `.cands .cand[aria-pressed] .tag .why`, `.checks .check[data-state=pass|fail|warn|info] .ic .lb .lv .dt .fx`, `.banner.ok/.err`.

---

## 2026-09-27 · Feature pass, five PRs (details in each drop's `PR_NOTES.md`)
- **`live-page`:** new standalone `live/index.html` (games board, sport and server filters, game centre, tips per game, signed-out mode); a Live link in the top nav.
- **`heatmaps`:** `HeatmapCard` on `/live` behind `FEATURE_HEATMAPS` (off).
- **`sydney-time`:**
  - new `assets/tbtime.js` (shared Sydney clock) and `tests/tbtime.test.js`;
  - theme day/night, the calendar day sheet, Scores / fixtures / ESPN times, the quota "as of" and the draft banner all use Sydney time;
  - fixes Scores showing AFL starts ~10 h early.
- **`signup-gate`:** the "I'm in Australia" declaration screen (`#signup=`), the `region_declined` message, and the owner Settings row (toggle plus per-user Allow / Block / Clear).
- **`compare`:** `compare/index.html` rebuilt (best value across SB / PB / Ladbrokes, line table, Use in builder); the builder's Compare link sends the game name, line and side; the builder receives picks through localStorage.
- **Unplanned / extra:** the Scores time bug fix; the builder Compare link fix (it was sending an id the odds cache can't resolve).


## Summary of this build (Codex continuation)

Lockdown & access and Audit log are usable with the phase 1B backend. Eight unit tests and desktop/mobile browser checks pass. All feature defaults are unchanged.
