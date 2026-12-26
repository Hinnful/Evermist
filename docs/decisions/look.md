# Decisions - look

What was decided about the visual rules: button kinds, pills, colours, type sizes, one centre line, motion and the components, and why it held.
The code is `src/css/`, `src/ui/components.js` and `src/ui/motion*.js`; the rules that bind now are in [.claude/rules/design-system.md](../../.claude/rules/design-system.md).

Status tags and the paragraph budget: see the main ledger's header.

---

## Buttons, pills and colour

### A destructive button should keep the standard shape · `SETTLED`
Delete is a full-width `.cp-btn` with `.cp-btn-danger` behind a hairline footer. The
hairline is what stops it reading as the primary action. Shrinking it to signal danger only
costs it the shape every other button in the app has.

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

### One rule for every well and divider · `SETTLED` (2026-10-16)
A well is 30px tall, field grey, 8px radius, 2px padding, 26px items with a 6px radius, the pick lifted with a soft shadow.
Every divider runs the full height of its strip with 8px clear on each side, and the row's notch never sits under one. The
fog clouds, the size field, the material button and the mode switch all wear it. Scene control's field dividers
(`.cp-fdiv`) follow in a later pass.
**Superseded in part 2026-11-22** (`.claude/rules/design-system.md`): wells 30/26 become 28/24, and one line token (`--g-line`) replaces
`--g-divider`.
`--g-line` is gone since: lines take `--g-field` ("One value where two did the same job").

### Solid blue is "press this", the blue tint is "picked" · `SETTLED` (2026-10-16)
Solid blue marked both the pick (the tool in hand, a list row, a well item) and the action to take next (Show on TV).
The DM settled one meaning each: a solid blue fill, with no glow, asks to be pressed; the blue tint, as on the rail's open
tab, shows what is picked or in hand. The app-wide pass is done: "The press-or-picked rule covers the whole app".
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): a thin indicator (the focus ring, the rename edit ring, insertion and drop
lines, picked rings) takes `--b-icon`, which holds 3:1 on every surface; `--b-solid` is a fill only.

### The press-or-picked rule covers the whole app · `SETTLED` (2026-10-16)
Every pick that wore solid blue now wears the tint: the scene toolbar's tool in hand, the row under the pointer in every
list, ticked boxes, and the active Left or Right chip. Each window's main button turns solid, since it is the action to
take next. A window may show more than one solid button; the rule marks what to press, not one per screen.
`test/blueMeaning.test.js` holds the list of what may be solid. **Reverses, by title:** "Buttons are three kinds and an
icon button" (the primary's tint and "one per window"); "The toolbar follows Figma" (solid for the tool in hand).
**Ends** the world map scoping in "The world map's bar has no words".
**Narrowed 2026-11-22** (`.claude/rules/design-system.md`): a thin indicator (the focus ring, the rename edit ring, insertion and drop
lines, picked rings) takes `--b-icon`, which holds 3:1 on every surface; `--b-solid` is a fill only.

### The logo is a twenty-sided die with a mountain in its centre face · `SETTLED` (2026-10-31)
A d20 seen face-on as a pointy-top hexagon, its faces cut apart by gaps one width wide along every edge. A mountain's summit is the apex of the centre face, so its slopes run along that face's sides at the die's own 60 degrees; snow only on the lit upper facet; brighter blue faces, the shaded slope darker than the die. A dark navy backing sits behind the gaps, because see-through gaps read white on a light taskbar. Windows and Linux get the bare hexagon (a square tile shrank the die on the taskbar); the Mac gets the same mark on a night-blue rounded square, because macOS 26 puts any non-square icon on a grey tile. `tools/render-icon.js` renders both PNGs. **Reverses "no dice in the logo"** (a die promised a dice roller): the die is a frame with no numbers, chosen knowingly. **Rejected:** a compass or plain four-point star (reads as Safari small), a star over the summit, a snow plume (read as blots), flat two-colour graphics, warm dawn or pink colours, a lit hex grid fading into the edge, a square tile on every platform. Rounds are in `.claude/private/design/item-152/README.md`.

### The palette is unified and lifted for contrast · `SETTLED` (2026-11-22, BACKLOG 307)
The interface drew 142 colours where one token each would do, and 62 text uses failed WCAG AA. They fold into the
tokens of `.claude/rules/design-system.md`, and the dim text tokens rise so labels and meta hold 4.5:1 and main and reading text 7:1;
`test/designSystem.test.js` checks the pairs and freezes today's breaks in a shrink-only allowlist. Merging into the
current tokens without the lift was rejected: text in the row under the pointer would read worse than now. A change of
hue stays rejected: the lift moves lightness and keeps every hue. Enemy and ally, the fog clouds, the damage types,
the effect material, the slot crystal and the brand mark keep a domain set of their own.

## Rows, type and alignment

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

### A plate in a row is a layer over the row · `SETTLED` (2026-11-22, BACKLOG 307)
A plate inside a row that lights under the pointer or carries a state (open, ticked) is a white layer over the row (`--g-lay-raised`,
`--g-lay-field`, `--g-lay-pick`), so it moves with the row. A row with a state takes that state's own hover: open `--b-tint-h`, ticked
`--g-hover`. Rejected on product grounds: a darker hover on rows that hold plates (hover darkens nowhere else), an outline on every
pill, a lighter Carbon-style fill (it drops coloured damage numbers to 2.6:1), and making every plate in the app a layer (one token
would look different on every surface). Strict WCAG 1.4.11 / APCA Lc 15 for plate fills was not adopted: the bar is that a plate never
merges with what it lies on and its text stays readable. WCAG asks no contrast of a plate identified by its text, nor of hover against rest.

### Menus, fields and small furniture settled in the design-system pass · `SETTLED` (2026-11-23, BACKLOG 307)
- Every menu is drawn at the UI's zoom (`body > .ui-menu-pop`), so the Campaign, library and Notes menus match the fight table's: one row height.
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

### One row, one centre line · `SETTLED` (2026-11-24)
Replaces the rule that put mixed-size texts in a row on one baseline and centred an icon anywhere between the row's
smallest and largest capitals. Measured on the 312 edit head: buttons at 179.0, the name at 179.7, the source tag and
small texts at 182.6, and the check passed. Everything in a row now centres on one line: a text by the middle of its
capitals, a box by its middle, a glyph with no capitals drawn as an icon (the crumbs' ›, the shape list's ✓, the
search's arrow keys, an empty speed's dash). A tag inside a line of text keeps a `cap` calc. Rejected: the source
tag centred on the name's x-height, which made a second line in the same row.

### Alignment: texts share a baseline, small ones get their own line · `SETTLED` (2026-11-26)
**Replaces** "one text size per row". A text more than 1.5x smaller than the row's main text goes on its own line (Initiative and Speed labels above their numbers, a monster's source under its name). A capless glyph beside text is an icon, and "x" and a middle dot inside phrases became words. **Rejected:** centring a small tag on a big name's capitals, a tag pill without hover content, an icon font, CI ink checks. The rule is in `.claude/rules/design-system.md`.

### The Bestiary pencil icon sat 0.48px low · `SETTLED` (2026-11-27)
Its path moved up 0.69 of its 24 units so the drawing centres in its box.

### Chevron lists stand 10px from their frame; a layout class sets no component gap · `SETTLED` (2026-11-29)
The lists a toolbar chevron opens (shapes in the bottom toolbar, shapes and sizes in the effects row, sizes in an effect's popup) stand 10px from the frame the chevron sits in; measured from the chevron they stood 2px off the bar and one overlapped it. The material field's arrow stood 2-5px from its name because the toolbar group class set a 2px gap over the field component's own gap, so a layout class no longer sets a component's gap. A chevron ending a field or a well has as much room on its right as before it (padding 6, arrow 10px from the edge, was 5).

### A sub-header stands 6 from what it names, in one molecule · `SETTLED` (2026-12-21)
The gap was 4, which left a descender 2px above the field (`.ui-sub` has line-height 1 and descenders hang about 2px below its box). A board of a real Settings pane and the TV setup window showed 4, 6 and 8; 6 gives about 4px of visible air. The gap lives in one molecule, Labelled (`.ui-labelled`, column, gap 6): every sub-header stands in one, rows of one list sit in one box under it, the block takes its 16 from its parent's gap, and the sub-header sets no space below itself. `designSystem.test.js` fails a sub-header rule outside `components.css` that sets space below it; the rig's observer prints a `LOOK:` line for a sub-header outside a Labelled or not 6 from what is under it. The Bestiary and Spell Book trait-filter note counts as a sub-header; the Notes @ picker message names nothing and stays outside. **Rejected:** 4 (glued); 8 (lengthens Map settings by about 50px in a dense tool panel); each screen setting the gap by margin (`.sm-sub { margin: 16px 0 4px }`), which is how every window drifted to 4; reusing `.ui-field`, which is the Field atom. The four stat-block labels over values and the 14px group headings (search, material picker, Trash) are not sub-headers and were left out.

## Motion and components

### Every surface on the DM screen opens from what called it, through one module · `SETTLED` (2026-11-24, BACKLOG 310)
Every surface opens by its kind, grows from its caller and leaves back to it; how it works is in "Motion and start-up" in `docs/ARCHITECTURE.md`. Values in ms, enter/exit: menus and popups 90/60, windows 150/100, panes 160/110, dialogs 140/100, toasts 150/100, bars 90/60, the Campaign layer 50/40, rows glide 180. The Sort flash is gone. The values were set by a study of platform and web-kit practice and a three-way board: quiet fades with instant menus, motion from the source, and the same with blur. Motion from the source won on direction, then its timings were cut to the quiet option's speed. Every curve starts moving at once (enter 0,0,0,1; exit and move 0,0,.2,1). Every delay is measured: a surface is seen whole within its fade plus 50ms of the press and at rest within its entry plus 50ms. `design-sweep` timed each surface from the real click; it was deleted 2026-11-28 and motion timing is now an accepted gap ("The design sweep is deleted; the components page replaces it" in `testing-and-the-rig.md`). **Rejected:** blur on entry (counts as motion, costs GPU frames over the map, slow); an accelerating exit curve (.3,0,1,1), measured as 1px of 16 in a closing window's first 30ms and read as lag; a fade-in on menus, popups and bars (the room popup was fully seen 20ms later than before; they appear at once and only settle, and opacity on entry is done by a third of the movement); reduced-motion handling in the interface (the three places that read it, the party marker bob, the TV turn order and the crystal, stay). **Out of scope, follow-ups:** a pressed-state motion; the drag ghost in Music, Sounds and Pictures reads about 2.5x off and is invisible in the rig.
**Times narrowed 2026-12-24** by "One value where two did the same job": panes 150/100, dialogs 150/100, the Campaign layer 60/40, rows glide 150.

### A held control shrinks under the pointer · `SETTLED` (2026-11-28, BACKLOG 313)
Every pressable control scales to .97 while held (small ones .92): 40ms in on `--m-enter`, 140ms back on `--m-exit`, through CSS `scale`. The keyboard never shrinks a control and a disabled one never does; rows, menu rows, fields and Outside atoms never press, and pressed colours are unchanged. **Rejected:** moving the control down 1-2px with an inset shade, which adds the only shadow on a control in a flat system; shrinking only the icon and word inside a still plate, because a shrinking word reads as a glitch on wide buttons; stronger strengths .96/.88 and .94/.84, deeper than any shipped reference. References: .97 within a .95-.98 range in published motion guidance; Linear, Slack, Discord and Notion shrink one-off controls at .94-.98 and small ones at .875-.95 while their core buttons only change colour; shadcn v4, Mantine and Radix classic move 1-2px down or change colour only.
**Narrowed 2026-12-24** ("One value where two did the same job"): the release is 150ms on `--m-move`; `--m-exit` is gone.

### Every design-system atom is one component · `SETTLED` (5.22.5, 2026-11-28)
Each atom is one `ui-*` class with bare variant words in `src/css/components.css`, plus a builder in `src/ui/components.js` where it has inner structure; the old classes stay only as hooks. A change to a component changes every screen, as in a design tool. Width and content stay free: a button's width follows its label, a well divides its width among its items. Where variants of one atom differed, the form came from `design-system.md`, else the most common one, shown on a before/after board and approved. Visible results: side padding 12/10, icons 14 in buttons, labels trimmed to cap height, dock rows 32, links underlined only on hover, the screen name under Show on TV a grey plate, the TV live words blue, Appears-in, Trash and import-queue rows as list rows, the Defeated line a group heading. `test/designSystem.test.js` fails an atom's own properties set outside `components.css`, a `<button>` made without a component, and few-pixel vertical nudges, naming the file. Shrink-only allowances in `designSystem.allow.json` hold the Campaign Left/Right column chips (`#wm-cols`, a picked look: the inactive chip black) and TV setup's turn tiles (pictures; no atom fits). **Rejected:** a test for a brand-new kind of element outside the registry (rough, and it would fire falsely); the registry rule stays written.
**Since 2026-12-24** the allowances are empty and the catalog replaces the components page (the entries below).

### The whole app follows the design system, every rule held by a check · `SETTLED` (2026-12-24)
`.claude/rules/design-system.md` binds every screen with no exceptions: each text style, space, height, radius, icon size and icon line is one token in `base.css`, icons come only from `icons.js` (four sizes by place, one 1.2 line), each rule names its check in "Held by", and `test/designSystem.allow.json` is empty. The monster and spell pages are built from the same tokens: page padding 16/24 at every width, blocks 24 apart. **Rejected:** new scale values for odd paddings (10 and 14 became 12 and 16), since a narrower choice prevents mistakes.

### Every state reads on its real ground, and a disabled control says why · `SETTLED` (2026-12-23)
No state swallows a plate or its text, judged on what really lies under it, and every disabled control carries a tooltip with the reason. **Kept as an exception:** the minimap's faint tools rest at 40%.

### The components page became a catalog by task · `SETTLED` (2026-12-24)
`tools/catalog.html` (`npm start catalog`) sorts components by task, each on its own page with its variants, states and values; a value edited there is saved to a private file for Claude to apply. **Rejected:** the first version, a flat list by kind, as unusable.

### One value where two did the same job · `SETTLED` (2026-12-24)
Window and dock headers are 40 (were 48 and 42), the rail highlight 28 (was 34x30), windows round at 8 (was 10), Notes tree rows 32 (were 28). One reading text colour (`--g-body` is gone), one number size 28/700, one page title 24, one caption weight. The blue button darkens under the pointer (it lightened; the white label gains contrast). Controls in a row stand 8 apart, 6 only inside a control. Motion has five times (40, 60, 90, 100, 150ms), three shifts (6, 12, 20px) and one spinner. The 159 values of `base.css` became 134. **Kept apart:** the raised grey, since merged into the field grey it erased the column lines in a hovered fight row.

## History

Entries that no longer describe the app: reverted, or superseded, replaced or reversed as a whole by a later entry. Kept for the reasoning.

### A helper that is on no longer wears the picked tool's box · `REOPENED` (2026-09-04)
Snap and Straighten took the outlined blue box when on, the same mark the picked tool wears, and
only the gap between the two groups kept them apart. On a bar that now changes width with the
mode, that reading failed: a lit helper read as one more tool. `.tb-toggle.active` drops
`border-color` and takes a soft fill plus a 20px blue underline instead. **Nothing else on this
bar carries an underline**, so the outlined box belongs to the picked tool alone. The 1px divider
stays rejected - it read as a scratch on the TV, and the on-state is what was wrong, not the gap.
**Reversed by** "The fog and the toolbar are rebuilt for a first-time DM": Snap and Straighten leave the bar for the options row, as icons with no
words.
