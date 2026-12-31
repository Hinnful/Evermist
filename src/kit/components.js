'use strict';
// components.js — the builders of the atoms with inner structure, drawn by src/kit/components.css. Loaded right after icons.js; what is typed into, switched or dragged is controls.js.

const _UI_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const _uiEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => _UI_ESC[c]);

// Attributes as markup: { 'data-a': 'edit', disabled: true, … }; false, null and undefined are left out.
const _uiAttrs = attrs => Object.entries(attrs || {}).map(([k, v]) =>
  (v === false || v === null || v === undefined) ? '' : ' ' + k + (v === true ? '' : '="' + _uiEsc(v) + '"')).join('');
const _uiIconHtml = icon => !icon ? '' : icon.startsWith('<') ? icon : uiIcon(icon);
const _uiWords = o => o.html !== undefined ? o.html : _uiEsc(o.label);
// Markup as an element, for a screen that builds nodes; onClick is wired when given.
function _uiNode(html, onClick) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const el = t.content.firstChild;
  if (onClick) el.addEventListener('click', onClick);
  return el;
}

// A label is there when one is given, '' included: a screen may fill it later.
const _uiHasLabel = o => o.label !== undefined || o.html !== undefined;

// Disabled says why: aria-disabled, never the native attribute, whose tooltip this Electron never shows. The why is
// the title while it lasts; the title it had comes back when the control is given back. Falsy `why` gives it back.
const _uiT = s => _kt(s);
function uiDisable(el, why) {
  if (!el) return;
  const was = uiIsDisabled(el);
  if (why) {
    why = _uiT(why);
    // A title written over the last why while disabled is the caller's new enabled title.
    if (!was || el.title !== el.dataset.uiWhy) el.dataset.uiTitle = el.getAttribute('title') || '';
    el.dataset.uiWhy = why;
    el.setAttribute('aria-disabled', 'true');
    el.title = why;
  } else if (was) {
    el.removeAttribute('aria-disabled');
    const { uiTitle, uiWhy } = el.dataset;
    delete el.dataset.uiTitle;
    delete el.dataset.uiWhy;
    if (el.title !== uiWhy) return;   // the caller wrote its own title meanwhile
    if (uiTitle) el.title = uiTitle; else el.removeAttribute('title');
  }
}
const uiIsDisabled = el => !!el && el.getAttribute('aria-disabled') === 'true';
// The attributes a builder writes for `disabled: why`.
const _uiOffAttrs = o => {
  if (!o.disabled) return o.title ? ' title="' + _uiEsc(o.title) + '"' : '';
  const why = _uiEsc(_uiT(o.disabled));
  return ' aria-disabled="true" title="' + why + '" data-ui-why="' + why + '" data-ui-title="' + _uiEsc(o.title || '') + '"';
};

// One guard for every disabled control: a press, a click, Enter and Space, or a slider's arrows do nothing, whatever it wires.
function _uiDisabledGuard(e) {
  const el = e.target && e.target.closest && e.target.closest('[aria-disabled="true"]');
  if (!el || (e.type === 'keydown' && !['Enter', ' '].includes(e.key) && !(el.type === 'range' && /^(?:Arrow|Page|Home|End)/.test(e.key)))) return;
  e.preventDefault();
  // A press still tells the window's own listeners, so it closes an open menu (menu.js).
  if (e.type === 'mousedown') e.stopPropagation(); else e.stopImmediatePropagation();
}
if (typeof window !== 'undefined') for (const k of ['click', 'dblclick', 'auxclick', 'pointerdown', 'mousedown', 'keydown']) window.addEventListener(k, _uiDisabledGuard, true);

// A button's classes. kind: 'primary' | 'tertiary' | 'danger' | 'icon' | 'link' | 'accent', none for secondary.
// No label and no kind 'icon' squares the tier round its icon (icon-only).
function uiButtonClass(o) {
  const c = ['ui-btn'];
  if (o.kind) c.push(o.kind);
  if (!_uiHasLabel(o) && o.kind !== 'icon' && o.kind !== 'link') c.push('icon-only');
  for (const k of ['solid', 'dense', 'large', 'over', 'layer', 'on']) if (o[k]) c.push(k);
  if (o.cls) c.push(o.cls);
  return c.join(' ');
}

// As markup, for a screen that writes its DOM as a string: an icon (a name from icons.js, or markup), the label in a span
// trimmed to its capitals, a chevron. attrs: { 'data-a': 'edit', … }; disabled: the why.
function uiButtonHtml(o) {
  const label = _uiHasLabel(o) ? '<span' + (o.noI18n ? ' data-no-i18n' : '') + '>' + _uiWords(o) + '</span>' : '';
  return '<button type="button" class="' + uiButtonClass(o) + '"' + _uiOffAttrs(o) + _uiAttrs(o.attrs) + '>' + _uiIconHtml(o.icon) + label +
    (o.chevron ? uiChevHtml() : '') + '</button>';
}
const uiButton = o => _uiNode(uiButtonHtml(o), o.onClick);

// A menu row: a check column, an icon, the name, the key or count on the right, `end` a screen's own part after them;
// `hint` is a second line under the name, and a `disabled` row needs it: it says why the row is greyed. kind:
// 'danger'. The check shows on `on`; a menu with no ticked row hides the column (components.css), and `check: false`
// leaves it out of a menu that never ticks. `num` is what the row goes by, `also` its other name in the dim colour, `used`
// (why, said by its blue dot) what is taken once already and can be again. tag: 'div' for a list whose field keeps the focus.
function uiMenuRowHtml(o) {
  if (o.disabled && !o.hint) throw new Error('uiMenuRow: a disabled row says why in its hint');
  const key = o.keyHtml !== undefined ? o.keyHtml : o.key ? _uiEsc(o.key) : '';
  const inner = o.hint
    ? _uiWords(o) + '<small>' + _uiEsc(o.hint) + '</small>'
    : (o.check === false ? '' : '<span class="ui-mk">' + uiIcon('check', 12) + '</span>') + _uiIconHtml(o.icon) + (o.num === undefined ? '' : '<span class="num">' + _uiEsc(o.num) + '</span>') +
      '<span class="nm"' + (o.noI18n ? ' data-no-i18n' : '') + '>' + _uiWords(o) + (o.also ? ' <span class="mt">' + _uiEsc(o.also) + '</span>' : '') + '</span>' +
      (key ? '<span class="ky">' + key + '</span>' : '') + (o.used ? '<span class="dot"' + _uiAttrs({ title: o.used }) + '></span>' : '') + (o.end || '');
  const tag = o.tag || 'button';
  return '<' + tag + (tag === 'button' ? ' type="button"' : '') + ' class="' + ['ui-menu-row', o.kind, o.on && 'on', o.hint && 'two', o.used && 'used', o.cls].filter(Boolean).join(' ') + '"' + (o.disabled ? ' disabled' : '') +
    _uiAttrs(o.attrs) + '>' + inner + '</' + tag + '>';
}
const uiMenuRow = o => _uiNode(uiMenuRowHtml(o), o.onClick);

// A menu's box. kind: 'flush' a head and a foot edge to edge, 'tint' the pick in the blue tint. `head` stands over the
// `rows` (markup, or an option of _uiPart for their box) and `foot` under them; without either the rows are its own. `sub`: a sub-header over them.
function uiMenuHtml(o) {
  const part = (k, x) => (x === undefined ? '' : _uiPart('ui-menu-' + k, typeof x === 'object' ? x : { html: x }, 'div'));
  const inner = o.head === undefined && o.foot === undefined ? o.rows || '' : part('head', o.head) + (o.sub ? uiLabelledHtml({ label: o.sub, html: part('rows', o.rows) }) : part('rows', o.rows)) + part('foot', o.foot);
  return _uiPart('ui-menu', Object.assign({}, o, { html: inner }), 'div');
}
const uiMenu = o => _uiNode(uiMenuHtml(o));

// What a thing under the pointer is, before it is opened: its name, what kind it is, its first lines.
function uiTipHtml(o) {
  return _uiPart('ui-tip', Object.assign({}, o, { html: '<div><b>' + _uiEsc(o.title) + '</b><span class="mt">' + _uiEsc(o.kindWord) + '</span></div>'
    + (o.html === undefined ? uiNoteHtml({ tag: 'p', label: o.label }) : '<div class="tx">' + o.html + '</div>') }), 'div');
}

// A name on a plate of its own starts with a capital, however the text it was read from writes it.
const uiCapital = s => String(s).replace(/^\P{L}*\p{L}/u, x => x.toUpperCase());

// A well of items, each { label | icon, on, title, disabled: why, attrs }; kind: 'tint' puts the pick in the blue
// tint, dense is the 24 well. The item's label is a span trimmed to its capitals.
function uiWellItemHtml(o) {
  const label = o.label !== undefined || o.html !== undefined ? '<span>' + _uiWords(o) + '</span>' : '';
  return '<button type="button" class="ui-well-item' + (o.on ? ' on' : '') + (o.cls ? ' ' + o.cls : '') + '"' +
    _uiOffAttrs(o) + _uiAttrs(o.attrs) + '>' + _uiIconHtml(o.icon) + label + '</button>';
}
// A tool of a bar: a square round its icon. kind: 'labeled' with its word beside it, and its arrow when it has a list
// (`chevron`); 'chev' the arrow of a field.
function uiToolHtml(o) {
  const inner = o.kind === 'chev' ? uiIcon('chev', 12) : _uiIconHtml(o.icon) + (o.label === undefined ? '' : '<span>' + _uiEsc(o.label) + '</span>') + (o.chevron ? uiChevHtml() : '');
  return '<button type="button" class="' + ['ui-tool', o.kind, o.on ? 'on' : '', o.cls].filter(Boolean).join(' ') + '"' + _uiOffAttrs(o) + '>' + inner + '</button>';
}
// A bar along a window's edge: kind 'head' over what it is for, 'foot' under it, 'strip' a raised line of words. In order: a
// `tick` (uiTickHtml's option), a `count` ('' until there is one; `picked` while it counts what is ticked), `html` a screen's
// own controls, `end` words at its right edge.
function uiBarHtml(o) {
  const words = (k, x, kind) => (x === undefined ? '' : _uiPart(k, typeof x === 'object' ? x : { label: x, kind }, 'span'));
  return _uiPart('ui-bar', Object.assign({}, o, { html: (o.tick ? uiTickHtml(o.tick) : '') + words('cnt', o.count, o.picked && 'on') + (o.html || '') + words('end', o.end) }), 'div');
}
// The way to what is shown: each step a button (`press`: attributes) but the last, 'more' the folded middle.
function uiCrumbHtml(o) {
  return _uiPart('ui-crumb', { kind: o.kind, label: o.label, attrs: Object.assign(o.press ? { type: 'button' } : {}, { title: o.title === undefined ? o.label : o.title, 'data-no-i18n': true }, o.press) }, o.press ? 'button' : 'span');
}
const uiCrumbsInner = steps => steps.map(uiCrumbHtml).join(uiChevHtml({ side: true }));
const uiCrumbsHtml = (steps, o = {}) => _uiPart('ui-crumbs', Object.assign({}, o, { html: uiCrumbsInner(steps) }), 'div');
// A key to press: its word, or an icon.
const uiKeyHtml = o => _uiPart('ui-key', { html: o.icon ? uiIcon(o.icon, 12) : '<span>' + _uiEsc(o.label) + '</span>' }, 'kbd');
const uiKey = o => _uiNode(uiKeyHtml(o));
// A picture with buttons over it (`html`): the faint and the peek ones come up while the pointer is on it.
const uiPicHtml = o => _uiPart('ui-pic', o, 'div');
// A picture you pick. on: the pick, live: on the TV; `pic`: buttons stand over it. tag 'button' where it is one press.
function uiTileHtml(o) {
  const tag = o.tag || 'div';
  return _uiPart('ui-tile', Object.assign({}, o, { kind: [].concat(o.pic ? 'ui-pic' : [], o.on ? 'on' : [], o.live ? 'live' : []), attrs: tag === 'button' && { type: 'button' } }), tag);
}
// A row of a table: its cells (`html`). kind: 'head' the titles over them, 'sel' ticked, 'open' its page is shown beside.
// tag 'tr' in a <table>.
const uiTrowHtml = o => _uiPart('ui-trow', o, o.tag || 'div');
// A frame round the whole map while it shows something else than it is, its word at the top. kind 'glow': in --fp-c, no word.
const uiFrameHtml = o => _uiPart('ui-frame', Object.assign({}, o, { html: o.label === undefined ? '' : '<span>' + _uiEsc(o.label) + '</span>' }), 'div');
// What the whole of a place says: `html` its words and its button, centred. kind 'over': on the dark, over a picture; 'large':
// over the map while there is none.
const uiMessageHtml = o => _uiPart('ui-message', o, 'div');
// A link to another page, wherever its name stands: a note, a stat block, a spell's or an article's text. `tail`: its crystals, which it goes
// on into past a hairline; `whole`: the option of _uiPart for the two together.
function uiMentionHtml(o) {
  const link = _uiPart('ui-mention', o, 'span');
  return o.tail ? _uiPart('ui-counted', Object.assign({}, o.whole, { html: link + o.tail }), 'span') : link;
}
// A name lying on the map or a picture: the plate, its size by --plate-fs. `count` stands after it. Picked: .sel.
const uiPlateHtml = o => _uiPart('ui-plate', o.count === undefined ? o : Object.assign({}, o, { html: '<span class="nm">' + _uiEsc(o.label || '') + '</span><span class="mt">' + _uiEsc(o.count) + '</span>' }), o.tag || 'div');
// A map on the Campaign: a framed print of its picture (kind 'more': how many more there are), or from afar a diamond.
const uiPrintHtml = o => _uiPart('ui-print', o, 'div');
const uiPinHtml = (o = {}) => _uiPart('ui-pin', o, 'div');
// The whole of a map there, pressed and dragged: its print with its name on it; `far`: the diamond with the name beside. Between
// them stands the letter of the column that holds it (`col`), none while it is empty.
const uiMapCardHtml = o => _uiPart('ui-mapcard', { kind: o.far && 'far', cls: o.cls, html: (o.far ? uiPinHtml(o.pic) : uiPrintHtml(o.pic)) + '<i class="col" data-no-i18n>' + _uiEsc(o.col || '') + '</i>' + uiPlateHtml(o.name) }, 'div');
// A drag: what is carried wears uiGhost, the line says where it lands (`up`: between two that stand side by side), the zone that
// the files over it are taken here (kind 'large': over a whole window).
const uiGhost = el => { el.classList.add('ui-ghost'); return el; };
const uiInsertHtml = (o = {}) => _uiPart('ui-insert', { kind: o.up ? 'up' : '', cls: o.cls, attrs: { hidden: true } }, 'div');
// The box dragged over the ground: what it touches is picked.
const uiMarqueeHtml = o => _uiPart('ui-marquee', o, 'div');
const uiDropzoneHtml = o => _uiPart('ui-dropzone', o, 'div');
// A floating bar over the map. kind: 'over' on a shadow by the thing it is for, 'dense' round 24 controls. `html` its controls.
const uiToolsHtml = o => _uiPart('ui-tools', o, o.tag || 'div');
const uiWellItem = o => _uiNode(uiWellItemHtml(o));
const uiWellHtml = (items, o = {}) => _uiPart('ui-well', { kind: ['tint', 'dense'].filter(k => o[k]), cls: o.cls, attrs: o.attrs, html: items.map(uiWellItemHtml).join('') }, 'span');

// The arrow that says something opens. fold: a heading's or a line's own, turned while its rows are shut (aria-expanded on
// the row); side: it opens beside; title: a part of a button pressed apart from it, which opens its list (menu.js).
function uiChevHtml(o = {}) { return '<span class="ui-chev' + (o.fold ? ' fold' : '') + (o.side ? ' side' : '') + '"' + _uiAttrs({ title: o.title }) + '></span>'; }

// A list row: whichever of these it is given, in this order: a box to `tick`, the `fold` arrow (true: open; `foldEnd` puts
// it last), a `num` it goes by (`numCls`), an `icon` or a `pic` (its address), the name (`label`, or `nmHtml`; `nmEdit` a field in its place), the `status`
// word beside it, the `meta` (`metaErr`: what went wrong), a second line `sub`, `end` a screen's own controls, `act` what
// Enter does while the keys are on it. A tree row takes `tog`, the key its arrow folds, '' for the empty place of one.
// `lines` puts the name's own line over `sub`. tag: 'div' or 'button'; `html` is a screen's own markup in place of all.
// Variants: edge, head, plate, flush, tree, found (a search's result), two, still, none, err, warn, ink, sec; states: on, sel, play.
const _UI_ROW_KINDS = ['edge', 'head', 'plate', 'flush', 'tree', 'found', 'two', 'still', 'none', 'err', 'warn', 'ink', 'sec', 'on', 'sel', 'play'];
function _uiRowInner(o) {
  const name = o.nmEdit || '<span' + _uiAttrs({ class: 'nm' + (o.nmCls ? ' ' + o.nmCls : ''), title: o.nmTitle, 'data-no-i18n': !!o.noI18n }) + '>' + (o.nmHtml !== undefined ? o.nmHtml : _uiEsc(o.label || '')) + '</span>';
  const fold = o.fold === undefined ? '' : uiChevHtml({ fold: true }), status = o.status ? uiStatusHtml(o.status) : '';
  const meta = o.meta === undefined ? '' : '<span class="mt' + (o.metaErr ? ' err' : '') + (o.metaCls ? ' ' + o.metaCls : '') + '">' + _uiEsc(o.meta) + '</span>';
  return (o.tick ? uiTickHtml(o.tick) : '') + (o.foldEnd ? '' : fold) +
    (o.tog === undefined ? '' : '<span class="tw"' + _uiAttrs({ 'data-tog': o.tog || null }) + '>' + (o.tog ? uiChevHtml({ fold: true }) : '') + '</span>') +
    (o.num === undefined ? '' : '<span class="num' + (o.numCls ? ' ' + o.numCls : '') + '">' + _uiEsc(o.num) + '</span>') +
    (o.pic !== undefined ? '<span class="pic"' + _uiAttrs({ style: o.pic && '--pic:url("' + o.pic + '")' }) + '></span>' : '') +
    (o.icon ? '<span class="ic' + (o.icCls ? ' ' + o.icCls : '') + '">' + _uiIconHtml(o.icon) + '</span>' : '') +
    (o.lines ? '<span class="ln"><span class="l1">' + name + status + meta + '</span>' + (o.sub ? '<span class="sub">' + o.sub + '</span>' : '') + '</span>' : name + status + meta) +
    (o.end || '') + (o.act ? '<span class="act">' + _uiEsc(o.act) + '</span>' : '') + (o.foldEnd ? fold : '');
}
function uiRowHtml(o) {
  const tag = o.tag || 'div';
  const inner = o.html !== undefined ? o.html : _uiRowInner(o), open = o.fold !== undefined ? o.fold : o.tog ? !!o.open : undefined;
  const attrs = Object.assign({ type: tag === 'button' && 'button', 'aria-expanded': open === undefined ? null : String(open) }, o.attrs);
  return _uiPart('ui-row', { kind: _UI_ROW_KINDS.filter(k => o[k]), cls: o.cls, attrs, html: inner }, tag);
}
const uiRow = o => _uiNode(uiRowHtml(o), o.onClick);

// A thing: a pill with its words, an icon before them; kind: 'warn' | 'lift' | 'mute' | 'text' | 'dmg' | 'recharge' |
// 'add'. `inner` is a screen's own markup in place of the words; tag: 'button' for one that is pressed.
function uiThingHtml(o) {
  const words = o.inner !== undefined ? o.inner : o.label !== undefined || o.html !== undefined ? '<span>' + _uiWords(o) + '</span>' : '';
  const tag = o.tag || 'span', attrs = Object.assign({ type: tag === 'button' && 'button', title: o.title || null }, o.attrs);
  return _uiPart('ui-thing', { kind: [o.kind, ...['clip', 'peek'].filter(k => o[k])].filter(Boolean), cls: o.cls, attrs, html: _uiIconHtml(o.icon) + words }, tag);
}

// Several things joined as one pill (an attack): each a uiThingHtml option or its markup. wrap lets it break across
// rows (uiPillFit, pillFit.js, draws the outline), fb is the dashed one of a name the table cannot read.
const uiPillHtml = (things, o = {}) => _uiPart('ui-pill', { kind: ['wrap', 'fb'].filter(k => o[k]), cls: o.cls, attrs: { title: o.title || null },
  html: things.filter(Boolean).map(x => typeof x === 'string' ? x : uiThingHtml(x)).join('') }, 'span');

// Pills side by side, wrapping onto rows. `frame`: one thing made of several (a Multiattack): `n` how many times, `swap` (markup)
// what they can be traded for.
function uiPillsHtml(html, o = {}) {
  const say = (tag, x) => (x ? '<' + tag + '>' + x + '</' + tag + '>' : '');
  return _uiPart('ui-pills', Object.assign({}, o, { kind: o.frame ? 'frame' : '', html: say('b', o.n && _uiEsc(o.n) + '×') + html + say('small', o.swap) }), 'span');
}

// A window footer: the secondary buttons, then the one main one (primary, or solid red) last, wherever it was given.
// buttons: uiButton options; cls adds the footer's variant (dialog) and hooks.
const _uiMain = b => b.kind === 'primary' || (b.kind === 'danger' && b.solid);
function _uiFootOrder(buttons) {
  const main = buttons.filter(_uiMain);
  if (main.length > 1) throw new Error('uiFoot: one main button only');
  return buttons.filter(b => !_uiMain(b)).concat(main);
}
const uiFootHtml = (buttons, o = {}) => _uiPart('ui-wfoot', { cls: o.cls, html: _uiFootOrder(buttons).map(uiButtonHtml).join('') }, 'div');
function uiFoot(buttons, o) {
  const foot = _uiNode(uiFootHtml(buttons, o));
  _uiFootOrder(buttons).forEach((b, i) => { if (b.onClick) foot.children[i].addEventListener('click', b.onClick); });
  return foot;
}

// ─── Words and windows ────────────────────────────────────────────────────────
// A part with one class of its own: `kind` is its variant, `html` a screen's own markup in place of the `label`.
function _uiPart(name, o, tag) {
  return '<' + tag + _uiAttrs(Object.assign({ class: [name].concat(o.kind || [], o.cls || []).join(' '), id: o.id }, o.attrs)) + '>' +
    (o.html !== undefined ? o.html : o.label === undefined ? '' : _uiEsc(o.label)) + '</' + tag + '>';
}
// A window's title (kind 'two': a question that runs onto more lines), a section's (kind 'row': among list rows), the dim
// words over a control, a sentence under or beside one (kind: 'read' for a message read in full, 'err', 'line' for one line
// among controls). tag: 'div', 'p'.
const uiTitleHtml = o => _uiPart('ui-wtitle', o, o.tag || 'span');
// `fold` (true: open) puts the arrow before it, `count` how many after it, `end` a screen's own control last.
const uiSectionHtml = o => _uiPart('ui-stitle', o.fold === undefined && o.count === undefined && !o.end ? o : Object.assign({}, o, {
  attrs: Object.assign(o.fold === undefined ? {} : { 'aria-expanded': String(o.fold) }, o.attrs),
  html: (o.fold === undefined ? '' : uiChevHtml({ fold: true })) + '<span>' + _uiWords(o) + '</span>' + (o.count === undefined ? '' : '<span class="mt">' + _uiEsc(o.count) + '</span>') + (o.end || '') }), o.tag || 'span');
// `value` is what the control under it holds now, at the line's end; `key` the names there of what each row under it shows.
const uiSubHtml = o => _uiPart('ui-sub', o.value === undefined && !o.key ? o : Object.assign({}, o, { html: _uiWords(o) + (o.key ? '<span class="key">' + o.key.map(k => '<span>' + _uiEsc(k) + '</span>').join('') + '</span>' : '<span class="mt">' + _uiEsc(o.value) + '</span>') }), o.tag || 'span');
// A sub-header (`label`, or uiSubHtml's option as `sub`) over the control or the rows it names (`html`).
const uiLabelledHtml = o => _uiPart('ui-labelled', { cls: o.cls, html: uiSubHtml(o.sub || { label: o.label }) + (o.html || '') }, 'div');
const uiLabelled = o => _uiNode(uiLabelledHtml(o));
const uiNoteHtml = o => _uiPart('ui-note', o, o.tag || 'span');
const uiTitle = o => _uiNode(uiTitleHtml(o));
const uiSection = o => _uiNode(uiSectionHtml(o));
const uiNote = o => _uiNode(uiNoteHtml(o));
// A dot and its word. kind: 'on' blue, 'live' green, 'over' on a picture's dark plate.
const uiStatusHtml = o => _uiPart('ui-status', o, 'span');
// Nothing here: a line of words (`label`, or `html`), over it a `title` and under it the button that adds one (`action`,
// uiButton's option).
function uiEmptyHtml(o) {
  const words = o.title === undefined ? undefined : '<b>' + _uiEsc(o.title) + '</b>' + (o.html || o.label ? uiNoteHtml(o.html === undefined ? { label: o.label } : { html: o.html }) : '') + (o.action ? uiButtonHtml(o.action) : '');
  return _uiPart('ui-empty', words === undefined ? o : Object.assign({}, o, { html: words }), 'div');
}
// The line between two groups; `v` stands upright in a row.
const uiSepHtml = (o = {}) => _uiPart('ui-sep', { kind: o.v ? 'v' : '', cls: o.cls }, 'div');
const uiEmpty = o => _uiNode(uiEmptyHtml(o));
// What every search shows when nothing passes it; `label` or `html` adds what to do then.
const uiNoMatchHtml = o => uiEmptyHtml(Object.assign({ title: _kt('Nothing matches') }, o));
// What a note says now, kept whatever kind it is.
function uiNoteSet(el, text, err) { el.textContent = text || ''; el.classList.toggle('err', !!err); }

// The level bars: sound is coming out (n of them).
const uiLevelHtml = (o = {}) => _uiPart('ui-level', { html: '<i></i>'.repeat(o.n || 3) }, 'span');

// ─── The dock ─────────────────────────────────────────────────────────────────
// A pane's section: its title (`title`), a button or a switch on the title's line (`end`), its blocks (`body`).
function uiHrowHtml(o) {
  return _uiPart('ui-hrow', Object.assign({}, o, { html: o.html !== undefined ? o.html : uiSectionHtml({ label: o.title }) + (o.end ? '<div>' + o.end + '</div>' : '') }), 'div');
}
function uiSecHtml(o) {
  return _uiPart('ui-sec', Object.assign({}, o, { html: o.html !== undefined ? o.html : uiHrowHtml({ title: o.title, end: o.end, cls: 'dk-sh' }) + (o.body || '') }), 'div');
}
// A button of the rail. A window's wears the dot (.win) while that is open; `two`: its label stands on two lines.
function uiRailHtml(o) {
  return '<button' + _uiAttrs({ type: 'button', class: ['ui-rail', 'rail-btn'].concat(o.cls || []).join(' '), id: o.id }) + _uiOffAttrs(o) + _uiAttrs(o.attrs) + '>' +
    '<span class="rail-ind">' + uiIcon(o.icon, 18) + '</span><span class="rail-lbl' + (o.two ? ' two' : '') + '">' + _uiEsc(o.label) + '</span></button>';
}
// The dock: `rail` its buttons, `pane` what stands beside them while it is open.
function uiDockHtml(o) {
  return _uiPart('ui-dock', Object.assign({}, o, { html: o.html !== undefined ? o.html : '<nav class="ui-dock-rail" data-nobar>' + (o.rail || '') + '</nav>' +
    (o.pane === undefined ? '' : '<div class="ui-dock-pane">' + o.pane + '</div>') }), 'div');
}
// A loaded thing: `row` is uiRow's option (its name, what it holds as `sub`, its trash), `acts` its actions under it. kind
// 'fold': a row that opens onto what it says, on one ground with it while it is open.
function uiCardHtml(o) {
  return _uiPart('ui-card', Object.assign({}, o, { html: o.html !== undefined ? o.html : uiRowHtml(Object.assign({ plate: true, lines: true }, o.row)) +
    (o.acts ? '<div class="ui-split">' + o.acts.map(b => uiButtonHtml(Object.assign({ kind: 'tertiary', cls: 'on-field' }, b))).join('') + '</div>' : '') }), 'div');
}
// What sounds now: `play` its round button (markup), `now` its name, `state` a line under it, `vol` uiSliderHtml's option.
function uiPlayerHtml(o) {
  return _uiPart('ui-player', Object.assign({ kind: o.html !== undefined || o.now ? '' : 'rest' }, o, { html: o.html !== undefined ? o.html : '<div class="top">' + o.play + '<div class="say"><div class="now">' + _uiEsc(o.now || '') +
    '</div><div class="state">' + uiLevelHtml({ n: 4 }) + '<span>' + _uiEsc(o.state || '') + '</span></div></div></div><div class="vol">' + uiIcon('volume') + uiSliderHtml(o.vol) +
    '<span class="pct">' + o.vol.value + '%</span></div>' }), 'div');
}

// A window's header: the title (a word or uiTitleHtml's option), `end` a screen's own controls after it, close last
// (uiButton's `attrs` and `title`). kind: 'list' (a list's head beside a window's), 'dock'.
function uiHeadHtml(o) {
  const title = o.title === undefined ? '' : uiTitleHtml(typeof o.title === 'object' ? o.title : { label: o.title });
  return _uiPart('ui-whead', Object.assign({}, o, { html: o.html !== undefined ? o.html : title + (o.end || '') + (o.close ? uiButtonHtml(Object.assign({ kind: 'icon', icon: 'x', title: 'Close (Esc)' }, o.close)) : '') }), 'div');
}
// kind 'blocks': its blocks stand 16 apart.
const uiBodyHtml = o => _uiPart('ui-wbody', o, 'div');

// The handle that resizes what it stands on, by its side: the right one when none is named, 'left', 'bottom', 'corner', 'col'
// (a table's column) or 'split' (between two maps). A window's own three stand inside its frame ('in'). The drag is fwEdge
// (freeWindow.js).
const uiEdgeHtml = o => _uiPart('ui-edge', o, 'i');

// The list beside a page or a table: its `head` (uiHeadHtml's option), the search, the rows, and the edge that resizes it.
function uiSideHtml(o) {
  return _uiPart('ui-side', Object.assign({}, o, { html: o.html !== undefined ? o.html : (o.head ? uiHeadHtml(Object.assign({ kind: 'list' }, o.head)) : '') +
    (o.find ? '<div class="ui-side-find">' + o.find + '</div>' : '') + (o.rows || '') + uiEdgeHtml(o.edge) }), 'div');
}

// A whole window. kind: 'w-s' 360, 'w-m' 480, 'w-l' 720 over a veil (uiVeilOpen), 'free' over the map (FreeWindow). A screen
// gives a title, a body and buttons; `head` and `foot` take uiHeadHtml's and uiFootHtml's own options.
function uiWinHtml(o) {
  const head = o.head || (o.title === undefined ? null : { title: o.title, close: o.close });
  const body = o.body === undefined ? '' : typeof o.body === 'object' ? uiBodyHtml(o.body) : uiBodyHtml({ html: o.body });
  const inner = o.html !== undefined ? o.html : (head ? uiHeadHtml(head) : '') + body + (o.foot ? uiFootHtml(o.foot.buttons, o.foot) : '');
  return _uiPart('ui-win', Object.assign({}, o, { html: inner, attrs: Object.assign({ tabindex: '-1' }, o.attrs) }), 'div');
}
// A window over the veil that holds the app: `win` is uiWinHtml's option. uiVeilOpen shows it.
function uiOverHtml(o) {
  return _uiPart('ui-over', { id: o.id, cls: o.cls, attrs: { hidden: true }, html: '<div class="ui-veil"></div>' + (o.html !== undefined ? o.html : uiWinHtml(o.win)) }, 'div');
}

// A pop-out of buttons and fields: a title and close over its body, a note and an action under it. kind: 'wide' (320).
function uiPopHtml(o) {
  const inner = o.html !== undefined ? o.html : (o.title === undefined ? '' : uiHeadHtml({ title: o.title, close: o.close })) + (o.body || '') +
    (o.foot ? uiFootHtml(o.foot.buttons, o.foot) : '');
  return _uiPart('ui-pop', Object.assign({}, o, { html: inner, attrs: Object.assign({ hidden: true }, o.attrs) }), 'div');
}

// A toast: an icon, one line, an action and a close. A `title` makes it a callout, its text and action under the title; the
// side it stands on (uiToastSide) puts its arrow at what it points to, 'bare' has none. kind 'solo': words alone.
function uiToastHtml(o) {
  const act = o.action ? uiButtonHtml(Object.assign({ kind: 'accent' }, o.action)) : '';
  const inner = o.html !== undefined ? o.html : o.title !== undefined ? '<b>' + _uiEsc(o.title) + '</b><span>' + _uiEsc(o.label || '') + '</span>' + act
    : _uiIconHtml(o.icon && !o.icon.startsWith('<') ? uiIcon(o.icon, 16) : o.icon) + '<span class="m">' + _uiEsc(o.label || '') + '</span>' + act +
      (o.close ? uiButtonHtml(Object.assign({ kind: 'icon', icon: 'x', title: 'Dismiss' }, o.close)) : '');
  return _uiPart('ui-toast', Object.assign({}, o, { kind: [].concat(o.title !== undefined ? 'callout' : [], o.kind || []), html: inner }), 'div');
}
const UI_TOAST_SIDES = ['above', 'below', 'left', 'right'];
// `along`: how far the arrow stands along that side, in the toast's own px; its middle without one.
function uiToastSide(el, side, along) {
  el.classList.remove(...UI_TOAST_SIDES);
  el.classList.add(side);
  if (along === undefined) el.style.removeProperty('--a'); else el.style.setProperty('--a', along + 'px');
}
