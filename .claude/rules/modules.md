---
paths:
  - "src/**"
  - "electron/**"
  - "index.html"
  - "main.js"
  - "preload.js"
---

# Where code lives

Loaded when you work on app code. A new module gets a row here and a line in `docs/architecture/module-map.md`; `test/houseRules.test.js` checks both.

## Module map

| Module | Owns |
|---|---|
| `cursor/cursorPack.js` | The pointer pack: each kind drawn at 1x and 2x and written on `:root` as `--cur-<kind>`, `cursorFor(kind)`, a computed cursor read back to its kind. Loaded alone by `stage.html` and `splash.html` too |
| `cursor/companionLogic.js` | Pure crystal companion kernel: moods, click and shake rules, offsets and edge hop, the morph shapes and springs. |
| `cursor/companionSwitch.js` | Settings' "Crystal companion" switch, stored only when off |
| `cursor/companion.js` | The crystal companion on screen: one small fixed canvas following the pointer while it is in this document, the busy state, the switch passed on to every Player window and column |
| `state.js` | Shared state: fog constants, grid config, fog RAF handles, every dirty flag, and every variable written from more than one subsystem folder |
| `i18n/i18nPlan.js` | Pure interface-language kernel: lookup, `{name}` fill, plural pick. Tested |
| `i18n/ru.js` | The Russian dictionary, keyed by the English text. Data only |
| `i18n/i18n.js` | The interface language: `t()`, the pass that swaps on-screen English, the About switch |
| `render/renderer.js` | PixiJS/WebGL wrapper: the context, the map sprite, the texture pool |
| `render/playerFogShader.js` | The Player's fog shaders. Data only |
| `render/playerFogPass.js` | The Player's fog: one full-screen GPU pass and the textures it samples |
| `render/playerFogWarm.js` | The TV's fog theme programs compiled ahead: in the DM window for the GPU's shared cache, and the TV window's warm-up of the themes it holds |
| `render/playerFogTrans.js` | A fog change on the TV: the order textures, overlapping changes as two layers on their own clocks, the outgoing masks |
| `render/dmFogLayer.js` | The DM's fog: map-sized sprites, crossfade, cloud mask |
| `render/render.js` | Render orchestration: `doRender`, `syncSize`, `scheduleRender`, `drawCursor` |
| `fog/fogClouds.js` | The drifting noise texture, built once and shared |
| `fog/fog.js` | Fog canvases, the blur + cloud pipeline, reveal/hide |
| `fog/fogWholeMap.js` | Reveal all, Hide all and Reveal outside rooms as one undo step each, and the outside preview's mask |
| `fog/fogAnim.js` | Fog on a clock: the drift, the reveal crossfade, the scene cover, the colour ease |
| `fog/fogControls.js` | The fog's door-size fields |
| `fog/fogGeometry.js` | Pure fog geometry kernel. Tested |
| `fog/fogCloudPlan.js` | Pure cloud kernel: tiling noise, its turbulence, one cloud frame's pixels; also the cloud workers' source. Tested |
| `fog/fogTransitionPlan.js` | Pure kernel: which pixels a TV fog change touches, their order, which pixels a change takes from one still running. Tested |
| `fog/fogTheme.js` | The fog theme on a live window: the DM's pick, a map's restore, and the Player taking the theme it is sent |
| `fog/themes/fogThemes.js` | The fog themes' registry and the pure `fogThemeNormalize`. Tested |
| `fog/themes/default.js` | The Default fog theme record: colour, tint, motion, its shader branch. One file per theme: `blood.js`, `toxic.js`, `ice.js` and `fire.js` beside it |
| `fog/fogColor.js` | Pure fog colour kernel: base, tint, the step between two, a scene's settings. Tested |
| `shapes/doorGeometry.js` | Pure door-notch kernel. Tested |
| `rooms/vttPlan.js` | Pure UVTT floor-plan → room-polygon kernel. Tested, dependency-free |
| `rooms/vttHoles.js` | Pure kernel: the free-standing buildings a floor-plan room encloses, as its holes. Tested |
| `fog/lightGeometry.js` | Pure light kernel: a plan's lights and the polygon each starts as. Tested |
| `shapes/roomOps.js` | Pure Join/Trim/Split/Cut kernel, Cut out/Intersect/Exclude on picked shapes, and where a new room goes in the list. Tested |
| `shapes/roomPieces.js` | Pure kernel: a room made of separate pieces linked to its head by uid, its records, the load reconcile, head succession, a Split's separate rooms, a boolean on picked rooms as a plan; `pickedRoomIds()`. Tested |
| `shapes/shapeDetail.js` | Pure kernel: curves, radii and doors across a repair. Tested |
| `shapes/tools.js` | The tool in hand, shared tool state, the click registry |
| `shapes/shapeCommit.js` | A drawn shape into a room, an effect or a repair; the booleans on picked shapes; every refusal |
| `shapes/toolPoly.js` | The Polygon tool: a vertex per click, and the two ways it closes |
| `shapes/repairKeys.js` | Shift, Alt and Ctrl while a shape is drawn: Merge, Cut out, Split; the tag |
| `shapes/presetGeometry.js` | Pure effect-preset kernel: sizes, outlines, labels, a placed preset read back and resized. Tested |
| `shapes/effectArmPlan.js` | Pure kernel: what an effect pick arms, each material's last placed shape and size over its default, the saved memory read back. Tested |
| `shapes/toolPreset.js` | Effect presets: the cursor preview, the wheel and [ ], placing, and each material's remembered shape and size (`evermist.effectArms`) |
| `shapes/toolShapes.js` | The drag-a-shape tools: rectangle, circle, cone |
| `shapes/toolBrush.js` | The fog brush: the queued stroke and the pass that paints it |
| `shapes/toolDoor.js` | The Door tool and its notch in the fog |
| `shapes/toolCut.js` | The Cut tool and the two pieces it leaves |
| `shapes/shapeMarkers.js` | The corner and hole-hatch markers a picked shape's chrome draws |
| `shapes/toolPreview.js` | What a tool draws before it is committed |
| `shapes/shapeHit.js` | Pure hit-test kernel: point-in-room, the smallest room under a point, distance to a wall, where along it. Tested |
| `shapes/shapeSelect.js` | The selection: its levels, hit tests, hole and whole-shape drags, outline drawing |
| `shapes/shapeDelete.js` | Deleting shapes: the picked ones in one undo step, or one room by id with every piece of it (the room card's trash, the Notes tree's Delete) |
| `shapes/shapeEdit.js` | Hand edits on the open shape: corner, wall, bend and curve-handle drags, a corner added or deleted |
| `shapes/openLine.js` | A picked road's chrome (an open line, no closing wall) and the curve-handle markers shared with the closed shapes |
| `shapes/shapeBox.js` | The bounding box, its handles, rotate, scale |
| `shapes/cornerGeometry.js` | Pure corner-rounding kernel: the circle's place, the drag's radius. Tested |
| `shapes/cornerRound.js` | The corner-rounding circles, their drag, label and number field |
| `shapes/shapeClipboard.js` | Copy, paste, duplicate, across scene switches |
| `shapes/shapeContextMenu.js` | The right-click menu on a room, an effect or a light on the map: Copy, Cut, Duplicate, Delete |
| `shapes/shapeMenu.js` | The bar's chevron list: the Shape list, and the one component the Effects shape and size lists use |
| `ui/fogBar.js` | Reveal all and Hide all, and the fog clouds in the tool's row |
| `ui/wheelPlan.js` | Pure wheel kernel: mouse, touchpad or pinch, the zoom a delta is worth, the size steps a scroll adds up to. Tested |
| `ui/effectPickerPlan.js` | Pure effect-picker kernel: the three tabs, every damage type in order, built and coming effects, their glyphs, search across tabs, each row's cell. Tested |
| `ui/sizeField.js` | The one size field: scrub, wheel, typed number, the chevron's list; the Effects row and a picked effect's popup say what each does |
| `ui/effectsRow.js` | Effects row: the well of Select and the shape button with its list, the material button and palette, the size field |
| `ui/effectsTool.js` | The Effects switch on the bar: the way in and out of Effects mode, its material glyph |
| `ui/modeFrame.js` | The mode frame round the row over the toolbar: Effects magenta, an open edit blue; its own small canvas and one program |
| `ui/effectPopup.js` | A picked effect's popup over it: material and size, By hand greyed |
| `ui/editRow.js` | The edit row while a shape's edit is open: the Select, Pen and Bend well, Split and the booleans on the picked, Done; Enter, a held Ctrl, the press on empty map |
| `ui/editRowPane.js` | The edit row in two-map mode: a column's row state reported up, the DM window's row drawn from the selected column's report, each click sent back to it |
| `ui/input.js` | DM mouse/wheel/keyboard, legend. **Drag-drop is in `scenes/dragDrop.js`** |
| `undo.js` | Undo/redo for fog edits |
| `render/effects.js` | Map effects: the `effects` array's model and its meshes, one per program a material draws with |
| `render/weatherPlan.js` | Pure weather kernel: the nine presets, strength over time, puddle and snow levels, ash and sand pile mask (`weatherGroundLeft`, `weatherPileMask`), the fade, a saved id read back. Tested |
| `render/timeOfDayPlan.js` | Pure time-of-day kernel: the four ids, a saved id read back and written, each filter per pixel, the lamp mask, the fade's weights. Tested |
| `render/weatherShader.js` | The weather pass's vertex and fragment shaders, Time of day's grade first. Data only |
| `render/timeOfDay.js` | Time of day on a live window: the pick, its fade, the rooms' glow and lamp textures, the DM's animated map |
| `render/weather.js` | Weather on a map: the meshes under the fog, the fade, the room mask, the push to the TV |
| `render/effectMaterials.js` | One record per material: its colour, and the template steps it lists with their settings (or a flame's ramp and look) |
| `render/effectTemplate.js` | The effect template: one fragment source of steps, each written once and set by uniforms, compiled as one program per base (surface, cloud, flame, pool, rift, stones, spears, blades, smoke); the programs a material draws with |
| `render/effectFlame.js` | The template's flame step, Fire's look, spliced into its source. Data only |
| `render/effectFit.js` | The template fitted to its shape: a figure moved onto a thin shape's band, the effect's light, shadow or stain past the line. Data only |
| `render/effectBolts.js` | The template's lightning step: bolts struck between outline samples, the flash, the edge's light. Data only |
| `render/effectCloud.js` | The template's cloud steps: the body's bumps and churn, faint patches, gas rings, flakes, booms, steam. Data only |
| `render/effectSmoke.js` | The template's smoke base, drawn in place of the cloud's body: lit billows, three layers along the wind, a halo of clumps round the line, wisps past it. Data only |
| `render/effectGround.js` | The template's ground steps: cell layers and their cracks (surface and pool), runes and Acid's pits (surface), Thunder's fissures and the blow that bends the edge (rift). Data only |
| `render/effectPool.js` | The template's pool base steps for Psychic and Poison on the ground (with the cells and cracks of its etched floor): the psychic layer (blot, whirlpools, faces, eyes, mouths), flat bubbles, the low haze. Data only |
| `render/effectWeapon.js` | The template's weapon steps for Bludgeoning and Piercing on the ground: what the three weapon bases share, the stones base (a dust storm with tumbling stones, stones hopping along a thin band) and the spears base (holes, spears striking, blood past the line). Data only |
| `render/effectBlades.js` | The template's blades base for Slashing on the ground: thin cuts, flurries, the giant cut, and the edge cut through before the outline is measured. Data only |
| `render/effectTemplateUniforms.js` | A template material's record into the template's uniforms: its steps, its base's noise reads, zeros for the rest |
| `render/effectShaderKinds.js` | What every effect program shares: the vertex cap, the vertex shader, the fragment prefix; and Area's one-pass shader |
| `render/effectKinds/web.js` | Web's shader, registered in `_FX_KIND_FRAG`. One file per program of its own: the special layers `tentacles.js` and `thorns.js` beside it, drawn over the template. Data only |
| `render/grid.js` | Grid config + render |
| `render/gridCalibrate.js` | The calibration square that fits the grid to the map |
| `scenes/scenes.js` | Fog persistence + scene fade helpers |
| `scenes/sceneList.js` | The list of scenes the app holds: loaded at startup, its thumbnails, the open scene's name in the dock |
| `scenes/trashPlan.js` | Pure Recently deleted kernel: days left, which entries are due, the road ends a map held and which come back on Restore. Tested |
| `scenes/sceneTrash.js` | `evermist-trash`: a deleted map's whole record kept 30 days, its file moved to `userData/trash`, Restore with its road ends, the purge and the start-up reconcile; a deleted music track's entry (in `evermist-trash-tracks` where an old `evermist-trash` lacks the store), its file in `userData/trash/music`; `evermist-trash-more`: a deleted picture whole and a hidden built-in sound; `evermist-trash-kinds`: a deleted fight, monster, faction or lore branch, group or road whole, each kind's Restore registered by its owner |
| `scenes/sceneDelete.js` | The DM's delete and its undo toast, then the map into `sceneTrash.js`; the one "moved to Trash" with its Undo for every other kind, and the message when the disk refuses |
| `scenes/mapImport.js` | Import: accepted kinds, the batch loop, video maps to disk |
| `scenes/exampleMap.js` | The empty Campaign's Open the example: the shipped Example Map added with its plan's rooms, doors, lights and effects, noted in the interface language, the entrance revealed, opened; its lore entry, SRD creatures, fight, pictures and music loops beside it |
| `scenes/sceneSwitch.js` | `switchScene` and each of its steps |
| `scenes/sceneGroups.js` | Group names on scenes; heading order + collapse; the order/group kernel Music, Sounds, Pictures and the fights share (move, hold-to-group, merge, ungroup, new arrivals, a copy under its original, a Trash restore's place, built-in ids). Tested |
| `scenes/editStamps.js` | Pure edit-time kernel: the time each part of a scene, room, effect last changed, from a save's diff, and the uids that match rooms across machines. Tested |
| `scenes/transferPlan.js` | Pure import kernel: per part, which copy of a scene, room, effect, place, road and the backdrop wins. Tested |
| `scenes/sceneStore.js` | IndexedDB read/write, stamping each save |
| `scenes/mapLoader.js` | Image-map loading + progress-bar helpers |
| `scenes/mapConvert.js` | Animated-map shrink at import. `fitInsideBox` tested |
| `render/viewport.js` | Pan/zoom, fit, Sync View, the camera a push carries |
| `render/mapTurn.js` | The seat: the DM map turned in quarter steps, and client ↔ view conversion |
| `render/ping.js` | The ping at a map point, drawn in both views |
| `render/lights.js` | A scene's light polygons: model, seeding from the plan, the outline texture under the fog |
| `player/tvSent.js` | What the TV was last sent (map, fog, view, turn, theme), replayed to a TV that reopens in Manual. Its record kernel tested |
| `player/playerWindow.js` | The Player window: opening, warming, what it gets |
| `player/twoMaps.js` | The Two maps toggle: into two columns from the open map, and back |
| `player/panes.js` | Two-column mode: the columns, the divider, the messages sent to them |
| `player/stageWindow.js` | The two-map Player window, DM side |
| `player/stage.js` | The Player window in two-map mode: a Player in each half, the chasm between |
| `render/fogPreview.js` | The hover preview of Reveal all and Hide all on the DM's map, render-only |
| `render/playersView.js` | The players' view: held H |
| `player/minimap.js` | Minimap render, drag/zoom remote, two-way view sync |
| `player/tvPick.js` | Pure kernel: which screen is the TV, from the display list and the remembered pick. Tested |
| `player/tvFit.js` | Pure kernel: Turn, a scene's turn of the TV picture: the three tiles and the saved form each reads as. Tested |
| `player/tvInch.js` | Pure kernel: 1 inch, the zoom for 1.1-inch squares on a TV of a given size, the sizes TV setup offers, which reported sizes are believable, the per-TV store's key and read. Tested |
| `player/tvControl.js` | Show on TV: the minimap's off, waiting and live states, the pill, TV setup, the help box |
| `player/tvOneInch.js` | 1 inch: the minimap button's press, TV setup's TV size row, the size kept per TV in `evermist.tvSizes` |
| `render/video.js` | Animated-map handling |
| `render/videoDiag.js` | Video diagnostics overlay and disk log |
| `render/display.js` | Display detection |
| `scenes/backup.js` | Zip export, and the module text and fights an import adopts |
| `scenes/importJournal.js` | `evermist-import`: what a running Import overwrote and created, and the undo at start of one a close, quit or reload cut short |
| `scenes/transferImport.js` | Import: a picked or dropped `.zip` merged into the library, the report, and undoing a stopped one |
| `scenes/syncPlan.js` | Pure sync kernel: what goes up, what is new from another computer, which map files the Drive holds or no longer needs, which pulled changes wait for a map or table on screen, the 30-day trash, the first-sync question's counts, the kept map files due. Tested |
| `scenes/syncIndex.js` | `evermist-sync`: each record's content hash as saved here, hashed at save and reconciled at start, the deletion records. Does nothing without a Google client |
| `scenes/syncMerge.js` | The silent merge entry: a record pulled from another computer (a map, a picture, the Campaign, the backdrop, a stored text) applied with Import's plan rules, nothing on screen touched, held while its map, the TV, a column, the fight table or its note is shown, one record per idle slice and each timed |
| `scenes/syncMusicPlan.js` | Pure music-sync kernel: what the folder gained or lost since the last tick, which tracks to fetch, send or remove, the deletions and their 30-day trash, the groups the later edit keeps, the `music` record. Tested |
| `scenes/syncMusic.js` | The music folder through sync: the tick's music part after every map, record and note, the `music` record, tracks in Recently deleted, a track's hash as it lands; the DM's own sounds the same way as `syncSounds` |
| `scenes/sync.js` | Sync's outbox and inbox on the page: the triggers, records and map files up, other computers' changes down, the first-sync rules and its hold until the DM answers, the status line's state |
| `scenes/syncSettings.js` | Settings' Google Drive line: the status line and Connect or Disconnect. The question before a first sync. Shown only with a Google client |
| `scenes/trashPanel.js` | Campaign's Recently deleted line and its pop-out: this computer's maps, tracks, sounds, pictures, fights, monsters, factions, lore, groups and roads plus the Drive's while signed in, days left, Restore and Empty now |
| `scenes/dragDrop.js` | What a file dropped on the DM window becomes |
| `ui/toolbar.js` | DM UI wiring. Calls `initRoomPanel` and `initControlPanel` last |
| `ui/colorPicker.js` | What the colour picker answers (`uiPickerWire`): its square, hue strip and typed code; HSV maths |
| `ui/controlPanel.js` | The dock's Scene control pane over the hidden legacy controls |
| `ui/dock.js` | The dock: the icon rail, the one open pane, its width |
| `ui/seatAlignment.js` | Settings' "Your seat at the TV": a segment of four icons, the laptop map's turn |
| `ui/hints.js` | First-time hints: the callout toast, shown once ever and once per run, and Settings' Hints switch |
| `ui/hintsPlan.js` | Pure hint kernel: when each first-use cue is due, and the count of maps opened. |
| `ui/hintsFirstMap.js` | The first-map hints: reveal, room-reveal, room-edit and repair-keys, each shown from what the DM holds |
| `ui/hintsCues.js` | The first-use cues: the Campaign's Open and Group, Show on TV, Effects, Music, Sounds and the fight table |
| `ui/gpuNotice.js` | The note in the toast stack that the map draws without the graphics card, after the start-up |
| `notes/notesPlan.js` | Pure notes kernel: a notes string cleaned, a restored campaign note merged in, the campaign.json writer and readers, the window's stored place (`evermist.notesWin`). Tested |
| `notes/notesEntriesPlan.js` | Pure rules for factions and lore: a list cleaned, an entry added, renamed, moved, ordered, deleted with its children and merged on restore. Tested |
| `notes/notesTreePlan.js` | Pure rules for the Notes window's tree: groups nested by outline, maps and rooms, roads, factions and lore, the stored order applied, a node's path. Tested |
| `notes/notesOrderPlan.js` | Pure rules for the Notes tree's own order and groups (`evermist.notesOrder`): the cleaner, a list applied with missing items skipped, the moves a drop makes, the per-list merge, an import's remap. Tested |
| `notes/notesPanel.js` | What the Notes window shows and saves: the notes of the campaign, a group, a road, a map, a room, a faction or lore, routed to whoever holds the map |
| `notes/notesEntries.js` | Factions and lore in their own key: read, written and reported when a save fails |
| `notes/notesOrder.js` | The Notes tree's order and groups in `evermist.notesOrder`: read, written list by list, merged from sync or an import |
| `notes/mentionPlan.js` | Pure rules for mentions between notes: the stored form parsed and written, shown names refreshed under the cap, a note's mentions of an id, ids remapped for a transfer import, plain words for search, the group uids. Tested |
| `notes/mentionIndex.js` | What a mention points at: whether its entry exists and its name and note, the @ picker's entries and the ids minted on a pick, the notes that mention an entry, the group uids |
| `notes/notesEditor.js` | The notes editor: a plain-text contenteditable with mention labels, its own undo, paste, the @ picker, create-from-name, the dashed label's menu |
| `notes/linkCard.js` | The card under a link the pointer rests on, on every page and in every note: a record of the Reference whole, anything else by its kind and its note; the same over a fight's condition |
| `notes/notesAppears.js` | The "Appears in" list at the end of every note in the Notes window and of a Bestiary page; a creature row opens its page |
| `notes/notesTree.js` | The Notes window's tree: rows, clicks, keys, menus, the undo of its drops, and New, Rename, Delete and Show on map per kind |
| `notes/notesTreeDrag.js` | The Notes tree on the shared list parts: ⋯ and Move to group, which row may go where, what a drop writes, Notes groups' Rename and Ungroup |
| `notes/notesMapDrop.js` | A map dropped in the Notes tree: its order, its card moved into or out of a Campaign group, two loose maps made a group |
| `notes/notesWindow.js` | The Notes window on the shared shell: open and shut, the first small opening on a room pick, the tree's toggle, Esc, what a shut settles |
| `world/worldMapPlan.js` | Pure world-map kernel: starting layout, polygon geometry and which polygon holds a card, the camera. Tested |
| `world/worldMapStore.js` | Where a scene sits on the world map, its place and its name: the one writer, and a column's inbox for it |
| `world/worldRoadPlan.js` | Pure road kernel: a road cleaned and parsed, its line sampled, an end laid on its scene or place, what deleting, renaming and restoring do to it. Tested |
| `world/worldPartyPlan.js` | Pure party-marker kernel: a record cleaned, the anchor on a card, which map a point lands on, the marker read from a backup. Tested |
| `world/worldPlaces.js` | The places: room-shaped records kept by name, what an undo step holds of them, and the rule that a scene belongs to the outline holding its whole card |
| `world/worldRoads.js` | The roads: open-line records kept by a stored id, undo for them, the ends that follow their scene or place, and the scenes a road holds |
| `world/worldParty.js` | The party marker on the Campaign: its record, its drag onto a map, undo, backup and import |
| `world/worldUndoPlan.js` | Pure Campaign-undo kernel: a step as only the parts one action changed, the plan that brings a side back (a rename as a rename), whether a step's parts changed since. Tested |
| `world/worldUndo.js` | The Campaign's Ctrl+Z: a step open until its action ends, then kept as what it changed; Claude's Campaign steps on the same history, refused when what they touched changed since |
| `world/worldMist.js` | The world map's mist: veil, drifting wisps, masks cut by the places, the backdrop's colour inside them |
| `world/worldBackground.js` | The world map's backdrop: one image from Settings, its place, size and opacity set when it is chosen |
| `world/worldMap.js` | The world map: its layer, camera, opening and closing, and the keys it keeps from the hidden scene |
| `world/worldMapEdit.js` | What the DM does on the world map: pick, drag, drop, rename, find, add |
| `world/worldMapShapes.js` | Drawing a place with the toolbar's tools, and Merge, Cut out and Split on places |
| `world/worldMapRoads.js` | Roads in the world map's layer: the line, its name, the Road tool, delete |
| `world/worldTrash.js` | A Campaign group or road in the Trash: what it held, read before it goes, Restore, and the ones a sync or an import took out |
| `search/searchPlan.js` | Pure search kernel: a query's matches ranked, groups by their strongest result, five a group, a note hit's words, the recent list. Tested |
| `search/searchIndex.js` | What the search finds: entries from app state and cached scene records, and the recent list |
| `search/searchPick.js` | What a pick does per kind; a map or room opens by the Manual/Auto rule |
| `search/search.js` | The search box from any view: its field, rows, keys and the loading and failure lines |
| `world/worldMapColumns.js` | Two maps on the world map: the Left and Right chips, filling the active column, the L or R on a held scene |
| `world/worldMapEmpty.js` | The world map with no scenes: a callout over Add, and the bar's Select-and-Add-only state |
| `world/worldMapOpenBar.js` | The bar over the one picked map: Open, and More for its menu |
| `world/worldMapFan.js` | The hand of cards a place shows zoomed out: its first three maps and a "+N", placed clear of the walls and the plate |
| `world/worldPickPlan.js` | Pure pick kernel: a Shift-click toggled, what a Shift-dragged box touches, what a backup of picked scenes carries. Tested |
| `world/worldMapPick.js` | More than one scene picked on the world map: Shift-click and the Shift-dragged box |
| `world/worldBackup.js` | Settings' Campaign backup: Export the pick or everything, Import from a picker or a dropped .zip |
| `world/worldMapMenu.js` | The right-click menu on the world map: a scene (with Restore previous picture while sync keeps one), a place, or the ground |
| `rooms/roomPanel.js` | Map room labels and the pure geometry that places them |
| `rooms/roomCard.js` | The selected room's fields, in the Notes window |
| `rooms/roomSwitcher.js` | The selected room's clouds and door, on the map above it |
| `rooms/roomLink.js` | Two maps: a column's selected room, reported up and edited from the Notes window |
| `gallery/galleryPlan.js` | Pure gallery kernel: picture size, names, the migration list, the backup list, what a scene's rooms still hold. Tested |
| `gallery/pictureDecode.js` | A file turned into a gallery picture: shrunk, or kept whole if animated or SVG |
| `gallery/galleryStore.js` | The gallery's own IndexedDB: pictures under their id |
| `gallery/galleryMigrate.js` | The pictures rooms used to hold, copied into the gallery once |
| `gallery/gallery.js` | The Gallery pane: the tiles in groups and the DM's order, adding, renaming, removing to the Trash, the backup payload, and the picture on the TV |
| `player/tvPicture.js` | A gallery picture drawn on the TV as two copies side by side, the right turned 180°, Player and two-map shell |
| `player/initiativePanel.js` | The turn order on the TV: a chain at every edge but the DM's, its mist in the map's fog theme, the wave in and out, on a canvas of its own |
| `content/moduleHeadings.js` | Pure: which lines of a module's text are its places' headings, an encounter's threat cut off. Tested |
| `content/moduleText.js` | Module parsing, storage, name-field dropdown |
| `content/moduleTextPanel.js` | The import panel and the name-field dropdown. Parses nothing |
| `content/pdfLayout.js` | Pure PDF reading-order kernel, and a boxed stat block read by its box. Tested, dependency-free |
| `content/bookPages.js` | Pure: a book's rows and lines, and what its own sizes and faces say: text, headings, boxes, furniture. Runs in the extraction process, no `<script>` tag; read through `bookArticles.js` |
| `content/bookTables.js` | Pure: a book's tables by their columns or by the title style learned from them, cells cut into rows by the numbers in the first column. Same process. Tested |
| `content/bookArticles.js` | Pure: a book cut into articles in `entryMarks.js`'s text, their names, kind and level. Same process. Tested |
| `content/pdfExtract.js` | pdf.js in a `utilityProcess`: the text, the fonts' real names, the D&D block layout, the Pathfinder box layout and the articles. No `<script>` tag |
| `ui/confirmDialog.js` | The app's only sanctioned confirmation dialog, and the toast stack with its place over the toolbar and the row above it |
| `ui/icons.js` | Every icon on the DM's screens, one drawing a thing (`uiIcon`), filling index.html's `<i data-icon>` at load; the weather glyphs; Pathfinder's action glyphs |
| `ui/components.js` | The builders of the atoms with inner structure (`components.css` draws them): `uiButton`, `uiButtonHtml`, `uiMenuRow`, `uiMenuRowHtml`, `uiWellItem`, `uiWellHtml`, `uiRow`, `uiRowHtml`, `uiThingHtml`, `uiPillHtml`, `uiFoot`, `uiFootHtml`; a whole window (`uiWinHtml`, `uiOverHtml`) and its parts (`uiHeadHtml`, `uiTitleHtml`, `uiBodyHtml`, `uiSideHtml`, `uiEdgeHtml`), `uiPopHtml`, `uiToastHtml`, `uiSectionHtml`, `uiSubHtml`, `uiNoteHtml`, `uiLabelledHtml`; a menu's box and the mention's tooltip (`uiMenuHtml`, `uiTipHtml`); the dock and what stands in it (`uiDockHtml`, `uiRailHtml`, `uiSecHtml`, `uiHrowHtml`, `uiCardHtml`, `uiPlayerHtml`, `uiLevelHtml`); bars (`uiBarHtml`, `uiToolsHtml`, `uiToolHtml`, `uiCrumbsHtml`); a table's row and what lies on the Campaign (`uiTrowHtml`, `uiMapCardHtml`, `uiPrintHtml`, `uiPinHtml`, `uiPlateHtml`), a drag's parts (`uiGhost`, `uiInsertHtml`, `uiMarqueeHtml`, `uiDropzoneHtml`); `uiEmptyHtml`, `uiStatusHtml`, `uiKeyHtml`, `uiSepHtml`, `uiChevHtml`, `uiTileHtml`, `uiPicHtml`; `uiDisable` and `uiIsDisabled`, and the one guard that keeps a disabled control from acting. |
| `ui/controls.js` | The builders of what is typed into, switched, ticked or dragged: `uiFieldHtml`, `uiSearchHtml`, `uiPickHtml`, `uiSelectHtml`, `uiTextHtml`, `uiEditHtml`, `uiCellHtml`. The common controls, markup and behaviour: `uiSwitchHtml`, `uiSwitchRowHtml`, `uiTickHtml`, `uiSliderHtml`, `uiSwatchHtml`, `uiPickerHtml`, `uiProgressHtml`; a screen says what a value does through `uiSwitchWire`, `uiSliderWire`, `uiSwatchesWire`, and writes one through the `…Set` of each, never `.value =`; `uiPull` is every drag outside the map: past the threshold, out of the window, to the release; `uiTickKeep` keeps the focus over a redraw |
| `ui/pageParts.js` | The builders of a page that is read (a creature, a hazard, a spell): `uiPageHtml`, `uiKvHtml`, `uiPageHeadHtml`, `uiStatHtml`, `uiHeadingHtml`, `uiCtlHtml`, `uiGemsHtml` and `uiGemsSet` |
| `ui/pillFit.js` | The outline of an attack pill that wraps onto rows: pure `uiPillOutline`, and `uiPillFit`, which measures and rounds every one under a root |
| `ui/motionPlan.js` | Pure interface-motion kernel: a surface's origin and shift toward its trigger, its states per kind, a curve read at a moment, a turn-back's time. |
| `ui/motion.js` | Every surface's open and close by its kind and trigger, the turn-back, the hide held until the exit ends, the trigger's glow, `motionOpen`; a list's rows gliding to their new places (`motionRows`) |
| `ui/placePlan.js` | Pure placement kernel: a floating surface on its own side of its anchor, else the other, else pinned inside the 8px margin with a max height; a free window pulled inside. Tested |
| `ui/place.js` | A floating surface placed by the kernel in its own style px, scrolling when capped, and placed again on every window resize while open; a shape's own popup over it on the map (`placeOverShape`); `uiZoom`, how much larger than its own px the interface is drawn |
| `ui/menu.js` | How every menu, list, pop-out and window over a veil closes (an outside press, Esc, the wheel, two maps' columns included), how a window over a veil opens and shuts (`uiVeilOpen`, `uiVeilShut`), and the one builder of action menus |
| `ui/field.js` | Everything typed into: `uiTyping`, the one test for "is the DM typing"; Enter, Esc and leaving; what a screen says about a field (`uiFieldWire`, `uiSearchWire`, `uiNumberWire`, `uiScrubWire`); a list driven by typing; a name typed where it stands (`uiNameEdit`, `uiEditHere`); `uiFieldSettle` before a close |
| `ui/find.js` | The one search by name: `uiFind(query)` tests a name, `uiFindFirst` puts the names that start with it first, `uiFold` is how both compare text. Pure. Tested |
| `ui/escape.js` | What one Esc puts down when no menu, veil, field or free window took it: the one order (`UI_ESC_ORDER`) and the steps each screen gives it (`uiEscSteps`) |
| `ui/about.js` | Help's footer: mark, version, repo, What's new, the Licences popover; Settings' language switch |
| `ui/changelogData.js` | The release list. GENERATED; never edit it |
| `ui/changelog.js` | The What's new panel |
| `ui/updater.js` | Update toast, the update line in Help's footer, restart button |
| `ui/musicPlan.js` | Pure music kernel: link parsing, filenames, the fade curve. Tested |
| `ui/music.js` | The Music pane: the player, track library and playback |
| `ui/libraryPlan.js` | Pure: what Music, Sounds, Pictures and the fights store of their order, names and groups, each key's cleaner, the layouts an upgrade starts from, music's order beside its groups. Tested |
| `ui/libraryList.js` | The parts Music, Sounds, Pictures, the Notes tree and the fight column share: ⋯ menus, drag with the blue line, hold-to-group, edge scroll, rename in place, Ctrl+R, picking several, files dropped on a pane |
| `ui/libraryPane.js` | The controller each library pane and the fight column put over their list: the list drawn from the pane's rows, commit, new group, rename and merge, fold, the pane's undo, several trashed under one toast |
| `ui/musicGroups.js` | The Music pane's library: the DM's order, track names, groups, folding, and the list's calls back |
| `ui/musicDownload.js` | Add music panel |
| `ui/soundList.js` | The built-in sounds: groups, files, names. Data only |
| `ui/soundboard.js` | The Sounds pane: one-shot sounds over the music as rows in groups, built-in and own alike; the card with stop-all; names, order, hidden built-ins |
| `combat/combatPlan.js` | Pure fight kernel: HP sum, order, a row's copy. Tested |
| `combat/gameSystemPlan.js` | Pure game-system kernel: a creature's or fight's system (D&D 5e when it carries none), a record stamped, a fight's system read off its creatures, the pick's cleaner and `evermist.gameSystem`. Tested |
| `combat/gameSystem.js` | Settings' Game system well: the pick kept, carried by backup and sync, and what a pick redraws |
| `combat/initiativePlan.js` | Pure turn-order kernel: the open fight's rows as the TV's slots (every ally, an enemy with an initiative until it is down) and the chain each TV edge lays them in. Tested |
| `combat/fightPlan.js` | Pure: the fight list, its save shape, a backup merge. Tested |
| `combat/attackLine.js` | Pure: attacks read from a stat block. Tested |
| `combat/multiattack.js` | Pure: Multiattack reading. Tested |
| `combat/pf2Strikes.js` | Pure: a Pathfinder 2e creature's strikes as pills: the three bonuses, damage parts by type, the effect. Tested |
| `combat/attackPills.js` | Attack pills and glyphs |
| `combat/pf2Traits.js` | Pure: the Pathfinder 2e trait vocabulary, English and Russian to one key, which traits are creature types. Tested |
| `combat/pf2Adjust.js` | Pure: a Pathfinder 2e creature made elite or weak by the rules, and the name's prefix. Tested |
| `combat/pf2Conditions.js` | Pure: Pathfinder 2e's conditions, valued and plain, a row's values in `condVals`, a chip's text. Tested |
| `combat/bestiaryPlan.js` | Pure bestiary kernel. Tested |
| `combat/difficultyPlan.js` | Pure fight-difficulty kernel: the 2024 XP budgets per character, the enemies' XP, the word against the party, Pathfinder 2e's threat, the party's cleaner and `evermist.party`. Tested |
| `combat/combatTracker.js` | The fight table: saving, row edits, menus, drag, columns, wiring |
| `combat/combatRows.js` | The fight table's rows: the cells, conditions in the Name cell, the row's menu, the Defeated line |
| `combat/combatHead.js` | The fight table's header: the Add creature field, Clean up N, close; the bestiary suggestions the field and a row's Name share |
| `combat/combatStatBlock.js` | Typing into a stat block in edit mode, on an entry's page and a fight row's copy: values, Enter, add and remove, Add line |
| `combat/combatFights.js` | The fight column on the shared list: head, Find a fight, groups, ⋯ and right-click, new, rename, duplicate, delete and switch, its button and edge, the window title; the order in `evermist.fightsLayout` |
| `combat/combatSort.js` | The Init column title that sorts, lit while the rows are out of initiative order and blinking as the order breaks |
| `combat/initiativeTv.js` | The fight table's Start fight / End fight and the slots sent to the TV; only the DM ends a fight |
| `combat/combatFooter.js` | The bar under the fight table: the difficulty and the party (`evermist.party`) at rest, the picked row's name and actions; picking a row |
| `combat/statBlockParse.js` | Pure stat block parser. Tested |
| `combat/statBlockBook.js` | Pure: a book into stat blocks, and the clean-read gate; which system a book or a page reads as. Tested |
| `combat/pf2Parse.js` | Pure: one Pathfinder 2e stat block, pasted, from a book's box, an Archives of Nethys or a pf2.ru page, into a creature record, and its clean-read gate; a hazard's head handed to `pf2Hazard.js`. Tested |
| `combat/pf2Hazard.js` | Pure: one Pathfinder 2e hazard (trap, haunt, environmental) into a record from the same lines, its clean-read gate, its Initiative from Stealth, its strikes with no multiple attack penalty. Tested |
| `combat/pf2EditPlan.js` | Pure: a Pathfinder 2e creature's edit mode, each derived value as a line of text and that text written back in the reader's shape (traits line, saves, AC and HP, a Strike, a rank row, the cost list, the sections). Tested |
| `combat/pf2Book.js` | Pure: a book's Pathfinder 2e boxes or a paste cut into one creature or hazard each, a box's end found by its fonts; the head run `pdfExtract.js` lays boxes out by. Tested |
| `combat/statBlockList.js` | Pure: a site's list page read into each monster's link, name and book (dnd.su, pf2.ru, Archives of Nethys, ttg.club, told apart by structure), which are already in, and the pace between pages. Tested |
| `combat/statBlockImport.js` | A monster page into entries for the import queue, what is already in, and the book import |
| `combat/bestiary.js` | The bestiary, a catalogue window: a creature's columns, filter words, New, copy and paste, export; opens straight on a page (`bestiaryOpenOn`) |
| `combat/spellcasting.js` | Pure: a spellcasting entry read into its lead and groups of spells by level or frequency, and the crystals' keys and counts. Tested |
| `combat/limitedUses.js` | Pure: a limited ability's count read off its name (a day, after a rest), the legendary pool off its section's opening, and their crystals' keys. Tested |
| `combat/entryMarks.js` | Pure: an entry's marks as plain text (counter, action glyph, list, table, a «@» mention token) read into blocks and written back, a counter's key, a two-word name's first mention on a page, an entry moved or turned into another block. Tested |
| `spells/spellPlan.js` | Pure Reference kernel: a spell cleaned, the deletion records (`evermist.spellsGone`), the one `spells` text, two copies merged per spell by the later of edit and deletion; a creature's edition and the spell its label means. Tested |
| `spells/spellParse.js` | Pure: one spell page (dnd.su, next.dnd.su, ttg.club 2014 and 2024, Archives of Nethys, pf2.ru) read into a spell record, and its clean-read gate. Tested |
| `spells/spellPdf.js` | Pure: a PDF book's spells, D&D's by a level line over the casting time and Pathfinder's by a "NAME SPELL n" head, page furniture and headings kept out of their text, and the ones that did not read clean. Tested |
| `spells/spellList.js` | Pure: a site's spell list page read into each spell's link, names and book, told apart by structure. Tested |
| `reference/recordPlan.js` | Pure rules a spell and an article share: a safe uid, the deletion records, two copies merged per record by the later of edit and deletion, the id of a record's book, a deleted book as one Trash row. Tested |
| `reference/articlePlan.js` | Pure: an article cleaned, one book's articles with their deletion records as one text. Tested |
| `reference/recordStore.js` | `recordStore(o)`: one kind of record in a database of its own, with its trash, restore, purge and merge; the spells and the articles are one each |
| `reference/articleStore.js` | `evermist-articles`: rules, tables and chapters of books, their deletion records, a stamp per book, the text sync sends per book and the backup payload |
| `ui/catalogueWindow.js` | A catalogue's window over the free window: its three widths, what each moves and folds, the height of its import queue |
| `reference/articlePage.js` | An article's page, and the text of an article and a spell read and edited block by block with a creature's own editor |
| `reference/ruleTerms.js` | Pure: the conditions, actions and glossary terms a text names, by every form of their names, and a condition's value after it. Tested |
| `reference/ruleLinks.js` | A rule's name in a text as a link, a condition's value in it; pressed, it opens the Reference; the rule a fight's condition is called by |
| `reference/rulePage.js` | Pure: a site's page of rules (next.dnd.su, dnd.su, pf2.ru, Archives of Nethys, ttg.club) into articles, by its structure. Tested |
| `reference/bookParts.js` | Pure: every reader over one book: rooms, monsters, spells, and the articles none of them took; when a book has rooms at all. Tested |
| `reference/bookImport.js` | One book into the app from any window: read, asked about, added as one step with one Undo |
| `reference/loadWindow.js` | The Load text window (a file or links) and the question what of a book to add |
| `reference/pageImport.js` | The queue of pasted links both windows share, whatever their pages hold: a monster, a spell or rules |
| `spells/spellStore.js` | `evermist-spells`: the spells through `recordStore`, their deletion records in `evermist.spellsGone`, the merge sync and a backup go through, the backup payload |
| `spells/spellPage.js` | A spell's page, D&D's and Pathfinder's, read and in edit mode, with Your notes and Appears in; a spell's level and school as a search row names it |
| `spells/spellImport.js` | A page behind a link into a spell, for the queue the windows share; one already in from the same source skipped |
| `spells/spellBook.js` | The Reference, a catalogue window (`evermist.spellBookWin`) over the spells and the articles: columns, filter words, New, Duplicate, Delete, the draft edit mode saves; both read for the search, mentions and creature links |
| `spells/spellLinks.js` | A creature's spell and the Book: a name's click opens the Book beside the Bestiary on that spell (`evermist.spellBookAside`), a spell it lacks dashed and opened as a search with Import |
| `combat/bestiaryPage.js` | A bestiary monster's page, with Your notes and Appears in at the bottom; an NPC without stats keeps it; a caster's spells as rows with crystals, spent on the entry (`evermist.entrySpent`, this computer only) or the fight row (`spent`); a Pathfinder 2e creature's own page |
| `combat/pf2HazardPage.js` | A Pathfinder 2e hazard's page, read and in edit mode: tags, one grid of cards (Notice, Disable, AC, HP, the saves), the description, the lines, Strikes, reactions and actions, routine and reset |
| `combat/entryEditor.js` | An entry's text in edit mode on every monster page: the atoms (counter with its −/+ bar, glyph, link), the «/» menu, the «@» picker on spells and creatures |
| `combat/entryDrag.js` | An entry's ⋮⋮ handle in edit mode: the drag with ghost, fade and blue line across sections, the glide, and the block menu (Turn into, Delete) |
| `combat/pf2Edit.js` | A Pathfinder 2e creature's page in edit mode: the reading page typeable in place, the cost glyph's menu, Add line, Add, Add section, + Rank, the derived values written through `pf2EditPlan.js` |
| `combat/bestiaryCopy.js` | A fight row's copy as a page in the Bestiary window: crumbs, the strip and Save to Bestiary, the pencil, the book to its entry; its notes are the entry's |
| `ui/freeWindow.js` | The shell of Notes, the Bestiary and the Reference: open and shut, header drag, corner resize, 8px inside, the list's edge, back and forward, crumbs that press and fold. For every window: `fwDrag`, `fwEdge` (every resize handle), `fwHold`, `fwEscape`; which free window (those and the fight table) is in front |
| `ui/importQueue.js` | A queue of pasted links, a list link as one job at the site's pace, Stop, Retry, a page dropped while read; each kind passes how a page is read, saved, taken out and named. Tested |
| `ui/catalogue.js` | The catalogue window over that shell, one for the Bestiary and the Reference: list, filter buttons, ticks, sort, import bar and queue, the page with Edit and Done, keys, Esc's steps, the three widths; each passes its columns, cells, filters, words and actions |
| `ui/catalogueMenus.js` | A catalogue window's menus: a filter's list or range, the folded filters, Import, New |
| `combat/bestiaryWindow.js` | The Bestiary's shell (`evermist.bestiaryWin`) and its place beside the fight table |
| `rooms/floorPlan.js` | Floor-plan lookup, the import question, and drawing the rooms |
| `player/player.js` | Player-mode runtime: the loading card, the handshake, resize, pan/zoom |
| `player/playerMap.js` | A map landing on the Player: cover, fog mask, image or video |
| `player/playerMessages.js` | The Player's inbox: one handler per message the DM sends |
| `player/paneRuntime.js` | A column's inbox from the shell |
| `mcp/mcpPlan.js` | Pure Claude-connection kernel: a note appended, a free spot for a place, a fight from the bestiary. Tested |
| `mcp/mcpConnect.js` | Settings' Claude line: Connect hands Claude the extension to install, Disconnect turns the connection off |
| `mcp/mcpGuideText.js` | Plain-language how-to text per topic, as data. |
| `mcp/mcpShared.js` | What every Claude tool group reads: reply shapes, name lookups, a scene's record |
| `mcp/mcpHistory.js` | Claude's own undo: the last 30 steps, and the toast naming each |
| `mcp/mcpMapPlan.js` | Pure rules for Claude changing a map: the fields each part names, the copy before a change, a stored record read and written in the open map's shape. Tested |
| `mcp/mcpMapFilePlan.js` | Pure rules for Claude's tools that touch a map's file: the size line and 4K warning, a copied map's record, a shrunk map's record rescaled. Tested |
| `mcp/mcpMapEdit.js` | `mcpEditMap`: every Claude change to a map, live when the DM has it open, in the store when closed, refused on the TV, in a column or mid-gesture |
| `mcp/mcpFogPlan.js` | Pure rules for Claude's fog tools: a room's fog word, rooms found by name, a rectangle or circle in percent as fog pixels clipped at the map's edge, a fog theme by its name. Tested |
| `mcp/mcpFog.js` | Claude's fog tools: a room's fog, a rectangle or circle revealed or hidden, the whole map, the fog theme |
| `mcp/mcpMeta.js` | Claude's guide and undo_last_change tools |
| `mcp/mcpScenes.js` | Claude's scene tools: find maps on disk, make, copy, rename, move, change and delete a scene |
| `mcp/mcpShrink.js` | Claude's shrink_map: an animated map re-encoded smaller, everything on it rescaled, the file swapped after the save |
| `mcp/mcpNotes.js` | Claude's notes tools |
| `mcp/mcpEntriesPlan.js` | Pure rules for Claude's faction and lore tools: an entry found by name or nesting path, the refusal to make a second one, the delete question, and "@{Name}" resolved to the stored mention and read back. Tested |
| `mcp/mcpEntries.js` | Claude's Notes-window tools: list, create, edit and delete factions and lore (and a blank Bestiary entry), where an entry appears, and the link and read-back every notes write goes through |
| `mcp/mcpWorld.js` | Claude's campaign list and place tools |
| `mcp/mcpWorldMap.js` | Claude's road and backdrop tools |
| `mcp/mcpWorldPlan.js` | Pure rules for the Campaign tools: a group outline, a card spot, a road found by name, the backdrop numbers. Tested |
| `mcp/mcpFights.js` | Claude's fight tools and the bestiary search |
| `mcp/mcpCombatPlan.js` | Pure rules for Claude's fight-row details, the open-fight refusal for them, and a bestiary monster found, replaced, copied and restored. Tested |
| `mcp/mcpGallery.js` | Claude's gallery tools: list, add, rename, delete a picture, its order and groups |
| `mcp/mcpBestiary.js` | Claude's stat block, add, edit, copy, delete and import monster tools |
| `mcp/mcpSpellsPlan.js` | Pure rules for Claude's Reference tools: a spell found by name, a list row, a new spell from fields and a patch checked as an import checks a page, what an undo would erase, the delete and long-list questions. Tested |
| `mcp/mcpSpells.js` | Claude's Reference tools: list, read, add, edit, delete and import spells, through the spell store |
| `mcp/mcpArticlesPlan.js` | Pure rules for Claude's Reference tools: an article found by name, kind and source, a list row, a new one from fields and a patch, the delete and long-import questions. Tested |
| `mcp/mcpArticles.js` | Claude's Reference tools: list, read, add, edit, delete and import articles, through the article store |
| `mcp/mcpSeePlan.js` | Pure map-sight kernel: an area in percent to pixels, the picture's size, the grid's step and labels, a scene's contents read as percent. Tested |
| `mcp/mcpSee.js` | Claude's eyes: view_scene draws a map or an area offscreen with a percent grid and the room outlines, read_scene lists what a map holds |
| `mcp/mcpMusicPlan.js` | Pure rules for Claude's music tools: tracks and groups found by name, the 20-track limit, the delete question. Tested |
| `mcp/mcpMusic.js` | Claude's music library tools: list, add, download, rename, delete tracks, the order and the groups. Never plays |
| `mcp/mcpSoundsPlan.js` | Pure rules for Claude's sound tools and the picture tools' lookups: an item by its shown name, two of one name refused with both named, a group, a position, the delete question. Tested |
| `mcp/mcpSounds.js` | Claude's sound tools: list, add, rename, move, group and delete sounds, built-in and own. Never plays |
| `mcp/mcpRoomsPlan.js` | Pure rules for Claude's room tools: percent points to map pixels, an outline or a cutting line checked, a room found by name and index, an outline replaced with its doors carried. Tested |
| `mcp/mcpRooms.js` | Claude's room tools: draw, edit, delete, Merge, Cut out, Split, and a door added or taken away |
| `mcp/mcpGridPlan.js` | Pure rules for Claude's grid, effect and light tools: a grid crossing in percent to the stored phase, the grid's look checked, an effect's shape from percent or a preset size, one found by index or material. Tested |
| `mcp/mcpGrid.js` | Claude's grid, effect and light tools: the grid fitted and styled, effects and lights made, changed and deleted, lights on or off and from the floor plan |
| `mcp/mcpImportPlan.js` | Pure rules for Claude's import tools: a module entry found by heading, a room filled from one, the replies counting what a floor plan or a zip would change. Tested |
| `mcp/mcpImport.js` | Claude's import tools: a floor plan drawn onto a map, module text loaded and linked to rooms, an export zip merged into the library |
| `mcp/mcpTools.js` | The dispatcher for Claude's tool groups, answered in the DM window |
| `dev/stress.js` | `?stress=1` harness |
| `dev/memProbe.js` | `?memprobe=1` memory probe |

## The main process

One file per subject in `electron/`, each registering its own IPC on require. `main.js` keeps
the windows, the display push and the app lifecycle, and hands every module its paths.

| Module | Owns |
|---|---|
| `electron/videoFiles.js` | An animated map's file on disk, and its move to `userData/trash` and back |
| `electron/music.js` | The music folder as the library, and the downloader that fills it |
| `electron/sounds.js` | The built-in sound files, read for the soundboard, and the IPC for the DM's own in `userData/sounds`: list, read, copy, Trash |
| `electron/soundFiles.js` | Pure: the DM's own sounds folder, files copied in under the 10 MB limit, the read only a bare name passes. Tested |
| `electron/displays.js` | The display list, placing the Player on a screen, switching the TV to a second screen |
| `electron/tvSize.js` | The size a screen reports in its EDID (registry, `/sys/class/drm`, `ioreg`), matched to a display by name and resolution. Tested |
| `electron/screenLog.js` | `screens.log`: the screen lists read in the first ten seconds, one line per change. |
| `electron/floorPlan.js` | The floor plan (`.dd2vtt`, `.uvtt` or `.df2vtt`) sitting beside a map on disk |
| `electron/diagLog.js` | The playback log every window writes to, and its rotation |
| `electron/updates.js` | The update check, download, About's state |
| `electron/macUpdate.js` | The Mac's swap and relaunch |
| `electron/pdfText.js` | PDF text extraction, in a process of its own |
| `electron/backupZip.js` | What goes into a backup zip, and what comes back out |
| `electron/statBlockFetch.js` | A monster or spell page, or a list of them, in a hidden window |
| `electron/pageKind.js` | Pure: a page's drawn signals (stat block, spell) and whether its list facts make it a list, one still loading or a page. Tested |
| `electron/mapScan.js` | Pure: map files found in a folder or the DM's usual folders, a folder's maps listed, and their bytes. Tested |
| `electron/mapFiles.js` | The IPC behind Claude's map tools: the folder search and the map bytes |
| `electron/exampleMap.js` | The Example Map in `sample/`: its map, floor plan, text, pictures and music loops, read for Open the example |
| `electron/fileHash.js` | Pure: a file's SHA-256, streamed. Tested |
| `electron/musicHashes.js` | Pure: each track's content hash kept in `userData/sync/music-hashes.json`, a deleted track moved to `userData/trash/music` and back under a free name, a downloaded track placed under a free name, one deleted elsewhere moved only while it is that content. Tested |
| `electron/syncConfig.js` | The Google client sync signs in with: built in, from the environment, or the `userData/sync/config.json` override; and whether there is one. Tested |
| `electron/syncRemote.js` | Sync's Drive remote over Node http: resumable uploads, paged listings, a 401 refreshed, a full Drive, names and hashes checked on the way back; a map file a sync replaces kept 30 days in `userData/sync/kept`, listed and swapped back on Restore. Tested against the rig's fake Drive |
| `electron/syncAuth.js` | Signing in to sync: Google's desktop OAuth (system browser, loopback, PKCE, state), the refresh token sealed by `safeStorage` or kept in memory, Connect and Disconnect. Tested |
| `electron/mcpBridge.js` | The Claude connection's localhost door, its key, the extension Connect builds, and Disconnect's refusal kept in `userData/claude.json` |
| `electron/mcpConfig.js` | Pure: the Claude extension's manifest. Tested |
| `electron/mcpShim.js` | The stdio MCP server inside the extension: the tool list, each call relayed to the app, which it starts unseen when closed. Run by its test as Claude runs it |

## Load order

Declarations must precede use at init time. All under `src/` except `lib/`, which sits at the
repo root:

```
cursor/cursorPack.js → cursor/companionLogic.js → cursor/companionSwitch.js → cursor/companion.js → i18n/i18nPlan.js → i18n/ru.js → i18n/i18n.js → ui/icons.js → ui/components.js → ui/find.js → ui/controls.js → ui/pageParts.js → ui/pillFit.js → ui/motionPlan.js → ui/placePlan.js → ui/motion.js → ui/place.js → ui/menu.js → ui/field.js → ui/escape.js → lib/pixi.min.js → lib/polygon-clipping.umd.js → render/renderer.js → render/playerFogShader.js → render/playerFogPass.js → render/playerFogWarm.js → render/playerFogTrans.js →
render/dmFogLayer.js → state.js → render/display.js → render/video.js → render/videoDiag.js →
fog/fogGeometry.js → fog/fogCloudPlan.js → fog/fogTransitionPlan.js → fog/fogColor.js → fog/themes/fogThemes.js → fog/themes/default.js → fog/themes/blood.js → fog/themes/toxic.js → fog/themes/ice.js → fog/themes/fire.js → render/weatherPlan.js → render/timeOfDayPlan.js → shapes/doorGeometry.js → shapes/presetGeometry.js → rooms/vttPlan.js → rooms/vttHoles.js → fog/lightGeometry.js →
fog/fogClouds.js → fog/fog.js → fog/fogWholeMap.js → fog/fogAnim.js → fog/fogTheme.js → fog/fogControls.js → shapes/roomOps.js → shapes/roomPieces.js →
shapes/shapeDetail.js → shapes/shapeCommit.js → shapes/toolPoly.js → shapes/repairKeys.js → shapes/toolShapes.js →
shapes/toolPreset.js → shapes/toolBrush.js → shapes/toolDoor.js → shapes/toolCut.js → shapes/shapeMarkers.js →
shapes/toolPreview.js →
shapes/tools.js → shapes/shapeHit.js → shapes/shapeSelect.js → shapes/shapeDelete.js → shapes/shapeEdit.js → shapes/openLine.js → shapes/shapeBox.js → shapes/cornerGeometry.js → shapes/cornerRound.js →
shapes/shapeClipboard.js → shapes/shapeContextMenu.js → scenes/mapLoader.js → scenes/mapConvert.js → undo.js →
scenes/sceneGroups.js → scenes/editStamps.js → scenes/sceneStore.js → scenes/scenes.js → scenes/sceneList.js →
scenes/trashPlan.js → scenes/sceneTrash.js → scenes/sceneDelete.js → scenes/mapImport.js → scenes/exampleMap.js → scenes/sceneSwitch.js →
render/viewport.js → render/mapTurn.js → render/ping.js → player/tvSent.js → player/playerWindow.js → player/panes.js → player/twoMaps.js → player/stageWindow.js →
scenes/transferPlan.js → scenes/backup.js → scenes/importJournal.js → scenes/transferImport.js → scenes/syncPlan.js → scenes/syncMusicPlan.js → scenes/syncIndex.js → scenes/syncMerge.js → scenes/syncMusic.js → scenes/sync.js → scenes/syncSettings.js → scenes/trashPanel.js → render/grid.js → render/effectMaterials.js → shapes/effectArmPlan.js → render/effectShaderKinds.js → render/effectKinds/web.js → render/effectKinds/tentacles.js → render/effectKinds/thorns.js → render/effectFlame.js → render/effectFit.js → render/effectBolts.js → render/effectCloud.js → render/effectSmoke.js → render/effectGround.js → render/effectPool.js → render/effectBlades.js → render/effectWeapon.js → render/effectTemplate.js → render/effectTemplateUniforms.js →
render/effects.js → render/weatherShader.js → render/timeOfDay.js → render/weather.js → render/lights.js → scenes/dragDrop.js → ui/toolbar.js → shapes/shapeMenu.js → ui/fogBar.js → render/fogPreview.js → ui/wheelPlan.js → ui/effectPickerPlan.js → ui/sizeField.js → ui/effectsRow.js → ui/effectsTool.js → ui/modeFrame.js → ui/editRow.js → ui/editRowPane.js → ui/effectPopup.js → player/player.js →
player/playerMap.js → player/playerMessages.js → player/paneRuntime.js → ui/input.js →
dev/stress.js → dev/memProbe.js → render/render.js → render/playersView.js → render/gridCalibrate.js → player/minimap.js → player/tvPick.js → player/tvFit.js → player/tvInch.js → player/tvControl.js → player/tvOneInch.js →
ui/colorPicker.js → ui/controlPanel.js → ui/dock.js → ui/seatAlignment.js → ui/hintsPlan.js → ui/hints.js → ui/hintsFirstMap.js → ui/hintsCues.js → ui/gpuNotice.js → ui/confirmDialog.js → rooms/floorPlan.js →
content/moduleHeadings.js → content/moduleText.js → content/moduleTextPanel.js → notes/notesPlan.js → notes/mentionPlan.js → notes/notesEntriesPlan.js → notes/notesTreePlan.js → notes/notesOrderPlan.js → rooms/roomPanel.js → rooms/roomCard.js →
ui/libraryPlan.js → ui/libraryList.js → ui/libraryPane.js → gallery/galleryPlan.js → gallery/pictureDecode.js → gallery/galleryStore.js → gallery/galleryMigrate.js → gallery/gallery.js → rooms/roomLink.js → rooms/roomSwitcher.js → notes/notesPanel.js → notes/notesEntries.js → notes/notesOrder.js → notes/mentionIndex.js → notes/notesEditor.js → notes/notesAppears.js → notes/notesTree.js → notes/notesTreeDrag.js → notes/notesMapDrop.js → ui/freeWindow.js → notes/notesWindow.js →
world/worldMapPlan.js → world/worldRoadPlan.js → world/worldPartyPlan.js → world/worldUndoPlan.js → world/worldMapStore.js → world/worldPlaces.js → world/worldRoads.js → world/worldParty.js → world/worldUndo.js → world/worldMist.js → world/worldBackground.js → world/worldMap.js → world/worldMapEdit.js → world/worldMapMenu.js → world/worldMapShapes.js → world/worldMapRoads.js → world/worldTrash.js → world/worldMapColumns.js → world/worldMapEmpty.js → world/worldMapOpenBar.js → world/worldMapFan.js → search/searchPlan.js → search/searchIndex.js → search/searchPick.js → search/search.js → world/worldPickPlan.js → world/worldMapPick.js → world/worldBackup.js → player/tvPicture.js → player/initiativePanel.js →
ui/changelogData.js → ui/changelog.js → ui/about.js → ui/updater.js → ui/musicPlan.js →
ui/music.js → ui/musicGroups.js → ui/musicDownload.js → ui/soundList.js → ui/soundboard.js → combat/combatPlan.js → combat/gameSystemPlan.js → combat/initiativePlan.js → combat/fightPlan.js →
combat/multiattack.js → combat/attackLine.js → combat/pf2Strikes.js → combat/attackPills.js → combat/pf2Traits.js → combat/bestiaryPlan.js → combat/pf2Adjust.js → combat/pf2Conditions.js → combat/difficultyPlan.js →
combat/combatStatBlock.js → combat/statBlockParse.js → combat/pf2Parse.js → combat/pf2Hazard.js → combat/pf2EditPlan.js → combat/pf2Book.js → combat/statBlockBook.js →
combat/statBlockList.js → ui/importQueue.js → combat/statBlockImport.js →
combat/spellcasting.js → combat/limitedUses.js → combat/entryMarks.js → combat/bestiaryPage.js → combat/pf2Edit.js → combat/entryEditor.js → combat/entryDrag.js → combat/pf2HazardPage.js → combat/bestiaryCopy.js → ui/catalogueWindow.js → ui/catalogue.js → ui/catalogueMenus.js → combat/bestiaryWindow.js → combat/gameSystem.js → combat/bestiary.js → combat/combatTracker.js → combat/combatRows.js → combat/combatHead.js → combat/combatFights.js → combat/combatSort.js → combat/initiativeTv.js → combat/combatFooter.js →
reference/recordPlan.js → reference/articlePlan.js → reference/recordStore.js → reference/articleStore.js → spells/spellPlan.js → spells/spellParse.js → spells/spellPdf.js → spells/spellList.js → spells/spellStore.js → reference/ruleTerms.js → reference/articlePage.js → reference/ruleLinks.js → notes/linkCard.js → spells/spellPage.js → spells/spellImport.js → reference/rulePage.js → reference/bookParts.js → reference/bookImport.js → reference/loadWindow.js → reference/pageImport.js → spells/spellBook.js → spells/spellLinks.js →
mcp/mcpPlan.js → mcp/mcpCombatPlan.js → mcp/mcpWorldPlan.js → mcp/mcpEntriesPlan.js → mcp/mcpConnect.js → mcp/mcpGuideText.js → mcp/mcpShared.js → mcp/mcpHistory.js → mcp/mcpMapPlan.js → mcp/mcpMapFilePlan.js → mcp/mcpMapEdit.js → mcp/mcpFogPlan.js → mcp/mcpFog.js → mcp/mcpMeta.js → mcp/mcpScenes.js → mcp/mcpShrink.js → mcp/mcpNotes.js → mcp/mcpEntries.js → mcp/mcpWorld.js → mcp/mcpWorldMap.js → mcp/mcpFights.js → mcp/mcpGallery.js → mcp/mcpBestiary.js → mcp/mcpSpellsPlan.js → mcp/mcpSpells.js → mcp/mcpArticlesPlan.js → mcp/mcpArticles.js → mcp/mcpSeePlan.js → mcp/mcpSee.js → mcp/mcpMusicPlan.js → mcp/mcpMusic.js → mcp/mcpSoundsPlan.js → mcp/mcpSounds.js → mcp/mcpRoomsPlan.js → mcp/mcpRooms.js → mcp/mcpGridPlan.js → mcp/mcpGrid.js → mcp/mcpImportPlan.js → mcp/mcpImport.js → mcp/mcpTools.js → inline <script>
```
