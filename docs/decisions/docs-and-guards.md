# Decisions - docs, rules and guards

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about **this repo's own
documentation, its rules, and the guard hooks that enforce them**, and why it held.

Decisions about the app itself stay in the main ledger. Testing and the rig are in
[testing-and-the-rig.md](testing-and-the-rig.md).

Status tags and the paragraph budget: see the main ledger's header.

---

### The refactor ban became an ask-first rule · `SETTLED` (2026-09-27)
"No big-bang refactors" and "migrate-on-touch" were written while the inline script was being
dissolved. That work finished on 2026-07-10, yet the rules stayed, and two large restructures
landed on explicit approval anyway, on 2026-09-18 and 2026-09-19. The module-size guard also told
every session to extract files, against the ban. A rule that practice overrules invites a newer,
literal model to follow it exactly where it is wrong. The replacement states the procedure
actually in use: restructuring is its own task, done on approval of a stated scope, in its own
commit, never inside a feature change.

### The module map loads with app code, not with every session · `SETTLED` (2026-09-27)
The module map, main-process table and load order were about half of CLAUDE.md. Anthropic's
guidance puts a CLAUDE.md under about 200 lines and names file-by-file descriptions as content to
leave out, and a 2026 study of agent context files found codebase overviews did not help. They
moved to `.claude/rules/modules.md`, a path-scoped rule that loads when a session touches `src/`,
`electron/` or the entry files, so a session writing code still sees where each concern lives.
CLAUDE.md fell from 368 lines to about 220. `guard-architecture.js` and `guard-comment-echo.js`
read the new file (both deleted 2026-10-07: tests replaced them, see "House rules are tests with fixed limits, not ratchets"). Both lists from "Two module lists, on purpose" still exist; only the terse
one's home changed, and the path-scoped load keeps it in context where that entry needs it.

### A module is one concern, and a growing set is a folder · `SETTLED` (2026-09-19)
Size stopped being the test. A file splits when it holds a concern that belongs elsewhere, or
when the set it holds grows by one more of the same thing - a tool, a material, a message, a
column control. Length alone earns nothing: `shapeSelect.js` and `fog.js` stayed whole at 800 and
740 lines, and `tools.js` was split because adding a tool meant editing four places in it.
Three shapes came out of that reading. The tools are a table with one row and one file per tool,
so a new one touches nothing that exists. An effect takes every colour from its material record,
which is what makes a second material possible at all. Each fog pass owns its own file, so a
fourth pass is a file rather than another section.
The modules then moved into one folder per subsystem. Nothing technical came of it - there is no
bundler and load order is still hand-written - and it was done for reading, at 87 modules.
⚠ THE GUARDS DID NOT FOLLOW ON THEIR OWN. Three of them matched `src/*.js` at the top level and
silently stopped covering every module the moment one moved; the size baseline is keyed by path
as well. A tree move is a guard change, and the same is true of anything keyed on a path.

### The overcrowded modules were split in one pass, and proved line by line · `SETTLED` (2026-09-18)
The staged order booked for this job - one extraction per commit, the rig green either side - was
set aside for a single pass over ten modules, leaving sixteen new files. What replaced the staging
is a mechanical fidelity check: every code line in each parent file still appears in the files it
became, no top-level function name is declared twice, every identifier in a new module resolves,
and the shared-scope compile check plus the full acceptance set ran green after each step. The
four lines that do not survive verbatim are each a deliberate rename or dispatch.
Ceilings were handled two ways. The module-size numbers for files that grew OUTSIDE this split
went back to their committed values, so the next edit to each one still reports that growth;
only the file this work genuinely enlarged keeps a raised number. CLAUDE.md's ceiling rose to
carry the map rows, because the architecture guard (deleted 2026-10-07) then required a row per module.
`tools.js` was left alone. Its shape-commit kernel is the next extraction, and putting it in a
pass this wide would have buried the one change with real behaviour behind it.
A split that changes nothing a DM can see takes a `change/**` branch, so shipped files moved
with no version bump - the departure from the usual rule is now in CLAUDE.md.

### The Player keeps its mouse cursor · `SETTLED` (2026-08-14)
CLAUDE.md read "no buttons, no cursor, no overlays" while `base.css` has set `cursor: default`
on the Player's canvas since 1.5.2, and the rig surfaced the contradiction. The CSS is right:
the DM drags the Player's view by hand on the TV constantly, and that needs a cursor you can
see. The rule was wrong, so the rule changed. **Removing working behaviour always loses against
keeping it** - that is the general call this settled, not just this line.

### The rig's rules go in a skill, not a folder `CLAUDE.md` · `SETTLED` (2026-08-14)
A folder's `CLAUDE.md` loads when a file *in that folder* is edited, which is the moment you are
working on the rig and precisely not the moment you need telling to run it. That is the same
failure `guard-skill-hint.js` already exists to fix: a pointer only fires if someone is already
reading that section. The `rig` skill is findable by description from any file, and the hook now
matches on path (`tools/rig/`) rather than basename, because a scenario file can be called
anything and the orphan check only scans the app's own directories.
The split: the rule about *when* to run it is in CLAUDE.md, since only a rule earns space there;
how to drive it and its traps are in the skill; what it is and how it works is in
ARCHITECTURE.md. Raising the CLAUDE.md byte cap for those two lines was the sanctioned path, not
a workaround.

### Rules about rules don't work here; hooks do · `SETTLED`
Two rules lived in CLAUDE.md: "don't grow the inline blob" and "don't write history in this
file". The one with a `PostToolUse` hook held for months. The one without it failed
completely. Every structural rule about this repo's files should ask whether it can be a
hook.

### Why the "no history in CLAUDE.md" rule failed · `SETTLED` — this file is the fix
Three causes, and the third is the one that mattered. **The rule's destinations didn't
work**: it sent post-mortems to commit messages, but a fresh session never reads `git log`,
so "put it in the commit" read as "throw it away". **A rule without its reason gets
simplified away**, so reasons got smuggled back in as narrative - right instinct, wrong
container. **Nobody owned the file's total size**, because appending a section is always
locally cheap.

### One question per doc, and the mood proves it · `SETTLED`
Splitting the docs by *subject* failed, because subject is always arguable and a paragraph
about product positioning has a plausible claim on three files at once. The criterion that
holds is one question per file, each with a grammatical mood only that file may use: rules are
imperative, `ARCHITECTURE.md` is present indicative, this file is past tense, `PRODUCT.md` is
declarative intent. A past-tense sentence in `CLAUDE.md` is a rule leaking its history; an
imperative here is a rule that escaped the rulebook. The test is answerable without judgement,
which is why it survives contact with an ambiguous paragraph.

`CLAUDE.md` also carries a size cost the others don't: it loads into every session, so it is
shrink-only. The rest are read on demand, where *findability* is everything.

### Two module lists, on purpose · `SETTLED`
`CLAUDE.md` carries a terse module map and `ARCHITECTURE.md` carries a plain-language table of
the same files. Deleting either looks like an easy win and is not. The rule "extend the module
that owns the concern, don't duplicate it" is unusable without a map already in context, and
`CLAUDE.md` is the only file guaranteed to be there; the prose table is for a reader who needs
to know what a file does before opening it. `guard-architecture.js` checked both against `src/`
on every module write; since 2026-10-07 a test in `test/houseRules.test.js` does, and the hook is deleted. The terse map later moved out of
`CLAUDE.md` into `.claude/rules/modules.md`, which loads with app code, so it is still in context
where the rule applies.

### The command ledger is private, the docs ledger is public · `SETTLED`
Entries about the private slash commands moved to a memory file rather than staying in the repo,
because they are unreadable without the commands: "auto-running `/redteam` inside `/handoff` was
rejected" means nothing to someone who has neither. Decisions about **this repo's** docs, rules
and guard hooks stayed here, since anyone editing the repo needs them and they name nobody. The
test is the one the docs criterion already uses: useful to someone working on the project, or
only to whoever owns the tooling.

### A pointer is not a trigger · `SETTLED`
Links from `CLAUDE.md` to another doc only fire if someone is already reading that exact
section, which is how `ARCHITECTURE.md` drifted seven modules stale without anyone noticing.
The fix was not another rule: every doc got a guard hook that fired on a write (those hooks were deleted 2026-10-07, when tests took over the docs' checks), the
ship-the-change command files into all of them, and the session-start one reads the ledger as a
rejection filter. **A doc with no
reader and no writer in the actual workflow will rot, however well written.**

### Grinding CLAUDE.md down to a byte target · `REJECTED`
The split targeted "under 16KB" and landed at 23.7KB. The estimate was wrong, not the
execution: the rule density in the one oversized section was higher than guessed. Getting to
16KB would mean deleting real rules to hit a number. The distribution was the actual problem
and it is fixed — one section was 80.7% of the file, and now the largest is 28%.

### CLAUDE.md shrank by relocation, not deletion · `SETTLED` — the byte rejection above stands
402 lines to 219, 23.7KB to 12.2KB, nothing removed; a script asserted every non-blank old line
still lands in exactly one destination. The rejection above holds, because no rule was deleted
and no number was targeted. What changed is that two containers now exist: a child `CLAUDE.md`
in `src/css/`, loaded only when a stylesheet is touched, and two skills (`module-text`, `dm-ui`)
whose bodies load on invocation.
**The judgement that mattered was refusing to move rules that can't be triggered by filename.**
"Rooms are polygons" governs `polygons` across 16 modules, so a skill keyed on room editing would
miss the session editing `sceneManager.js` (an old module name, since gone), and the penalty is silent data loss in every saved
scene. Dialogs, Testing, the render loop and Distribution stayed on the same test. Half-shroud
moved into `dm-ui`, but its trigger list carries `fog.js`, where its rules actually bind.
The trigger is `guard-skill-hint.js`, a `PreToolUse` hook mapping filename to skill; the pointers
left in CLAUDE.md are documentation, since a pointer is still not a trigger.

### Comment density as a target, applied per file · `REJECTED`
The codebase-wide figure is the meaningful one, and the trim took `src/` from 22.6% to 19.3%.
Per-file targets are a bad instrument: `state.js` is 70 lines of one-line declarations, so its
43% is almost entirely load-bearing trap warnings rather than padding, and a parser needs a
reason attached to each rule or someone simplifies it away. Do not "finish the job."

### Verifying a comment-only change with the test suite alone · `REJECTED`
Strip comments and blank lines from HEAD and the working copy, then diff the pure code, per
file. It caught two things 375 green tests did not: two declarations quietly reordered while
regrouping, and a **real functional regression** where retyping a line turned a literal
non-breaking space inside a character class into an ordinary space. The two versions are
visually identical. Reuse this for any comment-only pass, and treat invisible characters in
source as something a comment must warn about.

### The docs grow by decision, and the rule now says so · `SETTLED` (2026-08-29)
`CLAUDE.md` read "This file may shrink, never grow" while its own guard printed "GROWTH IS
ALLOWED" in the same message, and the ledger guard prints "these files are SUPPOSED to grow".
The sentence was stricter than any mechanism under it, so a real new rule had no stated route
in. The rule now names the route: tighten or relocate first, then raise `maxBytes` by hand and
say so. Two containers behave differently on purpose - the rulebook loads into every session,
so its ceiling ratchets down and rises only by a deliberate edit; the ledgers are read on
demand, so they grow freely and are split by topic when one stops being readable whole.

### The ledger split three ways, by topic, not by decision · `SETTLED` (2026-08-29)
`DECISIONS.md` hit 103 KB against a 90 KB soft ceiling. Three topics moved to
`docs/decisions/`: this file, `testing-and-the-rig.md` and `map-effects.md`, leaving a pointer
section each. The main ledger returned to 82 KB. Map effects had been filed under "Docs, rules
and guards" purely because that was the newest section, which is how a ledger section stops
matching its own name; the toolbar-pill entry went back to "UI and the control panel" at the
same time. One-file-per-decision stays rejected - the split is by topic, and each file is still
read whole.

### The second ledger split leaves its pointer in place, not in a cluster · `SETTLED` (2026-09-02)
`DECISIONS.md` reached 93.9 KB, so two more topics moved out: `rendering-and-fog.md` (the two
views' render paths, the fog pipeline and the render loop) and a UI and control-panel file, since split by subsystem (the
toolbar, the control-panel tabs, the scene library and the dialogs). The main ledger came down
to 56.7 KB across five topic files. The render loop went with rendering rather than staying a
sibling section, because a reader asking why a frame is scheduled is already asking about the
render path.
**The pointer position is the new call.** The first split moved its three pointer sections to a
cluster near the bottom of the file. These two stay where their content was, so a reader
scanning the top-level headings finds "Rendering and fog" in the place they expect and follows
the link from there. A lookup table is read by heading, not front to back.

### The rig never puts a window on the DM's screen, and a hook enforces it · `SETTLED` (2026-08-29)
`offscreen.ps1` parked each app's windows, but run.js started it AFTER the app launched, and
PowerShell needs ~1s to start and compile its C#. Measured: a focused splash window sat on screen
~600ms per scenario, so a 15-scenario regression took the machine 15 times while a single smoke
run only blinked once. The fix is ONE parker per run, started before the first app and awaited on
a ready file, matching on the run's own output directory so it can never move the real Evermist.
Proven both ways: 40 on-screen samples over three scenarios before, 0 after.
`guard-screen.js` refuses the launches that take the screen. A rule alone was rejected on this
file's own evidence that rules about the repo's habits fail where hooks hold. It matches per shell
segment with heredoc bodies stripped, because an unanchored match refused every doc edit that
QUOTED one of those commands in order to forbid it.

### Bloat is a rule in CLAUDE.md, not a second reviewer · `SETTLED` (2026-08-30)
The built-in `/code-review` hunts correctness and does not look for speculative code, so three
ways to add that were weighed. Cloning it was impossible: its instructions ship inside the CLI
and exist nowhere on disk to copy, and a rewritten prompt would lose the verify pass and the
structured findings that make its output worth reading. A second reviewer inside `/commit` was
`REJECTED` on ordering - it edits after the smoke gate proved the code, which makes the green
result describe a version that no longer exists, and moving it earlier just pays for two agents
reading one diff. What remains is the file the review already reads. `Build nothing for a case
that does not exist yet` sits in Code organization as a ban, not as a hunting instruction,
because this file answers what must never be done and a procedure written here would be the only
paragraph in another mood. It binds the session that would write the code, and the review gets a
checkable rule instead of a matter of taste.

### The third and fourth ledger splits moved storage and the module table · `SETTLED` (2026-09-22)
`DECISIONS.md` reached 91.9 KB, past the moved Storage, packaging and the shell section rather
than Rooms - byte counts between sections had shifted since the item was filed, and the largest
one at write time is the one that moves, not whichever was largest when the work was scheduled.
It moved to `storage-and-packaging.md`, taking the main ledger to 70.9 KB. `ARCHITECTURE.md`
reached 70.8 KB against its own 45 KB ceiling; its module table moved to
`architecture/module-map.md`, taking it to 47.2 KB - still over, and left there rather than
splitting a second subject to chase a number the guard only notices on, never blocks.

### A shallow fetch silently switched the rig gate off · `SETTLED` (2026-09-19)
`tools/` ships nothing, so a rig-only change takes no version bump and the release gate used to
skip it entirely - the one change nobody could check was the one that checks everything else. The
gate now also fires when `tools/rig/**` changed.

The detection itself shipped broken. It ran `git fetch origin main --depth=1` on a checkout that
was already `fetch-depth: 0`, which writes `.git/shallow` and truncates main to its tip. Once
main has moved on since the branch was cut, the merge base falls outside that boundary and
`git diff origin/main...HEAD` fails with "no merge base". The command sits inside an `if`, where
`bash -e` does not trip, so the failure became "the rig did not change" and the gate stayed off.
The fetch was redundant and is gone.

### `tools/check-globals.js` was deleted as a duplicate · `REJECTED` (2026-09-19)
It compiled every script in `index.html` into one scope to catch a top-level name declared twice.
`test/structure.test.js` already does exactly that and runs in CI on every change, while the tool
was wired to nothing - no npm script, no hook, no workflow step. A second copy of a check that
only one of them runs is worse than one.

### House rules are tests with fixed limits, not ratchets · `SETTLED` (2026-10-07)
Comment share is capped at 20%, comment blocks at 8 lines, files at 600 lines and functions at 120,
with no history markers in comments. The ratchets moved with every edit, so deleting code tripped
the comment one and the module one adopted any new file at its first size. A file already past a
limit sits in `test/houseRules.allow.json` and may only shrink. The module maps, the skill trigger
map, the backlog size, ledger entries and the public-docs name rule are tests too, so each one
passes or fails where the notice hooks spoke once and went quiet. The skill-map test found
`dock.js` and `dock.css` claimed by `dm-ui` but never mapped. Eight hooks went with it; four stayed, the
screen guard, the skill hint and the two size ratchets on the inline script and CLAUDE.md. Hooks added since (builder, rig, ship, stash, board and others) are listed in `.claude/settings.json`.

### The process loads into every session; the ledgers split by topic · `SETTLED` (2026-11-27)
`docs/PROCESS.md` was linked by a plain link, which Claude Code never loads, so its rules reached a session only
when it happened to open the file. Its rules moved to `.claude/rules/process.md`, which loads with `CLAUDE.md` into
every session and every agent and survives compaction; its pipeline, `/commit` scripts and listings moved to
`docs/architecture/`. `CLAUDE.md` keeps the technical bans; a test holds both under 200 lines, the length past which
the Claude Code docs say rules are followed less. `DECISIONS.md` and `ARCHITECTURE.md` became lists of topics, each
topic in its own file, read before a decision on it or a change to it. `design-system.md` keeps loading for every
`src/` file: interface code sits in 15 of 17 folders.

### Links and the load order are tests; a superseding entry marks the old one · `SETTLED` (2026-12-05)
A docs audit found about 95 stale claims, among them broken relative links and a module load order that had drifted
from `index.html`. Two house-rule tests now hold them: every relative markdown link in `CLAUDE.md`, `README.md`, `docs/`
and `.claude/` must resolve (a link that climbs out of the repo, such as the GitHub releases link, is skipped), and the
Load order block in `.claude/rules/modules.md` must list the same scripts in the same order as the `<script src>` tags.
Most stale ledger text was a superseded entry with no marker, which no test can catch, so `.claude/commit/docs.md` now
requires an entry that changes or reverses an earlier one to retag it or add a one-line pointer in place.

### Decision ledgers are one file per subsystem, found by a map · `SETTLED` (2026-12-05)
`ui-and-control-panel.md` held 208 of 773 entries in date-named chronological sections, and with `music.md` and `sounds.md` it
was split into `combat.md`, `interface.md`, `look.md`, `libraries.md` and a new `claude-connection.md`, plus moves into
`campaigns.md`, `rooms-and-room-card.md`, `player-sync.md`, `storage-and-packaging.md` and `testing-and-the-rig.md`. Every
entry moved word for word and the count stayed 773. "Read that topic's file before deciding" had failed: one file held 29,000
words and the fight table had no file. Each file keeps entries no longer current (`REVERTED`, or wholly superseded) in a
`## History` section at its end, so live entries read first; `REJECTED`, `PARKED` and `WON'T FIX` stay in the main part
because they stop an idea being proposed again.

### DECISIONS.md is a map from code area to docs, and a hook reads it · `SETTLED` (2026-12-05)
`docs/DECISIONS.md` is a table mapping each code area (every `src/` folder, `electron/`, `tools/rig`, `.github/workflows`,
`site/`) to its architecture file and its decisions file; the longest matching path wins. `guard-skill-hint.js` reads it and,
on the first edit in an area each session, names both docs. `test/houseRules.test.js` fails when a `src/` folder or one of
those areas has no row, or a decisions file is not listed. The builder agent, the filer rule in `.claude/commit/docs.md` and
the `process.md` table point at the map. **A pointer only works if someone is already reading**; the hint fires on its own,
the same reason the skill hint exists. The hint's reading advice is amended in "The docs hint reads headings, not whole ledgers".

### The docs hint reads headings, not whole ledgers · `SETTLED` (2026-12-06)
The decisions files run 45-70 KB each, so "read that file before deciding" meant a whole file for one entry. The hint in `guard-skill-hint.js`, `process.md` and `builder.md` now says to list the file's headings and read only the sections and live entries on the change, never `## History`.

### Hooks load from the main checkout in a Claude Desktop worktree session · `SETTLED` (2026-12-06)
A Claude Desktop session on a worktree takes its hooks from the main checkout's `.claude/settings.json` (the session's project config root), so a new or changed hook goes live there only once it lands on main. A headless session started inside the worktree loads the worktree's hooks; that is how `guard-commit.js` and `record-test-reds.js` were proven live before landing.

### A docs audit counts only claim by claim · `SETTLED` (2026-12-05)
All 303 rows of `docs/architecture/module-map.md` were checked against the code claim by claim, and 103 were corrected. A
shallow pass (file exists, a few greps) had found about ten. An audit is done when each claim is checked, not each row's file.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### A `src/` edit with no scenario is hinted, never blocked · `REVERTED` (2026-08-14; `guard-scenario.js` deleted 2026-10-07, see "House rules are tests with fixed limits, not ratchets")
`guard-scenario.js` fired `PostToolUse` on an edit under `src/` when nothing under
`tools/rig/scenarios/` has moved in the working tree, and hands back one line. It is the sixth
guard and the only one that does not exit 2, which was the whole design question. **A hard block
on every `src/` edit gets the hook commented out inside a week, and then the rule is gone
permanently** - most edits genuinely need no new scenario (a fix an existing file already covers,
a comment, a mutation check being restored), so a refusal would be wrong more often than right.
Once per session, keyed on the `session_id` the payload carries, with the marker under the OS
temp dir because rig output never enters the working tree. No baseline file, unlike the other
five: this is a state check against the working tree, not a ratchet against a number.
The rule it enforces was already in CLAUDE.md and was already being missed, which is the same
"a pointer is not a trigger" failure recorded above.

### DECISIONS.md is guarded by a NOTICE, not a ratchet · `REVERTED` (the notice hook deleted 2026-10-07, see "House rules are tests with fixed limits, not ratchets")
This ledger is meant to grow, so its guard never blocks an addition and says so in every
message it prints. It fires once per subject on total size, on any `##` section passing 40% of
the file, and on any `###` entry passing 14 lines. The first two call for splitting a section
out to `docs/decisions/<topic>.md` behind a pointer, which is scheduled work rather than a
mid-turn edit; the third is fixed on the spot. **One-file-per-decision, the usual ADR layout,
was rejected**: it optimises for many readers browsing a directory over years, while this file
is read whole. The per-entry budget is the real size control, because ledgers bloat by entries
growing into stories rather than by accumulating decisions. The 14-line entry budget is now a test in `test/houseRules.test.js`.

### The comment share is a ratchet, not a target · `REVERTED` (2026-08-29; `guard-comments.js` deleted 2026-10-07 for a fixed 20% cap, see "House rules are tests with fixed limits, not ratchets")
A number reached by hand does not stay reached: a deliberate trim set the share at 19.3% and it
was back past 24% within three weeks, because every individual comment reads as justified when
it is written and nobody owns the total. `guard-comments.js` then held the ceiling the same way
`guard-claudemd.js` holds CLAUDE.md's - codebase-wide, falling on its own, rising only by a
deliberate edit. It ranks the offer of where to cut by comment COUNT rather than share, so it
cannot become the per-file instrument rejected above.
What it measures: whole-line comments as a share of non-blank lines, over the exact set
`build.files` ships minus the vendored PixiJS. A comment sharing a line with code is free, so a
trailing note never costs anything. `tools/comment-density.js` reports the same figure by hand.

### ARCHITECTURE.md is guarded on mood, and only noticed on size · `REVERTED` (2026-08-29; `guard-architecture.js` deleted 2026-10-07, see "House rules are tests with fixed limits, not ratchets")
The doc had a drift guard and no size or shape check at all, so it could pad indefinitely as
long as every module stayed listed. `guard-architecture.js` gained a second trigger: a write to
the doc runs a size notice at 45 KB, a 40% section-share notice, and a past-tense check. The
size rules never block, because this doc must grow when the app does; the split they ask for is
`docs/architecture/<topic>.md` behind a pointer. **The mood rule is the real size control** -
the file pads by explaining what was tried instead of how the app works, and a byte count
cannot see that. A shrink-only ratchet was rejected for the same reason: it would punish the
doc for the app growing. The file starts green at 35 KB, zero narrative hits, largest section
21%.

### Repeated text between files gets its own ratchet · `REVERTED` (2026-08-30; `guard-comment-echo.js` deleted 2026-10-07, see "House rules are tests with fixed limits, not ratchets")
A sweep asked whether the comments here explain the non-obvious. They do: almost all of them
warn about a trap rather than restate the code. The bloat sat elsewhere. One explanation gets
written in the module, in a neighbour, and in a ledger, and every copy reads as justified
where it sits. `guard-comments.js` cannot see it, since dropping one copy and adding
one warning leaves the share flat. So the count of 12-word runs shared by two files is now its own
falling number in `guard-comment-echo.js`, which compares shipped comments against each other and
against CLAUDE.md, the ledgers and the skills. Twelve words was picked by measurement: eight
matched coincidence between files naming the same function, sixteen let whole sentences through.
It started at 55, and it blocks rather than hints, because unlike a missing scenario a duplicate
is never the right answer.

### Module size is a per-file ratchet, seeded lazily · `REVERTED` (2026-09-01; `guard-module-size.js` deleted 2026-10-07 for a fixed 600-line test cap, see "House rules are tests with fixed limits, not ratchets")
`guard-blob.js` bounded only the inline script in `index.html`, so nothing bounded a module.
`guard-module-size.js` copies `guard-claudemd.js` per file rather than setting one number for all
of them: modules differ by an order of magnitude, and a shared ceiling would fire on the largest
file forever. Existing size stayed out of scope, so no module was shrunk to satisfy the guard - a
file missing from the baseline adopts its measured size on the next edit and is bounded from then
on. Nothing is bounded until a file is touched, which is accepted: an untouched module is not
growing.
A baseline that exists and will not parse leaves the file alone rather than rewriting it. That map
carries every module's ceiling, so treating a malformed file as absent would drop all of them at
once and re-seed in silence - a reachable path, because raising a number by hand is the escape
hatch the notice recommends.

### An echo ceiling raised for someone else's repeats has to say so · `REVERTED` (2026-09-02; the echo ratchet deleted 2026-10-07; the handover lesson stands)
The repeated-text ratchet jumped from 54 runs to 72 on the first shipped-code edit after the
second ledger split, and every one of the 18 new repeats came from the two new files in
`docs/decisions/` - their shared preamble, plus prose lifted out of module comments. None came
from the code being written at the time. Parking those two files and re-running the guard is what
proved it, and it is the check to repeat before raising this number again.

The ceiling was raised to 72 rather than editing another session's uncommitted docs. **A ratchet
raised for debt the session did not create must name the cause in the handover**, or the next
session inherits a ceiling nobody can account for and stops trusting the guard.

### A doc's own drift guard has to read where its content actually lives · `REVERTED` (2026-09-22; `guard-architecture.js` deleted 2026-10-07; the module-map test reads `module-map.md` and `.claude/rules/modules.md`)
`guard-architecture.js` scanned `ARCHITECTURE.md` alone for module names, so moving the table to
`module-map.md` would have made every later module edit report all of them undocumented. The
guard now reads both files for that check; the size and mood rules it runs on `ARCHITECTURE.md`
itself stay scoped to that file, since those ration a doc meant to be read whole; the module list
is a lookup table.
