# Decisions - rendering and fog

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about **how the map and the fog
get drawn** - the two views' render paths, the fog pipeline, and the loop that schedules a
frame - and why it held.

Both views render the map and the fog through PixiJS, in two different shapes. The rules that bind while editing them are in
[CLAUDE.md](../../CLAUDE.md); how the passes work today is in
[ARCHITECTURE.md](../ARCHITECTURE.md).

Status tags and the paragraph budget: see the main ledger's header.

---

### Fog animates by cycling pre-rendered warped frames · `SETTLED`
The cloud texture is generated once at startup as a set of 512² domain-warped noise frames,
then crossfaded at runtime while the cloud passes keep drifting spatially. The drift supplies
movement and the frame morph supplies organic evolution; neither looks right alone. Sampling a
3D noise field per pixel per frame is the better-looking approach and is far too slow in JS at
full resolution, so pre-rendering moves that cost to startup, a few hundred ms for roughly
10MB of canvases. Plain texture-sheet cycling without warping, and per-tile UV perturbation,
were both considered and neither is needed while frame cycling holds up. The warping follows
Inigo Quilez's domain-warping technique: https://iquilezles.org/articles/warp/
The startup cost and where the set builds changed later: see "One document builds the cloud texture and
the rest copy it" and "The cloud set builds in blob workers".

### Oscillating drift, breathing and rotation · `REJECTED`
Modulating drift velocity with sine waves, pulsing scale or alpha, and slowly rotating the
cloud passes were built and all look wrong. A rigid transform applied to a full-screen texture
reads as a whirlpool or as seasickness rather than as weather, and rotation is the worst of the
three: the whole layer visibly spins even at 0.008 rad/s. **A global rigid-body transform
cannot approximate atmospheric motion - organic movement needs per-pixel deformation**, which
is what the warped frame cycling above already provides. Do not re-propose making the fog
breathe, pulse or rotate.

### Testing fog's render/compositing layer · `REJECTED`
`renderFog`, `rebuildFogBlur`, `recompositeCloudEffect`, the RAF loops and the Player seam
path are not `node:test`-testable no matter how state is injected, because their behaviour
*is* canvas pixel output and there is no `canvas` dependency. node-canvas does not
faithfully implement `ctx.filter='blur()'`, so feather and blur would not reproduce either.
Pure math goes in `fogGeometry.js` and gets tested there; the imperative layer stays
untested. Do not chase testability by injecting render state.

### A door is stored on one room but reads every room on its wall · `SETTLED` (2026-08-30)
A door marks an exit as a notch in the fog. It is stored on a room, so it appears only when that
room does and an unexplored map is never handed a diagram of its own exits. Its STATE, though, is
the most revealed of every room whose outline passes within a third of a cell of it. Asking the
owning room alone left a door invisible whenever the click had attached it to the shrouded side of
a shared wall, which is not something the DM can aim at. Revealed beside anything is revealed.
A door touching a half room carves no notch (see "Door glow and notch follow the rooms they touch"). Free-standing doors were considered and rejected - a door owned by nothing still has to
know which rooms touch it, and it shows before the party arrives.

### Doors are one grid cell, not a size that gets drawn · `SETTLED` (2026-08-30, replaced a drag)
A click-and-drag door, whose length along the wall set its width and whose distance from the wall
set its depth, was built first and taken out. Per-door sizes invite editing, copying and moving,
and none of that exists. Snapping to the grid removes the question: every door is one cell, a
second click on the neighbouring cell makes a ten-foot doorway, and a third click on either closes
it again. Toggling is decided by CELL, never by whether the click landed inside a door's rectangle
- a boundary click belongs to two rectangles and to neither, and the tool draws its ticks exactly
there. Width and depth survive as two global percentages of a cell, not as per-door fields.
Depth is no longer a tenth: see "A door is a quarter cell deep and glows on the TV".

### A door is a quarter cell deep and glows on the TV · `SETTLED` (2026-11-07, supersedes the depth in "Doors are one grid cell")
A door a tenth of a cell deep cut the door art in half and was near-invisible on the TV at table
zoom. Rejected on product grounds: a wider look where the door clears far into the next room, since
it shows what lies past the door (a trap in the first square). The same notch, deeper, won: with a
trap mark in the first square past the door, a quarter shows the whole door and keeps that square
hidden, a third shows the trap's edge, a half shows it. Default is W 100 / D 25; a typed depth still
wins, with no migration. On hex grids a door measures on the hex's width, flat side to flat side;
on the circumradius it was about 58% of a hex, narrower than the doorway in the art. Hex grids and
diagonal walls snap to the cell holding the nearest wall point. Marking was chosen from three
mockups in all five themes: light from the door (most visible, works as yellow paint at the table),
over a stronger theme edge (subtle on light maps) and a shadow round the door (vanishes in dark
themes). Each theme carries its own `doorLight` colour apart from `rim`, since Blood's rim is black
and its light red. The glow is TV-only and never thins the fog. Which doors glow was narrowed later, see "Door glow and notch follow the rooms they touch".

### The reveal's feather is flattened along walls two rooms share · `SETTLED` (2026-08-30)
Two revealed rooms sharing a wall each feather inward from it, so neither reaches a full erase on
the line and a band of fog stands over every shared wall. The mask is flattened along those
stretches, found by sampling each wall against the other rooms' outlines within half a feather.
The flattened band may cross the wall ONLY where the neighbour paints the same density: crossing
bridges two rooms traced a few pixels apart and costs nothing between two revealed rooms, but
between a revealed room and a half-shrouded one whichever composites last would win a strip on the
wrong side. Spans stop short of both ends, or a band reaching a wall junction left a tab of cleared
fog poking out of the room block.

### Half-shroud is absolute: erase to completion, then repaint · `SETTLED` (reversed 2026-08-04)
Originally the Half erase was partial (`destination-out` at `1 - fogHalfAlpha`) on the
theory that you can't half-forget the room the party is standing in, and reveal-then-repaint
was rejected for being able to re-fog cleared ground. That got the case backwards. At the
table the room a Half marker is *for* is the one the party has already been in, so its
ground is already clear - from a brush stroke, a Reveal All, or the room's own earlier
Reveal. `destination-out` only ever multiplies, so on clear ground a partial erase is a
no-op: marking the room Half changed nothing on screen and the density slider looked dead at
every value. Now the erase runs to completion like a reveal and fog is repainted at
`fogHalfAlpha` through the same mask, so the room lands on exactly that density whatever was
underneath. With mask `m` the result is `(1 - m) × old + fogHalfAlpha × m`, so the feathered
band still ramps from the surrounding fog down to the interior. The old "no change in the
overlap" behaviour is gone on purpose; a Half room now dims cleared ground, which is the
whole point of the state.

### Half-shroud rollback needs a data sweep, not just a revert · `SETTLED`
`mode: 'half'` is written into IndexedDB scenes and backup zips. If the branch is ever
reverted, saved half rooms fall into the reveal `else` and render as **full reveals**, the
most permissive possible failure for a fog tool. A revert must also sweep saved polygons
`'half'` → `'shroud'`. Fail closed.

### DM cloud pattern is frozen at frame 0 · `WON'T FIX` (moot: see "The DM screen's fog is grey ground with no clouds")
`cloudPattern` is built once and never refreshed; only the Player rebuilds it per tick. A
`CanvasPattern` is a snapshot (verified empirically in Electron 43), so every DM
reveal/shroud crossfade composites a stale frame-0 cloud. DM only, visible only during a
transition, roughly a one-line fix. Nobody has reported seeing it. Moot since the DM screen's hidden ground
became flat grey with no clouds and its reveals blend mask to mask.

### Cloud morph advances by real elapsed time on both paths · `SETTLED` (reversed 2026-08-09)
The video path fed `cloudFramePos` the per-tick `dt` while the frame throttle was skipping
ticks, so fog over an animated map morphed at a fraction of its rate on a still one. Carried as
`WON'T FIX` on the grounds that preserving the appearance outranked uniformity; that call is
reversed and both paths now share one rebuild gate and one clock. **The measured gain is ~4×,
not the ~12× long recorded** — `dt` is one rAF interval (~16.7ms) against a 66ms video gate.

**The stall clamp must exceed the longest ordinary gap between rebuilds**, or it silently
throttles the morph instead of only catching stalls. At 0.1s it was shorter than the ~132ms the
video throttle produces and docked every step; it is now 0.25s and named.

### A drag release must not stop the running fog transition · `SETTLED` (2026-08-09)
`stopFogTransition()` ends a crossfade by jumping it to its finished state, so the six drag
releases in `tools.js` calling it before starting the next transition made a quick second drag
snap. They no longer do: `startFogTransition()` already handles an overlapping call by leaving
the live fade running, and the following `rebuildFogEffect()` re-targets it. `stopFogTransition`
stays where a transition must genuinely be abandoned — scene switch and window close.

**This did NOT fix the reported snap**, which still reproduces. Two theories are now spent: the
older "call `startFogTransition()` after the final rebuild" was already in the code, and this
one was correct in itself but is not the cause. The change is kept on its own merits. A third
attempt starts from a fresh diagnosis, not from either.

### Fog "named theme library" · `REJECTED`
Save/apply named fog themes was descoped out of the fog-colour epic. Distinct from the fixed fog
themes, which shipped (see below); the DM's own saved themes stay rejected.

### Fog themes replace the fog's look controls · `SETTLED` (2026-11-04)
Map settings' Fog row is one dropdown of named themes (Default, Blood, Toxic, Ice, Fire; Default and Ice in 5.3.0, the rest in 5.4.0). The
custom colour, tint %, Calm/Medium/Fast/Custom movement and the movement eye (key A) were removed on
product grounds, since a tuned fog could come out worse; no slider and no per-theme switches. Existing
maps open on Default, a new look (#1A1A2E base plus the shared base), so every fog changes on update.
`fogTheme` is saved beside `weather`, Default as an absent field; `fogSettings` passes through
untouched so /rollback keeps each map's old colour. Themes stay inside fogged rooms. The Player gets
one shader per theme with the theme baked in, because one shader holding every theme fell to about 1
fps (the driver runs every branch that samples a texture); edge effects read three CPU-blurred mask
copies at a capped 960x540. All themes share Default's cloud warp so a switch rebuilds no frames.
Shrouded rooms grow by a 2px stroke in the mask so shared walls leave no seam.

### A scene switch is covered by the fog itself · `SETTLED` (2026-08-09)
The Player's switch used to be a black DOM layer fading in and out. It is now the fog: it
closes over the outgoing map, holds fully shrouded while the new map decodes, then clears off
it, roughly 2.25s / 1.4s / 3.35s. Fully covered, `renderFog` punches no reveal holes at all,
which is what makes the cover immune to the map changing size and camera underneath it. The
DM holds the scene payload back until the close has had its time, or the swap happens under a
half-closed cover. `#scene-fade` survives only as the flat blind for the session's first map,
before any fog canvas exists to cover with, plus a `.dark` marker meaning "switch in progress".

### The cloud transform is re-anchored across a switch, never animated across · `SETTLED` (2026-08-09)
The cloud texture is anchored to the map, so a swap changes its scale and origin in one frame.
Two ways of crossing that gap were built and removed: easing the transform reads as the whole
fog zooming, because two maps fitted to one screen can differ several-fold in zoom, and
cross-fading two cloud bitmaps dissolves one cloud scale into another, which reads as a wash.
What ships removes the gap instead - the transform is pinned for the length of the switch and
the incoming scene is re-anchored onto it (`fogCloudAdj`, a scale multiplier plus offsets).
The cost is that cloud size no longer tracks each map's fit-zoom; it carries forward, which is
the more consistent look. Pan and zoom inside a scene still scale the clouds.

### Fog colour crosses during the close, never the reveal · `SETTLED` (2026-08-09)
Fog colour is per scene, so mismatched scenes swapped the whole screen from one colour to the
other in one frame, at the moment the colour was the entire picture. The destination is now
sent as soon as the scene record is read and eased into over what is left of the close.
**This is the pattern for any future per-scene fog appearance:** the close is the only part of
a switch where fog appearance can change unwatched, because the fog is thickening and covers
its own transition. Anything that changes the cloud texture during the open reveal will read
as a wash, the same failure the transform ease had.

### Every drawing preview reads `POLY_EDGE_COLORS` · `SETTLED` (2026-08-09)
1.7.7 gave the polygon tool the shared outline table but left `drawCursor` colouring the brush,
rectangle and circle from its own list, so a rectangle dragged in Shroud previewed blue and
snapped to purple on release - the same hue-jump that table was created to end. All four tools
now read the table, as does the polygon's rubber-band segment to the cursor (mode colour at
0.6 alpha, so an un-placed edge still reads as provisional), and the close-target halo now uses
`POLY_EDGE_SELECTED` instead of a second, slightly different gold. **The brush and circle centre
dots stay white deliberately** - they mark where the stroke lands rather than outlining a room,
so they have to hold against every map. The rule this generalises: anything that previews a room
takes the room's colour; anything that marks a position does not.

### Video loop seam · `WON'T FIX`
The seam is in the source Dungeon Alchemist export (last frame ≠ first frame); the app just
plays the file. Every in-app fix (double-buffer crossfade, freeze-bridge) either doubles
decode cost or hitches on moving water. A "how to export a clean loop from DA" note serves
better than app code, and the whole thing evaporates if the DA team fixes the export.

The measured shape, so it isn't rediscovered: at each wrap `onVideoWaiting` pauses until
readyState recovers - 0.56-1.03s on the Player, 0.20-0.22s on the DM. The two windows wrap at
different moments because each plays its own copy, which is the point of that split. Judged
not worth chasing against a source-side cause that is expected to go away.

### A Player video that is still loading is tracked apart from `mapVideo` · `SETTLED` (2026-09-08)
A clip only becomes `mapVideo` once it can play and has seeked, so `cleanupVideo()` could not see
one that was still loading. A second map push in that window revoked its blob URL under an element
still reading it, and Chromium reported the aborted read as `net::ERR_FILE_NOT_FOUND`. Nothing
looked wrong at the table, because the newer push painted its own map - but the rig fails a run on
any console error, so a working app reddened roughly one run in four and cost a diagnostic pass
during a commit gate. `_playerPendingVideo` now holds the loading element and
`dropPendingPlayerVideo()` stops the read before the revoke; the pending flag is handed over where
`mapVideo` is assigned, not at `oncanplay`, because the seek in between still reads the source.
The pushes really do overlap: the Player asks for the map again on a timer until one arrives.
A since-deleted rig scenario proved it by counting the elements left behind - nine without the fix,
one with it; no current check counts them.

---

### Grid and fog colour are undoable · `SETTLED` (2026-10-02)
They never were, 3.11.0 included: a focused field's own text undo made it look so. They ride the
same history as light entries with no fog image, one per drag or scrub. With two maps, Ctrl+Z
reaches the selected column. A successful undo says "Undone", because a note or a colour can
change with nothing on screen showing it.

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

### Hovering Reveal all or Hide all previews it on the DM's map · `SETTLED` (2026-10-25)
`fogPreview.js` is render-only: Reveal all hides the DM fog layer, Hide all lays a flat fog-colour overlay at the DM fog
opacity, with no drifting clouds. It changes no fog state, undo or save and sends nothing to the Player; it ends on leave,
press, click, blur, any key and a fog rebuild, and does nothing in two-maps mode or on the world map. A frame around the map
area takes the action's colour, green for Reveal and purple for Hide (the colours the lit clouds wear), so it never reads as
the players' view frame, and fades over 180 ms. Both frames end at the dock's left edge (`dockMapInset`); the players' view
frame had run under the dock rail.
Extended 2026-12-14: Reveal outside rooms previews on hover too, in Reveal all's green frame, from a scratch mask of the
ground outside the rooms cleared; still no fog state, undo or Player change.

### Fog in every map is gone: Half shroud and Feather are constants · `SETTLED` (2026-11-08)
Settings had a "Fog in every map" group with Half shroud (`fogHalfAlpha`) and Feather. Rejected on product grounds: the fog's look
is the Map settings fog themes alone. Half shroud is a constant 0.5 and the feather is `FOG_FEATHER_RADIUS` (`fog.js`). The previous
release still reads `evermist.fogHalfAlpha` and `evermist.fogFeather`, so the app neither writes nor clears them, for `/rollback`.
Fog Reset no longer touches a feather: Weather goes back to No weather and the fog theme to Default.

### Calibration puts the minimap card away in both modes · `SETTLED` (2026-11-28, BACKLOG 316)
In a two-map column the calibration hint sat under the minimap card. Arming now hides the card (`body.gridcal`, as `body.world` does) in single-map and two-map mode and every exit brings it back, matching how calibration already puts the dock pane and Notes window away because they cover the map. The HUD stays where it was. **Rejected:** moving the HUD sideways, which does not fit beside the card at 1440 wide (card right edge 307 plus HUD 399 exceeds the 716 column); lifting it above the card or to the column top, both of which fix only the waiting state while the HUD follows the square once drawn and could still land on the card.

## The render loop

### The dirty-flag loop rides the PixiJS ticker, on one clock · `SETTLED`
Capping the two loops independently at the same interval was built, measured and rejected:
same interval, different phase, so the Canvas-2D layers led the WebGL map. Measured
viewport-set→present latency during a scripted pan, p90: 5.5ms uncapped, 33.2ms with two
independent caps, roughly 36px of grid sliding against the map. Capping only `doRender`
preserved registration but won nothing, because the entire saving is the ticker.

The resolution: `doRender` is registered on the PixiJS ticker at `UPDATE_PRIORITY.HIGH`
(above Application's own render at LOW) and the cap lives on `ticker.maxFPS`. p90 dropped
to 0.5ms, tighter than the app has ever been. An rAF fallback covers `pixiApp === null`.

**Do not "simplify" this back into a self-scheduling rAF loop with its own throttle.** A
throttle on top of a throttle is exactly the phase bug this replaced.

### Frame cap is 30fps, not 15 · `SETTLED`
15 is where slow water and fire on video maps start to look wrong. No user-facing control:
the FPS slider was deleted deliberately (see below).

### CanvasPattern caching · `REJECTED` (the premise was wrong)
The backlog carried "cache the cloud pattern" as a perf idea. Tested in Electron 43: a
pattern made before a redraw still reads the old pixels, so the per-tick rebuild is
required rather than wasteful. The pattern now feeds only the Player's loading card; the Player's fog
samples the blend canvas on the GPU.

### CPU is not the perf problem; memory is · `SETTLED`
The 1.6.1 batch cut renderer CPU roughly 7× and it solved nothing anyone could feel. It was
kept anyway, as a benefit to lower-end machines. Do not open another CPU-reduction batch.
Memory was measured on 2026-08-07; see below.

### What one map actually costs · `SETTLED` (measured 2026-08-07)
Measured with `src/dev/memProbe.js` (`?memprobe=1`) on a 2560×1392 panel, no TV attached.
Working set across all processes, DM plus Player: **a 9750×5850 image map ≈ 3.0 GB; a
12900×11700 animated map ≈ 16.6 GB**, GPU process peaking at 10.4 GB.

Deliberate allocations are only ~918 MB and ~2.25 GB of those. The rest is Chromium's
multiplier, and its shape is the finding: **accelerated canvas backing stores are charged
to the GPU process and carry a CPU copy plus a GPU copy**, so a megabyte not allocated saves
about three. Two costs dominate and neither is fog: **the Player redraws and re-uploads the
whole map texture every frame** on an animated map (the difference between 7.5 GB for the DM
alone and 16.6 GB for both windows), and **two independent video decoders**, which on an
ordinary 4320×2592 map are ~92% of the total. The PixiJS RenderTexture pool measured empty
in every sample.

### Coverage is per-view: the Player gets less zoom headroom than the DM · `SETTLED` (2026-08-09)
`PLAYER_COVERAGE_FACTOR = 2` against the DM's 3 (`video.js`). Coverage is zoom headroom, and
area scales with its square, so the Player's texture — and on animated maps its per-frame
GPU upload — more than halves on an oversized map: 204 MB → 91 MB on the 12900 map, 459 MB →
204 MB on a 4K TV. 2 rather than a tighter value on purpose, so any map at or under twice the
Player's screen keeps every source pixel and nothing about an ordinary map changes; verified
byte-identical on a 4320×2592 map before and after.

**Confirmed at the table, 2026-08-09: the softening is not visible.** The cost of the change
was that the Player softens past 2× fit-to-screen zoom instead of 3×, and zooming into the
Player view does happen; two table sessions on the shipped value found nothing to see. The
constant stays at 2 and the question is closed.

### Sizing the DM's map texture off the DM's own window · `REJECTED`
Proposed on the grounds that the DM inherits the Player's display record and so carries a
texture sized for the TV rather than for its own much smaller window. Measuring it killed
the idea: 3× a 1384 px window is 4152 px, which against a 9750 px master goes soft at zoom
0.43 instead of 0.79. The DM is where rooms are drawn at high zoom, so the TV-derived figure
is load-bearing there even though it looks accidental.

### Cross-run CPU comparison on this machine is worthless · `SETTLED` (method)
The same configuration measured 9.3% and 24.1% minutes apart. Every trustworthy figure
must come from sampling twice inside one running instance and flipping the behaviour at
runtime in between. Two more traps: an occluded window reads as **zero** (the ticker stops
on `visibilitychange` and Chromium won't run rAF for a hidden surface), and a small test
window understates the Player, because `renderFog` cost scales with pixel area.

### Minimize memory "spike" · `REOPENED` 2026-08-07 — the earlier close was image-only
Previously closed as benign working-set movement, with a fix that pauses the PixiJS ticker
and flushes the texture pool. Two corrections from measurement:

**The texture-pool flush is dead code.** The pool reads empty in every sample, and stubbing
`pixiFlushTexturePool()` out leaves the minimize behaviour identical. Stubbing `doAutoSave()`
does too, so neither shipped suspect drives anything.

**The direction depends on the map type**, which is why an image-map investigation closed it
wrongly. On an image map minimizing dropped ~470 MB; on an animated map the reading rose
~2.9 GB and did not return on restore. Both sit inside a noise band that is ±470 MB on the
image path and ±3 GB on the video path, so a single observation attributes nothing — but peak
working set only ever ratchets up. Do not re-close this from image-map data.

### One document builds the cloud texture and the rest copy it · `SETTLED` (2026-09-11)
Two-map mode opens four Player documents at once, sharing one renderer process. Each built its own
sixteen-frame 512px noise set at startup, about 1.5 seconds of JavaScript, so every window ran at
about 4fps for six seconds after the Two maps press. A new document now copies a finished set from
the DM window, through `parent`, `opener` or a half's `parent.opener`. Only the Player pre-warmed at
DM startup still builds one - no map exists yet to copy from - and it does that hidden.

**The set carries the warp it was built with**, never the live numbers: a source part-way through a
regeneration still holds the old frames while its own warp already reads as the new.

**A copying document TAKES that warp along with the frames** (2026-09-11). Comparing it instead
refused the copy whenever the advanced fog sliders sat off their defaults, so a screen built a
set nobody would see and then the right one. A scene load corrects the warp straight after,
which is what makes taking it safe.

**Two dead ends, both paid for.** It is not GPU texture work and not document loading. And the probe
measuring it was cancelling the work it measured: a timing wrapper hid `generateCloudFrames._genId`,
so the continuation read NaN and returned, which looked like the probe's poll curing the stall.

### Weather is six presets and a shader, under the fog, never in a room · `SETTLED` (2026-11-04)
Amended 2026-12-15: a room can be open sky and then weather falls in it; see "A room can be open sky". The no-Indoors-switch line below no longer holds.
Six presets (No weather, Rain, Storm, Snowfall, Blizzard, Fair weather) and no intensity or wind control;
more come on request. Strength wanders by itself so nothing settles into a still picture. Weather is drawn
under the fog on both screens and never inside a room, so rooms carry no Indoors switch; the Player gets a
geometry-only room mask instead of room records. Darkness from Storm and Blizzard still dims a room. The DM
screen shows a third of the strength. The Map settings Fog section was retitled Weather, with the preset
first. A wrong preset for a map (Fair weather on a night map, snow in a cave) is the DM's call, not the
app's to prevent; Time of day came later as its own control, see "Time of day is four fixed filters". Mist left the presets and is not one
of the fog themes either; a mist drifting into revealed rooms is a separate idea, not built.

### A room can be open sky · `SETTLED` (2026-12-15)
BACKLOG 357. A room has a switch, Open sky, and weather falls in an open-sky room; this reverses the Indoors refusal in "Weather is six presets and a shader". An open-sky room also counts as outside for Time of day: at Dusk and Night it darkens with the outside and gives no window glow. The weather room mask is painted in fog order, front room winning: a closed room fills, an open-sky room erases, so a courtyard in a closed hall is wet and a shed in an open yard stays dry. A room is under one sky: its pieces share the head's value, like an effect's material. With several rooms picked the button shows, lit only while all are open sky; a click on a mixed pick turns all on, one undo step. Claude's create_room and edit_room take `sky` and read_scene reports it. The button sits bare in the selected room's popup after the door; rejected: a switch row in the Notes window (needs the window open), a ticked row in the right-click menu (state hidden). Icon: a room with no top and drops falling in; rejected: a rain cloud (says only rain), a cloud as the roof, a house with its roof lifted, a snowflake in a closed room.

### Weather shapes tried and dropped · `REJECTED` (2026-11-04)
Drops on glass (looked bad), drifting leaves (too specific), swaying plants (the map moving made the DM
dizzy), ground drift streams (could not be seen), gust bands (read as lines), drifting seeds (read as snow),
constant wind lines (too many; one rare gust replaced them). A video overlay was also rejected: a second
video decode is what stalled the Player.

### The Player never shows a half-applied map, and never navigates away · `SETTLED` (2026-11-04)
A fog-only update arriving while a map payload decodes is held, never revealed over the old map, and the newest fog applies
on landing. Image loads carry a generation like video loads, so a superseded decode never lands. The DM sends nothing to the
TV while `currentScene` is null (a switch or import in flight); a switch cancels the pending auto-send timer and the previous
switch's delayed push (`scenePushTimer`). The main process refuses any navigation of the DM or Player window to anything but
the app's own `index.html` or `stage.html` (`keepOnAppPages`), so a file dropped on the TV cannot replace it with the raw map.

### Room clears are clipped to the true outline · `SETTLED` (2026-11-04)
A revealed or half room's interior clear is clipped to the room's outline first, and the inset keeps each corner's own radius
less the feather. An arm thinner than the feather or a steep curve inverted the inset and cleared outside the room.

### Fire's heat shimmer stays inside the fog · `SETTLED` (2026-11-05)
The Fire fog itself wavers; nothing outside the fog moves and revealed rooms never shimmer, because the Player's fog pass
cannot read the map under it. Mist drifting into revealed rooms was dropped (was BACKLOG 264). Shipped in 5.4.0.

### TV fog changes run per pixel, not as a crossfade · `SETTLED` (2026-11-05)
Each pixel has its own progress: a CPU rank (noise shaped per theme, rank-normalised over the changed region plus a ring
round it) and a start time per change. Rejected on look or behaviour: a uniform crossfade (blinked, the blurred near copies
jumped on frame 1), raw screen-space noise thresholds (a small room sat in one late blob and waited 1-2 s), a NEAREST
order texture and 2x2 noise (blocky), a glowing front, and "Thin parts first", "From the walls in", "From the middle out"
as the Default (read as slides). Default is "Clouds part". Ice is encroaching ice (a Voronoi crystal-snap was too smooth,
then too regular), Fire burning paper (the old flame tongues are gone for good), Toxic rust in its own acid-green edge
(a fumes variant and a rust-orange line were dropped), Blood drips. Timings: 1.5-3.2 s per theme, map-switch cover 3 s
close and 4 s open (5 s and 4.5+6.7 s were too slow). Lines keep constant screen width via fwidth, so the Player's fog
compiles as ESSL 3.00, since WebGL2 refuses GL_OES_standard_derivatives in ESSL 1.00.

### The TV shares the DM's thread, so the DM defers its work · `SETTLED` (2026-11-05)
The Player window comes from `window.open`, so the DM starting a new 4K video froze the TV about 90 ms as its fog began to
close. The DM now defers loading the new map until the TV's cover has closed and dims its own map area at the click.
Declined: a separate process for the TV (a big rework) and preloading (only moves the freeze). Fog goes as raw ImageData
(the PNG encode cost ~65 ms), the DM fog canvases are CPU-backed and the room-edge erosion reads a CPU cloud tile, since
a GPU readback stalled the shared thread. Discrete edits send at once; brush strokes keep the debounce. The first-map
hint scan runs only while a hint reading it can show (it stalled each switch 35-140 ms); dropping `willReadFrequently`
there did not help and was reverted.

### A fog change over a moving one starts from what the TV shows · `SETTLED` (2026-11-06)
The start state is a GPU bake through the theme's own `fogStep` (`PLAYER_FOG_BAKE_MAIN`, shared `fogClock`), read back on a
capped grid only when two changes overlap (`fogChangeOverlaps`); the CPU bake (`fogBakePrev`, `fogLocalProgress`,
`fogChangeEase`) is gone. The read-back costs 1.5-5 ms and a GPU read-back once stalled the TV, so that is the known risk.
Rejected: a grid-sized outgoing mask (a second, stepped edge beside hidden neighbours' fog edges), so it stays full size
(`ptFull`). The moving front's glow draws only where fog really comes or goes (smoothstep .25-.6 on the mask difference), since
a neighbour's feather thickening drew a front (Blood smeared into the room below). A new change takes a running change's
ring pixels but never its own changed pixels (`fogTakePixels`): taking the ring flashed an outline round a room on a reversed
hide, taking a still-animating neighbour's strip was the earlier bug. The near copies blend on `gN` (hard clock where the mask
changes, else a soft clock on the rank), because on the hard clock alone neighbours' wall darkening and Ice's band traced the
spiky front inside the fog; a wider ring (3 sigma) proved unnecessary. Ice's veins thaw on the change clock.

### Two fog changes at once run as two layers on their own clocks · `SETTLED` (2026-12-04, amends the entry above)
A room changed on the TV while a neighbour's change still moved drew straight lines and a sharp rectangle along the first
room's edges for about a second (since about 5.4.0). Cause: the new change took pixels from the running one and restarted
them on its own clock, while their neighbours kept the old clock, so the take boundary was a step: in the mask where both
rooms' feathers meet, and in the near copies' edge effects over the overlap of the two rings, even in full fog. Probes
moved the line with the take boundary. Now the TV shows P + t1 (O - P) + (S - O) + t2 (C - S): the older layer from P to
O on its clocks, the newer from S to C on its own (P, O, S packed in one full-size texture's r, g, b), the near copies the
same way, and no pixel changes clock; the CPU read-back bake is gone. A third change while two run takes the newer
layer's pixels it changes from a GPU bake of what that layer shows (`fogTakePixels`), so only three changes at once in
one place can still step, and there the near copies restart. The pass now samples 10 textures (WebGL1's floor is 8;
WebGL2 and every desktop GPU give 16). Tried and dropped before: smoothing the ring's ranks, rebuilding or freezing the
outgoing near copies, the living edge read on the offset point's own clock.

### A fog theme pick blends the two looks, never stacks them · `SETTLED` (2026-11-06)
Picking a theme on the open map switches shader and colour at once and blends 1.5 s: both meshes add into one container with an
AlphaFilter, giving new*e + old*(1-e) in colour and alpha, composited once; the outgoing look keeps its frozen colours and the
cloud motion eases old to new. The extra pass exists only during the fade. Rejected: the 0.5 s fade over the new fog after a
700 ms colour ease (stacked alphas thickened soft edges, both glows showed, old clouds took the new speed at once). The theme
covering the old one in its own hide and today's fade were prototyped; the slow blend won on product grounds. On a map switch
between themes the incoming theme waits under the closed cover until the new map lands, the cloud drift follows the shader on
screen, and a map of another size landing keeps a fade or swap in flight.

### The TV fog's edge lines draw only where fog is · `SETTLED` (2026-11-07)
BACKLOG 273. Fire's edge line was a fixed width against a noisy progress value and showed on clear ground; it now draws only
inside the fog's mid-change band. Blood's dark front darkened arriving fog when hiding; it now draws on reveal only. Toxic, Ice
and Default had the same spill, so their line is weighted by how much fog is at the pixel. A suspected single-frame full-alpha
flash was a measurement artefact of reading the fog mesh mid-update, not on screen (20 screencast runs clean).

### A door placed or removed fades on the TV like a revealed room · `SHIPPED` (5.6.0)
BACKLOG 279. `commitDoorChange` rebuilt the fog without `startFogTransition`, so the TV got `fogChanged: false` and snapped. The transition now starts before the rebuild (`toolDoor.js`). Claude's door tools need nothing: they cannot edit a map the TV shows.

### Door glow and notch follow the rooms they touch · `SETTLED` (2026-11-10, amends the glow rule in "A door is a quarter cell deep" and the half-shroud part of "A door is stored on one room")
Only a door from a revealed room into fully hidden fog glows on the TV; a revealed room's outer wall counts as hidden beyond. Doors between half rooms, half and hidden, and revealed and half no longer glow. It is decided on the DM side (`doorGlows`, `doorGeometry.js`). A gate in the TV fog shader was built and rejected: a fog value at a pixel cannot tell a hidden room's feather from half fog, and it dimmed the glow's rim on the doors that keep it. A door touching a half room also carves no notch (`doorCarves`), since half fog already shows the door art and a notch cut into it read as a hole. `doorResolvedMode` was deleted as dead. A revealed door still reads every room on its wall.

### Time of day is four fixed filters · `SETTLED` (2026-11-10)
BACKLOG 259. None, Day, Dusk and Night, each one fixed filter, the same on every map, like Weather; None covers a map already right. Measuring each map (so a pick does nothing when the map already is that time) was prototyped and rejected on product grounds: a control that means something different per map confuses, and the app cannot know a dungeon's time of day. Dusk and Night leave closed rooms alone (the Weather rule; an open-sky room counts as outside, see "A room can be open sky"): a dark interior keeps its look, bright ground inside dims a little, window light spills onto the ground outside. Day covers rooms too, since skipping them left dark room-shaped patches on bright maps; it was halved (dark parts lift up to 1.9x, 3.4x washed sunny and snowy maps out) and does not smooth dark areas, which blurred detail. Dusk gives white and grey surfaces a lavender twilight and coloured ones the warm low sun (orange on snow was rejected). Contrast pivots on a fixed value, not the map's mean. An animated map on the DM screen gets an imitation (CSS filter for Day, a multiply tint with rooms cut out for Dusk and Night) since the video plays under the canvas; the TV gets the exact filter. It is the first group of Weather and Fog (above Weather; below it and a separate section were rejected). The DM screen shows a third of the strength, H shows full, the fade is 8 seconds and reaches the TV without Send; lights and effects are untouched, Claude can set it, and the section's Reset clears it.

### Time of day methods tried and dropped · `REJECTED` (2026-11-10)
A measured method that used drawn lights to light rooms at night (a daytime Dungeon Alchemist plan carries none). Colour-statistics transfer and a light/surface split (retinex-style) for night to day: small gain on evening maps, flattened day maps, nothing on the darkest map, whose dark ground holds no detail. AI relighting models (need a large GPU; Evermist has no server). Wall shadows from the floor plan (not every map has a plan; the feature must be universal like Weather). Deferred, not rejected: a colour table learned from Dungeon Alchemist's Day, Night and Dawn-Dusk exports (not needed once fixed filters were chosen), and a second export per time of day (too costly).

### Shader hashes wrap their input and use small multipliers · `SETTLED` (2026-11-28)
Every value-noise hash in the fog, weather and effect shaders wraps its input to 0..289 and uses the small-multiplier form; the old ones multiplied a raw coordinate by a large constant, and the effect-kinds hash used a sine of a dot product. Time feeds the fog's value noise, so the coordinate grows, a large multiplier loses fractional precision, and the hash amplifies the error. A GPU that rounds the two sides of a cell edge differently then gives one corner two values, and the fog splits into square seams that grow with time. It showed on a phone GPU running a copy of the Default theme's shader, and the same patch made it smooth; it has not been seen on the DM's PC, so the risk is latent on laptops, ARM Windows and Macs. The change moves only the random values: every fog theme, weather and effect material kept its look, checked side by side before and after.

### Effect programs are ES 3.00 on WebGL2 · `SETTLED` (2026-11-28, BACKLOG 320)
Effect shaders (`_fxEs3` in `effects.js`) and the toolbar fire, whose context is now WebGL2, are ES 3.00 programs. PixiJS links an ES 1.00 program a second time to bind its attribute, which doubled every effect's compile. Accepted after a before/after comparison: Thorns, Web and Tentacles draw with small shifts (`atan` evaluates differently under ES 3.00); the other ten materials are pixel-identical.

### A kind compiles in the TV window at once, and its fog themes in its own context · `SETTLED` (2026-11-28, BACKLOG 320)
A kind the DM window compiles is compiled in the TV window straight away (`tvWarmEffectKind`, `playerWindow.js`), while the GPU's in-memory program cache still holds it. The TV's fog theme programs compile in the TV window's own context (`playerFogWarm.js`): compiled in the DM window they were evicted by other programs before the TV asked, and the TV's first map froze both windows for seconds. The TV's first-map warm-up draws only themes already compiled there plus the one on screen.

### Parallel shader compile was no way to avoid the stall · `REJECTED` (2026-11-28, BACKLOG 320)
`KHR_parallel_shader_compile` as the way to compile without stalling: on this Linux/NVIDIA setup frames still stalled while the driver compiled, and a program linked through it compiled again in full when PixiJS bound the same source, so it doubled the work. The toolbar fire still reads `COMPLETION_STATUS_KHR` before its first draw of a program, which is harmless.

### The cloud set builds in blob workers · `SETTLED` (2026-11-28, BACKLOG 320)
The fog's cloud set builds in workers, one per spare core up to 4, with the first frame still on the page. They are blob workers because a page on `file://` cannot start a worker from a file. The pure kernel (noise, turbulence, one frame's pixels) moved to `src/fog/fogCloudPlan.js` and is the workers' source.

### The DM screen's fog is grey ground with no clouds · `SETTLED` (2026-12-03)
Hidden ground shows at half its colour and about a quarter darker, with no clouds or motion; clouds draw only while H shows the
players' view. A reveal or shroud blends old mask to new, so only changed pixels move (the whole fog used to crossfade and blink).
The TV is unchanged; effects in hidden rooms now show on the DM screen. **Rejected:** clouds as before, no fog, a flat dark shade;
then full grey (too grey inside), hatching over hidden ground, colour kept with a light line at the reveal's edge.

### The mode frame's clouds drift faster and its stars twinkle · `SETTLED` (2026-12-03)
The frame round the row over the toolbar: clouds drift 3-4 times faster; stars twinkle and drift the same way at half the clouds'
speed, which reads as further off. **Rejected:** still stars, stars at the clouds' speed.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Player fog is Canvas-2D on top, DM fog is PixiJS · `REVERTED` (replaced by the Player's GPU fog pass)
**Superseded: the Player's fog is one full-screen PixiJS pass** (`playerFogPass.js`; how it works in
`docs/architecture/fog.md`, its fog changes in "TV fog changes run per pixel"). The pass covers the
whole window and masks only inside the map, so no edge exists for a seam to sit on. Keep it on the GPU;
the old order "do not unify the paths" no longer stands. The original call, kept as history: every PixiJS
approach then tried left a faint seam at the edge of animated maps, and one continuous 2D layer over the
whole Player window made that seam impossible.

### `fogHalfAlpha` is absent from Fog Reset · `SETTLED` (superseded, the setting is gone, see "Fog in every map is gone")
It is the only dial in that panel that persists across sessions, so resetting it would
discard a value dialled in over a session.

### Mist, ash and dust-storm weather · `SETTLED` (2026-12-20)
BACKLOG 287. Three presets joined the six: Mist, Ash and Dust storm. The mist preset is named "Дымка" in Russian, never "Туман", because "туман" in the app already means fog of war. Mist is patchy haze and never opaque (at most about half the map is covered at any point). Ash and sand piles are baked per map from one still of the map, on the DM and the Player window alike, read as brightness: dark ground ahead along the wind is an obstacle. The map has no height data, so a still is the only source; on an animated map the still is a video frame. The scene field `weather` takes the new ids and the previous release reads an unknown id as none, so a rollback opens such a map with no weather.

### The scene name on the Player transition · `REVERTED` (2026-08-09)
The switch showed the destination scene's name over the fog. Three treatments were built - a
feathered dark scrim behind it, a glyph-scale halo, and heavy text fitted to the screen width -
and the surface was cut instead, on product grounds: text over drifting weather reads as
pasted on however it is styled, and a name on the TV also forces map names to be written around
spoilers. The name is no longer sent to the Player at all. If it ever returns, it needs its own
moment rather than a layer over the fog.

### Dropping the redundant full-res `mapOffscreen` · `REVERTED` — landmine
A 2026-06-19 attempt caused a 90% CPU regression and RAM stayed around 3GB. Only revisit
incrementally, one path at a time, measuring after each. High risk to the TV-critical
Player path.

### Flat-top hex is gone, with a one-way loss · `REVERTED` (2026-10-02)
A saved flat-top grid loads as pointy-top through a normaliser in `applyGridConfig`, with no
error. Its cells need one recalibration, and a rollback does not bring flat-top back.

### The FPS slider · `REVERTED` — deleted outright
It was a hidden `display:none` row, unreachable since the control-panel redesign, so it was
removed rather than restored. Deleted: the markup, the wiring, `fpsToFrameInterval` and its 7
tests, and the `videoFrameIntervalMs` field from the DM→Player `anim-params` message.
**`videoFrameIntervalMs` itself survives as a `const` = 1000/24 and is live** - `video.js`
throttles the frame pump on it every frame.
