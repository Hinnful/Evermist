# Decisions - Player sync and the minimap

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about how the TV follows the DM screen, two screens, and the minimap, and why it held.

Status tags and the paragraph budget: see the main ledger's header.

---

## The Player window

### A view crosses the wire as a region, not a zoom · `SETTLED`
Syncing centre plus zoom across two different-sized canvases meant a bigger TV showed *more
map* rather than the same map. Now `mapCX`/`mapCY` plus `viewW`/`viewH` in map units, and
the Player refits to its own canvas. Matching aspects land exact edge to edge; mismatched
aspects fit rather than crop, so the players can never see less than the DM. `zoom` still
rides along as the fallback for a view with no region, which is what the minimap's own snaps
use.

This was never "drift". Do not reopen a drift investigation without a genuinely new repro.

### No `devicePixelRatio` term belongs in the handshake · `SETTLED` (measured)
On the Player, `window.innerWidth/Height` equals `getViewportSize()` exactly, at
devicePixelRatio 1 and 1.5, because player mode hides all chrome and PixiJS runs at
`resolution: 1`.

### Player resilience (recovering a stale or blank Player map) · `PARKED`
Irrelevant unless these errors become frequent. Nobody debugs mid-session, so a recovery path
for a rare failure buys nothing. Don't pick this up without a real recurring failure.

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

### The Player's fullscreen state comes from the event, never from `isFullScreen()` · `SETTLED` (2026-08-09)
Fullscreen on the Player window is native window fullscreen driven from `main.js`, so the
renderer sees no `fullscreenchange` and `document.fullscreenElement` stays null — the state
exists only in the main process and has to be pushed to the DM to be shown.

**On Windows, `win.isFullScreen()` still returns the OLD value inside the window's own
`enter-full-screen` / `leave-full-screen` handler** (verified against Electron 43 at the time). Reading it
there reports every change backwards and the button lights up exactly when it shouldn't. Take
the state from which event fired. Reading the flag is correct only where no transition is in
flight, such as the initial push on `did-finish-load`.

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

### Fullscreen is asked when the Player reports loaded, and a map added to a group stays inside it · `SETTLED` (2026-10-23)
A Player window the DM wanted fullscreen is asked once, through `tvPlayerLoaded()` in `tvControl.js`,
when it reports loaded (PLAYER_READY or need-map, or a stage half binding). A fixed 700 ms timer in
`_tvTick` was rejected: it fired before a slow Player had loaded and left the window windowed. A map
added to a group always lands inside its outline (`wmSpotInOutline`): the next clear slot, else the
centre stepped down-right 24px until no card sits exactly there. Before, a full group sent the map to
a free spot outside it, so it did not join. Cost accepted: in a full group cards overlap and the outline
does not grow.

### Show on TV under Linux Wayland only asks the DM to drag the window · `SETTLED` (2026-11-08)
Wayland lets no app place or read its own window, so `setBounds`, `getBounds` and `requestFullscreen({screen})` cannot move the Player.
With `WAYLAND_DISPLAY` set and no x11 ozone switch, `canPlaceWindows()` is false, the window route offers no candidates and TV setup
says to drag the window to the TV and press Fullscreen. Rejected: placing it through a KWin script (`sendClientToScreen` works), as
it is desktop-specific, and special handling for any other desktop. Windows, Mac and Linux X11 are unchanged.

## Sending and the TV picture

### 1 inch is a one-press action beside Sync, not a mode · `SETTLED` (2026-11-09, BACKLOG 284)
Zooms the TV about its centre so a square is 1.1 inches (a 25 mm base fits), nothing stays on, a second press re-scales. On hex
grids the hex's width flat to flat is 1.1 inches. Sync is unchanged and copies the view completely. Rejected: a held mode or
switch, a Free/1-inch pill, Sync turning 1 inch off, Sync moving position only, a tag in the live pill, Arkenforge-style split
Sync keys. A mode and a one-press action side by side conflict with nothing to show how; two one-press actions never touch.
Rivals checked (Encounter+, Foundry modules, Fantasy Grounds, Arkenforge, DMHelper, Table Slayer, Owlbear, Roll20): none has a
separate minimap, most outline the TV on the DM's map; the minimap stays so the DM works anywhere without moving the TV.
**Superseded in part 2026-12-26** (names): Sync is "My view", 1 inch is "1″ grid"; see "The live pill is gone; a gear opens TV setup".

### TV size is picked, kept per TV on this computer, and read from the TV when believable · `SETTLED` (2026-11-09)
Picker in TV setup (43, 50, 55, 65, 75, Other 10-120 whole inches), kept per TV (`label|WxH`) in local storage only, never in a
scene, backup or sync. 1 inch with no size opens TV setup, and Done zooms. The size the TV reports (EDID, Windows, Linux, Mac)
pre-picks when believable; fakes (LG's 160x90 cm, 0x0, an aspect ratio in cm) and sizes outside 10-120 inches are refused.
Electron exposes no physical size. Windows and Mac reads are untested on hardware; the parser is tested on recorded data.

### The Player reports its own screen for 1 inch · `SETTLED` (2026-11-09)
On Wayland the main process cannot see which screen holds a window and took the primary for the DM's, so squares came out half
size. The Player reports its screen (size, device pixel ratio) on load, resize and scale change; the old guess is only the
fallback before it opens. Not covered: a move between two screens of the same scale with no resize.

### Reveal all asks first, in Auto sync only · `SETTLED` (2026-10-16)
In Auto sync one click on the eye shows every room on the TV at once, and nothing takes it back from
the TV. So Reveal all asks through `confirmDialog`. In Manual sync the TV does not change until the DM
pushes, so there is no dialog. Hide all gets no guard: it only hides, and Undo restores it. A hold-to-confirm
and an undo toast were set aside, since neither stops the first frame reaching the TV.

### Reveal outside rooms asks first, in Auto sync only · `SETTLED` (2026-12-14)
It follows Reveal all for the same reason: what reaches the TV cannot be taken back from it. In Auto sync it asks through
`confirmDialog`; in Manual it acts at once.

### Deleting the open scene leaves the TV on its waiting screen · `SETTLED` (2026-10-16)
The world map's Delete works on the open scene. The DM's window opens the first scene in the list, or the
world map when none is left. The TV gets `scene-clear`: its fog closes over the old map and the drifting
waiting screen stays, because the fallback is the DM's pick and not the table's, and showing it could spoil a
scene. `tvHeld` blocks every automatic push (Auto sync, the resync a reopened Player asks for) until the DM
opens a scene, the fallback one included, or pushes by hand with Send, Space or Shift+S. Undo brings the scene back to the list only.

### Both Send keys work in both modes · `SETTLED` (2026-10-25)
Space sent to the TV in Auto as well as Manual while Shift+S sent only in Manual. One rule now: both keys send in
either mode, and the help sheet has one row, "Send to the TV", with both keys.

### Sync MODE (continuous follow) · `PARKED`
Considered as a mode rather than a button, then dropped: in practice sync barely gets used at
all. The button stays; the job is making the existing one work.

### Send means the same thing from the button and from the key · `SETTLED` (2026-08-26)
`sendToPlayer(fogOnly, sceneChange)` was wired as `btn-send.onclick = sendToPlayer`, so the
click event arrived as `fogOnly` and was truthy. The button therefore sent fog and dropped the
view, while Space and Shift+S sent both — one control, two behaviours, and nothing on screen
to say which was which. A handler for a function that takes arguments is now always wrapped.

Space also has to mean Send wherever focus sits. A toolbar button keeps focus after a click,
and Space on a focused button presses it again, so the key handler hands focus back to the map
first. Letting the focused button win was rejected: it makes the app's most-used key depend on
which control was touched last, with nothing visible saying so.

### The ping is Ctrl+middle-click and a gold bezel · `SETTLED` (2026-09-29)
Right-click was free but was kept for a context menu later, and a plain middle-click pans, so the
ping takes Ctrl with the middle button and needs no tool. Rejected on look: plain rings (too
plain), a rune circle with glyphs and a star (it ties a map from any game to fantasy), a flare, a
target lock, embers and four water drops, one bending the map under its ripples. The bezel keeps
the rune's glow, ripples and sparks with ticks and four diamonds for symbols.

### My seat turns the whole canvas stack, never each drawing · `SETTLED` (2026-09-29)
The TV sits in the table turned from the laptop, so the DM map turns in quarter steps to match. The
map, fog, grid and overlay are drawn by separate code on separate canvases, and turning each one's
drawing would have touched every tool and left any one missed drawing sliding off the map. One CSS
turn on every canvas in the map area keeps them together by construction, and the conversion moves
to the handful of places that meet a mouse position. Free angles for a round table were left for
later: at 30° the rectangle tool drags along the map's diagonal on screen, which is a design
question, not a code one.

### Fit to TV turns the TV's picture, never the laptop and never the file · `SETTLED` (2026-10-17)
**Reshaped 2026-10-23:** the menu became TV setup's three-picture Turn, offered for every map, and Manual holds the turn until Send (see "TV setup is one window"); the saved `{step, turn}` and the whole-canvas turn stand. A sideways map is turned per scene from the minimap's menu: Off, Fitted, Flipped. The TV draws the turn
with the whole-canvas turn My seat uses on the laptop, so an animated map needs no re-encoding and
rooms, fog and effects keep their coordinates. Fitted reads the DM's seat to pick its direction:
upright from a side chair, clockwise from a long side, where no quarter turn reads upright. The laptop
follows the seat alone, so with a fit on it no longer matches the TV as seen from the chair; turning
both was rejected, since a DM at a right angle would still sit at a right angle. A later seat change
leaves a fit as it was. In Manual mode the fit reaches the TV at once in its own message, so it never
carries an unsent reveal.

### My seat became Seat alignment, in Settings · `SETTLED` (2026-10-17)
In Scene control, labelled 0° to 270°, it read as turning the map: a first-time DM used it to fix a
sideways map and expected the TV to turn. It moved to Settings as the TV seen from above, holding the
open map dimmed, with a chair on each side; the DM's chair turns the laptop map exactly as before, from
the same `evermist.seatTurn`. Two pictures were prototyped and dropped: the map on a laptop at the
chair, and a DM screen on the TV's edge. Explaining what the setting does is left to a later
first-time hint, since it is an advanced setting.
**Amended 2026-11-08:** the drawing became four icons (a TV with a chair below, above, left, right), same `evermist.seatTurn`; see "Settings is Interface, Campaign and Integrations". The reason stands: chairs around a TV, never angles.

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
**Superseded in part 2026-12-26** (live pill, "...", Russian «Подогнать»): see "The live pill is gone; a gear opens TV setup".

### TV setup holds a rebuild while a press is down · `SETTLED` (2026-11-30)
TV setup is rebuilt whenever the minimap's state key changes. A rebuild between a press's pointerdown and pointerup replaced the element under the pointer, Chromium sent no click, and the press did nothing (the table-session blocker lost Updates → Auto on the Windows runner). A pointerdown inside the window now holds any rebuild until pointerup or pointercancel, and the held rebuild runs on the next task, after the click; a press outside holds nothing. Proven on the rig with real input both ways. Rejected: diagnosing a rebuild every second (the key check returns early, so only a real state change rebuilds) and patching the one state that hit the runner (not identified; the hold covers all).

### In Manual, a first map and Two maps both wait for Send; a Ring acts on its band · `SETTLED` (2026-11-05)
In Manual the first map opened while the TV shows none waits on fog until Send, because sending it at once broke the
rule that Manual holds everything. Show on TV with nothing waiting still shows it. Turning Two maps on or off is not a
Send: each TV half waits for its own, and the single TV after leaving waits too. In Effects, a Ring with Cut out, Merge
or Split armed acts only on the band its preview shows, not the full circle.

## The minimap

### The minimap takes the TV's shape · `SETTLED` (2026-10-13)
Reverses "the square-plus-dotted-frame shape is not the thing to change". The box has the TV's aspect
(16:9 with no TV known), 240px wide, and the dotted frame is a full rectangle with an even margin of
map on every side. Drag, wheel and the view-centre pivot stay as they were. My seat swaps the box's
sides and turns only the picture, so the buttons stay upright. A whole-map overview with a draggable
frame was rejected on product grounds. A narrow window shrinks the box, never below 160px on its
long side, rather than cover the centred toolbar.

### The minimap is the TV · `SETTLED` (2026-10-17)
Reverses the margin and the dotted frame in "The minimap is overview+frame, not a pure mirror", "TV frame is dotted lines only" and "The minimap takes the TV's shape". The box keeps the TV's shape and
turns with Seat alignment, and the picture fills it edge to edge with exactly what the TV shows. The
margin spent 40% of each axis on what was about to come into view, which the DM's own map already
shows, and left the TV's real picture the cramped part. Drag, wheel and Sync are unchanged, so a
drag across the box now moves the TV one screen rather than about 1.7. A band that appears only while
dragging was prototyped and dropped for the same reason.

### Minimap zoom pivots about the view centre, never the cursor · `SETTLED`
Cursor-pivot zoom cannot change zoom without shifting `mapCX/mapCY`, so zooming off-centre
also panned what the players were watching. Cursor-pivot is still correct on the DM's own
canvas: different surface, different rule.

### The minimap is not a measurement of the Player's view · `SETTLED` (method)
It is a square canvas that deliberately shows more map than the TV does; the real TV is only
the band between the two dotted lines, which at a 16:9 Player is roughly a third of the
preview's height. So the preview is the wrong instrument for judging sync fidelity - read the
Player's own viewport for numbers, or judge it on the TV itself. The square-plus-dotted-frame
shape was a deliberate reversal; "The minimap takes the TV's shape" supersedes it.

### Minimap fog is a cheap approximation · `SETTLED`
Blur plus tint so fog reads like fog. Do not replicate the cloud pipeline. Video maps mirror
as a frozen frame.

### Scene control has no Player section · `SETTLED` (2026-10-13)
Opening the Player, Fullscreen, Sync View, Lock, Send and Auto / Manual moved onto the minimap
(`tvControl.js`), and the dock header's "On the TV" dot went with them. The hidden legacy buttons in
`#cp-legacy` stay as the back end the minimap clicks, because the rig opens the Player through
`#btn-player`. The TV is every screen but the one holding the DM window; a picked screen is
remembered in `evermist.tvScreen`, which the previous release never reads.

### The minimap draws no grid · `SETTLED` (2026-10-02)
It only ever appeared once a zoom made a cell four pixels wide, which read as a glitch.

### The live pill is gone; a gear opens TV setup · `SETTLED` (2026-12-26, BACKLOG 382)
The pill covered the picture's bottom edge all session though it is pressed once, and the breathing blue frame already says the
TV is live. Stop showing moved to TV setup's footer (two presses, accepted). A gear replaces ··· (dots promise a context menu;
this opens a window), with a blinking blue dot while live, bright while the buttons are faint. Fullscreen sits bottom left until
the window fills its screen; Send bottom right in Manual only, solid blue while changes wait. "1 inch" became "1″ grid"
(«Клетка 1″»), "Sync" became "My view" («Мой вид»): «Клетка 1″» and «Подогнать» do not fit side by side, and «Подогнать» is also
the grid's Fit to map. Words always show; a narrow card keeps the icons and the tooltip starts with the name. Rejected: the pill
as a dot opening into Stop; a button strip under the picture (43px taller) or over its top edge; icons opening into words on
hover (the second slid from under the pointer and a press hit the first), with room reserved (an unexplained gap) or stacked in a
column (labels hidden until hover). For My view: the cast icon (says broadcast, which it does not control), circular arrows
(reads as reload), two frames (the Duplicate icon), a TV with a centre (reads as Show on TV).

## Two maps

### Two maps reach two screens as frames, not as a second copy of the app · `SETTLED` (2026-09-10)
Rewriting every scene global in `state.js` into a pane object was drawn and rejected: several
times the work, and its first half would have shipped nothing visible. Each column is instead
the whole app in an `<iframe>` at `?mode=pane`, so a column's scene, camera, grid, fog and undo
history all exist with nothing written for them.
A spike settled three unknowns first. Inside a `file://` iframe, `postMessage` round-trips and
the scene database opens; Electron injects no preload into a subframe, so a frame borrows the
bridge of the window above it rather than proxying every call by message.
The Player side began as one window per column and was replaced within the session, for the
reason ARCHITECTURE.md gives. Entering and leaving NAVIGATE the one window rather than
replacing it, which is what carries its fullscreen across.
Measured before the build finished: a second column and its half cost 3-9% more memory on a
3840x2160 fixture, so the cheap-DM-window path (flat fog, a still frame) stays dropped.

### A column keeps its camera through every change of width · `SETTLED` (2026-09-11)
2.10.0 refitted a column whenever its width moved. That threw the DM's framing away three
times in one gesture: on the way into two columns, when the second map landed and moved the
split, and on every divider drag. A column now keeps its zoom and holds the map point that
was in the middle. Fitting on entry was considered and dropped on the same ground - the DM
presses Two maps while looking at the room a fight is in, not at the whole floor.
The DM window's own resize is unchanged and still leaves the map where it is. The Player
halves still refit, because a TV showing less of the floor after a bar moved in the DM's own
window is worse than a rescale.

### The seam between two floors is one fixed blue · `SETTLED` (6.4.1, 2026-12-10)
The seam stays `#3a3a8c` whatever each floor's fog theme. `two-maps.md` had promised each floor's fog colour; the doc was wrong and is corrected, the code is unchanged.

### The "TV went free-look" ring on the minimap's TV button is gone · `REVERTED` (6.4.1, 2026-12-10)
The ring was lost in 1.4.5 and is not coming back; its leftover code is removed.

### The TV's pending set lives in `tvSent.js` · `SETTLED` (6.4.1, 2026-12-10)
`tvWait`, `playerUnsent` and `tvHeld` left `state.js`: one module owns what waits, the hold, the last delivery (weather included) and `sendToTv`. A TV that reconnects in Manual gets the last delivery back, and a TV-wide overlay is one `tvOverlay` call plus one handler per inbox. Writers were scattered across folders and a reconnect could lose a delivery.

### The effect popup and copy/paste work across the two columns · `SETTLED` (6.4.2, 2026-12-10)
The effect popup opens in either column, and a shape copied in one column pastes in the other.

### No TV setup button on the minimap while the TV is off · `SETTLED` (2026-12-22)
The ··· lay under Show on TV. The caption under Show on TV already opens TV setup, so it takes the window's closing flight and glow; ··· shows while the TV is live.
**Superseded in part 2026-12-26:** ··· is now a gear; see "The live pill is gone; a gear opens TV setup".

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Trimming the region by the control panel's width · `REVERTED`
Roughly 288 screen px of the DM's viewport is map hidden behind the fixed control panel, so
during zoomed-in play the players get a strip the DM cannot see. The geometrically correct
fix (subtract the panel width from the region) was built and rejected on feel: it crops the
TV to the DM's readable area, so content that used to reach the players stops reaching them.
A real answer needs a different shape, such as making the panel collapsible or translucent so
the DM's readable area and the canvas agree. There is a comment in `dmVisibleRegion()`
saying not to re-add the trim.

### The minimap is overview+frame, not a pure mirror · `REVERTED` (2026-10-17, the minimap is the TV)
The old rule was "mirror flavour, shows ONLY the live zoomed slice". Reversed on purpose: a
square frame was a lie under the pure-mirror rule, and the padding shows what is about to
come into view while giving a bigger drag target. Do not "restore the mirror".

### TV frame is dotted lines only · `REVERTED` (2026-10-17, the minimap is the TV)
An earlier pass dimmed everything outside the frame and stroked it solid. Both were rejected
as obstructing the map.

### Lock blocks accidental movement, not deliberate driving · `REVERTED` (2026-11-09, Lock removed)
Sync View intentionally still moved a locked Player; Lock only disabled the Player's own input and the DM's minimap
drag/wheel. Lock is gone from the minimap: it was used once or twice, guarded only against stray nudges and conflicted with
1 inch. The TV window keeps its own mouse pan and zoom for when something goes wrong and for window mode.

### The TV zoom stepper is gone · `REVERTED` (2026-10-02)
The − / % / + stepper in the Player tab duplicated the minimap's wheel, which stays. The minimap
moved to the bottom-left corner, square, with Sync View and Lock on it and the TV's edges dotted
across it.

### The minimap stays in its corner and the notes end above it · `REVERTED` (2026-10-16, Notes on the rail)
Reverses the minimap moving with the notes panel, and the notes panel as a full-height pane. The
minimap is fixed to the window's bottom-left corner; the panel's bottom edge is the minimap's top
(`--mm-top`, set by `minimap.js`). On the world map, which hides the minimap, the panel takes the
whole height.
