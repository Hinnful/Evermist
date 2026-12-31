'use strict';
// list.js — `kit.list`: a list a screen hands over as facts and hears of by act and key. The headings, the rows or tiles, folds,
// picks, drags, the ⋯ menu, a name typed in place and the keys are here (its hands are libraryList.js). And what stands round one in
// a pane: `kit.library`, `kit.takes`.

const _liMoreHtml = over => uiButtonHtml({ kind: 'icon', dense: true, over, icon: 'more', title: _kt('More'), cls: 'lib-more peek' });
const _liIcon = i => (i instanceof _KitPart ? i.html : i);
// The field a name is typed in, never narrower than the name on a picture was.
const _liNameHtml = n => uiFieldHtml({ kind: 'name', value: n.value, max: n.max, attrs: { style: n.least && 'min-width:' + n.least + 'px' } });

// A row: { key, name, unnamed, full (the name's tooltip), title (the whole row's), icon | bars (sound comes out) | picture, num, meta,
// sub, status, on (lit), playing, live (on the TV), stops (Stop heads its menu), progress, inert (a press does nothing) }. In a tree
// also { level, kids, open, head, section, still, current, inside (what its + adds), bare (no ⋯), named: false (its name is not the DM's to type) }.
function _liRowHtml(r, typed) {
  const tree = r.level !== undefined;
  const end = (r.inside ? uiButtonHtml({ kind: 'icon', dense: true, icon: 'plus', title: _kt(r.inside), cls: 'peek', attrs: { 'data-lib-inside': true, tabindex: '-1' } }) : '')
    + (r.bare ? '' : _liMoreHtml()) + (r.progress === undefined ? '' : uiProgressHtml({ kind: 'line', at: r.progress }));
  return uiRowHtml({ edge: !tree, tree, play: r.playing, on: r.on, head: r.head, sec: r.section, still: r.still,
    cls: ['lib-row'].concat(r.inert ? 'inert' : [], r.progress === undefined ? [] : 'timed', r.current ? 'lit' : []).join(' '),
    tog: tree ? (r.kids && !r.section ? r.key : '') : undefined, open: r.open, num: r.num, icon: r.bars ? uiLevelHtml() : _liIcon(r.icon),
    label: r.name, nmTitle: r.full, nmCls: 'lib-name', nmEdit: typed, status: r.status, meta: r.meta, lines: r.sub !== undefined, sub: r.sub && _uiEsc(r.sub), end,
    attrs: { title: r.title, 'data-lib-key': r.key, 'data-key': r.key, style: tree && '--depth:' + r.level } });
}

function _liTileHtml(r, typed) {
  const name = typed || uiPlateHtml({ cls: 'lib-name', label: r.name, attrs: { title: _kt('Double-click to rename') } });
  return '<div' + _uiAttrs({ class: 'lib-tile', 'data-lib-key': r.key, 'data-key': r.key }) + '>' + uiTileHtml({ pic: true, on: r.on, live: r.live, cls: 'lib-pic',
    html: '<img' + _uiAttrs({ src: r.picture, draggable: 'false', decoding: 'sync' }) + '>' + _liMoreHtml(true) + name + (r.status ? uiStatusHtml(r.status) : '') }) + '</div>';
}

const _liBlankHtml = () => uiRowHtml({ edge: true, still: true, none: true, label: _kt('Drag items here'), cls: 'lib-blank' });

// A heading (its arrow, name, ⋯ unless it is Ungrouped; no count) over its rows.
function _liSectionHtml(s, rows, typed) {
  return '<div' + _uiAttrs({ class: 'lib-sec' + (s.shut ? ' shut' : '') + (s.empty ? ' lib-empty' : ''), 'data-lib-group': s.key || '', 'data-key': 'group:' + (s.key || '') }) + '>' +
    uiRowHtml({ edge: true, head: true, cls: 'lib-gh', fold: !s.shut, label: s.name, nmCls: 'lib-name', nmEdit: typed, status: s.status, end: s.key ? _liMoreHtml() : '' }) +
    '<div class="lib-body">' + rows + '</div></div>';
}

const _liEmptyHtml = o => uiEmptyHtml({ title: o.title, label: o.say, action: { icon: 'plus', label: o.add, cls: 'dk-addb', attrs: { 'data-lib-add': true } } });

// `naming`: { key } or { group }, the one whose name is typed now.
function _liHtml(facts, naming) {
  if (facts.empty) return _liEmptyHtml(facts.empty);
  const typed = (what, key) => (naming && naming[what] === key ? _liNameHtml(naming) : '');
  const rows = list => { const all = list.map(r => (facts.tiles ? _liTileHtml : _liRowHtml)(r, typed('key', r.key))).join(''); return facts.tiles ? '<div class="lib-tiles">' + all + '</div>' : all; };
  return facts.sections.map(s => (s.name === undefined ? rows(s.rows) : _liSectionHtml(s, (s.blank ? _liBlankHtml() : '') + rows(s.rows), s.key && typed('group', s.key)))).join('') || uiNoMatchHtml({});
}

// What scrolls the list: itself or what it stands in.
function _liScroller(root) {
  for (let el = root; el; el = el.parentElement) if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  return root;
}

// kit.list(place, { show, acts, max, drawn }); nothing stands there before the first draw(); drawn() hears each drawing. show() answers { sections, groups, tiles, fixed,
// empty }: a section { key, name, shut, blank (a group waiting for its first row), empty (seen only during a drag), status, rows },
// bare rows with no name; groups [{ key, name }] to move a row to; tiles: pictures side by side; fixed: nothing is dragged now; empty
// { title, say, add } in place of it all. acts: press(key, how), rename(key, text) and renameGroup(gk, text), the text null when it
// stays, add(), and libraryList.js's del, moveTo, move, hold, newGroup, ungroup, fold, stop, duplicate, undo, canUndo, canPick; a
// tree's own: turn(key), inside(key), menu(key, keys), canDrag, aim, drop.
kit.list = (place, o) => {
  let root = null, hands = null, facts = null, naming = null;
  const acts = o.acts, rows = new Map();
  const live = key => root.querySelector(`[data-lib-key="${CSS.escape(key)}"]`);

  const paint = () => {
    facts = o.show();
    rows.clear();
    for (const s of facts.sections || []) for (const r of s.rows) rows.set(r.key, r);
    root._libStale = false;
    // ⚠ The place is also a part of the drawing round it, whose own record of it is given back.
    const outer = _kitDrawn.get(root), top = root.scrollTop;
    // A list that scrolls itself stays where it was scrolled: the browser would hold on to a row, and slide it as rows come and go over that one.
    root.style.overflowAnchor = 'none';
    _kitDraw(root, _kn(_liHtml(facts, naming)));
    root.scrollTop = top;
    root.style.overflowAnchor = '';
    if (outer) _kitDrawn.set(root, outer);
    if (o.drawn) o.drawn();
  };

  // The place as it stands on the page now: a window drawn later, or made again, has another.
  const ready = () => {
    const el = _kitEl(place);
    if (el && el !== root) { root = el; naming = null; wire(); }
    return !!el;
  };

  const type = (what, key, value) => {
    const open = naming && root.querySelector('.ui-field.name');
    if (open) uiFieldSave(open);
    const el = what === 'key' ? live(key) : [...root.querySelectorAll('[data-lib-group]')].find(s => s.dataset.libGroup === key);
    const name = el && el.querySelector('.lib-name');
    if (!name) return;
    naming = { [what]: key, value, max: o.max, least: facts.tiles && what === 'key' ? name.offsetWidth : 0 };
    paint();
    const field = root.querySelector('.ui-field.name');
    if (!field) { naming = null; return; }
    field.focus();
    field.select();
    field.scrollLeft = field.scrollWidth;   // a name too long for its place shows its end, where the DM types on
  };
  const typed = field => {
    if (!naming) return;
    const { key, group, value } = naming, text = field.value.replace(/\s+/g, ' ').trim(), said = text && text !== value ? text : null;
    naming = null;
    paint();
    if (group !== undefined) acts.renameGroup(group, said); else acts.rename(key, said);
  };

  const at = {
    // Waits while a row is dragged or a name is typed, and runs as that ends.
    draw() { if (ready() && !libHold(root)) paint(); },
    // One row drawn again by itself, at once: a sound that starts or ends, a length just read.
    row(r) {
      const el = root && live(r.key), was = el && _kitDrawn.get(el);
      if (!was) return;
      rows.set(r.key, r);
      const now = _uiNode((facts.tiles ? _liTileHtml : _liRowHtml)(r, naming && naming.key === r.key ? _liNameHtml(naming) : ''));
      _kitPatch(el, now);
      was.replaceWith(now);
    },
    progress(key, value) { const el = root && live(key), line = el && el.querySelector('.ui-progress'); if (line) uiProgressSet(line, value); },
    // The name of a row, or of a group, open for typing.
    name(key) { const r = root && rows.get(key); if (r && r.named !== false) type('key', key, r.unnamed ? '' : r.name); },
    nameGroup(gk) { const s = root && facts && (facts.sections || []).find(x => x.key === gk); if (s) type('group', gk, s.name); },
    unpick() { if (hands) libPickClear(hands); },
    // Scrolled to, in the middle, or by as little as it takes (`near`).
    reveal(key, near) { const el = root && live(key); if (el) el.scrollIntoView({ block: near ? 'nearest' : 'center' }); },
  };

  const wire = () => {
    const given = {};
    for (const k of ['del', 'moveTo', 'move', 'hold', 'newGroup', 'ungroup', 'fold', 'stop', 'duplicate', 'undo', 'canDrag', 'aim', 'drop']) if (acts[k]) given[k] = acts[k];
    if (acts.canDrag) given.canDrag = key => !naming && acts.canDrag(key);
    if (acts.menu) {
      given.menu = key => acts.menu(key, _llTargets(hands, key));
      given.again = key => { if ((rows.get(key) || {}).head) acts.press(key, {}); };   // its first press folded it
    }
    hands = libraryList(root, Object.assign(given, { tiles: () => !!facts.tiles, scroller: _liScroller(root), filtering: () => !!facts.fixed, redraw: at.draw,
      groups: () => facts.groups || [], rename: at.name, groupRename: at.nameGroup, playing: key => !!(rows.get(key) || {}).stops,
      canPick: acts.canPick || (() => !!acts.del), canUndo: acts.canUndo || (() => !!acts.undo) }));
    root.addEventListener('click', e => {
      if (e.target.closest('[data-lib-add]')) { acts.add(); return; }
      const el = e.target.closest('[data-lib-key]'), key = el && el.dataset.libKey;
      // A picture's name is no part of the picture.
      if (!el || e.target.closest('input, .lib-more, .lib-pic > .lib-name')) return;
      if (e.target.closest('[data-lib-inside]')) acts.inside(key);
      else if (e.target.closest('[data-tog]')) acts.turn(key);
      else acts.press(key, _kitHow(e, el));
    });
    if (acts.menu) root.addEventListener('contextmenu', e => {
      e.preventDefault();
      const el = e.target.closest('[data-lib-key]');
      if (el) uiMenuOpen({ x: e.clientX, y: e.clientY }, given.menu(el.dataset.libKey), { cls: 'lib-menu' });
    });
    // A press or a key in the name typed is not the row's, nor the map's.
    for (const k of ['mousedown', 'click', 'dblclick', 'keydown']) root.addEventListener(k, e => { if (e.target.matches('.ui-field.name')) e.stopPropagation(); });
    uiFieldWire(root, { on: '.ui-field.name', commit: typed });
  };
  return Object.freeze(at);
};

// ─── The pane a library stands in ────────────────────────────────────────────

// The pane whole: its title, New group and Add, `over` what stands above the list, the search, the list's place and the words shown
// while files are held over it. add: { name, act, label, title, busy }; find: { name, act, ph, value, shown }; group: the act of New
// group; list: the place's name; files: kit.files' option.
kit.library = o => _kn(uiHeadHtml({ kind: 'dock', cls: 'dk-head', html: uiTitleHtml({ label: o.title }) + '<div class="cp-row">'
    + uiButtonHtml({ kind: 'icon', icon: 'folderPlus', title: _kt('New group'), cls: 'lib-newgroup', attrs: _ka({ act: o.group }) })
    + uiButtonHtml({ icon: o.add.busy ? '<span class="ui-spin"></span>' : 'plus', label: o.add.label, title: o.add.title, cls: 'dk-addb', attrs: _ka({ name: o.add.name, act: o.add.act }) }) + '</div>'
    + (o.files ? _kh(kit.files(o.files)) : '') })
  + _kh(o.over)
  + '<div' + _uiAttrs({ class: 'lib-find', hidden: o.find.shown === false }) + '>'
    + uiSearchHtml({ value: o.find.value, ph: o.find.ph, attrs: _ka({ name: o.find.name, does: { type: o.find.act } }, { 'data-mount': 'find' }) }) + '</div>'
  + '<div class="dk-scroll ui-list" data-nobar><div' + _uiAttrs({ id: o.list, class: 'lib-list', 'data-no-i18n': true, 'data-own': true }) + '></div></div>'
  + (o.drop ? uiDropzoneHtml({ cls: 'lib-drop', label: o.drop }) : ''));

// The list beside a page, its whole side: { title, group: { act, title, disabled }, add: { name, act, label }, find: { name, act, ph, value }, list:
// { name, keys: the act that hears its keys } }. Without `keys` the list takes none, as one beside a table.
kit.sideList = o => _kn(uiHeadHtml({ kind: 'list', title: { label: o.title },
    end: uiButtonHtml({ kind: 'icon', icon: 'folderPlus', title: _kt(o.group.title), disabled: o.group.disabled, cls: 'lib-newgroup', attrs: _ka({ act: o.group.act }) })
      + uiButtonHtml({ icon: 'plus', label: _kt(o.add.label), cls: 'dk-addb' + (o.list.keys ? ' gives' : ''), attrs: _ka({ name: o.add.name, act: o.add.act }) }) })
  + '<div class="ui-side-find">' + _kh(kit.search({ name: o.find.name, act: o.find.act, ph: o.find.ph, value: o.find.value })) + '</div>'
  + '<div' + _uiAttrs({ id: o.list.name, class: 'lib-list ' + (o.list.keys ? 'lib-side' : 'lib-beside'), tabindex: o.list.keys && '0', 'data-no-i18n': true, 'data-own': true, ..._kitDoes({ does: { key: o.list.keys } }) }) + '></div>');

// Files dropped on a place are told to drop([File]), and it is lit while they are over it. ⚠ STOPPED HERE, so a file dropped on a
// pane is never taken as a map.
kit.takes = (place, drop) => {
  const el = _kitEl(place);
  if (!el) return;
  const has = e => e.dataTransfer && [...e.dataTransfer.items || []].some(i => i.kind === 'file');
  let depth = 0;
  const lit = n => { depth = Math.max(0, n); el.classList.toggle('lib-filedrop', depth > 0); };
  el.classList.add('lib-takes');
  el.addEventListener('dragenter', e => { if (has(e)) lit(depth + 1); });
  el.addEventListener('dragleave', () => lit(depth - 1));
  el.addEventListener('dragover', e => { if (has(e)) { e.preventDefault(); e.stopPropagation(); } });
  el.addEventListener('drop', e => {
    if (!has(e)) return;
    e.preventDefault();
    e.stopPropagation();
    lit(0);
    const files = [...e.dataTransfer.files || []];
    if (files.length) drop(files);
  });
};

