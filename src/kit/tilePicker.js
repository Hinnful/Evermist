'use strict';
// tilePicker.js — a picker of many small things: a field that finds one, tabs, and the open tab's things in columns, each with its picture
// in a colour of its own. It keeps one size on every tab, the widest and the tallest, so switching tabs moves nothing.

Object.assign(kit, {
  // o: { names: { find, tabs, grid }, find: the field's hint, tabs(): [{ value, label }], cells(tab, query), pick(id) }.
  // A cell: { row, col, id, label, also, icon, tone, on, off: why it cannot be picked now, soon: it is not there yet }, a tab's name over
  // its finds { row, head }, or an empty row { row, gap: true }. Its words come in the DM's language.
  // Answers { open(from, over, tab), shut(), isOpen(from) }: `from` the field it opens from, `over` what it stands above, both names;
  // opened from the same field again it shuts.
  tilePicker(name, o) {
    let el = null, from = null, tab = '', query = '';
    const draw = () => {
      const cells = o.cells(tab, query.trim());
      _kitDraw(el, [
        kit.type({ name: o.names.find, value: query, ph: o.find, does: { type: 'type' }, attrs: { 'data-mount': 'find' } }),
        _kbox('tile-tabs', kit.well({ name: o.names.tabs, snug: true, value: query.trim() ? null : tab, items: o.tabs(), act: 'tab' })),
        _kbox('tile-grid', cells.length ? cells.map(_tileCell) : kit.empty({ none: true }), { id: o.names.grid }),
      ]);
    };
    const show = (t, q) => { tab = t; query = q; draw(); };
    const acts = {
      type: (at, { value }) => show(tab, value),
      tab: at => { show(at, ''); kit.keysTo(o.names.find); },
      pick: at => { o.pick(at); shut(); },
    };
    const shut = () => { if (el) uiSurfaceClose(el); };
    const isOpen = by => !!el && motionOpen(el) && (by === undefined || by === from);
    const fit = first => {
      el.style.width = el.style.height = '';
      let w = 0, h = 0;
      for (const { value } of o.tabs()) { show(value, ''); w = Math.max(w, el.offsetWidth); h = Math.max(h, el.offsetHeight); }
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      show(first, '');
    };
    return Object.freeze({
      isOpen, shut,
      open(by, over, first) {
        if (isOpen(by)) { shut(); return; }
        shut();
        if (!el) { el = _kitHost(uiMenuHtml({ kind: 'tint', id: name, cls: 'ui-menu-pop tile-picker' })); _kitScreen(el, { acts }); }
        motionSettle(el);
        el.hidden = false;
        from = by;
        fit(first);
        // Above what it is for, under it when there is no room, kept off the open pane and clear of the bars at the window's foot.
        placeSurface(el, _kitEl(over), { side: 'above', gap: 10 * (el.currentCSSZoom || 1), view: () => ({ left: 0, top: 0, right: innerWidth - dockMapInset(), bottom: placeFloor() }) });
        uiSurfaceOpen(el, { owner: () => _kitEl(from), onClose: () => motionHide(el, 'menu', { done: () => { el.hidden = true; } }) });
        motionShow(el, 'menu', { from: _kitEl(from) });
        kit.keysTo(o.names.find);
      },
    });
  },
});

function _tileCell(c) {
  const spot = `grid-row:${c.row}` + (c.col ? `;grid-column:${c.col}` : '');
  if (c.gap) return _kn(`<div class="tile-gap" style="${spot}"></div>`);
  if (c.head) return _kn(uiSectionHtml({ tag: 'div', kind: 'row', cls: 'tile-head', label: c.head, attrs: { style: spot } }));
  const why = c.off ? { 'aria-disabled': 'true' } : {};
  return _kn(uiMenuRowHtml({ kind: 'hue', cls: 'tile' + (c.soon ? ' off' : ''), label: c.label, noI18n: true, also: c.also, on: c.on, icon: `<span class="ui-ic" style="--c:${c.tone}">${_kitPic(c.icon, 16)}</span>`,
    attrs: { ..._ka({ act: c.soon ? undefined : 'pick', at: c.id }), ...why, title: c.soon || c.off ? _kt(c.soon || c.off) : null, style: spot } }));
}
