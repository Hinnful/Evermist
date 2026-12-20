# Product

What Evermist is, who it is for, and what it will never do. Open this before proposing a
feature, before deciding whether an idea belongs in the app at all, and before writing
anything a user reads.

This file is written in the **declarative present**: what the product is and is not. How the
app works lives in [ARCHITECTURE.md](ARCHITECTURE.md), why the code is shaped the way it is in
[DECISIONS.md](DECISIONS.md), and the rules you must obey in [CLAUDE.md](../CLAUDE.md). A
past-tense sentence about something that was tried belongs in DECISIONS.md, not here.

**Status tags:** `SETTLED` (this is the shape, don't redesign it) · `REJECTED` (proposed, then
ruled out of scope) · `PARKED` (wanted, deferred) · `REOPENED` (closed once, now live again).

**Adding an entry:** one heading, a status, and at most a short paragraph. A hook enforces
that budget.

**Write about the product, never about the people.** This file is public. No "the user", no
"he/she said", no "I recommended", no quoted remarks from a chat log. What a reader needs is
what the product does and why that held.

---

## What this is

### Evermist is a one-stop place to run an in-person campaign · `SETTLED` (2026-09-29, positioning, widens the entry below)
Evermist is campaign management for Dungeon Masters: it takes work off the DM before and during a
session, and leaves the talking and the dice to the DM. Everything hangs off one tree - campaign,
places, scenes, rooms - with fights and notes at any level, so opening a place shows everything
that happens there. **The only thing it asks for is a map**, from a photographed sketch to a
90-room Dungeon Alchemist export; a floor plan, a module or a monster book is optional and fills
more in. **A feature is judged by whether it takes work off the DM, never by whether another tool
does the job better.** It is built for D&D 5e, 2014 and 2024, and holds Pathfinder 2e beside it (legacy and
Remastered are one system): any map shows on the TV, the module import reads D&D and Pathfinder 2e adventures, and
the bestiary and the fights hold either system. Pathfinder 2e stat blocks, hazards (traps, haunts, environmental hazards) included, are read from pasted text, Archives of Nethys and pf2.ru pages and PDF books.

### Evermist covers the DM's session, prep first and play next · `SETTLED` (2026-09-24, positioning)
The framing is **prep efficiently, run beautifully**. With a map, its floor plan and the
module's text, preparing a map is most of the way to automatic, and each of the three is useful
alone: hand-drawn rooms still fill from module text, and a floor plan still draws rooms with no
module. Prep is complete as of 3.0.0. Reading the module and exporting the map stay outside the
app, because neither is a map problem.
Play is the next target. At the table the app changes scenes, reveals rooms, plays music and
places effects, and everything else a DM tracks during play still lives in other windows.

### Prep time and play time are separate targets · `SETTLED` (2026-09-24, widens the prep-only call)
Mid-session is when the game gets run, not authored. Rooms only get drawn during play when prep
was skipped, and prep gets skipped when the tools make it slow, so on-the-fly drawing is a
symptom rather than the workflow to optimise. **Do not propose in-play authoring aids.**
What play wants is reference and control: the facts a DM looks up mid-fight, and the few
actions that change what the table sees. Those are in scope.

---

## The line it will not cross

### Never automate a D&D session · `SETTLED` (2026-10-30)
Players are unpredictable and DMs improvise, so no feature tracks the session or binds play to a
fixed map or room: no boss music tied to a room, no fight stuck to one map. An automatic session
log was rejected on this ground, and triggers that fire on a room, a door or a turn were refused on it again on 2026-12-14.

### A map presenter, running assistant and prep pipeline, never a worldbuilding tool · `SETTLED` (2026-10-30)
Evermist serves offline DMs. No timelines, calendars or family trees; the relationship graph was
already rejected (2026-10-04, DECISIONS.md).

### The VTT line · `SETTLED` (2026-09-24, narrowed to what reaches the TV; narrowed again 2026-11-10: the pointer's crystal companion also reaches the TV)
**Nothing but the map, its effects, a picture the DM shows, the pointer's crystal companion and a running fight's turn order reaches the Player screen.** Map,
fog, grid, effects, the DM's ping, a room's picture, the crystal companion and the turn order go to the TV. Rooms, notes, controls and
anything else the DM reads stay on the DM's side. The picture passed the test below on
2026-09-30: one TV beats a phone handed round six players.
No tokens and no dice, on either screen. Tokens were weighed again on 2026-12-14 and refused ("Tokens on the TV").

**The test that decides what the TABLE sees: could a physical object at the table do this job
better?** If yes, it doesn't ship. Minis and dice lose to their physical counterparts, and
finding, printing and painting a mini is part of the hobby rather than a chore to automate away.
Digital tokens exist only because online play has no alternative.
The test does not govern the DM's own screen. There the alternative is a browser tab or a
notes app, not a physical object, so a DM-side tool is judged against that.

**Combinatorial explosion is what qualifies an exception**, not merely being an effect. A wall
of fire is any length at any angle and one spell of hundreds, so a pencil on the map is a
stand-in rather than a better option.

### A combat helper on the DM's screen · `SETTLED` (2026-09-24)
Everything a DM tracks in a fight, on the DM's screen and never on the Player's. The fight
table is its first shape: a list of fights, in groups, prepared ahead and run from one table, a row per
creature with initiative, name, HP typed as a running sum, AC, conditions and attacks, and a stat
block per creature. The table teaches itself: the Init head lit when rows are out of order, a dim "-12 damage" / "+5 healing" sample in
the empty HP field of the first two enemy rows, AC editable in the row, and a side switch in the bar under the table. The bar also reads the fight's difficulty from the party (2024 rules, one party for every fight). A fight belongs to no scene, so the same one opens wherever it happens, and a place can list it. It holds monsters
and names the players only so the turn order can be read out; a player's character sheet is the
player's own. No dice roll anywhere, because the table has real ones. No turn marker and no
rounds until something counts turns. The bestiary holds every stat block and is the source the
fight copies from; nothing in a fight changes it unless saved back as a new entry. The one exception is a caster's spell crystals, spent and returned on an entry outside any fight, which write no stat. The Spell Book holds the spells the DM's creatures cast, D&D's and Pathfinder's, imported from spell sites (Evermist ships no spell text of its own), and a creature's spell opens its page there; it serves the DM's creatures, never a player's spell list. Stat blocks
import from any monster page, and every one a book or module prints reads in at once; one that
does not read clean is left out and named; one printed with no actions reads in as printed. A misprint imports as printed:
Evermist never corrects a book or a site. Notes for a scene with no rooms
are a separate piece of work, not part of the combat helper.

### One-inch squares on the TV, no ruler · `SETTLED` (2026-11-09, BACKLOG 284)
The TV can be scaled so a map square is 1.1 inches, for miniatures on the screen, from a TV size kept on this computer only.
A ruler on the TV is rejected: one-inch squares let players count or lay a tape, which wins the physical-object test, and an
overlay breaks the Player's zero-UI rule. A ruler on the DM's own screen is dropped for now.

### Turn order on the TV · `REOPENED` (2026-11-09, narrows "The VTT line" and "A combat helper on the DM's screen", BACKLOG 290)
Start fight on the fight table puts the open fight's initiative order on the TV as one chain of names
separated by small diamonds, repeated at the three TV edges the DM does not sit at, each copy facing its edge,
on mist drawn in the map's fog theme (6.1.0, replacing two sheets). Only the DM ends a fight: End fight takes it off, and nothing ends it by itself, as initiative
without monsters is real (an avalanche, closing walls). Nothing about it is saved, so every start begins with no fight. The order is static: no current-turn marker and no Next turn button, so the DM has
nothing more to keep up during a fight (weighed again on 2026-12-14 and kept: a marker costs a click every turn for no gain the table feels). Players are named. A monster reads "Monster", in red in every
fog theme, and monsters that act back to back share one slot with a count ("Monster ×3"). The mist
takes the map's fog theme. A monster added to or deleted from the fight shows on the TV at
once. Allies always show; an enemy shows once it has an initiative typed and while above 0 HP, so unmet
and dead monsters stay off the TV (2026-11-14, reverses the 2026-11-11 call that every row shows). The names are 2.7% of the TV's height, never tied to map zoom. It is the one exception
to both entries above. Reason: the strongest demand found that crosses the line (seven request boards, a
+25 Roll20 request for a TV turn tracker, four DM forum sources, 8+ rival products ship it), and the
physical rival, tent cards, loses because the fight table fills the sheets with no extra work. Tokens and
dice stay refused.

### Map effects are areas, not creatures · `SETTLED` (scope call)
Difficult terrain, persistent damage zones, light radius, Wall of Fire. No identity, no turn
order, no mini that moves each round, so this does **not** cross the VTT line. It reuses the
existing polygon tools, the Select tool and the card, and needs one genuinely new piece of
plumbing: a channel to the Player that does not exist today.

**Call them effects, never tokens** - in code, docs and UI. The word drags the conversation
back to creature markers every time anyone returns to it, and the creature question is settled.
They also get their own array, never mixed into `polygons`.

### No automatic cave subdivision, ever · `SETTLED` (scope call)
Where one cave ends and the next begins is judged by eye, and the same map divided twice by the
same person comes out differently. There is no ground truth for code to approximate, so any
shipped answer would replace a judgement call with an arbitrary one, and editing a machine's
arbitrary shape is slower than drawing your own.

The route to per-chamber rooms is the **split/scissors tool** rather than detection. The cavern
outline is edge-accurate, so two cuts across the narrow necks give geometry that is already
right. That promotes split over merge in the polygon-editing work.

---

### Dice moments on the TV · `REJECTED` (2026-11-09)
A DM-triggered celebration on the TV after a real nat 20 or nat 1 was evaluated and refused. Every
crit effect found in rival products fires on a digital roll, none celebrates a physical roll on a
shared screen, and no demand was found. In an EN World poll 79% called physical dice fundamental in
person, and the table's own reaction around the dice already does the job.

### Tokens on the TV · `REJECTED` (2026-12-14)
Studied across eleven rival tools and drawn as monster chips on real TV frames, then refused. Chips for monsters
alone fail: the DM's screen cannot see where the players' minis stand, so placing an enemy beside one means
standing up to look at the TV, then dragging every enemy after every move, no faster than an eraser on the glass.
Full tokens fail too: someone moves the players' tokens, the DM on every player turn or the players by touch or
phone, and either way the minis leave the table, the reason to play at a TV. Fog that follows a creature's line of
sight falls with them, as it needs to know where a creature stands. Telling identical monsters apart stays
physical: the fight table already numbers copies ("Giant Spider 2"), and a number on a mini's base carries it to
the table. See also the mark tied to a mini (BACKLOG 333, `docs/decisions/combat.md`).

### Blanking the Player screen · `REJECTED` (2026-09-07)
Proposed as one toggle covering the Player view in black. The app already answers it twice: the
fog's scene transition closes the whole view, and Manual mode holds the Player on whatever it was
last given. A third way to hide the screen is a third thing to remember mid-session.

---

### The Player screen shows no text of the app's own · `SETTLED` (2026-09-11)
The Player screen carries the map and the fog over it. No wordmark, no status line, no instruction,
at any moment - the seconds before the first map has decoded included, where the empty state is
drifting fog alone. A name on the TV reads as a title screen to the people at the table, and a
status line reads as a fault.

The DM window keeps that card's text. It names the app and points at the scene menu, which is
chrome for the person driving.

## What the features are for

### Auto-polygons: prefer missing a room over producing a bad one · `SETTLED` (design)
A skipped room costs exactly what today costs. A slightly-wrong one costs **more** than today,
because fixing someone else's shape is slower than drawing your own. Tune toward refusing
rather than guessing.

Two consequences that still govern. **Do not look for walls by appearance** - Dungeon Alchemist
walls can be dark, light, grass, snowy or cave stone, so any "walls are dark lines" approach is
dead on arrival. And the button is **inverted**: pressing it creates nothing, it lights up
candidate outlines that become real on click, so bad input is free.

### Module import aims at published books, not at every PDF · `SETTLED` (2026-09-16, scope call)
The target is near-total coverage of the major publishers' modules and the fan translations of
them, plus whatever third-party books fall out for free. Universal coverage is not the goal: ten
Creative Commons modules picked at random keyed their rooms six different ways, and one was a
scan with no text layer at all. Tuning for that tail costs more than it returns and risks the
books people actually run. A book the parser cannot read says so and writes nothing, which is
the honest outcome and needs no apology.

### Map effects indicate an area, they are not rendered art · `SETTLED` (design)
An effect marks WHERE an area effect sits so combat stays legible; it is a tool, not a beautiful
VFX. It is drawn as a flaming border - the shape's outline burning inward with dissolving tongues,
over a faint fill, with sparks and smoke, and the map grid relit along the zone's edge (one cell deep, in the effect's colour) so covered squares
stay countable. Clipped to the true shape so a circle stays a circle. Typed by material (fire, acid,
...), never per-spell: the combinatorics rule out a spell library. The base set is a framework: every damage type once, as a zone on the ground, which a DM fills with any effect; a cloud exists only where the damage has a substance (fire, cold, lightning, acid, poison, necrotic), plus Fog, Darkness and Smoke, and never for psychic, radiant, force, thunder, bludgeoning, piercing or slashing; plus a few special effects (BACKLOG 294, 352), and size is drawn or picked from presets. No metrics on the shape - no rounds, damage or duration, just the
area. Whole-room fill is out of scope: rare in play, and easier to paint into the map in Dungeon
Alchemist. Two looks were tried and dropped before this one - a filled seamless "material" per type,
and a lit interior grid - see DECISIONS.

### Doorways between rooms are derived, everything else is marked by hand · `SETTLED` (2026-09-01, reverses "never derived")
Players reading a revealed room across the table see its outline before they see anything inside
it, and a rectangle with no break in it says the room is sealed. A door is a notch of cleared fog
one cell wide and a quarter cell deep, lit on the TV in the theme's colour, which changes that outline.

Draw Rooms now marks every portal sitting on a wall two derived rooms share. A portal near only
one room is a window or an outside entrance and produces nothing. That filter is what answers the
old refusal: a secret passage into rock or open ground is never derived, and a doorway between two
rooms the plan already draws is not a secret the map was keeping. Reviewing a map before revealing
a room is part of prep either way. The Door tool still marks everything else, still works on a map
with no plan, and still removes a wrong guess in one click.

### Scene folders are list navigation, not map layers · `SETTLED`
Parked once as "batching three or four maps together", which measured the wrong thing. The
value is navigating a scene list that has outgrown its container: sixteen scenes in a thin
vertical strip with names truncated, so picking one is guesswork. A multi-storey building is
simply the case that produces sixteen scenes. The work is drag-and-drop into folders with no
change to what a scene is. A place in the campaign tree is a folder, and a map that opens one
opens the same folder.

### Two maps at once is in scope, and it is about the minis · `SETTLED` (2026-09-10)
Evermist shows one map at a time everywhere else, and that stays true of the Player screen's
own behaviour. What is in scope is two maps SIDE BY SIDE, because a fight in a multi-storey
building moves between floors and switching the scene leaves every physical mini standing on
the wrong room. The value is that a mini never moves because a map changed, so both maps stay
live, and one Player window carries both floors with a chasm painted between them.
Two is the number, not "many": it is the case at the table, and each extra column costs a whole
copy of the app's memory. There is no compositing of the two maps into one image, no shared
camera and no layers - a floor is a scene, exactly as it already was.
**A map never reaches the TV unchosen.** The second column opens empty and shows fog until a map
is picked for it, because filling it with whichever map came next put a floor on the players'
screen nobody asked for. The band between the two floors carries fixed numbers with no control
over it, the same call the fire effect's look already took.

### Compression is opt-in, and the original is never the app's to lose · `SETTLED` (scope call)
Shrinking an oversized animated map at import is off until switched on, and it stays off for
anyone who never looks. The reason is not caution about the code: the app cannot know what
machine a map will be played on, and Evermist is public, so a default that re-encodes someone's
map is a guess about their hardware made at their expense. The people who need it are on weak
laptops and will find one switch; the people who do not need it should never be touched.
It is also a one-way door by design. Evermist replaces what it stores and keeps no original,
because the master archive is the Dungeon Alchemist project the map was exported from, and
duplicating a 100MB clip to hedge would double the cost the feature exists to cut. Anything that
reads as "Evermist lost my map quality" has to be traceable to a switch someone threw.
**Amended 2026-11-19 (5.14.7):** the AI assistant's `shrink_map` shrinks a map already in the library, only on the
DM's yes and just as permanently, so it is still a switch someone threw.

### Music is a mid-session control, and it passes the physical-object test · `SETTLED` (scope call)
The scope line above argues against mid-session *authoring*. Picking a track is not authoring. The deciding test settles it: no physical object at the table plays
music, so the app wins that one outright. This is the same reasoning that licensed map effects,
which are placed during play. Do not read the prep-time line as a ban on in-play controls.

### Backup exists to sync the DM's machines · `SETTLED` (2026-11-05, scope call)
Export and Import move data between the DM's own machines. They are not a way to survive an update or to recover from an
accidental delete, and no feature may lean on them as that safety net.

### Evermist syncs a DM's campaign through their own Google Drive · `SETTLED` (2026-11-07)
Sync moves a DM's campaign between their own computers through their own Google Drive. Evermist never runs a server and the
developer never receives anyone's data; `PRIVACY.md` at the repo root states it. Music syncs with everything else, with no separate switch. Export and
Import remain.

### Music never enters the backup zip · `SETTLED` (scope call)
A hundred hour-long tracks is about 5.5GB, and a backup is meant to be portable. The music
folder sits outside the scene store, so a restore on a fresh machine brings scenes and no music.
Adding it later would be one more folder to walk rather than a migration.

### Music groups are made in the app, and tracks always loop · `REOPENED` (2026-10-02; "New group" button replaced 2026-11-12 by a drop of one track on another, empty groups no longer exist)
Groups came back on the DM's call, the scene library's way: New group in the Music pane, a track
dragged onto a heading, rename by the name, delete hands the tracks back. A group is a name a
track carries, and the music folder stays flat. Nobody arranges an app's data folder by hand, so a
subfolder is not a group (`docs/decisions/libraries.md`). Looping has no switch: an
ambient track that stops mid-scene is never what anyone wanted, and the player no longer says
"loops" about a thing the DM cannot change.

### No next or previous track · `SETTLED` (scope call)
A hundred ambient loops have no order a Next button could follow. The list is the control.

### Sounds belong to the app, never to a scene · `SETTLED` (scope call)
No sound is tied to a scene, a room or a reveal, and the soundboard's volume is one app-wide
value kept outside the backup, the way music's is. The table cannot be predicted - a door creaks
or sings on a die roll - and any per-scene setup is prep time the app exists to cut.

### The grid has no offset field · `SETTLED` (2026-09-09, scope call)
Two number boxes for X and Y phase were the only way to move the grid onto a map's own lines.
They are gone. A typed number cannot be aimed at a line, so the DM was reading a value off
nothing and nudging until it looked right; the calibration gesture is aimed at the line itself.
Grid Reset still returns the phase to zero, so nothing is a one-way door. Cell size keeps a
control of its own, because a size is a quantity someone can hold an opinion about and a phase is
not; since the dock (2026-10-02) it is a field scrubbed by its icon rather than a slider.

### Distinctive fog identities · `SETTLED` (2026-11-04)
Built as fixed fog themes, a five-icon pill in Map settings: Default, Blood, Toxic, Ice and Fire. The custom fog colour, tint, movement presets and dials and the movement switch are gone: a
tuned fog could only come out worse. The DM's own saved themes stay rejected.

### The world map's mist has no off switch · `REJECTED` (2026-10-09)
The mist is the world map's look, and a map without it is a different design rather than a setting. Proposed twice, as a
switch in Settings and as "later, if wanted", and refused both times.

### A place is never copied · `REJECTED` (2026-10-09)
A place is defined by the scenes inside it, so a copy would either duplicate those scenes or be an empty outline with
the same shape. Neither is something a campaign needs: no town is prepared twice. Rooms keep Alt+drag and Ctrl+D.

### A card across a place's edge is a stray · `SETTLED` (2026-10-11)
A scene belongs to a place only when its whole card sits inside the outline. A card dropped across the edge is a
stray by design, so the drop carries no hint, glow or nudge to pull it inside.

### The party marker is a flat blue compass star, and it tracks nothing · `SETTLED` (2026-10-25)
The marker is a four-point compass star with a ring and a slow bob, in the app's blue, which already marks what is
active; gold was rejected for that reason, and the first gold ring borrowed from the Ping bezel is superseded. Shaded 3D
looks (dice, shield, crystal) were rejected as off the app's flat style, and a plain crystal as too close to a
well-known game's marker. That rejection is about the party marker only; the pointer's faceted,
morphing crystal companion (2026-11-10) is a separate call and stays a crystal. Tracking visited maps was rejected: a chore with no practical benefit. The mist lifting
around the marker stays. A toolbar button to place it was refused until the Campaign toolbar had its redesign; the
"Marker" button now exists (2026-10-30, see "The Campaign bar names Group, Road and Marker" in docs/decisions/campaigns.md).

### Pictures belong to the gallery, never to a room, scene or place · `SETTLED` (2026-10-09)
A picture shown on the TV is linked to nothing on the map, so one picture serves every scene it is needed in, such as
a creature that follows the party from map to map. Once the gallery exists, room pictures move into it and the
room's picture strip goes. No place, scene or room gains a picture of its own.

### The gallery finds a picture by name alone · `SETTLED` (2026-10-16; newest-first and "sorting refused" reversed 2026-11-12)
A dock pane beside Music and Sounds: a grid with names under it, newest first, and one find field over the names.
Tags, filters and sorting were drawn and refused, because a DM's library is expected to stay well under a hundred
pictures. Tags come back on the table if libraries grow past that. Pictures now have groups and a hand-made order, with no sort buttons.

### Effects share one toon look · `SETTLED` (2026-10-11)
Every material is drawn in the same style: flat colour bands, crisp edges and clear motion, legible
from across a table on a TV and at home on painted maps. A new material joins that style rather than
bringing its own.

### Drawing and editing copy Figma · `SETTLED` (2026-09-17)
When a drawing or editing choice is open, Figma's model is the answer: anchors, bezier handles,
the bounding box, edit mode, and Figma's keys (Ctrl to bend, Shift to constrain, Ctrl+C / V / D).
A simpler stand-in for a Figma gesture is not offered. Where the app departs from Figma, the
departure is recorded in DECISIONS.md with its reason.

### Success is silent, failure is loud · `SETTLED` (2026-08-14)
A batch that works ends with nothing on screen: no "done" toast, no per-item confirmation. A
batch with failures ends with one report naming what did not make it. A question a long batch
needs waits for the end of the batch, so nothing stops midway.

### An import skips what it cannot read cleanly · `SETTLED` (2026-09-25)
A book, module or monster page that reads an entry badly skips it and names it in the end
report; it never imports a half-read entry that looks whole. The link import and the editors
cover a skipped entry by hand. The source's own typos import as printed, since correcting a book
is not the app's job.

---

## Versions and releases

### Usage analytics and telemetry · `REJECTED` (2026-11-12)
Considered and dropped: no general local log exists to build on, the install base is about a dozen copies, and PRIVACY.md
promises nothing is collected. Feedback comes from the people who use the app.

### A major version marks a state worth celebrating · `SETTLED`
2.0.0 was originally tied to finishing the core of prep automation, and was deliberately
redefined. A major version should mark a state that can actually be shipped and celebrated, and
auto-polygons is an explicit hypothesis test that may fail, which is a bad thing to hang a major
bump on. 2.0.0 became the UI polish batch plus accumulated fixes, carrying the consolidated
README rewrite.

### 3.0.0 is prep complete, 4.0.0 is play · `SETTLED` (2026-09-24)
3.0.0 marks the prep half of a session as done: floor plan, module text and room editing
together take a map from export to ready. It ships as a README rewrite, the same shape 2.0.0
took. 4.0.0 marks a group of features that improve play at the table.

### 4.0.0 is efficient play, 5.0.0 is campaigns · `SETTLED` (2026-10-03)
4.0.0 gathers what makes the DM's time at the table easier: the fight table and bestiary, the
ping, My seat, the soundboard and effect presets already shipped toward it. It landed when the
items marked 4.0 in docs/BACKLOG.md were built (those items are closed), as a README rewrite, the shape 3.0.0 took. A phone
remote is play too but stays out of the gate, because its size is unknown. 5.0.0 widens Evermist
from running sessions to running a campaign: the world map, notes beyond rooms, and an MCP server.
Polish and prep items ship as 3.x patches and never hold a major version up.

### 4.0.0 also carries the world map · `SETTLED` (2026-10-09)
Supersedes the 5.0.0 half of the entry above. The world map replaced the Scene library, so it
cannot wait for 5.0.0: without it there is no way to pick a scene. 4.0.0 ships play at the
table plus the world map, its places and roads, and the left notes panel with campaign, place
and scene notes. 5.0.0 keeps what is left of campaigns: the party flag, the gallery and the MCP
server.

### 5.0.0 is the prep pipeline · `SETTLED` (2026-10-30)
Supersedes "4.0.0 is efficient play, 5.0.0 is campaigns" and "4.0.0 also carries the world map"
where they set a 5.0.0 scope. 5.0.0 is the prep pipeline epic (BACKLOG 238-244, all closed): the AI assistant
preps from a module PDF and maps, notes get a tree, mentions, factions and lore, and one search
finds anything. The README and GIFs mark the release, the shape 3.0.0 and 4.0.0 took.

### The First User Experience epic is closed · `SETTLED` (2026-10-25)
The DM closed it with its done test unrun: no new DM was available to run a new DM's path. Four new DMs have since run it. The MCP epic is the focus
now. A first-use gap a new DM reports comes back as its own item.

### No release has a planned scope · `SETTLED` (2026-10-13)
Supersedes the release halves of the three entries above. Backlog items carry no release tag, and no
major version waits on a list of items. The DM bumps the major when they decide a state is worth
marking. The 5.0.0 campaign scope is dropped with it; the party flag stays an open item, the gallery
joined the First User Experience epic, and more MCP tools come when the DM asks for one.

### Claude writes prep into Evermist from 4.x · `SETTLED` (2026-10-09)
Supersedes the MCP half of the entry above. The DM brainstorms in the Claude desktop app and says
"write that down in Evermist". The first cut lists the campaign, reads and adds notes at the
campaign, place and scene levels, creates places and creates fights from the bestiary. Claude only
adds, never replaces. It works whenever the PC is on: a closed Evermist starts unseen for the call.
The DM installs it once from Settings' Connect (Integrations). Undo covers new places alone. Without
Claude the app is unchanged, which keeps the "LLM in the loop" test in DECISIONS.md.

### Claude preps, and never plays · `SETTLED` (2026-10-19)
Supersedes "Claude writes prep into Evermist from 4.x". A new DM asked Claude for scenes and got places,
because Claude could not make a scene and nothing said what a place or a scene is. Claude
does every prep task the DM can and no play task. Prep is scenes, places, roads, the backdrop, notes, fights,
the bestiary and the gallery. Play is anything on the TV, music and sounds, the fight table in use, two
maps, Seat and Fit to TV, backup, restore and settings. Claude may change and delete anything in prep, so
"Claude only adds" no longer holds. Each delete asks the DM first, and every Claude call is one undo step.
Nothing Claude does reaches the TV. Claude may name a room from a module or notes. Effects and lights
wait until Claude can see the map. Without Claude the app is unchanged.

### Claude does everything a DM can do except play · `SETTLED` (2026-10-25, scope; built in 4.13.0)
Supersedes the play list in "Claude preps, and never plays": music and sounds' library, settings and backup are now
case by case. Play is what changes the TV now or acts at the table: opening or sending a map, two maps, showing a
picture, playing music or sounds, TV setup, sync, ping, the open fight's HP, conditions and initiative. A doubtful
case is settled from that logic. Building a fight is prep (placing monsters is prep, taking away is play). Deletes
wait for a yes in the chat. Maps and music tracks go to the Trash (**amended 2026-11-09**: an animated map too);
other deletes have no trash (**amended 2026-11-12**: pictures too; **amended 2026-12-10**: every map, track, sound, picture, fight, monster, entry, group and road; only rooms, effects, lights and doors stay on Ctrl+Z). Claude gets sound tools (list, add, rename, move, delete to the Trash, groups) and Notes order tools, never a play tool. A saved history of Claude's changes was rejected as overengineering for the MCP server.

### Claude's ground rules · `SETTLED` (2026-10-25)
A delete call deletes nothing until it carries `confirmed: true`; without it the call answers with what would go, so
the yes is enforced by the app and not only asked for in a tool description. The line under Claude's Connect in Settings and the
`claude` guide topic both say that the assistant can delete, asks first, and that undo lasts until Evermist closes. On the
fight open at the table Claude may only add monsters or raise a count. Three calls the epic left open: map-look
settings (shrink on import) are prep; the DM's machine settings, backup, restore and export
stay out; a map open on the DM's screen but not on the TV is prep, and Claude may change it.

### Claude's edges on the map, fog, effects and music · `SETTLED` (2026-10-28)
Claude places an effect only when the DM asks for a specific one. It sets the fog look by fog theme name
and nothing else; there is no colour, tint or drift to set. It may fog any rectangle or circle, not only rooms. It may download from YouTube, at most 20 tracks
per call, and never plays music. The app never assigns module entries to rooms for Claude; it links them one
by one. After an update the DM presses Connect to Claude again, because the installed extension holds its
own copy of the tool list.

### Size releases conservatively · `SETTLED`
2.0.0 skipped 1.8 and 1.9 and landed on a docs-only commit, because a release tag has to match
`package.json` and that release published five versions together. A major version marking a
positioning shift outranks "bump only when the shipped app changes" for one commit. **This is
not a precedent for reaching for big numbers.** A release that rebuilt the whole Player scene
transition was still a patch.

### Every shipping commit is released, and the one human gate is a yes · `SETTLED` (2026-09-08)
A version bump used to mean "installable" and a tag meant "released". They are the same decision
now: bump the version and it ships, once CI has driven the packaged app through the whole rig
suite. Docs and tooling commits bump nothing and release nothing.

The point is to take the author out of the loop everywhere a machine can stand in. What is left
for a person is the yes on a commit's notes, and noticing at the table that something is wrong -
which no test can do, and which is why the ability to pull a release back matters more here than
a slower cadence would.

**This reverses "publishing stays a hand gesture" and "a version bump is not an intent to
release"**, both settled a day earlier. See DECISIONS for what changed the trade.

### A bad release is pulled back, and the app is allowed to go backwards · `SETTLED` (2026-09-08)
**Amended 2026-12-08** by "The Mac installer rides the release, or waits for the next": the promise holds for every platform whose files are on the release.
Shipping every commit means a mistake reaches people in fifteen minutes rather than whenever
someone chose to publish. The answer is not a slower pipeline, it is a recovery that works: the
release and its tag get deleted, and every installed copy is offered the previous version through
the same Restart button it already uses.

That is a promise about the app, not just about the pipeline. **An installed copy must always be
able to reach the newest release, in either direction.** It is why `latest*.yml` is checked on
every platform before anything is uploaded, and why the check treats a missing update pointer as
a release failure rather than a warning.

### The Mac installer follows a release · `REVERTED` (2026-12-07, reversed 2026-12-08)
**Reversed** by "The Mac installer rides the release, or waits for the next".
A release goes public for Windows and Linux without waiting for any Mac job; the Mac installer and its
`latest-mac.yml` reach the same release page later, when GitHub gives a macOS machine. Until then a Mac copy finds no
update and shows nothing. A missing Mac pointer is not a release failure: `/rollback` blocks only on a missing
`latest.yml` or `latest-linux.yml`, and names a missing `latest-mac.yml`. Evermist has no Mac users, and a release
held for hours by a Mac job that never started cost more than a late Mac installer. Option A of the release-stall
review; signing the Mac build stays ruled out.

### The Mac build is never lost · `REVERTED` (2026-12-14, replaces "The Mac installer rides the release, or waits for the next" of 2026-12-08)
**Reversed 2026-12-18** by "CI checks only what kills every user" (`docs/decisions/testing-and-the-rig.md`): a Mac that fails after Windows and Linux went out gets no files for that version; the release page says so and the next ordinary release brings the changes to Mac.
The Mac installer and `latest-mac.yml` go on a release whenever the Mac installer built, whatever the Mac tests and the Mac update check did. When the installer got no machine or failed, a separate "Mac files" run builds it at the release's tag and adds the files to that release. A Mac build that was not fully checked beats a Mac left on an old version. A Mac leg never holds back the Windows and Linux release. Signing the Mac build stays ruled out.

### An update never installs itself · `SETTLED` (2026-09-07)
A new version downloads in the background, and it applies only when the Restart to update button
is pressed. No other action may trigger it, quitting the app included. `autoInstallOnAppQuit`
stays `false`.

The app is opened to run a game in front of people. A version that arrives because the app was
closed the night before is a version nobody chose and nobody checked, and the place it first
runs is the table. Downloading early is free, so the button stays instant.

---

## The README and user-facing text

### The README gets one consolidated rewrite, never a paragraph per feature · `SETTLED`
`README.md` is rewritten in a single pass when it is rewritten at all. A per-feature paragraph
accretes into a changelog nobody reads.

### The README is English only · `SETTLED` (2026-09-29)
The README stays English though the interface is English or Russian. A Russian README costs a
second pass at every rewrite, and returns only when it is asked for.

### The README turns away online DMs first, then walks a session in order · `SETTLED` (2026-09-24)
The first screen says who it is for (DMs playing in person with a TV) and who it is not for
(DMs running online), so the wrong reader leaves in seconds. It states the app is free in the
first paragraph. Features then follow a session in the order a DM meets them: draw the rooms,
write their notes, then run the table - reveal, split, music. **A feature never appears before
the thing it builds on**, so each parser is a subsection of what it fills: the `.dd2vtt` floor
plan under drawing rooms, the module under notes. Features every map tool has get one short
section each, and none gets a list of its own.
Every section heading is a verb and an object, saying what the reader does.

### The README says what the app does, never why · `SETTLED` (2026-09-24)
The README describes what ships today and who it fits. The reasoning behind the scope stays in
this file, because a reader can disagree with the reasoning and still want the app. It carries
no roadmap, since a promised feature goes stale on a date nobody set. The boundary block names
only what stays out for good: tokens and dice, and anything on the TV besides the map.

### The README's clips are animated WebP of real animated maps · `SETTLED` (2026-10-09)
Every clip is recorded off-screen by the rig on a DM's own animated map, and encoded as animated WebP at 30 frames a
second: a GIF of the drifting fog is three times the size at half the frame rate and a fraction of the colours. Because
every clip shows a moving map, no section explains that animated maps are supported. A clip that shows the TV puts the
TV first, with the laptop as a small window or left out, since two full screens side by side read as one busy picture.
Room and place names in a clip are real names, never the app's numbered defaults.

### The 6.0 README leads with preparing, then running, and never advertises the AI assistant · `SETTLED` (2026-12-04)
Intro with the reveal clip, then "Prepare the session" (the audience prepares), then "Run the session" with every visual clip in a row as early as possible: spell areas come before the fight, music and sounds get their own section, TV setup closes Run, and the two-maps clip stays as a bonus near the end. Eight animated clips in all; the Campaign, search, module-text and notes clips were dropped (search and Campaign keep a line of text). The AI assistant appears only in "Own your data", as a privacy matter (2026-12-03).

### README clips come from the rig recorder with no spoilers · `SETTLED` (2026-12-04)
Clips are recorded through `tools/rig/record.js`: the bundled example map for prep and fight, non-spoiler maps for effects, weather and fog themes, never an endgame map. Draw Rooms shows generic "Room 1..8" labels, a deliberate waiver of the real-names rule for that clip. Cursor moves follow the cursor rules (min-jerk glide, dwell before a click, a loop that ends where it starts, 1.5x cursor). Weather is sped up at runtime in the recording only, never in the app. The encoder gained a loop crossfade, faded cuts and a "panel" layout (laptop full frame plus a TV corner from a marked moment).

### README conventions that look like mistakes · `SETTLED`
Two things a later edit would plausibly "fix" and should not:
- **"Room" is the only word for a drawn area**, never "shape" or "outline"; `Draw Rooms` is the
  button label, so docs and UI have to agree.
- **No image splits a paragraph**, and paragraphs carry no trailing full stop.

---

### Two game systems, picked once for the campaign · `SETTLED` (2026-12-15, BACKLOG 358)
Evermist supports D&D 5e and Pathfinder 2e. Each creature and each fight carries its system; data saved before is D&D 5e. The DM picks the system once in Settings > Campaign; a new fight and a new monster take it. The Bestiary lists only the picked system's creatures. Fights of the other system stay in the fight column, named by system at the row's right, and a creature of another system never joins a fight. Maps, fog, weather, time of day, music and pictures are never split by system. Effect names follow the pick (Lightning/Electricity, Thunder/Sonic, Radiant/Vitality, Necrotic/Void, Psychic/Mental); search finds either name. No effect is added for Pathfinder. A Pathfinder fight shows strikes with their three bonuses, Pathfinder's conditions with values 1-4, an elite or weak version of a creature and the threat for the party; values above 4, a turn tracker and an action counter are left out. A Pathfinder hazard sits in the Bestiary beside the creatures, joins a fight and counts toward the threat; its hardness is shown and never subtracted, and a new hazard is made from the New monster button's menu (Creature or Hazard) as a blank in edit mode, or by duplicating one.
