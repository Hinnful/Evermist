# Architecture - rooms

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md). How a room is drawn, selected, repaired,
given doors, and drawn from the map's own floor plan, in the present tense.

A "room" is a polygon the DM draws on the map. It carries a fog mode (Revealed, Half, or
Shrouded), an optional name and description, optional per-corner rounding, and optional curves on
its walls.

Rooms are DM-only, and that comes for free rather than by enforcement: fog crosses to the
Player as flattened pixels, so the polygon list never leaves the DM window. There's no
channel to strip and no risk of leaking a room's notes to the TV.

**Selecting a room is the Select tool's job alone.** The other tools keep drawing new rooms
when you click, including ones that overlap or nest inside existing ones.

**The Select tool works at two levels, the way a vector editor does.** One click picks a room as a
whole object: its outline highlights and the whole thing drags, with no corner handles on screen.
A double-click opens it for editing, which puts its corners, its walls and any hole it carries in
reach, and Ctrl+click opens it in one press. Inside an open room Ctrl keeps its wall job below. Escape climbs back out one level per press - the picked part, then editing, then the room
itself. The two levels never show at once, because the map already carries doors and room labels.

**A drag waits for 4 screen pixels.** Every Select drag (a shape whole, hole, handle, rounding circle, corner, wall, curve, Ctrl bend) starts only past `DRAG_START_PX` (`state.js`) from the press, gated by `selectPressAt` at the top of `selectMouseMove`; below it the press is a click and changes nothing. Past it the shape jumps to where it would be had it followed from the press. The Campaign drag and the party marker share the constant.

**A wall can curve.** Hold Ctrl and drag a wall and it bends; Ctrl and click straightens it again.
The bend leans toward the point you grabbed, so pulling near one end curves that end harder - the
same asymmetry a vector editor gives you. Drag a bend back to nearly straight and it snaps flat,
so flattening a wall needs no key at all.

Each corner of a curved wall grows two control points, shown only for the corner you have picked.
They move independently, which is what keeps a sharp corner where a round tower meets a straight
corridor. A corner can carry rounding and a curve at once: the fillet is cut against the curved
wall's own direction at the corner.

**Corners round on the map, the way Figma rounds them.** A picked room, effect or light shows a
small circle inside each corner while the pointer is over it. Dragging a circle rounds every corner
to the same radius; Alt+drag rounds that corner alone. Inside edit mode only the picked corner shows
its circle, and dragging it rounds that corner. A double-click on a circle opens a number field
beside it for an exact radius. A shape too small on screen, and a corner that barely turns (the
points along a circle or an arc), show no circle.

The curve reaches the fog, the grid inside an effect and the players, because all of them trace the
same outline. Everything that has to walk straight lines - the clipping library behind a repair,
the effect shader, and hit-testing a click - samples the curve into points first.

A hole is picked by clicking its empty middle, which nothing else uses: that ground reads as
outside the room, so a click there at the object level falls through to whatever sits behind.
A picked hole drags as one ring and Delete takes it whole. It stops where it would leave its room
entirely, so it can hang over a wall and bite the edge but cannot float free.

**The bar carries only the tools the current mode can use.** Rooms shows Select, the shape
button, the operations button, Brush and Door; Effects shows all of those but Brush and Door,
which need fog to paint and a wall to sit on. A tool
the mode cannot use is not on the bar at all, so the bar changes width between the two and stays
centred. The shapes stand behind one button: a left click picks the shape it is showing, and the
arrow beside it or a right click lists the rest, with Cone, Line and Ring greyed outside Effects.
Right-click on the map (`shapeContextMenu.js`) picks what a left click picks in the current mode (smallest room in fog mode,
topmost effect or light in Effects mode, never a mode switch) and opens Copy, Cut, Duplicate and Delete; nothing under the
pointer opens nothing. Delete removes the whole shape and goes through Ctrl+Z.
Merge, Cut out and Split stand behind the operations button the same way, and it wears the last
one picked. Each mode remembers the shape it last drew with, for the length of the session. The strip
above the bar shows only what the picked tool uses, and is blank for Select and Split.

Two toggles sit between the tools and the mode switch. **Snap to grid** pulls each corner onto
the nearest grid intersection. **Straighten walls** pulls a corner level with the one before it
when it's already nearly level, so a wall comes out square without a steady hand - it's an
alignment nudge, not a lock, so a wall you genuinely want diagonal stays diagonal. It works while
dragging a corner of a finished room too. Each shows it is on with the blue tint, the same mark
the tool in hand wears. Neither setting
is saved, both are off when the app starts, and both keep their state across a mode switch.

**Array order is fog compositing order.** The fog rebuild walks the room list in reverse, so
index 0 wins wherever rooms overlap. Two things choose a position, and nothing else moves a
room in the list:

- **A new room is placed by what contains what** (`layerInsertIndex`, `roomOps.js`): below every
  room it contains, above every room that contains it or that it only partly overlaps. "Inside"
  is by area: what is left of the new room outside the other is under the sliver floor
  (`roomOpMinArea`), so a shared wall or a hand-drawn overshoot still counts. On an old map whose
  order conflicts with that, going below what it contains wins. A clipping failure appends.
  Drawing, paste, duplicate, an Alt-drag copy (on its drop), Claude's `create_room` and a room
  arriving through sync or Import all go through it. A repair's extra pieces sit right after
  their parent instead, at its layer.
- **Sync and Import carry the order** as a scene part, `order`, timed only when rooms both saves
  hold change places. The newer time's relative order wins for rooms both copies hold; on a tie
  the local order stays.

Moving or reshaping a room never changes its place. A click picks the other way round: the
smallest room under the pointer (`roomsAt`, `shapeHit.js`), and a second still click on the same
spot picks the next larger one, back to the smallest after the largest. There is no room list
UI.

## Repairing a room

The floor-plan import draws most rooms correctly, and the rest need fixing rather than redrawing.
Three repairs cover it, and none of them asks you to select anything first: you draw a shape over
the rooms you mean and say what it does while you draw it. Hold Shift to merge it in, Alt to cut it
out, Ctrl to split along it. No row carries a repair icon. Picked rooms take the same
operations from the edit row (below). Bare, a shape draws a room, and one that touches nothing changes
nothing.

**Join**, which the bar calls Merge, unions the shape you draw with every room it lands on, so
one rectangle straddling two rooms leaves one room. The result keeps the name and notes of the earlier of the two, and takes
the fog mode of the first pick (a drawn shape's repair keeps the room's own). **Trim** subtracts the
shape instead, and the bar calls it Cut out. One rectangle over a wall cuts a notch; one drawn
clean across a room splits it in two; one covering a room whole deletes it. **Split** has two shapes. With a Rectangle or Circle it divides every room along the shape's edge:
the part inside becomes a room of its own and the rest keeps the original, which `splitShapes`
computes with the library's difference and intersection. With the Polygon it is an open line,
finished by a double-click, that divides every room it crosses into two whose edges touch exactly
(`cutRing`). That is the Cut tool's geometry, and in a cave it leaves no fogged strip across open rock.

All three are one undo step, save with the scene, and reach the Player like any other room,
because a room's outline *is* the fog stencil.

**Several picked, and the edit row.** A click picks one room and shows its fog popup. Shift+click adds or removes rooms
(`extraPickedIds`); the first pick keeps its id, name and own fog, wears a thicker outline and a "1" plate, the extras outline
gold. Several effects picked put the same "1" plate at the main's top centre. With several picked the popup's fog and T set all
to the main's next fog, a drag moves all, Delete deletes all, Ctrl+C and Ctrl+X copy all, and Ctrl+V pastes all at the pointer as
they sat, the first pasted as the main; one undo step each. A double-click
or Enter opens the edit row on the single map and in a selected two-map column (the column reports `pane-edit-row`, the DM window draws it and sends each click back, `editRowPane.js`; switching column, leaving two maps or loading another map takes it down): Select, Pen, Bend, Split, Merge, Cut out, Intersect, Exclude, Snap, Straight
walls and Done. The booleans work on the picked shapes (also Alt+Shift+U/S/I/E), the others' notes are appended, and a result
with nothing left is refused. Merge first welds a corner within a tenth of a cell (never under 2px) onto another picked
shape's wall, and joins pieces that do not touch into one room of pieces; doors, curves and radii are matched back against the
welded shapes, so a wall ending at a welded corner keeps them. Split on the picked cuts only them until a line splits, Esc or
the pick changes. Done, Enter, Esc and a press on empty map close the row keeping every pick, and the next Esc or press there
empties the selection; Enter with a button or field focused is that control's. V puts the row's Select in hand. Pen draws a
piece from wall to wall that joins the room, its ends snapping to a wall within 20 screen px. While a Pen piece or a Polygon
is drawn into the open edit, Delete takes its last point, Enter joins it once it has three, and Esc drops it first. A still
click with several picked narrows to the clicked room and never also cycles to the next larger one. Shift while dragging a corner keeps it
horizontal or vertical. The Campaign map keeps one selection and no row.

**A room of pieces.** A room can hold several separate pieces with one name, notes and fog. A piece is an ordinary record in
`polygons` (or `effects`) with `pieceOf`, the uid of the room's first record (the head), linked by uid because sync and Import
renumber ids; the head holds name, notes and links, and when it goes the largest surviving piece takes them and its uid. On load
a link to a missing record, a piece or itself counts as none, a room's pieces take the most hidden fog, an effect's pieces take
the head's material and a piece's own notes move below the room's. Cut out, Exclude, Intersect and Merge leave one room of
pieces; a Pen piece drawn apart in an open edit joins it; Split makes every part and every other piece a room of its own, the
largest keeping name, notes and uid, and a line crossing no piece changes nothing. One label sits on the largest piece, a click on
any piece picks the room, drag, Delete, copy and fog act on every piece, and Edit works on one piece, moving to a clicked sibling.
An effect with pieces reads "By hand" and cannot become a light; lights, floor-plan rooms and the Campaign's groups have none
(`roomPieces.js`). Claude's tools show a room once with its pieces, count rooms only, and `delete_room` removes every piece.

**A repair keeps the curves, the corner rounding and the doors on the walls that survive it.** All
three are stored by position in the corner list, and a repair renumbers every position, so each one
is matched back onto the wall it came from afterwards. A wall the repair passed by comes out
unchanged; a wall it cut through keeps the half that is left, still a curve. The one thing with
nowhere to go is a door on a wall the repair removed outright: it goes, and a line appears on
screen saying how many went. A corner's rounding disappearing with the corner raises nothing,
because you drew the cut that took it.

All three repairs are on both bars and act on whichever list the mode names, so a Merge drawn in
Effects joins two effects and never touches a room. A repair armed in one mode is still armed in
the other, because its button is on both bars to show it and to cancel it.

A repair that cannot produce a valid room refuses and changes nothing, with the reason on screen.
There are two such cases: the clipping maths failed, or a cut path did not enter and leave the
room exactly once each. Pieces smaller than one grid square are discarded rather than kept as
slivers, and so are holes.

A Trim or a Cut landing wholly inside a room leaves a **hole** on that room rather than a second
room: the record gains `holes`, a flat list of inner rings one level deep beside `vertices`. Every
index the editing paths carry runs flat across the outer outline and then each hole, so an inner
wall has the same handles, corner rounding and door marks as any other. Drawing still makes a
room, so a shape drawn inside a courtyard is its own room standing in the void. A record with no
hole is byte-for-byte what it always was, and a saved room that has one is written as a shroud
carrying its real mode in `modeWithHoles` - an older build after a rollback then hides the whole
shape rather than opening the courtyard on the TV.

The geometry lives in `roomOps.js` over the vendored `polygon-clipping` library, and is unit
tested against rooms derived from a real Dungeon Alchemist cave export rather than against
rectangles alone.

## Doors

A revealed room reads as a sealed box: its outline is what the players see from across the table,
and a rectangle with no break in it says there is no way out. A door fixes that by changing the
outline. It is a notch of cleared fog one cell wide and a quarter cell deep, straddling the wall so it reads as a
gap punched through it rather than a bump on the room.

Pick the **Door** tool and click a wall. The click snaps to the grid cell it landed in, so every
door is the same size and lands on the same lines as the squares. Clicking the same cell again
closes it; clicking the cell beside it opens a ten-foot doorway. While the tool is picked the grid
draws on the DM screen even if it is switched off, and every wall carries a tick at each cell
boundary, which is the only way the cells of a diagonal wall are predictable.

A door on a curved wall follows the curve, because "where along it" is a fraction of the wall's
real length rather than of the straight line between its corners. The notch turns with the wall it
sits on.

A door stores nothing but which wall it is on and where along it. Width and depth come from the
scene's grid cell when it is drawn, so correcting a grid resizes every door already placed instead
of forcing a redraw. Two percentages under the tool set them, at 100% and 25% of a cell by default; a depth typed earlier
(`evermist.doorSize`) still wins. On a hex grid a door measures on the hex's width, flat side to flat
side (`doorCellForGrid`), so one hex wide and a quarter hex deep at the defaults.

On a hex grid and on a diagonal wall of a square grid, a door centres on the cell holding the wall
point nearest the pointer, at that cell's centre projected onto the wall; straight walls on a square
grid keep the world-grid snap. The wall ticks mark where a wall passes into the next cell, so they
match where a door lands. Stored doors are not moved. On the TV a door also glows; see the fog
section of ARCHITECTURE.

Reshaping the room keeps its doors where they are. Add a vertex to a wall carrying a door and the
door holds the same point of the map, moving onto whichever half of the split wall now carries it.
Delete a vertex and the doors on the two walls it joined go with them, having no wall left to sit
on.

A door belongs to a room, but whether it cuts a notch is read off every room whose wall runs through
it, so the choice of owner does not matter on a wall two rooms share: it cuts a cleared notch only
from a revealed room, and never where a half room shares the wall (`doorCarves`). A door touching a
half room cuts nothing, since half fog already shows the door art. Doors reach the Player for free:
they are cut into the same fog stencil that crosses to the TV.

## The room in the Notes pane

Select a room and the Notes pane shows its level: the name as the header, Delete beside it, the
notes. A new pick brings Notes up when the dock is open on another pane; a shut dock stays shut and the Notes tab lights. It
stays on the room when you switch tools, so you can read the notes while painting fog. **Drawing a
room doesn't select it** - a new room is created with nothing selected, so the pane stays on the
scene while you draw the next one. The notes grow with what is written in them. Corners are rounded
on the map by their circles, not in the pane. The pane's other levels, the scene's and the
campaign's notes, are in [ARCHITECTURE.md](../ARCHITECTURE.md).

The room's fog is set from the toolbar: with Select in hand and a room selected, Reveal, Half and
Shroud above the bar show and set that room's fog, and T cycles it (every picked room to the main's next fog). The popup
keeps within the map area the dock leaves, as the picked effect's does.

Room names are also drawn on the DM map itself, sized relative to zoom and placed inside the
room's outline rather than at its bounding box corner, which is what makes circles and
heavily-rounded rectangles work without special cases. `L` toggles them.

## Drawing the rooms from the map's own floor plan

Dungeon Alchemist writes a `.dd2vtt` floor plan beside every map it exports: wall segments,
doors and windows, light sources, and the grid calibration, all as vector data. So the rooms
don't have to be traced by hand or guessed at from pixels - they're already in a file.

A floor plan can also arrive alone through Import. `vttPlanPicture` (`src/rooms/vttPlan.js`) reads the picture embedded in its
`image` field (PNG, WebP or JPEG by the decoded first bytes, null on anything else), `_mapFromPlan` (`src/scenes/mapImport.js`)
decodes it with `fetch` on a `data:` URL and makes an ordinary picture map named after the file, with the plan stored compact.
A plan with no picture is refused with its own message. A plan dropped on the DM window still attaches to the open map.

Importing a map asks the Electron shell whether a plan sits beside it. That question is asked
**first, before anything else touches the file**, for two reasons: the map is about to be copied
into the app's own folder and will no longer have a sibling to find, and if the map gets
compressed on the way in, the file that arrives at the far end was built in memory and has no
place on disk to look beside at all. A notice then appears with the room count, and Draw Rooms
in the Fog tab stays available for later.

The plan's coordinates are in the pixel space of the export it was written beside, so the rooms
are scaled onto whatever size the map actually is before they're drawn. Without that step a
compressed map would get rooms half again too large - correctly shaped, sitting in the wrong
place, with nothing to indicate anything went wrong.

**Draw Rooms also marks the doorways.** The plan lists every opening in the walls, but it does not
say which are doors, which are windows and which are the way out of the building. What separates
them is what stands either side: an opening on a wall two rooms share is a doorway between them,
and one with a room on a single side is a window or an outside entrance. Only the first kind gets a
door, so a plan with ten to fifteen internal doorways stops being ten to fifteen clicks. A derived
door is the same thing a click makes, so it takes the same size dials, comes off with one click,
and is saved with the scene.

**The plan also sets Grid Size**, which used to mean typing the export's DPI in by hand and
guessing after a map had been compressed. The plan says how many squares wide the map is, the map
says how many pixels wide it is, and dividing one by the other is the answer - which stays right
whatever happened to the map's resolution on the way in. It happens once, when the map first
arrives; pressing Draw Rooms later never moves a grid that has been adjusted since. Grid offset is
still yours to nudge, because a plan can declare its own origin and a correctly-sized grid can
still sit half a square out of phase.

The stored plan keeps only `format`, `resolution`, `line_of_sight`, `portals` and `lights`. The geometry is five steps and lives in `vttPlan.js`, entirely separate from the app. Wall
segments are unioned with the portals that fill their gaps, because walls alone have a hole at
every opening and are not a closed plan. Endpoints that nearly coincide are snapped into one
node. Edges are split where one wall meets another
mid-span. Then the enclosed faces are walked, and each is classified by which direction it
winds: one way is a room, the other is the outline of the whole building.

Two properties are deliberate. **Coordinates are grid squares, not pixels**, so every
tolerance is resolution-independent. And a room whose wall has a gap gets bridged only if the
two loose ends are each other's nearest feature and close enough to be no coincidence;
anything wider is refused rather than invented, because a confidently wrong room costs more
than a missing one. Two ends that pick each other are allowed to reach twice as far as a
single end reaching for a wall, since they are far better evidence of a wall that was once
whole.

**Cave maps need one more idea: telling a room from solid rock.** A cave is drawn with walls
exactly like a building, so a boulder standing in a cavern encloses a face and looks like a
small room, while the cavern itself encloses a huge one that wraps around every building
inside it. The signal that separates them is the doorway. A real room always reaches
somewhere, so its walls arrive as an open chain that closes only once the doorways are filled
in; a rock closes on itself with no door anywhere. Anything bounded by a doorless wall is
refused, which drops the cavern and the rocks together with no size limit to tune.

That test is also applied *before* gaps are bridged, because rock must never be a target. A
room whose whole side opens onto a cave has a loose wall end at each side of the mouth, and
the nearest thing to each is the cave wall a few feet away, not its real partner across the
opening. Left alone, both ends glue themselves to the cave, close nothing, and the room is
swallowed into the cavern.

What a cave map cannot give is the cave's own chambers. They are one continuous space with no
wall between them, so nothing in the file says where one ends. Splitting the cavern polygon by
hand is the intended route.

**A room pick opens the Notes window when it is shut.** It opens small (300 wide), top-left of the map area, without the tree, sized to the note, then keeps the place and size the DM gives it. Closing it by hand (×, Esc, the rail) sets `followShut` in `evermist.notesWin` and the pick stops opening it until Notes is reopened from the rail. Hiding the window returns focus to the map, so its keys keep answering. A note's link to a fight or creature wears the enemy colour, other links stay blue, and a link to a deleted target is a grey dashed frame inside the label's own box.
