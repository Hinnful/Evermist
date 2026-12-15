# Decisions - map effects

Split out of [DECISIONS.md](../DECISIONS.md). What was decided about **map effects** -
drawable areas of burning ground that persist like a room - and why it held.

An effect is a polygon carrying a `material` where a room carries a fog `mode`. The rules
that bind while editing them are in [CLAUDE.md](../../CLAUDE.md); how the two render
passes work is in [ARCHITECTURE.md](../ARCHITECTURE.md); what effects will never be is in
[PRODUCT.md](../PRODUCT.md).

Status tags and the paragraph budget: see the main ledger's header.

---

### Map effects reopened as grid-fire indication · `REOPENED` (2026-08-22)

After the removal above, effects were reframed from rendered fire to INDICATION and are being
rebuilt on that basis. Rendering is a fiery grid - the shape's border and the interior grid lines
lit, clipped to the true outline so a circle stays a circle - not a filled texture. Procedural, no
assets, ships, and stays legible when zones overlap or seen across a room on a TV.
Readymade fills were tried and rejected; do not retry:
- Photoreal fire CLIPS (Jinker's JAA) look right at native size, smear when stretched to a room,
  and carry no licence to ship.
- Seamless MAGMA surfaces fill any shape but were rejected on look and ran heavy.
- Baking a custom fire surface had no reference to measure and never converged.
Prototyped in a throwaway harness under `tools/`, since removed along with its wiring.

### Map effects settled as a flaming border, rendered in two passes · `SETTLED` (2026-08-25)

The grid-fire idea above gave way to a flaming BORDER chosen by eye: the outline burns INWARD from
the edge with tongues that dissolve to embers, over a faint interior fill, with sparks, smoke and
haze. Grid-fire's lit interior grid survives only as an ember RELIGHT of the map grid inside the zone.
Three shape calls that a future session would otherwise re-derive:
- **The fire is a fragment shader over each polygon's own signed-distance field** (`effects.js`), not
  a tiled texture and not stroked lines - so it works on any drawn shape and rounds with the corners.
- **Two PixiJS meshes per effect: an ADD pass and a NORMAL pass.** Fire/fill/sparks emit light (ADD);
  smoke/haze DARKEN the map, which addition cannot do. One blend mode cannot be both, and a single
  NORMAL mesh was tried and dimmed the approved border - rejected.
- **The ember grid relight lives in `grid.js`, not the effect shader.** The map grid is a Canvas-2D
  layer above the effect layer, so an ember grid drawn in the effect sits under it and never shows.
Also corrected here: effect sync rides the Auto/Manual gate like fog; the removed 2.2.1 build
force-pushed effects to the Player even in Manual.

### The Cone tool draws a D&D cone, apex-first, at a fixed 53.13° · `SETTLED` (2026-08-26)

Dragged from its point of origin: the press sets the apex, the drag sets direction and length.
Straighten walls rounds that direction to 15°.

**The spread is fixed and should not become a slider without a request.** A D&D cone is as wide at
its far end as it is long, which fixes the apex angle at 53.13° - Foundry's default, Roll20's
"lock width to height". Any other spread measures a different area than the players' own rulers,
which is the one thing an indication tool must not do. A 90° breath is the Polygon tool's job.

**The far edge bows out 8% of the length (`CONE_BULGE`); a bare triangle read as a paper cut-out.**
The two corners do not move when the bulge changes, so width-equals-length holds at any bulge, and
every measurement is taken between the FIRST and LAST vertex - everything between them is arc. The
bow costs reach: the arc's middle stands 8% past where the drag ended. Set it to 0 for the triangle.

A cone commits as ordinary vertices and needs no editing path of its own. `coneVertices` in
`fogGeometry.js` is pure and unit-tested, so the width rule is checked by arithmetic.

### The effect look was tuned through a temporary panel, then baked · `SETTLED` (2026-08-26)

The fire's height, liveliness, fill, sparks, smoke, haze and grid glow were settled by putting a
dev slider panel in the DM window, tuning on a real map, and reading the numbers off it. The panel
and everything built to serve it are gone: the sliders, the cross-window message that pushed live
values to the Player, and the per-frame uniform writes that fed them.

`FX_LOOK` in `effects.js` is now a fixed set of numbers with no UI over it. Change one only on a
fresh look call. Two findings from that tuning are worth keeping: haze gated to a band near the
outline reads as a second smoke ring rather than as air over the area, so it covers the whole
interior; and a look value edited on the DM reached nothing, because each window holds its own copy.

### The material picker is a glyph, not a painted swatch · `SETTLED` (2026-08-26)
**Reversed in part 2026-10-16 (see "The fog and the toolbar are rebuilt for a first-time DM"):** the three material buttons leave the row; one material button
wears the picked material's glyph and opens a palette of the materials that exist. The glyph-not-swatch rule holds.

The picker button was painted with a canvas showing the real material - a rounded box burning at
its own edge - on the reasoning that an icon OF fire is a drawing of the thing rather than the
thing. It drew a box, inside the button's own selected box, inside the row's pill. Three nested
boxes, rejected twice. The button is now a plain SVG glyph like every other button on that bar.

**Reversed 2026-11-19 (5.15.0): the fire glyph is F1, a plain teardrop flame with a light core and no ground line.** The glyph was a wide low flame on a ground line. A tall flame alone read as the same icon as the
Rooms/Effects switch beside it, and both go blue at once in Effects mode; an angular crest read as
a mountain range.

`acid` was removed at the same time. `fireRamp` is hardcoded orange and reads only the material's
`warm`, so a green swatch shipped a button that painted orange fire. A second material needs the
ramp to read the material's own colours first; until then the picker can only lie.

### Map effects: what was offered alongside them and dropped · `REJECTED` (2026-08-26)

Three things came up while the effects feature was being finished, and each was refused rather than
deferred. Recorded so none of them is proposed again as an obvious gap.

- **A Line shape.** Offered next to the Cone, which shipped. Not wanted.
- **A "clear all effects" control.** Refused on how the feature is actually used: one or two effects
  are on the map at a time, so hunting and deleting each is not a burden worth a button.
- **Effect render cost on a TV.** Raised as an unproven risk - two shader meshes per effect, a
  64-step distance loop per pixel. Judged fine in real use at the table. Do not refile it as a risk
  without a fresh report of stutter.

Also settled at the same time: the fire's spark colour and similar look details are not tracked as
work. Visual polish on a settled look has no end, so it happens only on a specific request.

---

### Lights are polygons in a list of their own, edited in Effects mode · `SETTLED` (2026-10-03)

Items 118 and 145 built lights as polygons stored in `lightShapes`, edited in Effects mode as a
material beside Fire. PRODUCT.md calls a light a map effect, and it is one for the DM, but not in
the data: an older release maps `effects` through `copyShapeRings`, which would draw a stored light
as fire, so `/rollback` needs them apart.

- **Fires and lights are one list in Effects mode, two arrays on disk.** They share one id counter.
  The lights sit under the fires in that list so a click lands on a small fire, not the large lit
  area beneath it.
- **A third placement mode was built and dropped.** It kept lights apart, but a torch pulled out at
  the table was a trip to another mode, and a separate Light tool was redundant beside the material.
- **No light has an off switch, a name or a description.** Delete takes one, the eye hides all.

---

### Two earlier light builds were rejected · `REJECTED` (2026-10-03)

The first read the plan's walls and cast rays from each light. It bent round corners, lit through
doorways and left dark corners in oddly shaped rooms, and the plan's lights looked wrong on real
maps. The second kept the file's lights and let the DM move, resize and switch them off: not enough,
because a good light map needs every polygon editable. A soft glow outside the edge and a thin line
were both tried as the look and were too heavy or too faint.

---

### A floor plan seeds lights by where each one sits · `SETTLED` (2026-10-03)

Seeding makes each light a polygon once, and nothing follows the plan afterwards.

- **Indoors, a light fills its room** up to the walls or its radius, and a room's lights blob by
  overlap: 30% of the smaller, or 90% of the room between them.
- **Outdoors, a light keeps its native circle, cut by every room's wall**, and never joins another,
  so a lone torch stays lonely and a torch outside a house never lights the inside. Merging every
  light turned fourteen yard lamps on a village map into a blob over 75% of the map; snapping a wall
  torch into its room left every exterior torch dark.
- **No light passes a portal.** The `closed` flag is ignored, because the fixtures mix both values.
- **One colour for every light**, and the Player is sent outlines, never the plan.

---

### The TV shows a light only over cleared fog, as a faint inner glow · `SETTLED` (2026-10-03)

- **Under half fog the light showed through and gave the room away**, so the Player masks the light
  texture by its fog data: ground not fully revealed draws none. The polygons stay on the DM.
- **The look is Falloff, at 60%:** light pooled along the inside of each edge, a wide dim glow under
  a tight bright one. The TV and the idle DM map show 60%; the DM map shows it whole while a light
  is in hand, and only the picked light's outline is drawn at full strength.
- **Dim light, darkvision, flicker and light colours from the file** were left out.

---

### A name clash once blanked every outline · `SETTLED` (2026-10-03)

The lights module called `flattenRing`, a name `fogGeometry.js` owns with another meaning, so every
outline was NaN and nothing drew on either screen, though a sprite existed and the rig passed. The
rig now reads the light texture's pixels, not only that a sprite is there.

---

### Acid joined Fire, and both took a toon look · `SETTLED` (2026-10-11)

Picked in a lab prototype (`.claude/private/design/item-46/acid-lab.html`) by mixing rows, then judged
in the app. A material is now a record carrying its whole look, not a colour ramp alone: acid adds a
flowing pool, bubbles that pop and coloured steam; fire adds flat-banded toon flames in clumps, char,
tiny drift sparks, a hot inner tongue and a soft glow past its edge. Toon is the effects' look from
here on. The flames' clumps lower the flame threshold rather than gate it: gated, a small zone sat
empty for seconds whenever the empty part of the clump pattern drifted over it. Their sway is a noise
field, because a sine of height or time moved every flame the same way at once.

---

### Both passes blend normally, and an unpicked effect carries no chrome · `SETTLED` (2026-10-11)

The light pass was additive. An animated map is a `<video>` under the canvas on the DM and a sprite
inside it on the Player, so ADD added to the map on the TV alone: the same effect came out see-through
and hue-shifted there. Painted over the map, it is one look on both screens. The DM's orange wash and
edge over every effect went for the same reason; a picked effect keeps its gold outline (reversed 2026-11-14: it outlines in its own colour).

---

### Effect looks tried in the lab and dropped · `REJECTED` (2026-10-11)

Realistic flame patches, cartoon flame icons, inward waves, rising ribbons, glowing lava cracks,
streaked sparks (they read as lanterns) and stepped or boiled frames (they read as low frame rate).
A colour picker per effect was refused too: an effect is typed by material, and three clouds
(Darkness, poison, fog) are one future look with three materials, not a picker (reversed 2026-11-14: each cloud is its own look).

---

### Area and Difficult terrain joined the materials, each a look of its own · `SETTLED` (2026-10-28)

Picked over five rounds of throwaway prototypes (`.claude/private/design/item-187/`). **Area** marks where a
spell like Slow or Silence holds: a gold bezel of two edge lines (light over dark, so it reads on snow and
on dark stone), ticks crawling along the edge, a small glyph every sixth tick, a slow shimmer round the
glyphs and a faint fill. Glyphs were chosen knowingly, though the ping refused a rune circle for tying a map
to fantasy. **Difficult terrain** is one material for every ground: rough relief whose lumps rise and sink,
dark pools crawling over it, a ragged edge with a faint ink line. A material record now carries `kind`
(`flame`, `ward`, `rough`) and a `label`, the name the DM sees and the AI tools accept. Non-flame kinds draw
one normal-blend pass from `effectShaderKinds.js`, no grid relight (reversed 2026-11-14: every effect relights its edge squares), lengths scaled by gridSize/36. Known
limit: on an effect with a hole, ticks and glyphs follow the outer ring only. A rollback draws them as fire until the next update.
Rejected, do not retry: a colour picker per effect; one terrain per ground type (vines, grass, bog,
thornbrush; a bog on a snowy mountain reads wrong); static hatching and per-square triangle markers; shadow
fingers from the edge (read as triangles); static or "too magical" Area looks (dashed wash, glow bands,
aurora, caustics, soap film), one-colour tints, corner diamonds. Dark pools are faint on dark stone: accepted.

### Floor-plan holes and curve-keeping shape ops · `SETTLED` (2026-11-04)
Floor-plan rooms get the free-standing buildings they enclose as holes (`vttHoles.js`, used by `planPolygons`), because the
face walk emits only outer rings and a hall covered its vault. Merge, Cut out and Split restore curves and doors on a wall
walked backwards, so an anticlockwise room keeps them; a Split line cuts the flattened outline (`cutRings`), so its
crossings land on a bent wall rather than its chord.

---

### Darkness, Ice, Web and Grease, each a look of its own · `SETTLED` (2026-11-14)
Picked over board rounds (`.claude/private/design/item-286/`), then one file per kind in `src/render/effectKinds/`
(superseded: Darkness, Ice and Grease are now template records in `effectMaterials.js`, see "Effects are built from one shared template of steps").
- **Darkness**: Difficult terrain's recipe as a heavy, slow, blurry void. Churning billows (each point orbits a small
  circle out of phase with its neighbours, so eddies twist and return and the cloud never turns as a whole, as with the fog's
  whirlpool), a wavering violet edge, purple light on folds and pockets, rare dark motes. Rejected: cartoon puff billows,
  a feathered haze, a flat veil, a faster swirl, wisps past the edge.
- **Ice**: a cracked see-through sheet, blue frost rim, crystal clusters and a honeycomb near the rim (from the Ice fog
  theme). Blue, because a white rim vanished on snowy maps. Rejected: frost alone, a cartoon slab, long spiky crystals,
  crystals all round the edge.
Every non-flame look fits thin and small shapes (1 ft Ring and Wall, 5 ft presets): the shape's depth at its deepest scales
each look's edge work, so the fill still shows.

---

### Web and Grease looks · `SETTLED` (2026-11-14)
Picked over the same board rounds.
- **Web**: ONE orb web per effect (spokes from a hub near the middle, one spiral, the edge as frame), the old variant with
  broken threads. Several webs side by side read as unnatural; a tangle net and a milky sheet were rejected. Over a hole the
  web spans it and the hole cuts the threads.
- **Grease**: bubbling black tar whose flow turns (a flow map whose directions shift per region), amber rim. A one-way flow
  read as static. Rejected: oil slick, cartoon puddle, rainbow film, creeping lobes.

---

### Edge-squares grid relight and one colour per material · `SETTLED` (2026-11-14)
Every effect and light relights the grid as "Edge squares": lines in the effect's colour, bright at its edge, gone within
one cell inward, the plain map grid in the middle; DM and TV, square and hex. It replaces Fire and Acid's every-line relight,
which buried a look under squares (a web became unreadable, darkness a checkerboard), and the rule that non-flame kinds draw
none. Rejected: every line bright, faint lines, corner crosses, a stepped outline of covered squares (Foundry's centre-in
rule), the grid drawn under the effect. A material has one colour, used for its edge, grid relight, picked outline, palette
icon and drawing preview. A picked effect or light outlines in its own colour, not gold; editing stays white. Difficult
terrain became sand #e0bf8a; Fire's grid colour became its edge colour.

---

### Fog cloud joins the effects · `SETTLED` (2026-11-15)
Key `fogcloud`, kind `fogbank` (gone: now a `template` record, see "Effects are built from one shared template"), in the Cloud group after Darkness, one colour #d8e6f6. Picked over six board rounds
(`.claude/private/design/item-294/`): a rolling grey-blue bank lit pale on top, a rolling edge with a pale line over a dark one,
faint patches where the map ghosts through, at full speed. Named "Fog cloud" because "Fog" (Russian "Туман") already names the
fog of war. Grey-blue rather than white so it holds on snowy maps, as Ice taught.
- Every fog-like cloud, Darkness included, has faint patches at most, never holes or seams. Darkness gained faint patches with a
  faint dark veil under each so the map never shows bare, and keeps its 5.14 speed.
- Rejected, do not retry: a wall of fog with streaming wisps (its pockets were kept), droplets with light shafts and a beaded
  edge, rare clear holes, thin tears along the lumps, a few wide round patches, and slowed speeds (half, a third, a quarter, 66%).
- Trap: a drift whose direction turns must be the integral of that direction (`drift(t)` in the shared prefix), never the
  direction times t. The effect clock is seconds since page load and reaches hours on the TV, so the product speeds up with it
  (twice the movement per half second at 3 h as at 60 s); the integral moves the same at any hour.

---

### Poison cloud joins the effects, and every cloud takes the Rolling edge · `SETTLED` (2026-11-15)
Key `poisoncloud`, kind `miasma` (gone with `poisonCloud.js`: now a `template` record), Cloud group after Fog cloud, one colour #8fe060 (greener than Acid's #d8f040),
placeable by the AI assistant. Picked over six board rounds (`.claude/private/design/item-294-poison/`): a pale washed-out green
gas of soft lit lumps, rings of gas swelling out from points and breaking into wisps, a paler haze drifting on its own path, a
thick heart with a slightly thinner rim that is never see-through, faint patches only, the Rolling edge. Icon: the cloud outline
with two bubble rings inside (below reads as rain, side by side as eyes, outside as a speech bubble).
- Rule for every cloud effect: the Rolling edge (Fog cloud's, slow waves driven by the cloud's own body noise). The lumpy edge
  deformed the drawn shape and confused the table; it may be revisited. Darkness switched from its wavering edge to it.
- Rejected, do not retry: curling see-through streams with specks, toon puffs alone, seething rings over opaque murk alone,
  puffs rising and sinking as lit domes, lumps with rings across them, opaque gooey dark murk, an evenly thin haze, separate puffs
  in thin gas, a thin rim showing the ground clearly, a lumpy edge and a wavering edge.
- Rejected: a grid relight following a cloud's moving edge (prototyped, dropped); the static Edge squares stay.

### Effect preset sizes have no ceiling of their own · `SETTLED` (2026-11-28)
Each shape once had a fixed largest size (square 30 ft, circle 60, cone 90, line 120, wall 60, ring 10-60 across) that the rules
never set, so a 40 ft square or a 100 ft wall could not be made except by hand, and then could not be resized. Every shape now
steps 5 ft from its smallest to the largest that fits the map: its widest span (a circle's diameter) against the map's longer
side at the grid's scale. The chevron's list keeps the old sizes as the usual set; arrows, wheel, [ ] and typing go past it, and
a typed number beyond the largest lands on it. The ring's smallest is 5 ft. A shape armed after another keeps the last size,
clamped to the map, and Claude's `create_effect` takes the same sizes. No new field: a placed `preset.s` past the old range reads
as By hand on 5.22.3 and keeps its outline. Rejected: new fixed caps, still arbitrary.

### A placed effect resizes from its current outline · `SETTLED` (2026-11-19)
Records carry an additive `preset` (kind, size, origin, angle, vertex count) so a picked effect's popup can resize it. Size
rescales from the shape's current outline, not the stored origin, so a moved or pasted effect resizes where it stands. Any
reshape drops `preset`, and an outline that no longer matches it reads "By hand" with Size greyed; the vertex-count check
catches an edit made by 5.14.8, which keeps the field. Booleans combine like with like (the first pick's material wins) and
refuse a light. **Reversed** (2026-11-19): "turning light into fire and back" is built: the popup's palette moves a shape between the two lists, keeping id and outline, in one undo step. Booleans still refuse a light.

### Difficult terrain turned loud, with a black rim · `SETTLED` (2026-11-28)
The first look vanished on a TV, which crushes contrast and colour: a faint ink edge and dark pools on dark stone. It is now
mud: a brown fill, relief with stronger shadows and sand highlights, deeper pools, a loose network of dark cracks with a sand
lip that heave with the relief under them, and a black rim. Picked from three variants judged on stone, wood and snow and through a simulated weak TV. Rejected: a
sand rim light over dark like the other kinds (black reads as a border on every map), relief and pools alone without a fill (still a dark
blot), the fill without cracks. Still cracks were tried and rejected: they read as a pattern laid over the mud, like the rejected static
hatching, and a denser network was too busy. Supersedes "Dark pools are faint on dark stone: accepted".

### The full set of effects is scoped by damage type · `SETTLED` (2026-11-28)
Every damage type was checked as a ground and as a cloud; a material joins where a spell or a common hazard leaves that area.
Order: grounds first (Thorns, Radiant ground, Tentacles, Force wall, Necrotic ground), then clouds (Blades, Swarm, Fire cloud,
Storm, Radiant cloud only if Radiant ground does not cover it), then unique effects (Void, Water, Smoke, Wind); within each,
by how often the spell comes up at a table. 24 materials in all, replacing PRODUCT.md's "about a dozen". Left out because no
spell leaves the area: a poison, slashing or lightning ground (a poison puddle is Acid's), an acid, cold, necrotic or force
cloud (Hunger of Hadar's acid and cold are the Void's). Blade Barrier is Force, as the 2024 rules have it, so it is the Force
wall's, not the Blades'.

### Radiant ground, Tentacles and Thorns joined · `SETTLED` (2026-11-28)
**Radiant ground** (#fff2c6): slanted light shafts falling across the patch, drifting dust and a glowing edge with a soft bloom past it. Rejected on product grounds: an oval glow (read as an egg), rays spreading from a centre point, a column of light with rings, orbiting guardians, caustic patterns (read as a maze).
**Tentacles** (#e6669e): a black glossy pool with a ragged edge, about a dozen writhing tentacles over a back layer of small ones, rings where they break the surface, bubbles and a pink rim. Rejected: two or three tentacles with no ground effect, a hypnotic swirl, a violet acid pool with crescent tentacles, tentacles tapering from a wide base (read as crescents).
**Thorns** (briar red #d0563f): dense low thorny bushes rooted inside the patch on dry brown ground, a winding thorny hedge laid along the outline, visible sway. The colour was chosen for being unlike every other effect's, since the edge squares look the same in any candidate under the hedge. Rejected: cartoon spikes and triangle thorns, a regular thorn fringe (centipedes), rigid canes whose bend swung and jumped, canes wiggled by a repeating wave with ring bands (worms), canes of straight pieces (low-poly), a warped-noise vine tangle (noodles), green moss underneath (read as poison), a static olive rim. For the edge, branches reaching past the outline, a heaved ridge of soil and a hedge-plus-overhang mix were offered; the hedge won.

### An effect's edge is never a plain cut line · `SETTLED` (2026-11-28)
The outline stays exact because it marks the rules area; a cloud edge that changed the drawn shape already confused the table. The material lives on the line instead: it moves along it, crosses it by up to a third of a cell, flickers. An effect's edge should almost never be a plain cut line. The seven effects that then ended in one grew living edges under BACKLOG 319: see "Acid, Grease and Ice grew living edges" and "Radiant, Tentacles, Web and Difficult terrain grew living edges".

### Thorns' walk calls `bez` and `thornsOn` from one place · `SETTLED` (2026-11-28, BACKLOG 320)
The walk's ends are straight pieces in the same loop, so the compiler inlines each call once; pixels unchanged, compile
about a third shorter with no cache.

### Thorns' bushes in one flat loop · `REJECTED` (2026-11-28, BACKLOG 320)
Walking cell, stem and fork in one 300-step loop cut the compile on Linux from about 1.8 s to 0.6 s, but on Windows the
D3D compiler unrolled it and one compile held the window for about 88 s (the release gate's Windows run). The bushes keep
their nested loops, as in 5.23.0.

### Effect cost is capped on the DM window, not by a zoom limit · `SETTLED` (2026-11-29, BACKLOG 321)
The DM window lagged zoomed close in over Thorns. Past a pixel budget per kind (Thorns: 250000 device px), a kind's meshes
draw through an AlphaFilter at a lower resolution, in eighths and never below 72 samples across a grid cell; the TV draws full
size. A lower zoom limit was the other way considered and rejected on product grounds: the range stays (DM window, TV and
minimap 0.02-20; Campaign 0.06-5) and only the lag goes. The reduced look at about 3x was judged on screenshots and kept.

### Thorns' cane nodes in a per-frame table · `SHIPPED` (2026-11-29, BACKLOG 322)
Measured before: on Linux (RTX 3070) Thorns drew at about 72 ns a screen pixel (other kinds 0-2 ns), a TV full of it at 15 fps.
Cane nodes depend on the cell, branch, time, grid and outline, never the pixel, so a pre-pass now fills them once a frame
(RGBA32F) and the draw reads them: about 14 ns a pixel, 49 fps at 1920x1080, frames within 2-3 of 255 of the old shader. Rejected,
no measurable gain: a per-branch distance cull of 1.6 L + 18 from the bush; an early stop of a stored walk once its rest is out of reach.

### Effect programs compile in parallel at warm-up · `SHIPPED` (2026-11-29, BACKLOG 322)
Idle warm-up issues each kind's programs through KHR_parallel_shader_compile and PixiJS's own compile then hits the GPU
program cache. First compile of Thorns, worst DM-window frame: Windows runner 3.6 s to 47 ms, Mac runner 0.58 s to 84 ms, Linux
0.75 s to 0.2 s. Thorns compiles no slower on Windows relative to other kinds (every kind is about 4.5x slower there than on Linux).
Testing lessons: NVIDIA's driver cache outlives the rig's throwaway profile, so a Linux compile measurement needs a source no
cache has seen (a nonce in the final colour); a stamped source must be stamped alike in the DM window and the TV prewarm window.

### Acid, Grease and Ice grew living edges · `SHIPPED` (2026-11-29, BACKLOG 319; Acid's tongues past the line superseded in 6.7.0 by "Two rules for every map effect")
**Acid:** tongues creep past the outline by at most 1/14 of a square, out and back, breathing, with foam on their front that light runs along and a dark etched floor behind; the flat neon border flames drop to 0.3. They are look fields on the acid record (`edgeReach` 0.07, `edgeFreq` 2.2, `edgeSpeed` 2, `edgeBreath` 0.6, `edgeBorder` 0.3) read by the shared flame shader behind a `reach > 0` gate, so Fire runs the old arithmetic and stayed pixel-identical (rig-proven against the previous shader). **Grease:** tar oozes past the outline in slow tongues up to 1/8 of a square and draws back; a glint runs along the amber rim. **Ice:** rime grows past the outline in patches up to 1/8 of a square, the blue rim glints crystal by crystal, a faint frost haze lies just past it, and hairline cracks creep out and close.
Rejected on the boards: Acid at 1/3 square (far too big), as a foam crust, as spattering drops, and with no extra or stronger motion (the middle motion won); Grease as a swelling wet rim and as beads; Ice as rime, glinting rim or cracks alone (all three together). The other four followed in 5.24.6 (next entry).

### Edge terms are fields over the map, never the arc length · `SETTLED` (2026-11-29, BACKLOG 319)
The arc length along an outline restarts at the ring's first point (the rim showed a step there) and stands still past each corner (rime and cracks fanned out in wedges), so every term past the outline is a field over the map. Ice's inner frost fingers need the outline position, so they sample noise round a circle as long as the outline, which closes on itself.

### The base effects are every damage type, on the ground and in the air · `SETTLED` (2026-11-29, BACKLOG 323; reverses "The full set of effects is scoped by damage type"; the air half superseded by "Every damage type is a zone, a cloud only where there is a substance")
The base set is a framework, not a list of book spells: each damage type on the ground and in the air, which a DM fills with any effect (thundering ground, psychic quicksand). Void, Water, Wind, Blades and Swarm as spell effects are dropped; new special effects join the lower block of their group later. Damage order: fire, cold, lightning, thunder, acid, poison, necrotic, radiant, force, psychic, then bludgeoning, piercing, slashing. Groups: On the ground (13 types, then Tentacles, Thorns, Web, Grease, Difficult terrain), In the air (13, then Fog, Darkness, Smoke), Marks (Area, Light). Names follow the 2024 Russian rules references (Электричество, Звук, Излучение, Некротический, Силовой, Психический), none claiming to be the official translation. A later direction, not filed: effects outside D&D's damage types for other game systems.
The earlier "every cloud is a look of its own, never a recolour" gave way to a shared cloud base: see "Damage-type effects, board 1".

### The picker has three tabs, two columns and line icons · `SHIPPED` (5.25.0, BACKLOG 323; reverses the tabs rejection in "The effect palette is grouped by where an effect sits"; the tab set superseded in 6.5.2 by "Every damage type is a zone, a cloud only where there is a substance")
Tabs are back because the reason for rejecting them is answered: search runs across every tab and shows results under their group. Two columns fill top to bottom per block; no check column, the pick is the blue tint with a blue name; every icon in the picker's rows is a line in its effect's colour; an effect not built yet sits at 40% (`.off`) with a "Coming soon" tooltip and does nothing. Search shows no tab picked; the window opens on the picked material's tab and keeps the largest tab's size so the tabs never move; the pick is the Menu's `tint` variant; Light stays greyed for an effect of several pieces. The bar's Effects button, the row's material field and a placed effect's popup show the glyph grey (blue on the button while the mode is on) and the armed shape uses the ordinary blue tint (2026-12-03, reverses the colour there). **Rejected:** five groups; three groups with a divider line (read as a heading); small grey sub-headers (too far left); one column (about 1000 px tall); three columns; a damage table of ground and air icon cells (too heavy); an icon grid without names; a preview frame above the list; white or grey one-colour icons; today's filled colour icons.

### Shipped effects were renamed by label only, and unbuilt types borrow a colour · `SHIPPED` (5.25.0, BACKLOG 323)
Ice became Cold (Холод), Radiant ground Radiant (Излучение), Poison cloud Poison (Яд), Fog cloud Fog (Туман); Difficult terrain reads Трудная местность. Only labels moved: stored material keys are unchanged, so every saved map loads as before, and each renamed record keeps `aka` old names (English and Russian) that the Claude effect tools still accept. The damage type "Thunder" looks up "Thunder damage" in `ru.js`, because "Thunder" already means «Гром» for the weather. The eight unbuilt damage types carry a provisional colour in `effectPickerPlan.js`; each gets its final colour on its own effect board. The old `fxg-*` gradients are gone.

### Effects are built from one shared template of steps · `SHIPPED` (2026-11-30, BACKLOG 324; supersedes the per-kind-program shape)
Effects are built from one template of steps (`effectTemplate.js`), each written once and set by uniforms from a material's record; a material made of existing steps adds no program. Programs per base: `template-surface`, `template-cloud`, `template-flame` (Fire and Acid were one pass), later also `template-pool` and `template-rift`. Thorns and Tentacles draw a special layer of their own over the template's ground and rim; Web and Area stay programs of their own. Link plus first draw, uncached: Windows runner, all effects 9884 ms before and 6850 ms after (surface 1969, cloud 758, flame 892, Thorns 2631); Mac 2547 to 2458; RTX 2311 to 1933.
**Accepted:** draw cost of several template effects is 16-64% higher on an RTX (Tentacles +64%, two passes), about 0.2-0.8 ms a frame for an effect over a whole 1080p screen. Template effects need WebGL2. A unit test (`test/effectTemplate.test.js`) holds the code each program compiles: a template base at most 32000 characters (surface 27383 when it shipped), a program of its own at most Thorns' 13500. A blocker that timed the builds on the Windows runner was dropped before release: one runner built the same surface program in 2.0 s and another in 3.7 s, so a time limit there failed releases while the app worked.
**Rejected:** gluing the existing kinds into one program as they were (Windows 18295 ms against 5112 separate: one large program builds superlinearly there); one template program for every base (about 11 s on Windows); for now, splitting bases further to win back draw cost. Compiling a kind only on first use was proposed and withdrawn: it reverses the settled warm-up.

### Radiant, Tentacles, Web and Difficult terrain grew living edges · `SHIPPED` (5.24.6, BACKLOG 319)
**Radiant ground:** dust motes rise at the edge and drift out over the line, fading within a third of a square; pulses of light run round the rim, the glow outside breathes and flickers in patches, the rim is dimmer. The pulses run round the effect's hub, not along the arc length, and fade within two squares of it, since a thin wall passes through its hub and every pulse met there in a star. **Tentacles:** small tips rise just inside the line and lap over it in Tentacles' own layer, the ooze creeps past in slow tongues, a glint runs along the pink rim. **Web:** the frame sags and sways between the spokes it hangs from, the sag shrinking with the span and the shape's depth (a thin wall and ring zigzagged otherwise); loose strands hang past the line; anchor threads run to knots at most a quarter square out; the whole web sways 2.5 times as much. **Difficult terrain:** the ragged rim heaves with the mud, clods push up just past the line and sink back.
The motes, rim pulses, glow breathing and flicker, and clods are general template steps a later effect can reuse, each gated to pixels near the line. Web's and Tentacles' cell loops run to uniforms and the outline's normal comes from one walk of it: with constant loops and a four-walk normal, Web held about ninety copies of the outline's loop, and the release gate's Windows and Mac runs went red on a window that stopped answering for tens of seconds, which a build of that size on those runners explains. Capped without a GPU, Web's build plus first draw fell from about 310 to 180 ms. The surface base compiles to about 30300 of its 32000 characters. Capped measurement: each of the four stays under Thorns; Radiant and Tentacles draw about three times their earlier cost.
**Rejected on the boards:** Radiant rays alone, motes alone, pulses alone; Tentacles ripples swelling the rim, tips alone, tongues alone; Web anchor threads out to the next squares (too big, read as part of the area), a film of silk past the line, sway-only and gust variants; Difficult terrain clods rolling out, mud tongues.

### Effects compile under the splash · `SETTLED` (2026-12-03, BACKLOG 324 follow-up)
Every effect program is issued at once on the driver's threads during the splash, bounded by 8 s; the idle warm-up remains only for an
app started unseen. An effect placed before the idle warm-up reached it froze the window. The shared template made new effects free
(a record, not a shader) and cut total build time, but never moved when programs compile. Capped software-GL sandbox: splash about
+0.8 s, all 7 programs ready at its end, nothing compiles at placement.

### The effect tool does not stay armed after a placement · `REJECTED` (2026-12-03, BACKLOG 327 second half)
At the table one effect usually ends a turn; several effects in one room are prep. Keeping the tool armed was dropped. BACKLOG 327 narrowed to each effect remembering its shape, which shipped (next entry).

### Each effect remembers the shape and size it was last placed with · `SHIPPED` (BACKLOG 327)
Picking an effect in the palette arms the shape and size it was last placed with, and the shape well arms the same; a recolour of a selected effect arms nothing. Each material record carries a default (Fire circle 20, Cold cone 60, Acid line 30, Light circle 40, and so on), so a first pick is never blank; Light's lives in `effectArmPlan.js` because it is no material record. The memory is per material, kept on this computer across restarts under `evermist.effectArms`, and written only at a placement, never when a shape is merely armed. It is not synced through Drive and not per campaign, and the previous release never reads the key, so `/rollback` is safe. A hand-drawn effect remembers its shape with no size. A missing, broken or unknown entry falls back to the default, and the size is clamped to the open map's largest.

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

### The armed shape wears the material's colour, and a right-click lists the shapes · `SETTLED` (2026-11-19)
The armed shape in the Effects row wears the current material's colour again, as in 5.14.8 (a lit fog cloud wears its own); the
row's Select stays the blue tint. A right-click on the row's shape button or the bar's Effects button opens the seven-shape list.

### The popup changes the picked effect, the row the next one, and the bar draws every kind · `SETTLED` (2026-11-19)
`setPickedMaterial` (popup) changes only the picked effect; `setMaterial` (row) only the next effect, material and size alike.
The popup's palette holds every material plus Light and moves a shape between the light list and the effects list, keeping its
id and outline, one undo step. The bar's band draws every material's own effect (a non-flame kind its one-pass shader)
(**reverses** "Only a flame burns on the bar"). Both popups stay clear of the dock pane.

### Effect programs compile under the splash, the rest when idle · `SETTLED` (2026-11-28, BACKLOG 320)
Placing the first effect of a kind compiled its WebGL program on the spot and froze the window (80-750 ms per kind, about 6 s for Thorns, on an RTX 3070 under Linux). Compiling every program under the splash fixed that but held the first launch after an update about 8 s, then froze 4-6 s after the reveal. Now the splash waits for the last map to open and only what the open map needs compiles under it; every other program compiles after the reveal, one at a time, while the DM is idle (effect kinds longest source first). How it works is in "Motion and start-up" in `docs/ARCHITECTURE.md`. Each program has a fixed name per kind and pass (`fx-<kind><pass>`), because PixiJS numbers unnamed programs in creation order and that name is part of what the GPU cache keys on. Measured cold (Chromium's caches removed, driver cache off): about 4.5 s, about 2 s warm (was 4.4 s), nothing freezing after the reveal. Cost: on the first launch after an update, short stalls (0.4-1.2 s) while the DM is idle in the first seconds, and the splash's sweep can pause 0.2-0.7 s; a normal launch has neither.

### Damage-type effects, board 1: Necrotic and Force ground, Necrotic and Fire cloud · `SHIPPED` (6.2.0, BACKLOG 294; Fire cloud's near-black smoke is smoke lit from inside since 6.7.0, see "Two rules for every map effect")
Picked from the live board in `.claude/private/design/item-294-dmg1/`. **Necrotic ground**: ash-grey ground, teal light in its cracks, pale sparks rising off the edge. **Force ground**: red outline, a pale honeycomb only near the edge with runes lighting one at a time in its cells, the middle clear. **Necrotic cloud**: a dark-heart teal-black cloud with skulls surfacing in waves of three (three slots, a wave every 9 s, each skull 4 s and 1.2 s apart, each in its own sector round the middle with its own size, tilt, width, jaw and eyes). **Fire cloud**: near-black smoke with rings of fire and small embers. Rejected: for Force, a rune chain along the outline together with light waves along the honeycomb (too noisy); for Necrotic cloud, star-like lights (too magical), lightning, black rifts (read as a ground sign), redrawn "death's head" skulls (the varied ones won) and fast-blinking skulls; light smoke for Fire cloud.

### Damage-type effects take the fight table's colours, and air effects share one cloud base · `SETTLED` (2026-12-07, BACKLOG 294; narrows "The full set of effects is scoped by damage type" and the cloud rule in BACKLOG 294's old text)
An effect of a damage type wears the fight table's damage colour (`src/combat/attackPills.js`): Force #e8595f, Necrotic #45c4b0; both fires keep #ff8a3d. (Acid later moved to #ffe01a with the fight table's pill, see board 3.) Unbuilt types keep the picker's provisional colour. Air effects share the slow smoke cloud as their base; a type gives its colours and its own detail, so a cloud is no longer a look of its own. The air versions are named "Fire cloud" (Огненное облако) and "Necrotic cloud" (Некротическое облако), and the picker's In the air tab shows that full name on a built row; On the ground rows keep the damage-type name, and Poison stays Яд.

### Ground Fire restyled over a scorched body · `SHIPPED` (6.2.0, BACKLOG 294)
The shipped cel-shaded flames stay with softer colour steps. Under them: a semi-transparent scorched body with soot, deep-red background flames in the same style one step cooler, the still rim on a dark band every ground effect wears, and short spark streaks rising off the edge. The outline never moves; only the front flames cross the rim, by 1/12 of a square. Fire stands over a visible floor, where lava lies flat and replaces it (a private study). Rejected: a dark charred floor with glowing cracks (read as lava), fire drawn from above as hotspots (read as fireworks), a wide soft glow band with a flame carpet (glow is not the ground effects' style), an edge that flows like a liquid, round glowing sparks (read as fireflies).

### The template gained edge cracks, cell runes, skulls and spark streaks; the flame step left the other bases · `SHIPPED` (6.2.0, BACKLOG 294)
New steps: cracks limited to a band near the outline, runes in cells (surface), skulls (cloud), spark streaks bending upward (motes). The flame step gained the body, rim and sparks and is now spliced only into the flame base, which shrank the other programs (surface 30343 to 23991 characters, cloud 23034 to 17160; flame 19758 to 22603). No new program.

### Damage-type effects, board 2: Lightning ground, Lightning cloud, Cold cloud · `SHIPPED` (6.3.0, BACKLOG 294; the soft strike kept by Lightning only and the Lightning looks redrawn in 6.7.0, see "Two rules for every map effect")
**Lightning ground** (`lightning`, #5b9bff, "Lightning" / Электричество): a light electric puddle the floor shows through; the charge strikes round one cell of a jittered grid at a time, rising and fading softly; the rim flickers in patches and tiny arcs hop it. **Lightning cloud** (`lightningcloud`, #5b9bff): a violent storm of finer, faster billows with harder light, small see-through patches (half the usual size), long branching bolts kept inside the cloud and reaching the whole shape, the edge flashing with each strike. **Cold cloud** (`coldcloud`, #7fd0f0): a dark, fast frost storm with slanted hail in gusty waves; the gusts are denser waves of hail, not the wind lines Weather rejected. Every strike rises and fades softly, because a hard blink turns to strobing on a TV. The In the air rows show the full material name; the On the ground row keeps the damage-type name. All three arm a 20-foot circle on first pick. Rejected on look: for Lightning ground, dark charred ground with cracks, a dark glossy puddle, arcs on the edge only with a clear middle, long bolts through the puddle, two vein networks, current pulses round the rim, a ragged spill edge with a dark wet ring; for Lightning cloud, a near-black cloud (read as Darkness), a churning swirl (read as stirred liquid and as Darkness), thick bolts with few branches, bolts leaving the cloud, a heavy rolling storm-wall edge, arcs along the inside of the edge, dimming the whole cloud when only the patches were too large; for Cold cloud, sleet streaks, a pale ice fog with glints or slow snowflakes (read as plain snow), drifting ice shards and ice spikes out of the edge (cartoony crisp outlines), a whirl round the middle, soft frost cracks (read as ground).

### Bolt ends come from a 32-sample table of the outer ring · `SETTLED` (6.3.0, BACKLOG 294)
Bolt ends are read from a table of 32 samples of the outer ring (point and inward normal by arc length, `fxtRimSamples`, uniform `uRimS`), set when the shape changes, and step inward by a fraction of the inner radius. Rejected: a per-pixel walk of the outline (cost on weak machines) and pulling ends toward the hub (a long one-square wall got every bolt at its middle). The template passed the 600-line rule, so the lightning step moved to `effectBolts.js` and the cloud steps to `effectCloud.js`, spliced like `effectFlame.js`; bolts stay out of the flame base. Program sizes: surface 23991 to 25293, cloud 17160 to 21719, flame 22603 to 20192 (budget 32000). No new program.

### Damage-type effects, board 3: Thunder and Acid, ground and cloud · `SHIPPED` (6.4.0, BACKLOG 294)
**Thunder ground** (`thunder`, #a77bf0, "Thunder" / Звук): a mid violet floor with earthquake fissures, one long winding crack per big cell running both ways from a point, with branches off its bends and tapering sharp tips. Each fissure fires on its own clock, on a share of its cycles and at a random moment, mostly one ring, now and then a train of two or three; the whole edge, fill and rim, bends and shakes where a wave meets it, the bend held behind the crest. **Thunder cloud** (`thundercloud`, #a77bf0, "Thunder cloud" / Звуковое облако): a light violet haze with faint drifting dust that quivers as booms cross it, no ring drawn, the whole edge bending and shaking. **Acid ground** (`acid`, now #ffe01a, moved from the flame base to the surface base): a light yellow floor with pits that open, eat and heal shut each time in a new place, and small gas bubbles; it keeps its 30-foot line arm. **Acid cloud** (`acidcloud`, #ffe01a, "Acid cloud" / Кислотное облако): a pale yellow vapour with gas bubbles swelling and bursting and steam rising above it. New effects arm a 20-foot circle. Rejected on look: for Thunder ground, one point-boom ring, trains of three crests on every boom, a slow easing ring, honeycomb or voronoi cracks (repeat the other grounds), cracks lit cell by cell, craters at the boom, sand figures, jumping plates, speaker grooves, dust rings, hopping pebbles, echo from the rim, comic impact lines, sound arcs (the same kind as the wave, they add nothing), light pops and dark heartbeat spots (too bright, then too dark, always in the same places), contour rifts (a web), short separate slits (read as sores), the air's wave and floating edge on the ground, a dark ground (read as a thunderstorm), violet ground arcs (read as electricity); for Thunder cloud, storm billows, dust from the blast, jumping debris, rings running past the edge; for Acid ground, the old flame pool restyled yellow, a flat vapour on the floor, glowing cracks, runnels, a foam band, dissolved cracks, dark round pits (trypophobic), pits breathing in place, a creeping ragged edge (trypophobic), pits returning to the same spots; for Acid cloud, heavy vapour with holes, rising droplets, hissing sparks, drizzle, lipped bubbles.

### Ground and air of one type differ by base, not only by colour · `SETTLED` (6.4.0, BACKLOG 294)
Shared between the two: the colour, the booms' rhythm and speed, the rim's kick. Ground is a flat layer on the floor with a ground sign and a still, crisp rim bent only by a boom; air is billows with a rolling rim. Each round that moved one cloud trait onto the ground ended with the two looking identical. The extra element beside a wave must be of another kind than the wave (as wave and lightning were); more rings add nothing. Boards show a ground and cloud pair as tiles from now on.

### Acid owns bubbles, and the fight table's acid pill took Acid's colour · `SETTLED` (6.4.0, BACKLOG 294; bubbles superseded in 6.7.0 by "Two rules for every map effect"; narrows "Damage-type effects take the fight table's colours")
Acid is harsh yellow #ffe01a and owns the bubbles; Poison, which bubbles today, is redone on board 4 in bright green. Amended 6.5.0: Poison ground carries flat, slow bubbles that read as liquid, distinct from Acid's gas bubbles (see "Psychic and Poison ground"). The fight table's acid pill moved to #ffe01a, so an effect still wears the fight table's colour.

### A rim bends on a smooth distance, and the shake is uniform in time · `SETTLED` (6.4.0, BACKLOG 294; the shake superseded in 6.7.0 by "Two rules for every map effect")
The waves and the kick read the fissure's smooth line (`dmain`), never the ragged-edge distance, whose per-pixel noise jagged the bend. The shake is `sin(t*45)`, uniform in time: a spatial stripe pattern cut circles into teeth. The kick is a pre-pass before the body mask, so fill and rim bend together. The fissure search covers enough cells that no wave is cut into a straight seam, its reach capped. Rejected: one firing rift per beat (read as sores with one shy ring); each fissure keeps its own random clock.

### The ground steps live in `effectGround.js`, gas bubbles joined the surface base · `SHIPPED` (6.4.0, BACKLOG 294)
New `src/render/effectGround.js` (fissures, pits) is spliced into the surface base; booms and steam joined `effectCloud.js`; gas bubbles now sit on the surface base too, and the flame step is Fire's alone. Program sizes: surface 25293 to 30881, cloud 21719 to 23560, flame 20192 unchanged (budget 32000). No new program, no split. Capped software-GL cost at 1080p, 1400 px circle, seconds per frame (relative only): Thorns 63.5, Thunder 17.4, Thunder cloud 4.4, Acid 9.0, Acid cloud 8.0, Lightning 12.8, Fire 10.4.

### Every damage type is a zone, a cloud only where there is a substance · `SHIPPED` (6.5.2, BACKLOG 352; supersedes the air half of "The base effects are every damage type, on the ground and in the air")
Every damage type appears once, as a zone on the ground. A cloud exists only where the damage has a substance: Fire, Cold, Lightning, Acid, Poison, Necrotic, plus Fog, Darkness and Smoke. No cloud for psychic, radiant, force, thunder, bludgeoning, piercing or slashing.
The picker's tabs are Damage, Clouds, Terrain, Marks. Damage lists all 13 types once, in the DM's order. Clouds lists the six substance clouds, then Fog, Darkness and Smoke (the "coming" row went when Smoke shipped, 6.11.0). Terrain: Tentacles, Thorns, Web, Grease, Difficult terrain. Marks: Area, Light. A material's `tab` field keeps its stored values (ground, air, marks) and now means where the effect sits; the picker derives its tab from it plus `damage` (`_fxpTabOfRec`, `effectPickerPlan.js`), so no saved data changed. The Thunder cloud leaves the picker (`FXP_GONE`) but stays in `EFFECT_MATERIALS`: a map holding one keeps drawing it, and its popup opens the picker on Clouds with nothing picked. Claude's create_effect and edit_effect no longer offer it; naming an existing one still resolves. Search spans every tab and the window keeps one size. Picked from a tabs board.

### Psychic and Poison ground, drawn by their own base `template-pool` · `SHIPPED` (6.5.0, BACKLOG 294, 352; Poison's look redone in 6.7.0, see "Two rules for every map effect")
**Psychic** (pink #f07ac8): soft chaos, a blurred ink blot, slow whirlpools, blurred faces, eyes and mouths drifting in and out, a low pink haze, sized to the shape so thin walls still change visibly. **Poison ground** (green #8fe060, "Poison ground"): a dark green viscous liquid with grease-like streaks, gloss and slow flat bubbles at half speed. Poison cloud kept as shipped. Rejected on product grounds: for Psychic, eyes alone (too lonely), mirror symmetry (reads as a pattern), sharp parts, triangles and straight lines, crisp detail; for Poison, purple (poison is green only), poisoned veins or vessels (they belong to the Blood look), realistic round bubbles.
The surface base reached the 32000-character per-base compile budget (`TEMPLATE_MAX`, `test/effectTemplate.test.js`), so both took a base of their own, `template-pool` (`effectPool.js`, spliced in `effectTemplate.js`), listed in `FXT_LATE` so it compiles under the splash only when the open map uses it. Cell layers and runes now sit only in the surface base (`effectGround.js`), cloud churn in the cloud body (`effectCloud.js`), and `inPt` in the rim part of `effectBolts.js`. On the DM's GPU a step called behind a condition (a ternary, or `if (uniform > 0.)` around a call) drew nothing: steps are called unconditionally, with identity or zero weight when off.

### Two rules for every map effect · `SETTLED` (6.7.0, BACKLOG 351; supersedes Acid's tongues, Acid's bubbles, Thunder's shake, the soft strike on Thunder and Fire cloud's near-black smoke)
1. What the eye reads must not enlarge an effect: a crisp contrasting rim marks its size, and any seepage past it stays soft. 2. An effect's identity (its figures: bubbles, pits, cracks, eyes, hail, skulls, fire rings) shows on any shape and size, a 1 ft wall and a thin ring included. Figures move onto the band of a thin shape (`onBand`, `effectFit.js`); the shape is never widened, because a 1 ft wall must stay 1 ft for the rules at the table. One look holds on any polygon: a separate wall version of effects is refused.
Exceptions to rule 1: Thunder (a large distortion that must never tear the shape), Tentacles (meant to reach out), Thorns (kept as is). Light past the line only where the effect shines (Fire cloud, Lightning); every other effect gets a shadow or stain past the line, drawn from the living edge under the effect and tuned per effect so the size still reads true (the `past:` step in each record). Light is its own entity outside these rules, Web stays as it is, and Cold cloud's frost past the line stays almost off.
**Looks changed with it.** Acid's ooze stays inside the line. Acid ground has no gas bubbles or rings: see-through yellow with ragged rimless pits. Poison ground is an etched green floor with small, quick, dim flat bubbles, one effect on the pool base. Thunder no longer shakes: a held breath where the cracks glow and tremble and draw the rim in, then an instant blow that pushes the rim out and rebounds (the inward rebound capped at half the shape's depth), the blow scaling with the shape; it has its own base `template-rift`, in `FXT_LATE`. Thunder's blow is instant after a visible charge, Lightning keeps the soft strike. Fire cloud's smoke is lit from inside. Lightning is a cyan live wire with arcs along the rim; Lightning cloud a dark indigo storm lit from within with a crisp pale-indigo rim.
**Cost.** The ceiling was +20% frame cost over the previous release on the capped measurement. Five effects ended 21-34% over (Acid circle +34%, Lightning circle +31%, Psychic wall +29%, Tentacles circle +24%, Poison ground wall +21%) and were accepted; further cost work is BACKLOG 353.

### Damage-type effects, board 5: Bludgeoning, Piercing and Slashing ground · `SHIPPED` (6.9.0, BACKLOG 294; narrows "Damage-type effects take the fight table's colours" and board 3's Thunder colour)
**Bludgeoning** (`bludgeoning`, grey bone #e3dfd7): a dust storm with tumbling stones round the middle and a seam-free dust edge spilling a little past the line; on a wall or ring stones hop along the band, each at its own speed. **Piercing** (`piercing`, mint steel #a8dccf): holes in the ground, spears striking at random and all leaning one way; a row of spears on the edge throws blood past the line as drops of different sizes that land one by one and dry each on its own clock, now and then a pool. **Slashing** (`slashing`, blue steel #8faac8): thin straight cuts pointed at both ends over the whole area, flurries of three or five fast strikes on one spot, and every few seconds a giant cut across the shape that cuts the edge through with a black slit, both rim ends bending outward. A cut may run out past the line by at most a third of a square and never appears outside it; cuts heal without a snap; on a wall or ring half the strikes run along the band without splitting it and half burst out of it at a slant. Rejected on product grounds: wounds, curved cuts (read as hair), parallel claw strikes, a thick cut (reads as a hole), a white or see-through slit (reads as the effect breaking), an inward edge cut, a fast heal, cuts crowding the edge while the middle stays empty; yellowish bone (#dfcfa8, #cdb88f, #ebe1c6), grey piercing (#c6cbd1, #9ba5b0), lilac and rose piercing.
On a small shape (a 5 ft square or circle, e.g. Cloud of Daggers) a figure must read, the second of "Two rules for every map effect": Slashing's swipe cell shrinks with the inner radius (0.3-1x, bands keep the full cell) and cuts grow up to 1.35x bolder; Bludgeoning's stone rings close up (0.55-1x) with stones shrinking less; Piercing fires each hole on its own clock with 95% of cycles firing. The three took bases of their own, `template-stones`, `template-spears` and `template-blades` (`effectWeapon.js`, `effectBlades.js`), all in `FXT_LATE`; compiled sizes 24411 / 26832 / 29283 of the 32000 budget, shipped bases unchanged. The edge cut warps the effect before the outline is measured. Capped software-GL cost at 1080p, 1400 px circle, median ms per frame (relative only): Thorns 75337, Bludgeoning 11193, Piercing 32596, Slashing 67578. Piercing and Slashing first measured over Thorns and now skip pixels nothing can reach by distance and depth. A shading call left undefined at a cut's tip painted dark square blocks in software GL on the board; the app's version is defined.
**Colours.** The fight table's three weapon damage pills (all grey #c3c7cc before) took the effects' colours. A pill's number holds 4.5:1 against its pill (16% tint, 10% for weapon types, over `--g-bg`): Force #e8595f moved to #ec787d (was 3.9:1) and Thunder #a77bf0 to #b089f2 (was 4.2:1), in the pills, their effect records (edge, grid, Thunder cloud) and the picker's Thunder entry; the older entries naming the old values describe what shipped then. A pill's glyph is 12px (13px sat 0.6px off its number) and the Multiattack frame's "2x" is 14px; `tools/specimen.html` holds both.

### A picked effect, light or room is deleted from a right-click menu, with no trash button · `SETTLED` (2026-12-11)
The map's right-click opens one menu (`shapeContextMenu.js`, the app's menu skin): Copy Ctrl+C, Cut Ctrl+X, Duplicate
Ctrl+D, a separator, Delete Del, last and red only under the pointer. A right-click picks what a left click picks in the
current mode (the smallest room under the pointer in fog mode, the topmost effect or light in Effects mode) and never
switches mode. Delete removes the whole shape, every piece of a room, never a picked corner of an open edit, and goes
through Ctrl+Z with no undo toast, like Del. Nothing under the pointer opens no menu; Esc, a press elsewhere, the wheel or
a scene switch closes it. Rejected: a trash icon at the popup's end, a worded Delete button, and a "More" button opening
the menu (rooms carry no trash on the map, so effects carry none); an effect over a room winning in fog mode and switching
the bar to Effects (a room under a cloud could never be right-clicked in fog mode).


## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### Map effects were built, shipped and then removed · `REVERTED` (2026-08-21)

Drawable areas of burning ground - a polygon carrying a material, persisted like a room - shipped
as 2.2.1 and were removed whole: the commit was dropped and the app returned to 2.2.0. The
mechanics worked. Removed on product grounds, and the cause was the process, not the code:
developing the look by eye took many rounds, each fixing a real defect and exposing another, and
it never converged. Recoverable from the dropped commit in git.

Three findings are worth not re-deriving:
- **An effect texture with no alpha channel paints a black rectangle** wherever any compositing
  step draws it normally instead of adding it - a filter that fails to apply is enough. Additive
  artwork needs real transparency, not black where it means "nothing".
- **A looping flipbook cannot hold one-way motion.** Every displacement inside it must return by
  the last frame, so it reads as travelling out and back. One-way motion belongs where time is
  unbounded: the draw path, not the sheet.
- **Layers sharing one frame clock give the whole composite a single visible cycle**, however
  well each layer behaves on its own. Independent rates hide the loop; nothing in the art can.

### The effect palette is grouped by where an effect sits · `SETTLED` (2026-11-14)
Ground (Fire, Acid, Difficult terrain, Ice, Web, Grease), Cloud (Darkness), Marks (Area, Light), after Baldur's Gate 3's
surfaces and clouds. Rejected: one flat list (Table Slayer); groups by what an effect does (Hurts, Slows, Blocks sight,
Marks), because Cloudkill, Spike Growth and Hunger of Hadar belong to several; a form-by-harm grid (too much to read before
a pick); tabs (a cloud takes two clicks and search must cross them). Damage-type grounds and clouds join one at a time
when a spell needs them, not every type up front. (Reversed 2026-11-28: the whole set is scoped up front, see "The full set of effects is scoped by
damage type"; each still joins one at a time.) Clouds are not one look in several colours: smoke and fog differ in
particles and light, and Hunger of Hadar is its own cloud. Poison cloud and Fog wait for later rounds.
Superseded 2026-11-29: the groups and tabs today are in "The base effects are every damage type, on the ground and in
the air" and "The picker has three tabs, two columns and line icons".

### Smoke cloud, the last effect of BACKLOG 294 · `SHIPPED` (6.11.0, BACKLOG 294)
Smoke (`smoke`, Smoke / Дым, Clouds tab after Darkness, default a 20 ft circle, rim and grid #b9b4ad warm grey) is a black chad of lit billows stretched along a wind and slowed to 55%, in three layers sliding along the wind at their own speeds (near-black slow layer, dark haze veil, lighter wisps on top), dim ash flakes drifting with it, a clumpy grey halo on both sides of the line (smoke's version of acid's glow) and short soft wisps past the line, under the crisp rim; the rim marks the size, the halo stays soft. It draws through its own late base `template-smoke` (`effectSmoke.js`, data only, the cloud body skipped), so no other cloud pays for its code and a map without smoke compiles nothing new at start-up; the other bases' sources are unchanged. On the capped sandbox it runs level with Poison and Acid, the dearest clouds (about 575-584 ms against 586-588 ms a frame, Fog unchanged); two per-pixel cuts got it there: the cast shade comes from the slope already read (no fourth thickness sample), and the two neighbour samples read fine detail at 2 octaves. Claude's create_effect and edit_effect accept Smoke (name lookup takes Дым). With it BACKLOG 294 is done.
Rejected on product grounds: billows boiling in place, smoke bombs puffing from points with an ember, white smoke, layers with gusts (smoke is slow and heavy, never a gust), dark smoke spilling past the line all round, smoke rising high above the top edge. Traps: ridged |2n-1| noise for wisps draws a net of bright veins that reads as caustics or cracks (use soft bands); bright round ash reads as a starry sky (dim, larger, streaked); acid cloud's steam step is near invisible at TV scale and drew nothing on smoke; the template glow step in grey drew only a thin outline, not a haze.
