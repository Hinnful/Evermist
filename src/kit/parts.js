'use strict';
// parts.js — the kit's parts any screen is put together from: what is pressed, picked, typed into, read down, and what holds it. Each
// takes words, facts and acts and answers a sealed part. Shared by every one: `name` the thing's own on the page (kit.set), `act`,
// `does`, `at` what it tells the screen (view.js), `shown: false` keeps it out of sight, `own` its words are the DM's and never
// translated, `disabled` the why.

const _ka = (o, more) => Object.assign({ id: o.name, hidden: o.shown === false, 'data-key': o.key, 'data-no-i18n': !!o.own }, _kitDoes(o), more);
// A builder's option: what the screen may say, and nothing of a look.
// `danger`: it takes away, whatever its kind.
const _KIT_SAID = ['kind', 'icon', 'title', 'disabled', 'on', 'dense', 'layer', 'large', 'solid', 'over', 'chevron', 'num', 'meta', 'metaErr', 'fold', 'foldEnd', 'status', 'lines', 'tag'];
const _ko = o => {
  const out = {};
  for (const k of _KIT_SAID) if (o[k] !== undefined) out[k] = o[k];
  if (o.icon instanceof _KitPart) out.icon = o.icon.html;
  if (o.danger) out.cls = 'danger';
  if (o.label !== undefined) out.html = _kh(o.label);
  return out;
};
const _kbox = (cls, x, attrs) => _kn(`<div${_uiAttrs({ class: cls, ...attrs })}>${_kh(x)}</div>`);

Object.assign(kit, {
  // ── Words ──
  // Things side by side with nothing between them; words of a thing's own colour or size are parts of kit.js.
  title: (x, o = {}) => _kn(uiTitleHtml({ kind: o.two && 'two', id: o.name, attrs: _ka(o), html: _kh(x) })),
  note: (x, o = {}) => _kn(uiNoteHtml({ kind: o.kind, tag: o.tag, id: o.name, attrs: _ka(o), html: _kh(x) })),
  empty: o => _kn(o.none ? uiNoMatchHtml({ label: o.say, id: o.name, attrs: _ka(o) }) : uiEmptyHtml({ kind: o.kind, title: o.title, id: o.name, attrs: _ka(o), html: o.say === undefined ? undefined : _kh(o.say),
    action: o.press ? { ..._ko(o.press), attrs: _ka(o.press) } : o.add && { icon: o.add.icon || 'plus', label: o.add.label, attrs: _ka(o.add) } })),
  status: (x, o = {}) => _kn(uiStatusHtml({ kind: o.kind, id: o.name, attrs: _ka(o), html: _kh(x) })),
  keycap: x => _kn(uiKeyHtml(typeof x === 'string' ? { label: x } : x)),
  icon: (name, size) => _kn(_kitPic(name, size)),
  weather: id => _kn('<span class="ui-ic">' + uiWeatherIcon(id) + '</span>'),
  // A line as it will be drawn: its `pattern` (solid, dashed, dotted), or its `weight` (1, 2, 4).
  lineSample: o => _kn(o.weight ? `<svg class="cp-sample" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="${{ 1: 1, 2: 2.6, 4: 4.6 }[o.weight]}"><line x1="3" y1="7" x2="11" y2="7"/></svg>`
    : `<svg class="cp-sample" width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" stroke-linecap="round" ${{ solid: 'stroke-width="1.4"', dashed: 'stroke-width="1.4" stroke-dasharray="4 3"', dotted: 'stroke-width="2" stroke-dasharray="0.01 3.2"' }[o.pattern]}><line x1="2" y1="7" x2="18" y2="7"/></svg>`),
  // Words with a name of their own, so they are set alone (kit.set's `words`).
  words: (x, o = {}) => _kn(`<span${_uiAttrs(_ka(o))}>${_kh(x)}</span>`),
  sep: o => _kn(uiSepHtml(o)),

  // ── Pressed ──
  // `held`: true or false for one that stays pressed.
  press: o => _kn(uiButtonHtml({ ..._ko(o), noI18n: !!o.own, attrs: _ka(o, { 'data-no-i18n': false, 'aria-pressed': o.held === undefined ? null : String(o.held) }) })),
  tool: o => _kn(uiToolHtml({ ..._ko(o), html: undefined, label: o.label, cls: o.kind === 'labeled' ? 'tb-labeled' : '' }).replace('<button', () => '<button' + _uiAttrs(_ka(o)))),
  // One of several, all in sight: items { value, icon, label, title, own, tone, cloud: what a fog's cloud does, in the colour of it, side: 'enemy' or 'ally', in its colour }; `value` the one
  // picked, `act` told which. An item with a `list` { act, name, title } ends in the arrow that opens it. `snug`: as wide as what it holds.
  // `byWords`: each item as wide as its words ask; `need`: it waits for an answer.
  well: o => _kn(uiWellHtml(o.items.map(i => ({ ..._ko(i), ...(i.list && { icon: _kitPic(i.icon, 18) + _kitChev(i.list) }), on: i.on === undefined ? i.value === o.value : i.on, cls: i.tone ? 'own' : '', attrs: { 'data-dir': i.cloud, 'data-side': i.side, style: i.tone && '--c:' + i.tone, ..._ka({ act: o.act, does: o.does, at: i.value, ...i }) } })),
    { tint: o.tint, dense: o.dense, cls: [o.byWords ? 'by-words' : o.snug ? '' : o.words ? 'fill' : 'even', o.need && 'need'].filter(Boolean).join(' '), attrs: _ka({ name: o.name, shown: o.shown, own: o.own }, { title: o.title }) })),
  swatches: o => _kn(`<div${_uiAttrs({ class: 'ui-swatches', id: o.name })}>${o.colours.map(([c, title]) => uiSwatchHtml({ c, title, on: c === o.value, attrs: _ka({ act: o.act, at: c }) })).join('')
    }${o.any ? uiSwatchHtml({ any: true, title: o.any.title, on: !o.colours.some(([c]) => c === o.value), attrs: _ka(o.any) }) : ''}</div>`),
// value '#rrggbb', alpha 0 to 100. `does`: { type: each colour as it goes, save: each opacity }.
  picker: o => _kn(uiPickerHtml({ id: o.name, label: o.label, hue: { title: o.hue }, alpha: { value: o.alpha, title: o.alphaTitle }, code: {}, num: {} })
    .replace('<div class="ui-picker"', () => '<div class="ui-picker"' + _uiAttrs({ 'data-mount': 'picker', 'data-own': true, 'data-value': o.value + '|' + o.alpha, ..._kitDoes({ does: o.does }) }))),

  // ── Yes or no, between two ends ──
  switch: o => _kn(uiSwitchHtml({ on: o.on, label: o.label, title: o.title, disabled: o.disabled }).replace('<button', () => '<button' + _uiAttrs(_ka(o)))),
  switchRow: o => _kn(uiSwitchRowHtml({ on: o.on, label: o.label, title: o.title, disabled: o.disabled, attrs: _ka(o) })),
  switches: list => _kbox('dk-swlist', list),
  tick: o => _kn(uiTickHtml({ on: o.on, mark: o.mark, title: o.title, disabled: o.disabled, attrs: { 'data-tick': o.at, ..._ka(o) } })),
  slider: o => _kn(uiSliderHtml({ min: o.min, max: o.max, value: o.value, title: o.title, disabled: o.disabled }).replace('<input', () => '<input' + _uiAttrs(_ka({ name: o.name, does: { type: o.act }, at: o.at })))),
  progress: o => _kn(uiProgressHtml({ kind: o.kind, at: o.value, id: o.name })),

  // ── Typed ──
  // `act` hears { value } each time the field is left with another text; `does.type` each letter. number: { min, max }.
  // `end`: a part at the field's right, inside it.
  type: o => _kn(uiFieldHtml({ kind: o.kind, icon: o.icon, after: o.end && _kh(o.end), pre: o.pre, unit: o.unit, need: o.need, value: o.value, ph: o.ph, max: o.max, title: o.title, number: o.number, attrs: _kitTypes(o) })),
  search: o => _kn(uiSearchHtml({ kind: o.kind, value: o.value, ph: o.ph, title: o.title, attrs: { 'data-mount': 'find', ..._kitTypes({ ...o, does: { type: o.act, ...o.does }, act: undefined }) } })),
  // A number between two buttons, one step each; `about`: what the whole of it counts.
  stepper: o => _kbox('ui-stepper dk-stepper', _kn(uiButtonHtml({ kind: 'icon', dense: true, cls: 'on-field', icon: 'dash', title: o.less, attrs: _ka({ act: o.step, at: -1, name: o.names && o.names[0] }) })
    + `<span>${_uiInputHtml({ value: o.value, number: true, title: o.title, attrs: _kitTypes(o) })}<span class="ui-unit u">${_uiEsc(o.unit)}</span></span>`
    + uiButtonHtml({ kind: 'icon', dense: true, cls: 'on-field', icon: 'plus', title: o.more, attrs: _ka({ act: o.step, at: 1, name: o.names && o.names[1] }) })), { title: o.about }),
  // A value picked from a list that opens under it: `act` opens it.
  pick: o => _kn(`<span${_uiAttrs({ class: 'ui-field pick' + (o.wide ? ' wide' : ''), ..._ka(o, { 'data-no-i18n': false }) })}>${uiPickInner({ title: o.title, chevTitle: o.listTitle, html: (o.icon ? _kh(o.icon) : '') + `<span${_uiAttrs({ 'data-no-i18n': !!o.own })}>${_kh(o.value)}</span>` })}</span>`),
  // Files from the disk, asked for by `kit.askFiles(name)`: its act hears { value: [File] }.
  files: o => _kn(`<input type="file"${_uiAttrs({ accept: o.accept, multiple: !!o.many, ..._ka(o), hidden: true })}>`),

  // ── What holds them ──
// `asks`: what stands under it waits for an answer.
  labelled: (label, x, key, asks) => _kn(uiLabelledHtml({ cls: asks && 'ask', sub: { label, key }, html: _kh(x) })),
  // A block of a pane under its sub-header, `value` what it holds now.
  block: (label, x, o = {}) => _kbox('ui-labelled dk-blk', [_kn(`<span class="ui-sub dk-sub">${_kh(label)}${o.value === undefined ? '' : `<span class="mt" data-no-i18n${o.valueName ? ` id="${o.valueName}"` : ''}>${_kh(o.value)}</span>`}</span>`), x], _ka(o)),
  row2: x => _kbox('dk-cellrow', x),
  // A pane of the dock: its head, and its body, which scrolls.
  pane: (o, x) => _kn(uiHeadHtml({ kind: 'dock', cls: 'dk-head', html: uiTitleHtml({ html: _kh(o.title) }) + _kh(o.end && _kbox('cp-row', o.end)) }) + _kh(_kbox('dk-scroll', x, { 'data-nobar': true }))),
  // `fill`: it takes the room left in its window, `fixed`: its own height and no scroll, `cards`: a list of cards, close to the edges.
  body: (x, o = {}) => _kn(uiBodyHtml({ kind: ['blocks', 'fill', 'fixed', 'cards'].filter(k => o[k]), id: o.name, attrs: { 'data-no-i18n': !!o.own }, html: _kh(x) })),
  // A section of a pane: its title, what stands on its line, its blocks.
  part: (o, x) => _kn(uiSecHtml({ id: o.name, title: o.title, end: o.end && _kh(o.end), body: _kh(_kbox('dk-secbody', x, { id: o.bodyName })) })),
  // A loaded thing with what can be done with it: { icon, label, sub, act, title, remove: { act, title }, acts: [press options] }.
  loaded: o => _kbox('ui-card', _kn(uiRowHtml({ plate: true, lines: true, cls: 'dk-card-head', icon: uiIcon(o.icon, 12), nmHtml: _kh(o.label), noI18n: !!o.own, nmTitle: o.full, sub: _kh(o.sub) || undefined,
    end: o.remove && uiButtonHtml({ kind: 'icon', dense: true, cls: 'danger', icon: 'trash', title: o.remove.title, attrs: _ka(o.remove) }), attrs: _ka({ act: o.act, at: o.at, name: o.headName }, { role: 'button', tabindex: '0', title: o.title }) })
    + (o.acts ? `<div class="ui-split">${o.acts.map(a => uiButtonHtml({ ..._ko(a), kind: 'tertiary', cls: 'on-field', attrs: _ka(a) })).join('')}</div>` : '')), _ka({ name: o.name, shown: o.shown })),
});

// `still`: it is read, and takes no typing now.
const _kitTypes = o => _ka({ ...o, act: undefined, does: { ...o.does, save: o.act } }, { readonly: !!o.still, ...o.attrs });

// The system's own window for files, over a `kit.files` part.
kit.askFiles = name => { const el = _kitEl(name); if (el) { el.value = ''; el.click(); } };
// A file handed to the person, to be saved where their system saves what is downloaded. `type` is its kind, 'application/json'.
kit.giveFile = (name, text, type) => {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// A search keeps its words when it is left, and Enter alone does nothing in it.
_KIT_MOUNTS.find = el => { uiFieldWire(el, { enter() {} }); return {}; };
_KIT_MOUNTS.picker = (el, tell) => {
  const alpha = el.querySelector('.ui-slider.alpha > input'), num = el.querySelector('.ui-picker-num');
  let colour = '', at = 0;
  const p = uiPickerWire(el, { get: () => colour, set: v => { colour = v; tell('type', { value: v }); } });
  const opacity = v => { at = v; uiSliderSet(alpha, v); num.value = v; tell('save', { value: v }); };
  uiSliderWire(alpha, opacity);
  uiNumberWire(num, { min: 0, max: 100, get: () => at, set: opacity });
  return { set(v) {
    const [c, a] = v.split('|');
    if (c !== colour) { colour = c; p.refresh(); }
    if (+a !== at) { at = +a; uiSliderSet(alpha, at); if (document.activeElement !== num) num.value = at; }
  } };
};

// A number as typed: whole, held between min and max, or null where it is none.
kit.number = (text, { min, max }) => { const n = Math.round(parseFloat(String(text).replace(',', '.'))); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null; };
