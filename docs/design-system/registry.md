# The values of the design system

Every table a test or a tool reads, each once. The rules are in [design-method.md](../../.claude/rules/design-method.md) and
[design-evermist.md](../../.claude/rules/design-evermist.md); what each component looks like is the catalog's (`npm start catalog`).

**A value is changed in [values.json](values.json), never here or in `src/kit/values.css`**: `node tools/design-registry.js` writes the tables between
markers below and the first block of `values.css` from it, and `--check` names what is stale. In `raw` stand the palette and the
scales, in `roles` what each is for, in `tables` the rows as they stand here. A measure that one part of the library takes for itself
stands in `values.css` under that block, by hand.

## Colours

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

What is no colour, no step of a scale and no domain colour:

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

The domain set (design-evermist.md, "The domain set"):

<!-- Domain table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Domain | Tokens |
|---|---|
| Enemy and ally | `--enemy` `--enemy-tint` `--enemy-tint-h` `--ally` `--ally-tint` |
| Fog clouds (Reveal green, Half teal, Hide purple) | `--cloud-reveal` `--cloud-reveal-tint` `--cloud-reveal-glow` `--cloud-half` `--cloud-half-tint` `--cloud-hide` `--cloud-hide-tint` `--cloud-hide-glow` |
| Damage types | set per type in JS as `--c` |
| Recharge | `--recharge` |
| Effect material | set per material in JS as `--c`, the effect picker's rows only |
| Mode frame (Effects magenta, Edit blue) | `--frame-fx` `--frame-edit` |
| Slot crystal | `--crystal` `--crystal-top` `--crystal-h` `--crystal-top-h` `--crystal-off` `--crystal-off-g` `--crystal-off-h` `--crystal-off-fill` |
| Colour picker (the colours a colour is picked from) | `--hues` `--shades` |
| Brand mark (the About mark, the splash's word and its capital line, tracked) | `--brand-word-font` `--brand-word-track` `--brand-tag-track` |
<!-- Domain table: end -->

## Scales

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

<!-- Radius table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Radius | For | Token |
|---|---|---|
| `0` | a square edge | |
| `4` | a checkbox, a key, an item inside a small well | `--rad-small` |
| `6` | every action and field, a menu row, a well item | `--rad-control` |
| `8` | every container: a window, a pane, the dock, a menu, a toast, a tooltip, a well, a frame | `--rad-frame` |
| `999px` | a thing drawn as a pill, an indicator, a round button | `--rad-pill` |
<!-- Radius table: end -->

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

<!-- Icon size table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Icon size | Where |
|---|---|
| `12` | a list row, the Notes tree, a search row, a menu's check and key, a key, in text |
| `14` | a button, a field, a well item |
| `16` | a large button or field, a labelled tool, a menu row, a toast |
| `18` | the toolbar and the rail |
<!-- Icon size table: end -->

## Contrast

What is kept dim on purpose, and which of it takes `--g-mute`, read by `test/designContrast.test.js` and `tools/rig/look.js`:

| Kept dim | Selectors | `--g-mute` | Why |
|---|---|---|---|
| Disabled | `:disabled` `[aria-disabled="true"]` | yes | it cannot be pressed, and says why |
| A long text that cannot be typed in now | `.ui-text[contenteditable="false"]` | no | it is dimmed whole as anything disabled is, and says why under the pointer |
| Spent, or nothing to type | `.off` `.done` `.gone` | yes | it is over, and only its place is kept |
| A separator | `.ui-sub > .key > span + span::before` | yes | the dot between the names of the rows under a sub-header, no word |
| The fight table's HP sample ("-12 damage") | `.ui-cell.field input.sample` | yes | dim so it never reads as real damage |
| A faint control over a picture at rest | `.ui-btn.over.faint:not(.on, .active, .hot)` | no | it only shows that it is there, and comes up whole under the pointer |
| A control over a picture that waits for the pointer | `.ui-pic .ui-btn.over.peek` | no | it is not seen at all until the pointer is on its picture |
| The dashes round a link to nothing | `.ui-mention.miss` | yes | a line round a word that can be read, no text |

The pairs of a text and its ground, read by `test/designContrast.test.js` and `tools/rig/look.js`. 7 is text that is read, 4.5 state text, labels and
meta, 3 icons:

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
| `--g-text` | `--plate-edit-select` | 4.5 |

## Motion

The kinds and their times:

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

<!-- Curve table: written from docs/design-system/values.json by `node tools/design-registry.js`, never by hand -->
| Curve | Value | Use |
|---|---|---|
| `--m-enter` | `cubic-bezier(0, 0, 0, 1)` | everything that opens: starts at once, settles softly |
| `--m-move` | `cubic-bezier(0, 0, .2, 1)` | everything that closes, and what starts and ends on screen (a row, a progress bar): starts at once, since a slow start reads as lag |
| `opacity` | `linear` in, `--m-move` out | on its own track; on the way in it is done by a third of the movement, on the way out it fades on the same curve |
<!-- Curve table: end -->

What plays for as long as it lasts, read by `test/catalog.test.js`:

| Loop | Keyframes | What |
|---|---|---|
| Spinner | `uiSpin` | something is being read or waited for (`.ui-spin`, one 14 ring) |
| Pulses | `tvPulse` | a live dot |
| Breathe | `tvBreathe` | the minimap while the TV is live |
| Bob | `board-bob` | the party marker on the Campaign |
| Music bars | `plBar` | the player's level bars |
| Search bar | `srSlide` | the search reading maps |
| Hint blink | `rings` | the control a hint points at, three times |
| Column blink | `headBlink` | a sorting column title as its rows fall out of order, three times |
| Mode frame | none: a canvas, modeFrame.js | the clouds drifting and the stars twinkling round the row while it wears the mode frame |
