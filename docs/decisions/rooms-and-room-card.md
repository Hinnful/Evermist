# Decisions - rooms and the room card

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about drawing, repairing, editing and labelling rooms, and where the room is edited, and why it held.

Status tags and the paragraph budget: see the main ledger's header.

---

## Drawing and editing shapes

### Room repair leans on a vendored clipping library · `SETTLED` (2026-09-02)
Join and Trim run on `polygon-clipping` 0.15.7, vendored to `lib/` as its UMD
build and pinned as a devDependency for the tests. A hand-written boolean kernel was rejected:
union and difference over hand-drawn cave outlines is a known hard problem, and the library
fails loudly where a hand-rolled one fails quietly.

The library throws from fourteen sites. Every call is wrapped, and a throw becomes the same
refusal a rule-based rejection produces - the cost of letting one escape is spelled out at the
wrapper in `roomOps.js`.

### Repairs act on what a shape overlaps, not on a selection · `SETTLED` (2026-09-02)
**Reversed in part 2026-11-19 (5.15.0): picking several and pressing a boolean is back; see "Several picked, and the first pick leads".** Drawing with Shift, Alt or Ctrl still repairs as described here. The "most hidden fog" call below is reversed too: a merge takes the first pick's fog.
Figma's model - select two objects, press a boolean - was rejected because the app holds exactly
one `selectedPolygonId` and building multi-select was the expensive half. Owlbear's model shipped
instead: pick a mode, draw a shape, and it combines with every room it lands on. One drag joins
two rooms with no selection at all.

Three calls fell out of it. A join takes the **most hidden** fog mode of its parts, never the
earliest one's, so it cannot hand the table ground that was shrouded a moment earlier. A result
that would leave a hole is refused whole, because a room is one ring of points and storing a
second one would change every saved scene — **reversed 2026-09-12, a repair now leaves a hole.**
And rounding and door marks were dropped rather than remapped — **reversed 2026-09-17: see "A
repair carries the curve, the radius and the door" below.**

### Cut is its own geometry, not a thin Trim · `SETTLED` (2026-09-02)
**Reversed in part 2026-10-16 (see "The fog and the toolbar are rebuilt for a first-time DM" in decisions/interface.md):** Split is Ctrl on a shape.
With a Rectangle or Circle it divides along the shape's edge (`splitShapes`, the library's difference and intersection);
with the Polygon it is the open line below. Today's line split survives as that Ctrl-with-Polygon path.
Trim can already split a room by removing a strip, so a separate Cut looks redundant. It is not:
the strip leaves a gap, which is correct on a dungeon where the gap is the wall, and wrong in a
cave where it puts a fogged line across open rock. A repair that leaves no gap whatsoever is not
something a difference operation can produce, so Cut is hand-written ring walking in
`roomOps.js`, deliberately outside the clipping library; `cutRing` says how it keeps the two
pieces flush.

### A wall curves through bezier handles, and the bend gesture sets them · `SETTLED` (2026-09-17)
A wall is a cubic between its two anchors, and each anchor carries `{ix,iy,ox,oy}` — offsets to
its incoming and outgoing control point, flat-indexed beside `cornerRadii`. Ctrl+drag a wall bends
it and Ctrl+click straightens it, Figma's own gesture; no Bend tool went on the bar - **reversed 2026-11-19 (5.15.0): Bend is a tool in the edit row; Ctrl still bends.**

**A single bow number per edge was proposed and rejected the same day.** It gives a symmetric arc,
and a bend has to lean toward where the wall was grabbed: the drag is shared between the two
control points by their weight at that point, which is what a bow cannot express. A bend dragged
back near straight snaps flat, so undoing one needs no key.

**The two handles are INDEPENDENT, and a mirrored rule was rejected with them.** A round tower
meeting a straight corridor needs a sharp corner between a curved wall and a flat one, and
mirroring would smooth every anchor. **An anchor carrying a corner radius OR handles, never
both, is REVERSED** — see "A corner may carry rounding and a curve at once" below.

Offsets rather than absolute control points, because a handle then rides its anchor through a
move, a rotate and a scale with no work at all.

### A corner may carry rounding and a curve at once · `SETTLED` (2026-09-21)
**Reverses the "never both" call above.** Figma keeps the radius on an anchor with bezier
handles, and the standing rule for this epic is to copy Figma when unsure. `computeFillet`
(`fogGeometry.js`) fillets a curved side against its own tangent at the point the fillet starts,
rather than the chord to the far vertex, and reprojects the fillet circle's tangent point back
onto the curve so the drawn segment and the arc meet within sampling tolerance. A curve whose
tangent leaves no sane fillet — nearly parallel to the other side's line — is refused rather than
drawn as a wild, distant arc, the same "refuse rather than guess" rule auto-polygons already uses.
The room card's radius field, the wall-bend gesture, and a repair's restore path all stopped
clearing the radius; an effect's own rounded outline shares the identical fillet, moved into
`fogGeometry.js` as `roundEffectRing` so the fog pipeline and an effect round a curved corner the
same way.

### The bounding box is axis-aligned, and no angle is stored · `SETTLED` (2026-09-18)
Figma keeps its box tilted with a rotated object, which needs an angle stored per shape. A hole has
nowhere to keep one: `holes` is re-indexed by a delete and rebuilt entirely by a repair, so a
parallel array of angles would fall out of step and a tilted box would have shipped for rooms and
not for holes. A rotate therefore rewrites the points and the box re-derives from them.

The cost is that resizing a turned room works along the map's axes rather than the room's. Accepted
because one rule covers a room, an effect and a hole, and because the alternative breaks the rule
that anything a room can do, a hole can do. Reversible: storing the angle is additive, and an older
build ignores it because the vertices are already in world coordinates.

### A copy lands on the pointer, and the clipboard outlives the scene · `SETTLED` (2026-09-18)
Batch 4 of the vector editing epic, and the last one: Figma's Ctrl+C, Ctrl+V and Ctrl+D, and its
rule that a paste centres on the pointer. A copy keeps its name, its description and its fog state,
so a revealed room pastes revealed.

**The clipboard is a module variable**, which is what lets it outlive a scene switch - copying a
guard post between floors is the case the feature exists for. **It remembers which list it came
from**, so an effect pastes among the effects from Rooms mode with no change of mode, drawn faint
until the mode changes. **A hole pastes as a hole** into the shape under the pointer, held to
`holeStaysOnRoom` so it can never land where a drag would refuse to leave it.

**Ctrl+D on a hole takes the room the hole already sits in, by name** - a hit test on the offset
point hands the copy to an overlapping neighbour. It never lays a ring over the original: a
duplicate nobody can see is worse than one that never arrived, so the opposite offset is tried and
a `noticeToast` reports a hole with no room left. **`tools.js` was not touched**, so the slice the
epic records as outstanding stays outstanding.

### A hole is a level of its own, not a second thing on screen · `SETTLED` (2026-09-18)
A box and a vertex set are never drawn together, so a picked hole needed somewhere to put its own
box. It became a third level, matching how Figma descends into a boolean group: a double-click opens
the room, a click boxes a hole, a second double-click opens the hole's corners, and Escape climbs
back one step per press. Only one level answers the mouse at a time - a boxed hole answers through
its box alone, and an open hole answers on its own ring - because a hit test that outlives what the
app draws lets a press reshape a room by landing on nothing.

### A repair carries the curve, the radius and the door · `SETTLED` (2026-09-17)
**This REVERSES the 2026-09-02 call above**, where Join, Trim and Cut dropped `cornerRadii` and
`doors` from every shape they touched. The drop was cheap and it threw away work the DM had done
by hand on walls the repair never came near.

`shapeDetail.js` holds both halves. A curve is sampled into straight points on the way into the
clipping library, and the answer is matched back onto the walls it came from by coordinate — the
library repeats a surviving input point bit for bit. Each surviving stretch of wall is put back
with de Casteljau, so a wall the repair passed by keeps its shape to the last decimal and a wall
it cut through keeps the half that survived. A corner radius rides its anchor.

**A door whose wall the repair removed is the one thing with nowhere to go.** It is dropped and a
`noticeToast` says how many went — a self-clearing line, because a repair comes in runs and a button
on each one is friction. A radius lost with its corner raises nothing; the cut that took it is the
one just drawn.

**⚠ ONLY THE FLATTENING'S OWN SAMPLE POINTS MAY BE DISCARDED,** and they are keyed for it. A repair
puts new corners exactly ON a wall - a Trim's notch does it four times - and matching by distance
alone reads those as sampling, deletes them and widens the cut. A since-deleted rig scenario caught it.

### A saved room with a curve persists as a shroud · `SETTLED` (2026-09-17)
The same call the holes feature made in 2.11.0, extended. An older build draws a bent wall as the
straight line between its anchors, so a wall bent inward would uncover ground the curve was cutting
away — fog failing OPEN on the TV after a rollback. Such a room is written as a shroud carrying its
real mode. **`modeWithHoles` keeps its name and covers both**: an old build ignores the field
either way, and a second field would mean a second decode branch for no gain.

### Doors ride a curved wall on its own arc · `SETTLED` (2026-09-17)
A door is `{edge, t}`, and `t` is a fraction of the wall's LENGTH. `doorEdgeFrame` now builds the
sampled arc of a bent wall and reports its arc length, so a notch placed at a half stays halfway
along the curve instead of sliding to the chord. The notch's own direction and normal turn with
the wall, and the normal KEEPS THE SIDE the straight frame chose: a curve can reverse the sign of
its perpendicular, which would carve the notch into the room.

The bezier parameter and the fraction of length are not the same number on a curve. Geometry is
cut by the first and a door is placed by the second, which is why `wallParamAt` answers with both.

### A hole is a field on the room, and the gesture decides · `SETTLED` (2026-09-12)
A room or an effect gained `holes`, an optional flat list of inner rings beside `vertices`, one
level deep. Two alternatives were rejected: a general `rings` array, which changes every read site
and rewrites every saved scene, and a child record with a parent id, which fights the rule that
array order is fog compositing precedence and puts the hole in the room card as a room.

**The gesture decides what you get.** Cut or Trim against an existing shape makes a hole on it;
drawing always makes a new room, even inside a courtyard. So a hole can never nest, which is what
keeps `holes` one level deep. `REASON_HOLE` went with it - that refusal was the feature's absence.

Every vertex and edge index the editing paths carry is FLAT across the outer ring then each hole,
so `selectedVertexIndex` and `edgeDragIndex` stay plain integers.

### A room with a hole persists as a shroud · `SETTLED` (2026-09-12)
`/rollback` is a supported path, and a build predating this feature ignores `holes` entirely. Left
alone that is fog failing OPEN on the TV, so the persisted mode is rewritten to fail closed
instead; `encodeShapeForSave` in `fogGeometry.js` carries the rule. Backfilling old scenes was
rejected: absent `holes` is byte-for-byte the record that always shipped, and a normalising pass
over a fixed key list is what drops `cornerRadii`.

### The fire shader marks ring starts per vertex · `SETTLED` (2026-09-12)
A bagel-shaped effect needs each ring closed at its own first point, or the distance walk bridges
the outline into the hole and fills it. Ring start/count uniforms were rejected: indexing `uVerts`
by `start + j` is dynamic array indexing, which WebGL1 does not guarantee. A `uBreak` float per
vertex is read by the loop index alone, and is derived AFTER decimation so a ring that lost points
still closes in the right place.

### Drawing a room does not select it · `SETTLED` (2026-08-06)
Finishing a rectangle, circle or polygon used to set `selectedPolygonId`, which opened the
room card over the map exactly as the next room was about to be drawn. Rooms are now created
unselected, matching what floor-plan import already did, and naming becomes a deliberate
second pass with the Select tool.

**Not done by gating the card on the active tool** — visibility stays keyed to selection
alone so the card survives tool switches. Also rejected as answers to the same complaint: a
delay before the card opens, and a collapsed card state. Both add a mechanism to soften a
behaviour that simply should not happen. The fog crossfade direction was checked and does not
depend on the selection: the creation paths read `tool` / `poly.mode`, and the paths that read
`selectedPolygonId` are all drag paths that only run in Select mode.

### Axis-lock is an alignment snap, not a pointer constraint · `SETTLED` (2026-08-06)
The straighten-walls toggle does **not** clamp mouse movement to a horizontal or vertical
track. It snaps a point onto a reference point's exact x or y when it is already within a
threshold of sharing one, and leaves genuinely diagonal segments alone. The goal is
straightening a nearly-straight wall without a steady hand, which an alignment snap does and
a movement lock does not — a lock also makes a deliberate diagonal impossible to draw.

Details that matter: the threshold is SCREEN px divided by `zoom`, so the slack feels the
same at every zoom; only the axis with the smaller deviation snaps, so a near-45° segment
cannot flip unpredictably between them; drawing references the previous vertex, a vertex drag
references both ring neighbours. Grid snap runs first and axis-lock layers on top, so on an
aligned grid coordinate it is a no-op. Whole-polygon and edge drags are deliberately excluded
— neither changes any wall's angle. Runtime-only state, like `snapToGrid`: not per scene,
not in a backup.

### Rooms and effects draw as areas, not outlines · `SETTLED` (2026-09-22)
The stroked, glow-heavy outline gave way to a translucent wash carrying the fog state, a soft
inner edge, and a thin line separating neighbours. Two other ways to signal "this one is open
for editing" were prototyped and rejected: a Figma-style diagonal hatch over the fill, and a
hollowed-out fill with a brightened border. The line simply turning white on entering edit mode
won, since it changes nothing about the fill a DM is reading for fog state.

### A shape's bounding box keeps only its four corner handles · `SETTLED` (2026-09-22)
The box's four edge-midpoint handles - a single-axis stretch - were dropped after they read as
extra room vertices once their count matched a simple room's own four corners. Corner-drag scale
survives; single-axis resize has no replacement handle.

### Every repair is on both bars · `SETTLED` (2026-09-13)
**Reversed in part 2026-10-16 by** "The fog and the toolbar are rebuilt for a first-time DM": the repairs leave the scene bar's buttons for three keys and one
icon, and they still act on whichever list the mode names. The world map keeps its own list and repairs.

Merge, Cut out and Split were Rooms-only buttons while `commitShapeOp` already read `placeMode`,
so the reach was there and the gesture was not: putting a hole in an effect meant calling
`setShapeOp` by hand. All three sit on both bars now and act on whichever list the mode names.
`commitCutPath` was the last path still reading `polygons` directly.

The disarm on the way into Effects went with them. A repair armed in one mode survives the
switch, because its button is on the other bar to show it and to cancel it. The rule behind that
disarm holds: a button taken off a bar must disarm what it held.

The Brush and the Door stay Rooms-only. One needs fog to paint and the other needs a wall.

The clipping kernel's refusals name a room, and `refuseShapeOp` swaps the noun in Effects, so
`roomOps.js` stays pure and its unit tests keep comparing against the constant.

### The Select tool copies a vector editor's two levels · `SETTLED` (2026-09-17)
One click picks a room whole and shows its outline alone; a double-click opens it for editing and
puts its corners, walls and holes in reach. The two never show at once. Showing both would put a
bounding box's handles over every corner of every room, on a map already carrying doors, labels
and the room card, and the curve handles planned next are the smallest target of the three.
Reshaping costs a double-click first, which was accepted: rooms are prep work and are mostly left
alone once drawn. A Bend tool and a Transform tool were each offered for the bar and refused - the
whole gesture set lives on the shape itself. **The Bend refusal is reversed 2026-11-19 (5.15.0): Bend is a tool in the edit row,
and a held Ctrl lights it; the Transform tool stays refused.**

### A hole stops at its room's wall instead of floating free · `SETTLED` (2026-09-17)
A dragged hole may overlap its room's wall and bite the edge; it may not leave the room entirely.
This is a deliberate departure from the vector editor the rest of the model copies, which lets a
subpath go anywhere: a hole clear of its room cuts nothing, so it reads as vanished rather than
moved. Tested on the ring's average point, where a circle's and a rectangle's centroid both sit,
because a stop that can be predicted beats an exact one. A hole whose centre is already outside -
reachable by dragging a wall inward past it - drags free until it is home, or it could never be
recovered. Marked reversible on product grounds.

### Ctrl+click means one thing per level, and Alt+drag copies on the first movement · `SETTLED` (2026-09-24)
**Reversed in part 2026-10-16 by** "The fog and the toolbar are rebuilt for a first-time DM": Alt+drag no longer pans under a shape tool, where Alt cuts
the shape out of the rooms it touches. The middle button pans, and Alt+drag still pans under the Brush, Door
and Split and copies under Select.
Ctrl+click on a shape that is not open opens its corners, as Figma's Cmd+click reaches past a
group. Inside an open shape it keeps straightening a wall, as Figma straightens inside edit mode.
The two never meet, because each answers at one level only. Ctrl+click opens without starting a
drag. Alt+drag makes its copy on the first movement, so an Alt+click leaves nothing behind, and
Alt anywhere a Select press would grab nothing still pans. Inside an open shape a corner or wall
under Alt drags as it would without it.

### Corners round by circles on the map, and the dock's radius fields went · `SETTLED` (2026-10-07)
Copied from Figma. A focused room, effect or light shows a circle inside each corner while the
pointer is on it: a drag rounds every corner, Alt+drag one. Circles on every corner in edit mode,
beside every vertex dot, were built in the prototype and rejected as too busy, so edit mode shows
the picked corner's alone. Focus hides them until the pointer is on the shape, because focus is
what the DM uses at the table. The Room tab's and the Effects row's radius fields were removed
rather than kept beside the circles: a double-click on a circle opens the one number field. A
corner that barely turns (a circle's or an arc's own points) shows no circle.

### Line, Wall and Ring · `SETTLED` (2026-10-16)
Line is one square wide, a Wall is 1 ft thick, and a Ring is a Wall bent into a circle, 1 ft thick. Each takes a length
(for a Ring, the width across) alone, and each has no hand tool. A wider line or wall is a Polygon. Rejected: a ten-foot
line and other widths as sizes, which put a second axis in the size field.

### Several picked, and the first pick leads · `SETTLED` (2026-11-19)
Shift+click adds or removes rooms from the pick, and a boolean (Merge, Cut out, Intersect, Exclude; Alt+Shift+U/S/I/E) runs on
them, as in Figma. **Reverses** "Figma's pick-two-then-boolean is rejected" and "Repairs act on what a shape overlaps, not on a
selection". Figma names the main shape by layer order; Evermist shows no layers, so the first pick stands in: it keeps its id,
name and own fog (**reverses** the join's "most hidden fog": a revealed first pick merged with a hidden room reveals that
ground, accepted), the others' notes are appended, doors and curves carry, and an empty result is refused with a message.
Results are final: Ctrl+Z takes one back, and Figma's live boolean groups were left out. The Campaign map and the two-map
columns keep one selection.
Merge on picked shapes welds first: a corner within a tenth of a grid cell (never under 2px) of another picked shape's wall
moves onto it, because a hand-drawn room 1.5px off a floor-plan wall silently stayed two rooms. If the union is still more than
one piece, Merge refuses ("Those rooms do not touch. Nothing changed.") rather than make a room from each piece. Cut out,
Intersect, Exclude and drawing repairs do not weld (`mergeShapes` in `roomOps.js`). The weld moves corners on the shape records, so doors, curves and radii are matched back against the welded shapes. `restoreRing` also checks which shape a corner index belongs to, so a straight wall never takes another merged room's curve.

### The edit row opens on a double-click, and stays off two-map columns · `SETTLED` (2026-11-19)
A click shows the fog and Door popup alone; a double-click or Enter opens one centred row in a blue frame (Select, Pen, Bend,
Split, the booleans, Snap, Straight walls, Done). **Reverses** the row hanging over its tool with a pointer: every row is centred,
no pointer. Straight walls persists (`evermist.straightWalls`) so it can be set while corners are edited. A column has no row
and would need messages both ways, so it keeps today's double-click, corners and Ctrl bend; a patch may add it.
**Reversed** (column half, 2026-11-19): see "A two-map column has the edit row".

### With an edit open, two presses on empty map clear everything · `SETTLED` (2026-11-19)
The first press on empty map closes the edit and keeps every pick, the next empties the selection, so a double-click on empty
map ends with nothing picked (**replaces** "a double-click on empty map closes edit, the room stays picked"). V with an edit open
puts the edit row's Select in hand. The Pen's ends snap to a wall within 20 screen px, with a marker on the wall point.
While a room's edit is open, anything drawn joins that room: the Pen starts anywhere and finishes on a wall, its first point, a
double-click or Enter (3+ points) (**reverses** wall-to-wall only); the bar's Room tools draw into the room and edit stays open;
Shift also joins, Alt cuts out of that room only, Ctrl splits. (The refusal of pieces that would leave islands is **reversed**
by "A room can be made of separate pieces".) Delete/Backspace while drawing removes the last point, never the room.

### Several picked draw gold, and the edit row serves them · `SETTLED` (2026-11-19)
Several picked rooms all draw gold (the main thicker, with the "1" plate and no corner handles), and a Shift+click no longer
opens corner edit. The edit row shows while two or more are picked (booleans and Split; Pen and Bend greyed); a Shift+click in a
room's edit takes the main out of edit, and it returns when the extras go. Done, Enter and Esc close the row keeping every pick;
the next Esc or a press on empty map empties the selection. After a Split on picked rooms or a paste of several, the pieces stay
picked with the row down. Ctrl+C/X/V and Ctrl+D act on every picked shape and pasted shapes end picked; T cycles every picked
room's fog; Split's limit to the picked holds through a missed line. With several effects picked, the main shows the "1" plate.

### A two-map column has the edit row · `SETTLED` (2026-11-19)
**Reverses** the column half of "The edit row opens on a double-click, and stays off two-map columns". A double-click or Enter in
the selected column opens the row in the DM window, centred over the bar as on one map (Select/Pen/Bend, Split, the four booleans,
Snap, Straight walls, Done); Shift+click picks several inside the column and Alt+Shift+U/S/I/E work. The column reports its row
state up (`pane-edit-row`), the DM window draws it and sends each click back (`editRowPane.js`). Switching the selected column,
leaving two maps or loading another map into the column takes the row down. Esc, Enter, Delete and Backspace pressed in the DM
window while the column's edit is open go to that column; Esc only after the DM window's own Esc stack (legend, gallery picture,
armed preset) is empty, and a focused button keeps its Enter.

### A room can be made of separate pieces · `SETTLED` (2026-11-19)
**Reverses** "A piece that would leave islands is refused" and Merge's refusal of rooms that do not touch. A room holds several
pieces with one name, notes and fog, as Figma keeps islands in one shape. Cut out through the middle (Alt, the row's Alt
cut, Cut out/Exclude/Intersect with 2+ picked) leaves one room of pieces; Merge of apart rooms makes one room, the first pick
leading; a Pen piece or bar Room tool drawn in an open edit away from the room becomes a piece of it. Split is the way to
separate: a Split crossing any piece makes every part and every other piece a room of its own, the largest keeping name, notes
and uid; a line crossing no piece changes nothing. One label per room, on its largest piece; a click on any piece picks the room,
and drag, Delete, copy/paste, Alt-drag copy and fog act on every piece.
- **Edit shows every piece at once, as Figma** (BACKLOG 301): any corner, wall or hole of any piece drags on the first press,
  which makes its piece the open one. One piece at a time was rejected. Out of scope: floor-plan rooms, lights, the Campaign.
- Effects follow the rules; one with pieces reads "By hand", Size greyed, and cannot become a light. Merge of apart effects takes
  the main's material. Lights have no pieces: Merge of apart lights and a Pen piece apart from one stay refused.
- Stored as records with `pieceOf: <uid of the first record>`, linked by uid because sync and Import renumber ids; a head
  without a uid gets one minted alone, never `esAssignUids` over the list (it keeps the first holder in list order).
- Accepted loss on the previous release: pieces show as rooms of their own; a Split made there rejoins, a name typed there drops.

### A drag on the DM's map starts 4 pixels from the press · `SETTLED` (2026-12-20)
Every drag the Select tool starts (a room, effect or light whole, a hole, a bounding-box handle, a corner-rounding circle,
a corner, a wall, a curve handle, a Ctrl+drag bend) waits until the pointer is 4 screen pixels from the press, as Figma does
and the Campaign map already did. Below it a press stays a click: nothing moves, no undo step, no fog change, Alt makes no
copy. Past it the shape jumps to where it would be had it followed from the press. The 4 is `DRAG_START_PX` in `state.js`,
shared with the Campaign's drag and the party marker. A wobble on a touchpad during play had shifted a room and its fog.
Map pan and the minimap's view drag keep no threshold: they change nothing the DM made, and a delay there feels like lag.

### A per-map lock for room outlines · `REJECTED` (2026-12-20)
Rejected as the answer to a shifted room. The minimap's Lock was removed for being used once or twice
(decisions/player-sync.md); a lock must be on for every session and off for every prep edit; Manual holds only the TV, and a
moved room and its fog stay moved on the DM's map. Revisit only if 4 pixels proves too small at a real table.

## Fog, doors and pictures on a room

### A room picture comes and goes in patches of fog · `SETTLED` (2026-09-30)
Ten entrances were prototyped side by side: a blur-and-settle, a slow zoom, a dropped card, a
soft-edged circle, a darkroom develop, and five built from cloud noise. The plain noise dissolve
won, patches appearing at random and joining, at 1.9s in and 1.0s out. A CSS mask regenerated per
frame was rejected before it shipped: each new mask image decodes asynchronously, and the bare
picture can flash between two of them. A canvas draws the frames instead.

### The DM's own labels on a published map picture stay visible · `REJECTED` (2026-12-03)
Hiding room numbers and secret doors printed on a published map was rejected: the picture is the author's, and the fog already decides what the TV shows.

### A click on a door does not reveal the room behind it · `REJECTED` (2026-12-03)
Rejected: a reveal stays an explicit act on a room, never a side effect of touching a door.

### A door split by a new vertex holds its map point · `SETTLED` (2026-09-11)
Inserting a vertex into a wall halves the edge a door names, and a door stores a fraction along
that edge, so the same fraction pointed somewhere else - a measured 186px jump onto another wall
of the same room. Two other answers were dropped: deleting a door whose wall was split loses work
already done, and refusing the insert makes vertex editing read as broken with nothing on screen
to explain it. The remap takes the split's own fraction and moves the door onto whichever half now
carries it, which preserves the point exactly. The notch still caps to the wall the door ends up
on, so a split made right beside a door draws it narrower than a cell.

### Rooms are layered by what they contain · `SETTLED` (2026-11-12; Bring to front / Send to back REMOVED 2026-11-19)
A new room goes below the rooms it contains and above those that contain it or that it only partly overlaps, so a room drawn
inside a hidden hall can be revealed. Bring to front / Send to back on the room's popup were meant to fix old maps; no
automatic re-layering. 2026-11-19: both buttons removed, rejected on product grounds, they did not earn their place on the
popup and placement layering covers new rooms. An old map layered wrongly before this has no UI to fix its order, accepted.
Layer order travels through sync and import as a stamped scene part. A click picks the smallest room under the pointer and a
second still click cycles outward; this reverses "rooms keep top-most" (Campaign menus entry) for rooms. Effects keep their
own order. CLAUDE.md's "never reorder `polygons`" became "only a new room's placement reorders `polygons`".

### A room's clouds and door show on select, never on draw · `SETTLED` (2026-10-17)
The switcher over a room appears the moment the room is selected, by click or otherwise, since `doRender` now refreshes it;
it waited for a mouse move before. It still shows only with Select or Door in hand, so a room just drawn with a shape tool
gets none. A first-time tester who drew a rectangle then looked for its fog switch for about 20 seconds; showing it on draw
was considered and left for later, open to reversal.

### A click on a room repaints, so its clouds and door show at once · `SETTLED` (2026-10-18)
**Refines** "A room's clouds and door show on select, never on draw": a plain click selected the room but scheduled no
render, so the switcher still waited for a mouse move. The release of a select press now schedules one. The 4.6.1 rig check
waited eight seconds for the switcher and passed on an unrelated repaint; the check now requires the click itself to ask
for the repaint.

## The room card

### The room LIST · `REJECTED` (reopened 2026-11-12 for the Notes tree, see "The Notes tree uses the library pattern")
A full Rooms tab with a vertical room list (rows, `listOrder`, drag-reorder, 3-state pill,
click-to-jump, hover-to-outline) was built and then rejected on UX grounds: **the map is
the better interface**, because it is the biggest target on screen and it shows an actual
room instead of a room's name. Killed with it: `listOrder`, drag-reorder, pin/dock for the
card, search over descriptions, read-mode vs edit-mode, per-room thumbnails.

### Card position and description height are user-controlled, not computed · `SETTLED`
The card floats over the map, so the DM drags it and double-clicks the bar to send it back.
The description height is one global preference, because a box's height belongs to a screen
rather than to a room. **Partially reversed 2026-08-06 — see the entry below: automatic
placement now clears the room's whole outline, so it is no longer true that no placement
rule is worth having. The drag stays; it is the escape hatch, not the only mechanism.**

### Automatic placement clears the room's whole box, not its centre · `SETTLED` (2026-08-06)
The card used to be anchored 22px off the room's **centroid**, so any room bigger than the
card swallowed it, and selecting a room to edit it covered the thing being edited.
`clampPanelPosition` now takes the room's screen **bounding box** and takes the first side
fully clear of it: above, below, right, left.

Two consequences that are not optional. Placement is recomputed on every repaint, so a
vertex or edge drag reshaping the room under the pointer made the card flip sides mid-edit;
it is now **held still for the length of such a drag** and re-placed once on release. That
release re-place also had to be added to all four drag-release paths in `tools.js` — without
it the card only caught up on the next pointer move.

**The residual case is arithmetic, not a bug.** If no side has a clear band as large as the
card, no placement can be fully outside the room; the fallback pins the card to the viewport
edge furthest from the room. Card height is the lever, and most of it is the DM's own saved
description height.

### A title on the drag bar · `REJECTED`
It briefly read "ROOM", directly above a field placeholdered "Room name": the same word
twice, and noise the moment the room is actually named. There is nothing else a title here
could say, because the card only ever shows a room. The six-dot grip advertises what the
bar *is* instead.

### The name field's alignment · `SETTLED` after three half-solutions
The trap: the 14px column is where **boxes** start and 24px is where **text** starts, and
the description is itself a 10px-padded field, so matching its box puts the name on both
columns at once. Earlier passes read "everything starts at 14px" as being about text and
stripped the name to a bare underline, buying a clean rest state at the cost of the focus
state. Verified by measurement: name, description, fog pill and Delete all share
left=75.4 w=288.4.

### The screen-px → pre-zoom-px mapping is affine · `SETTLED`
Two earlier versions got this wrong. Assigning screen px raw drifted the card ~20% off the
room; dividing by the slope alone left a constant ~8px offset that automatic placement hid
but a drag exposes as a jump on grab. Both the slope and the ~9.6px horizontal origin are
derived from measurement.

### A second properties row, a label column, a leading icon on the name · `REJECTED`
All three cost height, and the description is the card's scarcest resource.

### Room notes are DM-only for free · `SETTLED`
Polygons never cross to the Player (fog crosses as pixels, `initScenes()` is DM-gated), so
there is no channel to strip and no guard needed. Area markers, when built, will not get
this for free.

### The card shows everything, and the description is load-bearing · `SETTLED`
Whether the description is actually wanted on screen, or whether a room name alone would do,
was an open question that sized half of module text import. Answered: the full card - name,
description and fog controls together - is the point. The description half of the import
feature is therefore load-bearing, and the confirm-before-overwrite machinery is correctly
scoped rather than over-built.

### Two maps: the Room tab edits the room in its column · `SETTLED` (2026-10-02)
A column has no dock, so it reports its selected room to the DM window and every edit goes back to
that column alone, aimed at the column the fields were filled from rather than the one selected
now. A column refuses an edit once its selection has moved on. Two columns number rooms alike, so
the tab tells rooms apart by column too. The left panel is that tab now.

### The room card's trash deletes the room it shows · `SETTLED` (6.4.1, 2026-12-10)
The trash on the card removes the room the card shows, with all its pieces, whatever else is picked on the map or the Campaign. Keyboard Delete on the map still deletes every picked room. A trash that took the whole pick deleted rooms the card never named. The three entry points share `shapeDelete.js`.

### A door rides with the wall the DM bends · `SETTLED` (6.4.1, 2026-12-10)
A door keeps its place along its wall, not its map point, when the wall is bent. A drawn polygon lands in the fog mode it was started in, not the mode the tool shows when it closes.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### The room card became the dock's Room tab · `REVERTED` (2026-10-08, the left panel)
The floating card, its placement and its drag are gone; the selected room is edited in the left
panel now, and the dock has no Room tab.
The entries in "The room card" on the card's position and shape are the record of the old shape. The calls it
reverses: [decisions/interface.md](interface.md), "The dock, its panes and Settings".

### A `ResizeObserver` on the description · `REVERTED`
Everything ugly about it followed from it firing continuously: a debounce, a 0×0 guard, and
a real bug where re-clamping every tick slid the card up under the pointer during a
downward resize drag. Replaced by a `mouseup` listener. **The transferable lesson: when a
mechanism's own chattiness is generating its guards, the mechanism is wrong.**

### `RP_DESC_H_MIN` / `RP_DESC_H_MAX` JS constants · `REVERTED`
CSS `min-height`/`max-height` already clamp anything written to `style.height` (verified:
9999→620, 1→120), so they guarded nothing and needed a "keep in step with the CSS" note.
The note was the tell.

### A `roomRadiusMode` toggle · `REVERTED`
A flag in `state.js` plus a toggle button, both removed: it was a control for a decision the
selection had already made, and two things to keep in sync. The radius field derives its
target from `selectedVertexIndex` and swaps its own glyph to say which.

### The `v3/8` vertex readout · `REVERTED`
It reported what the map already shows by highlighting the selected handle, in a notation
opaque enough that nobody wanted to admit not knowing what it meant.

### Maps no longer import by a drop on the window · `REVERTED` (2026-09-30)
A map dropped on the DM window used to import like a picked one. It went when the room card started
taking picture drops, so a picture missing the card by a few pixels cannot become a scene. Maps come
in through the "+" picker; a floor plan dropped on its own still attaches to the open scene.

### The room card became the dock's Room tab · `REVERTED` (2026-10-08, the left panel)
Name as the header, Delete where Close was, the notes, pictures inline below them, the corner
radius. Reverses the card's automatic placement and its drag (clampPanelPosition is deleted),
"The card shows everything" (the fog pill left for the toolbar), the stored description height
(the notes grow with their text; `evermist.roomDescHeight` is no longer read) and "A destructive
button should keep the standard shape" for this one button: Delete is a header icon now, and a
room delete is undoable. The tab still follows the selection alone. The tab itself went on
2026-10-08: its name, notes and pictures live in the left panel, and the dock has no Room tab.

### The fog trio is the selected room's fog while Select is in hand · `SETTLED` (2026-10-02)
With Select in hand and a room selected, Reveal / Half / Shroud above the toolbar show and set
that room's fog, and T cycles it. With a drawing tool or the Brush in hand the trio is the paint
direction, as before. The room card's pill had been a second control for the first meaning.
**Reversed by** "The fog and the toolbar are rebuilt for a first-time DM": the row's clouds are the paint direction only, and a selected room
carries its own popup of the same clouds on the map.

### A repair stays armed until it is pressed again · `REVERTED` (2026-09-13)
**Holds, with a new button, 2026-10-16:** an armed repair stays armed until the repair icon, lit, is clicked. A held
key is not armed; it lasts as long as the key. **Reversed 2026-11-19 (5.15.0): the repair icon and its sticky arming left every row;
the held keys stay, and the edit row's booleans act on the picked shapes.**

Merge and Cut out spent themselves on one shape for a day, on the reasoning that a mode set
correctly reads as armed twenty minutes later and eats the next room drawn. Use answered it:
repairs come in runs, and re-arming between each room cost more than the stale mode ever did.
All three repairs are sticky again and go out when they are pressed again, which is the way back
the buttons always offered.

The lit button is the whole signal, and it is on screen for as long as the mode is live. A shape
that lands on nothing changes nothing and leaves the mode where it was.

Split never moved. It is a tool in the pick-one row wearing the outlined blue box, so making it
jump back to Shape would drop the DM on a tool they did not pick with nothing lit to say so.

Entering Effects still disarms a repair, for the separate reason that no button there could show
or cancel it.

### Figma's pick-two-then-boolean is rejected · `REJECTED` (2026-10-16)
**Reversed 2026-11-19 (5.15.0): see "Several picked, and the first pick leads".**
Figma merges, subtracts or intersects the shapes you picked. Evermist has no layers, and the drawn shape is not a record
until it is committed, so the repair is a choice made while drawing: Shift, Alt or Ctrl, or the repair icon. A shape that
touches nothing changes nothing.
