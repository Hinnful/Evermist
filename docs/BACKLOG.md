---
name: project-backlog
description: "Open work only. 18 open items; IDs run to 350."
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

`package.json` is at **6.4.0**. Every earlier release is in `git log` and `gh release list`.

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

### 287. Mist, ash and dust-storm weather
Filed 2026-11-09. Three presets beside Rain, Storm, Snowfall, Blizzard and Fair weather: low Mist, falling Ash or
Embers, and a Dust storm. Dungeon Alchemist's "Weather effects" request has 1,000 votes and is Planned; Table Slayer
added Blizzard, Dust Storm, Embers and Fireflies in June 2026; TableLair has mist, ash and spores. None is among the
weather shapes already refused. They must be shader work like the current presets, since a second video layer stays
refused. **Needs a design round.**
**Play · Player**

### 294. The full set of effects
Filed 2026-11-14, with 5.14.0. Under the 2026-11-29 damage-type framework (every type on the ground and in the air),
built so far: on the ground Fire, Cold, Acid, Necrotic, Radiant, Force, Lightning and Thunder (Necrotic and Force in 6.2.0, Lightning in 6.3.0, Thunder and the new Acid in 6.4.0); in the air
Fire, Poison, Necrotic, Lightning, Cold, Thunder and Acid (Fire and Necrotic in 6.2.0, Lightning and Cold in 6.3.0, Thunder and Acid in 6.4.0). Still coming: **On the ground**: poison, psychic, bludgeoning, piercing,
slashing. **In the air**: radiant, force, psychic, bludgeoning, piercing, slashing. Plus
Smoke. Each follows the Edge squares grid rule and one colour per material (a damage type takes the fight table's colour),
fits thin and small shapes, and stays loud enough for a TV that crushes contrast. **Needs prototype looks for the DM to pick
from, three effects per board.**
**Play · Player**

---

### 329. A fight's difficulty from the party
Filed 2026-12-03, from the DM. Both rule sets size a fight from the party: the 2024 rules give an XP budget per character
by level and difficulty, and the 2014 rules add multipliers for the number of monsters and a budget per adventuring day.
A first step shows a prepared fight's XP total and difficulty from a party size and level set once per campaign, and
updates as monsters join. A builder that suggests monsters from the Bestiary, or a plan for a session's fights, would
build on it. Whether session length belongs in it is open. **Needs a pass over both rule books, then the DM's call on the
shape.**
**Prep · DM only**

### 330. An ambience layer under the music
Filed 2026-12-03, from the DM. A looping background sound (rain, a crowded tavern, a dripping cave) plays under the music
with its own volume, apart from Sounds' one-shots. Syrinscape layers ambience with random one-shots so it never repeats,
Michael Ghelfi publishes variants of one place, and Beneos puts ambience inside its animated maps, which Evermist mutes.
Whether ambience ties to anything, a map, Weather or a music group, is open. **Needs a design round.**
**Play · DM only**

### 333. Telling a mini on the table from its row in the fight table
Filed 2026-12-03, from the DM, to discuss; nobody knows the answer yet. Five players fight ten monsters. A player points
at a mini and says "I attack this one", and the DM, behind a screen that hides the TV, sees rows Monster 1 to 10.
Neither side knows which row it is, who went invisible, or how many are left. Tables fall back on random picks, minis
told apart by look ("the one with the axe") or the most beaten one, and the bookkeeping turns into a mess. Shapes to
weigh: numbered or coloured rings on the minis with the same mark on each row, rows renamed after their mini, or a mark
on the TV beside the mini, which is a token and crosses the VTT line (PRODUCT.md). **Needs a discussion, then a board.**
**Play · DM only · Player**

---

### 335. Judge the unit tests on a month of recorded reds
Due around 2027-01-06. `npm test` (`tools/test-reds-reporter.js`) logs every unit test that fails during work in
the main checkout's `.harness/test-reds.jsonl`. Count the real catches per test file (`testEdited` false, the fix in
app code), then list the test files whose code changed in the month while they caught nothing, for the DM to strike before they go.
**Upkeep**

---

Items 339-350 come from the 2026-12-09 review's sweep of every kind of thing the DM manages against every action
(create, rename, delete, undo, group, search, two maps, Claude): each is an action one kind has and its neighbours lack.

### 339. A trash button and a right-click Delete for an effect or a light
Filed 2026-12-09. A picked effect or light shows a popup with only its material and size; it goes only with Del,
Backspace or Ctrl+X, and right-click on the map does nothing. Rooms have a trash button, and every list in the app has
Delete in its right-click menu. Effects are taken away mid-fight (a Wall of Fire ends). **Needs a board.**
**Play · DM only**

### 340. The effect popup in two maps
Filed 2026-12-09. In two maps a picked effect or light shows no popup in either column, so its material and size cannot
change without leaving two maps; a room's cloud popup does work there. Two maps exists for a fight moving between
floors, when effects get placed.
**Play · DM only**

### 341. Undo for the DM's own delete of a fight, a monster or a faction or lore entry
Filed 2026-12-09. These deletes are final once the question is answered (Ctrl+A then Del can take the whole Bestiary),
while Claude's delete of the same things shows an Undo toast. Maps, tracks, sounds and pictures go to Recently deleted;
rooms, groups and roads have Ctrl+Z. **Needs the DM's call: an Undo toast, or Recently deleted.**
**Prep · Campaign · DM only**

### 342. Undo in Music, Sounds and Pictures
Filed 2026-12-09. Ungroup, a merge after a rename, a drop into the wrong group and a rename cannot be taken back, and
Ctrl+Z in the pane does nothing; the Notes tree and the Campaign undo the same actions. Claude's moves of these lists are
already undoable.
**Prep · DM only**

### 343. "New group…" in the Notes tree's Move to group
Filed 2026-12-09. Music, Sounds and Pictures end Move to group with "New group…"; in the Notes tree a room or road with
no Notes group yet shows a greyed "No groups yet", so the first Notes group can only be made by a 300 ms hold-drag.
**Polish · DM only**

### 344. Ctrl+F finds sounds
Filed 2026-12-09. The one search lists maps, rooms, groups, roads, monsters, factions, lore, fights, music and pictures,
never a sound, though Sounds is the library reached for fastest at the table.
**Play · DM only**

### 345. Ordering and grouping fights
Filed 2026-12-09. The fight list is one flat menu in creation order, with no drag to reorder, no groups and no filter;
every other list has both order and groups. A long module holds dozens of fights.
**Prep · DM only**

### 346. Picking several items in Music, Sounds and Pictures
Filed 2026-12-09. The Campaign, the map and the Bestiary pick several things at once; the three libraries act on one
item at a time, so filing a 20-track playlist is 20 drags. Claude's group tools already take a list.
**Prep · DM only**

### 347. Claude can move or reshape a light, and add a folder of sounds
Filed 2026-12-09. Claude has create_light and delete_light but no edit_light beside edit_effect, so a misplaced light is
a delete (which asks the DM) plus a create; add_sounds takes one file where add_music and add_picture take a folder.
**Prep · Claude**

### 348. Copy in one two-map column, paste in the other
Filed 2026-12-09. Each column keeps its own clipboard, so a room or effect copied on one floor pastes nothing on the
other, though the clipboard outlives a map switch on one map for exactly that use.
**Play · DM only**

### 349. Delete in the Notes tree
Filed 2026-12-09. Delete and Backspace delete the picked thing on the map, the Campaign and in the Bestiary; in the
Notes tree, driven by the keyboard otherwise, they do nothing. The tree already asks before every delete.
**Polish · DM only**

### 350. "Edit points" and "Export maps…" in a Campaign group's menu
Filed 2026-12-09. A road's menu has Edit points, and a map and a pick of maps have Export; a group's menu has neither, so
reshaping a group needs a double-click inside it and exporting its maps needs Shift-picking each card.
**Campaign · DM only**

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
  of 2026-09-08. A commit gets a local smoke pass; the full regression set runs in CI against the
  packaged `.exe` and gates the release. Never ask the DM to verify or regress-test an `.exe`.
