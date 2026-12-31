'use strict';
// windows.js — what stands in a window over a veil: a list of keys, what the app is and whom it owes, a card that unfolds, text in points,
// a bar over a list, rows, a place for a file. Options every part shares are in parts.js; the windows themselves are surfaces.js.

// The app's mark: a crystal's faces, cut apart by lines, its peak lit. Its colours are windows.css's.
const _BRAND_WHOLE = 'M910.4 242Q945 262 945 302L945 722Q945 762 910.4 782L546.6 992Q512 1012 477.4 992L113.6 782Q79 762 79 722L79 302Q79 262 113.6 242L477.4 32Q512 12 546.6 32Z';
const _BRAND_FACES = ['M512 262L295.5 637L728.5 637Z', 'M512 262L512 12L79 262Z', 'M512 262L945 262L512 12Z', 'M512 262L79 262L295.5 637Z', 'M512 262L728.5 637L945 262Z', 'M295.5 637L79 262L79 762Z',
  'M295.5 637L79 762L512 1012Z', 'M295.5 637L512 1012L728.5 637Z', 'M728.5 637L512 1012L945 762Z', 'M728.5 637L945 762L945 262Z', 'M295.5 637L79 762L187.2 824.5Z', 'M728.5 637L836.8 824.5L945 762Z'];
const _BRAND_PEAK = ['M512 262L187.2 824.5L512 1012Z', 'M512 262L512 1012L836.8 824.5Z', 'M512 262L295.5 637L512 637Z'];
const _BRAND_ARM = 'M187.2 824.5L512 262L836.8 824.5';
const _BRAND_CUTS = 'M512 262L295.5 637M295.5 637L728.5 637M728.5 637L512 262M512 262L512 12M512 262L79 262M512 262L945 262M295.5 637L79 262M295.5 637L79 762M295.5 637L512 1012M728.5 637L945 262M728.5 637L945 762M728.5 637L512 1012' + _BRAND_ARM;
const _brandMask = (id, d) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect class="keep" width="1024" height="1024"/><path class="cut" d="${d}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/></mask>`;
const _brandFaces = (list, k) => list.map((d, i) => `<path class="${k}${i}" d="${d}"/>`).join('');

const _winSpan = (cls, x, o = {}) => _kn(`<span${_uiAttrs({ class: cls, ..._ka(o) })}>${_kh(x)}</span>`);
const _winIcon = i => (i instanceof _KitPart ? i.html : i);

Object.assign(kit, {
  // ── What holds them ──
  // One under another, 8 apart (`loose`: 12); `inline` side by side on one line; `headline`, its words at the left and what is counted at the right.
  stack: (x, o = {}) => _kbox('ui-stack' + (o.loose ? ' loose' : ''), x, _ka(o)),
  // Rows in one box, so what stands under a sub-header stands 6 under it once.
  stacked: x => _kbox('', x),
  inline: (x, o) => _winSpan('ui-inline', x, o),
  headline: (title, count) => _kbox('ui-headline', [title, count]),
  // A bar along a window's edge, `kind`: 'head' or 'foot'. A `tick` { name, act, on, title, disabled }, a `count` { name, say, picked }, controls, `end` { name, say } words at its right.
  bar: (o, x) => _kn(uiBarHtml({ kind: o.kind, id: o.name, tick: o.tick && { on: o.tick.on, title: o.tick.title, disabled: o.tick.disabled, attrs: _ka(o.tick) }, html: _kh(x), count: o.count && { id: o.count.name, kind: o.count.picked && 'on', label: o.count.say },
    end: o.end && { id: o.end.name, label: o.end.say, attrs: { 'data-no-i18n': true } } })),
  // Words with the keys they speak of before them.
  keyNote: (keys, say) => _kn(uiNoteHtml({ kind: 'line', html: keys.map(k => _kh(kit.keycap(k))).join('') + `<span>${_uiEsc(say)}</span>` })),

  // ── Rows ──
  // { num, icon, label, title, status { say, kind }, meta, metaErr, sub, tick { at, on, disabled }, end, act, at }; `kind`: any of uiRow's own variants, and 'sel' picked, 'hot' the keys are on it;
  // `button`: it is pressed whole.
  row: o => _kn(uiRowHtml({ ...Object.fromEntries([].concat(o.kind || []).map(k => [k, true])), cls: [].concat(o.kind || []).includes('hot') ? 'hot' : '', tag: o.button && 'button', lines: !!o.lines, num: o.num, icon: _winIcon(o.icon), pic: o.pic,
    nmHtml: _kh(o.label), noI18n: !!o.own, nmTitle: o.title, status: o.status && { kind: o.status.kind, label: o.status.say }, meta: o.meta, metaErr: o.metaErr, sub: _kh(o.sub) || undefined, act: o.enterSays,
    tick: o.tick && { on: o.tick.on, disabled: o.tick.disabled, attrs: { 'data-tick': o.tick.at } }, end: _kh(o.end), attrs: _ka(o, { 'data-no-i18n': false }) })),
  // The title of a kind among rows, `end` a control on its line.
  rowsTitle: (label, end, key) => _kn(uiSectionHtml({ tag: 'div', kind: 'row', label, end: _kh(end), attrs: { 'data-key': key } })),
  // The list of a search: rows a field walks, so a press on it leaves the caret there.
  picks: (x, o = {}) => _kbox('ui-picks', x, { ..._ka(o), 'data-keeps-focus': true }),
  // The file a window is about, with what can be done with it.
  fileRow: o => _kn(uiRowHtml({ still: true, ink: true, cls: 'of-file', html: '<span class="ic">' + uiIcon('file', 12) + '</span>' + uiNoteHtml({ kind: ['line'].concat(o.named ? 'read' : []), id: o.name, label: o.label, attrs: { 'data-no-i18n': true } }) + _kh(kit.press(o.press)) })),

  // ── Keys ──
  // Columns of groups [name, rows], a row [what it does, ...the keys to press].
  keyColumns: cols => _kbox('ui-keycols', cols.map(groups => _kbox('', groups.map(([label, rows]) => kit.labelled(label, _kbox('', rows.map(([say, ...keys]) =>
    _kn(uiRowHtml({ flush: true, still: true, two: true, cls: 'keyed', html: `<span class="tx t">${_uiEsc(say)}</span>` + (keys.length ? `<span class="k">${keys.map(k => _kh(kit.keycap(k))).join('')}</span>` : '') }))))))))),

  // ── What the app is ──
  brandMark: () => _kn('<svg class="ui-brand" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
    `<clipPath id="brand-whole"><path d="${_BRAND_WHOLE}"/></clipPath>` + _brandMask('brand-cuts', _BRAND_CUTS) + _brandMask('brand-arm', _BRAND_ARM) +
    `</defs><g transform="translate(512 512) scale(1.024) translate(-512 -512)"><path class="base" d="${_BRAND_WHOLE}"/><g clip-path="url(#brand-whole)">` +
    `<g mask="url(#brand-cuts)">${_brandFaces(_BRAND_FACES, 'f')}</g><g mask="url(#brand-arm)">${_brandFaces(_BRAND_PEAK, 'p')}</g></g></g></svg>`),
  // Whom the app owes and under what licence: { label, own, credit: words asked for word for word, licence }.
  credits: list => _kbox('ui-credits', list.map(c => _kn(uiRowHtml({ still: true, two: !!c.credit, html: `<span${_uiAttrs({ class: 'nm' + (c.credit ? ' over' : ''), 'data-no-i18n': !!c.own })}>` +
    (c.credit ? `<span>${_uiEsc(c.label)}</span>` + uiNoteHtml({ label: c.credit }) : _uiEsc(c.label)) + `</span><span class="mt" data-no-i18n>${_uiEsc(c.licence)}</span>` })))),

  // ── Read ──
  // A line that unfolds onto what it says (`x`, none: it stays a line): { num, label, status, meta, open, act, at }.
  foldCard: (o, x) => _kn(uiCardHtml({ kind: ['fold'].concat(o.open ? 'open' : []), attrs: { 'data-key': o.key }, html: uiRowHtml({ tag: 'button', still: !x, cls: x && o.open ? 'open' : '', num: o.num, numCls: 'strong', label: o.label, nmCls: 'n',
    fold: x ? !!o.open : undefined, foldEnd: true, status: o.status && { kind: o.status.kind, label: o.status.say }, meta: o.meta, attrs: x && _ka({ act: o.act, at: o.at }) }) + (x && o.open ? _kh(_kbox('ui-told', x)) : '') })),
  // Text in blocks, each { head }, { say } or { points: [words] }.
  prose(blocks) {
    const one = b => (b.points ? _kn(`<ul>${b.points.map(p => `<li>${_uiEsc(p)}</li>`).join('')}</ul>`) : b.head ? _kn(uiSectionHtml({ tag: 'div', label: b.head })) : _kn(uiNoteHtml({ tag: 'div', kind: 'read', label: b.say })));
    return blocks.length === 1 ? one(blocks[0]) : _kbox('', blocks.map(one));
  },

  // ── A file asked for ──
  // A place a file is dropped on, a press beside the words for it.
  dropPlace: (say, press) => _kn(uiDropzoneHtml({ kind: 'still', html: uiNoteHtml({ label: say }) + _kh(kit.press(press)) })),
  // Plain words that run on; `does` as a field's.
  longText: o => _kn(uiTextHtml({ tag: 'textarea', ph: o.ph, attrs: _kitTypes(o) })),
  // Work that has no end known yet: turning, or at rest (`idle`) while it waits its turn.
  spinner: (o = {}) => _winSpan('ui-spin' + (o.idle ? ' idle' : ''), '', o),
});
