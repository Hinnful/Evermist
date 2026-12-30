---
name: rig
description: Load BEFORE editing anything under tools/rig/, and whenever a task needs the running app to answer a question - reproducing a reported bug, confirming a fix, checking what reached the Player window, verifying a map actually saved, or writing an acceptance scenario. Also load when the task mentions the test rig, npm run rig, the blocker set, scenarios, CDP, --remote-debugging-port, or driving both windows. Carries when to run it, when not to, and the traps that make a scenario silently pass.
---

# The test rig

`tools/rig/` launches the real app over the Chrome DevTools Protocol, drives both windows, and
prints one PASS or FAIL. Boot to verdict is about ten seconds.

## When to run it

**On a Linux desktop and in a cloud session, the rig is a development tool.** Whenever code cannot
answer the question, run one scenario or one `--shot` screenshot, as many times in a row as trying
variants needs. The Linux run sits on its own hidden screen at idle CPU weight, so the DM never sees
it. Typical questions:

- **Seeing what code cannot show.** Did the map reach disk. Did the reveal reach the Player.
  Did switching scenes leave the old map underneath. Anything spanning both windows.
- **Finding a bug nothing else catches.** Drive the DM's own repro steps in a throwaway probe file
  and watch the failure happen.
- **Trying a variant.** Build it, look, adjust, look again.

**While building, a run is one scenario, never a set.** A set on every small change queued behind
itself and turned each edit into minutes of waiting. `guard-rig.js` refuses a list of names and a
bare run; `blockers` or `launch` at `--low-priority` is for `/release` or when the DM asks. Nothing
the rig reports while building blocks the work.

**On a Windows desktop, the rig stays a last resort.** Its windows can reach the DM's screen there, so
take one look only where code cannot answer, and a look-and-feel change gets one shot at most.

**In a cloud session**, `CLAUDE_CODE_REMOTE=true` marks one. Linux there has no display, so launch
through `xvfb-run -a` as `release.yml`'s Linux job does.

**THE BLOCKER SET IS THE RELEASE GATE, and the only set there is.** `/release` runs it (`scenarios/blockers/`: example-map,
keeps-work, launch, prep, table-session) on the working files at low priority, inside its local gate
(`.claude/commit/gateStamp.js`), when the change touches the app or the rig; any other change skips it. CI runs `launch` alone, on the installed app, on Windows, Linux and Mac
(`.github/workflows/release.yml`): a file missing from the installer shows only there.

**Three walks are an audit's tools, run by hand when the DM asks for an audit** (`WALKS` in `run.js`), a run each: `twins`
(controls that look alike answer alike, `--dm-size 1600x900`), `coverage` (every surface) and `controls` (every control pressed).
No gate runs them, and a new control owes them nothing: whoever runs the audit brings their rows up to date first.

**The blocker set stays small, and a blocker that fails while the app works is rewritten or
deleted the same day, never loosened.** No longer timeout, no wider tolerance, no rerun count. A
scenario earns a place only if its failure would stop the DM at the table. Everything else is a
unit test, or a one-off probe. The one rerun CI allows is for a run whose app never started
("could not start the app"), because that says nothing about the app.

**A scenario drives the app. It never reads the app's source text.** A check over a function's
`toString()` or a `readFileSync` of `src/` passes while the behaviour is broken and fails on a rename.
`doExport` takes a `destPath` that goes round the save dialog; call it, then read the zip it wrote.

**The gate also runs when `tools/rig/**` changed, bump or no bump.** `tools/` ships nothing, so a
rig change takes no version; skipping the gate then leaves unchecked the one change that checks
everything else.

**A CI-only geometry failure should no longer exist.** Every run is pinned to the runner's own
layout, here and there. If one appears anyway, `--dm-size` and `--player-size` still reproduce
any other layout on demand.

**Never ask the DM to hand-verify what the rig can check.** They run the `.exe` on a TV; asking
them to re-test correctness is asking them to do your job.

## When not to

- **How something looks or feels.** That is the DM's call, always. A scenario that reaches a
  visual question marks it `rig.byEye(...)` and the report lists it as unchecked.
- **Performance at the table.** The stutter lives on their hardware, their 40MB maps and a TV,
  and comparing cost between runs on this machine is worthless (`axiom:evermist/testing-and-the-rig`). The tools
  there are the diagnostic logs the app writes on every playback, and `npm run stress`. Use the
  rig to reach the state, those to say what happened in it.
- **Backup, export and restore still get the DM's own hand test**, whatever the rig reports. Its
  save dialog is native and cannot be driven, so that half of the path is mirrored, not exercised.

## The browser preview is not the app

`.claude/launch.json`'s preview serves the DM page in a plain browser tab, with no Electron behind it: no
`electronAPI`, no Player window (its prewarm `window.open` takes over the tab unless stubbed), no files on disk, no
video maps, no restart, no packaged build. A feature that needs any of those fails there silently or not at all.

- **The preview is for DOM-only questions**: a window's markup dumped for a mockup board, a layout measured, one
  button's state checked, a real click on a pane that reads only page state.
- **The rig is for everything else**: what reaches the disk or survives a restart, anything on the Player or the TV,
  two windows at once, the packaged app, and every acceptance check a spec names.
- **A pass in the preview proves nothing past the DM page.** When the question reaches beyond it, the rig answers.

## Running it

```
npm run rig -- blockers --exe "<exe>"    the release gate's set, against a built app
npm run rig -- launch --exe "<exe>"      the Linux leg: the app starts and shows its window
npm run rig -- fog                       one by name
npm run rig -- --exe "dist/win-unpacked/Evermist.exe"   a built app, for packaging bugs npm start cannot see
npm run rig -- --shot "#sel" --shot-setup "openDropdown()"   a cropped screenshot
npm run rig -- name-one name-two         several by name, in that order
npm run rig -- probe --memory=1500M      a weak machine: the whole run's memory capped, swap off (Linux)
npm run rig -- probe --app-flag=--disable-gpu --app-flag=--disable-software-rasterizer   a Chromium switch handed to the app
```

`--app-flag=--disable-webgl` and `--disable-webgl2` change nothing here; the two switches above take WebGL away.

**A start on software drawing shows the note that the map draws without the graphics card** (`gpuNotice.js`), on every
CI runner. The boot clicks its Got it with real input before the scenario starts; `EVERMIST_RIG_KEEP_GPU_NOTE=1` in the
rig's environment leaves it up, for a probe of the note itself.

`--low-priority` runs the rig and the app at below-normal priority on Windows. An unrecognised flag stops the
run rather than being ignored.

**One run at a time, on every machine.** A run takes `evermist-rig.lock` in the OS temp folder, and a second run
prints `waiting for another rig run` and starts when the first ends (`host.js`). A lock whose run is dead is taken
over.

**On a Linux desktop every run is confined, flag or not.** It re-runs itself in a `systemd-run --user` scope: CPU
only when nothing else wants it, four cores at most, memory reclaimed past 8 GB. A nice value does not hold there,
because Chromium sets its own threads to -8 where gamemode's limit allows it. The GPU stays the app's own, since
SwiftShader dropped it to 2 frames a second, so a probe at the DM's full screen size still loads the card fully.
A rig run is a probe, never a speed measurement; a measurement follows the cap in `.claude/rules/process.md`
(software rendering, at most 2 cores, idle CPU weight).

**EVERY RUN USES ONE GEOMETRY, HERE AND IN CI: the DM at 1008x681 on a 1024x768 screen.** Those
are a GitHub runner's own numbers, so a local run and a gate run are the same run, digit for
digit; a run at the machine's own geometry passes checks that fail on the runner. `--dm-size` and `--player-size` override it; nothing else
varies between machines. `--player-size` sets the reported screen too, because the Player fills
it.

**A scenario that throws is recorded and stepped over, and so is one that HANGS.** `waitFor`
throws, and most calls are unguarded. A scenario that hangs never throws, so each scenario has its
own 900 s limit (`SCENARIO_TIMEOUT_MS` in `run.js`), and reaching it abandons that file and moves on.
The verdict names every scenario that failed. Three boots failing in a row still stops the run, because that is the machine
rather than the scenarios.

**An abandoned scenario is still running**, because nothing can stop an async function
mid-await. The runner mutes its `rig` first, so whatever it reports on its way out cannot land
under the next scenario's name.

**A run NEVER puts a window on the DM's screen, and that is not negotiable.** The rig launches
the app with `--offscreen`, so every window opens at -9000,-9000 and never takes focus.
`offscreen.ps1` is the backstop: it parks anything else the run opens, without activating it, and `KEEP_PAINTING` in
`run.js` stops Chromium refusing to paint a window nobody can see. Neither works without the
other. Nothing in the DevTools protocol can move an OS window - Electron exposes no CDP `Browser`
domain - so the parking is done from outside, in PowerShell.

**A native file picker is intercepted, never opened.** `watch()` in `tools/rig/cdp.js` sets `Page.setInterceptFileChooserDialog`, because on Linux the picker opens through the desktop portal on the DM's real screen; a session counts them as `fileChoosers`.

**ONE parker per run, started before the first app and awaited.** PowerShell needs ~1s to start
and compile it, so a parker started per app left a focused splash window on screen for ~600ms
EVERY scenario. It signals through a ready file and `startParker` holds the first launch until
that file appears. It matches on the run's own output directory, never on the process name, so
it can only move this run's windows and never the DM's real Evermist.

**The parker also watches, and a window on screen fails the scenario.** Any window of this run
shown inside the screen bounds, or taking focus, is a line in `.window-offences.log` in the
run's output folder, and `run.js` fails the scenario it landed in as `a window "…" showed on
screen`. Windows only.

**On a Linux desktop the run gets a screen of its own.** Wayland ignores `--offscreen` and there is
no parker, so `startHiddenDisplay` starts a virtual KWin and every app of the run opens on it.
Without `kwin_wayland` the run stops before the first window. CI and cloud sessions have no
desktop session, so xvfb-run's screen is used as it is. `--screens=N` (1-4, the = form, since a bare number reads as a scenario name) adds `--output-count N` and drops `--offscreen`, so the Player is placed on a second screen.

**`--visible` is the DM's flag, not yours.** Do not pass it, and do not reach for `npm start`,
`npm run stress` or `npm run memprobe` either - all three take the screen and all three are the
DM's to run. `tools/window-state.ps1` reads the real OS window state from outside when a window
question comes up again.

One app instance per scenario, each on a throwaway profile under the OS temp dir. `--exe` is
never the default: a build per run is minutes, and a rig that slow stops being used.

**Either build is safe for `--exe`**: every build honours `--user-data-dir`. **The rig still refuses to start when the
library it opens already holds scenes - do not weaken that check.** `dist/win-unpacked/Evermist.exe`
covers the same packaging bugs and needs no portable step.

## Writing a scenario

`scenarios/blockers/*.js` is the release set, one file per journey; the audit's three walks stand beside it. Any other file under
`scenarios/` is run by name as a one-scenario probe.

**Every DM window a run opens carries the observer** (`look.js`), installed at boot and again after `rig.restart`.
Each time the page comes to rest it reads what is on screen for clipped text (cut vertically, or sideways with no
ellipsis), a floating surface within 8px of the window's edge or past it, a visible control something covers, and a
`<button>` or `<input>` with no component class. Each fault prints once as a `LOOK:` line under its scenario; it
never fails one. Read them after every run, as you read its notes.

**`lib.alignSweep` and `lib.inkSweep` (`ink.js`) are `board-check`'s**: they measure the rows of a page in one
window (at the gate, the catalog's pages of what the change can have moved: `--changed`). **The ink is judged on the mean of readings taken with the entry moved down by fractions of a pixel by
layout, never one reading**: Chromium snaps a text's baseline and an svg's top to whole pixels apart, so one reading
of a row flips with where its window lands. Animations are held at their start while the ink is read, and what never
stands still is judged by its box.

**`lines.js` reads the same rule off the layout, with no screenshot**: `lineSweep` for one page, `lineLog` for a walk.
Texts with no plate share a baseline, so do the segments of a pill; a plate alone centres on the capitals. Which
component has a plate is its record's `plate` (`docs/design-system/components.json`), never a list in the rig. The
coverage walk runs it on every surface, prints each faulty kind of row as `LINE:` and fails.

**⚠ `system-ui` is not one font.** The app takes the desktop's (through GTK), a headless page fontconfig's default, and a
word's offset changes size and sign with the font. `host.fontEnv` gives `board-check` and `behaviour-check` the
desktop's; the coverage walk fails when the two part. Where no desktop names a font, CI among them, both take the machine's
default. **A font's ascent rounds to a whole pixel at the size drawn**, so compare readings at one zoom.

**A build's scenario is run once and then deleted, data guards included.** Only `blockers/`, the walks
(`twins.js`, `coverage.js`, `controls.js`, whose ways in are `openings.js`) and `record.js` (the recording tool's) stay; a kept scenario breaks on the next interface change and nobody runs it.

**A file's criteria ARE its header.** Plain-language lines at the top, each with its check directly
beneath, in the same order. There is no separate criteria document.

**A criterion is a DoD line performed, never inspected.** The line reads what the DM does → what the
DM sees, and the check does exactly that through `tools/rig/user.js`, the DM's hands in real CDP input:
`click`, `dblclick`, `rightClick`, `hover`, `type`, `press`, `keyDown`/`keyUp`, `drag` (a `{ shift, alt, ctrl }` option is held for the whole drag), `wheel`, and `map(x, y)`
for a point in map units. It aims at a target's first line box (a field's first line), waits up to 5 s for it as
the DM waits, and refuses one something else covers, a map point included, naming what lies on top.
**Set the stage through the interface too**: a pane from its rail button, a tool by its key, a room by a click on
the map, the map panned with the middle button so a point is on screen. A shortcut is only for what the DM never
does (a file the native picker hands over, a silent speaker), and its line ends with `// setup: <why>`.
**`run.js` refuses a scenario that fakes an action** (`fakeInput.js`): a JS `.click()`, `.focus()`, a value set by
script, a synthetic event or an old `__rig*` mouse or key helper. `fakeInput.allow.json` holds what a kept file may
still fake, and a count may only go down. A real-input rewrite of the blockers found clicks the old ones made on
buttons the DM never sees, and points under the tool bar or off the window. Reading a `title`, a
dataset or a store in place of the action proves nothing about it: a hover once shipped
unchecked that way (`axiom:evermist/process`). A part the OS draws (a native tooltip, a save dialog) is named as unreachable and
everything up to it is checked.

**A UI change is checked as the DM meets it before it is called ready.** Run the probe in Russian
(`lib.inRussian`), measure what the DM notices on rendered ink (a square button, an icon centred within
0.5px, text clipped where `scrollHeight` exceeds `clientHeight`, a stray horizontal scroll), and look at
the close-ups yourself. A builder's PASS on UI counts once the main session's own probe and look agree.
Probe every control that changes the same property as the fixed one: bounding a window's move once left
its edges and corner unbounded.

**A scenario that has never been red has proven nothing.** Written before the fix, run it against
the unfixed code and confirm it fails on the right line. Written after, break the thing it covers,
confirm the FAIL names it, then put it back. A check that passes for some reason other than the
code under it looks identical to one that works.

**A file starts with `const lib = require('../../lib');` and opens its map in one line.**
`tools/rig/lib.js` holds the page-side helper set, the map preamble, and the two waits. Nothing
in it is pasted into a scenario; pasted copies drift apart.

```js
const lib = require('../../lib');
…
  await lib.importWithPlan(rig, 'name');                 // import the table map with a floor plan, install the helpers
  await lib.installHelpers(session);                     // a window no import loaded a map into
  await lib.settle(dm, 'fogCoverT === 0', 30000);        // a bounded wait that never fails alone
  await lib.poll(fn, 20000);                             // a wait written in Node, for a store read
```

**A file that only needs the FIXTURE calls `rig.fixtures.tableMap` and imports nothing.** Several
scenarios build their own named scenes from one recording, and a shared import would hand them a
scene they never had, so every count after it would be one out.

**The extras on a mouse helper travel in a NAMED options object**: `{ mods, onWindow, steps }`.
A positional extra is ambiguous, and a mixed-up one turns a Ctrl+drag into a window dispatch with
every check still passing.

**THERE IS NO `rig.sleep`, and it is not to come back.** A fixed wait is either a lie or a
waste, and on a slow runner it is the lie. 104 of them across eighteen files were the largest
single source of a gate that went red on the runner and green here. Three things replaced them,
and every wait in a scenario is now one of the three:

- `lib.settle(session, expr, ms)` for a STATE. It names what is being waited for, never fails on
  its own, and the assertion after it is still the one that decides.
- `lib.poll(fn, ms, everyMs)` for a VALUE - anything that has to be compared against a reading
  taken earlier, or read out of IndexedDB.
- `lib.hold(ms, why)` for the one case neither serves: a check that something does NOT happen.
  There is no state to wait for, so the wait IS the claim, and `why` is required. Fourteen of
  these survive, each one reading "long enough for it to have gone wrong, then prove it did not".

**Wait on the window that has to act, not the one that was told to.** A DM value is correct the
instant it is set; the Player is a postMessage away, and a lerp or a crossfade away after that.
Three separate failures on this branch were a settle that watched the DM while the Player was
still moving. The states worth knowing: `!viewportDirty && !fogDirty` (the render has painted),
`!fogTransRafId` (the reveal/shroud crossfade has finished), `!fogColorRafId` (the colour ease
has landed), `!viewLerpActive` (a view-snap has finished animating), `!minimapDirty` (the
preview has repainted). **On the Player, the first two never hold**: the TV re-dirties its fog every frame and runs
its fade on its own clock, so wait on `!pixiPlayerFogChanging()` (the TV's fade has finished) there.

A file exports one async function taking `rig`:

- `rig.check(condition, message)` — the message reads as the failure, since it is what lands in
  the FAIL line.
- `rig.byEye(message)` — a criterion nobody can automate. Stays in the file, reported as
  unchecked rather than dropped.
- `rig.note(message)` — a measured value worth printing.
- `rig.dm` / `await rig.player()` — the two windows. Asking for the Player clicks the DM's own
  button; nothing conjures a second window.
- `await rig.restart()` — the app shut down and started again on the SAME profile, for the one
  thing no other scenario can reach: the app coming up with maps already in the library.
  **It returns the new DM session and closes the old one**, so a `const dm = rig.dm` taken at
  the top of the file is a dead socket afterwards. The helpers go back in with
  `lib.installHelpers`, because the page is new. `scenarios/blockers/keeps-work.js` uses it.
- `await rig.restart({ exe })` — the same, with the binary swapped on the SAME profile: a path starts that build
  (the previous release's packaged app, for the rollback trip), `exe: null` the run's own. The new build reads
  the library the old one left.
- `await rig.restart({ env })` — the same app with variables added to its environment (`null` removes one). **The
  rig never passes the shell's `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` to an app**, so a dev run has a Google
  client only when a scenario hands it one here, and a build only when it was built with one.
- `await rig.restart({ quit: 'os' })` — the same, closed from outside as the DM does (SIGTERM, or a `taskkill`
  without `/F`), and `rig.quitMs` says how long the exit took. **A plain restart closes with the page's own
  `window.close()`, which never reaches main's 'close' handler**, so only this form drives the close that waits for
  the last save. **A probe that restarts plainly right after an edit must first wait for the save to reach the store**,
  or the edit is lost; the DM's own close (window X, quit) waits, so this is a rig trap, not an app bug.
- `rig.desktop()`: what this app asked of the DM's desktop, each `{ what, arg }`: a link or a folder (`xdg-open`), a native
  dialog (`showOpenDialog`, answered as cancelled). No app the rig, `board-check` or `behaviour-check` starts can reach the
  desktop (`host.noDesktop`, `noDialogs.js`). A packaged `--exe` takes no hook: a native dialog there opens on the hidden
  screen and stays, so do not press one.
- `rig.catchBrowser()`: Linux only, null elsewhere: `{ env, opened() }`, the links among them. `lib.connectOpens` and
  `lib.consentFaults` click Connect to Google and check the consent page it built, without contacting Google. **Never click
  Connect on a Google client without it.**
- `await rig.second(name)` — a SECOND app running at the same time on a profile of its own, for a change on one
  computer arriving on another. It is a full rig (`dm`, `player()`, `restart()`), booted on an empty library and
  torn down with the scenario. Electron's single-instance lock is per profile, so two profiles run side by side
  and two apps on one profile do not (the second quits at once). Both open on the run's hidden screen.
- `await rig.fakeDrive()` — a local stand-in for Drive (`tools/rig/fakeDrive.js`): resumable uploads that make a
  file only when they finish, paged listings (`pageSize`), `quotaFull`, `expireToken()` (a 401 only the refresh
  endpoint clears), `cutNext = { bytes, down }` (`down` leaves the Drive unreachable after the cut, as a closed
  lid), and `down()` / `up()` on the same address. `stats` (uploads, `sessions` opened, `puts` with their start
  byte) and `files()` are what a scenario asserts. `rig.writeSyncConfig(profile, drive)` points a profile at it by
  writing the sync config file and a sign-in token, as Connect leaves it; restart the app afterwards, it reads both
  at start. **`syncEngine.now()` before the engine has started does nothing and resolves at once**, so a first tick
  after a restart waits for `syncEngine.status().state !== 'off'`.
- `rig.fixtures` — maps generated at runtime, cached on disk, never committed.
  **`tableMap` is the map a scenario imports, and it is ANIMATED.** Animated is
  the only kind the DM ever uses, so a suite on still PNGs proved the app worked in a case
  that never happens. It records one second, caches by size for the whole run, and stays
  inside the shrink box so no scenario pays for a re-encode.

## Traps

Each of these cost a debugging round, and most of them make a scenario **pass** rather than fail.

- **Evaluate with bare identifiers, never `window.x`.** The app's scripts are plain `<script>`
  tags using top-level `let`/`const`, which are not properties of `window`: `window.pixiApp` is
  undefined while `pixiApp` is an object.
- **`waitFor` takes a SYNCHRONOUS expression only.** It wraps what it is handed in `!!(…)`, so an
  async arrow's promise is truthy on the first poll and the wait returns instantly, having looked
  at nothing. Anything that must read IndexedDB gets a bounded poll loop written in the scenario,
  in Node, not a `waitFor`.
- **Poll, never sleep.** A fixed wait is either a lie or a waste, and it is the difference
  between a rig that takes ten seconds and one nobody runs.
- **Wait out the scene cover before reading painted fog.** A fresh map arrives under a full-fog
  cover that punches nothing, so every sample reads opaque however much was revealed. Poll
  `fogCoverT` down to 0 first.
- **The Player stays WINDOWED, inside the DM's rectangle, and the rig never fullscreens it.**
  `rig.player()` clicks the DM's own button and waits for the window to report itself visible;
  it asks for no fullscreen anywhere (`showPlayer` in `run.js`). Both windows paint at the same
  time, so a scenario reads either one whenever it likes. Every Player measurement is therefore
  at the DM window's size, not a display's - assert against the window, never a screen figure.
- **Do not reintroduce fullscreen to fix a Player that reads as hidden.** The "Player comes up
  invisible" fault is solved, and its cause was another window in front. Windows reports a covered
  window as occluded, Chromium stops painting it, and the page then reports `document.hidden` -
  which the rig could only read as the window never appearing. Working on the machine during a run
  caused it, which is why it looked intermittent. `run.js` launches with `KEEP_PAINTING`, three
  Chromium switches that turn occlusion handling off, so a covered, backgrounded or off-screen
  Player keeps painting. Proven both ways: remove the switches and the exact old error comes back.
  Not asking for fullscreen is also what lets the whole run sit off-screen. `rig.player()` keeps
  its close-and-reopen recovery as a backstop; it should no longer fire.
- **Electron does not expose the CDP `Browser` domain.** `Browser.getWindowForTarget` answers
  "wasn't found", so there is no moving or resizing an OS window from the protocol.
- **A key pressed while a closing field still has focus goes to the field.** A search box keeps
  focus until its exit ends, so a shortcut pressed the instant it closes is swallowed: wait until it
  is gone from the screen (`display: none`), as the DM's eye does.
- **`el.blur()` does not reliably fire a blur event, and `document.activeElement` does not say
  whether it will.** `user.js` turns on focus emulation, so a real click moves focus as for the DM. Chromium keeps the element as the document's focused one even while the
  WINDOW is not the OS's focused one, and `blur()` then dispatches nothing - a commit handler
  hanging off it never runs, and the run reads the app as having done nothing. Parked windows are
  never activated, so whether it fires turns on what else is on the machine: it fails at random
  inside a set and passes alone. Dispatch `FocusEvent('blur')` at the listener instead, and keep
  `focus()` where a check reads the caret.
- **A DRAG'S TOLERANCE IS ONE CLIENT PIXEL IN MAP UNITS, never a flat number.** `mouseAt` builds
  the event on a whole client pixel, so a 17px drag in map units arrives as 17.5 at a zoom of
  0.855. Assert against the value the app RECORDED - the committed span, not the drag you aimed -
  and scale whatever tolerance is left by `2 / zoom`, read live. A flat 0.5 passed at one window
  size and took a release gate down on a 1008x681 runner.
- **A criterion over a TRANSIENT must poll, and must assert every order the app allows.** Reading
  a state that exists for a moment, once, is a coin toss the slow machine loses. Poll for it with
  a bound. Then enumerate EVERY order the app allows and branch on all of them - the Player's cover
  lifts on a timer, not on the map arriving, and on a slow runner the decode can finish before the
  first sample is even taken. **Two branches looked like all of them and a third order took a
  release gate down.** Two events the app never ties together must never be asserted as one.
  **No branch may be a free pass**; a branch that only notes what happened is a silent skip wearing
  a check's clothes.
- **An element inside `display:none` has zero-sized rects**, so a spacing or centring assertion
  against it passes by accident. Reveal it first.
- **Both windows must stay visible and unminimized.** An OS-minimize makes `main.js` send
  `window-visibility`, which pauses the PixiJS ticker: the window renders nothing and every
  measurement reads zero. There is no flag that moves them aside, so leave the screen alone
  while a run is going.
- **`window.electronAPI` is non-writable and non-configurable, and so are its methods** - a
  `contextBridge` object cannot be stubbed at all, not even one function on it. Anything behind a
  native dialog is unreachable; go round it, not through. In particular `getPathForFile` always
  answers `null` for a `File` built in-page, so nothing that needs a real path on disk can be
  driven: mark it `rig.byEye`.
- **`DOM.setFileInputFiles` fills a file input only by the `backendNodeId` that `Page.fileChooserOpened` names**
  (the picker opened by a real press, intercepted). By a node found any other way it reports
  success and leaves `files.length` at 0. Two ways without a picker, and they test different things:
  hand the app's own `createNewScene` a `File` built in-page to exercise the import, or assign a
  real `FileList` with `input.files = new DataTransfer().files` (and dispatch `change`) to
  exercise the **picker's own handler**. A `DragEvent` built round the same `DataTransfer` drives
  the real window drop handler the same way.
- **An ancestor `zoom` is folded into `getBoundingClientRect`** in this Chromium, so its numbers
  match a screenshot's coordinates directly. Do not multiply by the zoom yourself.
- **A probe that reads the same CSS variable as the element it measures cannot see that variable
  disappear.** Both sides fall back to the initial value, so the compare passes with the element
  bare. Assert the resolved number as well - a border computing to `0px` is not an edge.
- **A pixel sampled off the grid canvas inside an effect is never the ember's own colour.** The
  ember strokes OVER the base grid line already painted there, so every reading is a blend with
  `gridColor`. Set the base grid faint first and test the hue RELATIVELY, red far above blue; an
  absolute `r > 200` read the blend at 181 and found nothing on a working build.
- **Electron's own security warning arrives as a console error** and is not the app's. `cdp.js`
  filters it. Do not widen that filter.
- **`lib.poll` reads a FALSY answer as "not found".** A fog alpha of 0 is exactly the reading
  that means the thing happened, so `return a < 60 ? a : null` polls its whole bound and then
  reports no leak on the one reading that is the leak. Wrap the answer: `{ alpha: a }`.
- **Some scenario files are CRLF and some are LF.** A pattern written against `\n` silently
  misses every CRLF file, so a script that edits several of them leaves half converted and half
  untouched - and the half it did touch comes back with mixed endings. Normalise to `\n`, edit,
  then put the file's own ending back on write.

## Rules that bind

- **No app-side changes to serve the rig.** Nothing in `src/`, nothing in `index.html`.
  Everything it needs is already reachable as a bare global, and a test hook inside the app would
  ship in the build. The one exception is `--offscreen` in `main.js`, which only places windows;
  `axiom:evermist/testing-and-the-rig` says why.
- **No dependency, dev or runtime.** Node has global `fetch` and `WebSocket`; that is the whole
  CDP client.
- **No rig output inside the working tree.** Screenshots, generated maps and the profile all go
  under the OS temp dir. `.gitignore` carries `.rig/` as the backstop, and the rig asserts at
  startup that the line is still there.
- **Rig code is committed like any other file.** `tools/` is simply absent from `package.json`'s
  `build.files`, so it is tracked in git and not inside the `.exe`.
- **No kernel or arithmetic tests here.** `node --test` owns those and they stay as they are.
