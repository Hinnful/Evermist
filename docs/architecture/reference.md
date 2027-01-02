# Architecture - the Reference

Split out of [ARCHITECTURE.md](../ARCHITECTURE.md): the Reference («Справочник»), its spells and articles, the import of
a whole book, and how a creature's spell reaches it, in the present tense. The module rows are in [module-map.md](module-map.md).

**The window.** The rail's «Справочник», under the Bestiary, opens the same window as the Bestiary's (`ui/catalogue.js` over
`kit.float`): list left, page right, the three widths, back and forward, crumbs.
`spellBook.js` lists two kinds of record of the picked game system together: spells and articles (rules, conditions,
tables, parts of chapters). A uid's first letter tells them apart, `s` or `a` (`articleIs`). The columns are Level, Name,
Kind, Source; the filters Level, Kind and Source, and School, Tradition and Trait once the Kind filter holds spells alone. The search
matches both names, a spell's old names too, and then the text: rows found by their text stand under «В тексте» with the words round the find. The table draws 150 rows and
adds more as it scrolls (`kit.table`), since a book brings hundreds. Its place is `evermist.spellBookWin`.

**The pages.** `spellPage.js` puts together a spell, `articlePage.js` an article: its kind, level and
English name, then its text, «Ваши заметки» and «Упоминается в». The text of both is `entryMarks.js`'s: lists, tables,
sub-headings, sidebars, words read to the players, bold and italic, links. Edit is the same page with an
editor (`entryEditor.js`, `kit.rich`) on every block: a pressed link opens with the caret in its name (`richPill.js`); Enter, the «/» menu, «@», the drag handle, the bar over a selection. What is typed is written back
through `refBlockWrite`, so a table edited cell by cell stays one text.

**A book.** Load text takes a PDF from either window or from Map settings and reads it once
(`electron/pdfExtract.js`, a process of its own): the text, the blocks, and the articles (`bookPages.js` finds the book's own text size, headings, boxes and
furniture; `bookTables.js` its tables; `bookArticles.js` cuts it). Nothing in the reader knows a book by name.
`bookParts.js` runs every reader over that one answer and gives each piece to one of them: a stat block to the Bestiary, a spell to the spells, a
numbered place to the rooms, and what is left to the articles. Rooms are offered only where they are more than the book's spells and more than
a thirtieth of its articles, so a rulebook's numbered lists make none. `loadWindow.js` asks what to add, with counts, what is already
in, and whose rooms an adventure replaces; `bookImport.js` adds the ticked parts as one step that one Undo or Ctrl+Z takes back.
A spell that prints a creature's block links to that creature in the Bestiary, dashed while the Bestiary lacks it.

**Links.** Both windows share one queue (`pageImport.js`): each page is tried as a monster, a spell and a page of rules, and each list as a list of rules
first, since a glossary's list looks like a list of monsters. `rulePage.js` reads rules by the page's structure: next.dnd.su's
glossary, dnd.su's articles, pf2.ru's chapters and conditions, Archives of Nethys' rules and conditions, ttg.club's
glossary, whose text the hidden window asks of the site's own service. `electron/statBlockFetch.js` opens each page in a
hidden window, `electron/pageKind.js` says when it is drawn. A single page that never answered within its time is read once more before it is named as failed (`pageRetry`).

**One source, one name.** On every import path, in both windows, the same name (trimmed, case-insensitive) from the same source in the same
game system is skipped; another PDF or site makes a new record under its own source. Two articles of one name in one book both come in, since chapters repeat their
headings. A repeated single link opens the existing entry and says it is there. What did not read cleanly is named in one dialog («Всё равно импортировать» / «Пропустить»).

**Storage.** `recordStore.js` makes a store out of one IndexedDB database with its own trash, purge and merge. Spells sit
in `evermist-spells`, articles in `evermist-articles` with their deletion records and a stamp per book. Sync
carries one `spells` record and one `articles:<book>` record a book, so an edit sends one book; a backup holds
`spells.json` and `articles.json`. All are merged record by record, the later of an edit and a deletion winning
(`recordPlan.js`). A release that knows no articles skips their files and deletes none. Recently deleted lists a deleted book as one row.

**Readers outside the window.** The window reads the stores when it opens; the search (`searchIndex.js`), the @ picker
and a mention (`mentionIndex.js`) and a creature's spells read them through `spellBookIndex` and `articleIndex`, which read a store once,
and again after a change while something on screen names its records. A mention is `@[Name](spell:<uid>)` or `@[Name](article:<uid>)`.

**A creature's spell.** On a Bestiary page and a fight row's copy, each spell label carries its name and, from a
Russian book, the English name in its brackets (`spellcasting.js` keeps it on the read only), and the page carries the
creature's system and edition (`spellEditionOf`: D&D from its book, else spellcasting as an action for 2024 or a trait
for 2014; Pathfinder from its book, else what its reader saw). `spellFind` matches the English name, then the Russian,
then the other names, and among the versions found takes the creature's edition, else the newest. `spellLinks.js`
dashes a label with no match, and a click on a name opens the Reference beside the Bestiary, narrow and page only, on that
spell, or, with no match, on the list with the name in its search and Load text. Beside the Bestiary its size is
`evermist.spellBookAside`. A crystal's click is the kit's, told to `creaturePage.js`.

**Rules in a text.** `ruleTerms.js` makes an index of the Reference's terms: conditions, actions and glossary entries, by every
form of both names and of the words the DM typed under «Узнавать в тексте ещё как» (`also`). Words every stat block says in passing
(attack, target, damage) and Pathfinder's chapter parts are left out. `rtRuns` (`kit/richText.js`) passes each run of a creature's, a spell's or an article's
text through the rules `pageNames.js` lists: the first mention on a page becomes a link, whose card (`linkCard.js`) holds the whole rule, and a press opens it beside the
Bestiary. A condition with a number after it has the number in its link, whose −/+ in edit rewrites the number in the text. A chip in the
fight table finds its rule by the condition's name. Of two rules of one name the page's own book wins.

**Front and hints.** One rule spans the Bestiary, the Reference, the fight table and Notes (`fwFront`): the one last
opened, asked to show something or pressed is in front, raised by the open function itself. Following a room pick with
Notes already open raises nothing, and after grid calibration the windows keep the order they stood in. A window's rail
button brings it up while another covers part of it, and shuts it in full view. The first-use hints sit above all four.

**Claude.** Claude's tools reach the Reference only through its stores (`mcpSpells.js`, `mcpArticles.js`, `docs/architecture/claude-connection.md`),
and the window redraws from a store's change as for an import.

**Known limits.** On the previous release a note's @ mention of a spell shows its raw stored text. The Level/Rank filter is a tick list, not a range. The selection
bar has Duplicate and Delete but no Export, and a duplicate drops the site link and other-version aliases.
