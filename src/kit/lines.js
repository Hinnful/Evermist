'use strict';
// lines.js — the lines of a pane that stand for one thing each: a loaded file, a way into a pop-out, a service joined to the app, a thing
// kept for a while; and a whole place that takes files. Options every part shares are in parts.js.

// The marks of the services a line can stand for, each in its owner's colours (values.css).
const _KIT_MARKS = {
  drive: '<svg width="14" height="13" viewBox="0 0 87.3 78">' + [
    ['navy', 'm6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z'],
    ['green', 'm43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z'],
    ['red', 'm73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z'],
    ['moss', 'm43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z'],
    ['blue', 'm59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z'],
    ['amber', 'm73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z'],
  ].map(([c, d]) => `<path d="${d}" style="fill:var(--mark-drive-${c})"/>`).join('') + '</svg>',
  claude: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="2.6" stroke-linecap="round" style="stroke:var(--mark-claude)">'
    + '<path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.2 4.2M14.2 14.2l4.2 4.2M5.6 18.4l4.2-4.2M14.2 9.8l4.2-4.2"/></svg>',
};

Object.assign(kit, {
  // Controls sharing one line equally.
  beside: x => _kbox('dk-r', x),

  // A loaded file: pressed, `act` offers another in its place; `remove` { name, act, title } takes it away.
  fileLine: o => _kn(uiRowHtml({ plate: true, icon: uiIcon(o.icon, 12), label: o.label, noI18n: !!o.own, attrs: _ka(o, { role: 'button', tabindex: '0', title: o.title, 'data-no-i18n': false }),
    end: uiButtonHtml({ kind: 'icon', dense: true, cls: 'danger', icon: 'trash', title: o.remove.title, attrs: _ka(o.remove) }) })),

  // A line that opens a pop-out: its name, `value` what stands behind it now, an arrow to the side.
  wayLine: o => _kn(uiRowHtml({ tag: 'button', flush: true, label: o.label, attrs: _ka(o),
    end: `<span${_uiAttrs({ class: 'mt', id: o.valueName, 'data-no-i18n': true })}>${_kh(o.value)}</span>` + uiChevHtml({ side: true }) }).replace('<button', () => '<button' + _uiOffAttrs(o))),

  // A service joined to the app: its `mark`, its name, how it stands (`state` { name, say, live, title, more: { say, kind: 'warn' | 'err' } }), one button.
  serviceLine: o => _kn(uiRowHtml({ flush: true, still: true, lines: true, icon: _KIT_MARKS[o.mark], icCls: 'logo', label: o.label, noI18n: !!o.own, attrs: _ka({ name: o.name }),
    sub: uiStatusHtml({ kind: o.state.live && 'live', id: o.state.name, attrs: { title: o.state.title },
      html: _kh(o.state.say) + (o.state.more ? `, <span class="mt ${o.state.more.kind}">${_kh(o.state.more.say)}</span>` : '') }),
    end: _kh(kit.press(o.press)) })),

  // A thing kept for a while: its name over what is said of it (`sub`), and what can be done with it.
  keptLine: o => _kn(uiRowHtml({ two: true, still: true, lines: true, label: o.label, noI18n: !!o.own, sub: _kh(o.sub), end: _kh(kit.press({ layer: true, ...o.press })), attrs: { 'data-key': o.key } })),
  // The title of a kind among such lines, and the box of a list in a pop-out, which scrolls.
  kindTitle: (label, key) => _kn(uiSectionHtml({ tag: 'div', kind: 'row', html: _kh(label), attrs: { 'data-key': key } })),
  popList: (x, o = {}) => _kbox('dk-poplist', x, { id: o.name }),

  // Files held over the whole of the place `name`: a zone over it says `say` while `may(files)` takes them, each { kind, type } since nothing
  // more is known before the drop; drop(files) gets the files themselves.
  filesOver(name, o) {
    const el = _kitEl(name), zone = _uiNode(uiDropzoneHtml({ id: o.zone, kind: ['large', 'over-all'], html: _kh(o.say) }));
    const takes = e => o.may([...((e.dataTransfer && e.dataTransfer.items) || [])].map(({ kind, type }) => ({ kind, type })));
    const light = on => zone.classList.toggle('up', on);
    el.appendChild(zone);
    el.addEventListener('dragover', e => { if (!takes(e)) return; e.preventDefault(); light(true); });
    el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) light(false); });
    el.addEventListener('drop', e => {
      light(false);
      if (!takes(e)) return;
      e.preventDefault();
      e.stopPropagation();
      o.drop([...e.dataTransfer.files]);
    });
  },
});

// A line pressed as a button answers the keyboard as one.
document.addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches || !e.target.matches('.ui-row[role="button"][data-act]')) return;
  e.preventDefault();
  e.target.click();
});
