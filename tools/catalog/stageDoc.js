'use strict';
// stageDoc.js — the live example of a page as a run of blocks (stage.js, whose rule binds here too: a rule is told on its outcome): the
// library's own kit.doc over a small creature, its spells and what «/» offers made up here.

const SD_KNOWN = [['spell', 'Огненный шар'], ['spell', 'Молния'], ['spell', 'Щит'], ['monster', 'Волк'], ['article', 'Испуг']].map(([kind, name], i) => ({ kind, name, id: 'x' + i, word: { spell: 'Spell', monster: 'Monster', article: 'Rule' }[kind] }));
const _sdMake = (k, t) => ({ make: (n) => [[{ k, c: k === 'h' || k === 'act' ? undefined : 1, t: k === 'lv' ? (n || 1) + ' уровень' : t || '' }]] });
const SD_ASKS = [{ g: 'In the line', label: 'Ссылка', icon: 'link', key: '@', link: 1 }, { g: 'In the line', label: 'Счётчик', gem: 1, n: 1, count: 'n', alt: 'кристаллы' }, { g: 'In the line', label: 'Счётчик состояния', num: 1, n: 1, count: 'val' },
  { g: 'Blocks', label: 'Действие', icon: 'fight', ..._sdMake('act') }, { g: 'Blocks', label: 'Раздел', icon: 'heading', ..._sdMake('h') }, { g: 'Blocks', label: 'Уровень заклинаний', icon: 'spell', n: 1, ..._sdMake('lv') },
  { g: 'Blocks', label: 'Текст', icon: 'paragraph', ..._sdMake('p') }, { g: 'Blocks', label: 'Список', icon: 'list', ..._sdMake('li') }, { g: 'Blocks', label: 'Таблица', icon: 'table', make: () => [[{ k: 'tb', c: 1, rows: [['', ''], ['', '']] }]] }, { g: 'Blocks', label: 'Врезка', icon: 'boxed', ..._sdMake('side') }];
const SD_TURNS = [['Текст', 'p', 'paragraph'], ['Действие', 'act', 'fight'], ['Раздел', 'h', 'heading'], ['Список', 'li', 'list']];
let _sdBlocks = [{ id: 'h', k: 'h', t: 'Действия' }, { id: 'a', k: 'act', t: 'Серп. Бьёт и бросает @[Огненный шар](spell:x0)' }, { id: 'b', k: 'act', t: 'Рык. Все слышат {@counter 2 k1}' }, { id: 'c', k: 'p', c: 1, t: 'Потом уходит.' }, { id: 'd', k: 'li', c: 1, t: '' }];

function _sdBuild() {
  const box = document.getElementById('sg');
  box.insertAdjacentHTML('beforeend', '<div class="sd-page" id="sd"></div>');
  document.getElementById('sg-map').remove();
  const point = (r) => { const x = SD_KNOWN.find((y) => y.kind === r.kind && y.name === r.name); return x ? { ...x } : { kind: r.kind, name: r.name, gone: true }; };
  const doc = kit.doc('sd', { on: () => true, editing: () => true, key: () => 'sd', get: () => _sdBlocks, put: (b) => (_sdBlocks = JSON.parse(JSON.stringify(b))), names: () => ({ idx: new Map(), seen: new Set(), ruled: new Set() }),
    point, named: (kind, name) => SD_KNOWN.find((x) => uiFold(x.name) === uiFold(name)) || null, offers: () => SD_KNOWN.map((x) => ({ ...x, id: () => x.id })), asks: () => SD_ASKS, turns: (b) => SD_TURNS.filter(([, k]) => k !== b.k),
    turn: (b, k) => { b.k = k; }, bold: (b) => (pmNameEnd(b.t) || [0])[0], label: () => '', ph: (b) => ({ p: 'Пиши текст или нажми /', act: 'Название. Что делает', h: 'Раздел', li: 'Пункт', lv: '1 уровень' }[b.k] || ''), next: (b, more) => (more && b.k !== 'li' ? 'p' : { h: 'act', act: 'act', li: 'li' }[b.k] || 'p'),
    card: () => '', typed: () => ({}), spent: () => ({}) });
  kit.draw('sd', _kn(uiPageHtml({ cls: 'bp-read', html: _kh(doc.part()) })));
}

// What stands on the page: each block's kind and words as they are drawn, the open link's line and its caret, the menu, the caret's place, the picked.
const _sdWords = (e) => e.textContent.replace(/\u200b/g, '');
function _sdSee() {
  const all = [...document.querySelectorAll('#sd [data-b]')], line = document.querySelector('.doc-name'), x = document.activeElement && document.activeElement.closest('.doc-x'), s = getSelection();
  return { kinds: all.map((b) => b.className.match(/k-(\w+)/)[1]), words: all.map(_sdWords), ids: all.map((b) => b.dataset.b), gems: document.querySelectorAll('#sd .ui-gems > i, #sd .doc-mirror .sp-gem').length, val: [...document.querySelectorAll('#sd .ui-value')].map((e) => e.textContent).join(),
    line: line ? { v: line.value, at: line.selectionStart } : null, links: [...document.querySelectorAll('#sd .ui-mention')].map((e) => e.textContent + (e.classList.contains('miss') ? '?' : '')), menu: [...document.querySelectorAll('.doc-menu')].some(motionOpen), ask: !!document.querySelector('.doc-ask'),
    at: x ? x.dataset.t : '', pos: x && s.rangeCount ? s.anchorOffset : -1, picked: document.querySelectorAll('#sd .picked').length, clip: _docClip ? _docClip.text : '' };
}

Object.assign(SC, { doc: {
  build: _sdBuild, see: _sdSee,
  told(on, b, a, key) {
    const n = a.ids.length - b.ids.length, same = a.ids.join() === b.ids.join(), gone = (w) => b.words.join('|').length - a.words.join('|').length;
    if (!key) {
      if (!b.line && a.line && /Огненный шар/.test(a.line.v)) _sgTell('pill');
      if (!same && !n && a.ids.slice().sort().join() === b.ids.slice().sort().join()) _sgTell('drag');
      if (on.closest('.ui-menu-row') && same && a.kinds.join() !== b.kinds.join()) _sgTell('turn');
      if (a.picked > 1 && !b.picked) _sgTell('many');
      return;
    }
    if (key === 'Backspace' && b.line && a.line && b.links.length === a.links.length && a.line.v.length < b.line.v.length && a.gems === b.gems) _sgTell('letter');
    if (key === 'Backspace' && a.gems === b.gems - 1) _sgTell('crystal');
    if (key === 'Enter' && b.menu && b.ask && a.gems > b.gems + 1) _sgTell('counter');
    if (key === 'Enter' && b.menu && b.line && !b.ask && a.gems > b.gems) _sgTell('inside');
    if (key === 'Enter' && b.menu && b.ask && a.val.length > b.val.length) _sgTell('state');
    if (key === 'Enter' && b.menu && b.ask && a.links.length > b.links.length) _sgTell('link');
    if (key === 'Enter' && b.menu && b.ask && a.kinds.join() !== b.kinds.join()) _sgTell('block');
    if (key === 'Escape' && b.menu && !a.menu && a.at === b.at && same && !gone()) _sgTell('esc');
    if (key === 'Enter' && !b.menu && n === 1) _sgTell('enter');
    if (key === 'Backspace' && !b.picked && n === -1) _sgTell('join');
    if (/^Arrow(Up|Down)$/.test(key) && !b.menu && same && b.at && a.at && a.at !== b.at && !a.picked) _sgTell('across');
    if (key === 'Delete' && b.picked > 1 && -n === b.picked) _sgTell('gone');
    if (key === 'z' && a.ids.length > b.ids.length) _sgTell('undo');
    if (key === 'v' && b.clip && a.ids.length > b.ids.length) _sgTell('paste');
  },
} });
