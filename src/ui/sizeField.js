'use strict';
// sizeField.js — the one size field: drag its arrows, scroll, type a number, or pick from its chevron's list. The
// Effects row (effectsRow.js) and a picked effect's popup (effectPopup.js) each say what a step, a typed size and a
// pick do there.

// Fills `box` with a field and answers it. `hand`: what stands in the number's place for a shape drawn by hand;
// `handRow`: that glyph ends the list as its By hand row, none without. `step(dir, wheel)`; `typed(ft)`, NaN for no
// number; `sizes()` answers { list, now }, null for a shape with none; `pick(size)`, null for By hand.
function sizeField(box, o) {
  box.innerHTML = uiFieldHtml({ cls: 'sz-field', scrub: true, before: '<span class="sz-hand">' + o.hand + '</span>', unit: t('ft'),
    after: uiToolHtml({ kind: 'chev', cls: 'sz-chev', title: t('The usual sizes') }) });
  const field = box.firstChild, input = field.querySelector('input'), chev = field.querySelector('.sz-chev');
  input.onchange = () => o.typed(parseFloat(input.value.replace(',', '.')));
  uiScrubWire(field.querySelector('.ui-scrub'), dir => o.step(dir, false));
  const wheelSt = wheelState();
  let wheelAcc = 0;
  field.onwheel = e => {
    e.preventDefault();
    const r = wheelSteps(classifyWheel(e, wheelSt, e.timeStamp), e.deltaY, wheelAcc);
    wheelAcc = r.acc;
    for (let i = 0; i < Math.abs(r.steps); i++) o.step(r.steps > 0 ? 1 : -1, true);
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
  const input = field.querySelector('input');
  field.classList.toggle('hand', s == null);
  if (s != null && document.activeElement !== input) input.value = String(Number(s));
}
