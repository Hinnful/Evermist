# The design system's registry

Every table a test or a tool reads, each once, under the line that says who reads it. The rules are in
[design-method.md](../../.claude/rules/design-method.md), what is this app's alone in
[design-evermist.md](../../.claude/rules/design-evermist.md). `tools/coverage/registry.js` finds a table by the first cell of its header.

**A value is changed in [values.json](values.json), never here or in `base.css`**: `node tools/design-registry.js` writes the tables between
markers below and the `:root` of `src/css/base.css` from it, and `--check` names what is stale. In `raw` stand the palette and the
scales, in `roles` what each is for, in `tables` the rows as they stand here.

**A component is changed in [components.json](components.json)**, by the same command: one record each, its rows here (the Atom, Part,
Molecule, One place and One-place variant tables) in the records' order, its words in the catalog out of the same record.

## Tokens

The colours. `test/designGrowth.test.js` holds each to a role of `values.json`, both ways:

<!-- Token table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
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
| `--r-solid` / `--r-solid-h` / `--r-solid-p` | #c9443a / #bb3a31 / #ad352d | a delete question's last button: rest, hover, pressed |
| `--y-text` / `--y-tint` | #f2c46d / rgba(242,176,60,.14) | a warning, a creature's condition, a recharge |
| `--live` | #5fbf8a | on the TV now, connected: a picture on the TV, a connected service's dot |
| `--g-bg` | #1e1e21 | window, pane, menu |
| `--g-raised` | #26272b | toast, tooltip, message bar, a row's plate |
| `--g-field` | #2a2b2f | plate, field, well, tile; every line and divider |
| `--g-hover` | #313237 | hover on a plate or a row |
| `--g-pick` | #45474e | pressed, the picked value in a well, a group's frame |
| `--g-lay-raised` / `--g-lay-field` / `--g-lay-pick` | white at .04 / .058 / .185 | a plate inside a row the pointer lights; over `--g-bg` each is the grey it is named after |
| `--pop-shadow` / `--win-shadow` | | what pops over a pane (menu, toast, tooltip, a row's action bar, a bar over the map) / a window; nothing that lies in its layer (dock, toolbar, tile) has a shadow |
<!-- Token table: end -->

The values on `:root` that are no colour, no step of a scale and no domain colour, read by `test/designGrowth.test.js`:

<!-- Other token table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Other token | Role |
|---|---|
| `--ui-zoom` | how many times larger every window and pane is drawn |
| `--icon-stroke` | the one line width of the icons |
| `--chev` | the arrow's drawing |
| `--t-face` | the face of every text style |
| `--veil` | the dark under a window that holds the app |
| `--fog-base` | the TV before its fog has painted |
| `--m-scale` `--m-window-shift` `--m-pane-shift` `--m-popup-shift` `--m-bar-shift` `--m-toast-shift` `--m-press-scale` `--m-press-scale-small` | how small a surface starts, how far it comes, how far a press shrinks ("Motion") |
| `--plate-weight` `--plate-leading` `--plate-line` `--plate-pad-y` `--plate-pad-x` `--plate-radius` `--plate-shadow-color` `--plate-shadow-y` `--plate-shadow-blur` `--plate-sel-bg` `--plate-sel-line` `--plate-edit-select` | the name plate's skin |
<!-- Other token table: end -->

The domain set (design-evermist.md, "The domain set"), read by `test/designSystem.test.js`, `test/designGrowth.test.js` and `test/designContrast.test.js`:

<!-- Domain table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Domain | Tokens | Selectors |
|---|---|---|
| Enemy and ally | `--enemy` `--enemy-tint` `--enemy-tint-h` `--ally` `--ally-tint` | `.side-enemy` `.side-ally` `[data-side="enemy"]` `[data-side="ally"]`; a note's link to a fight or a creature (`.ui-mention[data-kind]`) |
| Fog clouds (Reveal green, Half teal, Hide purple) | `--cloud-reveal` `--cloud-reveal-tint` `--cloud-reveal-glow` `--cloud-half` `--cloud-half-tint` `--cloud-hide` `--cloud-hide-tint` `--cloud-hide-glow` | `[data-dir="reveal"]` `[data-dir="half"]` `[data-dir="shroud"]` `#fp-frame[data-kind` |
| Damage types | set per type in JS as `--c` | `.ui-thing.dmg` |
| Recharge | `--recharge` | `.ui-thing.recharge` |
| Effect material | set per material in JS as `--c`, the effect picker's rows only | `.ui-menu-row.hue > .ui-ic` |
| Mode frame (Effects magenta, Edit blue) | `--frame-fx` `--frame-edit` | `.ui-tools.mf-fx` `.ui-tools.mf-edit` |
| Slot crystal | `--crystal` `--crystal-top` `--crystal-off` | `.ui-gems` |
| Colour picker (the colours a colour is picked from) | `--hues` `--shades` | `.ui-swatch.any` `.ui-slider.hue` `.ui-picker-area` |
| Brand mark (the About mark, the splash's word and its capital line, tracked; the text and space checks skip it) | `--brand-word-font` `--brand-word-track` `--brand-tag-track` | `.about-mark` `#wordmark` `#tagline` |
<!-- Domain table: end -->

## Scales

The heights, read by `test/designSystem.test.js` and `test/designGrowth.test.js`:

<!-- Height table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Height | For | Token |
|---|---|---|
| `20` | a small thing: a challenge rating, a condition | `--h-small` |
| `24` | a dense control: an icon in a row, an item inside a well, a thing in text | `--h-dense` |
| `28` | the default control: a button, a field, a well, a menu row, the rail's highlight | `--h-control` |
| `32` | a table or list row, the Notes tree's included | `--h-row` |
| `36` | the one large primary button on a screen (Show on TV) | `--h-large` |
| `40` | a window's or the dock's header, a bar (`.ui-bar`), a toast | `--h-bar` |
<!-- Height table: end -->

The corners, read by `test/designSystem.test.js` and `test/designGrowth.test.js`:

<!-- Radius table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Radius | For | Token |
|---|---|---|
| `0` | a square edge | |
| `4` | a checkbox, a key, an item inside a small well | `--rad-small` |
| `6` | every action and field, a menu row, a well item | `--rad-control` |
| `8` | every container: a window, a pane, the dock, a menu, a toast, a tooltip, a well, a frame | `--rad-frame` |
| `999px` | a thing drawn as a pill, an indicator, a round button | `--rad-pill` |
<!-- Radius table: end -->

The text styles, read by `test/designSystem.test.js`, `test/designGrowth.test.js`, `test/catalog.test.js` and `tools/rig/look.js`:

<!-- Style table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Style | Size | Weight | Where | Token |
|---|---|---|---|---|
| Rail label | `9.5` | 500 | the names under the rail's icons | `--t-rail` |
| Meta | `11` | 500 | a count, a key, a badge, the dim sub-header over a control | `--t-meta` |
| Meta strong | `11` | 600 | what is reached for first among Meta words of one pill (an attack's to-hit) | `--t-meta-strong` |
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
<!-- Style table: end -->

The spaces, read by `test/designSystem.test.js` and `test/designGrowth.test.js`:

<!-- Gap table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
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
<!-- Gap table: end -->

## Atoms

Which selector is which atom, read by `test/designSystem.test.js` and `tools/rig/lib.js`; every other tool reads the records:

<!-- Atom table: written from docs/design-system/components.json by `node tools/design-registry.js`, never by hand -->
| Atom | Selectors | Own heights | Type | Hooks | Variants |
|---|---|---|---|---|---|
| Primary button | `.ui-btn.primary` | | | `.tv-go` `.wm-bar-open` `.about-update-btn` `#btn-edit-done` `#cb-clean` | `large` (36, Show on TV) |
| Secondary button | `.ui-btn` | | | `.cp-btn` `.dk-load` `.dk-addb` `.nw-newb` `.tv-btn` `.bs-f` `.cb-save` `.rs` `.bp-add` `.bp-addsec` `.bp-addline` `.bsw-lb` `.pl-play` `.sb-stop` `.tv-sub` | `layer` (on a row that lights), `round` (the players' 36 circle; play is Music's white one), `over` (on a picture: the Campaign's column chips); a `.mt` part is a second word in the dim colour; `dense` (24) and `icon-only` (squared round its icon) go with every tier |
| Tertiary button | `.ui-btn.tertiary` `.ui-btn.accent` | | | `.undo-btn` `.hintcall-ok` | accent (a toast's action), `on-field`, `inline` (dense, in a line of words, its plate overhanging: a Pathfinder action's cost; `none`, while it has none) |
| Destructive button | `.ui-btn.danger` | | | | `solid` (a delete question's last button) |
| Icon button | `.ui-btn.icon` | | | `.lib-more` `.pane-close` `.tv-ov` `.bp-x` `.bp-sx` `.bsw-ic` `.wm-bar-more` `.undo-x` | `over` (on a picture; `faint`: the over-a-picture molecule), `on-field` |
| Link | `.ui-btn.link` | | | `.tv-lnk` | |
| Well | `.ui-well` | | | `.cp-seg` `.cp-tabs` `.fx-track` | `tint` (a mode or tool in hand, in the blue tint), `dense` (24, a row's action bar, 20 items), `need` (waits for an answer: the 2px blue ring) |
| Well item | `.ui-well-item` | | | `.cp-segtab` `.mode-btn` `.cp-iconbtn` `.fx-dir` | `own` (a picture in its own colour, dim until picked: a fog theme); a fog cloud and Enemy / Ally keep their domain colours |
| Tool | `.ui-tool` | | | `.tool-btn` `.tb-toggle` `.tb-chev` `.rf-door` `.rf-sky` `.tb-labeled` | `labeled` (its word beside the icon, and its arrow when it opens a list), `chev` (the arrow inside a field) |
| Field | `.ui-field` | | | `.sm-field` `.tvs-field` `.sz-field` `.cp-chip` `.cp-chip-pre` `#mat-find` `#corner-field` `.rp-name` `.nw-title` `.mu-filterfield` `.brush-size` `.cb-pnum` `#mat-pick` `#fxp-mat` `.mt-btn` | `pick` (a field you pick from), `large` (36, the search), `title` (a note's or a room's name), `name` (typed where a name stands: 24, the plate's edit ring, the type of the name), off, `float` (alone over the map, on its own shadow: a corner's radius), `part` (for one part of the thing alone, its icon blue: one corner of a room), `need` (waits for an answer: the 2px blue ring); a `<select>`; inside, `.ui-unit` is a prefix or unit, `.ui-scrub` the arrow that drags the number, `.ui-sep.v` the line between two values |
| Long text | `.ui-text` | | | `.rp-desc` `.bp-notes` | `bare` (a note on the window's own ground: its plate shows under the pointer and while typing); Reading type; off at 50% |
| Editable text | `.ui-edit` | | | `.em-ed` | `long` (runs on, and lights the paragraph it is in once); a value on a page being edited, in the type of the words round it; `--edit` is its plate on a card |
| Number stepper | `.ui-stepper` | | | `.cp-stepper` `.dk-stepper` | |
| Menu | `.ui-menu` | | | `.ui-menu-pop` `.bs-pop` `#mat-pal` `.rp-mt-dd` `.ne-pop` | `flush` (a head and foot edge to edge, the rows between them scrolling: `uiMenuHtml`'s `o.head`, `o.rows`, `o.foot`), `tint` (the pick in the blue tint with a blue name, no check column) |
| Menu row | `.ui-menu-row` | | | `.bs-pop .o` `.rp-mt-opt` `#rp-mt-load` `.mt-tile` | `two` (a second line under the name), `used` (taken once already: dim, a blue dot at its end), `hue` (its icon in the colour of what it names: an effect), `danger` (the destructive one, last); num (what it goes by, before the name) |
| Tooltip | `.ui-tip` | | | | what a link under the pointer is: its name, its kind, the first lines of its note (`uiTipHtml`); `rule` (a record of the Reference under the pointer (a rule, a spell, an article), whole: 320 wide, a long text scrolling under its name); a button's own name is the system's `title=` |
| List row | `.ui-row` | | | `.mu-row` `.nw-row` `.sr-row` `.lg-row` `.cl-row` `.dk-file` `.dk-link` `.ap` `.dk-trash-row` `.bs-q` `.tv-row2` | `edge` (a pane's list edge to edge), head (a group's heading: its own row below), `plate` (a source in a field), `flush` (a section's line that opens something), `tree` (the Notes tree, indented by `--depth`; `sec`, a section's title 12 under the rows before it), `two` (a second line), `still` (no hover), `none` (nothing loaded), `err` (a plate that failed), `warn` (a line that says something did not work, on the amber tint, with a way on), `ink` (in a window's or a note's padding, its words on the edge and its plate overhanging by 8), `found` (a search's result: `o.lines`); its parts, each an option of `uiRowHtml`: `.nm` the name, `.mt` the meta, `.ic` the icon, `.num` what it goes by, `.pic` a picture, a status word, `.ui-chev.fold` its arrow, `.sub` the words found, `.act` what Enter does |
| List group heading | `.ui-row.head` | | `14` | `.lib-gh` `.cb-fold` | a group's heading, bold, at least 2px over its rows (the test and the board check hold the step); a library group shows no count |
| Table cell | `.ui-cell` `.bs-t td` `.bs-t th` | | | `.cb-cell` | `nm`, `dim`, `head` (a column's title; `sort`, lit in the blue tint while its rows are out of order), `tick`, `field` (a cell you type in, a line on its right; `num`, centred; `things`, its value then things and the add square at its end; `calc`, what a line starts from, the line, what it comes to; its input strong, sample or short), `found` (a row found by its text: the name over the words round the find), `raised` (initiative), `wrap` (things or a line that runs on), `wide`; the Bestiary's and Reference's rows (`.bs-t`) each draw a line under them; a defeated row's (`.gone`) cells dim |
| Window | `.ui-win` | | | `.bsw` | `w-s` (360, a question or a progress bar), `w-m` (480, a list), `w-l` (720, a reference), `free` (over the map, at the DM's own size) |
| Veil | `.ui-veil` | | | | the dark between the app and a window that holds it (`.ui-over`) |
| Side list | `.ui-side` | | | `.cf-col` | `whole` (the list alone, over the whole window) |
| Resize handle | `.ui-edge` | | | | on the right side when it names none, `left` (the dock), `in` (a window's own, inside its frame: its right side, `bottom`, `corner`), `col` (a table's column: a line on its divider), `split` (the bar between two maps, always seen); lit in the blue tint under the pointer and while it is dragged |
| Window header | `.ui-whead` | `40` | | `.cb-head` `.dk-head` | `dock` (its line drawn inside), `list` (a list's head beside a window's) |
| Window title | `.ui-wtitle` | | `16` | `.cf-title` | `two` (a question that runs onto more lines in a dialog); a `.mt` part is how many it holds |
| Window footer | `.ui-wfoot` | | | | `dialog` (a question's buttons, no line over them) |
| Section title | `.ui-stitle` | | `14` | `.aph` | fold (its arrow and how many: "Appears in"), `row` (among list rows, a link at its end), `side-enemy` and `side-ally` (whose creatures a fight's card shows, in the side's colour) |
| Sub-header | `.ui-sub` | | `11` | `.dk-sub` `.cb-pfsub` | |
| Note | `.ui-note` | | `12` | | `read` (a message read in full, in the main colour, its line breaks kept), `err` (what went wrong), `line` (one line among controls, trimmed to its capitals); an empty one takes no room |
| Labelled | `.ui-labelled` | | | `.dk-blk` `.tvs-size` `.cb-pfgrp` | |
| Header row | `.ui-hrow` | | | `.dk-sh` | |
| Switch row | `.ui-swrow` | `28` | | | |
| Switch row label | `.ui-swrow > span` | | `12` | | |
| Thing | `.ui-thing` | | | `.cb-pill` `.cb-chip` `.bs-crb` `.cb-addcond` | `warn` (a condition), `lift` (a to-hit), `mute` (a bonus action), `dmg` (a damage part in its type's colour), `recharge`, `pf` (a Pathfinder strike's three to-hits), `text` (24, a Pathfinder trait on a page), `clip`, `add` (the dashed square); `.ui-pill` joins several |
| Status word | `.ui-status` | | `11` | `.bs-new` | on, `live`, `over` (on a picture's dark plate: a Pictures tile on the TV) |
| Picture tile | `.ui-tile` | | | `.ga-th` | on (the pick: the 2px blue ring), `live` (on the TV: the green ring); no line at rest |
| Thing control | `.ui-thing-ctl` | | | `.sp-lv` | `uiCtlHtml`: its words, its crystals; `lead` (it opens its paragraph) |
| Key | `.ui-key` | | | `kbd` | |
| Rail square | `.ui-rail` | `28` | | `.rail-btn` `.rail-ind` | `win` (a free window's button while that is open: only the dot); the focus ring goes round the square |
| Popover | `.ui-pop` | | | `.dk-pop` | `wide` (320) |
| Toast | `.ui-toast` | `40` | | `.sm-toast` `.hintcall` | solo, `callout` (a title over its text and the action); `above`, `below`, `left`, `right` (the side it stands on: an arrow at what it points to; with none, a note in the toast stack) |
| Switch | `.ui-switch` | | | | a yes or no, its state in `aria-checked=`; its right edge stands where a dense icon button's ink ends |
| Checkbox | `.ui-tick` | | | | on, `part` (some of what it stands for), `done` (cannot be picked again); a picture (`o.mark`) in a menu row, which is pressed whole |
| Slider | `.ui-slider` | | | | a value between two ends: a line, its filled part and the knob; `hue` and `alpha` are the colour picker's strips, the knob inside them |
| Colour swatch | `.ui-swatch` | | | | on (the 2px blue ring), `any` (every hue: opens the picker), `sample` (a colour shown in a field, 14, never pressed); a row of them is `.ui-swatches` |
| Colour picker | `.ui-picker` | | | | the square of one hue (`.ui-picker-area`), the hue strip, the opacity strip and the code's field, top to bottom |
| Progress | `.ui-progress` | | | | how far a wait has come; `line` (2, along an edge, seen only while it waits), `wait` (no end known: a piece runs along it) |
| Scrollbar | `[data-nobar]` | | | | every box that scrolls wears the one bar, 8 wide with no arrows, and names nothing; this mark hides it (the rail, the dock's panes, the filter buttons) |
<!-- Atom table: end -->

What `components.css` draws only inside a component; the parts of one stand in its record, those of any in the list after the records:

<!-- Part table: written from docs/design-system/components.json by `node tools/design-registry.js`, never by hand -->
| Part | What | Variants |
|---|---|---|
| `.ui-icon` `.ui-ic` | an icon and its box | `i-wx` (a weather glyph, its own box) |
| `.ui-chev` | the arrow that says something opens | `fold` (turned while its rows are shut), `side` (it opens beside) |
| `.ui-spin` | the spinner | |
| `.ui-unit` `.ui-field-value` `.ui-scrub` | a field's prefix or unit, its value picked from a list, the arrow that drags its number | |
| `.ui-menu-head` `.ui-menu-rows` `.ui-menu-foot` `.ui-menu-pop` | a flush menu's head, rows and foot; a menu as it stands over the app | |
| `.ui-mk` | a menu row's check column | |
| `.ui-win-row` | a window's list beside its page | |
| `.ui-over` | the box of a veil and its window | |
| `.ui-side-find` | a side list's search | |
| `.ui-swatches` | a row of swatches | |
| `.ui-picker-area` `.ui-picker-code` `.ui-picker-num` | the colour picker's square, code and opacity | |
| `.ui-dock-rail` `.ui-dock-pane` | the dock's rail and pane | |
<!-- Part table: end -->

The closed list of states, read by `test/designGrowth.test.js` and the coverage check; which component may wear which its record says (`states`):

| State | When |
|---|---|
| `on` `active` | picked, or on |
| `open` `lit` | its menu or page is open: the held hover look |
| `hot` | the keyboard's row, or a control the DM is shown |
| `sel` `picked` | ticked; the row whose controls show |
| `play` `rest` | it sounds now; nothing plays |
| `off` | greyed; a value set by hand |
| `editing` | its text is being typed |
| `peek` | seen only under the pointer on what holds it |
| `onair` | live now: a blinking dot |
| `blink` | asks to be pressed, three times |
| `idle` | a spinner that waits for its turn |
| `drag` `lib-join` `lib-merge` `lib-pick` `drop-above` `drop-below` | dragged; where a drag would land; the rows a list has picked |
| `tv-off` `tv-live` | the TV's glow |
| `mf-fx` `mf-edit` | the mode in hand, on the row's frame |

## Icons

The sizes, read by `test/designSystem.test.js`, `test/designGrowth.test.js` and `tools/rig/look.js`:

<!-- Icon size table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Icon size | Where |
|---|---|
| `12` | a list row, the Notes tree, a search row, a menu's check and key, a key, in text |
| `14` | a button, a field, a well item |
| `16` | a large button or field, a labelled tool, a menu row, a toast |
| `18` | the toolbar and the rail |
<!-- Icon size table: end -->

What draws its own, read by `test/designSystem.test.js`, the coverage check and `tools/rig/look.js`:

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

## Contrast

What is kept dim on purpose, and which of it takes `--g-mute`, read by `test/designContrast.test.js` and `tools/rig/look.js`:

| Kept dim | Selectors | `--g-mute` |
|---|---|---|
| Disabled | `:disabled` `[aria-disabled="true"]` | yes |
| Spent, or nothing to type | `.off` `.done` `.gone` | yes |
| A separator: the dot between the names of the rows under a sub-header | `.ui-sub > .key > span + span::before` | yes |
| The fight table's HP sample ("-12 damage"), dim so it never reads as real damage | `.ui-cell.field input.sample` | yes |
| A faint control over a picture at rest: it only shows that it is there, and comes up whole under the pointer | `.ui-btn.over.faint:not(.on, .active, .hot)` | no |

The pairs of a text and its ground, read by `test/designSystem.test.js`, `test/designContrast.test.js` and `tools/rig/look.js`:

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
| `--g-text` | `--g-lay-field` | 7 |
| `--g-dim` | `--g-lay-raised` | 4.5 |
| `--cloud-reveal` | `--cloud-reveal-tint` | 4.5 |
| `--cloud-half` | `--cloud-half-tint` | 4.5 |
| `--cloud-hide` | `--cloud-hide-tint` | 4.5 |
| `--enemy` | `--enemy-tint` | 4.5 |
| `--ally` | `--ally-tint` | 4.5 |
| `--g-bg` | `--g-text` | 3 |

## Molecules

Which classes and builders make each:

<!-- Molecule table: written from docs/design-system/components.json by `node tools/design-registry.js`, never by hand -->
| Molecule | Selectors | Built by | Variants, values and places here |
|---|---|---|---|
| Menu | `.ui-menu`; its rows `.ui-menu-row` | `uiMenuHtml`; an action menu `uiMenuOpen`; a row `uiMenuRow` where a script builds one | 28 rows, one width, 200; the Pathfinder conditions menu alone is 260, as its longest name and the 1-4 well on a ticked row do not fit in 200. A destructive row under the pointer is `--r-text` on `--r-tint`. It stands 10 from the frame its button sits in: measured from a chevron, the list stood 2px off the bar |
| List row | `.ui-row` | `uiRow` where a script builds one | in Music and Sounds a playing item's menu starts with Stop; playing now is a grey plate |
| Window | `.ui-win` | `uiWinHtml`; over a veil `uiOverHtml` | |
| Side list | `.ui-side` | `uiSideHtml` | its header is the `list` one, its search 6 from its edges |
| Window header | `.ui-whead`; its title `.ui-wtitle` | `uiHeadHtml` | |
| Window footer | `.ui-wfoot` | `uiFoot` where a script builds one | |
| Labelled | `.ui-labelled` | `uiLabelledHtml` | 6 apart, the value at its right `value`; its 16 below comes from its parent's gap |
| Header row | `.ui-hrow` | `uiHrowHtml` | its 24 stands 4 into the space under it, so the title is 12 from the section's content |
| Popover | `.ui-pop` | `uiPopHtml` | 260 or 320 wide |
| Toast | `.ui-toast` | `uiToastHtml` | bottom centre, 12 over the toolbar or the row open over it, left of an open pane |
| Free window | | `FreeWindow` (`freeWindow.js`) | Notes, the Bestiary and the Reference. The fight table is as wide as its columns, so it lays itself out and takes the drag, the handles, the place and the front rule from the same file |
| Table row | `.ui-trow`; its cells `.ui-cell` | `uiTrowHtml`; `tag: 'tr'` in a `<table>` | 32 tall, hover `--g-raised` (a selected row hovers `--g-hover`); `.ui-trow.head`: the titles. The fight table's cells are fields, with an action bar on hover; a press on a row of the Bestiary or the Reference opens its page (open, in the blue tint), and a ticked one is `sel` |
| Dock | `.ui-dock` | `uiDockHtml`; its buttons `uiRailHtml` | design-evermist.md, "Molecules" |
| Card | `.ui-card` | `uiCardHtml` | a floor plan; `.ui-card.fold`: a row that opens onto what it says, a release in What's new |
| Player | `.ui-player`; its level bars `.ui-level` | `uiPlayerHtml`; `uiLevelHtml` | design-evermist.md, "Molecules" |
| Dock section | `.ui-sec` | `uiSecHtml` | design-evermist.md, "Molecules" |
| Over a picture | `.ui-pic`; its buttons `.ui-btn.over` | `uiPicHtml` | a faint one (`.faint`, the minimap's tools) rests at 40% (`.onair`'s blinking dot stays bright); a peek one is `.peek`: a column's close, a Pictures tile's ⋯; `.ui-pic.pick` is one of two maps side by side, the picked one (`on`) in the blue line, and ··· glows for a moment after TV setup flew into it (`.hot`) |
| Reading page | `.ui-page`; a line of it `.ui-kv`; a value being edited `.ui-edit` | `uiPageHtml`; `uiKvHtml` | a creature, a hazard, a spell. The roles of its words: `.n` a name, `.hi` what is reached for (dice, a to-hit), `.mt` what stands beside (`.small` one size down), `.k` a row's label |
| Page head | `.ui-phead` | `uiPageHeadHtml` | |
| Stat | `.ui-stat` | `uiStatHtml` | `.ui-stat.line` is a value of a few words, `.ui-stat.cell` one of a row of them with a strip under it (an ability and its save), `.ui-stat.words` runs on |
| Heading | `.ui-heading` | `uiHeadingHtml` | |
| Crystals | `.ui-gems` | `uiGemsHtml` | design-evermist.md, "Molecules" |
| Name plate | `.ui-plate` | `uiPlateHtml` | design-evermist.md, "Molecules" |
| Map print | `.ui-print`; from afar the diamond `.ui-pin`; the whole of a map `.ui-mapcard` | `uiPrintHtml`; `uiPinHtml`; `uiMapCardHtml` | `.ui-print.more` says how many more a hand holds; `.ui-mapcard.far`: the diamond with the name beside; the rest in design-evermist.md, "Molecules" |
| Drag | `.ui-ghost`; where it lands `.ui-insert`; the box over bare ground `.ui-marquee` | `uiGhost`; `uiInsertHtml`; `uiMarqueeHtml` | `.ui-insert.up`: between two that stand side by side |
| Mention | `.ui-mention` | `uiMentionHtml` | a link to another page, one look wherever its name stands: a note, a stat block and its rows of spells, a spell's and an article's text; a rule and a condition too, its value in it. A fight or a creature in the enemy's colour; `.ui-mention.miss`: nothing has its name. Under the pointer its card (`notes/linkCard.js`) |
| Screen | `.ui-screen`; its picture's box `.ui-screen-in` | | design-evermist.md, "Molecules" |
| Turn order | `.ui-turns` | `initiativePanel.js` | design-evermist.md, "Molecules" |
| Screen frame | `.ui-frame` | `uiFrameHtml` | `.ui-frame.glow`: what Reveal all or Hide all would leave; the rest in design-evermist.md, "Molecules" |
| Drop zone | `.ui-dropzone` | `uiDropzoneHtml` | `.ui-dropzone.large` over a window; `.ui-dropzone.still` stands in a window at rest, a button to choose the file in it; blue once a file is held over the window |
| Split | `.ui-split` | | |
| Floating bar | `.ui-tools` | `uiToolsHtml` | 6 inside: the toolbar, the row over it, a picked room's and effect's controls, the calibration's, a picked Campaign map's Open. `.ui-tools.over` lies on a shadow by what it is for, `.ui-tools.dense` closes to 2 round a button or two (a picked map's Open) |
| Breadcrumbs | `.ui-crumbs`; a step `.ui-crumb` | `uiCrumbsHtml` | `.ui-crumb.last`: the place itself |
| Bar | `.ui-bar` | `uiBarHtml` | 40 tall at least, 16 from its sides; the count is `.cnt`, the words at its right edge `.end`; `.ui-bar.head` with its line under it, `.ui-bar.foot` over it. The fight table's foot, the Bestiary's and Reference's filters, the search's field and its keys, a fight copy's `.ui-bar.strip`; `.ui-bar.rows`: plate rows one under another (the links being imported) |
| List under a block | `.ui-list` | | its rows hold their words in the middle of 32; it keeps 12 after its last row |
| Window body | `.ui-wbody` | `uiBodyHtml` | 16 inside on every side; its blocks 16 apart with `.ui-wbody.blocks`; a question's footer stands 16 under its text |
| Menu divider | `.ui-sep` | | 1px of the line token, 4 above and below; `.ui-sep.v` stands upright the full height of a strip (a toolbar's divider) |
| Pill | `.ui-pill`; several stand in `.ui-pills` | `uiPillHtml`, each thing by `uiThingHtml`; `uiPillsHtml` | `.ui-pill.wrap` breaks across `.ui-pill.rows`; `.ui-pill.fb` is dashed: a strike the reader did not parse; `.ui-pills.frame` makes one thing of several (a Multiattack) |
| Add | | | Music, Sounds, Pictures, the Notes tree's New, an empty Campaign |
| Empty state | `.ui-empty` | `uiEmptyHtml`; a search that finds nothing `uiNoMatchHtml` | its title at 14, 24 from what is above and below and 16 from the sides; the same in every library and on an empty Campaign; an empty fight, Bestiary, a list's "none"; `.ui-empty.lined` as a row of the fight table, `.ui-empty.over` over the Campaign's ground |
| Message | `.ui-message` | `uiMessageHtml` | its title at 16, its text at 12. The splash's error; `.ui-message.over`, on the dark over a picture (the TV is waited for); `.ui-message.large`, over the map while there is none |
| Rename in place | `.ui-field.name` | `uiNameEdit` | `--g-field` with a 1.5px inset `--b-icon`. A name on the Campaign keeps its own plate and takes the ring (`uiEditHere`) |
<!-- Molecule table: end -->

The components a single screen uses, and why each is no one-off, read by `test/designSystem.test.js`:

<!-- One place table: written from docs/design-system/components.json by `node tools/design-registry.js`, never by hand -->
| One place | Why |
|---|---|
| Tooltip | one card serves every link of the app, so one script draws it (`linkCard.js`) |
| Switch row label | the words of a Switch row, which other screens draw through `uiSwitchRowHtml` |
| Rail square | a button of that one dock, for each of the app's places |
| Colour picker | only the grid's colour is free to choose; everywhere else a colour comes from the system. The next colour a DM picks takes it |
| Dock | the app has one edge its places stand on |
| Screen | there is one TV |
| Turn order | the TV shows one fight |
| Split | only a floor plan has two actions of equal weight in its card's foot |
<!-- One place table: end -->

The variants a single screen uses, with their reasons (`why` in the record):

<!-- One-place variant table: written from docs/design-system/components.json by `node tools/design-registry.js`, never by hand -->
| One-place variant | Why |
|---|---|
| `.ui-btn.inline` | only a Pathfinder action's cost is pressed inside a line of words |
| `.ui-btn.solid` | the last button of a question that deletes, and every question is one dialog |
| `.ui-btn.faint` | the minimap is the one picture whose tools stay in sight at rest |
| `.ui-well.dense` | a well inside a 28 menu row, which leaves it 24: a Pathfinder condition's strength |
| `.ui-well.need` `.ui-field.need` | only the 1 inch setup cannot go on without an answer |
| `.ui-well-item.own` | a fog theme is picked by a picture in the theme's own colour |
| `.ui-tool.labeled` | the toolbar is the one bar with room for words |
| `.ui-field.large` | only the search is a window that is one field |
| `.ui-field.name` | every rename is one shared part (`uiNameEdit`), which every screen calls |
| `.ui-field.float` | only a corner's radius is typed on the map itself, beside the corner, with no bar round it |
| `.ui-field.part` | only a room's corner radius can be of one part of the thing |
| `.ui-menu.tint` | only the effect picker shows its pick on a plate: a column for the check would be a gap that does nothing most of the time |
| `.ui-menu-row.used` | only a module's entry can be taken by another room already and taken again |
| `.ui-menu-row.hue` | only effects have a colour of their own (the domain set) |
| `.ui-tip.rule` | one script draws the card of every link and of the fight table's conditions (`linkCard.js`) |
| `.ui-row.tree` `.ui-row.sec` | Notes is the one tree |
| `.ui-row.err` | only an imported link fails on a row of its own, beside others that did not |
| `.ui-row.warn` | only a search can miss a part and still answer: a map it could not read |
| `.ui-cell.nm` `.ui-cell.tick` | the Bestiary and the Reference are one table (`catalogue.js`), the only one read by its names and ticked |
| `.ui-cell.field` `.ui-cell.num` `.ui-cell.things` `.ui-cell.calc` `.ui-cell.raised` `.ui-cell.wrap` `.ui-cell.wide` | the fight table is the one table typed into |
| `.ui-cell.found` | the Bestiary and the Reference are one table (`catalogue.js`), the only one searched by its texts |
| `.ui-win.w-l` | Help is the one window read as a reference |
| `.ui-side.whole` | the Bestiary and the Reference, one window kind, are the only ones whose list folds over the page |
| `.ui-edge.left` | the dock is the one surface on the right edge |
| `.ui-edge.bottom` `.ui-edge.col` | the fight table alone draws its own frame and has columns the DM sizes |
| `.ui-edge.split` | two maps have one line between them |
| `.ui-stitle.side-enemy` `.ui-stitle.side-ally` | a side is a fight's word (the domain set) |
| `.ui-thing.lift` `.ui-thing.dmg` `.ui-thing.recharge` `.ui-pill.wrap` `.ui-pill.rows` `.ui-pill.fb` `.ui-pills.frame` | an attack's parts and outline: the fight table and the stat block draw them by one file |
| `.ui-thing.mute` | only an attack says that it costs a bonus action: dimmed, the word is not read as part of the attack's name |
| `.ui-thing.clip` `.ui-thing.add` | only the fight table's Name cell is too narrow for its conditions and grows by one more |
| `.ui-status.over` | only a picture's tile says a state over the picture |
| `.ui-tile.live` | only a picture goes on the TV by its tile |
| `.ui-thing-ctl.lead` | only a creature's page opens a paragraph with a counter: it stands on the paragraph's first line, before its words |
| `.ui-rail.win` | the dock is one, and only its rail opens windows |
| `.ui-toast.above` `.ui-toast.left` | only a first-time hint points at something |
| `.ui-swatch.any` | the one colour that is free to choose is the grid's |
| `.ui-card.fold` | a release in What's new is the one thing read by opening its card |
| `.ui-pic.pick` | two maps are the one pair picked by its picture |
| `.ui-stat.words` | only a hazard's card holds sentences |
| `.ui-print.more` `.ui-mapcard.far` | only the Campaign lays maps out as a hand and is seen from afar |
| `.ui-frame.glow` | only Reveal all and Hide all show what they would leave before the press |
| `.ui-dropzone.large` | only the Campaign takes a file over the whole window, so its words are read from across it |
| `.ui-dropzone.still` | only Load text asks for a file before one is held over it |
| `.ui-crumb.last` | one file draws the crumbs of every window |
| `.ui-bar.strip` | only a fight's copy of a creature could be taken for the Bestiary's own: the lighter ground says it is the copy |
| `.ui-bar.rows` | only an import reads several links at once |
| `.ui-empty.lined` | only the fight table's empty line stands over a footer, and it keeps its line over it |
| `.ui-empty.over` | only the Campaign's ground is a surface with no plate under its words |
| `.ui-message.over` | only the wait for the TV stands over a picture |
| `.ui-message.large` | only the window with no map open has nothing else to read on it |
| `.ui-icon.i-wx` | the weather's glyphs are the one set with a box of its own (the Icon exempt table) |
<!-- One-place variant table: end -->

## Motion

The kinds and their times, read by `test/designSystem.test.js`, `test/designGrowth.test.js` and `test/catalog.test.js`:

<!-- Motion table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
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
<!-- Motion table: end -->

The curves, read by `test/designSystem.test.js`, `test/designGrowth.test.js` and `test/catalog.test.js`:

<!-- Curve table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Curve | Value | Use |
|---|---|---|
| `--m-enter` | `cubic-bezier(0, 0, 0, 1)` | everything that opens: starts at once, settles softly |
| `--m-move` | `cubic-bezier(0, 0, .2, 1)` | everything that closes, and what starts and ends on screen (a row, a progress bar): starts at once, since a slow start reads as lag |
| `opacity` | `linear` in, `--m-move` out | on its own track; on the way in it is done by a third of the movement, on the way out it fades on the same curve |
<!-- Curve table: end -->

What plays for as long as it lasts, read by `test/designSystem.test.js` and `test/catalog.test.js`:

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

What moves in its own way, read by `test/designSystem.test.js`:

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

## Held by

The rules no check can stop a release for, each with its reason, read by `test/heldBy.test.js`:

| Accepted gap | Why |
|---|---|
| Nothing is drawn as a control it is not | Only a walk over every screen reads it, and a sweep of the whole app does not run on each release, since it grows with the app. The walk is run at an audit; in the code a pressed element with no component is refused |
| Every control answers its press | A press of every control owes a new row for each new one, and a sweep of the whole app does not run on each release. The walk is run at an audit, which brings its rows up to date and names the controls nothing presses |
| Look-alikes answer alike | A walk gives each group the same presses at an audit. It goes over the whole app, so it does not run on each release; what one shared part answers is held below, on the catalog |
| One row, one centre line, on the app's own screens | The catalog check holds the line in every composition the catalog draws, in the app's own font. Every real surface is read by a walk at an audit, since a sweep of the whole app does not run on each release: a slip between two right components can reach the DM |
| An icon lands on whole pixels | At the app's zoom of 1.2 no size of the Icon size table is a whole number of pixels (12 is drawn 14.4), so the browser may stretch one by under a pixel wherever it lands. A dot is held, since there the eye sees an oval |
| A list picked from, a long text and a key in a sentence stand on their line | The layout does not tell where a native list or a long text's field writes its words, and a key inside a sentence stands on the middle of its small letters by a rule of its own. The coverage walk counts what it left unread |
| Motion timing on live screens | A check of the milliseconds on a busy machine fails while the app is right. The times themselves are tokens, held above |
| A surface stands off the window's edge | The observer names one on every run. A window the DM drags may pass the edge on purpose, so its line is read by a person |
| No text cut, no control covered | The observer's lines include every control under a window the DM opened over it, which is no fault, so none can fail a run yet |
| Contrast of text on a screen's real ground | The observer names it. A colour and a ground written by one rule are held below, and the catalog's own words by `stateSweep`. What only a screen shows is not held yet: the two from different rules, a picture under a text, a colour a script sets, a tint over a tint |

The check that holds each rule, a file and a phrase of its code, read by `test/heldBy.test.js` and `test/catalog.test.js`. `tools/rig/look.js` only
reports, and the walks (`coverage.js`, `twins.js`, `controls.js`) are read at an audit: neither stops a release.

| Rule | Held by |
|---|---|
| Colours from tokens | `test/designSystem.test.js` "colours:" |
| Radii from the Radius table | `test/designSystem.test.js` "radii:" |
| One value changed in one place reaches every button, or every word | `tools/behaviour-check.js` "'token.radius'" `tools/behaviour-check.js` "'token.font'" `test/designSystem.test.js` "names no font of its own in a script" |
| Control heights from the Height table | `test/designSystem.test.js` "heights:" |
| Text sizes and roles from the Style table | `test/designSystem.test.js` "fontSizes:" `test/designSystem.test.js` "roles:" `test/designSystem.test.js` "text:" `tools/rig/look.js` "text off the Style table" |
| One text style is one value | `test/designSystem.test.js` "takes every font from a Style value" |
| Space from the Gap table, components and molecules | `test/designSystem.test.js` "gaps:" `test/designSystem.test.js` "margins:" `test/designSystem.test.js` "padding:" `tools/rig/lib.js` "function listSweep" |
| Every space, height and radius is one token | `test/designSystem.test.js` "takes every space, height and radius from a token" `test/designValues.test.js` "writes base.css and the registry from the data" |
| A padding is one or two values; a plateless control overhangs | `test/designSystem.test.js` "pads every part with one or two values" |
| No space from an empty spacer or a text-indent | `test/designSystem.test.js` "builds no space from an empty spacer" |
| A sub-header in a Labelled, 6 from what it names | `test/designSystem.test.js` "function subScan" `tools/rig/look.js` "sub-header outside a Labelled" |
| A component is drawn in components.css alone | `test/designSystem.test.js` "function ownedScan" `test/designSystem.test.js` "function coClassScan" `test/designSystem.test.js` "function scriptStyleScan" |
| Every element that paints or takes input is a component | `test/designSystem.test.js` "writes no look outside components.css" `test/designSystem.test.js` "makes no painted or pressed element without a component" `tools/rig/scenarios/coverage.js` "kinds of element are no component" |
| A component used in one place says why | `test/designSystem.test.js` "writes a reason for each component one screen alone uses" |
| Nothing is drawn as a control it is not | `tools/coverage/judge.js` "fake control" |
| Every button and field is a component | `test/designSystem.test.js` "function buttonScan" `tools/rig/look.js` "button with no component" |
| One row, one centre line | `tools/board-check.js` "lineSweep" `tools/board-check.js` "alignSweep" `tools/board-check.js` "inkSweep" `test/designSystem.test.js` "function nudgeScan" |
| One row, one centre line, on the app's own screens | `tools/rig/scenarios/coverage.js` "rows off their line" |
| A row's line, read off its layout | `test/lines.test.js` "the alignment rule, read off the layout" |
| An icon lands on whole pixels | nothing yet |
| A list picked from, a long text and a key in a sentence stand on their line | nothing yet |
| A check draws in the font of the app | `test/lines.test.js` "reads the family out of the desktop" `tools/rig/scenarios/coverage.js` "the checks draw in another font" |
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
| Every control answers its press | `tools/rig/scenarios/controls.js` "so before the press" |
| Rename in place | `tools/behaviour-check.js` "'row.enter'" `tools/behaviour-check.js` "'row.elsewhere'" `tools/behaviour-check.js` "'row.esc'" `tools/behaviour-check.js` "'row.empty'" `tools/behaviour-check.js` "'row.delete'" |
| Every closing in the shared modules, every rule with its check | `test/designSystem.test.js` "function closingScan" `test/catalog.test.js` "performs every rule of the Behaviour section" |
| Menus, footers, disabled tooltips and pills built only by their builders | `test/designSystem.test.js` "builds menus, footers, things and pills only by their builders" `tools/rig/look.js` "disabled with no why" `tools/rig/look.js` "destructive row not last" `tools/rig/look.js` "footer main button" |
| A drag goes through `uiPull`, or says to `uiDragWire` how Esc takes it back | `test/designBypass.test.js` "drags only through uiPull" |
| No shortcut skips `uiTyping` | `test/designBypass.test.js` "keeps every shortcut off while a field is typed in" |
| A failure is told through `uiFailed` or `uiSaveFailed`; every other message is a named notice | `test/designBypass.test.js` "tells a failure only through uiFailed or uiSaveFailed" |
| A surface is shown and hidden by its motion, never by a style alone | `test/designBypass.test.js` "shows and hides a surface only by its motion" |
| No glyph written as text, in CSS, a page or a script | `test/designBypass.test.js` "writes no glyph as text" |
| A pressed component in a page is a button | `test/designBypass.test.js` "puts a pressed component on a button" |
| No stylesheet made by a script | `test/designBypass.test.js` "makes no stylesheet from a script" |
| Every canvas is on the closed list | `test/designBypass.test.js` "draws on no canvas that is not on the list" |
| A component, a variant and a state only by their row, and each drawn in the catalog | `test/designGrowth.test.js` "draws no component without a row" `test/designGrowth.test.js` "gains no component by a record alone" `test/designGrowth.test.js` "draws no variant without a row" `test/designGrowth.test.js` "wears no state its record does not list" `test/designGrowth.test.js` "draws every variant in the catalog" |
| Every value on `:root` has a row, and every row its value | `test/designGrowth.test.js` "gives every token of base.css a row" |
| A value is written in `values.json` alone, and a role holds none itself | `test/designValues.test.js` "writes base.css and the registry from the data" `test/designValues.test.js` "points every role at raw values" |
| A component is described in its record of `components.json` alone | `test/designComponents.test.js` "writes the component tables from the records" `test/designComponents.test.js` "gives every record the fields its kind needs" `test/designComponents.test.js` "names for each component a function its file still has" |
| A variant one screen alone uses says why | `test/designGrowth.test.js` "writes a reason for each variant one screen alone uses" |
| Solid blue is a listed button, by class or by builder | `test/blueMeaning.test.js` "solid blue fills only the things to press" `test/blueMeaning.test.js` "every solid blue button is on the list" |
| A text and a ground one rule writes are a pair of the Contrast table | `test/designContrast.test.js` "writes a text and its ground only as a pair of the Contrast table" |
| `--g-mute` only on what is kept dim | `test/designContrast.test.js` "lays --g-mute only on what the rules keep dim" |
