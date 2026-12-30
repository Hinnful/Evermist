---
paths:
  - "index.html"
  - "stage.html"
  - "splash.html"
  - "src/css/**"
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
  - "src/player/initiativePanel.js"
  - "src/player/minimap.js"
  - "src/player/panes.js"
  - "src/player/tvControl.js"
  - "src/player/tvOneInch.js"
  - "src/render/fogPreview.js"
  - "src/render/gridCalibrate.js"
  - "src/render/playersView.js"
  - "src/reference/articlePage.js"
  - "src/reference/loadWindow.js"
  - "src/notes/linkCard.js"
  - "src/reference/ruleLinks.js"
  - "src/rooms/floorPlan.js"
  - "src/rooms/roomCard.js"
  - "src/rooms/roomPanel.js"
  - "src/rooms/roomSwitcher.js"
  - "src/scenes/mapLoader.js"
  - "src/scenes/sceneDelete.js"
  - "src/scenes/syncSettings.js"
  - "src/scenes/trashPanel.js"
  - "src/shapes/cornerRound.js"
  - "src/shapes/shapeContextMenu.js"
  - "src/shapes/shapeMenu.js"
  - "docs/design-system/**"
  - "test/design*.test.js"
  - "test/blueMeaning.test.js"
  - "test/catalog.test.js"
  - "test/heldBy.test.js"
  - "test/texts.test.js"
  - "tools/behaviour-check.js"
  - "tools/board-check.js"
  - "tools/catalog.html"
  - "tools/catalog/**"
  - "tools/coverage.js"
  - "tools/coverage/**"
  - "tools/design-growth.js"
  - "tools/design-registry.js"
  - "tools/design-registry/*.js"
  - "tools/rig/look.js"
  - "tools/rig/states.js"
  - "tools/rig/scenarios/controls.js"
  - "tools/rig/scenarios/coverage.js"
  - "tools/rig/scenarios/twins.js"
---

# The design method

How an interface is built and grows, for any application on any technology that has the thing a rule names: a rule about the
pointer binds where there is one, a rule about a key where there are keys. It says what must hold; which value, component or colour
holds it is a table of the project's registry, called here by its name. What only this project has stands in its own rules file.
"The work" is what the user works on under the windows: a document, a drawing, a page.

## Four axes

Every element answers four questions, each from a closed set. An element that needs an answer the set lacks
is a decision for these rules, never a one-off.

| Axis | Question | Answers | Never |
|---|---|---|---|
| Shape | How do I interact with it? | the shape rule below | promises what is not there: a pill with no hover details, a plate that does not press |
| Fill | How important is it? | primary (the solid accent), secondary (grey plate), tertiary (no fill until hover) | says whether it is picked |
| Colour | What state is it in? | the accent tint: picked, on, mode in hand; the solid accent: press this; red: danger; amber: warning | colours an action at rest, except the primary |
| Line | Where is focus, what is being edited? | the keyboard focus ring, the edit ring of a field, the insertion line of a drag, the frame of a mode | frames a thing or a button at rest |

## The shape rule

- **A plate round one label is a press.**
- **A frame round several things is a container**: a menu, a well, a group's frame, a toast, a window, a pane. Its corner is
  larger than a press's (the Radius table).
- **A pill is hover for details.** Only a thing whose hover shows more wears one.
- **A link that opens another page has one look**, whatever it opens and wherever its name stands, in a text or in a row: a tinted pill of
  its line's height. The pointer on it shows its card, a press opens the page. A count beside it never changes it.
- **A sunk rectangle is a field you type into.** The well's pick-one pill never wraps a field.
- **A lone icon is a press**, and at rest it has no plate; the plate comes only with a state.
- **Plain text is text.** A count is plain dim text, never a badge.
- **A circle or a dot is an indicator.** A status word is a dot and the word.
- **A dashed outline is empty or unrecognised**: a drop zone, a thing the reader did not parse, a link to something deleted.

**The one exception: a control over a picture keeps a dark plate at rest**, or it vanishes on a light or a dark part of it. None
draws a line or a shadow of its own.

**A yes/no is always the switch**, never a two-item well.

## Tokens

**Every value stands in one data file, in two layers.** The raw layer is the palette and the scales, by neutral names; the role layer says what
a value is for and points at a raw one, holding none itself. The styles and the registry's tables are written from the data by a
command, never by hand. Another application, on any technology, keeps the roles and brings its own raw layer; each role says whether it
is any application's or belongs to this one's subject.

Colours come from the Token table and nowhere else. Three things stay literal: a near-black shadow, veil or dark ground behind a
picture (never as text colour), and white text on a solid fill laid by the same rule.

A set of colours that belongs to the subject of the application, not to its interface, keeps its own (the Domain table). The interface
palette and the shape rule do not reach it, and only the selectors of its row use it.

A change of hue is not on the table: the palette is unified and lifted for contrast, never recoloured.

What pops over a pane has a shadow (a menu, a toast, a tooltip, a row's action bar), and so does a window; nothing that lies in its
layer has one.

## Scales

Every size is a step of a scale: heights, corners, text styles and spaces each have their table. Heights bind the atoms; a layout size
(a pane, a list, a canvas) is free. Type sizes and gaps bind every rule in every stylesheet. **Every space, height and radius is one
token**, so changing one is one line of the data. Every value has a row in one of the tables, and every row its value: a new step of a
scale is a decision for the scale's table. Only zero, a 1px hairline, a drawing's
own size inside an icon or a pseudo-element and the layout sizes stay literal.

**One text style is one value.** Components and screens take a style of the Style table whole, never a size, weight, family, line
height or letter spacing of their own, so changing a style is one line. An atom may set only a unitless line height for text that runs
onto more lines, which follows the style's size.

**Each level is a visible step**: a title is at least 2px larger than what sits under it, never only bolder.

Gap, padding and margin take a value from the Gap table: a value between two rows of it takes the nearer, a tie the larger. Padding and
margin inside an atom come with the atom.

**Proximity**: a label sits nearer the thing it names than anything else. A sub-header stands nearer its control than the block above,
and a section title nearer its own content. Switch rows of one group touch and read as one list; they sit together as one block after
the wells and fields of their section, never between them. A gap inside a block is smaller than the space around it, both measured on
ink (a title to its text, the text to its action, against the surface's padding).

**Alignment: one row, one line.** Texts with no plate in one row stand on one shared baseline, whatever their sizes: a status word and
a unit are such texts. The segments of one pill share one baseline too. A plate that stands alone (a button, a field, a key, a thing)
centres on the capitals of the row's main text. A dot or an icon lands on whole pixels. A text more
than 1.5× smaller than the row's main (largest) text does not share its line: it goes on its own line, as a label above
a number or a source under a name. An icon, a plate, a switch or a button centres on the capitals of the row's main
text, by the middle of its box; a glyph with no capitals by its ink. Beside a block of two or more lines of text (a
name over its source, a title over its description), a box centres on the block as laid out, from its first line's
line box top to its last line's line box bottom; a single line keeps its capitals' middle. Text in a plate centres on cap height,
never on baseline maths, and the plate centres on the row; each text is trimmed to its capitals and moved
by layout alone, never a pixel nudge. A glyph with no capitals beside text (✓ › → × + ·, an arrow key) is
an icon of the library, which centres by its box, never a text character; a character the user types,
shown as the key to press, stays text. The components hold this rule.

**No uppercase**: a heading is sentence case. **No coloured stripe on a block's left edge**; a divider is a grey line.

## Atoms

An atom is the smallest piece a screen is built from, with one look and one size. The Atom table says which selector is which atom; a
new control has its record before it ships. An atom's component draws it alone: every property it owns (height, padding, radius,
fill, colour, font, line height, gap, alignment, its icon's size) is set with the component and nowhere else. What stays with a screen
is its layout: width, margins, place. A catalog draws every component in every variant and state.

**A component is one record** in one data file, atoms and molecules alike, and everything said about it stands there: its name, whether
any application has it or it belongs to this one's subject, what draws it and what builds it, the measures it alone holds, the parts that
stand inside it, its variants and what each is for, the states it may wear, and its words in the catalog. The registry's tables of
components and the catalog's pages are written from the records by a command, never by hand, so one component is changed in one
place and another application, on any technology, reads the same record. What a record cannot know stays with the screen: where one
control stands in the application, and what pressing it does there.

**The system grows only by a record.** A component is an atom, a molecule or a part, and a word beside its class is a
variant of it or a state of the State table. A part stands only inside a component. A state says what a component is now, never what it
is. The State table is the closed list of its words, and a component wears only those its own record lists: a state new to it is a decision
as a new variant is. A new variant is a decision: first the variant that has its role, then a new one.

A component is made for a role, and a role is met in many places. One that a single screen uses says why it is no one-off (the One
place table), and so does a variant (the One-place variant table); what a builder gives a part itself is no screen's choice and needs none.
An element used once is normal where its screen is unique. Merging a variant into another changes the look, so the owner decides from a
Before and an After.

### Button identity

- **Three tiers and a destructive kind.** Primary is the solid accent, the action a window or row exists for (more
  than one may show; the rule marks what to press). Secondary is the grey plate. Tertiary has no
  fill until hover, and sits only inside something that already reads as clickable: a pane, a header, a row, a well.
- **The solid accent is press this, the accent tint is picked.** The buttons that may be solid are a written list. The tint with an
  accent icon marks what is on or in hand: the tool, the row under the pointer in any list, a ticked box, the open tab. A picked value
  in a well and a field stay grey.
- **Grey surfaces, no outlines.** Fields and buttons are filled grey, hover one step lighter; a control that
  writes its own hex drifts. No button has an outline at rest.
- **Destructive has no fill and carries the trash**, red only under the pointer, and
  sits on the right of every footer, dialog and list toolbar. A delete question's last button is solid red;
  nothing else destructive is red at rest.
- **Two control heights: the default, and a smaller one in dense places.** Close is the same icon button in both. The variants keep one
  height, one side padding, one icon size and the label trimmed to its capitals; only the width follows the label.
- **An icon beside a label is centred in the row and never moved**: the label trims to its capitals, so the two
  centres meet. A text action that resets wears its icon.

### Wells and dividers

- **A chevron stands inside its control, on one plate with it, and lights with it**: at the end of a button, a tool, a well item or
  a field. It promises a list: a control that opens a window wears none.
- **A well is a pick-one**: field grey, the pick lifted with a soft shadow for a value, the accent tint
  for a mode or tool in hand.
- **One divider rule app-wide**: 1px of the line colour, edge to edge across its container (a bar's full height,
  a menu's full width, a field's full height), with no margin of its own; a menu's padding is
  cancelled with negative side margins so the line touches both edges. In a toolbar strip it keeps clear on each side.

## Icons

Every icon is one drawing of one library: one key a thing, the same drawing wherever that thing shows, every line round at its ends and
corners, a media control (play, pause, stop) filled. Its place sets its size, from the Icon size table and nothing else; every line draws
one width on screen at every size. What draws its own stands in the Icon exempt table with its reason.

## States

Every action has rest, hover, pressed, picked, disabled and focus. "Can be pressed" is the tier's rest look, not
a state of its own.

Pressed is one step further from rest than hover: lighter for the grey tiers on a dark ground, darker for the
solid fills, so their white label only gains contrast. **Disabled** is dimmed whole, with no hover change, and a tooltip saying why; its
press, click, Enter and Space are swallowed, and a greyed menu row says why in its second line. **Focus** is a ring in the accent
off the control's edge, on keyboard focus only. **Picked** is the accent tint with accent text or icon; icons do not thicken for it.

**No state swallows a plate.** A plate inside a row that lights under the pointer or carries a state (open,
ticked) is a layer, so it moves with the row and stands off it in every state. A plate that carries the main text stops at
the lightest ground it holds 7:1 on. A plate on a surface that never changes stays a plain
grey. A row with a state keeps it under the pointer and takes the state's own hover. A state is lost only when nothing that told it
apart at rest (its fill, its text colour, what is inside it) still does; an open button's look is the held hover look, no
state. A menu's keyboard row is its row under the pointer, one lit at a time by whichever moved last, its key and second line in the main
text colour on the tint and red on a destructive row; a part of a row that peeks shows only under the pointer on
its row or while it holds a state.

## Contrast

WCAG 2 relative luminance; a tint is composed over the window's ground. Main text
holds 7:1 on every surface it sits on. State text, labels, meta and
placeholders hold 4.5:1, white on the solid buttons and their hover too. Icons and thin indicators hold 3:1.
Meta inside a picked, pressed or selected-hovered element uses the main text colour, since the dim one falls short there.
The minimums hold on the ground a text is really drawn on (a picture as the worse of black and white), and a pair in the table of pairs
holds its own.

What is dim on purpose (disabled, spent, a separator, a sample, a faint control over a picture) stands in the Kept dim table, which
says what of it takes the muted grey, a grey nothing else may wear. A rule that writes a text
colour and a ground together writes a pair of the table, or stands on what is kept dim.

## Molecules

A molecule is atoms in one order, taken whole rather than redrawn per screen. The Molecule table says what draws each.

**A padding is one value or two** (vertical, horizontal), never three or four different sides or one side alone; only typed text is
lifted onto its capitals by its font's own measure. A
control with no plate at rest at a frame's edge (a tertiary, accent, link or icon button, the menu's check slot, a list's
first row) lines up by its ink: the frame keeps its one padding and the control overhangs into it by a negative margin
from its own padding, written once with the component (a callout's action, a menu's check).

- **Window**: a screen gives a title, a body and buttons. The builder makes the header, the close, the body and the footer; a screen's
  stylesheet says only how its own body is laid out.
- **Free window**: the window header over its page, standing over the work.
- **Side list**: a column of rows beside a page or a table: its own header, the search, the rows, and the resize handle on its right edge.
- **Window header**: the title takes the space left, tertiary icon buttons, close last.
- **Window footer**: secondary, then the primary or destructive one; the
  main one always on the right, and one only. A note or a mark stands at its left.
- **Menu**: one skin for every menu, at the UI's zoom like every window: a check on the left only in a menu that
  ticks a row, the key on the right, a line between groups, the destructive row last, marked by its place and its red under the pointer,
  with no trash icon so the names keep one column. One width. The row under the pointer wears the accent tint, a
  destructive one the danger tint. A menu a button opens stands off the frame that button sits in (a bar,
  a row of controls, a popup), never off the button.
- **List row**: icon, name, meta, and ⋯ on hover. **⋯ opens the row's menu, with Delete last.** A right-click
  on a row or heading that has ⋯ opens the same menu at the pointer. Picked is the tint.
- **Table row**: cells, a line under it, a hover of its own; the head row holds the titles.
- **Labelled**: a sub-header over the control or rows it names, the value the control holds at its right; the sub-header sets no space
  below itself. Rows of one list sit in one box under it. Every sub-header stands in one, and the block it makes takes its space
  from its parent's gap.
- **Card**: a loaded thing with actions of its own: a two-line list row that picks another one,
  its trash at the end, its actions under it as a Split. A loaded thing with no actions is a list row on a plate.
- **Header row**: the title, a text button and a switch, all on the title's centre line.
- **Over a picture**: the buttons over a picture on the picture that holds them; a faint one rests dim and comes up under the pointer or
  with a state, a peek one shows only then.
- **Reading page**: what is read, set larger than the rest of its window. Its words carry their role: a name, what is reached for, what
  stands beside, a row's label. Edit mode is the same page with each value an editable text.
- **Page head**: the name over its source, the page's buttons, the one that closes it past a line. In edit
  mode it wears the accent tint and says so.
- **Stat**: a value on a plate under its label.
- **Heading**: what a part of a page is, a line under it, its arrow, a count, a plate or a button at its end.
- **Drag**: what is carried, faint, and the thin accent line where it lands; what a hold
  would join lights in the tint. A drag over bare ground draws a box, and what it touches is picked.
- **Mention**: a link to another page, by its name: in the accent, dashed while nothing has that name, its card under the pointer.
- **Drop zone**: the surface that takes the files held over it, dashed, saying so; one that stands at rest is grey, and turns to the accent as a file
  comes over.
- **Split**: actions sharing a card's foot edge to edge, a line over them and between each two.
- **Floating bar**: a row of tools and fields on a surface of its own over the work.
- **Breadcrumbs**: the way to what a free window shows, in its header. Each step is a button, the
  last the place itself; the middle folds into "…", whose menu lists it, and past that the first and the last end in an ellipsis.
- **Bar**: a row of controls along a window's edge: a tick, how many it is about (strong while it counts what is ticked), the controls,
  words at its right edge.
- **List under a block**: a pane's list under its search. The list overhangs the block's space by the air over its rows' words, and its
  first words stand nearer the block than its lines stand apart.
- **Window body**: one padding on every side, its blocks a step apart.
- **Menu divider**: a line across the menu. A sub-header over a group of rows, or a note alone in a menu, stands on the rows' words.
- **Pill**: things joined in one outline.
- **Popover**: a surface of buttons and fields; its header, body and footer are the window's.
- **Add**: one look everywhere a list grows, the secondary button with the + icon and the word.
- **Empty state**: a title, one line of text, the Add plate, the same in every list; every "nothing here" line wears it. A search that
  finds nothing says "Nothing matches" and, where there is something to do, one line of it.
- **Toast**: text, a link action, close, with a timer line. A toast is one line; a title with
  its text is a callout. A first-time hint is a callout with its arrow.
- **Message**: a title, its text, one primary button, centred.
- **Rename in place**: one look, the edit ring of a name.

What is drawn on a canvas is a closed list. No scan reads a canvas and no Tab reaches it, so a control is never drawn on one, and a new
canvas is a decision for these rules.

## Motion

Every surface that opens and closes moves by its kind (the Motion table), through one shared part and nothing else.

- **A few times and a few shifts, no more**, all in the Motion table. A new motion takes one of them.
- **A surface comes from its trigger and leaves to it.** Opened from code with no trigger, it comes from the centre.
- **Exit is about two thirds of enter.** Opacity is done by a third of the movement on the way in, so nothing hangs
  see-through over the work.
- **Never from scale 0, and no bounce or spring anywhere**: nothing here has momentum.
- **Interruptible.** Closed while opening, a surface turns back from where it stands; a reopen cancels a pending
  hide, and the surface stays open.
- **Open state flips at the press; only the picture lingers.** Code asks the shared part whether a surface is open, never its style, and
  a leaving surface takes no clicks.
- **What never moves**: the hover colour (it changes over its own time), a drag under the pointer, typing, the work.
- **Measured from the press, every time.** A surface is fully seen within its fade plus 50ms of the press (one that does not fade,
  within 50ms), and at rest within its entry plus 50ms.
- **A new surface takes its kind.** A surface no kind fits is a decision for these rules.
- **What presses**: a button shrinks a little under the pointer, a small one a little more. Rows, menu rows, fields and
  the switch, the checkbox, the slider and the swatch never press. The pressed colour is the states', unchanged; the shrink leaves a
  control's own transform alone.

## Texts

What the app says, in English and in Russian alike.

- **Button**: a verb, and what it acts on where that is not plain. Sentence case, no full stop; "…" at the end
  only before a file window.
- **Title**: sentence case, no full stop. A window is named by what it holds; a question asks about the act itself
  and its button repeats the verb.
- **Failure**: the title is what could not be done, always "The file could not be opened", «Не удалось открыть файл»; under it why
  or what to do now, and last what the system answered. A refused save of the user's data has one title a kind.
- **Nothing to show**: a search says "Nothing matches"; a list with nothing yet says so, what goes there, and holds the
  button that adds it.
- **Undo before a question**: what can be undone is done at once, and a toast offers Undo; what goes to the Trash
  says so, and stays where it was with a message when the disk refuses. A question stands only before what cannot be, or
  what others would see at once.
- **Marks**: “ ” round a name, « » in Russian; the straight '; the one sign …; a dash is " - ", and – stands only between two numbers.
- **Numbers**: a space before the unit; Russian takes the decimal comma.

## Behaviour

How a shared part answers a press, a key and the wheel, the same on every screen. Each rule carries its id, and a check performs it
under that id.

Fields. Enter, Esc, Tab and a press elsewhere do one thing: what was typed stays, is saved once, and the field lets the keys go. Nothing
puts an old value back; Ctrl+Z does, where the screen has one. The screen says what saving means and reads no key. Focus is the field's
own line, in the accent; a title has none:

- `field.esc`: Esc keeps what was typed and leaves the field; the window stays, and the next Esc is the window's.
- `field.enter`: Enter does the same. In a long text it starts a new line; in a search it does the search's own act, or nothing.
- `field.elsewhere`: a press elsewhere does the same, and also does what it lands on.
- `field.range`: a number past its range becomes the nearest end; an emptied one goes back to what it was.
- `field.drag`: the arrow beside a number changes it, up to the right.
- `field.search`: a search left by Esc keeps its words and its results.
- `keys.typing`: no shortcut fires while a field is typed in. One test decides it, on every screen; a slider or a tick box
  is no field, so shortcuts work after one was dragged.
- `keys.lists`: a list driven by typing (`@`, `/`, names to pick) has its keys first, and Esc puts away the list
  alone.
- `keys.kept`: closing the app or a window and switching what is open save the field the caret is still in.

Common controls. A press, a key and a drag say one thing to the screen, which applies and saves it at once: nothing waits for the
release or for the focus to leave. The keys work while the control
has the focus, which a press gives it too, and the focus ring is the knob's or the box's own. A greyed one says why
and answers neither a press nor a key:

- `switch.press`: a press on a switch turns it.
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
- `slider.free`: a letter pressed after a slider was used is still the app's shortcut.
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

Windows over a veil. One takes the keys as it opens, moves out of what opened it and back, and keeps no
place of its own: it stands in the middle every time. One that waits for work to end answers neither Esc nor a press
beside it:

- `veil.esc`: Esc closes only the window opened last.
- `veil.out`: a press on the dark closes it too, and does nothing else.
- `veil.close`: so does its close button.
- `veil.keys`: no key reaches the work under it, and Tab goes round inside it, as in a menu.
- `veil.again`: the key that opened it closes it.
- `esc.search`: the Ctrl+F search closes whole on one Esc, its field included, as a menu with a field does: both open with the
  caret in it.

Menus and lists. A pop-out that holds content the user scrolls closes the
same on Esc, a press outside and its button; the wheel leaves it open, the press also does what it lands on, and other keys
still reach the work:

- `menu.out`: a press outside closes only the menu. On the work it does nothing else, and the pick stays.
- `menu.esc`: Esc closes only the menu on top, with the field in it. In a pop-out a field being typed in is left first.
- `menu.wheel`: the wheel outside closes the menu, and the same turn scrolls what is under it.
- `menu.again`: a second press on the button that opened it closes it, and it does not open again.
- `menu.keys`: no key reaches the work while a menu is open, and the menu stays.
- `menu.pick`: a press on a row closes the menu and does what the row says.
- `pop.esc`: Esc closes a pop-out.
- `pop.out`: a press outside closes it and does what it lands on.
- `pop.wheel`: the wheel outside leaves it open.
- `pop.close`: its close button shuts it, and so does a second press on what opened it.

Toasts. A toast never takes the focus and hears no Esc:

- `toast.close`: its close button puts it away.
- `toast.keys`: a press on one of its buttons gives the keys back to the work at once, while the toast is still leaving.
- `toast.window`: it leaves the foot of a window over a veil free: it stands in the strip under the window while that is open, and over the foot when the strip is too low for all that is up.

Resize handles: one drag for a list, a table's column, a split and a window. What it moves
follows the pointer, stops at its least and most, and is kept at the release:

- `edge.list`: a list's edge changes its width, never under its least.
- `edge.window`: a window's corner changes its size, and stops short of the app's edge.
- `edge.kept`: a window shut and opened again has the size and the place it was left with; after a restart too.

Free windows. Each keeps its own place and size on this computer:

- `window.front`: the window last opened, asked to show something or pressed is in front.
- `window.edge`: a window stops short of every edge of the app and of what is docked there, during the drag too.
- `window.crumb`: a step of the breadcrumbs opens its own page; the steps folded into "…" are in its menu.
- `window.back`: Alt+Left opens the page looked at before, whatever in the window has the keys, its text included.
- `window.forward`: Alt+Right returns to the page Back left. On a Mac both stay a word's step in text.

Esc. One Esc puts down one thing, the nearest first. A window gives its one step back. What is no window (a drawing, a tool, a pick, a
mode) is a step of one written order for the whole app: a screen says what it can put down and never which goes first. A new free window
needs its steps decided there first.

Look-alikes: one thing the user does has one answer on every screen. An audit gives every member of a group the
same presses in the app; no release waits for it:

- `twins.lists`: a right click anywhere on a control with a chevron opens its list, as a press on the chevron does.
- `twins.windows`: a window or a pane opens with the keys left to the work and no caret in its search, its close names Esc, and Esc
  on the work shuts it. A press in a window gives it the keys, and it keeps them when a redraw takes the
  pressed control away.
- `twins.keys`: the key that opened something closes it.
- `twins.arrows`: Up and Down walk the rows of any menu, Enter presses the lit one, Right and Left open and shut a submenu.
- `twins.reach`: Ctrl+F and `?` work with the keys in any window.
- `twins.drags`: Esc in a drag takes the drag back and does nothing else.
- `twins.outside`: a row dropped outside its list stays where it was.
- `twins.finish`: Enter and a double-click finish a shape drawn point by point; Delete takes its last point back.
- `twins.points`: a right click on a point of an open shape offers Delete point; Enter opens the points of what is picked.
- `twins.pages`: a press on a row opens its page and drops the ticks; on the open row it changes nothing.
- `twins.menus`: a right click on a row opens its menu, Delete last with its key.
- `twins.picks`: Ctrl+click picks several rows.
- `twins.renames`: Ctrl+R opens the name of the row under the pointer.
- `twins.numbers`: a number takes no letters: the field goes back to what it was.
- `twins.deletes`: Delete takes what is picked with no question; Ctrl+Z brings it back, out of the Trash too, and so does the toast.

Rename in place:

- `row.enter`: Enter keeps the new name.
- `row.elsewhere`: a press elsewhere keeps it too.
- `row.esc`: Esc keeps it too, and nothing else closes or loses its pick.
- `row.empty`: an emptied name keeps the old one.
- `row.delete`: Delete and Backspace edit only the text.

**Nothing closes a surface on its own.** A new Esc handler, or a press listener on the whole page that
closes something, is one of the shared parts above or a decision for these rules.

## Every rule has a check

Every rule here is held by a check that can stop a release, never by care: the Rule table names it, a file and a phrase of its code. A
rule nothing can stop stands in the Accepted gap table with its reason. An element that paints or takes input is a component, a part of
one, content or a violation, judged by default-deny.

## Building a screen

1. Name each element by its role: action, choice, field, thing, indicator, surface.
2. Take that role's atom, and a variant it has. If none fits, stop: a new component, variant, state or token is a decision, and
   its record or its value lands with it.
3. For an action, pick a tier; one primary per area of the screen.
4. Take states from the state table and values only from the tokens.
5. A repeated set of atoms is a molecule; take it whole.
6. What opens, closes, moves or is renamed takes the shared part of "Behaviour". Never write its Esc, outside press, drag or front order again.
7. A new or changed rule of behaviour lands in one change: its line under "Behaviour", its row in the Rule table, its live example and
   the check that performs it, seen red once on a broken copy.
8. A new control answers as its look-alikes do (what opens a list, takes a tool, opens a window, stands in a list). It owes no scenario
   and no row of its own: the lists of an audit are brought up to date by whoever runs the audit.
