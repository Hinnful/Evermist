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
Outside, Text, Motion, Curve, Loop, Exempt, Icon size or Icon exempt, so each list lives here once. `test/designSystem.allow.json` holds what the CSS may still
break, counted per file (and per atom for an owned property outside `components.css`), with the `<button>`s still made
without a component and the few-pixel nudges; a count may only shrink, and a new entry is a decision for this file.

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
its plate, `.ui-status.over`) and the L or R on a Campaign card a column holds (`.wm-card[data-col]::after`). None draws
a line or a shadow of its own.

**Outside the system: the switch, the checkbox, the colour swatch, the slider and the scrollbar.** Everyone knows
them from other programs; the system does not redraw them and the shape, colour and radius rules skip their
selectors (the Outside table). A yes/no is always the switch, never a two-item well.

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
| Enemy and ally | `--enemy` `--enemy-tint` `--enemy-tint-h` `--ally` `--ally-tint` | `.side-enemy` `.side-ally` `[data-side="enemy"]` `[data-side="ally"]`; a note's link to a fight or a creature (`.ne .mn[data-kind]`) |
| Fog clouds (Reveal green, Half teal, Hide purple) | `--cloud-reveal` `--cloud-half` `--cloud-hide`, each with `-tint`, Reveal and Hide with `-glow` | `[data-dir="reveal"]` `[data-dir="half"]` `[data-dir="shroud"]` `#fp-frame[data-kind` |
| Damage types | set per type in JS as `--c` | `.ui-thing.dmg` |
| Recharge | `--recharge` | `.ui-thing.recharge` |
| Effect material | set per material in JS as `--c`, the effect picker's rows only | `#mat-pal .ui-ic` |
| Mode frame (Effects magenta, Edit blue) | `--frame-fx` `--frame-edit` | `#context-row.mf-fx` `#context-row.mf-edit` |
| Slot crystal | `--crystal` `--crystal-top` `--crystal-off` | `.sp-pp` |
| Brand mark (the About mark, the splash's word and its capital line, tracked; the text and space checks skip it) | `--brand-word-font` `--brand-word-track` `--brand-tag-track` | `.about-mark` `#wordmark` `#tagline` |

A change of hue is not on the table: the palette is unified and lifted for contrast, never recoloured.

## Scales

Heights bind the selectors the atom registry names; a layout size (a pane, a list, a canvas) is free. Type sizes
and gaps bind every rule in every stylesheet. **Every space, height and radius is one token**: a gap, padding, margin
or radius anywhere, and an atom's height, is `var(--sp-…)`, `var(--h-…)` or `var(--rad-…)` from the Token column, a
negative one `calc(-1 * var(--sp-…))`, so changing one is one line in `base.css`. Only zero, a 1px hairline, a drawing's
own size inside an icon or a pseudo-element, the Campaign's map-scaled sizes and text (`--wz` `--iz` `--gs` `--uz`, and
the name plate's `--plate-*` skin) and the layout sizes stay literal. The splash takes its card from the system; its word and capital line are the brand mark (the domain set).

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
| Tertiary button | `.ui-btn.tertiary` `.ui-btn.accent` | | | `.undo-btn` `.hintcall-ok` | accent (a toast's action), on-field |
| Destructive button | `.ui-btn.danger` | | | | solid (a delete question's last button) |
| Icon button | `.ui-btn.icon` | | | `.lib-more` `.pane-close` `.tv-ov` `.bp-x` `.bp-sx` `.bsw-ic` `.wm-bar-more` `.undo-x` | over (on a picture; faint and peek: the over-a-picture molecule), on-field |
| Link | `.ui-btn.link` | | | `.tv-lnk` | |
| Well | `.ui-well` | | | `.cp-seg` `.cp-tabs` `.fx-track` | tint (a mode or tool in hand, in the blue tint), dense (24, a row's action bar, 20 items), need (waits for an answer: the 2px blue ring) |
| Well item | `.ui-well-item` | | | `.cp-segtab` `.mode-btn` `.cp-iconbtn` `.fx-dir` | a fog cloud and Enemy / Ally keep their domain colours |
| Tool | `.ui-tool` | | | `.tool-btn` `.tb-toggle` `.tb-chev` `.rf-door` `.rf-sky` `.tb-labeled` | labeled (its word beside the icon), chev (the arrow that opens its list) |
| Field | `.ui-field` | | | `.sm-field` `.cp-field` `.tvs-field` `.sz-field` `.cp-chip` `.cp-chip-pre` `#mat-find` `#corner-field` `.rp-name` `#mat-pick` `#fxp-mat` `.mt-btn` | pick (a field you pick from), large (36, the search), title (a note's name), off, float (alone over the map, on its own shadow: a corner's radius), need (waits for an answer: the 2px blue ring); a `select`; `.ui-unit` is a prefix or unit inside |
| Number stepper | `.ui-stepper` | | | `.cp-stepper` `.dk-stepper` | |
| Menu | `.ui-menu` | | | `.ui-menu-pop` `.bs-pop` `#mat-pal` `.rp-mt-dd` `.ne-pop` | flush (a head and foot edge to edge), tint (the pick in the blue tint with a blue name, no check column) |
| Menu row | `.ui-menu-row` | | | `.bs-pop .o` `.rp-mt-opt` `#rp-mt-load` `.mt-tile` | two (a second line under the name) |
| List row | `.ui-row` | | | `.sm-row` `.mu-row` `.nw-row` `.sr-row` `.lg-row` `.cl-row` `.dk-file` `.dk-src` `.dk-link` `.ap` `.dk-trash-row` `.bs-q` `.tv-row2` | edge (a pane's list edge to edge), head (a group's heading: its own row below), plate (a source in a field), flush (a section's line that opens something), tree (the Notes tree, indented by `--depth`; sec, a section's title 12 under the rows before it), two (a second line), still (no hover), none (nothing loaded), err (a plate that failed), ink (in a window's or a note's padding, its words on the edge and its plate overhanging by 8); `.nm` `.mt` `.ic` are its name, meta and icon |
| List group heading | `.ui-row.head` | | `14` | `.lib-gh` `.cb-fold` | a group's heading, bold, at least 2px over its rows (the test and `board-check` hold the step); a library group shows no count; lined (its line under it: the fight table's Defeated line) |
| Table cell | `.ui-cell` `.bs-t td` `.bs-t th` | | | `.cb-cell` | nm, dim, head (a column's title; sort, lit in the blue tint while its rows are out of order), tick, field (a cell you type in; things, its value then things and the add square at its end), raised (initiative), wrap (things or a line that runs on), wide, ruled (a line on its right: the fight table's columns); the Bestiary's and Spell Book's rows (`.bs-t`) each draw a line under them; a defeated row's (`.gone`) cells dim |
| Window header | `.ui-whead` | `40` | | `.sm-whead` `.cb-head` `.bsw-head` `.nw-head` `.dk-head` | dock (its line drawn inside), list (a list's head beside a window's) |
| Window title | `.ui-wtitle` | | `16` | `.sm-wtitle` | two (a question that runs onto more lines in a dialog) |
| Window footer | `.ui-wfoot` | | | `.sm-wfoot` | dialog (a question's buttons, no line over them) |
| Section title | `.ui-stitle` | | `14` | `.aph` | |
| Sub-header | `.ui-sub` | | `11` | `.dk-sub` `.sm-sub` `.cb-pfsub` `.bs-and` | |
| Note | `.ui-note` | | `12` | | |
| Labelled | `.ui-labelled` | | | `.dk-blk` `.tvs-size` `.cb-pfgrp` `.bs-andgrp` | |
| Header row | `.ui-hrow` | | | `.dk-sh` | |
| Switch row | `.ui-swrow` | `28` | | `.dk-swrow` | |
| Switch row label | `.ui-swrow > span` | | `12` | `.dk-swrow > span` | |
| Thing | `.ui-thing` | | | `.cb-pill` `.cb-chip` `.bs-crb` `.cb-addcond` `.sp-sp` | warn (a condition), lift (to-hit), mute (a bonus action), dmg (a damage part in its type's colour; weapon, fainter), recharge, text (24, a spell in reading text; its name opens the Spell Book; layer, inside an entry being edited), done, miss (a spell the Spell Book lacks: dashed, as `.ui-pill.fb`), clip, add (the dashed square); `.ui-pill` joins several |
| Status word | `.ui-status` | | `11` | `.bs-new` | on, live, over (on a picture's dark plate: a Pictures tile on the TV) |
| Picture tile | `.ui-tile` | | | `.ga-th` | on (the pick: the 2px blue ring), live (on the TV: the green ring); no line at rest |
| Thing control | `.ui-thing-ctl` | | | `.sp-lv` | miss (a Pathfinder prepared spell the Spell Book lacks, as the Thing's) |
| Key | `.ui-key` | | | `kbd` | |
| Rail square | `.ui-rail` | `28` | | `.rail-btn` `.rail-ind` | free (a free window's button: open, only the dot) |
| Popover | `.ui-pop` | | | `.dk-pop` | wide (320) |
| Toast | `.ui-toast` | `40` | | `.sm-toast` `.hintcall` | solo, callout (a title over its text and the action; an arrow when it points at something), bare (a callout with no arrow: a note in the toast stack) |

| Outside | Selectors |
|---|---|
| Switch | `.dk-switch` |
| Checkbox | `.ui-tick` |
| Colour swatch | `.cp-swatch` `.dk-swatch` `.cp-hue` `.cp-alpha` `.cp-sv-canvas` `.cp-sv-cursor` |
| Slider | `.cp-slider` `.ev-slider` `input[type=range]` `input[type="range"]` |
| Scrollbar | `::-webkit-scrollbar` |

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

- **A chevron that ends a field or a well** stands as far from the right edge as from what sits before it: 6 padding
  past its own button, never the well's 2.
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
| Logos and the About mark | `.about-mark` `.dk-logo` `splash.html` | a brand's own drawing and colours |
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
state. A menu's keyboard row (`.hot`) is its row under the pointer, its key and second line `--g-text` on the tint and
red on a destructive row; a row's `.peek` part (a library's ⋯, the fight's add square) shows only under the pointer on
its row or while it holds a state.

## Contrast

WCAG 2 relative luminance; a tint is composed over `--g-bg`. Main text (`--g-text`)
holds 7:1 on every surface it sits on. State text (`--b-icon`, `--r-text`, `--y-text`), labels, meta and
placeholders hold 4.5:1, white on the solid buttons and their hover too. Icons and thin indicators hold 3:1.
Meta inside a picked, pressed or selected-hovered element uses `--g-text`, since `--g-dim` falls short there.
Exempt and kept dim on purpose: disabled, spent (`.off`, `.tb-off`, `.done`, `.gone`), separators (the slash between a strike's bonuses, `.pf-map .sl`), a faint control over a picture at rest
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

- **Free window** (`FreeWindow`, `freeWindow.js`): the window header over its page, standing over the map: Notes, the Bestiary
  and the Spell Book; the fight table keeps the same front rule on a window of its own.
- **Window header** (`.ui-whead`, its title `.ui-wtitle`): the title, tertiary icon buttons, close last.
- **Window footer** (`.ui-wfoot`, `uiFoot` where a script builds one): secondary, then the primary or destructive one; the
  main one always on the right, and one only.
- **Menu**: one skin for every menu (`.ui-menu`, its rows `.ui-menu-row`, `uiMenuRow` where a script builds one), at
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
- **Table row**: cells (`.ui-cell`) that are fields, an action bar on hover, 32 tall, hover `--g-raised` (a selected row hovers `--g-hover`).
- **Labelled** (`.ui-labelled`): a sub-header over the control or rows it names, 6 apart; the sub-header sets no space below
  itself. Rows of one list sit in one box under it. Every sub-header stands in one, and the block it makes takes its 16
  from its parent's gap.
- **Dock section**: a title, its switch, its blocks (each a Labelled), wells and fields; 16 padding, a line under it.
  Switch rows sit together as one block after the wells and fields, never between them.
- **Header row** (`.ui-hrow`): the title, a text button and a switch, all on the title's centre line; its 24 stands 4 into the
  space under it, so the title is 12 from the section's content.
- **Over a picture** (`.ui-pic`): the buttons over a picture (`.ui-btn.over`) on the picture that holds them; a faint one
  (`.faint`, the minimap's tools) rests at 40% and comes up under the pointer or with a state (`.onair`'s blinking dot stays bright), a peek one (`.peek`, a
  column's close, a Pictures tile's ⋯) shows only then, and ··· glows for a moment after TV setup flew into it (`.hot`).
- **Split** (`.ui-split`): actions sharing a card's foot edge to edge, a line over them and between each two.
- **Bar** (`.ui-bar`): a row of controls along a window's or the toolbar's edge, 40 tall at least, 16 from its sides;
  `head` with its line under it, `foot` over it. The fight table's foot, the Bestiary's and Spell Book's filters, the row
  over the toolbar, a fight copy's strip.
- **List under a block** (`.ui-list`): a pane's list under its search. Its rows hold their words in the middle of 32, so the
  list overhangs the block's space by that air and keeps 12 after its last row; its first words stand nearer the block
  than its lines stand apart.
- **Window body** (`.ui-wbody`): 16 inside on every side; a question's footer stands 16 under its text.
- **Menu divider** (`.ui-sep`): 1px of the line token across the menu, 4 above and below; `.v` stands upright the full height
  of a strip (a toolbar's divider). A sub-header over a group of rows, or a note alone in a menu, stands on the rows' words.
- **Pill** (`.ui-pill`, `uiPillHtml`): things joined in one outline, each built by `uiThingHtml`.
- **Popover** (`.ui-pop`): a surface of buttons and fields, 260 or 320 wide.
- **Add**: one look everywhere a list grows, the secondary button with the + icon and the word: Music,
  Sounds, Pictures, the Notes tree's New, an empty Campaign.
- **Empty state**: a title at 14, one line of text, the Add plate, the same in every library and on an empty Campaign
  (`.ui-empty`, `libEmptyState`), 24 from what is above and below and 16 from the sides; every "nothing here" line wears
  it (an empty fight, Bestiary, search, a list's "none").
- **Toast** (`.ui-toast`): text, a link action, close; bottom centre with a timer line. A toast is one line; a title with
  its text is a callout. A first-time hint is a callout with its arrow.
- **Message** (`.ui-message`): a title at 16, its text at 12, one primary button, centred. The splash's error.
- **Rename in place**: one look, the name plate's edit ring (`--g-field` with a 1.5px inset `--b-icon`).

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
  at .97; the Icon button, the Well item, the Tool, the library row's edit button (`.lib-edit`) and the rail button (`.rail-btn`) at .92. Rows, menu rows, fields and
  the Outside atoms never press. The pressed colour is the States table's, unchanged; the shrink rides the `scale`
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
| Switch knob | `.dk-switch` | the knob slides as everywhere else |
| Chevrons | `.car` `.sm-chev` `.nw-tw` | a fold's chevron turns |
| Column frame | `.pane-col::after` | the toolbar's column highlight |

## Behaviour

How a shared part answers a press, a key and the wheel, the same on every screen. Each rule carries its id. The catalog's
pages of the menu, the free window, the rail square and the list row show theirs live (`tools/catalog/behaviour.js`), and
`node tools/behaviour-check.js` performs them there; the `esc` and `keys` rules are held in the app.

Menus and lists (`uiMenuOpen`, `uiSurfaceOpen` in `menu.js`). A pop-out that holds content the DM scrolls (`wheel: false`) closes the
same on Esc, a press outside and its button; the wheel leaves it open, the press also does what it lands on, and other keys
still reach the map:

- `menu.out`: a press outside closes only the menu. On the map or the Campaign it does nothing else, and the pick stays.
- `menu.esc`: Esc closes only the menu on top.
- `menu.wheel`: the wheel outside closes the menu, and the same turn scrolls what is under it.
- `menu.again`: a second press on the button that opened it closes it, and it does not open again.
- `menu.keys`: no key reaches the map or the Campaign while a menu is open, and the menu stays.
- `menu.pick`: a press on a row closes the menu and does what the row says.

Free windows (`FreeWindow` in `freeWindow.js`):

- `window.front`: the window last opened, asked to show something or pressed is in front.
- `window.edge`: a window stops 8 from every edge of the app and from the rail, during the drag too.
- `window.back`: Alt+Left opens the page looked at before, whatever in the window has the keys, its text included. A press on
  a blank part of Notes leaves the keys with the map.
- `window.forward`: Alt+Right returns to the page Back left. On a Mac both stay a word's step in text.
- `window.raise`, `window.shut`, `window.open`: its rail button, below.

A free window's rail button (`fwWanted`):

- `rail.raise`: it brings the window up while another one covers part of it.
- `rail.shut`: it shuts the window when the window is in full view.
- `rail.open`: it opens a shut window where the window stood, over the others.

Keys. The shell has no Esc of its own: Notes and the catalogue window (`catalogue.js`) each keep theirs, so a new free window needs
its Esc decided here first:

- `esc.notes`: Esc leaves the field being typed in, then shuts Notes.
- `esc.bestiary`, `esc.spells`: Esc steps back one thing a press (the import, the picks, editing, the page), then shuts the
  window.
- `esc.fight`: Esc drops the picked row and leaves the fight table open, the one exception
  (`axiom:evermist/controls`).
- `keys.backspace`: Delete or Backspace off the text deletes nothing while a page is being edited.

Rename in place (`libEditName` in `libraryList.js`):

- `row.enter`: Enter keeps the new name.
- `row.elsewhere`: a press elsewhere keeps it too.
- `row.esc`: Esc puts the old name back, and nothing else closes or loses its pick.
- `row.delete`: Delete and Backspace edit only the text.

**Nothing in `src/` closes a surface on its own.** A new Esc handler, or a press listener on the document or the window that
closes something, is one of the shared parts above or a decision for this file.

## Held by

Every rule here is held by a check, never by care. Each cell names a file and a phrase in it; the test fails a row
whose file or phrase is gone, and a row with no check. A row that opens with **Open** has no check yet: their number
may only shrink (`heldBy` in `test/designSystem.allow.json`). An accepted gap names the decision that accepts it.

| Rule | Held by |
|---|---|
| Colours from tokens | `test/designSystem.test.js` "colours:" |
| Radii from the Radius table | `test/designSystem.test.js` "radii:" |
| Control heights from the Height table | `test/designSystem.test.js` "heights:" |
| Text sizes and roles from the Style table | `test/designSystem.test.js` "fontSizes:" `test/designSystem.test.js` "roles:" `test/designSystem.test.js` "text:" `tools/rig/look.js` "text off the Style table" |
| One text style is one value | `test/designSystem.test.js` "takes every font from a Style value" |
| Space from the Gap table, components and molecules | `test/designSystem.test.js` "gaps:" `test/designSystem.test.js` "margins:" `test/designSystem.test.js` "padding:" `tools/rig/lib.js` "function listSweep" |
| Every space, height and radius is one token | `test/designSystem.test.js` "takes every space, height and radius from a token" `test/designSystem.test.js` "function tokenTableFaults" |
| A padding is one or two values; a plateless control overhangs | `test/designSystem.test.js` "pads every part with one or two values" |
| No space from an empty spacer or a text-indent | `test/designSystem.test.js` "builds no space from an empty spacer" |
| A sub-header in a Labelled, 6 from what it names | `test/designSystem.test.js` "function subScan" `tools/rig/look.js` "sub-header outside a Labelled" |
| A component is drawn in components.css alone | `test/designSystem.test.js` "function ownedScan" `test/designSystem.test.js` "function coClassScan" `test/designSystem.test.js` "function scriptStyleScan" |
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
| A free window's front, edges and history | `tools/behaviour-check.js` "'window.front'" `tools/behaviour-check.js` "'window.edge'" `tools/behaviour-check.js` "'window.back'" `tools/behaviour-check.js` "'window.forward'" |
| A free window's rail button | `tools/behaviour-check.js` "'window.raise'" `tools/behaviour-check.js` "'window.shut'" `tools/behaviour-check.js` "'window.open'" `tools/behaviour-check.js` "'rail.raise'" `tools/behaviour-check.js` "'rail.shut'" `tools/behaviour-check.js` "'rail.open'" |
| Esc in each window, Backspace beside an edited page | `tools/rig/scenarios/blockers/prep.js` "esc.notes" `tools/rig/scenarios/blockers/prep.js` "esc.bestiary" `tools/rig/scenarios/blockers/prep.js` "esc.spells" `tools/rig/scenarios/blockers/prep.js` "esc.fight" `tools/rig/scenarios/blockers/prep.js` "keys.backspace" |
| Rename in place | `tools/behaviour-check.js` "'row.enter'" `tools/behaviour-check.js` "'row.elsewhere'" `tools/behaviour-check.js` "'row.esc'" `tools/behaviour-check.js` "'row.delete'" |
| Every closing in the shared modules, every rule with its check | `test/designSystem.test.js` "function closingScan" `test/catalog.test.js` "performs every rule of the Behaviour section" |
| Menus, footers, disabled tooltips and pills built only by their builders | `test/designSystem.test.js` "builds menus, footers, things and pills only by their builders" `tools/rig/look.js` "disabled with no why" `tools/rig/look.js` "destructive row not last" `tools/rig/look.js` "footer main button" |

## Building a screen

1. Name each element by its role: action, choice, field, thing, indicator, surface.
2. Take that role's atom. If none fits, stop: that is a decision for this file.
3. For an action, pick a tier; one primary per area of the screen.
4. Take states from the state table and values only from the tokens.
5. A repeated set of atoms is a molecule; take it whole.
6. What opens, closes, moves or is renamed takes the shared part of "Behaviour": `uiMenuOpen` for a menu, `uiSurfaceOpen` for a
   pop-out, `FreeWindow` for a window, `libEditName` for a name. Never write its Esc, outside press, drag or front order again.
7. A new or changed rule of behaviour lands in one change: its line under "Behaviour", its row in "Held by", its entry in
   `tools/catalog/behaviour.js` with what the stage tells (`tools/catalog/stage.js`), and its steps in
   `tools/behaviour-check.js`, seen red once on a broken copy. A rule only the app can show is a check in the `prep` blocker.
