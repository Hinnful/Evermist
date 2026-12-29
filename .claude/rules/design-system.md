---
paths:
  - "src/**"
  - "index.html"
  - "stage.html"
  - "tools/catalog/**"
  - "tools/behaviour-check.js"
---

# The design system

Loaded when you work on the interface. It holds every look rule: shape, fill, colour, line, tokens, sizes,
contrast, which selector is which atom, and how a shared part answers a press and a key ("Behaviour"). Layout and what
is one screen's own stay in the `dm-ui` skill.
`test/designSystem.test.js` reads the tables below whose first column is Radius, Height, Style, Gap, Atom,
Text, One place, Motion, Curve, Loop, Exempt, Icon size or Icon exempt, so each list lives here once. Nothing breaks a rule
today, so one break fails.

## Four axes

Every element answers four questions, each from a closed set. An element that needs an answer the set lacks
is a decision for this file, never a one-off.

| Axis | Question | Answers | Never |
|---|---|---|---|
| Shape | How do I interact with it? | the shape rule below | promises what is not there: a pill with no hover details, a plate that does not press |
| Fill | How important is it? | primary (solid blue), secondary (grey plate), tertiary (no fill until hover) | says whether it is picked |
| Colour | What state is it in? | blue tint: picked, on, mode in hand; solid blue: press this; red: danger; amber: warning | colours an action at rest, except the primary |
| Line | Where is focus, what is being edited? | the keyboard focus ring, the edit ring of a field, the insertion line of a drag, the mode frame | frames a thing or a button at rest |

**The mode frame** is the one frame round the row over the toolbar (`#context-row`, `modeFrame.js`): a nebula with a
few still stars slowly twinkling, blue while an edit is open (a room's or an effect's, a column's included), magenta
while the row shows the Effects controls, none otherwise, and the row's border takes its colour. The toolbar itself
never wears a frame. It rises and leaves
with the row (`bar`).

## The shape rule

- **A plate round one label is a press.** Radius 6.
- **A frame round several things is a container**: a menu, a well, a group's frame, a toast, a window,
  a pane, the dock. Radius 8.
- **A pill is hover for details.** Only a thing whose hover shows more wears one (a spell, a condition, a challenge
  rating). A Pathfinder trait wears it ahead of its details. A creature's spell stays a pill whose name opens its page
  in the Spell Book on a click, beside the creature; its crystals still spend.
- **A sunk rectangle is a field you type into.** The well's pick-one pill never wraps a field.
- **A lone icon is a press**, and at rest it has no plate; the plate comes only with a state.
- **Plain text is text.** A count is plain dim text, never a badge.
- **A circle or a dot is an indicator.** A status word is a dot and the word.
- **A dashed outline is empty or unrecognised**: a drop zone, an attack the reader did not parse, a note's link to
  something deleted, a creature's spell the Spell Book lacks.

**The one exception: a control over a picture keeps a dark plate at rest** (the button's `over` variant), or it
vanishes on snow or in the dark: the minimap's buttons (`.tv-ov`), ⋯ on a Pictures tile (`.ga-th .lib-more`), a column's close over the
map (`.pane-close`), the Campaign's column chips (`#wm-cols`), and two marks: a Pictures tile's "TV" (the status word on
its plate, `.ui-status.over`) and the L or R on a map a column holds (`.ui-mapcard > .col`). None draws
a line or a shadow of its own.

**A yes/no is always the switch**, never a two-item well.

**Show on TV is always solid blue**, TV found or not: blue says press this, and the line under it says whether
a TV is found.

## Tokens

Colours come from `:root` in `base.css` and nowhere else. Surfaces are unchanged by the system. Three things stay
literal: a near-black shadow, veil or dark ground behind a picture (every channel 26 or under, never as text
colour), and white text on a solid fill laid by the same rule.

| Token | Value | Role |
|---|---|---|
| `--g-text` | #e4e6ea | every text that is read: a name, a number, a stat block, notes, a message; meta inside a picked, pressed or selected-hovered element |
| `--g-dim` | #9aa0aa | a label, meta, a placeholder, helper text, an icon at rest |
| `--g-mute` | #757a83 | only disabled, spent, separators (›) and the fight table's HP sample |
| `--b-icon` | #5cb1ff | text and icon on the tint; every thin indicator that must hold 3:1: the focus ring, the rename edit ring, insertion and drop lines, picked rings |
| `--b-solid` | #0a72bf | the primary fill, and only a fill |
| `--b-solid-h` | #0868ad | primary hover |
| `--b-solid-p` | #075b98 | primary pressed |
| `--b-tint` / `--b-tint-h` | rgba(12,140,233,.2) / .28 | picked, on, mode in hand / its hover |
| `--r-text` | #ff8a8a | danger under the pointer, an error |
| `--r-tint` | rgba(240,82,82,.16) | destructive tertiary hover |
| `--r-tint-p` | rgba(240,82,82,.26) | destructive tertiary pressed |
| `--r-solid` / `-h` / `-p` | #c9443a / #bb3a31 / #ad352d | a delete question's last button: rest, hover, pressed |
| `--y-text` / `--y-tint` | #f2c46d / rgba(242,176,60,.14) | a warning, a creature's condition, a recharge |
| `--live` | #5fbf8a | on the TV now, connected: a picture on the TV, a connected service's dot |
| `--g-bg` | #1e1e21 | window, pane, menu |
| `--g-raised` | #26272b | toast, tooltip, message bar, a row's plate |
| `--g-field` | #2a2b2f | plate, field, well, tile; every line and divider |
| `--g-hover` | #313237 | hover on a plate or a row |
| `--g-pick` | #45474e | pressed, the picked value in a well, a group's frame |
| `--g-lay-raised` / `-field` / `-pick` | white at .04 / .058 / .185 | a plate inside a row the pointer lights; over `--g-bg` each is the grey it is named after |
| `--pop-shadow` / `--win-shadow` | | what pops over a pane (menu, toast, tooltip, a row's action bar, a bar over the map) / a window; nothing that lies in its layer (dock, toolbar, tile) has a shadow |

The name plate is one skin for every name the DM can rename: the window's grey, the field's under the pointer, and its
own shape and shadow in the `--plate-*` tokens.

**The domain set keeps its own colours**: enemy and ally, the three fog clouds, the damage types, the effect
material, the mode frame, the slot crystal and the brand mark. The interface palette and the shape rule do not reach them; their
tokens sit in `base.css` beside the interface's, and only these selectors use them.

| Domain | Tokens | Selectors |
|---|---|---|
| Enemy and ally | `--enemy` `--enemy-tint` `--enemy-tint-h` `--ally` `--ally-tint` | `.side-enemy` `.side-ally` `[data-side="enemy"]` `[data-side="ally"]`; a note's link to a fight or a creature (`.ui-mention[data-kind]`) |
| Fog clouds (Reveal green, Half teal, Hide purple) | `--cloud-reveal` `--cloud-half` `--cloud-hide`, each with `-tint`, Reveal and Hide with `-glow` | `[data-dir="reveal"]` `[data-dir="half"]` `[data-dir="shroud"]` `#fp-frame[data-kind` |
| Damage types | set per type in JS as `--c` | `.ui-thing.dmg` |
| Recharge | `--recharge` | `.ui-thing.recharge` |
| Effect material | set per material in JS as `--c`, the effect picker's rows only | `.ui-menu-row.hue > .ui-ic` |
| Mode frame (Effects magenta, Edit blue) | `--frame-fx` `--frame-edit` | `.ui-tools.mf-fx` `.ui-tools.mf-edit` |
| Slot crystal | `--crystal` `--crystal-top` `--crystal-off` | `.ui-gems` |
| Colour picker (the colours a colour is picked from) | `--hues` `--shades` | `.ui-swatch.any` `.ui-slider.hue` `.ui-picker-area` |
| Brand mark (the About mark, the splash's word and its capital line, tracked; the text and space checks skip it) | `--brand-word-font` `--brand-word-track` `--brand-tag-track` | `.about-mark` `#wordmark` `#tagline` |

A change of hue is not on the table: the palette is unified and lifted for contrast, never recoloured.

## Scales

Heights bind the selectors the atom registry names; a layout size (a pane, a list, a canvas) is free. Type sizes
and gaps bind every rule in every stylesheet. **Every space, height and radius is one token**: a gap, padding, margin
or radius anywhere, and an atom's height, is `var(--sp-…)`, `var(--h-…)` or `var(--rad-…)` from the Token column, a
negative one `calc(-1 * var(--sp-…))`, so changing one is one line in `base.css`. Only zero, a 1px hairline, a drawing's
own size inside an icon or a pseudo-element, the Campaign's map-scaled sizes and text (`--wz` `--iz` `--gs` `--uz`, and
the name plate's `--plate-*` skin) and the layout sizes stay literal. The splash takes its card, its loading line and its words from the system; its word and capital line are the brand mark (the domain set).

| Height | For | Token |
|---|---|---|
| `20` | a small thing: a challenge rating, a condition | `--h-small` |
| `24` | a dense control: an icon in a row, an item inside a well, a thing in text | `--h-dense` |
| `28` | the default control: a button, a field, a well, a menu row, the rail's highlight | `--h-control` |
| `32` | a table or list row, the Notes tree's included | `--h-row` |
| `36` | the one large primary button on a screen (Show on TV) | `--h-large` |
| `40` | a window's or the dock's header, a bar (`.ui-bar`), a toast | `--h-bar` |

| Radius | For | Token |
|---|---|---|
| `0` | a square edge | |
| `4` | a checkbox, a key, an item inside a small well | `--rad-small` |
| `6` | every action and field, a menu row, a well item | `--rad-control` |
| `8` | every container: a window, a pane, the dock, a menu, a toast, a tooltip, a well, a frame | `--rad-frame` |
| `999px` | a thing drawn as a pill, an indicator, a round button | `--rad-pill` |

| Style | Size | Weight | Where | Token |
|---|---|---|---|---|
| Rail label | `9.5` | 500 | the names under the rail's icons | `--t-rail` |
| Meta | `11` | 500 | a count, a key, a badge, the dim sub-header over a control | `--t-meta` |
| Sample | `11` | 400 italic | a sample of what to type, inside an empty field (the HP cell's `-12 урон`) | `--t-sample` |
| Control | `12` | 500 | a button, a well, a field, a list row, a switch row's label | `--t-control` |
| Plain text | `12` | 400 | a menu, a toast, a window's text, a value typed into a field | `--t-plain` |
| Strong | `12` | 600 | emphasis inside a row (a creature's name, a stat-block number, max HP); never a title | `--t-strong` |
| Note | `12` | 400 | a dim helper sentence, in `--g-dim` (`.ui-note`) | `--t-plain` |
| Reading | `13` | 400, line height 1.6 | the stat block, notes | `--t-reading` |
| Reading strong | `13` | 600 | a name or label inside reading text (an action's name, a Pathfinder label) | `--t-reading-strong` |
| Section title | `14` | 600 | a dock section's title, a group's title in a window, a note's title, Show on TV | `--t-section` |
| Large field | `14` | 400 | text typed into the 36 field (the search) | `--t-field-large` |
| Window title | `16` | 600 | a window's header, the dock pane's header, a popup's title | `--t-wtitle` |
| Section heading | `19` | 700 | Actions, Traits; a small card's value | `--t-heading` |
| Page title | `24` | 700 | a monster's name, the no-map screen's word | `--t-page` |
| Number | `28` | 700 | AC, HP, abilities | `--t-number` |

**One text style is one value.** Each row is one `font` shorthand on `:root` in `base.css`; components and screens
write only `font: var(--t-…)`, never a size, weight, family, line height or letter spacing of their own, so changing a
style is one line. An atom may set only a unitless line height for text that runs onto more lines, which follows the
style's size.

**Each level is a visible step**: a title is at least 2px larger than what sits under it, never only bolder.

| Gap | For | Token |
|---|---|---|
| `0` | rows of one list, switch rows of one group | |
| `2` | a well round its items | `--sp-xxs` |
| `4` | an icon to its label inside a small thing | `--sp-xs` |
| `6` | a sub-header to the control it names (the Labelled molecule), an icon to its label, the parts inside one control | `--sp-s` |
| `8` | controls in a row, always; cards in a grid | `--sp-m` |
| `12` | a section title to its content, groups in a row, a button's side | `--sp-l` |
| `16` | blocks of one section, a window's padding | `--sp-xl` |
| `24` | blocks of a page, an empty message above and below | `--sp-xxl` |

`gap`, `row-gap` and `column-gap` take a value from the Gap table, and so do padding and margin: a value between two
rows of it takes the nearer, a tie the larger. Padding and margin inside an atom come with the atom.

**Proximity**: a label sits nearer the thing it names than anything else. A sub-header stands 6 from its control
and 16 from the block above; a section title 12 from its content. Switch rows of one group touch, 28 each, and
read as one list. A gap inside a block is smaller than the space around it, both measured on ink (a title to its text,
the text to its action, against the surface's padding); `board-check` holds it for a callout (`lib.calloutSweep`) and for a list under a block (`lib.listSweep`).

**Alignment: one row, one line.** Texts in one row stand on one shared baseline, whatever their sizes. A text more
than 1.5× smaller than the row's main (largest) text does not share its line: it goes on its own line, as a label above
a number or a source under a name. An icon, a plate, a switch or a button centres on the capitals of the row's main
text, by the middle of its box; a glyph with no capitals by its ink. Beside a block of two or more lines of text (a
name over its source, a title over its description), a box centres on the block as laid out, from its first line's
line box top to its last line's line box bottom (a line trimmed by `text-box` ends at its trim), as `align-items:
center` places it; a single line keeps its capitals' middle. Text in a plate centres on cap height (`text-box:
trim-both cap alphabetic`), and the plate centres on the row; a row centres its items (`align-items: center`) with each
text trimmed to its capitals, never a pixel nudge. A glyph with no capitals beside text (✓ › → × + ·, an arrow key) is
an icon from `icons.js`, which centres by its box, never a text character or CSS `content`. A button, a link and every
atom below are box items, filled or not: their text is not a bare text. The components hold this rule, and the
catalog (`tools/catalog.html`) proves it at `/release`: `node tools/board-check.js "tools/catalog.html?all"` fails a
row whose bare texts are more than 1.5× apart in size or that writes a capless glyph as text (`lib.alignSweep`), and,
read off 4x screenshots (`lib.inkSweep`) averaged over where the row can land, a row whose texts' baselines differ by
more than one device pixel, or whose box, icon or glyph stands more than 0.25px off the main text's capitals (or a
block's line boxes), a box by its painted edges and an icon by its ink (in a row with no text, boxes against each other
by their layout or painted edges).

The interface font is the system's; Alegreya is the TV's alone. **No
uppercase**: a heading is sentence case. Text in a button, a plate or beside an icon centres on cap height
(`text-box: trim-both cap alphabetic`), never on baseline maths. **No coloured stripe on a block's left
edge** (`border-left` in a colour); a divider is a grey line.

## Atoms

An atom is the smallest piece a screen is built from, with one look and one size. This registry says which
selector is which atom; a new control joins a row here before it ships. A Type cell binds the atom's type size. An atom
with a component (`ui-…`, `src/css/components.css`) is drawn there alone: every property it owns (height, padding,
radius, fill, colour, font, line height, `text-box`, gap, `align-items`, its icon's size) is set in `components.css` and
nowhere else, and a Hooks cell names the old classes that stay only for a script or a screen's layout (width, margins,
place). The catalog (`tools/catalog.html`) draws every component in every variant and state.

| Atom | Selectors | Own heights | Type | Hooks | Variants |
|---|---|---|---|---|---|
| Primary button | `.ui-btn.primary` | | | `.tv-go` `.wm-bar-open` `.about-update-btn` `#btn-edit-done` `#cb-clean` | large (36, Show on TV) |
| Secondary button | `.ui-btn` | | | `.cp-btn` `.dk-load` `.dk-addb` `.nw-newb` `.tv-btn` `.bs-f` `.cb-save` `.rs` `.bp-add` `.bp-addsec` `.bp-addline` `.bsw-lb` `.pl-play` `.sb-stop` `.tv-sub` | layer (on a row that lights), round (the players' 36 circle; play is Music's white one), over (on a picture: the Campaign's column chips); a `.mt` part is a second word in the dim colour |
| Tertiary button | `.ui-btn.tertiary` `.ui-btn.accent` | | | `.undo-btn` `.hintcall-ok` | accent (a toast's action), on-field, inline (dense, in a line of words, its plate overhanging: a Pathfinder action's cost) |
| Destructive button | `.ui-btn.danger` | | | | solid (a delete question's last button) |
| Icon button | `.ui-btn.icon` | | | `.lib-more` `.pane-close` `.tv-ov` `.bp-x` `.bp-sx` `.bsw-ic` `.wm-bar-more` `.undo-x` | over (on a picture; faint and peek: the over-a-picture molecule), on-field |
| Link | `.ui-btn.link` | | | `.tv-lnk` | |
| Well | `.ui-well` | | | `.cp-seg` `.cp-tabs` `.fx-track` | tint (a mode or tool in hand, in the blue tint), dense (24, a row's action bar, 20 items), need (waits for an answer: the 2px blue ring) |
| Well item | `.ui-well-item` | | | `.cp-segtab` `.mode-btn` `.cp-iconbtn` `.fx-dir` | a fog cloud and Enemy / Ally keep their domain colours |
| Tool | `.ui-tool` | | | `.tool-btn` `.tb-toggle` `.tb-chev` `.rf-door` `.rf-sky` `.tb-labeled` | labeled (its word beside the icon, and its arrow when it opens a list), chev (the arrow inside a field) |
| Field | `.ui-field` | | | `.sm-field` `.tvs-field` `.sz-field` `.cp-chip` `.cp-chip-pre` `#mat-find` `#corner-field` `.rp-name` `.nw-title` `.mu-filterfield` `.brush-size` `.cb-pnum` `#mat-pick` `#fxp-mat` `.mt-btn` | pick (a field you pick from), large (36, the search), title (a note's or a room's name), name (typed where a name stands: 24, the plate's edit ring, the type of the name), off, float (alone over the map, on its own shadow: a corner's radius), part (for one part of the thing alone, its icon blue: one corner of a room), need (waits for an answer: the 2px blue ring); a `select`; inside, `.ui-unit` is a prefix or unit, `.ui-scrub` the arrow that drags the number, `.ui-sep.v` the line between two values |
| Long text | `.ui-text` | | | `.rp-desc` `.bp-notes` | bare (a note on the window's own ground: its plate shows under the pointer and while typing); Reading type; off at 50% |
| Editable text | `.ui-edit` | | | `.em-ed` | long (runs on, and lights the paragraph it is in once); a value on a page being edited, in the type of the words round it; `--edit` is its plate on a card |
| Number stepper | `.ui-stepper` | | | `.cp-stepper` `.dk-stepper` | |
| Menu | `.ui-menu` | | | `.ui-menu-pop` `.bs-pop` `#mat-pal` `.rp-mt-dd` `.ne-pop` | flush (a head and foot edge to edge, the rows between them scrolling: `uiMenuHtml`'s `head`, `rows`, `foot`), tint (the pick in the blue tint with a blue name, no check column) |
| Menu row | `.ui-menu-row` | | | `.bs-pop .o` `.rp-mt-opt` `#rp-mt-load` `.mt-tile` | two (a second line under the name), used (taken once already: dim, a blue dot at its end), hue (its icon in the colour of what it names: an effect), num (what it goes by, before the name) |
| Tooltip | `.ui-tip` | | | `.ne-tip` | what a mention under the pointer is: its name, its kind, the first lines of its note (`uiTipHtml`); a button's own name is the system's `title` |
| List row | `.ui-row` | | | `.mu-row` `.nw-row` `.sr-row` `.lg-row` `.cl-row` `.dk-file` `.dk-link` `.ap` `.dk-trash-row` `.bs-q` `.tv-row2` | edge (a pane's list edge to edge), head (a group's heading: its own row below), plate (a source in a field), flush (a section's line that opens something), tree (the Notes tree, indented by `--depth`; sec, a section's title 12 under the rows before it), two (a second line), still (no hover), none (nothing loaded), err (a plate that failed), warn (a line that says something did not work, on the amber tint, with a way on), ink (in a window's or a note's padding, its words on the edge and its plate overhanging by 8), found (a search's result: `lines`); its parts, each an option of `uiRowHtml`: `.nm` the name, `.mt` the meta, `.ic` the icon, `.num` what it goes by, `.pic` a picture, a status word, `.ui-chev.fold` its arrow, `.sub` the words found, `.act` what Enter does |
| List group heading | `.ui-row.head` | | `14` | `.lib-gh` `.cb-fold` | a group's heading, bold, at least 2px over its rows (the test and `board-check` hold the step); a library group shows no count; lined (its line under it: the fight table's Defeated line) |
| Table cell | `.ui-cell` `.bs-t td` `.bs-t th` | | | `.cb-cell` | nm, dim, head (a column's title; sort, lit in the blue tint while its rows are out of order), tick, field (a cell you type in; num, centred; things, its value then things and the add square at its end; calc, what a line starts from, the line, what it comes to; its input strong, sample or short), raised (initiative), wrap (things or a line that runs on), wide, ruled (a line on its right: the fight table's columns); the Bestiary's and Spell Book's rows (`.bs-t`) each draw a line under them; a defeated row's (`.gone`) cells dim |
| Window | `.ui-win` | | | `.bsw` | w-s (360, a question or a progress bar), w-m (480, a list), w-l (720, a reference), free (over the map, at the DM's own size) |
| Veil | `.ui-veil` | | | | the dark between the app and a window that holds it (`.ui-over`) |
| Side list | `.ui-side` | | | `.cf-col` | whole (the list alone, over the whole window) |
| Resize handle | `.ui-edge` | | | | on the right side when it names none, left (the dock), in (a window's own, inside its frame: its right side, bottom, corner), col (a table's column: a line on its divider), split (the bar between two maps, always seen); lit in the blue tint under the pointer and while it is dragged |
| Window header | `.ui-whead` | `40` | | `.cb-head` `.dk-head` | dock (its line drawn inside), list (a list's head beside a window's) |
| Window title | `.ui-wtitle` | | `16` | `.cf-title` | two (a question that runs onto more lines in a dialog); a `.mt` part is how many it holds |
| Window footer | `.ui-wfoot` | | | | dialog (a question's buttons, no line over them) |
| Section title | `.ui-stitle` | | `14` | `.aph` | fold (its arrow and how many: "Appears in"), row (among list rows, a link at its end) |
| Sub-header | `.ui-sub` | | `11` | `.dk-sub` `.cb-pfsub` | |
| Note | `.ui-note` | | `12` | | read (a message read in full, in the main colour, its line breaks kept), err (what went wrong), line (one line among controls, trimmed to its capitals); an empty one takes no room |
| Labelled | `.ui-labelled` | | | `.dk-blk` `.tvs-size` `.cb-pfgrp` | |
| Header row | `.ui-hrow` | | | `.dk-sh` | |
| Switch row | `.ui-swrow` | `28` | | | |
| Switch row label | `.ui-swrow > span` | | `12` | | |
| Thing | `.ui-thing` | | | `.cb-pill` `.cb-chip` `.bs-crb` `.cb-addcond` `.sp-sp` | warn (a condition), lift (to-hit), mute (a bonus action), dmg (a damage part in its type's colour; weapon, fainter), recharge, text (24, a spell in reading text; its name opens the Spell Book; layer, inside an entry being edited), done, miss (a spell the Spell Book lacks: dashed, as `.ui-pill.fb`), clip, add (the dashed square); `.ui-pill` joins several |
| Status word | `.ui-status` | | `11` | `.bs-new` | on, live, over (on a picture's dark plate: a Pictures tile on the TV), pulse (its dot beats: on the TV now) |
| Picture tile | `.ui-tile` | | | `.ga-th` | on (the pick: the 2px blue ring), live (on the TV: the green ring); no line at rest |
| Thing control | `.ui-thing-ctl` | | | `.sp-lv` | `uiCtlHtml`: its words, a second part past a line, its crystals; lead (it opens its paragraph), miss (a Pathfinder prepared spell the Spell Book lacks, as the Thing's) |
| Key | `.ui-key` | | | `kbd` | |
| Rail square | `.ui-rail` | `28` | | `.rail-btn` `.rail-ind` | win (a free window's button while that is open: only the dot); the focus ring goes round the square |
| Popover | `.ui-pop` | | | `.dk-pop` | wide (320) |
| Toast | `.ui-toast` | `40` | | `.sm-toast` `.hintcall` | solo, callout (a title over its text and the action); above, below, left, right (the side it stands on: an arrow at what it points to; with none, a note in the toast stack) |
| Switch | `.ui-switch` | | | | a yes or no, its state in `aria-checked`; its right edge stands where a dense icon button's ink ends |
| Checkbox | `.ui-tick` | | | | on, part (some of what it stands for), done (cannot be picked again); a picture (`mark`) in a menu row, which is pressed whole |
| Slider | `.ui-slider` | | | | a value between two ends: a line, its filled part and the knob; hue and alpha are the colour picker's strips, the knob inside them |
| Colour swatch | `.ui-swatch` | | | | on (the 2px blue ring), any (every hue: opens the picker), sample (a colour shown in a field, 14, never pressed); a row of them is `.ui-swatches` |
| Colour picker | `.ui-picker` | | | | the square of one hue (`.ui-picker-area`), the hue strip, the opacity strip and the code's field, top to bottom |
| Progress | `.ui-progress` | | | | how far a wait has come; line (2, along an edge, seen only while it waits), wait (no end known: a piece runs along it) |
| Scrollbar | `[data-nobar]` | | | | every box that scrolls wears the one bar, 8 wide with no arrows, and names nothing; this mark hides it (the rail, the dock's panes, the filter buttons) |

### Button identity

- **Three tiers and a destructive kind.** Primary is solid blue, the action a window or row exists for (more
  than one may show; the rule marks what to press). Secondary is the grey plate (`--g-field`). Tertiary has no
  fill until hover, and sits only inside something that already reads as clickable: a pane, a header, a row, a well.
- **Solid blue is press this, the blue tint is picked.** `test/blueMeaning.test.js` holds the list of what may
  be solid. The tint with a `--b-icon` icon marks what is on or in hand: the tool, the row under the pointer in
  any list, a ticked box, the active column chip, snap, straighten, the edit row's Select, Pen or Bend, Two maps,
  the open rail tab, the Door button while Door is armed, a closed eye. A picked value in a well (`--g-pick`), a field
  and an open eye stay grey. A repair in force wears its own colour: Merge green, Cut out red, Split yellow.
- **Grey surfaces, no outlines.** Fields and buttons are filled grey, hover one step lighter; a control that
  writes its own hex drifts. No button has an outline at rest.
- **Destructive has no fill and carries the trash**, red only under the pointer (`--r-text` on `--r-tint`), and
  sits on the right of every footer, dialog and list toolbar. A delete question's last button is solid red
  (`--r-solid`); nothing else destructive is red at rest.
- **Controls are 28, 24 in dense places.** Every button is `.ui-btn` (`uiButton` / `uiButtonHtml` in
  `components.js` where a script builds one): alone it is secondary, `.primary` the area's main action, `.tertiary`,
  `.danger` the destructive kind, `.icon` an icon button, `.link` a link; `.dense` is the 24 form, `.icon-only` squares
  a tier round its icon, `.on` / `.active` is picked and `.open` / `.lit` holds the hover look while its menu is open.
  Close is the same icon button: 28 in a window, 24 in the dock and in rows. Every variant but Large, Round and Link keeps one height, one side
  padding (12 with or without an icon or chevron, 6 dense), one 14px icon and the label trimmed to its capitals; only the
  width follows the label.
- **An icon beside a label is centred in the row and never moved**: the label trims to its capitals, so the two
  centres meet. Icons come from `icons.js` (`uiIcon`). A text action that resets wears its icon ("↺ Reset", `uiIcon('reset')`).

### Wells and dividers

- **A chevron stands inside its control, on one plate with it, and lights with it**: at the end of a button, a tool, a well item or
  a field, 6 from the right edge (12 in a button). It promises a list: a control that opens a window wears none.
- **A well is a pick-one** (`.ui-well`, its items `.ui-well-item`, `uiWellHtml` where a script builds one): field
  grey, radius 8, 2px padding, the pick lifted on `--g-pick` with a soft shadow for a value, the blue tint (`.tint`)
  for a mode or tool in hand. It is 28 tall with 24 items at radius 6, a word 12 from the item's edges and trimmed to
  its capitals, an icon 14; a row's action bar takes the 24 well (`.dense`) with 20 items at radius 4.
- **One divider rule app-wide**: 1px of the line token, edge to edge across its container (a bar's full height,
  a menu's or the rail's full width, a field's full height), with no margin of its own; a menu's padding is
  cancelled with negative side margins so the line touches both edges. In a toolbar strip it keeps 8px clear on
  each side.

### Row heights

A list row, a table row and a row of the Notes tree are 32. A menu row is 28.

## Icons

Every icon is one drawing of `src/ui/icons.js` (`uiIcon`, or `<i data-icon="key">` in `index.html`): one key a thing,
the same drawing wherever that thing shows (a monster is the horned head, a sound the wave, a room the square with a
wall), every line round at its ends and corners, a media control (play, pause, stop) filled. Its place sets its size,
`--ic: var(--icon-N)`, from this table and nothing else; every line draws `--icon-stroke` (1.2) CSS px on screen at
every size. Both are one token each in `base.css`.

| Icon size | Where |
|---|---|
| `12` | a list row, the Notes tree, a search row, a menu's check and key, a key, in text |
| `14` | a button, a field, a well item |
| `16` | a large button or field, a labelled tool, a menu row, a toast |
| `18` | the toolbar and the rail |

These draw their own: a mark (a class or id on the svg's line, or its file) takes it out of the library and of the
size check. A weather glyph (`uiWeatherIcon`) keeps its own box and still takes the line width.

| Icon exempt | Marks | Why |
|---|---|---|
| Grid line samples | `#cp-gridline-row` `#cp-gridwidth-row` `.cp-sample` | the line is the sample |
| Logos and the About mark | `.about-mark` `.logo` `splash.html` | a brand's own drawing and colours |
| Effect material pictures | `.fx-glyph` | an effect's own picture, coloured in the picker |
| Party marker | `.wp-here` `src/world/worldParty.js` | the Campaign's marker |
| Pathfinder action diamonds | `.i-act` | ten tall at the text's size (`uiAction`) |
| Weather glyphs | `.i-wx` | their own ink-centred boxes |
| Campaign layers | `#wm-mist` `#wm-roads` | the Campaign's mist and roads, not icons |
| Slot crystal | `.sp-gem` | the domain set's drawing in its own colours |

## States

Every action has rest, hover, pressed, picked, disabled and focus. "Can be pressed" is the tier's rest look, not
a state of its own.

| Tier | Rest | Hover | Pressed |
|---|---|---|---|
| Primary | `--b-solid` | `--b-solid-h` | `--b-solid-p` |
| Secondary | `--g-field` | `--g-hover` | `--g-pick` |
| Tertiary | none | `--g-field` | `--g-hover` |
| Destructive tertiary | none | `--r-tint` | `--r-tint-p` |
| Solid red | `--r-solid` | `--r-solid-h` | `--r-solid-p` |

Pressed is one step further from rest than hover: lighter for the grey tiers on this dark ground, darker for the two
solid fills, so their white label only gains contrast. **Disabled** is
40% opacity, no hover change, and a tooltip saying why: a script greys a control only through `uiDisable` or a
builder's `disabled: why`, which set `aria-disabled` (a native `disabled` shows no tooltip in this Electron) and one guard
that swallows its press, click, Enter and Space; a greyed menu row says why in its second line (`hint`). **Focus** is a 2px `--b-icon` ring with a 2px offset, on
keyboard focus only. **Picked** is the blue tint with blue text or icon; icons do not thicken for it.

**No state swallows a plate.** A plate inside a row that lights under the pointer or carries a state (open,
ticked) is a layer (`--g-lay-*`), so it moves with the row and stands off it in every state: an icon button on a row
lights `--g-lay-field` under the pointer and `--g-lay-pick` pressed. A plate that carries `--g-text` stops at `--g-pick`,
the lightest ground it holds 7:1 on (the to-hit). A plate on a surface that never changes stays a plain
grey. A row with a state keeps it under the pointer and takes the state's own hover: open `--b-tint-h`, ticked or playing
`--g-pick` with its meta in `--g-text`. A state is lost only when nothing that told it apart at rest (its fill, its text
colour, what is inside it) still does; `.open` on a button, a tool, a thing or a flush row is the held hover look, no
state. A menu's keyboard row (`.hot`) is its row under the pointer, one lit at a time by whichever moved last (`uiMenuPoint`), its key and second line `--g-text` on the tint and
red on a destructive row; a row's `.peek` part (a library's ⋯, the fight's add square) shows only under the pointer on
its row or while it holds a state.

## Contrast

WCAG 2 relative luminance; a tint is composed over `--g-bg`. Main text (`--g-text`)
holds 7:1 on every surface it sits on. State text (`--b-icon`, `--r-text`, `--y-text`), labels, meta and
placeholders hold 4.5:1, white on the solid buttons and their hover too. Icons and thin indicators hold 3:1.
Meta inside a picked, pressed or selected-hovered element uses `--g-text`, since `--g-dim` falls short there.
Exempt and kept dim on purpose: disabled, spent (`.off`, `.done`, `.gone`), separators (the slash between a strike's bonuses, `.pf-map .sl`), a faint control over a picture at rest
(`.ui-btn.over.faint:not(.on, .active, .hot)`): at rest it only shows that it is there, and it is read under the pointer, where it comes up whole, and the fight table's HP sample ("-12 damage",
`.cb-cell input.ex`), which stays dim so it never reads as real damage. The minimums hold on the ground a text is really drawn on (`look.js` reads
what lies under it, a picture as the worse of black and white), and a pair in the table below holds its own.

The test checks each pair below against the values in `base.css`.

| Text | On | At least |
|---|---|---|
| `--g-text` | `--g-bg` | 7 |
| `--g-text` | `--g-raised` | 7 |
| `--g-text` | `--g-field` | 7 |
| `--g-text` | `--g-hover` | 7 |
| `--g-text` | `--g-pick` | 7 |
| `--g-text` | `--b-tint` | 7 |
| `--g-text` | `--b-tint-h` | 7 |
| `--g-dim` | `--g-bg` | 4.5 |
| `--g-dim` | `--g-raised` | 4.5 |
| `--g-dim` | `--g-field` | 4.5 |
| `--g-dim` | `--g-hover` | 4.5 |
| `--g-dim` | `--b-tint` | 4.5 |
| `--g-dim` | `--r-tint` | 4.5 |
| `--b-icon` | `--g-bg` | 4.5 |
| `--b-icon` | `--g-field` | 4.5 |
| `--b-icon` | `--g-hover` | 4.5 |
| `--b-icon` | `--b-tint` | 4.5 |
| `--b-icon` | `--b-tint-h` | 4.5 |
| `--b-icon` | `--plate-sel-bg` | 4.5 |
| `--r-text` | `--g-bg` | 4.5 |
| `--r-text` | `--g-raised` | 4.5 |
| `--r-text` | `--r-tint` | 4.5 |
| `--r-text` | `--r-tint-p` | 4.5 |
| `--y-text` | `--g-bg` | 4.5 |
| `--y-text` | `--g-raised` | 4.5 |
| `--y-text` | `--y-tint` | 4.5 |
| `white` | `--b-solid` | 4.5 |
| `white` | `--b-solid-h` | 4.5 |
| `white` | `--b-solid-p` | 4.5 |
| `white` | `--r-solid` | 4.5 |
| `white` | `--r-solid-h` | 4.5 |
| `white` | `--r-solid-p` | 4.5 |
| `--b-icon` | `--g-pick` | 3 |
| `--b-solid` | `--g-bg` | 3 |
| `--live` | `--g-bg` | 3 |

## Molecules

A molecule is atoms in one order, taken whole rather than redrawn per screen.

**A padding is one value or two** (vertical, horizontal), never three or four different sides or one side alone. A
control with no plate at rest at a frame's edge (a tertiary, accent, link or icon button, the menu's check slot, a list's
first row) lines up by its ink: the frame keeps its one padding and the control overhangs into it by a negative margin
from its own padding token, written once per component in `components.css` (the callout's action, the menu's check).

- **Window** (`.ui-win`, `uiWinHtml`; over a veil `uiOverHtml`): a screen gives a title, a body and buttons. The builder makes the header, the close, the body and the footer; a screen's stylesheet says only how
  its own body is laid out.
- **Free window** (`FreeWindow`, `freeWindow.js`): the window header over its page, standing over the map: Notes, the Bestiary
  and the Spell Book. The fight table is as wide as its columns, so it lays itself out and takes the drag, the handles, the place
  and the front rule from the same file.
- **Side list** (`.ui-side`, `uiSideHtml`): a column of rows beside a page or a table: its own header (`list`), the search 6 from its
  edges, the rows, and the resize handle on its right edge.
- **Window header** (`.ui-whead`, `uiHeadHtml`; its title `.ui-wtitle`): the title takes the room, tertiary icon buttons, close last.
- **Window footer** (`.ui-wfoot`, `uiFoot` where a script builds one): secondary, then the primary or destructive one; the
  main one always on the right, and one only. A note or a mark stands at its left.
- **Menu**: one skin for every menu (`.ui-menu`, `uiMenuHtml`; an action menu `uiMenuOpen`; its rows `.ui-menu-row`, `uiMenuRow` where a script builds one), at
  the UI's zoom like every window: 28 rows, a check on the left only in a menu that
  ticks a row, the key on the right, a line
  between groups, the destructive row last, marked by its place and its red under the pointer, with no trash icon so
  the names keep one column. One width, 200; the Pathfinder conditions menu alone is 260, as its longest name and the
  1-4 well on a ticked row do not fit in 200. The row under the pointer wears the blue tint, a
  destructive one `--r-text` on `--r-tint`. A menu a button opens stands 10 from the frame that button sits in (a bar,
  a row of controls, a popup), never from the button: measured from a chevron, the list stood 2px off the bar.
- **List row** (`.ui-row`, `uiRow` where a script builds one): icon, name, meta, and ⋯ on hover. **⋯ opens the row's menu, with Delete last.** A right-click
  on a row or heading that has ⋯ opens the same menu at the pointer; in Music and Sounds a playing item's menu starts
  with Stop. Picked is the tint; playing now is a grey plate.
- **Table row** (`.ui-trow`, `uiTrowHtml`; `tag: 'tr'` in a `<table>`): cells (`.ui-cell`), 32 tall, a line under it, hover `--g-raised`
  (a selected row hovers `--g-hover`). head: the titles. The fight table's cells are fields, with an action bar on hover; a press on a row of the
  Bestiary or the Spell Book opens its page (open, in the blue tint), and a ticked one is `sel`.
- **Labelled** (`.ui-labelled`, `uiLabelledHtml`): a sub-header over the control or rows it names, 6 apart, the value the control holds at its right (`value`); the sub-header sets no space below
  itself. Rows of one list sit in one box under it. Every sub-header stands in one, and the block it makes takes its 16
  from its parent's gap.
- **Dock** (`.ui-dock`, `uiDockHtml`; its buttons `uiRailHtml`): the rail of the app's places and the pane beside it, over the map on the right
  edge.
- **Card** (`.ui-card`, `uiCardHtml`; fold: a row that opens onto what it says, a release in What's new): a loaded thing with actions of its own (a floor plan): a two-line list row that picks another one,
  its trash at the end, its actions under it as a Split. A loaded thing with no actions is a list row on a plate.
- **Player** (`.ui-player`, `uiPlayerHtml`; its level bars `.ui-level`, `uiLevelHtml`): a round button beside what sounds now and its state, the
  volume under them, at the head of Music and Sounds; nothing playing dims the name. The bars alone stand in a row's icon place.
- **Dock section** (`.ui-sec`, `uiSecHtml`): a title, its switch, its blocks (each a Labelled), wells and fields; 16 padding, a line under it.
  Switch rows sit together as one block after the wells and fields, never between them.
- **Header row** (`.ui-hrow`, `uiHrowHtml`): the title, a text button and a switch, all on the title's centre line; its 24 stands 4 into the
  space under it, so the title is 12 from the section's content.
- **Over a picture** (`.ui-pic`, `uiPicHtml`): the buttons over a picture (`.ui-btn.over`) on the picture that holds them; a faint one
  (`.faint`, the minimap's tools) rests at 40% and comes up under the pointer or with a state (`.onair`'s blinking dot stays bright), a peek one (`.peek`, a
  column's close, a Pictures tile's ⋯) shows only then, pick is one of two maps side by side, the picked one (`on`) in the blue line, and ··· glows for a moment after TV setup flew into it (`.hot`).
- **Reading page** (`.ui-page`, `uiPageHtml`; a line of it `.ui-kv`, `uiKvHtml`): a creature, a hazard, a spell: set larger than the rest
  of its window. Its words carry their role by class: `.n` a name, `.hi` what is reached for (dice, a to-hit), `.mt` what stands beside
  (`.small` one size down), `.k` a row's label. Edit mode is the same page with each value an `.ui-edit`.
- **Page head** (`.ui-phead`, `uiPageHeadHtml`): the name over its source, the page's buttons, the one that closes it past a line. In edit
  mode it wears the blue tint and says so.
- **Stat** (`.ui-stat`, `uiStatHtml`): a value on a plate under its label. line is a value of a few words, cell one of a row of them
  with a strip under it (an ability and its save), words runs on.
- **Heading** (`.ui-heading`, `uiHeadingHtml`): what a part of a page is, a line under it, its arrow, a count, a plate or a button at its end.
- **Crystals** (`.ui-gems`, `uiGemsHtml`): what is spent one at a time, a press each; in a Thing control or in a spell's pill.
- **Name plate** (`.ui-plate`, `uiPlateHtml`): a name lying on the map or a picture: a group, a map, a road, a picture; a group's count after
  it. Blue while what it names is picked, the edit ring while it is typed.
- **Map print** (`.ui-print`, `uiPrintHtml`; from afar the diamond `.ui-pin`, `uiPinHtml`): a map on the Campaign and in a group's hand of
  cards, framed in black. The open one's hairline is blue and twice as wide, a picked one and the one a drag would land on wear a blue outline. The whole of a map
  there, pressed and dragged, is `.ui-mapcard` (`uiMapCardHtml`): the print with its name on it, or the diamond with the name beside
  (`far`), and with two maps on the letter of the column that holds it.
- **Drag** (`.ui-ghost`, `uiGhost`; `.ui-insert`, `uiInsertHtml`): what is carried, faint, and the thin blue line where it lands; what a hold
  would join lights in the tint. A drag over bare ground draws a box, and what it touches is picked (`.ui-marquee`, `uiMarqueeHtml`).
- **Mention** (`.ui-mention`, `uiMentionHtml`): a link to an entry in a note's words: blue, a fight or a creature in the enemy's colour, dashed
  while nothing has its name.
- **Screen** (`.ui-screen`, its picture's box `.ui-screen-in`): the TV drawn small, its glow saying whether it is on.
- **Turn order** (`.ui-turns`, `initiativePanel.js`): the names the players read on the TV, drawn on a canvas, so its values stand in that
  file and here, in a TV 1080 high. A name is Alegreya 700 at 29 (2.7%), white with 16% of the fog theme's door light, a monster
  red (222, 46, 38) in every theme; between two names 41 with a diamond of 5 in the accent, 50 from line to line, 52 from the edge to the
  last. Under them the mist in the theme's own fog, a dark halo and a glow of its accent round each letter.
- **Screen frame** (`.ui-frame`, `uiFrameHtml`): round the whole map while it shows something else than it is: the players' view with its word, and,
  glow, what Reveal all or Hide all would leave.
- **Drop zone** (`.ui-dropzone`, `uiDropzoneHtml`): the surface that takes the files held over it, dashed, saying so; large over a window.
- **Split** (`.ui-split`): actions sharing a card's foot edge to edge, a line over them and between each two.
- **Floating bar** (`.ui-tools`, `uiToolsHtml`): a row of tools and fields on a surface of its own over the map, 6 inside: the toolbar, the row
  over it, a picked room's and effect's controls, the calibration's, a picked Campaign map's Open. `over` lies on a shadow by what it is
  for, `above` points down at it, `dense` closes to 2 round a button or two (a picked map's Open).
- **Breadcrumbs** (`.ui-crumbs`, `uiCrumbsHtml`; a step `.ui-crumb`): the way to what a free window shows, in its header. Each step is a button, the
  last the place itself; the middle folds into "…", whose menu lists it, and past that the first and the last end in an ellipsis.
- **Bar** (`.ui-bar`, `uiBarHtml`): a row of controls along a window's edge, 40 tall at least, 16 from its sides; a tick, how many it is about
  (`.cnt`, strong while it counts what is ticked), the controls, words at its right edge (`.end`);
  `head` with its line under it, `foot` over it. The fight table's foot, the Bestiary's and Spell Book's filters, the search's
  field and its keys, a fight copy's strip; rows: plate rows one under another (the links being imported).
- **List under a block** (`.ui-list`): a pane's list under its search. Its rows hold their words in the middle of 32, so the
  list overhangs the block's space by that air and keeps 12 after its last row; its first words stand nearer the block
  than its lines stand apart.
- **Window body** (`.ui-wbody`, `uiBodyHtml`): 16 inside on every side; a question's footer stands 16 under its text.
- **Menu divider** (`.ui-sep`): 1px of the line token across the menu, 4 above and below; `.v` stands upright the full height
  of a strip (a toolbar's divider). A sub-header over a group of rows, or a note alone in a menu, stands on the rows' words.
- **Pill** (`.ui-pill`, `uiPillHtml`): things joined in one outline, each built by `uiThingHtml`. Several stand in `.ui-pills` (`uiPillsHtml`), whose frame makes one thing of them (a Multiattack).
- **Popover** (`.ui-pop`, `uiPopHtml`): a surface of buttons and fields, 260 or 320 wide; its header, body and footer are the window's.
- **Add**: one look everywhere a list grows, the secondary button with the + icon and the word: Music,
  Sounds, Pictures, the Notes tree's New, an empty Campaign.
- **Empty state**: a title at 14, one line of text, the Add plate, the same in every library and on an empty Campaign
  (`.ui-empty`, `uiEmptyHtml`), 24 from what is above and below and 16 from the sides; every "nothing here" line wears
  it (an empty fight, Bestiary, a list's "none"). A search that finds nothing is `uiNoMatchHtml`: "Nothing matches" and, where there is
  something to do, one line of it.
- **Toast** (`.ui-toast`, `uiToastHtml`): text, a link action, close; bottom centre with a timer line, 12 over the toolbar or the row open over it, left of an open pane. A toast is one line; a title with
  its text is a callout. A first-time hint is a callout with its arrow.
- **Message** (`.ui-message`, `uiMessageHtml`): a title at 16, its text at 12, one primary button, centred. The splash's error; over, on the dark over a picture (the TV is waited
  for); large, over the map while there is none.
- **Rename in place** (`.ui-field.name`, `uiNameEdit`): one look, the name plate's edit ring (`--g-field` with a 1.5px inset
  `--b-icon`). A name on the Campaign keeps its own plate and takes the ring (`uiEditHere`).

A component is made for a role, and a role is met in many places. One that a single screen uses says here why it is no one-off
(a screen: a pane of the dock, a block of `index.html`, a script); the test refuses one with no row, and a row whose component has
come into use elsewhere:

| One place | Why |
|---|---|
| Colour picker | only the grid's colour is free to choose; everywhere else a colour comes from the system. The next colour a DM picks takes it |
| Dock | the app has one edge its places stand on |
| Rail square | a button of that one dock, for each of the app's places |
| Mention | only a note takes links, and every note is one editor |
| Tooltip | what a mention under the pointer is; a button says its name through the system's own `title` |
| Screen | there is one TV |
| Turn order | the TV shows one fight |
| Split | only a floor plan has two actions of equal weight in its card's foot |
| Switch row label | the words of a Switch row, which other screens draw through `uiSwitchRowHtml` |

## Motion

Every surface that opens and closes moves by its kind, through `motion.js` and nothing else; the values are the
`--m-*` tokens in `base.css`, which the test holds to these tables. `test/designSystem.test.js` also reads the
Motion, Curve, Loop and Exempt tables, and fails any `transition` or `animation` in a stylesheet that is not on a
token, a Loop or an Exempt selector, and any `.animate(`, `style.transition` or `style.animation`
in `src/` outside `motion.js`, `player/playerMap.js` (the Player's scene cover) and `scenes/sceneDelete.js` (the undo
timer bar).

| Motion | In | Out | From | How |
|---|---|---|---|---|
| `menu` | `90ms` | `60ms` | what was pressed or right-clicked | there at once, no fade in: grows from scale .96 at the point nearest its trigger; fades out to .98 |
| `popup` | `90ms` | `60ms` | its anchor (a room, an effect, a control) | there at once, no fade in: 6px toward its anchor and .96; fades out half that |
| `window` | `150ms` | `100ms` | its rail button or opener | 20px toward the trigger and .96, from the window's point nearest it; leaves the same way, and the trigger glows once |
| `pane` | `150ms` | `100ms` | the rail | slides 20px from the rail's side, no scale |
| `pane-switch` | `90ms` | | | the content fades in; the pane does not move |
| `dialog` | `150ms` | `100ms` | the centre | .96 from the centre, the backdrop darkening on the same time; leaves to .98 |
| `toast` | `150ms` | `100ms` | the bottom | rises 12px; leaves 6px |
| `layer` | `60ms` | `40ms` | the whole screen | the Campaign: a full-screen layer, fades in at once over the map and out the same way; its camera flies on its own |
| `bar` | `90ms` | `60ms` | the toolbar | a row over the toolbar (the brush, effects, door and edit rows): there at once, rises 6px out of the toolbar; goes back down |
| `list` | `150ms` | | | a row glides to its new place on `--m-move` |
| `hover` | `100ms` | | | a colour or background change under the pointer |
| `press` | `40ms` | `150ms` | the pointer | a control held under the pointer shrinks on `--m-enter` to `--m-press-scale` (.97), a small one to `--m-press-scale-small` (.92), and eases back on `--m-move`; never from the keyboard, never while disabled |
| `still` | | | | what never opens or closes: the rail, bars, the minimap, rows of controls |

| Curve | Value | Use |
|---|---|---|
| `--m-enter` | `cubic-bezier(0, 0, 0, 1)` | everything that opens: starts at once, settles softly |
| `--m-move` | `cubic-bezier(0, 0, .2, 1)` | everything that closes, and what starts and ends on screen (a row, a progress bar): starts at once, since a slow start reads as lag |
| `opacity` | `linear` in, `--m-move` out | on its own track; on the way in it is done by a third of the movement, on the way out it fades on the same curve |

The rules:

- **Five times and three shifts, no more**: 40, 60, 90, 100 and 150ms; 6, 12 and 20px. A new motion takes one of them.
- **A surface comes from its trigger and leaves to it.** Opened from code with no trigger, a window comes from its
  rail button and anything else from the centre.
- **Exit is about two thirds of enter.** Opacity is done by a third of the movement on the way in, so nothing hangs
  see-through over the map.
- **Never from scale 0, and no bounce or spring anywhere**: nothing here has momentum.
- **Interruptible.** Closed while opening, a surface turns back from where it stands; a reopen cancels a pending
  hide, and the surface stays open.
- **Open state flips at the press; only the picture lingers.** Code asks `motionOpen(el)`, never `hidden` or
  `style.display`, and a leaving surface takes no clicks.
- **What never moves**: the hover colour (it changes, at 100ms), a drag under the pointer, typing, the map and its
  fog, a scene switch, the TV and the Player.
- **Measured from the press, every time.** A surface is fully seen within its fade plus 50ms of the press (a menu, popup or
  bar, which do not fade, within 50ms), and at rest within its entry plus 50ms.
- **A new surface takes its kind.** A surface no kind fits is a decision for this file.
- **What presses**: the Primary, Secondary, Tertiary and Destructive buttons and a labelled Tool (`.ui-tool.labeled`)
  at .97; the Icon button, the Well item, the Tool and the rail button (`.rail-btn`) at .92. Rows, menu rows, fields and
  the switch, the checkbox, the slider and the swatch never press. The pressed colour is the States table's, unchanged; the shrink rides the `scale`
  property, so a control's own `transform` is left alone (`base.css`, "Press").

| Loop | Keyframes | What |
|---|---|---|
| Spinner | `uiSpin` | something is being read or waited for (`.ui-spin`, one 14 ring) |
| Pulses | `tvPulse` | a live dot |
| Breathe | `tvBreathe` | the minimap while the TV is live |
| Bob | `wpBob` | the party marker on the Campaign |
| Music bars | `plBar` | the player's level bars |
| Search bar | `srSlide` | the search reading maps |
| Hint blink | `hintcallBlink` | the control a hint points at, three times |
| Column blink | `headBlink` | a sorting column title as its rows fall out of order, three times |
| Mode frame | none: a canvas, modeFrame.js | the clouds drifting and the stars twinkling round the row while it wears the mode frame |

| Exempt | Selectors | Why |
|---|---|---|
| Scene cover and switch | `#scene-fade` `#dm-switch-veil` | the map's own tuned motion |
| TV picture | `#tv-picture` | the TV's |
| Campaign cards | `.wm-card` `.wm-fc` `.wm-lm` | the Campaign's own glide |
| Party marker | `.wp-here` `.wmist-hole` | its glide and the mist hole that follows it |
| Minimap | `#minimap-canvas` | the minimap's own dimming |
| Switch knob | `.ui-switch` | the knob slides as everywhere else |
| Chevrons | `.ui-chev` | a fold's chevron turns |
| Column frame | `.ui-pic.pick::after` | the toolbar's column highlight |

## Texts

What the app says, in English and in Russian alike; `test/texts.test.js` holds the marks, the titles of failures and the sizes.

- **Button**: a verb, and what it acts on where that is not plain ("Import", "Delete map"). Sentence case, no full stop; "…" at the end
  only before a file window.
- **Title**: sentence case, no full stop. A window is named by what it holds; a question asks about the act itself ("Reveal the whole
  map?") and its button repeats the verb.
- **Failure** (`uiFailed`): the title is what could not be done, always "The map could not be opened", «Не удалось открыть карту»; under it why
  or what to do now, and last what the system answered. A refused save of the DM's data is `uiSaveFailed`, one title a kind.
- **Nothing to show**: a search says "Nothing matches"; a list with nothing yet says so ("No music yet"), what goes there, and holds the
  button that adds it.
- **Undo before a question**: what can be undone is done at once, and a toast offers Undo; what goes to the Trash
  says so through `uiTrashed`, and stays where it was with a message when the disk refuses (`uiTrashRefused`). A question stands only before what cannot be, or
  what the players would see at once.
- **Marks**: “ ” round a name, « » in Russian; the straight '; the one sign …; a dash is " - ", and – stands only between two numbers.
- **Numbers**: a space before the unit; a file's size through `formatBytes`, a count through `t.plural`; Russian takes the decimal comma.

## Behaviour

How a shared part answers a press, a key and the wheel, the same on every screen. Each rule carries its id. The catalog's
pages of the field, the common controls, the menu, the pop-out, the toast, the veil, the free window, the resize handle, the rail
square and the list row show theirs live
(`tools/catalog/behaviour.js`), and `node tools/behaviour-check.js` performs them there; the `esc` and `keys` rules are held in
the app.

Fields (`field.js`; the markup is `controls.js`'s: `uiFieldHtml`, `uiSearchHtml`, `uiTextHtml`, `uiEditHtml`, a cell's `input`).
Enter, Esc, Tab and a press elsewhere do one thing: what was typed stays, is saved once, and the field lets the keys go. Nothing
puts an old value back; Ctrl+Z does, where the screen has one. The screen says what saving means and reads no key:
`uiFieldWire`, `uiSearchWire`, `uiNumberWire`, `uiScrubWire`. Focus is the field's own line: 1px blue in a field and a long text,
2px in a cell, none in a title:

- `field.esc`: Esc keeps what was typed and leaves the field; the window stays, and the next Esc is the window's.
- `field.enter`: Enter does the same. In a long text it starts a new line; in a search it does the search's own act, or nothing.
- `field.elsewhere`: a press elsewhere does the same, and also does what it lands on.
- `field.range`: a number past its range becomes the nearest end; an emptied one goes back to what it was.
- `field.drag`: the arrow beside a number changes it, up to the right.
- `field.search`: a search left by Esc keeps its words and its results.
- `keys.typing`: no shortcut fires while a field is typed in. `uiTyping` is the one test, on every screen; a slider or a tick box
  is no field, so shortcuts work after one was dragged.
- `keys.lists`: a list driven by typing (`@`, `/`, names to pick; `uiTypeListOpen`) has its keys first, and Esc puts away the list
  alone.
- `keys.kept`: closing the app or a window and switching a map save the field the caret is still in (`uiFieldSettle`).

Common controls (`controls.js`, one wire each; the picker's is `colorPicker.js`). A press, a key and a drag say one thing to the
screen, which applies and saves it at once: nothing waits for the release or for the focus to leave. The keys work while the control
has the focus, which a press gives it too, and the focus ring is the knob's or the box's own. Over the map Space is Send to the TV whatever has the focus (`input.js`), so there Enter presses. A greyed one (`uiDisable`) says why
and answers neither a press nor a key:

- `switch.press`: a press on a switch turns it. `uiSwitchWire` takes the switch or its row.
- `switch.label`: a press on the words of its row does the same.
- `switch.keys`: Enter turns the switch that has the focus.
- `switch.off`: a greyed switch stays as it was, whatever is pressed.
- `tick.press`: a press on a checkbox ticks it; in a table it leaves the row's page shut.
- `tick.label`: where a list is only for ticking, a press anywhere on the row does the same.
- `tick.keys`: Space ticks the one that has the focus, and the focus stays on it when its list is drawn again.
- `tick.all`: the box over a list ticks all of it; with anything ticked it clears, and with a part ticked it shows a dash.
- `slider.track`: a press on the track brings the knob under the pointer.
- `slider.drag`: the value follows the drag as it goes, and stops at the ends.
- `slider.keys`: the arrows move it one step, Home and End to its ends.
- `slider.free`: a letter pressed after a slider was used is still the map's shortcut (`uiTyping`).
- `slider.off`: a greyed slider stays as it was, dragged or by key.
- `swatch.press`: a press on a colour takes it and moves the ring to it.
- `swatch.keys`: Enter takes the one that has the focus.
- `swatch.any`: the last one opens the picker, and wears the ring while the colour is none of the ready ones.
- `picker.drag`: the point in the square follows the pointer and stops at its edges, and the colour with it.
- `picker.keys`: the arrows move the point one step.
- `picker.hue`: the hue strip changes the hue and leaves the point where it is.
- `picker.code`: a typed code sets the square and the strip; one that is no colour goes back to what it was.
- `scroll.drag`: the bar dragged scrolls what it stands by.
- `scroll.track`: a press on the bar's track moves by a page.

Windows over a veil (`uiVeilOpen` and `uiVeilShut` in `menu.js`): a question, What's new, Help, TV setup, module text, the music
download, the search, a map being saved. It takes the keys as it opens, moves out of what opened it and back, and keeps no
place of its own: it stands in the middle every time. A map being saved waits for the work and answers neither Esc nor a press
beside it:

- `veil.esc`: Esc closes only the window opened last.
- `veil.out`: a press on the dark closes it too, and does nothing else.
- `veil.close`: so does its close button.
- `veil.keys`: no key reaches the map under it, and Tab goes round inside it, as in a menu.
- `veil.again`: the key that opened it closes it (`?` Help, Ctrl+F the search), as M does the Campaign and E Effects.
- `esc.veil`: the same Esc in the app. The music download drops its ticks first; a press on the dark closes it at once.
- `esc.search`: the Ctrl+F search closes whole on one Esc, its field included, as a menu with a field does: both open with the
  caret in it.

Menus and lists (`uiMenuOpen`, `uiSurfaceOpen` in `menu.js`). A pop-out that holds content the DM scrolls (`wheel: false`) closes the
same on Esc, a press outside and its button; the wheel leaves it open, the press also does what it lands on, and other keys
still reach the map:

- `menu.out`: a press outside closes only the menu. On the map or the Campaign it does nothing else, and the pick stays.
- `menu.esc`: Esc closes only the menu on top, with the field in it. In a pop-out a field being typed in is left first.
- `menu.wheel`: the wheel outside closes the menu, and the same turn scrolls what is under it.
- `menu.again`: a second press on the button that opened it closes it, and it does not open again.
- `menu.keys`: no key reaches the map or the Campaign while a menu is open, and the menu stays.
- `menu.pick`: a press on a row closes the menu and does what the row says. In the Bestiary and the Spell Book the window keeps the keys, so the
  next Esc is its own.
- `pop.esc`: Esc closes a pop-out.
- `pop.out`: a press outside closes it and does what it lands on.
- `pop.wheel`: the wheel outside leaves it open.
- `pop.close`: its close button shuts it, and so does a second press on what opened it.

Toasts (`toastPlace` in `confirmDialog.js`; a first-time hint is placed by `hints.js`). A toast never takes the focus and hears no
Esc, except the floor plan's while the focus is in it:

- `toast.stand`: a toast stands over the toolbar and over the row open above it, and moves up as a row opens under it.
- `toast.dock`: it stands left of the dock and of the pane open in it, moving as the pane opens and shuts.
- `toast.close`: its close button puts it away.
- `toast.keys`: a press on one of its buttons gives the keys back to the map at once, while the toast is still leaving.
- `toast.hint`: it stands over a first-time hint, which points at its button and cannot give way, and stays there until the tools next move.
- `toast.card`: it stands beside the minimap's card, and over it where there is no room beside.
- `toast.window`: it leaves the foot of a window over a veil free: it stands in the strip under the window while that is open, and over the foot when the strip is too low for all that is up.

Resize handles (`fwEdge` in `freeWindow.js`): one drag for the dock, a list, a table's column, two maps and a window. What it moves
follows the pointer, stops at its least and most, and is kept at the release:

- `edge.list`: a list's edge changes its width, never under its least.
- `edge.window`: a window's corner changes its size, and stops 8 inside the app.
- `edge.kept`: a window shut and opened again has the size and the place it was left with; after a restart too.

Free windows (`FreeWindow` in `freeWindow.js`). Each keeps its place and size under its own key in this computer's storage:

- `window.front`: the window last opened, asked to show something or pressed is in front.
- `window.edge`: a window stops 8 from every edge of the app and from the rail, during the drag too.
- `window.crumb`: a step of the breadcrumbs opens its own page; the steps folded into "…" are in its menu.
- `window.back`: Alt+Left opens the page looked at before, whatever in the window has the keys, its text included. A press on
  a blank part of Notes leaves the keys with the map.
- `window.forward`: Alt+Right returns to the page Back left. On a Mac both stay a word's step in text.
- `window.raise`, `window.shut`, `window.open`: its rail button, below.

A free window's rail button (`fwWanted`):

- `rail.raise`: it brings the window up while another one covers part of it.
- `rail.shut`: it shuts the window when the window is in full view.
- `rail.open`: it opens a shut window where the window stood, over the others.

Keys. A window gives `fwEscape` (`freeWindow.js`) its one step back. A new free window needs its steps decided here first. What is no
window (a drawing, a tool, a pick, a mode) is a step of the one order, `UI_ESC_ORDER` in `escape.js`: a screen says what it can put
down (`uiEscSteps`) and never which goes first. The window last used stands there too, ahead of the Campaign, since Esc from the map closes it. The TV's pages have no
controls and none of this: there Esc only leaves full screen. With two maps a key for the picked column's own pick or view reaches
it from the DM window too (`paneEditRowKey`):

- `esc.order`: one Esc puts down one thing, the nearest first, and with two maps the bar shows what the column holds then: the rows ticked in the list in use, the grid's fitting, the picture on the TV, an effect armed at a size,
  a line half drawn, a tool armed for one use (the door, a split of the picked), the pick a level at a time, the tool, Effects mode, the window last used.
- `esc.window`: with nothing picked or in hand, Esc on the map or the Campaign steps back the window opened or pressed last
  (`fwCloseTop`): Notes, the Bestiary, the Spell Book, the fight table, the dock's pane.
- `esc.campaign`: on the Campaign the same: a road ends as far as it was drawn and a group's outline goes, then the tool, then the pick,
  then the window last used, then the Campaign closes onto the open map.

- `esc.notes`: Esc leaves the field being typed in, then shuts Notes.
- `esc.bestiary`, `esc.spells`: Esc steps back one thing a press (the import, the picks, editing), then shuts the
  window with its page.
- `esc.fight`: Esc leaves the cell, then drops the picked row, then shuts the fight table, one a press.
- `keys.backspace`: Delete or Backspace off the text deletes nothing while a page is being edited.

Look-alikes: one thing the DM does has one answer on every screen. `tools/rig/scenarios/twins.js` gives every member of a group the
same presses in the app; a member that answers otherwise stands there with its reason:

- `twins.lists`: a right click anywhere on a control with a chevron opens its list, as a press on the chevron does (`_uiRight`).
- `twins.tools`, `twins.rest`: a second press on the tool in hand, or on its key, puts it down; Brush or Room pressed in Effects leaves the mode with that tool.
- `twins.windows`: a window or a pane opens with the keys left to the map and no caret in its search, its close names Esc, and Esc
  on the map shuts it. A press in a window gives it the keys, and it keeps them when a redraw takes the
  pressed control away (`fwKeepKeys`).
- `twins.keys`: the key that opened something closes it: Ctrl+F, `?`, M, E.
- `twins.arrows`: Up and Down walk the rows of any menu, Enter presses the lit one, Right and Left open and shut a submenu.
- `twins.reach`: Ctrl+F and `?` work with the keys in any window (`fwEscape`).
- `twins.drags`: Esc in a drag takes the drag back and does nothing else (`uiPull`; a drag of its own says so to `uiDragWire`).
- `twins.outside`: a row dropped outside its list stays where it was.
- `twins.finish`: Enter and a double-click finish a shape drawn point by point; Delete takes its last point back.
- `twins.points`: a right click on a point of an open shape offers Delete point; Enter opens the points of what is picked.
- `twins.undo`: Ctrl+Z takes back every setting of the map, Time of day, Weather and Room names too.
- `twins.pages`: a press on a row opens its page and drops the ticks; on the open row it changes nothing.
- `twins.menus`: a right click on a row opens its menu, Delete last with its key.
- `twins.picks`: Ctrl+click picks several rows.
- `twins.renames`: Ctrl+R opens the name of the row under the pointer.
- `twins.numbers`: a number takes no letters: the field goes back to what it was.
- `twins.deletes`: Delete takes what is picked with no question; Ctrl+Z brings it back, out of the Trash too, and so does the toast.

Rename in place (`uiNameEdit`; a list's row through `libEditName`, `libraryList.js`):

- `row.enter`: Enter keeps the new name.
- `row.elsewhere`: a press elsewhere keeps it too.
- `row.esc`: Esc keeps it too, and nothing else closes or loses its pick.
- `row.empty`: an emptied name keeps the old one.
- `row.delete`: Delete and Backspace edit only the text.

**Nothing in `src/` closes a surface on its own.** A new Esc handler, or a press listener on the document or the window that
closes something, is one of the shared parts above or a decision for this file.

## Held by

`test/designSystem.test.js` reads the code: a look written outside `components.css`, or an element made without a component,
is refused. `npm run rig -- coverage` opens every surface and judges what stands on it by default-deny:
an element that paints or takes input is a component of the tables above, a part of one, content (the list in
`tools/coverage/registry.js`) or a violation. `node tools/coverage.js` reports the violations, the surfaces nobody opened, where
each component is used and, per surface, the controls no check operates. **A new control gets its row in
`tools/rig/scenarios/controls.js`**: where it is, the real input, what the DM then sees; one no row can press goes in `left` with its reason.

Every rule here is held by a check, never by care. Each cell names a file and a phrase in it; the test fails a row
whose file or phrase is gone, and a row with no check. An accepted gap names the decision that accepts it.

| Rule | Held by |
|---|---|
| Colours from tokens | `test/designSystem.test.js` "colours:" |
| Radii from the Radius table | `test/designSystem.test.js` "radii:" |
| One value changed in one place reaches every button, or every word | `tools/behaviour-check.js` "'token.radius'" `tools/behaviour-check.js` "'token.font'" `test/designSystem.test.js` "names no font of its own in a script" |
| Control heights from the Height table | `test/designSystem.test.js` "heights:" |
| Text sizes and roles from the Style table | `test/designSystem.test.js` "fontSizes:" `test/designSystem.test.js` "roles:" `test/designSystem.test.js` "text:" `tools/rig/look.js` "text off the Style table" |
| One text style is one value | `test/designSystem.test.js` "takes every font from a Style value" |
| Space from the Gap table, components and molecules | `test/designSystem.test.js` "gaps:" `test/designSystem.test.js` "margins:" `test/designSystem.test.js` "padding:" `tools/rig/lib.js` "function listSweep" |
| Every space, height and radius is one token | `test/designSystem.test.js` "takes every space, height and radius from a token" `test/designSystem.test.js` "function tokenTableFaults" |
| A padding is one or two values; a plateless control overhangs | `test/designSystem.test.js` "pads every part with one or two values" |
| No space from an empty spacer or a text-indent | `test/designSystem.test.js` "builds no space from an empty spacer" |
| A sub-header in a Labelled, 6 from what it names | `test/designSystem.test.js` "function subScan" `tools/rig/look.js` "sub-header outside a Labelled" |
| A component is drawn in components.css alone | `test/designSystem.test.js` "function ownedScan" `test/designSystem.test.js` "function coClassScan" `test/designSystem.test.js` "function scriptStyleScan" |
| Every element that paints or takes input is a component | `test/designSystem.test.js` "writes no look outside components.css" `test/designSystem.test.js` "makes no painted or pressed element without a component" `tools/rig/scenarios/coverage.js` "kinds of element are no component" |
| A component used in one place says why | `test/designSystem.test.js` "writes a reason for each component one screen alone uses" |
| Nothing is drawn as a control it is not | `tools/coverage/judge.js` "fake control" |
| Every button and field is a component | `test/designSystem.test.js` "function buttonScan" `tools/rig/look.js` "button with no component" |
| One row, one centre line | `tools/board-check.js` "alignSweep" `tools/board-check.js` "inkSweep" `test/designSystem.test.js` "function nudgeScan" |
| Each level is a visible step | `test/designSystem.test.js` "function headingStepFaults" `tools/board-check.js` "headingSweep" |
| No capitals, no coloured stripe on the left | `test/designSystem.test.js` "uppercase:" `test/designSystem.test.js` "borderLeft:" |
| Five motion times, three shifts | `test/designSystem.test.js` "function motionStepFaults" |
| Motion on the tokens | `test/designSystem.test.js` "motion:" `test/designSystem.test.js` "function motionInScripts" |
| Motion timing on live screens | `axiom:evermist/testing-and-the-rig` "Accepted gaps" |
| A surface stands off the window's edge | `tools/rig/look.js` "surface at the window edge" `axiom:evermist/testing-and-the-rig` "Accepted gaps" |
| Hover and pressed: contrast, plates, states, the keyboard row, peek parts, no shift | `tools/board-check.js` "stateSweep" `tools/rig/states.js` "keyboard row" `tools/rig/states.js` "shows with the pointer off its row" |
| Contrast of the token pairs | `test/designSystem.test.js` "function contrastFaults" |
| No text cut, no control covered | `tools/rig/look.js` "text cut" `tools/rig/look.js` "control covered" |
| Every icon from icons.js, each thing drawn once, round lines | `test/designSystem.test.js` "draws every icon from icons.js" `test/designSystem.test.js` "draws each thing once" `tools/rig/look.js` "icon outside the set" |
| Icon sizes from the Icon size table, one line width | `test/designSystem.test.js` "sizes every icon from the Icon size table" `tools/rig/look.js` "icon off its size" |
| Contrast of text on a screen's real ground | `tools/rig/look.js` "text on its ground" |
| How a menu closes and keeps the keys | `tools/behaviour-check.js` "'menu.out'" `tools/behaviour-check.js` "'menu.esc'" `tools/behaviour-check.js` "'menu.wheel'" `tools/behaviour-check.js` "'menu.again'" `tools/behaviour-check.js` "'menu.keys'" `tools/behaviour-check.js` "'menu.pick'" |
| How a window over a veil closes and holds the keys | `tools/behaviour-check.js` "'veil.esc'" `tools/behaviour-check.js` "'veil.out'" `tools/behaviour-check.js` "'veil.close'" `tools/behaviour-check.js` "'veil.keys'" `tools/behaviour-check.js` "'veil.again'" |
| How a pop-out closes | `tools/behaviour-check.js` "'pop.esc'" `tools/behaviour-check.js` "'pop.out'" `tools/behaviour-check.js` "'pop.wheel'" `tools/behaviour-check.js` "'pop.close'" |
| A toast over the toolbar and left of the dock | `tools/behaviour-check.js` "'toast.stand'" `tools/behaviour-check.js` "'toast.dock'" `tools/behaviour-check.js` "'toast.close'" `tools/behaviour-check.js` "'toast.keys'" `tools/behaviour-check.js` "'toast.hint'" `tools/behaviour-check.js` "'toast.card'" `tools/behaviour-check.js` "'toast.window'" |
| What a resize handle changes and keeps | `tools/behaviour-check.js` "'edge.list'" `tools/behaviour-check.js` "'edge.window'" `tools/behaviour-check.js` "'edge.kept'" |
| A free window's front, edges and history | `tools/behaviour-check.js` "'window.front'" `tools/behaviour-check.js` "'window.edge'" `tools/behaviour-check.js` "'window.crumb'" `tools/behaviour-check.js` "'window.back'" `tools/behaviour-check.js` "'window.forward'" |
| A free window's rail button | `tools/behaviour-check.js` "'window.raise'" `tools/behaviour-check.js` "'window.shut'" `tools/behaviour-check.js` "'window.open'" `tools/behaviour-check.js` "'rail.raise'" `tools/behaviour-check.js` "'rail.shut'" `tools/behaviour-check.js` "'rail.open'" |
| What a field does with a key | `tools/behaviour-check.js` "'field.esc'" `tools/behaviour-check.js` "'field.enter'" `tools/behaviour-check.js` "'field.elsewhere'" `tools/behaviour-check.js` "'field.range'" `tools/behaviour-check.js` "'field.drag'" `tools/behaviour-check.js` "'field.search'" |
| What a switch, a checkbox, a slider, a swatch, the colour picker and a scrollbar answer | `tools/behaviour-check.js` "'switch.press'" `tools/behaviour-check.js` "'switch.label'" `tools/behaviour-check.js` "'switch.keys'" `tools/behaviour-check.js` "'switch.off'" `tools/behaviour-check.js` "'tick.press'" `tools/behaviour-check.js` "'tick.label'" `tools/behaviour-check.js` "'tick.keys'" `tools/behaviour-check.js` "'tick.all'" `tools/behaviour-check.js` "'slider.track'" `tools/behaviour-check.js` "'slider.drag'" `tools/behaviour-check.js` "'slider.keys'" `tools/behaviour-check.js` "'slider.free'" `tools/behaviour-check.js` "'slider.off'" `tools/behaviour-check.js` "'swatch.press'" `tools/behaviour-check.js` "'swatch.keys'" `tools/behaviour-check.js` "'swatch.any'" `tools/behaviour-check.js` "'picker.drag'" `tools/behaviour-check.js` "'picker.keys'" `tools/behaviour-check.js` "'picker.hue'" `tools/behaviour-check.js` "'picker.code'" `tools/behaviour-check.js` "'scroll.drag'" `tools/behaviour-check.js` "'scroll.track'" |
| One wording of failures, marks and sizes | `test/texts.test.js` "titles a failure by what could not be done" `test/texts.test.js` "writes one kind of quote" `test/texts.test.js` "says a size in the interface" |
| One search, and a refused save told | `test/find.test.js` "no list compares names by hand" `test/houseRules.test.js` "reports a failed save of the DM" |
| `index.html` holds the markup the functions make | `test/designSystem.test.js` "holds in index.html the markup its function makes" |
| One scrollbar | `test/designSystem.test.js` "draws the scrollbar in components.css alone" |
| Typing keeps the shortcuts off, a list its keys, and nothing typed is lost | `tools/rig/scenarios/blockers/prep.js` "keys.typing" `tools/rig/scenarios/blockers/prep.js` "keys.lists" `tools/rig/scenarios/blockers/keeps-work.js` "keys.kept" |
| One closing order over a veil | `tools/rig/scenarios/blockers/prep.js` "esc.veil" `tools/rig/scenarios/blockers/prep.js` "esc.search" |
| Esc from the map shuts the window last used | `tools/rig/scenarios/blockers/prep.js` "esc.window" `tools/rig/scenarios/twins.js` "order: {" |
| One order for what Esc puts down on the map and the Campaign | `test/escape.test.js` "takes the nearest first over every screen that has the key" `tools/rig/scenarios/blockers/prep.js` "esc.order" `tools/rig/scenarios/blockers/table-session.js` "esc.order" `tools/rig/scenarios/blockers/prep.js` "esc.campaign" |
| Esc in each window, after a pick in its menu too, Backspace beside an edited page | `tools/rig/scenarios/blockers/prep.js` "esc.notes" `tools/rig/scenarios/blockers/prep.js` "esc.bestiary" `tools/rig/scenarios/blockers/prep.js` "esc.spells" `tools/rig/scenarios/blockers/prep.js` "esc.fight" `tools/rig/scenarios/blockers/prep.js` "keys.backspace" |
| Look-alikes answer alike | `tools/rig/scenarios/twins.js` "twins.lists" `tools/rig/scenarios/twins.js` "twins.tools" `tools/rig/scenarios/twins.js` "twins.windows" `tools/rig/scenarios/twins.js` "twins.keys" `tools/rig/scenarios/twins.js` "twins.menus" `tools/rig/scenarios/twins.js` "twins.rest" `tools/rig/scenarios/twins.js` "twins.arrows" `tools/rig/scenarios/twins.js` "twins.reach" `tools/rig/scenarios/twins.js` "twins.drags" `tools/rig/scenarios/twins.js` "twins.outside" `tools/rig/scenarios/twins.js` "twins.finish" `tools/rig/scenarios/twins.js` "twins.points" `tools/rig/scenarios/twins.js` "twins.undo" `tools/rig/scenarios/twins.js` "twins.pages" `tools/rig/scenarios/twins.js` "twins.picks" `tools/rig/scenarios/twins.js` "twins.renames" `tools/rig/scenarios/twins.js` "twins.numbers" `tools/rig/scenarios/twins.js` "twins.deletes" |
| Rename in place | `tools/behaviour-check.js` "'row.enter'" `tools/behaviour-check.js` "'row.elsewhere'" `tools/behaviour-check.js` "'row.esc'" `tools/behaviour-check.js` "'row.empty'" `tools/behaviour-check.js` "'row.delete'" |
| Every closing in the shared modules, every rule with its check | `test/designSystem.test.js` "function closingScan" `test/catalog.test.js` "performs every rule of the Behaviour section" |
| Menus, footers, disabled tooltips and pills built only by their builders | `test/designSystem.test.js` "builds menus, footers, things and pills only by their builders" `tools/rig/look.js` "disabled with no why" `tools/rig/look.js` "destructive row not last" `tools/rig/look.js` "footer main button" |

## Building a screen

1. Name each element by its role: action, choice, field, thing, indicator, surface.
2. Take that role's atom. If none fits, stop: that is a decision for this file.
3. For an action, pick a tier; one primary per area of the screen.
4. Take states from the state table and values only from the tokens.
5. A repeated set of atoms is a molecule; take it whole.
6. What opens, closes, moves or is renamed takes the shared part of "Behaviour": `uiEscSteps` for what Esc puts down, `uiMenuOpen` for a menu, `uiSurfaceOpen` for a
   pop-out, `FreeWindow` for a window, `uiOverHtml` with `uiVeilOpen` for one over a veil, `fwEdge` for a handle that resizes, `uiFieldWire` for a field, `uiNameEdit` for a name, `uiSwitchWire`, `uiSliderWire`, `uiSwatchesWire` and `uiPickerWire` for a control. Never write its Esc, outside press, drag or front order again.
7. A new or changed rule of behaviour lands in one change: its line under "Behaviour", its row in "Held by", its entry in
   `tools/catalog/behaviour.js` with what the stage tells (`tools/catalog/stage.js`), and its steps in
   `tools/behaviour-check.js`, seen red once on a broken copy. A rule only the app can show is a check in the `prep` blocker or in
   `twins.js`.
8. A new control joins its group in `tools/rig/scenarios/twins.js` (what opens a list, takes a tool, opens a window, stands in a
   list), which gives the whole group the same presses; one that must answer otherwise stands in `apart` with its reason.
