# Architecture - the Spell Book

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md): the Spell Book, its spells and how a creature's spell reaches it, in
the present tense. The module rows are in [module-map.md](module-map.md); why it is this shape is in
[decisions/combat.md](../decisions/combat.md).

**The window.** The rail's «Заклинания», under the Bestiary, opens the same window as the Bestiary's
(`ui/catalogue.js` over `ui/freeWindow.js`): list left, page right, the three widths, back and forward, crumbs. `spellBook.js` lists the picked game system's spells only, with
D&D's Level, Name, School, Source or Pathfinder's Rank, Name, Traditions, Source (Source wide only), filters, a sort
by header and a search by Russian, English and old names (`spellPlan.js` `spellSearchNames`: a spell's own two names,
its aliases, and the names of the versions it links). Its place is `evermist.spellBookWin`.

**The page.** `spellPage.js` draws a spell from the Bestiary page's parts: D&D's level and school, casting time, range,
components, duration, material, classes; Pathfinder's kind and rank with traits, cast glyphs, range, area, defense,
targets, duration, traditions; then the description, higher levels or heightened, «Ваши заметки» (the Notes editor) and
«Упоминается в», the notes that mention the spell. Edit is the same page, typeable in place. Text is stored and drawn
as plain text.

**Import.** `spellImport.js` takes pasted links as the Bestiary's import does. `electron/statBlockFetch.js` opens each
in a hidden window, `electron/pageKind.js` says when a spell page is drawn and whether the page is a list, `spellParse.js`
reads a spell page (dnd.su, next.dnd.su, ttg.club 2014 and 2024, Archives of Nethys, pf2.ru) and `spellList.js` a list.
A single page that never answered within its time is read once more before it is named as failed (`pageRetry`).

**PDF import.** The Import menu's second row, «Из PDF-книги», takes a book with spells, D&D or Pathfinder 2e. `spellPdf.js` reads the lines the Bestiary's book process extracts; the source is the file name without its extension, and the spells arrive marked NEW. A toast counts added, already there and unread; spells that did not read cleanly are named in one dialog («Всё равно импортировать» / «Пропустить», the Bestiary's words). Pathfinder spells go to the Pathfinder Book with the usual note; a book with no spells says so.

**One source, one name.** On every import path (PDF book, list link, single link), in the Spell Book and the Bestiary alike, the same name (trimmed, case-insensitive) from the same source in the same game system is skipped; another PDF or site makes a new record under its own source. A repeated single link opens the existing entry and says it is there. A spell's site source is the book the page names. Namesakes carry no mark; the Source column shows the source.

**Storage.** Spells sit in their own IndexedDB database, `evermist-spells` (`spellStore.js`), with their own trash;
deletions are recorded in `evermist.spellsGone`. Sync carries one `spells` record, a backup one `spells.json`, both
merged spell by spell, the later of an edit and a deletion winning (`spellsMerge`). Recently deleted lists them under
«Заклинания».

**Readers outside the window.** The window reads the store when it opens; the search (`searchIndex.js`), the @ picker
and a mention (`mentionIndex.js`) and a creature's spells read it through `spellBookIndex`, which reads the store once,
and again after a change while something on screen names spells. A mention of a spell is `@[Name](spell:<uid>)`.

**A creature's spell.** On a Bestiary page and a fight row's copy, each spell label carries its name and, from a
Russian book, the English name in its brackets (`spellcasting.js` keeps it on the read only), and the page carries the
creature's system and edition (`spellEditionOf`: D&D from its book, else spellcasting as an action for 2024 or a trait
for 2014; Pathfinder from its book, else what its reader saw). `spellFind` matches the English name, then the Russian,
then the other names, and among the versions found takes the creature's edition, else the newest. `spellLinks.js`
dashes a label with no match, and a click on a name opens the Book beside the Bestiary, narrow and page only, on that
spell, or, with no match, on the list with the name in its search and Import. Beside the Bestiary the Book's size is
`evermist.spellBookAside`. A crystal's click stays `bestiaryPage.js`'s.

**Front and hints.** One rule spans the Bestiary, the Spell Book, the fight table and Notes (`fwFront`): the one last
opened, asked to show something or pressed is in front, raised by the open function itself. Following a room pick with
Notes already open raises nothing, and after grid calibration the windows keep the order they stood in. A window's rail
button brings it up while another covers part of it, and shuts it in full view. The first-use hints sit above all four.

**Claude.** Claude's tools reach the Book only through its store (`mcpSpells.js`, `docs/architecture/claude-connection.md`),
and the window redraws from the store's change as for an import.

**Known limits.** On the previous release a note's @ mention of a spell shows its raw stored text. pf2.ru spell pages
were never read live (the site refuses US addresses). The Level/Rank filter is a tick list, not a range. The selection
bar has Duplicate and Delete but no Export, and a duplicate drops the site link and other-version aliases.
