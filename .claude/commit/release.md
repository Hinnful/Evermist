# Evermist's release path

The `release.guide` of `.claude/harness.json`: the harness plugin's `/release` reads each section at its step, and
a section here wins where it differs. **`/release` pushes the change; a version bump makes that push a release**:
`.github/workflows/release.yml` fires on a push to `release/**` or `change/**`, and when `package.json` holds a
version with no tag it runs the unit tests, lint and the size guards, builds the Windows, Mac and Linux installers,
proves their updates and runs the rig's blocker set against the packaged app. Every one of those blocks. It then
fast-forwards `main`, tags and publishes, and **the commit message becomes the release notes verbatim**. Nothing
public exists until the gate is green. A Mac leg GitHub gives no machine is skipped, and the release
goes out without the Mac files; `ship.js` names the newest release when it still lacks one. The components page runs only here. How the pipeline runs: `docs/architecture/releases.md`.

The gate is `node .claude/commit/gateStamp.js` (`release.gate`): unit tests, lint, the size guards, the components
page through `board-check`, and the rig's blocker set at low priority, about four minutes. A clean run stamps the
app's files in the run folder, and `ship.js` refuses a release whose files changed since. A fault on the components
page is fixed in its component. **The gate runs only what the change can break**: the components page and the blocker
set run only when the change touches the app, the rig or the components page; a change to tests, docs or other tools
runs unit tests, lint and the size guards. Never run the full gate for such a change; `--full` is for a doubt.

## Version

- **The "Shipping" section of `.claude/rules/process.md` is the authority**: a bump only when the change touches
  `build.files`. Docs, tests, tooling and the rig take no bump. `ship.js` refuses a bump that disagrees with the
  files touched, so the only call here is the size.
- **Edit `package.json` yourself.** A tag whose `package.json` disagrees builds wrongly named artifacts.
- **The version heads the Summary**: `1.7.3 - Draw rooms without the card in the way`. A no-bump change has no
  prefix.
- **An unreleased bump keeps its number.** A version committed and not yet tagged is not bumped twice.
- **Ask only when the call is genuinely ambiguous.** One question, with a recommendation.

## Notes

Read `.claude/commit/notes.md` now: Evermist's examples, its vocabulary, "AI assistant" for Claude, and the word
lists both checkers read. `check-notes.js` (`release.notesCheck`) also refuses, while the app is open, the group,
map, road and fight names in it. CI runs the same checker on the commit before anything is published.

## Ship

- **A shipping commit is a release, and its message is the public release note.** `ship.js` (`release.ship`) picks
  `release/<version>` for an untagged version and `change/<slug>` otherwise.
- **Pass `--accept <spec>` for every item the change ships**; a `release/**` push needs at least one. Pass
  `--slug <name>` for a `change/**` push, and `--no-backlog` when a change that bumps nothing leaves the backlog
  untouched (the plugin asks for `docs/BACKLOG.md` on every push).
- **While another release or change is in CI, `ship.js` stops with `WAIT`** and prints a wait loop: run it with the
  Monitor tool, then run `/release`'s tail again. It then moves this work onto the new main, replays the bump on
  main's version and renumbers the Summary. The yes stands, since it covers the text; say the new number in the
  report. A conflict stops it with the files named.
- **`ship.js` updates Electron** to the newest the `package.json` range allows on a release, checks the branch, the
  version and the files agree with the rules CI applies, and refuses a guarded file (`index.html`, `CLAUDE.md`,
  the baselines) the commit would not carry.
- **When another session opened the branch's pull request**, the line `ship.js` prints closes that one first: the
  app arms the CI monitor only for a pull request it watched this session open.
- **Never merge the pull request, and never tag or publish by hand.** The `land` job
  fast-forwards `main` once the gate is green and the pull request closes as merged; `cleanup` then deletes the
  branch. A merge, rebase or squash would put a tree on `main` that no gate drove.

## After the push

Nothing beyond the plugin's steps: open the pull request, arm the monitor, rename the chat, report the short hash and
the link. CI writes the in-app What's new list when it builds, so nothing is amended after the commit.

## On red

- **Nothing public happened.** No tag, no release page, users untouched on the last release.
- **THE VERSION DOES NOT MOVE.** Nothing published under it, so the number is unused.
- **The rig reruns once on its own**, and only when the app never started. Any other rig failure is a red, and
  Linux blocks like Windows.
- **A run that stops for any reason ends with `land` red**, so the CI monitor wakes the session. A run whose only
  red jobs never got a machine is rerun with `gh run rerun --failed`, at most twice; `land`, red behind them, does
  not count as a job that ran.
- **A rig leg cancelled at its time limit with no `FAILED` line in its log is rerun once, unasked**, with
  `gh run rerun --failed`: every check that ran passed and the runner was slow. A second such cancel is a red like any other.
- **Any other job that ran and failed is diagnosed first.** When the diagnosis shows the app works and the DM then
  asks for a rerun, the session reruns it with `gh run rerun --failed`. Unasked, Claude never reruns such a job: a
  rerun hides a red, and one called flaky once shipped an autosave bug.
- **Reproduce a geometry or layout failure locally rather than by pushing again.** A runner has a 1024x768 virtual
  display; `npm run rig -- <name> --dm-size 1008x681 --player-size 1024x768` reproduces it here in half a minute.
- **The fix amends the version commit, never lands on top: one version is one commit.** Evermist uses `--amend` in
  place of the plugin's `--fix`. `ship.js` clears `notes.txt` once it has pushed, so write it from
  `git log -1 --format=%B` first, then run `/release`'s tail with `--amend -- <paths>`; the plugin hands it to
  `ship.js` unchanged. It folds the paths into the commit, takes the message from `notes.txt`, and force-pushes the
  branch with a lease on the SHA it last saw. An amend that edits a test or a scenario needs its line in
  `disclosure.txt`, or `ship.js` refuses it.
- **Amend the message only when the fix changed what users get**: edit `notes.txt` before the run. A rig or CI fix
  changes nothing users see.
- **Force-pushing rewrites a commit other branches may sit on.** Check `git branch --contains HEAD` first, and say
  which branches need a rebase.
- **Who says yes depends on what the fix touches.** A fix outside `build.files` (a scenario, a workflow, a guard)
  changes nothing users get: prove it at the runner's window size and push it back with `--amend`. A fix to a real
  app bug changes what installs, so it goes back through the notes and the DM's yes, unless the session holds
  «Джеронимо»: then every fix ships unasked, notes edits included.
