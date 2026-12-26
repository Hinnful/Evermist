'use strict';
// draw.js — every atom of the registry in every variant and state, and every molecule, drawn by the app's own
// components on its own stylesheets. Hover, pressed and focus are frozen: catalog.js copies each :hover, :active and
// :focus-visible rule under .st-hover, .st-press and .st-focus, so the look is the app's rule. A drawing that returns
// null is a state the atom never has.

const CAT_STATES = [['rest', 'В покое'], ['hover', 'Наведение'], ['press', 'Нажата'], ['on', 'Выбрана'], ['off', 'Недоступна'], ['focus', 'Фокус']];
const _cdSt = { rest: '', hover: 'st-hover', press: 'st-hover st-press', focus: 'st-focus' };
const _cdWhy = 'Причина в подсказке';
// A builder's options for a state: the frozen class, the pick, or disabled with its why.
const _cdOpt = (s, o = {}) => {
  const r = Object.assign({}, o);
  if (s === 'on') r.on = true;
  else if (s === 'off') r.disabled = _cdWhy;
  else if (_cdSt[s]) r.cls = [o.cls, _cdSt[s]].filter(Boolean).join(' ');
  return r;
};
// The same for markup written by hand: a class and the attributes.
const _cdCls = (s, on = 'on') => (s === 'on' ? on : _cdSt[s] || '');
const _cdAttr = (s) => (s === 'off' ? ' aria-disabled="true" title="' + _cdWhy + '"' : '');
const _cdB = (o) => uiButtonHtml(o);
const _cdI = (k, n) => uiIcon(k, n);
// A ground under a sample: a lit row, a grey field, a light or a dark picture.
const _cdG = (kind, html) => '<span class="cx-g ' + kind + '">' + html + '</span>';
const _cdSurf = (html, cls = '') => '<div class="cx-surf ' + cls + '">' + html + '</div>';

const _CD_FORMS = { word: { label: 'Карта' }, icon: { icon: 'plus', label: 'Новый' }, chev: { label: 'Ещё', chevron: true },
  iconchev: { icon: 'filter', label: 'Размер', chevron: true }, only: { icon: 'dup' } };
// A tier's forms in both sizes, and its menu held open.
function _cdTier(kind, own) {
  return (v, s) => {
    if (own && own[v]) return own[v](s);
    const form = v.replace(/-d$/, ''), base = Object.assign({ kind }, v === 'open' ? _CD_FORMS.chev : _CD_FORMS[form]);
    if (kind === 'danger' && base.icon) base.icon = 'trash';
    if (v.endsWith('-d')) base.dense = true;
    if (v === 'open') base.cls = 'open';
    return _cdB(_cdOpt(s, base));
  };
}

const _cdWell = (items, o, s) => uiWellHtml(items.map((it) => (s === 'off' ? Object.assign({ disabled: _cdWhy }, it) : it)), o);
const _cdItem = (first, second, o, s) => uiWellHtml([_cdOpt(s, first), second], o);
const _cdTool = (s, cls, inner) => '<button type="button" class="ui-tool ' + [cls, _cdCls(s)].filter(Boolean).join(' ') + '"' + _cdAttr(s) + '>' + inner + '</button>';
const _cdChev = '<button type="button" class="ui-tool chev">' + _cdI('chev', 12) + '</button>';
const _cdSv = (k) => _cdI(k, 12);
const _cdMenu = (row) => '<div class="ui-menu cx-menu">' + row + '</div>';
const _cdRow = (s, o, cls = '') => _cdSurf(uiRowHtml(Object.assign({}, o, { on: o.on || s === 'on', cls: [o.cls, s === 'off' ? 'off' : _cdSt[s] || ''].filter(Boolean).join(' ') || undefined })), cls);
const _cdTab = (s, td, trCls = '') => '<table class="cx-tab bs-t"><tbody><tr class="' + [trCls, s === 'on' ? 'open' : _cdSt[s] || ''].filter(Boolean).join(' ') + '">' + td + '</tr></tbody></table>';
const _cdHead = (s, cls, w) => '<table class="cx-tab bs-t"><thead><tr><th class="ui-cell head ' + cls + ' ' + (_cdSt[s] || '') + '">' + w + '</th></tr></thead></table>';
const _cdRest = (html) => (s) => (s === 'rest' ? html : null);
const _cdRail = (s, cls, label) => '<button type="button" class="ui-rail rail-btn ' + [cls, _cdCls(s, cls.includes('free') ? 'active win' : 'active')].filter(Boolean).join(' ') + '"' + _cdAttr(s) +
  '><span class="rail-ind">' + _cdI('beast', 18) + '</span><span class="rail-lbl">' + label + '</span></button>';
const _cdThing = (o) => (s) => (s === 'rest' ? uiThingHtml(o) : null);
const _cdPill = '<span class="ui-pill cb-pill"><span class="ui-thing mute pb"><span>Бонус</span></span><span class="ui-thing pn"><span class="px">2×</span><span>Когти</span></span>' +
  '<span class="ui-thing lift ph"><span>+5</span></span><span class="ui-thing dmg" style="--c:#d98b5f"><span>2к6+3</span></span></span>';
const _cdTv = (cls, parts) => {
  const live = '<span class="st"><i class="cx-dot"></i><span>На ТВ</span></span><span class="ac"><span class="ui-ic">' + _cdI('x', 14) + '</span><span>Остановить</span></span>';
  return (s) => (s === 'rest' || s === 'hover' ? _cdG('dark', '<div class="ui-tvpill' + cls + '">' + _cdB({ over: true, on: true, cls: 'sw ' + (_cdSt[s] || ''), html: '' }).replace('<span></span>', live) + parts + '</div>') : null);
};

// Each atom: a function of (variant, state) for every variant of its names.js row.
const CAT_DRAW_ATOMS = {
  'Primary button': _cdTier('primary', { large: (s) => _cdB(_cdOpt(s, { kind: 'primary', large: true, label: 'Показать на ТВ' })) }),
  'Secondary button': _cdTier(undefined, {
    layer: (s) => (s === 'on' ? null : _cdG('lit', _cdB(_cdOpt(s, { layer: true, icon: 'reset', label: 'Сбросить' })))),
    round: (s) => (s === 'on' ? null : '<button type="button" class="ui-btn round play ' + (_cdSt[s] || '') + '"' + _cdAttr(s) + '>' + _cdI('play', 16) + '</button>' +
      '<button type="button" class="ui-btn round ' + (_cdSt[s] || '') + '"' + _cdAttr(s) + '>' + _cdI('stop') + '</button>'),
    overLight: (s) => _cdG('snow', _cdB(_cdOpt(s, { over: true, icon: 'scrub', label: 'Синхр.' }))),
    overDark: (s) => _cdG('dark', _cdB(_cdOpt(s, { over: true, icon: 'scrub', label: 'Синхр.' }))),
    second: (s) => _cdG('dark', '<button type="button" class="ui-btn over ' + _cdCls(s) + '"' + _cdAttr(s) + '><span>Слева</span><span class="mt">Склеп</span></button>'),
  }),
  'Tertiary button': _cdTier('tertiary', {
    accent: (s) => (s === 'on' ? null : _cdB(_cdOpt(s, { kind: 'accent', label: 'Вернуть' }))),
    onField: (s) => (s === 'on' ? null : _cdG('field', _cdB(_cdOpt(s, { kind: 'tertiary', cls: 'on-field', icon: 'plan', label: 'Комнаты' })))),
  }),
  'Destructive button': _cdTier('danger', { solid: (s) => (s === 'on' ? null : _cdB(_cdOpt(s, { kind: 'danger', solid: true, icon: 'trash', label: 'Удалить' }))) }),
  'Icon button': (v, s) => {
    const one = (icon, o = {}) => _cdB(_cdOpt(s, Object.assign({ kind: 'icon', icon }, o)));
    if (v === 'base' || v === 'dense') return ['x', 'more', 'book'].map((k) => one(k, { dense: v === 'dense' })).join('');
    if (v === 'trash') return s === 'on' ? null : one('trash', { kind: 'icon danger' });
    if (v === 'onField') return s === 'on' ? null : _cdG('field', one('dash', { dense: true, cls: 'on-field' }) + one('plus', { dense: true, cls: 'on-field' }));
    if (v === 'open') return one('more', { cls: 'open' });
    return _cdG(v === 'overLight' ? 'snow' : 'dark', one('more', { over: true }) + one('x', { over: true, dense: true }));
  },
  'Link': (v, s) => {
    if (s === 'on') return null;
    const l = _cdB(_cdOpt(s, { kind: 'link', label: v === 'alone' ? 'Ещё фильтры' : 'сбросьте их' }));
    return v === 'alone' ? l : '<span class="cx-say">Или ' + l + '.</span>';
  },
  'Well': (v, s) => {
    if (s !== 'rest' && s !== 'off') return null;
    if (v === 'words') return _cdWell([{ label: 'Выкл' }, { label: '2K', on: true }, { label: '4K' }], {}, s);
    if (v === 'icons') return _cdWell([{ icon: 'plan', on: true }, { icon: 'line' }, { icon: 'wall' }], {}, s);
    if (v === 'tint') return _cdWell([{ icon: 'open', on: true }, { icon: 'pen' }], { tint: true }, s).replace(/<\/span>$/, _cdChev + '</span>');
    if (v === 'clouds') return _cdWell([{ icon: 'cloudOff', on: true, attrs: { 'data-dir': 'reveal' } }, { icon: 'cloudHalf', attrs: { 'data-dir': 'half' } }, { icon: 'cloudSolid', attrs: { 'data-dir': 'shroud' } }], {}, s);
    if (v === 'dense') return _cdWell([{ label: '1' }, { label: '2', on: true }, { label: '3' }, { label: '4' }], { dense: true }, s);
    return _cdWell([{ label: '42' }, { label: '55' }, { label: 'Другой' }], { cls: 'need' }, s);
  },
  'Well item': (v, s) => {
    if (v === 'word') return _cdItem({ label: 'Авто' }, { label: 'Вручную' }, {}, s);
    if (v === 'icon') return _cdItem({ icon: 'plan' }, { icon: 'line' }, {}, s);
    if (v === 'tint') return _cdItem({ icon: 'pen' }, { icon: 'bend' }, { tint: true }, s);
    if (v === 'cloud') return _cdItem({ icon: 'cloudHalf', attrs: { 'data-dir': 'half' } }, { icon: 'cloudSolid', attrs: { 'data-dir': 'shroud' } }, {}, s);
    if (v === 'enemy') return _cdItem({ label: 'Враг', attrs: { 'data-side': 'enemy' } }, { label: 'Союзник', attrs: { 'data-side': 'ally' } }, {}, s);
    if (v === 'ally') return _cdItem({ label: 'Союзник', attrs: { 'data-side': 'ally' } }, { label: 'Враг', attrs: { 'data-side': 'enemy' } }, {}, s);
    return _cdItem({ label: 'Да' }, { label: 'Нет' }, { dense: true }, s);
  },
  'Tool': (v, s) => {
    if (v === 'labeled') return _cdTool(s, 'labeled', _cdI('plan', 18) + '<span class="tb-shape-label">Комната</span>');
    if (v === 'chev') return _cdTool(s, 'chev', _cdI('chev', 12));
    if (v === 'open') return s === 'on' ? null : _cdTool(s, 'open', _cdI('brush', 18));
    if (v === 'off') return s === 'rest' || s === 'hover' ? _cdTool(s, 'tb-off', _cdI('brush', 18)) : null;
    return _cdTool(s, '', _cdI('brush', 18));
  },
  'Field': (v, s) => {
    const live = { pick: 1, select: 1, title: 1 };
    if (s === 'press' || s === 'on' || (s === 'hover' && !live[v]) || (s === 'off' && v !== 'off') || (s === 'focus' && v === 'off')) return null;
    const c = (base) => base + (_cdSt[s] ? ' ' + _cdSt[s] : '');
    if (v === 'icon') return '<label class="' + c('ui-field cx-w') + '">' + _cdI('search') + '<input value="Гоблин"></label>';
    if (v === 'input') return '<input class="' + c('ui-field cx-w') + '" value="Огонь">';
    if (v === 'empty') return '<input class="' + c('ui-field cx-w') + '" placeholder="Найти">';
    if (v === 'unit') return '<div class="' + c('ui-field cp-chip-pre cx-n') + '"><span class="ui-unit">Ш</span><input value="100" class="cx-r"><span class="ui-unit">%</span></div>';
    if (v === 'number') return '<span class="' + c('ui-field sz-field') + '">' + _cdI('scrub') + '<input class="sz-in cx-num" value="20"><span class="ui-unit">фт</span>' + _cdChev + '</span>';
    if (v === 'off') return '<span class="ui-field off sz-field"' + _cdAttr(s) + '>' + _cdI('scrub') + '<span>Вручную</span>' + _cdChev + '</span>';
    if (v === 'pick') return '<span class="' + c('ui-field pick') + '"><button type="button" class="ui-field-value">' + _cdI('plan') + '<span>Яд</span></button>' + _cdChev + '</span>';
    if (v === 'select') return '<select class="' + c('ui-field cx-w') + '"><option>От 0</option><option>1/2</option></select>';
    if (v === 'large') return '<label class="' + c('ui-field large cx-w') + '">' + _cdI('search', 16) + '<input placeholder="Искать"></label>';
    if (v === 'float') return '<div class="' + c('ui-field float cp-chip-pre cx-n') + '"><input value="12" class="cx-r"><span class="ui-unit">фт</span></div>';
    if (v === 'need') return '<input class="' + c('ui-field need cx-n') + '">';
    return '<input class="' + c('ui-field title cx-w') + '" value="Склеп">';
  },
  'Number stepper': (v, s) => (s === 'rest' || s === 'focus' ? '<div class="ui-stepper cx-step ' + (_cdSt[s] || '') + '">' + _cdB({ kind: 'icon', dense: true, cls: 'on-field', icon: 'dash' }) +
    '<span><input value="70"><span class="ui-unit">пикс</span></span>' + _cdB({ kind: 'icon', dense: true, cls: 'on-field', icon: 'plus' }) + '</div>' : null),
  'Menu': (v, s) => {
    if (s !== 'rest') return null;
    const m = (rows, cls = '') => '<div class="ui-menu cx-m ' + cls + '">' + rows + '</div>';
    if (v === 'ticks') return m(uiMenuRowHtml({ label: 'Многоугольник', icon: 'polygon', key: 'P', on: true }) + uiMenuRowHtml({ label: 'Прямоугольник', icon: 'rect', key: 'R', cls: 'hot' }) +
      '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }));
    if (v === 'two') return m(uiMenuRowHtml({ label: 'Вставить ссылки', hint: 'Страницы с любого сайта' }) + uiMenuRowHtml({ label: 'Из файла', hint: 'Экспорт или книга PDF', cls: 'hot' }));
    if (v === 'plain') return m(uiMenuRowHtml({ label: 'Гоблин', key: '12' }) + uiMenuRowHtml({ label: 'Огр', key: '3' }) + uiMenuRowHtml({ label: 'Новый бой', icon: 'plus' }));
    if (v === 'flush') return m('<div class="ui-bar head"><span class="cx-t">Материал</span></div><div class="cx-pad">' + uiMenuRowHtml({ label: 'Огонь' }) + uiMenuRowHtml({ label: 'Лёд' }) + '</div>', 'flush');
    return m(uiMenuRowHtml({ label: 'Ливень', on: true }) + uiMenuRowHtml({ label: 'Снег' }), 'tint');
  },
  'Menu row': (v, s) => {
    if (s === 'press') return null;
    const o = { name: { label: 'Переименовать' }, iconKey: { label: 'Конус', icon: 'cone', key: 'C' }, hot: { label: 'Огр', key: '3', cls: 'hot' },
      two: { label: 'Из файла', hint: 'Экспорт или книга' }, danger: { label: 'Удалить', kind: 'danger', key: 'Del' }, sub: { label: 'В группу', keyHtml: _cdI('next', 12) } }[v];
    const r = Object.assign({}, o, { on: s === 'on', cls: [o.cls, s === 'off' ? 'off' : _cdSt[s] || ''].filter(Boolean).join(' ') || undefined });
    if (s === 'off') r.attrs = { 'aria-disabled': 'true', title: _cdWhy };
    return _cdMenu(uiMenuRowHtml(r));
  },
  'List row': (v, s) => {
    const live = !['still', 'none', 'err'].includes(v);
    if (s === 'focus' || (s === 'hover' && !live) || (s === 'press' && v !== 'plate') || (s === 'on' && !['base', 'edge', 'tree'].includes(v)) || (s === 'off' && !['base', 'tree'].includes(v))) return null;
    const base = { icon: _cdSv('file'), label: 'Склеп', meta: '3:42' };
    if (v === 'base') return _cdRow(s, base);
    if (['hot', 'sel', 'play', 'lit'].includes(v)) return _cdRow(s, Object.assign({}, base, v === 'hot' || v === 'lit' ? { cls: v } : { [v]: true }));
    if (v === 'edge') return _cdRow(s, Object.assign({ edge: true }, base), 'edge');
    if (v === 'peek') return _cdRow(s, { edge: true, html: '<span class="ic">' + _cdSv('play') + '</span><span class="nm">Дождь</span><span class="mt">3:15</span>' + _cdB({ kind: 'icon', dense: true, cls: 'peek', icon: 'more' }) }, 'edge');
    if (v === 'plate') return _cdRow(s, { tag: 'button', plate: true, icon: _cdSv('file'), label: 'Храм', meta: '14' });
    if (v === 'none') return _cdRow(s, { tag: 'button', plate: true, none: true, icon: _cdSv('file'), label: 'Загрузить' });
    if (v === 'err') return _cdRow(s, { plate: true, still: true, err: true, label: 'Не прочитано' });
    if (v === 'flush' || v === 'flushOpen') return _cdRow(s, { tag: 'button', flush: true, cls: v === 'flushOpen' ? 'open' : '', html: '<span class="nm">Корзина</span><span class="mt">3</span><span class="ui-chev side"></span>' });
    if (v === 'tree') return _cdRow(s, { tree: true, attrs: { style: '--depth:1' }, html: '<span class="nw-tw"></span><span class="ic nw-ti">' + _cdSv('file') + '</span><span class="nm nw-tn">Баровия</span>' });
    if (v === 'two') return _cdRow(s, { two: true, html: '<span class="ic">' + _cdSv('search') + '</span><span class="nm">Имя и под ним отрывок заметки</span>' });
    if (v === 'still') return _cdRow(s, { still: true, html: '<span class="nm">Вход</span><span class="ui-status">Пусто</span>' });
    return _cdRow(s, Object.assign({ ink: true }, base), 'ink');
  },
  'List group heading': (v, s) => (s === 'rest' || s === 'hover' ? _cdSurf(uiRowHtml({ edge: true, head: true, cls: [v === 'lined' ? 'lined' : '', _cdSt[s]].filter(Boolean).join(' ') || undefined,
    html: '<span class="car sm-chev"></span><span class="nm">Таверна</span>' }) + uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Дождь', meta: '2:10' }), 'edge') : null),
  'Table cell': (v, s) => {
    const heads = { head: 'head', sort: 'sort', lit: 'sort lit' };
    if (heads[v]) return s === 'rest' || (s === 'hover' && v !== 'head') ? _cdHead(s, heads[v], 'Имя') : null;
    const fieldish = ['field', 'raised', 'things', 'wide', 'ruled'].includes(v);
    if (s === 'press' || s === 'off' || (s === 'focus' && !fieldish) || (s === 'on' && fieldish)) return null;
    if (s === 'focus') return _cdTab('rest', '<td class="ui-cell field cb-cell ' + v + ' st-focus"><input value="14"></td>');
    const td = {
      nm: '<td class="ui-cell nm">Огр</td>', plain: '<td class="ui-cell">Средний</td>', dim: '<td class="ui-cell dim">MM 2024</td>',
      tick: '<td class="ui-cell tick"><span class="bs-cb"></span></td>', sel: '<td class="ui-cell tick"><span class="bs-cb on"></span></td><td class="ui-cell nm">Огр</td>',
      field: '<td class="ui-cell field cb-cell"><input value="-12"></td>', raised: '<td class="ui-cell field raised cb-cell"><input value="14"></td>',
      things: '<td class="ui-cell field things cb-cell"><input value="Огр" class="cx-num">' + uiThingHtml({ kind: 'warn', label: 'Яд' }) + '</td>',
      wrap: '<td class="ui-cell wrap">' + uiThingHtml({ label: 'Удар' }) + '</td>', wide: '<td class="ui-cell field wide cb-cell"><input value="Огр-вожак"></td>',
      ruled: '<td class="ui-cell field ruled cb-cell"><input value="11"></td>', gone: '<td class="ui-cell nm">Огр</td><td class="ui-cell">11</td>',
    }[v];
    return _cdTab(s, td, v === 'sel' ? 'sel' : v === 'gone' ? 'gone' : '');
  },
  'Window header': (v) => _cdRest(_cdSurf({
    base: '<div class="ui-whead"><span class="ui-wtitle">Текст модуля</span><span class="cx-sp"></span>' + _cdB({ kind: 'icon', icon: 'x' }) + '</div>',
    tools: '<div class="ui-whead">' + _cdB({ kind: 'icon', icon: 'collapse' }) + _cdB({ kind: 'icon', icon: 'next' }) + '<span class="ui-wtitle">Баровия</span><span class="cx-sp"></span>' + _cdB({ kind: 'icon', icon: 'x' }) + '</div>',
    dock: '<div class="ui-whead dock"><span class="ui-wtitle">Музыка</span><span class="cx-sp"></span>' + _cdB({ kind: 'tertiary', dense: true, icon: 'plus', label: 'Добавить' }) + '</div>',
    list: '<div class="ui-whead list"><span class="ui-wtitle">Ваши бои</span><span class="cx-sp"></span>' + _cdB({ icon: 'plus', label: 'Новый бой' }) + '</div>',
  }[v], 'win')),
  'Window title': (v) => _cdRest(v === 'two' ? _cdSurf('<div class="ui-wbody"><div class="ui-wtitle two">Удалить бой «Засада в лесу у старой мельницы»?</div></div>', 'win') : _cdSurf('<div class="ui-whead"><span class="ui-wtitle">Корзина</span></div>', 'win')),
  'Window footer': (v) => _cdRest(_cdSurf(uiFootHtml([{ label: 'Отмена' }, v === 'dialog' ? { kind: 'danger', solid: true, label: 'Удалить' } : { kind: 'primary', label: 'Готово' }], { cls: v === 'dialog' ? 'dialog' : '' }), 'win')),
  'Section title': (v) => _cdRest(v === 'fold' ? '<div class="ui-stitle cx-flex"><span class="car sm-chev"></span><span>Встречается в</span><span class="cx-n3">3</span></div>'
    : v === 'row' ? _cdSurf('<div class="ui-stitle row">Карты</div>' + uiRowHtml({ icon: _cdSv('map'), label: 'Склеп' })) : '<span class="ui-stitle">Сетка</span>'),
  'Sub-header': (v) => _cdRest(v === 'ask' ? '<div class="ui-labelled ask"><span class="ui-sub">Какой экран — ТВ?</span>' + uiWellHtml([{ label: 'Экран 1' }, { label: 'Экран 2' }], { cls: 'need' }) + '</div>'
    : '<div class="ui-labelled"><span class="ui-sub">Тип сетки</span>' + uiWellHtml([{ icon: 'gridSquare', on: true }, { icon: 'gridHex' }]) + '</div>'),
  'Note': () => _cdRest('<span class="ui-note">Окно ТВ — на телевизор.</span>'),
  'Labelled': (v) => _cdRest(_cdSurf('<div class="ui-labelled">' + {
    well: '<span class="ui-sub">Сжимать большие карты</span>' + uiWellHtml([{ label: 'Выкл', on: true }, { label: '2K' }, { label: '4K' }]),
    field: '<span class="ui-sub">Погода</span><label class="ui-field">' + _cdI('search') + '<input value="Ливень"></label>',
    rows: '<span class="ui-sub">Показать карту на</span><div>' + uiRowHtml({ tag: 'button', plate: true, label: 'Экран 2', meta: 'Full HD' }) + '</div>',
  }[v] + '</div>', 'section')),
  'Header row': () => _cdRest(_cdSurf('<div class="ui-hrow"><span class="ui-stitle">Сетка</span><span class="cx-flex">' + _cdB({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить' }) +
    '<button class="dk-switch" role="switch" aria-checked="true"></button></span></div>', 'section')),
  'Switch row': (v) => _cdRest(_cdSurf('<div class="ui-swrow"><span>Названия комнат</span><button class="dk-switch" role="switch" aria-checked="' + (v === 'on') + '"></button></div>', 'section')),
  'Switch row label': () => _cdRest(_cdSurf('<div class="ui-swrow"><span>Свет</span><button class="dk-switch" role="switch" aria-checked="false"></button></div>', 'section')),
  'Thing': (v, s) => {
    if (v === 'add') return s === 'rest' || s === 'hover' || s === 'focus' ? '<button type="button" class="ui-thing add ' + (_cdSt[s] || '') + '">' + _cdI('plus', 12) + '</button>' : null;
    if (s !== 'rest') return null;
    if (v === 'layer') return _cdG('field', uiThingHtml({ kind: 'text layer', label: 'Щит' }));
    if (v === 'pf') return '<span class="ui-thing lift pf"><span>+12</span>' + _cdI('slash', 12) + '<span class="lo">7</span>' + _cdI('slash', 12) + '<span class="lo">2</span></span>';
    if (v === 'clip') return '<span class="cx-clip">' + uiThingHtml({ kind: 'warn', clip: true, label: 'Отравлен' }) + '</span>';
    return uiThingHtml({ base: { label: '1/4' }, warn: { kind: 'warn', label: 'Ослеплён' }, lift: { kind: 'lift', label: '+7' }, mute: { kind: 'mute', label: 'Бонус' },
      dmg: { kind: 'dmg', label: '2к6+3', attrs: { style: '--c:#d98b5f' } }, weapon: { kind: 'dmg', cls: 'weapon', label: '13', attrs: { style: '--c:#e3dfd7' } },
      recharge: { kind: 'recharge', label: '5–6' }, text: { kind: 'text', label: 'Огненный шар' }, done: { kind: 'text', done: true, label: 'Щит' },
      miss: { kind: 'text miss', label: 'Свет' } }[v]);
  },
  'Status word': (v) => _cdRest(v === 'over' ? _cdG('dark', '<span class="ui-status live over">TV</span>') : '<span class="ui-status ' + (v === 'base' ? '' : v) + '">' + { base: 'Пусто', on: 'Установлена', live: 'На ТВ' }[v] + '</span>'),
  'Picture tile': (v, s) => {
    if (v === 'live') return s === 'rest' ? '<div class="ui-tile live cx-tile"><span class="ui-status live over cx-tl">TV</span></div>' : null;
    if (s === 'hover' || s === 'press' || s === 'off') return null;
    return '<button type="button" class="ui-tile cx-tile ' + _cdCls(s) + '"></button>';
  },
  'Thing control': (v) => _cdRest(v === 'lead' ? '<span class="cx-say"><span class="ui-thing-ctl lead"><span>1/день</span></span>Дыхание огнём</span>'
    : '<span class="ui-thing-ctl' + (v === 'miss' ? ' miss' : '') + '"><span>3 уровень</span></span>'),
  'Key': (v) => _cdRest(v === 'arrow' ? '<kbd class="ui-key">' + _cdI('up', 12) + '</kbd>' : '<kbd class="ui-key"><span>Ctrl</span></kbd><kbd class="ui-key"><span>Shift+S</span></kbd>'),
  'Rail square': (v, s) => {
    if (v === 'win') return s === 'rest' || s === 'on' ? '<div class="cx-rail">' + _cdRail(s, 'win', 'Заметки') + '</div>' : null;
    return '<div class="cx-rail">' + _cdRail(s, v === 'free' ? 'free' : '', v === 'free' ? 'Бои' : 'Музыка') + '</div>';
  },
  'Popover': (v) => _cdRest('<div class="ui-pop ' + (v === 'base' ? '' : v) + '"><div class="cp-adv-head"><span class="cp-adv-title">Цвет сетки</span>' + _cdB({ kind: 'icon', icon: 'x' }) +
    '</div><div class="cp-adv-body">' + _cdB({ label: 'Сбросить' }) + '</div></div>'),
  'Toast': (v) => _cdRest({
    base: '<div class="ui-toast">' + _cdI('trash', 16) + '<span class="m">Карта в корзине</span>' + _cdB({ kind: 'accent', label: 'Вернуть' }) + _cdB({ kind: 'icon', icon: 'x' }) + '<i class="timer cx-timer"></i></div>',
    solo: '<div class="ui-toast solo">' + _cdI('info', 16) + '<span class="m">Нечего отменять</span></div>',
    callout: '<div class="ui-toast callout"><b>Откройте комнату</b><span>Нарисуйте комнату и щёлкните облако.</span>' + _cdB({ kind: 'accent', label: 'Понятно' }) + '</div>',
    bare: '<div class="ui-toast callout bare"><b>Карта без видеокарты</b><span>Всё будет работать медленно.</span>' + _cdB({ kind: 'accent', label: 'Понятно' }) + '</div>',
  }[v]),
  'TV pill': (v, s) => ({
    base: _cdTv('', _cdB({ over: true, icon: 'fullscreen', label: 'Экран' }) + _cdB({ over: true, icon: 'send', label: 'Отправить' })),
    tight: _cdTv(' tight', _cdB({ over: true, icon: 'fullscreen' }) + _cdB({ over: true, icon: 'send' })),
    solo: _cdTv('', ''),
  }[v])(s),
};
// The atoms whose drawing takes the variant and returns a drawing of the state.
for (const k of ['Window header', 'Window title', 'Window footer', 'Section title', 'Sub-header', 'Note', 'Labelled', 'Header row', 'Switch row', 'Switch row label', 'Status word', 'Thing control', 'Key', 'Popover', 'Toast']) {
  const f = CAT_DRAW_ATOMS[k];
  CAT_DRAW_ATOMS[k] = (v, s) => f(v)(s);
}

// The atoms outside the system, once each.
const CAT_DRAW_OUTSIDE = {
  Switch: () => '<button class="dk-switch" role="switch" aria-checked="true"></button><button class="dk-switch" role="switch" aria-checked="false"></button>',
  Checkbox: () => '<span class="bs-cb on"></span><span class="bs-cb"></span><button class="sm-tick" aria-label="Все"></button>',
  'Colour swatch': () => '<span class="cp-swatch" style="--c:#3d8fe0"></span><span class="cp-swatch" style="--c:#c9443a"></span>',
  Slider: () => '<input type="range" class="cp-slider cx-slider" value="40">',
  Scrollbar: () => '<div class="cx-scroll"><div></div></div>',
};

// Each molecule, as the app takes it whole.
const _cdTree = (d, label, extra = {}) => uiRowHtml(Object.assign({ tree: true, attrs: { style: '--depth:' + d },
  html: '<span class="nw-tw"></span><span class="ic nw-ti">' + _cdSv('file') + '</span><span class="nm nw-tn">' + label + '</span>' }, extra));
const _cdGlyph = '<span class="ui-pill cb-pill"><span class="ui-thing pn"><span class="px">2×</span><span>Палица</span></span><span class="ui-thing lift ph"><span>+6</span></span>' +
  '<span class="ui-thing dmg weapon" style="--c:#e3dfd7">' + _cdI('dmgBludgeoning', 12) + '<span>13</span></span></span>';
const _cdPfPill = '<span class="ui-pill wrap cb-pill"><span class="ui-thing pn"><span>Палица</span></span><span class="ui-thing lift ph pf"><span>+12</span>' + _cdI('slash', 12) +
  '<span class="lo">7</span>' + _cdI('slash', 12) + '<span class="lo">2</span></span><span class="ui-thing dmg weapon" style="--c:#e3dfd7"><span>2к10+7</span></span><span class="ui-thing warn pg"><span>Сбивание</span></span></span>';
const CAT_DRAW_MOLECULES = {
  'Window header': () => _cdSurf('<div class="ui-whead"><span class="ui-wtitle">Текст модуля<span class="sm-wcount">24</span></span><span class="cx-sp"></span>' + _cdB({ kind: 'icon', icon: 'x' }) + '</div>' +
    '<div class="ui-whead">' + _cdB({ kind: 'icon', icon: 'collapse' }) + _cdB({ kind: 'icon', icon: 'next' }) +
    '<div class="nw-crumbs"><span class="nw-crumb">Кампания</span><span class="nw-sep">' + _cdI('chev', 12) + '</span><span class="nw-crumb last">Баровия</span></div>' + _cdB({ kind: 'icon', icon: 'x' }) + '</div>', 'win'),
  'Window footer': () => _cdSurf(uiFootHtml([{ kind: 'primary', label: 'Показать на ТВ' }, { label: 'Отмена' }]), 'win'),
  'Menu': () => '<div class="ui-menu cx-m">' + uiMenuRowHtml({ label: 'Переименовать', key: 'Ctrl+R' }) + uiMenuRowHtml({ label: 'В группу', keyHtml: _cdI('next', 12) }) +
    uiMenuRowHtml({ label: 'Разгруппировать', hint: 'Сначала выберите карту в группе', disabled: true }) + '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }) + '</div>',
  'List row': () => _cdSurf(uiRowHtml({ edge: true, head: true, html: '<span class="car sm-chev"></span><span class="nm">Таверна</span><span class="cx-sp"></span>' + _cdB({ kind: 'icon', dense: true, icon: 'more' }) }) +
    uiRowHtml({ edge: true, icon: _cdSv('play'), label: 'Дождь над болотом', meta: '2:10' }) + uiRowHtml({ edge: true, play: true, icon: _cdSv('play'), label: 'Играет сейчас', meta: '5:02' }) +
    uiRowHtml({ edge: true, on: true, icon: _cdSv('play'), label: 'Найдено поиском', meta: '1:30' }), 'edge wide') +
    _cdSurf(uiRowHtml({ tree: true, still: true, cls: 'sec', html: '<span class="nw-tw"></span><span class="nm ui-stitle">Фракции</span>' }) +
      _cdTree(0, 'Кампания') + _cdTree(1, 'Баровия', { on: true }) + _cdTree(2, 'Деревня', { cls: 'lit' }) + _cdTree(2, 'Замок', { cls: 'off' }), 'wide'),
  'Table row': () => '<div class="cx-surf flat cx-wide"><table class="bs-t"><thead><tr><th class="ui-cell head tick"></th><th class="ui-cell head sort">Имя</th><th class="ui-cell head sort lit">Размер</th><th class="ui-cell head">Источник</th></tr></thead><tbody>' +
    ['', 'sel', 'open'].map((c) => '<tr class="' + c + '"><td class="ui-cell tick"><span class="bs-cb' + (c === 'sel' ? ' on' : '') + '"></span></td><td class="ui-cell nm">' + { '': 'Гоблин', sel: 'Огр', open: 'Вампир' }[c] +
      (c === 'open' ? '<span class="ui-status on bs-new">Новое</span>' : '') + '</td><td class="ui-cell">Средний</td><td class="ui-cell dim">MM 2024</td></tr>').join('') + '</tbody></table></div>' +
    '<div class="cx-grid">' + ['', 'gone'].map((g) => '<div class="cb-row side-enemy ' + g + '"><div class="ui-cell field raised ruled cb-cell num init"><input value="14"></div>' +
      '<div class="ui-cell field things ruled cb-cell name"><input value="Огр" class="cx-num">' + '<span class="cb-conds">' + uiThingHtml({ kind: 'warn', clip: true, label: 'Отравлен', cls: 'cb-chip' }) + '</span>' +
      '<button class="ui-thing add cb-addcond">' + _cdI('plus', 12) + '</button></div><div class="ui-cell field ruled cb-cell hp"><input value="-12"></div>' +
      '<div class="ui-cell field ruled cb-cell num ac"><input value="11"></div><div class="ui-cell wrap cb-cell atk"><span class="cb-atk pills">' + _cdPill + '</span></div></div>').join('') + '</div>',
  'Labelled': () => _cdSurf('<div class="ui-labelled"><span class="ui-sub">Сжимать большие карты</span>' + uiWellHtml([{ label: 'Выкл', on: true }, { label: '1080p' }, { label: '2K' }, { label: '4K' }]) + '</div>' +
    '<div class="ui-labelled"><span class="ui-sub">Погода</span><label class="ui-field">' + _cdI('search') + '<input value="Ливень"></label></div>', 'section'),
  'Dock section': () => _cdSurf('<div class="ui-hrow"><span class="ui-stitle">Сетка</span><span class="cx-flex">' + _cdB({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить' }) +
    '<button class="dk-switch" role="switch" aria-checked="true"></button></span></div><div class="ui-labelled"><span class="ui-sub">Тип</span>' + uiWellHtml([{ icon: 'gridSquare', on: true }, { icon: 'gridHex' }]) + '</div>' +
    '<div><div class="ui-swrow"><span>Названия комнат</span><button class="dk-switch" role="switch" aria-checked="true"></button></div>' +
    '<div class="ui-swrow"><span>Свет</span><button class="dk-switch" role="switch" aria-checked="false"></button></div></div>', 'section'),
  'Header row': () => _cdSurf('<div class="ui-hrow"><span class="ui-stitle">Свет</span><span class="cx-flex">' + _cdB({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить' }) +
    '<button class="dk-switch" role="switch" aria-checked="false"></button></span></div>', 'section'),
  'Over a picture': () => _cdG('dark pic', '<span class="ui-pic cx-flex">' + _cdB({ over: true, cls: 'faint', icon: 'scrub', label: 'Синхр.' }) + _cdB({ kind: 'icon', over: true, cls: 'faint', icon: 'more' }) +
    _cdB({ kind: 'icon', over: true, cls: 'faint active', icon: 'more' }) + _cdB({ kind: 'icon', over: true, cls: 'faint hot', icon: 'more' }) + _cdB({ kind: 'icon', over: true, cls: 'peek', icon: 'x' }) + '</span>'),
  'Split': () => '<div class="cx-surf flat cx-card"><div class="ui-split">' + _cdB({ kind: 'tertiary', cls: 'on-field', icon: 'plan', label: 'Комнаты' }) + _cdB({ kind: 'tertiary', cls: 'on-field', icon: 'plan', label: 'Свет' }) + '</div></div>',
  'Bar': () => '<div class="cx-surf flat">' + '<div class="ui-bar head sm-ltb"><button class="sm-tick" aria-label="Все"></button><span class="cnt">12 существ</span></div>' +
    '<div class="ui-bar head strip bc-strip"><span class="t">Копия «Гоблин»</span>' + _cdB({ label: 'Сохранить' }) + '</div>' +
    '<div class="ui-bar foot"><span class="cb-xp"><span class="w">Умеренный</span></span><span class="cb-fsp"></span>' + _cdB({ kind: 'tertiary', icon: 'dup', label: 'Копия' }) + '</div></div>',
  'List under a block': () => '<div class="cx-surf flat cx-col"><div class="mu-toprow cx-top"><label class="ui-field cx-grow">' + _cdI('search') + '<input placeholder="Найти трек"></label></div>' +
    '<div class="ui-list"><div class="mu-list">' + uiRowHtml({ edge: true, head: true, html: '<span class="car sm-chev"></span><span class="nm">Пример карты</span>' }) +
    uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Катакомбы', meta: '4:00' }) + uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Бой в подземелье', meta: '4:00' }) + '</div></div></div>',
  'Window body': () => _cdSurf('<div class="ui-wbody"><div class="ui-wtitle two">Удалить бой «Засада»?</div></div>' + uiFootHtml([{ label: 'Отмена' }, { kind: 'danger', solid: true, label: 'Удалить' }], { cls: 'dialog' }), 'win'),
  'Menu divider': () => '<div class="ui-menu cx-m">' + uiMenuRowHtml({ label: 'Копировать' }) + '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger' }) + '</div>' +
    _cdG('field strip', _cdTool('rest', '', _cdI('open', 18)) + '<span class="ui-sep v"></span>' + _cdTool('rest', '', _cdI('brush', 18))),
  'Pill': () => '<span class="cx-flex">' + _cdPill + _cdGlyph + '<span class="cb-grp"><span class="gx">2×</span>' + _cdGlyph + '</span><span class="ui-pill fb cb-pill"><span class="ui-thing pn"><span>Дыхание</span></span></span></span>' +
    '<span class="cb-atk pills cx-pf">' + _cdPfPill + '</span>',
  'Popover': () => '<div class="ui-pop"><div class="cp-adv-head"><span class="cp-adv-title">Цвет сетки</span>' + _cdB({ kind: 'icon', icon: 'x' }) + '</div><div class="cp-adv-body">' + _cdB({ label: 'Сбросить' }) + '</div></div>',
  'Add': () => _cdB({ icon: 'plus', label: 'Добавить' }),
  'Empty state': () => '<div class="cx-surf flat cx-card"><div class="ui-empty"><b>Музыки пока нет</b><span class="ui-note">Добавьте файлы.</span>' + _cdB({ icon: 'plus', label: 'Добавить' }) + '</div></div>' +
    '<div class="cx-surf flat cx-card"><div class="ui-empty lined">Существ пока нет.</div></div>',
  'Toast': () => '<div class="ui-toast">' + _cdI('trash', 16) + '<span class="m">Карта «Склеп» в корзине</span>' + _cdB({ kind: 'accent', label: 'Вернуть' }) + _cdB({ kind: 'icon', icon: 'x' }) + '<i class="timer cx-timer"></i></div>',
  'Message': () => _cdSurf('<div class="ui-message"><div class="ui-wtitle two">Компьютер не может рисовать карту</div><p>Обновите драйвер видеокарты.</p>' + _cdB({ kind: 'primary', label: 'Закрыть' }) + '</div>', 'win pad'),
  'TV pill': () => _cdTv('', _cdB({ over: true, icon: 'fullscreen', label: 'Весь экран' }) + _cdB({ over: true, icon: 'send', label: 'Отправить' }))('rest') +
    _cdG('dark', _cdB({ over: true, dense: true, label: 'Samsung TV', chevron: true })),
  'Rename in place': () => _cdG('dark', '<input class="ga-name-edit cx-plate" value="Склеп">'),
};

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_STATES, CAT_DRAW_ATOMS, CAT_DRAW_OUTSIDE, CAT_DRAW_MOLECULES };
