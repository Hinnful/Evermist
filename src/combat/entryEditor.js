'use strict';
// entryEditor.js — what the library's typed text (kit/rich.js) asks of a page being edited: the marks its entries can carry, what a line
// or an entry can be turned into, where one may be carried, what «@» offers. The record changes through entryMarks.js.

// An entry was added, moved or turned: a creature is saved with the bestiary, a spell or an article by its own window.
function emSaved(ed) {
  ed.edited('secs');
  if (ed.save) ed.save(); else cbSave();
}

// What a line or a block can be, as [name, kind, icon]. A spell's and an article's sub-heading is a block of its own; in a
// creature's entry it stands inside the text, and a section holds entries.
function _emKinds(b) {
  return [['Text', 'text', 'paragraph'], ['List', 'list', 'list'], ['Table', 'table', 'table'], ...(b.ref ? [] : [['Section', 'head', 'heading']]),
    ['Sub-heading', b.ref ? 'head' : 'sub', 'heading'], ['Sidebar', 'side', 'boxed'], ['Read to the players', 'read', 'volume']];
}

// The page system's spells, articles and creatures.
function _emOffers(b) {
  const sys = gsOf(b);
  return mxCandidates('monster:' + b.id).filter(c => {
    if (c.kind === 'monster') { const x = cbState.blocks[c.key.slice(8)]; return x && gsOf(x) === sys; }
    if (c.kind !== 'spell' && c.kind !== 'article') return false;
    const r = (c.kind === 'spell' ? spellBookIndex() || [] : articleIndex()).find(x => c.kind + ':' + x.uid === c.key);
    return r && gsOf(r) === sys;
  });
}

// A line made a heading entry after this one, on both systems, the text after it that heading's first entry. A nameless entry left
// with no text was only the line the heading was made of. Answers the path of the heading's name.
function _emSplit(ed, path, before, name, after) {
  const b = ed.block(), [, s, n] = path.split('.'), list = b.secs[s], i = +n;
  list[i].t = before;
  const gone = !list[i].n && !before ? 1 : 0;
  list.splice(i + 1 - gone, gone, { n: name || t(b.ref ? 'Sub-heading' : 'Section'), t: '', h: 1 }, ...(after ? [{ n: '', t: after }] : []));
  emSaved(ed);
  ed.redraw();
  return `secs.${s}.${i + 1 - gone}.n`;
}

const _emEntry = (b, path) => { const [, s, i] = String(path).split('.'); return (b.secs[s] || [])[+i]; };

// Where an entry may land: any D&D section; on a Pathfinder page a section that draws its kind, which names the list.
function _emLands(b, e, { sec, fold }) {
  if (b.ref || gsOf(b) !== GS_PF2) return sec || null;
  const rule = _PFE_SEC[(fold || '').replace(/^pf-/, '')];
  return rule && rule[1](e) ? rule[0] : null;
}

// The menu at an entry's handle. A strike or a spell list keeps its kind, so it offers only Delete.
function _emMenu(ed, path) {
  const b = ed.block(), e = _emEntry(b, path), [, s, i] = path.split('.');
  const put = (...made) => { b.secs[s].splice(+i, 1, ...made); emSaved(ed); ed.redraw(); };
  return [...(e.kind ? [] : [{ head: 'Turn into' }, ..._emKinds(b).map(([label, kind, icon]) => ({ label, icon, run: () => put(...emTurn(e, kind)) })), { sep: true }]),
    { label: 'Delete', danger: true, run: () => { if (e.kind === 'spells') pf2ClearSpent(b, e.n); put(); } }];
}

// `ed` is the page's (creaturePage.js, spellPage.js): block() what is edited, edited(field), redraw(), and save() where it is not the
// bestiary's. Answers `kit.wire`'s `rich`.
function entryRich(ed) {
  const pf2 = () => gsOf(ed.block()) === GS_PF2;
  return {
    on: () => !!ed.block(),
    names: () => pageNames(ed.block()),
    // Crystals are spent on a creature's page alone.
    counters: () => !ed.block().ref,
    glyphs: () => (pf2() ? EM_GLYPHS.map(k => [k, t(PF2_COST_WORDS[k])]) : []),
    kinds: () => _emKinds(ed.block()),
    offers: () => _emOffers(ed.block()),
    split: (path, before, name, after) => _emSplit(ed, path, before, name, after),
    at: path => _emEntry(ed.block(), path),
    lands: (path, sec) => _emLands(ed.block(), _emEntry(ed.block(), path), sec),
    count: list => (ed.block().secs[list] || []).length,
    move(from, to) {
      if (!emMove(ed.block().secs, { s: from.list, i: from.i }, { s: to.list, i: to.i })) return;
      emSaved(ed);
      ed.redraw();
    },
    menu: path => _emMenu(ed, path),
  };
}
