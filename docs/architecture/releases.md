# Architecture - how a version reaches you

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md): the release pipeline, its checks and how installed copies update, in the present tense.

No change is pushed to `main` directly. `main` is protected, and the check it demands is the pipeline's own
"Unit tests and lint" job, so the server refuses any commit that job never passed, the repo's owner included. Every
change goes to a branch first, and a pull request is opened from it so the run, and any failed attempt before it,
keeps a page of its own.

A push to that branch runs `.github/workflows/release.yml`. It looks at `package.json`'s version, and if that version
has no tag yet, it treats the push as a release. A change that bumps nothing builds nothing, unless it touches what CI
itself runs.

## What CI checks, and what it leaves to the local gate

CI checks only what kills the app for every user and what only the packaged app shows. On Windows, Linux and Mac one
machine each builds the installer, opens the packaged app (the rig's `launch` scenario) and walks its update back and
forward: it builds two copies of its own against a feed on the machine, installs the older one, updates it through
the Restart button, walks back and forward again, and checks that each swapped copy opens. On Linux the AppImage first
opens on a stock Ubuntu, with no kernel setting changed and no FUSE added. A file missing from the installer shows
only here; the local gate runs the loose sources.

The rig's blocker set runs only in the local gate (`.claude/commit/gateStamp.js`), before the push, and `ship.js`
refuses a push whose app files changed since its last clean run. Bugs that show only on Windows, or only on a slow
machine, are the price: CI no longer drives the app's features.

## How a release goes out

1. **Check version, branch and notes** decides whether this is a release, whether the platform jobs run (a release, a
   `platformrig/**` probe, or a change to what CI runs: `tools/ci-jobs.js platforms`) and whether `site/` changed. It
   runs the branch rules, the notes checker and the size guards. **Unit tests and lint** runs beside it on every push.
2. **Windows**, **Linux** and **Mac** run side by side, one machine each, with the same steps.
3. **Publish (Windows, Linux)** waits for both, then creates a draft release with no files, uploads the files one at a
   time with retries (the update pointers last), checks every size, makes the release public and adds the line "The
   Mac version is on its way". The tag appears here. Nothing public exists while Windows or Linux is red.
4. **Publish (Mac)** waits for the Mac and for that publish, adds the Mac files to the same release, checks every
   `latest*.yml` on it and takes the line off.
5. **Move main to this commit** runs last, on every result, and decides from the run's own job list
   (`tools/ci-jobs.js land`), never from `needs`: a job GitHub never started folds into a result that reads like
   neither failure nor cancel. It fast-forwards `main` once the Mac is settled: passed, or failed on a machine (then
   the page says the release has no Mac version). A Mac still owed a machine keeps `main`, and so the pull request,
   waiting. The pull request closes as merged when `main` moves, and **Delete the release branch** follows. The
   merge is never a squash or a rebase: those mint a new commit, and `main` would carry a tree nothing ever tested.
   When `site/` changed, land starts the home page's own run (`site.yml`); a push by the job's token starts nothing.
6. **Sum up** writes a table above the jobs (per system: opens, updates, machine, files) and goes red whenever the
   session has something to do.

A change with no bump moves `main` once the checks pass; its Mac, when the platform jobs ran, never holds it. A push
to `platformrig/**` runs the checks and the three platform jobs and stops.

## When something is red

The app's CI monitor wakes the session only on a failed check, so "Sum up" fails whenever there is work. The session
runs `node tools/ci-jobs.js next <run id>` and acts as `.claude/commit/release.md`, "On red", says: it reruns the
failed jobs of the same run when a platform got no machine or was cut at its limit outside the update proof (Windows
and Linux three attempts, the Mac ten); it fixes and amends a failed check; after ten lost Mac attempts it starts
**"Finish a release without Mac"** (`finish-without-mac.yml`), which moves `main`, puts the "no Mac version" line on
the page with a link to the newest release that has one, and deletes the branch. A Mac that fails after Windows and
Linux went out is not amended, since the tag is public; its fix rides the next release.

"No machine" is a job cancelled with no runner after its 15 minutes in GitHub's queue. A job cancelled with no runner
and no wait was cancelled with its run. A limit hit inside the update proof is red, never a slow runner: a hang there
is the bug the step exists to catch, so the step carries its own limit and fails instead.

A rerun runs the failed jobs again and every job that needs them; the run page shows the newest attempt, so a Mac that
passes on its fourth attempt turns the release green. A session that was closed, or whose PC was off, finds its
unfinished push at its next start (`.claude/hooks/unfinished-release.js`).

**Time.** Windows and Linux go public within 20 minutes of the push on a usual runner. Each platform and publish job
states its `USUAL_MINUTES` (a clean run: Windows about 10, Linux 3, Mac 8), and `test/ciTimeLimits.test.js` holds the
chain to "Publish (Windows, Linux)" at 20 and every limit at twice the usual minutes or more. Runners differ 2-4x in
speed; a slow one cut at its limit is rerun.

## Notes, rollback and updates

The release notes are a commit message: the publisher takes it from the newest commit titled "<version> - "
(`tools/release-notes.js`), falling back to the commit that set the version. One version is one commit, so a red
check's fix amends that same commit, which keeps the notes on the commit the release is named after. A major release
(X.0.0) covers everything since the previous major and is exempt from the 7-point limit on notes.

**Taking a release back** is not a matter of undoing the commit. The app asks GitHub for its newest release
(`releases/latest`, not `main`), so a broken version keeps being offered until that release and its tag are deleted.
Once they are, the previous version becomes the newest, and because the app may move backwards it offers that older
version through the same Restart button. Nothing installs itself, so each person still chooses when.

A copy the AppImage updater starts (`APPIMAGE_SILENT_INSTALL=true`) retries the single-instance lock every 250 ms for 10 s and logs "[update] the relaunched copy took the lock" or "gave up"; the old copy ignores second-instance while quitting.

`site-check.yml` ("Home page on a weak machine") is manual only: it opens the home page on a Windows machine with no
graphics chip and reports times and freezes; it ships nothing. `site.yml` publishes `site/` from `main` to GitHub
Pages, started by land or by hand.

## What `/release` holds by script

`/release` is the harness plugin's command; `.claude/harness.json` hands it Evermist's release path
(`.claude/commit/release.md`). The plugin's hooks record each DM message, refuse the notes, the filer and the
skill until a DM message orders a commit, name unlanded work and leftover run folders, refuse a stash, and hold the
turn after a push until the CI monitor is armed and the chat carries the Summary line. Run folders are
`.harness/runs/<session>/` in the main checkout.

- `gateStamp.js` is the gate: a clean run stamps the app's files for `ship.js`.
- `check-notes.js` runs after the plugin's checker and refuses private words and the campaign names read from the
  running app.
- `ship.js` first reports, and never blocks on, a newest release with no `latest-mac.yml`, saying whether its Mac
  got no machine or failed. It lints the whole tree on every push, since CI's lint covers files the local gate skips.
- `ship.js` waits while another release or change is in CI, except for a release that waits only for its Mac (its
  tag exists, its branch is still up): it starts "Finish a release without Mac" for that one first.
- `ship.js` runs after the plugin's own checks of the yes, the backlog and the DoD marks, and checks the yes again
  from the same files: an amend that touches nothing shipped skips it, an amend that keeps the pushed version's notes
  word for word skips it, and so does every push of a session whose run
  folder holds `geronimo` (the plugin's hook writes it when a DM message says «Джеронимо»). It refuses a release without
  `docs/BACKLOG.md` among its paths (unless `--no-backlog`) and an amend that edits a test or scenario with no
  disclosure line naming it. It clears `notes.txt` after the push. It opens no pull request: it prints the
  `gh pr create` line and the session runs it, so the app can arm Auto-fix. An open pull request is kept only when
  this session pushed its branch before; otherwise the printed command closes the other one and opens a new one.
  It updates Electron with `npm update electron --package-lock-only`, so only `package-lock.json` changes and the
  release still takes the newest Electron the `package.json` range allows; CI installs from the lock. In a worktree
  `node_modules` links to the main checkout's, which a full update would replace with a tree lacking the Electron binary.
- No hook guards shipping. GitHub's branch protection refuses a push to `main` without the unit tests, and the
  DM's direct order outranks the shipping rules. `/rollback` runs through `tools/rollback.js`.
- Still prose: the bump size, what to file, `/voice`, and sending
  `notes.txt` as a file.

## A new Claude account on this machine

1. Sign in and open the Evermist folder. The repo's rules, guards, skills and reply style load
   from the folder by themselves.
2. Run `gh auth status`. `gh` is authenticated to GitHub, not to Claude, so it keeps working.
3. The Code tab's CI monitor, cloud environments and published artifacts belong to the old
   account. Re-create what is still needed; nothing in the repo depends on them.
