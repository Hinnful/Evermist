# Decisions - UI and the control panel

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about the **DM's chrome** - the
toolbar, the control panel and its tabs, the scene library, the minimap's furniture and the
dialogs - and why it held.

The Player view has no UI at all, so nothing here reaches it. The layout rules
that bind while editing this chrome are in the `dm-ui` skill, button identity and the rest of the look in
[.claude/rules/design-system.md](../../.claude/rules/design-system.md); the
stylesheet cascade is in [src/css/CLAUDE.md](../../src/css/CLAUDE.md); how the panels are
wired is in [ARCHITECTURE.md](../ARCHITECTURE.md).

Status tags and the paragraph budget: see the main ledger's header.

---

## The dock (2026-10-02)

Twenty-three prototypes settled the DM screen's new shape; the last one, v23, is what shipped.
Each entry below names the earlier call it reverses. Those entries stay as the record of why
the old shape held while it did.

### The DM screen is one dock on the right edge, with an icon rail · `SETTLED` (2026-10-02)
Five floating places held the controls - the control panel, the room card, the top play group,
the Scenes button and the help corner - and each opened its popups somewhere else. One dock now
holds them: an icon rail on the right edge, one pane beside it, over the map and never narrowing
it. Reverses the icon rail rejected on 2026-08-30 ("icons alone do not say fog or grid"): the
panes now carry their own titles, so a rail icon only has to find the pane. Reverses the
Fog/Grid/Player tab bar and the panel's place under it. The open pane and the width persist under
new keys, never `evermist.cpPane`, which the previous release reads.

### A panel docked to the window's edge, for the fight table · `REJECTED` (2026-10-02, stands)
The dock is not the fight table's model. A dock pane was too narrow for the fight table and for
the Bestiary's stat blocks, so the fight table stays a free window and the Bestiary and the scene
library open from the rail as centred windows. All three wear the dock's grey.

### Scene control follows Figma's right panel · `SETTLED` (2026-10-02, **superseded 2026-11-07** by "Map settings is words, pills and switches")
Fog, Rooms, Grid, Player and My seat, one section each. An eye means shown or hidden and ends its
row; a closed eye wears the blue tint. **Reversed in part by** "The fog and the toolbar are rebuilt for a first-time DM": on the bar an eye
acts at once (Reveal all, Hide all), Scene control's layer eyes keep this meaning, and the minimap's
players' view button wears a TV icon so an eye never means "view" (**the minimap button was removed 2026-10-23**; see "TV setup is one window"). Numbers are fields with a leading icon you drag to scrub,
with no slider and no label. Movement was a preset dropdown and an eye (**superseded 2026-11-04** by "Fog themes replace the fog's look controls"). Reverses "The Animation and Grid Type rows carry no pill": both rows are gone,
into the dropdown and a two-way segment. Reverses PRODUCT.md's "Cell size keeps its slider": the
cell size is a scrub field. The pane drives `#cp-legacy`, so no behaviour code changed.

### Map settings is words, pills and switches · `SETTLED` (2026-11-07)
BACKLOG 255. The pane stopped following Figma's right panel (unlabelled scrub fields, eyes ending rows, no labels, "Sources" rows). Every control has a small sub-header; a pick-one is the app's own grey segment pill with icons, names in tooltips; a section that can be turned off has a knob switch on its title; Reset is a frameless word on the title and asks first; actions are grey labelled buttons, no bare icons beside rows. Rejected: Excalidraw-style separate buttons (a second look beside the segment pill used in Type, Hints, Shrink big maps and the toolbar wells); a two-column layout (halves the opacity slider, pairs unrelated controls); the line look in a pop-out (opacity must take one drag); picture tiles for weather and fog (about three times as tall); full-width pickers and colour squares (gaps grow with the dock); a revert arrow per sub-header (Reset covers the grid); Fit to map as a blue word on the heading or inside the stepper. Weather and fog themes are icon pills with no heading value, since they are kinds, not amounts; "No weather" has a crossed circle so it is not a sun. Fog themes are cloud, three drops, round flask, icicles and flame, each in its doorLight colour; rejected icons: crystal, ice cube, thermometer, test tube, splatter, dripping blood, one cloud in five colours (Default and Ice look alike). The title keeps a capital F, a deliberate exception to sentence case, because Fog is the signature feature. This supersedes the dropdowns for Weather presets and fog themes.
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): Reset wears an icon ("↺ Reset"), and Hints is a switch, not a pill.

### Map settings stays one rail pane · `SETTLED` (2026-11-07)
Splitting it into rail tabs was rejected: a newcomer must guess which tab holds a setting, the rail would overflow a 768px screen, and the Fog/Grid/Player tab bar was already replaced by one pane on 2026-10-02. If height becomes a problem, sections fold; they do not become tabs.

### Grid line style, steps and colour presets; Rooms and lights as one section · `SETTLED` (2026-11-07)
Grid: a knob switch on the title; cell size a -/+ stepper in px (1 px steps, typeable, 10-400) with "Fit to map" and a dim "N x M squares" readout; line style Solid/Dashed/Dotted; thickness Thin/Medium/Thick = 1/2/4 px (an old odd width lights none and still renders); colour five presets plus a multicolour square for the picker, since DMs do not use a picker's full range. Typing the square count instead of pixels is `PARKED` until the pane has been used (doubt about hex grids). Rooms and lights is one section: "Room names" and "Lights" switches, and the floor plan is a file card (Draw rooms, Draw lights, a trash that removes the plan after asking; drawn rooms and lights stay). One loader serves both. The card says "Floor plan", not a file name: storing a name is a new field that sync, backup and import would carry, so it is `PARKED`. Module text moved to Settings' Campaign section as the same card, being stored once per campaign. The knob switch coexists with Settings' Hints On/Off pill for now.

### The TV zoom stepper is gone · `REVERTED` (2026-10-02)
The − / % / + stepper in the Player tab duplicated the minimap's wheel, which stays. The minimap
moved to the bottom-left corner, square, with Sync View and Lock on it and the TV's edges dotted
across it.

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

### Two maps: the Room tab edits the room in its column · `SETTLED` (2026-10-02)
A column has no dock, so it reports its selected room to the DM window and every edit goes back to
that column alone, aimed at the column the fields were filled from rather than the one selected
now. A column refuses an edit once its selection has moved on. Two columns number rooms alike, so
the tab tells rooms apart by column too. The left panel is that tab now.

### The toolbar follows Figma: chevron lists and one operations button · `SETTLED` (2026-10-02)
Select, Shape ▾, Merge / Cut out / Split ▾, Brush, Door, then snap, straighten and Rooms/Effects,
in 36px boxes. A chevron or a right-click opens each list. Reverses "Every repair is on both bars"
as three buttons: they are still on both bars, behind one button wearing the last pick, and
picking Split disarms the other two. Reverses the corner tick and the right-click-only flyout, and
"A helper that is on no longer wears the picked tool's box": its underline went with the outlined
pick. Blue now means on or in use: solid for the tool in hand, a tint for a switch.
**Reversed in part by** "The fog and the toolbar are rebuilt for a first-time DM": the operations button and Door leave the bar. The repairs are
keys while a shape is drawn and one icon at the end of the row; the Shape list holds shapes only.

### On the narrowest window the toolbar gives way into the minimap's corner · `REVERTED` (2026-10-08)
The toolbar centres between the minimap and the dock. On a window too narrow for both, such as the
rig's 1008px, it slides over the minimap's right edge and never under the dock. Reversed by "The
toolbar is centred on the window, always" below.

### Settings gathers what applies to every scene · `SETTLED` (Half and Feather superseded by "Fog in every map is gone", 2026-11-08)
Language, Shrink big maps, Half and Feather, and the About block with the version and What's new.
Reverses "About moved into the legend" and the compression pill in the library header. Feather now
persists under `evermist.fogFeather`, like Half; Fog Reset still sets it back. Backup stayed in
the library.

### Flat-top hex is gone, with a one-way loss · `REVERTED` (2026-10-02)
A saved flat-top grid loads as pointy-top through a normaliser in `applyGridConfig`, with no
error. Its cells need one recalibration, and a rollback does not bring flat-top back.

### Music and Sounds are players in the dock · `SETTLED` (2026-10-02)
A round play/pause, the track, level bars, the state line, the volume slider and the download bar;
the sounds are tiles two to a row. The top play group and its pills are gone. Music groups came
later the same day, below. **Amended 2026-11-12:** sounds are 30px rows, not tiles ("Music, Sounds and Pictures share one
list pattern").

### A music group is a name a track carries, never a subfolder · `REJECTED` (2026-10-02)
Subfolders of the music folder were built as groups and dropped the same day: nothing in the app
can make one, and a DM will not arrange an app's data folder by hand. Where a group is kept and why
is in `musicGroups.js`.

### A group is renamed by its name alone · `REVERTED` (2026-11-12, a group renames through its ⋯)
The pencil beside a group's name is gone, in the scene library and in Music: two ways to the same
action is one too many. It had been added because a bare name read as a label; the name now
lightens on hover instead. A group's ⋯ now holds Rename and Ungroup, in every library list.

### A Sources row is the button · `SETTLED` (2026-10-02)
The grey row was already button-shaped, so it is the button: the floor plan row picks a
`.dd2vtt` and then names its room count, the module text row opens its panel. The icon beside
each does the next thing: Draw Rooms, and removing the module text. A folder icon beside the
row was built and dropped as the same action twice.

### A dropdown's list opens under the dropdown · `SETTLED` (2026-10-02)
Figma's way, the check on the left, at least as wide as the dropdown, above it where the window
runs out. Pop-outs that are panels (a colour picker, Custom movement) still open beside the dock.

### The toolbar never moves with the dock's pane · `SETTLED` (2026-10-02)
Its place comes from the window alone, and the pane stops at it. A rail border that only appeared
with the pane open, and a zoom read off the dock's own snapped border, each moved it a pixel;
the rail border is now always there and the zoom is read off a rail button. Its place is now the
window's centre, not the gap between the minimap and the dock (see the left panel, below).

### Grid and fog colour are undoable · `SETTLED` (2026-10-02)
They never were, 3.11.0 included: a focused field's own text undo made it look so. They ride the
same history as light entries with no fog image, one per drag or scrub. With two maps, Ctrl+Z
reaches the selected column. A successful undo says "Undone", because a note or a colour can
change with nothing on screen showing it.

## The left panel (2026-10-08)

Notes for the campaign, the scene and the room, and the room itself, moved to a panel on the left.
Backlog item 140 part 1; the spec was gitignored and is not needed to pick the work up.

### Notes live in a left panel, and the Room tab is gone · `REVERTED` (2026-10-16, Notes on the rail)
A scene with no rooms had nowhere to keep notes, and neither did the campaign. A full-height panel
on the left, the dock's mirror, holds breadcrumbs Campaign › Scene › Room over one level's notes. The
selected room's name, module dropdown, Delete, notes and pictures render in it, so the dock lost
its Room tab and `dockSyncRoom`. Picking a room opens a shut panel without changing what the DM
keeps open. The room's logic stayed in `roomCard.js` and `roomPictures.js`; only the host moved.
Reverses "The room card became the dock's Room tab". Nothing in the panel reaches the TV.

### The three levels never merge, and a crumb only picks a level · `SETTLED` (2026-10-08)
The panel follows the selection: the room if one is selected, else the scene. A crumb picks a level
(`notesLevelPick`) and changes nothing else, so the room keeps its crumb while the scene's notes
show. A new room pick, a deselect or a scene switch returns to following. Rejected: a crumb that
deselects the room. Never trust the `hidden` attribute on `#panel-room`: `.dk-room` sets `display`,
which beats it, and both levels then showed at once until `notesPanel.css` ruled it out.

### The toolbar is centred on the window, always · `SETTLED` (2026-10-08)
No dock pane, notes panel or minimap moves it. Each panel stops short of it where the window allows,
and only a panel's narrowest width may cover it, as the dock can on the rig's 1008px. Reverses the
toolbar's slide between the minimap and the dock, and the `--tb-left` and `--tb-right` that did it.

### The minimap stays in its corner and the notes end above it · `REVERTED` (2026-10-16, Notes on the rail)
Reverses the minimap moving with the notes panel, and the notes panel as a full-height pane. The
minimap is fixed to the window's bottom-left corner; the panel's bottom edge is the minimap's top
(`--mm-top`, set by `minimap.js`). On the world map, which hides the minimap, the panel takes the
whole height.

### Scene control has no Player section · `SETTLED` (2026-10-13)
Opening the Player, Fullscreen, Sync View, Lock, Send and Auto / Manual moved onto the minimap
(`tvControl.js`), and the dock header's "On the TV" dot went with them. The hidden legacy buttons in
`#cp-legacy` stay as the back end the minimap clicks, because the rig opens the Player through
`#btn-player`. The TV is every screen but the one holding the DM window; a picked screen is
remembered in `evermist.tvScreen`, which the previous release never reads.

### My seat became Seat alignment, in Settings · `SETTLED` (2026-10-17)
In Scene control, labelled 0° to 270°, it read as turning the map: a first-time DM used it to fix a
sideways map and expected the TV to turn. It moved to Settings as the TV seen from above, holding the
open map dimmed, with a chair on each side; the DM's chair turns the laptop map exactly as before, from
the same `evermist.seatTurn`. Two pictures were prototyped and dropped: the map on a laptop at the
chair, and a DM screen on the TV's edge. Explaining what the setting does is left to a later
first-time hint, since it is an advanced setting.
**Amended 2026-11-08:** the drawing became four icons (a TV with a chair below, above, left, right), same `evermist.seatTurn`; see "Settings is Interface, Campaign and Integrations". The reason stands: chairs around a TV, never angles.

### The shut panel is a floating icon, not a rail · `REJECTED` (2026-10-08)
A 44px rail with one button was built first and read as an empty strip. The panel now shuts to a
36px plate at the top left, and a chevron in its header shuts it. The minimap sits to the panel's
right and moves with it.

### Notes are stored as a scene field and one campaign value · `SETTLED` (2026-10-08)
Scene notes are a `notes` string on the scene record, never snapshotted in `doAutoSave` or an edit
made while the fog encodes is overwritten. Campaign notes are `localStorage` `evermist.campaignNotes`.
The IndexedDB version did not move, because the previous release cannot open a newer one. A backup
carries `notes` per scene and the campaign's as `campaign.json` at the zip root. A restore adds the
backup's campaign notes below the DM's, once, and names anything unreadable in one dialog. Pictures
stay on rooms until the gallery (backlog 161).

---

## Notes on the rail (2026-10-16)

The left panel moved into the dock. It clashed with the minimap for the bottom-left corner and took a
full-height strip of the map.

### Notes is a dock tab like any other · `SETTLED` (2026-10-16)
A rail tab under Scene control opens the same breadcrumbs, notes and room header as a pane; one pane at
a time, the dock's width, no chevron, no floating icon. The left side holds the minimap alone. Nothing
about the notes themselves changed: the same storage, so the previous release still shows them in its
panel. `evermist.notesPanelOpen` and `evermist.notesWidth` are no longer read or written.

### A room pick switches an open dock to Notes and never opens a shut one · `REVERTED` (2026-10-30, Notes window)
With another pane open, a new room pick, or a switch to another room, opens Notes. With the dock shut it
stays shut and the Notes tab wears the open tint; a click on it opens Notes. A deselect does nothing.
Rejected: returning to the earlier pane on deselect, which closed scene or campaign notes read from the
breadcrumbs while a room was picked, and was one more rule to learn.

### Notes stacked over the open pane · `REJECTED` (2026-10-16)
Prototyped so Notes and Sounds could show together: Notes as an on/off tab taking the top of the dock,
any other pane below it, a line between them to drag. Rejected as too complicated for what is meant to
be the easiest thing in the app to understand.

### The rail's dot marks a window open outside the rail · `SETTLED` (2026-10-16)
The fight table and the Bestiary wear it while open, and neither wears the tab's tint. No pane tab
wears a dot.

## The Notes window (2026-10-30)

Notes left the dock for a free window with the whole campaign as a tree beside the note.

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

---

## The windows (2026-10-03)

Item 150 redesigned every window the dock redesign had only recoloured. The prototype rendered
the app's own markup under the proposed stylesheet, and an audit measured each rule below.

### Every window outside the dock is one shell · `SETTLED` (2026-10-03)
Item 150, settled over four prototype rounds. A centred window has a 48px header with a 14px bold
title, its count, its actions and one close cross last; a free window (the fight table, the stat
block) carries the dock's 12px bold title. Controls in a window are 28px, a step above the dock's
26px. Widths are three: 360 for a question or a progress bar, 480 for a list, 720 for a reference;
the scene library fills the screen (the Bestiary became a free window, see below). A window's title is the name of the button
that opens it, so "Scenes" became "Scene library" and "Add music" became "Add from YouTube".
Rejected: the first round, which gave each window its own header, close and button sizes and read
as inconsistent at a glance.
**Superseded in part 2026-11-22** (`.claude/rules/design-system.md`): the dock's 26px controls become 28, one height with the windows'.

### Buttons are three kinds and an icon button · `SETTLED` (2026-10-03)
Primary wears the blue tint, one per window, and only where the window has an action it exists
for: the stat block popup has none. Secondary is grey. Destructive has no fill and carries the
trash; it turns red only under the pointer, and sits on the right in every footer and dialog.
No button has an outline; a focus ring shows only on keyboard focus. An icon beside a label sits
1px under the box centre, because Segoe UI's letters sit low in the line; the trash stays centred,
since its lid makes it read low once moved. Rejected: a grey-filled destructive button, one red at
rest, one on a footer's left while the next dialog put its own on the right, and a Done button in
a window where nothing waits to be accepted.
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): the rejection of red at rest no longer covers a delete question's last
button, which is solid red; every other destructive control stays red only under the pointer.

### Selection follows Gmail, not a tinted header · `SETTLED` (2026-10-03)
Reverses the selection bar that replaced the header in the scene library, the Bestiary and the
music download panel. The header never changes now: each list has a toolbar above it starting
with an all/none tick, a partial selection shows a dash, and ticking writes "N selected" with the
actions beside it, Delete last, and the list's count on the right. Ticks in a list show at all
times. Rejected: Material's tinted bar, on product grounds and because it squared off the panel's
rounded top corners; a Select all button beside the tick; ticks shown only on hover; "picked" for
"selected".

### Toasts are one style in one stack · `SETTLED` (2026-10-03)
Five toasts in four styles and three places became one stack above the toolbar: Undone, a removed
scene with Undo, a notice, the floor plan found, and an update. The update toast keeps the reason
it sat where it did: it stays clickable over any window's dimmer. A toast's action is blue text
with no fill; a filled button was tried and read as heavier than the message. The floor-plan
toast keeps its door count after the rooms, because the Draw them it offers draws both. Rejected: a toast
that announces an install as a fact, because an update is always the DM's choice.

### Both stat blocks share the Bestiary page's type · `SETTLED` (2026-10-03)
Reverses "the system blue" kept in "The bestiary is a table beside a one-column page": blue now
means on or in use, so the labels, dice and to-hit turned white or dim. The size and weight stay:
AC and HP as large heavy numbers, Initiative and Speed bold, each ability its own big modifier,
the name and the section headings large. Flattening them to the dock's type was tried and
rejected - the headings are how a monster is navigated, and the numbers are read mid-fight. The
fight table's popup reads at the same sizes, loses its grip, and its Save to Bestiary is a grey
button.

### The fight table reads at the app's 12px · `SETTLED` (2026-10-03)
It was 13 to 14px with 40px rows, larger than every other window. It now has 12px type, 32px
rows and sentence-case column titles. Add creature moved from the row under the table to the
header's primary button, and the close reaches the window's right edge, where it had followed the
fight's name. Rejected: an HP bar and other additions slipped into a restyle.

### The Bestiary imports from one file button · `SETTLED` (2026-10-03)
From a file takes a .json export or a PDF book and reads the extension; two menu items for two
file types asked the DM a question the file already answers. Search moved into the header, as in
the scene library, and the page's close became a collapse icon, since two crosses one above the
other read as the same button.

### The minimap draws no grid · `SETTLED` (2026-10-02)
It only ever appeared once a zoom made a cell four pixels wide, which read as a glitch.

---

### The interface translates by its English text, one language per window · `SETTLED` (2026-09-29)
The English on screen is the key to a Russian dictionary, so English stays the only language
the code is written in and a missing entry falls back to it. Keys were rejected: hundreds of
elements would each need one. A live switch was rejected: text the code had already built in one
language stayed in it after a switch, so the choice applies after a restart. The DM's own text
and every field being edited are skipped, because an edited field writes its text back to saved
data and a typed "Poisoned" would save as Russian.

### A missing Russian entry fails the release · `SETTLED` (2026-09-29)
`test/i18nGaps.test.js` fails on English with no entry, a count with no Russian forms, or a
sentence built from pieces, and the release workflow runs the tests. Rejected: a guard hook, which
misses edits made outside the edit tools; a `/commit` step, which loads an already long command;
a rule in CLAUDE.md, which nothing enforces. A warning-only report was the first shape, reversed
because a warning is skipped.

### A homebrew pill is written in the book's wording · `REJECTED` (2026-10-07)
Item 139 asked for a way to make a pill for an action not in book wording. A form in the stat
block that wrote the book's sentence was built, then taken out before release: an
action worded like the Bestiary's already gets its pill, so the form only saved remembering the
wording, which the DM knows. A typed shorthand such as `Bite: (+5){DC 13}[2d6+3]*fire*` was
rejected for the same reason, and because it is a second syntax beside the book's.

### Every Multiattack is one frame, and a busy one stays dashed · `SETTLED` (2026-09-28)

Amends the entry below. A Multiattack is one action, so every reading is one frame, plain counts
included, and a pill outside it is a separate action. A frame shows a count plus at most one of a
pick, a swap ("only one of which can be X" is one), or two full alternatives joined by "or". A
condition, a spell, an extra damaging action, a count the DM tracks (the Hydra's heads) or two of
those shapes at once stays dashed: a glance-sized frame cannot say it, and the stat block can. The
swap tag lost its divider line. An attack that only grapples gets a pill for its roll and DC, since
a Multiattack counts it. A non-damage step (Frightful Presence) still shows nothing.

### A Multiattack pick or swap is one frame, and bonus actions get pills · `SETTLED` (2026-09-27)

Amends the entry below. A pass over the Russian 2024 Monster Manual, the Free Rules and Curse of
Strahd found most Multiattacks fell back, because the 2024 books write "in any combination" or "can
replace one attack". The count on one pill read as if that attack alone repeated, so a pick or a
swap is now one outlined frame: the count once at its front, the options inside joined by "or", and
the swap as a tag naming its target. The swap target stays text, and its own pill keeps its place.
Two full alternatives ("either ... or ...") keep the dashed pill. A damaging bonus action is
easy to miss in the stat block, so it gets a pill tagged Bonus, outside every Multiattack count. Book
misprints stay as printed.

### The Attacks cell is pills, one per damaging action · `SETTLED` (2026-09-26)

A line of words gave most of the cell to type names. Each action that deals damage is now a pill:
name, to-hit or save DC, then a glyph and number per damage type, with colours after Baldur's
Gate 3 and glyphs from Tabler (the game's own icons are not free to copy). Segments separate by
tint alone; an outline, faint dividers, dots and a name outside the pill were sketched and
rejected as busy or hard to scan. A Multiattack gives counts only when its wording holds no choice
or swap, otherwise a dashed Multiattack pill; wrong counts are worse than none. Only Actions get
pills, and a Multiattack's non-damage step (Frightful Presence) shows nothing. Rejected on scope: a
universal action display with bonus, legendary and lair actions, moves and pools - a game
mechanic rather than a DM tool; the stat block covers them.

### A list of fights, and the table settled over twelve prototypes · `SETTLED` (2026-09-26)

Reverses four calls in "The fight table is a spreadsheet grid" below: one fight for the app (now a
list of fights, none tied to a scene), every number the same weight (AC and max HP are bold because
the stat block fixes them), a restore landing only on an empty table (it adds the fights missing),
and the row grip (a press that travels 5px drags). Bloodied moved from half or below to below half.
**Reversed 2026-11-14 (row ⋯ and AC):** see "The fight table teaches itself" in DECISIONS.md. Rejected: a header that swaps into the picked row's actions, a ⋯ column, icons floating outside
the panel, fight notes (they wait for scene notes), and an Attacks line that only parses; the DM
can overwrite it. The open fight keeps the pre-list save shape under its old key, so a pulled
release still opens it and never overwrites another fight. The music pill's left corners square
off where it joins Bestiary in the top play group.

### A fight row owns a copy of its stat block · `SETTLED` (2026-09-25)

Reverses "numbered copies share one stat block" in the entry below. The bestiary is the source of
truth and the fight table a snapshot of it: a pick copies the entry, and nothing in the fight
writes back except Save to Bestiary, which always adds a new entry. Sharing one block between
copies was dropped because an edit to one copy is meant to reach that copy alone, which makes the
sharing invisible. Max HP belongs to the copy and is not typable in the row.

### The Bestiary is a free window, and a fight copy is a page in it · `SETTLED` (2026-11-20)

Settled over two board rounds (BACKLOG 302). The Bestiary left its full-window dialog for a free window like the Notes window, with its own shell (`bestiaryWindow.js`); it switches among three widths, and the fight table's stat block popup is gone: the row's book button opens the row's copy as a page in the Bestiary. Save to Bestiary stays add-only. Supersedes "Every window outside the dock is one shell" where the Bestiary fills the screen, and varies the rejected floating list panel below (the list and page stay one window). Closes the parked stat block question of 5.17.0's fight table entry. Rejected: a "In fight" section of copies in the list (it hangs over prep outside a fight and repeats the table), a Bestiary|Fight switch above the list (two lists in one place), keeping the popup with the read view inside, a tabbed stat block panel with a pin. Rejected on product grounds for now: a shell shared with the Notes window (its own restructure). Spellcasting rows by level shipped in 5.19.0 ("Spellcasting reads as rows by level" below). Not built: a Bestiary/Notes merge (a discussion, BACKLOG 305).

### Spellcasting reads as rows by level, and crystals live outside the stat block · `SETTLED` (2026-11-21, BACKLOG 304)
A spellcasting trait or action that reads whole shows its lead sentence, then one row per level or frequency: a chip (level or "N/day", with the label's qualifier) on a grey plate with crystal cells, then the spells as soft-grey labels with no hover, 14px between levels. Text that does not read whole stays the paragraph it was, word for word. Crystals are spent and returned by click on a fight copy and on a Bestiary entry. A copy's live on the fight row (`spent`) and travel with sync and backup; an entry's live in the per-computer key `evermist.entrySpent`, outside sync and backup, never an edit of the entry. Spending never marks a copy changed for Save to Bestiary; duplicates and new copies start full; keys are by content, not position. Rejected: crystals on the stat block itself (a click stamped the entry as edited, so whole-entry last-writer-wins sync could overwrite a text or notes edit from another computer, while a copy's crystals would never sync); a panel behind each level (aesthetic, outside the control system); a fixed-width level column (a wide "∞" plate and a gap before the crystals); the level chip in the blue tint (the tint means picked); a button for a spell (a spell is a label with a hint). Split out: a refill-all control (BACKLOG 309) and legendary actions and recharge cells (BACKLOG 308).

### The book reader keeps spell lists whole · `SETTLED` (2026-11-21, BACKLOG 304)
Five reader fixes, each diffed across eight books before and after: a wrapped list line is compared with the font of the last line read into the block, not a skipped running head; a list label may carry one bracketed part ("1-й уровень (4 ячейки):"); a short line that closes a bracket the last line left open joins it before any page-text or lore rule; a wrapped line in the list's own font that looks like a continuation is not lore; a line starting in a name font the block already used is its own entry unless lore follows it. Curse of Strahd reads 18 of 18 blocks (41 lost entries recovered), MM24 RU 110 of 111 spell lists, SRD 5.2.1 48 of 48.

### The bestiary is a table beside a one-column page · `SETTLED` (2026-09-25)

Rejected layouts: a floating list panel, a list with the page inside a scene-library window, and a
full-window wiki with the stat block as an infobox. Rejected for the page: two columns, gold
highlights, number rows without boxes, printed-block lines, and every number the same size. Kept:
the system blue, AC and HP as the two large boxes, Initiative and Speed as smaller horizontal
boxes, ability cards keyed once in a caption, a sign hung outside the digits so they centre, and
an icon group in the page head that becomes an Editing strip. A floating Edit button was rejected
because it covers text while scrolling.

### The fight table is a spreadsheet grid in a floating panel · `SETTLED` (2026-09-24)

Eleven prototypes led here. Rejected: a text-only list that opened a field on click (HP must be
typeable with no click first), rows floating on the map with no panel, a panel docked to the
window's edge, serif type (every number carries the same weight), shields and bars as side
markers, and a Next turn button. Kept: a full grid with a divider on every column, initiative
in a darker strip, the side read from the name's colour, and a table that fills its panel edge
to edge. Numbered copies share one stat block. A backup restore merges the fight rather than
asking, because the module-text question may already be on screen.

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

### The calibration count rides the map, and arming borrows the panel rather than taking it · `SETTLED` (2026-09-09)
The count stepper first went in `#context-row`, where it was never once visible: that row hides
for the whole of calibration, so the control shipped as dead markup. It sits on the map now, on
the app's own floating surface, under the shape and following it through a pan, a zoom and a
drag. It carries Done, which was the only way out that nothing on screen offered.
Arming shuts the control panel because it covers the map's right edge, and shifts the room card
away for the same reason - **the card's selection is untouched**, so the same card returns on the
same room, which keeps the selection-only visibility rule intact. Leaving restores the tab that
was up, unless the DM picked another one meanwhile: `#cp-tabbar` never hides, so that is a real
click and it wins.

### The Fog/Grid/Player tabs left the panel, and the panel now shuts · `SETTLED` (2026-08-30)
The panel covered about 288 screen px of map on the DM's right edge, so a zoomed-in DM framed the
TV against a viewport narrower than the one the players saw. **Trimming the region sent to the
Player by the panel width stays reverted** - it crops the TV to the DM's readable area, so content
stops reaching the table. What ships instead: `#cp-tabbar` floats above `#sidebar-right` and never
hides, and picking the lit tab shuts the panel, which gives the strip back without touching the
region. An acceptance check compares `dmVisibleRegion()` open against shut so the trim cannot
return unnoticed.
Rejected on the way, all built or sketched first: a vertical icon rail (icons alone do not say
"fog" or "grid", and the rail left an empty column beside the open panel); a pane header carrying
the reset; and stretching the reset button to the selector's height, which made it a rectangle.

### The Animation and Grid Type rows carry no pill · `SETTLED` (2026-08-30)
The pane gives 207px. Five 30px icons plus a 30px reset button only fit with nothing boxing them,
so the two rows follow the bottom toolbar's rule that a group inside a bar has no box of its own.
Both come out 30px tall with no rule forcing it. Any pill around the icons costs icon size, which
is what makes the smaller variants worse rather than merely different.

### Reset asks rather than offering an undo · `SETTLED` (2026-08-30)
Reset lost its full-width red footer button when it moved beside the selector it resets, so the
shape no longer warns and `confirmDialog` does. The undo toast was considered and rejected: it
belongs to `sceneDelete.js` and its button is wired to one fixed action, so sharing it means
rewiring scene deletion - more risk than the safety here needs.

### The UI scale slider is gone, and About moved into the legend · `SETTLED` (2026-08-30)
The slider set `--ui-zoom` from a bottom-left strip; that strip also held the two help buttons.
One button replaces all three: it opens the shortcut legend, and `about.js` now fills that
legend's footer instead of building a dialog of its own. `--ui-zoom` keeps its `base.css` default,
and the stored `evermist-ui-zoom` key is dead - a DM who had moved the slider returns to 120%.

### `window.open` reuses a Player window by NAME, and both directions bite · `SETTLED` (2026-08-30)
Every Player window is opened as `window.open(url, 'evermist-player')`, so a second call finds the
first by name and NAVIGATES it rather than creating one. Two live consequences, both found by
review after the pre-warm shipped. Warming a window while a Player is open re-navigates the live
one, so the TV reloads mid-session - `prewarmPlayer` refuses when `playerWindow` is open. And
warming one in the same tick as a close can land on the window still closing, leaving the warm
handle on a corpse and the next press paying the page load again - the close hands the dying
window over and the warming waits for it, bounded at two seconds.

### The landing card is the Player's loading state, not a hidden window · `SETTLED` (2026-08-30, replaced a hold)
Opening the Player used to put the app's own boot on the TV: the landing card carrying the app
name, then a flat navy cover, then the map. **Holding the window hidden until the map painted was
built first and rejected** - it removed the ugly part by removing the window, so the button had a
silent two-and-a-half-second wait behind it and nothing said the app was working. What ships
instead: the window goes up on the press, and the landing card stays on screen through the first
map's decode carrying a "Loading map…" line.
**`#landing.loading` sits at z-index 1000, ABOVE `#scene-fade` (999), and that is what makes it
work.** The cover has to stay opaque or the players see the map with no fog on it while `loadFog`
is still running; the card simply sits on top of it. ⚠ The rule is SCOPED to `.loading` and must
stay that way: the DM shows the same element when no scene is open, and unscoped it outranks the
scene library, the About box and every dialog.
Two things from the rejected version are kept because they are worth having on their own.
**Every Player window is created hidden** - `show: false` in `overrideBrowserWindowOptions` does
NOT work for a `window.open` child, so `did-create-window` hides it again - and `main.js` shows it
on the DM's `player-reveal`. That is what lets a window be pre-warmed at all.

**The Player's need-map retry starts on the DM's first message, never at init.** It runs for about
thirty seconds and used to start when the button was pressed, by which time a map had arrived and it
never fired. A pre-warmed window starts that clock long before the button, so the retry was still
running at adoption; the DM accepted the stale `need-map`, cleared `playerMapSent` and re-sent the
whole map mid-session, which reset the fog the players were looking at. It showed up as a shrouded
room reading fully clear on the TV, in one regression run out of five. Do not move the start back to
`initPlayer`.

A window is also **pre-warmed at DM startup and left hidden**, which takes the page load and the
blocking cloud-texture generation off the button. `playerWindow` deliberately stays null until the
button is pressed: adopting the warm window early would send every fog push, and pull every map,
into a window nobody opened. The cost is a second renderer process idle for the session. The map
is NOT pre-loaded into it, so what remains behind the button is the map's own decode - measured at
roughly 2.4-2.7s on an animated map on this machine.

### Player view has essentially no interface · `SETTLED`
An epic step called "Player view redesign" was wrong and was shrunk. `body.player-mode`
hides the sidebar, toolbar, minimap, scene dropdown, UI-scale row and the cursor. Exactly
three surfaces reach the TV: the scene transition fade plus scene name, the map loading bar,
and the landing/empty state. Keep them precisely because they are the only part of the app
the players ever see.

**Narrowed 2026-11-10:** the crystal companion of the pointer is a fourth surface on the TV. It is
part of the cursor, not interface; see "The pointer is one dart and a crystal companion".

### A dark toolbar pill means pick exactly one · `SETTLED` (2026-08-06)
Snap-to-grid shipped alone inside a `.tb-seg` pill, which read as harmless because a group of
one has nothing to be picked between. Adding a second independent toggle beside it made the
pill say something false. Both toggles left the pill and became bare `.tb-toggle` buttons
behind a hairline, outlined blue when on.

The toolbar now carries three signals: a dark pill is pick-one, an outlined blue box is a
switch that is on, and the tool row wears that same outlined box while also being pick-one.
**The collision is deliberate and must not be "fixed"** — the tool picker is the one control
of its kind in the app and is meant to look unlike everything to its right. Rules are in the
`dm-ui` skill.

**The hairline is gone, and position alone carries the distinction · `REVERTED` (2026-08-09).**
The 1px `.tb-div` read as a scratch on the real monitor, which no amount of correctness in the
grouping argument survives. The gap it occupied is preserved as a margin on the first switch, so
the switches still read as their own group. **Don't reintroduce a divider on this bar.**
**Reversed 2026-10-16 by** "The fog and the toolbar are rebuilt for a first-time DM": full-height dividers.

### The alpha slider's 1px edge fringe was `background-origin` · `SETTLED` (2026-08-06)
The opacity track painted a 1px column of the fully opaque colour on its left edge and of the
bare base grey on its right. Cause: `background-origin` defaulted to `padding-box` while
`background-clip` was `border-box`, so the gradient tile was 1px narrower than the visible
track and `background-repeat` wrapped it into the border ring. Fixed with
`background-origin: border-box` on `.ev-slider`.

Worth recording because of how it hid: the fog and hue tracks have the identical flaw and
neither shows it — fog's picked colour is dark against a dark checkerboard, and the hue
gradient starts and ends on the same red. **A colour-dependent rendering artefact is not a
colour bug**; the one visible instance was the only evidence three sliders were wrong.

### The FPS slider · `REVERTED` — deleted outright
It was a hidden `display:none` row, unreachable since the control-panel redesign, so it was
removed rather than restored. Deleted: the markup, the wiring, `fpsToFrameInterval` and its 7
tests, and the `videoFrameIntervalMs` field from the DM→Player `anim-params` message.
**`videoFrameIntervalMs` itself survives as a `const` = 1000/24 and is live** - `video.js`
throttles the frame pump on it every frame.

### The video codec hint · `REJECTED`
Carried for months without ever being wanted.

### Manual resolution slider · `REJECTED`
Irrelevant for images, and the display epic auto-downscales video textures.

### A click on the map takes focus off the room card · `SETTLED` (2026-08-09)
The map canvas is not focusable, so clicking it blurred nothing: once the DM typed in the room
card's name or description, that field held focus for the rest of the session and every later
Ctrl+Z reached its text history instead of the fog's undo. A mousedown on the map now blurs an
`INPUT`/`TEXTAREA`, which also runs the field's ordinary commit.

**The split is deliberate and was not changed:** while the caret is in a field, Ctrl+Z is that
field's text undo; on the map it is the fog's. Making Ctrl+Z always undo fog was considered and
rejected — it would make a room description uneditable in practice.

**WIDENED to any click outside the field (2026-09-16).** The map was the only thing that took
focus back, so a click on the toolbar, the control panel or the scene library left the field
holding it with nothing on screen saying so, and every later Ctrl+Z was still the text's. The
blur now hangs off a document-level mousedown in the CAPTURE phase: the room card and scene
fields stop the event bubbling, and capture also puts their commit-on-blur ahead of whatever the
clicked control then does. The split above is unchanged and is the rule — focus decides whose
undo it is.

### Every map shortcut reads `e.code`, never `e.key` · `SETTLED` (2026-09-16)
`e.key` is the character produced, so every letter shortcut was case-sensitive and
layout-sensitive: Caps Lock or a Russian layout killed the lot, and `S` and `L` had carried
hand-written capital branches to paper over half of it. `e.code` is the physical key and has
neither problem. Named keys — Escape, Enter, the arrows — keep `e.key` in the field handlers,
because the two strings are identical for them and `e.code` would break Numpad Enter.

The letters were remapped with it: `V` Select, `R` Rectangle, `O` Circle, `P` Polygon, `C` Cone,
`B` Brush. **Reveal and Shroud lost their keys** so the bare letters mean tools and nothing else.
The Ctrl branch now returns whatever the key was, which reserves Ctrl+C and Ctrl+V for the copy
and paste that do not exist yet; without it Ctrl+C picked the Cone.

### The What's new panel swallows every key while it is open · `SETTLED` (2026-09-16)
Letting the map shortcuts through it was built and `REVERTED`. The panel is modal and is being
read, so Delete would take out the room that was selected. The cost is that Ctrl+Z is dead while
the panel is up, which is correct for a modal and is what `help-and-about.js` criterion E pins.

### The Player's fullscreen state comes from the event, never from `isFullScreen()` · `SETTLED` (2026-08-09)
Fullscreen on the Player window is native window fullscreen driven from `main.js`, so the
renderer sees no `fullscreenchange` and `document.fullscreenElement` stays null — the state
exists only in the main process and has to be pushed to the DM to be shown.

**On Windows, `win.isFullScreen()` still returns the OLD value inside the window's own
`enter-full-screen` / `leave-full-screen` handler** (verified against Electron 43). Reading it
there reports every change backwards and the button lights up exactly when it shouldn't. Take
the state from which event fired. Reading the flag is correct only where no transition is in
flight, such as the initial push on `did-finish-load`.

### Switching UI scaling off CSS `zoom` · `PARKED`
Moving to `transform: scale` or rem-based units would retire a bug class at the root, but the
Electron 43 bump already did that job. Don't take on the refactor without a new reason.

### Errors go through the app's own one-button dialog · `SETTLED` (2026-08-08)
Eight native `alert()` calls shipped on error paths against CLAUDE.md's outright ban. They are
gone, replaced by `messageDialog()` in `confirmDialog.js` - the same `#cd-modal` as the yes/no
dialog with Cancel hidden by a `cd-solo` class, the single button taking focus, and Escape plus
the backdrop still dismissing. The cost being paid off here was never cosmetic: a native popup is
a separate OS window, so closing one left the page's focus desynced and a later click into the
room name field placed no caret.

A modal, **not** the existing non-modal notice pattern. `#scene-undo-toast` and the floor-plan
notice are deliberately non-modal because they carry good news that can be ignored, and an error
cannot. One behaviour followed from answering asynchronously: a failed scene load now starts its
recovery immediately rather than waiting to be dismissed, so walking away from the message cannot
strand a broken scene on screen.

### The backup export modal and the native restore picker · `REVERTED` — deleted as unreachable (2026-08-08)
Both were superseded by the scene dropdown, and neither had a caller left. Selecting scenes in the
dropdown and pressing bulk export calls `doExport` directly, so the modal's checkbox list,
thumbnails and select-all controls had no way to open; the "+" button noticing a `.zip` calls
`restoreFromZipPath` directly, so `doRestore`'s file picker was stranded the same way. Deleted:
`openExportModal`/`closeExportModal`/`updateBemButton` with their parse-time wiring, the
`#backup-export-*` markup, the `#bem-*` CSS, `doRestore`, and the orphaned `show-open-dialog` IPC
on both sides of the preload. Export and restore themselves are untouched. **Do not rebuild either
as a missing feature** - the dropdown is the entry point for both.

### A drag follows the mouse BUTTON, not the pointer over chrome · `SETTLED` (2026-08-26)
`mouseleave` on `#canvas-container` used to clear `isDrawing` and `isPanning`. The bottom
toolbar is `position: fixed` over that container, so every brush stroke along the lower edge
crossed it and ended there. Worse, `toolWindowMouseUp()` is gated on `isDrawing`, so the whole
release path was skipped: the DM's fog stayed stuck showing the raw stencil, and the reveal
reached neither the Player nor the scene save.

The handler now only clears the brush ring, and the window `mouseup` owns every release. Ending
the stroke at the edge instead was considered and rejected — it saves the pixels but still cuts
a normal gesture short. `lastMapX`/`lastMapY` survive the crossing on purpose, so leaving the
map and coming back is one continuous stroke.

### One dialog at a time, and none is dropped · `SETTLED` (2026-08-26)
`confirmDialog` and `messageDialog` share one pair of callback slots, and both used to write
straight over them. A second dialog raised while one was up left the first caller waiting for
an answer that could never arrive — a restore asking whether to adopt the backup's module text
simply never heard back.

A second request now queues and appears once the first is answered. Letting the newest replace
the first and treating the first as declined was rejected: it answers a question the DM never
saw, and the answer it invents is silently "no".

### A pick-one group gets its own pill, not an inset one inside the bar · `SETTLED` (2026-08-26)

The toolbar's "pick exactly one of these" signal used to be a dark inset pill (`.tb-seg`) drawn
inside `#toolbar-bottom`. With the fog trio moved to a row above the bar and a Rooms/Effects switch
added, that put a rounded box inside a rounded box at two different heights, which reads as a
mistake rather than as a grouping. Rejected on sight.

The signal is now a STANDALONE pill wearing the bar's own surface: `#context-row` above the bar,
`#place-pill` beside it. A group inside one of those is a bare `.tb-group` with no background,
border or radius. `.tb-seg` is deleted; do not reintroduce it.

Every standalone pill matches `#toolbar-bottom`'s height - 4px padding on 34px buttons there, 6px
on 30px buttons elsewhere. The placement switch sits outside the bar because it governs every tool
on it; inside, behind a wide gap, it read as one more segment.

### Two of the four 1.4.3 engine workarounds are gone, one is permanent · `SETTLED` (2026-08-29)
1.4.3 blamed all four on Chromium 120's `zoom` handling and 1.4.4 moved to Chromium 150 the same
day, so none had been retested. Measured on the current engine: `getBoundingClientRect` now folds
an ancestor `zoom` in, within 0.5px. The colour picker's reconstructed box and the Advanced
panel's hard-coded sidebar widths both went; each now reads the real element box, checked by a
real pointer event and by where the panel lands.
**`width: 0` on `.cp-chip-pre input` and `.cp-stepval input` is NOT an engine workaround and must
stay.** Removing it takes the field from 88px to 168px and overflows its row by 149px on Chromium
150. An `<input>`'s intrinsic width beats `min-width: 0` alone, on every engine. The comment
blaming Electron 28 is what invited the deletion, and it has been corrected in place.
The fourth, the opacity track's linear-gradient checkerboard, was judged by eye and left alone:
the payoff is three lines of CSS.

### The over-engineering sweep found almost nothing · `SETTLED` (2026-08-29)
Recorded so the same ground is not re-swept. Every top-level function is reachable, no CSS rule
or custom property is orphaned, no IPC handler lacks a caller, no constant table has an unused
key, and no config points at a moved file. What it did find: five unreferenced declarations, a
`getElementById` for an element that never existed, an unused `set-fullscreen` IPC route, and one
dead CSS rule.
Three leads were checked and struck rather than left open. `PLAYER_COVERAGE_FACTOR` is live and
covered by tests; only its comment was stale. The Player region-texture helpers earn their place
on a correctness ground the backlog had not credited - `bleedRegionEdges` stops a dark rim at the
map border. Properties that look write-only are browser and WebGL APIs the platform reads.
Deliberately not acted on: `memProbe.js` and `stress.js` ship unreachable in an install but remain
the only tools for two open questions, and 27 silently-swallowing catches are a diagnosability
question rather than dead code.

### The placement switch is back inside the bar, and `.tb-seg` with it · `REOPENED` (2026-09-04)
`#place-pill` was a standalone pill beside the bar so it would not read as one more group on it.
Two objects at the bottom of the screen is what that cost, and the bar sat off centre beside it.
The switch is a sunken `.tb-seg` track at the right-hand end of `#toolbar-bottom` now: a well cut
into the bar is the one shape nothing else on it wears, so it still reads as governing the tools
rather than joining them. `.tb-seg` is restored **for this switch and nothing else** - a pick-one
group inside `#context-row` stays a bare `.tb-group`, which is the rule that deleted the class the
first time. The bar sizes itself to whichever mode's tools are up, and `#bar-row` keeps it centred
while it changes width.
**Reversed by** "The fog and the toolbar are rebuilt for a first-time DM": the switch is a sliding thumb in a well in a darker tab joined to the
bar's right end, and `.tb-seg` is that tab.

### A helper that is on no longer wears the picked tool's box · `REOPENED` (2026-09-04)
Snap and Straighten took the outlined blue box when on, the same mark the picked tool wears, and
only the gap between the two groups kept them apart. On a bar that now changes width with the
mode, that reading failed: a lit helper read as one more tool. `.tb-toggle.active` drops
`border-color` and takes a soft fill plus a 20px blue underline instead. **Nothing else on this
bar carries an underline**, so the outlined box belongs to the picked tool alone. The 1px divider
stays rejected - it read as a scratch on the TV, and the on-state is what was wrong, not the gap.
**Reversed by** "The fog and the toolbar are rebuilt for a first-time DM": Snap and Straighten leave the bar for the options row, as icons with no
words.

### A tool a mode cannot use leaves the bar rather than greying · `SETTLED` (2026-09-04)
Two of eight tools greyed out on whichever placement mode was not theirs, so a dead control held
prime position on every bar. Greying says "not now"; the DM reads it as "not here", and it is
never coming back inside that mode. The bar now carries only the tools the mode can use, sizes
itself to them, and `#bar-row` keeps it centred as it changes width. The four shapes collapsed
behind one button at the same time, opened on right click, which is what made the shorter bar
possible without losing a tool. Half is the only control still greying, because the Brush can
genuinely paint the other two fog states.
Two consequences that must hold together. **Each mode remembers the shape it last drew with**,
restored only when the current tool is unavailable in the mode being entered - Select is in both
lists, so it is never replaced. And **taking a button off a bar means disarming what it held**:
Merge armed in Rooms would otherwise survive into Effects, where nothing shows it or cancels it,
and swallow the next effect drawn. `commitShapeOp` still reaches the effects list, so restoring
those two buttons to Effects is markup plus deleting one line.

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


### Effect presets: a size row above the bar, the wheel steps it, a click places · `SETTLED` (2026-09-29)
**Reversed in part 2026-10-16 by** "The fog and the toolbar are rebuilt for a first-time DM": one size field replaces the row of numbers. Each step is one
grid square (5 ft), the wheel, the scrub and [ ] stop at both ends instead of wrapping, and a typed size lands on a
square. A click places and a drag aims, as before.
A shape with preset sizes lists them in `#context-row` as bare pick-one numbers, with no unit (the
cursor label names it). The picked size wears the tool row's outlined box, so the
pick reads at a glance; the dashed shape glyph first means draw by hand. Line and Ring have no
hand tool, so picking one arms a size. A preset never snaps: the grid sets its size once, at
placement, and a later grid change leaves it alone. The wheel steps through the listed sizes and
wraps; Ctrl+wheel still zooms. A cone or line aims by press-and-drag from its origin, like the
cone tool. Rejected in the prototype: a popup of size chips (read as a table), hover to open the
sizes, "Free" as a word, a unit at the end of the row, and an Effects tab in the right panel. An
aim handle on the placed effect was dropped because it needs an origin and angle saved on every
effect. The searchable material palette waits for a second material (backlog 46).

### Corners round by circles on the map, and the dock's radius fields went · `SETTLED` (2026-10-07)
Copied from Figma. A focused room, effect or light shows a circle inside each corner while the
pointer is on it: a drag rounds every corner, Alt+drag one. Circles on every corner in edit mode,
beside every vertex dot, were built in the prototype and rejected as too busy, so edit mode shows
the picked corner's alone. Focus hides them until the pointer is on the shape, because focus is
what the DM uses at the table. The Room tab's and the Effects row's radius fields were removed
rather than kept beside the circles: a double-click on a circle opens the one number field. A
corner that barely turns (a circle's or an arc's own points) shows no circle.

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

### The backup lives in Settings' World map section, and the pick is its scope · `SETTLED` (2026-10-09, section renamed: it is now Backup in Campaign, see "Settings is Interface, Campaign and Integrations")
Settings' "World map" section holds the Background and, below it, the Backup: one line saying what a backup would hold,
Export and Restore. Export wears the pick ("Export 3 scenes") and, with nothing picked, saves everything. There is no
scope window. A backup of picked scenes carries the places that hold them, and a road only when it holds one of them,
so a scene keeps the road it stood on; a road end that points at something left out comes back open. The campaign note
stays out of a partial backup. Restore is a file picker, or a .zip dropped on the world map, and it is the library's
own restore, which merges and never replaces. A preview window before the merge was prototyped and not built.
**Reversed by** "Export and Import merge scene by scene, and the newer edit wins": the buttons are Export and Import, and an import updates what it matches.

### Settings is three sections in Scene control's own parts · `SETTLED` (superseded 2026-11-08 by "Settings is Interface, Campaign and Integrations"; the fog section superseded by "Fog in every map is gone", 2026-11-08)
Settings was five stacked headers with a sub-header inside World map and a header over a single switch. It is now
Interface (language, shrink big maps), Fog in every scene (Half shroud and Feather) and World map (background, position,
backup), each a section title over small sub-headers, in the parts Scene control uses. The background is the Sources
pattern: the picture's name in a field and a trash icon at its right that asks first, since the stored file cannot come
back. Half shroud, Feather, Size and Opacity are scrub fields, dragged by their icon, with no slider. Three layouts were
built in a lab (rows, an accordion, a drill-in page) and the rows won. The accordion stays the first thing to try if
Settings grows long.

### Settings is Interface, Campaign and Integrations · `SETTLED` (2026-11-08)
Supersedes "Settings is three sections in Scene control's own parts" and its "World map", "Sync between computers" and "AI assistants" sections. **Interface:** Language, Hints, "Your seat at the TV". **Campaign:** Shrink big maps (it concerns maps, not the app), Module text, Background picture, Backup (Export, Import; Export still wears the pick), Recently deleted. **Integrations:** Google Drive, Claude. About stays last. Interface uses one control, a full-width segment under a sub-header; Hints stays On/Off because the knob switch is for a whole section in Map settings. Rejected: a name-left, control-right line per setting, and a Language dropdown (the dock has neither). An empty file is a grey button with an icon and a verb in full-colour text (dim text reads as disabled; dashed outlines are not the dock's style); a loaded file is a grey line with its name and a trash. The background picture lost Size, Opacity, Position and Move: a new picture lands centred and sized to cover the maps, choosing again refits it, a stored placement still applies; rejected: an "Adjust on the map" mode and a Strength slider, since a picture set once is not adjusted.
Integrations is one line per service, no box: logo, name, status under it, one button (Connect or Disconnect). Sync now is gone: a change goes up within seconds and the other computer checks every 30 s. Rejected: a Drive card with Export, Import and Deleted cells; Disconnect on the sub-header.
Recently deleted is one line in Campaign with a count and chevron opening a pop-out (Restore per map, Kept for 30 days, Empty now); "Offline" when unreadable, hidden with sync off. Rejected places: a trash button on the Campaign bar, the empty-ground right-click menu, the Notes window. The delete toast keeps Undo. *Amended 2026-11-09: see "Every computer keeps its own Trash"; the line is always shown and the name is Trash.*
**Claude:** Disconnect makes Evermist refuse Claude's calls on this computer with a plain reason until Connect; the state is `userData/claude.json` `{off, seen}`, which the previous release never reads, so a rollback leaves Claude answering. The line reads Connected once Connect is pressed or a call is served. Connect's install message is a short notice; the rules line under it is unchanged ("The Settings line says to press Connect again after an update").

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

## The fog and the toolbar for a first-time DM (2026-10-16)

The 13 October build of this work never shipped and is replaced, not kept beside it.

### The fog and the toolbar are rebuilt for a first-time DM · `SETTLED` (2026-10-16)
Two first-time DMs could not get the fog off the TV: the controls sat under Rooms, or behind icons that did nothing when
clicked, and the bars showed repairs, eight size chips and one button per material to someone who had not met them. The
three first steps are now in front: Reveal all and Hide all as two bare eyes on the bar, the fog mode as three clouds that
open every tool's row, and a room's own clouds in a popup over it. The advanced tools sit one step away: the repairs are
three keys while a shape is drawn and one icon, the sizes are one field, the materials are one button and its palette. The
bar, the row and the popup share one visual system. Built from throwaway prototypes the DM picked piece by piece.

### The settled rules it reverses, by title · `SETTLED` (2026-10-16)
- "Don't reintroduce a divider on this bar" (REVERTED 2026-08-09): the bar has full-height dividers.
- Scene control's "the eye means shown/hidden": on the bar an eye acts at once; Scene control's layer eyes keep their
  meaning, and the minimap's players' view moves to a TV icon (**reversed 2026-10-23**: the button is gone, hold H stays).
  (**"On the bar an eye acts at once" reversed 2026-10-25** by "An eye is a switch, never an action".)
- "Effect presets: a size row above the bar, the wheel steps it" (2026-09-29): one grid-step size field; the wheel and
  scrub stop at both ends instead of wrapping, and sizes snap to grid squares.
- "Cut is its own geometry, not a thin Trim" (2026-09-02): Split is Ctrl on a shape, along the edge for Rectangle and Circle
  and along an open line for Polygon, so today's line split survives. It lives in `roomOps.js` (`splitShapes`, `cutRing`).
- "Every repair is on both bars" (2026-09-13) and "A repair stays armed until it is pressed again" (2026-09-13): the
  repairs leave the scene bar for keys and one icon; arming from the icon stays sticky.
- Alt+drag pans under any tool but Select (2026-09-24): it no longer pans under a shape tool.
- Reveal all / Hide all under Rooms or in Scene control: they are on the bar as bare actions.
- "The material picker is a glyph, not a painted swatch" (2026-08-26): the material buttons leave the row; one material
  button wears the picked material's glyph and opens a palette. The glyph rule holds.

### The fog mode lives in the tool's row · `SETTLED` (2026-10-16)
The fog mode is the first thing in the picked tool's row, a well of three clouds: struck out is Reveal, striped is Half
(shapes only, absent under the Brush), solid is Hide. The lit cloud wears the room-outline colour it will draw: green, teal,
purple. A click sets the paint direction and touches no room. A selected room's popup holds the same clouds, and a click
there sets that room's fog at once. The bar's eye switcher and its chevron are gone. Rejected in the prototype: eyes
for the modes (an eye now means "act now", **reversed 2026-10-25**), plus and minus, a tick, a slash and a cross, an eraser, and dots in the cloud.

### An eye is a switch, never an action; Reveal all and Hide all wear the room clouds · `SETTLED` (2026-10-25)
Reverses "on the bar an eye acts at once" and the "act now" eye above. A first-time tester read the grid eye (changes the
look when pressed) against the fog bar's eyes (do not) as a fault. An eye now means shown or hidden and is a switch only,
as the dock's layer eyes are. The same action wears the same icon: Reveal all is the struck-out cloud and Hide all the solid
cloud, as a room's Reveal and Hide in its popup; the bar's place and the hover preview say "whole map". Rejected: text
labels, since the bar's one word should be Room and every extra word dilutes it; a map-frame-with-cloud glyph (prototype);
icons alone without a preview, not enough to explain a whole-map action.

### Hovering Reveal all or Hide all previews it on the DM's map · `SETTLED` (2026-10-25)
`fogPreview.js` is render-only: Reveal all hides the DM fog layer, Hide all lays a flat fog-colour overlay at the DM fog
opacity, with no drifting clouds. It changes no fog state, undo or save and sends nothing to the Player; it ends on leave,
press, click, blur, any key and a fog rebuild, and does nothing in two-maps mode or on the world map. A frame around the map
area takes the action's colour, green for Reveal and purple for Hide (the colours the lit clouds wear), so it never reads as
the players' view frame, and fades over 180 ms. Both frames end at the dock's left edge (`dockMapInset`); the players' view
frame had run under the dock rail.

### Figma's pick-two-then-boolean is rejected · `REJECTED` (2026-10-16)
**Reversed 2026-11-19 (5.15.0): see "Several picked, and the first pick leads" below.**
Figma merges, subtracts or intersects the shapes you picked. Evermist has no layers, and the drawn shape is not a record
until it is committed, so the repair is a choice made while drawing: Shift, Alt or Ctrl, or the repair icon. A shape that
touches nothing changes nothing.

### Line, Wall and Ring · `SETTLED` (2026-10-16)
Line is one square wide, a Wall is 1 ft thick, and a Ring is a Wall bent into a circle, 1 ft thick. Each takes a length
(for a Ring, the width across) alone, and each has no hand tool. A wider line or wall is a Polygon. Rejected: a ten-foot
line and other widths as sizes, which put a second axis in the size field.

### Fog / Effects is a sliding thumb · `REVERTED` (2026-10-24, the Effects button)
One well holds the cloud and the flame, and a thumb slides under the mode in force, at the bar's right end in the darker
tab. Stacking the two at 16px, a switch with a knob, and one button that flips were built and rejected.

### One rule for every well and divider · `SETTLED` (2026-10-16)
A well is 30px tall, field grey, 8px radius, 2px padding, 26px items with a 6px radius, the pick lifted with a soft shadow.
Every divider runs the full height of its strip with 8px clear on each side, and the row's notch never sits under one. The
fog clouds, the size field, the material button and the mode switch all wear it. Scene control's field dividers
(`.cp-fdiv`) follow in a later pass.
**Superseded in part 2026-11-22** (`.claude/rules/design-system.md`): wells 30/26 become 28/24, and one line token (`--g-line`) replaces
`--g-divider`.

### The first-map toast is dropped · `SETTLED` (2026-10-16)
The line over the first fully hidden map is gone, and its saved flag is left unread. The row of clouds and the two eyes put
the fix where the DM is looking; the players' view (hold H, the minimap's TV button) stays.

### Export and Import merge scene by scene, and the newer edit wins · `SETTLED` (2026-10-16)
A second trip between two machines copied every scene and lost what the table had revealed. An import matches a scene by its
id, a room and an effect by a stored `uid`, a place by `uid` then name, a road by its key. Each part carries the time of its
last change, stamped by diff at save: a scene's name, grid, map, fog picture, notes, fog settings and lights; a room's shape,
notes and revealed state; an effect; a place's shape, name and notes; a road's shape and text; the backdrop. The later part
wins, a part with no time is oldest, a tie goes to the file, and a time past the import's moment counts as that moment. A
room or effect deleted on one machine goes on the other unless that one edited it later; a whole scene or place deleted does
not travel. A file from 4.5 matches by scene id and `legacy-<id>`. The backdrop rides with every export, a picked one
included. A stopped import puts matched scenes back and removes only what it created. The world map then opens on what came
in, with a report. Replace-everything was left out, and copies the laptop already holds stay unlinked: one clean start.
**Extended 2026-11-05:** the rule also covers monsters and fights (matched by id, the newer copy replaces the old, so no
"Goblin 2"), factions, lore, picture names, the party marker and a map's group and Campaign spot. The newer campaign note
replaces the old one instead of being appended. Deletions of these now sync: see "A deletion is an edit with a time".
**Reverses** the Restore that "merges and never replaces", "a restore adopts it only when the DM has none", and a picked
export leaving the backdrop out.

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

### Solid blue is "press this", the blue tint is "picked" · `SETTLED` (2026-10-16)
Solid blue marked both the pick (the tool in hand, a list row, a well item) and the action to take next (Show on TV).
The DM settled one meaning each: a solid blue fill, with no glow, asks to be pressed; the blue tint, as on the rail's open
tab, shows what is picked or in hand. The app-wide pass is BACKLOG 183.
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): a thin indicator (the focus ring, the rename edit ring, insertion and drop
lines, picked rings) takes `--b-icon`, which holds 3:1 on every surface; `--b-solid` is a fill only.

### The world map's bar has no words, and Find is a large search in the middle · `SETTLED` (2026-10-16)
The bar reads Select, Add, Place, a divider, Find, with no words and Select always leftmost. Solid blue means "press this" and
is Add alone, with no glow; the blue tint means "picked", worn by the tool in hand and the row under the pointer in a list.
Place's list holds Rectangle, Circle, Polygon, then Road, its button wears the last pick, and L takes Road on the world map
only. The repairs leave that list for the options row's icon, beside Straight walls, as on the scene's bar. Find opens a large
search over a dimmed map: every map as a picture while nothing is typed, result cards while typing. The tint is scoped to the
world map; the rest of the app waits on BACKLOG 183.
**Reverses, by title:** "The world map's toolbar reads in three clusters" (the bar's order, Road as a button of its own, Find
last in the bar's own cluster); "The world map wears the scene's toolbar" (its Shape list's Repair section); "Find lists places,
scenes and roads under the field" (a field with a list above it; the matching and the keys stay); "Solid blue is press this, the
blue tint is picked" (its entry is the rule this one applies, on the world map first).

### The press-or-picked rule covers the whole app · `SETTLED` (2026-10-16)
Every pick that wore solid blue now wears the tint: the scene toolbar's tool in hand, the row under the pointer in every
list, ticked boxes, and the active Left or Right chip. Each window's main button turns solid, since it is the action to
take next. A window may show more than one solid button; the rule marks what to press, not one per screen.
`test/blueMeaning.test.js` holds the list of what may be solid. **Reverses, by title:** "Buttons are three kinds and an
icon button" (the primary's tint and "one per window"); "The toolbar follows Figma" (solid for the tool in hand).
**Ends** the world map scoping in "The world map's bar has no words".
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): a thin indicator (the focus ring, the rename edit ring, insertion and drop
lines, picked rings) takes `--b-icon`, which holds 3:1 on every surface; `--b-solid` is a fill only.

### Places take no Merge, Cut out or Split · `SETTLED` (2026-10-16)
The DM found the place repairs did not work and had no first-evening use. The world map's options row loses the repair
icon, the Split tool goes, and the place-repair code goes with them; the keys already stood down on the world map. A place
is reshaped by editing its outline, as a room is. **Replaces** the repairs in "The world map wears the scene's toolbar" and the options-row
icon in "The world map's bar has no words".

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

### First-time hints are callout toasts at the moment a feature matters · `SETTLED` (2026-10-18)
Two shapes were prototyped and dropped: a bubble explaining what the DM had just done, read as a tutorial, and a one-line
chip, read as too faint. A hint uses the "Start with your maps" callout with a Got it button, triggered by an action and
never at startup. It shows once ever and at most one per run, and Settings' Hints switch turns all of them off. Rooms
follows the first brush stroke or either answer to Reveal all, over the Shape button, which blinks three times. Seat
alignment shows beside its section the first time Settings opens; a two-step chain through a "go to Settings" toast was
rejected as a tour, and the map's proportions as a trigger, since the chair does not depend on the map.
**Reversed in part by** "First-time hints sit at the action, in one run": no limit per run, Rooms follows the end of a stroke.

### First-time hints sit at the action, in one run · `SETTLED` (2026-10-18)
The one-per-run limit spread a first evening's hints over four launches, so it is gone: each hint still shows once ever,
and a hint falling due replaces the one on screen. Every hint sits as close to its action as it can. Reveal waits over the
Brush on the first map opened, since it says where to start. Rooms follows the END of a brush stroke, never mid-stroke, and
skips a map that already has rooms. A room just drawn gets Edit this room, or Cut, merge or split rooms when it overlaps
another; one hint after one action kept the two apart, and the second blinks the repair icon. Both sit BELOW the room: a
toast above it jumped when the room's popup came up on the next pick. A room moved onto another raises nothing, since the
keys act only while drawing. Next map points at the world map button after ten unbroken minutes on the TV with other maps
waiting; tying it to Show on TV was rejected, as that moment is about showing, not switching. Placing toasts at the
pointer was tried and dropped as forced. Hints wear the app toast's skin.

### The world map's mist drifts whatever the system's motion setting · `SETTLED` (2026-10-18)
It stood still for a first-time DM. The mist skipped its drift under the system's reduce-motion setting, which Windows sets
with animation effects off, the default in VMs and remote desktops; nothing else in the app reads that setting, and the
mist is the world map's life, so the check is gone. Built while the layer was hidden, its SMIL clock also ticked without
repainting on any machine, so opening the world map sets the clock to its own time.

### A touchpad scroll pans, a pinch zooms, a mouse wheel still zooms · `SETTLED` (2026-10-19)
Each wheel event is read as a mouse, a touchpad or a pinch (`wheelPlan.js`): a touchpad event
carries a deltaX or a small or fractional deltaY, and the gesture stays touchpad until a 150ms
gap. A deltaY within 1e-3 of a whole number counts as whole: Chromium's monitor scale
conversion turned a wheel notch's 120 into 119.99999821 (noise near 2e-6, a real touchpad
fraction near 0.5), and a strict integer test panned instead of zooming. A Settings switch between touchpad and mouse was rejected until a real device is misread.
A Magic Mouse reads as a touchpad and pans; accepted. On the minimap a two-finger scroll does
nothing, so a scroll cannot zoom the TV by accident; a pinch zooms it. A ping without a middle
button is deferred.

### The interface says map, Campaign, group, Pictures; the code keeps its old words · `SETTLED` (2026-10-22)
At a table one scene holds one map that never changes, so the DM sees one thing; a scene as a
container of layers is an online-VTT idea. The UI says "map" for "scene", "Campaign" for "World map",
"group" for "place" (maps at any scale: a kingdom, a village, one tavern), "Pictures" for "Gallery",
"Fights" for "Fight", and the rail tab "Map settings" (on two lines) for "Scene control". Code, ids,
saved data and the MCP tool and parameter names keep the old words; the MCP reply text uses the new.
Rejected names: "Atlas" and "Place"/"Location" (abstract; "Location" competes with "map"),
"Properties" (does not say of what), "Portraits" (implies monsters only), "Illustrations" (too long
for the rail). The Grid section comes first in Map settings, since the grid was not found.

### Every rail icon carries its name, as a small highlighted square · `SETTLED` (2026-10-22)
The icon-only rail could not be read. The rail is 60px, buttons 12px apart, the label under the icon,
and the only highlight is a 34x30 rounded square behind the icon, blue tint for the picked tab.
Rejected in order: 48x44 full tiles (label touching the edge), a 44x26 pill (an unclear oval), a
side bar (an extra element doing what colouring icon and word does), labels beside the icon (wider,
changes the UX), and hover names alone. Button text is trimmed to cap height and baseline so it
sits on the optical centre beside an icon. One divider rule app-wide: edge to edge, 1px, `--g-divider`.
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): the divider takes the one line token (`--g-line`), not `--g-divider`.

### The shape button is labelled, and rooms and groups start on Rectangle · `SETTLED` (2026-10-22)
A square icon means "a square" only to someone who knows they are in a vector editor. The bottom
toolbar's shape button carries a word for what it draws, "Room" on a map and "Group" on the Campaign,
and a tooltip with the purpose. In Effects it stays icon-only. This breaks the icon-only toolbar
on purpose. Rooms and groups start on Rectangle, not Polygon. Auto is the default show mode.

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

### Show on TV goes grey while no TV is found; Q pings · `SETTLED` (2026-10-22)
With no TV found the button takes the grey secondary style (`.tv-go.none`) and stays clickable, opening the "sees
only this screen" help; blue means a TV is found or several screens can be picked, so blue no longer sits above
"No TV found". While the Player is not live the screen list is re-read every second, so a TV the OS was still
configuring at launch is found without a plug event; the macOS cause is unconfirmed and CI cannot check it
(one virtual screen). Q pings at the pointer like Ctrl+middle-click, for touchpads with no middle button, only over
an open map and not in a field. G was rejected: it toggles the grid. The shortcut legend lists Q.
**Superseded in part 2026-11-22** (`.claude/rules/design-system.md`): the grey is gone. Under the design system solid blue means
press this, the next step, not that a TV is found, so Show on TV is always solid blue and the line under it says
whether a TV is found; without one a press still leads on to the help box. The help box and Q are unchanged.

### The Music pane has an Add files button · `REVERTED` (2026-11-12, now the "+ Add" word button; the picker and the file rules stay)
An icon button between New group and Add from YouTube opens a native multi-file picker filtered to the music
list's audio extensions and copies the files flat into the music folder, never overwriting: a taken name becomes
"Name (2).ext", compared case-insensitively (`uniqueMusicName`). Non-audio files are refused and reported through
`messageDialog`. The folder stays flat; groups are made in the app. The empty state no longer says to drop files into
the folder: "No music yet. Add files, or add from YouTube."

### First-use cues are hints and one name per concept · `REOPENED` (2026-10-22)
Reopens three rejections in "An empty Campaign shows one card": the unsent-changes badge and moving Fit to TV
go to BACKLOG 217 (minimap rework: Auto/Manual, filling the TV, looking before the TV follows; absorbs 200),
and state-driven hints no longer wait, as 210. Cues are hints on the `hints.js` contract plus labels; a slide
tutorial and glossary stay rejected. Own-action hints replace the toast up, screen-read ones wait. One name per
concept: "Updates" (Auto/Manual) and "Match the TV to my view" replace both meanings of "Sync"; the bar mode is
"Fog"; backup reads "Back up everything" / "Import a backup"; Half shroud reads "Fog in a half room". The eye
icon's differing behaviour is left to a look pass.

### TV setup is one window; Manual holds the map until Send · `SETTLED` (2026-10-23)
Shipped in 4.8.0 (item 217). One centred window holds the screen, Fullscreen, Updates Auto/Manual and Turn as
three pictures; it opens on the first Show on TV of each launch and on every "..." or screen-name click. Rejected:
a "Don't show again" (a per-launch prompt is not a setting) and a small menu in the minimap corner (too small, too
wordy). The minimap keeps what play uses many times: Lock, Sync with its word, "...", Show on TV or the live pill
with Send; "Match my view" went into the menu briefly and came back. Reverses the minimap's players' view TV icon
(2026-10-16): hold H stays in the help sheet; revisit only if more than one or two people ask. Turn is offered for
every map, never disabled. Manual holds opening a map, minimap drag and zoom, Sync, Turn and the fog animation until
Send, which solves looking at the next map privately (backlog 200, 217) with no new mode. Ping stays live but does
nothing while the TV shows another map. Two-map mode keeps Send per column. Labels are short words ("When I press
Send" and "Match my view" rejected as too long); Russian Sync is "Подогнать".

### TV setup holds a rebuild while a press is down · `SETTLED` (2026-11-30)
TV setup is rebuilt whenever the minimap's state key changes. A rebuild between a press's pointerdown and pointerup replaced the element under the pointer, Chromium sent no click, and the press did nothing (the table-session blocker lost Updates → Auto on the Windows runner). A pointerdown inside the window now holds any rebuild until pointerup or pointercancel, and the held rebuild runs on the next task, after the click; a press outside holds nothing. Proven on the rig with real input both ways. Rejected: diagnosing a rebuild every second (the key check returns early, so only a real state change rebuilds) and patching the one state that hit the runner (not identified; the hold covers all).

### Fullscreen is asked when the Player reports loaded, and a map added to a group stays inside it · `SETTLED` (2026-10-23)
A Player window the DM wanted fullscreen is asked once, through `tvPlayerLoaded()` in `tvControl.js`,
when it reports loaded (PLAYER_READY or need-map, or a stage half binding). A fixed 700 ms timer in
`_tvTick` was rejected: it fired before a slow Player had loaded and left the window windowed. A map
added to a group always lands inside its outline (`wmSpotInOutline`): the next clear slot, else the
centre stepped down-right 24px until no card sits exactly there. Before, a full group sent the map to
a free spot outside it, so it did not join. Cost accepted: in a full group cards overlap and the outline
does not grow.

### Effects is a button beside Room, and stays a mode · `SETTLED` (2026-10-24)
Testers did not find the sliding thumb, so Effects is a button beside Room (E); the old `.tb-seg` buttons stay hidden as
the back end. A click with Select in hand arms the last effect again, since a placement ends on Select; with an effect
armed it leaves the mode (**reversed 2026-11-19, 5.15.0: the mode opens on the row's own Select, and the bar's Select leaves it**). While on, the button wears the blue of a switch that is on, glyph included. The bar burns on
its own border in the material's colour, and Fire, Acid and Light are the only coloured glyphs. Rejected: a modeless
Effects tool where Select picks rooms, effects and lights together, because a .dd2vtt import brings every candle as a
light (87 on one inn floor, covering the map almost ten times) and Select would land on a light on nearly every room
click; lights stay plain polygons, and an outline shown only under the pointer was dropped with it. Also rejected: a
material well of three icons, which does not scale past 20 materials; the palette with its search field stays the picker.

### A hint stays away from a map that already holds what it teaches · `SETTLED` (2026-10-25)
Extends the three first-use hint entries above, decided case by case. "Reveal part of the map" skips a map with a revealed
area (brushed, or any room not in shroud); the Effects hint skips a map holding an effect. New "Show a room" appears beside
the room nearest the view's centre (the first in the list can be off screen) on a map whose rooms are all in shroud, closes
when any room's fog changes, and wins over Reveal there. "Put it on the TV" also shows on opening a map with something
revealed and the TV not live, and closes as soon as the TV goes live. Quiet gap: a hint read off the screen waits one minute
after Got it; one answering the DM's own action shows at once; any other close (the action done, a replace, a scene switch)
starts no wait. Rejected: a gap after any close, since a first map opened from "Open a map" would show Reveal a minute late.
Each hint still shows once ever and never two at once. No special case for a library prepared by Claude. Accepted cost: the
brush layer is read once per map open on a 64px copy, so a tiny revealed area on a very large map can be missed.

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

### The logo is a twenty-sided die with a mountain in its centre face · `SETTLED` (2026-10-31)
A d20 seen face-on as a pointy-top hexagon, its faces cut apart by gaps one width wide along every edge. A mountain's summit is the apex of the centre face, so its slopes run along that face's sides at the die's own 60 degrees; snow only on the lit upper facet; brighter blue faces, the shaded slope darker than the die. A dark navy backing sits behind the gaps, because see-through gaps read white on a light taskbar. Windows and Linux get the bare hexagon (a square tile shrank the die on the taskbar); the Mac gets the same mark on a night-blue rounded square, because macOS 26 puts any non-square icon on a grey tile. `tools/render-icon.js` renders both PNGs. **Reverses "no dice in the logo"** (a die promised a dice roller): the die is a frame with no numbers, chosen knowingly. **Rejected:** a compass or plain four-point star (reads as Safari small), a star over the summit, a snow plume (read as blots), flat two-colour graphics, warm dawn or pink colours, a lit hex grid fading into the edge, a square tile on every platform. Rounds are in `.claude/private/design/item-152/README.md`.

### In Manual, a first map and Two maps both wait for Send; a Ring acts on its band · `SETTLED` (2026-11-05)
In Manual the first map opened while the TV shows none waits on fog until Send, because sending it at once broke the
rule that Manual holds everything. Show on TV with nothing waiting still shows it. Turning Two maps on or off is not a
Send: each TV half waits for its own, and the single TV after leaving waits too. In Effects, a Ring with Cut out, Merge
or Split armed acts only on the band its preview shows, not the full circle.

### A deletion is an edit with a time · `SETTLED` (2026-11-05)
Import left deleted records alive on the other machine. Each kind (monsters, fights, factions, lore, pictures, groups, roads)
keeps `{id: time}` deletion records, the campaign note's clear counts as an edit, and the records ride in the backup. The
later of edit and deletion wins; a record with no edit time loses to a deletion. The newest 300 per kind are kept
(`ES_GONE_MAX`). Whole maps are not covered (deleting a map on Import is left to BACKLOG 271) and music is not in a backup.
The previous release ignores the new keys, so rollback is safe.

### Review leftovers closed in one pass · `SETTLED` (2026-11-05)
Russian default fight names are translated at display and stored names stay English. Undoing the AI's fog-theme edit restores
only the theme. AI weather is its own part. AI edits give old rooms the shared `legacy-<id>` uid. Unknown fields on groups,
roads, road ends, part times, the party marker, Notes entries and imported scene records survive a round trip, so rollback
loses nothing. `set_fog_look` takes weather too, one undo step per call covering only what it set.

### Effect names are not translated · `WON'T FIX` (2026-11-05)
Effect names are never shown to the DM, only the AI assistant reads them, so no translation helper was built.

### In two maps, the Notes window reads the column that holds the map · `SETTLED` (2026-11-05)
A map's notes come from the column showing it, not from the selected one (was BACKLOG 262).

### Fog in every map is gone: Half shroud and Feather are constants · `SETTLED` (2026-11-08)
Settings had a "Fog in every map" group with Half shroud (`fogHalfAlpha`) and Feather. Rejected on product grounds: the fog's look
is the Map settings fog themes alone. Half shroud is a constant 0.5 and the feather is `FOG_FEATHER_RADIUS` (`fog.js`). The previous
release still reads `evermist.fogHalfAlpha` and `evermist.fogFeather`, so the app neither writes nor clears them, for `/rollback`.
Fog Reset no longer touches a feather: Weather goes back to No weather and the fog theme to Default.

### Show on TV under Linux Wayland only asks the DM to drag the window · `SETTLED` (2026-11-08)
Wayland lets no app place or read its own window, so `setBounds`, `getBounds` and `requestFullscreen({screen})` cannot move the Player.
With `WAYLAND_DISPLAY` set and no x11 ozone switch, `canPlaceWindows()` is false, the window route offers no candidates and TV setup
says to drag the window to the TV and press Fullscreen. Rejected: placing it through a KWin script (`sendClientToScreen` works), as
it is desktop-specific, and special handling for any other desktop. Windows, Mac and Linux X11 are unchanged.

### Every computer keeps its own Trash · `SETTLED` (2026-11-09)
Reverses the parked "local trash that works without Google Drive" and "hidden with sync off" above. The line is always shown, with or without Drive. A delete that goes to the Trash never asks; a delete for good keeps its question (Empty now, groups, roads, rooms, factions, lore), so a track delete and a map delete from the Notes window lost theirs. Every Trash delete shows the undo toast `"<name>" moved to Trash` with Undo. Rejected: swapping Undo for a one-time "items stay in the Trash for 30 days" toast (Undo is one click against four steps through Settings; Gmail, Google Drive and Figma keep Undo beside their trash). The name "Recently deleted" became "Trash" («Корзина»), checked against Google Drive, Figma, Notion ("Moved to Trash"), Apple and Dropbox ("Deleted"); rejected: "moved to Recently deleted" (reads as if nothing was deleted) and keeping the old name with a bare "deleted" toast (it no longer says where the item went). A row shows the name and "N days left"; disk size per row rejected. Empty now asks "Everything in the Trash is deleted for good. This cannot be undone.", plus "on every computer" while sync is signed in. Restore reconnects the road ends a map held when the end is still open. Known limit: closing Evermist inside the 4 s undo window can leave the deleted map in the library at the next start; nothing is lost.

### The pointer is one dart and a crystal companion · `SETTLED` (2026-11-10)
One simple symmetric white dart with a thin navy edge turns Evermist blue over anything clickable. Mode badges are smooth glove shapes (grab, holding), and a new rotate cursor serves the rotate handle. Text, draw, move, the four resize arrows and the column divider come from the same pack, drawn at runtime at 1x and 2x as `--cur-*` custom properties. Every CSS cursor is `var(--cur-*)` or `none` and JS goes through `cursorFor()`; `test/cursorRules.test.js` holds it. Dropdowns, sliders and colour pickers keep the arrow, text fields get the text cursor.
The companion is a morphing glow-core crystal with an Orb eye that follows close and snappy, on the DM screen, the Player TV and every two-map column or half, one per screen. It is the cursor's companion, so it narrows CLAUDE.md's Player zero-UI rule ("Keep the cursor" now covers it), "Player view has essentially no interface" and "The VTT line" without being UI. The party marker's rejection of crystals does not apply to it. Settings has "Crystal companion", on by default and stored only when off, so the previous release ignores it safely; OS reduce-motion keeps it still. It never draws on the map and never reaches a scene or backup.
**Out of scope for now:** sounds, hiding it while H is held. **Dropped 2026-11-20:** a drop-a-file catch, glances at revealed rooms, extra idle habits and a size setting: they bring no value, the crystal is an easter egg.

### Pointer and companion designs that were rejected · `REJECTED` (2026-11-10)
Recoloured system arrows; pointers that read as too magical (a d20, a sigil, fireflies); trails or rings drawn on the map; bulky crystal pointers (a crystal-shard arrow cluster); off-centre Windows-style arrows; a custom window header bar. Faces with anime-style eyes or eyelashes and detailed faces in general were rejected: eyes are 3-5 px at real size, so mood shows through outline, colour and glow. Over-the-top animation and a laggy follow were rejected. Of five companion bodies only the Morphing glow-core shipped; Shape-shifter, Brilliant, One eye and the plain Glow core lost, as did the Lens, Slit and Visor eyes.

### Music, Sounds and Pictures share one list pattern · `SETTLED` (2026-11-12)
Header: title and a "+ Add" word button (a bare + icon was rejected on readability); Music's opens a list, Sounds and
Pictures open the file picker. The item under the pointer shows a ⋯ with Rename, Move to group and Delete; Ctrl+R renames
(F2 rejected: nobody knows it). Drag reorders with a blue line; held over another item's middle, a drop makes a group of
the two. A group exists only while it holds items (empty music groups are dropped on upgrade); its ⋯ holds Rename and
Ungroup. New items land at the top of Ungrouped. Built-in sounds rename, move, group and delete like own ones, and a sound
group is the DM's to make. A rename changes the shown name only, never the file, so it works on a playing track, reaches
other computers by content hash and Windows cannot refuse it. Pictures keep their tiles and gain groups and order. The
kernel is `sceneGroups.js`, the DOM in `libraryList.js`, the stored shapes in `libraryPlan.js`. **Reverses** "The DM adds
their own sounds" (built-ins fixed, no sound groups, rename by file name) and "A left click adds a copy, a right click stops
the newest" (no stop-all). **Out:** dragging between panes, sort buttons.

### Right-click opens the ⋯ menu in Music, Sounds and Pictures · `SETTLED` (2026-12-03; reverses "In Music and Sounds the right-click stops, so the menu lives in ⋯ only")
Right-click on an item or a group heading opens the same menu as its ⋯; a playing item's menu starts with Stop, so stopping is
one click further but the menu is where a DM looks first. The earlier reasoning (no menu competing with stop) is dropped.

### New groups come from a header button and Move to group · `SETTLED` (2026-12-03; amends "Music, Sounds and Pictures share one list pattern")
A folder-plus icon button in the pane's header makes an empty group at the top with its name open; ⋯ → Move to group ends with
"New group...". An empty group stays only while the pane is open and is never saved, so "a group exists only while it holds items"
still holds for what is stored. **Rejected:** a row in the Add menu (one more click to add files), a "+ New group" row at the end
of the list (out of reach in a long list), a word button "Group" (truncates the pane title).

### Dragging to group failed because the target moved the rows · `SETTLED` (2026-12-03)
On drag start the empty Ungrouped drop target appeared at the top and pushed every row down, so the aimed hold landed elsewhere and
no group formed. It sits at the bottom. The hold is 300 ms (was 500) and, once aimed, survives drift anywhere in the middle
15-85% of the row (it reset outside 30-70%).

### Help holds the version, Licences and What's new · `SETTLED` (2026-12-03)
The "?" window is titled Help with a footer strip: version, Licences (a popover; Esc closes it first, Help stays) and What's new.
The About block left Settings. The other two board layouts lost. Renaming the rail button's tooltip waits for the DM's yes.

### The undo toast belongs to Trash actions only · `SETTLED` (2026-11-12)
A Fight table row delete keeps Ctrl+Z and shows no toast; the toast means "this went to the Trash".

### The Notes tree uses the library pattern · `SETTLED` (2026-11-12)
Every row but a section title has ⋯, every list reorders by drag, and rooms, roads and monsters get Notes-only groups. A map
dropped on a Campaign group moves its card inside the outline (clear of nested outlines), and on a loose map makes a Campaign
group. Order lives in `evermist.notesOrder`, one record per list, never in scene `sortOrder` (a column's whole-record save
loses it) and never touching the fog. **Reverses** "The room LIST" (`listOrder`, drag-reorder of rooms) and "The Scene
library is removed" (no map reorder). **Out:** moving a room to another map, a layer control in Notes.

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

### The armed shape wears the material's colour, and a right-click lists the shapes · `SETTLED` (2026-11-19)
The armed shape in the Effects row wears the current material's colour again, as in 5.14.8 (a lit fog cloud wears its own); the
row's Select stays the blue tint. A right-click on the row's shape button or the bar's Effects button opens the seven-shape list.

### Several picked draw gold, and the edit row serves them · `SETTLED` (2026-11-19)
Several picked rooms all draw gold (the main thicker, with the "1" plate and no corner handles), and a Shift+click no longer
opens corner edit. The edit row shows while two or more are picked (booleans and Split; Pen and Bend greyed); a Shift+click in a
room's edit takes the main out of edit, and it returns when the extras go. Done, Enter and Esc close the row keeping every pick;
the next Esc or a press on empty map empties the selection. After a Split on picked rooms or a paste of several, the pieces stay
picked with the row down. Ctrl+C/X/V and Ctrl+D act on every picked shape and pasted shapes end picked; T cycles every picked
room's fog; Split's limit to the picked holds through a missed line. With several effects picked, the main shows the "1" plate.

### The popup changes the picked effect, the row the next one, and the bar draws every kind · `SETTLED` (2026-11-19)
`setPickedMaterial` (popup) changes only the picked effect; `setMaterial` (row) only the next effect, material and size alike.
The popup's palette holds every material plus Light and moves a shape between the light list and the effects list, keeping its
id and outline, one undo step. The bar's band draws every material's own effect (a non-flame kind its one-pass shader)
(**reverses** "Only a flame burns on the bar"). Both popups stay clear of the dock pane.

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

### The palette is unified and lifted for contrast · `SETTLED` (2026-11-22, BACKLOG 307)
The interface drew 142 colours where one token each would do, and 62 text uses failed WCAG AA. They fold into the
tokens of `.claude/rules/design-system.md`, and the dim text tokens rise so labels and meta hold 4.5:1 and main and reading text 7:1;
`test/designSystem.test.js` checks the pairs and freezes today's breaks in a shrink-only allowlist. Merging into the
current tokens without the lift was rejected: text in the row under the pointer would read worse than now. A change of
hue stays rejected: the lift moves lightness and keeps every hue. Enemy and ally, the fog clouds, the damage types,
the effect material, the slot crystal and the brand mark keep a domain set of their own.

### A plate in a row is a layer over the row · `SETTLED` (2026-11-22, BACKLOG 307)
A plate inside a row that lights under the pointer or carries a state (open, ticked) is a white layer over the row (`--g-lay-raised`,
`--g-lay-field`, `--g-lay-pick`), so it moves with the row. A row with a state takes that state's own hover: open `--b-tint-h`, ticked
`--g-hover`. Rejected on product grounds: a darker hover on rows that hold plates (hover darkens nowhere else), an outline on every
pill, a lighter Carbon-style fill (it drops coloured damage numbers to 2.6:1), and making every plate in the app a layer (one token
would look different on every surface). Strict WCAG 1.4.11 / APCA Lc 15 for plate fills was not adopted: the bar is that a plate never
merges with what it lies on and its text stays readable. WCAG asks no contrast of a plate identified by its text, nor of hover against rest.

### Menus, fields and small furniture settled in the design-system pass · `SETTLED` (2026-11-23, BACKLOG 307)
- Every menu is drawn at the UI's zoom (`body > .sm-menu`), so the Campaign, library and Notes menus match the fight table's: one row height.
- A menu's Delete row has no trash icon; it is marked by being last and red under the pointer, so the names keep one column. The tick
  column shows only when a row is ticked. A menu never draws two separator lines together, or one at an end.
- The source tag after a monster's name centres its capitals on the name's x-height. Rejected, both judged by eye on close-ups: on the
  baseline (reads low) and centred on the capitals (reads high).
- Text fields are not trimmed to cap height, and text that ellipsises clips sideways only (`overflow-x: clip`): a box shorter than its
  letters cut the tails of у, р, д in every search and filter field and in several rows.
- A pill's text centres on its pill and the pill on its row; the row-baseline rule covers free text only.
- The Bestiary's challenge-rating range uses the app-drawn select (`appearance: base-select`) in the menu skin; Reset in the filter
  pop-ups is the tertiary text action with its ↺ icon. One thin scrollbar for every scroller lives in `base.css`.
- The abilities legend reads Modifier · Score · Save with dots, in the cell's order; the line over Save meant to echo the save strip was
  removed as unclear.
- Integration statuses are a dot and a word (grey off, green on); the Claude line's "Not connected" reads «Отключено» in Russian.
- Empty-state titles and the TV help box title are 14, the section title size; grid calibration's Done is the primary blue button.

### The Bestiary opens over a fight table with no room beside it · `SETTLED` (2026-11-23)
Product call. With room beside the fight table the Bestiary opens there and stays below the table in z-order; with none it opens over
the table and on top of it.
Amended (2026-11-26, BACKLOG 317): the two then stack like ordinary OS windows, the one pressed last in front. Chosen on product
grounds from three frames; rejected: opening the page under the table, falling back over it when the table is tall; the page
over the rows but under the table's header.

### One row, one centre line · `SETTLED` (2026-11-24)
Replaces the rule that put mixed-size texts in a row on one baseline and centred an icon anywhere between the row's
smallest and largest capitals. Measured on the 312 edit head: buttons at 179.0, the name at 179.7, the source tag and
small texts at 182.6, and the check passed. Everything in a row now centres on one line: a text by the middle of its
capitals, a box by its middle, a glyph with no capitals drawn as an icon (the crumbs' ›, the shape list's ✓, the
search's arrow keys, an empty speed's dash). A tag inside a line of text keeps a `cap` calc. Rejected: the source
tag centred on the name's x-height, which made a second line in the same row.

### Monster edit mode is the read page, typeable in place · `SETTLED` (2026-11-24, BACKLOG 312)
Edit keeps the read page's layout, on an entry's page and a fight row's copy. No field at rest: the value under the pointer takes the field fill (a tile, the page ground), a click gives the 1px `--b-icon` edit ring, and an action's text or the Lore rings the whole paragraph once. The strip says "Правка" with a dim hint. Empty lines are hidden and "Add line" offers only the missing ones; Add and Add section are Add plates; × shows on hover. AC and HP edit as a number and a note, joined as "N (note)" only when one is typed (`combatSplitBig`/`combatJoinBig`); a score updates modifier, save and Initiative live; spells read as text while editing. **Rejected:** a separate form layout (property sheet, grouped form); a grey field box round every value at rest (values overlap); a whole-block highlight with pencil icons floating beside blocks; a bigger score over the modifier (breaks WYSIWYG); the page as a raised sheet with its own box (kills the contrast of plates and pills, a mode ground is full width and height, never a new box). **Known next look, not built:** page ground unchanged, editable rows on the rename fill as edge-to-edge bands flush with the tiles, tiles one grey step lighter, the rename ring 1.5px on the row or tile being typed in, a click anywhere on a tile putting the caret in its value, Add in the section heading plus one "Добавить" menu in the strip, the edit head at the read head's height.

### The challenge badge carries its XP in a tooltip · `SETTLED` (2026-11-24, BACKLOG 311)
The Bestiary list's badge shows a native tooltip "Опасность 12 · 8 400 опыта · бонус мастерства +4" from the 2024 XP and proficiency table (`bsCrTable`, `bestiaryPlan.js`); no rating, no tooltip. The design-system pill line no longer lists the CR as a pill ahead of its details.

### Every surface on the DM screen opens from what called it, through one module · `SETTLED` (2026-11-24, BACKLOG 310)
`src/ui/motion.js` (kernel `motionPlan.js`) opens and closes every surface by kind: menu, popup, window, pane, dialog, toast, bar (the context row over the toolbar), layer (the Campaign) and list (rows). A surface grows from its caller and leaves back to it. Values in ms, enter/exit: menus and popups 90/60, windows 150/100, panes 160/110, dialogs 140/100, toasts 150/100, bars 90/60, the Campaign layer 50/40, rows glide 180. Rows glide wherever a list reorders (Sort, drag in Music, Sounds, Pictures, the Notes tree, the fight table); the Sort flash is gone. The values were set by a study of platform and web-kit practice and a three-way board: quiet fades with instant menus, motion from the source, and the same with blur. Motion from the source won on direction, then its timings were cut to the quiet option's speed. Every curve starts moving at once (enter 0,0,0,1; exit and move 0,0,.2,1). Every delay is measured: a surface is seen whole within its fade plus 50ms of the press and at rest within its entry plus 50ms; `design-sweep` times each inventory entry from the real click, holds each run to its own kind's values and fails an unlisted shadowed surface. **Rejected:** blur on entry (counts as motion, costs GPU frames over the map, slow); an accelerating exit curve (.3,0,1,1), measured as 1px of 16 in a closing window's first 30ms and read as lag; a fade-in on menus, popups and bars (the room popup was fully seen 20ms later than before; they appear at once and only settle, and opacity on entry is done by a third of the movement); reduced-motion handling in the interface (the three places that read it, the party marker bob, the TV turn order and the crystal, stay). **Out of scope, follow-ups:** a pressed-state motion; the drag ghost in Music, Sounds and Pictures reads about 2.5x off and is invisible in the rig.

### The splash stays until start-up work is done · `SETTLED` (2026-11-24, BACKLOG 310; amended 2026-11-28, BACKLOG 320)
The splash used to leave at the DM window's first paint while start-up work still ran, so the window froze 2-3 seconds under the mouse. `bootUnderSplash` now finishes the work that must precede the first use and sends `boot-idle`, which releases the splash; which work that is, is in "Effect programs compile under the splash". The fog's cloud set is built once and the warm TV window copies it instead of building its own, and the toolbar fire's WebGL programs are built under the splash (the first Effects press froze 133ms).

### Positioning fixes found alongside motion · `SETTLED` (2026-11-24, BACKLOG 310)
Each existed before and was proven both ways in the rig. The bottom toast stack re-centres over the toolbar on a window resize (300px off). Popups placed by `_rpScreenToStyle` read the exact zoom (`currentCSSZoom`), so arming Door no longer nudges the room popup 0.4px. The submenu arrow is an icon and the Campaign's Open label is trimmed to its capitals, both on one centre line. A library drop is measured before the drag's empty groups vanish, so rows no longer jump and the dropped row glides from the pointer.

### The TV keeps the started fight while others are edited · `SETTLED` (2026-11-26)
Opening and editing other fights used to rewrite the TV's turn order. It now changes only on End fight (on that fight) or Start on another fight, which replaces it; deleting the started fight takes it off the TV, and Claude's refusals target it by id. The fight list marks it with a "На TV" status word, chosen over a bar above the list and a plate on the open fight's header.

### Alignment: texts share a baseline, small ones get their own line · `SETTLED` (2026-11-26)
**Replaces** "one text size per row". A text more than 1.5x smaller than the row's main text goes on its own line (Initiative and Speed labels above their numbers, a monster's source under its name). A capless glyph beside text is an icon, and "x" and a middle dot inside phrases became words. **Rejected:** centring a small tag on a big name's capitals, a tag pill without hover content, an icon font, CI ink checks. The rule is in `.claude/rules/design-system.md`.

### A monster's limited abilities are crystals on its page, with one Restore all · `SETTLED` (2026-11-27, BACKLOG 308, 309)
Limited abilities use the same crystals and storage as the spell slots, on a stat block page, a fight copy and a Bestiary entry. "(N в день)" / "(N/Day)" in a name gives N crystals; "Recharges after a (Short or) Long Rest" gives one, labelled "1/короткий отдых" when a short rest suffices, else "1/долгий отдых"; legendary resistance is an N/day ability; the legendary action pool, read from its section's opening sentence, gets "N/раунд" in the "Легендарные действия" heading (the lair's higher number is ignored). A grey plate (the spell level chip) leads its paragraph and the "(N в день)" leaves the name. "Восстановить всё" is first in the page head's tools on the entry page and the fight copy: with nothing spent it has no fill, no hover change and the tooltip "Все кристаллы полные" (aria-disabled, the Sort button's pattern); with a crystal spent, spell slots included, it is the grey secondary plate, and a press fills every crystal on the page. A monster with no crystals has no button. Its words drop to the icon only when they would push the name onto a second line or a long word under the buttons (measured by `bpFitHead`, since a fixed 600px breakpoint still wrapped 42 names). **Rejected:** all counters as a block at the top of the page, a bar along the window's bottom edge, counters in the fight table row; a per-counter refill (no studied tracker has one, and one or two crystals refill as fast by clicking); a "В логове" switch; a turn tracker (refilling stays manual); an icon-only refill (says nothing, its appearing goes unnoticed), a button that appears only when something is spent, a strip on an entry, the button on the creature-type line, a page footer, a two-row head; a blue fill, since spent crystals are the normal state all fight and blue means press this. Keys are `use|<name without the bracket, lower-cased>` (a repeated name takes its index) and `legendary` in the same `row.spent` / `evermist.entrySpent` maps; the previous release keeps unknown keys (proven by a rig round trip). The pure reader is `limitedUses.js`.

### Recharge 5-6 stays text, Evermist rolls no dice · `SETTLED` (2026-11-27, BACKLOG 308)
A recharge on a roll is not a counter, so it gets no cell. This closes that part of 308.

### The Bestiary pencil icon sat 0.48px low · `SETTLED` (2026-11-27)
Its path moved up 0.69 of its 24 units so the drawing centres in its box.

### One placement rule for every floating surface of the DM window · `SETTLED` (2026-11-27)
Each popup, list, menu, pop-out, hint and HUD used to hand-roll its own clamp, most checking one edge; twelve could leave the window and hide controls (the material palette opened from an effect near the top could not be used). Now a surface takes its own side of its anchor, else the opposite side, else is pinned inside an 8px window margin with a max height so it scrolls inside (`placePlan.js`, applied by `place.js`). An open list or menu is placed again on a window resize instead of closing; only a hover preview may close. A surface still opening is settled first (`motionSettle`), or its scaled-down box measures short and lands up to 5px past the margin. The map's popups and the material palette stay above the bottom bars (Effects or edit row, toolbar) through `placeFloor()`, since those bars stand over them. The Notes window is fitted like the Bestiary (size first, then place, saved shrunk size); the Campaign's Open/More bar slides along the edge to stay 8px inside the area left of the rail, so at an edge it is no longer centred over its card. **Not a fault:** a popup drawn over the dock (the dock is z 100, every popup and menu above it); free windows keep `dockFreeRight()`. **Out of scope:** two-map columns, OS tooltips and native select pickers.

### A held control shrinks under the pointer · `SETTLED` (2026-11-28, BACKLOG 313)
Every pressable control scales to .97 while held (small ones .92): 40ms in on `--m-enter`, 140ms back on `--m-exit`, through CSS `scale`. The keyboard never shrinks a control and a disabled one never does; rows, menu rows, fields and Outside atoms never press, and pressed colours are unchanged. **Rejected:** moving the control down 1-2px with an inset shade, which adds the only shadow on a control in a flat system; shrinking only the icon and word inside a still plate, because a shrinking word reads as a glitch on wide buttons; stronger strengths .96/.88 and .94/.84, deeper than any shipped reference. References: .97 within a .95-.98 range in published motion guidance; Linear, Slack, Discord and Notion shrink one-off controls at .94-.98 and small ones at .875-.95 while their core buttons only change colour; shadcn v4, Mantine and Radix classic move 1-2px down or change colour only.

### Calibration puts the minimap card away in both modes · `SETTLED` (2026-11-28, BACKLOG 316)
In a two-map column the calibration hint sat under the minimap card. Arming now hides the card (`body.gridcal`, as `body.world` does) in single-map and two-map mode and every exit brings it back, matching how calibration already puts the dock pane and Notes window away because they cover the map. The HUD stays where it was. **Rejected:** moving the HUD sideways, which does not fit beside the card at 1440 wide (card right edge 307 plus HUD 399 exceeds the 716 column); lifting it above the card or to the column top, both of which fix only the waiting state while the HUD follows the square once drawn and could still land on the card.

### Every design-system atom is one component · `SETTLED` (5.22.5, 2026-11-28)
Each atom is one `ui-*` class with bare variant words in `src/css/components.css`, plus a builder in `src/ui/components.js` where it has inner structure; the old classes stay only as hooks. A change to a component changes every screen, as in a design tool. Width and content stay free: a button's width follows its label, a well divides its width among its items. Where variants of one atom differed, the form came from `design-system.md`, else the most common one, shown on a before/after board and approved. Visible results: side padding 12/10, icons 14 in buttons, labels trimmed to cap height, dock rows 32, links underlined only on hover, the screen name under Show on TV a grey plate, the TV live words blue, Appears-in, Trash and import-queue rows as list rows, the Defeated line a group heading. `test/designSystem.test.js` fails an atom's own properties set outside `components.css`, a `<button>` made without a component, and few-pixel vertical nudges, naming the file. Shrink-only allowances in `designSystem.allow.json` hold the Campaign Left/Right column chips (`#wm-cols`, a picked look: the inactive chip black) and TV setup's turn tiles (pictures; no atom fits). **Rejected:** a test for a brand-new kind of element outside the registry (rough, and it would fire falsely); the registry rule stays written.


### Effect programs compile under the splash, the rest when idle · `SETTLED` (2026-11-28, BACKLOG 320)
Placing the first effect of a kind compiled its WebGL program on the spot and froze the window (80-750 ms per kind, about 6 s for Thorns, on an RTX 3070 under Linux). Compiling every program under the splash fixed that but held the first launch after an update about 8 s, then froze 4-6 s after the reveal. Now the splash waits for the last map to open (`scenesReady` from `initScenes`, capped at 8 s); under it only the open map's effect kinds compile in the DM window, the toolbar's fire builds, the cloud set builds in workers, and the warm TV window warms the DM's compiled kinds and compiles the open map's fog theme in its own context. Every other program compiles after the reveal, one at a time, only after 1.5 s with no pointer, key or wheel input (`fxWhenIdle`): effect kinds longest source first, then the TV window's fog themes, then the toolbar fire's kinds. Each program has a fixed name per kind and pass (`fx-<kind><pass>`), because PixiJS numbers unnamed programs in creation order and that name is part of what the GPU cache keys on. Measured cold (Chromium's caches removed, driver cache off): about 4.5 s, about 2 s warm (was 4.4 s), nothing freezing after the reveal. Cost: on the first launch after an update, short stalls (0.4-1.2 s) while the DM is idle in the first seconds, and the splash's sweep can pause 0.2-0.7 s; a normal launch has neither.

### The splash's sweep became a bar that fills as the start goes on · `SETTLED` (5.23.1, 2026-11-28)
Picked from a board of four: a filling bar; the same with a line after an update (picked); four segments; the crystal filling with light. The DM window reports `start`, `map`, `effects` and `clouds` (`bootProgress` in `preload.js`, `_bootReport` in `playerWindow.js`); `main.js` (`relaySplashProgress`) passes each to the splash by `executeJavaScript`, since the splash has no preload, and sends `done` at the hand-off, then waits 200 ms (`FILL_MS`) so the bar reaches its end. Weights: map .35, effects .15, clouds .20, TV .30; a running step creeps toward 92% of its share from a normal start's duration, so the bar never stands still. On the first start after an update (`evermist.lastRunVersion` in localStorage differs from the app's version; nothing on a fresh install) a line under the bar reads "Getting graphics ready after the update", translated in `ru.js`; it arrives with the DM window's first report, within about a second, not on the splash's first frame. The bar cannot remove the pauses on the first start after an update, which come from the graphics process.

### A room pick opens the Notes window · `SETTLED` (5.24.0, 2026-11-29; reverses "Notes opening on a room pick" in sounds.md)
The sample adventure needs its room notes to show without a hunt, so a room pick opens Notes when it is shut: small, 300 wide, top-left of the map area, no tree, sized to the note; afterwards the window keeps the place and size it was given. Closing it with × stops the auto-open until Notes is reopened from the rail (`followShut` in `evermist.notesWin`; older releases ignore it). **Rejected:** a note inside the room popup, a card beside the room, one line under the clouds.

### Opening the example holds the import's loading window · `SETTLED` (5.24.0, 2026-11-29)
On a fast disk the example opened as a flicker. Its click holds the map import's own window ("Opening the example…", the bar by steps) until the map is ready, at least one second, then the Campaign flies in (`mapProgressHold`/`mapProgressRelease`). **Rejected:** a spinner inside the button and a bar inside the card, which would each add a second loading pattern.

### Chevron lists stand 10px from their frame; a layout class sets no component gap · `SETTLED` (2026-11-29)
The lists a toolbar chevron opens (shapes in the bottom toolbar, shapes and sizes in the effects row, sizes in an effect's popup) stand 10px from the frame the chevron sits in; measured from the chevron they stood 2px off the bar and one overlapped it. The material field's arrow stood 2-5px from its name because the toolbar group class set a 2px gap over the field component's own gap, so a layout class no longer sets a component's gap. A chevron ending a field or a well has as much room on its right as before it (padding 6, arrow 10px from the edge, was 5).

### One mode frame round the row over the toolbar replaces the per-material band · `SETTLED` (5.24.6)
A nebula with a few still, slowly twinkling stars frames the row over the toolbar: magenta while the row shows the Effects controls, blue while any edit is open (a room's or an effect's, a two-map column's included), none in Rooms mode. Blue means editing a shape, and the edit row is the same for rooms and effects. The toolbar never wears a frame and its border no longer takes the material's colour. One program (`modeFrame.js`) builds under the splash; the per-material band programs and their idle warm-up are gone. A row that leaves keeps its controls until its exit motion ends: emptied at once it shrank to a sliver and the frame drew a narrow blob round it.
**Rejected:** a band of the picked effect per material (unreadable at the bar's size, uneven thickness, look-alike colours, Acid's steam over the row above), the band repaired, a steady line in the effect's colour; running sparks (read as cut lines chasing each other); a nebula without stars; an aurora glow; teal (too close to the edit blue) and lilac for the magic colour; an effect's edit in blue with magenta sparks.
