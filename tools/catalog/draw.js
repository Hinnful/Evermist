'use strict';
// draw.js — every atom in every sample of its record (docs/design-system/components.json) and every state, and every molecule, drawn by the
// library (src/kit/): a part of `kit` as a screen takes it, or its builder where a sample asks for a state no screen says. Hover, pressed and focus are frozen: catalog.js copies each :hover, :active and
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
// The markup of a part of the kit; `cls` is put on the part itself, for a frozen state or the catalog's own size.
const _cdK = (part, cls) => { const h = _kh(part); return cls ? h.replace(/^<([a-z]+)([^>]*?)class="/, (m, tag, more) => '<' + tag + more + 'class="' + cls + ' ') : h; };
const _cdI = (k, n) => uiIcon(k, n);
// A ground under a sample: a lit row, a grey field, a light or a dark picture.
const _cdG = (kind, html) => '<span class="cx-g ' + kind + '">' + html + '</span>';
const _cdSw = (on) => uiSwitchHtml({ on });
const _cdSurf = (html, cls = '') => '<div class="cx-surf ' + cls + '">' + html + '</div>';

// What a Pathfinder action costs, before its name; none said yet, it is dim.
const _cdCost = (s, cls, n) => (s === 'on' ? null : '<span class="cx-flex">' + _cdB(_cdOpt(s, { kind: 'tertiary', dense: true, cls, icon: uiAction(n) })) + uiNoteHtml({ kind: 'line', label: 'Удар' }) + '</span>');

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
// The fog themes in the order of Map settings, each in the colour mapSettingsPane.js hands its icon: the theme's `icon`
// token, or its `doorLight` (src/fog/themes/).
const _CD_FOGS = [['cloud', 'rgb(205,210,245)'], ['drops', 'var(--r-text)'], ['flask', 'rgb(140,255,70)'], ['icicles', 'rgb(215,240,255)'], ['fire', 'rgb(255,150,40)']];
const _cdTool = (s, o) => uiToolHtml(Object.assign({}, o, { icon: o.icon && _cdI(o.icon, 18), on: s === 'on', disabled: s === 'off' && _cdWhy, cls: [o.cls, s === 'on' ? '' : _cdSt[s]].filter(Boolean).join(' ') }));
const _cdChev = uiToolHtml({ kind: 'chev' });
const _cdCrumbs = (a, last) => uiCrumbsHtml([{ label: a, press: {} }, { kind: 'last', label: last }]);
const _cdSv = (k) => _cdI(k, 12);
const _cdMenu = (rows) => uiMenuHtml({ cls: 'cx-menu', rows });
const _cdRow = (s, o, cls = '') => _cdSurf(uiRowHtml(Object.assign({}, o, { on: o.on || s === 'on', cls: [o.cls, s === 'off' ? 'off' : _cdSt[s] || ''].filter(Boolean).join(' ') || undefined })), cls);
const _cdTd = (kind, words) => uiCellHtml({ tag: 'td', kind, words: true, html: words });
const _cdTab = (s, td, trCls = '') => '<table class="cx-tab bs-t"><tbody><tr class="' + [trCls, s === 'on' ? 'open' : _cdSt[s] || ''].filter(Boolean).join(' ') + '">' + td + '</tr></tbody></table>';
const _cdHeads = [['tick'], ['sort', 'Имя'], ['sort lit', 'Размер'], ['', 'Источник']].map(([c, w]) => uiCellHtml({ tag: 'th', kind: 'head', cls: c || undefined, html: w })).join('');
const _cdHead = (s, cls, w) => '<table class="cx-tab bs-t"><thead><tr>' + uiCellHtml({ tag: 'th', kind: 'head', cls: cls + ' ' + (_cdSt[s] || ''), html: w }) + '</tr></thead></table>';
// A pop-out and a toast, whole.
const _cdPop = (kind) => uiPopHtml({ kind, title: 'Цвет сетки', close: { title: undefined }, body: uiBodyHtml({ html: _cdB({ label: 'Сбросить' }) }), attrs: { hidden: false } });
const _cdToast = uiToastHtml({ icon: 'trash', label: 'Карта «Склеп» в корзине', action: { label: 'Вернуть' }, close: {} }).replace(/<\/div>$/, '<i class="timer cx-timer"></i></div>');
const _cdRest = (html) => (s) => (s === 'rest' ? html : null);
const _cdRail = (s, cls, label) => uiRailHtml({ icon: 'beast', label, cls: [cls, _cdCls(s, 'active')].filter(Boolean), disabled: s === 'off' && _cdWhy });
const _cdHit = (label) => ({ kind: 'lift', label }), _cdDmg = (label, icon, c = '#d98b5f') => ({ kind: 'dmg', icon: icon && _cdI(icon, 12), label, attrs: { style: '--c:' + c } });
const _cdTimes = (n, name) => ({ inner: '<span class="mt">' + n + '×</span><span>' + name + '</span>' });
const _cdPill = uiPillHtml([{ kind: 'mute', label: 'Бонус' }, _cdTimes(2, 'Когти'), _cdHit('+5'), _cdDmg('2к6+3')]);
// A Pathfinder strike's three to-hits.
const _cdHits = { kind: 'lift pf', inner: ['+12', '7', '2'].map((n, i) => '<span' + (i ? ' class="lo"' : '') + '>' + n + '</span>').join(_cdI('slash', 12)) };

// What an attack says in the fight table, its texts of two sizes in one pill: a bonus action's own segment first, and a Multiattack
// with how many times.
const _cdAttack = (o) => uiPillHtml([o.bonus && { kind: 'mute', label: 'Бонус' }, o.x ? _cdTimes(o.x, o.name) : { label: o.name }, _cdHit(o.hit), _cdDmg(o.dmg, 'dmgSlashing')], { wrap: true });
const _cdAttacks = () => uiPillsHtml(_cdAttack({ bonus: true, name: 'Скрытный удар', hit: '+5', dmg: '1к6+3' }) + _cdAttack({ name: 'Когти', hit: '+5', dmg: '2к6+3' })) +
  uiPillsHtml(_cdAttack({ x: 2, name: 'Скимитар', hit: '+4', dmg: '1к6+2' }) + _cdAttack({ name: 'Укус', hit: '+4', dmg: '1к4+2' }), { frame: true, n: 2 });
// A row of the fight table (cellTable.js): Init, Name with a condition and the add square, HP, AC, the attacks. `gone`: defeated.
const _cdFightRow = (gone) => _ctRowHtml({ key: 'ogre', side: 'enemy', struck: gone, cells: [{ key: 'init', kind: 'raised', centre: true, value: '14' },
  { key: 'name', value: 'Огр', things: [{ label: 'Отравлен' }], add: { act: 'add' } }, { key: 'hp', value: '-12' }, { key: 'ac', centre: true, value: '11' }, { key: 'attacks', pills: _kn(_cdPill) }] });
const _cdAdd = (s) => uiThingHtml({ kind: 'add', tag: 'button', icon: _cdI('plus', 12), cls: _cdSt[s] });
// A search's row with the keys on it: a name, a status word and what Enter does, on one line.
const _cdFoundRow = () => _cdSurf(uiRowHtml({ cls: 'hot', found: true, lines: true, icon: _cdSv('map'), label: 'Склеп', status: { kind: 'on', label: 'На ТВ' }, act: 'Открыть' }), 'cx-wide');

// The track that sounds in Music's list (src/ui/music.js), as it stands and while its name is typed: the bars, the name, how long.
const _cdPlaying = () => _cdSurf(['', uiFieldHtml({ kind: 'name', value: 'Катакомбы' })].map((typed) => {
  const row = uiRowHtml({ edge: true, play: true, icon: uiLevelHtml(), label: 'Катакомбы', meta: '4:00', end: _cdB({ kind: 'icon', dense: true, icon: 'more' }) });
  return typed ? row.replace(/<span class="nm"[^>]*>.*?<\/span>/, typed) : row;
}).join(''), 'edge wide');

// Each atom: a function of (variant, state) for every sample of its record.
const CAT_DRAW_ATOMS = {
  'Primary button': _cdTier('primary', { large: (s) => _cdB(_cdOpt(s, { kind: 'primary', large: true, label: 'Показать на ТВ' })) }),
  'Secondary button': _cdTier(undefined, {
    layer: (s) => (s === 'on' ? null : _cdG('lit', _cdB(_cdOpt(s, { layer: true, icon: 'reset', label: 'Сбросить' })))),
    round: (s) => (s === 'on' ? null : ['round play', 'round'].map((cls, i) => _cdB(_cdOpt(s, { kind: cls, icon: _cdI(i ? 'stop' : 'play', i ? 14 : 16) })).replace(' icon-only', '')).join('')),
    overLight: (s) => _cdG('snow', _cdB(_cdOpt(s, { over: true, icon: 'scrub', label: 'Синхр.' }))),
    overDark: (s) => _cdG('dark', _cdB(_cdOpt(s, { over: true, icon: 'scrub', label: 'Синхр.' }))),
    second: (s) => _cdG('dark', _cdB(_cdOpt(s, { over: true, label: 'Слева' })).replace('</button>', '<span class="mt">Склеп</span></button>')),
  }),
  'Tertiary button': _cdTier('tertiary', {
    accent: (s) => (s === 'on' ? null : _cdB(_cdOpt(s, { kind: 'accent', label: 'Вернуть' }))),
    inline: (s) => _cdCost(s, 'inline', '2'),
    none: (s) => _cdCost(s, 'inline none', '1'),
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
    if (v === 'own') return uiWellHtml(_CD_FOGS.map(([icon, c], i) => _cdOpt(i ? 'rest' : s, { icon, cls: 'own', attrs: { style: '--c:' + c } })));
    if (v === 'enemy') return _cdItem({ label: 'Враг', attrs: { 'data-side': 'enemy' } }, { label: 'Союзник', attrs: { 'data-side': 'ally' } }, {}, s);
    if (v === 'ally') return _cdItem({ label: 'Союзник', attrs: { 'data-side': 'ally' } }, { label: 'Враг', attrs: { 'data-side': 'enemy' } }, {}, s);
    return _cdItem({ label: 'Да' }, { label: 'Нет' }, { dense: true }, s);
  },
  'Tool': (v, s) => {
    if (v === 'labeled') return _cdTool(s, { kind: 'labeled', icon: 'plan', label: 'Комната' });
    if (v === 'list') return _cdTool(s, { kind: 'labeled', icon: 'polygon', label: 'Комната', chevron: true });
    if (v === 'chev') return _cdTool(s, { kind: 'chev' });
    if (v === 'open') return s === 'on' ? null : _cdTool(s, { cls: 'open', icon: 'brush' });
    return _cdTool(s, { icon: 'brush' });
  },
  'Field': (v, s) => {
    const live = { pick: 1, select: 1, title: 1 };
    if (s === 'press' || s === 'on' || (s === 'hover' && !live[v]) || (s === 'off' && v !== 'off') || (s === 'focus' && v === 'off')) return null;
    // Drawn by the builders the app calls; the frozen state is a class of the field.
    const f = (o, cls = 'cx-w') => uiFieldHtml(Object.assign({}, o, { cls: [cls, _cdSt[s]].filter(Boolean).join(' ') }));
    if (v === 'icon') return f({ icon: 'search', value: 'Гоблин' });
    if (v === 'input') return f({ value: 'Огонь' });
    if (v === 'empty') return f({ ph: 'Найти' });
    if (v === 'unit') return f({ pre: 'Ш', value: '100', unit: '%' }, 'cx-n');
    if (v === 'number') return _cdK(kit.sizeField({ value: '20', unit: 'фт' }), _cdSt[s]);
    if (v === 'code') return '<span class="ui-field cx-w ' + (_cdSt[s] || '') + '">' + uiSwatchHtml({ sample: true, c: '#ff8800' }) + '<span class="ui-picker-code"><span class="ui-unit">#</span><input value="FF8800"></span><i class="ui-sep v"></i><input class="ui-picker-num" value="25"><span class="ui-unit">%</span></span>';
    if (v === 'name') return f({ kind: 'name', value: 'Катакомбы' });
    if (v === 'off') return _cdK(kit.sizeField({ value: null, hand: 'Вручную', off: s === 'off' ? _cdWhy : 'Размер берётся с карты' }));
    if (v === 'pick') return _cdK(kit.pick({ icon: kit.icon('plan'), value: 'Яд' }), _cdSt[s]);
    if (v === 'select') return uiSelectHtml({ options: [['0', 'От 0'], ['1', '1/2']] }).replace('class="', 'class="cx-w ' + (_cdSt[s] || '') + ' ');
    if (v === 'large') return f({ kind: 'large', icon: _cdI('search', 16), ph: 'Искать' });
    if (v === 'float') return f({ kind: 'float', value: '12', unit: 'фт' }, 'cx-n');
    if (v === 'part') return f({ kind: 'float part', icon: 'cornerOne', value: '12' }, 'cx-n');
    if (v === 'need') return f({ need: true }, 'cx-n');
    return f({ kind: 'title', value: 'Склеп' });
  },
  'Long text': (v, s) => {
    if (s === 'press' || s === 'on' || (s === 'hover' && v !== 'bare')) return null;
    const t = uiTextHtml({ bare: v === 'bare', cls: 'cx-text ' + (_cdSt[s] || ''), ph: v === 'empty' ? 'Что здесь, что видит партия' : undefined,
      attrs: { contenteditable: s === 'off' ? 'false' : 'plaintext-only' } });
    return v === 'empty' ? t : t.replace('></div>', '>Дверь заперта. Ключ у хозяина таверны.</div>');
  },
  'Editable text': (v, s) => {
    if (s === 'press' || s === 'on' || s === 'off') return null;
    const e = uiEditHtml({ value: v === 'empty' ? '' : { value: '30 футов', card: '15', long: 'Маленький и злой, живёт в пещерах и ворует кур.' }[v], ph: 'Размер, тип', long: v === 'long', cls: _cdSt[s] });
    return v === 'card' ? '<span class="cx-g field cx-card-edit">' + e + '</span>' : '<p class="cx-edit">' + (v === 'long' ? '' : 'Скорость: ') + e + '</p>';
  },
  'Number stepper': (v, s) => (s === 'rest' || s === 'focus' ? '<div class="cx-step">' + _cdK(kit.stepper({ value: '70', unit: 'пикс' }), _cdSt[s]) + '</div>' : null),
  'Menu': (v, s) => {
    if (s !== 'rest') return null;
    const m = (rows, kind) => uiMenuHtml({ kind, cls: 'cx-m', rows });
    if (v === 'ticks') return m(uiMenuRowHtml({ label: 'Многоугольник', icon: 'polygon', key: 'P', on: true }) + uiMenuRowHtml({ label: 'Прямоугольник', icon: 'rect', key: 'R', cls: 'hot' }) +
      uiSepHtml() + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }));
    if (v === 'two') return m(uiMenuRowHtml({ label: 'Вставить ссылки', hint: 'Страницы с любого сайта' }) + uiMenuRowHtml({ label: 'Из файла', hint: 'Экспорт или книга PDF', cls: 'hot' }));
    if (v === 'plain') return m(uiMenuRowHtml({ label: 'Гоблин', key: '12' }) + uiMenuRowHtml({ label: 'Огр', key: '3' }) + uiMenuRowHtml({ label: 'Новый бой', icon: 'plus' }));
    if (v === 'flush') return uiMenuHtml({ kind: 'flush', cls: 'cx-m', head: uiSubHtml({ label: 'Размещено 31 из 88' }), rows: uiMenuRowHtml({ num: '1.', label: 'Зал' }) + uiMenuRowHtml({ num: '2.', label: 'Склеп' }),
      foot: uiMenuRowHtml({ label: 'Заменить текст' }) });
    return m(uiMenuRowHtml({ label: 'Ливень', on: true }) + uiMenuRowHtml({ label: 'Снег' }), 'tint');
  },
  'Menu row': (v, s) => {
    if (s === 'press') return null;
    const o = { name: { label: 'Переименовать' }, iconKey: { label: 'Конус', icon: 'cone', key: 'C' }, hot: { label: 'Огр', key: '3', cls: 'hot' },
      two: { label: 'Из файла', hint: 'Экспорт или книга' }, danger: { label: 'Удалить', kind: 'danger', key: 'Del' }, sub: { label: 'В группу', keyHtml: _cdI('next', 12) }, num: { num: '12.', label: 'Склеп' }, hue: { kind: 'hue', label: 'Огонь', icon: '<span class="ui-ic" style="--c:#ff8a4c">' + _cdI('flame', 16) + '</span>' }, used: { num: '13.', label: 'Крипта', used: 'Уже на карте' } }[v];
    const r = Object.assign({}, o, { on: s === 'on', cls: [o.cls, s === 'off' ? 'off' : _cdSt[s] || ''].filter(Boolean).join(' ') || undefined });
    if (s === 'off') r.attrs = { 'aria-disabled': 'true', title: _cdWhy };
    return _cdMenu(uiMenuRowHtml(r));
  },
  'Tooltip': (v, s) => _cdRest(v === 'rule' ? uiTipHtml({ kind: 'rule', title: 'Отравленный', kindWord: 'Состояние', html: '<p>Помеха на броски атаки.</p><p>Помеха на проверки характеристик.</p>' })
    : uiTipHtml({ title: 'Страд', kindWord: 'Монстр', label: 'Хозяин замка, знает о партии всё.' }))(s),
  'List row': (v, s) => {
    const live = !['still', 'none', 'err'].includes(v);
    if (s === 'focus' || (s === 'hover' && !live) || (s === 'press' && v !== 'plate') || (s === 'on' && !['base', 'edge', 'tree'].includes(v)) || (s === 'off' && !['base', 'tree'].includes(v))) return null;
    const base = { icon: _cdSv('file'), label: 'Склеп', meta: '3:42' };
    if (v === 'base') return _cdRow(s, base);
    if (['hot', 'sel', 'play', 'lit'].includes(v)) return _cdRow(s, Object.assign({}, base, v === 'hot' || v === 'lit' ? { cls: v } : { [v]: true }));
    if (v === 'edge') return _cdRow(s, Object.assign({ edge: true }, base), 'edge');
    if (v === 'peek') return _cdRow(s, { edge: true, html: '<span class="ic">' + _cdSv('play') + '</span><span class="nm">Дождь</span><span class="mt">3:15</span>' + _cdB({ kind: 'icon', dense: true, cls: 'peek', icon: 'more' }) }, 'edge');
    if (v === 'plate') return _cdRow(s, { tag: 'button', plate: true, icon: _cdSv('file'), label: 'Храм', meta: '14' });
    if (v === 'none') return _cdRow(s, { edge: true, still: true, none: true, label: 'Перетащите сюда' }, 'edge');
    if (v === 'err') return _cdRow(s, { plate: true, still: true, err: true, label: 'Не прочитано' });
    if (v === 'flush' || v === 'flushOpen') return _cdRow(s, { tag: 'button', flush: true, cls: v === 'flushOpen' ? 'open' : '', label: 'Корзина', meta: '3', end: uiChevHtml({ side: true }) });
    if (v === 'tree') return _cdRow(s, { tree: true, attrs: { style: '--depth:1' }, tog: 'k', open: true, icon: _cdSv('file'), label: 'Баровия' });
    if (v === 'two') return _cdRow(s, { two: true, html: '<span class="ic">' + _cdSv('search') + '</span><span class="nm">Имя и под ним отрывок заметки</span>' });
    if (v === 'found') return s !== 'rest' ? null : _cdSurf(['', 'hot'].map((cls) => uiRowHtml({ cls, found: true, lines: true, two: true, pic: '', nmHtml: '<b>Склеп</b> Страда', status: { kind: 'live', label: 'На ТВ' }, meta: 'Баровия',
      sub: 'за алтарём спрятан <b>склеп</b>', act: 'Открыть карту' })).join('') + uiRowHtml({ found: true, lines: true, icon: _cdSv('file'), label: 'Склеп', meta: 'Баровия' }), 'cx-wide');
    if (v === 'warn') return s !== 'rest' ? null : _cdRow(s, { still: true, warn: true, icon: 'warn', label: '2 карты не прочитаны', end: _cdB({ kind: 'link', label: 'Ещё раз' }) }, 'wide');
    if (v === 'still') return _cdRow(s, { still: true, num: '12', label: 'Вход', status: { label: 'Пусто' } }, 'wide');
    return _cdRow(s, Object.assign({ ink: true }, base), 'ink');
  },
  'List group heading': (v, s) => (s === 'rest' || s === 'hover' ? _cdSurf(uiRowHtml({ edge: true, head: true, cls: _cdSt[s] || undefined,
    fold: true, label: 'Таверна' }) + uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Дождь', meta: '2:10' }), 'edge') : null),
  'Table cell': (v, s) => {
    const heads = { head: 'head', sort: 'sort', lit: 'sort lit' };
    if (heads[v]) return s === 'rest' || (s === 'hover' && v !== 'head') ? _cdHead(s, heads[v], 'Имя') : null;
    const fieldish = ['field', 'num', 'calc', 'sample', 'raised', 'things', 'wide'].includes(v);
    if (s === 'press' || s === 'off' || (s === 'focus' && !fieldish) || (s === 'on' && fieldish)) return null;
    const cell = (kind, o) => uiCellHtml(Object.assign({ tag: 'td', kind }, o)), typed = (kind, value, o = {}) => cell('field ' + kind, Object.assign({ input: { value } }, o));
    if (s === 'focus') return _cdTab('rest', typed(v === 'field' ? '' : v, '14', { cls: 'st-focus' }));
    const td = {
      nm: _cdTd('nm', 'Огр'), plain: _cdTd('', 'Средний'), dim: _cdTd('dim', 'MM 2024'), tick: cell('tick', { html: uiTickHtml({}) }), sel: cell('tick', { html: uiTickHtml({ on: true }) }) + _cdTd('nm', 'Огр'),
      field: typed('', '-12'), num: typed('num', '14'), calc: typed('calc', '-4 -9', { before: '<span class="max">22</span>', html: '<span class="sum">' + _cdI('equals') + '<span>9</span></span>' }),
      sample: cell('field', { input: { ph: '-12 урон', state: 'sample' } }), raised: typed('raised', '14'), wide: typed('wide', 'Огр-вожак'),
      things: typed('things', 'Огр', { input: { value: 'Огр', state: 'cx-num' }, html: uiThingHtml({ kind: 'warn', label: 'Яд' }) }), wrap: cell('wrap', { html: uiThingHtml({ label: 'Удар' }) }),
      found: uiCellHtml({ tag: 'td', kind: 'nm found', html: 'Огр' + uiNoteHtml({ tag: 'div', html: '…бьёт <b>палиц</b>ей и ревёт…' }) }), gone: _cdTd('nm', 'Огр') + _cdTd('', '11'),
    }[v];
    return _cdTab(s, td, v === 'sel' ? 'sel' : v === 'gone' ? 'gone' : '');
  },
  'Window header': (v) => _cdRest(_cdSurf({
    base: uiHeadHtml({ title: 'Текст модуля', close: { title: undefined } }),
    tools: uiHeadHtml({ html: _cdB({ kind: 'icon', icon: 'collapse' }) + _cdB({ kind: 'icon', icon: 'next' }) + uiTitleHtml({ label: 'Баровия' }) + _cdB({ kind: 'icon', icon: 'x' }) }),
    dock: uiHeadHtml({ kind: 'dock', title: 'Музыка', end: _cdB({ kind: 'tertiary', dense: true, icon: 'plus', label: 'Добавить' }) }),
    list: uiHeadHtml({ kind: 'list', title: 'Ваши бои', end: _cdB({ icon: 'plus', label: 'Новый бой' }) }),
  }[v], 'win')),
  'Window title': (v) => _cdRest(v === 'two' ? _cdSurf(uiBodyHtml({ html: uiTitleHtml({ kind: 'two', tag: 'div', label: 'Удалить бой «Засада в лесу у старой мельницы»?' }) }), 'win') : _cdSurf(uiHeadHtml({ title: 'Корзина' }), 'win')),
  'Window footer': (v) => _cdRest(_cdSurf(uiFootHtml([{ label: 'Отмена' }, v === 'dialog' ? { kind: 'danger', solid: true, label: 'Удалить' } : { kind: 'primary', label: 'Готово' }], { cls: v === 'dialog' ? 'dialog' : '' }), 'win')),
  'Section title': (v) => _cdRest(v === 'sideEnemy' || v === 'sideAlly' ? uiSectionHtml({ kind: v === 'sideAlly' ? 'side-ally' : 'side-enemy', label: v === 'sideAlly' ? 'Страж' : 'Гоблин' }) : v === 'fold' ? uiSectionHtml({ tag: 'div', fold: true, label: 'Встречается в', count: 3 })
    : v === 'row' ? _cdSurf(uiSectionHtml({ tag: 'div', kind: 'row', label: 'Карты' }) + uiRowHtml({ icon: _cdSv('map'), label: 'Склеп' })) : uiSectionHtml({ label: 'Сетка' })),
  'Sub-header': (v) => _cdRest(v === 'ask' ? uiLabelledHtml({ cls: 'ask', label: 'Какой экран — ТВ?', html: uiWellHtml([{ label: 'Экран 1' }, { label: 'Экран 2' }], { cls: 'need' }) })
    : uiLabelledHtml({ label: 'Тип сетки', html: uiWellHtml([{ icon: 'gridSquare', on: true }, { icon: 'gridHex' }]) })),
  'Note': (v) => _cdRest(uiNoteHtml({ kind: v === 'base' ? '' : v, label: { base: 'Окно ТВ — на телевизор.', read: 'Бой уйдёт в корзину на 30 дней.', err: 'Этот файл не прочитать.', line: 'Хранится 30 дней' }[v] })),
  'Labelled': (v) => _cdRest(_cdSurf(uiLabelledHtml({
    well: { label: 'Сжимать большие карты', html: uiWellHtml([{ label: 'Выкл', on: true }, { label: '2K' }, { label: '4K' }]) },
    field: { label: 'Погода', html: uiSearchHtml({ value: 'Ливень' }) },
    rows: { label: 'Показать карту на', html: '<div>' + uiRowHtml({ tag: 'button', plate: true, label: 'Экран 2', meta: 'Full HD' }) + '</div>' },
  }[v]), 'section')),
  'Header row': () => _cdRest(_cdSurf(uiHrowHtml({ title: 'Сетка', end: _cdB({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить' }) + _cdSw(true) }), 'section')),
  'Switch row': (v) => _cdRest(_cdSurf(uiSwitchRowHtml({ label: 'Названия комнат', on: v === 'on' }), 'section')),
  'Switch row label': () => _cdRest(_cdSurf(uiSwitchRowHtml({ label: 'Свет' }), 'section')),
  'Thing': (v, s) => {
    if (v === 'add') return s === 'rest' || s === 'hover' || s === 'focus' ? _cdAdd(s) : null;
    if (s !== 'rest') return null;
    if (v === 'pf') return uiThingHtml(_cdHits);
    if (v === 'clip') return '<span class="cx-clip">' + uiThingHtml({ kind: 'warn', clip: true, label: 'Отравлен' }) + '</span>';
    return uiThingHtml({ base: { label: '1/4' }, warn: { kind: 'warn', label: 'Ослеплён' }, lift: { kind: 'lift', label: '+7' }, mute: { kind: 'mute', label: 'Бонус' },
      dmg: { kind: 'dmg', label: '2к6+3', attrs: { style: '--c:#d98b5f' } },
      recharge: { kind: 'recharge', label: '5–6' }, text: { kind: 'text', label: 'Нежить' } }[v]);
  },
  'Status word': (v) => _cdRest(v === 'over' ? _cdG('dark', uiStatusHtml({ kind: 'live over', label: 'TV' })) : uiStatusHtml({ kind: v === 'base' ? '' : v, label: { base: 'Пусто', on: 'Установлена', live: 'На ТВ' }[v] })),
  'Picture tile': (v, s) => {
    if (v === 'live') return s === 'rest' ? uiTileHtml({ live: true, cls: 'cx-tile', html: uiStatusHtml({ kind: 'live over', cls: 'cx-tl', label: 'TV' }) }) : null;
    if (s === 'hover' || s === 'press' || s === 'off') return null;
    return uiTileHtml({ tag: 'button', cls: ['cx-tile', _cdCls(s)] });
  },
  'Thing control': (v) => _cdRest({ base: uiCtlHtml({ what: '3 уровень', label: '3', gems: { n: 3, spent: 1 } }), out: uiCtlHtml({ what: '5 уровень', label: '5', gems: { n: 2, spent: 2 } }),
    ability: _cdSurf('<p><b>Дыхание огнём</b> ' + uiCtlHtml({ what: 'Дыхание огнём', label: '1/день', gems: { n: 1 } }) + ' Конус 15 футов.</p>', 'section'),
    bare: _cdSurf('<p>Панцирь держит ' + uiCtlHtml({ what: 'Панцирь', gems: { n: 4, spent: 1 } }) + ' попадания.</p>', 'section') }[v]),
  'Key': (v) => _cdRest(v === 'arrow' ? uiKeyHtml({ icon: 'up' }) : uiKeyHtml({ label: 'Ctrl' }) + uiKeyHtml({ label: 'Shift+S' })),
  'Rail square': (v, s) => {
    if (v === 'win') return s === 'rest' ? '<div class="cx-rail">' + _cdRail(s, 'win', 'Заметки') + '</div>' : null;
    return '<div class="cx-rail">' + _cdRail(s, '', 'Музыка') + '</div>';
  },
  'Popover': (v) => _cdRest(_cdPop(v === 'wide' ? 'wide' : '')),
  'Toast': (v) => _cdRest(v === 'base' ? _cdToast : v === 'solo' ? uiToastHtml({ kind: 'solo', icon: 'info', label: 'Нечего отменять' })
    : uiToastHtml(Object.assign({ action: { label: 'Понятно' } }, v === 'plain' ? { title: 'Карта без видеокарты', label: 'Всё будет работать медленно.' } : { kind: v, title: 'Откройте комнату', label: 'Нарисуйте комнату и щёлкните облако.' }))),
  'Window': (v) => _cdRest('<div class="cx-win">' + uiWinHtml({ kind: v, title: { 'w-s': 'Вопрос', 'w-m': 'Список', 'w-l': 'Справка', free: 'Свободное' }[v], close: { title: undefined }, body: uiNoteHtml({ label: 'Тело окна.' }) }) + '</div>'),
  'Veil': () => _cdRest('<div class="cx-veil"><div class="ui-veil"></div></div>'),
  'Side list': (v) => _cdRest('<div class="cx-surf flat cx-side">' + uiSideHtml({ cls: v === 'whole' ? 'whole' : '', head: { title: 'Заметки' }, find: uiSearchHtml({ ph: 'Найти' }), rows: uiRowHtml({ label: 'Таверна' }), edge: {} }) + '</div>'),
  'Resize handle': (v, s) => (s === 'rest' || s === 'hover' ? '<div class="cx-surf flat cx-edge">' + uiEdgeHtml({ kind: { right: undefined, left: 'left', bottom: 'in bottom', corner: 'in corner', col: 'col', split: 'split' }[v], cls: s === 'hover' ? 'drag' : '' }) + '</div>' : null),
};
// The common controls: their own builders, hover and focus frozen on the box. A state is a variant of theirs.
const _cdPicker = (cls = '') => uiPickerHtml({ label: 'Цвет', hue: { value: 28 }, alpha: { value: 60 }, code: { value: 'FF7700' } })
  .replace('<div class="ui-picker"', '<div class="ui-picker cx-picker" style="--hue:hsl(28 100% 50%);--x:100;--y:0;--c:#ff7700"').replace('ui-picker-area', 'ui-picker-area ' + cls);
Object.assign(CAT_DRAW_ATOMS, {
  'Switch': (v, s) => (s === 'on' || s === 'press' ? null : uiSwitchHtml({ on: v === 'on', disabled: s === 'off' && _cdWhy }).replace('ui-switch', 'ui-switch ' + (_cdSt[s] || ''))),
  'Checkbox': (v, s) => {
    if (s === 'on' || s === 'press' || s === 'hover' || (s !== 'rest' && ['done', 'mark'].includes(v))) return null;
    if (v === 'mark') return _cdMenu(uiMenuRowHtml({ check: false, icon: uiTickHtml({ on: true, mark: true }), label: 'Дракон', key: '12' }));
    return uiTickHtml({ on: { empty: false, on: true }[v] === undefined ? v : v === 'on', disabled: s === 'off' && _cdWhy }).replace('ui-tick', 'ui-tick ' + (_cdSt[s] || ''));
  },
  'Slider': (v, s) => {
    if (!['rest', 'off', 'focus'].includes(s)) return null;
    const h = uiSliderHtml({ value: 40, kind: v === 'base' ? undefined : v, disabled: s === 'off' && _cdWhy }).replace('<input', '<input class="' + (_cdSt[s] || '') + '"');
    return '<span class="cx-slider"' + (v === 'alpha' ? ' style="--c:#d9574a"' : '') + '>' + h + '</span>';
  },
  'Colour swatch': (v, s) => {
    if (s === 'press' || s === 'hover' || (v === 'sample' && s !== 'rest')) return null;
    return uiSwatchHtml({ c: v === 'any' ? undefined : v === 'dark' ? '#000000' : '#d9574a', any: v === 'any', sample: v === 'sample', on: s === 'on', disabled: s === 'off' && _cdWhy }).replace('ui-swatch', 'ui-swatch ' + (_cdSt[s] || ''));
  },
  'Colour picker': (v, s) => (s === 'rest' ? _cdPicker() : s === 'focus' ? _cdPicker('st-focus') : null),
  'Progress': (v, s) => (s === 'rest' ? '<span class="cx-slider">' + uiProgressHtml({ at: v === 'base' ? 60 : 'wait', kind: v === 'line' ? 'line' : undefined }) + '</span>' : null),
  'Scrollbar': (v, s) => (s === 'rest' ? '<div class="cx-scroll"' + (v === 'bare' ? ' data-nobar' : '') + '><div></div></div>' : null),
});
// The atoms whose drawing takes the variant and returns a drawing of the state.
for (const k of ['Window header', 'Window title', 'Window footer', 'Section title', 'Sub-header', 'Note', 'Labelled', 'Header row', 'Switch row', 'Switch row label', 'Status word', 'Thing control', 'Key', 'Popover', 'Toast', 'Window', 'Veil', 'Side list']) {
  const f = CAT_DRAW_ATOMS[k];
  CAT_DRAW_ATOMS[k] = (v, s) => f(v)(s);
}

// Each molecule, as the app takes it whole.
const _cdTree = (d, label, extra = {}) => uiRowHtml(Object.assign({ tree: true, attrs: { style: '--depth:' + d },
  tog: '', icon: _cdSv('file'), label }, extra));
const _cdGlyph = uiPillHtml([_cdTimes(2, 'Палица'), _cdHit('+6'), _cdDmg('13', 'dmgBludgeoning', '#e3dfd7')]);
// Too narrow for one line; its corners are written where it is measured (uiPillFit).
const _cdPfPill = uiPillHtml([{ label: 'Палица' }, _cdHits, _cdDmg('2к10+7', '', '#e3dfd7'), { kind: 'warn', label: 'Сбивание' }], { wrap: true, cls: 'rows' });
// A release in What's new (changelog.js): a card that opens onto what it says.
const _cdRelease = (open, num, label) => uiCardHtml({ kind: open ? 'fold open' : 'fold', html: uiRowHtml({ tag: 'button', num, numCls: 'strong', label, nmCls: 'n', fold: open, foldEnd: true, meta: '24 дек.' }) +
  (open ? '<div class="ui-told">' + uiNoteHtml({ tag: 'div', kind: 'read', label: 'Надпись «На ТВ» стоит рядом с миникартой.' }) + '</div>' : '') });
// The players' round button.
const _cdRound = (icon) => _cdB({ kind: 'round play', icon: _cdI(icon, 16) }).replace(' icon-only', '');
const CAT_DRAW_MOLECULES = {
  'Window': () => '<div class="cx-win">' + uiWinHtml({ kind: 'w-s', title: 'Текст модуля', close: { title: undefined }, body: uiNoteHtml({ label: 'Текст ещё не загружен.' }), foot: { buttons: [{ label: 'Отмена' }, { kind: 'primary', label: 'Выбрать файл' }] } }) + '</div>',
  'Side list': () => CAT_DRAW_ATOMS['Side list']('base', 'rest'),
  'Free window': () => _cdSurf(uiHeadHtml({ html: _cdB({ kind: 'icon', icon: 'back' }) + _cdB({ kind: 'icon', icon: 'next' }) + _cdCrumbs('Заметки', 'Таверна') + _cdB({ kind: 'icon', icon: 'x' }) }) +
    uiBodyHtml({ kind: 'blocks', html: uiSectionHtml({ label: 'Таверна' }) + '<span class="cx-say">Хозяин знает, где погреб.</span>' }), 'win'),
  'Window header': () => _cdSurf(uiHeadHtml({ title: { html: 'Текст модуля<span class="mt">24</span>' }, close: { title: undefined } }) +
    uiHeadHtml({ html: _cdB({ kind: 'icon', icon: 'collapse' }) + _cdB({ kind: 'icon', icon: 'next' }) + _cdCrumbs('Кампания', 'Баровия') + _cdB({ kind: 'icon', icon: 'x' }) }), 'win'),
  'Window footer': () => _cdSurf(uiFootHtml([{ kind: 'primary', label: 'Показать на ТВ' }, { label: 'Отмена' }]), 'win'),
  'Menu': () => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Переименовать', key: 'Ctrl+R' }) + uiMenuRowHtml({ label: 'В группу', keyHtml: _cdI('next', 12) }) +
    uiMenuRowHtml({ label: 'Разгруппировать', hint: 'Сначала выберите карту в группе', disabled: true }) + uiSepHtml() + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }) }),
  'List row': () => _cdSurf(uiRowHtml({ edge: true, head: true, fold: true, label: 'Таверна', end: _cdB({ kind: 'icon', dense: true, icon: 'more' }) }) +
    uiRowHtml({ edge: true, icon: _cdSv('play'), label: 'Дождь над болотом', meta: '2:10' }) + uiRowHtml({ edge: true, play: true, icon: _cdSv('play'), label: 'Играет сейчас', meta: '5:02' }) +
    uiRowHtml({ edge: true, on: true, icon: _cdSv('play'), label: 'Найдено поиском', meta: '1:30' }), 'edge wide') +
    _cdSurf(uiRowHtml({ tree: true, still: true, sec: true, head: true, tog: '', label: 'Фракции' }) +
      _cdTree(0, 'Кампания') + _cdTree(1, 'Баровия', { on: true }) + _cdTree(2, 'Деревня', { cls: 'lit' }) + _cdTree(2, 'Замок', { cls: 'off' }), 'wide'),
  'Table row': () => '<div class="cx-surf flat cx-wide"><table class="bs-t"><thead>' + uiTrowHtml({ tag: 'tr', kind: 'head', html: _cdHeads }) + '</thead><tbody>' +
    ['', 'sel', 'open'].map((c) => uiTrowHtml({ tag: 'tr', kind: c, html: uiCellHtml({ tag: 'td', kind: 'tick', html: uiTickHtml({ on: c === 'sel' }) }) +
      uiCellHtml({ tag: 'td', kind: 'nm', words: true, html: { '': 'Гоблин', sel: 'Огр', open: 'Вампир' }[c], status: c === 'open' && { kind: 'on', cls: 'bs-new', label: 'Новое' } }) + _cdTd('', 'Средний') + _cdTd('dim', 'MM 2024') })).join('') + '</tbody></table></div>' +
    '<div class="cx-grid">' + _cdFightRow() + _cdFightRow(true) + '</div>',
  'Labelled': () => _cdSurf(uiLabelledHtml({ label: 'Сжимать большие карты', html: uiWellHtml([{ label: 'Выкл', on: true }, { label: '1080p' }, { label: '2K' }, { label: '4K' }]) }) +
    uiLabelledHtml({ label: 'Погода', html: uiSearchHtml({ value: 'Ливень' }) }), 'section'),
  'Dock section': () => '<div class="cx-surf flat">' + uiSecHtml({ title: 'Сетка', end: _cdB({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить' }) + _cdSw(true),
    body: uiLabelledHtml({ label: 'Тип', html: uiWellHtml([{ icon: 'gridSquare', on: true }, { icon: 'gridHex' }]) }) + uiLabelledHtml({ sub: { label: 'Прозрачность', value: '25%' }, html: uiSliderHtml({ value: 25 }) }) +
      '<div>' + uiSwitchRowHtml({ label: 'Названия комнат', on: true }) + uiSwitchRowHtml({ label: 'Свет' }) + '</div>' }) + '</div>',
  'Header row': () => _cdSurf(uiHrowHtml({ title: 'Свет', end: _cdB({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить' }) + _cdSw(false) }), 'section'),
  'Over a picture': () => _cdG('dark pic', '<span class="ui-pic cx-flex">' + _cdB({ over: true, cls: 'faint', icon: 'focus', label: 'Мой вид' }) + _cdB({ kind: 'icon', over: true, cls: 'faint onair', icon: 'gear' }) +
    _cdB({ kind: 'icon', over: true, cls: 'faint active', icon: 'more' }) + _cdB({ kind: 'icon', over: true, cls: 'faint hot', icon: 'more' }) + _cdB({ kind: 'icon', over: true, cls: 'peek', icon: 'x' }) + '</span>') +
    '<div class="cx-prints">' + ['', 'on'].map((c) => uiPicHtml({ kind: 'pick', cls: 'cx-print cx-half ' + c })).join('') + '</div>',
  'Split': () => _cdSurf(_cdK(kit.loaded({ icon: 'file', label: 'Склеп.dd2vtt', acts: [{ icon: 'plan', label: 'Комнаты' }, { icon: 'day', label: 'Свет' }] })), 'section'),
  'Dock': () => '<div class="cx-surf flat">' + uiDockHtml({ kind: 'open', cls: 'cx-flex', rail: [['campaign', 'Кампания', 'active'], ['music', 'Музыка', '']].map(([icon, label, cls]) => uiRailHtml({ icon, label, cls })).join(''),
    pane: uiHeadHtml({ kind: 'dock', title: 'Кампания' }) + uiSecHtml({ title: 'Сетка', body: uiNoteHtml({ label: 'Раздел панели.' }) }) }) + '</div>',
  'Card': () => _cdSurf(uiCardHtml({ row: { icon: _cdSv('file'), label: 'Склеп', sub: '12 комнат', end: _cdB({ kind: 'icon', dense: true, cls: 'danger', icon: 'trash' }) }, acts: [{ icon: 'polygon', label: 'Комнаты' }, { icon: 'day', label: 'Свет' }] }), 'section') +
    _cdSurf(_cdRelease(false, '6.16.3', 'Меню закрываются одинаково') + _cdRelease(true, '6.16.2', 'Надпись не закрывает миникарту'), 'wide'),
  'Player': () => '<div class="cx-surf flat">' + ['Дождь над болотом', ''].map((now) => uiPlayerHtml({ play: _cdRound(now ? 'pause' : 'play'), now: now || 'Ничего не играет', kind: now ? '' : 'rest', state: now ? 'Играет' : 'Выберите трек ниже', vol: { value: 70 } })).join('') + '</div>',
  'Floating bar': () => '<div class="cx-stack">' + uiToolsHtml({ html: uiToolHtml({ icon: _cdI('select', 18), on: true }) + uiToolHtml({ icon: _cdI('brush', 18) }) + uiSepHtml({ v: true }) + uiToolHtml({ kind: 'labeled', icon: _cdI('polygon', 18), label: 'Комната', chevron: true }) }) +
    uiToolsHtml({ kind: 'over', html: uiNoteHtml({ kind: 'line', label: 'Обведите клетку карты' }) + _cdB({ label: 'Готово' }) }) + '<div class="cx-over">' + uiToolsHtml({ kind: 'over', html: _cdB({ kind: 'primary', icon: 'open', label: 'Открыть' }) + _cdB({ kind: 'icon', icon: 'more' }) }) + '</div>' +
    '<div class="cx-over">' + uiToolsHtml({ kind: 'over dense', html: _cdB({ kind: 'icon', dense: true, icon: 'dash' }) + _cdB({ kind: 'icon', dense: true, icon: 'plus' }) }) + '</div></div>',
  'Breadcrumbs': () => _cdSurf(uiHeadHtml({ html: uiCrumbsHtml([{ label: 'Кампания', press: {} }, { kind: 'more', label: '…', press: { class: 'ui-crumb more st-hover' } }, { label: 'Баровия', press: {} }, { kind: 'last', label: 'Склеп' }]) + _cdB({ kind: 'icon', icon: 'x' }) }), 'win'),
  'Name plate': () => '<div class="cx-stack cx-onmap">' + uiPlateHtml({ label: 'Баровия', count: 4 }) + uiPlateHtml({ kind: 'sel', label: 'Валлаки', count: 2 }) + uiPlateHtml({ label: 'Старый тракт' }) + '</div>',
  'Map print': () => '<div class="cx-onmap"><div class="cx-prints">' + [['Склеп', ''], ['Мельница', 'cur'], ['Башня', 'sel']].map(([label, st], i) =>
    uiMapCardHtml({ cls: 'cx-print ' + st, pic: { cls: 'cx-fill' }, col: i === 1 && 'L', name: { cls: 'cx-name', label } })).join('') + uiPrintHtml({ kind: 'more', cls: 'cx-print', label: '+3' }) + '</div>' +
    '<div class="cx-prints">' + [['Склеп', ''], ['Мельница', 'cur'], ['Башня', 'sel']].map(([label, st], i) => uiMapCardHtml({ far: true, cls: 'cx-far ' + st, col: i === 1 && 'L', name: { label } })).join('') + '</div></div>',
  'Drag': () => _cdSurf(uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Катакомбы' }) + '<div class="cx-insert">' + uiInsertHtml().replace(' hidden', '') + '</div>' + uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Дождь над болотом' }) + uiRowHtml({ edge: true, cls: 'ui-ghost cx-ghost', icon: _cdSv('music'), label: 'Бой в подземелье' }), 'edge wide') +
    '<div class="cx-between">' + uiTileHtml({ cls: 'cx-tile' }) + uiInsertHtml({ up: true, cls: 'cx-upline' }).replace(' hidden', '') + uiTileHtml({ cls: 'cx-tile' }) + '</div>' + '<div class="cx-onmap cx-box">' + uiMarqueeHtml({ cls: 'cx-fill' }) + '</div>',
  'Mention': () => _cdSurf('<p>Письмо от ' + uiMentionHtml({ label: 'Баровия' }) + ' унёс ' + uiMentionHtml({ label: 'Страд', attrs: { 'data-kind': 'monster' } }) + ', а не ' + uiMentionHtml({ kind: 'miss', label: 'Гость' }) +
    '. Цель получает состояние ' + uiMentionHtml({ label: 'Испуганный 2' }) + '.</p><div class="sp-grp">' + [{ label: 'Огненный шар' }, { label: 'Полёт', tail: uiGemsHtml({ n: 2, spent: 1 }) }, { label: 'Щит', tail: uiGemsHtml({ n: 1, spent: 1 }) },
    { kind: 'miss', label: 'Гнев прилива', tail: uiGemsHtml({ n: 2 }) }].map(o => '<span class="sp-ln">' + uiMentionHtml(o) + '</span>').join('') + '</div>', 'section'),
  'Screen': () => '<div class="cx-onmap cx-prints">' + ['tv-off', 'tv-live'].map((c) => '<div class="ui-screen cx-screen ' + c + '"><div class="ui-screen-in"></div></div>').join('') + '</div>',
  // Its own page, since it draws over a whole TV (turns.html).
  'Turn order': () => '<iframe class="cx-turns" src="catalog/turns.html" title="Очередь хода"></iframe>',
  'Screen frame': () => '<div class="cx-framed">' + uiFrameHtml({ cls: 'cx-frame', label: 'Вид игроков' }) + '</div><div class="cx-framed">' + uiFrameHtml({ kind: 'glow', cls: 'cx-frame', attrs: { style: '--fp-c:var(--cloud-reveal);--fp-glow:var(--cloud-reveal-glow)' } }) + '</div>',
  'Drop zone': () => '<div class="cx-stack">' + uiDropzoneHtml({ cls: 'cx-zone', label: 'Отпустите, чтобы добавить' }) + uiDropzoneHtml({ kind: 'large', cls: 'cx-zone', label: 'Отпустите, чтобы загрузить' }) +
    uiDropzoneHtml({ kind: 'still', html: uiNoteHtml({ label: 'Перетащите сюда PDF' }) + _cdB({ icon: 'file', label: 'Выбрать файл' }) }) + '</div>',
  'Reading page': () => _cdSurf(uiPageHtml({ cls: 'cx-stack', html: '<div class="mt">Большой зверь, без мировоззрения</div>' + uiKvHtml({ label: 'Скорость', html: '40 футов' }) + '<p><span class="n">Укус.</span> Попадание: <span class="hi">1d8 + 3</span> <span class="mt">колющего</span></p>' }), 'section'),
  'Page head': () => '<div class="cx-stack">' + _cdSurf(uiPageHeadHtml({ name: 'Огр', sub: 'MM 2024', end: _cdB({ kind: 'icon', icon: 'edit' }), shut: _cdB({ kind: 'icon', icon: 'collapse' }) }), 'edge wide') +
    _cdSurf(uiPageHeadHtml({ editing: { word: 'Правка', hint: 'Нажмите на значение' }, name: uiEditHtml({ value: 'Огр' }), sub: uiEditHtml({ value: 'MM 2024' }), end: _cdB({ kind: 'primary', icon: 'check', label: 'Готово' }) }), 'edge wide') + '</div>',
  'Stat': () => '<div class="cx-stats">' + uiStatHtml({ label: 'Класс доспеха', value: '14', note: 'шкура' }) + uiStatHtml({ kind: 'line', label: 'Скорость', value: '40 футов' }) +
    uiStatHtml({ kind: 'cell', label: 'СИЛ', value: '+4', note: '19', foot: '+6', footOn: true }) + uiStatHtml({ kind: 'words', label: 'Обезвредить', value: 'Воровство СЛ 23' }) + '</div>',
  'Heading': () => _cdSurf(uiHeadingHtml({ fold: true, label: 'Действия' }) + uiHeadingHtml({ fold: false, label: 'Упоминается в', count: 3 }) + uiHeadingHtml({ label: 'Логово' }), 'section'),
  'Crystals': () => uiGemsHtml({ n: 4, spent: 1 }),
  'Bar': () => '<div class="cx-surf flat">' + uiBarHtml({ kind: 'head', tick: { on: false }, count: '', end: '12 существ' }) + uiBarHtml({ kind: 'head', tick: { on: 'part' }, picked: true, count: 'Выбрано 3', html: _cdB({ icon: 'dup', label: 'Копия' }), end: '12 существ' }) +
    uiBarHtml({ kind: 'head rows', html: ['dnd.su/bestiary/1', 'dnd.su/bestiary/2'].map((label) => uiRowHtml({ plate: true, icon: _cdSv('link'), label })).join('') }) +
    uiBarHtml({ kind: ['head', 'strip'], cls: 'bc-strip', html: _kh(kit.strip('Копия «Гоблин»', kit.press({ label: 'Сохранить' }))) }) +
    uiBarHtml({ kind: ['head', 'strip'], cls: 'bc-strip', html: _kh(kit.strip(['Копия из боя. ', kit.bold('КД 15'), ', в записи 13.'], kit.press({ label: 'Сохранить в Бестиарий' }))) }) +
    uiBarHtml({ kind: 'foot', html: uiNoteHtml({ kind: 'line', html: uiKeyHtml({ label: 'Enter' }) + '<span>открыть</span>' }) }) + '</div>',
  'List under a block': () => '<div class="cx-surf flat cx-col"><div class="cx-top">' + uiSearchHtml({ ph: 'Найти трек', cls: 'cx-grow' }) + '</div><div class="ui-list">' + uiRowHtml({ edge: true, head: true, fold: true, label: 'Пример карты' }) +
    uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Катакомбы', meta: '4:00' }) + uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Бой в подземелье', meta: '4:00' }) + '</div></div>',
  'Window body': () => _cdSurf(uiBodyHtml({ html: uiTitleHtml({ kind: 'two', tag: 'div', label: 'Удалить бой «Засада»?' }) }) + uiFootHtml([{ label: 'Отмена' }, { kind: 'danger', solid: true, label: 'Удалить' }], { cls: 'dialog' }), 'win'),
  'Menu divider': () => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Копировать' }) + uiSepHtml() + uiMenuRowHtml({ label: 'Удалить', kind: 'danger' }) }) +
    _cdG('field strip', _cdTool('rest', { icon: 'open' }) + uiSepHtml({ v: true }) + _cdTool('rest', { icon: 'brush' })),
  'Pill': () => '<span class="cx-flex">' + _cdPill + _cdGlyph + uiPillsHtml(_cdGlyph, { frame: true, n: 2 }) + uiPillHtml([{ label: 'Дыхание' }], { fb: true }) + '</span>' + uiPillsHtml(_cdPfPill, { cls: 'cx-pf' }),
  'Popover': () => _cdPop(''),
  'Add': () => _cdB({ icon: 'plus', label: 'Добавить' }),
  'Empty state': () => '<div class="cx-surf flat cx-card">' + uiEmptyHtml({ title: 'Музыки пока нет', label: 'Добавьте файлы.', action: { icon: 'plus', label: 'Добавить' } }) + '</div>' +
    '<div class="cx-surf flat cx-card">' + uiEmptyHtml({ kind: 'lined', label: 'Существ пока нет.' }) +
    uiEmptyHtml({ title: 'Ничего не найдено' }) + '</div>' +
    '<div class="cx-onmap">' + uiEmptyHtml({ kind: 'over', cls: 'cx-card-w', title: 'Добавьте карты', label: 'Любая картинка или видео карты.', action: { icon: 'plus', label: 'Добавить карты' } }) + '</div>',
  'Toast': () => _cdToast,
  'Message': () => '<div class="cx-onmap">' + uiMessageHtml({ kind: 'over', cls: 'cx-wait', html: '<span class="ui-spin"></span>Жду телевизор…' + _cdB({ label: 'Отмена' }) }) + '</div>' +
    '<div class="cx-onmap">' + uiMessageHtml({ kind: 'large', cls: 'cx-stack', html: '<h2>Evermist</h2><p>Нажмите <strong>Кампания</strong>, чтобы начать</p>' }) + '</div>' + _cdSurf(uiMessageHtml({ html: uiTitleHtml({ kind: 'two', tag: 'div', label: 'Компьютер не может рисовать карту' }) + '<p>Обновите драйвер видеокарты.</p>' + _cdB({ kind: 'primary', label: 'Закрыть' }) }), 'win pad'),
  'Rename in place': () => _cdSurf(uiFieldHtml({ kind: 'name', value: 'Склеп', cls: 'cx-w' })),
};

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_STATES, CAT_DRAW_ATOMS, CAT_DRAW_MOLECULES };
