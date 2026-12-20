# Decisions - the Claude connection

What was decided about the AI assistant's local MCP connection and the tools it gets, and why it held.
The code is `src/mcp/` and `electron/mcpShim.js`; how it works now is in [architecture/claude-connection.md](../architecture/claude-connection.md).

Status tags and the paragraph budget: see the main ledger's header.

---

## Connecting

### Evermist writing itself into Claude's config file · `REJECTED` (2026-10-10)
Built first: every launch merged an entry into `claude_desktop_config.json`, in `%APPDATA%\Claude`
and the Microsoft Store build's package folder. A running Claude rewrote the file from the copy it
read at startup and dropped the entry, so it held only when Evermist launched while Claude was
closed. Replaced by a desktop extension (`.mcpb`) Settings hands to Claude, which Claude installs
and keeps. Evermist never writes another app's files.

### Moving the campaign out of the browser storage for a closed app · `REJECTED` (2026-10-10)
Claude reaching the campaign with Evermist closed would have needed it in plain files. Rejected as
a large change with risk to saved data. A closed Evermist starts unseen for the call instead, one
copy per library, and quits after fifteen idle minutes.
**Reopened 2026-11-05** for sync only: a library in a cloud folder as plain files (BACKLOG 271); it does not replace Export/Import, resolved in `docs/decisions/storage-and-packaging.md`, "Sync runs through Google Drive, beside Export and Import".

### The Settings line says to press Connect again after an update · `SETTLED` (2026-10-31)
The sentence "After an update, press Connect to Claude again." is permanent under Connect to Claude, because the installed extension holds its own copy of the tools. **Rejected:** showing it only after pressing Connect, or only after an update.

### The unseen start goes on Wayland on a Wayland session · `SETTLED` (6.12.3)
It matches the DM's own launch, with the X11 key restored as the fallback. A failed start reports its reason at once; exit 0 keeps the wait. The report of an app answering "still starting" for over a minute came from Claude Desktop's own network namespace: 127.0.0.1 there never reaches an app the DM opened from the menu.

### On Linux the connection also goes through a socket file · `SETTLED` (6.12.3)
The app listens on `mcp.sock` in its data folder beside the port, and the shim takes the socket when `mcp.json` names it. A pathname socket reaches across network namespaces; the port stays for an earlier extension. **Rejected:** starting the app inside Claude's namespace, which leaves the DM's own window out of reach.

## The tools

### Claude's map tools: shapes and limits · `SHIPPED` (4.13.0)
Positions are percent of the map; rooms, effects and lights are numbered from 1 in `read_scene`. Cut and
split act on the named room only, where the DM's tools act on every room the shape crosses: a recorded
departure. Lights have no per-light switch, so Claude toggles all of a map's lights at once. A YouTube
download returns at once and fills in the background, since it outlasts the call's 330 s limit. A deleted
music track or map goes to the Trash for 30 days (amended 2026-11-09, see "Each computer keeps its own Trash"); Claude still asks in the chat first, which is where a wrong target is caught, and may now delete an animated map.
One IPC reads prep files from a path, checked by extension (floor plans 150 MB, text and PDF 20 MB, bestiary
.json 20 MB). One helper, `mcpEditMap`, carries every live map change, and the change also goes on the
DM's Ctrl+Z stack so neither undo drops or resurrects the other.

### The assistant fills the whole notes model · `SHIPPED` (4.18.0, 2026-10-31)
Claude gets everything the Notes window offers: create, rename, nest, reorder and delete factions and lore, and read and write every note kind with mentions and "Appears in". Deletes keep `confirmed: true`, and deleting an entry lists its children. A module NPC with no stat block becomes a blank Bestiary entry with a note, as "+ New monster or NPC" does. `create_entry` refuses a name already in that kind and names the existing entry, so reuse comes before create. The assistant may add mentions to the DM's own notes, changing only the name into a link.
**Link rule:** the first mention of a thing per note is linked, later ones stay plain, and an entry is never linked inside its own note. Per note and not per campaign, so "Appears in" lists every note naming it. This is guide text and not enforced by the app, as is "one session's chapters at a time", which has no size cap. **Rejected:** a per-campaign link rule; an app-side size cap. **Parked:** links to fights (BACKLOG 250). *Now built in 5.1.0, see "A fight is a mention kind".*

### One review and one undo for a whole assistant prep run · `REJECTED` (2026-10-31)
Closed unbuilt (was BACKLOG 243). No real prep run has shown the need. The official MCP servers of Notion, Figma, Linear and GitHub have no run-level undo and lean on the host app's own history. The assistant can delete what it made (each delete asks), and a backup before a big run restores everything. **Gap left:** notes the assistant rewrites while Evermist is closed are recoverable only from a backup, and an Evermist started unseen for an AI call loses its undo history when it idle-quits or the DM opens the app, because the page reloads. Revisit only if a real prep run shows the problem. **Note 2026-11-05:** a backup is no longer a stated purpose for recovery (PRODUCT.md, "Backup exists to sync the DM's machines"), so that net is not promised. Summary-UI prototypes sit in `.claude/private/design/item-243/review.html`.

### The assistant's fight HP: the damage box and a per-fight max · `SHIPPED` (5.14.7, 2026-11-19)
A row's `hp` is the table's damage and healing line, after the max its stat-block copy holds. The tool gave it no description and `read_fight` called it HP, so max HP went into it as a bare number, which the table cannot add up (no bloodied, no down). Settled: a bare number is refused with what to send instead; `maxHp` sets one row's max in its own stat-block copy, so a fight can differ from the bestiary without touching it; `read_fight` answers max HP, current HP and the damage line apart. **Rejected:** taking a bare number as the max, as the table's own first typed number does, since the assistant meant damage as often as max.

### The assistant copies a map instead of importing it again · `SHIPPED` (5.14.7, 2026-11-19)
With no copy tool, a map copy was made by importing its source file again, and Compression is per computer, so the copy landed uncompressed (6000×5250, 245 MB) while the original was small. `copy_scene` copies the stored record with its own file (a shared path would go with the first delete), fresh edit times so sync sends it as a new map, and the source's own mentions pointed at the copy. `create_scene` and `copy_scene` state the pixel size and warn about an animated map past 4K (`mcpSizeNote`).

### The assistant shrinks a map already in the library · `SHIPPED` (5.14.7, 2026-11-19)
`shrink_map` runs the import's converter on a stored animated map and scales every pixel-space field by the width ratio: rooms with holes, rounded corners and curve handles, effects, lights, the grid's cell and crossing (`mcpRescaleScene`, additive, never a key list). Doors are `{edge, t}`, the fog picture is drawn stretched and the floor plan scales by `mapWidth`, so those stay. The new file waits as `.import` until the record saves, a failed swap puts the old record back, and sync hashes the map again once the file is in place. **Permanent, with no undo step**: the original is not kept (PRODUCT.md, "Compression is opt-in"), so the tool asks for the DM's yes in its description. Refused for the TV's map, for a map the DM has open, whose live copy would save the old positions back, and while Evermist runs without its window (`--background`), where video frames are not proven to arrive. A since-deleted rig scenario drove a 4800×2700 VP9 WebM through it.

### A floor-plan room from a point · `SHIPPED` (5.14.7, 2026-11-19)
A doorless plan merges rooms through every opening, and tracing one by hand took a 58-point outline. `create_room` takes `at` and `close`: each closer's ends snap onto the plan's walls within 0.75 of a square, join the stored plan as portals marked `evermistCloser`, and the unchanged face walk closes the room; the smallest face under the point wins, wall loops inside become holes (`mcpRoomFromPoint`). The closers stay, so a later room needs only its point; an older release reads them as ordinary portals. **Rejected:** showing the plan's walls in `read_scene`, and a fixed-shape split line, which needs exactly two crossings.

### The assistant lays out notes like a module · `SETTLED` (2026-11-19, 5.14.7)
Option C of three. Place notes are timeless: a group is the region and who lives there, a map its overview, terrain rules and exits, a room what is seen, hidden, checked and found, with its fight linked. A character's own note is their Bestiary entry. Each session's plan is a lore entry under "Сессии", and no episode number or order goes into place notes. Prep kept outside Evermist is the source the notes copy. Guide text and tool descriptions only.

### Claude edits a light and adds sounds from a folder · `SHIPPED` (6.4.2, 2026-12-10)
`edit_light` moves, resizes or changes a light; `add_sounds` accepts a folder. Claude's delete tools send to the Trash like the DM's (see "Every computer keeps its own Trash").

### AI-assistant undo and edits are serialised per target · `SETTLED` (2026-11-04)
Undo of an assistant-created map (`create_scene`, `import_maps_zip`) is refused while the map is open, in a column or on the
TV, and the step is kept. Map edits and notes writes run one at a time per target (`mcpInTurn`), not globally, so a quick
call never waits behind a slow import past the bridge's 20 s reply timeout.

### Review leftovers closed in one pass · `SETTLED` (2026-11-05)
Russian default fight names are translated at display and stored names stay English. Undoing the AI's fog-theme edit restores
only the theme. AI weather is its own part. AI edits give old rooms the shared `legacy-<id>` uid. Unknown fields on groups,
roads, road ends, part times, the party marker, Notes entries and imported scene records survive a round trip, so rollback
loses nothing. `set_fog_look` takes weather too, one undo step per call covering only what it set.

### Review fixes to the Claude connection · `SETTLED` (6.4.1, 2026-12-10)
`add_picture` and `set_backdrop` carry one picture per IPC call. A fight edit by Claude writes only `evermist.combatFights`; a long answer reports "still working", and a queued music job resumes (`evermist.mcpMusicJob`). On a Mac with the window closed a Claude call opens the DM window unseen; Claude's 15 minutes of quiet closes it again rather than quitting, and a running call keeps an unseen Evermist awake. `NE_KINDS` is a table, tied by test to the shim's `ENTRY_KINDS` and `MPE_KIND_SAY`; `SLOW` lives in `mcpShim.js`, tied by test to the shim's tools and the window handlers.

### Claude gets Spell Book tools, and imports whole site lists · `SETTLED` (6.15.1, BACKLOG 376)
Claude lists, reads, adds, edits, deletes and imports spells, each change one undo step, refused if the DM changed the spell since. `uid`, `url`, `aliases`, `system` and `notes` are never patched, and there is no `duplicate_spell`: Claude reads a spell and adds it with the same fields. `import_spells` takes up to 10 links, spell pages or site lists, read by the Book's own Import. A call that would read more than 20 new spells reads nothing and answers the count and minutes, and Claude asks the DM before calling again with `confirmed: true`. Rejected: single pages only, up to 10 per call as with monsters, which cannot take a whole list. Out of scope: PDF book import (BACKLOG 375) and spells in a monster's edit mode (BACKLOG 378).
