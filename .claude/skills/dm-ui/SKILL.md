---
name: dm-ui
description: Load BEFORE editing src/ui/dock.js, src/css/dock.css, src/rooms/roomCard.js, src/rooms/roomPanel.js, src/ui/controlPanel.js, src/ui/colorPicker.js, src/fog/fogControls.js, src/render/gridCalibrate.js, src/ui/toolbar.js, src/ui/fogBar.js, src/ui/editRow.js, src/ui/effectsRow.js, src/ui/effectPopup.js, src/rooms/roomSwitcher.js, src/render/playersView.js, src/shapes/shapeMenu.js, src/shapes/repairKeys.js, src/shapes/toolPreset.js, src/css/toolbar.css, src/css/roomCard.css, src/css/sceneManager.css, src/css/music.css, src/css/panes.css, src/css/worldMap.css, src/css/search.css, src/search/search.js, src/notes/notesPanel.js, src/notes/notesTree.js, src/notes/notesTreeDrag.js, src/notes/notesMapDrop.js, src/ui/libraryList.js, src/notes/notesWindow.js, src/notes/notesEditor.js, src/notes/notesAppears.js, src/css/notesWindow.css, src/world/worldMap.js, src/world/worldMapEdit.js, src/world/worldMist.js, or the half-shroud paths in src/fog/fog.js. Also load when the task mentions the dock, its rail or a pane, the Room tab, Scene control, Settings, room labels, the notes field, corner radius, half-shroud or fogHalfAlpha, toolbar toggles, chevrons or their lists, the edit row, the size field, the material palette, which tools a placement mode shows, the fog clouds, the music or sounds player, the world map's toolbar, the two-maps toggle, the minimap's 1 inch and Sync, or the calibration HUD and what arming calibration puts away. Carries layout and behaviour rules that are invisible in code review; button identity and the rest of the look are in .claude/rules/design-method.md and design-evermist.md.
---

# DM interface identity and layout

Binding rules for the DM-facing interface. The look comes from the dock prototype (v23) the DM
picked; each rule below was settled with them, and most by building the alternative first.

This skill holds layout and behaviour. The look (button identity, tokens, sizes, wells, dividers, colours,
row heights, contrast) is [design-method.md](../../rules/design-method.md) and [design-evermist.md](../../rules/design-evermist.md), loaded with UI code.

## The dock (`dock.js`, `dock.css`)

One dock on the right edge holds every control that is not on the map or the toolbar.

- **It sits OVER the map and never narrows it.** The canvas keeps the whole window; a window
  resize keeps the map where it is.
- **Every rail icon carries its name in text under it**, because a first-time DM read none of the
  icons. Three groups split by dividers: Campaign, Notes and Bestiary (windows), Map settings alone
  (the one map-bound pane), then Music, Sounds, Pictures and Fights. Settings and Help sit at the bottom.
- **The rail is 60px with 12px between items; each button is the whole hit area, and the ONLY
  highlight is a 28px rounded square (radius 6) behind the 18px icon**, so hover and the open tint
  have one shape. The label sits 4px below it, 9.5px on one line trimmed to its capitals
  (`text-box`); Map settings alone breaks onto two lines (`width: min-content`, so it survives
  translation). The open pane's tab tints the indicator and turns icon and label blue; a window open
  outside the rail wears a dot on the indicator's corner (the fight table, the Bestiary and Notes, nothing
  else).
- **Clicking the open tab again closes the pane, leaving the rail.** The rail never hides.
- **One pane at a time.** The dock has no Room tab and no Notes pane: the selected room lives in the Notes window.
- **The open pane and the width persist under `evermist.dockPane` and `evermist.dockWidth`.**
  Never write `evermist.cpPane`: the previous release reads it and would open a panel on a tab
  that no longer exists.
- **The width is dragged on the dock's inner edge**, and stops short of the toolbar. **The toolbar
  is centred on the window, ALWAYS**: no pane, panel or minimap moves it, and only a pane's narrowest
  width may cover it (`_dockMaxW`). The dock carries `zoom: var(--ui-zoom)`, so a pointer delta goes
  through `_rpScreenToStyle()`, never a bare `/ uiZoom`.
- **Hidden in `body.player-mode` and `body.pane-mode`.** A column window shows no dock.
- **Pop-outs** (a colour picker, Custom movement) open to the dock's LEFT, level with the row that
  opened them, in the `.dk-pop` shell.

## Map settings pane (`#dock-pane-scene`, `controlPanel.js`)

Three sections in this order: Grid, Weather and Fog (capital F, deliberate), Rooms and lights. The DM designed it
so a first-time DM reads it without learning icons; these rules bind every section:

1. **A section title carries words, not icons**: at most a frameless "Reset" and a knob switch. The switch is the
   section's on/off (the grid, `#btn-grid`); off leaves its settings at full strength, every one still live. There are no eyes in this pane.
2. **Every group has an 11px dim sub-header**, and a value it shows sits at the sub-header's right in `--g-dim`
   ("31 × 22 squares", "25%"). Kinds (weather, fog theme) show no value.
3. **A pick-one is an icon segment (`cp-seg`) with the names as tooltips**: grid type, line style, thickness 1/2/4,
   the six weathers, the five fog themes (each in its theme's `doorLight` colour, or the token its `icon` names where that is too dark, inactive at 75%). A stored value
   no segment holds (a line width of 7) lights nothing and keeps rendering.
4. **A number is a stepper or a slider, never a scrub field here**: cell size is − value px + beside a grey "Fit
   to map"; opacity is a slider (`.ui-slider`). Each writes the `<input>` the old control drove and fires its event, so the
   app's own handler takes the value.
5. **Colour is five fixed presets and a multicolour square**, 24px, 8px apart, left-aligned; the pick wears the
   blue ring, a colour matching no preset puts it on the multicolour square, which opens `#cp-pop-grid`.
6. **A loaded file with actions of its own is a card** (`.ui-card`, `uiCardHtml`): icon, title, what it holds, a trash that asks through
   `confirmDialog`, and its actions under a divider (Draw rooms keeps `#btn-floorplan`). Clicking the head picks
   another file. With no file the card is the grey load button (`.dk-load`). Module text is campaign storage, so it lives in
   Settings' Campaign group, never here, as a file line (below).
7. **The file card is defined once in `dock.css`**; the switch is the design system's (`.ui-switch`, `uiSwitchHtml`). A frameless button is the tertiary button (`.ui-btn.tertiary`, Two maps wears
   it `dense` with its word).

`#cp-legacy` stays as the back end the pane drives: behaviour code clicks and reads those
elements, and the pane mirrors their state. Keep the colour picker's zoom-safe box reads and
the `width: 0` on a stepper's `input` (`.ui-stepper input`) through any restyle.

## The room in the Notes window (`roomCard.js`)

The room card's module renders into the Notes window's room level; there is no floating card and no Room tab.

- **Name as the header, Delete where Close was**, then the notes below
  it, inside `#notes-window` (`notesPanel.js`), which wears the dock's grey and type. No boxes. A room
  of a map that is not held shows in the same fields and writes by id (`notesRoomPatch`); its Delete is greyed.
- **No corner radius in the tab or on the Effects row.** Corners round on the map by their circles
  (`cornerRound.js`), and the typed radius is the `#corner-field` a double-click on a circle opens.
- **The module dropdown stays on the name field.**
- **A click on the map takes focus off the tab's fields**; the fields stop their own events.
- **The fog state is NOT in the tab.** It is the selected room's own popup on the map (below).
- `refreshRoomPanel()` is the reflection hook. Called from `drawCursor()` and the paths that
  rewrite modes or reset polygons wholesale. **Not** from `setPolygonMode()`, which updates the
  room's popup in place so a rebuild can't steal field focus mid-edit.
- **In two-map mode the selected room lives in a column.** The column reports it to the shell,
  the window edits it, and every edit goes back to that column only through `paneForward`.
- Room labels (`roomPanel.js`): `roomLabelFontPx(zoom)` is screen px and **clamped at both
  ends**. Placement is top-left INSIDE the room via `fitLabelBox()`, which scanline-samples in
  MAP units so the cached anchor is pan-independent. With My seat turned it fits against
  `turnShape(poly)`. `_rpLabelCache` clears per scene.
- Pure kernel (unit-tested): `normalizeRoomFields`, `sanitizeRoomName`, `sanitizeRoomDesc`,
  `ellipsizeToWidth`, `roomLabelFontPx`, `polygonRowSpans`, `cornerInsetAt`, `fitLabelBox`.

## The Notes window (`notesWindow.js`, `notesTree.js`, `notesPanel.js`, `notesWindow.css`)

- **A free window, never a dock pane.** Notes on the rail (right after Campaign) opens and shuts it and wears the dot
  while it is open. The DM moves it by its header and resizes it by its corner; its place, size, tree
  width and hidden tree persist under `evermist.notesWin`, a viewing setting. It opens with no map open, on the
  Campaign map and at launch, and works on an empty library.
- **The header holds hide-tree, back, forward and the breadcrumbs** (the tree's path to what is shown, a crumb
  opens that level, the middle folds into "…" with a list when narrow). The tree sits left, its width dragged on its
  edge: the campaign, groups nested by outline, maps and rooms, a Roads section (only with roads), Factions and Lore. Creatures are not in it: they live in the Bestiary. Section titles are the dock's 14px bold, sentence case.
- **The tree uses the library pattern** (`notesTreeDrag.js`, `notesMapDrop.js`): ⋯ on every row but a section title, Ctrl+R
  renames, every list reorders by drag with a blue line, and rooms and roads group by a hold over a middle. A map
  dropped on a Campaign group moves its card inside the outline. The order is Notes-only (`evermist.notesOrder`) and never
  touches the fog; Ctrl+Z with the tree focused undoes a drop, with no toast.
- **What is shown is a target** `{ kind, id, scene? }`: what the DM picked in the tree or a crumb
  (`notesLevelPick`, `state.js`), else what the selection follows - the Campaign's pick, the selected room, the open
  map. A new room pick, a deselect, a column switch or a scene switch puts the pick back to following.
- **A room pick with the window shut opens it on that room** (`nwFollowPick`): the first time ever small in the map's
  top-left corner, 300 wide, without the tree, as tall as the note needs above the bottom bars; after that where the DM
  left it. Once the DM shuts it (its ×, Esc or the rail), picks leave it shut (`followShut` in `evermist.notesWin`) until Notes on the
  rail opens it. The rail's only Notes mark is the dot while it is open. Grid calibration puts the window away, disables its
  rail button and brings it back after.
- **A note goes through whoever holds the map.** The open map: its live copy. A map in a column: that column's inbox
  (`pane-scene-notes`, `pane-room-patch`), never `paneForward`. A map nobody holds: `sceneStore.updateScene`, a
  room patched by id and `polygons` never reordered. A tree click on a room of a held map selects that column and picks
  the room; on any other map it only shows the note.
- **Every name and note reaches the DOM through `textContent`** and every Delete asks with `confirmDialog`, except a map's, which goes to the Trash with the undo toast. A creature's
  note is its DM `notes`, shown only on its Bestiary page; a creature link, an Appears in row or a search pick opens that page, and New > Monster or NPC opens it in edit mode. Factions and lore live under `evermist.notesEntries`, which the previous release never reads.
- **`#rp-desc` renders inside it**, but its logic stays in `roomCard.js`. Other levels share the title and
  `#np-field`, with the field's own undo. The notes area carries the app's own 8px scrollbar.
- **Notes are always editable and take mentions** (`notesEditor.js`): every field is the editor, with no edit mode. Typing @ opens the
  picker at the caret (arrows, Enter or a click pick; Esc closes only the picker); a name that matches nothing offers Faction, Lore
  and Monster or NPC, and the mention stays. A mention is a label, **blue while its entry exists and red when it does not**
  (`--b-tint`, `--r-tint`); a click opens a blue one and offers the same three kinds on a red one; hovering shows kind and the first
  lines of the note. The editor's `value` is the stored form, its Ctrl+Z is its own, paste is plain text. Its keys and Esc
  are `field.js`'s (design-method.md, "Behaviour").
- **Each note ends with "Appears in"** (`notesAppears.js`): a count and the notes that mention it, folded state kept in `evermist.notesWin`.
- **Hidden in `body.player-mode` and `body.pane-mode`**, and absent from `stage.html`.

## The world map (`worldMap.js`, `worldMapEdit.js`, `worldMap.css`)

A dark layer over the map, opened from `#btn-world` on the rail or M. Its toolbar is the scene's own, with words only on Map, Group, Road and Marker: Select (always leftmost), Map, Group, Road, Marker, a divider, Find. Map is a grey labelled button (plus icon, word), never solid blue, and adds into the picked group or the picked map's group. Group's list holds Rectangle (R), Circle (O), Polygon (P) and its button wears the last pick; Road (L) is its own labelled button, and L takes it on the world map only. Marker (`Party marker - where the party is now`) places or moves the party marker with one click, then returns to Select. Places take no Merge, Cut out or Split and no Straight walls: there is no options row over a place tool. Right-click menus: every row starts with a verb, one action one wording, "..." only before a file window, a key shown on the right; "Ungroup" (Ctrl+Shift+G) removes the outline and keeps the maps. The Brush, the fog
clouds, Reveal all, Reveal outside rooms and Hide all, the Effects tool and Snap are hidden, and the
tool, mode and repair the scene held are put away on opening and given back on closing. The context row hides with
`visibility` so the bar does not move. Find (or Ctrl+F) opens the search (`search.js`, below), which things that do not match dim behind while typing.
One level of name shows at a time: zoomed out only the place plates, zoomed in only the scene names (the split is `WM_SPLIT`, 0.75). A scene is a 110x77 framed print shown only zoomed in, its name a plate inside it at the top left; zoomed out no scene in a place is shown (a grid was built and removed, see the ledger), and a scene with no place is a black diamond with a white rim and its name beside it. Under the prints sits the mist (`worldMist.js`): a drifting veil that clears 90% inside a place, over a backdrop greyed outside the places and 70% in colour inside them, a 20 soft edge. A place's outline is white, 2px (`POLY_LOOK.place`). A place's name is a small black plate inside its top left (`_wmLayoutLabels`, via the room's `fitLabelBox`), blue when picked, boxed in edit colours while edited. Rename is off while its name is hidden, and the backdrop image is set in Settings
(`worldBackground.js`).

- **The TV never changes while it is open.** Its keys are caught at the document in the capture phase,
  and `input.js` stands down on `worldMapOpen`. A field and a dialog keep their own keys.
- **Esc (once no window is open over it), M and the button return to the open scene. With none open they do nothing; with two maps on they close the map.**
- **With two maps on the world map shows a Left and a Right chip** (`worldMapColumns.js`): the active one wears the tint, the other
  is the grey plate of a button over a picture. A double-click fills the active column and closes the map.
- **The Notes window follows the world map's pick** (a group, a road or a map), and works with no scene open.
- **Add a scene adds and never opens**: the open scene and the TV stay as they are.
- **A place is a room-shaped record, and the polygons decide membership.** A scene belongs to the smallest
  outline that holds ALL of its card (rounded corners and curved walls count); one pixel outside takes it
  out. Every move, edit, draw and add ends in `worldAssignAll`, so a scene's `group` follows the geometry.
- **A place is edited by the room's own code**, not a copy of it: `activeShapeList()` answers the places
  while `worldMapOpen`, and `worldMap.js` runs `selectMouseDown` and its kin inside `_wmWithCamera`, which
  lends them the world's camera for one synchronous call. Rounding circles, corner points, Ctrl+drag
  bends, curve handles, the scaling box and Escape's levels are therefore the room's. A change to that code
  must keep working with `worldMapOpen` true, and `pushUndo`, `commitShapeDrag`, `persistShapeEdit` and
  `deleteShapesById` each stand down for the places.
- **The room's overlay canvas rides above the layer** (`body.world #cursor-canvas`) and paints the places,
  so a polygon is drawn at every zoom.
- **Drawing a place is an addition to dragging.** A scene dropped on a loose scene still makes a place, as
  the rectangle that fits both. A group with no place (one made before the world map) gets that
  rectangle on first open, and a scene filed under a place is moved inside it.
- **Scenes are picked together with Shift** (`worldMapPick.js`, rules in `worldPickPlan.js`): Shift-click toggles, a
  Shift-dragged box adds, Ctrl+click as Shift+click, a plain click drops the pick, Esc clears it. A pick is scenes only and moves as one.
- **Settings wears Map settings' parts**: Interface, Campaign, Integrations, each a 14px title
  over 11px sub-headers. Interface is Language (a full-width segment), the Hints and Crystal companion switches (`.ui-swrow`), and "Your seat at the TV" (a segment of four icons,
  a TV with a chair below, above, left, right, never angles or a drawing). There is no fog section.
- **Campaign holds the campaign's storage**: Shrink big maps, Module text, Background picture, Backup, Recently
  deleted. A file with nothing loaded is a grey `.dk-load` button with an icon and a verb in full-colour text, the
  same as Export and Import; never dim text, which reads as disabled. A loaded file is a `.dk-file` line: icon,
  name, a trash that asks first and turns it back into the button; clicking the line picks another file. The
  backdrop has no Size, Opacity or Position: it lands fitted when chosen (`_wbStart`) and keeps what is stored.
  Export wears the pick ("Export 3 maps") and with none picked saves everything; Import is a picker or a .zip
  dropped on the layer (`worldBackup.js`).
- **The Trash is one `.dk-link` line**: name, then the count and a chevron, opening a `.dk-pop` beside the
  dock with each map or track, "N days left" and Restore, "Kept for 30 days" and Empty now. It shows with or without
  sync, reads "Empty" greyed, and "Offline" only while signed in with nothing held here and the Drive unreadable. A replaced map picture comes back from the map's own
  right-click menu on the Campaign map ("Restore previous picture"), never from Settings.
- **Integrations is two list rows** (`.ui-row.flush.still`, the brand's mark as `.ic.logo`), no box: logo, name, status under the name, one button on the right
  (Connect or Disconnect). Google Drive has no Sync now. Claude's Disconnect makes Evermist refuse its calls until
  Connect; the rules line under it stays word for word.
- **The right-click menu is the menu skin** (`.ui-menu`, `components.css`). Delete works on any scene: deleting the open
  one switches the window to the first scene, as it always did.

## Half-shroud

`poly.mode === 'half'` rides the reveal path in `applyPolygonToFog`, erasing to completion,
then repaints fog at `fogHalfAlpha` through the same mask. **Absolute, not subtractive:** a
partial erase can't re-fog ground already clear, i.e. the room the party just left.

- **Flatten the interior on the SCRATCH MASK, not on the fog.** A reveal clears cloud-erosion
  residue with a hard `clearRect`; the repaint can't, and residue in the mask reads as blotchy
  density. Flattening the inset region to white on `_fogScratch` fixes it and keeps the
  feathered edge band.
- `fogHalfAlpha` is a constant 0.5 and the feather is `FOG_FEATHER_RADIUS`, never per-room, never
  in a scene or backup, with no control. The previous release still reads `evermist.fogHalfAlpha` and
  `evermist.fogFeather`, so never write or clear them.
- The Player needs nothing new: the stencil crosses as a PNG and partial alpha propagates.
- **Half is a shape-tools-only paint direction.** The brush paints into a cleared-or-opaque
  fog canvas with no third value, so the row's Half cloud (and `#btn-half`) is absent while the
  brush is picked and a live `tool === 'half'` falls back to `'shroud'` - the highlight moving
  is the DM's only signal, so never make that fallback silent.
- **Reverting this feature requires a data sweep**, not just a code revert. See `axiom:evermist/interface`.

## The fog on the bar, the room's popup and the one system

Three controls, one meaning each (`fogBar.js`, `roomSwitcher.js`). The fog is a cloud, in three
states: struck out is Reveal (green), striped is Half (teal), solid is Hide (purple); the lit one
wears the colour of the room outline it will draw. Reveal all and Hide all wear the struck-out and solid clouds and act now; Reveal outside rooms wears a cloud dashed on
the left and solid behind a wall on the right.

- **Reveal all, Reveal outside rooms and Hide all are three bare clouds on the bar**, after a divider, right after
  Select, Brush and Shape. One click acts on the whole map (`revealAllMap`, `revealOutsideMap`, `hideAllMap`), and undo
  restores it: Reveal all and Hide all set every room too, Reveal outside rooms clears only the ground no room covers and
  leaves each room's fog as it is, and greys on a map with no rooms. They stay in Effects mode. Hovering either previews its result on the DM's map alone (`fogPreview.js`). `#btn-clear-fog` and
  `#btn-fill-fog` stay in Scene control as the hidden back end, not shown.
- **The fog mode is the first thing in the picked tool's row**: the three clouds in a well. It is
  the paint direction and nothing else: a click calls `setPaintDirection`, never changes the tool
  and never touches a room. Half is shapes only and is ABSENT under the Brush. The clouds grey
  while a repair is lit. Select shows no row.
- **A selected room carries its own popup, on the map just above it**: the same three clouds in a
  well (a click sets that room's fog at once; `T` still cycles it, every picked room to the main's next fog), a divider,
  the door as a bare button. It is hidden while the room is dragged, in the players' view and on the world map,
  and `drawCursor` is what places it, inside the map area the open dock leaves (`dockMapInset`), never under the pane. The door button arms Door; Esc or Select ends it and the
  room stays selected. Both map popups (this and the picked effect's) draw at z 106: over the TV card (100) and the first-use hints (105), under every free window (145+).
- **The old trio (`#ctx-rooms`) and its ids are the hidden back end.** Pressed with Select in hand
  and a room selected it still sets that room, which is what the rig clicks.
- **The players' view** (`playersView.js`): holding H, or the minimap's TV button, puts the fog at
  full strength and hides the cursor canvas (outlines and labels), inside a blue frame. Its button
  wears a TV icon, never an eye.

## The repairs

A drawn shape draws a room. Held while it is drawn, Shift merges it into every room it touches,
Alt cuts it out of them, Ctrl splits them (`repairKeys.js`). The keys are read from the press or
release event; the key listeners only feed the outline, a tag by the pointer (Merge green, Cut out
red, Split yellow) and the fog clouds, which grey.

- **Ctrl with Rectangle or Circle splits along the shape's edge**: the part inside becomes a room of
  its own. **Ctrl with Polygon draws an open line**, finished by a double-click, which splits every
  room it crosses (`cutRing`). A shape that touches nothing changes nothing.
- **No row carries a repair icon.** Merge, Cut out, Intersect and Exclude on rooms already drawn are the
  edit row's (below). The hidden Split button arms Ctrl with the Polygon.
- **A shape from a size (Effects) takes no key**: Shift snaps its angle there, and the keys act on
  shapes drawn by hand. An armed repair still applies to it.
- **Alt+drag no longer pans under a shape tool**; the middle button pans. Under Select Alt+drag
  copies, and under any other tool Alt still pans.
- **In two-map mode** a column reports the held key up (`pane-repair-key`) and the clouds grey.
- **Places take no repairs.** The keys stand down while the world map is open.

## Search (`search.js`, `search.css`)

One box from any view: Ctrl+F (not while a text field has focus), the bar's last button (a divider, then Find) or the Campaign's Find. It is a window over a veil (`.ui-over`, `.ui-win`), not its own look: the close beside the field, the large field (`.ui-field.large`), the menus' divider between groups, list rows, one 30px column for a map's thumbnail or a kind's icon, the match bold in its own line's colour in names and note excerpts alike.

- **Empty it lists the 6 most recently opened things** on every view, no Clear; first use says "Type a name or words from a note".
- **Typing lists groups by their own strongest result, ties maps first**; the best match is the first row of the first group, selected, and a result appears once. Five a group; "N more" opens the rest in place and typing again folds it. A note hit shows its words from a whole word.
- **The selected row names its action in blue** (Open, Open and send in Auto, Open map, Show on Campaign, Stat block, Fight table, Pick track, Open picture, Show notes).
- **A map or a room opens by the Manual/Auto rule on every view**: Manual opens it on the DM's screen and the TV waits for Send; Auto asks through `confirmDialog`. The map on the TV wears the green dot and "Live", as a picture on the TV does, and opens without asking.
- **Short text only**: "Nothing matches", "Reading maps, 14 of 40" with a thin bar under the field, "N maps could not be read" with Try again. The footer is "↑↓ to move", "Enter to open".
- **A music track or a picture the search picks is marked blue and scrolled to, never played or shown on the TV.**

## The bottom toolbar

- **Order**: Select, Brush, Room ▾, Effects, a divider, Reveal all, Reveal outside rooms, Hide all, a divider, Find. There is no Fog / Effects switch on the
  screen: Effects is a tool beside Room (below). Every old button id stays, as the hidden back end the new controls drive
  (Merge, Cut out, Split, Door, the fog trio, and `#btn-place-rooms` / `#btn-place-effects` in the hidden `.tb-seg`).
- **Sizes**: a 28px box (34px on screen) around an 18px icon. A chevron stands inside its button; controls sit 8px apart.
- **Each chevron opens Figma's list** (`openBarList`, `shapeMenu.js`): a check on the current pick,
  the icon, the name, the key; the row under the pointer wears the tint; an Effects-only shape is
  greyed in the Room list. A right-click on any control with a chevron opens its list (`menu.js`).
- **A labelled button** (Room, Group, + Map: `.tb-labeled`) is as tall as the others, padding 0 12px, 6px
  between a 16px block icon and a 12px word trimmed to its capitals, so both centre on the button.
- **The Room list holds room shapes only, and the Room button always wears the room shape you draw with.**
  The Effects button has no list: its shapes are the row's shape button and its arrow, Square, Circle, Cone, Line (one square
  wide), Wall (1 ft thick), Ring (a Wall bent into a circle) and Polygon. Line, Wall and Ring take a length alone.
- **Effects' row**: a well (`.fx-track`) of the row's own Select and one button wearing the current effect shape, with the Room
  button's chevron inside it listing all seven shapes and their keys (`openBarList`); the pick in the blue tint, the
  Select lit while it is in hand. A click on the shape arms it at the current size. Then a divider, the material field (glyph,
  name and arrow on one grey field, like the size field) and the size field at the row's 8px gap; with Select in hand the size
  field shows the well's shape at the last size, and a size picked there arms it. **No Snap, Straight walls or repair in this
  row**; they are the edit row's. The effect picker opens above the row (`effectPickerPlan.js`): a "Find a material" field, the
  tabs Damage, Clouds, Terrain and Marks, opening on the picked effect's tab and keeping one size on every tab, and two
  columns filled top to bottom per block. Damage lists the 13 damage types once each as zones, in the DM's order; Clouds
  the clouds of the types with a substance, a blank row, then Fog, Darkness and Smoke; a material off the list (Thunder
  cloud) still draws on a map that holds it; one not built yet is faint, titled "Coming soon", and does nothing. Search runs across every tab,
  each hit under its tab's name, no tab picked. The pick wears the blue tint, no check. **An effect glyph is a line in its
  effect's colour only in the picker's rows**; the bar's Effects button, the row's material field and a placed effect's popup show it
  grey, and the armed shape in the row uses the ordinary blue tint. Ink is centred in its box. The size field steps one grid square (5 ft) by drag, typing, scroll or [ ]; it stops at
  the smallest and the largest that fits the map, and its chevron lists the usual sizes largest first with "By hand" last for the shapes that have it.
- **The map's wheel never leaves the size.** While an effect shape with a size is armed it steps the size and stops at the
  smallest and the map's largest: never "by hand", never the zoom (Ctrl+wheel still zooms). By hand is the size list's or typing's.
- **Snap and Straight walls are icons with no words**, their names in tooltips, and keep their
  state across a mode switch; Straight walls also across a restart (`evermist.straightWalls`). **Never gather toggles into a pill.**
- **Every row sits centred over the bar with no pointer to a tool**: the clouds and brush size with the Brush; with a shape
  the clouds in Fog mode, then Snap and Straight walls; in Effects mode (any tool, Select too) the well, material and
  size; the door fields. Select shows no row, except an open edit's and Effects mode's.
- **A picked effect's popup** (`effectPopup.js`, `#fx-pop`, styled as `#room-fog` and placed over the effect the same way, single
  map only): its material field, whose palette opens over the popup with every material plus Light (picking across
  moves the shape between the light and effects lists, one undo step; the popup changes only the picked effect, the row only the next), and its size field. Size rebuilds a placed effect's outline from its `preset` (Square, Circle, Ring about the
  centre, Cone, Line, Wall along the length from the origin, the width kept), one undo step a change. Any reshape (hand edit,
  box, repair, boolean, Claude's `edit_effect`) deletes `preset`, and an outline that no longer matches it reads the same:
  "By hand" in the size field, greyed. With several effects picked the main wears the room's "1" plate at its top centre.
- **The edit row** (`editRow.js`): while a room's or an effect's edit is open on the single map or in the selected two-map column
  (`editRowPane.js`; never on the Campaign), the row wears the blue mode frame and holds a well of Select (the bar's arrow), Pen and Bend, the pick in the blue tint
  and a held Ctrl lighting Bend; a divider; Split, Merge, Cut out, Intersect, Exclude, the four greyed with "pick one more:
  Shift+click" until a second shape is picked; a divider; Snap and Straight walls; a divider; Done, solid blue. Done, Enter, Esc
  and a press on empty map close the row keeping every pick, and the next Esc or press deselects. Enter with a button or
  field focused is that control's. While a Pen piece or a Polygon is drawn into the edit, Delete takes its last point, Enter
  joins it at three points and Esc drops it first. A single
  click on a room shows no row, only its popup.
- **The bar keeps every tool in Effects mode**, so nothing on it moves: a press on Brush or Room, or a pick in Room's list,
  leaves the mode with that tool in hand. A second press on Brush, Room, Group, Road or Marker puts it down. The Room button
  stays Room, with the room shape and the word, in both modes. The one control that is absent inside a row is Half
  under the Brush.
- **Effects is a switch, the Room button's twin** (`#btn-effects`, `effectsTool.js`): the word and the grey glyph of the
  current material (outline colour from `effectEdgeColor`; Light its own). A picked effect or light outlines in that same colour, never
  a room's gold, no arrow. A click or E turns Effects mode on with the row's Select in hand, never a shape. In the mode the
  bar's Select is not lit, and it, a click on Effects, E, or Esc with Select in hand and nothing picked turn the mode off (Fog,
  Select). A placement ends on the row's Select with the new effect picked.
  It owns its sub-toolbar: while on, the button wears the blue tint of a tool that is on (`.on`), its glyph blue with it,
  and `#context-row` stays up with every tool, Select included. Esc puts an armed effect down (Select; mode and row stay), then
  drops the pick, then leaves the mode.
- **The row wears the mode frame** (`modeFrame.js`, design-evermist.md, "The mode frame"): magenta while it shows the Effects
  controls, blue while an edit is open; the toolbar itself has no frame.
- **Taking a button off a mode's bar means disarming what it held.** An armed mode with no
  button on screen swallows the next shape the DM draws.
- **`#context-row` hides with `visibility`, never `display`**, or the cluster jumps by the row
  plus its gap on every Select.

## The calibration HUD (`gridCalibrate.js`, `#gridcal-hud` in `toolbar.css`)

A floating row over the map, borrowing the app's controls.

- **It carries `position: fixed` + `zoom`**, so `_rpScreenToStyle()` is the only correct way
  to write its `left`/`top`.
- **The count is a `.cp-stepper`** with the unit as its suffix (`.ui-unit`). It does NOT go in
  `#context-row`, which is hidden for the whole of calibration.
- **`pointer-events` sit on the children, never the box.** A box straddling the shape would
  eat the drag that moves it.
- It opens and closes as a popup (`motion.js`), shown only once placed: the placer measures the box every
  frame, so a pan inside the 90ms entry lands a scale's few px off until the next draw places it.

**Arming calibration puts the dock pane, the Notes window and the minimap card away, and gives them back.** The card
hides in both modes (`body.gridcal`, as `body.world` hides it), so the HUD's hint never lands under it. The pane
shuts, **without touching `selectedPolygonId`**, and leaving restores the pane that was open,
unless the DM picked another tab meanwhile. The rail never hides, so that is a real click and
it wins. The Notes window commits its fields on the way out, the same as the deselect path.

## Music and Sounds panes (and Pictures)

Players, not forms: Scene control's field rules do not apply here, and **volume is always a
slider** (`.ui-slider`, `uiSliderHtml`).

- **Music opens on a player**: a round play/pause, the track, level bars, the state line, the
  volume slider. Pause keeps the position. Downloads show on the header's Add: a spinner and «Трек N из M», no bar.
- **Sounds open on their volume slider and a card** naming what plays, with a round stop-all button (grey when
  nothing plays), then the rows. Left click plays one more copy; right click opens its ⋯ menu, whose first row stops it while it plays; ×N and the draining bar stay.
- **One list pattern for Music, Sounds and Pictures** (`libraryList.js`): a "+ Add" word button in the header (never a bare +);
  a ⋯ on the item under the pointer holds Rename, Move to group, Delete; Ctrl+R or a double-click renames in every list (a double-click in Sounds plays one copy), F2 does not; drag reorders with a blue
  line and a hold over another's middle groups the two; a group's ⋯ holds Rename and Ungroup. List anatomy: head = title, a New group icon, a "+ New ..."/"+ Add" word button; under it a "Find a ..." search in every list (Notes too); group headings 14 bold over 12 rows (always at least 2px larger than the rows), no count; ⋯ on hover on every list row with a right-click menu (map shapes, Campaign cards and tables are not lists); the fight list is the same list in a column. A folder-plus button in the header makes an empty group
  at the top with its name open, and Move to group ends with "New group..."; an empty group lives only while the pane is open and is
  never saved. **Right-click on an item or group heading opens its ⋯ menu**; a playing item's menu starts with Stop. Help (`?`) holds the
  version, Licences and What's new in a footer strip; About is not in Settings. A rename changes the shown name, never the file.
- **A pane's search is `uiSearchHtml`'s markup, wired by `uiSearchWire`.**
- **Add from YouTube selects as the Bestiary does** (Windows, below), and a track already
  on disk wears `.ui-tick.done` and an In library chip.
- **Delete is in ⋯, never a per-row icon.** A track, sound or picture goes to the Trash with the undo toast, which
  belongs to Trash actions only.

## Windows

Notes, the Bestiary, the Spell Book and the fight table are free windows. The first three share one shell
(`freeWindow.js`): a header with a list toggle, back/forward, crumbs and close, moved by the header, resized by its
corner, kept 8px inside the app during a drag too, each with its place and size under its own key. The fight table is as
wide as its columns, so it lays itself out, with the same file's drag (`fwDrag`), handles (`fwEdge`) and place (`fwHold`).
Every free window stops left of the rail (`dockFreeRight`), never over it.
Which one is in front, what the rail button, Esc, Alt+Left and Alt+Right do: `design-method.md`, "Behaviour", and `design-evermist.md`, "Behaviour". The open function
raises a window (`FreeWindow.show`, `cbSetOpen`), so a caller never does. Notes following a room pick while open is not raised,
and grid calibration gives the windows back in the order they stood in. The Bestiary switches by its own width (`catalogue.js`:
wide, medium, narrow). A fight row's stat block opens as a copy page in it (`bestiaryCopy.js`). Backup Export and Import are in Settings' Campaign section.

- **A creature's, a hazard's and a spell's page is built by `pageParts.js`** (`design-method.md`, "Reading page"): `combat.css` holds only
  where its parts stand. Words go in already through `t()`: the page is `data-no-i18n`.
- **Every window is made by `uiWinHtml`** (`components.js`; `index.html` holds the same markup, and a test compares the two):
  a screen gives a title, a body and buttons. Over a veil it is `uiOverHtml`, opened and closed by `uiVeilOpen` and
  `uiVeilShut` (`menu.js`), at `w-s` (360, a question or progress), `w-m` (480, a list) or `w-l` (720, a reference); over the
  map it is `free`. Which stands over which is `overlays.css`'s.
- **The title repeats the label of its opening button**, word for word.
- **Selection is Gmail's.** The header never changes. A list's bar (`uiBarHtml`) starts with the
  all/none `.ui-tick`: with nothing ticked it selects what the list shows, with anything ticked
  it clears, and a partial selection shows a dash. The count and the actions take the toolbar
  while anything is ticked (`axiom:evermist/interface`, "Selection follows Gmail").
- **No footer button only closes its window.** A footer exists for an action; the cross closes.
- **Every toast goes in `#sm-toasts`**, built by `toastEl` (`confirmDialog.js`): an icon, the
  message, at most a blue-text action and a close. The stack stands over the toolbar and the row open above it, and is
  placed again as a row opens, shuts or grows (`toolsMoved`). The stack sits above every veil, so the update
  toast stays clickable over any window.
- `.claude/private/design/item-150/` (local, untracked) holds the board the windows were built to.

## Menus

- **Every menu, list and pop-out closes in `menu.js`, never by a listener of its own.** What closes one and what it keeps
  from the map: `design-evermist.md`, "Behaviour".
- **What Esc puts down on the map or the Campaign (a drawing, a tool, a pick, a mode) is a step given to `uiEscSteps`**; the
  order is `escape.js`'s one list, never a handler of its own.
- **An action menu is rows given to `uiMenuOpen`.** The button that opens it is its `owner`, a function, so a second
  press finds it even after a redraw.

## Destructive actions

- **A destructive action is a header icon or sits beside the control it belongs to**, and asks through `confirmDialog` where the loss is not undoable. A delete into the Trash never asks. Room Delete is
  undoable and does not ask; Fog and Grid Reset ask.
- **A dialog that loses data ends on its destructive button**, any other question on primary, and
  Cancel holds the focus.
- The question is the whole warning, so never drop it to save a click.
