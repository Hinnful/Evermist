---
name: project-backlog
description: "Open work only. 5 open items; IDs run to 324."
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

`package.json` is at **5.22.4**: an effect's size steps past the old limits, up to the largest that fits the map. **5.22.3**: a button shrinks a little while it is pressed, and the minimap card hides while the grid is fitted to the map. **5.22.2**: pop-ups, lists and menus stay on screen. **5.22.1**: a creature named in a note opens its Bestiary page, the Notes tree has no Monsters and NPCs section, and "Appears in" sits at the bottom of a creature's page. **5.22.0**: a monster's limited abilities and legendary actions have crystals on its stat block, and Restore all fills a page's crystals. **5.21.2**: the fight table comes to the front when clicked, free windows stay off the dock's rail, the search marks a two-map TV's maps Live, and a dragged sound or picture stays under the pointer. **5.21.1**: fixes from a full review of maps, sync and the TV. **5.21.0**: windows and menus open from where you clicked. **5.20.1**: editing a monster happens on its page as you read it, a challenge rating shows its XP on hover, and every row of the interface stands on one centre line. **5.20.0**: every window, menu and button follows one design. **5.19.0**: a caster's spells show as rows with slot crystals. **5.18.1**: closing the app no longer loses the last change. **5.18.0**: the Bestiary is a free window beside the fight table, and a fight row's stat block opens as its copy's page there. **5.17.1**: a revealed room no longer slips back into the fog after a restart on a slow computer, and a backup restored right after a map delete keeps that map. **5.17.0**: the fight table is smaller and easier to run. **5.16.0**: a room can be made of separate parts, and a two-map column has the edit row. **5.15.0**: rooms and effects get their own edit row. **5.14.8**: Bring to front and Send to back are gone from the room's popup. **5.14.7**: the AI assistant can copy and shrink maps. **5.14.6**: Google Drive sync no longer stops on some computers. **5.14.5**: the AI assistant can start a closed Evermist on Linux. **5.14.4**: Poison cloud joins the Cloud group, and every cloud, Darkness included, takes Fog cloud's rolling edge. **5.14.3**: Fog cloud joins the Cloud group with faint patches, and Darkness gains faint patches. **5.14.0**: Darkness, Ice, Web and Grease join the effects, the palette splits into Ground, Cloud and Marks, every effect relights the grid along its edge in its own colour, and a picked effect outlines in that colour. **5.13.2**: the fight table has a Sort button, an editable AC, an HP sample and hover row actions, the TV shows only enemies with an initiative and above 0 HP, and only the DM ends a fight. **5.13.1**: the turn order on the TV shows in Alegreya, which now ships with the app. **5.13.0**: Music, Sounds and Pictures share one list pattern for adding, renaming, sorting and grouping. **5.12.0**: Start fight shows the turn order on the TV. **5.11.0**: every pointer is Evermist's own white dart, and a crystal companion follows it on the DM screen and the TV, with a Settings switch. **5.10.0**: Time of day (None, Day, Dusk, Night) joins Weather, doors glow and notch only from a revealed room into hidden fog, and floor plan texts name no file format. **5.9.0**: a 1 inch button beside Sync scales the TV so a square is 1.1 inches, TV setup picks the TV's size, Lock is gone, and `.uvtt` and `.df2vtt` floor plans load. **5.8.0**: deleted maps and music tracks wait 30 days in the Trash on every computer, with or without Google Drive, and a delete into the Trash asks nothing. **5.7.0**: music syncs through Google Drive, Settings shows how full the Drive is, and the floor plan card shows the plan's file name. **5.6.0** rebuilt Map settings in plain words with dashed and dotted grid lines, and a door placed with the Door tool fades in on the TV. **5.5.2** made doors a quarter cell deep and glowing on the TV, and lets a map picture a sync replaced be restored. **5.5.1** fixed Export and Import of a large library. **5.5.0** added Google Drive sync. **The 5.0 epic, the prep pipeline, closed on 2026-10-31 with 5.0.0**: search,
the Notes window, links, the AI assistant filling notes, the new logo and the README. No item carries a release tag.
**The MCP epic closed on 2026-10-28 with 4.13.0.** The First User Experience
epic closed on 2026-10-25 with its done test still unrun. 2.12.0 to 2.15.3 are the vector editing epic, now closed: two selection
levels, curved walls, the bounding box, copy/paste/duplicate, a radius on a curved corner, and shapes drawn as
coloured areas.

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

### 319. Living edges for every effect
Filed 2026-11-28, from an audit of every effect's edge in the app. An effect's edge should almost never be a plain cut line.
The outline stays exact, since it marks the rules area and a cloud edge that changed the shape once confused the table; the
material lives on it instead: it moves along the line, crosses it by a little, flickers. Fire, the three clouds, Area,
Acid, Grease and Ice already do. Four end in a line or a frozen rim, to be redone in this order, three to a board:
1. **Radiant ground**: a crisp line and a still glow; light spills past the edge in rays, dust drifts out, the glow trembles.
2. **Tentacles**: a pink line round the pool; tentacle tips lap over the edge, ripples reach it.
3. **Web**: a thick dead frame; anchor threads run out to the next squares, the web sags and sways.
4. **Difficult terrain**: a still ragged black rim; the rim heaves with the mud, clods spill over it.
**Needs prototype looks for the DM to pick from, three effects per board.**
**Play · Player**

---

### 323. One effect picker for every damage type
Filed 2026-11-29. Agreed on boards, not built. The material picker becomes three tabs: On the ground, In the air, Marks.
Each of the first two lists the 13 damage types in one fixed order (fire, cold, lightning, thunder, acid, poison, necrotic,
radiant, force, psychic, then bludgeoning, piercing, slashing), then its other effects: on the ground Tentacles, Thorns,
Web, Grease and Difficult terrain; in the air Fog, Darkness and Smoke. Marks holds Area and Light. An effect not built yet
shows at 40% with a "Coming soon" tooltip and cannot be picked. An effect is named by its damage type as the 2024 Russian
references write it, so shipped ones are renamed (Ice to Cold, Radiant ground to Radiant, Poison cloud to Poison, Fog
cloud to Fog, the long Difficult terrain name shortened in Russian). Every icon is a line in its effect's colour, the
picked one too, in the picker, the field under it and an effect's popup; the picker has no check column, and the pick is
the blue tint with a blue name. Search finds across the tabs and lists each result under its group. The same picker opens
from a picked effect's popup. The 22 new icons are drawn in the design files. Turns 294's set, scoped by spells, into a
framework of every damage type on the ground and in the air, which a DM fills with any effect. Needs a spec.
**Prep · Polish · DM only**

---

### 324. A new way to build and draw effect shaders
Filed 2026-11-29. Every effect is its own shader program, and each new effect or edge makes start-up and the TV slower to
get ready. The cost keeps coming back one effect at a time: Thorns slowed the map until 5.24.2 compiled effects in the
background, and in 5.24.3 the two-map TV stayed dark for minutes on a machine without a real GPU until its halves did the
same. Each fix so far patches one effect or one window. The item is one architecture for how effect shaders are built,
compiled, shared between windows and drawn, so that adding an effect costs no start-up time and no per-effect tuning.
**Needs a technical plan before a build.**
**Upkeep · Play**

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
