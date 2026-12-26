# Decisions - interface

What was decided about the DM screen's frame: the dock and its panes, free windows and their shell, dialogs, toasts, Settings, Help and What's new, the toolbar's layout and toggles, keyboard, focus and input, UI scale, first-use hints, the interface language and the pointer, and why it held.
The code is `src/ui/` (except music, sounds and the library list), `src/i18n/` and `src/cursor/`; how it works now is in [architecture/hints.md](../architecture/hints.md), [architecture/interface-language.md](../architecture/interface-language.md) and [architecture/pointer-companion.md](../architecture/pointer-companion.md).

Status tags and the paragraph budget: see the main ledger's header.

---

## The dock, its panes and Settings

### The DM screen is one dock on the right edge, with an icon rail · `SETTLED` (2026-10-02)
Five floating places held the controls - the control panel, the room card, the top play group,
the Scenes button and the help corner - and each opened its popups somewhere else. One dock now
holds them: an icon rail on the right edge, one pane beside it, over the map and never narrowing
it. Reverses the icon rail rejected on 2026-08-30 ("icons alone do not say fog or grid"): the
panes now carry their own titles, so a rail icon only has to find the pane. Reverses the
Fog/Grid/Player tab bar and the panel's place under it. The open pane and the width persist under
new keys, never `evermist.cpPane`, which the previous release reads.

### Map settings is words, pills and switches · `SETTLED` (2026-11-07)
BACKLOG 255. The pane stopped following Figma's right panel (unlabelled scrub fields, eyes ending rows, no labels, "Sources" rows). Every control has a small sub-header; a pick-one is the app's own grey segment pill with icons, names in tooltips; a section that can be turned off has a knob switch on its title; Reset is a frameless word on the title and asks first; actions are grey labelled buttons, no bare icons beside rows. Rejected: Excalidraw-style separate buttons (a second look beside the segment pill used in Type, Hints, Shrink big maps and the toolbar wells); a two-column layout (halves the opacity slider, pairs unrelated controls); the line look in a pop-out (opacity must take one drag); picture tiles for weather and fog (about three times as tall); full-width pickers and colour squares (gaps grow with the dock); a revert arrow per sub-header (Reset covers the grid); Fit to map as a blue word on the heading or inside the stepper. Weather and fog themes are icon pills with no heading value, since they are kinds, not amounts; "No weather" has a crossed circle so it is not a sun. Fog themes are cloud, three drops, round flask, icicles and flame, each in its doorLight colour; rejected icons: crystal, ice cube, thermometer, test tube, splatter, dripping blood, one cloud in five colours (Default and Ice look alike). The title keeps a capital F, a deliberate exception to sentence case, because Fog is the signature feature. This supersedes the dropdowns for Weather presets and fog themes. **Weather alone amended 2026-12-20** by "Weather is a pick field with a named list".
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): Reset wears an icon ("↺ Reset"), and Hints is a switch, not a pill.

### Weather is a pick field with a named list · `SETTLED` (2026-12-20)
BACKLOG 287. With nine presets the icon pills could no longer be read: icons alone tell the DM nothing. Weather in Map settings is a field showing the current icon, name and a chevron; it opens a named list of all nine (icon, name, a check on the current one) and closes on a pick, an outside click or Escape. This amends "Map settings is words, pills and switches" for Weather only; fog themes keep their pills. Rejected: a row or a 3x3 grid of icon-only buttons (no names); a radial menu (research found no map app using one for weather).

### Map settings stays one rail pane · `SETTLED` (2026-11-07)
Splitting it into rail tabs was rejected: a newcomer must guess which tab holds a setting, the rail would overflow a 768px screen, and the Fog/Grid/Player tab bar was already replaced by one pane on 2026-10-02. If height becomes a problem, sections fold; they do not become tabs.

### Grid line style, steps and colour presets; Rooms and lights as one section · `SETTLED` (2026-11-07)
Grid: a knob switch on the title; cell size a -/+ stepper in px (1 px steps, typeable, 10-400) with "Fit to map" and a dim "N x M squares" readout; line style Solid/Dashed/Dotted; thickness Thin/Medium/Thick = 1/2/4 px (an old odd width lights none and still renders); colour five presets plus a multicolour square for the picker, since DMs do not use a picker's full range. Typing the square count instead of pixels is `PARKED` until the pane has been used (doubt about hex grids). Rooms and lights is one section: "Room names" and "Lights" switches, and the floor plan is a file card (Draw rooms, Draw lights, a trash that removes the plan after asking; drawn rooms and lights stay). One loader serves both. The card says "Floor plan", not a file name: storing a name is a new field that sync, backup and import would carry, so it is `PARKED`. Module text moved to Settings' Campaign section as the same card, being stored once per campaign. The knob switch coexists with Settings' Hints On/Off pill for now.

### Settings gathers what applies to every scene · `SETTLED` (Half and Feather superseded by "Fog in every map is gone", 2026-11-08)
**About superseded 2026-12-03:** the About block left Settings; see "Help holds the version, Licences and What's new".
Language, Shrink big maps, Half and Feather, and the About block with the version and What's new.
Reverses "About moved into the legend" and the compression pill in the library header. Feather now
persists under `evermist.fogFeather`, like Half; Fog Reset still sets it back. Backup stayed in
the library.

### A Sources row is the button · `SETTLED` (2026-10-02)
The grey row was already button-shaped, so it is the button: the floor plan row picks a
`.dd2vtt` and then names its room count, the module text row opens its panel. The icon beside
each does the next thing: Draw Rooms, and removing the module text. A folder icon beside the
row was built and dropped as the same action twice.

### The shut panel is a floating icon, not a rail · `REJECTED` (2026-10-08)
A 44px rail with one button was built first and read as an empty strip. The panel now shuts to a
36px plate at the top left, and a chevron in its header shuts it. The minimap sits to the panel's
right and moves with it.

### The rail's dot marks a window open outside the rail · `SETTLED` (2026-10-16)
The fight table and the Bestiary wear it while open, and neither wears the tab's tint. No pane tab
wears a dot.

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

### Settings is Interface, Campaign and Integrations · `SETTLED` (2026-11-08)
Supersedes "Settings is three sections in Scene control's own parts" and its "World map", "Sync between computers" and "AI assistants" sections. **Interface:** Language, Hints, "Your seat at the TV". **Campaign:** Shrink big maps (it concerns maps, not the app), Module text, Background picture, Backup (Export, Import; Export still wears the pick), Recently deleted. **Integrations:** Google Drive, Claude. About stays last (superseded 2026-12-03: About moved to Help, see "Help holds the version, Licences and What's new"). Interface uses one control, a full-width segment under a sub-header; Hints stays On/Off because the knob switch is for a whole section in Map settings. Rejected: a name-left, control-right line per setting, and a Language dropdown (the dock has neither). An empty file is a grey button with an icon and a verb in full-colour text (dim text reads as disabled; dashed outlines are not the dock's style); a loaded file is a grey line with its name and a trash. The background picture lost Size, Opacity, Position and Move: a new picture lands centred and sized to cover the maps, choosing again refits it, a stored placement still applies; rejected: an "Adjust on the map" mode and a Strength slider, since a picture set once is not adjusted.
Integrations is one line per service, no box: logo, name, status under it, one button (Connect or Disconnect). Sync now is gone: a change goes up within seconds and the other computer checks every 30 s. Rejected: a Drive card with Export, Import and Deleted cells; Disconnect on the sub-header.
Recently deleted is one line in Campaign with a count and chevron opening a pop-out (Restore per map, Kept for 30 days, Empty now); "Offline" when unreadable, hidden with sync off. Rejected places: a trash button on the Campaign bar, the empty-ground right-click menu, the Notes window. The delete toast keeps Undo. *Amended 2026-11-09: see "Every computer keeps its own Trash"; the line is always shown and the name is Trash.*
**Claude:** Disconnect makes Evermist refuse Claude's calls on this computer with a plain reason until Connect; the state is `userData/claude.json` `{off, seen}`, which the previous release never reads, so a rollback leaves Claude answering. The line reads Connected once Connect is pressed or a call is served. Connect's install message is a short notice; the rules line under it is unchanged ("The Settings line says to press Connect again after an update").

### Every rail icon carries its name, as a small highlighted square · `SETTLED` (2026-10-22)
The icon-only rail could not be read. The rail is 60px, buttons 12px apart, the label under the icon,
and the only highlight is a 34x30 rounded square behind the icon, blue tint for the picked tab.
Rejected in order: 48x44 full tiles (label touching the edge), a 44x26 pill (an unclear oval), a
side bar (an extra element doing what colouring icon and word does), labels beside the icon (wider,
changes the UX), and hover names alone. Button text is trimmed to cap height and baseline so it
sits on the optical centre beside an icon. One divider rule app-wide: edge to edge, 1px, `--g-divider`.
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): the divider takes the one line token (`--g-line`), not `--g-divider`.
**Narrowed 2026-12-24** ("One value where two did the same job" in `look.md`): the square is 28 and lines take `--g-field`.

### Help holds the version, Licences and What's new · `SETTLED` (2026-12-03)
The "?" window is titled Help with a footer strip: version, Licences (a popover; Esc closes it first, Help stays) and What's new.
The About block left Settings. The other two board layouts lost. Renaming the rail button's tooltip waits for the DM's yes.

## The toolbar

### The toolbar follows Figma: chevron lists and one operations button · `SETTLED` (2026-10-02)
Select, Shape ▾, Merge / Cut out / Split ▾, Brush, Door, then snap, straighten and Rooms/Effects,
in 36px boxes. A chevron or a right-click opens each list. Reverses "Every repair is on both bars"
as three buttons: they are still on both bars, behind one button wearing the last pick, and
picking Split disarms the other two. Reverses the corner tick and the right-click-only flyout, and
"A helper that is on no longer wears the picked tool's box": its underline went with the outlined
pick. Blue now means on or in use: solid for the tool in hand, a tint for a switch.
**Reversed in part by** "The fog and the toolbar are rebuilt for a first-time DM": the operations button and Door leave the bar. The repairs are
keys while a shape is drawn and one icon at the end of the row; the Shape list holds shapes only.

### The toolbar never moves with the dock's pane · `SETTLED` (2026-10-02)
Its place comes from the window alone, and the pane stops at it. A rail border that only appeared
with the pane open, and a zoom read off the dock's own snapped border, each moved it a pixel;
the rail border is now always there and the zoom is read off a rail button. Its place is now the
window's centre, not the gap between the minimap and the dock (see the left panel, below).

### The toolbar is centred on the window, always · `SETTLED` (2026-10-08)
No dock pane, notes panel or minimap moves it. Each panel stops short of it where the window allows,
and only a panel's narrowest width may cover it, as the dock can on the rig's 1008px. Reverses the
toolbar's slide between the minimap and the dock, and the `--tb-left` and `--tb-right` that did it.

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

### Reveal outside rooms is a third bare cloud between Reveal all and Hide all · `SETTLED` (2026-12-14)
One click clears the fog where no room covers (the brush layer) and leaves every room as it is; one undo step. Icon
`cloudOutside`: one cloud, its left part a dashed outline of five whole dashes (cleared), its right part solid behind a
straight wall that ends on the outline (the room keeps its fog), the silhouette and height of its neighbours. Greyed on a map
with no rooms; in two-maps mode never greyed, since the bar cannot see a column's rooms, and a click on a roomless column does
nothing. Rejected: Reveal all opening a "whole map / except rooms" row, which adds a click to every Reveal all; a third
answer in Reveal all's question, which would show that dialog in Manual too; a right-click menu on Reveal all, hidden unless
it wears a visible chevron; a small solid square or a house beside or in front of a struck cloud, too tall or too small to
read at real size, and rooms are not houses.

### The shape button is labelled, and rooms and groups start on Rectangle · `SETTLED` (2026-10-22)
A square icon means "a square" only to someone who knows they are in a vector editor. The bottom
toolbar's shape button carries a word for what it draws, "Room" on a map and "Group" on the Campaign,
and a tooltip with the purpose. In Effects it stays icon-only. This breaks the icon-only toolbar
on purpose. Rooms and groups start on Rectangle, not Polygon. Auto is the default show mode.

### Effects is a button beside Room, and stays a mode · `SETTLED` (2026-10-24)
Testers did not find the sliding thumb, so Effects is a button beside Room (E); the old `.tb-seg` buttons stay hidden as
the back end. A click with Select in hand arms the last effect again, since a placement ends on Select; with an effect
armed it leaves the mode (**reversed 2026-11-19, 5.15.0: the mode opens on the row's own Select, and the bar's Select leaves it**). While on, the button wears the blue of a switch that is on, glyph included. The bar burns on
its own border in the material's colour, and Fire, Acid and Light are the only coloured glyphs. Rejected: a modeless
Effects tool where Select picks rooms, effects and lights together, because a .dd2vtt import brings every candle as a
light (87 on one inn floor, covering the map almost ten times) and Select would land on a light on nearly every room
click; lights stay plain polygons, and an outline shown only under the pointer was dropped with it. Also rejected: a
material well of three icons, which does not scale past 20 materials; the palette with its search field stays the picker.

### One mode frame round the row over the toolbar replaces the per-material band · `SETTLED` (5.24.6)
A nebula with a few still, slowly twinkling stars frames the row over the toolbar: magenta while the row shows the Effects controls, blue while any edit is open (a room's or an effect's, a two-map column's included), none in Rooms mode. Blue means editing a shape, and the edit row is the same for rooms and effects. The toolbar never wears a frame and its border no longer takes the material's colour. One program (`modeFrame.js`) builds under the splash; the per-material band programs and their idle warm-up are gone. A row that leaves keeps its controls until its exit motion ends: emptied at once it shrank to a sliver and the frame drew a narrow blob round it.
**Rejected:** a band of the picked effect per material (unreadable at the bar's size, uneven thickness, look-alike colours, Acid's steam over the row above), the band repaired, a steady line in the effect's colour; running sparks (read as cut lines chasing each other); a nebula without stars; an aurora glow; teal (too close to the edit blue) and lilac for the magic colour; an effect's edit in blue with magenta sparks.

## Windows, dialogs and toasts

### The About box shows the repo as text, not a link · `SETTLED` (2026-08-09)
The app gained an About box in 1.7.8 (`src/ui/about.js`, opened from a button beside the shortcut
legend, absent from the Player view because its whole row is). It shows the mark, the wordmark,
the tagline, the version and the repo address. **The repo is plain text on purpose:** opening a
URL from Electron needs `shell.openExternal` and another IPC channel, and a link that looks
clickable and does nothing is worse than no link. **The version must never be a literal** - it
arrives from `app.getVersion()` over an `app-version` IPC, so it cannot go stale at the next
bump; served from a plain browser with no `electronAPI`, the line hides itself rather than
printing a placeholder. The box builds its own markup at init, because `index.html`'s inline
script is under a shrink-only guard and is wiring only.

### A dropdown's list opens under the dropdown · `SETTLED` (2026-10-02)
Figma's way, the check on the left, at least as wide as the dropdown, above it where the window
runs out. Pop-outs that are panels (a colour picker, Custom movement) still open beside the dock.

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

### The What's new panel swallows every key while it is open · `SETTLED` (2026-09-16)
Letting the map shortcuts through it was built and `REVERTED`. The panel is modal and is being
read, so Delete would take out the room that was selected. The cost is that Ctrl+Z is dead while
the panel is up, which is correct for a modal.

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

### One dialog at a time, and none is dropped · `SETTLED` (2026-08-26)
`confirmDialog` and `messageDialog` share one pair of callback slots, and both used to write
straight over them. A second dialog raised while one was up left the first caller waiting for
an answer that could never arrive — a restore asking whether to adopt the backup's module text
simply never heard back.

A second request now queues and appears once the first is answered. Letting the newest replace
the first and treating the first as declined was rejected: it answers a question the DM never
saw, and the answer it invents is silently "no".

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

### The undo toast belongs to Trash actions only · `SETTLED` (2026-11-12)
A Fight table row delete keeps Ctrl+Z and shows no toast; the toast means "this went to the Trash". A whole fight is no row: since 2026-12-10 it goes to the Trash with the toast (BACKLOG 341).

### Positioning fixes found alongside motion · `SETTLED` (2026-11-24, BACKLOG 310)
Each existed before and was proven both ways in the rig. The bottom toast stack re-centres over the toolbar on a window resize (300px off). Popups placed by `_rpScreenToStyle` read the exact zoom (`currentCSSZoom`), so arming Door no longer nudges the room popup 0.4px. The submenu arrow is an icon and the Campaign's Open label is trimmed to its capitals, both on one centre line. A library drop is measured before the drag's empty groups vanish, so rows no longer jump and the dropped row glides from the pointer.

### One placement rule for every floating surface of the DM window · `SETTLED` (2026-11-27)
Each popup, list, menu, pop-out, hint and HUD used to hand-roll its own clamp, most checking one edge; twelve could leave the window and hide controls (the material palette opened from an effect near the top could not be used). Now a surface takes its own side of its anchor, else the opposite side, else is pinned inside an 8px window margin with a max height so it scrolls inside (`placePlan.js`, applied by `place.js`). An open list or menu is placed again on a window resize instead of closing; only a hover preview may close. A surface still opening is settled first (`motionSettle`), or its scaled-down box measures short and lands up to 5px past the margin. The map's popups and the material palette stay above the bottom bars (Effects or edit row, toolbar) through `placeFloor()`, since those bars stand over them. The Notes window is fitted like the Bestiary (size first, then place, saved shrunk size); the Campaign's Open/More bar slides along the edge to stay 8px inside the area left of the rail, so at an edge it is no longer centred over its card. **Not a fault:** a popup drawn over the dock (the dock is z 100, every popup and menu above it); free windows keep `dockFreeRight()`. **Out of scope:** two-map columns, OS tooltips and native select pickers.

### The map's popups stand over the TV card and the hints · `SETTLED` (2026-12-08, BACKLOG 336)
The room popup and a picked effect's popup (`#room-fog`, `#fx-pop`) moved from z 60 to 106: over the TV card in the lower left (100) and the first-use hints (105), under the Notes window (120) and the Bestiary and fight table (150+). A popup answers the last click, so it draws in front; at 60 a picked effect near the map's lower left opened under the TV card with its material and size fields hidden. Accepted cost: the popup may cover a hint's text or its Got it button, reached by deselecting, and the TV card's own menu lies under a popup opened in that corner. **Rejected:** moving the popup instead, above the card and the hint or beside them; the placement was never wrong.

### The Trash pop-out groups rows under a section title per kind · `SETTLED` (6.4.2, 2026-12-10)
Each kind has its own section with a 14px title named as the search names its groups (Maps, Music, Sounds, Pictures, Fights, Monsters and NPCs, Notes, Campaign). Sections are ordered by their newest row, rows newest first, and the pop-out title rose to 16. **Rejected:** a kind word in each row's meta line, and a kind icon on the left of each row. A small 11px sub-header is never used as a heading.

### One builder and one closing rule for every menu · `SETTLED` (6.16.3, 2026-12-26, BACKLOG 384)
An outside press, Esc or the wheel outside closes only the menu, and a press that closes one on the map or the Campaign does nothing else. Programs differ on the wheel (some ignore it, some close); closing was chosen because a menu left hanging while the map zooms under it points at nothing. Pop-outs that hold content (Trash, sync, Licences, the TV card's box) stay on the wheel, since the DM scrolls in them. Lists driven by typing (`@`, `/`, suggestions) keep their own keys.

### One front rule for every free window · `SETTLED` (6.16.3, 2026-12-26, BACKLOG 384)
Of Notes, the Bestiary, the Spell Book and the fight table, the one last opened, asked to show something or pressed is on top. **Rejected:** a Notes window or Bestiary that opened by itself staying under the fight table.

### A window's rail button brings a covered window up · `SETTLED` (6.16.3, 2026-12-26, BACKLOG 384)
It raises the window while another free window covers part of it, and shuts it in full view. **Rejected:** the button always shutting an open window, because pressing the button of a covered window means wanting to see it. Accepted cost: shutting a covered window from the rail takes two presses.

## Keyboard, pointer, input and scale

### The UI scale slider is gone, and About moved into the legend · `SETTLED` (2026-08-30)
The slider set `--ui-zoom` from a bottom-left strip; that strip also held the two help buttons.
One button replaces all three: it opens the shortcut legend, and `about.js` now fills that
legend's footer instead of building a dialog of its own. `--ui-zoom` keeps its `base.css` default,
and the stored `evermist-ui-zoom` key is dead - a DM who had moved the slider returns to 120%.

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
and paste (built in 2.15.0); without it Ctrl+C picked the Cone.

### Switching UI scaling off CSS `zoom` · `PARKED`
Moving to `transform: scale` or rem-based units would retire a bug class at the root, but the
Electron 43 bump (at the time) already did that job. Don't take on the refactor without a new reason.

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

### A touchpad scroll pans, a pinch zooms, a mouse wheel still zooms · `SETTLED` (2026-10-19)
Each wheel event is read as a mouse, a touchpad or a pinch (`wheelPlan.js`): a touchpad event
carries a deltaX or a small or fractional deltaY, and the gesture stays touchpad until a 150ms
gap. A deltaY within 1e-3 of a whole number counts as whole: Chromium's monitor scale
conversion turned a wheel notch's 120 into 119.99999821 (noise near 2e-6, a real touchpad
fraction near 0.5), and a strict integer test panned instead of zooming. A Settings switch between touchpad and mouse was rejected until a real device is misread.
A Magic Mouse reads as a touchpad and pans; accepted. On the minimap a two-finger scroll does
nothing, so a scroll cannot zoom the TV by accident; a pinch zooms it. A ping without a middle
button is deferred.

### The pointer is one dart and a crystal companion · `SETTLED` (2026-11-10)
One simple symmetric white dart with a thin navy edge turns Evermist blue over anything clickable. Mode badges are smooth glove shapes (grab, holding), and a new rotate cursor serves the rotate handle. Text, draw, move, the four resize arrows and the column divider come from the same pack, drawn at runtime at 1x and 2x as `--cur-*` custom properties. Every CSS cursor is `var(--cur-*)` or `none` and JS goes through `cursorFor()`; `test/cursorRules.test.js` holds it. Dropdowns, sliders and colour pickers keep the arrow, text fields get the text cursor.
The companion is a morphing glow-core crystal with an Orb eye that follows close and snappy, on the DM screen, the Player TV and every two-map column or half, one per screen. It is the cursor's companion, so it narrows CLAUDE.md's Player zero-UI rule ("Keep the cursor" now covers it), "Player view has essentially no interface" and "The VTT line" without being UI. The party marker's rejection of crystals does not apply to it. Settings has "Crystal companion", on by default and stored only when off, so the previous release ignores it safely; OS reduce-motion keeps it still. It never draws on the map and never reaches a scene or backup.
**Out of scope for now:** sounds, hiding it while H is held. **Dropped 2026-11-20:** a drop-a-file catch, glances at revealed rooms, extra idle habits and a size setting: they bring no value, the crystal is an easter egg.

### Pointer and companion designs that were rejected · `REJECTED` (2026-11-10)
Recoloured system arrows; pointers that read as too magical (a d20, a sigil, fireflies); trails or rings drawn on the map; bulky crystal pointers (a crystal-shard arrow cluster); off-centre Windows-style arrows; a custom window header bar. Faces with anime-style eyes or eyelashes and detailed faces in general were rejected: eyes are 3-5 px at real size, so mood shows through outline, colour and glow. Over-the-top animation and a laggy follow were rejected. Of five companion bodies only the Morphing glow-core shipped; Shape-shifter, Brilliant, One eye and the plain Glow core lost, as did the Lens, Slit and Visor eyes.

## First use, hints and start-up

### The app does not explain undo in its hints · `REJECTED` (2026-10-25)
A "Ctrl+Z undoes" line in the reveal hint was proposed and rejected on product grounds: undo is not something the
app teaches. The reveal hint stays as it was.

### A fix that opens no pane needs no hint to move · `SETTLED` (2026-10-25)
Moving the Seat hint off Settings was dropped as moot: the Campaign's "Background picture..." row presses the Choose
image picker directly, so Settings never opens and the hint cannot fire.

### The splash tagline names prep, not fog · `SETTLED` (2026-08-09)
"FOG OF WAR FOR THE TABLETOP" described the old positioning and became wrong once the app's
pitch moved to prep. It now reads "PREPARE LESS, PLAY BETTER". This is the same reframe the
README rewrite carries, so the two must not drift: the app is a prep tool that also runs
beautiful maps, and the splash is the first place that claim is made.

### The first-map toast is dropped · `SETTLED` (2026-10-16)
The line over the first fully hidden map is gone, and its saved flag is left unread. The row of clouds and the two eyes put
the fix where the DM is looking; the players' view (hold H, the minimap's TV button) stays.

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

### First-use cues are hints and one name per concept · `REOPENED` (2026-10-22)
Reopens three rejections in "An empty Campaign shows one card": the unsent-changes badge and moving Fit to TV
go to BACKLOG 217 (minimap rework: Auto/Manual, filling the TV, looking before the TV follows; absorbs 200),
and state-driven hints no longer wait, as 210. Cues are hints on the `hints.js` contract plus labels; a slide
tutorial and glossary stay rejected. Own-action hints replace the toast up, screen-read ones wait. One name per
concept: "Updates" (Auto/Manual) and "Match the TV to my view" replace both meanings of "Sync"; the bar mode is
"Fog"; backup reads "Back up everything" / "Import a backup"; Half shroud reads "Fog in a half room". The eye
icon's differing behaviour is left to a look pass.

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

### The splash stays until start-up work is done · `SETTLED` (2026-11-24, BACKLOG 310; amended 2026-11-28, BACKLOG 320)
The splash used to leave at the DM window's first paint while start-up work still ran, so the window froze 2-3 seconds under the mouse. `bootUnderSplash` now finishes the work that must precede the first use and sends `boot-idle`, which releases the splash; which work that is, is in "Effect programs compile under the splash". The fog's cloud set is built once and the warm TV window copies it instead of building its own, and the toolbar fire's WebGL programs are built under the splash (the first Effects press froze 133ms).

### A computer that cannot draw WebGL gets a note or an explaining splash, never a dead window · `SETTLED` (2026-12-06, BACKLOG 334)
Cause, measured: Electron 45's Chromium gives WebGL its software drawing (SwiftShader) only with `--enable-unsafe-swiftshader`. Without a usable graphics card PixiJS threw "Unable to auto-detect a suitable renderer", the inline init died, and the 6 s hand-off cap revealed a DM window where nothing worked (the earlier finding, that the app never leaves its splash, was wrong). A start with no WebGL now starts again with the switch (`main.js`, `app.relaunch`), so a machine whose GPU path draws keeps it. **Rejected:** passing the switch on every start: Chromium then took over Windows' own software adapter too, and the Windows gate's effect step went from 8 s to 45 s. Software drawing shows a bare callout in the toast stack after start-up, every start, until Got it. **Rejected on product grounds:** saying nothing (the app would take the blame); a one-line toast that clears after 4 s (two lines read too tight and too short). With nothing able to draw, the splash stays, grows to 440x420 with the full mark and wordmark, and shows a Message with Close, which quits; the app window never shows. **Rejected:** the error dialog over the app window; the splash at normal size with a smaller mark (cramped). Traps: `ready-to-show` never fires when nothing draws, so `main.js` shows the splash itself; a page cannot close its own window, so Close sets the page title `main.js` watches; an AppImage restart starts the `APPIMAGE` file itself, since its mount, and Electron's relauncher running from it, go with the old process. A first-time hint never stands under the note: none shows while it is up, and one on screen steps aside unspent.

### The callout is one component with an optional arrow · `SETTLED` (2026-12-06, BACKLOG 334)
Every callout, first-time hints included: width 280, padding 16, title 600 14 trimmed to capitals with 6 below it, text in `--g-body`; the arrow only where it points at something (the `bare` variant has none). The old callout broke "a title is at least 2px larger than what sits under it" (both were 12) and stood its title 2px over the text. New rule: a gap inside a block is smaller than the space around it, measured on ink, held for callouts by `board-check` (`lib.calloutSweep`). **Rejected:** a 12 title-to-text gap everywhere (it equalled the callout's padding); raising the error dialog's title gap from 8 to 12 (it then nearly matched its top padding; it stays 8). The splash's error is the new molecule `.ui-message` (title 16, text 12/18 balanced, max 360, 12 between, primary button 16 below); `splash.html` links `base.css` and `components.css`.
Its text is `--g-text` since `--g-body` went ("One value where two did the same job" in `look.md`).

### The splash's sweep became a bar that fills as the start goes on · `SETTLED` (5.23.1, 2026-11-28)
Picked from a board of four: a filling bar; the same with a line after an update (picked); four segments; the crystal filling with light. How the DM window reports each step to the splash is in "Motion and start-up" in `docs/ARCHITECTURE.md`. Weights: map .35, effects .15, clouds .20, TV .30; a running step creeps toward 92% of its share from a normal start's duration, so the bar never stands still. On the first start after an update (`evermist.lastRunVersion` in localStorage differs from the app's version; nothing on a fresh install) a line under the bar reads "Getting graphics ready after the update", translated in `ru.js`; it arrives with the DM window's first report, within about a second, not on the splash's first frame. The bar cannot remove the pauses on the first start after an update, which come from the graphics process.

## Interface language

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

### The interface says map, Campaign, group, Pictures; the code keeps its old words · `SETTLED` (2026-10-22)
At a table one scene holds one map that never changes, so the DM sees one thing; a scene as a
container of layers is an online-VTT idea. The UI says "map" for "scene", "Campaign" for "World map",
"group" for "place" (maps at any scale: a kingdom, a village, one tavern), "Pictures" for "Gallery",
"Fights" for "Fight", and the rail tab "Map settings" (on two lines) for "Scene control". Code, ids,
saved data and the MCP tool and parameter names keep the old words; the MCP reply text uses the new.
Rejected names: "Atlas" and "Place"/"Location" (abstract; "Location" competes with "map"),
"Properties" (does not say of what), "Portraits" (implies monsters only), "Illustrations" (too long
for the rail). The Grid section comes first in Map settings, since the grid was not found.

### Effect names are not translated · `WON'T FIX` (2026-11-05)
Effect names are never shown to the DM, only the AI assistant reads them, so no translation helper was built.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Scene control follows Figma's right panel · `SETTLED` (2026-10-02, **superseded 2026-11-07** by "Map settings is words, pills and switches")
Fog, Rooms, Grid, Player and My seat, one section each. An eye means shown or hidden and ends its
row; a closed eye wears the blue tint. **Reversed in part by** "The fog and the toolbar are rebuilt for a first-time DM": on the bar an eye
acts at once (Reveal all, Hide all), Scene control's layer eyes keep this meaning, and the minimap's
players' view button wears a TV icon so an eye never means "view" (**the minimap button was removed 2026-10-23**; see "TV setup is one window"). Numbers are fields with a leading icon you drag to scrub,
with no slider and no label. Movement was a preset dropdown and an eye (**superseded 2026-11-04** by "Fog themes replace the fog's look controls"). Reverses "The Animation and Grid Type rows carry no pill": both rows are gone,
into the dropdown and a two-way segment. Reverses PRODUCT.md's "Cell size keeps its slider": the
cell size is a scrub field. The pane drives `#cp-legacy`, so no behaviour code changed.

### On the narrowest window the toolbar gives way into the minimap's corner · `REVERTED` (2026-10-08)
The toolbar centres between the minimap and the dock. On a window too narrow for both, such as the
rig's 1008px, it slides over the minimap's right edge and never under the dock. Reversed by "The
toolbar is centred on the window, always" below.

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

### Settings is three sections in Scene control's own parts · `SETTLED` (superseded 2026-11-08 by "Settings is Interface, Campaign and Integrations"; the fog section superseded by "Fog in every map is gone", 2026-11-08)
Settings was five stacked headers with a sub-header inside World map and a header over a single switch. It is now
Interface (language, shrink big maps), Fog in every scene (Half shroud and Feather) and World map (background, position,
backup), each a section title over small sub-headers, in the parts Scene control uses. The background is the Sources
pattern: the picture's name in a field and a trash icon at its right that asks first, since the stored file cannot come
back. Half shroud, Feather, Size and Opacity are scrub fields, dragged by their icon, with no slider. Three layouts were
built in a lab (rows, an accordion, a drill-in page) and the rows won. The accordion stays the first thing to try if
Settings grows long.

### Fog / Effects is a sliding thumb · `REVERTED` (2026-10-24, the Effects button)
One well holds the cloud and the flame, and a thumb slides under the mode in force, at the bar's right end in the darker
tab. Stacking the two at 16px, a switch with a knob, and one button that flips were built and rejected.
