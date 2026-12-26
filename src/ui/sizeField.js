'use strict';
// sizeField.js — the one size field: drag its arrows, scroll, type a number, or pick from its chevron's list. The
// Effects row (effectsRow.js) and a picked effect's popup (effectPopup.js) each say what a step, a typed size and a
// pick do there.

const SIZE_SCRUB_PX = 14;   // pointer travel for one step while scrubbing

// Fills `box` with a field and answers it. `hand`: what stands in the number's place for a shape drawn by hand;
// `handRow`: that glyph ends the list as its By hand row, none without. `step(dir, wheel)`; `typed(ft)`, NaN for no
// number; `sizes()` answers { list, now }, null for a shape with none; `pick(size)`, null for By hand.
function sizeField(box, o) {
  box.innerHTML = '<span class="ui-field sz-field"><span class="sz-scrub">' + uiIcon('scrub', 14) + '</span>' +
    '<span class="sz-hand">' + o.hand + '</span>' +
    '<input class="sz-in" spellcheck="false" autocomplete="off"><span class="ui-unit sz-unit">' + t('ft') + '</span>' +
    '<button type="button" class="ui-tool chev sz-chev" title="' + t('The usual sizes') + '">' + uiIcon('chev', 12) + '</button></span>';
  const field = box.firstChild, input = field.querySelector('.sz-in'), chev = field.querySelector('.sz-chev');
  input.onchange = () => o.typed(parseFloat(input.value.replace(',', '.')));
  input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
  const wheelSt = wheelState();
  let wheelAcc = 0;
  field.onwheel = e => {
    e.preventDefault();
    const r = wheelSteps(classifyWheel(e, wheelSt, e.timeStamp), e.deltaY, wheelAcc);
    wheelAcc = r.acc;
    for (let i = 0; i < Math.abs(r.steps); i++) o.step(r.steps > 0 ? 1 : -1, true);
  };
  field.querySelector('.sz-scrub').onmousedown = e => {
    e.preventDefault();
    let x0 = e.clientX;
    const move = ev => {
      if (Math.abs(ev.clientX - x0) < SIZE_SCRUB_PX) return;
      o.step(ev.clientX > x0 ? 1 : -1, false);
      x0 = ev.clientX;
    };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  };
  chev.onclick = () => {
    const s = o.sizes();
    if (!s) return;
    const rows = s.list.slice().reverse().map(z => [String(z.s), presetSizeText(z.s, t, t.plural), '', false, '']);
    if (o.handRow) rows.push(['hand', t('By hand'), '', false, o.handRow]);
    openBarList(chev, chev, rows, String(s.now), id => o.pick(id === 'hand' ? null : s.list.find(z => String(z.s) === id)));
  };
  return field;
}

// Shows size `s`, null for one drawn by hand. A number being typed is left alone.
function sizeFieldShow(field, s) {
  const input = field.querySelector('.sz-in');
  field.classList.toggle('hand', s == null);
  if (s != null && document.activeElement !== input) input.value = String(Number(s));
}
