'use strict';
// typeList.js — `kit.typeList`: names offered under a field as it is typed in. It opens with the caret in the field, narrows with every
// letter, is walked by the arrows and picked from by Enter or a press, and goes with the caret. The field works as before when nothing is picked.
// `kit.offer` is the plain one: a few names under a field, asked for anew at every letter, one of them taken.
// ⚠ The first stands INSIDE what holds the field, never over the page, so the field's window can move, grow or go and take it along.

// field, name: the field it hangs under, and its own (its box is `name`-dd, over it `name`-head, its rows `name`-list). show(typed) answers { head: words over it, rows: [{ num, label, used: why it is dotted }], none: what
// to do when nothing passes, foot: { name, label } }; pick(i) and foot() are the presses. Answers { draw(), shut() }.
kit.typeList = (field, name, o) => {
  const input = document.getElementById(field);
  if (!input) return Object.freeze({ draw() {}, shut() {} });
  const el = uiMenu({ kind: 'flush', id: name + '-dd', cls: 'under', attrs: { hidden: true, 'data-keeps-focus': true } });
  let open = false, hot = -1, count = 0;

  const draw = () => {
    if (!open) return;
    const s = o.show(input.value);
    count = s.rows.length;
    if (hot >= count) hot = -1;
    // With nothing to pick, the field keeps its own keys and one Esc leaves it.
    if (count) uiTypeListOpen(input, shut, key); else uiTypeListShut(input);
    const rows = s.rows.map((r, i) => uiMenuRowHtml({ num: r.num || '', label: r.label, noI18n: true, used: r.used, cls: i === hot ? 'hot' : '', attrs: _ka({ act: 'pick', at: i }) })).join('');
    _kitDraw(el, _kn(_uiNode(uiMenuHtml({ head: { html: uiNoteHtml({ kind: 'line', id: name + '-head', html: _kh(s.head) }) }, rows: { id: name + '-list', html: rows + (count || !s.none ? '' : uiNoMatchHtml({ html: _kh(s.none) })) },
      foot: uiMenuRowHtml({ check: false, label: s.foot.label, attrs: _ka({ act: 'foot', name: s.foot.name }) }) })).innerHTML));
  };
  const come = () => {
    if (open) { draw(); return; }
    open = true;
    hot = -1;
    el.hidden = false;
    draw();
    motionShow(el, 'menu', { from: input });
  };
  const shut = () => {
    if (!open) return;
    open = false;
    uiTypeListShut(input);
    motionHide(el, 'menu', { done: () => { el.hidden = true; } });
  };
  const pick = i => {
    if (i < 0 || i >= count) return false;
    o.pick(i);
    shut();
    input.blur();
    return true;
  };
  // True for a key it took. Nothing lit yet: Down enters at the top, Up at the bottom, and after that they wrap.
  const key = e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!d) return e.key === 'Enter' && pick(hot);
    if (!count) return true;
    hot = hot < 0 ? (d > 0 ? 0 : count - 1) : (hot + d + count) % count;
    draw();
    const row = el.querySelector('.ui-menu-row.hot');
    if (row) row.scrollIntoView({ block: 'nearest' });
    return true;
  };

  // ⚠ In a holder of its own: what holds the field may be a drawing (view.js), which takes out a drawn thing that is not of it.
  const holder = document.createElement('div');
  holder.className = 'under-holder';
  holder.appendChild(el);
  input.parentElement.appendChild(holder);
  // ⚠ The act waits for the click, one event after the press: a question asked in the middle of a press would keep its release.
  _kitScreen(el, { acts: { pick: i => { pick(+i); }, foot: () => { shut(); o.foot(); } } });
  el.addEventListener('mousedown', e => e.stopPropagation());
  input.addEventListener('focus', come);
  input.addEventListener('input', () => { hot = -1; come(); });
  // The field's blur saves it; the turn of delay lets a press on a row land first.
  input.addEventListener('blur', () => setTimeout(shut, 0));
  uiFieldWire(input, { keys: e => { if (open || !/^Arrow(Down|Up)$/.test(e.key)) return false; come(); return key(e); } });
  return Object.freeze({ draw, shut });
};

// ─── A few names offered ─────────────────────────────────────────────────────

let _offer = null;   // the one open: { input, el, at, count, pick }

function _offerShut() {
  if (!_offer) return;
  uiTypeListShut(_offer.input);
  _offer.input.removeEventListener('blur', _offerShut);
  _offer.el.remove();
  _offer = null;
}
function _offerLight(at) {
  if (!_offer) return;
  _offer.at = at;
  _offer.el.querySelectorAll('[data-i]').forEach((d, i) => d.classList.toggle('hot', i === at));
}
function _offerPick(i) {
  const { pick } = _offer;
  _offerShut();
  pick(i);
}
function _offerKey(e) {
  const { at, count } = _offer, d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (d) _offerLight(((at < 0 && d < 0 ? 0 : at) + d + count) % count);
  else if (e.key === 'Enter' && at >= 0) _offerPick(at);
  else return false;
  return true;
}

// Under `field`, in place of what was offered before. rows: [{ label, key: a word at its right, fresh: it makes a new one }]; `at` the one lit, -1 for
// none, so Enter leaves the field; pick(i) hears the one taken. It goes with the caret, and at once by `kit.offerShut`.
kit.offer = (field, name, { rows, at, pick }) => {
  _offerShut();
  const input = _kitEl(field);
  if (!input || !rows.length) return;
  const el = uiMenu({ cls: 'ui-menu-pop', id: name, attrs: { 'data-no-i18n': true, 'data-keeps-focus': true }, rows: rows.map((r, i) => uiMenuRowHtml({ tag: 'div', check: false,
    cls: [i === at && 'hot', r.fresh && 'new'].filter(Boolean).join(' '), icon: r.fresh ? uiIcon('plus') : '', label: r.label, key: r.key, attrs: { 'data-i': i } })).join('') });
  // mousedown, not click: the field's blur would shut the list first.
  el.addEventListener('mousedown', e => {
    e.preventDefault();
    e.stopPropagation();
    const row = e.target.closest('[data-i]');
    if (row) _offerPick(+row.dataset.i);
  });
  uiMenuPoint(el, _offerLight);
  document.body.appendChild(el);
  placeSurface(el, input, { side: 'below', gap: 4 });
  _offer = { input, el, at, count: rows.length, pick };
  input.addEventListener('blur', _offerShut);
  uiTypeListOpen(input, _offerShut, _offerKey);
};
kit.offerShut = _offerShut;
