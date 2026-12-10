# Decisions - campaigns

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about the Campaign board, groups, the world map and notes, and why it held.

Status tags and the paragraph budget: see the main ledger's header.

---

## The Campaign board

### A relationship graph of the party, NPCs and places · `REJECTED` (2026-10-04)
Proposed beside the world map (BACKLOG 140), after the R-maps of Japanese RPGs and the Pathways
map of the Smallville RPG. Rejected on product grounds: the view shows the DM relationships they
already know, so it does not help them run the game, even when it fills itself. A pre-written
module already carries its relationships, so only homebrew writers would fill one by hand, and
a search answers the forgotten-NPC case without lines. The pointcrawl stays, because there the
shape of the graph is the answer: lines decide where the party can go and how long it takes.

### Picking a map or a room follows Manual/Auto, and the map on the TV shows Live · `SETTLED` (2026-10-30)
Switching the map is a change the players see, so it follows the rule on every view: Manual opens it and the TV waits
for Send; Auto asks first. A room pick sends its map the same way. The map already on the TV wears the minimap pill's
pulsing blue dot and "Live" (chosen over an "On TV" chip and a dot alone) and opens without the question. Auto asks only
when the map is neither the open map nor already on the TV.

### One sample adventure, built only on a click · `SHIPPED` (5.24.0, 2026-11-29, BACKLOG 288)
The Example Map ships in `sample/`: an animated map with its floor plan, nine noted rooms, a lore entry, a fight, two SRD 5.2.1 creatures, Web and Poison cloud effects, three pictures and three music loops credited to their authors. The empty Campaign card offers "Open the example" as its primary button beside "Add maps". It is built in the interface language only on that click; Guard Hall starts revealed, Map settings closes, and the music goes in a group of its own and never writes over a track of the same file name. **Rejected:** loading it on first start, which would sync into a second computer's library or merge into a restored backup. The About pane credits SRD 5.2.1 (Wizards of the Coast LLC, CC-BY 4.0). The rig's blocker set gains `example-map`, so the packaged app proves it on Windows and Mac.

### The world map v1 · `SETTLED` (2026-10-08)
A map of the campaign beside the Scene library, which stays as it is. A place IS a scene group, so
making, renaming or emptying one is the same act in both views, and a scene stores only its own
position (`worldPos`). Positions are written once on the first open. A scene opens on a double-click; a
single click picks it and the notes panel shows its place. Add a scene imports off screen and never
opens: the TV and the open scene stay as they are. With two maps on, a double-click fills the selected
column and every change reaches the column that holds the scene, because a column saves its whole
record. With no scene open, Esc does nothing. Place notes follow their group on a rename. A right-click
menu carries delete, rename and take-out; the open scene cannot be deleted there, since that would switch
the TV. Roads, the fight flag and a background image are later. The place outline derived from its
scenes, the corner-scaling resize and the pushing apart of outlines were built here, then replaced.
**Later entries replace parts of this one:** the library is gone ("The Scene library is removed"), places are drawn polygons ("Places are polygons"), and roads and the background are built ("Roads are open lines", "The world map wears the scene's toolbar").

### Places are polygons, and the geometry decides who belongs · `SETTLED` (2026-10-08)
Replaces the place whose outline was derived from the scenes inside it, and with it the corner-scaling
resize and the pushing apart of outlines (both built, then removed). A place is a named polygon, drawn
with a rectangle, circle or polygon tool beside the existing way of dropping one scene on another, which
now makes the rectangle that fits both. A scene belongs to the smallest polygon holding all of its card;
one pixel out takes it out, so every move and edit re-files the scenes, and the library's group follows.
A group with no polygon gets the rectangle that fits its scenes, and a scene filed in the library is
moved inside its polygon. Polygons live under `evermist.placeShapes` and ride a backup in `campaign.json`.
Overlapping polygons are the DM's call: the smaller one wins a scene.

### A place is edited by the room's own code, and keeps its polygon zoomed out · `SETTLED` (2026-10-08)
Replaces the world map's own corner handles. A place is stored as a room-shaped record (vertices, corner
radii, curve handles), and while the map is up the room's selection code runs on it: rounding circles,
Ctrl+drag bends, curve handles, corner points, the scaling box, Escape's levels and Ctrl+Z are the
room's, not a copy. The room code reads its camera from globals, so each call borrows the world's for one
synchronous step; three of its release paths and `pushUndo` stand down for places. A copy on SVG was the
alternative and was refused, because two editors drift. A scene belongs to the outline as drawn, rounded
corners and curved walls included. Zoomed out, the polygon stays. (The scenes' shrinking to a count was replaced by the Mist look, below.)

### The world map wears the scene's toolbar, its names the room's plate, its background lives in Settings · `SETTLED` (2026-10-08)
Replaces the world map's own four tool buttons. The bar is the scene's: Select, Shape (rectangle, circle,
polygon), Merge / Cut out / Split, Straighten, then Add a scene and Find. The Rooms/Effects switch and Snap
are gone, and so are Brush and Door, which act on fog and walls a place does not have. The tool in hand is
the toolbar's own `shape` and `shapeOp`; the layer reads them, so a tool, a key and an armed repair mean
the same thing here as on the map. The scene's tool, mode and repair are put away on opening and given
back on closing. Merge, Cut out and Split run the room kernel on places: the first place keeps its name,
and a merged-away place hands its notes to it. A result with a hole in it is refused, since a place keeps
no holes. Picking a drawing tool no longer zooms the map in. A place's name uses the room label's plate,
size rule and top-left placement, and stays visible when the place is picked, because it is how a place is
renamed. The background image is one picture chosen in Settings, behind the places, with a size, an
opacity and a Move switch (Size, Opacity and Move left Settings 2026-11-08); its file sits in a database of its own and a backup does not carry it yet.
Roads wait for a spec.
**Later entries replace parts of this one:** a backup of everything carries the background ("With two maps on, the world map fills columns"), roads are built ("Roads are open lines"), the bar's order is "The world map's toolbar reads in three clusters", and a place's name is the room's label ("Zoomed out, the world map shows no scenes").

### The world map shows one level of name at a time · `SETTLED` (2026-10-08)
Refines the entry above. Zoomed out, the places wear their names and no scene in a place has one. Zoomed in,
the scenes wear their names and the places have none. A scene with no place is the exception: its name
shows at every zoom, over a bare marker. The count chip and the place marker are gone. Rename is off while
the name it would edit is hidden.

### The world map wears the Mist look · `SETTLED` (2026-10-08)
Replaces three things. Scenes no longer shrink and hide when zoomed out: they stay as prints, with no names.
Places are no longer black outlines over a dark wash: the outline is white, 2px, and the wash is gone. Cards
are no longer 200x140: they are 110x77 framed prints with the name plate inside at the top left, so a module
with 200 scenes fits. The DM picked the look from a prototype and set its values: mist cleared 90%, colour
inside 70%, outline at full strength, edge softness 20. The mist drifts over the whole map with no setting,
and over the dark ground when there is no backdrop, where the places are clearings. The backdrop is greyed
outside the places, and 70% of its colour returns inside them. The zoom split moved from 0.5 to 0.75, where
a name plate fits in a print. A scene with no place is a black diamond with a white rim when zoomed out.
A card that used to sit inside an outline may now need re-filing on the next edit, because the card is smaller.
The mist is one svg built once, so the drift never restarts. If it stutters on a large layout, the fallback
is to render the masked mist to a canvas once per place edit and move only the texture.

### Zoomed out, the world map shows no scenes; a place's plate is a room's label · `SETTLED` (2026-10-08)
Replaces the grid of prints. Three attempts at a grid (reading order, block, block of one size) each failed in
use: prints crossed walls, a plate was overlapped at some zoom, and a place showed none of its scenes. The plate's
spot moves with the zoom and the grid needs a layout for every zoom, so the cost of keeping them apart was a
kernel the DM could not trust. Now zoomed out only the places show, with the mist and the white outlines; scenes
appear at the zoom split, standing where the DM put them. A scene with no place is still a diamond. A place's plate
takes the room label's own type size (by zoom, clamped), weight, padding, radius, fill and gap from `roomPanel.js`,
and differs from a room's only in that a double click renames it. It sits at the top left of the place a fixed gap
from its walls. The interface zoom no longer scales the plate, because a room label is not scaled by it either.
**The interface-zoom call is replaced by** "Every name wears one plate, and every label follows the interface zoom".

### Zoomed out, a place shows a count and a hand of cards · `SETTLED` (2026-10-25)
Refines the entry above, which left a place showing nothing of its maps. A count pill sits after the place's name (a count beside the
name was a must). Prototypes compared side by side and rejected: a count chip alone (kept only as the count), thumbnails inside the
name plate (a name is a control itself, thumbnails make it worse), a single-card deck (shows too little), a constellation of tiny
prints at their spots (clutter at 10+ maps), a mosaic plate (good UI but it is the name), prints tucked into the outline's top edge
(only its "+N" tile pattern kept), and a 2x2 mosaic that opens on hover. A hand of cards won after both were tried on a real campaign,
because it suits irregular, oval places: the first three maps overlap, slightly rotated, with a "+N" card for the rest.

### Every name wears one plate, and every label follows the interface zoom · `SETTLED` (2026-10-25)
Replaces the 2026-10-08 call that the interface zoom does not scale the plate; labels now match the app's own type, so the floor is
12px (map names) or 11px (names inside a picture) times the interface zoom. Three skins were mocked: A glass, B chip with a kind icon,
C coloured edge stripe. A won, without the glass: a see-through dark fill, no blur (the app has none anywhere, and a canvas room label
cannot blur the map beneath), a hairline, a soft shadow, the app's font. Icons and extra elements were refused as clutter that helps
nothing. Room labels, place plates, stray-map labels, road names, print names and picture names all wear it.

### Roads are open lines the room editor edits, kept by a stored id · `SETTLED` (2026-10-09)
A road joins a scene with no place, a place, or nothing. Two scenes inside one place get no road: rejected on product
grounds, they are not needed. A road end keeps the spot it was drawn at, relative to the place's centre, and moves with the
place; a reshape that leaves the spot outside puts it on the nearest point of the outline. Deleting a scene or a
place leaves its roads with an open end, and a scene's delete opens it only when the undo toast ends, so the toast
can still bring it back. A road scene is ungrouped in the library and held by the road's own list, so no scene
record gains a field and `/rollback` loses nothing. A scene dropped where a road runs inside a place belongs to the
place. Roads are keyed by a stored id and their notes by the same id, so a rename moves nothing and names need not
be unique.
The editor is the room's own, run on a record flagged `open`: no inside, no closing wall, two points at least, no
box and no corner circles. A second editor was refused again ("two editors drift"). An end dragged by hand sticks to
what it lands on when the drag ends. The road is drawn in the layer as an svg line with a wide hit stroke, and the
overlay canvas draws only the picked road's corners and curve handles.

### The Road tool draws as Figma's pen does · `SETTLED` (2026-10-09)
The first build drew a road by bare clicks, shown only as a dashed rubber band, with the name field opening at once.
The DM found it poor and asked for Figma's behaviour. Figma's help pages confirm only a click adding a point, Esc
leaving the path open, and a small circle over a point that closes it; the rest below is from memory of the app and
was not checked against it. A press puts a point and shows it. A drag out of the point bends the line through it,
the two sides mirrored, and the next stretch follows the pointer. Shift locks 45 degrees. The scene or place an end
will stick to is ringed before the press. Enter, a double-click or Esc finishes, and the road stays picked with its
points open; the name is set by double-click on its plate or the menu. A press on the open end of a road picks it up
again, walking the road so that end is last. An end that sticks to a scene or a place is not offered for pick-up,
because a click there starts a second road from that thing, which is how a junction is made.

### A road's corners round with the room's own circle · `SETTLED` (2026-10-09)
A road corner rounds exactly as a place's does: a circle shows while the pointer is near the road (a line has no
inside, so near stands in for over), and edit mode shows the picked corner's. Dragging it sets that corner's radius,
Alt or edit mode keeps it to one corner, and a double-click on it opens the number field. The fillet is the room's
own (`computeFillet`), so a corner between curved segments rounds as on a wall. The two ends have no corner and no
circle. The radius is stored per point (`cornerRadii`), beside the road's `cornerRadius` for all of them, and a rounded
road is drawn as its sampled line instead of exact curves.

### Scenes are picked together with Shift; the pick is scenes only · `SETTLED` (2026-10-09)
Shift-click toggles a scene in or out of the pick, and Shift-drag on the ground draws a box that adds every scene it
touches (zoomed out, only the diamonds, which are all that is shown). A plain click picks one scene and drops the rest.
A picked scene is dragged with the whole pick, and the right-click menu on a pick exports or deletes all of it. A place
or a road is always picked alone. The last scene clicked is the one the notes panel follows. The pick is a list in
`state.js` that counts only while that scene is in it, so a stale list can never act on scenes the DM is not looking at.

### With two maps on, the world map fills columns; the app launches on the world map · `SETTLED` (2026-10-09)
Two maps opens the world map with a Left and a Right chip, the active one blue, each naming the scene its column holds.
A double-click on a scene fills the active column and the map closes on the columns; to change the other column,
reopen the map and pick its chip. A scene a column holds wears an L or an R. Esc, M and the button close the map and leave both columns as
they are. The app now launches on the world map with the last scene open underneath, flying out from it; two maps are
not kept across a launch, so a launch is always one map. The rig and the stress and memory probes ask for the scene's
own screen. A backup of everything always carries the background image (a tick to leave it out was built and removed), and a
restore adopts it only when the DM has none.
**The launch half is reversed by** "The app starts on the scene it was left on". The two-maps half stands.
**The backdrop half is reversed by** "Export and Import merge scene by scene, and the newer edit wins": every export carries it, and an import takes the later one.

### The app starts on the scene it was left on, not on the world map · `SETTLED` (2026-10-09)
This reverses the launch half of "With two maps on, the world map fills columns". The app opens on the last scene, as it
always did, and the world map is one press of M or its rail button away. The DM did not want the map between them and
the scene at every start. Part 3 of item 140 is dropped.

### The Scene library is removed; the world map is where scenes are made, found and deleted · `SETTLED` (2026-10-09)
The rail button, the window and its two modules are gone. Everything the library did has a place on the map: add, rename,
delete with undo (any scene, and deleting the open one switches to the first, as before), file into a place by outline,
find, export and restore, and the Live badge is the L or R chip. Dropped on purpose: collapsing groups, an empty named group,
dragging to reorder (a scene's place is where it sits; **reversed 2026-11-12**: the Notes tree reorders maps, see "The Notes tree uses the library pattern"), and duplicating a scene, which the library never had. The group
names stay a scene field and `sceneGroups.js` keeps their order and the pure kernel the music groups share. The code is in
git if any of it is wanted back.

### The world map's toolbar reads in three clusters · `SETTLED` (2026-10-09)
Select, the drawing tools, the boolean operations and Road; then Add a scene and Find; then Straighten, set apart as the
scene's bar sets its groups, with no dividers. Add a scene wears a plus, since not every scene is a picture. Road is a
tool in hand, so it wears the solid blue like a shape. Find is still the old field and is the next piece (item 163).
**Find is replaced by** "Find lists places, scenes and roads under the field".

### Find lists places, scenes and roads under the field, best match first · `SETTLED` (2026-10-09)
Find was a field that dimmed what did not match and flew to one hit. It now shows a list above the field: a count, then
Places, Scenes (with a thumbnail and the place they sit in) and Roads, six rows a group, the whole name first, then a
name's start, a word's start, any part. Arrow keys walk it, Enter or a click flies to the row and picks it, and Esc closes.
The map still dims what does not match. It finds a scene wherever it sits, in view or not. Names only for now; searching the
notes text is the next step if the DM wants it.

### A first evening opens on the world map, and one picked map gets an Open bar · `SETTLED` (2026-10-16)
A first-time DM landed on a screen of directions to an icon, on a world map where nothing said what to press. The app now
opens on the world map when the library is empty, and deleting the last map lands there too. An empty map shows a callout
over Add ("Start with your maps") and a bar of Select and Add only, with no notes panel. Maps added there are framed in
the part of the window the notes panel and the dock leave clear, and the first is picked; nothing opens and the TV does not
change. One picked map carries a small bar over it: Open (an arrow, solid blue, no glow; an arrow into a box read as a download) and More, which hangs
the map's menu from the button. The bar hides while dragging, zoomed out to places and while searching. The overview frames
maps, places and the backdrop at 70% of the clear area, at most 2.6x, and with no place never below the scenes level, so
loose maps are prints and not diamonds. Searching no longer shows the hidden level through the dim.
**Refines** "The app starts on the scene it was left on": a library with maps still opens on the last one.
**Refines** "The world map v1" and "Zoomed out, the world map shows no scenes": the overview framing and the empty state;
the camera limits stand. **Refines** "The first-map toast is dropped": the callout is the first-evening guide, not a toast.
The Show on TV step is unchanged. The look of the bar is Spec B.

### The world map's bar has no words, and Find is a large search in the middle · `SETTLED` (2026-10-16)
The bar reads Select, Add, Place, a divider, Find, with no words and Select always leftmost. Solid blue means "press this" and
is Add alone, with no glow; the blue tint means "picked", worn by the tool in hand and the row under the pointer in a list.
Place's list holds Rectangle, Circle, Polygon, then Road, its button wears the last pick, and L takes Road on the world map
only. The repairs leave that list for the options row's icon, beside Straight walls, as on the scene's bar. Find opens a large
search over a dimmed map: every map as a picture while nothing is typed, result cards while typing. The tint is scoped to the
world map; the rest of the app followed in "The press-or-picked rule covers the whole app".
**Reverses, by title:** "The world map's toolbar reads in three clusters" (the bar's order, Road as a button of its own, Find
last in the bar's own cluster); "The world map wears the scene's toolbar" (its Shape list's Repair section); "Find lists places,
scenes and roads under the field" (a field with a list above it; the matching and the keys stay); "Solid blue is press this, the
blue tint is picked" (its entry is the rule this one applies, on the world map first).

### Places take no Merge, Cut out or Split · `SETTLED` (2026-10-16)
The DM found the place repairs did not work and had no first-evening use. The world map's options row loses the repair
icon, the Split tool goes, and the place-repair code goes with them; the keys already stood down on the world map. A place
is reshaped by editing its outline, as a room is. **Replaces** the repairs in "The world map wears the scene's toolbar" and the options-row
icon in "The world map's bar has no words".

### The world map's mist drifts whatever the system's motion setting · `SETTLED` (2026-10-18)
It stood still for a first-time DM. The mist skipped its drift under the system's reduce-motion setting, which Windows sets
with animation effects off, the default in VMs and remote desktops; nothing else in the app reads that setting, and the
mist is the world map's life, so the check is gone. Built while the layer was hidden, its SMIL clock also ticked without
repainting on any machine, so opening the world map sets the clock to its own time.

### An empty Campaign shows one card, never a tutorial · `SETTLED` (2026-10-22)
A centred card in the hint skin: "Add your first map", one line on which files work, one primary
"Add a map" button. No skip: it blocks nothing and goes with the first map; the toolbar and rail stay
usable since Settings (language, backup Import) is needed first. The add button is a grey labelled
"+ Map", no longer solid blue. Rejected: an onboarding slide overlay and a glossary (skipped, and a
tester misdescribed the core concept anyway), showing the hierarchy, a movable toolbar, decorative
group frames, an "unsent changes" badge (the minimap shows the state), moving Fit to TV, a DM-only
large picture preview (a new feature). **Reversed in part 2026-10-23:** the show-state badge and Fit to TV's place were taken up, see "TV setup is one window". State-driven hints wait for the interface rework.

### The Campaign zooms out to contain, not cover · `SETTLED` (2026-10-22)
The zoom floor was "cover": the layout filled the window, so any map whose shape differed from the window's
always had part of it off screen (a new DM on a touchpad could not see it all). Now `wmZoomFloor` zooms out until
every card, place and the backdrop picture fit with about 30% room (`WM_FLOOR_ROOM` 1.3 over the extent's box). A
small map still stops at the zoom split times 0.85. Supersedes the "fills the window" limit in the entries above.

### Every name plate has an opaque fill in every state · `SETTLED` (2026-10-25)
Replaces the see-through fill in "Every name wears one plate". Names could not be read where a road or map line ran under
them, worst on a picked road name, whose fill was 28% blue. The colours stay and only the transparency goes: each solid fill is
the old fill as it looked over a dark map. Plain `rgb(24,25,28)`, hover `rgb(40,41,46)`, picked `rgb(21,57,85)` (the old
`rgba(12,140,233,0.28)` tint composited over the plain plate). Accepted: over a bright map a plate reads slightly darker than
before. The hairline, text, count pill, edit state and shadow keep their alpha, since they sit on a solid fill. The canvas room
label reads the same tokens, so it is opaque too. The Campaign acceptance scenario checks the plain, picked and hover fills.

### The Campaign bar names Group, Road and Marker; its menus follow one pattern · `SETTLED` (2026-10-30)
The bar reads Select, Map, Group (Rectangle, Circle, Polygon), Road, Marker, a divider, Find. Road has its own labelled
button (L still picks it), so a road no longer reads as a kind of group and Group keeps its word. Marker places or
moves the party marker with one click, then returns to Select. Straight walls is gone from the Campaign (BACKLOG 184); the
scene's bar keeps it. Menus: every row starts with a verb, one action has one wording everywhere, "..." only where a file
window opens next, fixed blocks (open or add, rename and notes, organise, view, export, delete last), a key shown on the
right. "Delete group" is "Ungroup" (Ctrl+Shift+G): it removes the outline, keeps the maps, and Undo restores it. New keys:
Ctrl+G groups the picked maps, Shift+1 fits, Shift+2 zooms to the group; "Map" adds into the picked group. A road's menu
gains Show notes. Where outlines overlap, a Campaign click picks the smallest group; rooms kept top-most (**reversed 2026-11-12 for rooms**: a click picks the smallest room, see "Rooms are layered by what they contain").
**Reverses, by title:** "The world map's bar has no words" (Road inside Place's list). **Reopens** the party marker
button refusal in PRODUCT.md.

### Group membership stays "the smallest outline holding all of a map's card" · `REJECTED` (2026-10-30)
Stored membership (the Figma and tldraw way) with reshapes blocked when they would leave a map outside, sticky membership
with tether cues, and re-sorting by dropping were designed in full and rejected on product grounds: a rule change for its
own sake. Today's rule is flat and visible on screen, and no DM has found it wrong. Do not re-propose without a real
complaint about it. **Narrowed 2026-11-12:** a map dropped in the Notes tree moves its card inside the outline, so
membership stays geometric.

## Notes and mentions

### Notes as Markdown files on disk · `REJECTED` (2026-10-30)
Proposed as BACKLOG 195. Editing notes in another tool helps no DM, and files bring two writers,
sync gaps, renames that cut notes off their rooms, and a harder rollback. Links between notes are
built inside the app instead.

### Custom tags on notes · `REJECTED` (2026-10-30)
A lore entry naming an arc, with mentions and its "Appears in" list, groups things across kinds
without a second system.

### Notes navigation is one tree with sections · `SETTLED` (2026-10-30)
Places, with maps and rooms nested, then Monsters and NPCs, Factions, Lore. **Rejected:**
browse-by-kind (separates rooms from their map and flattens nesting) and context-only breadcrumbs
(prototyped, disorienting without a tree). Superseded in part 2026-11-27: Monsters and NPCs left the tree (see
"Creatures live only in the Bestiary" in combat.md).

### Notes live in a movable window like the fight table · `SETTLED` (2026-10-30)
**Rejected:** a wide dock pane (covers about 600px of map), a stacked pane (the tree folds away),
and tree-in-dock plus a note window (the dock would leave Music or Sounds at the table, and two
surfaces open and close separately).

### Mentions between notes are plain text with ids the app never reuses · `SETTLED` (2026-10-30)
A mention is stored as `@[Shown name](kind:id)` inside the note's text, so the previous release shows it as words and
no new persisted field is needed. Ids: a room is `room:<scene>:<uid>` (the numeric polygon id is reset by floor-plan
import, MCP import and undo); a monster gets a new `uid` (`b<n>` is reused by `combatNextBlockId`); a group uses a uid
from a name-to-uid map stored beside the place notes and carried by backups and transfer files (the place record's
`legacy-<name>` uid fails the id rule and record-less groups have none). Every copy of a Bestiary entry mints a fresh
uid, a re-read stat block keeps its own, and `combatMerge` matches by uid with uid out of its comparison, so an older
backup adds no duplicate. Rename rewrites no note; the shown name refreshes on the note's next save. Caps are counted on
the stored form and an over-cap edit is refused with a notice, never cut. A monster's label shows it gone only when it
leaves the Bestiary (red then; a grey dashed frame since "Note links wear the colour of what they open"); the tree's Delete on a monster, gone with the tree's Monsters section, cleared its note and left labels blue. A group's uid is not pruned
on delete or ungroup, so a same-named group or undo takes the old labels back. A transfer import remaps map, room, group
and monster-note mentions; one that would pass a cap stays red and the summary counts it. An imported monster keeps its
uid when no local entry shares it. The Bestiary notes field uses the same editor and cap as the Notes window.
**Rejected:** numeric polygon ids and `b<n>` as targets (both reused); rewriting notes on rename; cutting an over-cap note.

### A fight is a mention kind · `SHIPPED` (5.1.0, 2026-11-02)
The @ picker lists fights and a link is `@[Name](fight:<fight id>)`, reusing the fight's existing id, so no persisted field is new and an older release shows the link as plain text. A click opens the fight table on that fight, hover shows the kind and "N enemies · N allies", a rename follows by id, and a deleted fight's link turns red and keeps its words. The fight table ends with "Appears in", the notes that mention the open fight, hidden when none. Claude writes `@{fight: Name}`; a bare `@{Name}` matching a fight and another entry stays plain and is reported ambiguous. **Rejected:** a new fight uid (the id already never repeats).

### Note links wear the colour of what they open · `SETTLED` (5.24.0, 2026-11-29; reverses part of "A fight is a mention kind")
A link to a fight or a creature takes the enemy colour (`--enemy`, `--enemy-tint`, `--enemy-tint-h` on hover); rooms, maps, groups, roads and entries stay blue. A link whose target was deleted is a grey dashed frame drawn inside the label's own box, level with a live link, replacing "a deleted fight's link turns red". A label split over two lines keeps its padding and rounded ends on each piece. **Rejected:** struck-through grey, amber.

### Notes opening on a room pick, and a phone remote · `REJECTED` (2026-11-05; the room-pick half REVERSED in 5.24.0, see "A room pick opens the Notes window")
Opening the Notes window when a room is picked (was BACKLOG 249) and a phone remote for the DM (was BACKLOG 144) were dropped
as not needed now. Closed unbuilt.

### The three levels never merge, and a crumb only picks a level · `SETTLED` (2026-10-08)
The panel follows the selection: the room if one is selected, else the scene. A crumb picks a level
(`notesLevelPick`) and changes nothing else, so the room keeps its crumb while the scene's notes
show. A new room pick, a deselect or a scene switch returns to following. Rejected: a crumb that
deselects the room. Never trust the `hidden` attribute on `#panel-room`: `.dk-room` sets `display`,
which beats it, and both levels then showed at once until `notesPanel.css` ruled it out.

### Notes are stored as a scene field and one campaign value · `SETTLED` (2026-10-08)
Scene notes are a `notes` string on the scene record, never snapshotted in `doAutoSave` or an edit
made while the fog encodes is overwritten. Campaign notes are `localStorage` `evermist.campaignNotes`.
The IndexedDB version did not move, because the previous release cannot open a newer one. A backup
carries `notes` per scene and the campaign's as `campaign.json` at the zip root. A restore adds the
backup's campaign notes below the DM's, once, and names anything unreadable in one dialog. Pictures
stay on rooms until the gallery (backlog 161).

### Notes is a dock tab like any other · `SETTLED` (2026-10-16)
A rail tab under Scene control opens the same breadcrumbs, notes and room header as a pane; one pane at
a time, the dock's width, no chevron, no floating icon. The left side holds the minimap alone. Nothing
about the notes themselves changed: the same storage, so the previous release still shows them in its
panel. `evermist.notesPanelOpen` and `evermist.notesWidth` are no longer read or written.

### Notes stacked over the open pane · `REJECTED` (2026-10-16)
Prototyped so Notes and Sounds could show together: Notes as an on/off tab taking the top of the dock,
any other pane below it, a line between them to drag. Rejected as too complicated for what is meant to
be the easiest thing in the app to understand.

### Notes is a window with a tree, and a room pick never lights the rail · `SETTLED` (2026-10-30)
Supersedes the 2026-10-16 entries on Notes as a dock tab and on a room pick. A pick with the window
shut first lit Notes on the rail with the open tint; that read as open with nothing on screen, so it was
dropped. Notes behaves as the Bestiary and the fight table: a dot while open, no mark otherwise.
Opening the window on a room pick stays an option to revisit after watching testers. The right-click
menu opens at the pointer; the Campaign row's menu offers Expand all and Collapse all. The campaign
title is not renamable, since the campaign has no name.

### Monsters in the tree are the entries with a DM note or made with "+ New" · `SETTLED` (2026-10-30)
A new `listed` field on the Bestiary entry marks the second kind; older releases ignore it. Search and
the Stat block button reach the rest. Rejected: every entry folded in, because a book import puts
hundreds in; only entries made from the window. A monster's note is its DM `notes`, one field shared with
the Bestiary page, last edit wins, with the book's `lore` folded below read-only. Rejected: editable lore,
because a re-import would overwrite the edits. Roads get their own Roads section, shown once one exists.

### Every tree Delete asks, and a room of a map not held cannot be deleted · `SETTLED` (2026-10-30)
Delete works on every kind and always asks with `confirmDialog`, maps, groups and roads included: off the
Campaign map Ctrl+Z reaches the map's undo, not the world's. Map, group and road deletes run the Campaign
map's own delete and keep its world undo. A monster's delete clears the DM note only; a faction or lore
delete removes its children and says how many. On a room of a map not held (not on screen, not in a
two-map column) Delete is greyed and its menu row reads "Open the map to delete", because a disabled
button shows no tooltip and the room's undo exists only while its map is open.

### A note goes through whoever holds the map, and search covers the new kinds · `SETTLED` (2026-10-30)
A column's autosave would overwrite a store write, so a note goes to the screen, the column's inbox, or
`sceneStore` by room id; both two-map columns count as open. Search indexes factions, lore and a monster's
DM note, so the window needs no search of its own. Export map carries no factions or lore; a full backup
does. Accepted: a map picked on the Campaign shows the map's own note, and a map on a road no longer shows
the road's note (the road itself does).

### In two maps, the Notes window reads the column that holds the map · `SETTLED` (2026-11-05)
A map's notes come from the column showing it, not from the selected one (was BACKLOG 262).

### The Notes tree uses the library pattern · `SETTLED` (2026-11-12)
Every row but a section title has ⋯, every list reorders by drag, and rooms, roads and monsters get Notes-only groups. A map
dropped on a Campaign group moves its card inside the outline (clear of nested outlines), and on a loose map makes a Campaign
group. Order lives in `evermist.notesOrder`, one record per list, never in scene `sortOrder` (a column's whole-record save
loses it) and never touching the fog. **Reverses** "The room LIST" (`listOrder`, drag-reorder of rooms) and "The Scene
library is removed" (no map reorder). **Out:** moving a room to another map, a layer control in Notes.

### A room pick opens the Notes window · `SETTLED` (5.24.0, 2026-11-29; reverses "Notes opening on a room pick")
The sample adventure needs its room notes to show without a hunt, so a room pick opens Notes when it is shut: small, 300 wide, top-left of the map area, no tree, sized to the note; afterwards the window keeps the place and size it was given. Closing it with × stops the auto-open until Notes is reopened from the rail (`followShut` in `evermist.notesWin`; older releases ignore it). **Rejected:** a note inside the room popup, a card beside the room, one line under the clouds.

### Notes tree: Move to group ends with New group, Delete key, live refresh · `SETTLED` (6.4.2, 2026-12-10)
A row's Move to group ends with "New group…". The Delete key does what the row's right-click Delete does (the entry goes to the Trash with its children). Synced entries and Campaign changes refresh the tree at once.

### A Campaign group's menu gains Edit points and Export maps · `SETTLED` (6.4.2, 2026-12-10)
Edit points opens the group outline for editing; Export maps… shows when the group holds a map. A deleted group goes to the Trash with what it held.

## Search

### Global search is Ctrl+F, opened from Find on the map toolbar · `SETTLED` (2026-10-30)
Ctrl+F is Figma's key and already the Campaign map's find. The button sits at the end of the map
toolbar, matching the Campaign map's toolbar, not on the rail, which holds campaign elements.

### The search box is one list of groups, with no best-match row · `SETTLED` (2026-10-30)
One list under the field, built from the app's window parts (`sm-win`, `sm-x`, `sm-field`, the window scroll bar, the
menus' divider between groups), the match bold in its own line's colour. Groups are ordered by their own strongest
result; the first row of the first group is selected and Enter opens it, so a result appears once. Ties put maps first,
then rooms, groups and roads, monsters and NPCs, fights, music, pictures. Five rows a group, so one big kind cannot push
the others out; "N more" opens the rest of that group in place. Recent holds 6, with no Clear. The selected row names its
action (Open, Open and send, Open map, Show on Campaign, Stat block, Fight table, Pick track, Open picture, Show notes).
Text is one short line each, with no Manual/Auto hint in the footer.
**Rejected:** a list with a preview pane (the map thumbnail in the row already identifies a map; search is a quick tool,
not a table); filter tabs across the top; a pulled-out "Best match" row (it read as a duplicate of the rows below).
**Reverses:** the Campaign map's Find showing every map as a picture when empty and cards when typing ("The world
map's bar has no words, and Find is a large search in the middle", the picture and card part only). That Find is this search now.

### Search internals: DM-only, cached scene reads, marks without playing · `SETTLED` (2026-10-30)
Search does nothing in Player and column windows. Rooms and notes are read from scene records once and cached per scene,
dropped when that scene is saved, imported or deleted; the open scene is read from memory. Recent keys live in
localStorage (`evermist.searchRecent`), a per-viewer convenience. Campaign notes are one row, "Campaign notes", in
Groups and roads, with the action word "Show notes". In two-map mode a room pick opens its map in the selected column
but does not select the room, since room selection there belongs to the column. Picking a track or picture marks it in
Music or Pictures and does not play or show it on the TV. The loading bar is light blue (`--b-icon`), because solid blue
means "press this" (`test/blueMeaning.test.js`).

### Timing the search's first open · `REJECTED` (2026-11-02)
Dropped unbuilt (was BACKLOG 248): no user value. A real item comes only if a DM feels a lag on the first Ctrl+F.

### Ctrl+F searches from the Notes window too · `SETTLED` (6.4.1, 2026-12-10)
The search opens from the Notes window with Ctrl+F, over a note's text and title as it does from the map.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Notes live in a left panel, and the Room tab is gone · `REVERTED` (2026-10-16, Notes on the rail)
A scene with no rooms had nowhere to keep notes, and neither did the campaign. A full-height panel
on the left, the dock's mirror, holds breadcrumbs Campaign › Scene › Room over one level's notes. The
selected room's name, module dropdown, Delete, notes and pictures render in it, so the dock lost
its Room tab and `dockSyncRoom`. Picking a room opens a shut panel without changing what the DM
keeps open. The room's logic stayed in `roomCard.js` and `roomPictures.js`; only the host moved.
Reverses "The room card became the dock's Room tab". Nothing in the panel reaches the TV.

### A room pick switches an open dock to Notes and never opens a shut one · `REVERTED` (2026-10-30, Notes window)
With another pane open, a new room pick, or a switch to another room, opens Notes. With the dock shut it
stays shut and the Notes tab wears the open tint; a click on it opens Notes. A deselect does nothing.
Rejected: returning to the earlier pane on deselect, which closed scene or campaign notes read from the
breadcrumbs while a room was picked, and was one more rule to learn.

### A place's name is a small black plate inside its top left · `SETTLED` (2026-10-08)
Tried and replaced, in order: a plate that scaled with the zoom, a Figma-style name above the outline, and
bare shadowed text. White text over the picture was unreadable and bare text had no edge, so the plate
returned: 12px type on solid black with a hairline, inside the outline where a room's name sits. It is laid
by the room's own `fitLabelBox`, which finds the highest row the plate fits in against the left wall; the
earlier "highest vertex" rule jumped to the right on a slanted top. One size on screen at every zoom, cut
short where the shape narrows, and left out under 48px wide. The focus colour marks a picked place. Scene
names wear the same plate.
**Replaced by** "Zoomed out, the world map shows no scenes; a place's plate is a room's label".

### A place is drawn as a room is, in black · `SETTLED` (2026-10-08)
A slight black line, a slight black wash, a soft inner edge, and the gold line when picked. White, colour
and heavy casings were refused as foreign to a black and blue app. The wash is a layer of its own under the
scene cards, so a card sits on its place and is never tinted by it; the line and the edge stay on the
overlay canvas above.
**Replaced by** "The world map wears the Mist look": the outline is white and 2px, and the wash is gone.

### Zoomed out, a place shows its prints in a grid; the camera stays on the map · `SETTLED` (2026-10-08)
Refines the Mist look after the DM's first look at it. The prints sat where the DM had put them, so they ran under
the place's name plate and looked small in the old, wide spacing. Now, below the zoom split, each place seats its
prints in a grid inside its outline at the largest size that fits, up to 1.5 times the card, with its plate's
space kept clear at the smallest zoom the map allows. The grid is a view only: the stored positions do not change,
and zoomed in the prints are back where they were put. The prints cannot be picked or dragged zoomed out. Zoomed
out is also limited: no further than the layout with a margin fills the window (**superseded** by the contain floor below); a small map stops where the places
level opens. With a backdrop picture the camera may go a fifth of the map's size past it, so far places are easy
to reach, and the mist stops at the picture's edge.
Plates and prints follow the interface zoom (`--ui-zoom`), because they read small next to the rest of the app at 1.2.
**The grid is replaced by** "Zoomed out, the world map shows no scenes", which also stops the interface zoom scaling the plate. The camera limits above still stand.

### The grid is one block; a place's plate sits a fixed gap from its top left corner · `SETTLED` (2026-10-08)
Refines the entry above after the DM saw nine grids in a prototype and picked the block. Zoomed out, a place's
prints stand in one rectangular block of rows and columns, centred in the roomiest part of the place, the last row
centred. The whole block is tested against the walls
and the plate, not each cell, so no print crosses a wall. A print's frame reaches outside its box, and the first
grid ignored that, so frames stuck out of the outline; the margin now counts the frame and keeps 8 screen px clear
of walls and plate. Refused after a look: fit in reading order, centred rows, keep-the-map, tight, mosaic,
honeycomb, centre cluster and a stack with a count. The plate no longer takes the highest row the room code finds,
which put it under the top-right corner of a place with a sloping top. It takes the spot nearest the top-left
corner of the place's bounds, 8 screen px from the walls, so the gap is the same in every place.
**Replaced by** "Zoomed out, the world map shows no scenes; a place's plate is a room's label".

### Every grid print is one size, and the plate's reach counts every zoom · `SETTLED` (2026-10-08)
Refines the entry above. The block no longer shrinks its prints for a small place: every print is the size of a
card and every block uses the same gaps, so places differ only in how many prints fit. A place too small for all
its scenes shows the first that fit, in reading order, and hides the rest zoomed out. A plate laid for one zoom
alone was overlapped at another, because the plate keeps its size on screen, grows in world units as the camera
moves out, and on a sloping or round wall its spot moves. The grid now keeps clear of the rect that holds the
plate at every zoom from the smallest the map allows up to the split.
**Replaced by** "Zoomed out, the world map shows no scenes; a place's plate is a room's label".
