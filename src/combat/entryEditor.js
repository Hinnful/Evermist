'use strict';
// entryEditor.js — what the library's typed text (kit/rich.js) asks of a spell's or an article's page being edited: the marks its text can carry, what a
// line or a block can be turned into, where one may be carried, what «@» offers, on a creature's page too (entryOffers). The record changes
// through entryMarks.js.

// A block was added, moved or turned: a spell or an article is saved by its own window.
function emSaved(ed) {
  ed.edited('secs');
  ed.save();
}

// What a line or a block can be, as [name, kind, icon]; a sub-heading is a block of its own.
const EM_KINDS = [['Text', 'text', 'paragraph'], ['List', 'list', 'list'], ['Table', 'table', 'table'], ['Sub-heading', 'head', 'heading'], ['Sidebar', 'side', 'boxed'], ['Read to the players', 'read', 'volume']];

// The page system's spells, articles and creatures.
function entryOffers(b) {
  const sys = gsOf(b);
  return mxCandidates('monster:' + b.id).filter(c => {
    if (c.kind === 'monster') { const x = cbState.blocks[c.key.slice(8)]; return x && gsOf(x) === sys; }
    if (c.kind !== 'spell' && c.kind !== 'article') return false;
    const r = (c.kind === 'spell' ? spellBookIndex() || [] : articleIndex()).find(x => c.kind + ':' + x.uid === c.key);
    return r && gsOf(r) === sys;
  });
}

// A line made a heading entry after this one, the text after it that heading's first entry. A nameless entry left
// with no text was only the line the heading was made of. Answers the path of the heading's name.
function _emSplit(ed, path, before, name, after) {
  const b = ed.block(), [, s, n] = path.split('.'), list = b.secs[s], i = +n;
  list[i].t = before;
  const gone = !list[i].n && !before ? 1 : 0;
  list.splice(i + 1 - gone, gone, { n: name || t('Sub-heading'), t: '', h: 1 }, ...(after ? [{ n: '', t: after }] : []));
  emSaved(ed);
  ed.redraw();
  return `secs.${s}.${i + 1 - gone}.n`;
}

const _emEntry = (b, path) => { const [, s, i] = String(path).split('.'); return (b.secs[s] || [])[+i]; };

// The menu at a block's handle.
function _emMenu(ed, path) {
  const b = ed.block(), e = _emEntry(b, path), [, s, i] = path.split('.');
  const put = (...made) => { b.secs[s].splice(+i, 1, ...made); emSaved(ed); ed.redraw(); };
  return [{ head: 'Turn into' }, ...EM_KINDS.map(([label, kind, icon]) => ({ label, icon, run: () => put(...emTurn(e, kind)) })), { sep: true }, { label: 'Delete', danger: true, run: () => put() }];
}

// `ed` is the page's (spellPage.js): block() what is edited, edited(field), redraw() and save(). Answers `kit.wire`'s `rich`.
function entryRich(ed) {
  const pf2 = () => gsOf(ed.block()) === GS_PF2;
  return {
    on: () => !!ed.block(),
    names: () => pageNames(ed.block()),
    glyphs: () => (pf2() ? EM_GLYPHS.map(k => [k, t(PF2_COST_WORDS[k])]) : []),
    kinds: () => EM_KINDS,
    named: (kind, name) => paNamed(ed.block(), kind, name),
    offers: () => entryOffers(ed.block()),
    split: (path, before, name, after) => _emSplit(ed, path, before, name, after),
    at: path => _emEntry(ed.block(), path),
    lands: (path, { sec }) => sec || null,
    count: list => (ed.block().secs[list] || []).length,
    move(from, to) {
      if (!emMove(ed.block().secs, { s: from.list, i: from.i }, { s: to.list, i: to.i })) return;
      emSaved(ed);
      ed.redraw();
    },
    menu: path => _emMenu(ed, path),
  };
}
