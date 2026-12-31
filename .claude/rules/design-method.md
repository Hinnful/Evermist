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

# The design method

How an interface looks, speaks and answers, in any application. What the library shows by itself is not repeated here: the comment over a
part says what it is and when it is used, the file of values what each value is for, the catalogue's rules of behaviour what a press does.
"The work" is what the user works on under the windows. What only this project has stands in its own file.

## What an element says

- **Shape says what it is.** A rounded rectangle round one label is an action of the application: add, save, pick, type. A frame round several
  things is a container. A pill is a thing of the subject: the pointer on it tells more, a press opens it or uses it up, and in one that counts only
  what is counted is pressed. A sunk rectangle is typed into. A lone icon is a press with no plate at rest. A dot and its word are a status. A
  count is plain dim text, never a badge. A dashed outline is empty or unrecognised.
- **Fill says how important it is, colour its state, a line where the focus is.** No fill says "picked", no colour stands on an action at
  rest but the primary's, no line frames a button at rest.
- **The solid accent is "press this", the accent tint is "picked"**, on or in hand. A picked value in a well or a field stays grey. A window may show
  more than one primary, one an area. Never put every control on a filled plate: a wall of plates is noise.
- **What takes something away is red only under the pointer**, wears the trash and stands at the right of a footer, a dialog or a list's bar; solid
  red is a delete question's last button alone.
- **A chevron stands inside its control and promises a list**; a control that opens a window has none. **⋯ is a menu of actions**, never the way
  to settings, which is a gear.
- **A yes or no is always the switch**, never a well of two.
- **A link to another page has one look, one card under the pointer and one press everywhere.** What is counted stands after a name, never before.

## How it stands

- **The fewest values and the fewest exceptions.** A size that is no step of a scale takes the nearest step; no step is added and no hue changes.
- **A title is at least 2 larger than what it stands over**, never only bolder, in sentence case.
- **A gap inside a block is smaller than the space round it**, both measured on ink; a label stands nearest to what it names. Switch rows of one
  group touch, one block after the wells and fields of their section.
- **Texts with no plate in one row share a baseline; a plate, an icon and a switch centre on the capitals of the row's main text**, or on the whole
  block beside two lines or more. A text over 1.5 times smaller than the main one takes a line of its own. A glyph with no capitals (✓ › × +) is an
  icon, never a character. Nothing is nudged by a pixel.
- **A padding is one value or two.** What has no plate at a frame's edge lines up by its ink and overhangs by its own padding.
- **A state never swallows a plate**: one inside a row that lights is a layer that moves with it, and a row with a state keeps it under the pointer.
- **What is disabled says why** under the pointer, or in a menu row's second line, and answers no press and no key. The focus ring is the keyboard's alone.
- **Text is read on the ground it is really drawn on**, a picture taken as the worse of black and white: 7 to 1 for what is read, 4.5 for
  labels, meta and states, 3 for icons and thin lines. What is dim on purpose is a list, not a choice.
- **A control is never drawn on a canvas**: no key reaches it.

## What is put together one way

- **Every list has one anatomy**: title and Add at its head, the search under it, rows with ⋯ under the pointer, and a right click anywhere on a
  row or its heading opens that same menu, Delete last. A menu's Delete has no trash, so the names keep one column.
- **One main button a footer**, at its right end; Close is last in a header.
- **Nothing here**: a title, one line, the Add button. A search says "Nothing matches".
- **A toast is one line**; a title with its text is a callout.
- **When one surface hides another, the last one used comes to the front**; moving either away is the second choice. A surface stands on its own side of
  what it hangs from, else on the other, else pinned inside the window, scrolling.

## Motion

- **A surface comes from what opened it and goes back there**, each by its kind, through the one shared part. A surface no kind fits is a decision here.
- Nothing starts slowly, bounces or grows from nothing. Closed while opening, it turns back from where it stands.
- **Measured from the press**: seen whole within its fade plus 50 ms (one with no fade, within 50), at rest within its entry plus 50.
- A drag, typing and the work never move by themselves; rows glide wherever a list changes its order. The system's reduced-motion setting is not read.

## Texts

- **Button**: a verb, and what it acts on where that is not plain; no full stop, "…" only before a file window.
- **Title**: a window is named by what it holds; a question asks about the act itself, and its button repeats the verb.
- **Failure**: the title is what could not be done, "The file could not be opened", «Не удалось открыть файл»; under it why or what to do now, last what
  the system answered.
- **Undo before a question**: what can be undone is done at once with Undo in a toast, and what goes to the Trash says so. A question stands only before
  what cannot be undone, or what others would see at once.
- **Marks**: “ ” round a name, « » in Russian; the straight '; the one sign …; a dash is " - ", and – stands only between two numbers.
  A unit follows a space; Russian takes the decimal comma.

## Behaviour

One thing the user does has one answer on every screen, and each answer is a shared part's: a screen says what saving, closing or a pick means and
writes no Esc, outside press, drag or front order of its own.

- **Fields**: Enter, Esc, Tab and a press elsewhere all keep what was typed, save it once and leave the field. Nothing puts an old value back but
  Ctrl+Z; an emptied name keeps the old one, a number past its range takes the nearest end and refuses letters. No shortcut fires while a field is typed
  in; a list driven by typing has its keys first. What closes or switches saves the field the caret is still in.
- **Common controls** apply and save at once. A greyed one says why and answers nothing.
- **A menu** closes on Esc, a press outside, the wheel and its own button, and keeps the keys from the work. **A pop-out** that scrolls closes on
  the first two and its button, stays under the wheel, and its outside press also does what it lands on. **Over a veil** Esc and a press on the dark close
  the last window alone, which stands in the middle every time; one that waits for work answers neither.
- **A free window**: the last opened or pressed is in front, with no exception; it keeps its place and size; Alt+Left and Alt+Right are Back and
  Forward. It opens with the keys left to the work and no caret in its search.
- **Esc puts down one thing, the nearest first**, by one written order for the whole app; in a drag it takes the drag back and nothing else.
- **Look-alikes**: a second press on what opened a thing, or its key, closes it; a tool in hand is put down the same way. A right click on a
  control with a chevron opens its list; one on the work picks what a left click would and never changes the mode. Up and Down walk any menu's rows, Enter
  presses, Right and Left open and shut a submenu. A press on a row opens its page and drops the ticks, on the open row it changes nothing; Ctrl+click
  picks several; Ctrl+R names the one under the pointer. A row dropped outside its list stays. Enter and a double-click finish a shape drawn point by point,
  Delete takes its last point back, a right click on a point offers to delete it; Enter opens the points of what is picked. Delete takes what is picked with no question and Ctrl+Z brings it
  back, out of the Trash too.
- **A new or changed rule** lands in one change with its line in the catalogue's rules, its live example and the check that performs it, seen red once.
  A new control answers as its look-alikes do.
