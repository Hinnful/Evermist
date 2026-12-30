'use strict';
// mcpShim.js — the MCP server the Claude desktop app starts, over stdio. It holds the tool list and
// relays each call to the running Evermist (electron/mcpBridge.js), whose address it reads from the
// file EVERMIST_MCP names, starting the app unseen when it is closed.
//
// ⚠ IT SHIPS INSIDE THE CLAUDE EXTENSION and runs on Claude's own Node, with Node's built-ins only.
// Requiring anything else breaks it there and nowhere else.

const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CLOSED = 'Evermist is not open. Ask the DM to start Evermist on this computer, then try again.';

// MCP annotations: Claude's app asks the DM before a tool marked destructive.
const READ = { readOnlyHint: true };
const EDIT = { readOnlyHint: false, destructiveHint: false };

const DELETE = { readOnlyHint: false, destructiveHint: true };
// The Notes entry kinds, in NE_KINDS order (src/notes/notesEntriesPlan.js), which this file cannot load; a test ties them.
const ENTRY_KINDS = ['faction', 'lore'];
const POSITION = { type: 'integer', description: 'Where in that group, 1 at the top. Default: the end.' };

const INSTRUCTIONS = [
  'Evermist is the DM\'s map and campaign app. Use these tools when the DM asks to prep "in Evermist". Call list_campaign first.',
  'How it fits together: the DM sees maps, groups and the Campaign in Evermist, and you use those words with them. The Campaign is the board that holds groups (regions that hold maps). A map is an image or a video, with its own fog, grid, rooms and notes. A room is a named area on a map with notes, and is hidden, half or revealed. A map needs an image or video file. When the DM asks for a map, make a map, never a group. Fights, the bestiary and the Reference (the DM\'s rules and spells) are separate from maps. Pictures (handouts, portraits) are a separate tab. Some tool, parameter and guide-topic names keep older words: place means a group, scene means a map, gallery means Pictures. Call guide to teach a new DM what any of these is.',
  'For a map with a floor plan (.dd2vtt, .uvtt or .df2vtt), as a Dungeon Alchemist map usually has, call load_floor_plan before drawing rooms yourself. To reuse a map already in the library, copy it with copy_scene; never import its source file again. Positions on a map are percent of the map, as view_scene and read_scene show them; rooms, effects and lights are numbered from 1 in read_scene. Place an effect only when the DM asks for one.',
  'Claude preps and never runs the game: nothing you do reaches the TV, and a change to the map the TV shows is refused. Every change except shrink_map is one step that undo_last_change takes back. Before you delete anything, tell the DM in chat what goes and get their yes.',
].join('\n\n');

const NAME = { type: 'string', description: 'The name as the DM sees it in Evermist.' };
const ROAD_FROM = { type: 'string', description: 'For a road: one end (a group or map), only when two roads share a name.' };
const ROAD_TO = { type: 'string', description: 'For a road: the other end, only when two roads share a name.' };
const NOTES_LIST = { type: 'string', enum: ['campaign', 'group', 'map', 'roads'], description: 'Which list: the Campaign, a group, a map\'s rooms or the roads.' };
const GAME_SYSTEM = { type: 'string', enum: ['dnd', 'pf2'], description: 'The game system: dnd (D&D 5e) or pf2 (Pathfinder 2e). Default: the one the DM picked in Settings.' };
const SPELL_SYSTEM = { type: 'string', enum: ['dnd', 'pf2'], description: 'For a spell: its game system, when two systems hold one name.' };
const SPELL_FIELDS = {
  nameEn: { type: 'string', description: 'The English name, for a spell named in Russian.' },
  level: { type: 'integer', description: 'D&D 5e: 0 to 9, 0 a cantrip. Pathfinder 2e: the rank, 1 to 10.' },
  school: { type: 'string', description: 'D&D 5e.' }, castTime: { type: 'string', description: 'D&D 5e, needed: "1 action".' },
  components: { type: 'string', description: 'D&D 5e: "V, S, M".' }, material: { type: 'string', description: 'D&D 5e.' },
  classes: { type: ['array', 'string'], items: { type: 'string' }, description: 'D&D 5e: a list, or one text with commas.' },
  kind: { type: 'string', enum: ['spell', 'cantrip', 'focus', 'ritual'], description: 'Pathfinder 2e. Default: spell.' },
  actions: { type: 'string', description: 'Pathfinder 2e: 1, 2, 3, a range like 1-3, free or reaction.' },
  cast: { type: 'string', description: 'Pathfinder 2e: a longer cast ("1 minute") in place of actions.' },
  traits: { type: ['array', 'string'], items: { type: 'string' }, description: 'Pathfinder 2e.' },
  traditions: { type: ['array', 'string'], items: { type: 'string' }, description: 'Pathfinder 2e.' },
  range: { type: 'string' }, area: { type: 'string', description: 'Pathfinder 2e.' }, targets: { type: 'string', description: 'Pathfinder 2e.' },
  defense: { type: 'string', description: 'Pathfinder 2e.' }, duration: { type: 'string' }, trigger: { type: 'string', description: 'Pathfinder 2e.' },
  requirements: { type: 'string', description: 'Pathfinder 2e.' }, cost: { type: 'string', description: 'Pathfinder 2e.' },
  text: { type: 'string', description: 'The description, needed.' }, higher: { type: 'string', description: 'What a higher level or rank adds.' },
  edition: { type: 'string', enum: ['2014', '2024', 'legacy', 'remaster'], description: 'D&D 5e: 2014 or 2024. Pathfinder 2e: legacy or remaster.' } };
const ARTICLE_KIND = { type: 'string', description: 'What it is, as the DM\'s Kind column says: "Condition", "Состояние", "Chapter 3".' };
const ARTICLE_PICK = { name: { type: 'string', description: 'Either of its names.' }, kind: ARTICLE_KIND, source: { type: 'string', description: 'Its book or site, when two share a name.' }, system: SPELL_SYSTEM };
const ARTICLE_FIELDS = { name: { type: 'string' }, nameEn: { type: 'string', description: 'The English name, for one named in Russian.' }, kind: ARTICLE_KIND,
  also: { type: 'string', description: 'Other words a monster\'s text calls it by, with commas, for a condition, an action or a glossary term.' },
  level: { type: 'integer', description: 'An item\'s or a feat\'s level, when it has one.' }, text: { type: 'string' }, source: { type: 'string', description: 'Where it is from.' } };
const FIGHT_GROUP = { type: 'string', description: 'A group in the fight list, made if missing; "" for no group. Fight groups are not the Campaign\'s groups.' };
const PLACE_OF = { type: 'string', description: 'The map\'s group (its place), when two maps share a name.' };
const OUTLINE = { type: 'array', items: { type: 'array', items: { type: 'number' } }, description: 'At least 3 points [x, y] in percent of the map, as view_scene\'s grid labels read.' };
const FX_SHAPE = { outline: OUTLINE,
  circle: { type: 'object', description: 'Centre x, y and radius, in percent of the map (radius in percent of its width).', properties: { x: { type: 'number' }, y: { type: 'number' }, radius: { type: 'number' } } },
  preset: { type: 'object', description: 'A size from the Effects row, measured on the map\'s grid: square, circle or ring centred on x, y; cone, line or wall starting at x, y and pointing along angle (degrees, 0 = right, 90 = down).',
    properties: { shape: { type: 'string', enum: ['square', 'circle', 'cone', 'line', 'wall', 'ring'] }, feet: { type: 'integer', description: 'In steps of 5, from 5 up to the largest that fits the map: a square\'s side, a circle\'s radius, a cone\'s, line\'s or wall\'s length, a ring\'s width across.' }, x: { type: 'number' }, y: { type: 'number' }, angle: { type: 'number' } } } };
const FX_PICK = { type: ['integer', 'string'], description: 'The effect\'s index from read_scene, or its material when the map has only one effect of it.' };
const ROOM = { type: 'string', description: 'The room\'s name as read_scene lists it.' };
const ROOM_INDEX = { type: 'integer', minimum: 1, description: 'The room\'s place in read_scene\'s rooms list, from 1: only when two rooms share a name, or for a room with none.' };
const ROOM_SKY = { type: 'boolean', description: 'Open sky: true lets the map\'s weather fall in the room and darkens it with the outside at dusk and night (a yard, a street, a courtyard); false makes it a roofed room again. Rooms are roofed unless you say.' };
const PCT_POINT = { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: '[x, y] in percent of the map (0 to 100), as read_scene gives them.' };
const PCT_SHAPE = { type: 'array', items: PCT_POINT, minItems: 3, description: 'Corners in order around the shape, each [x, y] in percent of the map (0 to 100), as read_scene gives them.' };
const TOOLS = [
  { name: 'list_campaign', annotations: READ, description: 'List what the DM\'s Evermist campaign holds: groups on the Campaign with their maps, maps in no group, fights with their group in the fight list, and how many bestiary monsters, spells and Reference articles there are. Call this first.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'read_notes', annotations: READ, description: 'Read notes from Evermist: the campaign\'s, a group\'s, or a map\'s (with each room\'s notes).',
    inputSchema: { type: 'object', required: ['level'], properties: {
      level: { type: 'string', enum: ['campaign', 'place', 'road', 'scene', ...ENTRY_KINDS, 'monster', 'spell', 'article'], description: 'campaign, place (a group), road, scene (a map), faction, lore (name it by its path, Parent › Child, when two share a name), monster (a Bestiary note), spell or article (a Reference note).' }, name: NAME, source: { type: 'string', description: 'For a monster or a spell: its source, when two share a name.' }, system: SPELL_SYSTEM,
      from: ROAD_FROM, to: ROAD_TO,
      place: { type: 'string', description: 'For a map: its group (the place), when two maps share a name.' } } } },
  { name: 'add_notes', annotations: EDIT, description: 'Add text to the notes of the campaign, a group, or a map. The text goes below what is there.',
    inputSchema: { type: 'object', required: ['level', 'text'], properties: {
      level: { type: 'string', enum: ['campaign', 'place', 'road', 'scene', ...ENTRY_KINDS, 'monster', 'spell', 'article'], description: 'campaign, place (a group), road, scene (a map), faction, lore (name it by its path, Parent › Child, when two share a name), monster (a Bestiary note), spell or article (a Reference note).' }, name: NAME, source: { type: 'string', description: 'For a monster or a spell: its source, when two share a name.' }, system: SPELL_SYSTEM,
      from: ROAD_FROM, to: ROAD_TO,
      place: { type: 'string', description: 'For a map: its group (the place), when two maps share a name.' },
      text: { type: 'string', description: 'Text to add. Write @{Name} to link another entry, @{Map › Room} for a room, or @{faction: Name} to pick a kind; a name that matches none or two stays plain and is reported. Group, map and room notes are timeless, written like a module: no episode numbers, session order or "next" (a session\'s plan is a lore entry inside "Сессии"). One fact in one place, linked elsewhere.' } } } },
  { name: 'set_notes', annotations: EDIT, description: 'Replace the notes of the campaign, a group, or a map with new text. The old text is kept in Claude\'s history, so undo_last_change brings it back. Use add_notes to add without replacing.',
    inputSchema: { type: 'object', required: ['level', 'text'], properties: {
      level: { type: 'string', enum: ['campaign', 'place', 'road', 'scene', ...ENTRY_KINDS, 'monster', 'spell', 'article'], description: 'campaign, place (a group), road, scene (a map), faction, lore (name it by its path, Parent › Child, when two share a name), monster (a Bestiary note), spell or article (a Reference note).' }, name: NAME, source: { type: 'string', description: 'For a monster or a spell: its source, when two share a name.' }, system: SPELL_SYSTEM,
      from: ROAD_FROM, to: ROAD_TO,
      place: { type: 'string', description: 'For a map: its group (the place), when two maps share a name.' },
      text: { type: 'string', description: 'The full new notes. Empty text clears them. It replaces the DM\'s own text: read the notes first and keep what they wrote, or use add_notes. Keep each @[Name](kind:id) exactly as read: it is the DM\'s link to one of two same-named things, or to a deleted one. Group, map and room notes are timeless, written like a module: no episode numbers, session order or "next" (a session\'s plan is a lore entry inside "Сессии"). One fact in one place, linked elsewhere.' } } } },
  { name: 'list_entries', annotations: READ, description: 'List the factions and lore with their nesting, and the Bestiary monsters and NPCs that have a note. Call it before create_entry: link to what exists instead of making a second one.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: [...ENTRY_KINDS, 'monster'] } } } },
  { name: 'create_entry', annotations: EDIT, description: 'Make a faction or lore entry in the Notes window, at the end of the section or inside another entry, with an optional note. kind monster makes a blank Bestiary entry for a monster or NPC with a note (for one with no stat block). A name that already exists in that kind is refused and the reply names it.',
    inputSchema: { type: 'object', required: ['kind', 'name'], properties: { kind: { type: 'string', enum: [...ENTRY_KINDS, 'monster'] }, name: { type: 'string' },
      parent: { type: 'string', description: 'The entry it goes inside (its name, or Parent › Child). Leave out for the top of the section. Not for a monster.' },
      notes: { type: 'string', description: 'Its note. @{Name} links another entry. A monster or NPC note says who they are; a session\'s plan is a lore entry inside "Сессии", titled like "Эпизод 3. Старая мельница", with the order of maps, timing, beats and @{} links.' } } } },
  { name: 'edit_entry', annotations: EDIT, description: 'Rename a faction or lore entry, move it (inside another entry, to the section with parent set to empty text, or before a sibling), or replace or add to its note.',
    inputSchema: { type: 'object', required: ['kind', 'name'], properties: { kind: { type: 'string', enum: ENTRY_KINDS }, name: { type: 'string', description: 'The name, or Parent › Child when two share a name.' },
      newName: { type: 'string' }, parent: { type: 'string', description: 'The entry to move it inside; empty text moves it to the section.' },
      before: { type: 'string', description: 'A sibling (in the new place) it should sit before.' },
      notes: { type: 'string', description: 'Replaces the note, the DM\'s own text included: prefer addNotes. @{Name} links another entry.' }, addNotes: { type: 'string', description: 'Added below the note.' } } } },
  { name: 'delete_entry', annotations: DELETE, description: 'Delete a faction or lore entry with the entries inside it; they go to the Trash for 30 days. Tell the DM what goes, get their yes, then call again with confirmed: true. Without confirmed nothing is deleted and the reply lists what would go and which notes mention it. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['kind', 'name'], properties: { kind: { type: 'string', enum: ENTRY_KINDS }, name: { type: 'string' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'read_notes_order', annotations: READ, description: 'Read a list of the Notes window\'s tree top to bottom: the Campaign\'s groups and maps, one group\'s, a map\'s rooms or the roads, each row with the Notes group it sits in. The order is the Notes window\'s own: it is not the map\'s room order, its fog or the Campaign.',
    inputSchema: { type: 'object', required: ['level'], properties: { level: NOTES_LIST, name: { type: 'string', description: 'The group or the map, for level group or map.' }, place: PLACE_OF } } },
  { name: 'set_notes_order', annotations: EDIT, description: 'Set the order of a list in the Notes window\'s tree. order names rows top to bottom; rows left out keep their order after them. groups, for rooms and roads only, replaces that list\'s Notes groups ([] removes them); leave it out to keep them. Notes-only: no map, fog or Campaign group changes (move_scene moves a map into a group). undo_last_change brings the old order back.',
    inputSchema: { type: 'object', required: ['level'], properties: { level: NOTES_LIST, name: { type: 'string', description: 'The group or the map, for level group or map.' }, place: PLACE_OF,
      order: { type: 'array', items: { type: 'string' }, description: 'Row names as read_notes_order shows them, top to bottom.' },
      groups: { type: 'array', items: { type: 'object', required: ['name', 'items'], properties: { name: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } } }, description: 'The Notes groups, each with the rows in it.' } } } },
  { name: 'appears_in', annotations: READ, description: 'List the notes that mention a map, room, group, road, faction, lore entry, monster or the Campaign.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'Its name; Map › Room for a room.' }, kind: { type: 'string', enum: [...ENTRY_KINDS, 'monster', 'group', 'map', 'room', 'road', 'fight', 'campaign'] } } } },
  { name: 'create_place', annotations: EDIT, description: 'Create a new group (the tool name still says place) on the Campaign, in an empty spot, with optional notes. A group starts with no maps; it gets them when maps are added into it. The DM drags it into position later.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, notes: { type: 'string', description: 'What the region is and who lives there, written like a module. Timeless: no episode numbers, session order or "next".' } } } },
  { name: 'create_fight', annotations: EDIT, description: 'Create a new fight in the Fights tab from monsters already in the bestiary. A fight belongs to one game system (D&D 5e or Pathfinder 2e), by default the one the DM picked in Settings, and takes only that system\'s monsters; a monster the bestiary lacks, or one of the other system, is left out and named in the reply. The DM\'s open fight is not changed.',
    inputSchema: { type: 'object', required: ['name', 'monsters'], properties: {
      name: { type: 'string' }, system: GAME_SYSTEM,
      monsters: { type: 'array', items: { type: 'object', required: ['name'], properties: {
        name: { type: 'string', description: 'The bestiary name.' }, count: { type: 'integer', minimum: 1, maximum: 20 },
        side: { type: 'string', enum: ['enemy', 'ally'] } } } }, group: FIGHT_GROUP } } },
  { name: 'list_bestiary', annotations: READ, description: 'Search the DM\'s bestiary by name, among one game system\'s monsters: by default the one the DM picked in Settings. Each monster says its system; a Pathfinder 2e hazard (a trap, a haunt, an environmental hazard) says it is a simple or complex hazard. An empty query lists the first 60 monsters.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, system: GAME_SYSTEM } } },
  { name: 'find_map_files', annotations: READ, description: 'Search the DM\'s Downloads, Desktop, Documents and Pictures (two folders deep) for images, videos and zips, newest first, at most 50. Use it to find a map file for create_scene (which makes a map).',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Part of the file name.' } } } },
  { name: 'create_scene', annotations: EDIT, description: 'Make a new map from a map file, or one map per map file in a folder. The map starts fully fogged with no rooms. It is never opened and never sent to the TV. For a map already in Evermist use copy_scene instead. The reply gives each map\'s pixel size and says when an animated map is too big for a laptop. Without a group it lands in no group; with one it lands inside that group\'s outline.',
    inputSchema: { type: 'object', required: ['path'], properties: {
      path: { type: 'string', description: 'The full path of an image or video file, or of a folder of them.' },
      name: { type: 'string', description: 'The map\'s name, for a single file. Default: the file name.' },
      place: { type: 'string', description: 'An existing group (place) to put the map in.' } } } },
  { name: 'copy_scene', annotations: EDIT, description: 'Copy a map already in the library under a new name, with its own copy of the image or video file and everything on it: grid, fog and fog look, rooms, doors, effects, lights, floor plan and notes. Use it whenever the DM wants a map that is already in Evermist again; never import its source file a second time. The copy is never opened and never sent to the TV, and syncs like any new map. The reply gives its pixel size.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF,
      newName: { type: 'string', description: 'The copy\'s name. Default: the name with " copy".' },
      toPlace: { type: 'string', description: 'The group to put the copy in; empty text for no group. Default: the original\'s group.' } } } },
  { name: 'shrink_map', annotations: EDIT, description: 'Make an animated map that is already in the library smaller: its video is re-encoded to fit a box, as Compression does at import, and every room, door, effect, light, the grid and the fog move with it, so nothing on the map shifts. A map already inside the box is left as it is. PERMANENT: the original file is not kept and undo_last_change cannot bring it back, so tell the DM what it does and get their yes first. It runs as long as the video plays once. Refused for the map the TV shows, for a map the DM has open, and while Evermist runs without its window (the DM opens Evermist first). Sync carries the new file to the DM\'s other computers.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF,
      size: { type: 'string', enum: ['4K', '2K', '1080p'], description: 'The box: 4K (3840×2160), 2K (2560×1440) or 1080p (1920×1080). Default: 4K.' } } } },
  { name: 'rename_scene', annotations: EDIT, description: 'Rename a map.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: NAME, place: PLACE_OF, newName: { type: 'string' } } } },
  { name: 'move_scene', annotations: EDIT, description: 'Move a map into a group, onto a free spot inside its outline, or out of every group when toPlace is empty. Or give x and y (Campaign units, the card\'s centre) to put it exactly there; its group then follows from where it lands.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, toPlace: { type: 'string', description: 'The group (place) to move into. Empty: no group.' },
      x: { type: 'number', description: 'Exact spot, with y.' }, y: { type: 'number' } } } },
  { name: 'set_scene', annotations: EDIT, description: 'Change a map\'s grid cell size. A map the DM has open changes on their screen at once. Refused for the map the TV shows and for one open in two maps.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF,
      gridCellSize: { type: 'integer', minimum: 10, maximum: 400, description: 'The size of one grid square in map pixels.' } } } },
  { name: 'set_room_fog', annotations: EDIT, description: 'Set the fog of rooms on a map to hidden, half or revealed, by room name (read_scene lists them). The map the DM has open changes at once; the TV\'s map and a map open in two maps are refused.',
    inputSchema: { type: 'object', required: ['name', 'rooms', 'fog'], properties: { name: NAME, place: PLACE_OF,
      rooms: { type: 'array', items: { type: 'string' }, description: 'Room names.' }, fog: { type: 'string', enum: ['hidden', 'half', 'revealed'] } } } },
  { name: 'set_fog_area', annotations: EDIT, description: 'Reveal or hide a rectangle or a circle of a map\'s fog, the way the fog brush does, in percent of the map as view_scene shows it. A room set to hidden or revealed keeps its own fog over its ground.',
    inputSchema: { type: 'object', required: ['name', 'action'], properties: { name: NAME, place: PLACE_OF, action: { type: 'string', enum: ['reveal', 'hide'] },
      rect: { type: 'object', description: 'A rectangle: x, y (top left), w, h, in percent of the map.', properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } }, required: ['x', 'y', 'w', 'h'] },
      circle: { type: 'object', description: 'A circle: centre x, y and radius r, in percent of the map (r a share of its width). Give rect or circle.', properties: { x: { type: 'number' }, y: { type: 'number' }, r: { type: 'number' } }, required: ['x', 'y', 'r'] } } } },
  { name: 'set_fog_all', annotations: EDIT, description: 'Reveal or hide the whole map, every room included, as Reveal all and Hide all do.',
    inputSchema: { type: 'object', required: ['name', 'action'], properties: { name: NAME, place: PLACE_OF, action: { type: 'string', enum: ['reveal', 'hide'] } } } },
  { name: 'set_fog_look', annotations: EDIT, description: 'Set a map\'s fog theme, its weather, its time of day, or several in one call: the same picks as Fog, Weather and Time of day in Map settings. A theme is the fog\'s whole look: colour, motion and effects. Weather plays over the map under the fog. Time of day is a fixed filter over the map: Day, Dusk or Night. Give any of them; one undo_last_change takes back the whole call.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, theme: { type: 'string', enum: ['default', 'blood', 'toxic', 'ice', 'fire'] },
      weather: { type: 'string', enum: ['none', 'rain', 'storm', 'snowfall', 'blizzard', 'fair', 'mist', 'ash', 'dust'], description: 'none is No weather; fair is Fair weather; mist is Mist (Дымка), ash is Ash (Пепел), dust is Dust storm (Пыльная буря).' },
      timeOfDay: { type: 'string', enum: ['none', 'day', 'dusk', 'night'], description: 'the map\'s time of day: none shows it as drawn' } } } },
  { name: 'delete_scene', annotations: DELETE, description: 'Delete a map with its image, fog and rooms. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted and the call only answers with what would go. The map goes to the Trash in Settings for 30 days, animated maps included; undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the list of what goes.' } } } },
  { name: 'rename_place', annotations: EDIT, description: 'Rename a group. Its notes, maps and roads come with it.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: NAME, newName: { type: 'string' } } } },
  { name: 'reshape_place', annotations: EDIT, description: 'Reshape a group: a rectangle (x, y, w, h) or any shape (outline, at least 3 points) in Campaign units; list_campaign shows each group\'s bounds. At least 150 wide and 110 high. A rectangle pulls its maps inside; an outline does not: maps no longer wholly inside leave the group and the reply names them.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME,
      outline: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } }, required: ['x', 'y'] }, description: 'Instead of x, y, w, h: the corners in order, at least 3 { x, y }.' },
      x: { type: 'number', description: 'Left edge.' }, y: { type: 'number', description: 'Top edge.' },
      w: { type: 'number', description: 'Width.' }, h: { type: 'number', description: 'Height.' } } } },
  { name: 'delete_place', annotations: DELETE, description: 'Delete a group and its notes; it goes to the Trash for 30 days. Its maps stay, as maps in no group. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted and the call only answers with what would go. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the list of what goes.' } } } },
  { name: 'create_road', annotations: EDIT, description: 'Draw a road between two groups on the Campaign.',
    inputSchema: { type: 'object', required: ['from', 'to'], properties: { from: { type: 'string', description: 'A group name.' }, to: { type: 'string', description: 'A group name.' }, name: { type: 'string' } } } },
  { name: 'edit_road', annotations: EDIT, description: 'Change a road on the Campaign: rename it, give it a new route (points) or round its corners. Find the road by name; give from and to if two share a name.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, from: ROAD_FROM, to: ROAD_TO, newName: { type: 'string' },
      points: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } }, required: ['x', 'y'] }, description: 'The route, at least 2 { x, y } in Campaign units.' },
      cornerRadius: { type: 'number', description: 'Corner rounding in Campaign units. 0: sharp.' } } } },
  { name: 'set_road_maps', annotations: EDIT, description: 'Put maps on a road or take them off. A map on a road leaves its group.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, from: ROAD_FROM, to: ROAD_TO,
      add: { type: 'array', items: { type: 'string' }, description: 'Names of maps to put on the road.' }, remove: { type: 'array', items: { type: 'string' }, description: 'Names of maps to take off.' } } } },
  { name: 'delete_road', annotations: DELETE, description: 'Delete a road and its notes; it goes to the Trash for 30 days. Its maps stay where they are. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, from: ROAD_FROM, to: ROAD_TO, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'set_backdrop', annotations: EDIT, description: 'Set the picture behind the Campaign from an image file (up to 30 MB). It replaces the current backdrop; undo_last_change brings that back. Without a path, change the current backdrop: scale (percent, 5 to 400), opacity (0.05 to 1), and x, y (Campaign units, the picture\'s centre).',
    inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'The full path of an image file. Optional when only the numbers change.' },
      scale: { type: 'number', description: 'Size in percent, 5 to 400.' }, opacity: { type: 'number', description: '0.05 to 1.' }, x: { type: 'number' }, y: { type: 'number' } } } },
  { name: 'read_fight', annotations: READ, description: 'Read a fight: its game system (dnd or pf2), its group in the fight list (null: none), its monsters with side, AC, maxHp (from the row\'s stat block), hp (current HP) damage (the damage and healing line typed so far) and cleanedUp (a defeated monster the DM put away in the Defeated line at the end of the table).',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'The fight\'s name.' } } } },
  { name: 'edit_fight', annotations: EDIT, description: 'Change a fight: rename it, move it to a group, remove monsters, set a monster\'s count, change a side, or add monsters from the bestiary of the fight\'s own game system (a monster of the other system is refused). On the fight open at the table only adding monsters, raising a count and moving it to a group are allowed; the rest is refused. Monsters are named without their number ("Goblin", not "Goblin 2").',
    inputSchema: { type: 'object', required: ['name'], properties: {
      name: { type: 'string', description: 'The fight\'s name.' }, newName: { type: 'string' }, group: FIGHT_GROUP,
      add: { type: 'array', items: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, count: { type: 'integer', minimum: 1, maximum: 20 }, side: { type: 'string', enum: ['enemy', 'ally'] } } } },
      remove: { type: 'array', items: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, count: { type: 'integer', minimum: 1, description: 'How many, from the last. Default: all.' } } } },
      counts: { type: 'array', items: { type: 'object', required: ['name', 'count'], properties: { name: { type: 'string' }, count: { type: 'integer', minimum: 0, maximum: 20, description: 'The number of that monster the fight should hold.' } } } },
      sides: { type: 'array', items: { type: 'object', required: ['name', 'side'], properties: { name: { type: 'string' }, side: { type: 'string', enum: ['enemy', 'ally'] } } } },
      rows: { type: 'array', description: 'Details of single rows, picked by the name shown in the fight ("Goblin 2"). Refused on the fight open at the table.', items: { type: 'object', required: ['row'], properties: { row: { type: 'string', description: 'The row\'s shown name.' }, name: { type: 'string' },
        hp: { type: 'string', description: 'Damage taken and healing since the fight began, as the table\'s box takes it: "-12", "+5" or "-9 -12"; empty for full HP. Never max HP: a bare number is refused.' },
        maxHp: { type: 'integer', minimum: 1, description: 'This row\'s max HP in this fight only; the bestiary keeps its own. Default: the stat block\'s. Set it only when the DM asks.' },
        ac: { type: 'string', description: 'A whole number.' }, init: { type: 'string', description: 'A whole number.' } } } } } } },
  { name: 'duplicate_fight', annotations: EDIT, description: 'Copy a fight with all its rows, the way Duplicate in the fight list does. The copy is not opened.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'The fight to copy.' }, newName: { type: 'string', description: 'Default: the app\'s own copy name.' } } } },
  { name: 'delete_fight', annotations: DELETE, description: 'Delete a fight with its rows; it goes to the Trash for 30 days. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted and the call only answers with what would go. undo_last_change brings it back. Refused for the fight open at the table.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'The fight\'s name.' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the list of what goes.' } } } },
  { name: 'read_stat_block', annotations: READ, description: 'Read one bestiary monster\'s full stat block, of either game system; the reply says its system (dnd or pf2) and its kind (creature, simple hazard or complex hazard). An entry\'s text may carry the DM\'s marks ({@counter 3}, {@as 1}, @[Name](spell:id), list and table lines) and an entry with h: 1 is a heading; the bestiary guide says what each is.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, source: { type: 'string', description: 'When two monsters share a name.' }, system: { type: 'string', enum: ['dnd', 'pf2'], description: 'When two monsters of different systems share a name.' } } } },
  { name: 'add_monster', annotations: EDIT, description: 'Add one monster to the bestiary from pasted stat block text (name first; for Pathfinder 2e the "Name CREATURE 3" line first, or "Name HAZARD 3" for a hazard). The text goes through the same reader an import uses; a block that does not read cleanly is refused.',
    inputSchema: { type: 'object', required: ['text'], properties: { text: { type: 'string', description: 'One monster\'s stat block.' }, source: { type: 'string', description: 'Where it is from. Default: Claude.' }, system: { type: 'string', enum: ['dnd', 'pf2'], description: 'The stat block\'s game system: dnd (D&D 5e, the default) or pf2 (Pathfinder 2e).' } } } },
  { name: 'edit_monster', annotations: EDIT, description: 'Replace one bestiary monster\'s stat block with new text, read the way add_monster reads it; a Pathfinder 2e creature reads Pathfinder text and stays Pathfinder, and a hazard reads hazard text and stays a hazard. A block that does not read cleanly is refused and the old one stays. Keep the marks in an entry\'s text ({@counter 3}, {@as 1}, @[Name](spell:id), "- " and "| |" lines) and write a heading entry as a line {@head Name}; the bestiary guide says what each is. Fights already built keep their own copies.',
    inputSchema: { type: 'object', required: ['name', 'text'], properties: { name: { type: 'string' }, source: { type: 'string', description: 'When two monsters share a name.' }, text: { type: 'string', description: 'The new stat block, name first.' } } } },
  { name: 'duplicate_monster', annotations: EDIT, description: 'Copy a bestiary monster under a new name.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string' }, source: { type: 'string', description: 'When two monsters share a name.' }, newName: { type: 'string' } } } },
  { name: 'delete_monster', annotations: DELETE, description: 'Delete a monster from the bestiary; it goes to the Trash for 30 days. Tell the DM what goes, get their yes, then call again with confirmed: true. Without confirmed nothing is deleted. undo_last_change brings it back. Fights already built keep their copies.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, source: { type: 'string', description: 'When two monsters share a name.' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'import_monsters', annotations: EDIT, description: 'Import monsters into the bestiary from up to 10 web pages (one monster each) or from a PDF book or an Evermist bestiary export (.json) on disk. Never replaces an entry. A block that does not read cleanly is left out and named. An Archives of Nethys or pf2.ru creature or hazard page and a Pathfinder book (its hazards included) are read as Pathfinder 2e, other pages and books as D&D 5e; an export keeps each monster\'s system.',
    inputSchema: { type: 'object', properties: { urls: { type: 'array', items: { type: 'string' } }, path: { type: 'string', description: 'The full path of a PDF book or a bestiary .json export.' } } } },
  { name: 'list_gallery', annotations: READ, description: 'List the DM\'s Pictures (handouts, portraits) in the order the pane shows them, each with its group, and the group names; optionally by name.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
  { name: 'add_picture', annotations: EDIT, description: 'Add an image file, or every image in a folder, to Pictures. It is never shown on the TV.',
    inputSchema: { type: 'object', required: ['path'], properties: { path: { type: 'string', description: 'The full path of an image file or a folder.' }, name: { type: 'string', description: 'The picture\'s name, for a single file. Default: the file name.' } } } },
  { name: 'rename_picture', annotations: EDIT, description: 'Rename a picture in Pictures.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string' }, newName: { type: 'string' } } } },
  { name: 'delete_picture', annotations: DELETE, description: 'Delete a picture from Pictures. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted and the call only answers with what would go. undo_last_change brings it back. Refused for the picture the TV shows.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the list of what goes.' } } } },
  { name: 'set_picture_group', annotations: EDIT, description: 'Move pictures: into a picture group, or into no group when group is empty, at a position there or at the end.',
    inputSchema: { type: 'object', required: ['pictures'], properties: { pictures: { type: 'array', items: { type: 'string' }, description: 'Picture names as list_gallery shows them.' }, group: { type: 'string', description: 'An existing picture group; empty takes the pictures out.' }, position: POSITION } } },
  { name: 'create_picture_group', annotations: EDIT, description: 'Create a picture group with the pictures named. A group always holds at least one picture.',
    inputSchema: { type: 'object', required: ['name', 'pictures'], properties: { name: { type: 'string' }, pictures: { type: 'array', items: { type: 'string' }, description: 'Picture names as list_gallery shows them.' } } } },
  { name: 'rename_picture_group', annotations: EDIT, description: 'Rename a picture group.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string' }, newName: { type: 'string' } } } },
  { name: 'delete_picture_group', annotations: DELETE, description: 'Remove a picture group. Its pictures stay, in no group.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } } },
  { name: 'view_scene', annotations: READ, description: 'Look at a map as a picture: the map with no fog, a percent grid over it (each line labelled with its map percent, x along the top and y down the left) and the existing rooms drawn as thin outlines with their names. Give area to zoom into part of the map; the grid gets finer. Read positions off the grid labels. Outlines traced from a picture alone are a first draft: they miss closets, halls and walls that are hard to see from above. Works for any map, open or not, and never changes what the DM or the TV sees.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF,
      area: { type: 'object', required: ['x', 'y', 'w', 'h'], description: 'The part to look at, in percent of the map (0 to 100): left x, top y, width w, height h. Default: the whole map.',
        properties: { x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } } } } } },
  { name: 'read_scene', annotations: READ, description: 'Read everything a map holds, in percent of the map: its size and type, whether the TV shows it, the grid, every room (index, name, notes, fog hidden, half or revealed, sky: true for a room under the open sky where weather falls, outline, doors), the effects and lights (each with the index the effect and light tools take), whether the lights are on, and whether a floor plan is loaded with its wall, door and light counts.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF } } },
  { name: 'create_room', annotations: EDIT, description: 'Draw a room on a map with a name, notes and fog (hidden unless you say): from its corners (outline), or, on a map with a floor plan, from a point inside it (at), which follows the plan\'s walls exactly with every wall loop inside as a hole. Where the plan merged rooms through an opening, close each opening with close: a short line across it; its ends snap onto the walls and it stays on the map\'s floor plan for later rooms. Prefer at and close to tracing a floor-plan room by hand. Give sky: true for a room open to the sky. A map the DM has open changes on their screen at once. Refused for the map the TV shows and for one open in two maps.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, room: { type: 'string', description: 'The new room\'s name.' }, outline: PCT_SHAPE,
      at: { ...PCT_POINT, description: 'Instead of outline, on a map with a floor plan: a point inside the room, [x, y] in percent of the map.' },
      close: { type: 'array', items: { type: 'array', items: PCT_POINT, minItems: 2, maxItems: 2 }, description: 'With at: lines across the openings that join this room to its neighbours, each two points [x, y] on the walls either side, within 0.75 of a grid square of a wall.' },
      notes: { type: 'string', description: 'What the party sees on entering, what is hidden, the checks, the treasure, and a link to its fight (@{fight: Name}). Timeless: no episode or session order.' }, fog: { type: 'string', enum: ['hidden', 'half', 'revealed'] }, sky: ROOM_SKY } } },
  { name: 'edit_room', annotations: EDIT, description: 'Change a room: rename it, replace its notes, replace its outline, or put it under the open sky or back under a roof (sky). Doors stay on the walls that are kept; the reply counts any that went with their wall.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, room: ROOM, index: ROOM_INDEX, newName: { type: 'string' }, notes: { type: 'string', description: 'Replaces the room\'s notes: what the party sees on entering, what is hidden, the checks, the treasure, and a link to its fight (@{fight: Name}). Timeless: no episode or session order. Read them first and keep the DM\'s text.' }, outline: PCT_SHAPE, sky: ROOM_SKY } } },
  { name: 'delete_room', annotations: DELETE, description: 'Delete a room with its notes and doors. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, room: ROOM, index: ROOM_INDEX, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the list of what goes.' } } } },
  { name: 'merge_rooms', annotations: EDIT, description: 'Merge two or more rooms into one, as the DM\'s Merge does. Rooms that touch or overlap become one outline; rooms apart become one room of separate pieces, with one name, notes and fog. The first room on the map keeps its name and notes; the merged room takes the most hidden fog.',
    inputSchema: { type: 'object', required: ['name', 'rooms'], properties: { name: NAME, place: PLACE_OF, rooms: { type: 'array', minItems: 2, description: 'Room names, or { room, index } for one of two that share a name.',
      items: { anyOf: [{ type: 'string' }, { type: 'object', properties: { room: ROOM, index: ROOM_INDEX } }] } } } } },
  { name: 'cut_room', annotations: EDIT, description: 'Cut a shape out of a room, as the DM\'s Cut out does. A room cut in two stays one room of separate pieces; use split_room to make separate rooms.',
    inputSchema: { type: 'object', required: ['name', 'outline'], properties: { name: NAME, place: PLACE_OF, room: ROOM, index: ROOM_INDEX, outline: PCT_SHAPE } } },
  { name: 'split_room', annotations: EDIT, description: 'Split a room along a line into separate rooms, as the DM\'s Cut tool does. The line enters and leaves the room once each. The largest part keeps the name; every other part, and every other piece of a room made of pieces, becomes a room with a plain name and the same fog.',
    inputSchema: { type: 'object', required: ['name', 'line'], properties: { name: NAME, place: PLACE_OF, room: ROOM, index: ROOM_INDEX,
      line: { type: 'array', items: PCT_POINT, minItems: 2, description: 'Two or more points, each [x, y] in percent of the map.' } } } },
  { name: 'add_door', annotations: EDIT, description: 'Put a door on a room\'s wall at a point. It snaps to the grid and is one grid square wide, as the DM\'s Door tool places it. A point not on a wall is refused with how far the nearest wall is.',
    inputSchema: { type: 'object', required: ['name', 'at'], properties: { name: NAME, place: PLACE_OF, at: PCT_POINT } } },
  { name: 'remove_door', annotations: EDIT, description: 'Take away the door at a point on a room\'s wall (read_scene lists each room\'s doors).',
    inputSchema: { type: 'object', required: ['name', 'at'], properties: { name: NAME, place: PLACE_OF, at: PCT_POINT } } },
  { name: 'set_grid', annotations: EDIT, description: 'Change a map\'s grid as the DM can: on or off, square or hex, colour, opacity, line width, cell size. To fit it, look with view_scene and give cell plus one crossing of grid lines on the map art (for hex, a cell\'s top corner). A map the DM has open changes on their screen at once. Refused for the map the TV shows.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, on: { type: 'boolean' }, type: { type: 'string', enum: ['square', 'hex'] },
      color: { type: 'string', description: 'A hex colour such as #ffffff.' }, opacity: { type: 'number', description: 'Percent, 0 to 100.' }, lineWidth: { type: 'integer', minimum: 1, maximum: 10 },
      cell: { type: 'number', description: 'Percent of the map\'s width: a square\'s side, or a hex cell\'s side.' }, crossing: { type: 'object', description: 'Where grid lines cross, x and y in percent of the map.', properties: { x: { type: 'number' }, y: { type: 'number' } } } } } },
  { name: 'create_effect', annotations: EDIT, description: 'Place an effect (Fire, Acid, Difficult terrain, Cold, Web, Grease, Radiant, Tentacles, Thorns, Necrotic, Force, Lightning, Thunder, Psychic, Bludgeoning, Piercing, Slashing, Darkness, Fog, Smoke, Poison, Poison ground, Fire cloud, Necrotic cloud, Lightning cloud, Cold cloud, Acid cloud or Area; Cold was Ice, Radiant was Radiant ground, Fog was Fog cloud, Poison was Poison cloud) on a map. A Pathfinder 2e name means the same effect: Electricity is Lightning, Sonic is Thunder, Vitality is Radiant, Void is Necrotic, Mental is Psychic, Void cloud is Necrotic cloud. Only when the DM asks for a specific effect ("put a fire on the bridge"); never add one on your own. Give one shape: outline, circle or preset. Refused for the map the TV shows.',
    inputSchema: { type: 'object', required: ['name', 'material'], properties: { name: NAME, place: PLACE_OF, material: { type: 'string', enum: ['Fire', 'Acid', 'Difficult terrain', 'Cold', 'Web', 'Grease', 'Radiant', 'Tentacles', 'Thorns', 'Necrotic', 'Force', 'Lightning', 'Thunder', 'Psychic', 'Bludgeoning', 'Piercing', 'Slashing', 'Darkness', 'Fog', 'Smoke', 'Poison', 'Poison ground', 'Fire cloud', 'Necrotic cloud', 'Lightning cloud', 'Cold cloud', 'Acid cloud', 'Area'] }, ...FX_SHAPE } } },
  { name: 'edit_effect', annotations: EDIT, description: 'Change an effect on a map: its material, or its shape (one of outline, circle or preset replaces it).',
    inputSchema: { type: 'object', required: ['name', 'effect'], properties: { name: NAME, place: PLACE_OF, effect: FX_PICK, material: { type: 'string', enum: ['Fire', 'Acid', 'Difficult terrain', 'Cold', 'Web', 'Grease', 'Radiant', 'Tentacles', 'Thorns', 'Necrotic', 'Force', 'Lightning', 'Thunder', 'Psychic', 'Bludgeoning', 'Piercing', 'Slashing', 'Darkness', 'Fog', 'Smoke', 'Poison', 'Poison ground', 'Fire cloud', 'Necrotic cloud', 'Lightning cloud', 'Cold cloud', 'Acid cloud', 'Area'] }, ...FX_SHAPE } } },
  { name: 'delete_effect', annotations: DELETE, description: 'Delete an effect from a map. Tell the DM what goes, get their yes, then call again with confirmed: true. Without confirmed nothing is deleted and the call only answers with what would go. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name', 'effect'], properties: { name: NAME, place: PLACE_OF, effect: FX_PICK, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'create_light', annotations: EDIT, description: 'Draw a light on a map: a lit area the fog shows softly. It turns the map\'s lights on. Refused for the map the TV shows.',
    inputSchema: { type: 'object', required: ['name', 'outline'], properties: { name: NAME, place: PLACE_OF, outline: OUTLINE } } },
  { name: 'edit_light', annotations: EDIT, description: 'Move, resize or reshape a light on a map: its outline is replaced by the one given, in one step undo_last_change takes back. Refused for the map the TV shows.',
    inputSchema: { type: 'object', required: ['name', 'light', 'outline'], properties: { name: NAME, place: PLACE_OF, light: { type: 'integer', description: 'The light\'s index from read_scene.' }, outline: OUTLINE } } },
  { name: 'set_lights', annotations: EDIT, description: 'Turn all of a map\'s lights on or off, as the eye on Lights in Scene control does. A single light cannot be turned off; delete_light removes one.',
    inputSchema: { type: 'object', required: ['name', 'on'], properties: { name: NAME, place: PLACE_OF, on: { type: 'boolean' } } } },
  { name: 'lights_from_floor_plan', annotations: EDIT, description: 'Draw a map\'s lights from its floor plan (.dd2vtt, .uvtt or .df2vtt), as the Lights row does. If the map has lights already they are replaced: the call first answers with how many would go; on the DM\'s yes call again with confirmed: true.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, confirmed: { type: 'boolean', description: 'true only after the DM said yes to replacing the lights.' } } } },
  { name: 'delete_light', annotations: DELETE, description: 'Delete a light from a map. Tell the DM what goes, get their yes, then call again with confirmed: true. Without confirmed nothing is deleted and the call only answers with what would go. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name', 'light'], properties: { name: NAME, place: PLACE_OF, light: { type: 'integer', description: 'The light\'s index from read_scene.' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'guide', annotations: READ, description: 'Plain-language how-to text for a topic, to teach a new DM what it is. Topics: scenes (maps), places (groups), rooms, fog, notes, fights, bestiary, spells and articles (the Reference), gallery (Pictures), music, sounds, claude (what Claude may change and delete). An unknown topic lists them.',
    inputSchema: { type: 'object', properties: { topic: { type: 'string' } } } },
  { name: 'undo_last_change', annotations: EDIT, description: 'Undo the newest change Claude made in Evermist (the last 30 are kept, until Evermist closes). Call it again for the one before.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'list_spells', annotations: READ, description: 'Search the DM\'s Reference by any name a spell has (Russian, English, old names), among one game system\'s spells: by default the one the DM picked in Settings. Each spell says its level, school or traditions, source, edition and system. An empty query lists the first 60.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, system: GAME_SYSTEM } } },
  { name: 'read_spell', annotations: READ, description: 'Read one Reference spell whole: its fields, description, what a higher level adds and the DM\'s note (mentions as @{Name}).',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'Its Russian or English name.' }, source: { type: 'string', description: 'When two spells share a name.' }, system: SPELL_SYSTEM } } },
  { name: 'add_spell', annotations: EDIT, description: 'Add one spell of your own to the Reference from its fields. It needs name, level and text (and castTime for D&D 5e); one without them, or with a field its system lacks, is refused and nothing is added.',
    inputSchema: { type: 'object', required: ['name', 'level', 'text'], properties: Object.assign({ name: { type: 'string' }, system: GAME_SYSTEM, source: { type: 'string', description: 'Where it is from. Default: Claude.' } }, SPELL_FIELDS) } },
  { name: 'edit_spell', annotations: EDIT, description: 'Change named fields of one Reference spell; the rest stays. A change that leaves it with no name, level, casting time (D&D) or description is refused. Its note goes through set_notes with level spell.',
    inputSchema: { type: 'object', required: ['name', 'fields'], properties: { name: { type: 'string', description: 'Its name now.' }, source: { type: 'string', description: 'When two spells share a name.' }, system: SPELL_SYSTEM,
      fields: { type: 'object', description: 'The values to change: name (a rename), source and any field add_spell takes.', properties: Object.assign({ name: { type: 'string' }, source: { type: 'string' } }, SPELL_FIELDS) } } } },
  { name: 'delete_spell', annotations: DELETE, description: 'Delete a spell from the Reference; it goes to Recently deleted. Tell the DM what goes, get their yes, then call again with confirmed: true. Without confirmed nothing is deleted. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, source: { type: 'string', description: 'When two spells share a name.' }, system: SPELL_SYSTEM, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'import_spells', annotations: EDIT, description: 'Import spells into the Reference from up to 10 links: a spell\'s own page, or a site\'s list of spells (dnd.su, ttg.club, Archives of Nethys, pf2.ru), read one page at a time. Spells the Reference already has are skipped; pages not read are named. With more than 20 new spells the call reads nothing and answers how many and about how long: tell the DM, and on their yes call again with confirmed: true.',
    inputSchema: { type: 'object', required: ['urls'], properties: { urls: { type: 'array', items: { type: 'string' } }, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the count and time.' } } } },
  { name: 'list_articles', annotations: READ, description: 'Search the DM\'s Reference for its articles (rules, conditions, tables, parts of chapters from the DM\'s books and sites) in one game system, by default the one picked in Settings. The query is looked for in both names (articles), then in the text (inTheText). Spells have list_spells. An empty query lists the first 60.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, kind: ARTICLE_KIND, system: GAME_SYSTEM } } },
  { name: 'read_article', annotations: READ, description: 'Read one Reference article whole. Its text marks: "### " a sub-heading, "- " a list item, "| a | b |" a table row, "> " a sidebar, ">> " words read to the players, {@b bold}, {@i italic}.',
    inputSchema: { type: 'object', required: ['name'], properties: ARTICLE_PICK } },
  { name: 'add_article', annotations: EDIT, description: 'Add one article of your own to the Reference. The text takes the marks read_article lists.',
    inputSchema: { type: 'object', required: ['name', 'text'], properties: Object.assign({ system: GAME_SYSTEM }, ARTICLE_FIELDS) } },
  { name: 'edit_article', annotations: EDIT, description: 'Change named fields of one Reference article; the rest stays. Its note goes through set_notes with level article.',
    inputSchema: { type: 'object', required: ['name', 'fields'], properties: Object.assign({}, ARTICLE_PICK, { fields: { type: 'object', description: 'The values to change.', properties: ARTICLE_FIELDS } }) } },
  { name: 'delete_article', annotations: DELETE, description: 'Delete an article from the Reference; it goes to Recently deleted. Tell the DM what goes, get their yes, then call again with confirmed: true. Without confirmed nothing is deleted. undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: Object.assign({}, ARTICLE_PICK, { confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } }) } },
  { name: 'import_articles', annotations: EDIT, description: 'Import rules into the Reference from up to 10 links (next.dnd.su\'s glossary, a dnd.su article, a pf2.ru chapter or its conditions, a rule of Archives of Nethys, a ttg.club term), or every article of a PDF book by its path. Ones already in are skipped. With more than 20 new ones nothing is added and the answer says how many: tell the DM, and on their yes call again with confirmed: true.',
    inputSchema: { type: 'object', properties: { urls: { type: 'array', items: { type: 'string' } }, path: { type: 'string', description: 'The full path of a PDF book on this computer.' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes to the count.' } } } },
  { name: 'list_music', annotations: READ, description: 'List the DM\'s music library in the order the Music pane shows it: every track by the name the DM reads (with its file name), its group and length, and the group names. Optional query by name.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Part of the track name.' } } } },
  { name: 'add_music', annotations: EDIT, description: 'Add an audio file, or every audio file in a folder, to the music library. Nothing is played.',
    inputSchema: { type: 'object', required: ['path'], properties: { path: { type: 'string', description: 'Full path of an audio file or a folder.' } } } },
  { name: 'add_music_from_youtube', annotations: EDIT, description: 'Download tracks from a YouTube video or playlist link into the music library, at most 20 per call (pick fewer from a long playlist). It starts the download and returns at once; list_music shows tracks as they arrive. Nothing is played.',
    inputSchema: { type: 'object', required: ['url'], properties: { url: { type: 'string' }, pick: { type: 'array', items: { type: 'string' }, description: 'Playlist entries to take, by title.' } } } },
  { name: 'delete_music', annotations: DELETE, description: 'Delete a track from the music library. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted. The track goes to the Trash in Settings for 30 days; undo_last_change brings it back. A track playing now is refused.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'The track name as list_music shows it.' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'rename_music', annotations: EDIT, description: 'Rename a track in the music library. Only the name the DM reads changes; the file keeps its name.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string', description: 'The track name as list_music shows it, or its file name.' }, newName: { type: 'string' } } } },
  { name: 'create_music_group', annotations: EDIT, description: 'Create a group in the music library with the tracks named. A group always holds at least one track.',
    inputSchema: { type: 'object', required: ['name', 'tracks'], properties: { name: { type: 'string' }, tracks: { type: 'array', items: { type: 'string' }, description: 'Track names as list_music shows them.' } } } },
  { name: 'rename_music_group', annotations: EDIT, description: 'Rename a music group. Its tracks come with it.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string' }, newName: { type: 'string' } } } },
  { name: 'delete_music_group', annotations: DELETE, description: 'Delete a music group. Its tracks stay in the library, in no group.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } } },
  { name: 'set_music_group', annotations: EDIT, description: 'Move tracks: into a music group, or into no group when group is empty, at a position there or at the end.',
    inputSchema: { type: 'object', required: ['tracks'], properties: { tracks: { type: 'array', items: { type: 'string' }, description: 'Track names as list_music shows them.' }, group: { type: 'string', description: 'An existing music group; empty takes the tracks out.' }, position: POSITION } } },
  { name: 'list_sounds', annotations: READ, description: 'List the Sounds pane in its order: every sound (the built-in ones and the DM\'s own) by the name the DM reads, its group, and the group names. Optional query by name.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Part of the sound name.' } } } },
  { name: 'add_sounds', annotations: EDIT, description: 'Add an audio file, or every audio file directly in a folder, to Sounds, each up to 10 MB; a file over that is named in the answer and the rest are added. They land at the top of the ungrouped sounds. Nothing is played.',
    inputSchema: { type: 'object', required: ['path'], properties: { path: { type: 'string', description: 'Full path of an audio file or a folder.' } } } },
  { name: 'rename_sound', annotations: EDIT, description: 'Rename a sound, built-in or the DM\'s own. Only the name the DM reads changes; the file keeps its name.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string', description: 'The sound name as list_sounds shows it.' }, newName: { type: 'string' } } } },
  { name: 'set_sound_group', annotations: EDIT, description: 'Move sounds: into a sound group, or into no group when group is empty, at a position there or at the end.',
    inputSchema: { type: 'object', required: ['sounds'], properties: { sounds: { type: 'array', items: { type: 'string' }, description: 'Sound names as list_sounds shows them.' }, group: { type: 'string', description: 'An existing sound group; empty takes the sounds out.' }, position: POSITION } } },
  { name: 'create_sound_group', annotations: EDIT, description: 'Create a sound group with the sounds named. A group always holds at least one sound.',
    inputSchema: { type: 'object', required: ['name', 'sounds'], properties: { name: { type: 'string' }, sounds: { type: 'array', items: { type: 'string' }, description: 'Sound names as list_sounds shows them.' } } } },
  { name: 'rename_sound_group', annotations: EDIT, description: 'Rename a sound group, built-in or the DM\'s own. Its sounds come with it.',
    inputSchema: { type: 'object', required: ['name', 'newName'], properties: { name: { type: 'string' }, newName: { type: 'string' } } } },
  { name: 'delete_sound_group', annotations: DELETE, description: 'Remove a sound group. Its sounds stay, in no group.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } } },
  { name: 'delete_sound', annotations: DELETE, description: 'Delete a sound, built-in or the DM\'s own. List what goes, get the DM\'s yes, then call again with confirmed: true. Without confirmed nothing is deleted. It goes to the Trash in Settings for 30 days; undo_last_change brings it back.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: { type: 'string', description: 'The sound name as list_sounds shows it.' }, confirmed: { type: 'boolean', description: 'true only after the DM said yes.' } } } },
  { name: 'load_floor_plan', annotations: EDIT, description: 'Draw a map\'s rooms, doors, lights and grid size from a floor plan (.dd2vtt, .uvtt or .df2vtt), as Draw Rooms does, and store the plan with the map. A Dungeon Alchemist map usually has one beside it. Without path, the plan stored with the map. Do this before drawing any outline of your own. A map with rooms (or lights) answers what would be replaced and changes nothing until confirmed: true.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: NAME, place: PLACE_OF, path: { type: 'string', description: 'The full path of the floor plan file (.dd2vtt, .uvtt or .df2vtt).' },
      confirmed: { type: 'boolean', description: 'true only after the DM said yes to replacing the rooms.' } } } },
  { name: 'load_module_text', annotations: EDIT, description: 'Load an adventure module\'s text (.txt, .md or a PDF) as the DM\'s module import does: its numbered locations become entries for link_room, its stat blocks join the bestiary. It replaces the module text loaded now.',
    inputSchema: { type: 'object', required: ['path'], properties: { path: { type: 'string', description: 'The full path of the module file.' } } } },
  { name: 'list_module_entries', annotations: READ, description: 'List the loaded module text\'s entries (heading and a short excerpt), optionally searched by name or key.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
  { name: 'link_room', annotations: EDIT, description: 'Link rooms on a map to module entries by heading: the room takes the entry\'s heading as its name and its text as notes, as the DM\'s pick in the room name list does. Notes the room already has stay unless replaceNotes is true. You pick each link; nothing is matched for you.',
    inputSchema: { type: 'object', required: ['name', 'links'], properties: { name: NAME, place: PLACE_OF,
      links: { type: 'array', items: { type: 'object', required: ['heading'], properties: { room: { type: 'string', description: 'The room\'s name, as read_scene lists it.' },
        index: { type: 'integer', minimum: 1, description: 'The room\'s place in read_scene\'s rooms list, from 1, for a room with no name or a shared one.' }, heading: { type: 'string', description: 'The entry\'s heading, or its key such as K12.' } } } },
      replaceNotes: { type: 'boolean', description: 'true replaces notes the room already has.' } } } },
  { name: 'import_maps_zip', annotations: EDIT, description: 'Merge an Evermist export .zip into the library, as the DM\'s Import does: new maps are added, maps both hold take the file\'s newer parts. Without confirmed: true it only answers what would be added and updated. Refused when it would update the map the TV shows, or with two maps open.',
    inputSchema: { type: 'object', required: ['path'], properties: { path: { type: 'string', description: 'The full path of the .zip.' },
      confirmed: { type: 'boolean', description: 'true only after the DM said yes to the list of what changes.' } } } },
];

const START_MS = 60000;
// ⚠ A CALL PAST THIS IS REFUSED AT BOTH ENDS, here and by the bridge's 413, never sent on as a closed app: that
// started a hidden Evermist and retried for a minute.
const MAX_CALL_BYTES = 1024 * 1024;
const tooLarge = bytes => 'The call is too large: it is ' + (Math.round(bytes / 10485.76) / 100) + ' MB, and Evermist takes at most 1 MB in one call. Send the text in smaller parts, over several calls.';

// The tools the bridge waits 5 minutes for instead of 20 s. ⚠ A TOOL THAT READS FILES BELONGS HERE: past its wait
// Claude is told the work goes on, and a same call while it runs is refused (`runningCalls`); a retry would do it
// twice, every map of a folder made again.
const SLOW = new Set(['import_monsters', 'import_spells', 'import_articles', 'create_scene', 'copy_scene', 'shrink_map', 'set_backdrop', 'view_scene', 'load_module_text', 'import_maps_zip',
  'load_floor_plan', 'add_picture', 'add_music', 'add_music_from_youtube', 'undo_last_change']);

// What the bridge does with a call: 'ask' the DM window, 'wait' for one still loading, or 'open' one unseen when the
// app runs with no window (a Mac keeps running with its window closed, and this shim starts only a closed app).
const callRoute = (hasWindow, ready) => (!hasWindow ? 'open' : ready ? 'ask' : 'wait');

// Where Claude looks to see a long call's work land.
const CHECK_WITH = { create_scene: 'list_campaign', copy_scene: 'list_campaign', import_maps_zip: 'list_campaign', set_backdrop: 'list_campaign',
  shrink_map: 'read_scene', load_floor_plan: 'read_scene', add_picture: 'list_gallery', add_music: 'list_music', add_music_from_youtube: 'list_music',
  import_monsters: 'list_bestiary', import_spells: 'list_spells', import_articles: 'list_articles', load_module_text: 'list_module_entries' };

// The calls the app is still working on, kept by the bridge. A call for the same work (tool and arguments) while one
// runs is refused: a slow tool's at once, any other's once its answer is overdue. Never refused as a failure.
// `activeAt()` is now while any call runs, else when the last one ended: the unseen app's idle clock.
function runningCalls(now = Date.now) {
  const byId = new Map();
  let endedAt = 0;
  const keyOf = (tool, args) => tool + ' ' + JSON.stringify(args, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v));
  const say = run => 'Still working on it' + (run.total ? ' - ' + run.done + ' of ' + run.total + ' done' : '') + '. The work goes on in Evermist and has not failed, so do not call it again: '
    + (CHECK_WITH[run.tool] ? 'check with ' + CHECK_WITH[run.tool] : 'read what is there') + ' in a minute or two to see it land.';
  return {
    // The refusal for a call the app is already doing, or '' when it may go ahead.
    busy(tool, args) {
      const key = keyOf(tool, args);
      const run = [...byId.values()].find(r => r.key === key && (r.slow || r.overdue));
      return run ? say(run) : '';
    },
    start(id, tool, args, slow) { byId.set(id, { key: keyOf(tool, args), tool, slow, overdue: false, done: 0, total: 0 }); },
    progress(id, done, total) { const r = byId.get(id); if (r) { r.done = Math.max(0, done | 0); r.total = Math.max(0, total | 0); } },
    // The answer Claude gets when the call outlasts the bridge's wait: the work goes on.
    overdue(id) { const r = byId.get(id); if (!r) return ''; r.overdue = true; return say(r); },
    end(id) { if (byId.delete(id)) endedAt = now(); },
    clear() { if (byId.size) endedAt = now(); byId.clear(); },
    activeAt() { return byId.size ? now() : endedAt; },
  };
}

function readAddress() {
  try { return JSON.parse(fs.readFileSync(process.env.EVERMIST_MCP || '', 'utf8')); } catch { return null; }
}

function postOnce(tool, args) {
  const at = readAddress();
  if (!at || !(at.port || at.socket) || !at.token) return Promise.resolve({ closed: true, text: CLOSED, isError: true });
  const body = JSON.stringify({ tool, args });
  const bytes = Buffer.byteLength(body);
  if (bytes > MAX_CALL_BYTES) return Promise.resolve({ text: tooLarge(bytes), isError: true });
  return new Promise(resolve => {
    // The socket file reaches an app outside Claude's network namespace (mcpBridge.js); the port is an earlier app's.
    const door = at.socket ? { socketPath: at.socket } : { host: '127.0.0.1', port: at.port };
    const req = http.request({ ...door, path: '/call', method: 'POST', timeout: 330000,
      headers: { 'content-type': 'application/json', 'x-evermist-token': at.token, 'content-length': bytes } }, res => {
      let out = '';
      res.setEncoding('utf8');
      res.on('data', c => { out += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(out)); } catch { resolve({ text: 'Evermist answered with something unreadable.', isError: true }); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve({ closed: true, text: CLOSED, isError: true }));
    req.end(body);
  });
}

const DBUS_TRANSPORT = /^(unix:(abstract|tmpdir|dir|runtime)=|tcp:|nonce-tcp:|launchd:|systemd:|autolaunch:)/;

// ⚠ ON LINUX CLAUDE'S APP STARTS THIS SERVER WITHOUT THE DESKTOP SESSION'S DISPLAY AND BUS, and Electron
// quits at once without a display. A missing or dead value is taken from the session's runtime folder.
function sessionEnv(env, runDir, x11Dir = '/tmp/.X11-unix') {
  const out = { ...env };
  const there = p => !!p && fs.existsSync(p);
  const first = (dir, re) => { try { return fs.readdirSync(dir).sort().find(f => re.test(f)); } catch { return undefined; } };
  if (!there(out.XDG_RUNTIME_DIR) && there(runDir)) out.XDG_RUNTIME_DIR = runDir;
  const run = out.XDG_RUNTIME_DIR;
  if (!out.WAYLAND_DISPLAY || !there(path.resolve(run || '/', out.WAYLAND_DISPLAY))) {
    const w = run && first(run, /^wayland-\d+$/);
    if (w) out.WAYLAND_DISPLAY = w; else delete out.WAYLAND_DISPLAY;
  }
  // Electron picks Wayland by the session type, as it does when the DM starts it.
  if (out.WAYLAND_DISPLAY && !out.XDG_SESSION_TYPE) out.XDG_SESSION_TYPE = 'wayland';
  const local = /^:(\d+)(\.\d+)?$/.exec(out.DISPLAY || '');
  if (!out.DISPLAY || (local && !there(path.join(x11Dir, 'X' + local[1])))) {
    const x = first(x11Dir, /^X\d+$/);
    if (x) out.DISPLAY = ':' + x.slice(1); else delete out.DISPLAY;
  }
  if (!there(out.XAUTHORITY)) {
    // KDE's xauth_*, GNOME's .mutter-Xwaylandauth.*
    const a = run && first(run, /^(xauth_|\.mutter-Xwaylandauth\.)/);
    if (a) out.XAUTHORITY = path.join(run, a); else delete out.XAUTHORITY;
  }
  const bus = out.DBUS_SESSION_BUS_ADDRESS || '';
  const busPath = /^unix:path=([^,;]+)/.exec(bus);
  if (!(busPath ? there(busPath[1]) : DBUS_TRANSPORT.test(bus)) && run && there(path.join(run, 'bus'))) {
    out.DBUS_SESSION_BUS_ADDRESS = 'unix:path=' + path.join(run, 'bus');
  }
  return out;
}

// ⚠ A COPY STARTED HERE SITS IN CLAUDE'S OWN SCOPE AND DIES WHEN THAT SCOPE STOPS, and a menu launch hands
// this copy the DM's window. systemd-run gives it a scope of its own while the user's systemd runs.
function ownScope(argv, env, runDir) {
  const dirs = [...String(env.PATH || '').split(':').filter(Boolean), '/usr/bin', '/bin'];
  const bin = dirs.map(d => path.join(d, 'systemd-run')).find(p => fs.existsSync(p));
  if (!bin || !fs.existsSync(path.join(runDir, 'systemd', 'private'))) return argv;
  return [bin, '--user', '--scope', '--quiet', '--', ...argv];
}

// Evermist with no window, from the command EVERMIST_LAUNCH names. A second start is harmless: the app
// keeps one copy per library and the extra one quits. Answers null, or the start whose `failed` turns to the
// reason once the app exits with an error.
function startApp() {
  let cmd;
  try { cmd = JSON.parse(process.env.EVERMIST_LAUNCH || 'null'); } catch { cmd = null; }
  if (!Array.isArray(cmd) || !cmd.length) return null;
  const linux = process.platform === 'linux';
  const runDir = linux ? '/run/user/' + process.getuid() : '';
  const env = linux ? sessionEnv(process.env, runDir) : { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const argv = linux ? ownScope([...cmd, '--background'], env, runDir) : [...cmd, '--background'];
  // What the app prints while it starts, beside its address file, so a start that fails says why.
  const logFile = path.join(path.dirname(process.env.EVERMIST_MCP || ''), 'mcp-start.log');
  let out = 'ignore';
  try { out = fs.openSync(logFile, 'w'); } catch { /* no log */ }
  const start = { failed: '' };
  try {
    const child = spawn(argv[0], argv.slice(1), { detached: true, stdio: ['ignore', out, out], windowsHide: true, env });
    child.on('error', err => { start.failed = err.message; });
    // ⚠ EXIT 0 IS NOT A FAILURE: the extra copy quits so, and so does the restart that turns on software drawing.
    child.on('exit', code => { if (code) start.failed = lastLines(logFile) || 'it quit with code ' + code; });
    child.unref();
    return start;
  } catch { return null; }
}

function lastLines(file) {
  try { return fs.readFileSync(file, 'utf8').split('\n').map(l => l.trim()).filter(Boolean).slice(-2).join(' ').slice(-300); } catch { return ''; }
}

const wait = ms => new Promise(r => setTimeout(r, ms));

// A closed app is started once, and a starting one is waited for, up to START_MS.
async function callApp(tool, args) {
  let r = await postOnce(tool, args);
  if (!r.closed && !r.starting) return r;
  const start = r.closed ? startApp() : null;
  if (r.closed && !start) return r;
  const until = Date.now() + START_MS;
  while (Date.now() < until) {
    await wait(500);
    if (start && start.failed) return { text: 'Evermist could not start (' + start.failed + '). Ask the DM to open it, then try again.', isError: true };
    r = await postOnce(tool, args);
    if (!r.closed && !r.starting) return r;
  }
  return { text: 'Evermist did not start in time. Ask the DM to open it, then try again.', isError: true };
}

async function handle(msg) {
  const p = msg.params || {};
  switch (msg.method) {
    case 'initialize':
      return { protocolVersion: PROTOCOLS.includes(p.protocolVersion) ? p.protocolVersion : PROTOCOLS[0],
        capabilities: { tools: {} }, serverInfo: { name: 'evermist', version: '1' },
        instructions: INSTRUCTIONS };
    case 'ping': return {};
    case 'tools/list': return { tools: TOOLS };
    case 'tools/call': {
      if (!TOOLS.some(t => t.name === p.name)) throw Object.assign(new Error('Unknown tool ' + p.name), { code: -32602 });
      const r = await callApp(p.name, p.arguments || {});
      const content = [{ type: 'text', text: String(r.text) }];
      if (r.image && r.image.data) content.push({ type: 'image', data: r.image.data, mimeType: r.image.mimeType || 'image/jpeg' });
      return { content, isError: !!r.isError };
    }
    default: throw Object.assign(new Error('Method not found'), { code: -32601 });
  }
}

const send = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');

async function onLine(line) {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
  if (msg.id === undefined) return;   // a notification: nothing to answer
  try { send({ jsonrpc: '2.0', id: msg.id, result: await handle(msg) }); } catch (err) {
    send({ jsonrpc: '2.0', id: msg.id, error: { code: err.code || -32603, message: err.message } });
  }
}

function serveStdio() {
  let buf = '';
  const inFlight = new Set();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const p = onLine(buf.slice(0, i));
      buf = buf.slice(i + 1);
      inFlight.add(p);
      p.finally(() => inFlight.delete(p));
    }
  });
  // Input closing is the client leaving, but an answer already on its way still goes out.
  process.stdin.on('end', () => Promise.allSettled([...inFlight]).then(() => process.exit(0)));
}

// ⚠ NEVER GATE THIS ON require.main. Claude's built-in Node loads the file from its own launcher, so it
// is not the main module there, and a server that waits for that never answers. Only Evermist's main
// process requires it for the tool list.
if (process.type !== 'browser') serveStdio();
module.exports = { TOOLS, SLOW, MAX_CALL_BYTES, tooLarge, callRoute, runningCalls, sessionEnv, ownScope };
