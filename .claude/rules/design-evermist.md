---
paths:
  - "index.html"
  - "stage.html"
  - "splash.html"
  - "closed-screens/**"
  - "src/kit/**"
  - "src/pages/**"
  - "src/ui/**"
  - "src/combat/**"
  - "src/gallery/**"
  - "src/notes/**"
  - "src/search/**"
  - "src/spells/**"
  - "src/world/**"
  - "src/content/moduleTextPanel.js"
  - "src/cursor/companionSwitch.js"
  - "src/fog/fogControls.js"
  - "src/i18n/i18n.js"
  - "src/mcp/mcpConnect.js"
  - "src/player/**"
  - "src/reference/bookImport.js"
  - "src/reference/loadWindow.js"
  - "src/render/fogPreview.js"
  - "src/render/gridCalibrate.js"
  - "src/render/playersView.js"
  - "src/rooms/floorPlan.js"
  - "src/rooms/roomCard.js"
  - "src/rooms/roomPanel.js"
  - "src/rooms/roomSwitcher.js"
  - "src/scenes/mapProgress.js"
  - "src/scenes/sceneDelete.js"
  - "src/scenes/syncSettings.js"
  - "src/scenes/trashPanel.js"
  - "src/shapes/cornerRound.js"
  - "src/shapes/shapeContextMenu.js"
  - "src/shapes/shapeMenu.js"
  - "docs/design-system/**"
  - "test/design*.test.js"
  - "test/kitRules.test.js"
  - "test/catalog.test.js"
  - "test/texts.test.js"
  - "tools/behaviour-check.js"
  - "tools/catalog.html"
  - "tools/catalog/**"
  - "tools/design-registry.js"
  - "tools/design-registry/*.js"
  - "tools/rig/look.js"
---

# The design system in Evermist

Loaded with [design-method.md](design-method.md) when you work on the interface. The method says what holds in any application; this file
holds what is Evermist's own. **The library that draws is `src/kit/`** ([closed-screens.md](closed-screens.md), `src/kit/CLAUDE.md`), the
values are in [docs/design-system/registry.md](../../docs/design-system/registry.md), and every component is shown in the catalog
(`npm start catalog`). Layout and what is one screen's own stay in the `dm-ui` skill. "The user" of the method is the DM, and "the work" is
the map and the Campaign.

## The look's values

- **A value many parts share is changed in `docs/design-system/values.json`**, then `node tools/design-registry.js` writes the first block of
  `src/kit/values.css` and the tables of the registry; both are committed. A step that moves everywhere is its raw value; one place that
  leaves a shared step points its role at another raw value. A new one is a raw value, a role, a row in `tables` and a Russian name in
  `tools/catalog/names.js`; a raw value no role uses goes. A measure of one part alone stands under that block, by hand.
- **The accent is blue**: solid `--b-solid`, the tint `--b-tint`, text and icon on it `--b-icon`. The grey plate is `--g-field`.
- **Corners**: a press is 6, a container 8 (the dock is one too).
- **The interface font is the system's; Alegreya is the TV's alone.**
- **Proximity**: a sub-header stands 6 from its control and 16 from the block above; a section title 12 from its content; switch rows of
  one group are 28 each.
- **Row heights**: a list row, a table row and a row of the Notes tree are 32. A menu row is 28.
- **The name plate is one skin for every name the DM can rename**: the window's grey, the field's under the pointer, and its
  own shape and shadow in the `--plate-*` values.
- **Shadows**: a bar over the map pops as a menu does; the dock, the toolbar and a tile lie in their layer and have none.

**Alignment** is written once, in `primitives.css`: the trim to the capitals, the middle of a row, an 11 word beside a 12 one. The to-hit is
Meta strong (`--t-meta-strong`), so an attack is one size and one line; a Pathfinder strike's lower bonuses are Meta. A status word's dot is
7 on screen. Typed text cannot be trimmed, so its line is lifted by `--low` (`uiTypedLine`, `controls.js`). The look itself is
the DM's, on a mockup: no check measures a line.

## The domain set

**The domain set keeps its own colours**: enemy and ally, the three fog clouds, the damage types, the effect
material, the mode frame, the slot crystal and the brand mark. Their
roles sit in `values.json` beside the interface's, and only their own parts take them.

**The mode frame** is the one frame round the row over the toolbar (`modeFrame.js`): a nebula with a
few still stars slowly twinkling, blue while an edit is open (a room's or an effect's, a column's included), magenta
while the row shows the Effects controls, none otherwise, and the row's border takes its colour. The toolbar itself
never wears a frame. It rises and leaves
with the row (`bar`).

## The shape rule's examples

- A pill is a thing of the game: a spell, a level's slots, an ability's uses, a condition, an attack, a challenge rating. A Pathfinder trait wears
  it ahead of its details. A rounded rectangle is what the app does.
- **What is counted is one grey pill** (Thing control): its words, a hairline, its crystals, or the crystals alone in a text. A spell with uses of
  its own is its link going on into its crystals in the link's tint. A full crystal spends, an empty one gives one back.
- **A spell, a rule, a condition, a creature, an article, a map named on any page is a Mention**, a caster's rows included; a creature
  and a fight are in the enemy's colour. Only a name's first mention on a page links. The fight table keeps its own pills: their
  parts carry an attack's logic.
- A dashed outline is an attack the reader did not parse, a link whose page is gone or not in the Reference.
- **A name on a pill starts with a capital** (`uiCapital`), however the text it was read from writes it; the stored text keeps its own.
- **Over a picture** a control wears the button's `over` variant, or it vanishes on snow or in the dark: the minimap's buttons,
  ⋯ on a Pictures tile, a column's close over the map, the Campaign's column chips, and two marks: a Pictures tile's "TV" (the status
  word on its plate) and the L or R on a map a column holds.

**Show on TV is always solid blue**, TV found or not: blue says press this, and the line under it says whether
a TV is found.

## The components' own looks

- **The blue tint** is on the active column chip, snap, straighten, the edit row's Select, Pen or Bend, Two maps,
  the open rail tab, the Door button while Door is armed, a closed eye; an open eye stays grey. A repair in force wears its own colour:
  Merge green, Cut out red, Split yellow.
- **Red**: `--r-text` on `--r-tint` under the pointer, `--r-solid` on a delete question's last button.
- **Controls are 28, 24 in dense places.** `kit.press` is every button: alone it is secondary, `kind` `primary` the area's main action,
  `tertiary`, `icon` an icon button, `link` a link; `danger: true` the destructive kind, `dense` the 24 form.
  Close is 28 in a window, 24 in the dock and in rows. Every button but Large, Round and Link has side
  padding 12 with or without an icon or chevron, 6 dense, and one 14px icon.
- **An icon** is one drawing of `icons.js`, its size a row of the Icon size table, its line `--icon-stroke` (1.2) CSS px. A monster is the
  horned head, a sound the wave, a room the square with a wall. A weather glyph keeps its own box and still takes the line width. A text
  action that resets is "↺ Reset".
- **A chevron** stands 6 from the right edge, 12 in a button.
- **A well** has radius 8, 2px padding, the pick on `--g-pick`, or the blue tint (`tint`). It is 28 tall with 24 items at radius 6, a word
  12 from the item's edges and trimmed to its capitals, an icon 14; a row's action bar takes the 24 well (`dense`) with 20 items at radius 4.
- **A divider** runs the rail's full width too, and keeps 8px clear on each side in a toolbar strip.

| Tier | Rest | Hover | Pressed |
|---|---|---|---|
| Primary | `--b-solid` | `--b-solid-h` | `--b-solid-p` |
| Secondary | `--g-field` | `--g-hover` | `--g-pick` |
| Tertiary | none | `--g-field` | `--g-hover` |
| Destructive tertiary | none | `--r-tint` | `--r-tint-p` |
| Solid red | `--r-solid` | `--r-solid-h` | `--r-solid-p` |

- **Disabled** is 40% opacity. A screen greys a control by `disabled`, the why in words; the library sets `aria-disabled` (a native `disabled`
  shows no tooltip in this Electron) and one guard swallows its press. A menu row's why is its `hint`. **Focus** is a 2px `--b-icon` ring with a 2px offset.
- **A plate on a row** is a `--g-lay-*` layer: an icon button on a row
  lights `--g-lay-field` under the pointer and `--g-lay-pick` pressed. A plate that carries `--g-text` stops at `--g-pick`
  (the to-hit). A row's own hover: open `--b-tint-h`, ticked or playing `--g-pick` with its meta in `--g-text`. `.open` is the held hover
  look on a button, a tool, a thing or a flush row. A menu's keyboard row is `.hot` (`uiMenuPoint`), its key and second line `--g-text`; a
  row's `.peek` part is a library's ⋯, the fight's add square.
- **Contrast**: main text is `--g-text`, state text `--b-icon`, `--r-text` and `--y-text`, the dim one `--g-dim`, the muted grey
  `--g-mute`; a tint is composed over `--g-bg`. `test/designContrast.test.js` reads each pair the stylesheets write
  against the values, and `look.js` what lies under a text on screen in a rig run.

## Molecules

These have no meaning without this app; every other part is described in the catalog.

- **Dock** (`.ui-dock`): the rail of the app's places and the pane beside it, over the map on the right
  edge.
- **Player** (`.ui-player`): a round button beside what sounds now and its state, the
  volume under them, at the head of Music and Sounds; nothing playing dims the name. The bars alone stand in a row's icon place.
- **Dock section** (`.ui-sec`): a title, its switch, its blocks (each a Labelled), wells and fields; 16 padding, a line under it.
- **Crystals** (`.ui-gems`): what is spent one at a time, a press each; at the end of a Thing control or of a spell's link.
- **Name plate** (`.ui-plate`): a name lying on the map or a picture: a group, a map, a road, a picture; a group's count after
  it. Blue while what it names is picked, the edit ring while it is typed.
- **Map print** (`.ui-print`, `.ui-pin`): a map on the Campaign and in a group's hand of
  cards, framed in black. The open one's hairline is blue and twice as wide, a picked one and the one a drag would land on wear a blue
  outline. The whole of a map there, pressed and dragged, is `.ui-mapcard`: the print with its name on it, or the diamond with the name
  beside, and with two maps on the letter of the column that holds it.
- **Screen** (`.ui-screen`): the TV drawn small, its glow saying whether it is on.
- **Turn order** (`.ui-turns`, `src/kit/tv/turns.js`): the names the players read on the TV, drawn on a canvas, so its values stand in that
  file and here, in a TV 1080 high. A name is Alegreya 700 at 29 (2.7%), white with 16% of the fog theme's door light, a monster
  red (222, 46, 38) in every theme; between two names 41 with a diamond of 5 in the accent, 50 from line to line, 52 from the edge to the
  last. Under them the mist in the theme's own fog, a dark halo and a glow of its accent round each letter.
- **Screen frame** (`.ui-frame`): round the whole map while it shows something else than it is: the players' view with its word, and
  what Reveal all or Hide all would leave.

**What is drawn on a canvas**: the map and what lies over it, the minimap, the empty screen's fog, the mode frame, the companion
and the TV's own.

## Motion here

Surfaces move through `motion.js` alone, in the times of the `--m-*` values (`test/kitRules.test.js`). What lies on the Campaign, the cover a
map changes under, a picture on the TV and the minimap's dimming glide in their own way.

- **Five times and three shifts**: 40, 60, 90, 100 and 150ms; 6, 12 and 20px.
- Opened from code with no trigger, a window comes from its rail button. The library asks `motionOpen(el)`, never `hidden` or `style.display`.
- What never moves takes in the map and its fog, a scene switch, the TV and the Player; the hover colour changes at 100ms.
- **What presses**: the Primary, Secondary, Tertiary and Destructive buttons and a labelled Tool
  at .97; the Icon button, the Well item, the Tool and the rail button at .92. The shrink rides the `scale`
  property (`base.css`, "PRESS").

## Texts here

`test/texts.test.js` holds the marks, the titles of failures and the sizes. A button is "Import" or "Delete map"; a question
"Reveal the whole map?"; a failure "The map could not be opened", «Не удалось открыть карту» (`kit.failed`; a refused save of the DM's data
is `uiSaveFailed`); an empty list "No music yet". What goes to the Trash says so through `uiTrashed`, and `uiTrashRefused` when the disk
refuses. "What others would see at once" is what the players would. A file's size goes through `formatBytes`, a count through `t.plural`.

## Behaviour

The catalog's pages of the field, the common controls, the menu, the pop-out, the toast, the veil, the free window, the resize handle, the
rail square and the list row show their rules live (`tools/catalog/behaviour.js`), and `node tools/behaviour-check.js` performs them
there; the `esc` and `keys` rules are held in the app.

| Shared part | Its code | What a screen calls |
|---|---|---|
| Fields | `field.js`, `controls.js`, `typeList.js` | `kit.type`, `kit.search`, `kit.longText`, `kit.field`, `kit.noteField`; `does` says what saving means, `kit.settled` saves for `keys.kept` |
| Common controls | `controls.js`; the picker's is `colorPicker.js` | `kit.switchRow`, `kit.tick`, `kit.slider`, `kit.swatches`, `kit.picker` |
| Windows over a veil | `menu.js`, `surfaces.js` | `kit.window`, `kit.ask`, `kit.say`, `kit.failed` |
| Menus and pop-outs | `menu.js`, `surfaces.js` | `kit.menu`, `kit.popout`; a control with a chevron opens its list by a right click too |
| Toasts | `toast.js`; a first-time hint is `callout.js`'s | `kit.toast`, `kit.notice`, `kit.callout` |
| Free windows, resize handles | `freeWindow.js` | `kit.float`; each keeps its place and size under its own key on this computer |
| Esc over the map | `UI_ESC_ORDER` in `escape.js` | the steps handed to `kit.board` and the map's hands (`mapHands.js`) |
| Drags | `uiPull` in `controls.js` | `does.pull` |
| Rename in place | `field.js`; a list's row, `libraryList.js` | `kit.list`, `kit.board` |

- **A field's focus line** is 1px blue in a field and a long text, 2px in a cell.
- **Over the map Space is Send to the TV** whatever has the focus (`input.js`), so there Enter presses a common control.
- **Over a veil** stand a question, What's new, Help, TV setup, module text, the music
  download, the search and a map being saved, which waits for its work. `?` opens and closes Help and Ctrl+F the search, as M does the
  Campaign and E Effects.
- **A menu's pick** in the Bestiary and the Reference leaves the keys with the window, so the next Esc is its own.
- **A window** stops 8 inside the app, and 8 from the rail. A press on a blank part of Notes leaves the keys with the map.
- **Resize handles** are the dock's, a list's, a table column's, the one between two maps and a window's.

In the app:

- `esc.veil`: the same Esc in the app. The music download drops its ticks first; a press on the dark closes it at once.

Where a toast stands. Only the floor plan's hears Esc, while the focus is in it:

- `toast.stand`: a toast stands over the toolbar and over the row open above it, and moves up as a row opens under it.
- `toast.dock`: it stands left of the dock and of the pane open in it, moving as the pane opens and shuts.
- `toast.hint`: it stands over a first-time hint, which points at its button and cannot give way, and stays there until the tools next move.
- `toast.card`: it stands beside the minimap's card, and over it where there is no room beside.

A free window's rail button; the catalog shows each rule twice, on the window's page and on the rail square's:

- `window.raise`, `window.shut`, `window.open`: its rail button, below.
- `rail.raise`: it brings the window up while another one covers part of it.
- `rail.shut`: it shuts the window when the window is in full view.
- `rail.open`: it opens a shut window where the window stood, over the others.

The order of Esc. The window last used stands in the one order too, ahead of the Campaign, since Esc from the map closes it. The TV's
pages have no controls and none of this: there Esc only leaves full screen. With two maps a key for the picked column's own pick or view
reaches it from the DM window too (`paneEditRowKey`):

- `esc.order`: one Esc puts down one thing, the nearest first, and with two maps the bar shows what the column holds then: the rows ticked in the list in use, the grid's fitting, the picture on the TV, an effect armed at a size,
  a line half drawn, a tool armed for one use (the door, a split of the picked), the pick a level at a time, the tool, Effects mode, the window last used.
- `esc.window`: with nothing picked or in hand, Esc on the map or the Campaign steps back the window opened or pressed last
  (`fwCloseTop`): Notes, the Bestiary, the Reference, the fight table, the dock's pane.
- `esc.campaign`: on the Campaign the same: a road ends as far as it was drawn and a group's outline goes, then the tool, then the pick,
  then the window last used, then the Campaign closes onto the open map.
- `esc.notes`: Esc leaves the field being typed in, then shuts Notes.
- `esc.bestiary`, `esc.spells`: Esc steps back one thing a press (the import, the picks, editing), then shuts the
  window with its page.
- `esc.fight`: Esc leaves the cell, then drops the picked row, then shuts the fight table, one a press.
- `keys.backspace`: Delete or Backspace off the text deletes nothing while a page is being edited.

Look-alikes that name this app's tools:

- `twins.tools`, `twins.rest`: a second press on the tool in hand, or on its key, puts it down; Brush or Room pressed in Effects leaves the mode with that tool.
- `twins.undo`: Ctrl+Z takes back every setting of the map, Time of day, Weather and Room names too.

## What is checked, and when

- **The ban** and the library's own rules run in `npm test`: `test/closedScreens.test.js`, `test/kitRules.test.js`, `test/designContrast.test.js`,
  `test/designValues.test.js`, `test/catalog.test.js`, `test/texts.test.js`.
- **The gate performs the rules of behaviour** on the catalog's live examples (`behaviour-check`). A new one gets its entry in
  `tools/catalog/behaviour.js` with what the stage tells (`tools/catalog/stage.js`), and its steps in `tools/behaviour-check.js`. A rule only the
  app can show is a check in the `prep` blocker when its failure would stop the DM at the table.
- **Held by no check that stops a release**: motion's timing on a live screen, a surface at the window's edge, a cut text, a covered control and
  the contrast on a screen's real ground (`tools/rig/look.js` names those in a run), the line of a row and the answers of look-alikes on the app's own screens.
