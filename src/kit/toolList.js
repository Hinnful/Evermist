'use strict';
// toolList.js — a tool that stands for several: it wears the one last picked, and the arrow inside it opens the list of them, which
// stands clear of the whole bar the tool is on. A press on the arrow of the open list shuts it, and a right click on the tool opens it (menu.js).

// `box`: what the list lines up with, `chev`: the arrow. rows: { id, label (in the DM's language already), key, icon: a name, or markup of
// the library's own, off: why it cannot be picked }; `picked` is an id, pick(id) hears one. The gap is from the bar the arrow sits on:
// from the arrow itself the list stood 2 px off it.
function uiToolList(box, chev, rows, picked, pick) {
  const frame = box.closest('.ui-tools') || box;
  const menu = uiMenuOpen(() => {
    const r = box.getBoundingClientRect(), f = frame.getBoundingClientRect();
    return { left: r.left - 6, top: f.top, right: r.right, bottom: f.bottom };
  }, rows.map(r => ({ id: r.id, label: r.label, raw: true, key: r.key, on: r.id === picked,
    icon: r.icon ? '<span class="ui-ic">' + _kitPic(r.icon, 18) + '</span>' : '', run: () => pick(r.id) })), { owner: () => chev, side: 'above', gap: 10 });
  if (menu) for (const r of rows) if (r.off) uiDisable(menu.el.querySelector('[data-id="' + r.id + '"]'), r.off);
}

// A picture by its icon's name, a part, or markup of the library's own; and the arrow of a list { act, name, title }.
const _kitPic = (x, size) => (x instanceof _KitPart ? x.html : x[0] === '<' ? x : uiIcon(x, size));
const _kitChev = o => `<span${_uiAttrs({ class: 'ui-chev tb-chev', id: o.name, title: o.title, 'data-act': o.act })}></span>`;

Object.assign(kit, {
  // o: { name, icon, label, title, on, act: its press, does, list: its arrow's, listTitle }. A tool with one thing to be has no arrow.
  listTool: o => _kn(`<div class="tb-shape-wrap"><button${_uiAttrs({ type: 'button', class: 'ui-tool labeled tb-labeled' + (o.on ? ' on' : ''), title: o.title, ..._ka(o) })}>`
    + `<span class="ui-ic tb-shape-glyph">${_kitPic(o.icon, 18)}</span><span class="tb-shape-label">${_uiEsc(o.label)}</span>${o.list ? _kitChev({ act: o.list, title: o.listTitle }) : ''}</button></div>`),
  // `box`: a name on the page, `from`: the arrow's, or its sealed place (an act's `how.from`).
  toolList: (box, from, rows, picked, pick) => uiToolList(_kitEl(box), _kitEl(from), rows, picked, pick),
});
