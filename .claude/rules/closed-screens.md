---
paths:
  - "index.html"
  - "stage.html"
  - "splash.html"
  - "src/**"
  - "closed-screens/**"
---

# Closed screens

**A screen is put together from `kit` and draws nothing of its own.** The library is `src/kit/`; every other file of `src/` and the three pages are
screens. A screen says what is shown and what each press does: `kit.view(place, { show, acts })`, where `show()` answers parts of the kit with
words and facts, and `acts` names what each press does. How it looks is the library's business alone.

**The ban refuses the rest** (`node closed-screens/check.mjs`; `npm test` runs it): the page, an element, markup, a class, a style, a size, a colour, an
event, a package that draws. It has no list of exceptions, and no comment lifts it. Its settings stand at its top: `LIBRARY`, `SCREENS`, what the
shell hands the page (`OUTSIDE`), a package that only reckons (`RECKONS`), a file with no page (`NO_PAGE`).

## A screen lacks something

1. Look through the kit for the same action or the same role: `grep -n "^  [a-zA-Z]*[:(]\|^kit\." src/kit/*.js`, and the catalogue (`npm start catalog`)
   shows each part. The same action looks and behaves the same everywhere: use what is there.
2. Nothing there: **add it to the library first** (`src/kit/CLAUDE.md`), then use it. A part one screen uses is fine.
3. It takes words, facts and acts, **never a class, a style, a colour, a size or a space**. When two screens need two spacings, those are two
   roles, or one of the screens is wrong. No part before a screen needs it, no option that no screen passes.

A new screen is a file of `src/pages/`; an old one stays where its subsystem keeps it. `index.html` holds an empty `<div id="…"></div>` for it and its `<script src>`.

## When the ban refuses

It names the file, the line and what was drawn there. The way out is always the library. Never reword the code until the check stops seeing it: a name
put together from pieces, code kept in a string or an element handed on under another name is the same handmade element, hidden. If something
seems impossible to build this way, stop and bring it to the DM.

**A change of the ban itself, its settings or its place in the gate, is told to the DM first**, in a line of its own with the reason, and waits for
the DM's yes. It never travels inside another change.
