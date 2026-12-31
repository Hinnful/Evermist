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
in the file and is reported as unchecked rather than quietly dropped. The local gate runs nothing else of the rig's. A sweep
of the whole app grows with it, so there is none, and a new control owes no scenario. Any other scenario is a one-off probe run by name.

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

## What checks what

| Check | Runs | Enforces |
|---|---|---|
| Guard hooks in `.claude/hooks/` and the axiom plugin's | On every edit in a Claude session | Doc size and shape, the inline script, comment share, repeated sentences, module size, skill and docs-map hints (the table in `docs/ARCHITECTURE.md`), the screen, rig sets while building, stashes |
| `tools/check-guards.js` | CI, every push | The blocking guards over the whole tree, whoever edited it |
| `npm test` | CI, every push; `/release` | App logic, packaging, and the prose rules in `test/rules.test.js` |
| `tools/check-release.js` | CI, `decide` | Branch, version and release-title agreement |
| `tools/check-guards.js` | `/release` | The same guards CI runs, before the push |
| The rig's blocker set | `/release`'s local gate, for a change of the app or the rig; CI runs `launch` alone, on the installed app, on Windows, Linux and Mac | The app starts, preps a map, runs a table session and keeps the DM's work |
| `test/closedScreens.test.js` | CI, every push; `/release` | The ban (`closed-screens/check.mjs`): a screen draws nothing of its own, the library knows nothing of the app, a number or a colour stands in `values.css` alone, one name is one part. No list of exceptions; what the project sets, and what opens the ban a little, stands in `closed-screens/settings.json` and is printed at every run |
| `closed-screens/contrast.test.mjs` | CI, every push; `/release` | Every pair of `contrast` in `closed-screens/settings.json` is read by WCAG and by APCA. Like the ban, it is Playbook's file, the same in every project |
| `test/kitRules.test.js` | CI, every push; `/release` | What the library holds to: a surface is hidden only as its motion ends, a script moves nothing past `motion.js`, a transition takes its time from the values, a key of the whole page asks whether a field is typed in, Esc is answered in the shared parts alone, no heading in capitals and no coloured stripe |
| `test/catalog.test.js` | CI, every push; `/release` | Every name in the catalog still names a part of the library, a value of `values.css` or an icon, and the edits saved from it read as a list |
| `test/behaviour.test.js` | CI, every push; `/release` | `tools/behaviour-check.js` performs every rule of `tools/catalog/behaviour.js` and no other, and the gate runs it again when a part the live example loads changed |
| The local gate (`.claude/commit/gateStamp.js`) | `/release`, every release that changes the app; `ship.js` refuses one without a clean run on its files. | `npm test`, lint and the size guards; the blocker set at low priority when the change touches the app or the rig. Then, when a file its rules are performed on changed (the live example, a script of the app it loads, the check's own tools; never a stylesheet), `tools/behaviour-check.js`, in under two minutes: every rule of the catalog's live examples (menus, free windows, the rail button, rename in place) performed with real mouse, wheel and keys in a window that never shows, read off the screen, and ticked by the example |
| The rig's observer (`tools/rig/look.js`) | Every rig run, on every DM window | `LOOK:` lines, never a failure: clipped text, a surface within 8px of the window's edge or past it, a covered control, a text that cannot be read on its ground, a disabled control with no why |
| `test/designRules.test.js` | CI, every push; `/release` | The rules' own files: the method names nothing of this app, the short rule of closed screens loads for every screen and part, the look's rules for every file that draws, and a pointer to a document's section names one that is there |
| `test/designContrast.test.js` | CI, every push; `/release` | A text colour and a ground laid by one rule of the library are a pair of `contrast` in `closed-screens/settings.json`, and `--g-mute` stands only on what is kept dim (`tools/rig/contrast.js`). A pair made by two rules, or over a picture, is left to the observer |
| The wall round an app under test (`tools/rig/host.js` `noDesktop`, `tools/rig/noDialogs.js`) | Every rig, `behaviour-check` and load-probe launch | No link, folder or native dialog reaches the DM's desktop: stand-in openers and a dead session bus write down what was asked |
| `check-notes.js` | `/release` | Release-note mechanics |
| The plugin's builder guard | Every builder launch | A brief's four fields, an `Accept:` of what the DM does → sees |
| `ship.js --accept` | `/release`, every release | Every DoD line of every shipped spec marked as proven, user lines written as does → sees |
| `permissions.deny` in `.claude/settings.json` | Always | No Chrome browser tool |

A habit that keeps slipping earns a check in this table.
