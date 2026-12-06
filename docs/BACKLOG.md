---
name: project-backlog
description: "Open work only. 12 open items; IDs run to 335."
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
- This file is `docs/BACKLOG.md`, the public list of open work. `/brief` reads it and `/commit`
  writes it.
- **Every doc this file points at has a guard hook** (2026-08-10). If one fires while you are
  filing, its message says what to fix and whether to fix it now; follow that rather than
  reverting the edit.

## ⚑ Where the versions are

`package.json` is at **6.0.0**. Every earlier release is in `git log` and `gh release list`.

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
Filed 2026-11-14, with 5.14.0; Fog cloud shipped in 5.14.3, Poison cloud in 5.14.4, Thorns, Radiant ground and Tentacles in
5.23.0. Scoped whole on 2026-11-28: every damage
type is checked as a ground and as a cloud, and joins where a spell or a common hazard leaves that area. Built in this order,
three effects per board:
1. **Grounds**: Force wall (Blade Barrier, which deals Force damage in the 2024 rules, Wall of Force, Forcecage), Necrotic
   ground (Spirit Guardians' necrotic form, desecrated ground).
2. **Clouds**: Blades (slashing: Cloud of Daggers), Swarm (piercing: Insect Plague), Fire cloud (Incendiary Cloud), Storm
   (lightning: Storm Sphere), and Radiant cloud (Sickening Radiance) only if Radiant ground does not cover it.
3. **Unique**: Void (Hunger of Hadar), Water (Tidal Wave, Maelstrom, a flooded floor), Smoke (Pyrotechnics, a burning
   building), Wind (Wind Wall).
Fire, Acid and Ice are the fire, acid and cold grounds; Poison cloud the poison cloud. No ground for poison, slashing or
lightning and no cloud for acid, cold, necrotic or force: no spell leaves one. Thunder and Psychic stay out. Each cloud is a
look of its own, never a recolour, with faint patches at most and never holes, and takes the rolling edge
(`docs/decisions/map-effects.md`). Each follows the Edge squares grid rule and one colour per material, fits thin and small
shapes, and stays loud enough for a TV that crushes contrast. **Needs prototype looks for the DM to pick from, three effects per
board.**
**Play · Player**

---

### 327. Each effect remembers its shape
Filed 2026-11-30, from the DM; narrowed 2026-12-03. Picking an effect would arm the shape it was last placed with, so a
second Fireball takes one click. An effect never placed yet arms the shape of its most common spell: Fire a circle, Cold
a cone, Lightning a line once it ships. A wrong guess costs the same two clicks as today. Keeping the tool after a
placement is dropped: at the table one effect usually ends a turn. **Needs the DM's call.**
**Play · Polish · DM only**

### 328. The turn order and a shown picture read from every seat
Filed 2026-12-03, from the DM, after feedback from players. The turn order shows as two sheets, bottom-left and top-right,
so a player in either other corner reads a sheet far away on the diagonal or upside down. A picture shown on the TV faces
one side only. Options for the turn order: a sheet in every corner, each turned to its long side; sheets only in the
corners the DM marks in TV setup; one sheet in the middle of each long side. A picture can show twice, each half turned
to its long side, which keeps a portrait almost whole and halves a wide one. Initiative Master shows a second copy turned
180° to the players. **Needs a board.**
**Play · Polish · Player**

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

### 331. A signed Windows installer through SignPath Foundation
Filed 2026-12-03, from Claude. SignPath Foundation signs open-source projects' Windows builds for free. The installer
would name SignPath Foundation as its publisher; SmartScreen may still warn until the signature earns reputation. It
asks for an OSI licence and no closed code (both hold), two-factor sign-in for everyone, a build fully in CI, a published
signing policy and an attribution line. Signing comes after electron-builder, so `latest.yml` and the blockmap must be
rebuilt from the signed installer, or installed copies stop updating. Open: whether release signing can be approved
without a person each time, since a click per release adds a second human gate. CLAUDE.md's "unsigned by deliberate
choice" is a cost call that a free route reopens. The DM applies, since it creates an account. The Mac build stays
unsigned. **Needs an answer on automatic approval before the DM applies.**
**First use · Upkeep · Windows installer**

---

### 325. The home page's first load waits on the fog
Filed 2026-11-30, from a test on a weak laptop after three speed rounds. The text and the first photo show at once, but the
fog arrives a few seconds later: the graphics driver builds the fog's programs, about 3 s on the weak-machine check
(`.github/workflows/site-check.yml`, whose report names each step), and the sections below the first screen stay hidden
until it does. The page answers meanwhile. The DM leans towards a splash that holds the page until the fog is ready,
since a finished page looks better than a half-built one; the alternative is a lighter fog program that builds faster.
**Needs a design round: splash looks on a board, with the lighter program as the other option.**
**Polish · Home page**

### 326. Finding a potion stalls while its fog theme builds
Filed 2026-11-30, from the same test. A potion's fog theme is built only when it is poured, so the pour waits and a weak
laptop stutters while the graphics driver builds it. Options: a short splash or loading moment over the pour, building
the four themes one at a time while the page is idle, or lighter theme programs. The DM is not sure a splash fits here.
**Needs the DM's call between the options, on a board.**
**Polish · Home page**

### 334. The app hangs on its splash where the computer cannot draw WebGL
Filed 2026-12-06, from a weak-machine check: with the graphics card and its software stand-in turned off, the app
never gets past the splash and says nothing. That is a machine with no graphics driver, a virtual machine, or a card
on Chromium's blocklist. Memory is not the limit: a map, its fog and the TV window run in 1.5 GB with the whole test
harness. Options: a message on the splash saying the computer cannot draw the map and what to try, or Chromium's
software drawing switched on so the app starts, slowly. The rig reproduces it with
`--app-flag=--disable-gpu --app-flag=--disable-software-rasterizer`.
**Needs the DM's call on what the person sees, and its wording.**
**Bug · First use**

### 335. Judge the unit tests on a month of recorded reds
Due around 2027-01-06. `record-test-reds.js` logs every unit test that fails during work in the main checkout's
`.claude/private/test-reds.jsonl`. Count the real catches per test file (`testEdited` false, the fix in app code), then
list the test files whose code changed in the month while they caught nothing, for the DM to strike before they go.
**Upkeep**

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
