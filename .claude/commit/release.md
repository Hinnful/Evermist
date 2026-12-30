# Evermist's release path

The `release.guide` of `.claude/axiom.json`: the axiom plugin's `/release` reads each section at its step, and
a section here wins where it differs. **`/release` pushes the change; a version bump makes that push a release**:
`.github/workflows/release.yml` fires on a push to `release/**` or `change/**`. When `package.json` holds a version
with no tag, it runs the unit tests, lint and the size guards, and on Windows, Linux and Mac one machine each builds
the installer, opens the packaged app and walks its update back and forward. Windows and Linux go public together
first; the Mac joins the same release later, or the release goes without it. `main` moves last, once the Mac is
settled, and **the commit message becomes the release notes verbatim**. Nothing public exists until Windows and Linux
are green. The rig's blocker set runs only in the local gate. How the pipeline runs: `docs/architecture/releases.md`.

The gate is `node .claude/commit/gateStamp.js` (`release.gate`), and **it runs only what the change can break**:

- always unit tests, lint and the size guards;
- the rig's blocker set at low priority, when the change touches the app or the rig;
- of the catalog, the components the change can have moved and the pages that draw them (`node tools/board-check.js --changed`),
  each named with its reason; nothing when nothing of the interface moved, and the whole catalog when the check itself changed or
  the map cannot follow the change, with the file that made it so;
- the rules of the catalog's live examples through `behaviour-check`, under two minutes, when a part they are performed on
  changed: the live example, a script of the app it loads, or the check. A stylesheet alone never runs them.

`board-check` takes about a minute for a variant of one component, longer for a value or a rule many components share, and eleven
and a half minutes for the whole catalog. A clean run stamps the app's files in the run folder, and
`ship.js` refuses a release whose files changed since. A fault in the catalog is fixed in its component. `--full` runs every
step, the whole catalog among them, and is for a doubt. The walks over the whole app and the exam are never part of a release.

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

**Show what the design system grew by with the notes**: run `node tools/design-growth.js` and put its lines under them, before the
yes. It reads the components, variants, states, values, behaviour rules, accepted gaps and variants one screen alone uses against the merge-base with
`origin/main`. Leave it out of the public note; a line nobody decided on is settled before the push.

## Ship

- **A shipping commit is a release, and its message is the public release note.** `ship.js` (`release.ship`) picks
  `release/<version>` for an untagged version and `change/<slug>` otherwise.
- **Pass `--accept <spec>` for every item the change ships**; a `release/**` push needs at least one. Pass
  `--slug <name>` for a `change/**` push, and `--task "<title>"` for every task it closes: the plugin checks that the
  task is open in the brain and closes it after the push.
- **While another release or change is in CI, `ship.js` stops with `WAIT`** and prints a wait loop: run it with the
  Monitor tool, then run `/release`'s tail again. A release that waits only for its Mac does not hold this one:
  `ship.js` starts "Finish a release without Mac" for it first. It then moves this work onto the new main, replays the bump on
  main's version and renumbers the Summary. The yes stands, since it covers the text; say the new number in the
  report. A conflict stops it with the files named.
- **`ship.js` updates Electron** to the newest the `package.json` range allows on a release, checks the branch, the
  version and the files agree with the rules CI applies, and refuses a guarded file (`index.html`, `CLAUDE.md`,
  the baselines) the commit would not carry.
- **When another session opened the branch's pull request**, the line `ship.js` prints closes that one first: the
  app arms the CI monitor only for a pull request it watched this session open.
- **Never merge the pull request, and never tag or publish by hand.** The `land` job
  fast-forwards `main` at the end of the run, once the Mac is settled, and the pull request closes as merged; `cleanup`
  then deletes the branch. A merge, rebase or squash would put a tree on `main` that no gate drove.

## After the push

Nothing beyond the plugin's steps: open the pull request, arm the monitor, rename the chat, report the short hash and
the link. CI writes the in-app What's new list when it builds, so nothing is amended after the commit.

## On red

"Sum up" goes red whenever there is something to do, and the CI monitor wakes the session. Run
`node tools/ci-jobs.js next <run id>`; it reads the run's jobs and prints one of these, and the session acts on it
unasked:

- **`rerun`**: a platform job got no machine, or was cancelled at its limit outside the update proof. Run
  `gh run rerun <run id> --failed`. Windows and Linux get three attempts, the Mac ten.
- **`fix`**: a check failed on a machine. Read the log first. "Could not start the app" or a build step cut by the
  limit is the machine: rerun. Anything else is the app or the pipeline until the log proves otherwise: a rerun hides
  a red, and one called flaky once shipped an autosave bug.
- **`finish-without-mac`**: the Mac got no machine ten times. Run
  `gh workflow run finish-without-mac.yml --ref main -f version=<version>`: main moves, the release page says it has
  no Mac version, the branch goes. The next release brings the Mac its changes.
- **`mac-failed`**: the Mac failed after Windows and Linux went out. main already moved and the page says the release
  has no Mac version. The tag is public, so nothing is amended: fix the Mac on the next ordinary release and tell the
  DM what failed.
- **`stop`**: three attempts used, or the run was cancelled. Tell the DM what stopped and why.
- **`done`**: report the release.

A session that comes back to an unfinished push (the SessionStart hook names it) runs `next` first.

### Fixing

- **Nothing public happened while Windows or Linux are red.** No tag, no release page, users untouched.
- **THE VERSION DOES NOT MOVE.** Nothing published under it, so the number is unused.
- **Reproduce a geometry or layout failure locally rather than by pushing again.** A runner has a 1024x768 virtual
  display; `npm run rig -- <name> --dm-size 1008x681 --player-size 1024x768` reproduces it here in half a minute.
- **The fix amends the version commit, never lands on top: one version is one commit.** Run the local gate, then
  write `notes.txt` from `git log -1 --format=%B` and run `/release`'s tail with `--amend -- <paths>`; the plugin hands
  it to `ship.js` unchanged. It folds the paths into the commit and force-pushes with a lease on the SHA it last saw.
  An amend that edits a test or a scenario needs its line in `disclosure.txt`, or `ship.js` refuses it.
- **An amend that keeps the notes word for word needs no new yes** (the DM's order, 2026-12-18): the yes covered the
  version. An amend that changes the notes goes back through the DM's yes, unless the session holds «Джеронимо».
- **Three amends without green, and the session stops** and writes to the DM what failed each time.
- **Force-pushing rewrites a commit other branches may sit on.** Check `git branch --contains HEAD` first, and say
  which branches need a rebase.
