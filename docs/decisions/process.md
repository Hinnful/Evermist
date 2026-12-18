# Decisions - the working process

The public, past-tense ledger of decisions about **how work on Evermist runs**: the slash commands
(/brief, /spec, /commit, /rollback, /redteam), the order they run in, and what CI took over from
them. What was tried, what was rejected, and why. [.claude/rules/process.md](../../.claude/rules/process.md) says how the
process runs now; this file says why it has that shape. Decisions about the repo's docs, rules and guard
hooks are in [docs-and-guards.md](docs-and-guards.md), what the product is in
[PRODUCT.md](../PRODUCT.md), and open work in [BACKLOG.md](../BACKLOG.md).

**2026-09-11: `/wrap` was deleted and its work moved into `/commit`** - see the entry of that
name. Every older `/wrap` entry below is history, not current behaviour.

**One heading, a status, and at most a short paragraph.** Guarded by a test, as are the other
ledgers (`test/houseRules.test.js`).

---

### Outside feedback comes through issue forms, and outside code starts with an issue · `SETTLED` (2026-12-14)
Two issue forms (`.github/ISSUE_TEMPLATE/`) take feedback: a bug report (what happened, what was expected, system, version, screenshots or the map file) and an idea (what to do at the table, what gets in the way). Blank issues stay allowed so feedback in any form still arrives. Code from outside starts with an issue and an agreement; CI does not run on fork pull requests, so an agreed change is moved onto a branch of this repository, goes through the usual gate and release, and keeps the contributor's name on the commits. `CONTRIBUTING.md` says openly that most code is written by Claude under `CLAUDE.md`. **Rejected:** GitHub Discussions while outside people are few; questions live in issues.

### A red gate amends its version commit, and machine noise is rerun by the session · `SETTLED` (2026-12-18)
A red gate's fix amends the version commit without a new yes when the notes stay word for word; changed notes still need the yes, and after three amends without green the session stops and writes to the DM. A failed check is diagnosed first: a machine case ("could not start the app", a build step cut by the limit, no machine after about 15 minutes queued) is rerun by the session unasked, anything else is code until the log proves otherwise. This narrows the rerun-on-ask rule below. Why CI took this shape: `testing-and-the-rig.md`, "CI checks only what kills every user".

### The DM's order outranks the rules · `SETTLED` (2026-12-13)
The rules in the process files and `CLAUDE.md` bind what Claude does on its own initiative. An order they forbid is carried out, and if it breaks something Claude names the cost in one line. About one DM message in five had been refused by a hook or the auto-mode classifier, often a direct order (a push, a CI rerun, a release, moving work between worktrees), and hooks that guessed the DM's consent from its wording needed a new patch for every new phrasing. **Rejected:** more consent-guessing in hooks.

### No hook guards shipping; branch protection does · `SETTLED` (2026-12-13)
`.claude/hooks/guard-ship.js` and its tests were deleted. GitHub's branch protection on `main` (required unit tests, admins included, no force push) refuses a push that skipped the tests. The remaining hooks check the form of Claude's own work only: builder brief fields, board alignment, one rig run at a time, the screen, the stash. Unasked, Claude still never reruns a CI job that ran and failed, because a rerun hides a red and one once shipped an autosave bug; that is now a rule in `release.md`, and the DM's order lifts it.

### Run folders live in the session's worktree, specs outside the checkout · `SETTLED` (2026-12-13)
A session's run folder (`.harness/runs/<id>`: notes, gate stamp, last DM message) sits in the root of the worktree the session works in, not the main checkout, because Claude Desktop refuses a worktree session's write into the main checkout. `shipRules.sessionCheckout` replaced `mainCheckout`. Specs live outside the checkout, in `specsDir` of `.claude/harness.json`, so every worktree reads and writes the same specs and one session can write a spec another builds from.

### A failed job reruns when the DM asks after its diagnosis · `SETTLED` (2026-12-12, 6.5.2; narrows "a red job that ran is never rerun"; the guard hook it describes was deleted, see "The DM's order outranks the rules")
**Narrowed 2026-12-18** by "A red gate amends its version commit, and machine noise is rerun by the session" (below).
**Narrowed 2026-12-13** by "A rig leg cancelled at its limit with no failed check reruns once, unasked" (`testing-and-the-rig.md`).
6.5.2's Windows gate was cancelled at its 17-minute limit with every check passing. Run side by side, 6.5.0 and 6.5.2
passed the same blockers in 11.5 and 10 minutes: the release had landed on a slow runner, as 6.5.1 nearly had. The DM
asked for a rerun and `guard-ship.js` refused it with no way through. A job that ran and failed is still diagnosed
first, never rerun unasked; once the DM asks after the failure, the session reruns it. The guard reads the session's
transcript for a message the DM typed (`origin.kind` "human") after the run's last attempt ended that asks for a
rerun, not negated; notifications, subagents and Claude's own text never count, and one ask covers the attempt it
follows. **Rejected:** the DM typing the rerun command (the release is Claude's job); raising the job's limit.

### The process moved into the harness plugin; Evermist keeps its release path · `SETTLED` (2026-12-07)
The generic loop (`/brief`, `/spec`, `/commit`, `/redteam`, the builder, filer and scout agents, the mockup and
research skills and their hooks) now ships as the harness plugin, so other projects run the same process. `/pick`
replaces `/brief` and `/release` replaces `/commit`. Evermist keeps what is its own: the gate stamp, its notes rules,
`ship.js` and the CI release, its screen, rig, ship, board and blob guards, `/rollback`, and
`.claude/rules/process.md`; `.claude/harness.json` points the plugin at them. Failing tests are now logged by a
`node --test` reporter inside `npm test`, because the hook that logged them never fired in desktop sessions.

### The main session hands reading to `scout` and edits boards in place · `SETTLED` (2026-12-03)
A month of main-session transcripts (81 sessions) showed half passing 400K tokens of context and 13 passing 700K.
About 40% of it was code read directly (whole files, grep, diffs), 12% mockup boards rewritten whole per revision,
13% rig output and screenshots; each session also began near 97K. Now any reading past two files goes to `scout`,
which returns an answer, and a board revision edits the board file in place. Auto-compaction at a 400K window, a
machine-local setting, was chosen over the 1M default: a replay cut about a third of the tokens re-read per session
for roughly one compaction per long session, and decisions already sit in specs, ledgers and boards. Long sessions
tracked long work, so the remedy is a fresh session after a release lands, which needs no rule because a spec
already lets a fresh session build.

### A run folder whose `pushed.json` is newer than `notes.txt` counts as shipped · `SETTLED` (2026-11-02)
The session status read a pushed run as unshipped whenever clearing `notes.txt` failed, and the repo sits
under OneDrive, which can hold that file locked. `session-status.js` now compares the two timestamps, and
`ship.js` tolerates a locked `notes.txt` when it clears it.

### A prototype of an existing window renders the app's own code, and audits itself · `SETTLED` (2026-10-03)
Item 150's first round rebuilt each window by hand in a mock page. It drifted from the app twice:
it lost the stat block's positioned lines and hints, and its parts disagreed with one another -
icons sat high beside labels, destructive buttons came in three styles, outlines came and went.
The rounds that held loaded the app's real stylesheets and rendered the real windows from the
app's own scripts, with the proposal as one override stylesheet that maps onto the edits a build
makes. A script on the page measured every rule (heights, outlines, icon against label baseline,
destructive styling, footer placement, widths) and was proven by breaking each rule on purpose.
The prototype stays in `.claude/private/design/`, and the audit ports into the rig.

### `/commit` is a spine that resumes, with its rules read per step · `SETTLED` (2026-09-29)
At ~300 lines, one stop midway could leave a dirty tree, a release without its What's new entry or
an unwatched gate. The command is now a sub-100-line spine; each step reads its own file in
`.claude/commit/` when it gets there. Step 0 reads `run.json` and git state to resume, and
reports the last release's Build & Release run. `ship.js` runs commit-to-PR with every stage
idempotent; `check-notes.js` refuses what a machine can see in the notes. Doc filing stayed in the
command (2026-09-11). **Rejected: a separate docs command** - one more gap to forget, the reason
`/wrap` died. Pushed state is SHA equality, never `--contains`, which reads every old release as
in flight. `commit.md.pre-slim` is the restore path until a real release proves the new shape.

### `/commit` deletes merged local branches before it pushes · `SETTLED` (2026-09-28)
The release workflow's `cleanup` job deletes the remote branch, but each release had also been
checked out as a local branch, and ten of them piled up in the app's branch picker. `/commit` now
pushes by refspec and deletes every local branch already in `main` first. Cleaning up at the end
of a release was rejected: a green run wakes nobody, so no step runs after it.

### A commit's Summary and Description both name the part of Evermist that changed · `SETTLED` (2026-09-13)
The Summary rule read "imperative", which produced headers addressed at the reader, telling them
to do something. The subject is now the thing in the app, called by its name on screen, stated
declaratively: "Merge, Cut out and Split work on effects". A verb is optional, so a noun phrase
like "Split Map mode for two scenes at once" is a valid header.
Filler goes: no "too", "as well", "now", "instead". No reason, no comparison against the old
behaviour, no opinion, no example.
**Every one of those rules binds each Description line too**, so a Description is the same sentence
shape rather than a looser register. The reader never holds the subject slot: "marks the one you are
running" becomes "marks the running version". An effect is an effect and never a burn, and nothing
from a table, a session or a campaign enters either block.

### `/commit` is six steps and ends at the push · `SETTLED` (2026-09-11)
The eight-step version blocked a session for fifteen minutes on `gh run watch`. Step 8 is gone:
the command arms the desktop app's CI monitor (`set_monitor` with `auto_fix`) and ends the turn.
**The monitor wakes the session on failure only**, so the backlog close moved up into the push
step rather than waiting for green. That is safe because a red gate keeps the same version and
amends the same commit, so nothing the backlog recorded stops being true; only an abandoned
change would need an edit.

**Splitting the test plan out was REJECTED.** `CLAUDE.md` bans running a rig set while building,
so the plan cannot move ahead of the run it plans, and a gate must sit before the irreversible
step it protects - the rule that already killed `/wrap`. Filing the decisions stays in the command
for a different reason: no hook can fire on "a decision was made", since every guard hook here
hangs off a tool call. A prose rule in `CLAUDE.md` decays inside a long session.

### `/commit` pushes a branch and opens a PR, never `main` · `SETTLED` (2026-09-11)
`main` is protected, so Step 6's `git push origin main` no longer works. The commit goes to
`release/<version>` when the version moved and `change/<slug>` when it did not, and `gh pr create`
opens the pull request. **The command never merges it** - the pipeline's `land` job fast-forwards
`main` and the PR closes itself. A merge, squash or rebase would put a tree on `main` that no gate
drove.

Step 7 changed with it. Every push is now watched, bump or not, because a no-bump change still has
to be landed by the pipeline. On green the command brings the local `main` forward with
`git branch -f main origin/main`. On red it amends the commit and force-pushes the BRANCH; `main`
never saw the failure, so a red gate no longer blocks other releases and must not be reported as
an outage.

### `/wrap` runs before `/commit` · `SETTLED` (2026-08-10)
The docs `/wrap` files are working-tree changes, so running it first means `/commit` sees them
and folds them into the same commit as the code they describe. Run the other way round, every
doc update lands under the next unrelated commit. **Deliberately not enforced in the command
files**: the two are independent, `/wrap` alone mid-session is normal, and an auto-check that
refuses one without the other would block the legitimate case.

### Manual test checklists in `/handoff` and `/wrap` · `REJECTED`
Checklists went unread, and the rejection stands. **The reason recorded here in August was wrong
and is corrected:** the app CAN be agent-driven - `tools/rig/` attaches to the real Electron shell
over the DevTools protocol and drives both windows. So correctness is no longer the DM's to
hand-verify; only look, feel, performance at the table, and the export's native save dialog are.
The DM is asked for those and nothing else.

### `/wrap` blocks on a red rig, and mutation-checks each new scenario · `SETTLED` (2026-08-14)
Three parts, all in Step 1. Skip the rig entirely when the diff touches no shipped file, so a
docs-only session pays nothing. Otherwise run `npm run rig -- regression` and **stop on red** -
deliberately unlike the `npm test` check beside it, which is only flagged, because filing backlog
entries and decisions about broken work wastes the entries. And mutation-check every scenario the
session added rather than trusting it: break the line under it, confirm the FAIL names the *right*
check, restore, verify `git diff -- src/` is empty. **The failure mode that forced this is real and
recorded** - one of the grid session's four scenarios passed its mutation check for a reason other
than the code under it, which looks identical to working. A green-only scenario proves nothing.
Also reconcile each new file's criteria header against what actually shipped; criteria drift during
a build and the header is what gets read a year later.

### `/handoff` puts the rig in the numbered steps, not at the end · `SETTLED` (2026-08-14)
A bug fix reproduces the bug with a scenario **before** the fix, as its own early step; a feature
writes its acceptance scenario in the same step as the behaviour, with an explicit note that it
must be proven red once. Both had to be numbered steps: a reminder at the end of a spec is read
after the work is done, which is exactly too late for the reproduce-first half, and a scenario
listed last is the thing dropped when a session runs long.
**No step telling the build session to run `/wrap`** - that stays the DM's own call, same as
`/commit` and `/release`.

### Auto-running `/redteam` inside `/handoff` · `REJECTED`
Slow, expensive, and mostly grading a *spec* against criteria that don't apply to an offline
single-user app. Replaced by a mandatory verdict line with a reason. The standalone run on a
**diff** is where the value is.

### Talking rules reached the commands · `SETTLED` (2026-08-26)
An earlier claim was wrong and is corrected here: `/brief` and `/handoff` run **inline**, not as subagents, so the Steering output style and the `plain-language.txt` hook already applied to both. The jargon in their output came from the command files themselves, which instructed the banned words. "load-bearing" was stripped from `brief.md`, `handoff.md` and `redteam.md`, and two other stock phrases from `wrap.md` and `brief.md`.

- `brief.md` gained a `## How to write it` section: all of its output is user-facing, so the style and the hook apply to every word.
- `handoff.md` gained `## Which parts follow the talking rules`: the summary above the code block and the red-team verdict line below it follow the rules in full; the block keeps the sentence rules but drops the word cap and the one-word-one-meaning rule, because a spec must name the same file the same way every time. **A hook was explicitly rejected** - it fires once per prompt and cannot tell the block from the summary, so the split lives in the command file.
- `/redteam` was **left unstyled on purpose.** The DM never reads a red-team report directly, only Claude's account of what it changed about the handoff. So the reviewer's prose is not user-facing and its subagent prompt stays as it is. What was missing was the summary itself - `redteam.md` printed the structured report and stopped, so the plain-language wrap-up the DM actually reads was habit rather than a rule. It is now a required section, `## The report is not the deliverable - your summary is`: three to five lines covering what the review changed about the work, any FAIL Claude disagrees with, and any QUESTION that needs the DM's intent rather than the codebase.

### Evermist-specific setup lives inside Evermist · `SETTLED` (2026-08-26)
The governing principle: **anything Evermist-specific lives inside Evermist and must not reach other projects on the same machine.** Private content gets gitignored rather than moved out.

What moved into the repo:
- **All six slash commands** → `.claude/commands/`, gitignored. They were global and every one of them is Evermist-shaped (`wrap.md` alone had 11 repo-specific references), so they fired in other projects against docs and a rig that do not exist there.
- **The Chrome deny rule** → the repo's `.claude/settings.json`. As a global rule it blocked Chrome in other projects too, which was a real bug against the principle.
- **The `.exe` / `npm start` / Chrome / rig-is-a-last-resort rules** → `.claude/hooks/evermist-context.txt`, read by a project-level `UserPromptSubmit` hook. **An output style could not carry them:** only ONE style can be selected at a time, so the Evermist half needed a different container. A project hook was the answer.

What stayed global in `~/.claude/` (the output style itself is covered by the 2026-12-05 entry below): `steering.md` (now purely about how the DM decides and reads), `plain-language.txt`, `collect-voice-samples.js`, and the `voice` skill. `steering.md` gained a rule forbidding project-specific lines in itself.

**Correction to record:** the memory directory is **already per-project** - `~/.claude/projects/<slug>/memory/`, and every other project has its own. So the backlog and this ledger never leaked to other projects. Moving them into the repo buys backup and visibility in GitHub Desktop, not isolation, and it costs auto-recall through `MEMORY.md`. Left as the DM's open call.

### Both private ledgers left the memory directory · `SETTLED` (2026-08-26)
The backlog (380 lines) and this ledger moved to `.claude/private/` in the repo, gitignored. They have since moved again, to `docs/BACKLOG.md` and `docs/decisions/process.md`.

**Gained:** the repo folder is synced to cloud storage, so the backlog finally had a second copy. It previously existed once, on one disk, under the user profile's `.claude` folder, covered by neither sync nor git. The DM could also open and diff it.

**Not gained:** gitignored files get no git history and no copy on GitHub. Committing them was rejected at the time because the repo is public and the backlog quoted the DM by name on ten lines; rewriting 380 lines to be publication-safe cost more than the bluntness was worth.

**Unaffected:** `guard-backlog.js` matches on `path.basename`, so it still fires. `/brief` and `/wrap` were repointed at the new paths. `MEMORY.md` keeps a pointer line for each.

### `evermist-context.txt` was created and deleted the same day · `REJECTED` (2026-08-26)
The DM spotted that it duplicated `CLAUDE.md`, and was right: its rig line was already in `CLAUDE.md`, and its `npm start` line restated the `## Running the app` section.

**The rule this settles:** a project-level `UserPromptSubmit` hook is only worth its per-turn cost for behaviour that **decays inside a session**, which is why `plain-language.txt` is a hook. Stable facts about a project - which command runs it, which tool never to reach for, when to use the rig - belong in `CLAUDE.md`, read once at session start. Duplicating them into a hook creates two copies that drift apart.

`CLAUDE.md` absorbed the one genuinely new rule ("The DM runs `npm start` and the `.exe`. Never open or suggest Chrome.") by dropping the `npx serve` browser path from `## Running the app`, which the DM never uses. The file came down to 12,907 bytes against its 12,940 ceiling, so no baseline raise was needed. The Chrome tools stay hard-denied in `.claude/settings.json`; the prose rule exists only to stop Claude *suggesting* Chrome, which a deny rule cannot do.

### The rig gate moved from `/wrap` to `/commit` · `SETTLED` (2026-08-26)
The real order in use was `/commit`, push to `main`, then `/wrap`. The gate lived in `/wrap`, so a red rig reported what had already been pushed. It was not a gate at all.

- `commit.md` gained **Step 2 - The rig gate (blocks everything below)**, sitting between "analyze the changes" and "set the version". It needs Step 1's diff to decide whether shipped code changed at all. On red it stops before the version is touched and before any notes exist, so there is nothing to paste.
- It carries **both** rig jobs: the `regression` run and the mutation check on every new scenario. Both need the rig running, so both belong at the same point.
- `wrap.md` keeps only the criteria-header reconciliation, which is a documentation task and needs no run.
- Repointed at `/commit`: `CLAUDE.md`, the `rig` skill, and two lines in `handoff.md`.

**The rule this settles:** a gate must sit before the irreversible step it protects. `/wrap` files documentation, so nothing downstream of it can be prevented.

### `/handoff` became `/spec`, and it drills before it writes · `SETTLED` (2026-09-02)
`/handoff` wrote a spec and asked questions only where the writing snagged, so the questions were
incidental. The fire-ground saga is the cost: three days scrapped because the problem was never
stated before the building started. `/spec` inverts the order - seven gated stages (Frame,
Problem, Done, Approaches, Sketch, Edges, Spec), each ending with the reader and none starting
until it is answered. It may also conclude "don't build this", and it proposes any backlog split
it turns up rather than filing one.
**Chosen against the alternatives:** one command replacing `/handoff`, because a loop already
skipped does not survive another step; a **file** in `.claude/private/specs/` rather than a chat
block, which outlives the session and lifts the single-code-block rule that banned code fences;
**two or three approaches side by side** at Stage 3, against the output style's no-variants rule,
because options are the deliverable while specifying; a **drawing** as the default sketch, with a
prototype asked for rather than started, since it costs a session. Depth is judged per task. The
rig-in-the-steps, no-halting, no-commit-step, verdict and talking-rules splits carried over.

### `/brief` gains a Spec column and asks nothing · `SETTLED` (2026-09-02)
Running questions inside `/brief` was rejected: triage answers *what is worth a session*, and
drilling makes picking slow. What it owes the DM instead is one column per row - `ready` when the
item already says what to build, `needed` when a choice is still open. `needed` is the normal
answer for anything bigger than a small fix.

### `/wrap` deletes the spec that started the chunk · `SETTLED` (2026-09-02)
Step 2e. The ledgers carry every decision the spec held once the work lands, so a leftover spec is
the already-shipped clutter the backlog rule exists to keep out. A half-built spec stays and gets
reported.

### `/commit` smoke-tests the diff; the regression set moved to CI · `SETTLED` (2026-08-28, second half reversed 2026-09-08)
The full acceptance set ran on every commit, which cost minutes each time. `/commit` now picks
`smoke` plus the scenarios covering what the diff touched, and names the set it chose so what was
skipped is visible. **The full pass no longer runs from a command at all**: `release.yml` drives it
against the packaged `.exe` on every shipping push. The local smoke pass stayed local on purpose -
a commit reaches public `main` the moment it is pushed, so a CI check on that push reports a break
rather than stopping one.

### `/release` was DELETED, and `/commit` absorbed it · `SETTLED` (2026-09-08)
Its rig gate moved to CI, its version check was already automatic, and what was left was a text
generator. Deleting it would have lost the part that mattered: the rules on what reaches a public
page - no name, no campaign, no map, no quoted chat, no fixture, and the humanized voice. **One
commit is one release and the commit message IS the release notes**, so those rules moved into
`/commit` Step 5 rather than going away. Do not restore the command.

### `/commit` pushes on a yes, and watches the gate it started · `SETTLED` (2026-09-08)
Handing over paste-ready notes stopped making sense once `gh` was installed. Step 6 offers, stops,
and pushes to `main` only on an explicit yes - one yes per commit, staging only the paths the notes
describe, because reading the Summary is the only review this repo gets. Step 7 then watches the
release run, because a red gate reported by email arrives after the context is gone. A geometry
failure is reproduced with `--dm-size` / `--player-size`, never by pushing again.

### A red gate caused by the RIG is fixed and re-pushed without asking · `SETTLED` (2026-09-09)
Step 6's one-yes-per-commit rule covers what SHIPS. It was applied to a gate failure too, which
put a question in front of the DM for a tolerance in a scenario file - work they cannot judge and
did not ask to see. A red gate blocks every release until it is off `main`, so the pause also
costs time nobody chose to spend.
**The boundary is what the fix touches, and it was drawn deliberately.** Anything outside
`build.files` - a scenario, a workflow, a guard - is fixed, proven at the runner's window size, and
pushed straight back with a report afterwards. **A gate that found a real APP bug stays manual**:
that changes what installs, so it goes back through the notes and the yes. Held as "for now", so
it can widen later. The version never moves either way, because nothing was published under it.
Widened on 2026-12-08 by «Джеронимо» (below).
Amending is the default when the fix rides a version that has not released: the workflow reads
the notes off `git log -1`, so a separate fix commit would publish its own subject as the release
notes.

### `/rollback` exists because the intuitive move is the wrong one · `SETTLED` (2026-09-08)
`git revert` does not undo a release: the updater offers the newest release, so the bad
installer stays on offer and a revert only publishes another version on top. The command
deletes the release and its tag, which makes the previous one newest, and `allowDowngrade` walks
installed copies back. It blocks when the version it would fall back to has no `latest*.yml`,
because that would leave every copy with no update path in either direction.

### `/brief` opens with the whole backlog before any recommendation · `SETTLED` (2026-08-28)
Item IDs are permanent and never reused, so the highest number is always far above the number of
open items and reads as a count. `/brief` now leads with a stated count, a one-row-per-item table
of everything open, and the note that IDs are retired rather than reassigned. The detail section
covers every row; items not worth recommending get a line rather than disappearing. An item is
also never referred to by bare number in conversation, which is what made the list unreadable.

### `/wrap` was deleted and its work moved into `/commit` · `SETTLED` (2026-09-11)
`/wrap` did no work of its own that another command needed doing separately. It was typed only
so `/brief` would have a current backlog to read, and it had to run BEFORE `/commit` so its doc
edits rode into the same commit - which meant the backlog recorded a release that had not
happened yet.

Its two halves moved to the two moments each becomes true. Ledgers, `ARCHITECTURE.md`, the skill
trigger map and a spent spec describe CODE, so they are Step 5 of `/commit`, before the notes,
and they ride into the commit that carries the code. The backlog describes the RELEASE and is
gitignored, so it is Step 8, after the gate reports green, where the version is a fact.

Rejected: leaving `/wrap` and adding a hook that reminds the DM to type it. A hook can print a
line; it cannot propose backlog items and wait for an answer. Rejected too: moving the backlog
half into `/brief`, which would have cost `/brief` its read-only, asks-nothing shape.

### `/commit`'s own gate cannot be green on a version bump · `SETTLED` (2026-09-19)
Step 2 runs the rig before the commit exists. `help-and-about.js` asserts the What's new panel
marks the running version as installed, and `src/ui/changelogData.js` is generated by
`tools/build-changelog.js` from the release commit's own subject - which Step 6 creates and
amends. So on any bump, Step 2 reads a `package.json` version the changelog cannot yet carry and
that one check goes red.

It is not the app and not the scenario. CI sees the amended tree and passes. Read it as expected
on a bump, confirm nothing ELSE is red, and carry on. Rejected: loosening the check to tolerate a
`package.json` ahead of the changelog, which would stop it catching a changelog nobody regenerated
- the exact fault it exists for.

### `/spec` became a DoR / DoD drill · `SETTLED` (2026-09-19)
The DM asked for it directly after the rig audit: drop the problem and prototyping stages and
drill on the Definition of Ready and Done with the usual frameworks. The seven stages and the
depth table went; a fixed six-heading report replaced them - What we're fixing, Questions,
Definition of Ready, Definition of Done, Out of scope, Risk. 271 lines to 162.
**Why the stages went.** They led to a decision the DM had usually already made; the useful part
was pinning down what "done" means and whether the work is ready. On item 104 the DM rewrote
Claude's nine-section DoD as three numbered lists, and that version was better.
**What the drill owes the DM.** Name what the DM's DoD adds that Claude's missed, priced in
sittings. Say which DoD lines a local run can answer and which need CI. Allow two kinds of
exception: judged by eye, allowed unasked, and physically unreachable - a native dialog, the
network, a second display - which must be named or it reads as a hidden gap.
**Under 400 words, one question at a time**, since four questions at once turn a drill into a
form. **No file names in anything the DM reads**; paths belong in the spec file.

### Claude uses the built-in browser only, and the Firefox setup is gone · `SETTLED` (2026-10-27)
Firefox DevTools MCP drives Firefox through Marionette, which sets the same automation flag
sites already flag in the built-in browser pane, so it fixed no CAPTCHA. A Firefox add-on bridge
in a separate profile skips that flag but still sends simulated clicks, adds third-party code
with every login in that profile, and offers fewer tools than the pane. Neither earned the setup.
The `firefox` server, its Start menu shortcut and its output folder were removed. The Chrome
tools stay denied.

### The whole process went public, and only specs, voice samples and memory stay private · `SETTLED` (2026-09-30)
The slash commands, `/commit`'s steps and scripts, this ledger and the backlog moved out of
gitignored folders into the repo, with every person reference removed. A cloud session clones the
public repo alone, so a private backlog and private commands meant no `/brief` or `/commit` from a
phone. A closed repo was ruled out: installed copies update from public releases, and a private
repo needs a token in every copy. Secrecy was also not what kept contributors in bounds; `main`
is protected, and nothing lands without the gate and the DM's yes.

### Habits moved out of memory into the repo · `SETTLED` (2026-09-30)
About thirty working habits lived only in Claude's memory notes, which a session loads as one-line
titles and recalls by chance. Each went to the file that owns its question: rules to `CLAUDE.md`,
product calls to `PRODUCT.md`, the process to `.claude/rules/process.md`. Memory keeps the DM's profile and the
writing setup. A habit that keeps slipping gets a check, not a memory note.

### The release check refuses a second author · `SETTLED` (2026-09-30)
Cloud sessions committed as Claude with a co-author line, which put Claude in the repo's
contributor list, so `tools/check-release.js` refuses any commit whose author differs from
`main`'s latest, or that carries one. It compares against `main` so no address is written into a
public file. The repo settings also turn the co-author line off.

### The backlog sorts by release and category, not by effort and risk · `SETTLED` (2026-10-03)
The backlog serves prioritising, and the DM weighs size and risk only once an item is picked, so
items drop their effort and risk marks and `/brief`'s table drops those columns. Each item carries
a category (Prep, Play, Campaign, Polish, Upkeep, Bug, at most two) and a release, and the file is
grouped by release. Upkeep is split from Polish because it ships nothing the DM sees, so a triage
can skip it. The DM's first list called Polish "tech debt", which reads as invisible code work.

### `/commit` hands its mechanical steps to CI and `ship.js` · `SETTLED` (2026-10-07)
CI writes the What's new list before each build, so the amend after the commit and the help-and-
about red expected on every bump are gone; that scenario checks the installed mark only when the
running version is listed. CI runs `check-notes.js` on the version commit. `ship.js` picks the
branch from the version, refuses a HEAD without `origin/main`, and runs `check-release.js` before it
pushes. **Dropped:** `run.json` (a leftover `notes.txt` is the resume signal), the previous-release
report (the CI monitor wakes the session on red), the humanizer pass, and the merged-branch cleanup
of 2026-09-28, which a release does not need.

### A red that CI caused is fixed without a message, and a patched test is disclosed · `SETTLED` (2026-10-17)
Reds that a scenario, a workflow or a guard caused interrupted the DM for work they cannot judge. The
session now diagnoses, fixes, proves, amends and re-pushes without a message; the DM hears once when the
release lands and once if the red was a real app bug. A test edited to turn a run green gets one line in
`.claude/commit/disclosure.txt`, carried by the release report, so a loosened test cannot pass unseen.
**Reverses** "fixed and re-pushed without asking" with a report afterwards (2026-09-09): the report is
now one line, and only when a test changed.

### `/commit`'s guards ran nowhere until 4.6.0 · `SETTLED` (2026-10-17)
The `guards` job went red on 3.13.0, 4.3.0, 4.5.0 and 4.5.6 because `/commit` ran `npm test` and lint but
never `tools/check-guards.js`, and `npm test` does not run it; the edit hook that would have caught the
inline script growing fires only inside an editor session. 4.6.0 added the call to `ship.js`. What was
left open: a guard that crashed passed quietly, and a guarded file edited after the guards ran (or one a
guard ratcheted down) was judged but absent from the commit. `check-guards.js` now fails a guard that
gives no verdict, and `ship.js` refuses a guarded file the commit would not carry. The unit-test gate also
runs `tools/build-changelog.js` first, as CI does, since the committed list is always stale.

### CI writes the What's new list before the unit tests too · `SETTLED` (2026-10-07)
Moving the list's generation to build time left the suite's check that it opens with
`package.json`'s version running against the committed copy, which a bump commit no longer
updates, so every release would have gone red at its unit tests. The test and release workflows
now run `tools/build-changelog.js` on a full-history checkout before `npm test`. Locally the
check stays red on a bump until the release commit exists, as before.

### A brainstorm ends at the proposal · `SETTLED` (2026-10-16)
A brainstorm on the gallery ended with the strongest model building the pane inside the app, unasked, which spent a
large share of a session on work a smaller model does as well. Building now waits for an explicit "build it" and goes
to a fresh session on a smaller model. It is a habit in `CLAUDE.md`, not a hook: no check can tell a brainstorm's
edit from a build's, and the cost of a slip is tokens, not data.

### The What's new list is generated, never committed · `SETTLED` (2026-10-22)
The committed `src/ui/changelogData.js` was always stale, because CI wrote the real one at build
time, so `npm test` went red on every local run. The file is now gitignored, and `npm test`,
`start`, `lab`, `rig` and every `build` regenerate it first. On a bump with no release commit yet, a
local run lists the bumped version from the pending notes; CI skips that, so a missing release
commit still fails there. **Reverses** "`/commit`'s own gate cannot be green on a version bump"
(2026-09-19): the gate is green on a bump now.

### The backlog is written inside the release commit · `SETTLED` (2026-10-22)
The backlog edit came after the push and rode into the next commit, so every release left the
tree dirty. The proposal now goes out with the notes, the DM strikes items in the same answer as
the push, and Step 6 writes it before `ship.js` stages. Rejected: a separate docs-only push after
the release, which CI would read as a second release of the same untagged version. Step 5 also
renames the chat to the Summary line.

### Subagents carry their own model and thinking level · `SETTLED` (2026-10-22)
**Models reversed:** `scout` runs on Sonnet and `builder` on Opus; see "The `scout` subagent moved from Haiku to Sonnet" and "The `builder` subagent moved from Sonnet to Opus".
Three definitions in `.claude/agents/` let the main session hand off work a smaller model does as
well: `scout` on Haiku for searches and CI logs, `builder` on Sonnet for a written spec, `filer` on
Sonnet for `/commit`'s Step 4. Diagnosis, design and release notes stay with the main session.

### "Build it" goes to the `builder` agent · `SETTLED` (2026-10-22)
A build used to wait for a fresh session on a smaller model, which needed a written spec and a
manual hand-off. The main session now briefs the `builder` agent from the conversation and checks
what it returns, so "build it" alone runs the build (on Opus since "The `builder` subagent moved from Sonnet to Opus"). "Build it here" keeps it in the main
session.

### A release removes the worktrees it ships · `SETTLED` (2026-10-23)
Builders work in worktrees and never commit, and their work was copied into the main checkout to
ship, so every build left a worktree behind with the same changes uncommitted. Ten such worktrees
and their branches had piled up by 4.8.0, and two held work that never shipped. `/commit` now lists
every worktree with work `origin/main` lacks at Step 0, and removes the worktrees its commit carries
after the push (`.claude/commit/push.md`).

### All work happens in the one checkout, on main · `SETTLED` (2026-10-25)
Work parked on side branches and worktrees (a `wip/item-180` branch, agent branches) was forgotten
and invisible in the desktop app, and an instruction alone was ignored. `.claude/hooks/guard-main.js`
now refuses a local branch, branch switch, worktree, stash, worktree-isolated agent, worktree
session or cloud session. `session-status.js` names uncommitted edits, local branches, extra
worktrees, stashes and commits `origin/main` lacks when the DM starts `/brief` or `/commit` (moved off session start 2026-11-29: it repeated on every session), and is silent when clean; it
also sets skip-worktree on `src/ui/changelogData.js`, tracked from before it was ignored and
rewritten by every `npm test`. **Reverses** "A release removes the worktrees it ships" (2026-10-23):
builders no longer use worktrees, and that `push.md` step is gone.

### `ship.js` serves a checkout shared by several sessions · `SETTLED` (2026-10-25)
Two or more sessions work in the checkout at once and queue commits while one is in CI. `ship.js`
therefore does not refuse a dirty tree; it names every edit left behind, and the session tells the
DM which are another session's. It picks the release or change branch from the version in HEAD
unless the commit carries `package.json`, commits only the named paths (the index is shared), and
keeps `notes.txt` and `disclosure.txt` in `.claude/commit/runs/$CLAUDE_CODE_SESSION_ID/`;
`build-changelog.js` reads pending notes from every run folder plus the legacy file. **Rejected: a
strict clean-tree refusal** (built and dropped the same day, it blocked any commit while another
session was mid-edit) and **a per-session file-ownership ledger** (more machinery than the problem
needs). `fetch.prune` is on locally; stale `origin/*` refs were leftovers, not a workflow gap.

### Release notes changed register · `SETTLED` (2026-10-25)
The notes read as acceptance criteria: no reader, equal weight per line, button labels as sentence
subjects, odd verbs. The cause was `notes.md`'s own rules. **Reverses** its earlier bans on the
reader as subject, on reasons and comparisons, and on "now", "instead" and "already" as filler. New
shape: a plain-words Summary, one intro sentence on line 2, a blank line, then up to 7 `* ` points,
one piece of news each, saying what changed rather than how to operate it. The draft goes through
`/voice`; `check-notes.js` enforces the shape. The What's new panel draws the intro above a list
without the markers, and the `help-and-about` scenario compares the two.

### Habits that lived only in chat were written down · `SETTLED` (2026-10-27)
A read of past sessions found habits the DM had set in chat and no file recorded, so a cloud
session or a new account never saw them. How to talk and show work went into the reply style;
working rules into CLAUDE.md; the spec and notes rules into `/brief` and `notes.md`. Only "no
'Claude' in public notes" got a check, in `check-notes.js`; the rest are judgment a check cannot
see. **Reverses** "one approach at a time, never variants side by side" for design work: it began
as one fix at a time for a bug and spread to design, where the DM wants several options to pick.

### A weekly scheduled `/code-review` · `REJECTED` (2026-10-27)
Refused as overhead for a solo project. `/code-review` runs by hand when a change looks worth it.

### `/commit`'s skipped rules moved from prose into scripts and hooks · `SETTLED` (2026-10-30)
Prose rules were skipped when they were side steps with no visible failure, buried mid-file, or far
from the action; the chat rename was missed in sessions that began as other work. Each is now a
script or hook (see `.claude/rules/process.md`). The yes is checked by a stamp on passing notes plus a recorded
time per DM message; counting subagent hand-backs, task notifications and app events was rejected
because a finishing subagent could approve notes. A Stop hook holds the turn after a push until the
monitor is armed. **Not enforced, judged not worth it:** the test plan before the run, bump size,
what to file, `/voice`, sending `notes.txt` as a file. Step 0's list of other worktrees was dropped
because `guard-main` already refuses worktrees.

### The session opens the pull request, never `ship.js` · `SETTLED` (2026-10-30)
From 2026-10-28 the desktop app refused Auto-fix on every release (PRs 110 to 114): it arms the CI
monitor only for a pull request it watched the session open, and `ship.js` opened it from inside
node. Binding the pull request by URL and reporting it in a `<pr-created>` tag were tried and refused.
`ship.js` now prints the `gh pr create` line and the session runs it as its own command.

### `/commit`'s push keeps an open pull request only if this session pushed its branch · `SETTLED` (2026-11-05)
The push script used to reuse any open pull request on the branch. The app arms Auto-fix only for a pull request it
watched this session open, so a reused one from another session never got the monitor. The script now keeps the pull
request only when this session pushed the branch before; otherwise it prints a command that closes the other
session's pull request and opens one from this session (`.claude/commit/push.md`).

### The DM's yes to push covers the pull request and the CI monitor · `SETTLED` (2026-11-02)
After "go push" the auto-mode classifier refused `gh pr create` as an external write the yes did not
cover, and the stop hook then blocked three times for a monitor that needed the PR. The offer now
names pushing, opening the pull request and watching CI, so the yes visibly covers all three; the
DM never runs a command for it. `stop-checklist.js` reminds once per push, then lets the stop through.

### The `scout` subagent moved from Haiku to Sonnet · `SETTLED` (2026-11-04)
`scout` now runs on Sonnet instead of Haiku. **Reverses** the `scout` on Haiku part of "Subagents carry
their own model and thinking level"; `builder` and `filer` keep the models that entry gave them.

### The `builder` subagent moved from Sonnet to Opus, and its brief is checked · `SETTLED` (2026-11-07)
**Reverses** the `builder` half of "Subagents carry their own model and thinking level" and the old line that a hard build gets a
more detailed plan, not a stronger builder. A Sonnet builder given a failing check with no known cause spent 80 minutes and
about ten rig runs on the wrong cause; the main session found it in 25. A Sonnet build of the Drive sync also shipped a bug its
own check missed: computers deleted each other's fresh uploads. Opus builds after that had no such faults. Sonnet stays allowed
under a `Mechanical:` brief field saying why no judgment is needed. `scout` and `filer` stay on Sonnet.

### Diagnosis stays in the main session; a hook checks the hand-off · `SETTLED` (2026-11-07)
`guard-builder.js` refuses a builder launch whose brief lacks `Cause:`, `Change:` and `Done-check:`, and one below Opus without
`Mechanical:`. It cannot judge whether the stated cause is true; the builder stops and reports when it does not hold.

### A builder gets two rig runs, and rig runs never overlap · `SETTLED` (2026-11-07)
`guard-rig.js` counts two rig runs per builder, then it stops and reports. This replaces builder.md's "never run the rig on this
machine", which builders did not follow. It also refuses a run while another is going, since two share the hidden screen and
break each other; it reads `ps`, so on Windows it lets the run through.

### A gap a build names is closed in the same commit · `SETTLED` (2026-11-09)
A gap a build or builder report names that fits the session (a missed check, a field a test does not watch, a line of wording)
is done in the commit, never filed. Only work too big for the session, or waiting on a call, reaches the backlog. The rule sits
in `.claude/commit/notes.md`.

### README clips moved to a release, and /code-review inside /commit · `REJECTED` (2026-11-15)
Clips: low value. /code-review: run by hand on request, not on every commit.

### Research and mockups are two skills · `SETTLED` (2026-11-15)
`research` is a study that ends in a report with one recommendation; `mockups` is boards to pick from. UI is picked from pictures,
never words, so the first answer to a UI question is a board. The loop: research report, a board built on it, then boards that vary
the pick; a question a board raises that nothing answered goes back to research. Each also runs alone. **Replaces** the single
combined skill. The "agree on the look first" rule now covers only a change to something already picked; new UI goes to a board.
Reddit blocks every tool, so research skips it; Claude in Chrome stays denied in `.claude/settings.json`.

### The `mockups` skill became `mockup` · `SETTLED` (2026-11-15)
Renamed to `.claude/skills/mockup/`, live references updated; earlier entries keep the old name as written.

### Settings: `attribution` replaces `includeCoAuthoredBy` · `SETTLED` (2026-11-15)
`attribution` with empty `commit` and `pr` replaces the deprecated `includeCoAuthoredBy`. The dead tool names `Task` and `MultiEdit`
left the hook matchers.

### Shell guards split only outside quotes · `SETTLED` (2026-11-15)
`commandsIn()` in `guard-lib.js` split inside quotes, so a grep whose pattern held "git push" was refused. It now splits only on
separators outside quotes and re-splits the body of a `bash -c`, `sh -c`, `cmd /c` or `powershell -c` wrapper. `bash -c "echo a; git push"`
stays refused, and `bash -c "git stash"` is now refused too.

### One checkout on main, re-examined and kept · `SETTLED` (2026-11-15)
Parallel branches were weighed again. Releases are serial: one version is one commit, and `land` fast-forwards main only when nothing
landed in between, so branches would build in parallel but ship one at a time with rebases and renumbering. Parallel builders
sharing the checkout have worked without trouble. See "All work happens in the one checkout, on main".

### A pre-mortem in /redteam · `REJECTED` (2026-11-15)
`/redteam` rarely runs, and each run costs time and tokens with no way to measure the gain. `/spec` keeps its red-team
recommendation line, which decides whether `/redteam` runs.

### Mockups use the app's real markup, and a UI build is driven before it is shown · `SETTLED` (2026-11-20)
Ten boards for the fight table were redrawn by eye and drifted from the real window. A mockup of an existing window is now built on the
app's own CSS and markup. A UI build is checked with real CDP input in Russian and close-up screenshots before the DM sees it, and a fix
to one handle is checked on every sibling control.

### The design-system audit walks an inventory, not a sample · `SETTLED` (2026-11-23)
The first audit of BACKLOG 307 compared 12 screens at rest with the previous release and missed every pop-up, menu and row state; about a
dozen faults surfaced after it (`audit-misses.md`). The audit now walks an inventory of every surface and state (`tools/rig/inventory.js`)
with machine checks for alignment, plate merging and hover, native controls, control padding, state shifts, clipped letters and menu size.
An outside reviewer given only the rules and the close-ups reads them, the report opens with what was not checked, and each later finding
becomes a line in `audit-misses.md` and a fixed step. Rejected: auditing against the previous release, which carries its faults forward.

### Acceptance is the DM's action, performed, for every item · `SETTLED` (2026-11-23)
BACKLOG 311 ("hover the CR badge, see its XP") shipped with the hover itself unchecked although the rig drives real
input: the builder's brief asked for the title attribute to be read, the item had no DoD because it was small, and the
builder's "not hovered with a real mouse" went into the report as an accepted ending. 312's report then said all lines
passed while one was never exercised. Now every item, small ones included, has a spec whose DoD lines read what the DM
does → what the DM sees, from the item's words; a builder brief carries them as `Accept:` (`guard-builder.js` refuses
one without); the rig performs each with CDP mouse and keys; the main session re-checks each line and marks how it was
proven; `ship.js --accept` refuses a release with an unmarked line. A memory note alone had not held: the same rule was
already there and was skipped for a small item.

### Branches and worktrees are allowed; only a stash is refused · `SETTLED` (2026-11-27)
One checkout on main blocked parallel sessions: the guard refused a worktree session six times in three weeks, and
sessions sharing one checkout saw each other's edits. `guard-stash.js` replaces `guard-main.js` and refuses only a
stash, which hides edits where nothing finds them. `session-status.js` names every branch holding commits
origin/main lacks and every worktree with uncommitted edits, and `ship.js` ships from any branch that holds
origin/main. **Reverses** "All work happens in the one checkout, on main" (2026-10-25). Two branches releasing at
once can still take one version number; that is open.

### A restructure needs no yes and no commit of its own · `SETTLED` (2026-11-27)
The DM cannot judge a file split, and a separate commit served a diff nobody reads; the gate proves behaviour
whatever the commit holds. The rule left `CLAUDE.md`. "Finish the whole task" left it too: the user-level
instructions every session loads carry it.

### A change to a picked look is shown as a picture · `SETTLED` (2026-11-27)
A description of the new look was rejected: a change to a look the DM picked is shown as "I propose this" and a
board or a screenshot, then kept on the DM's yes. A defect the DM named is fixed first and shown the same way.
This rule, the quiet rounds while the DM sends findings, and fixing a found bug in the same release moved from
memory notes into the process rules, where every session reads them.

### `/brief` drops its Spec column · `SETTLED` (2026-11-27)
Every item gets `/spec` before it is built, so a column saying which items need one said nothing.

### `ship.js` waits for a release in CI, then catches up and renumbers · `SETTLED` (2026-11-27)
Closes the open half of "Branches and worktrees are allowed". While another release or change branch is on
origin, `ship.js` stops with `WAIT` and a loop for the Monitor tool. Then it moves the work onto the new main,
replays the bump's size on main's version and renumbers the Summary; `notesHash` leaves the version prefix out, so
the DM's yes stands. Numbering in CI at land time, as changesets and release-please do, was rejected: it rewrites
the commit the DM approved and runs the gate twice. Not one of 45 releases overlapped another in CI.

### `/commit`'s script faults fixed, and a red job that ran is never rerun · `SETTLED` (2026-11-27)
An audit of 46 runs found ten retries from `ship.js` itself: a path removed by `git rm` broke `git add`, and an
amend without `package.json` was refused. The yes record and `ship.js` now share the main checkout's run folder
(`runRoot.js`), and `check-notes.js` keeps a pass's time when the notes are unchanged; both had refused a correct
yes. The monitor is armed right after the pull request opens. `guard-ship.js` refuses `gh run rerun` unless every
red job never got a machine, at most twice per run: a rerun of a job that ran shipped an autosave bug in 5.17.0.
The six step files stay apart: each is read at its step, and merging them saves seconds per run.

### Release notes of a major cover everything since the previous major · `SETTLED` (2026-12-04)
A major (X.0.0) is the one release a reader meets as a whole, so its notes cover everything since the previous major and are exempt from the 7-point limit; 6.0.0 carries the headline "One polished design and table play upgrades". A minor or patch keeps the limit.

### The Steering output style is not tracked in the repo · `SETTLED` (2026-12-05)
`.claude/output-styles/steering.md` was deleted. The project copy overrode the DM's user-level style in every Evermist
session, had already drifted from it by a line, and contradicted the 2026-08-26 call that the style lives only in
`~/.claude/`. It also carried project examples and chat-derived lines in a public repo. The style stays user-level; the
repo holds the rules in `.claude/rules/process.md` and `CLAUDE.md`.

### A commit happens only when the DM asks · `SETTLED` (2026-12-05)
Work in progress stays uncommitted across many rounds, and no turn ends on a commit, push or notes offer. The rule had
been prose scoped to the DM's test rounds, and Claude kept offering a push after each finished step, notes written
and gate run, though the DM had asked for neither. `guard-commit.js` refuses the notes, the filer and `/commit` until
a DM message orders a commit (`record-user-message.js` leaves `commit-asked`, spent by the next push); talk about
commits does not count. `gateStamp.js` and `ship.js` stay open, because a red gate's fix re-runs them on a commit the
DM already asked for. `session-status.js` lists unlanded work at session start and no longer asks what to ship.

### «Джеронимо» lifts the yes for a session; measurement branches push freely · `SETTLED` (2026-12-08)
A release started at night stopped twice: on the yes to the notes, and on the yes to any red-gate fix that touched an
app file, so nothing shipped by morning. The DM's code word «Джеронимо» in any message now lets every release of that
session, and every fix to it, ship without a yes; the plugin's hook marks the run folder, `ship.js` reads the mark.
Without the word nothing changed. Rejected: tying the yes to an unchanged notes text, which let app behaviour change
after the yes unseen; a set of free phrases, read by Claude rather than a hook; Bypass Permissions, which lifts no
hook. A `measure/**` branch ships and lands nothing, so `guard-ship.js` lets its push through without a yes.

### Board checks have two blind spots · `SETTLED` (2026-12-12)
`board-check` misjudges a board when a `data-as-is` mark sits inside a zoomed window, or when a `<template>`/`<script>` stays in the page: it cannot move the page and judges one snapped reading. Keep such marks out of zoomed windows and strip templates and scripts before the check. The publish guard runs the main checkout's tools, not a worktree's, so a fix to a tool reaches it only once it is on main.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Claude drives Firefox, and the Chrome tools stay denied · `REVERTED` (2026-10-26)
`.claude/settings.json` denies every `mcp__claude-in-chrome` tool, on principle against Google.
The built-in browser pane failed a sign-in CAPTCHA, so Claude needed a real browser. Mozilla's
Firefox DevTools MCP attaches to the everyday Firefox profile, started with `--marionette` and
`--remote-debugging-port`. Starting every Firefox that way was rejected: sites see a robot in
control and raise more bot checks. A separate profile for Claude was offered and declined, so the
everyday logins carry over.

### Backup is tested by rig scenarios, not by hand · `REVERTED` (2026-11-05)
**Reversed** by "Data-guard scenarios are not kept either" in `testing-and-the-rig.md`: the three scenarios and their kit are deleted, and a backup fix proves itself with one rig run.
Three non-blocker scenarios (`backup-large-library`, `backup-two-laptops`, `backup-every-record`) and `tools/rig/backupKit.js`
tested backups without a second laptop, so the manual backup hand test was waived for 5.3.2. Its findings fed BACKLOG 271, the Drive sync that shipped in 5.5.0.

### Research and mockup boards have a skill · `SETTLED` (2026-11-15)
The `research` skill carries how a UX study or a mockup board is run.

**Reversed 2026-11-15** by "Research and mockups are two skills": the board part moved to the `mockups` skill.

### The design sweep runs in CI as a trial · `REVERTED` (2026-11-27)
**Reversed** the same day: `design-sweep.yml` was deleted and the sweep moved to `/commit`; on 2026-11-28 the sweep itself was deleted ("The design sweep is deleted; the components page replaces it" in `testing-and-the-rig.md`).
Running it locally on every interface edit cost time on each round. `design-sweep.yml` runs it on Linux when a
change touches the interface, on a larger virtual screen than the gate's, keeps its close-ups, and warns without
blocking. Whether it stays, blocks, or goes is decided after its first runs.
