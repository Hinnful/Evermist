# Process

How work on Evermist gets done, on top of the axiom plugin's process, which the plugin loads at session start
(settings in `.claude/axiom.json`). This file holds only what is Evermist's own; a change to the shared process
goes to the plugin's own folder. Loaded into every session and every agent, with `CLAUDE.md`; a test keeps each
under 200 lines. Present tense, public, and naming nobody. Why the process has this shape is
in the brain's process topic.

## Who decides

- **The DM's direct order outranks every rule in this file and in `CLAUDE.md`.** The rules bind what Claude
  does on its own initiative. An order they forbid is carried out; if it breaks something, Claude names the cost
  in one line and does it anyway.
- **The owner is the DM.** The DM answers only questions about what the app looks like and does at the table.
- **Claude owns the rig, CI and the release pipeline**, like every other technical question.
- **A rename of anything the DM sees, CI job names included, waits for the DM's yes.**

## Which document, and when

| When | Read | What it holds |
|---|---|---|
| Editing a file | the skill and the docs the plugin's skill hint names | That area's rules, why it is this shape, how it works |
| A step of `/release` | `.claude/commit/release.md`, at that step | Evermist's release path |
| Changing or diagnosing a subsystem | its file in `docs/architecture/` (list: `docs/ARCHITECTURE.md`) | How it works now |
| A scope call, or text a user reads | The brain's product page | What Evermist is and will never be |
| A pick about the workflow itself | The brain's process topic | What was settled about the process |

- **Everything tracked is public and names nobody.** The DM is "the DM": no name, chat quote, map or campaign
  detail. Decisions, the backlog and specs live in the brain; the
  `/voice` samples and Claude's memory stay on this machine.

## The loop

- **`/release` pushes the change; a version bump makes that push a release.** CI then gates, lands and publishes
  it (`docs/architecture/releases.md`). **`/rollback`** pulls a bad release.
- A brainstorm or an analysis runs no rig either.

## Building

- **Changed behaviour goes to the subsystem's file in `docs/architecture/`**, in the same change. A new, moved or renamed
  module fails `npm test` until both module maps and the table in `docs/ARCHITECTURE.md` name it.
- **A record in the brain is a decision, written in English**, with the rejected options and why. A tracked file
  never carries its address, which an outside reader cannot open: it states the reason in place, in one clause.
- **A builder gets two rig runs**, then stops and reports; one rig run goes at a time (`guard-rig.js`).

## Proving it works

- **The rig is the UI test.** It clicks, types, drags and presses keys with real CDP input and asserts what the
  DM would see; a JS `.click()` proves nothing. A part the rig cannot reach (an OS tooltip, a native dialog) is
  named exactly and everything around it is checked.
- **DoD marks read `[rig: <scenario> "<check>"]`**, and `ship.js --accept <spec>` refuses an unmarked line.
- **`/release` runs the release gate's checks locally before the push** (`.claude/commit/gateStamp.js`): always unit tests,
  lint and size guards; the blocker set at low priority when the change touches the app or the rig; of the catalog, the
  components the change can have moved and the pages that draw them; the rules of behaviour when a part they are performed on
  changed. About a minute for a variant of one component, longer for a value or a rule that many share, eleven and a half for the
  whole, which a change of the check itself or one the map cannot follow still reads. `ship.js` refuses a release whose app
  files changed since the last clean run. **No check runs that the change cannot break.** **The blocker set runs only here.**
  CI checks what only the packaged app shows: on Windows, Linux and Mac it opens the installed app and walks its update back
  and forward.
- **The gate stays short, and a new feature owes it no scenario.** A sweep of every screen or every control grows with the
  app, so none is ever a step of it.
- **A check that fails while the app works is rewritten before it blocks a release.**
- **The look is held by components, not by a sweep of the app.** Every detail is drawn by its component
  (`design-method.md`, "Atoms"), and the gate reads the components a change can have moved on the catalog's pages,
  never the catalog whole (`node tools/board-check.js --changed`, which says which and why), and performs the rules of its live examples
  with `behaviour-check`, locally only. Alignment is read there. Every rig run carries a passive observer (`tools/rig/look.js`) whose `LOOK:` lines name clipped
  text, a surface at the window's edge, a covered control, a control with no component and a sub-header off its
  Labelled, and never fail a scenario.
- **An audit is run when the DM asks for one**, with three walks by hand, a rig run each: `coverage` (every surface, with a
  `LINE:` for a row off its line), `controls` (every control pressed) and `twins` (look-alikes), then `node tools/coverage.js`.
  Whoever runs it brings their rows up to date; nobody else owes them one. It opens every screen, never a sample; its close-ups go to a fresh reviewer with
  only `design-method.md`, `design-evermist.md` and `docs/design-system/registry.md`; its report opens with what it did not check; a finding the DM makes afterwards gets a
  line in the brain's audit misses topic.
- **A capped measurement uses software rendering** under `systemd-run --user --scope`. Judge speed from the work
  per pixel and per frame and from weak-machine reports.
- **Never ask the DM to open Chrome.** Backup, export and restore are the one hand check: their save dialog is
  native.

## Showing the DM

- **A board of an existing window loads the app's stylesheets and code**; the proposal is overrides on top.
- **The TV view is shown as real Player frames**, never a drawing of one. The rig may capture real Player and DM
  frames for a board; a capture is a look, so it follows the rig skill's rules.
- **A board is checked on publish**: `guard-board.js` runs the alignment sweep on any page linking `src/css/` and
  refuses one with a misaligned row, naming it. Captions in `p` or headings are prose and left out; an option that
  shows today's look on purpose carries `data-as-is` and is left out too.
- **The DM opens the design system's catalog with `npm start catalog`**; it reads the checkout's working files, so it
  is always today's. «Открой каталог» from the DM still means the browser pane, for work not yet on main:
  `preview_start` `evermist`, then `http://localhost:<port>/tools/catalog.html`.
- **«Правки из каталога» means: read `.claude/private/catalog-edits.md`**, apply each line, a value in
  `docs/design-system/values.json`, what a component is or its words in its record of `components.json` beside it, then `node tools/design-registry.js` (another role on the same raw value moves with it: point this
  one at a raw value of its own unless both should), run the checks the change can break, and show the DM what moved.
- **Describe a change by what the DM sees at the table**, and ask only questions whose answers look different at
  the table.

## Shipping

- **Every edit ships when the DM asks**, every edit of your own included.
- **A shipping commit is a release, and its message is the public release note.** `.claude/commit/release.md`
  carries the rules; `check-notes.js` enforces the mechanical ones.
- **Push to `release/<version>` or `change/<slug>`, never to `main`.** A version bump means "release this":
  only when a change touches `build.files`. Patch for normal changes, minor for a notable feature, major for
  a breaking overhaul. Docs, tests, tooling and the rig take `change/**` and no bump.
- **A push that ships nothing (a measurement, a probe) goes to any other branch without a yes**: no release
  workflow fires on it.
- **«Джеронимо» in a DM message lifts the yes for every release of that session**, red-gate fixes included.
- **Never merge the pull request, and never tag or publish by hand.** The `land` job fast-forwards `main` to
  the gated commit; the workflow tags and publishes. GitHub refuses a push to `main` that skipped the tests.
- **While another release or change is in CI, `ship.js` waits**, then catches up with main and renumbers.
- **A red gate keeps its version number**: the fix amends the version commit (`release.md`, "On red").
- **To pull a bad release: `/rollback`.** A `git revert` does not undo one.
- **The Mac build stays unsigned.** Never propose paying for signing or notarising.
