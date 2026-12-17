'use strict';
// components.js — the builders of the atoms with inner structure, drawn by src/css/components.css. A screen that
// builds DOM makes its buttons here; index.html writes the same classes by hand. Loaded right after icons.js.

const _UI_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const _uiEsc = s => String(s).replace(/[&<>"']/g, c => _UI_ESC[c]);

// A label is there when one is given, '' included: a screen may fill it later.
const _uiHasLabel = o => o.label !== undefined || o.html !== undefined;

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

// The inside: an icon (a name from icons.js, or markup), the label in a span trimmed to its capitals, a chevron.
function _uiButtonInner(o) {
  const icon = !o.icon ? '' : o.icon.startsWith('<') ? o.icon : uiIcon(o.icon);
  const words = o.html !== undefined ? o.html : o.label !== undefined ? _uiEsc(o.label) : '';
  const label = _uiHasLabel(o) ? '<span' + (o.noI18n ? ' data-no-i18n' : '') + '>' + words + '</span>' : '';
  return icon + label + (o.chevron ? '<span class="ui-chev"></span>' : '');
}

// As markup, for a screen that writes its DOM as a string. attrs: { 'data-a': 'edit', disabled: true, … }.
function uiButtonHtml(o) {
  let a = ' type="button" class="' + uiButtonClass(o) + '"';
  if (o.title) a += ' title="' + _uiEsc(o.title) + '"';
  for (const [k, v] of Object.entries(o.attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    a += ' ' + k + (v === true ? '' : '="' + _uiEsc(v) + '"');
  }
  return '<button' + a + '>' + _uiButtonInner(o) + '</button>';
}

// As an element, for a screen that builds nodes; onClick is wired when given.
function uiButton(o) {
  const t = document.createElement('template');
  t.innerHTML = uiButtonHtml(o);
  const b = t.content.firstChild;
  if (o.onClick) b.addEventListener('click', o.onClick);
  return b;
}

// Attributes as markup: { 'data-a': 'edit', disabled: true, … }; false, null and undefined are left out.
const _uiAttrs = attrs => Object.entries(attrs || {}).map(([k, v]) =>
  (v === false || v === null || v === undefined) ? '' : ' ' + k + (v === true ? '' : '="' + _uiEsc(v) + '"')).join('');
const _uiIconHtml = icon => !icon ? '' : icon.startsWith('<') ? icon : uiIcon(icon);
const _uiWords = o => o.html !== undefined ? o.html : _uiEsc(o.label);

// A menu row: a check column, an icon, the name, the key or count on the right; `hint` is a second line under the
// name, saying why a greyed row is greyed. kind: 'danger'. The check shows on `on`; a menu with no ticked row hides
// the column (components.css).
function uiMenuRowClass(o) {
  const c = ['ui-menu-row'];
  if (o.kind) c.push(o.kind);
  if (o.on) c.push('on');
  if (o.hint) c.push('two');
  if (o.cls) c.push(o.cls);
  return c.join(' ');
}
function uiMenuRowHtml(o) {
  const key = o.keyHtml !== undefined ? o.keyHtml : o.key ? _uiEsc(o.key) : '';
  const inner = o.hint
    ? _uiWords(o) + '<small>' + _uiEsc(o.hint) + '</small>'
    : '<span class="ui-mk">' + uiIcon('check', 12, 2) + '</span>' + _uiIconHtml(o.icon) +
      '<span class="nm"' + (o.noI18n ? ' data-no-i18n' : '') + '>' + _uiWords(o) + '</span>' + (key ? '<span class="ky">' + key + '</span>' : '');
  return '<button type="button" class="' + uiMenuRowClass(o) + '"' + (o.disabled ? ' disabled' : '') + _uiAttrs(o.attrs) + '>' + inner + '</button>';
}
function uiMenuRow(o) {
  const t = document.createElement('template');
  t.innerHTML = uiMenuRowHtml(o);
  const b = t.content.firstChild;
  if (o.onClick) b.addEventListener('click', o.onClick);
  return b;
}

// A well of items, each { label | icon, on, title, attrs }; kind: 'tint' puts the pick in the blue tint, dense is
// the 24 well. The item's label is a span trimmed to its capitals.
function uiWellItemHtml(o) {
  const label = o.label !== undefined || o.html !== undefined ? '<span>' + _uiWords(o) + '</span>' : '';
  return '<button type="button" class="ui-well-item' + (o.on ? ' on' : '') + (o.cls ? ' ' + o.cls : '') + '"' +
    (o.title ? ' title="' + _uiEsc(o.title) + '"' : '') + _uiAttrs(o.attrs) + '>' + _uiIconHtml(o.icon) + label + '</button>';
}
function uiWellItem(o) {
  const t = document.createElement('template');
  t.innerHTML = uiWellItemHtml(o);
  return t.content.firstChild;
}
function uiWellHtml(items, o = {}) {
  const c = ['ui-well'];
  for (const k of ['tint', 'dense']) if (o[k]) c.push(k);
  if (o.cls) c.push(o.cls);
  return '<span class="' + c.join(' ') + '"' + _uiAttrs(o.attrs) + '>' + items.map(uiWellItemHtml).join('') + '</span>';
}

// A list row: an icon, the name, the meta on the right, or a screen's own parts as `html`. tag: 'div' or 'button'.
// Variants: edge, head, plate, flush, tree, two, still, none, err; states: on, sel, play.
function uiRowClass(o) {
  const c = ['ui-row'];
  for (const k of ['edge', 'head', 'plate', 'flush', 'tree', 'two', 'still', 'none', 'err', 'on', 'sel', 'play']) if (o[k]) c.push(k);
  if (o.cls) c.push(o.cls);
  return c.join(' ');
}
function uiRowHtml(o) {
  const tag = o.tag || 'div';
  const inner = o.html !== undefined ? o.html : (o.icon ? '<span class="ic">' + _uiIconHtml(o.icon) + '</span>' : '') +
    '<span class="nm"' + (o.noI18n ? ' data-no-i18n' : '') + '>' + _uiEsc(o.label || '') + '</span>' +
    (o.meta !== undefined ? '<span class="mt">' + _uiEsc(o.meta) + '</span>' : '');
  return '<' + tag + (tag === 'button' ? ' type="button"' : '') + ' class="' + uiRowClass(o) + '"' + _uiAttrs(o.attrs) + '>' + inner + '</' + tag + '>';
}
function uiRow(o) {
  const t = document.createElement('template');
  t.innerHTML = uiRowHtml(o);
  const r = t.content.firstChild;
  if (o.onClick) r.addEventListener('click', o.onClick);
  return r;
}

// A thing: a pill with its words, an icon before them; kind: 'warn' | 'lift' | 'mute' | 'text' | 'add'.
function uiThingHtml(o) {
  const c = ['ui-thing'];
  if (o.kind) c.push(o.kind);
  for (const k of ['done', 'clip']) if (o[k]) c.push(k);
  if (o.cls) c.push(o.cls);
  const words = o.label !== undefined || o.html !== undefined ? '<span>' + _uiWords(o) + '</span>' : '';
  return '<span class="' + c.join(' ') + '"' + (o.title ? ' title="' + _uiEsc(o.title) + '"' : '') + _uiAttrs(o.attrs) + '>' +
    _uiIconHtml(o.icon) + words + '</span>';
}

// A wrapped pill's outline, from its segments' boxes in DOM order ({ top, right }, CSS px from the pill's corner):
// null on one line; else per segment the corners that round ('tl', 'tr', 'br', 'bl') and the px its width grows by.
// A row's end rounds on top past the row above (or first), below past the row under (or last); two rows whose ends
// stand closer than the radius end flush, the shorter one's last segment grown.
const UI_PILL_R = 10;
function uiPillOutline(segs) {
  const rows = [];
  segs.forEach((s, i) => {
    let row = rows.find(r => Math.abs(r.top - s.top) < 1);
    if (!row) rows.push(row = { top: s.top, ks: [] });
    row.ks.push(i);
  });
  if (rows.length < 2) return null;
  const out = segs.map(() => ({ corners: [], grow: 0 }));
  const end = r => r.ks[r.ks.length - 1], right = rows.map(r => segs[end(r)].right);
  for (let moved = true; moved;) {
    moved = false;
    for (let i = 0; i + 1 < rows.length; i++) {
      const d = right[i] - right[i + 1], j = d > 0 ? i + 1 : i;
      if (Math.abs(d) <= 0.01 || Math.abs(d) >= UI_PILL_R) continue;
      out[end(rows[j])].grow += Math.abs(d);
      right[j] += Math.abs(d);
      moved = true;
    }
  }
  const last = rows.length - 1;
  rows.forEach((r, i) => {
    if (i === 0) out[r.ks[0]].corners.push('tl');
    if (i === last) out[r.ks[0]].corners.push('bl');
    if (i === 0 || right[i] > right[i - 1] + 0.5) out[end(r)].corners.push('tr');
    if (i === last || right[i] > right[i + 1] + 0.5) out[end(r)].corners.push('br');
  });
  return out;
}

// Every .ui-pill.wrap under `root` measured and given its outline; run after a render and on a resize. All pills are
// cleared before any is read, and all read before any is written, so the pass lays out once.
function uiPillFit(root) {
  const pills = [...root.querySelectorAll('.ui-pill.wrap')], kids = p => [...p.children];
  for (const p of pills) {
    p.classList.remove('rows');
    for (const k of kids(p)) { k.classList.remove('c-tl', 'c-tr', 'c-br', 'c-bl'); k.style.removeProperty('min-width'); }
  }
  const plans = pills.map(p => {
    const box = p.getBoundingClientRect(), z = p.offsetWidth ? box.width / p.offsetWidth : 1;
    const segs = kids(p).map(k => { const r = k.getBoundingClientRect(); return { top: (r.top - box.top) / z, right: (r.right - box.left) / z, w: r.width / z }; });
    return { p, segs, plan: uiPillOutline(segs) };
  });
  for (const { p, segs, plan } of plans) {
    if (!plan) continue;
    p.classList.add('rows');
    kids(p).forEach((k, i) => {
      k.classList.add(...plan[i].corners.map(c => 'c-' + c));
      if (plan[i].grow) k.style.minWidth = (segs[i].w + plan[i].grow) + 'px';
    });
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { uiButtonClass, uiButtonHtml, uiMenuRowClass, uiWellHtml, uiRowClass, uiRowHtml, uiThingHtml, uiPillOutline };
