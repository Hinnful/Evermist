---
paths:
  - "{index,stage,splash}.html"
  - "closed-screens/**"
  - "src/{kit,pages,ui,combat,gallery,notes,search,spells,world,player}/**"
  - "src/content/moduleTextPanel.js"
  - "src/cursor/companionSwitch.js"
  - "src/fog/fogControls.js"
  - "src/i18n/i18n.js"
  - "src/mcp/mcpConnect.js"
  - "src/reference/{bookImport,loadWindow}.js"
  - "src/render/{fogPreview,gridCalibrate,playersView}.js"
  - "src/rooms/{floorPlan,roomCard,roomPanel,roomSwitcher}.js"
  - "src/scenes/{mapProgress,sceneDelete,syncSettings,trashPanel}.js"
  - "src/shapes/{cornerRound,shapeContextMenu,shapeMenu}.js"
  - "test/{design*,kitRules,catalog,behaviour,texts}.test.js"
  - "tools/behaviour-check.js"
  - "tools/catalog.html"
  - "tools/catalog/**"
  - "tools/rig/{look,contrast}.js"
---

# The design system in Evermist

What [design-method.md](design-method.md) leaves to this app. "The user" there is the DM, "the work" is the map and the Campaign. The library is
`src/kit/` (`src/kit/CLAUDE.md`), each part under its own comment; the values are `src/kit/values.css`, the rules of behaviour
`tools/catalog/behaviour.js`, and `npm start catalog` shows them all. Layout and what is one screen's own: the `dm-ui` skill.

## Its things and its colours

- A pill is a thing of the game: a spell, a level's slots, an ability's uses, a condition, an attack, a challenge rating. A full crystal spends,
  an empty one gives one back.
- **A spell, a rule, a condition, a creature, an article and a map named on any page are the same link**; a creature and a fight wear the enemy's
  colour, dashed is a page that is gone or not in the Reference. Only a name's first mention on a page links. The fight table keeps its own pills. A name on
  a pill starts with a capital (`uiCapital`); the stored text keeps its own.
- **The domain set** (the `--enemy` block of `values.css` and what follows it) belongs to its own parts, never to the interface: enemy and ally,
  the clouds, the damage types and effects (`--c`), the mode frame, the crystals, the brand mark.
- **Show on TV is always solid blue**, TV found or not.
- The blue tint also says a mode is on: snap, straighten, Two maps, an armed Door, a closed eye; an open eye stays grey. A repair in force wears its own colour:
  Merge green, Cut out red, Split yellow.
- **One name plate for every name the DM can rename.** Alegreya is the TV's alone.
- The minimap's tools rest at 40%, on purpose. A place for a file is dashed at all times and turns blue under one.

## Texts here

What goes back to its first values is "↺ Reset", a tertiary button. A failure goes through `kit.failed`, a refused save of the DM's data through `uiSaveFailed`, what goes to the Trash through `uiTrashed`, and
`uiTrashRefused` when the disk refuses. A size goes through `formatBytes`, a count through `t.plural`. "What others would see at once" is what the
players would.

## Behaviour in the app

The map's Space is Send to the TV whatever has the focus, so there Enter presses a control. `?` opens and closes Help, Ctrl+F the search, M the
Campaign, E Effects; Ctrl+F and `?` work from any window. Ctrl+Z takes back every setting of the map too. A window opened from code comes from its rail button; Notes the DM shut stay shut until its rail button. What only the
app can show, by the ids its checks name:

- `esc.order`: `UI_ESC_ORDER` (`escape.js`) is the whole order; a new free window gets its steps there first. With two maps the bar shows what the
  column holds, and a key for the column reaches it from the DM window (`paneEditRowKey`).
- `esc.window`: with nothing picked or in hand, Esc on the map or the Campaign steps back the window opened or pressed last (`fwCloseTop`).
- `esc.campaign`: a road ends as far as it was drawn, a group's outline goes, then the tool, the pick, the last window, then the Campaign closes.
- `esc.notes`, `esc.bestiary`, `esc.spells`, `esc.fight`: one step a press: the field or cell being typed in, the import, the picks or
  the picked row, the editing, then the window.
- `esc.veil`: the same in the app. The music download drops its ticks first. `esc.search`: the search closes whole on one Esc, its field included.
- `keys.typing`, `keys.lists`, `keys.kept`: the fields' own rules (the method, "Behaviour").
- `keys.backspace`: Delete or Backspace off the text deletes nothing while a page is being edited.

The TV's pages have no controls: there Esc only leaves full screen, and none of the interface's motion reaches it.

## What is checked

- `npm test`: the ban, the contrast, `kitRules`, `designContrast`, `catalog`, `behaviour`, `texts`. The gate performs the rules of behaviour on the
  catalogue's live examples (`behaviour-check`); a rule only the app can show is a check of the `prep` blocker when its failure would stop the DM.
- **Held by no check that stops a release**: motion's timing, a cut text, a covered control, a text on a screen's real ground (`tools/rig/look.js` names
  them in a run), the line of a row, the look-alikes on the app's own screens.
