# Architecture - how the app tests itself

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md): unit tests, the house rules and the test rig, in the present tense.

Two things, answering different questions.

**The unit tests** (`npm test`) cover what breaks without anyone seeing it: saving, backing up,
moving and syncing the library, and reading a module, a PDF, a stat block or a floor plan. A
few more cover rare geometry and rules cases the rig never reaches. Plain functions, values in
and values out. Nothing that touches the screen.
They also check the packaging: every script and stylesheet the app loads has to be one the
installer actually ships, because a file left out fails silently rather than erroring.

**The rig** (`npm run rig`) covers everything the running app has to be looked at to know.
It starts the real app the way you do, waits for it to finish loading, then drives it from the
outside over the Chrome DevTools Protocol: import a map, flip a switch, open the Player window,
reveal an area. Then it reads back what actually happened. Each scenario reports as it finishes,
so a long run shows where it is, and the last line is the verdict: PASS or FAIL.
On a Linux desktop session the rig runs every app on one virtual KWin screen of its own, and stops if there is none; elsewhere it uses the screen it is given. There it also runs inside a `systemd-run --user` scope that limits its CPU, memory and disk weight (`tools/rig/host.js`). On every machine one run goes at a time: a second waits on a lock file in the temp folder.

**The load probe** (`tools/loadprobe/`, outside the build) measures load on a weak machine and is not part of the gate. Run by the installed app's binary as Node, it starts a second Evermist on a temporary `--user-data-dir` with a debugging port and its update download blocked, builds a generated test library, then runs 12 layered steps (empty, 4K, 8K, TV, fog, weather, five effects including Thorns, animated map, two maps, Campaign of 200 maps with backdrop, pictures, a fight with the turn order on the TV). Each step reports memory, CPU and frames drawn per window, beside the hardware and other programs' load, in one text report. It closes only the process it started; setup per step is capped at 2 minutes and the run at 25. `dmpc.js` runs it on the DM's PC inside the rig's hidden screen (`hiddenDisplay()` in `tools/rig/host.js`, shared with `run.js`) and lock, in an office-laptop sandbox; `guard-screen.js` allows that one command.

The whole suite also runs on every release, against the installed application rather than the
source - see "How a version reaches you" below.

Driving the app's *own* Electron shell is the point. An earlier harness stood up a second shell
of its own, which meant none of the file-handling existed and half the app died on a missing
handler the moment it touched disk. It also could not see the Player window at all, so the
app's central promise, that what the DM reveals is what the table sees, had never been checked
by anything but a person.

- Each run gets a throwaway copy of the app's storage under the system temp folder, so a test
  can import maps and restore backups without ever touching your real library.
- The test maps are drawn and recorded by the app itself at the start of a run, so nothing
  binary is stored in the project and no real map has to be pointed at.
- Every acceptance scenario runs on an **animated** map, because that is the only kind you
  use. The suite used to run on still images, which meant it proved the app worked in a
  case that never happens and said nothing about the one that always does. The two are
  genuinely different inside: your window hands the video to the browser to draw, the
  Player has to repaint its picture from it every frame, fog lies over a moving image,
  and panning moves the video rather than the graphics layer. A clip is recorded once
  per run and shared, so covering the real case costs seconds, not minutes.
- Screenshots, generated maps and the throwaway storage all stay out of the project folder.
- `tools/` ships in the repository but not inside the installer, so none of this reaches you.
- A run no longer takes the machine. Both windows are parked off the side of the screen and
  keep drawing there, so you can carry on working while one is going. `--visible` leaves them
  on screen when you want to watch.
- Every run uses the same window size as the build server, down to the pixel. A run here and
  a run on the release gate are the same run. Before this, checks that depended on the window
  size passed here and failed there, and each one cost a twenty-minute run to find.
- A scenario that gives up part way through is reported and the run carries on. One stuck wait
  used to end the whole thing, so a long run came back naming one problem and hiding the rest.
  A scenario that hangs rather than gives up is abandoned after five minutes and the run moves
  to the next one, so a single stuck file can no longer spend the whole run saying so.
- No scenario waits a fixed number of milliseconds for something to happen. It waits for the
  thing itself - a value to arrive, a crossfade to finish, a window to repaint - and gives up
  with a bound. A hundred fixed waits were the largest reason a run could pass here and fail on
  the slower build server. The handful that remain are the opposite case, where the check is
  that something does *not* happen, and each one has to say in writing why it waits as long as
  it does.

One set of scenarios gates a release: **blockers**, a few journeys whose failure would stop the DM at
the table (the app launches, a map is prepared, a table session runs, work is kept). Each file's pass
criteria are written in plain English at the top. A criterion that can only be judged by eye stays
in the file and is reported as unchecked rather than quietly dropped. The local gate runs nothing else of the rig's. Three
**walks** over the whole app (`WALKS` in `tools/rig/run.js`) are tools for an audit, run by hand, each a run of its own: `twins`, the controls that look alike;
`coverage`, every surface; `controls`, every control. A sweep of the whole app grows with it, which is why none is part of a
release and a new control owes them no row: whoever runs the audit brings their lists up to date. A walk that
failed is not run again: it names its own step. Any other scenario is a one-off probe run by name.

Two scenarios stand apart from the rest. One closes the app and opens it again on a library
that already has maps in it, which is what you do between sessions and what nothing else could
reach - every other scenario starts on an empty library by design. The other runs the handful
of things that depend on the window's shape at three different window sizes, from a laptop to
a wide monitor, so pinning every other run to one size costs no coverage.

An acceptance file covers one whole feature and ends at the Player window. It opens with the
feature's goal in a sentence - "the DM draws a shape with any tool, in any fog mode, and the
players see the result" - and every check either serves that sentence or does not belong. The
many combinations a feature allows are swept on the DM, where they are cheap; the Player is
then checked once per distinct outcome, because everything crosses to it through one message
and checking each combination there would prove the same delivery over and over.

Two things keep the rig from being a tool nobody remembers. Editing anything the app ships now
raises a one-line reminder if no scenario moved with it, which is a hint and not a refusal -
plenty of changes genuinely need no new scenario. And a scenario is only believed once it has
been made to **fail**: the code under it is deliberately broken, the failure is read to check it
names the right thing, and the code goes back. One written after the code it covers has only
ever seen a pass, which is not the same as working.

## What the catalog check reads

`node tools/board-check.js --changed` compares each changed file with its version at the merge-base with `main`, and
`tools/catalog-scope.js` answers which components it can have moved, each with why:

| What changed | What it can have moved |
|---|---|
| A rule of a stylesheet, added, removed, changed or moved past another | The components its selector names; a variant's rule, the one that wears the variant; `.ui-btn` alone, every tier |
| A value, in `values.json` or on `:root` | The components of every rule that reads it, through another role or a shared raw value too |
| A record of `components.json` | Its component |
| A function of a script the catalog loads | The component it builds; a helper, every component built in that file |
| A drawing of the catalog | The component it draws |
| The check itself, the catalog's own page, a shared drawing, a rule on bare elements, an icon, anything else of the design system | The whole catalog, naming the file |

Then the drawn catalog is asked which other pages hold one of those components, or meet one of the changed selectors, inside
their samples: the list is read from the page, never kept by hand. A component's own page is read whole with its tile; a page
that only holds one, by its samples, with its table of combinations when that holds it. The catalog's own lists (tiles by task, values,
review) repeat those drawings and are read with the whole alone, which `node tools/board-check.js "tools/catalog.html?all"`
asks for by name.

## The exam: can the checks fail

`node tools/exam.js` (or `npm run exam`) measures the design system's checks. It seeds one fault at a time into a scratch copy
of the working tree in the system temp folder, runs the unit tests and lint there, and asks whether the check that owns
the rule went red. A red from another check is luck and counts as a failure, and so does a seed whose anchor text is
gone. The working tree is only read, no window opens, and nothing reaches `.axiom/test-reds.jsonl`. It exits 0 only when
every fault is caught by its own check. `--only <id,id>` runs a few faults, `--json` prints the verdicts for a machine.

A fault is one record in `tools/exam/faults.js`, whose header names the fields: `intent` says it in words that hold in any
technology, `seed` does it here, `caughtBy` names the owning check. To add one, write the record, then run it with `--only`.
`pending` marks a fault whose check is still to be written. `live` marks one that only a walk over the running app
catches: the exam lists it apart and leaves it out of its verdict.

The exam is no step of the release gate. The session that adds or changes one of these checks runs it, on the faults that check owns.

## What checks what

| Check | Runs | Enforces |
|---|---|---|
| Guard hooks in `.claude/hooks/` and the axiom plugin's | On every edit in a Claude session | Doc size and shape, the inline script, comment share, repeated sentences, module size, skill and docs-map hints (the table in `docs/ARCHITECTURE.md`), the screen, rig sets while building, stashes |
| `tools/check-guards.js` | CI, every push | The blocking guards over the whole tree, whoever edited it |
| `npm test` | CI, every push; `/release` | App logic, packaging, and the prose rules in `test/rules.test.js` |
| `tools/check-release.js` | CI, `decide` | Branch, version and release-title agreement |
| `tools/check-guards.js` | `/release` | The same guards CI runs, before the push |
| The rig's blocker set | `/release`'s local gate, for a change of the app or the rig; CI runs `launch` alone, on the installed app, on Windows, Linux and Mac | The app starts, preps a map, runs a table session and keeps the DM's work |
| `test/designSystem.test.js` | CI, every push; `/release` | Colours, radii, type sizes, gaps and atom sizes against `docs/design-system/registry.md` |
| `test/designSystem.test.js`, components | CI, every push; `/release` | An atom's own properties set only in `components.css`, every `<button>` built as a component, no few-pixel nudges, no Esc handler or closing press outside `menu.js`, `field.js`, `escape.js` and `freeWindow.js` |
| The local gate (`.claude/commit/gateStamp.js`) | `/release`, every release that changes the app; `ship.js` refuses one without a clean run on its files. The catalog runs here only, never in CI | `npm test`, lint and the size guards; the blocker set at low priority when the change touches the app or the rig; the catalog's pages of the components the change can have moved (`tools/catalog-scope.js`, see "What the catalog check reads") through `board-check`, measured in slices of a 16000px window: one text size per row and no capless glyph as text; on the rendered pixels, averaged over where the page can land, icons, plates and switches within 0.25px of the capitals and bare texts on one baseline, every animation held while it is read; off the layout (`tools/rig/lines.js`), the same rule inside plates and pills too, with dots drawn round; a page that logs an error fails. The catalog is measured at the app's own zoom, in the font the desktop gives the app (`tools/rig/host.js` `desktopFont`). Then, when a file its rules are performed on changed (the live example, a script of the app it loads, the check's own tools; never a stylesheet), `tools/behaviour-check.js`, in under two minutes: every rule of the catalog's live examples (menus, free windows, the rail button, rename in place) performed with real mouse, wheel and keys in a window that never shows, read off the screen, and ticked by the example |
| The rig's observer (`tools/rig/look.js`) | Every rig run, on every DM window | `LOOK:` lines, never a failure, the coverage walk's run included, where most name a control under a window opened over it: clipped text, a surface within 8px of the window's edge or past it, a covered control, a `<button>` or `<input>` with no component class, a sub-header outside its Labelled or not 6 from what it names |
| The coverage walk (`npm run rig -- coverage`, about five minutes; `EVERMIST_COVERAGE_PART=<name>` walks one part) | By hand, at an audit | Every surface opened, every element on it judged by default-deny (`tools/coverage/judge.js`): a component, a part of one, content or a violation, and one violation fails it. Every visual line is read off the layout too (`tools/rig/lines.js`): a text off its line, a plate, an icon or a dot off the capitals beside it, or a dot no whole number of pixels wide fails it, one `LINE:` a kind of row. The walk also fails when the app draws in another font than the checks do. `node tools/coverage.js <file>` reports the violations, the surfaces nobody opened, reuse and the controls nobody operates |
| The look-alikes (`npm run rig -- twins --dm-size 1600x900`, about two minutes; `EVERMIST_TWINS_PART=<name>` runs one group) | By hand, at an audit | Every member of a group of controls that look alike given the same presses, each coming to the group's one answer; one that answers otherwise stands in `apart` with its reason |
| `test/catalogScope.test.js` | CI, every push; `/release` | The map from a change to the components it can have moved: a rule, a value, a record, a builder, a helper, a file of the check, a file it cannot follow |
| `test/lines.test.js` | CI, every push; `/release` | The verdict of that reading: a row that fails and one that passes for each part of the alignment rule |
| `test/designGrowth.test.js` | CI, every push; `/release` | The design system's own growth: a component, a variant or a state of `components.css` that no record of `docs/design-system/components.json` holds, or a record nothing draws, a value with no row in `docs/design-system/registry.md`, a variant the catalog does not draw, or one a single screen uses with no reason; the list of those still open may only shrink |
| `test/designValues.test.js` | CI, every push; `/release` | The values as data (`docs/design-system/values.json`): the `:root` of `base.css` and the registry's token tables are what `node tools/design-registry.js` writes from it, no value stands on `:root` outside that block, every role points at a raw value and every raw one is used |
| `test/designComponents.test.js` | CI, every push; `/release` | The components as records (`docs/design-system/components.json`): the registry's component tables are what `node tools/design-registry.js` writes from them, each record holds the fields its kind needs in their order, and every function one names is there |
| `test/designRules.test.js` | CI, every push; `/release` | The rules' own files: the method names nothing of this app, both files of prose load for every file that draws the interface and for none of the listed kinds that do not, and a pointer to a document's section names one that is there |
| `test/designBypass.test.js` | CI, every push; `/release` | The ways round the shared parts: a drag past `uiPull` or `uiDragWire`, a shortcut that fires while typing, a failure told past `uiFailed`, a surface shown by a style, a glyph written as text, a pressed component on no button, a stylesheet made by a script, a canvas not on the list |
| `test/designContrast.test.js` | CI, every push; `/release` | A text colour and a ground laid by one rule are a pair of the Contrast table, and `--g-mute` stands only on what the rules keep dim. A pair made by two rules, or over a picture, is left to the observer |
| `test/exam.test.js` | CI, every push; `/release` | How the exam judges a red, seeds a fault and reads its records. The exam itself is `node tools/exam.js` |
| `test/heldBy.test.js` | CI, every push; `/release` | Every row of "Held by" (`docs/design-system/registry.md`) names a check that can stop a release, read from the gate's own steps and scenarios, or stands in its accepted gaps, as each rule a walk alone reads does; a behaviour check that sends no input or compares nothing fails. It reads the source, so a check that compares the wrong thing passes |
| The controls' check (`npm run rig -- controls`, about seven minutes; `EVERMIST_CONTROLS_PART=<name>` runs one part) | By hand, at an audit | Each control of a table pressed, dragged or filled with real input, and what the DM then sees, which must not hold before it. With `EVERMIST_RIG_CONTROLS=<log>` set, a run of it, the blocker set or `behaviour-check` writes down what it pressed, and `node tools/coverage.js <coverage.json> <log> …` names the controls no check operates: one counts when a passed check follows its press before the next |
| The coverage scan (`tools/coverage/scan.js`) | `npm test` | Look outside `components.css` and elements made without a component |
| The wall round an app under test (`tools/rig/host.js` `noDesktop`, `tools/rig/noDialogs.js`) | Every rig, `board-check`, `behaviour-check` and load-probe launch | No link, folder or native dialog reaches the DM's desktop: stand-in openers and a dead session bus write down what was asked |
| `guard-board.js` (`tools/board-check.js`) | Every Artifact publish of a page that links `src/css/` | A mockup board's rows against the same alignment checks as the look check, in a window that never shows; a faulty board is refused with its rows named, so the DM sees only clean boards and has nothing to do |
| `check-notes.js` | `/release` | Release-note mechanics |
| The plugin's builder guard | Every builder launch | A brief's four fields, an `Accept:` of what the DM does → sees |
| `ship.js --accept` | `/release`, every release | Every DoD line of every shipped spec marked as proven, user lines written as does → sees |
| `permissions.deny` in `.claude/settings.json` | Always | No Chrome browser tool |

A habit that keeps slipping earns a check in this table.
