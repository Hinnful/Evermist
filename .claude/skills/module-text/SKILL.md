---
name: module-text
description: Load BEFORE editing src/content/moduleText.js, src/content/moduleHeadings.js, src/content/moduleTextPanel.js, electron/pdfLayout.js, electron/pdfExtract.js, or the pdfjs handling in electron/pdfText.js. Also load when the task mentions module text import, the room name-field dropdown, heading or sub-location parsing, PDF text extraction, reading order, or the import panel. Carries binding rules whose violation silently corrupts parsed module entries or breaks the packaged .exe only.
---

# Module text import

Binding rules for Evermist's module-text import path. Every rule here exists because a
real book or a real build broke the previous version. They are constraints, not advice.

## Module text (`moduleText.js`)

`initModuleText()` is called from `initRoomPanel()`. The room-field write stays in
`roomPanel.js` (`applyModuleEntryToRoom`), because that module owns the room.

- Scope is **campaign-level**: `localStorage` (`evermist.moduleText`), never a scene. Don't move
  it into `sceneStore.js`, which is keyed by scene id and would need a `DB_VERSION` bump.
- It DOES ride in the backup zip, as **one entry at the zip root**, never per-scene metadata.
  `mtBackupPayload` / `mtRestorePayload` are the whole contract; `backup.js` must never learn the
  serialised format or touch `MT_KEY`. A zip without the entry must restore exactly as before.
- Store **parsed entries only**, never the raw file.
- **No auto-assign, no queue, no "fill all rooms."** Sub-locations mean one heading serves
  several polygons, so any 1:1 mapping desyncs.
- **No LLM and no network, ever.**
- `ROOM_DESC_MAX` (`src/rooms/roomPanel.js`, not here) is **20000**. Truncation is silent, so don't lower it without making it
  visible.
- Don't commit copyrighted module text. Test fixtures are **synthetic**.

### Parser rules - each one exists because a real book broke the previous version

- Match headings on `\p{Lu}`, never `[A-Z]`. The verified source is Russian and its
  sub-location letters are Cyrillic homoglyphs of Latin ones.
- A heading number may carry **one capital prefix** (`К12.`), part of the room's key. The
  prefix must touch the digits, so "В 1. Комнате" stays prose.
- The separator is a **period or a colon**. Whole books key every room `V1: Вестибюль`.
- A **dash** separates only a PREFIXED key (`Area 1 - Quarters`, `K12 — Chapel`), never a bare
  number. A bare-numbered dash is the random-encounter table, and it takes the sequence with it.
- A **place word** may stand in for the capital prefix (`Area 1:`), and it carries its space
  into the key. `MT_AREA_WORDS` is a **CLOSED list** - `Глава 1:`, `Part 1:` and `Карта 1:`
  have the identical shape and are not rooms, so an open rule imports a contents page.
- **A place-word key needs a RUN, and must be KEYED FROM 1.** One on its own is a cross-reference
  in a paragraph, and it seeds a sequence nothing else can contradict; two references to the same
  book make a run between them, so the count alone is not enough. Letter prefixes are exempt from
  both: they are strong enough alone, and a chapter may legitimately land one heading.
- **A candidate the column rule rejects is FLAGGED as a list item, never merely skipped.** The
  list test below it reads that flag, so skipping breaks the chain and the short items that follow
  a column-filling one read as headings.
- A **prefixed** heading may have a lowercase name; a bare-numbered one needs a capital
  **somewhere** in the name, because small caps extract lower-case. A sub-letter may be lowercase
  on either (`N6e.`, a Russian book's `5а.`).
- A heading number may carry **one trailing letter**, a sub-location (`N6А.`), part of the
  key and displayed as written. Without it a whole building arrives as one entry.
- **Sub-locations sequence on UNIQUENESS of the letter under the parent number, never on
  letter order.** No ordinal survives the real data. The parent is the bound instead: a sub
  may sit on the current number or open the next one, but a sub numbered *below* the current
  room is a cross-reference and is dropped.
- A **single trailing period** is stripped. What disqualifies a line is ending mid-clause or
  carrying two sentences.
- **A candidate FILLING the text column is a numbered sentence, not a heading**
  (`MT_HEADING_LINE_FRACTION`). Its cost is not the bad entry: it claims a number, so every
  later room in that chapter reads as a restart and is dropped. The rule is OFF below
  `MT_WRAP_MIN`, or a document of nothing but headings measures the margin off its own longest
  one. `mtHeadingCandidates` takes the width from its caller for the same reason
  `mtEndsParagraph` does.
- Heading selection is **greedy numeric continuation per prefix**. Not
  longest-increasing-subsequence (a numbered list forms a longer chain and wins), and not one
  shared counter (it rejects the next chapter's low numbers).
- The sequence **prefers its immediate successor over a forward jump**
  (`MT_SUCCESSOR_LOOKAHEAD`), because a cross-reference is shaped exactly like a heading. It
  must NOT apply before the sequence has started (`prev > 0`). A test pins this.
- Homoglyph prefixes are **canonicalised for sequencing only, never for display**
  (`mtCanonPrefix`).
- Page furniture is identified by **"the same text with a DIFFERENT number attached"**, never
  by a repeat count, which would delete legitimate recurring sub-headings. A line with no
  number attached is untouchable. Digits fused against a capital condemn that key outright.
- **Paragraph recovery is load-bearing** (`mtEndsParagraph`). A real extraction has no blank
  lines at all. It fires on a short line followed by a capital and must NOT require a full
  stop. Its threshold hangs off `mtWrapWidth`, the **p90** of line lengths, because the wrap
  margin lives at the top of the distribution.
- **Tune thresholds against real text, never a synthetic fixture.**
- Two unprefixed chapters in one `.txt` collide. In a PDF a chapter title (type 2.5x the body's)
  starts the bare-number run again, or an early numbered list costs an appendix its rooms.
- **An encounter's threat (`Moderate 6`) is cut from the name and dropped: it belongs to a fight,
  never a room.** A threat line with a level and no key is a scene of its own. Only Title case or
  capitals count, so "Below 3" keeps its name.
- **A letter alone keys a place** (`E. The Old Fort`) in a run of three from A, or with a threat.
- A bare number inside a wrapped sentence (the line above ends in a lowercase letter or a hyphen,
  the line below starts lowercase) is a list item, and so is a name ending in a hyphen.
- **A PDF's type sizes bound a room**: it ends at the first line set larger than its heading. A
  candidate set smaller than the body is a footnote or a licence. A key with no period ("1 Storage
  Closet") counts only in heading type, and only once by name: "6 Introduction" is a running head.
- **A room longer than a room's notes hold (20000) is split at its own numbered parts**: a word and a number
  alone in heading type ("Crypt 1"), the longest run from 1, each keyed like the room. Only past the cap,
  because "Round 1" in a fight's text has the same shape.
- **Run `node tools/module-quality.js` before and after any parser change**, and `--save` once the
  DM accepts the result. It reads the books on this machine, which never leave it.
- **`parseModuleText` does not detect sidebars.** Don't add a classifier. A test pins the
  behaviour rather than endorsing it.

### File loading

Decode UTF-8 first and Windows-1251 second, both with `fatal: true`: a CP1251 file decodes
as UTF-8 into replacement characters rather than an error, so the order is the safeguard.
`_mtBinaryKind` names any other container format instead of parsing its bytes as prose.

### PDFs

`_mtIsPdf` checks raw magic bytes in the first KB and routes to the converter before any
decode.

- **The parse runs in a `utilityProcess`** (`electron/pdfExtract.js`), forked per import and
  killed on reply, with a `PDF_EXTRACT_TIMEOUT_MS` backstop. Do not move it back into the
  main process. It can't go in the renderer either: pdfjs-dist is ESM-only.
- electron/pdfText.js resolves the pdfjs directory and hands it to the child. It is the only place that
  knows the asar rewrite. Handle all three of `message`, `exit` and the timeout.
- **Bytes cross as an ArrayBuffer, or a `getPathForFile` path; never `File.path`.** Electron removed
  `File.path` in v32. The book import sends a path so 300MB never crosses IPC.
- Keep `pdfLayout.js` dependency-free.
- **COLUMNS FIRST, THEN LINES.** A two-column page's left and right lines share a baseline,
  so grouping by `y` first interleaves the columns sentence by sentence. Spanning lines cut
  the page into bands, which keeps a mid-page heading with its rooms.
- Leave page furniture in for `moduleText.js`; it identifies it better than coordinates can.
- **Words in the outer margin are dropped** (`_plDropEdge`): an Adventure Path's chapter tab sits
  level with the body and fused onto its lines. A page number and a lone hyphen stay.

### Packaging traps - only a BUILT `.exe` shows these

- pdfjs-dist must be in `asarUnpack`; ESM resolves through real filesystem paths.
  `pdfExtract.js` does not need it (`utilityProcess.fork` resolves an asar-packed entry).
- **Set `GlobalWorkerOptions.workerSrc`.** With no `Worker` global, pdf.js builds a fake
  worker from it; unset, it guesses a file that isn't shipped.
- `build.files` ships only `pdf.min.mjs`, `pdf.worker.min.mjs` and the package's
  `package.json`, and excludes `@napi-rs/**`.
- **Re-run `npx electron-builder --win --dir` and exercise a real PDF whenever this path is
  touched.**

### Import panel - three controls: Choose file, Remove, Close. Do not add a fourth.

- No paste box, no Preview button, no explanatory paragraph. Errors explain themselves in
  the status line.
- **Importing happens on choose**, no confirm step. Three things keep that safe and all
  three must stay: an empty parse never writes, the panel lists what is loaded every time it
  opens, and Remove is present.
- **Clear `#mt-file-input.value` before opening the dialog.** A file input fires no `change`
  for the same file twice, so a repeat pick is silently dead without this.
- Shell is a window over a veil (`kit.window`, the dm-ui skill, Windows): the header counts the
  rooms, the loaded file is one row with Choose another file, the list sits on the window with no
  box, an empty room wears an Empty chip. Keep the veil.
- Remove module text sits alone on the footer's right, **outside the scrolling body**. There is no Done.
- **Two ways in, and no third**: the dropdown's footer row, and Load module text (`#cp-src-module`)
  in Settings' Campaign group. The dropdown sits under the room's name in the Notes window (the dm-ui
  skill), so the window's `--ui-zoom` applies for free.
- **The dropdown acts on `click`; its `mousedown` only calls `preventDefault`.** That
  preventDefault stops the pointer blurring the name field and closing the list; acting one
  event later keeps a dialog out of the middle of a mouse gesture.

## Articles of a book (`electron/bookPages.js`, `bookTables.js`, `bookArticles.js`)

- **The whole reader stands in `electron/`**, beside `pdfText.js` that forks it: no page loads any of it, so none of it belongs to a screen's folder.

- **Nothing names a book.** Every size, face and place is learned from the book in hand; a fault in one book is fixed by
  a rule another book could have.
- **Run `node tools/book-quality.js <pdf>` on every book on this machine after a change.** Articles with no fault a program sees:
  D&D books at least 97%, Pathfinder books at least 95%. The counts miss faults a look at the page finds, so read a few
  pages beside the book too (`--page N`).
- **A table is taken out before the columns are split.** Its rows are cut by the numbers in the first column, which stand
  level with the middle of a row or with its first line; both are met in one book.
- **A line that comes back on many pages inside the text is the book's own** ("Price 340 gp"); only one outside it, or at
  the page's edge, is furniture.
- These modules read copies of a page: the rooms, monsters and spells are read from the same runs.
