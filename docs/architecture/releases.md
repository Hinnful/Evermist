# Architecture - how a version reaches you

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md): the release pipeline, its gate and how installed copies update, in the present tense.

No change is pushed to `main` directly. `main` is protected, and the check it demands is the
pipeline's own unit-test job, so the server refuses any commit that job never passed. The refusal
covers everyone, the repo's owner included. Every change goes to a branch first, and a pull request is opened from it so
the run, and any failed attempt before it, keeps a page of its own.

A push to that branch runs the release pipeline. It looks at `package.json`'s version, and if that
version has no tag yet, it treats the push as a release. A change that bumps nothing skips
straight to the landing step and builds nothing.

What happens then, in order. The gate (`gate.yml` builds the installers, `rig.yml` drives the app) runs on Windows,
Mac and Linux at once. On each platform one machine builds the installer and checks its update
pointer, and another builds the packaged app and drives it through the rig: the blocker set on
the Mac, the same set split across two machines on Windows (the table session alone on the second), and `launch`
alone on Linux, whose runner has no graphics card and draws at five frames a second. A run whose app never started
reruns once; any other failure is red. A run whose only red jobs never got a machine is rerun by the session watching
CI, at most twice. A rig leg cancelled at its time limit with no failed check is rerun once by the same session,
unasked: the runner was slow, the app was not. Any other job that ran and failed stays red until the DM, after its
diagnosis, asks for a rerun, and `land`, which goes red behind such a job, does not count as one that ran.
Every scenario runs against the real
packaged application rather than the loose source files, which catches a file that works during
development and is simply missing from the installer. Alongside the gate, `update-proofs.yml`
proves each platform's update: it installs the new build, lets it walk back to an older one and
forward again through the Restart button, and checks that each swapped copy opens.

**Every red Windows or Linux leg stops the release; no Mac leg ever does.** One release is one run, named
after the release. Windows and Linux block through `needs`. The three Mac legs (installer, rig, update proof) run
from calls of their own that nothing `needs`, so a leg that waits for a machine holds nothing. When Windows and Linux
are done, `land` waits for the Mac installer if it started (`tools/check-gate-jobs.js --wait-mac`); the Mac rig and
update proof report on their own, red or not, and hold nothing. The Mac files ship with the release whenever the
Mac installer passed. When it got no machine or went red, `publish` starts the **"Mac files"** workflow
(`mac-files.yml`, with its token's `actions: write`) once the release is public: it builds the Mac installer at the
release's tag through the same gate job ("Gate / Build installer (Mac)"), uploads only the Mac files (installer, zip,
blockmap, `latest-mac.yml`) to the published release with the same one-at-a-time upload and size check
(`tools/upload-release.js`), and checks every `latest*.yml` on the release with `tools/check-update-metadata.js`.
Actions → "Mac files" → Run workflow with a version does the same by hand, for example
`gh workflow run mac-files.yml --ref main -f version=6.9.1`. A "Mac files" run whose installer got no machine starts
the next try itself (its `again` job, `tools/check-gate-jobs.js --no-machine`), up to six runs in all, each named
"(try N)"; an installer that ran and went red is not retried. A skipped leg keeps the release run in progress until GitHub starts it; it then
sees `land`'s wait step has begun and ends green at once. The queue that keeps landings in order sits on `land` and
`publish`, so the next release runs beside such a leg. The next `/release` names a newest release with no
`latest-mac.yml`.

Only if all of that passes does `main` move. The pipeline fast-forwards it onto the exact commit
the gate drove, which is why the merge is never a squash or a rebase: those mint a new commit, and
`main` would then carry a tree nothing ever tested. The pull request closes as merged on its own.

**`land` runs on every result.** Its first step checks each call positively and fails when one did not pass, so
a run that stops for any reason (cancelled, skipped, failed) ends with `land` red and the CI monitor, which wakes
only on a failed check, wakes the session. Before it moves, `tools/check-gate-jobs.js` reads the run attempt's own job list through the API and
refuses unless every job except land, publish and cleanup finished with conclusion success. A whole
called workflow may be skipped only when the version check said it was not needed. The calls check tests each
result for `success` (or `skipped` when not needed), never "not failure".

The last job then creates the tag, creates the release page, and attaches the installers. So a
failure anywhere leaves nothing behind: no tag, no release, no download, and nothing on `main`
either. Whoever is running the app stays on the version they have and never learns anything was
attempted. The branch keeps the failure, and the next change is free to go.

A red gate also uploads what the rig left behind: each scenario's logs and every
screenshot, kept for two weeks under the run.

The release notes are a commit message, and the publisher takes it from the newest commit titled
"<version> - " (`tools/release-notes.js`), falling back to the commit that set the version, rather
than from whatever sits at the top of the branch. One version is one commit, so
the message is written for the person reading the release page rather than for the person who
wrote the code. When the gate goes red, the fix amends that same commit instead of landing on
top of it, which keeps the notes and the passing checks on the commit the release is named
after.

A major release (X.0.0) covers everything since the previous major and is exempt from the 7-point limit on notes.

**Taking a release back** is not a matter of undoing the commit. The app asks GitHub for the
newest release, so a broken version keeps being offered until that release and its tag are
deleted. Once they are, the previous version becomes the newest, and because the app is allowed
to move backwards it offers that older version through the same Restart button. Nothing installs
itself, so each person still chooses when.

A copy the AppImage updater starts (`APPIMAGE_SILENT_INSTALL=true`) retries the single-instance lock every 250 ms for 10 s and logs "[update] the relaunched copy took the lock" or "gave up"; the old copy ignores second-instance while quitting.

## The pipeline, step by step

A push to `release/**` or `change/**` runs `.github/workflows/release.yml`:

1. **Decide.** Is there an untagged version? Did the rig change? Do the branch, the version and
   the files agree?
2. **Unit tests, lint and the size guards** (`verify`), side by side with the gate, the rig and the update proofs, which start after `decide`; a red unit test still blocks land.
3. **The gate**, only for a new version or a rig change: Windows, Mac and Linux each build the
   installer, and the rig drives the packaged app: `blockers` (launch, prep, the example, a table
   session, work kept) on the Mac, the same set on two Windows machines, `launch` alone on Linux. A run whose app never
   started reruns once; any other failure is red. A run whose only red jobs never got a machine is rerun by the session
   watching CI, at most twice, and a rig leg cancelled at its limit with no failed check once; any other job that ran
   and failed stays red until the DM asks for a rerun. **Every red Windows or Linux leg blocks the release; no Mac leg
   does**. GitHub cancels such a leg 15 minutes after it asked for a machine, and that
   cancel colours the run though the release went out; `continue-on-error` does not change it (tried 2026-12-13).
4. **Update proofs**, only for a new version: every platform steps back to an older build and
   forward again through the Restart button.
5. **Land**, on every result: it goes red unless every call passed, and otherwise fast-forwards `main` to the gated commit.
6. **Publish**, only for a new version: a draft release takes each file with retries, every size
   is checked, and only then does the release go public and the tag appear. The Mac files are among them when
   the Mac installer passed; otherwise publish starts "Mac files", which adds them to the public release.
   **Home page**, only when the change touched `site/`: after the land, the Pages job publishes `site/`
   from the landed commit to GitHub Pages. `site/` is outside `build.files`, ships in no installer and
   takes `change/**` with no bump. When that job fails, "Publish the home page" (`site.yml`, started by hand)
   publishes `site/` from `main`: a rerun of the release run cannot, as its second attempt finds the first one's
   page archive under the same name and fails.
7. **Clean up.** The staging branch is deleted.

**A run is capped at 15 minutes on a runner of usual speed, reruns apart.** Every job has `timeout-minutes`; the rig takes `--budget <min>` for its first pass (Windows 4 and 6, Mac 5, Linux 2), past which it prints `SLOW` and a warning without stopping the run. `test/ciTimeLimits.test.js` counts a rig leg as its setup and budget and fails when the longest `needs` chain passes 15, and fails a leg whose limit is under 2.5 times its setup and budget: runners differ 2-4x in speed. An installer or update-proof leg carries its `usual` minutes, counted in the chain, and a limit of 2.5 times them. A rig leg's own limit (Windows 25) only stops a hang, so a slow runner with every check green still lands. A `SLOW` warning on usual runners means a leg outgrew its room: a scenario moves to another leg, and the limit never rises. `land`'s wait for a Mac installer that started late sits outside the 15, and so does a "Mac files" run.

A red step stops everything after it, so nothing public exists for a change that failed. No other
workflow runs on a release or change push. `site-check.yml` ("Home page on a weak machine") is manual only: it
opens the home page on a Windows machine with no graphics chip and reports times and freezes; it ships nothing. `platformrig/**` runs the gate's two installers,
two rig legs and the update proofs on Windows and Linux as one row named after the branch, and ships nothing.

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
  legs got no machine or went red. It lints the whole tree on every push, since CI's lint covers files the
  local gate skips.
- `ship.js` runs after the plugin's own checks of the yes, the backlog and the DoD marks, and checks the yes again
  from the same files: an amend that touches nothing shipped skips it, and so does every push of a session whose run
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
