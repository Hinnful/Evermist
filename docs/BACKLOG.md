---
name: project-backlog
description: "Open work only. 9 open items; IDs run to 385."
metadata: 
  node_type: memory
  type: project
  originSessionId: 2307b124-0cab-4d5a-971b-72ac3a56f517
  modified: 2026-08-25T19:50:46.330Z
---

**Open items only.** Each doc answers one question and this file answers *what's next*. Rejected
ideas and settled technical calls live in `docs/DECISIONS.md`; scope, positioning and versioning
in `docs/PRODUCT.md`; how the app works in `docs/ARCHITECTURE.md`; the rules in `CLAUDE.md`; and
settled calls about the slash commands in `docs/decisions/process.md`. **Before
proposing anything, check DECISIONS.md and PRODUCT.md** - recommending something already killed,
or something ruled out of scope, is the most expensive mistake here, because it looks fresh and
burns a session.

**⚠️ THE RULE THIS FILE KEEPS BREAKING, re-set 2026-08-09.** Nothing that is already decided,
already shipped, or already refused belongs here - not "for the reasoning", not as a record.
The file had grown to 897 lines of which most was narrative about closed work, and items that
were never asked for had hardened into blockers by being carried forward. **An item earns its
place only if someone could pick it up and do it.** If it needs writing down but nobody can act
on it, it goes to DECISIONS.md or nowhere.

- **Freeze rule:** freeze means no PUSH to prod (no new `.exe` to the TV). Building locally is
  always fine.
- Line numbers drift. Re-grep before acting.
- Version state lives in one place below. `git tag --list` alone shows only LOCAL tags, which
  once cost a day of believing a shipped release was unreleased.
- This file is `docs/BACKLOG.md`, the public list of open work. `/pick` reads it and `/release`
  writes it.
- **Every doc this file points at has a guard hook** (2026-08-10). If one fires while you are
  filing, its message says what to fix and whether to fix it now; follow that rather than
  reverting the edit.

## ⚑ Where the versions are

`package.json` is at **6.16.0**. Every earlier release is in `git log` and `gh release list`.

**A version is no longer a decision to release; it IS the release.** Bump `package.json` and the
change ships once the gate is green. Docs and tooling commits bump nothing.

**⚠ NOTHING IS PUSHED TO `main`.** It is protected and refuses a direct push from anyone. A change
goes to a `release/<version>` or `change/<slug>` branch with a pull request, and the pipeline
fast-forwards `main` onto it once the gate is green. **ONE VERSION IS ONE COMMIT**: a red gate fix
amends that commit and force-pushes the branch. The release notes are read off the commit that SET
the version, not off the top of the branch.

**Read `git log` and `gh release list` before believing any of this.** `git tag --list` alone
shows only LOCAL tags, which once cost a day of believing a shipped release was unreleased.

- **Treat the feature bars as an ORDER, never as booked numbers.**
- **Size releases conservatively.** A release that rebuilt the whole Player scene transition was
  still a patch.

## Categories

Each item ends with its tags: category, then where it shows. An item takes at most two
categories. Effort and risk are judged once an item is picked, not here.

- **Prep** - makes getting a session ready faster, more scalable or easier to maintain.
- **Play** - the same, at the table during a session.
- **Campaign** - spans sessions: the world, its places, its notes.
- **Polish** - a visible gap or small QoL fix the DM would notice.
- **Upkeep** - checks, CI, docs: nothing the DM sees ships.
- **Bug** - the app does something wrong.
- **First use** - lowers what a new DM must learn before the first session.

---

# EVERYTHING ELSE

### 330. An ambience layer under the music
Filed 2026-12-03, from the DM. A looping background sound (rain, a crowded tavern, a dripping cave) plays under the music
with its own volume, apart from Sounds' one-shots. Syrinscape layers ambience with random one-shots so it never repeats,
Michael Ghelfi publishes variants of one place, and Beneos puts ambience inside its animated maps, which Evermist mutes.
Whether ambience ties to anything, a map, Weather or a music group, is open. **Needs a design round.**
**Play · DM only**

---

### 335. Judge the unit tests on a month of recorded reds
Due around 2027-01-06. `npm test` (`tools/test-reds-reporter.js`) logs every unit test that fails during work in
the main checkout's `.harness/test-reds.jsonl`; from 2026-12-11 the later green run adds a `fixed` line with the files
changed and `kind` (`app` or `test`), and single-file runs go through `npm test -- test/x.test.js`. Count the real
catches per test file (`testEdited` false, the fix in app code), then list the test files whose code changed in the month while they caught nothing, for the DM to strike before they go.
**Upkeep**

### 353. Measure Evermist's load on a machine and find what to make cheaper
Filed 2026-12-12, from the DM. The measuring tool is built (2026-12-14): `tools/loadprobe/`, a zip the DM sends to
people with weak machines (`node tools/loadprobe/pack.js <out.zip>`). Next step waits for their reports. From them:
real figures for the system requirements on the home page and in the README, then a ranked list of what costs the most,
to target in the app. Starting point: 351 left Acid, Lightning, Tentacles, Psychic and Poison 21-34% dearer per frame
than 6.5.2 on the capped measurement, accepted by the DM.
**Upkeep · Play**

---

### 384. One behaviour where several copies do the same job
Filed 2026-12-26, from the DM. 6.16.0 made the look one system; behaviour still has copies, about 1000 lines by the
2026-12-24 count. Nothing changes on screen except the slips named here. Each part is its own small release, in this order:
1. **Menus**: four builders of an action menu (`libraryList.js`, `notesTree.js`, `worldMapMenu.js`,
   `shapeContextMenu.js`) become one, and so does closing on an outside press or Esc, written by hand in about 13 places.
   The Notes tree's menu then closes on the wheel as the others do.
2. **Small things**: the effect size field (two copies), a popup over a shape (two), renaming in place (two), scrollbars,
   tick boxes.
3. **The Notes window** joins the shared free window (`FreeWindow`), so it takes its turn in front as the others do.
4. **The Bestiary and the Spell Book**: one catalogue window under both, 18 matching functions today.

Never merge the fight table with the catalogues, or the D&D readers with Pathfinder's: they only look alike.
**Upkeep · Polish**

### 385. The design system as a base for other projects
Filed 2026-12-26, from the DM, after 384. The shared core (values, components, their builders, the checks, the catalog)
is separated from what is Evermist's own, first inside the app, then as a starter a new project begins from. Today 45 of
the 159 values counted before 6.16.0 and about 44 of 383 component rules are Evermist's; the switch, checkbox, slider and
window frame still live in screens' files; menus, dialogs and windows are not components; the catalog is tied to the app's
screens. The core has only a dark theme and no touch sizes, and lacks full keyboard control. Which of these the starter
needs is open until its first project is named. **Needs a spec.**
**Upkeep**

### 382. Rethink the minimap's live pill
Filed 2026-12-23, from the DM. The minimap is the DM's main way to move the TV's view, and its tools get used all session,
but the live pill's state («Показ») is pressed once to start and then never in play, while it takes the minimap's
bottom edge. What the pill should be during play is open. **Needs a board.**
**Play · DM only**

### 381. A Rules window, with rules read from the player's book
Filed 2026-12-23, from the DM, split from the monster page's block editor, which shipped in 6.16.0. Rules (conditions, actions, terms,
Pathfinder traits) get their own window with a rail button, as the Bestiary has: a list on the left, the rule's page
on the right, made of the same blocks as a monster's page. They come from a PDF book and site links, as spells do, so
it needs a parser of its own. What waits for it: a condition with stacks drawn as a pill with its number on the
pill's right end (minus and plus under the number, only for conditions with a value), and rule terms in a monster's
text that stay plain until the pointer is on them, then underline and show the rule. Open calls from the first
board: one list with a Kind filter or groups, how a word in another form finds its rule (endings matched, a line of
other forms, or both), how a rule says it has a value, how much of a rule the hover card shows, and whether a
condition in the fight table shows its rule on hover. **Needs a board round and the parser's study.**
**Prep · Play**

### 373. A Spirit damage effect
Filed 2026-12-17, from the DM. Pathfinder-only damage effect «Дух». **Needs a live board.**
**Polish**

### 359. A record of what happened at the table
Filed 2026-12-14, from the DM; left to mature, not ready to pick up. The value is the session's context: what was
said, decided and found. A log of Evermist's own actions (maps opened, rooms revealed, music changed) is worthless,
so the record starts from the table's voice, and turning a session's audio into text is a very large job by itself.
A campaign timeline is discussed only together with this. Touches "Never automate a D&D session" and the rejected
automatic session log (docs/PRODUCT.md).
**Campaign**

---

Items 339-350 come from the 2026-12-09 review's sweep of every kind of thing the DM manages against every action
(create, rename, delete, undo, group, search, two maps, Claude): each is an action one kind has and its neighbours lack.

---

# LIVE RULES THAT ARE NOT ITEMS

Kept here because forgetting them causes damage, and they have no other trigger.

- **NEVER delete anything in `%APPDATA%/Evermist/maps`.** A scene delete in the UI calls
  `deleteVideoFile`, so any "clean up unreferenced files" pass would destroy the whole map
  library. Unreferenced files there are normal and have been dismissed as a concern.
- **Auto-polygons is DONE as v1.** A change to it comes only with a specific problem or a bug
  report from the table. Do not open a
  speculative improvement session on it.
- **ROOMS are prep work** - they only get drawn mid-session when prep was skipped entirely.
  **EFFECTS are the opposite and this is not a contradiction: they are placed DURING play and
  persist, which is the entire point of them.** A cone of acid a zombie just vomited, fire still
  burning on dry grass. Do not generalise the rooms rule into a ban on in-play tools; that was
  done once and it wrongly argued against the effects feature the DM asked for.
- **The one real test for any in-play tool: can physical media do it better?** Nobody carries 120
  differently painted cones to the table, so the app wins that one. Where a token or a scrap of
  paper genuinely wins, don't build it.
- **Ground truth on the DM's maps:** all Dungeon Alchemist exports; primary case is INTERIORS with
  rooms sharing walls and connected by doorways; 7-12 rooms per floor, ~20 in the cellar, a few
  dozen maps. **Wall colour is not a usable signal** - DA walls can be dark, light, grass, snowy
  or cave stone. Never commit a `.webm`.
- **`tools/inspect-plan.js`** is the first thing to reach for on any floor-plan report.
  `node tools/inspect-plan.js <file>.dd2vtt`. Outside the build glob - keep it that way.
- **IF UNSURE ON A DRAWING OR EDITING CALL, COPY FIGMA** - a standing rule from the DM, right about 90% of
  the time. Do not simplify Figma's shape. A departure from Figma is written down as one.
- **The DM DOES use keyboard shortcuts** (2026-09-17, reverses the old rule outright). Figma's
  own keys are muscle memory.
  Take a key from Figma where Figma has one; invent one only when Figma does not.
- **EVERY SHIPPING COMMIT RELEASES.** The old "releases are RARE, 1-2 per minor" rule is dead as
  of 2026-09-08. The blocker set runs in the local gate before the push; CI opens the installed app
  and walks its update on every platform. Never ask the DM to verify or regress-test an `.exe`.
