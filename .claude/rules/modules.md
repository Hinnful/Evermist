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
| `cursor/companionSwitch.js` | The crystal companion as the app sees it: Settings' switch, stored only when off, the windows it is on, what counts as empty ground under a press |
| `state.js` | Shared state: fog constants, grid config, fog RAF handles, every dirty flag, and every variable written from more than one subsystem folder |
| `ui/which.js` | Which of the app's pages this is: the DM's window, the Player's, or a column of two maps; `paneId` |
| `ui/mode.js` | Which page this is, told to the library before anything is drawn |
| `i18n/i18nPlan.js` | Pure interface-language kernel: lookup, `{name}` fill, plural pick. Tested |
| `i18n/ru.js` | The Russian dictionary, keyed by the English text. Data only |
| `i18n/i18n.js` | The interface language: picks it once at start, `t()`, and tells the library which it speaks |
| `ui/answers.js` | What the app answers the library (`kit.answers`): where a viewing setting is kept, the search and Help, the other pages of two maps |
| `ui/start.js` | The last script: every part's `init` in the order they need each other, and what the page goes through after |
| `render/render.js` | What the map is made of on this page, its frame (`doRender`, the dirty flags, the layers' size) and the marks over it |
| `fog/fog.js` | The open map's fog: what it is made of (the rooms, their doors), when it is built again and shown, reveal and hide, its colour |
| `fog/fogWholeMap.js` | Reveal all, Hide all and Reveal outside rooms, one undo step each with the crossfade and the auto sync |
| `fog/fogAnim.js` | The players' fog on the app's clock: the scene cover and the colour ease across it |
| `fog/fogControls.js` | The fog's door-size fields |
| `fog/fogGeometry.js` | Pure fog geometry kernel. Tested |
| `fog/fogCloudPlan.js` | Pure cloud kernel: tiling noise, its turbulence, one cloud frame's pixels; also the cloud workers' source. Tested |
| `fog/fogTransitionPlan.js` | Pure kernel: which pixels a TV fog change touches, their order, which pixels a change takes from one still running. Tested |
| `fog/fogTheme.js` | The fog theme on a live window: the DM's pick, a map's restore, and the Player taking the theme it is sent |
| `fog/themes/fogThemes.js` | The fog themes' registry: each theme's name, colour, strength and motion, handed to the library once; the pure `fogThemeNormalize`. Tested |
| `fog/themes/default.js` | The Default fog theme as the DM picks it; its look is `kit/tv/looks/default.js`'s. One file per theme: `blood.js`, `toxic.js`, `ice.js` and `fire.js` beside it |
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
| `shapes/toolPreview.js` | What a tool draws before it is committed |
| `shapes/shapeHit.js` | Pure hit-test kernel: point-in-room, the smallest room under a point, distance to a wall, where along it. Tested |
| `shapes/shapeSelect.js` | The selection: its levels, hit tests, hole and whole-shape drags, outline drawing |
| `shapes/shapeDelete.js` | Deleting shapes: the picked ones in one undo step, or one room by id with every piece of it (the room card's trash, the Notes tree's Delete) |
| `shapes/shapeEdit.js` | Hand edits on the open shape: corner, wall, bend and curve-handle drags, a corner added or deleted |
| `shapes/openLine.js` | What the editor shows of a picked road: the line itself, in edit its corners and curve handles |
| `shapes/shapeBox.js` | The bounding box, its handles, rotate, scale |
| `shapes/cornerGeometry.js` | Pure corner-rounding kernel: the circle's place, the drag's radius. Tested |
| `shapes/cornerRound.js` | The corner-rounding circles, their drag, label and number field |
| `shapes/shapeClipboard.js` | Copy, paste, duplicate, across scene switches |
| `shapes/shapeContextMenu.js` | The right-click menu on a room, an effect or a light on the map: Copy, Cut, Duplicate, Delete |
| `shapes/shapeMenu.js` | The bar's Room tool, the Campaign's Group tool, and the list of shapes the arrow opens |
| `ui/fogBar.js` | Reveal all and Hide all, and the fog clouds in the tool's row |
| `ui/wheelPlan.js` | Pure wheel kernel: mouse, touchpad or pinch, the zoom a delta is worth, the size steps a scroll adds up to. Tested |
| `ui/effectPickerPlan.js` | Pure effect-picker kernel: the three tabs, every damage type in order, built and coming effects, their glyphs, search across tabs, each row's cell. Tested |
| `ui/effectsRow.js` | Effects row: the well of Select and the shape button with its list, the material button and palette, the size field |
| `ui/effectsTool.js` | The Effects switch on the bar: the way in and out of Effects mode, its material glyph |
| `ui/effectPopup.js` | A picked effect's popup over it: material and size, By hand greyed |
| `ui/editRow.js` | The edit row while a shape's edit is open: the Select, Pen and Bend well, Split and the booleans on the picked, Done; Enter, a held Ctrl, the press on empty map |
| `ui/editRowPane.js` | The edit row in two-map mode: a column's row state reported up, the DM window's row drawn from the selected column's report, each click sent back to it |
| `ui/input.js` | The tool in hand, and what the mouse, the wheel and the keys mean on the map, in the order they are asked. **Drag-drop is in `scenes/dragDrop.js`** |
| `undo.js` | Undo/redo for fog edits |
| `render/effects.js` | Map effects: the `effects` array's model |
| `render/weatherPlan.js` | Pure weather kernel: the nine presets, strength over time, puddle and snow levels, ash and sand pile mask (`weatherGroundLeft`, `weatherPileMask`), the fade, a saved id read back. Tested |
| `render/timeOfDayPlan.js` | Pure time-of-day kernel: the four ids, a saved id read back and written, each filter per pixel, the lamp mask, the fade's weights. Tested |
| `render/timeOfDay.js` | The open map's time of day: the DM's pick and its push to the TV |
| `render/weather.js` | The open map's weather: the DM's pick, which rooms it stays out of, the push of both to the TV |
| `render/effectMaterials.js` | What an effect can be made of: its name, its place in the picker, what a pick arms. Its look is `kit/map/effectLooks.js`'s |
| `render/grid.js` | When the grid shows and what lights it, how a change is committed, its saved config |
| `render/gridCalibrate.js` | Fitting the grid to the map by hand: the square or the hex the DM drags, its edges, the loupe |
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
| `scenes/mapLoader.js` | A map's image opened from a file, and what the map area shows with no map |
| `scenes/mapProgress.js` | The window of a long job on maps: what it does, how far, which file of how many, Cancel for one that can stop |
| `scenes/mapConvert.js` | An oversized animated map made smaller at import: when, to what size, the Compression setting. `fitInsideBox` tested |
| `render/viewport.js` | Pan/zoom, fit, Sync View, the camera a push carries |
| `render/mapTurn.js` | The seat: the DM map turned in quarter steps, and client ↔ view conversion |
| `render/ping.js` | A ping: when one starts, and the same one told to the TV |
| `render/lights.js` | A map's light polygons: the model, seeding from the floor plan, what the Player is sent |
| `player/tvSent.js` | What the TV was last sent (map, fog, view, turn, theme), replayed to a TV that reopens in Manual. Its record kernel tested |
| `player/playerWindow.js` | The Player window: opening, warming, what it gets |
| `player/twoMaps.js` | The Two maps toggle: into two columns from the open map, and back |
| `player/panes.js` | Two-column mode: the columns, the divider, the messages sent to them |
| `player/stageWindow.js` | The two-map Player window, DM side |
| `player/stage.js` | The two-map Player window: two whole Players side by side and everything that covers both; a page of its own, `stage.html` |
| `render/fogPreview.js` | The hover preview of Reveal all and Hide all on the DM's map, render-only |
| `render/playersView.js` | The players' view: held H |
| `player/minimap.js` | The players' camera as the DM drives it: its place and zoom, both ways, and what the small picture shows of the map |
| `player/tvPick.js` | Pure kernel: which screen is the TV, from the display list and the remembered pick. Tested |
| `player/tvFit.js` | Pure kernel: Turn, a scene's turn of the TV picture: the three tiles and the saved form each reads as. Tested |
| `player/tvInch.js` | Pure kernel: 1 inch, the zoom for 1.1-inch squares on a TV of a given size, the sizes TV setup offers, which reported sizes are believable, the per-TV store's key and read. Tested |
| `player/tvControl.js` | Show on TV: the minimap's off, waiting and live states, the pill, TV setup, the help box |
| `player/tvOneInch.js` | 1 inch: the minimap button's press, TV setup's TV size row, the size kept per TV in `evermist.tvSizes` |
| `render/video.js` | An animated map opened from a file, and what the screen it is shown on changes |
| `render/mapPicturePlan.js` | Pure: how large a map's picture goes to the graphics card, which piece of an animated one the TV holds, whether a card draws at all. Tested |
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
| `scenes/syncSettings.js` | Settings' Google Drive line: its status, how full the Drive is, Connect or Disconnect, the question before a first sync |
| `scenes/trashPanel.js` | Campaign's Recently deleted line and its pop-out: this computer's maps, tracks, sounds, pictures, fights, monsters, factions, lore, groups and roads plus the Drive's while signed in, days left, Restore and Empty now |
| `scenes/dragDrop.js` | What a file dropped on the DM window becomes |
| `ui/toolbar.js` | The bar of tools and the row over it (`updateContextPanels` draws both), and what they set: the paint direction, the repair, the mode, the material, snap, straight walls |
| `ui/dock.js` | Which places the dock's rail holds and how each stands, which pane is open and the width the DM keeps |
| `pages/mapSettingsPane.js` | The dock's Map settings: the grid, weather and fog, rooms and lights, the floor plan |
| `pages/emptyMap.js` | What the DM's window, or a column, says where there is no map |
| `pages/settingsPane.js` | The dock's Settings: Interface, Campaign, Integrations, each block asked of its owner |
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
| `notes/noteLinks.js` | What the app answers the library about the links in its texts: what one leads to, what «@» offers and makes, where a press goes, what its card says |
| `notes/notesAppears.js` | Where the notes name a thing: the rows that end every note and a Bestiary or Reference page, and where a pressed one goes |
| `notes/notesTree.js` | The Notes window's tree: what its rows say, its keys, menus, the undo of its drops, and New, Rename, Delete and Show on map per kind |
| `notes/notesTreeDrag.js` | The Notes tree on the shared list parts: ⋯ and Move to group, which row may go where, what a drop writes, Notes groups' Rename and Ungroup |
| `notes/notesMapDrop.js` | A map dropped in the Notes tree: its order, its card moved into or out of a Campaign group, two loose maps made a group |
| `notes/notesWindow.js` | The Notes window: what opens and shuts it, the first small opening on a room pick, the tree's toggle, what a shut settles |
| `world/worldMapPlan.js` | Pure world-map kernel: starting layout, polygon geometry and which polygon holds a card, the camera. Tested |
| `world/worldMapStore.js` | Where a scene sits on the world map, its place and its name: the one writer, and a column's inbox for it |
| `world/worldRoadPlan.js` | Pure road kernel: a road cleaned and parsed, its line sampled, an end laid on its scene or place, what deleting, renaming and restoring do to it. Tested |
| `world/worldPartyPlan.js` | Pure party-marker kernel: a record cleaned, the anchor on a card, which map a point lands on, the marker read from a backup. Tested |
| `world/worldPlaces.js` | The places: room-shaped records kept by name, what an undo step holds of them, and the rule that a scene belongs to the outline holding its whole card |
| `world/worldRoads.js` | The roads: open-line records kept by a stored id, undo for them, the ends that follow their scene or place, and the scenes a road holds |
| `world/worldParty.js` | The party marker on the Campaign: its record, its drag onto a map, undo, backup and import |
| `world/worldUndoPlan.js` | Pure Campaign-undo kernel: a step as only the parts one action changed, the plan that brings a side back (a rename as a rename), whether a step's parts changed since. Tested |
| `world/worldUndo.js` | The Campaign's Ctrl+Z: a step open until its action ends, then kept as what it changed; Claude's Campaign steps on the same history, refused when what they touched changed since |
| `world/worldBackground.js` | The world map's backdrop: one image from Settings, its place, size and opacity set when it is chosen |
| `world/worldMap.js` | The Campaign on a board: its camera, what lies on it, opening and closing, the keys it keeps from the hidden map |
| `world/worldMapEdit.js` | What the DM does on the world map: pick, drag, drop, rename, find, add |
| `world/worldMapShapes.js` | Drawing a place with the toolbar's tools, and Merge, Cut out and Split on places |
| `world/worldMapRoads.js` | Roads in the world map's layer: the line, its name, the Road tool, delete |
| `world/worldTrash.js` | A Campaign group or road in the Trash: what it held, read before it goes, Restore, and the ones a sync or an import took out |
| `search/searchPlan.js` | Pure search kernel: a query's matches ranked, groups by their strongest result, five a group, a note hit's words, the recent list. Tested |
| `search/searchIndex.js` | What the search finds: entries from app state and cached scene records, and the recent list |
| `search/searchPick.js` | What a pick does per kind; a map or room opens by the Manual/Auto rule |
| `search/search.js` | The search box from any view: its field, rows, keys and the loading and failure lines |
| `world/worldMapColumns.js` | Two maps on the world map: the Left and Right chips, filling the active column, the L or R on a held scene |
| `world/worldMapEmpty.js` | The Campaign with no maps: a call to action in the middle, and the bar and the Notes tab put away what has nothing to act on |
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
| `gallery/galleryStore.js` | The gallery's own IndexedDB: pictures under their id |
| `gallery/galleryMigrate.js` | The pictures rooms used to hold, copied into the gallery once |
| `gallery/gallery.js` | The Pictures library: adding, renaming, the Trash, the order and groups, the backup payload, and the picture on the TV |
| `pages/picturesPane.js` | The dock's Pictures pane; what it shows is `gallery/gallery.js`'s |
| `pages/splash.js` | The boot splash: its bar follows the DM window's start-up steps, and says why the app cannot start |
| `content/moduleHeadings.js` | Pure: which lines of a module's text are its places' headings, an encounter's threat cut off. Tested |
| `content/moduleText.js` | Module parsing, storage, name-field dropdown |
| `content/moduleTextPanel.js` | The import panel and the name-field dropdown. Parses nothing |
| `ui/find.js` | The one search by name: `uiFind(query)` tests a name, `uiFindFirst` puts the names that start with it first, `uiFold` is how both compare text. Pure. Tested |
| `ui/about.js` | Help: the keys, and a footer with what the app is, how its update stands, What's new and the Licences pop-out |
| `ui/changelogData.js` | The release list. GENERATED; never edit it |
| `ui/changelog.js` | The What's new panel |
| `ui/updater.js` | Update toast, the update line in Help's footer, restart button |
| `ui/saveFailed.js` | A write of the DM's data that failed, told once a launch a kind (`uiSaveFailed`) |
| `ui/musicPlan.js` | Pure music kernel: link parsing, filenames, the fade curve. Tested |
| `ui/music.js` | The Music library's tracks and their playback |
| `pages/musicPane.js` | The dock's Music pane; what it shows is `ui/music.js`'s and `ui/musicGroups.js`'s |
| `ui/libraryPlan.js` | Pure: what Music, Sounds, Pictures and the fights store of their order, names and groups, each key's cleaner, the layouts an upgrade starts from, music's order beside its groups. Tested |
| `ui/libraryPane.js` | What Music, Sounds, Pictures and the fights each put between their list (`kit.list`) and the order rules: what it shows, commit, new group, rename with the merge question, fold, the undo, several trashed under one toast |
| `ui/musicGroups.js` | The Music pane's library: the DM's order, track names, groups, folding, and the list's calls back |
| `ui/musicDownload.js` | The Add from YouTube window: a pasted link read, its tracks listed, the ticked ones downloaded |
| `ui/soundList.js` | The built-in sounds: groups, files, names. Data only |
| `ui/soundboard.js` | The Sounds library: one-shot sounds over the music, built-in and own alike: names, order, hidden built-ins |
| `pages/soundsPane.js` | The dock's Sounds pane; what it shows is `ui/soundboard.js`'s |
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
| `combat/combatStatBlock.js` | The stat blocks the fight table and the Bestiary keep: an empty one, a new entry, a row's own copy |
| `combat/combatFights.js` | The fight column on the shared list: head, Find a fight, groups, ⋯ and right-click, new, rename, duplicate, delete and switch, its button and edge, the window title; the order in `evermist.fightsLayout` |
| `combat/combatSort.js` | The Init column title that sorts, lit while the rows are out of initiative order and blinking as the order breaks |
| `combat/initiativeTv.js` | The fight table's Start fight / End fight and the slots sent to the TV; only the DM ends a fight |
| `combat/combatFooter.js` | The bar under the fight table: the difficulty and the party (`evermist.party`) at rest, the picked row's name and actions; picking a row |
| `combat/statBlockParse.js` | Pure stat block parser. Tested |
| `combat/statBlockBook.js` | Pure: a book into stat blocks, and the clean-read gate; which system a book or a page reads as. Tested |
| `combat/pf2Parse.js` | Pure: one Pathfinder 2e stat block, pasted, from a book's box, an Archives of Nethys or a pf2.ru page, into a creature record, and its clean-read gate; a hazard's head handed to `pf2Hazard.js`. Tested |
| `combat/pf2Hazard.js` | Pure: one Pathfinder 2e hazard (trap, haunt, environmental) into a record from the same lines, its clean-read gate, its Initiative from Stealth, its strikes with no multiple attack penalty. Tested |
| `combat/pf2EditPlan.js` | Pure: the lines of a Pathfinder 2e creature's page written back in the reader's shape (traits, saves, AC and HP), and a Strike's and a caster's own text. Tested |
| `combat/pf2Book.js` | Pure: a book's Pathfinder 2e boxes or a paste cut into one creature or hazard each, a box's end found by its fonts; the head run `pdfExtract.js` lays boxes out by. Tested |
| `combat/statBlockList.js` | Pure: a site's list page read into each monster's link, name and book (dnd.su, pf2.ru, Archives of Nethys, ttg.club, told apart by structure), which are already in, and the pace between pages. Tested |
| `combat/statBlockImport.js` | A monster page into entries for the import queue, what is already in, and the book import |
| `combat/bestiary.js` | The bestiary, a catalogue window: a creature's columns, filter words, New, copy and paste, export; opens straight on a page (`bestiaryOpenOn`) |
| `pages/pageNames.js` | What a page's texts name (spells, articles, creatures, rules) and the crystals spent on an entry (`evermist.entrySpent`, this computer only). Data only |
| `pages/creaturePage.js` | The page of a creature, D&D's and Pathfinder's, and of a hazard, as a run of blocks read and typed in one look: its cards, and the typing and presses of every Bestiary page (`creatureWire`) |
| `pages/pageAsks.js` | What a creature's page says and offers as blocks: the words of its headings and lines, what «/» puts on it by system, what a block can become, what its links lead to |
| `pages/pf2Page.js` | Pathfinder's own words on a page: sizes, rarities, costs, labels; Recall Knowledge |
| `pages/fightCopyPage.js` | A fight row's copy as a page in the Bestiary window: crumbs, the strip and Save to Bestiary, the pencil, the book to its entry; its notes are the entry's |
| `combat/spellcasting.js` | Pure: a spellcasting entry read into its lead and groups of spells by level or frequency, and the crystals' keys and counts. Tested |
| `combat/limitedUses.js` | Pure: a limited ability's count read off its name (a day, after a rest), the legendary pool off its section's opening, and their crystals' keys. Tested |
| `combat/entryMarks.js` | Pure: an entry's marks as plain text (counter, action glyph, list, table, a «@» mention token) read into blocks and written back, a counter's key, a two-word name's first mention on a page, an entry moved or turned into another block. Tested |
| `combat/pageMarks.js` | Pure: the text of a page's block: an entry's marks, a counter that carries its key, a state number, a link by its name alone; the same as the old fields store it, and where an action's name ends. Tested |
| `combat/pageCaster.js` | Pure: a D&D caster as levels and rows of spells, and those as the one entry `spellcasting.js` reads. Tested |
| `combat/pagePf2.js` | Pure: a Pathfinder 2e action, Strike, caster and traits line as blocks' text, and read back into the structured record. Tested |
| `combat/pageBlocks.js` | Pure: a creature's or a hazard's record as the blocks of its page, the blocks cut into entries, cards and lines, and each of those as the old fields hold it. Tested |
| `combat/pageSync.js` | Pure: `page`, the blocks a record carries beside its old fields: read, written piece by piece, followed when another writer changed a field, cleaned, an elite or weak row's numbers laid over it. Tested |
| `spells/spellPlan.js` | Pure Reference kernel: a spell cleaned, the deletion records (`evermist.spellsGone`), the one `spells` text, two copies merged per spell by the later of edit and deletion; a creature's edition and the spell its label means. Tested |
| `spells/spellParse.js` | Pure: one spell page (dnd.su, next.dnd.su, ttg.club 2014 and 2024, Archives of Nethys, pf2.ru) read into a spell record, and its clean-read gate. Tested |
| `spells/spellPdf.js` | Pure: a PDF book's spells, D&D's by a level line over the casting time and Pathfinder's by a "NAME SPELL n" head, page furniture and headings kept out of their text, and the ones that did not read clean. Tested |
| `spells/spellList.js` | Pure: a site's spell list page read into each spell's link, names and book, told apart by structure. Tested |
| `reference/recordPlan.js` | Pure rules a spell and an article share: a safe uid, the deletion records, two copies merged per record by the later of edit and deletion, the id of a record's book, a deleted book as one Trash row. Tested |
| `reference/articlePlan.js` | Pure: an article cleaned, one book's articles with their deletion records as one text. Tested |
| `reference/recordStore.js` | `recordStore(o)`: one kind of record in a database of its own, with its trash, restore, purge and merge; the spells and the articles are one each |
| `reference/articleStore.js` | `evermist-articles`: rules, tables and chapters of books, their deletion records, a stamp per book, the text sync sends per book and the backup payload |
| `pages/articlePage.js` | An article's page, and the text of an article and a spell read and edited block by block with a creature's own editor |
| `reference/ruleTerms.js` | Pure: the conditions, actions and glossary terms a text names, by every form of their names, and a condition's value after it. Tested |
| `reference/rulePage.js` | Pure: a site's page of rules (next.dnd.su, dnd.su, pf2.ru, Archives of Nethys, ttg.club) into articles, by its structure. Tested |
| `reference/bookParts.js` | Pure: every reader over one book: rooms, monsters, spells, and the articles none of them took; when a book has rooms at all. Tested |
| `reference/bookImport.js` | One book into the app from any window: read, asked about, added as one step with one Undo |
| `reference/loadWindow.js` | The two windows of an import: Load text, a PDF or links, and what of a read book to add |
| `reference/pageImport.js` | The queue of pasted links both windows share, whatever their pages hold: a monster, a spell or rules |
| `spells/spellStore.js` | `evermist-spells`: the spells through `recordStore`, their deletion records in `evermist.spellsGone`, the merge sync and a backup go through, the backup payload |
| `pages/spellPage.js` | A spell's page, D&D's and Pathfinder's, read and in edit mode, with Your notes and Appears in; a spell's level and school as a search row names it |
| `spells/spellImport.js` | A page behind a link into a spell, for the queue the windows share; one already in from the same source skipped |
| `spells/spellBook.js` | The Reference, a catalogue window (`evermist.spellBookWin`) over the spells and the articles: columns, filter words, New, Duplicate, Delete, the draft edit mode saves; both read for the search, mentions and creature links |
| `spells/spellLinks.js` | A creature's spell and the Book: a name's click opens the Book beside the Bestiary on that spell (`evermist.spellBookAside`), a spell it lacks dashed and opened as a search with Import |
| `combat/entryEditor.js` | What a typed text (`kit.rich`) asks of a spell's or an article's page being edited: what a line can become, where a block may go; what «@» offers on any page |
| `ui/importQueue.js` | A queue of pasted links, a list link as one job at the site's pace, Stop, Retry, a page dropped while read; each kind passes how a page is read, saved, taken out and named. Tested |
| `ui/catalogue.js` | A catalogue in a window of its own (`kit.float`), one for the Bestiary and the Reference: list, filters, ticks, sort, the queue of an import, New, Duplicate, Delete, the page with Edit and Done, keys, Esc's steps |
| `ui/catalogueMenus.js` | A catalogue window's menus: a filter's values or range, the folded filters, Load text's, New's |
| `combat/bestiaryWindow.js` | The Bestiary's window (`evermist.bestiaryWin`) and its place beside the fight table |
| `rooms/floorPlan.js` | Floor-plan lookup, the import question, and drawing the rooms |
| `player/player.js` | The players' screen: fog alone until its first map, the handshake, resize, its own pan and zoom |
| `player/playerMap.js` | A map landing on the Player: cover, fog mask, image or video |
| `player/playerMessages.js` | The Player's inbox: one handler per message the DM sends |
| `player/turnsOnTv.js` | The fight's turn order on the players' screen: what `initiativeTv.js` sends, laid out by `initiativePlan.js`, in the look of the fog under it |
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
| `mcp/mcpSee.js` | Claude's eyes: view_scene has a map or an area drawn off the page (`kit.sheets`) with a percent grid and the rooms' outlines, read_scene lists what a map holds |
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

## The library

`src/kit/`, the one place that draws (`src/kit/CLAUDE.md`). A screen calls `kit` and nothing else of it.

| Module | Owns |
|---|---|
| `kit/kit.js` | `kit`, all a screen is built with: a part is sealed and a string shows as words. Words, buttons and typed values of a page, and `kit.wire`, a page's typing, presses, folds, crystals and links told to the screen by name |
| `kit/speak.js` | The library's words in the app's language (`kit.speak`), and the pass that swaps the English on the page for it |
| `kit/view.js` | `kit.view(place, { show, acts })`: what a screen shows, drawn by changing only what is new; what a control tells the screen (`act`, `does`, `at`); `kit.set` for one named thing; mounts, things with a life of their own |
| `kit/parts.js` | The parts any screen is put together from: what is pressed, picked, typed into, read down, and what holds it (`kit.press`, `kit.well`, `kit.type`, `kit.pick`, `kit.block`, `kit.pane`, `kit.loaded` …) |
| `kit/frame.js` | The app's window as the library sees it: what stands along its edges, its moments (`kit.when`), and what only the app can answer, told once by `kit.answers` |
| `kit/surfaces.js` | What comes up over the page and goes: `kit.menu`, `kit.window` over a veil, `kit.popout` beside a pane, files dropped over a window |
| `kit/windows.js` | What stands in a window over a veil: keys, credits, a card that unfolds, text in points, rows, a bar, a place for a file |
| `kit/windowPicks.js` | What is picked in a window of settings: a value on a wide button, the players' screen three ways round, a number at the line's end |
| `kit/lines.js` | The lines of a pane that stand for one thing each: a loaded file, a way into a pop-out, a joined service, a thing kept for a while; a whole place that takes files |
| `kit/dock.js` | `kit.dock`: the rail of places along the right edge and the one open pane beside it, its motion, its edge and width |
| `kit/list.js` | `kit.list`: a list handed over as facts: headings, rows or tiles, folds, picks, drags, menus, a name typed in place, keys; `kit.library`, `kit.takes`, `kit.sideList` round one |
| `kit/libraryList.js` | The hands of a list: the ⋯ menu, picks, drag with the blue line, hold-to-group, edge scroll, Ctrl+R |
| `kit/table.js` | `kit.table`: a long list as a table that sorts, ticks and picks, drawn a part at a time |
| `kit/tableFilters.js` | What stands over a table: its bar, the filter buttons and their menus, a line for each thing still being read |
| `kit/cellTable.js` | `kit.cellTable`: a table typed in where it stands: titles, one of which sorts, rows picked, dragged and right-clicked, the ones put away folded under them |
| `kit/floatTable.js` | `kit.float` for a window that is such a table: its columns' widths, its height, the list beside it |
| `kit/pickedBar.js` | The bar under that table: a few words at rest, and a picked row's name with what can be done to it |
| `kit/float.js` | `kit.float`: a free window with a list and the page of what was picked, drawn by the window |
| `kit/floatPair.js` | `kit.float` for a window whose list and page the screen draws (Notes) |
| `kit/freeWindow.js` | What every free window goes by: open and shut, header drag, resize handles (`fwEdge`), 8px inside the app, back and forward, crumbs, which one is in front, Esc's one step (`fwEscape`) |
| `kit/readingPage.js` | The parts of a page that is read and typed on: cards, lines, sections, entries, the head with Restore all, the notes under it |
| `kit/richText.js` | An entry's text drawn with its marks, read and in edit: links at a first mention, rules, counters, glyphs, lists, tables, sidebars |
| `kit/rich.js` | `kit.rich`: a text typed with its marks in it, each an atom the caret steps over; Enter and Tab in a list or a table, bold and italic |
| `kit/richTyping.js` | What is typed to get a mark: the «/» menu, the «@» list, a counter's − and +, the bar over picked words |
| `kit/richDrag.js` | The ⋮⋮ handle of an entry on a page being edited: its drag and its menu |
| `kit/richPill.js` | A link opened in such a text: the page of blocks' own open link, with the caret in its name |
| `kit/docText.js` | A page of blocks' text as units, a letter or a mark each one step of the caret; its links as they are drawn; an open link's line; what «/» and «@» ask. Pure. Tested |
| `kit/doc.js` | `kit.doc`: a page as a run of blocks, each drawn by its kind, read and typed in one look |
| `kit/docEdit.js` | What is typed on it: the caret across blocks, Enter, Backspace, bold and italic, the page's own undo |
| `kit/docPill.js` | A link opened on it: one line of text with its crystals and its number as letters |
| `kit/docMenu.js` | «/» and «@» on it: one menu at the caret, and what each row puts there |
| `kit/docPick.js` | Presses on it, several blocks picked at once, copy, cut and paste |
| `kit/docDrag.js` | The handle of a block: its drag and its menu |
| `kit/note.js` | `kit.noteField`: a note, plain words with links in them, its undo, and the rows that end it («Appears in») |
| `kit/linkPick.js` | The list «@» opens at the caret, in a note and in a text with marks alike |
| `kit/linkCard.js` | The card under a link the pointer rests on, one for every link; what it says is the app's (`links.card`) |
| `kit/toolBar.js` | `kit.toolBar`: the bar of tools and the row over it; a group, a number of a tool's own, the size field |
| `kit/toolList.js` | A tool that stands for several: it wears the last picked, and its arrow opens their list |
| `kit/tilePicker.js` | A picker of many small things: a find field, tabs, tiles in columns, one size on every tab |
| `kit/modeFrame.js` | The frame round a row that says a mode: a nebula on a small canvas of its own, magenta or blue |
| `kit/shapeBar.js` | A bar of controls just over the shape it is for, and the frame round the whole map while it is shown as others see it |
| `kit/onMap.js` | A small thing standing on the map beside what it is about: a bar by the fitting square, a number by a corner |
| `kit/toast.js` | The toast stack and its place clear of everything under it (`toastPlace`), `kit.toast`, `kit.passing`, `kit.notice` |
| `kit/callout.js` | `kit.callout`: a title, a line and one button beside what they speak of, with an arrow at it |
| `kit/confirmDialog.js` | The app's only question and message (`kit.ask`, `kit.say`, `kit.failed`), one at a time |
| `kit/typeList.js` | `kit.typeList`: names offered under a field as it is typed in |
| `kit/startCard.js` | The card the app starts under, and what it says when it cannot start |
| `kit/sound.js` | What a screen plays: `kit.track`, one long file faded into the next, `kit.sounds`, short ones over each other, `kit.player`, the card of either |
| `kit/picture.js` | `kit.pictures`: a file made into a picture to keep, and a kept one's address |
| `kit/ink.js` | A canvas to draw on, and a value of `values.css` as a colour for it |
| `kit/sheet.js` | `kit.sheets`: a picture drawn away from the page, with outlines, names and a ruled grid over it |
| `kit/pages.js` | The app's other pages: a window of its own on the TV, a page in a frame beside this one |
| `kit/pagesPair.js` | Two pages of the app side by side, each in a frame: the DM's two maps with a line to drag, the players' two with the chasm |
| `kit/minimap.js` | The players' screen drawn small in a corner, its picture dragged and turned by the wheel, the buttons over it |
| `kit/pageWide.js` | What is the whole page's: a key heard anywhere, a dropped file, the page's name, a readout over everything |
| `kit/hands.js` | What the DM's hands hold: the keys that change what the mouse does, and whether the pointer is over this page |
| `kit/pointers.js` | The app's pointers: each kind drawn at 1x and 2x and written on `:root` as `--cur-<kind>`; `cursorFor(kind)`. First on every page |
| `kit/companion.js` | The crystal companion on screen: one small canvas following the pointer while it is in this document |
| `kit/companionPlan.js` | The crystal companion with no page: its moods, where it hovers, the shape it morphs to, its springs |
| `kit/seal.js` | The library's last script: `kit` is frozen |
| `kit/components.js` | The builders of the components with inner structure, drawn by `components.css`: buttons, menu rows, wells, rows, things and pills, a window and its parts, a pop-out, a toast, a card, the dock's pieces; `uiDisable` and its guard |
| `kit/controls.js` | What is typed into, switched, ticked or dragged: its markup and what a press, a key and a drag do; `uiPull`, every drag that is not the map's, and Esc in it |
| `kit/pageParts.js` | The builders of a page that is read: its head, cards, headings, lines, crystals |
| `kit/icons.js` | Every icon, one drawing a thing (`uiIcon`); the weather glyphs; Pathfinder's action glyphs |
| `kit/colorPicker.js` | What the colour picker answers: its square, hue strip and typed code; HSV maths |
| `kit/pillFit.js` | `kit.pill` and `kit.pills`, several parts said as one; the outline of one that wraps onto rows, pure `uiPillOutline`, and `uiPillFit`, which measures and rounds each. Tested |
| `kit/motionPlan.js` | Pure motion kernel: a surface's origin and shift toward its trigger, its states per kind, a curve read at a moment, a turn-back's time |
| `kit/motion.js` | Every surface's open and close by its kind and trigger, the turn-back, the hide held until the exit ends, `motionOpen`; rows gliding to new places (`motionRows`) |
| `kit/placePlan.js` | Pure placement kernel: a floating surface on its own side of its anchor, else the other, else pinned inside the margin. Tested |
| `kit/place.js` | A floating surface placed by the kernel, scrolling when capped, placed again on a resize; a shape's own popup (`placeOverShape`); `uiZoom` |
| `kit/menu.js` | How every menu, list, pop-out and window over a veil closes (an outside press, Esc, the wheel, two maps' columns included), how a window over a veil opens, and the builder of action menus |
| `kit/field.js` | Everything typed into: `uiTyping`, the one test for "is the DM typing"; Enter, Esc and leaving; a name typed where it stands; `uiFieldSettle` before a close |
| `kit/escape.js` | What one Esc puts down when no menu, veil, field or free window took it: the one order (`UI_ESC_ORDER`) |
| `kit/board.js` | `kit.board`: a board over the map, panned and zoomed by a camera it is handed, that says what the pointer is on; its bar, chips and callout |
| `kit/boardThings.js` | What lies on a board: a region's plate and hand of cards, a map's print or diamond, a road, the flag; each keeps its element, so it glides |
| `kit/boardMist.js` | The mist over a board's picture, thinned inside its regions |
| `kit/mapLayers.js` | `kit.map`'s place on the page and the flat layers over its picture, all of one size; the pointer it wears |
| `kit/mapHands.js` | The DM's hands over the map as facts: a press, a move, the wheel, a key; Esc's steps there |
| `kit/marks.js` | `kit.marks`: what the DM sees over the map: a tool's preview, outlines with corners and handles, doors, names, a measure, the fitting square |
| `kit/gridLines.js` | The grid's lines and their light at the edge of an effect or a light |
| `kit/mapPing.js` | A ping's light at a point of the map, sized by the window |
| `kit/areas.js` | `kit.areas`: areas joined, cut and crossed (lib/polygon-clipping) |

### The map it draws

`src/kit/map/`: the app hands it facts once in `initMap` (`render/render.js`); `kit.map`, `kit.fog`, `kit.effects`, `kit.sky`.

| Module | Owns |
|---|---|
| `kit/map/stage.js` | What the map is drawn on: the WebGL canvas, its layers one on another, the map's picture, the one clock |
| `kit/map/film.js` | An animated map's film, kept playing: in the page on the DM's screen, a texture on the players' |
| `kit/map/filmShrink.js` | An animated map's film played once and recorded again smaller |
| `kit/map/fogSheet.js` | The fog as pictures: the brush's layer, every shape and door laid on it, the soft mask both screens show |
| `kit/map/fogClouds.js` | The noise the fog drifts: its frames, built in workers, and the canvas they are blended on |
| `kit/map/fogMotion.js` | The fog's own motion: its clouds' drift, and the DM's mask going from what it was to what it is |
| `kit/map/fogShade.js` | The DM's fog on the screen: hidden ground greyed by a filter, the clouds while the DM looks as the players do |
| `kit/map/lightGlow.js` | The lit ground as one shape, light pooled along the inside of its edge |
| `kit/map/dayLight.js` | Time of day over the map: its fade, the rooms' glow and lamp mask, a film's filter |
| `kit/map/weather.js` | Weather between the picture and the fog: its mesh, the outgoing one's fade, the mask of roofs |
| `kit/map/weatherShader.js` | The weather pass's vertex and fragment shaders, Time of day's grade first. Data only |
| `kit/map/effects.js` | Effects drawn over their shapes: one mesh a program, the warm-up that compiles each once |
| `kit/map/effectLooks.js` | How each effect looks, by its name: its glyph and the template steps it is drawn with |
| `kit/map/covers.js` | What lies over the whole map for a moment: the dimming, the players' cover, the card where there is no map |
| `kit/map/probe.js` | `kit.probe`: what the map holds and how its film is doing, as numbers, for the runs that watch the app |
| `kit/map/effectTemplate.js` | The effect template: one fragment source of steps, each written once and set by uniforms, compiled as one program per base (surface, cloud, flame, pool, rift, stones, spears, blades, smoke); the programs a material draws with |
| `kit/map/effectFlame.js` | The template's flame step, Fire's look, spliced into its source. Data only |
| `kit/map/effectFit.js` | The template fitted to its shape: a figure moved onto a thin shape's band, the effect's light, shadow or stain past the line. Data only |
| `kit/map/effectBolts.js` | The template's lightning step: bolts struck between outline samples, the flash, the edge's light. Data only |
| `kit/map/effectCloud.js` | The template's cloud steps: the body's bumps and churn, faint patches, gas rings, flakes, booms, steam. Data only |
| `kit/map/effectSmoke.js` | The template's smoke base, drawn in place of the cloud's body: lit billows, three layers along the wind, a halo of clumps round the line, wisps past it. Data only |
| `kit/map/effectGround.js` | The template's ground steps: cell layers and their cracks (surface and pool), runes and Acid's pits (surface), Thunder's fissures and the blow that bends the edge (rift). Data only |
| `kit/map/effectPool.js` | The template's pool base steps for Psychic and Poison on the ground (with the cells and cracks of its etched floor): the psychic layer (blot, whirlpools, faces, eyes, mouths), flat bubbles, the low haze. Data only |
| `kit/map/effectWeapon.js` | The template's weapon steps for Bludgeoning and Piercing on the ground: what the three weapon bases share, the stones base (a dust storm with tumbling stones, stones hopping along a thin band) and the spears base (holes, spears striking, blood past the line). Data only |
| `kit/map/effectBlades.js` | The template's blades base for Slashing on the ground: thin cuts, flurries, the giant cut, and the edge cut through before the outline is measured. Data only |
| `kit/map/effectTemplateUniforms.js` | A template material's record into the template's uniforms: its steps, its base's noise reads, zeros for the rest |
| `kit/map/effectShaderKinds.js` | What every effect program shares: the vertex cap, the vertex shader, the fragment prefix; and Area's one-pass shader |
| `kit/map/effectKinds/web.js` | Web's shader, registered in `_FX_KIND_FRAG`. One file per program of its own: the special layers `tentacles.js` and `thorns.js` beside it, drawn over the template. Data only |

### The players' screen

`src/kit/tv/`: what reaches the TV. The app sends it facts (`kit.tv`); `stage.html` loads the few it needs.

| Module | Owns |
|---|---|
| `kit/tv/screen.js` | The players' screen as a page: the map that follows the camera sent to it, the grid under the fog, fog alone while there is no map, a graphics card that went away, its own full screen |
| `kit/tv/fogSource.js` | The players' fog shaders. Data only |
| `kit/tv/fogPass.js` | The players' fog: one full-screen GPU pass and the textures it samples |
| `kit/tv/fogFrame.js` | That fog on one frame: every number the pass reads, where its clouds are held through a change of maps, and the clouds alone before the first |
| `kit/tv/fogChange.js` | A fog change on the TV: the order textures, overlapping changes as two layers on their own clocks, the outgoing masks |
| `kit/tv/fogWarm.js` | The fogs' programs compiled in the TV's own window ahead of its first map, and the warm-up that draws the ones it holds |
| `kit/tv/looks.js` | How each of the players' fogs is drawn, a record a file in `looks/`: its edge, its own fragment code, how it opens and closes |
| `kit/tv/looks/default.js` | The Default fog's look. One file per fog: `blood.js`, `toxic.js`, `ice.js` and `fire.js` beside it |
| `kit/tv/chasm.js` | The dark between the players' two maps: the blue over each edge, the embers, the seam |
| `kit/tv/picture.js` | A picture shown to both sides of the table: two copies over the dimmed map, the right turned for the far side |
| `kit/tv/turns.js` | The turn order on the players' screen: a chain of names along its edges over a mist in the look of the map's fog, on a canvas of its own |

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
| `electron/pdfExtract.js` | pdf.js in a `utilityProcess`: the text, the fonts' real names, the D&D block layout, the Pathfinder box layout and the articles. Forked by `pdfText.js` |
| `electron/pdfLayout.js` | Pure PDF reading-order kernel, and a boxed stat block read by its box. Tested, dependency-free |
| `electron/bookPages.js` | Pure: a book's rows and lines, and what its own sizes and faces say: text, headings, boxes, furniture. Runs in the extraction process; read through `bookArticles.js` |
| `electron/bookTables.js` | Pure: a book's tables by their columns or by the title style learned from them, cells cut into rows by the numbers in the first column. Same process. Tested |
| `electron/bookArticles.js` | Pure: a book cut into articles in `entryMarks.js`'s text, their names, kind and level. Same process. Tested |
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
ui/which.js → kit/pointers.js → cursor/companionSwitch.js → i18n/i18nPlan.js → i18n/ru.js → kit/icons.js →
kit/components.js → ui/find.js → kit/controls.js → kit/pageParts.js → kit/kit.js → kit/speak.js → kit/view.js →
kit/parts.js → kit/frame.js → kit/pillFit.js → kit/motionPlan.js → kit/placePlan.js → kit/motion.js →
kit/place.js → kit/menu.js → kit/field.js → kit/escape.js → kit/colorPicker.js → kit/confirmDialog.js →
kit/libraryList.js → kit/freeWindow.js → kit/richText.js → kit/rich.js → kit/richTyping.js → kit/richDrag.js →
kit/richPill.js → kit/docText.js → kit/doc.js → kit/docEdit.js → kit/docPill.js → kit/docMenu.js → kit/docPick.js →
kit/docDrag.js → kit/readingPage.js → kit/surfaces.js → kit/callout.js → kit/toast.js → kit/windows.js → kit/typeList.js →
kit/sheet.js → kit/pageWide.js → kit/lines.js → kit/dock.js → kit/list.js → kit/table.js → kit/tableFilters.js →
kit/float.js → kit/floatPair.js → kit/cellTable.js → kit/pickedBar.js → kit/floatTable.js → kit/linkPick.js →
kit/note.js → kit/linkCard.js → kit/sound.js → kit/picture.js → kit/ink.js → kit/mapLayers.js → kit/gridLines.js →
kit/marks.js → kit/mapPing.js → kit/map/covers.js → kit/map/stage.js → kit/map/film.js → kit/map/filmShrink.js →
kit/map/fogSheet.js → kit/map/fogClouds.js → kit/map/fogMotion.js → kit/map/fogShade.js → kit/map/effectLooks.js →
kit/map/effectShaderKinds.js → kit/map/effectKinds/web.js → kit/map/effectKinds/tentacles.js →
kit/map/effectKinds/thorns.js → kit/map/effectFlame.js → kit/map/effectFit.js → kit/map/effectBolts.js →
kit/map/effectCloud.js → kit/map/effectSmoke.js → kit/map/effectGround.js → kit/map/effectPool.js →
kit/map/effectBlades.js → kit/map/effectWeapon.js → kit/map/effectTemplate.js → kit/map/effectTemplateUniforms.js →
kit/map/effects.js → kit/map/weatherShader.js → kit/map/dayLight.js → kit/map/weather.js → kit/map/lightGlow.js →
kit/map/probe.js → kit/onMap.js → kit/toolList.js → kit/modeFrame.js → kit/toolBar.js → kit/shapeBar.js →
kit/tilePicker.js → kit/mapHands.js → kit/boardMist.js → kit/boardThings.js → kit/board.js → kit/pages.js →
kit/pagesPair.js → kit/minimap.js → kit/windowPicks.js → kit/companionPlan.js → kit/companion.js →
kit/tv/screen.js → kit/tv/looks.js → kit/tv/looks/default.js → kit/tv/looks/blood.js → kit/tv/looks/toxic.js →
kit/tv/looks/ice.js → kit/tv/looks/fire.js → kit/tv/fogSource.js → kit/tv/fogPass.js → kit/tv/fogWarm.js →
kit/tv/fogChange.js → kit/tv/fogFrame.js → kit/tv/picture.js → kit/tv/turns.js → kit/hands.js → kit/areas.js →
kit/seal.js → ui/mode.js → i18n/i18n.js → ui/saveFailed.js → lib/pixi.min.js → lib/polygon-clipping.umd.js →
state.js → render/display.js → render/mapPicturePlan.js → render/video.js → render/videoDiag.js →
fog/fogGeometry.js → fog/fogCloudPlan.js → fog/fogTransitionPlan.js → fog/fogColor.js → fog/themes/fogThemes.js →
fog/themes/default.js → fog/themes/blood.js → fog/themes/toxic.js → fog/themes/ice.js → fog/themes/fire.js →
render/weatherPlan.js → render/timeOfDayPlan.js → shapes/doorGeometry.js → shapes/presetGeometry.js →
rooms/vttPlan.js → rooms/vttHoles.js → fog/lightGeometry.js → fog/fog.js → fog/fogWholeMap.js → fog/fogAnim.js →
fog/fogTheme.js → fog/fogControls.js → shapes/roomOps.js → shapes/roomPieces.js → shapes/shapeDetail.js →
shapes/shapeCommit.js → shapes/toolPoly.js → shapes/repairKeys.js → shapes/toolShapes.js → shapes/toolPreset.js →
shapes/toolBrush.js → shapes/toolDoor.js → shapes/toolCut.js → shapes/toolPreview.js → shapes/tools.js →
shapes/shapeHit.js → shapes/shapeSelect.js → shapes/shapeDelete.js → shapes/shapeEdit.js → shapes/openLine.js →
shapes/shapeBox.js → shapes/cornerGeometry.js → shapes/cornerRound.js → shapes/shapeClipboard.js →
shapes/shapeContextMenu.js → scenes/mapLoader.js → scenes/mapProgress.js → scenes/mapConvert.js → undo.js →
scenes/sceneGroups.js → scenes/editStamps.js → scenes/sceneStore.js → scenes/scenes.js → scenes/sceneList.js →
scenes/trashPlan.js → scenes/sceneTrash.js → scenes/sceneDelete.js → scenes/mapImport.js → scenes/exampleMap.js →
scenes/sceneSwitch.js → render/viewport.js → render/mapTurn.js → render/ping.js → player/tvSent.js →
player/playerWindow.js → player/panes.js → player/twoMaps.js → player/stageWindow.js → scenes/transferPlan.js →
scenes/backup.js → scenes/importJournal.js → scenes/transferImport.js → scenes/syncPlan.js →
scenes/syncMusicPlan.js → scenes/syncIndex.js → scenes/syncMerge.js → scenes/syncMusic.js → scenes/sync.js →
scenes/syncSettings.js → scenes/trashPanel.js → render/grid.js → render/effectMaterials.js →
shapes/effectArmPlan.js → render/effects.js → render/timeOfDay.js → render/weather.js → render/lights.js →
scenes/dragDrop.js → shapes/shapeMenu.js → ui/fogBar.js → render/fogPreview.js → ui/wheelPlan.js →
ui/effectPickerPlan.js → ui/effectsRow.js → ui/effectsTool.js → ui/editRow.js → ui/editRowPane.js →
ui/effectPopup.js → ui/toolbar.js → player/player.js → player/playerMap.js → player/playerMessages.js →
player/paneRuntime.js → ui/input.js → dev/stress.js → dev/memProbe.js → render/render.js → render/playersView.js →
render/gridCalibrate.js → player/minimap.js → player/tvPick.js → player/tvFit.js → player/tvInch.js →
player/tvControl.js → player/tvOneInch.js → pages/emptyMap.js → pages/mapSettingsPane.js → pages/settingsPane.js →
ui/dock.js → ui/hintsPlan.js → ui/hints.js → ui/hintsFirstMap.js → ui/hintsCues.js → ui/answers.js →
ui/gpuNotice.js → rooms/floorPlan.js → content/moduleHeadings.js → content/moduleText.js →
content/moduleTextPanel.js → notes/notesPlan.js → notes/mentionPlan.js → notes/notesEntriesPlan.js →
notes/notesTreePlan.js → notes/notesOrderPlan.js → rooms/roomPanel.js → rooms/roomCard.js → ui/libraryPlan.js →
ui/libraryPane.js → gallery/galleryPlan.js → gallery/galleryStore.js → gallery/galleryMigrate.js →
gallery/gallery.js → pages/picturesPane.js → rooms/roomLink.js → rooms/roomSwitcher.js → notes/notesPanel.js →
notes/notesEntries.js → notes/notesOrder.js → notes/mentionIndex.js → notes/noteLinks.js → notes/notesAppears.js →
notes/notesTree.js → notes/notesTreeDrag.js → notes/notesMapDrop.js → notes/notesWindow.js →
world/worldMapPlan.js → world/worldRoadPlan.js → world/worldPartyPlan.js → world/worldUndoPlan.js →
world/worldMapStore.js → world/worldPlaces.js → world/worldRoads.js → world/worldParty.js → world/worldUndo.js →
world/worldBackground.js → world/worldMap.js → world/worldMapEdit.js → world/worldMapMenu.js →
world/worldMapShapes.js → world/worldMapRoads.js → world/worldTrash.js → world/worldMapColumns.js →
world/worldMapEmpty.js → world/worldMapOpenBar.js → world/worldMapFan.js → search/searchPlan.js →
search/searchIndex.js → search/searchPick.js → search/search.js → world/worldPickPlan.js → world/worldMapPick.js →
world/worldBackup.js → player/turnsOnTv.js → ui/changelogData.js → ui/changelog.js → ui/about.js → ui/updater.js →
ui/musicPlan.js → ui/music.js → ui/musicGroups.js → pages/musicPane.js → ui/musicDownload.js → ui/soundList.js →
ui/soundboard.js → pages/soundsPane.js → combat/combatPlan.js → combat/gameSystemPlan.js →
combat/initiativePlan.js → combat/fightPlan.js → combat/multiattack.js → combat/attackLine.js →
combat/pf2Strikes.js → combat/attackPills.js → combat/pf2Traits.js → combat/bestiaryPlan.js → combat/pf2Adjust.js →
combat/pf2Conditions.js → combat/difficultyPlan.js → combat/combatStatBlock.js → combat/statBlockParse.js →
combat/pf2Parse.js → combat/pf2Hazard.js → combat/pf2EditPlan.js → combat/pf2Book.js → combat/statBlockBook.js →
combat/statBlockList.js → ui/importQueue.js → combat/statBlockImport.js → combat/spellcasting.js →
combat/limitedUses.js → combat/entryMarks.js → combat/pageMarks.js → combat/pageCaster.js → combat/pagePf2.js →
combat/pageBlocks.js → combat/pageSync.js → pages/pageNames.js → pages/creaturePage.js → pages/pf2Page.js →
pages/pageAsks.js → combat/entryEditor.js → pages/fightCopyPage.js → ui/catalogue.js → ui/catalogueMenus.js →
combat/bestiaryWindow.js → combat/gameSystem.js → combat/bestiary.js → combat/combatTracker.js →
combat/combatRows.js → combat/combatHead.js → combat/combatFights.js → combat/combatSort.js →
combat/initiativeTv.js → combat/combatFooter.js → reference/recordPlan.js → reference/articlePlan.js →
reference/recordStore.js → reference/articleStore.js → spells/spellPlan.js → spells/spellParse.js →
spells/spellPdf.js → spells/spellList.js → spells/spellStore.js → reference/ruleTerms.js → pages/articlePage.js →
pages/spellPage.js → spells/spellImport.js → reference/rulePage.js → reference/bookParts.js →
reference/bookImport.js → reference/loadWindow.js → reference/pageImport.js → spells/spellBook.js →
spells/spellLinks.js → mcp/mcpPlan.js → mcp/mcpCombatPlan.js → mcp/mcpWorldPlan.js → mcp/mcpEntriesPlan.js →
mcp/mcpConnect.js → mcp/mcpGuideText.js → mcp/mcpShared.js → mcp/mcpHistory.js → mcp/mcpMapPlan.js →
mcp/mcpMapFilePlan.js → mcp/mcpMapEdit.js → mcp/mcpFogPlan.js → mcp/mcpFog.js → mcp/mcpMeta.js → mcp/mcpScenes.js →
mcp/mcpShrink.js → mcp/mcpNotes.js → mcp/mcpEntries.js → mcp/mcpWorld.js → mcp/mcpWorldMap.js → mcp/mcpFights.js →
mcp/mcpGallery.js → mcp/mcpBestiary.js → mcp/mcpSpellsPlan.js → mcp/mcpSpells.js → mcp/mcpArticlesPlan.js →
mcp/mcpArticles.js → mcp/mcpSeePlan.js → mcp/mcpSee.js → mcp/mcpMusicPlan.js → mcp/mcpMusic.js →
mcp/mcpSoundsPlan.js → mcp/mcpSounds.js → mcp/mcpRoomsPlan.js → mcp/mcpRooms.js → mcp/mcpGridPlan.js →
mcp/mcpGrid.js → mcp/mcpImportPlan.js → mcp/mcpImport.js → mcp/mcpTools.js → ui/start.js
```
