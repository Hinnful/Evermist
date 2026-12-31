'use strict';
// toolBar.js — the bar of tools at the foot of the window and, over it, the row of what the tool in hand is set to; and the parts that
// stand on either: a group, a tool, a number of its own, a size.

Object.assign(kit, {
  // o.bar: { name, show, acts } as a kit.view's. o.row: { name, show, acts }, whose show() answers { parts, frame } or null when there is
  // nothing to set: then it goes, keeping what it held till it has gone, since one emptied at once shrinks to a sliver on its way.
  // `frame`: the glow round it that says a mode (modeFrame.js). ⚠ A row that is away keeps its place, or the bar under it would jump.
  // Answers { draw(still), warm() }: `still`, nothing slides; warm() makes the frame ready ahead of its first showing.
  toolBar(place, o) {
    const root = _kitEl(place), bar = _uiNode(uiToolsHtml({ id: o.bar.name, html: '' })), row = _uiNode(uiToolsHtml({ id: o.row.name, html: '' }));
    root.classList.add('tool-bar');
    root.append(row, bar);
    let up, said = null;
    const barView = kit.view(bar, o.bar), rowView = kit.view(row, { show: () => (said ? said.parts : []), acts: o.row.acts });
    const frame = _modeFrame(row);
    const gone = () => { said = null; row.style.visibility = 'hidden'; frame.set(null); rowView.draw(); toolsMoved(); };
    for (const el of [row, bar]) toastWatch(el);
    const draw = still => {
      const was = up, now = o.row.show();
      up = !!now;
      barView.draw();
      if (still) motionSettle(row);
      if (up) {
        said = now;
        rowView.draw();
        frame.set(now.frame || null);
        row.style.visibility = '';
        if (!was && was !== undefined && !still) motionShow(row, 'bar');
      } else if (was && !still) motionHide(row, 'bar', { done: () => { if (!up) gone(); } });
      else if (still || was === undefined) gone();
      toolsMoved();
    };
    return Object.freeze({ draw, warm: frame.warm });
  },

  // Things of a bar that belong together, close to each other. `apart`: each stands as far from the next as groups do; 'far': farther still.
  toolGroup: (x, o = {}) => _kbox('tb-group' + (o.apart === 'far' ? ' far' : o.apart ? ' apart' : ''), x, _ka(o)),
  // A number of a tool's own, typed: `pre` before it, `unit` after. Its act hears { value } as the field is left.
  toolNumber: o => _kn(uiFieldHtml({ cls: 'tool-number' + (o.pre ? ' pre' : ''), pre: o.pre, unit: o.unit, number: true, value: o.value, title: o.title, attrs: _kitTypes(o) })),
  // A size: dragged by its arrows, turned by the wheel, typed, or picked from the list its arrow opens. o: { value, null for one drawn by
  // hand, `hand` an icon's name or the words then in its place; unit, title, off: why it cannot be changed; act hears { value } typed,
  // step { way: 1 or -1, wheel }, list its arrow's press, listTitle }.
  sizeField: o => {
    const byHand = o.value === null, words = byHand && !UI_ICON_PATHS[o.hand];
    return _kn(`<span${_uiAttrs({ class: 'ui-field size-field' + (byHand ? ' hand' : '') + (o.off ? ' off' : ''), 'data-mount': 'size', ..._kitDoes({ does: { step: o.step } }) })}${_uiOffAttrs({ title: o.title, disabled: o.off })}>`
      + '<span class="ui-scrub">' + uiIcon('scrub', 14) + '</span>'
      + (byHand ? `<span class="by-hand${words ? '' : ' pic'}">${words ? _uiEsc(o.hand) : uiIcon(o.hand, 18)}</span>` : _uiInputHtml({ value: o.value, attrs: _kitTypes(o) }) + _uiUnitHtml(o.unit))
      + uiToolHtml({ kind: 'chev', title: o.listTitle }).replace('<button', () => '<button' + _uiAttrs({ 'data-act': o.list })) + '</span>');
  },
});

// ⚠ An event of the wheel does not say which device sent it: a gesture is told over several of them (wheelPlan.js), so the field keeps it.
_KIT_MOUNTS.size = (el, tell) => {
  const turn = wheelState();
  let rest = 0;
  uiScrubWire(el.querySelector('.ui-scrub'), way => tell('step', { way, wheel: false }));
  el.addEventListener('wheel', e => {
    e.preventDefault();
    const r = wheelSteps(classifyWheel(e, turn, e.timeStamp), e.deltaY, rest);
    rest = r.acc;
    for (let i = 0; i < Math.abs(r.steps); i++) tell('step', { way: Math.sign(r.steps), wheel: true });
  });
  return {};
};
