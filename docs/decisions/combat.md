# Decisions - combat

What was decided about the fight table, the Bestiary and stat blocks, Multiattack and attack pills, spells, counters and crystals, and the turn order on the TV, and why it held.
The code is `src/combat/`; how it works now is in [architecture/fight-table.md](../architecture/fight-table.md).

Status tags and the paragraph budget: see the main ledger's header.

---

## The fight table

### Game system is one app-wide pick in Settings > Campaign · `SETTLED` (2026-12-15, BACKLOG 358)
The system (D&D 5e or Pathfinder 2e) is picked once in a well like Language's. Rejected: a switch in the Bestiary header and the fight column (it reads as a window filter for an app-wide choice) and a one-time question dialog (every DM would meet it, almost all play D&D). Fights of the other system stay listed, with the system's name at the row's right; hiding them was rejected. Two creatures may share a name and source when their systems differ. Rollback: a fight with no system key whose creatures are all Pathfinder reads as Pathfinder, and an empty Pathfinder fight edited in the previous release comes back as D&D (accepted). Effect names follow the pick; Russian terms come from the fan translation of Pathfinder for Foundry (Жизненность, Пустота, Ментальный, Облако пустоты) because the system has no Russian print edition. Claude's bestiary and fight tools take and report the system; add_monster and import_monsters read D&D text only until BACKLOG 360 (shipped, see "Pathfinder 2e creatures read and shown").

### Pathfinder 2e creatures read and shown · `SETTLED` (2026-12-16, BACKLOG 360)
(1) The reader's bar is the D&D books': no share target, a block not read cleanly is skipped and named. (2) A record's saves are one string so the previous release loads it. (3) The page is an Evermist page with Pathfinder content, not a copy of the book's look; D&D styles are unchanged and it adds no exception. (4) A spell that runs out is a plate with crystals (the D&D level plate's atom), one that never runs out a pill, plates first; a crystal never sits in a pill, which is hover for details. (5) A bracket note in a plate sits past a divider of the plate's full height. (6) Rank is a plain label in a left column; pf2.ru's «Фокусы» for cantrips clashes with focus spells, so «Заговоры»; constant is «Всегда». (7) A strike on the page is plain text and its first bonus is not blue (blue means picked); a Pathfinder strike pill is designed with the Pathfinder fight (BACKLOG 361). (8) A signed number on a card centres with its sign at half width. (9) Traits are pills without hover text, the exception a D&D spell has. (10) Sizes use pf2.ru's Russian words, apart from D&D's. (11) In the Bestiary window a crystal reads about 1px off its text unless every vertical step between crystal rows is a multiple of 5 css px; the Pathfinder page keeps to that, D&D pages show the effect at their 4/14 spacing, and fixing the crystal component is a separate change. (12) Paid books used as samples never enter the repo; tests use synthetic blocks. (13) Pathfinder filters: Level (−1 to 25) replaces Challenge, Alignment is not offered (the remaster has none), Type holds the creature-type traits and Traits every other. Trait words of both languages read to one key, Russian names following pf2.ru first, then the fan translation. Rejected on product grounds: one list of all traits with a Traits column in place of Type, and a "for the party" level mode (levels −4 to +4 against the party's level, with PF2 XP); both load the interface.

### A Pathfinder 2e creature edits as its reading page, typeable in place · `SETTLED` (2026-12-16, BACKLOG 365)
Edit mode is the reading page typeable in place, as D&D's is ("Monster edit mode is the read page"). Pills and plates turn back into lines of text while editing, as a D&D page edits its spells: the level as a number, rarity, size and traits as one comma line, an ability's traits as a line after its name, a caster's spells one line per rank. The action glyph stays in the name's left padding and opens a menu of nine costs (none, 1, 2, 3, free, reaction, 1-2, 1-3, 2-3), each a glyph and a short word so the menu keeps the one menu width of 200; an ability with no cost shows a dim glyph only under the pointer. A Strike's second and third bonus follow the first while typing, and the first item of its traits line (melee / ranged) sets its kind. Rank labels are stored as the reader writes them, so the previous release reads them. A Pathfinder creature has the lore section as a D&D one does, the one field beyond the reader's; the previous release ignores it on a Pathfinder page, so a rollback hides it and loses nothing; the saved record has no other new field. Changing a spell list clears that list's spent crystals, since their keys moved. A fight copy's page follows the AC or HP typed in the fight table. New monster, Notes' New and the AI assistant's blank entry make a Pathfinder-shaped blank under Pathfinder, and edit_monster reads Pathfinder text for a Pathfinder creature, keeping its notes and lore. **Rejected:** pills and plates kept and typed inside (a new behaviour for every pill in the app); every entry as a D&D entry, a bold name plus the book's line with symbols for actions.

### A Pathfinder 2e fight · `SETTLED` (2026-12-16, BACKLOG 361)
Settled over two board rounds. (1) **Strikes** in the Attacks cell are one pill: name, the three multiple-attack bonuses in one lifted segment split by a dim slash icon (first bold; the wording «+12 / +7 / +2» was replaced by «+12/7/2» in "A Pathfinder 2e fight in a narrow window"), damage segments by type, an effect tail as a warning segment; agile steps by 4. Rejected: bonuses split only by spacing, one bonus plus a dim «−5/−10», one bonus with the rest on hover, three lit segments cut apart, a dot between the lower two. (2) **Conditions:** the + menu with a search on top, «Со значением» (11) and «Без значения» (22), a dense 1-4 well on a ticked valued row; values in `row.condVals` so the previous release shows the bare condition; a valued condition ticked without a number counts as 1; a condition outside Pathfinder's list (ticked from D&D's) keeps an «Другое» row so it can be unticked. The menu is 260 wide (`design-system.md` records the exception). No «Концентрация». Rejected: each condition its own chip with a popover for its value. Values above 4 are out of scope. (3) **Elite/weak:** «Ослабленный | Обычный | Элитный» (pf2.ru's switch words) in the picked-row bar after the side well; `row.adj` holds it, the stored copy keeps the creature's numbers, and every cell, the Init hint, the pills, the XP and the copy's page read the adjusted copy; the name takes «Элитный »/«Ослабленный » in front keeping the creature's case; a typed AC on an adjusted row is the DM's own (`row.acOwn`); weak is greyed at level 0 or lower; a pick from the Name field drops adj/acOwn/condVals; a D&D copy ignores adj. Rejected: two right-click items. (4) **No action counter:** three actions a turn are not tracked, consistent with the rejected turn tracker and row counters. Rejected: three diamonds per row, diamonds in the picked-row bar. (5) **Threat** in the bar: XP per enemy by adjusted level against the party level (-4..+4 gives 10/15/20/30/40/60/80/120/160; below -4 none; above +4 160); budgets 40/60/80/120/160 for four characters, 10/15/20/30/40 per character more or fewer; the smallest budget the total fits in, past Extreme still Extreme. Words Trivial/Low/Moderate/Severe/Extreme threat («Тривиальная/Низкая/Умеренная/Суровая/Экстремальная угроза», Foundry fan translation, to be checked against pf2.ru in BACKLOG 367). No party level shows nothing; no count shows the XP alone. (6) **The picked-row bar never widens the table** (`contain: inline-size`); when the name no longer fits, the bar's actions drop their words to icons with a tooltip (all fights, D&D included); refined in "A Pathfinder 2e fight in a narrow window". (7) Claude's read_fight reports conditions with values and a Pathfinder row's version and adjusted numbers; Claude's AC and max HP on an adjusted row follow the table.

### A Pathfinder 2e fight in a narrow window · `SETTLED` (6.12.8, 2026-12-16, BACKLOG 366)
(1) **A strike too wide for its Attacks cell wraps inside its own plate**, damage and effects on the next row, in D&D and Pathfinder fights alike; one that fits stays the pill. A wrapped strike rounds every outer corner of its outline at 10 and keeps inner corners square; two rows whose right ends stand closer than the radius end flush. The rule is zero square outer corners, any number of square inner ones. Rejected: rounding only the last segment, rounding every row's ends. (2) **Bonuses read «+12/7/2»**: plus only on the first, a negative keeps its sign («+6/1/−4»), slashes closed up, in the table and on the creature page. Replaces «+12 / +7 / +2». (3) **The picked creature's bar** when the name does not fit: first the buttons drop to icons in the same row; if the name still does not fit, it stands alone on its own row, with the switches (left) and buttons (right, words if they fit) in one row under it. A wide window keeps one row. Rejected: buttons left and switches right, everything packed left, the enemy-adjust well collapsing into one button, the bar always two rows.

### Recall Knowledge is a line on the Pathfinder 2e creature page · `SETTLED` (6.12.8, 2026-12-16, BACKLOG 370)
Shown only on the Pathfinder creature page, as the first line above Senses («Вспомнить информацию: СЛ 18, Гуманоид (Общество)», pf2.ru's wording): a property of the creature like its stat block. Rejected on product grounds: a line under the name in the fight table, its own column, the picked-row bar, a card beside Perception and Speed (the table is cramped). DC comes from GM Core's level table (-1..25) plus rarity (+2 uncommon, +5 rare, +10 unique); skills follow the creature type (Giant, Petitioner and Time name none); no level, no line. It is derived, so edit mode does not show it; an elite or weak copy uses its adjusted level. Skill words wait for BACKLOG 367.

### Persistent damage keeps no dice or type · `REJECTED` (2026-12-16, BACKLOG 368)
Dropped on product grounds. Evermist counts damage in neither system; the condition's tick stays the reminder.

### Creature links in Pathfinder 2e module text · `SETTLED` (2026-12-16, BACKLOG 371)
Closed with no change: it works already. No module text auto-links creature names, in D&D either; links are mentions by id (the @ picker in notes, Claude's entry tools), and Pathfinder creatures are in the picker.

### Pathfinder 2e hazards · `SETTLED` (6.13.0, 2026-12-17, BACKLOG 364)
(1) **A hazard is a Pathfinder record with `kind: 'hazard'`**, in the Bestiary's one list beside creatures; the Type filter adds «Ловушка», «Видение» (pf2.ru's word; «Призрак» stays the creature Ghost), «Окружение» and «Другая опасность» under a divider, each only while listed. (2) **Its page is one grid of cards two to a row**: «Заметить» | «Обезвредить», «Класс брони» | «Пункты здоровья» (hardness and broken threshold as its sub-line), then the saves, then the description, the lines, and Strikes, reactions, «Алгоритм» and «Перезарядка». Rejected: the creature page's shape with Stealth in Perception's place, notice and disable cards with the defences in one line, book order with every value a line, an uneven mix of these (tiles stood anywhere), four columns. (3) **Hardness is a shield with its number after the name**, pinned to the Name column's right edge, the name truncating first; the conditions' add square stands 6px left of it and never covers it. It is never subtracted: some damage ignores it, and a DM who already subtracted would subtract twice. Rejected: hardness text in the Attacks cell, a dim «тв 12» in the HP cell, the shield beside HP or AC, gaps of 4 or 8px. (4) **A complex hazard's Init hint is its Stealth modifier** (a DC less 10 when only a DC is printed), a simple one has none and sorts last; a complex hazard with an initiative shows on the TV's turn order as a nameless enemy, as every enemy does. (5) **Threat**: a simple hazard by GM Core's simple-hazard row, a complex one as a creature; no Recall Knowledge line and no elite or weak well. (6) A strike that takes no multiple attack penalty shows one bonus in the table, on the page and in edit mode. (7) Known limit: four GM Core hazards whose box a page foot cuts and continues into another hazard's column are named in the import report and not read, because the extraction places the continuation wrongly.

### Pathfinder Russian words follow pf2.ru · `SETTLED` (6.13.0, 2026-12-17, BACKLOG 367)
Applies call (13) of "Pathfinder 2e creatures read and shown". Conditions are pf2.ru's nouns (Испуг, Шок for Stunned, Ошеломление for Stupefied, Распластанность, Растерянность for Dazzled, Захват, Паника for Fleeing, Неподвижность for Immobilized, Обездвиженность for Restrained, Плохая видимость for Concealed, and the rest of the 22). The threat words are pf2.ru's encounter difficulty (Тривиальная, Лёгкая, Средняя, Трудная, Экстремальная сцена). Arcana is «Мистицизм», the Vitality effect «Жизнь», Spirit damage «Дух» (kept for a future effect). Pathfinder pages say «Класс брони» and «Пункты здоровья»; D&D keeps «Класс Доспеха» and «Хиты». The elite and weak words were already pf2.ru's.

### A mark that ties a mini on the table to its fight row · `REJECTED` (2026-12-13, BACKLOG 333)
Dropped on product grounds. Tables tell identical minis apart with numbered or coloured rings, paint dots or base labels, and trackers match them by row name; copies already arrive numbered ("Wolf 2") and every name is editable. A mark on the TV beside a mini is a token: it crosses the VTT line and loses the physical-object test, as a ring moves with its mini and a drawn mark needs a drag after every move. Not built: a fight-wide ring number or colour on each enemy row, and ring numbers in the TV turn order. Tokens as a whole were refused on 2026-12-14 (`docs/PRODUCT.md`, "Tokens on the TV").

### A fight's difficulty, the footer bar and a header in words · `SHIPPED` (6.8.0, 2026-12-13, BACKLOG 329)
Settled over 11 board rounds. (1) **Difficulty** by the 2024 rules: the enemies' XP (every enemy row, defeated and cleaned included, never allies; a row with no CR gives 0) against one party for every fight (count and level, `evermist.party`, in backups and sync). A total takes the smallest budget it fits in, as the rules spend a budget without going over; past High it is Deadly. Words Low / Moderate / High / Deadly (Russian «Низкий», «Умеренный», «Высокий», «Смертельный»); checked against the free 2024 rules (three categories). **Rejected:** the 2014 rules and multipliers (a simple counter wanted), a "Below low" and an invented level above High, a threshold table on screen, difficulty words in the fight list, a party per fight, party controls in Settings, at the list's foot, in a popover from the readout pill (a pill is never a button) or behind a gear, steppers. (2) **A bar under the table:** at rest the difficulty word and XP on the left, the party fields on the right; a click in a row picks it and the bar shows its name, the «Враг | Союзник» words well, Stat block, Copy and Delete; a click outside the rows or Esc brings the difficulty back. **Reverses** part (4) of "The fight table, smaller and easier to run a fight in" (the row action plate; the right-click menu is unchanged) and the "text or letter switches" rejection in part (6) of "The fight table teaches itself". **Rejected:** a right panel beside the fight list (never two side panels, one each side), a right panel that shows only the fight with actions in the right-click menu, ⋯ on fight rows. (3) **Header in words:** title, «+ Add creature» field 24px from the title (28 tall, 200-340 wide), «Clean up N» with the broom (only while defeated enemies are listed), Start/End fight, close. **Reverses** part (1) of the 5.17.0 entry (icon-only header). **Rejected:** a 36-tall field, the field on its own row. (4) **No Sort button:** the Init head is lit in the blue tint while rows are out of order and blinks three times when the order breaks; a click sorts; Sort stays in the right-click menu. **Reverses** "the header cell as a button" rejected in part (1) of 5.13.2. **Rejected:** blinking until sorted. (5) Defeated stay in the folded «Побеждены» line. **Rejected:** a toggle button in the footer (read as a dropdown opening upward), a switch, a header toggle where Clean up stood.

### The example's fight takes the empty fight's place · `SETTLED` (5.24.0, 2026-11-29)
A fight the example adds opens in place of a fresh install's untouched, empty "Fight" (`combatTakeFight`); a fight the DM touched or named stays. It carries the party as allies with AC and max HP and no stat blocks, so their initiative hint reads "+0": accepted. A stat block's printed Initiative is kept (`initExtra`; the SRD Mimic prints +3 with Dex +1) by the Bestiary page, the fight table's hint and a DEX edit.

### The fights are a column of the shared list · `SETTLED` (2026-12-12; reverses the fight picker of "The fight table, smaller and easier to run a fight in")
BACKLOG 345. The fights are a column at the left of the fight window on the shared list (Music, Sounds, Pictures, Notes); the dropdown on the fight's name is gone and the open fight's name is the window title. The column shows and hides only by its button at the header's left, remembered; its edge drags, never under 240. Order and groups live in a new key `evermist.fightsLayout`, so `evermist.combatFights` keeps its shape and 6.5.2 loads everything flat (proven on a 6.5.2 build); it syncs as its own record (6.5.2 ignores it), rides in the backup merged for added fights only, and sync takes the later layout whole, as for Pictures. **Rejected:** groups inside the fight menu (menus nested in menus lose progress on one stray click), groups built from Campaign mentions, a tab strip under the table (tabs fail at dozens), the column hiding itself on Start fight. A group is a "Группа", never a "глава".

### The fight table teaches itself · `SHIPPED` (5.13.2, 2026-11-14)
Parts (1) and (6) are reversed by "A fight's difficulty, the footer bar and a header in words".
A first-time DM missed the hidden sort, ran every fight as one so unmet and dead monsters reached the TV, never found the side icon, and did not know HP takes "-12" / "+5". Settled: (1) a "Sort" header-bar button, lit only when rows are out of order; rejected: auto-sort, an icon in the 64px Init header, icon-only, the header cell as a button. (2) The TV shows allies always and an enemy only with an initiative typed and above 0 HP, **reversing** "every row shows" (2026-11-11). (3) No automatic fight end, **reversing** the auto-end with Undo: initiative without monsters is real. (4) A dim "-12 damage" / "+5 healing" sample in the empty HP of the first two enemy rows with a max HP; rejected: popovers, a sample in normal contrast (reads as real damage). (5) AC editable in the row, writing to its stat-block copy, **reversing** the read-only AC. (6) Hover actions: a solid devil|angel switch, inline Duplicate (clicked fast, many times), and ⋯ with the right-click menu, **reversing** "no ⋯" in the 2026-09-26 table entry; rejected: text or letter switches, sword/shield, hand-drawn art, an always-visible switch, a saved party roster. (7) A missing side counts as enemy. Mockups in `.claude/private/prototypes/initiative/`.

### The fight table, smaller and easier to run a fight in · `SHIPPED` (5.17.0, 2026-11-20)
**Part (1)'s fight picker is reversed** by "The fights are a column of the shared list"; parts (1) and (4) by "A fight's difficulty, the footer bar and a header in words".
The table was ~1040 screen px wide, hid delete and the stat block in a ⋯, and left dead monsters either in the way or deleted. Settled: (1) one icon header: fight picker, a fixed 200px "Add creature" search (Enter or click adds an enemy; "+ New creature" keeps the typed name), Clean up (solid blue, only while defeated enemies are listed), Sort, the fight button, close; words and icons are never mixed, as words force ~990px. (2) Columns Init, Name, HP, AC, Attacks; conditions moved into the Name cell as a first chip plus "+N", with a "+" and right-click "Conditions"; Attacks stays, as the most useful column for hordes. (3) Every column resizes, Init and AC too, in a new key `evermist.fightCols` (the old key stays for the previous release); a click on the Init title sorts. (4) **Reverses part (6) of "The fight table teaches itself":** the row toolbar returns as a plate centred over the row's right end and the ⋯ goes; a plate above the row was rejected, its clicks landed on the row above. (5) Defeated: an enemy at 0 HP or below dims and strikes through once its field is left; Clean up sets a per-row `cleaned` flag drawn as a folded "Defeated" line (a render grouping, never a move in the array); allies never fold, Sort ignores cleaned rows, adds land above the line, drag never crosses it, and HP above 0, Duplicate, a suggestion pick or "Return to fight" clear it. The previous release shows such rows as ordinary rows. (6) HP widens over AC and Attacks only while focused and only when its hits do not fit; unfocused it shows max, "…", the last hits and the sum. (7) Ctrl+Z restores a deleted row. (8) **Reverses part of "A fight is a mention kind":** the table's "Appears in" is gone, as not needed; the Notes window keeps its own. (9) The table and the stat block popup stay 8px inside the window on every move and resize, the table growing to the bottom edge; covering the dock rail is allowed. **Parked:** whether the stat block button opens the Bestiary on the row's copy instead of the popup.

### A panel docked to the window's edge, for the fight table · `REJECTED` (2026-10-02, stands)
The dock is not the fight table's model. A dock pane was too narrow for the fight table and for
the Bestiary's stat blocks, so the fight table stays a free window and the Bestiary and the scene
library open from the rail as centred windows. All three wear the dock's grey.

### The fight table reads at the app's 12px · `SETTLED` (2026-10-03)
It was 13 to 14px with 40px rows, larger than every other window. It now has 12px type, 32px
rows and sentence-case column titles. Add creature moved from the row under the table to the
header's primary button, and the close reaches the window's right edge, where it had followed the
fight's name. Rejected: an HP bar and other additions slipped into a restyle.

### A list of fights, and the table settled over twelve prototypes · `SETTLED` (2026-09-26)

Reverses four calls in "The fight table is a spreadsheet grid" below: one fight for the app (now a
list of fights, none tied to a scene), every number the same weight (AC and max HP are bold because
the stat block fixes them), a restore landing only on an empty table (it adds the fights missing),
and the row grip (a press that travels 5px drags). Bloodied moved from half or below to below half.
**Reversed 2026-11-14 (row ⋯ and AC):** see "The fight table teaches itself" in DECISIONS.md. Rejected: a header that swaps into the picked row's actions, a ⋯ column, icons floating outside
the panel, fight notes (they wait for scene notes), and an Attacks line that only parses; the DM
can overwrite it. The open fight keeps the pre-list save shape under its old key, so a pulled
release still opens it and never overwrites another fight. The music pill's left corners square
off where it joins Bestiary in the top play group.

### A fight row owns a copy of its stat block · `SETTLED` (2026-09-25)

Reverses "numbered copies share one stat block" in the entry below. The bestiary is the source of
truth and the fight table a snapshot of it: a pick copies the entry, and nothing in the fight
writes back except Save to Bestiary, which always adds a new entry. Sharing one block between
copies was dropped because an edit to one copy is meant to reach that copy alone, which makes the
sharing invisible. Max HP belongs to the copy and is not typable in the row.

### The fight table is a spreadsheet grid in a floating panel · `SETTLED` (2026-09-24)

Eleven prototypes led here. Rejected: a text-only list that opened a field on click (HP must be
typeable with no click first), rows floating on the map with no panel, a panel docked to the
window's edge, serif type (every number carries the same weight), shields and bars as side
markers, and a Next turn button. Kept: a full grid with a divider on every column, initiative
in a darker strip, the side read from the name's colour, and a table that fills its panel edge
to edge. Numbered copies share one stat block. A backup restore merges the fight rather than
asking, because the module-text question may already be on screen.

### The Bestiary opens over a fight table with no room beside it · `SETTLED` (2026-11-23)
Product call. With room beside the fight table the Bestiary opens there and stays below the table in z-order; with none it opens over
the table and on top of it.
Amended (2026-11-26, BACKLOG 317): the two then stack like ordinary OS windows, the one pressed last in front. Chosen on product
grounds from three frames; rejected: opening the page under the table, falling back over it when the table is tall; the page
over the rows but under the table's header.

## The Bestiary and stat blocks

### Creatures live only in the Bestiary · `SHIPPED` (5.22.1, 2026-11-27)
A creature's note was already one record (`b.notes` on its block); the duplicate was a second entry point in the Notes tree. Settled: (1) a creature link, a creature row in either "Appears in" list and a creature picked in the search open its Bestiary page, and the Notes tree has no "Monsters and NPCs" section; (2) an NPC with no stats keeps the stat block page, AC and HP as dashes and an empty Lore hidden in read mode, because one click opening one page beats a special case per edge; (3) "Appears in" sits at the page's bottom under "Your notes"; (4) New > "Monster or NPC" creates the creature and opens its page in edit mode; (5) a creature opened from a note with the Bestiary shut opens straight on its page (`bestiaryOpenOn`); (6) the AI's notes-order tools refuse level `monsters`, level `monster` still reads and writes the note; (7) the stored `monster` order list is left so a rollback shows the section. Rejected: merging the Notes and Bestiary windows into one knowledge base (no felt problem: rooms open from the map, a creature opens for its stat block), notes on top with stats folded, and a "take stats from a monster" button.

### Both stat blocks share the Bestiary page's type · `SETTLED` (2026-10-03)
Reverses "the system blue" kept in "The bestiary is a table beside a one-column page": blue now
means on or in use, so the labels, dice and to-hit turned white or dim. The size and weight stay:
AC and HP as large heavy numbers, Initiative and Speed bold, each ability its own big modifier,
the name and the section headings large. Flattening them to the dock's type was tried and
rejected - the headings are how a monster is navigated, and the numbers are read mid-fight. The
fight table's popup reads at the same sizes, loses its grip, and its Save to Bestiary is a grey
button.

### The Bestiary imports from one file button · `SETTLED` (2026-10-03)
From a file takes a .json export or a PDF book and reads the extension; two menu items for two
file types asked the DM a question the file already answers. Search moved into the header, as in
the scene library, and the page's close became a collapse icon, since two crosses one above the
other read as the same button.

### A homebrew pill is written in the book's wording · `REJECTED` (2026-10-07)
Item 139 asked for a way to make a pill for an action not in book wording. A form in the stat
block that wrote the book's sentence was built, then taken out before release: an
action worded like the Bestiary's already gets its pill, so the form only saved remembering the
wording, which the DM knows. A typed shorthand such as `Bite: (+5){DC 13}[2d6+3]*fire*` was
rejected for the same reason, and because it is a second syntax beside the book's.

### Every Multiattack is one frame, and a busy one stays dashed · `SETTLED` (2026-09-28)

Amends the entry below. A Multiattack is one action, so every reading is one frame, plain counts
included, and a pill outside it is a separate action. A frame shows a count plus at most one of a
pick, a swap ("only one of which can be X" is one), or two full alternatives joined by "or". A
condition, a spell, an extra damaging action, a count the DM tracks (the Hydra's heads) or two of
those shapes at once stays dashed: a glance-sized frame cannot say it, and the stat block can. The
swap tag lost its divider line. An attack that only grapples gets a pill for its roll and DC, since
a Multiattack counts it. A non-damage step (Frightful Presence) still shows nothing.

### A Multiattack pick or swap is one frame, and bonus actions get pills · `SETTLED` (2026-09-27)

Amends the entry below. A pass over the Russian 2024 Monster Manual, the Free Rules and a published
adventure found most Multiattacks fell back, because the 2024 books write "in any combination" or "can
replace one attack". The count on one pill read as if that attack alone repeated, so a pick or a
swap is now one outlined frame: the count once at its front, the options inside joined by "or", and
the swap as a tag naming its target. The swap target stays text, and its own pill keeps its place.
Two full alternatives ("either ... or ...") keep the dashed pill. A damaging bonus action is
easy to miss in the stat block, so it gets a pill tagged Bonus, outside every Multiattack count. Book
misprints stay as printed.

### The Attacks cell is pills, one per damaging action · `SETTLED` (2026-09-26)

A line of words gave most of the cell to type names. Each action that deals damage is now a pill:
name, to-hit or save DC, then a glyph and number per damage type, with colours after Baldur's
Gate 3 and glyphs from Tabler (the game's own icons are not free to copy). Segments separate by
tint alone; an outline, faint dividers, dots and a name outside the pill were sketched and
rejected as busy or hard to scan. A Multiattack gives counts only when its wording holds no choice
or swap, otherwise a dashed Multiattack pill; wrong counts are worse than none. Only Actions get
pills, and a Multiattack's non-damage step (Frightful Presence) shows nothing. Rejected on scope: a
universal action display with bonus, legendary and lair actions, moves and pools - a game
mechanic rather than a DM tool; the stat block covers them.

### The Bestiary is a free window, and a fight copy is a page in it · `SETTLED` (2026-11-20)

Settled over two board rounds (BACKLOG 302). The Bestiary left its full-window dialog for a free window like the Notes window, with its own shell (`bestiaryWindow.js`); it switches among three widths, and the fight table's stat block popup is gone: the row's book button opens the row's copy as a page in the Bestiary. Save to Bestiary stays add-only. Supersedes "Every window outside the dock is one shell" where the Bestiary fills the screen, and varies the rejected floating list panel below (the list and page stay one window). Closes the parked stat block question of 5.17.0's fight table entry. Rejected: a "In fight" section of copies in the list (it hangs over prep outside a fight and repeats the table), a Bestiary|Fight switch above the list (two lists in one place), keeping the popup with the read view inside, a tabbed stat block panel with a pin. Rejected on product grounds for now: a shell shared with the Notes window (its own restructure). Spellcasting rows by level shipped in 5.19.0 ("Spellcasting reads as rows by level" below). Not built: a Bestiary/Notes merge (a discussion, BACKLOG 305).

### The bestiary is a table beside a one-column page · `SETTLED` (2026-09-25)

Rejected layouts: a floating list panel, a list with the page inside a scene-library window, and a
full-window wiki with the stat block as an infobox. Rejected for the page: two columns, gold
highlights, number rows without boxes, printed-block lines, and every number the same size. Kept:
the system blue, AC and HP as the two large boxes, Initiative and Speed as smaller horizontal
boxes, ability cards keyed once in a caption, a sign hung outside the digits so they centre, and
an icon group in the page head that becomes an Editing strip. A floating Edit button was rejected
because it covers text while scrolling.

### Monster edit mode is the read page, typeable in place · `SETTLED` (2026-11-24, BACKLOG 312)
Edit keeps the read page's layout, on an entry's page and a fight row's copy. No field at rest: the value under the pointer takes the field fill (a tile, the page ground), a click gives the 1px `--b-icon` edit ring, and an action's text or the Lore rings the whole paragraph once. The strip says "Правка" with a dim hint. Empty lines are hidden and "Add line" offers only the missing ones; Add and Add section are Add plates; × shows on hover. AC and HP edit as a number and a note, joined as "N (note)" only when one is typed (`combatSplitBig`/`combatJoinBig`); a score updates modifier, save and Initiative live; spells read as text while editing. **Rejected:** a separate form layout (property sheet, grouped form); a grey field box round every value at rest (values overlap); a whole-block highlight with pencil icons floating beside blocks; a bigger score over the modifier (breaks WYSIWYG); the page as a raised sheet with its own box (kills the contrast of plates and pills, a mode ground is full width and height, never a new box). **Known next look, not built:** page ground unchanged, editable rows on the rename fill as edge-to-edge bands flush with the tiles, tiles one grey step lighter, the rename ring 1.5px on the row or tile being typed in, a click anywhere on a tile putting the caret in its value, Add in the section heading plus one "Добавить" menu in the strip, the edit head at the read head's height.

### The challenge badge carries its XP in a tooltip · `SETTLED` (2026-11-24, BACKLOG 311)
The Bestiary list's badge shows a native tooltip "Опасность 12 · 8 400 опыта · бонус мастерства +4" from the 2024 XP and proficiency table (`bsCrTable`, `bestiaryPlan.js`); no rating, no tooltip. The design-system pill line no longer lists the CR as a pill ahead of its details.

### New hazard is a chevron menu on New monster · `SETTLED` (6.13.1)
Under Pathfinder, New monster gets a chevron menu, Creature / Hazard. A separate New hazard button was rejected on a board; making one by duplicating was the earlier shape and is replaced.

### A book is read from one list link · `SETTLED` (6.13.1)
Each creature's source is its book as the site lists it; naming the source after the site was rejected. Progress sits on the Import button itself, with Stop in its menu. REJECTED, never offer again: a separate progress row, a count in the filter row, a toast as progress. Lists that load by scrolling were first to get a message instead of being read; REVERSED because Archives of Nethys, the most used Pathfinder site, loads that way, so its remaining results are pressed in. ttg.club is read through its list API. A list never imports half. Music's Add uses the same progress pattern (spinner and "Track 2 of 5"), and the bar under the player is gone.

## Spells and counters

### Spellcasting reads as rows by level, and crystals live outside the stat block · `SETTLED` (2026-11-21, BACKLOG 304)
A spellcasting trait or action that reads whole shows its lead sentence, then one row per level or frequency: a chip (level or "N/day", with the label's qualifier) on a grey plate with crystal cells, then the spells as soft-grey labels with no hover, 14px between levels. Text that does not read whole stays the paragraph it was, word for word. Crystals are spent and returned by click on a fight copy and on a Bestiary entry. A copy's live on the fight row (`spent`) and travel with sync and backup; an entry's live in the per-computer key `evermist.entrySpent`, outside sync and backup, never an edit of the entry. Spending never marks a copy changed for Save to Bestiary; duplicates and new copies start full; keys are by content, not position. Rejected: crystals on the stat block itself (a click stamped the entry as edited, so whole-entry last-writer-wins sync could overwrite a text or notes edit from another computer, while a copy's crystals would never sync); a panel behind each level (aesthetic, outside the control system); a fixed-width level column (a wide "∞" plate and a gap before the crystals); the level chip in the blue tint (the tint means picked); a button for a spell (a spell is a label with a hint; superseded by "A creature's spell opens the Spell Book" below). Split out: a refill-all control (BACKLOG 309) and legendary actions and recharge cells (BACKLOG 308).

### A creature's spell opens the Spell Book · `SETTLED` (6.14.0, BACKLOG 362)
Supersedes this file's rejection of a button for a spell: the spell stays a pill, and a click on its name (Bestiary page or a fight row's copy page) opens its page in the Spell Book, narrow, page only, beside the Bestiary as the Bestiary opens beside the fight; already open, the Book stays and turns to that spell. With no room beside, it lies over the Bestiary's list. Crystals keep spending, in a "N/day each" pill and a Pathfinder prepared plate too. A label is matched by the English name a Russian book brackets (kept on the read only, never saved on the creature), then the Russian name, then the spells' other names; among versions the creature's edition wins (D&D 2014 or 2024, Pathfinder legacy or remaster), else the newest. A spell the Book lacks wears a dashed outline (board 3Б), and its click opens the Book with the name in search, «Ничего не найдено», a line saying the spell is not in the Book and a primary Импорт. Rejected: a hover card; the Bestiary folding its list so the Book stands beside; the Book over the creature's page; a lacking spell in the found look or as plain dim text; an "other version" mark on the page.

### The Spell Book is its own free window, listing one game system · `SETTLED` (6.14.0, BACKLOG 362)
«Книга заклинаний» is a window shaped like the Bestiary (list left, page right, three widths, the shared shell `ui/freeWindow.js`), opened from its own rail button «Заклинания» right under the Bestiary, icon a wand with a star (board 4Б). It lists only the system picked in Settings. Rejected: a «Существа | Заклинания» switch inside the Bestiary window; a book with a star and a scroll as the icon. The Pathfinder list hides its Traditions column beside a page, as the Bestiary hides Size, so Source is not clipped (rejected: Source clipped with a sideways scroll; a wider Pathfinder list).

### A spell's version is its own record, and the book is the Source column · `SETTLED` (6.14.0, BACKLOG 362)
Every version of a spell is its own record, with no "other version" mark on the page. Search by Russian, English or an old name finds every version; a renamed spell is found by its old name when the source linked them. Pathfinder has at most two versions per spell (legacy and remaster, checked on pf2.ru's list of 1499); D&D usually two, rarely three (an SRD rename). The book is the Source column exactly as the Bestiary's: last column, wide window only, the source under the page title. Rejected on board 1: a book code after the name with a versions well; folding linked versions into one row; a «Другая версия» link line; a «2014 | 2024» or «До ремастера | Ремастер» well.

### Spells are imported from sites, with no bundled base, in their own store · `SETTLED` (6.14.0, BACKLOG 362)
Import takes a spell page link or a list link from dnd.su, next.dnd.su, 5e14.ttg.club, new.ttg.club, Archives of Nethys or pf2.ru, with progress on the Import button, Stop in its menu and skipped pages named; a list link keeps the site's book filter. PDF book import is BACKLOG 375, Claude's spell tools shipped in 6.15.1 (decisions/claude-connection.md), adding spells in a monster's edit mode 378. Rejected: a bundled spell base (no open Russian text, SRD English only, Pathfinder ORC reuse unconfirmed). Spells live in their own IndexedDB database `evermist-spells` with their own trash, never `evermist-trash-kinds`, which the previous release lists under Maps; Drive sync carries one `spells` record merged per spell by the later of edit and deletion, a tie going to the deletion; the previous release ignores all of it (proven by a rig rollback run).

### The book reader keeps spell lists whole · `SETTLED` (2026-11-21, BACKLOG 304)
Five reader fixes, each diffed across eight books before and after: a wrapped list line is compared with the font of the last line read into the block, not a skipped running head; a list label may carry one bracketed part ("1-й уровень (4 ячейки):"); a short line that closes a bracket the last line left open joins it before any page-text or lore rule; a wrapped line in the list's own font that looks like a continuation is not lore; a line starting in a name font the block already used is its own entry unless lore follows it. A published adventure reads 18 of 18 blocks (41 lost entries recovered), MM24 RU 110 of 111 spell lists, SRD 5.2.1 48 of 48.

### A monster's limited abilities are crystals on its page, with one Restore all · `SETTLED` (2026-11-27, BACKLOG 308, 309)
Limited abilities use the same crystals and storage as the spell slots, on a stat block page, a fight copy and a Bestiary entry. "(N в день)" / "(N/Day)" in a name gives N crystals; "Recharges after a (Short or) Long Rest" gives one, labelled "1/короткий отдых" when a short rest suffices, else "1/долгий отдых"; legendary resistance is an N/day ability; the legendary action pool, read from its section's opening sentence, gets "N/раунд" in the "Легендарные действия" heading (the lair's higher number is ignored). A grey plate (the spell level chip) leads its paragraph and the "(N в день)" leaves the name. "Восстановить всё" is first in the page head's tools on the entry page and the fight copy: with nothing spent it has no fill, no hover change and the tooltip "Все кристаллы полные" (aria-disabled, the Sort button's pattern); with a crystal spent, spell slots included, it is the grey secondary plate, and a press fills every crystal on the page. A monster with no crystals has no button. Its words drop to the icon only when they would push the name onto a second line or a long word under the buttons (measured by `bpFitHead`, since a fixed 600px breakpoint still wrapped 42 names). **Rejected:** all counters as a block at the top of the page, a bar along the window's bottom edge, counters in the fight table row; a per-counter refill (no studied tracker has one, and one or two crystals refill as fast by clicking); a "В логове" switch; a turn tracker (refilling stays manual); an icon-only refill (says nothing, its appearing goes unnoticed), a button that appears only when something is spent, a strip on an entry, the button on the creature-type line, a page footer, a two-row head; a blue fill, since spent crystals are the normal state all fight and blue means press this. Keys are `use|<name without the bracket, lower-cased>` (a repeated name takes its index) and `legendary` in the same `row.spent` / `evermist.entrySpent` maps; the previous release keeps unknown keys (proven by a rig round trip). The pure reader is `limitedUses.js`.

### Recharge 5-6 stays text, Evermist rolls no dice · `SETTLED` (2026-11-27, BACKLOG 308)
A recharge on a roll is not a counter, so it gets no cell. This closes that part of 308.

## Turn order on the TV

### Boss or low-HP marks for monsters on the TV · `REJECTED` (2026-12-03)
Rejected on product grounds: the marks add work for the DM mid-fight, and the players learn what they should not. The TV keeps showing only what the fight list already sends.

### Turn order on the TV took design H1 · `REVERTED` (5.12.0, 2026-11-11, BACKLOG 290; the sheets were replaced by the chain in 6.1.0, see "Turn order on the TV is a chain")
Two sheets in haze, names at 2.7% of window height. Rejected for monsters: glowing eyes (hard to read), a skull, an
italic word, a blank nameplate, "???", and a dark band behind monster rows (a band behind one row reads as the current
turn, a band behind every row too); a darker haze behind the sheet was kept. Rejected for showing: a plain TV toggle, a
Turns button on the minimap, automatic showing while the table is open; Start fight / End fight on the table won. All
rows show, as an earlier default of hiding rows with no initiative left the TV empty on first use. **Reversed 2026-11-14:** see "The fight table teaches itself". Alegreya was first left
unbundled, since that needs a `build.files` entry; 5.13.1 bundled it (SIL OFL allows redistribution, licence file beside
it, about 200 KB of installer) because names fell back to Georgia or the system serif.

### Turn order on the TV is a chain · `SHIPPED` (6.1.0, 2026-12-07, BACKLOG 328)
The two hazed sheets are gone: with players on every side of the table, two sheets left some seats reading upside down. The names now run as one chain separated by small diamonds at the three TV edges the DM does not sit at (Settings' "Your seat at the TV"), each copy facing its edge. Names stay 2.7% of the TV height; a copy wraps onto more lines at 2/3 of a long edge and 3/4 of a short one, first line farthest from the edge. Slot numbers are no longer shown. Unchanged: static order, no current-turn marker, Start/End fight, allies always, enemies with an initiative above 0 HP, no auto end. Behind the chain sits mist in the map's fog theme colours, all themes using the Default motion (flows along the reading direction, breathes once every 14 s); each theme's own motion (Blood, Toxic, Ice, Fire) is dropped for now. Start fight plays a wave in (about 2.4 s, each name appears after the mist under it), End fight a wave out with names leaving ahead of the mist; a mid-fight slot change redraws at once; reduced motion has no wave and no drift. Two maps: the chain sits at the edges of the whole TV, a copy over one map takes that map's colours, and a copy over the split takes each map's colours on its own side, blended over about 40 reference units, following the divider live (rejected: the copy wholly in one column's colours). A picture on the TV is two copies side by side, each at full height in its half, the left facing the bottom edge and the right turned 180°; a wide picture is half as wide in each half, accepted. Rejected: a 90° turn button on the Pictures tile, two halves stacked top and bottom. Rejected placements: sheets at the middle of each long side, four corners, sides marked in TV setup. Rejected forms: a track round the frame, an arch, a low two-row table, a board-game bead track with numbered circles, big numbers over names. Rejected separators: slot numbers, a thin chevron, arrows (read as weak). Rejected mist motions: rising, breathing alone, still. Rejected entries: rising from the edge, names one by one, the exit played backwards. Basis: rivals ship at most a second copy flipped 180°, and pictures as one copy turned on demand; text within 60° of upright reads normally, a 90° turn costs 17-54% of reading speed and 135-180° is worst (Wigdor & Balakrishnan 2005).

### The TV keeps the started fight while others are edited · `SETTLED` (2026-11-26)
Opening and editing other fights used to rewrite the TV's turn order. It now changes only on End fight (on that fight) or Start on another fight, which replaces it; deleting the started fight takes it off the TV, and Claude's refusals target it by id. The fight list marks it with a "На TV" status word, chosen over a bar above the list and a plate on the open fight's header.

### A new ally shows on the TV once its name is committed · `SETTLED` (6.4.1, 2026-12-10)
Blur or Enter commits the name; a rename shows when committed, not per keystroke. A fight synced from another computer is held while a fight runs on the TV, the table open or closed. A fight edit writes only `evermist.combatFights`, not the whole campaign record.
