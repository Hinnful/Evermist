# Decisions - storage, packaging and the shell

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about **how the app stores its
data, builds its installers, and ships a release** - `localStorage` and the scene store, the
Electron packaging traps, and the release pipeline - and why it held.

The rules that bind while editing this area are in [CLAUDE.md](../../CLAUDE.md); how the
pipeline works today is in [ARCHITECTURE.md](../ARCHITECTURE.md).

Status tags and the paragraph budget: see the main ledger's header.

---

### Cancel in the progress window, and what each stop leaves · `SETTLED` (2026-10-07)
Item 151. The progress window's Cancel always asks first (Stop or Keep going), so a stray click
costs nothing. A stopped import leaves the library as it was: the scenes it
added and the map files it wrote are deleted, the scenes it matched are put back, and the backup's fights and module text are never
offered, since a stop usually means the wrong file was picked. A stopped batch import keeps the
maps already in, because each is complete on its own. A stopped backup deletes its half-written
zip. A stopped shrink imports nothing. Steps of a few seconds carry no Cancel. Stop is the
question's primary button, not a destructive one, because only a restore's stop deletes anything.

### `.gitattributes` declares `eol=lf`, checked against what is already committed · `SETTLED` (2026-09-22)
A script that reads a checked-out CRLF file and writes it back CRLF can leave a third line ending
behind if the read already saw one added by a mismatched local git config. The object store
already holds LF only - `core.autocrlf` converts to CRLF on checkout - so `eol=lf` matches what
is committed rather than rewriting it; `git diff --stat` confirmed no file changed. Binary assets
(`.png`, `.gif`, `.jpg`, `.ico`) are declared explicitly, and `.svg` is marked `-text`.

### The in-app changelog is derived from release commits · `SETTLED` (2026-09-12)
`tools/build-changelog.js` reads every `<version> - <note>` commit subject and its body into
`src/ui/changelogData.js`, which the What's new panel renders. A hand-kept `CHANGELOG.md` was
rejected: the release notes on GitHub are already the commit message verbatim, and a second copy
written by hand drifts from it with nothing to catch the drift. A Markdown file parsed at runtime
was rejected too - `fetch()` of a local file is blocked on `file://`, so a generated `<script>`
global is the only shape that needs no parser and no network.

The generator runs AFTER the version-bump commit and the commit is amended, because the newest
entry is that commit's own message.

### The update toast is the DM window's alone · `SETTLED` (2026-09-12)
A two-column pane is an `<iframe>` of the same page with `isPlayer` false, so `initUpdater` runs
in all three documents and they share one `localStorage`. Without the `isPane` guard a toast lands
over a map column and the record of the version last run is consumed there, leaving the DM window
silent. The toast also sits above the shortcut legend rather than on the floor-plan notice strip:
an update arrives whenever it arrives, and the legend's dimmer would otherwise swallow the click
that installs it.

### No frameworks, no bundler, no build step · `SETTLED`
Plain JavaScript in `<script>` tags, because the app has to run straight off the local
filesystem. That single requirement is also why ES modules are banned: `import`/`export` do not
work on `file://`. A build step would buy nothing an offline single-page app needs, and it would
put a compile between an edit and seeing the result on the TV.

The corollary that needed a hook rather than a rule: the entry script was once a 2400-line blob,
and `guard-blob.js` blocking any edit that grows it is the only reason the code now lives in
`src/`.

### A backup names a map it could not find, and still goes out · `SETTLED` (2026-09-08)
A scene whose video file has been moved or deleted still holds a full record, so the export wrote
its metadata and skipped the file: the zip looked complete and the scene came back unopenable,
with the failure surfacing on its first open as a missing-file error. Refusing the whole export
over one absent clip was rejected - it costs the DM every other scene for a fault in one. The
export reports the names instead and finishes, and the restore no longer writes a `mapPath` for
a scene the zip carried no file for. A since-deleted backup scenario proved both sides.

### A vendored library is pinned exactly and checked against its copy · `SETTLED` (2026-09-08)
What runs is the file in `lib/`; the devDependency only records which version it came from.
`pixi.js` sat on a caret, so an `npm install` could put a different version in the tree while
the app kept running the vendored one, and nothing compared them. It is pinned to `7.4.3` now,
matching how `polygon-clipping` was already handled, and a packaging test reads the version
banner out of `lib/pixi.min.js` and fails when the two disagree.

### `File.path` is gone and must never come back · `SETTLED`
Electron 32 removed it. The renderer was still passing `file.path` to `saveVideoFile`, so
main got `undefined`, `fs.stat` threw, and because the `await` had no try/catch the rejection
stranded the progress overlay forever. Broken in every release from 1.4.4 through 1.6.0, and
unnoticed because existing video scenes load from disk and never touch it. The same removal
silently broke zip restore, which alerted "needs the desktop app" while running in the
desktop app. Use `webUtils.getPathForFile`, called in the **preload**, not the renderer.

**A failed save must never leave the progress overlay up.** The hang was worse than the
failure.

### `npm start` cannot see the packaging bug class · `SETTLED`
Dev was green while the built `.exe` died on "Setting up fake worker failed": pdf.js derives
its fake-worker path from `GlobalWorkerOptions.workerSrc`, and left unset it guesses the
non-minified worker, which the build filter did not ship. Two more of the same family: ESM
does not go through Electron's asar redirect, and pdfjs-dist drags a 37MB optional native
canvas binding that text extraction never touches. **The check that catches all of it:
`npx electron-builder --win --dir`, then run the real `.exe`.**

### Backwards-compat migration layer · `REJECTED`
Export/Import already covers cross-release transfer. The guard that replaces it: don't break
Export/Import.

### GPU-direct video texture (epic task 3) · `REJECTED`
Display-sizing is a prerequisite of that path, not a benefit; once the source is
display-sized, the simple path is already cheap. It also drops high-res DA exports and
re-trips TDR. Only revisit if a measured video frame-time problem survives display-sizing.

### Proxy auto-shrink-on-import · `REOPENED` → `SETTLED` (2026-08-13)
Parked on three costs: a bundled encoder's weight, its licensing, and a slow "preparing your
map" wait. **Two of the three were wrong.** `MediaRecorder` is already in Chromium and emits a
playable MP4 with no muxer to write, so nothing is bundled and nothing is licensed. The third
cost is real and was accepted: conversion runs at realtime, measured at 34.4s for a 30s
6150×2850 export.
Binding details. The codec string must be H.264 **High 5.1 or 5.2** (`avc1.640033` /
`avc1.640034`) - a lower level caps resolution below the box and `MediaRecorder` rejects it
outright, and there is no hardware VP9 encoder to use instead. Frames are paced at
`playbackRate = 1` through `requestVideoFrameCallback` and `captureStream(0)` +
`requestFrame()`: faster-than-realtime harvesting drops most frames and writes wrong duration
metadata, which on a looping map is wrong playback speed. Measured output drift, paced: 0.5%.
A source recorded BY `MediaRecorder` as WebM has no reliable duration of its own and cannot be
used to check this - the first attempt to measure it reported 1.6s for six seconds of wall clock.

### Compression is a setting, not a per-import question · `SETTLED` (2026-08-13)
Three shapes were built. An automatic shrink with a toggle went first and was rejected: the box
is a guess about hardware, and on a strong machine the re-encode is a one-way loss for nothing.
A `confirmDialog` per import replaced it, then remembered the answer for the rest of the app
run - **rejected as the worst of both**, because an answer the app remembers is a setting
however it was obtained, and it reads as a question while behaving as hidden state. The shape
that held: one persistent switch, applied silently to every import, **off by default** so
nothing destructive happens until it is asked for. Arming it explains itself once per run
through `messageDialog` - a statement, not a question.
Two traps for anything else built on this path. `#map-progress` sits at z-index 10000 and
`confirmDialog` at 620, so an overlay raised before a dialog buries it and the app looks hung
with no way to answer; the progress bar therefore goes up from `onStart`, after the decision.
And a map already inside the box must not be re-encoded at all - it costs a generation of
quality and a realtime wait for no memory saved.

### The switch became a size, and 4K is the largest · `SETTLED` (2026-09-27)
The setting picks a box - Off, 1080p, 2K (2560×1440), 4K - because a weak laptop wants less than
4K and one fixed box served nobody below it. **8K was dropped**: the High 5.1 encoder caps at
4096 wide, and a machine that plays 8K leaves compression off. It stays in the scene library
header beside Add maps, because it acts at import; a Player-tab row was drawn and rejected, since
that tab holds settings for the TV. 4K keeps the stored `'1'` the switch wrote, so a rollback
still reads 4K as on and the smaller sizes as off, which fails safe.

### The shrink's bitrate buys quality per pixel, not just size · `SETTLED` (moved out of state.js 2026-08-30)
`MAP_CONVERT_BITRATE` in `state.js` is a one-line tunable and 15 Mbps is not arbitrary. Inside the
3840×2160 box that is ~0.073 bits per pixel against the source exports' ~0.051, so quality per
pixel improves even after H.264's deficit against VP9. Lowering it is what would make the shrink
read as a loss.

### Auto-drawn rooms scale onto the loaded map · `SETTLED` (2026-08-13)
`vttPlan.js` multiplies grid squares by the plan's own `pixels_per_grid` and has no map-width
term anywhere, so its coordinates are in the pixel space of the export the plan was written
beside. Invisible while the map on screen IS that export, and wrong the moment it is not: a
6150→3840 shrink put every room 1.6× too large.
Fixed self-correctingly rather than by threading a stored factor. `vttDerivePlan` additionally
returns the plan's own declared pixel size (`resolution.map_size` × `pixels_per_grid`), and
`applyPlanToScene` scales by `mapWidth / srcW` through `vttScaleRooms`. That fixes the import
path and the attach-a-plan-later path with one rule, and corrects any resolution mismatch
rather than only this one. The scale is **uniform and positive on width alone**: winding is what
classifies a face as a room and a uniform positive scale cannot flip it, while scaling the axes
independently would shear a plan whose aspect disagrees - a wrong answer that still looks right.
An absent `map_size` yields 0 and scales by 1, so a plan beside its own export is untouched.

### The grid belongs to the scene, and an import inherits its look but not its fit · `SETTLED` (2026-08-14)
Reported as "grid settings are shared between the scenes". Two mechanisms, and only the second was
what the report described. Every grid slider already persisted, because `scheduleAutoSync` calls
`scheduleAutoSave` itself - but **Grid Reset called neither**, so a reset came back at the old
size on the next switch and never reached the Player at all. Every grid control now ends in one
`commitGridChange()` (`grid.js`): render, Player push, scene save. A control that ends any other
way is one whose value does not survive a switch.
The second was `createNewScene` capturing the live grid, so ten imports in a row all inherited
whatever was on screen. Both extremes were rejected: inheriting everything IS the reported bug,
and resetting everything discards a look dialled in over a session. The split that held is
**look versus fit** - colour, opacity, thickness, type and on/off carry over because they are
preferences; cell size and offset reset, because they describe the map that just left the screen.

### Importing a folder of maps is one sequential loop that owns its own reporting · `SETTLED` (2026-08-14)
The loop lives in `mapImport.js` (`importMapFiles`), never a second one in the drop handler.
The trap that makes this bigger than it looks: `createNewScene` used to return before the map had
loaded, because both loaders are callback-based, so a naive `await` in a loop started the second
import mid-`cleanupVideo`. It now resolves from inside `onLoaded` **and settles on every failure
exit** - five of them, counting the two that used to return silently and anything the save path
throws. Missing one hangs the whole batch on a promise that never settles, with the progress
overlay up, which is worse than the failure.
Reporting is the batch's, not each map's: passing a failure callback to `loadMapFromFile` /
`loadVideoFromFile` suppresses their own dialog, so an unattended run cannot stop to ask about one
bad file. Failures arrive as one summary **after** the overlay is down (z-index 10000 against the
dialog's 620). Each map still raises and lowers its own overlay, carrying a batch label prefix, so
the overlay is never held up across a run. A `.zip` alone still restores; one inside a
multi-file selection imports nothing and is named, because restore appends and asks questions.

### The DM holds no map sprite for an animated map · `SETTLED` (2026-08-13)
`pixiHideMap` only sets `visible = false`, so the frame-0 texture built for an animated map
stayed resident on the GPU for the whole scene - and the DM's map is a CSS-composited DOM
`<video>`, so it never drew. The only path that could re-show it runs from `cleanupVideo`, i.e.
during teardown. Roughly 60MB on a 6150-wide map, 27MB once compression shrinks it.
`bindVideoFrameTexture` now calls `pixiClearMap` on the DM and keeps the Player's sprite, which
IS how that view draws. **Clearing is not the same as skipping the upload:** still → animated
has to destroy the outgoing sprite, or the previous map stays on the layer under the video.
Removed alongside it: `mapDirty`, written in two places and consumed by none, and the
`requestVideoFrameCallback` rAF fallback, unreachable on any engine this app runs on.
**`USE_DISPLAY_SIZING`'s else branch was NOT dead and stays.** It reads as a rollback path but
it is the only sizing available before `displayInfo` arrives, which is every startup; without
it an early-loaded map gets a full-resolution texture. Only the always-true lever was removed.

### Single-load on scene creation · `WON'T FIX` (noted)
Drop/replace loads the map twice. Rerouting through `switchScene` exists because the direct
path produced broken PixiJS fog and video. It works, it is just wasteful, and changing it
carries regression risk.

### The portable `evermist-data` folder moves to a per-user location · `SETTLED` (2026-08-06)
The Windows portable build writes its data beside the `.exe` so the whole folder can be copied
to another machine. In practice that never happens: transfer goes through Export to a zip,
which is the supported path and the only one that survives a version change. What the folder
does do is sit next to the app in plain sight, looking like clutter a user might delete or be
alarmed by. The copyable-folder benefit is theoretical and the cost is visible on every
desktop, so the data moves to the OS per-user location mac and Linux already use.

### Releases are unsigned, and upload via `softprops`, not electron-builder · `SETTLED`
electron-builder's own publisher only uploads to *draft* releases, so creating the release as
published via the web UI made it silently skip the upload: the build went green with no
installers attached. Unsigned is a deliberate cost choice; `CSC_IDENTITY_AUTO_DISCOVERY=false`
is required or the mac build fails hunting for an identity.

### Free signing through SignPath Foundation · `REJECTED` (2026-12-06, BACKLOG 331)
SignPath Foundation signs open-source Windows builds for free, which reopened the cost call above. Its terms require a
person to approve every release-signing request (signpath.org/terms), and the request exists only after CI has built the
installer, so each release would wait mid-pipeline on a second human click after the DM's yes on the notes, and fail at
the action's 10-minute wait if nobody clicks. Approving through its API from CI breaks those terms. A signed installer is
still flagged by SmartScreen until reputation builds, and the Foundation asks executables for a verifiable reputation it
does not size. Rejected on product grounds: one human gate per release stays.

### The release is a draft until every file is verified up · `SETTLED` (2026-09-17)
`uploads.github.com` returned 500 on the three 100MB+ installers for an hour and a half, through
the action and through `gh` alike, while the small `.yml` and `.blockmap` files went up fine. The
action uploads all eight files at once and never retries, so one server error took 2.13.0 down
with it and left a half-filled release page behind.

Files now go up one at a time, five attempts each with a growing wait, and the release stays a
draft until every uploaded size matches the file on disk. A release that cannot be completed is
invisible instead of broken: no tag, no page, and installed copies stay on the last version.
Sizes are compared rather than the upload's exit code trusted, because GitHub accepting a
truncated asset is exactly what electron-updater would choke on.

### Windows ships an installer, and portable was dropped rather than kept beside it · `SETTLED` (2026-09-07)
A portable build extracts to a temp directory and cannot replace itself, so self-updating needed an
NSIS target. Shipping both was rejected: the change exists to remove a download step, and two
Windows files on a release page reintroduce the choice it set out to remove. Migration costs
nothing, because `userData` already sits in the OS per-user location and an install finds the
library that is already there.

macOS was excluded here and takes its own path since 3.4.5; see the entry below. A copy that cannot
update itself still gets a link to the releases page rather than silence: a platform told nothing
cannot tell an up-to-date install from an abandoned one.

The update line shows nothing on error. Being offline is the usual failure and nothing can be done
about it from beside the table, so a dialog would be noise on a screen next to players.

### The Mac updates by swapping its own bundle · `SETTLED` (2026-09-27)
**Amended 2026-12-08** by "A release is one CI run, and every gate leg blocks it, the Mac included" (testing-and-the-rig.md): the Mac update proof runs again for every release that has a Mac machine.
Squirrel, which electron-updater hands a Mac install to, verifies a paid Apple signature, and paying
for one was ruled out. The app reads the same `latest-mac.yml`, downloads the zip itself and checks
its sha512, and a detached shell swaps the bundle once the process exits, restoring the old copy if
the new one fails to land. A file the app writes carries no quarantine mark, so Gatekeeper asks only
on the first install. The swap needs a writable folder, which is why a copy outside Applications is
offered the move first. `update-proofs.yml` proves it on a real Mac for every release, walking an
installed copy back to an older build and forward again, served from a local feed.

### A release that goes wrong is pulled, not patched forward · `SETTLED` (2026-09-08)
The obvious recovery from a bad release is `git revert`, and it does nothing. `electron-updater`
serves whatever the newest release is, so the bad installer keeps being offered and a revert just
publishes another version on top of it.

So `allowDowngrade` is on in `electron/updates.js`, and recovery is deleting the release and its tag. The
previous release becomes newest and installed copies - including the ones already sitting on the
bad version - are offered the older one through the same Restart button. Without the flag
`electron-updater` refuses to go backwards and those copies have no way home but a manual
reinstall. `/rollback` is the procedure, because the wrong first move is the intuitive one.

Two things were considered for limiting blast radius and dropped. **Publishing as a pre-release
and promoting after a soak** would have made the author the only exposed user for two days, and
it needed either a second hand gesture or a timer that promotes builds nobody played on. Neither
fits a workflow whose whole point is one human gate. **Holding minors and majors for approval**
is the same objection.

### The gate runs before `main`, not on it · `SETTLED` (2026-09-11)
Releasing on a push to `main` meant a change that failed the gate was already on `main` when the
failure was read. Nothing public was created, so the release rule held, yet the commit list
carried the failure and the next shipping change inherited a red branch.

`main` is now protected and takes no push from anyone, the repo owner included. A change goes to
a `release/**` or `change/**` branch with a pull request; the workflow fires on those prefixes
only, and its `land` job fast-forwards `main` once the gate is green.

**The landing is a fast-forward and must stay one.** A merge, squash or rebase mints a new commit,
and `main` would then carry a tree no gate ever drove. The protected check is the workflow's own
"Unit tests and lint" job (`verify`), not a separate workflow, because `land` depends on it and can
therefore never push before it has reported.

Rejected: keeping every attempt on `main` and bumping the version per retry. It burns numbers
nobody can install and puts the failures back where they were.

### One version is one commit · `SETTLED` (2026-09-11)
A red gate used to be fixed by a commit on top of the version bump. That splits one release across
several commits: the commit naming the version keeps the red gate, the fix below it reads green,
and the publisher - which read `git log -1` - shipped the fix's message as the release notes.

The fix now amends the version commit and force-pushes the branch. The publisher reads the title
and body off the commit that SET the version, found by the commit that added that version string
to `package.json`, so a stray commit on top can no longer become the public notes.

The open pull request keeps every failed attempt's checks on its own page, which is the audit
trail the branch would otherwise lose to the force-push.

### The staging branch is deleted after it lands, never before · `SETTLED` (2026-09-11)
A branch outlives its change: `land` fast-forwards `main` onto it and nothing ever removes it, so
the branch list grows one dead entry per release. A `cleanup` job now deletes it.

It runs last, after `publish`, because `publish` checks out the branch ref to read the release
notes off it. It refuses unless `land` succeeded, which is what keeps a red gate's branch alive for
the amend that follows. And it never fails the run: the release is already public by the time it
runs, and a red cross on a shipped version reads as a broken release.

The branch name reaches the script through the environment, not a `${{ }}` substitution into the
shell body, which a quote in a ref name would end.

### The tag is created last, not first · `SETTLED` (2026-09-08)
Three shapes were drawn. Tagging by hand and gating before upload leaves a live release page with
no installers on it when the gate goes red. Publishing to a draft and promoting by hand puts the
tag public before anything is checked. What ships: the workflow creates the tag as a side effect
of creating the release, in the last job. A red gate therefore leaves no tag, no page and no
assets, which is the only shape where nothing public precedes green.

`.github/check-version.js` was deleted with this. It compared a pushed tag against `package.json`,
and the tag is now derived from `package.json` rather than compared to it.

### Room pictures are copied into the gallery, never moved · `SETTLED` (2026-10-16)
The first start of the gallery copies every room's pictures into its own database once, under their ids, and leaves
each scene's `pictureBlobs` and its rooms' `pictures` in place, so the previous release still shows them. A restore
copies the restored scenes' room pictures in the same way, because an old backup holds no other copy. The cost,
accepted as small: a picture removed from the gallery returns if a backup holding it is restored.

### Dependencies moved within the CommonJS main process; Electron 45 waits · `SETTLED` (2026-10-27)
Electron 43.2 to 43.8.3 (same major, security patches), electron-builder 26.18, electron-updater 6.8.11, eslint 10 with
espree 11 (eslint 9 is out of support), and `npm audit fix`. archiver went 5 to 7, not 8: 8 is ESM-only and cannot be
required from the CommonJS main process, and 7 drops the deprecated inflight/glob 7 chain from the shipped app. The
deprecation warnings left (rimraf, boolean, old glob) sit inside electron-builder and do not ship; lodash.isequal comes
from electron-updater. Checked with lint, unit tests and a since-deleted backup scenario against a packaged win-unpacked build.
The jump to Electron 45 is not part of this: 43 stays supported until Electron 46 ships, and a major move needs a full
rig run of its own.

### Map import and switch leave no half-state; saves stamp by what changed · `SETTLED` (2026-11-04)
Import detaches the open map (`currentScene = null`) before the loader swaps globals; a failed import reopens the previous
map from the store, and the new map's card is listed only after its save succeeds. A switch commits the room card and
forgets its room before polygons are replaced, because room ids restart at 1 per map. `updateScene` stamps with the full
`esStamp` diff (rooms, effects, the fog time kept); `esStampScene` was removed, since it dropped the fog time and never
timed rooms edited through `updateScene`. `doAutoSave` stamps the fog only when the encoded fog picture's bytes differ from
the last save, because every undo step raised the fog flag. A failed scene-store write is reported once per launch.
The fight table flushes its save timer on `pagehide`, and a row's side is written into the class only as ally or enemy.

### Notes and search caches re-read after a save · `SETTLED` (2026-11-04)
The Notes window's cached read of a closed map is re-read after any save of that map and dropped when the map becomes the
open one. The search cache is re-read after a save, keeping the old read until the new lands, and a map nobody holds and
nothing has read is read on demand, because the Notes tree, mentions and "Appears in" never ask for a read. A room picked
or deleted from the tree or search switches to Rooms mode first (ids are per list); deleting a room from the tree is
refused while the Campaign is open. A new group's name is made unique against place names too, because a place restored
from a backup never enters the saved order.

### The release check counts every shipped input · `SETTLED` (2026-11-04)
`tools/check-release.js` counts the devDependencies electron and electron-builder, the lockfile versions of runtime
dependencies and of those two, the `build/` icons and `tools/fetch-ytdlp.js` as shipped inputs.

### The AppImage is static, and the sandbox is left to its launcher · `SETTLED` (2026-11-04)
`build.toolsets.appimage: "1.0.3"` selects electron-builder's static-runtime AppImage, which needs no `libfuse2`; a stock
Ubuntu 22.04+ lacks it, so the FUSE2 build would not mount. An in-app `no-sandbox` switch in `main.js` was built, then
removed: electron-builder's AppRun already adds `--no-sandbox` when `unshare -Ur true` fails (Ubuntu 23.10+ blocking
unprivileged user namespaces), and a control run without the switch still opened on a stock runner.

### First launch on stock Ubuntu is a CI check · `SETTLED` (2026-11-04)
`tools/linux-first-launch.js` runs in the Linux job of `update-proofs.yml` before the step that sets the sysctl and
installs `libfuse2t64`, and passes when the DM window loads `index.html`. The earlier legs changed that kernel setting
first, which hid the failure.

### Electron 45 shipped, and macOS 13 became the floor · `SETTLED` (2026-11-05)
The move was not urgent (nothing waited on it) and was done in 5.3.2. Electron 44+ needs macOS 13 (Ventura) or newer;
Evermist has no Mac users today, so the floor was accepted. Supersedes "Electron 45 waits" above.

### Sync runs through Google Drive, beside Export and Import · `SETTLED` (2026-11-07)
BACKLOG 271. Evermist talks to Drive's REST API itself, in the app's hidden `appDataFolder` (scope `drive.appdata` only), so no
sync client is needed on either OS. Export and Import stay: sync does not replace them. Shown to every user; each signs in to
their own Google account and syncs to their own Drive, and nothing runs (no hashing, no engine) until a computer's first
Connect. The OAuth client is built into the release from repository secrets by `tools/write-google-client.js` in gate.yml and
rig.yml and is never committed (the repo is public, and push protection refuses OAuth secrets); `userData/sync/config.json`
is only a rig and dev override. Desktop OAuth: system browser, loopback, PKCE and state. The refresh token is sealed by
`safeStorage`, or kept in memory only where the OS has no secure store. On Linux the rig passes `--password-store=basic` so a
KWallet prompt never reaches the screen; the encrypted path is unit-tested.

### What sync rejected, and why · `REJECTED` (2026-11-07)
The library as plain files inside a cloud folder: a map only in the cloud is missing offline at the table, the cloud makes
conflict copies, and the storage rewrite was rejected before for data risk. Dropbox: 2 GB free against a ~4.5 GB library.
OneDrive: 5 GB, and no Linux client. Google Drive through a sync client: none official on Linux. Supabase: a free project
pauses after a week idle. Firebase: Storage needs billing since Feb 2026. Cloudflare R2: works, but the app would own the
retries and the offline queue, and it needs a card. A server of our own: out on cost.

### Sync's shape: own records, hashed files, silent merges · `SETTLED` (2026-11-07)
Each computer writes only its own subfolder of records. Map files go up once, named by owner id and content hash; a record
leaves Blobs out and carries their hashes. Hashes are made at save, never per tick, and reconciled at start so edits made on a
previous release still go up. A Drive file is removed only when its owner's record is on the Drive and no record references
it, so another computer's upload in flight is never deleted (a loop of deletes and re-uploads was found and fixed this way).
Pulled changes merge by Import's plan rules through a silent entry that touches nothing on screen; they wait while their map
is open, on the TV or in Two maps, while the fight table is shown, or while their note is open, and nothing lands during a
pending delete's undo. Whole-map deletion travels by sync only (Import unchanged), through a 30-day Trash on the
Drive whose deletion record outlives the purge (refined 2026-11-09: see "Each computer keeps its own Trash"). The first sync on a computer asks first with counts, deletes nothing, replaces
no map file and keeps a copy of every record it changes for 30 days; a map picture or video a later sync replaces is kept on
that computer 30 days.

### A map picture a sync replaced can be restored from Settings · `SETTLED` (2026-11-07, **amended 2026-11-08**: the list left Settings; a map's right-click menu offers "Restore previous picture" while it has a kept file)
The list sits beside Recently deleted, one Restore per file, read from this computer's kept files so
it works offline. A video restore swaps with the current file, so a restore is itself undoable. A
map in use (open, on the TV, in a column or the Notes window) is held, not changed under the DM: the
click does nothing and a dialog says to close the map first.

### A second Import and the fight table stop drifting · `SETTLED` (2026-11-07)
A second Import no longer renames "Name (2)" back: a trailing " (n)" counts as a collision suffix when name edit times tie.
The fight table's rows are no longer renumbered: the fight key ignores the stat block copy that rows carry.

### Export and Import cross to the shell one map per call · `SETTLED` (2026-11-07)
The old shape sent the whole library in one message each way. Past about 500 MB the page froze near 2 GB of memory and died: a
535 MB export never finished and its import died partway. A probe with 600 MB of zero-filled buffers passed and misled the first
diagnosis, because untouched zero pages cost no real memory. The zip's root entries (`manifest.json`, the campaign files) are
now written after the maps; every reader looks entries up by name, so order does not matter. Zips past 4 GiB are written and
read as zip64 by the installed archiver and yauzl.

### A deleted gallery picture leaves the Drive in the sync tick · `SETTLED` (2026-11-07)
`syPicFilesGone`, beside `syPurgeFiles` for maps, removes every computer's `pic:` record and the file. The tidy step cannot: it
frees only files whose owner still has a record, which protects another computer's upload in flight.

### Music syncs through the Drive, with no switch of its own · `SETTLED` (2026-11-08)
A one-hour track is about 57 MB, so 50 tracks are about 2.9 GB; beside a ~4.3 GB map library both fit a 15 GB free Drive. A separate music on/off switch was offered and declined on product grounds. Track files live in `music/<computer>.<sha256>`, never `blobs`, because the previous release deletes unreferenced `blobs` files (a control check proved it). Drive fullness shows as " · N% full" in the status line; a usage bar and a dock dot were rejected as heavier than needed.

### Syncing only YouTube links was rejected · `REJECTED` (2026-11-08)
Re-downloading tracks on the other computer fails when a video vanishes or the downloader breaks, and tracks added from disk have no link.

### Each computer keeps its own Trash, in a database of its own · `SETTLED` (2026-11-09)
A deleted map's whole record waits 30 days in IndexedDB `evermist-trash`, its video file in `userData/trash/`; never a new store in `evermist`, since a version bump breaks the previous release's open on a rollback. The previous release never reads it, so after /rollback it neither shows a trashed map nor loses it. With sync on, a delete also goes to the Drive trash; a delete arriving from another computer moves that computer's copy into its own Trash (at = the deletion record's time) instead of erasing it. Restore uses this computer's copy first and works offline, marking the deletion record restored BEFORE the copy returns so a sync tick cannot drop it again; a computer with no copy restores from the Drive. Maps already in the Trash when sync is turned on stay local only. The `gone` record and the scene record keep their shapes. Music tracks get the same Trash (`userData/trash/music/`, store `tracks`); a track another computer deleted moves into this computer's Trash. Pictures join it (**2026-11-12**) in a second database, `evermist-trash-more` (stores `pictures`, whole record with its blob, and `builtins`, a hidden built-in sound's file name), so `evermist-trash` is never version-bumped; a picture another computer deleted lands in this computer's Trash like a map. The pure rules are in `trashPlan.js`. The trash rig scenarios (trash-local, trash-music, trash-sync) were kept out of the blocker set, since the first two needed the previous release cached on the machine; all three are since deleted.

### Trashed tracks fall back to a database of their own when `evermist-trash` lacks the store · `SETTLED` (2026-11-18)
One computer held `evermist-trash` at version 1 with only `maps`, made by a build before `tracks` existed; version 1 never re-runs `onupgradeneeded`, so every trashed-track read or write threw and broke Drive sync, the Recently deleted list and deleting music. Where `evermist-trash` lacks `tracks`, trashed tracks now live in `evermist-trash-tracks` (version 1, store `tracks`); a healthy `evermist-trash` is used unchanged. Rejected: bumping `evermist-trash` to version 2, since the previous release opens it at version 1, gets VersionError and loses its whole Trash on a rollback; deleting and recreating it, since it holds the trashed maps. The previous release cannot see tracks in the fallback, as it could not read them before. A since-deleted rig scenario, `trash-old-db`, proved it; no rig check guards it now.

### CI token is read-only; the release action is pinned by SHA · `SETTLED` (2026-11-15)
Every dependency's install script ran with a token able to push `main` and publish releases that installed copies auto-update from. The workflows now default to `contents: read`; only `land`, `publish` and `cleanup` get `contents: write`, checkouts that do not push set `persist-credentials: false`, and `softprops/action-gh-release` is pinned to a commit SHA. `test/workflowPermissions.test.js` enforces both.

### Every release pulls the newest allowed Electron · `SETTLED` (2026-11-15)
`.claude/commit/ship.js` runs `npm update electron` on a release commit and stages `package-lock.json` if it changed; a failed npm only warns.

### Dependabot for Electron · `REJECTED` (2026-11-15)
CI runs only on `release/**` and `change/**` pushes, and an app change needs a bump and release notes.

### The unseen start repairs its own environment and takes its own scope · `SETTLED` (5.14.5, 2026-11-18)
Claude Desktop runs the extension in an Electron utility process whose environment lacks the display and holds a broken bus address, so on Kubuntu/KDE Wayland the background start died at once and every call timed out. The shim now repairs the environment itself (`sessionEnv`): display, Wayland socket, runtime dir, bus and Xauthority come from the desktop session only when missing, pointing at nothing or (bus) unparseable; a working session is left untouched, and a dead display with nothing to replace it is dropped. The app also starts under `systemd-run --user --scope` when that and the user manager exist (plain spawn otherwise). The AppImage runtime is the FUSE server of its mount, so when it dies every Evermist process on the mount gets SIGBUS, and a menu launch hands the DM's window to a running background copy (second-instance): had Claude Desktop's scope stopped, the DM's open Evermist would crash. A shim fix reaches the DM only through a release, because Connect in an older app rebuilds the `.mcpb` from its bundled shim and overwrites a newer manual install. The test loads `mcpShim.js` with `process.type = 'browser'`, as the main process does, or the shim serves the test's stdin and the run never ends.

### An outside close waits for the last save, capped at 5 s · `SETTLED` (2026-11-21)
`beforeunload` started the last save without waiting, so an edit in the final seconds before closing could be lost. `main.js` (`holdCloseForSave`) now holds the window's close (button, Cmd+Q, OS quit, the updater, idle quit) and sends `close-flush`; the page's `flushBeforeClose` flushes the open note, awaits autosave, commits a pending delete and flushes the two-map panes, then answers `close-flushed`. `CLOSE_SAVE_CAP_MS` (5 s) closes anyway so a hung store cannot block quitting; a loading or crashed page closes at once. The close visibly takes 2-4.5 s with the window still shown; accepted. A page's own `window.close()` never reaches main's `close` handler, so `beforeunload` stays as its fallback, and the rig's plain restart takes that path: only `rig.restart({ quit: 'os' })` exercises the hold (scenario `close-keeps-edit`, outside `blockers`).

### A computer's first sync keeps every map it holds · `SETTLED` (2026-11-26)
A map another computer deleted and purged comes back from a first sync: the deletion record is revived (`restoredAt` after `purgedAt`), the map goes up and returns on the computer that deleted it. A first sync that deletes nothing outranks a purge's permanence. **Rejected:** dropping the map because its deletion was purged, and asking per map. A purge without `purgedAt`, as 5.21.0 writes, always stands, and 5.21.0 treats a revived map as purged.

### Drive sign-in ships without brand verification · `SETTLED` (2026-11-29)
The OAuth app is In production, External, and asks only the non-sensitive `drive.appdata` scope, so data-access
verification is not required. Consent shows the name "Evermist" with no "unverified app" warning. Brand verification
would add only a logo and privacy/terms links on that screen, so it is not pursued until the site's domain can be
verified (see `docs/decisions/discoverability.md`).

### A scene switch waits for the outgoing scene's own save · `SETTLED` (2026-09-17)
`switchScene` used to start `doAutoSave()` and move on. The save's write sits inside a `toBlob`
callback, so a switch away and back could read the store before the outgoing scene's edits landed
in it, and the scene came back as it was two switches ago. It is awaited now, which costs one fog
canvas encode on a switch that already awaits a scene load and a video decode.
A map import had the same race and got the same await in 3.10.1: once the new scene is current, the
old scene's save is dropped, and a slow decode got there first.

The race is only reachable where the machine is slow enough to lose it. It survived every local run
and took a release gate down on a CI runner, three times slower. **A mutation check cannot be got
here**: with the await removed, a since-deleted scenario's door-survives-a-switch criterion passed three
runs in a row on the dev machine. That criterion was the guard; no current check replays the race.

### The backup lives in Settings' World map section, and the pick is its scope · `SETTLED` (2026-10-09, section renamed: it is now Backup in Campaign, see "Settings is Interface, Campaign and Integrations")
Settings' "World map" section holds the Background and, below it, the Backup: one line saying what a backup would hold,
Export and Restore. Export wears the pick ("Export 3 scenes") and, with nothing picked, saves everything. There is no
scope window. A backup of picked scenes carries the places that hold them, and a road only when it holds one of them,
so a scene keeps the road it stood on; a road end that points at something left out comes back open. The campaign note
stays out of a partial backup. Restore is a file picker, or a .zip dropped on the world map, and it is the library's
own restore, which merges and never replaces. A preview window before the merge was prototyped and not built.
**Reversed by** "Export and Import merge scene by scene, and the newer edit wins": the buttons are Export and Import, and an import updates what it matches.

### Export and Import merge scene by scene, and the newer edit wins · `SETTLED` (2026-10-16)
A second trip between two machines copied every scene and lost what the table had revealed. An import matches a scene by its
id, a room and an effect by a stored `uid`, a place by `uid` then name, a road by its key. Each part carries the time of its
last change, stamped by diff at save: a scene's name, grid, map, fog picture, notes, fog settings and lights; a room's shape,
notes and revealed state; an effect; a place's shape, name and notes; a road's shape and text; the backdrop. The later part
wins, a part with no time is oldest, a tie goes to the file, and a time past the import's moment counts as that moment. A
room or effect deleted on one machine goes on the other unless that one edited it later; a whole scene or place deleted does
not travel. A file from 4.5 matches by scene id and `legacy-<id>`. The backdrop rides with every export, a picked one
included. A stopped import puts matched scenes back and removes only what it created. The world map then opens on what came
in, with a report. Replace-everything was left out, and copies the laptop already holds stay unlinked: one clean start.
**Extended 2026-11-05:** the rule also covers monsters and fights (matched by id, the newer copy replaces the old, so no
"Goblin 2"), factions, lore, picture names, the party marker and a map's group and Campaign spot. The newer campaign note
replaces the old one instead of being appended. Deletions of these now sync: see "A deletion is an edit with a time".
**Reverses** the Restore that "merges and never replaces", "a restore adopts it only when the DM has none", and a picked
export leaving the backdrop out.

### A deletion is an edit with a time · `SETTLED` (2026-11-05)
Import left deleted records alive on the other machine. Each kind (monsters, fights, factions, lore, pictures, groups, roads)
keeps `{id: time}` deletion records, the campaign note's clear counts as an edit, and the records ride in the backup. The
later of edit and deletion wins; a record with no edit time loses to a deletion. The newest 5000 per kind are kept, trimmed oldest whole delete first
(`ES_GONE_MAX`; 300 before 6.4.1). Whole maps are not covered (deleting a map on Import was left to BACKLOG 271, the Drive sync that shipped in 5.5.0) and music is not in a backup.
The previous release ignores the new keys, so rollback is safe.

### Every computer keeps its own Trash · `SETTLED` (2026-11-09)
Reverses the parked "local trash that works without Google Drive" and "hidden with sync off" in "Settings is Interface, Campaign and Integrations" (interface.md). The line is always shown, with or without Drive. A delete that goes to the Trash never asks; a delete for good keeps its question (Empty now, groups, roads, rooms, factions, lore), so a track delete and a map delete from the Notes window lost theirs. Every Trash delete shows the undo toast `"<name>" moved to Trash` with Undo. Rejected: swapping Undo for a one-time "items stay in the Trash for 30 days" toast (Undo is one click against four steps through Settings; Gmail, Google Drive and Figma keep Undo beside their trash). The name "Recently deleted" became "Trash" («Корзина»), checked against Google Drive, Figma, Notion ("Moved to Trash"), Apple and Dropbox ("Deleted"); rejected: "moved to Recently deleted" (reads as if nothing was deleted) and keeping the old name with a bare "deleted" toast (it no longer says where the item went). A row shows the name and "N days left"; disk size per row rejected. Empty now asks "Everything in the Trash is deleted for good. This cannot be undone.", plus "on every computer" while sync is signed in. Restore reconnects the road ends a map held when the end is still open. Known limit: closing Evermist inside the 4 s undo window can leave the deleted map in the library at the next start; nothing is lost.
*Extended 6.4.2 (2026-12-10):* the Trash holds every kind the DM deletes: maps, music tracks, own and built-in sounds, pictures, fights, monsters, faction and lore entries (with their children), Campaign groups and roads. Reason: sync and one uniform undo. Rooms, effects, lights and doors stay on Ctrl+Z and never go to the Trash. A Trash delete never asks, and Claude's delete tools send to the Trash too. The new kinds live in IndexedDB `evermist-trash-kinds` (store `items`, ids `<kind>:<key>`), a database the previous release ignores, so rollback is safe.

### Opening the example holds the import's loading window · `SETTLED` (5.24.0, 2026-11-29)
On a fast disk the example opened as a flicker. Its click holds the map import's own window ("Opening the example…", the bar by steps) until the map is ready, at least one second, then the Campaign flies in (`mapProgressHold`/`mapProgressRelease`). **Rejected:** a spinner inside the button and a bar inside the card, which would each add a second loading pattern.

### Export carries map fields this version does not know · `SETTLED` (6.4.1, 2026-12-10)
Rollback safety: an unknown map field survives an export and import. Restore previous picture on an animated map keeps the video in the kept list, so a second Restore brings it back (no Ctrl+Z). A music-folder or record read that fails is not read as a deletion. `syncMerge.records()` is the one registry of synced stored records.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Publishing a release stays a hand gesture · `REJECTED` (reversed 2026-09-08)
Held for a day. The reasoning was that `/commit` bumps on every shipping commit, so releasing on
a version change would publish once per commit against a cadence of one or two per minor - and
that creating the tag by hand was the last point where a person looked at a release before it
existed.

**Both halves were reversed deliberately, and the cadence objection was accepted rather than
answered.** Every shipping commit now releases. What changed the trade is that the hand gesture
was never a quality check: nobody hand-tests this app, so "a person looked" meant a person read
their own commit message. The gate that replaced it drives the packaged `.exe` through the whole
rig suite, which is more than any glance was doing.

What made it safe to give up was not the gate, though. It was `allowDowngrade`.

### The backup export modal and the native restore picker · `REVERTED` — deleted as unreachable (2026-08-08)
Both were superseded by the scene dropdown, and neither had a caller left. Selecting scenes in the
dropdown and pressing bulk export calls `doExport` directly, so the modal's checkbox list,
thumbnails and select-all controls had no way to open; the "+" button noticing a `.zip` calls
`restoreFromZipPath` directly, so `doRestore`'s file picker was stranded the same way. Deleted:
`openExportModal`/`closeExportModal`/`updateBemButton` with their parse-time wiring, the
`#backup-export-*` markup, the `#bem-*` CSS, `doRestore`, and the orphaned `show-open-dialog` IPC
on both sides of the preload. Export and restore themselves are untouched. **Do not rebuild either
as a missing feature** - the dropdown is the entry point for both.
