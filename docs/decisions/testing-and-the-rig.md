# Decisions - testing and the rig

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about **how this app is
tested** - the CDP rig under `tools/rig/`, acceptance scenarios, and mutation coverage - and
why it held.

How to drive the rig is the `rig` skill. What it is lives in
[ARCHITECTURE.md](../ARCHITECTURE.md). The doc and guard-hook calls are in
[docs-and-guards.md](docs-and-guards.md).

Status tags and the paragraph budget: see the main ledger's header.

---

### CI checks only what kills every user, and a noisy machine is rerun by the session · `SETTLED` (2026-12-18)
On Windows, Linux and Mac one machine each builds the installer, opens the packaged app (rig `launch`) and walks its update back and forward, on every release. The rig's blocker set leaves CI and runs only in the local gate before the push. Evidence: 63 of 112 releases (Oct 25-Dec 18) went green first try and the rate stayed flat through two months of fixes; Nov 5-Dec 13 had 46 stops and 8 real bugs; GPU-less Windows runners differ 2-4x and macOS machines are often not given. **Accepted price:** Windows-only and slow-machine-only bugs reach users (one in six weeks: Thorns freezing without a GPU). **Reverses** "CI clones the local run" (2026-12-07) and the blocker set as the CI release gate. A `platformrig/**` push runs release.yml's checks and platform jobs, with no publish and no land. The blocker set can return as one step in the shared platform steps (Windows would need two machines again).
Windows and Linux go public within 20 usual minutes of the push (Windows job limit 20); probe runs took Windows 7.5-10.7, Linux 2.7-2.8, Mac 7.6-8.7. They publish together, first; the Mac joins the same release later through its own job. **Rejected:** publishing from inside each platform job (a write token beside npm install scripts, an amend lost once a tag exists, a race to create the release).
Machine noise is rerun by the session that pushed: Mac up to 10 attempts, Windows and Linux 3. "No machine" is a cancel with no runner after about 15 minutes queued; a cut at the limit outside the update proof is a slow runner (rerun); a limit hit in the update proof is red. The session reads the failure through `tools/ci-jobs.js`: "could not start the app" or a build step cut by the limit is the machine, anything else is code until the log proves otherwise. **Rejected again:** a `workflow_run` retrier (`rerun-unstarted.yml` reverted: a row per release, the chain limit) and a chain of Mac tries inside the run (permanent red rows, a fragile publish condition).
`main` moves at the end of the run, once the Mac is settled, so the pull request stays open and the CI monitor (it watches an open PR and wakes only on a failed check) keeps waking the session; "Sum up" goes red while the session has work. A release that waits only for its Mac is finished by "Finish a release without Mac". If the Mac fails after the others went out, that version has no Mac files, the page says so and the fix rides the next ordinary release. The page reads "The Mac version is on its way and will appear here shortly." while waiting, and "This release has no Mac version. The next release brings these changes to Mac. The latest Mac version is <link>." when skipped. The home page publishes by its own run (`site.yml`), started by `land` when `site/` changed.
**Rejected:** moving to GitLab (Mac runners are paid, installed copies read GitHub releases); building releases by hand on the DM's PC. **Parked:** Mac only on minor releases; fewer releases.

### A scenario writes localStorage only after `lib.importWithPlan` · `SETTLED` (6.3.0)
A scenario that wrote localStorage before `lib.importWithPlan` got a 0-byte table-map recording four times (cause not found); writing after the import fixed it. A name-whole check reads width only: a label trimmed to its capitals overflows its box in height by design.

### While building, the rig takes a look, never a set, and a hook enforces it · `SETTLED` (2026-10-25)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": reversed in part: `regression` and `smoke` no longer exist, and `blockers` or `launch` at `--low-priority` is allowed. /commit runs no rig at all.
A look is one scenario or one `--shot` screenshot, used only when code cannot answer "did it show,
reach the Player, save". Refused while building: bare `npm run rig` (smoke), `regression`, a list of
several names, reruns "to be sure", and repairing scenarios mid-build (a broken one waits for
/commit). `.claude/hooks/guard-rig.js` (PreToolUse, Bash and PowerShell) enforces it; it allows the
`--low-priority` line `rig-ci.js pick` prints for /commit, and everything when `CLAUDE_CODE_REMOTE=true`.
**Relaxes** the earlier ban on any rig run while building: that rule was stricter than needed and
pushed "did it work at all" checks onto the DM, while the era before it ran smoke and regression and
repaired tests on every code change, so a colour tweak could take an hour. /commit's local pick is
unchanged on purpose: the local machine is several times faster than the CI runners, so a 1px toast
regression is cheaper found locally than an hour later in CI.

### A toast button's baseline is held to 0.5px on Windows and 1px elsewhere · `SETTLED` (2026-10-23)
`windows.js` checks the baseline tighter on Windows, for the same reason its icon check is Windows-only:
Linux's system font lands the button 0.51px off, and it failed only there, where the gate is advisory.
Mac and Linux get 1px.

### A scenario drives the app and never reads its source text · `SETTLED` (2026-10-17)
Three criteria (backup, world map, world roads) searched a function's `toString()` for field names, and
passed while the behaviour was broken or failed on a rename. They now call `sceneBackupMeta` with a
sentinel in every field, and run `doExport` through its `destPath` option and read the zip back. The other
files that call `readFileSync` read the profile's output, a fixture or a log, never `src/`.

### Saved monster pages stay off the public repo · `SETTLED` (2026-09-25)

The pages the stat block parser is tested against are the sites' own pages, official monster text
included, so they live in the gitignored `.claude/private/fixtures/statblocks/` and the tests that
read them skip where the folder is absent. CI runs the line-based parser tests only. The bestiary
scenario serves a page written for an invented monster instead. Keeping them in the app's data
folder was rejected: tests cannot reach it from a checkout, and it sits beside the map library.

### The test rig drives the app's own shell · `SETTLED` (2026-08-14)
The app-driving harness had been written and thrown away four times, because each build solved
one question and then read as disposable. Every one of them stood up its **own** Electron main
process, which meant none of the app's IPC handlers existed: saving a map, restoring a zip and
the floor-plan lookup all died on a missing handler, and the Player window was invisible to the
harness entirely. `tools/rig/` replaces that with a driver attaching to `electron .` over
`--remote-debugging-port` with an isolated `--user-data-dir`. Boot to verdict is ~10s, which is
what makes it usable during debugging rather than only at the end.
Zero dependencies, because Node's global `fetch` and `WebSocket` are the whole CDP client.
**The Player window has to be put fullscreen to be measurable at all.** It opens inside the DM's
rectangle, so Chromium marks it hidden and stops giving it frames: `requestAnimationFrame` never
fires, the scene cover never lifts, and the run times out on a symptom that looks like a fog bug.
`backgroundThrottling: false`, `Page.bringToFront`, `focus()` and moving the DM aside all fail to
clear it. Fullscreen through the app's own IPC does, and that is the Player's real state on a TV.
Traps live in the `rig` skill, not here.

### Rejected while building the rig · `REJECTED`
**Driving the built `.exe` by default** - minutes per run, so the rig stops being used. `--exe`.
**A test hook inside the app** - it would ship, which is what `--stress` already costs.
**Stubbing an IPC method past the export's native save dialog** - `window.electronAPI` is
non-writable and non-configurable. The round trip mirrors the payload and keeps a hand test.
**One app instance for all scenarios** - imports and restores make each file depend on the last.
**An `--offscreen` flag** - Electron exposes no CDP `Browser` domain, so no window can be moved.
**Trusting `--user-data-dir` to isolate `--exe`** - the portable build overrides it from
`PORTABLE_EXECUTABLE_DIR` and a run damaged the real library beside it. The rig now refuses a
library that is not empty, and `--exe` belongs on `dist/win-unpacked/Evermist.exe`.

### A new acceptance scenario is proven by making it fail · `SETTLED` (2026-08-14)
A scenario written after the code it checks has never been red, so it has demonstrated nothing.
Three of the grid/bulk-import scenarios were therefore mutation-checked: the plan-derived grid moved
before the scene switch (caught), per-map dialogs left on during a batch (caught by the
overlay-versus-dialog check), and the failure route removed from a loader (caught, as the timeout it
would be at the table). The fourth mutation exposed a **weak check** rather than a bug: removing the
batch loop's own `hideMapProgress()` changed nothing, because each map's import already lowers the
overlay. That line stays as defence, but it is not covered, and a check that passes for a reason
other than the code under it is worth knowing about before it is trusted.

### The mutation ranges were pointed at untestable code · `SETTLED` (2026-08-14)
Two of the three recorded mutation-survivor clusters were still open, and one of them was partly
an artefact of the config. The config then mutated `src/shapes/tools.js:48-86`, which covers
`axisLockDraw` - not exported, and reading module globals no unit test can supply, so 11 of its
38 survivors were permanently unkillable - while excluding `distPointToSegment`, which *is*
exported and tested. The range now names the three exported kernels.
The real cause of the rest was the shape of the fixtures, not missing tests: every
`segmentsIntersect` and `distPointToSegment` case put a segment endpoint on the **origin**, where
`p2.x - p1.x` and `p2.x + p1.x` are the same number, and used symmetric geometry, where `t` and
`u` are both 0.5 and each parameter can be computed from the other's formula unnoticed. Every
`computeOptimalTextureSize` guard case zeroed **both** axes at once, the one shape that cannot
tell `||` from `&&`. Off-origin, oblique, asymmetric and one-axis-zero cases took the two files
from 59% and 64% to 97% and 96%. The `scaleFactor: NaN` gap recorded earlier is confirmed closed.

### Fog-colour derivation is left uncovered · `PARKED` (2026-08-14)
`fogGeometry.js` sits at 58% with 32 survivors, all in `_hslToHex`'s hue-branch chain and
`deriveFogColors`' clamps - a fourth cluster nobody had filed. It is deliberately not closed
here. Killing them needs a decided table of expected output colours across the hue wheel, and a
wrong expectation baked into a test is worse than no test: it pins whatever the code does today
as correct, which is exactly the trap that makes a green suite meaningless. Closing it is a
session with the colours on screen, not an afternoon of arithmetic.
Seven survivors elsewhere are provably **equivalent mutants** and no test can kill them: two in
`backup.js` where both mutant strings produce the same return value, two on the `segmentsIntersect`
determinant guard where a parallel input fails the range test anyway, two on the texture cap where
the clamp factor is exactly 1, and one asking what a point exactly *on* a polygon edge should mean.

### The Player sometimes comes up invisible, and is reopened rather than coaxed · `SETTLED` (2026-08-14)
Roughly one rig run in three, the Player window opens, reports `document.hidden`, and never
becomes visible - so every measurement reads zero and the run fails on whichever Player scenario
went first. **The cause is still unknown and this entry does not claim otherwise.** What is known:
it predates the scenarios added around it, it does not depend on which scenario runs before it, and
it is not the display sleeping (this machine is a desktop on AC with the video timeout disabled -
checked, not assumed).
Two things were tried and neither is sufficient. Asking again does nothing at all, because
`setFullScreen(true)` on a window Electron already flags as fullscreen fires no event and does not
re-raise. Dropping out of fullscreen and back in, which Electron cannot ignore, still failed after
nine transitions over 45s. So the window is not coaxable once it lands in that state.
The recovery is to stop trying: press the DM's Player button to close it, wait for the target to
go, and open a fresh one, which cannot inherit the state. That path is exercised by forcing it, not
merely written. Chasing the root cause is worth a session with a window-state tool, not more
guesses from inside the page.

### The Player's fullscreen path is recorded, never driven · `WON'T FIX` (2026-09-01)
Every session at the table runs the Player fullscreen, and no scenario had pressed the button.
Automating it is refused rather than deferred. `setFullScreen(true)` moves the window onto the
nearest real monitor; `offscreen.ps1` re-parks only a window still sitting at its parked corner,
so a fullscreened Player stops matching, gets dragged back on the next tick, and may paint on the
way. Whether Windows shows it in that gap is not answerable from this repo, and the rule against
putting a window on the DM's screen is absolute. An app-side hook to make it drivable is barred by
the rig's own rules. So it was criterion F of a player-window scenario, reported as unchecked on
every run; that scenario was deleted 2026-11-05 with the acceptance suite ("The release gate is a small blocker set").

### A scenario commits a field by dispatching blur, never by calling it · `SETTLED` (2026-09-08)
`scene-groups` failed its rename step inside a full run and passed alone, and the cascade made one
missed step read as eight broken checks. The cause was the scenario, not the app. Chromium records
an element as the document's focused one even when the WINDOW is not the OS's focused window, and
`el.blur()` then dispatches nothing - so the app's commit handler never ran and the rig read that
as the app doing nothing. The step guarded on `document.activeElement === field`, which is true in
exactly that case, so the guard could never fire. A run parks its windows off-screen and never
activates them, and a second app starting during the run takes the focus away, which is why it
depended on what else was running. Every commit in that file now dispatches `FocusEvent('blur')`
at the listener, the way `room-card.js` already did; `focus()` stays where a check reads the caret.
Measured both ways under a concurrent run: six of twelve red with the old guard, none of fifteen
with the dispatch.

### A drag's tolerance is one client pixel in map units, never a flat number · `SETTLED` (2026-09-09)
`mouseAt` builds a synthetic event on a whole client pixel, so a 17px drag in MAP units arrives as
17.5 at a zoom of 0.855. A check written against the number the drag aimed at is then out by half
a pixel through no fault of the code. It passed here at one window size and took a release gate
down on a 1008x681 runner. The tolerance is `2 / zoom`, read live, and a 3px drift still goes red.
The same shape caught a second time in the same session: assertions on a calibrated cell size were
written against the intended drag rather than the committed span, and missed by the same one
pixel. **Read the number the app RECORDED, and scale any remaining tolerance by the zoom.**

### A criterion over a transient asserts every order the app allows · `SETTLED` (2026-09-09)
The Player's landing card is the loading state while the first map decodes, and `player-window`
read that state once, immediately. `revealPlayer()` lifts the cover on a `SCENE_FADE_MIN_MS`
timer rather than on the map arriving, so a slow machine strips the loading line first and the
one-shot read lands after it. The scenario passed here every run and went red on a runner.
Polling for the state is half the fix. The other half is that BOTH orders are legitimate - the
comment on `onPlayerMapShown` says the error paths reveal with no map - so the criterion now
branches and asserts each: the card up and above the cover when the decode wins, and the card
still on screen as the empty state when the timer does. **Neither branch is a free pass**, which
is the condition for splitting one at all; a branch that only notes what happened is a silent
skip wearing a check's clothes.

### Code coming in is gated on the suite, and linting was refused · `SETTLED` (2026-09-07)
A Tests workflow runs `npm test` on every branch push and pull request, and release builds now wait
on a verify job running the same suite plus a tag-versus-`package.json` check. Before it, a
mismatch built and uploaded in silence and shipped an installer whose About box reported a version
that was never released. Both test paths skip the Electron binary download; the build jobs still
fetch it.
**Reversed in part by** "One run per push: the Tests workflow is gone" (2026-10-25).

ESLint ships in the fork this pattern came from and was refused here. It needs a triage pass over
several hundred existing complaints before its gate could go green, and what it finds is not what
breaks the app.

### A packaging test guards `build.files` · `SETTLED` (2026-09-07)
`test/structure.test.js` fails when `index.html` or `splash.html` loads a script or stylesheet that
`build.files` does not ship. That class of bug is invisible to `npm start` and silent in the
packaged app, where a missing stylesheet renders unstyled rather than erroring. It passes today:
the `src/**` globs cover everything, and a third file under `lib/` is the case that breaks it.

The fork's version checks scripts only. Checking stylesheets as well is the addition, because the
silent failure named in CLAUDE.md is the stylesheet one.

### A recovery path is only testable with its neighbours stood down · `SETTLED` (2026-09-11)
An animated map has four ways back from a stop: the `pause` handler, the `waiting` handler, the
`stalled` handler and the watchdog's three-second poll. They overlap on purpose, so a scenario that
breaks one and waits for the map to recover watches another one do it. Three checks passed with the
code under them deleted before this was caught.

Each criterion now stops whatever else could recover the map: `stopVideoWatchdog()` for the three
handlers, and `_bufferingPause` for the watchdog's own check, which is the app's own way of saying
a pause is not to be touched.

**The watchdog's frame-pump restart stays uncovered.** This window is parked off-screen, Chromium
pauses a muted video in it, and the pause handler's resume reaches the pump through
`onVideoPlaying` about two seconds before the poll would. The scenario asserts the pump comes back
and does not name which half brought it.

### A fixed wait is a lie on a slow machine · `SETTLED` (2026-09-19)
104 `rig.sleep` calls across eighteen scenario files were the largest single reason a run could
pass here and fail on the build server. They are gone, and `rig.sleep` no longer exists on the
rig object, so a scenario cannot reach one. Three things replaced them: `lib.settle` for a state,
`lib.poll` for a value, and `lib.hold(ms, why)` for the one case neither serves - a check that
something does NOT happen, where the wait IS the claim and has to carry its reason as an argument.
Fourteen holds survive. The set also runs in 7 minutes instead of 11 for a suite half the size.

The recurring fault while converting: waiting on the window that was TOLD to act rather than the
one that acts. A DM value is correct the instant it is set; the Player is a postMessage away and
a lerp or a crossfade away after that. Three checks passed for that reason and broke when the
timing around them changed.

### A hanging scenario needed its own limit · `SETTLED` (2026-09-19)
The per-scenario try/catch already stepped over a scenario that THREW. One that hangs never
throws, so the run-wide watchdog killed the process and every later file went unread - the same
fault, on the path nobody had covered. Each scenario now has a 300s limit of its own; reaching it
abandons that file and moves on. Nothing can cancel an async function mid-await, so the runner
mutes that scenario's `rig` first, or the checks it reaches on its way out land under the next
file's name.

### A wait weaker than the check it guards · `SETTLED` (2026-09-19)
Sync View's wait watched one axis against the same tolerance the check asserted on two, so it
released mid-lerp whenever the first axis arrived early. It passed for a year on timing alone and
went red the moment the sleeps around it were removed. The rule it gives: a wait names the state
that ends the work - here the view lerp - and never a loosened copy of the assertion after it.

### A control the suite never pressed · `SETTLED` (2026-09-19)
The suite reached the TV with `sendToPlayer()` in eight places and never clicked Send, deleted
scenes with `deleteScenesWithUndo()` and never pressed the library's Delete, and so on through 42
of the DM's 120 controls. Every one of those handlers was proven and every one of those buttons
was not, so a dead `onclick` would have left the whole set green. The rule: a criterion presses
the control the DM presses, and reaches past it to the function only where a native dialog, the
network or a second display makes the control unreachable. Three controls stay unreachable and
carry a `rig.byEye` line each - Export's save dialog, the YouTube field, the downloader updater.

### A sweep of the whole suite was refused · `REJECTED` (2026-09-19)
Mutation-proving all 289 criteria costs four minutes each, about 18 hours. It was offered and
turned down: the suite is written red-first, so the yield is low, and a proof goes stale on its
own the day the code moves. Proof is spent where it costs nothing extra - on a criterion being
written or repaired - and the rest carry the honest label. 17 are proved today.

### A mutation must never shrink the file it breaks · `SETTLED` (2026-09-19)
The size hook named here was deleted 2026-10-07; `test/houseRules.test.js` holds the size limits now.
`guard-module-size.js` ratcheted its ceiling DOWN the moment a file gets smaller, so deleting a
line to break something writes the smaller number into the baseline and the revert then reads as
growth. 748 bytes of headroom went that way on the first mutation of this work. Gate the line off
instead: `if (0 > 1) …` breaks the same behaviour and grows the file.

### A fixture is checked before it is cached · `SETTLED` (2026-09-19)
The fixture cache is keyed by SIZE and shared across a run, and nothing checked a recording before
storing it. One truncated 900x600 clip was handed to all five scenarios at that size, and each
died 180s later on a wait that blamed the map - the only clue a console error about a byte range
on a blob. The test is STRUCTURAL, never a byte count: a healthy one-second clip runs 4KB to 10KB
depending on what moved, so any floor big enough to catch a truncation also fails a good file. An
mp4 the browser can seek carries `ftyp`, `moov` and `mdat`, and a cut-short recording loses
`mdat`'s payload first. One retry, because a truncation is transient; a second failure names the
fixture and stops there.

### The library grows before the app is on the new scene · `SETTLED` (2026-09-19)
`maps` criterion K waited for the scene count to rise and then read `currentScene`, which on a
slow runner is still the previous map. The gate reported a .png arriving as a video at the wrong
size, which was the animated map before it. A check that reads `currentScene` waits for
`currentScene` - the count rising says only that a record was written.

### Two mutations that survived, and what each one taught · `SETTLED` (2026-09-19)
Proving the new kernel tests red, two mutations passed. Casting `pointInRing`'s ray the other way
is an EQUIVALENT mutant: still a correct point-in-polygon test, so it says nothing about the
check, and a mutation has to be genuinely wrong before a survivor means anything. `ringHomePiece`'s
corner fallback could be deleted outright while its test passed, because that case's centroid
landed inside a piece and the fallback never ran - a test that never reaches the branch it names.

### A new map is started twice, so one refused start proves nothing · `SETTLED` (2026-09-27)
The watchdog used to start only once the first `play()` resolved. `playback.js` criterion H first
refused one start and passed on the old code, because the scene switch starts the map a second
time. It refuses two. The watchdog now starts at load, whether or not a start goes through.

### The divider check waits for the TV to move before it compares · `SETTLED` (2026-09-27)
`two-maps.js`'s minimap-after-resize check went red on one gate in four, always with the preview
at its pre-drag zoom. The app was never at fault. The check polled for the TV and the preview to
agree, and before the TV refits they agree on the old zoom, so the poll passed at once and the
final reads raced the refit. 3.3.1's lerp fix was aimed at the app and could not have helped. The
check now waits for the TV's zoom to change, then for the preview to match, and prints each hop
of the report on a red. It was vacuous before: switching the TV's report off still passed.

### The app opens its own windows off-screen under the rig · `SETTLED` (2026-09-30)
`offscreen.ps1` moves a window only once it exists, so the splash, each new Player window and
the DM window's focus call still reached the DM's screen for a moment on every boot. Nothing
outside the main process can place a window before it first shows, so `main.js` takes an
`--offscreen` flag that the rig passes: every window opens at -9000,-9000 and shows without focus.
It is the one app-side change made for the rig, and the parker stays as the backstop.
`test/offscreen.test.js` reads `main.js`, because the parker would hide a window that forgot it.

### ESLint runs on every change, narrowed to names and dead code · `REOPENED` (2026-10-07)
The 2026-09-07 refusal priced a triage of several hundred complaints. Collecting every top-level
name across the page scripts as a shared global left 20, none of them app bugs: dead bindings in
tests and the rig, four unused imports in `electron/`, and eight functions past 120 lines. The
first group was cut and the rest sit in `eslint-suppressions.json`, which may only shrink. What it
guards is a misspelt or deleted global, which no test reads and which throws only when its line
runs. A type check was measured at about 2,000 errors from the same shared scope and stays out.

### The lab is a launch of this checkout on its own library, and never ships · `SETTLED` (2026-10-17)
Testing on the real campaign was the only option. `npm start lab` now runs this checkout with `--user-data-dir` on an
`Evermist Lab` folder beside the real library, so it always carries the latest code and runs beside the installed app;
`npm start lab:reset` empties that folder first, for a first-time DM's view. `tools/lab.js` does both; plain `npm start`
is unchanged. A first build put the lab in the shipped app, with a `--lab` flag, a second installer shortcut and a Reset
lab button in Settings; it was rejected on product grounds, since a test library means nothing to an end user.

### Bringing frozen files under the house-rule limits is off the backlog · `REJECTED` (2026-10-23)
The backlog item to bring frozen files under the house-rule limits was dropped during a backlog
reduction; no further reason is recorded. The allow-lists may still only shrink.

### A scenario cannot hold back a Player message, so it reads the event's timeStamp · `SETTLED` (2026-10-23)
`tv-fullscreen.js` checks the fullscreen ask with the Fullscreen handler replaced by a recorder, since
the rig never fullscreens. A capture listener on `window` does not run ahead of the app's own `message`
listener in this Electron, so the load cannot be delayed; the scenario compares the event's own
`timeStamp` to the recorded ask instead.

### A stubbed screen list waits out the app's own read first · `SETTLED` (2026-10-23)
`tv-ru-side-seat.js` replaces `_tvLoadDisplays` with a fixed list, and failed about one run in three: a
read the app started before the stub answered after it and put the machine's own screens back. The
scenario now awaits one real read before stubbing; reads answer in order, so it outlasts the earlier
ones. `fit-to-tv.js` flaked because the turn's refit sends a PLAYER_VIEW that can land between Sync View
and the minimap read; the click and the read now share one evaluate, and a second check polls for the
zoom the minimap ends on.

### Main's required check is the job's display name · `SETTLED` (2026-10-24)
Branch protection on `main` requires "Unit tests and lint", the `verify` job's display name, not
`verify`. Trap: renaming that job's `name:` must move the protection rule in the same step, or `main`
refuses to land anything.

### One run per push: the Tests workflow is gone · `SETTLED` (2026-10-25)
Each push showed three runs: the Tests workflow from the push, again from its pull request, and Build & Release, whose
own jobs run the same unit tests, lint and guards. The Tests workflow is deleted, so a release or change push shows one
run. `main`'s protected check was already Build & Release's unit-test job. Experiment branches (`soak/**`, `probe/**`,
`platformrig/**`) get no unit-test run; they ship nothing.

### The fit-to-tv flake is closed · `SETTLED` (2026-10-25)
Every recorded rerun of `fit-to-tv.js` predates commit d33dae4 (2026-10-23), the same-evaluate fix above, and none has
failed in four release runs since. `node tools/rig-ci.js flakes` flagged it until those runs left its 15-run window; `rig-ci.js` is since deleted.

### A failed boot kills the app it spawned, and says why · `SETTLED` (2026-10-25)
Windows CI shards aborted with "3 scenarios in a row could not start the app". When a boot timed out
(a slow runner, slower under `--coverage`, which only Windows gate shards record), `startInstance`
threw without killing the Electron process it had spawned. The hung app kept eating CPU, so the rerun
and the next scenarios timed out too, and after three the shard aborted. Probe of Windows shard 6 in
10 copies: 10/10 passed without coverage, 1/10 failed with it, live apps in the rig growing 2 then 3.
`tools/rig/run.js` now kills what it spawned on any failure after the spawn; proven both ways against
a stand-in exe that never answers (old code left 1 then 2 live apps, new code 1 each time). A failed
boot also prints a diagnosis (pid state, seconds, port, live apps, machine processes, output tail) so a
CI-only failure reads off the log. `probe.yml` needs `fetch-depth 0` since prerig reads release commits,
and its matrix repeats Windows shard 6 with coverage. `guard-rig.js` ignores shell redirections.

### The parker watches for windows on screen · `SETTLED` (2026-10-25)
App windows were seen flashing on the DM's screen during gate rig runs, yet a full smoke and regression run
with an external window logger showed none, so the flash was not reproducible and a standing check replaced a
one-time look. `offscreen.ps1` now also hooks WinEvent show, location change and foreground, and logs any
window of this run (pid confirmed by the parker's own command-line marker scan; events wait up to 3s for the
pid to be claimed, so a real Evermist is never blamed) that is visible inside the virtual screen or takes
focus, to `.window-offences.log` in the run's output folder. `run.js` reads new lines after each scenario's
teardown (300ms settle) and fails that scenario with `a window "<title>" showed on screen at x,y` or `took
focus`; the normal rerun makes a one-off a flake. Proven both ways with a transparent, non-activating
stand-in `Evermist.exe` opening at 200,200: the old parker logged nothing, the new one logged it, and a real
scenario produced no false offence. Windows only; the foreground path is untested, since testing it would take
focus.

### hints-next-map raced its own toast timer · `SETTLED` (2026-10-28)
The scenario failed at random on CI because of the check, not the app: the Campaign button blinks about 2.1s
once the "Ready for the next map?" toast shows, and the scenario started the toast timer before the second
map's cover lifted, so on a slow runner the blink ended before the read. It now parks the deadline (1e9)
until the cover lifts, then restarts the count. Proved both ways: a forced 6s delay failed on the reported
line, and 6 of 6 runs pass after.

### A blink is latched by an observer, never sampled once · `SETTLED` (2026-10-30)
The scenario still needed reruns on slow Windows runners after the timer fix above, and the cause was again the
check, not the app. The app adds `hintcall-blink` to `btn-world` for three 0.7s pulses and drops it on
`animationend`; the scenario read the class once after the toast appeared, and on a slow runner that read landed
after the blink ended. It now installs a MutationObserver before the timer starts and latches
`globalThis.__rigBlinked` when the class is added; check A asserts that flag or the live class. A transient class
is latched, never sampled. The scenario stays: it alone checks the next-map toast's timing, placement, one-map
guard and world-map restart. No app code changed.

### README animations are recorded through the rig, not captured by hand · `SETTLED` (2026-10-31)
`node tools/rig/record.js <clip>` records one clip off screen and encodes an animated WebP (`--encode` re-encodes the last frames), so a re-record after a UI change is one command. Clips run about 10 s, the pointer moves straight to each target, and each clip uses one map with no repeats. Maps are copied from a local map folder and loaded through the app's own import, never the Evermist library. Demo text is a published adventure's canon with no spoilers (no villain stat block, no NPC secrets). The reveal clip waits for each fade to finish before the next room, because a pick inside a fade lifts the whole fog on the TV for a moment, a known app bug left unfixed. The two-maps clip kept its old recording.

### The release gate is a small blocker set, and the full regression set is gone · `SETTLED` (2026-11-05)
**Narrowed 2026-12-18** by "CI checks only what kills every user, and a noisy machine is rerun by the session": the blocker set runs in the local gate only; CI runs `launch` and the update proof.
**Amended 2026-12-08** by "A release is one CI run, and every gate leg blocks it, the Mac included": the gate runs on Windows and Linux; the Mac has no rig leg and no update proof.
The regression set made a release take 60 to 90 minutes and went red mostly on CI machine faults: of the last
month's 75 commits, 64 touched the rig or CI. The goal is no blockers and no critical bugs, not a perfect app,
with less maintenance. The gate is now unit tests, lint and the guards; all three installers; the update and
rollback proofs; and the rig's `blockers` set (launch, prep, a table session, work kept) against the packaged
app on Windows and Mac, with `launch` alone on Linux. All of it blocks, Linux included. The research behind it:
the test pyramid and the testing trophy keep full-app checks to a few critical journeys, VS Code runs a smoke test
on every platform before a release, and Google and GitLab quarantine a flaky test rather than loosen it. So a
blocking check that fails while the app works is rewritten or deleted the same day, never given a longer timeout
or a wider tolerance. **Reverses** advisory Linux, the coverage-map pick, the flake record, prove-on-touch and
sharding (each marked above); `rig-ci.js`, `rig-deal.js`, `soak.yml`, `probe.yml` and `rig-report.yml` went with
them. Release notes now come from the newest commit titled "<version> - ", since a version set early and re-worded
later would otherwise publish the stale notes.

### On a Linux desktop the rig runs on its own virtual screen, with no fallback · `SETTLED` (2026-11-06)
Wayland ignores the app's `--offscreen` window position and `offscreen.ps1` is Windows-only, so the Linux rig put every window on the DM's screen. On a desktop session (WAYLAND_DISPLAY set, or XDG_SESSION_TYPE wayland or x11) without `--visible`, it now starts one `kwin_wayland --virtual` per run and launches every app on that socket with DISPLAY removed and `--ozone-platform=wayland`. With no `kwin_wayland` the run stops before any window opens and never falls back to the real screen. Xvfb was not added: no such machine exists yet, and `xvfb-run` on a Wayland desktop leaves WAYLAND_DISPLAY set, so Electron would still open on the real screen. CI and cloud sessions have no desktop session (`xvfb-run` sets only DISPLAY) and are unchanged. Checked by counting connections on the desktop's wayland-0 socket during a `launch` run: none new, and they appear on the hidden socket. The old behaviour was not rerun, since it would put a window on the screen.

### The rig grew to drive sync: two instances, a fake Drive, a binary swap · `SETTLED` (2026-11-07)
Sync needs two computers, so the rig runs two concurrent app instances against `tools/rig/fakeDrive.js`: resumable uploads, quota, 401 and refresh, paging, down/up and cuts. The rollback trip swaps the binary on one profile, using the previous release's AppImage extracted since it needs FUSE. On Linux a stand-in browser answers Connect. The sync scenarios are probes, not blockers.

### Stryker mutation testing was removed · `SETTLED` (2026-11-15)
It had not run since October, and "prove a fix both ways" covers what it was used for. (A capped one-off mutation run checked the 2026-12-05 test cut.) The config, `tools/mutation-targets.js`, its test, the npm script and the devDependency are gone.

### A build proves itself with one scenario, run once and deleted · `SETTLED` (2026-11-15)
Eleven one-shot feature scenarios were deleted. A scenario stays only when it guards the DM's data (sync, backup, trash, rollback, upgrade) and is re-run when that code changes. The rule itself lives in `.claude/rules/process.md`.

### Data-guard scenarios are not kept either · `SETTLED` (2026-11-25)
**Reverses** the data-guard clause above. 37 kept sync, backup, trash, rollback and upgrade scenarios were deleted:
nobody ran them, any interface change broke them, they could not be reused, and one review-and-fix pass added nine
more. A fix proves itself with one run and the scenario goes. Kept: the blocker set (the only thing CI runs, by
design), `design-sweep` (since deleted, 2026-11-28) and `record.js`. **Rejected:** keeping a capped set of guards per subject.

### A nightly, non-blocking run of the deleted regression scenarios · `REJECTED` (2026-11-15)
An unmaintained set generates CI work, and the maintained one caught about three app bugs in its life.

### A test refuses duplicate top-level declarations · `SETTLED` (2026-11-15)
Lint's `no-redeclare` is off for cross-file globals, so a later copy of a function silently wins and the earlier one never runs; two dead copies were found in `notesPanel.js` and `shapeHit.js`. `test/globals.test.js` refuses a name declared twice in one file, or a function declared in two scripts on one page.

### Mutable state written by more than one subsystem lives in `state.js` · `SETTLED` (2026-11-15)
`test/globals.test.js` fails, with no allowlist, when a module-level `let` or `var` declared outside `src/state.js` is written from a page-loaded script in another folder, directly or through `window.NAME =` / `globalThis.NAME =`. Same-folder writes are allowed. The 21 variables that crossed folders moved into `state.js` as they were (fog animation and canvases, the tool and shape state, two room-card fields, the world-map query, the combat state); `globals.allow.json` is gone.

### Moving the 31 variables only their own folder writes into `state.js` · `REJECTED` (2026-11-15)
They are one subsystem's internals; in `state.js` they would invite other subsystems to write them, which the rule exists to prevent.

### Land reads the run's job list, and the Mac legs are back in the gate · `SETTLED` (2026-11-19)
**Mac half reversed 2026-12-07, restored 2026-12-08** by "A release is one CI run, and every gate leg blocks it, the Mac included"; the job-list check stands.
Release 5.14.5's Mac rig leg was never picked up by a runner and was cancelled after 15 minutes. The called workflow folded its matrix legs into one result that was neither failure nor cancelled, so the old `land` condition passed and `main` moved with the Mac rig unrun (`publish` was skipped, so nothing went public). `land` now runs `tools/check-gate-jobs.js`, which refuses unless every job other than land, publish and cleanup is completed with conclusion success, and its `if:` uses positive checks with `!cancelled()`. Proven on 5.14.5's real job list (refused) and on green runs (passed). The Mac legs of `gate.yml`, `rig.yml` and `update-proofs.yml`, removed in 5.14.6 while macOS runners queued for hours, are back as before; a runner outage holds a release again, and a leg that never starts now blocks.
**Rejected:** a positive `needs.<call>.result == 'success'` alone, and an aggregating job inside `rig.yml`/`gate.yml`: both read the same aggregate result of a matrix or called workflow, which can show success while a leg died. Not observed: the exact value that aggregate held on 5.14.5.

### The Actions list shows one row per version; the session watching CI reruns a job that never got a machine · `SETTLED` (2026-11-27)
**Narrowed 2026-12-18** by the same entry: the rejection of any other workflow doing the rerun stands, and the session now reruns machine cases itself.
The DM wants the Actions list to read as one row per version: green when every check passed, red when one failed, and a fix under the same version as a new row above the red one. `rerun-unstarted.yml` broke that. `workflow_run` fires on every completed Build & Release run and cannot filter by conclusion, so each green release added a skipped "Rerun unstarted jobs" row, and a run that only looked and did nothing still showed green. It is deleted. The rerun rule is unchanged (every red job has no steps and no runner, at most twice, one job that ran means no rerun), and `.claude/commit/red-gate.md` now gives it to the session the CI monitor wakes, as `gh run rerun --failed`, a new attempt of the same row. `platformrig.yml` now calls `update-proofs.yml` itself and is named `Platform rig: <branch>`, since the proofs' own `platformrig/**` trigger split one platform run into two rows titled with a release commit. The Linux "swapped copy is still running 10s later" reds on 2026-11-24 and 2026-11-25 both ran 5.21.0 code, before 5.21.1's single-instance lock retry; every Linux proof since has passed.
**Rejected:** any other workflow doing the rerun, since every workflow run is a row of its own in the Actions list.

### keeps-work flaked on a slow runner because the app had two save-order bugs · `SETTLED` (5.17.1, 2026-11-20)
The Windows runner failed `keeps-work`; the check was sound. On a slow machine an older autosave's fog encode could finish after a newer one and overwrite it, so a room revealed just after Draw rooms reopened fogged, and a delete still moving into the Trash could take the record and video of a map a backup restore had just brought back. Fixed in the app: autosaves write in order (`_autoSaveTail`), and a restore awaits `commitPendingDelete()`. The blocker was rewritten, not loosened: section B empties the library through `deleteScenesWithUndo` and that await, the DM's own path, instead of its own store and file deletes that raced the Trash. Proven both ways: without the fix it fails with the CI's messages, with it it passes.

### The ink reader misread four rows the app draws aligned · `SETTLED` (2026-11-27)
`design-sweep` failed on released 5.21.2 too, from four reader faults, each proven both ways; the sweep still catches a 1px nudge in the same rows. (a) A row cut by a scroll edge is no longer read but named in the entry's note (it read the cut pixels; the legend's last row at 1008x681). (b) Letters with curved feet (О, С, digits 0 3 5 6 8 9, `ROUND_FEET`) give the baseline only when no flat-footed letter is present ("Огр" read 0.25px low). (c) A text's ink is the step from its surface toward its own colour, so a pill's rounded end showing another cell colour in the text's region is not ink (damage pills read up to 3.7px off). (d) The sweep scrolls an off-screen trigger into view before clicking it (the sync Trash pop-out was unchecked). Result: 0 faults, 0 unchecked.

### The rig acts through the DM's hands, and refuses a faked action · `SETTLED` (2026-11-27)
An audit of the releases 5.17.0 to 5.20.0 found about three checks in four after a JS click, a synthetic event or
a value set by script; a search "typed" that way passed 44 checks while the real field never took focus. The
release gate was worse: the table-session and time-of-day blockers faked 46 actions, and clicked a fog button the
DM never sees. `tools/rig/user.js` is now the only way a scenario acts: real CDP mouse, keys and text, aimed at
what is on screen, waiting for it, and refused when something covers it. `run.js` refuses a scenario that fakes
an action unless `fakeInput.allow.json` grants it, and only `record.js`, which records the README clips, keeps a
grant. Rewritten, the blockers pass at 88 and 29 checks; the rewrite moved clicks off points that lay under the
tool bar, the minimap and the window's edge. A video of each run for the DM was rejected: the rig exists so the
DM never checks by hand.

### The blockers are what stops a table, and time of day is not · `SETTLED` (2026-11-27)
A review held the blocker set to one test: the app cannot be used at the table, or the DM's work is lost. The
time-of-day blocker failed it; it had joined with the feature in 5.10.0 and took more than half of the Windows
leg. Three things passed it and joined: the grid on the TV at the map's own squares (a fight cannot be run without
it), and the grid surviving a restart; a reveal held off the TV in Manual until Send, since a leak cannot be taken
back; and two maps on the TV, each with its own fog. Each joined the walk-through of a session rather than a new
scenario, since every scenario boots the app again. Sync through Drive stays outside: it needs two apps and a fake
Drive, and runs as a probe when sync changes.

### The design sweep is deleted; the components page replaces it · `SETTLED` (2026-11-28)
`tools/rig/scenarios/design-sweep.js`, `tools/rig/inventory.js` and `tools/rig/fit.js` are gone. The sweep had become a per-screen scenario set again: 58 of 60 inventory entries called app internals, its code grew to about 2,000 lines in 6 days, 9 of 13 commits touched it, and it blocked `/commit` on its own reader errors (about 9 faults of its own against about 24 real ones, 17 of them in shared atoms and nearly all in its first week). **Rejected:** smaller fixes to the sweep (a 1px threshold, dropping motion timing, an inventory of clicks only), since each kept the per-screen scope that grows with the app. Each design-system atom is now one component ("Every design-system atom is one component" in `look.md`), and `tools/specimen.html` shows every component in every variant and class-driven state through `tools/board-check.js`, which also fails a page that logs an error. **Accepted gaps:** a layout slip between two correct components, motion timing and edge-of-window placement at each anchor now reach the DM, not a check. `tools/rig/look.js` rides every rig run as a passive observer (`LOOK:` lines for clipped text, a surface within 8px of the window edge, a covered control, a button or input with no component) and never fails a scenario; it skips the Campaign's cards (they ride the camera) and the dock pane over the toolbar's end.
**Since 2026-12-24** the components page is the catalog ("The gate checks the whole catalog").

### `/commit` runs the gate locally, rig included · `SETTLED` (2026-11-28)
**Reverses** "No rig run is part of this step". `node .claude/commit/gateStamp.js` runs CI's checks on the working files: `npm test`, lint, the size guards, the components page and the blocker set at low priority (about four minutes), then stamps the app's files, and `ship.js` refuses a release whose app files changed since. A red found locally costs about four minutes; a red in CI costs a whole gate (10+ minutes) and reds can chain. CI still runs the same set on the packaged app and every platform. **Rejected:** only lint and unit tests locally, everything else in CI.
**Amended 2026-12-08** by "A release is one CI run, and every gate leg blocks it, the Mac included": the components page runs locally only; unit tests, lint, the guards and the blockers still run in both, the blockers on Windows and Linux.

### Bugs found and fixed with the components · `SHIPPED` (5.22.5, 2026-11-28)
The rail's "Map settings" label stopped wrapping after the move (specificity). A click on a Sounds row hit its ⋯ button because a group-heading rule kept every row name from growing (caught by the `table-session` blocker, proven both ways). The TV live pill's parts shrank instead of overflowing, so it never dropped Fullscreen's word and cut the state text (caught by the observer). The floor-plan file name in Map settings and the Campaign column names lost their letters' tails (`overflow: hidden` became `overflow-x: clip`).

### A cold start in the rig clears both shader caches · `SETTLED` (2026-11-28, BACKLOG 320)
A cold run needs Chromium's cache folders removed from the profile (`GPUCache`, `GrShaderCache`, `ShaderCache`, `Code Cache`, ...) and the NVIDIA driver's own shader cache off (`__GL_SHADER_DISK_CACHE=0`, passed through `rig.restart({ env })` in a one-off probe; the rig carries no such setting); without the second, a "cold" run compiled from the driver's cache. Long frames are read from the page's `long-animation-frame` buffer, counting only the part after the reveal.

### Rig runs take turns and a Linux desktop run is confined in a cgroup · `SETTLED` (2026-11-29)
`run.js` takes `evermist-rig.lock` in the OS temp folder (`host.js` `takeTurn`); a second run prints "waiting for another rig run", a dead holder's lock is taken over, and a run fails after 30 minutes of waiting. `guard-rig.js` reads the process list when its command starts, and npm's `prerig` runs for seconds before `run.js` appears, so two sessions starting together both passed (two runs 4 s apart overlapped); the local gate starts its run from a script the hook never sees. The hook stays as a second barrier. On a Linux desktop every run re-runs itself in `systemd-run --user --scope` (`CPUWeight=idle`, `CPUQuota=400%`, `MemoryHigh=8G`, `IOWeight=10`), flag or not: a nice value does not hold there, because Chromium sets its own threads' priority wherever `RLIMIT_NICE` allows and a desktop with gamemode raises it to 30. A cgroup limit cannot be changed from inside. Cost: blocker set 73 s confined against 74 s, 142 checks pass. **Rejected:** forcing SwiftShader (`--use-gl=angle --use-angle=swiftshader`) to keep the run off the GPU; the app fell to 2 frames a second and the GPU process still took four cores. No priority or cgroup limit bounds GPU use, so a probe at full screen size still loads the card fully until the app's own zoom cost is removed (that fix shipped in 5.24.2).

### The example's blocker keeps only what the packaged app can break · `SETTLED` (2026-11-29)
On the Windows runner the example plays about ten times slower than on the Mac one, and the full example scenario (both languages, about 90 checks) added ten minutes or more to the release gate. `example-map` now opens the example in English and checks what reads from inside the build: the loading window, the map and its 9 rooms, doors, lights and effects, the Bestiary, the fight, the pictures and the music (21 checks, about 7 s here). The Notes window, the links, the TV, the hint and the Russian texts were proven once for 5.24.0 and left the gate, as any build's scenario does. **Rejected:** the Russian half on a second app beside the first, which ran past the per-scenario limit on Windows.

### A release run is capped at 15 minutes · `REVERTED` (2026-11-30)
**Replaced 2026-12-18** by "CI checks only what kills every user, and a noisy machine is rerun by the session" (below). Windows and Linux go public within 20 usual minutes.
Reruns are not counted. Every job in `release.yml`, `gate.yml`, `rig.yml` and `update-proofs.yml` has `timeout-minutes`; the rig takes `--budget <min>` per platform for its first pass (Windows 8, Mac 5, Linux 2) and its one rerun has an allowance outside the 15. `test/ciTimeLimits.test.js` walks the longest `needs` chain and fails past 15 (decide 1, gate-rig 9, land 1, publish 3, cleanup 1). The gate, the rig and the update proofs now start after `decide` without waiting for the unit tests (`verify`), which buys a minute; a red unit test still blocks land. This reverses "the unit tests run first, on one machine".

### Two blocker flakes fixed in the table-session scenario and Music · `SHIPPED` (2026-11-30)
`table-session` step 14 stops at once, naming its precondition, when step 13 left Updates on Manual. Step 4 waits on `!pixiPlayerFogChanging()`: `!viewportDirty && !fogDirty && !fogTransRafId` never holds on the TV, so it ran its full 30 s every run. In Music a duration landing writes into its own row instead of rebuilding the list, because a rebuild under a press lost the click (Windows CI flake, step 3); the same class as the TV setup's lost click of 5.24.4.

### On a Linux desktop the rig is a development tool · `SETTLED` (2026-11-30)
The last-resort rule had two causes. Windows reached the DM's screen, and a set ran on every small change, so each edit
waited minutes in the queue. On a Linux desktop a run now sits on its own virtual screen and in an idle-weight cgroup,
and the DM does not notice it; sets were already refused while building and run only at `/commit`. So on Linux, as in a
cloud session, a run of one scenario or one `--shot` is allowed whenever code cannot answer, as many times as trying
variants needs. **Kept:** no set while building (`guard-rig.js`), one run at a time, nothing the rig reports while
building blocks the work, a fix's scenario is deleted after it runs, a builder's two-run cap (its cause was a chase
after the wrong cause, not the screen), no full-screen probe on the DM's GPU. A Windows desktop keeps the last-resort
rule. **Relaxes** "While building, the rig takes a look, never a set" (2026-10-25) for Linux.

### The rig's first-pass budget warns and never fails · `SETTLED` (2026-12-01, 5.24.7's gate)
5.24.7's Windows gate went past its 8-minute first pass with every check passing: each step ran 1.5-4x slower than on
5.24.6's green run the same evening (table session 324 s against 220 s), while the Mac leg ran the same code at its usual
speed. A check that only says the runner was slow cannot say what broke, so past its budget the rig now prints `SLOW` and a
warning annotation and carries on. The job's `timeout-minutes` and each scenario's 300 s limit still end a run that hangs,
and `test/ciTimeLimits.test.js` still holds the nominal chain to 15 minutes. **Rejected:** raising the budget (a loosened
check), and rerunning the job (a job that ran is never rerun).

### A slow Windows runner never fails a release on time alone · `SETTLED` (2026-12-13, 6.7.0's gate)
**Narrowed 2026-12-18** by the same entry: the Windows job limit is 20 minutes, a cut outside the update proof is a slow runner and is rerun.
6.5.2's and 6.7.0's Windows rig legs passed every check and were cancelled at the job's 17-minute limit: slow runners
took 12-17 minutes where a usual one takes 8-10, and 6.6.0 ran as slow as 6.7.0 side by side. The Windows leg's limit is
now 25 minutes and only stops a hang; each scenario's own limit still abandons one that hangs. The 15-minute run cap
counts a rig leg as its setup and first-pass budget (`test/ciTimeLimits.test.js`), so it still holds on a usual runner.
**Relaxes** "A release run is capped at 15 minutes" for slow runners only.

### The Windows rig runs on two machines, each with 2.5 times its room · `REVERTED` (2026-12-13)
**Reversed 2026-12-18** by the same entry: Windows is one machine again; two come back only if the blocker set returns to CI.
A review of every release run from 2026-11-05 to 2026-12-13 found 46 stops, 8 of them real bugs. A slow Windows runner
caused 12 (10 releases, about 5.4 hours) and came back after each of eight fixes: the leg grew from 4-6 to 7-11 minutes
while its limit stayed, green runs passed the 8-minute budget, and runners of one image differ 2-4x step by step. The
set now runs on "Windows · 1 of 2" (launch, prep, the example, work kept) and "Windows · 2 of 2" (the table session,
about as long as the other four). `test/ciTimeLimits.test.js` fails a rig leg whose limit is under 2.5 times its setup
and budget; a leg that outgrows it gives a scenario to another leg. The installers and update proofs follow the same
rule with their `usual` minutes: the trial of this split saw Windows prove its update in 8 minutes and get cancelled
at its 8-minute limit, every step green. **Reverses** "No sharding" (2026-11-05) for
Windows. **Rejected:** the three Mac legs on one machine. It halves the releases that ship without Mac files (one in
6 now, one in 10-30 then), but runs the Mac steps in a row and the release takes about 15 minutes instead of 11. The DM
picked the 11. **Rejected:** a paid runner with a graphics card (the DM's call: no spend).

### A rig leg cancelled at its limit with no failed check reruns once, unasked · `SETTLED` (2026-12-13)
**Narrowed 2026-12-18** by the same entry: reruns are the session's, up to 3 for Windows and Linux, 10 for Mac.
The DM's yes. 6.7.0 waited overnight for a rerun its runner's speed alone had stopped. `release.md`, "On red", carries
the rule; a second such cancel is a red like any other.

### A new blocker check proves itself three times before it blocks · `REVERTED` (2026-12-13)
**Reversed 2026-12-18** by the same entry: the blocker set is not in CI, `platformrig.yml` is gone, and a check joins the local gate without trials.
The blocker-review and rules-review changes of 2026-11-27 each went red on a new step's first CI run, with the app
working. A new check now runs green three times in a row on `platformrig/<slug>` first (`process.md`).

### A Mac leg GitHub gives no machine colours the run, and `continue-on-error` does not change it · `SETTLED` (2026-12-13)
GitHub's own annotation on such a leg: "The job was not acquired by Runner of type hosted even after multiple attempts",
with "capacity constraints" on macOS arm64; it cancels the leg 15 minutes after it asked. A probe run with a leg marked
`continue-on-error` and cancelled at its limit still ended `cancelled`, so the mark was not kept. The release itself goes
out without the Mac files, as before.

### A click waits for its target's motion to finish · `SETTLED` (2026-12-01, 5.24.7's gate)
5.24.7's Mac gate failed `table-session` step 13: the click on TV setup's Manual tab landed 3px under it, with nine
animations still running. The rig took a target as still once two reads 60 ms apart matched, and a slow runner had laid the
window out with its opening motion not yet started. `user.js` now also waits while any finite animation on the target or a
surface holding it is running or pending, up to the same 5 s. Proven by the blocker set passing with it; the held first frame
was not reproduced on this machine.

### Unit tests guard only what breaks silently · `SETTLED` (2026-12-05)
A unit test guards saving, loading, moving, syncing or parsing the DM's data, a new persisted field and the house rules, plus one test per rare pure-logic case the rig misses. Never text, colours, sizes, constants, trivial paths, code structure or what the DM sees at once. A test that fails on a correct change is deleted, not fixed. A fix is proven both ways with the cheapest check that sees the bug. This ends the habit of adding a test with every fix or feature. In 772 CI runs since June 2026 unit tests caught no app bug after commit; every reported fog bug was found at the table or by the rig. Tests had grown to 3006 (24.6k lines, 39% of app code) because every fix added one and none were removed; writing them, not running them, was the cost. **Rejected:** deleting everything that is not data (too much lost in combat and geometry math), and keeping all tests. The rule lives in `CLAUDE.md` "Testing".

### The suite was cut from 3006 to 1913 tests, checked by mutation · `SETTLED` (2026-12-05)
About 6.5k lines went; 18.1k remain. Each test was classified by three questions: silent data loss, seen in the first minute, checks a result or restates code. Five whole files went: the cursor companion, interface motion, hints, the AI guide text and the screen log. The cut was checked by 2341 one-token breaks over 99 modules, run capped (2 cores, idle priority, memory capped). The old suite caught 1416, the cut suite 1013; of the 405 lost, an independent review found 2 silent data risks (notes import edit time, PDF column split), and those two tests came back, proven both ways. The other 403 were visible, diagnostic or text. The old suite missed 925 of 2341 (40%): test count is not protection. Dropping every "rare case" test too would lose 381 more of the breaks the cut suite catches, so they stay. A one-off run, so the Stryker removal above stands.

### Every unit-test red during work is recorded, and the suite is judged on it · `SETTLED` (2026-12-06)
`record-test-reds.js` (PostToolUse and PostToolUseFailure on Bash) appends each failing test of any `node --test`,
`npm test` or gate run to the main checkout's `.claude/private/test-reds.jsonl`, with `testEdited` when the test
file had uncommitted edits (a red-first proof or a test being written, not a catch). A red that catches a mistake
during work is fixed before CI, so CI history alone could not say whether the 1913 tests earn their place. The
suite is reviewed against the log after a month: a test file whose code changed while it never caught a mistake
goes. **Rejected:** a second, deeper audit now: it costs as much as the first and is still a judgment, not evidence.
**Superseded** (recording route) by "The red log is written by a reporter inside `npm test` and records its own fixes".

### The red log is written by a reporter inside `npm test` and records its own fixes · `SETTLED` (2026-12-11)
The log is `.harness/test-reds.jsonl` in the main checkout; the hook route (`record-test-reds.js`, `.claude/private/test-reds.jsonl`) never fired in desktop sessions and was replaced on 2026-12-07 by a reporter in `npm test`. When a red file later passes in the same worktree the reporter adds a `{fixed: true}` line with `changed` (files changed since the red) and `kind`: `app` when any changed file is outside `test/`, `test` when only tests changed. Open reds wait in `.harness/open-reds.json`. The month review therefore counts a catch as a red followed by an `app` fix, not by reading transcripts. `tools/reds-report.js` (read-only) counts episodes (one per session, worktree and file) as confirmed, test-only, open or legacy, counts catches per file, and lists test files with no catch whose code changed in the window; reds on an edited test, backfilled reds and files in `.harness/test-reds-ignore.json` are not counted. A test that requires a shared module (`fogGeometry.js`) counts as "code changed" whenever that module does, so the quiet list reads "check", not "strike". Single files run as `npm test -- test/x.test.js`; a bare `node --test` loads no reporter and is not logged. **Rejected:** routing the reporter through `NODE_OPTIONS`: it collides with `npm test`'s own reporter flags and reaches the Electron rig. First numbers, 5 days in: 165 lines, 33 episodes in 13 of 133 test files, all legacy; the top files are house-rule tests (`structure`, `houseRules`, `i18nGaps`); 70 files quiet with changed code.

### The local gate runs only the checks a change can break · `SETTLED` (2026-12-11)
`gateStamp.js` always ran the components page and the blocker set, about two minutes of rig on the DM's machine, even for a change to docs, tests or tools that `ship.js` already treats as "the app is untouched". It now reads the changed paths against `main` and runs those two steps only when a path is in `build.files`, under `tools/rig/`, or the components page itself; unit tests, lint and the size guards always run. `--full` forces all. **Rejected:** a flag the session must remember: the DM wants no extra runs, so the default is the narrow one.

### The rig can cap memory and pass a Chromium switch, and a weak-machine probe set the first numbers · `SETTLED` (2026-12-06)
`--memory=<size>` caps the whole Linux run's memory with swap off; `--app-flag=<switch>` hands a Chromium switch to the app (both in the `rig` skill). With a map, its fog and the TV window the app runs in 1.5 GB including the whole harness (the page itself about 15 MB); at 1 GB the run dies at boot, but that includes the harness, so the app's own floor was not isolated. With WebGL removed (`--disable-gpu --disable-software-rasterizer`) the app shows its explaining splash ("A computer that cannot draw WebGL" in `interface.md`). `--disable-webgl` and `--disable-webgl2` change nothing.

### A rig run never makes a sound · `SETTLED` (2026-09-08)
`--mute-audio` at launch in `run.js`, plus `muted` on both decks in a since-deleted music scenario. Two
independent guarantees, because a loud hour-long track out of an unwatched run is the same class
of intrusion as a window appearing on screen. `muted` does not touch `volume`, so a crossfade
stays fully measurable.

### A release waits only for Windows and Linux; the Mac installer follows it · `REVERTED` (2026-12-07, reversed 2026-12-08)
**Reversed** by "A release is one CI run, and every gate leg blocks it, the Mac included": the Mac legs are back in the gate and `mac.yml` is deleted. The components page staying local is unchanged.
Option A after 6.2.0 sat about 1.5 hours on three Mac jobs that never got a runner: cancelled is not red, so nothing
woke the session watching CI. Since 2026-11-27 macOS gave no runner in 5 release runs and the Mac rig failed with the
app fine in 5 more; Windows and Linux never lacked one, and Evermist has no Mac users. The Mac legs left `gate.yml`,
`rig.yml` and `update-proofs.yml` (`tools/mac-update-proof.js` deleted). `mac.yml` ("Mac installer"), dispatched by
publish, builds the Mac installer after the release is public and uploads `latest-mac.yml` last; the next `/release`
names a release without it. `land` runs on every result and goes red whenever `main` stays put, and the rerun guard
leaves land, publish and cleanup out of "ran and failed". The components page left CI: CI keeps only deterministic
copies of the local run (unit tests, lint, the size guards) beside the packaged-app checks, and `ship.js` lints on
every push. **Rejected:** moving the Mac rig and update proof into the late workflow; signing the Mac build.
**Accepted gap:** a broken Mac update ships unseen.

### A release is one CI run, and every gate leg blocks it, the Mac included · `SETTLED` (2026-12-08)
**Partly reversed 2026-12-14** by "The Mac build is never lost": a Mac leg no longer blocks, the Mac files ship when the installer passed, and a separate "Mac files" run is the fallback.
One release is one CI run, named after the release; the separate dispatched "Mac installer" run is rejected and `mac.yml` deleted. Every gate leg that is red, cancelled or skipped stops the release, Mac included: the Mac installer build, the rig blocker set on the Mac and the Mac update proof (`tools/mac-update-proof.js` restored). **One exception:** a Mac leg GitHub gives no machine (not started when the Windows and Linux legs are done) is skipped and the release goes on; a Mac leg that started is waited for and must pass. The Mac files go on the release only when every Mac leg ran and passed; otherwise Mac copies find no update until a release that carries them. **Accepted:** the run stays "in progress" while a skipped Mac leg waits for a machine; when it starts late it sees the release decided and ends green at once, never re-running its checks. The Mac legs run from separate calls (`gate-mac`, `gate-rig-mac`, `update-mac`, input `mac: true`) that nothing `needs`; `land`'s step "Wait for the Mac legs that got a machine" (`tools/check-gate-jobs.js --wait-mac`) decides, its wait outside the 15-minute cap, and the `land-main` queue sits on `land` and `publish` so a waiting leg never holds the next release.

### A flaky blocker fails the gate, and the gate covers `build.files` · `SETTLED` (6.4.1, 2026-12-10)
A blocker that passes only on rerun is red. The gate's size and file checks cover everything `build.files` lists. **Reverses** the pass-as-warning half of "A failed scenario reruns once, and Linux only advises".

### The Mac build is never lost · `REVERTED` (2026-12-14)
**Reversed 2026-12-18** by the same entry: a Mac that fails after Windows and Linux went out has no files for that version; the "Mac files" workflow and its auto-retry are gone.
The Mac legs stay in the release run's Gate under their names, and a Mac leg never blocks Windows or Linux, red or never started. The Mac files ship whenever the Mac installer passed, whatever the Mac rig and update proof did: a release with an unproven Mac build beats a Mac left on an old version. When the installer got no machine or went red, publish starts a separate "Mac files" run (`mac-files.yml`, `workflow_dispatch` with `version`) that builds the installer at the tag through `gate.yml`, uploads the Mac files with the shared `tools/upload-release.js` and checks every `latest*.yml`; it can also be started by hand. **Reverses, for the fallback only,** the 2026-12-08 entry above ("one release = one run"; Mac files only when every Mac leg passed). **Rejected:** a late Mac build inside the same run (GitHub cancels a job queued 15 minutes, so it cannot wait hours); moving the Mac out of the release run entirely. Evidence: 6.9.0's Mac installer and rig passed but the update proof got no machine and the files were dropped; 6.9.1's three Mac legs waited 15 minutes and were cancelled.

### The gate checks the whole catalog · `SETTLED` (2026-12-24)
`tools/specimen.html` is gone: the local gate runs `board-check` on `tools/catalog.html?all`, every view stacked and read in slices, in about seven minutes. Earlier entries that name the components page mean this check.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### CI runs a Components page job · `REVERTED` (2026-11-28, reversed 2026-12-07)
**Reversed** by "A release waits only for Windows and Linux; the Mac installer follows it": the components page is a local check only.
`release.yml` gained a "Components page" job (ubuntu, about 30 s, parallel; `land` needs it) with Noto Sans pinned. The 2026-11-26 reason for keeping the ink check out of CI (a whole-app sweep on a GPU-less runner) does not hold for one page. One platform and one font on purpose: the interface font is the system's, the runner's DejaVu Sans read two specimen rows off that Noto Sans draws level, and a quarter-pixel rule over three fonts would go red on the font.

### A commit runs the scenarios that executed what it changed, and a map says which · `SETTLED` (2026-10-17)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": the coverage map, the local pick and the BLOCK on an unrun `src/` script are gone; /commit runs unit tests, lint and the guards.
CI went red about thirty times in three weeks for two or three real bugs; each red cost twenty minutes
and most were a test still expecting old behaviour or a cheap check nobody ran locally. The local pass
now picks from a map the full CI regression records: V8 precise coverage over CDP, in the DM and Player
windows, says which functions of which `src/` file each scenario called (`tools/rig/coverage.js`). `/commit`
downloads the latest green run's map and covers the changed files greedily by functions reached per
second, capped near ten minutes, at below-normal priority. A changed script no scenario runs blocks the
commit. Stylesheets, `main.js` and `electron/` cannot be recorded (the profiler reads a page), so smoke plus
the header-named scenarios stands in. **Reverses** "picks the scenarios covering what the diff touched" by
reading headers (process ledger, 2026-08-28): headers stay only as the fallback. Declaring coverage by hand
was rejected: it rots the day a module is renamed.

### The local pick has no time cap · `SETTLED` (2026-11-02)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": there is no local pick.
Of the red gates for 4.11.0, 4.14.0, 4.16.0 and 4.18.0, the real failures sat in scenarios the cap left to
CI (4.16.0 needed about 24 minutes and ran 10) or the pick never chose (the claude-grid and claude-fog
"Player heard something" reds, because the diff touched no MCP code; fixed in 4.18.0 with
`lib.claudeHeard`). Two more were CI machines that never booted the app. `/commit` now runs every scenario
the coverage map relates to the change, in the background at low priority. Cost accepted: a large release
takes about 25 minutes locally. **Supersedes** the "capped near ten minutes" clause above; the rest stands.

### The pick also runs scenarios that wrap a changed function or read the shortcut sheet · `SETTLED` (2026-10-23)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": there is no pick.
In 4.8.0, `help-and-about.js` wrapped `sendToPlayer` and read `#shortcut-legend`; the greedy cover skipped
it because other scenarios reached the same functions, and it failed on CI twice on Windows and Mac. The
pick (`tools/rig/pick.js`, `tools/rig-ci.js pick`) now adds every scenario that assigns to a function the
diff changed (`sendToPlayer = function…`, a replace or a wrap), and every scenario that reads
`#shortcut-legend` when a diff line falls inside that element of `index.html`, found by line range. Plain
calls stay with the greedy cover. **Rejected:** matching any mention of a changed name; it picked 40 of 70
scenarios on the 4.8.0 diff. On a replay of that diff the rule adds help-and-about and first-use-path.

### A failed scenario reruns once, and Linux only advises · `SETTLED` (2026-10-17)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": Linux advisory is reversed, Linux blocks (launch only). The flake record and the three-rerun count are gone; the one rerun is for a run whose app never started. A flaky blocker now fails the gate ("A flaky blocker fails the gate").
Most reds were one platform only, and a rerun of the whole gate costs twenty minutes. The rig now reruns a
failed scenario once in a fresh app on a fresh profile. A pass is a flake: a warning, a summary line and a
record the monitor counts, and a scenario that needs three reruns across recent runs is proposed for a fix
or retirement. At most three scenarios rerun per run. Linux, where software GL is the slow and noisy leg,
no longer blocks: its legs are `continue-on-error`, so `land` sees success, and a failure prints a warning
naming the scenario. **Reverses** "A flaky gate is measured on six runners, not rerun" (a rerun answers
nothing): `soak.yml` and `probe.yml` stay for finding why, the rerun is for not stopping a release on it.
**Reverses** "Keeping Mac and Linux as report-only was rejected": that was before the failures were
counted per platform. Windows and Mac still block.

### Windows is dealt six ways · `SETTLED` (2026-10-17)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": there is no sharding.
**Reverses** the four-way split for Windows only: it was the slowest blocking platform, and six jobs cost
nothing on a public repo. Mac stays at four because a free account runs five Mac jobs at once and the
update proof takes one; Linux gains nothing from more. Not eight: four of the thirty reds were the app
failing to start, which more jobs would multiply, so start-up failures are measured first.

### Scenarios are dealt to shards by measured time · `SETTLED` (2026-10-22)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": `rig-deal.js` and `timings.json` are deleted.
**Supersedes** dealing by name, a fixed slow list first and then every Nth, which once put transfer, maps,
grid, backup and boot on one shard. `tools/rig-deal.js` deals each platform's scenarios longest-first into
the lightest shard from `tools/rig/timings.json`; ties break by name so every shard computes the same split,
and a scenario with no recorded time costs the median, so a new file needs no edit. The timings are
refreshed by hand from a run's `rig-coverage-map` artifact (`node tools/rig-deal.js refresh`), never
automatically: stale times cost balance, never coverage. Expected slowest shard: Windows 731 s to 504 s,
Mac 656 s to 442 s, Linux 1188 s to 1064 s. Linux stays at four shards and gains little, since software GL
is its time on every shard; more Linux jobs stays rejected (above).

### The gate runs on all three platforms, split four ways · `SETTLED` (2026-09-28)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": the split is gone; Linux runs `launch` only, so the `playback` exclusion is moot.
The rig had only ever driven the Windows build, so a Mac or Linux break reached users unseen. Mac
and Linux joined the gate after two clean runs in a row; the random failures on the way were rig
waits that read a state once while the app was still recovering, fixed with polls. Each platform's
regression is dealt four ways by name, which took the slowest platform from 34 minutes to 10.
Linux leaves `playback` out: a runner with no GPU stalls its own video twice a second, and every
point fix there moved the failure to the next check. Windows and Mac still run it. Keeping Mac and
Linux as report-only was rejected once the failures were measured and found to be rig faults.

### Mutation targets are named, never numbered · `REVERTED` (2026-09-08, removed 2026-11-15)
Stryker itself was removed in 5.14.1, see "Stryker mutation testing was removed". What follows is why it was once shaped this way.
`stryker.conf.json` listed line ranges, and every edit above one moved it while nothing checked
it - so a run still reported a score, for whatever code had since slid into those lines. Checked a
month later, ten of the twelve ranges straddled a function boundary and four exported kernels were
not covered at all. The config is now `stryker.conf.js`, and `tools/mutation-targets.js` holds the
FUNCTION NAMES and reads each span out of the source at load time. A rename throws there rather
than being skipped, `test/mutationTargets.test.js` catches the same drift without running Stryker,
and the two hex helpers stay in the list because `deriveFogColors` reaches them.

### Two labels, because "proven" is a claim about a run · `SETTLED` (2026-09-19)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": the `RED ON` / `RED BY DESIGN` counting and prove-on-touch are dropped; a new check is still proven red once.
289 criteria, and nothing recorded which had ever been watched failing. A single "proven" label
would have been a lie on 272 of them, and the register exists to be trusted. So there are two:
`RED ON: <the edit> — <date>` where someone broke the app and watched that criterion go red, and
`RED BY DESIGN: written against the fix, never re-proved` everywhere else. `RED ON` names the
EDIT rather than the date, so anyone can run it again in a minute and a rename makes it visibly
wrong. Converting one to the other is the only thing that moves the count.

### A Linux run starts the app with SwiftShader, and the software note is put away at boot · `SETTLED` (2026-12-06, BACKLOG 334)
The app's no-WebGL restart with `--enable-unsafe-swiftshader` is a new process the rig cannot follow, so `run.js` keeps passing the switch on Linux; the restart is proven by a one-off script on the hidden screen. On a software start (every CI runner) the boot clicks the note's Got it with real input; `EVERMIST_RIG_KEEP_GPU_NOTE=1` leaves it up. The rig's observer found the hint standing under the note, which is why a hint now steps aside. `win-update-proof.js` finds the DM page again when it goes mid-step while a copy runs (the no-WebGL restart, or a socket that closed with the app up), says which in a NOTE, and fails when no copy runs.

### A flaky gate is measured on six runners, not rerun · `SETTLED` (2026-09-27)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": `soak.yml` and `probe.yml` are deleted; a flaky blocker is rewritten or deleted the same day.
Reds that passed on a rerun had cost several releases, and each left only its FAIL line, because
the rig writes under a temp folder the job discards. The gate now uploads the logs and screenshots
of a red run, and `soak.yml` drives one build through the suite six times in parallel. A rerun
answers nothing; six runs of the same build tell a flaky scenario from a broken one. The first
soak ran green six times out of six.

### The Linux rig leaves the release's blocking path · `SETTLED` (2026-10-23)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": Linux blocks again, and `gate-linux` is merged into `gate-rig`.
Software GL made Linux the slowest rig leg by about ten minutes, and its red never blocked, so the
landing waited for nothing. `release.yml` calls `gate.yml` with `skip-linux: true`, and the Linux rig
runs as its own job, `gate-linux`, which `land`, `publish` and `cleanup` do not need. Linux's installer
build still blocks, since publish uploads its AppImage. The rig matrix and shard dealing live once in
`rig.yml`, called by both workflows so the two cannot drift; the coverage and flake report is
`rig-report.yml`, after the last rig job. A push to `platformrig/**` runs `gate.yml` alone, Linux
included. Trap: putting `gate-linux` in a `needs` of a blocking job makes it block again.
The `skip-linux` structure here is **superseded** by "The Windows and Mac rig runs from release.yml"
below; the Linux leg still never blocks.

### The Windows and Mac rig runs from release.yml, and every CI job is named for what it does · `SETTLED` (2026-10-24)
**Reversed 2026-11-05** by "The release gate is a small blocker set, and the full regression set is gone": the legs are now "Gate / Windows", "Gate / Mac" and "Gate / Linux", with no shard counts or Warn only tag.
A rig shard called through `gate.yml` showed two levels deep. The Windows and Mac rig now sits in its
own `release.yml` job, `gate-rig`, shown as "Gate", so a shard reads "Gate / <Platform> · N of M" and
every Linux shard adds " · Warn only" as a trailing tag, since brackets carry a platform everywhere
else. `gate.yml` builds the installers only and its `skip-linux` input is gone; a push to
`platformrig/**` runs `.github/workflows/platformrig.yml`, and releases no longer show two skipped
"platformrig only" rows. Nothing on the land path needs `gate-linux`. Job names are instructions
("Check version, branch and notes", "Prove updates", "Publish the release"), except two names for
things, "Unit tests and lint" and "Size guards".

### A gate job that never got a machine reruns by itself, at most twice · `REVERTED` (2026-11-23)
Reversed 2026-11-27: `rerun-unstarted.yml` is deleted; see "The Actions list shows one row per version; the session watching CI reruns a job that never got a machine". Release 5.20.0's two Mac jobs (`Gate / Mac`, `Gate / Build installer (Mac)`) were cancelled after 15 minutes with no step run, annotated "The job was not acquired by Runner of type hosted even after multiple attempts", while GitHub was short of macOS arm64 runners. A manual `gh run rerun --failed` got runners within minutes and the release landed. `rerun-unstarted.yml` now does that rerun: when a Build & Release run ends in `failure` and every red job has no steps and no runner, it waits five minutes per attempt, checks that nobody reran the run and the branch still points at the same commit, and reruns the failed jobs. It stops after attempt 3. One job that ran and failed means no rerun, so a real red stays red, and a run the DM cancelled is never touched. Mac keeps blocking. Proven on 5.20.0's real job lists: attempt 1 is rerun, attempt 1 with one Windows leg turned into a real failure is not. Not proven: a live capacity failure, since `workflow_run` acts only from main.
**Rejected:** a rerun step inside `release.yml`, since a run still in progress cannot be rerun; rerunning any non-success job, which would retry real failures.

### design-sweep's ink check is a local tool, never in CI · `REVERTED` (2026-11-26, reversed 2026-11-28)
**Reversed** by "CI runs a Components page job".
`design-sweep` judges rows on 4x screenshots averaged over four layout offsets, and `guard-board.js` runs `tools/board-check.js` on every board that links `src/css/`, refusing a misaligned one (an option showing today's look carries `data-as-is`). CI ships a working app; the sweep keeps misaligned rows from reaching the DM, so it stays out of CI.

### The design sweep runs at `/commit`, once per release · `REVERTED` (2026-11-27, reversed 2026-11-28)
**Reversed** by "The design sweep is deleted; the components page replaces it".
**Reverses** "The design sweep runs in CI as a trial" (`process.md`, the same day). CI exists to stop an app nobody
can use, and a misaligned row is no such fault; on a runner with no graphics card the sweep covered 10 of 52
surfaces in 13 minutes. Running it at the end of every build was rejected too: it slows the variants the DM wants
fast. `/commit` runs it once on a release that changes the app, about four minutes here, and a clean run stamps
the app's files (`sweepStamp.js`); `ship.js` refuses a release whose files changed since.

### The design sweep reuses clean ink prints instead of choosing screens · `REVERTED` (2026-11-27, reversed 2026-11-28)
**Reversed** by "The design sweep is deleted; the components page replaces it".
The sweep still opens every inventory entry in every state, but a state whose ink print (the aligned rows with each
item's box, letters and colour, its paint and pseudo-elements, the reader's own code) matches one that read clean
is not shot again. Clean prints sit in the main checkout's `.claude/commit/runs/sweep-ink-clean.json`, shared by
every worktree; `DS_FULL=1` shoots every row. A run with nothing changed fell from 3 min 45 s to about 1 minute.
**Rejected:** choosing screens from the files a release changed: 32 of 45 app releases touched `ru.js` and 36 of 45
a shared file, so nearly all would check everything, and a shared file can break a screen no list names.
**Rejected on product grounds:** leaving a fault on an untouched screen unfixed or listed; each release fixes
everything the sweep finds. Fixed 250 ms and 150 ms pauses gave way to the animations' own `finished` promises and
two frames; Chromium's `optimizeForSpeed` gained little. A surface seen late opens twice more and is judged on the
middle time (a slow load delays one open; a truly slow surface is late every time), and each budget carries one
frame for the reading. The exit is read on every frame for up to a second, for surfaces that close on the next
render. Known gaps: the TV setup window's screen-picker label is unmeasured, and two states (filter-list "ticked",
fight "defeated fold") are shot every run.

### The fit pass lives in the design sweep, not in CI · `REVERTED` (2026-11-27, reversed 2026-11-28)
**Reversed** by "The design sweep is deleted; the components page replaces it"; `LOOK:` lines from `tools/rig/look.js` now report a surface within 8px of the window edge.
`design-sweep` gained a fit pass (`tools/rig/fit.js`) that opens every inventory entry in a 1024x640 window, with movable anchors at nine spots, and fails a surface within 8px of or past a window edge, a control off screen or covered with no scroll to reach it, a surface that does not return inside after the window shrinks to 820x440, and (with a `DS_FIT_BASE` file) a surface opened mid-window that moved from where it stood before. Old code: 133 faults; new: 0. It stays out of the CI blocker set to keep CI time down; `DS_FIT=only` runs it alone and does not stamp the sweep. **Rig traps:** `run.js` drops a failed first attempt's `rig.note` lines on rerun, so a detail rides in the failed check's message; on Linux Wayland TV setup offers no screen list, so a real click cannot reach it.

### Load is measured by a standalone probe the DM mails, not by the app or CI · `SETTLED` (2026-12-14)
A zip the DM sends by hand to people with weak machines (unzip, double-click `Замер.cmd`, or `zamer.sh` on Mac and Linux) runs `tools/loadprobe/` under the installed Evermist's own binary as Node and writes one plain-text report. It is not inside the app and not in CI: the numbers that matter come from other people's hardware. It drives the app's own page functions, so a big update can break one step (the probe reports that step and goes on); it is re-run on the newest release before each mailing.

### The rig intercepts native file pickers · `SETTLED` (6.15.3, BACKLOG 375)
`watch()` in `tools/rig/cdp.js` sets `Page.setInterceptFileChooserDialog` on every page it watches, and a session counts `Page.fileChooserOpened` as `fileChoosers`. On Linux a picker opens through the desktop portal on the DM's real screen, outside the rig's hidden display, and a probe did put one there.

### Minimum requirements need a real weak machine for the graphics part · `SETTLED` (2026-12-14)
A capped sandbox sets memory and core count exactly and core speed roughly, but no OS gives one program a slice of a GPU, and locking clocks is whole-machine and still far faster than integrated graphics. So the DM's-PC sandbox only brackets a weak laptop: software drawing is the pessimistic end, the real GPU the optimistic one. Rejected: emulating integrated graphics on the DM's PC; paid GPU cloud runners. So far: with no GPU (software drawing, Windows CI, the sandbox) the app falls to 1-4 frames a second once the TV opens; with a real GPU, two slow cores hold the 30 fps cap on every step; memory at the last step is about 2-2.7 GB summed working set, 1-1.9 GB private.

### The probe's DM-PC mode runs only on the rig's hidden screen, in an office-laptop scope · `SETTLED` (2026-12-14)
`tools/loadprobe/dmpc.js` takes the rig's lock and hidden KWin, and runs in a systemd scope (4 cores with SMT siblings at a 200% quota, 5 GB, a background browser with saved pages and a PDF). This lifts the usual 2-core, no-GPU cap for the probe's test runs only. Chromium moves itself into its own systemd scope through the session bus and escapes limits, so dmpc gives the app no session bus. The hidden KWin dies about one run in three while the background browser opens; dmpc then stops cleanly.

### "Mac files" starts its next try itself when GitHub gives it no machine · `SETTLED` (2026-12-14)
The DM's order. Since 2026-11-18 GitHub has run short of macOS arm64 machines for `macos-15` and `macos-26` alike (actions/runner-images#15291): a Mac job that waits 15 minutes is cancelled with "The job was not acquired by Runner of type hosted even after multiple attempts", and GitHub never reruns it. 34 Mac jobs were lost that way by 2026-12-14, 9 of 13 that day, and the "Mac files" run for 6.9.1 needed a hand rerun. Now the run's `again` job starts a new "Mac files" run for the same version when the installer got no machine, up to six runs in all; a red build is not retried. Each lost try is its own red row, an exception to "The Actions list shows one row per version": a run cannot rerun itself while in progress. **Rejected:** moving the Mac jobs to `macos-26` (same machines, same shortage; on it from 2026-11-05 to 2026-11-20 every Mac job passed at the same speed, so it stays the move before macOS 15's deprecation on 2027-08-02); running the three Mac jobs one after another (they never compete: three jobs against a limit of five).
