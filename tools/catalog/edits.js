'use strict';
// edits.js — live edits in the catalog: a value changed or replaced by another sets it on :root, so every drawing
// follows; a component takes a note. The list survives the window (localStorage), and «Сохранить для Claude» writes
// it to .claude/private/catalog-edits.md through the catalog window's preload, or copies it in a plain browser. The app takes a value
// from docs/design-system/values.json, so the list says where each is written.

const CAT_EDITS_KEY = 'evermist-catalog-edits';
const _edColour = /^(#[\da-f]{3,8}|rgba?\(|hsla?\()/i;

// What kind of value a token holds: its replacements are values of the same kind.
function catKind(t, v) {
  const g = CAT_TOKENS[t][2];
  v = String(v === undefined ? CAT.val(t) : v).trim();
  if (g === 'text') return 'text';
  if (g === 'curve') return 'curve';
  if (g === 'shadow' && t !== '--veil') return 'shadow';
  if (g === 'picker') return 'other:picker';
  if (_edColour.test(v)) return 'colour';
  if (/^-?[\d.]+px$/.test(v)) return 'size';
  if (/^-?[\d.]+ms$/.test(v)) return 'time';
  if (/^-?[\d.]+$/.test(v)) return 'number';
  return 'other:' + g;
}

// The list as the file Claude reads: each line the Russian name, the code name, old → new, or the note. Pure.
function catEditsText(edits, tokens, items) {
  const ru = (v) => { const m = /^var\((--[\w-]+)\)$/.exec(v); return m && tokens[m[1]] ? '«' + tokens[m[1]][0] + '» (`' + v + '`)' : v; };
  const vals = edits.filter((e) => e.tok), notes = edits.filter((e) => e.item);
  const out = ['# Правки из каталога', ''];
  if (vals.length) out.push('Значения (пишутся в `docs/design-system/values.json`, затем `node tools/design-registry.js`):', ...vals.map((e) => '- ' + tokens[e.tok][0] + ' (`' + e.tok + '`): ' + ru(e.from) + ' → ' + ru(e.to)), '');
  if (notes.length) out.push('Компоненты:', ...notes.map((e) => '- ' + items[e.item] + ' (' + e.item + '): ' + e.note), '');
  if (!vals.length && !notes.length) out.push('Правок нет.', '');
  return out.join('\n');
}

let CAT_EDITS = [];
function catEditsLoad() {
  try { CAT_EDITS = JSON.parse(localStorage.getItem(CAT_EDITS_KEY) || '[]').filter((e) => (e.tok && CAT_TOKENS[e.tok]) || (e.item && CAT.byKey[e.item])); } catch { CAT_EDITS = []; }
}
function catEditsStore() {
  try { localStorage.setItem(CAT_EDITS_KEY, JSON.stringify(CAT_EDITS)); } catch {}
}
function catEditsApply() {
  const root = document.documentElement;
  for (const t of Object.keys(CAT_TOKENS)) root.style.removeProperty(t);
  for (const e of CAT_EDITS) if (e.tok) root.style.setProperty(e.tok, e.to);
}
// One value set: a second edit of the same value replaces the first and keeps the value it started from.
function catEditValue(t, to) {
  const at = CAT_EDITS.find((e) => e.tok === t), from = at ? at.from : CAT.val(t);
  CAT_EDITS = CAT_EDITS.filter((e) => e.tok !== t);
  if (to && to !== from) CAT_EDITS.push({ tok: t, from, to });
  catEditsChanged();
}
function catEditNote(key, note) {
  if (!note.trim()) return;
  CAT_EDITS.push({ item: key, note: note.trim() });
  catEditsChanged();
}
function catEditsChanged() {
  catEditsStore();
  catEditsApply();
  catIndexDraw();
}

// The form under a value row: a colour by its code or another colour, a size, time or text by a number or another value.
function catEditFormHtml(t) {
  const v = CAT.val(t), kind = catKind(t), id = 'v-' + catSlug(t);
  const like = Object.keys(CAT_TOKENS).filter((x) => x !== t && catKind(x) === kind && !String(CAT.declared[x] || '').includes(t));
  const sel = '<select class="ui-field ed-like" data-like="' + t + '"><option value="">Заменить на…</option>' +
    like.map((x) => '<option value="var(' + x + ')">' + _ve(CAT_TOKENS[x][0]) + '</option>').join('') + '</select>';
  const num = (unit, n) => '<span class="ui-field cp-chip-pre ed-num"><input data-num="' + t + '" data-unit="' + unit + '" value="' + n + '"><span class="ui-unit">' + { px: 'пикс', ms: 'мс', '': '' }[unit] + '</span></span>';
  let own = '';
  if (kind === 'colour') own = '<input class="ui-field ed-hex" data-hex="' + t + '" value="' + _ve(v) + '">';
  else if (kind === 'size') own = num('px', parseFloat(v));
  else if (kind === 'time') own = num('ms', parseFloat(v));
  else if (kind === 'number') own = num('', parseFloat(v));
  else if (kind === 'text') own = num('px', parseFloat((v.match(/([\d.]+)px/) || [0, 12])[1]));
  const was = CAT_EDITS.find((e) => e.tok === t);
  return '<tr class="ed-tr" data-form="' + id + '"><td></td><td colspan="4"><div class="ed-form">' + own + (like.length ? sel : '') +
    (was ? uiButtonHtml({ kind: 'tertiary', dense: true, icon: 'undo', label: 'Вернуть как было', attrs: { 'data-undo': t } }) : '') + '</div></td></tr>';
}
// A number typed into the form, as the value it replaces: the size inside a text style, a bare number, px or ms.
function catEditNumber(t, input) {
  const n = parseFloat(input.value);
  if (!isFinite(n)) return;
  const unit = input.dataset.unit, v = CAT.val(t);
  catEditValue(t, catKind(t) === 'text' ? v.replace(/([\d.]+)px/, n + 'px') : n + unit);
}

// The note under an item's page: what to change in a component, which no single value can say.
function catNoteFormHtml(it) {
  return '<div class="ui-labelled"><span class="ui-sub">Что поменять</span><div class="ed-form"><input class="ui-field ed-note" data-note="' + _ve(it.key) + '" placeholder="Например: сделать ниже, убрать стрелку">' +
    uiButtonHtml({ icon: 'plus', label: 'В список', attrs: { 'data-add-note': it.key } }) + '</div></div>';
}

// «Мои правки»: each edit with its own undo, then reset and save.
function catEditsView(list = CAT_EDITS) {
  const line = (e) => (e.tok ? CAT_TOKENS[e.tok][0] + ': было ' + catValue(e.tok, e.from) + ', станет ' + catValue(e.tok, e.to) : CAT.byKey[e.item].ru + ': ' + e.note);
  return '<div class="pg-hd"><span class="ui-wtitle">Мои правки: ' + list.length + '</span><span class="ui-note">Каталог уже показывает их. Сохрани список и напиши Claude «правки из каталога».</span></div>' +
    '<div class="ed-list">' + (list.length ? list.map((e, i) => uiRowHtml({ still: true, cls: 'ed-row', html: '<span class="ic">' + (e.tok && catKind(e.tok) === 'colour' ? catTokenSample(e.tok, CAT_TOKENS[e.tok][2]) : '<span class="cx-dotk"></span>') +
      '</span><span class="nm">' + _ve(line(e)) + '</span>' + uiButtonHtml({ kind: 'tertiary', dense: true, label: 'Отменить', attrs: { 'data-drop': String(i) } }) })).join('')
      : '<span class="ui-note">Пока пусто. Нажми «Править» у цвета или размера, или напиши, что поменять, на странице компонента.</span>') + '</div>' +
    '<div class="ed-acts">' + uiButtonHtml({ kind: 'primary', icon: 'file', label: 'Сохранить для Claude', attrs: { 'data-save': '1' } }) +
    uiButtonHtml({ kind: 'tertiary', icon: 'reset', label: 'Сбросить', attrs: { 'data-reset': '1' } }) + '</div><span class="ui-note ed-said" id="cat-said"></span>';
}
async function catEditsSave() {
  const text = catEditsText(CAT_EDITS, CAT_TOKENS, Object.fromEntries(CAT.items.map((i) => [i.key, i.ru])));
  const said = document.getElementById('cat-said');
  try {
    if (window.catalogHost) {
      await window.catalogHost.saveEdits(text);
      said.textContent = 'Сохранено в папку проекта. Напиши Claude «правки из каталога».';
    } else {
      await navigator.clipboard.writeText(text);
      said.textContent = 'Каталог открыт в браузере и не может писать файлы: список скопирован, вставь его в сообщение Claude.';
    }
  } catch (e) {
    said.textContent = 'Не получилось: ' + (e && e.message || e);
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { catEditsText };
