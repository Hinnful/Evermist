'use strict';
// examples.js — each item of the catalog in a real context from the app, composed from the app's own components and
// classes the way its screens build them today (index.html's dock, confirmDialog.js, combatHead.js, libraryList.js, …),
// and a small drawing for its tile. Containers that the app pins to the screen sit in a frame of catalog.css.

const _xB = (o) => uiButtonHtml(o);
const _xI = (k, n) => uiIcon(k, n);
const _xSw = (on) => '<button class="dk-switch" role="switch" aria-checked="' + !!on + '"></button>';
const _xWin = (w, head, body, foot = '') => '<div class="sm-win ' + w + ' cx-exwin">' + head + body + foot + '</div>';
const _xHead = (title, count) => '<div class="ui-whead sm-whead"><span class="ui-wtitle sm-wtitle">' + title + (count ? '<span class="sm-wcount">' + count + '</span>' : '') + '</span><span class="sm-sp"></span>' +
  _xB({ kind: 'icon', icon: 'x', cls: 'pane-close' }) + '</div>';
// A question: confirmDialog.js's window, its title, message and footer.
const _xAsk = (title, msg, ok) => _xWin('w-s', '', '<div class="sm-wbody ui-wbody"><div class="cd-body"><div class="ui-wtitle two sm-wtitle">' + title + '</div><div class="cd-msg">' + msg + '</div></div></div>',
  uiFootHtml([{ label: 'Отмена' }, ok], { cls: 'dialog sm-wfoot cd-foot' }));
// The dock: a pane with its header, its sections; index.html's scene pane.
const _xDock = (title, right, groups, body) => '<div id="dock" class="open cx-dock"><div class="dk-pw"><section class="dk-sec"><div class="ui-whead dock dk-head"><span class="dk-scene"><span class="ui-wtitle">' + title +
  '</span></span><div class="cp-row">' + right + '</div></div>' + (body || '<div class="dk-scroll">' + groups + '</div>') + '</section></div></div>';
const _xGroup = (title, right, body) => '<div class="cp-group"><div class="ui-hrow dk-sh"><span class="ui-stitle">' + title + '</span>' + (right ? '<div class="dk-hr">' + right + '</div>' : '') + '</div>' +
  '<div class="dk-secbody">' + body + '</div></div>';
const _xBlk = (label, html) => '<div class="ui-labelled dk-blk"><span class="ui-sub dk-sub">' + label + '</span>' + html + '</div>';
const _xSwRow = (label, on) => '<div class="ui-swrow dk-swrow"><span>' + label + '</span>' + _xSw(on) + '</div>';
const _xSeg = (icons, on = 0) => '<div class="cp-iconrow ui-well cp-seg">' + icons.map((k, i) => '<button class="ui-well-item cp-iconbtn' + (i === on ? ' on' : '') + '">' + _xI(k) + '</button>').join('') + '</div>';
const _xStepper = '<div class="dk-cellrow"><div class="ui-stepper dk-stepper">' + _xB({ kind: 'icon', dense: true, cls: 'on-field', icon: 'dash' }) +
  '<span class="cp-stepval"><input type="text" value="70"><span class="ui-unit u">пикс</span></span>' + _xB({ kind: 'icon', dense: true, cls: 'on-field', icon: 'plus' }) + '</div>' +
  _xB({ icon: 'fit', label: 'По карте' }) + '</div>';
const _xSwatches = '<div class="dk-swatches">' + ['#ffffff', '#000000', '#8a8f98', '#e8b23a', '#d9574a'].map((c, i) => '<button class="dk-swatch' + (i === 1 ? ' dk-swatch-dark' : '') + (i === 0 ? ' on' : '') +
  '" style="background:' + c + '"></button>').join('') + '<button class="dk-swatch dk-swatch-any"></button></div>';
const _xSlider = (v) => '<div class="cp-slider"><div class="cp-slider-track"></div><div class="cp-slider-fill" style="width:' + v + '%"></div><div class="cp-slider-knob" style="left:' + v + '%"></div><input type="range" value="' + v + '"></div>';
const _xGrid = _xGroup('Сетка', _xB({ kind: 'tertiary', dense: true, label: 'Сбросить' }) + _xSw(true),
  _xBlk('Тип', _xSeg(['gridSquare', 'gridHex'])) + _xBlk('Размер клетки', _xStepper) + _xBlk('Цвет', _xSwatches) + _xBlk('Прозрачность', _xSlider(25)));
const _xRooms = _xGroup('Комнаты и свет', '', '<div class="dk-swlist">' + _xSwRow('Названия комнат', true) + _xSwRow('Свет', false) + '</div>' +
  _xBlk('План этажа', uiRowHtml({ tag: 'button', plate: true, none: true, cls: 'dk-src', icon: _xI('file', 12), label: 'Загрузить план…' })));
const _xWeather = _xGroup('Погода и туман', _xB({ kind: 'tertiary', dense: true, label: 'Сбросить' }),
  _xBlk('Время суток', _xSeg(['none', 'day', 'dusk', 'night'], 1)) +
  _xBlk('Погода', '<div class="ui-field pick"><button type="button" class="ui-field-value"><span class="ui-ic">' + uiWeatherIcon('rain') + '</span><span>Ливень</span></button><button type="button" class="ui-tool chev">' + _xI('chev', 12) + '</button></div>') +
  _xBlk('Вся карта', '<div class="cp-btnrow">' + _xB({ cls: 'cp-btn', label: 'Открыть всё' }) + _xB({ cls: 'cp-btn', label: 'Скрыть всё' }) + '</div>'));
const _xScene = (groups) => _xDock('Склеп', _xB({ kind: 'tertiary', dense: true, icon: 'twoMaps', label: 'Две карты' }), groups);

// A library pane: its search over the list (.ui-list), group headings, rows with «ещё» under the pointer.
const _xLibRows = uiRowHtml({ edge: true, head: true, html: '<span class="car sm-chev"></span><span class="nm">Таверна</span>' }) +
  uiRowHtml({ edge: true, cls: 'mu-row', icon: _xI('music', 12), label: 'Дождь над болотом', meta: '2:10' }) +
  uiRowHtml({ edge: true, cls: 'mu-row lit', html: '<span class="ic">' + _xI('music', 12) + '</span><span class="nm">Бой в подземелье</span><span class="mt">4:00</span>' + _xB({ kind: 'icon', dense: true, cls: 'peek lib-more', icon: 'more' }) }) +
  uiRowHtml({ edge: true, play: true, cls: 'mu-row', icon: _xI('play', 12), label: 'Катакомбы', meta: '3:15' });
const _xMusic = (rows = _xLibRows) => _xDock('Музыка', _xB({ kind: 'tertiary', dense: true, icon: 'plus', label: 'Добавить', cls: 'dk-addb' }),
  '', '<div class="mu-toprow"><label class="ui-field sm-field cx-grow">' + _xI('search') + '<input placeholder="Найти трек"></label></div><div class="dk-scroll ui-list"><div class="mu-list">' + rows + '</div></div>');

// The fight table: its header (combatHead.js), rows and the footer bar.
const _xFightHead = '<div class="ui-whead cb-head"><span class="cb-hl"><label class="ui-field sm-field cb-search">' + _xI('plus') + '<input placeholder="Добавить существо"></label></span>' +
  _xB({ kind: 'primary', icon: 'play', label: 'Начать бой' }) + _xB({ kind: 'icon', icon: 'x' }) + '</div>';
const _xFightRow = (g) => '<div class="cb-row side-enemy ' + g + '"><div class="ui-cell field raised ruled cb-cell num init"><input value="14"></div>' +
  '<div class="ui-cell field things ruled cb-cell name"><input value="Огр" class="cx-num"><span class="cb-conds">' + uiThingHtml({ kind: 'warn', clip: true, label: 'Отравлен', cls: 'cb-chip' }) + '</span>' +
  '<button class="ui-thing add cb-addcond">' + _xI('plus', 12) + '</button></div><div class="ui-cell field ruled cb-cell hp"><input value="-12"></div>' +
  '<div class="ui-cell field ruled cb-cell num ac"><input value="11"></div><div class="ui-cell wrap cb-cell atk"><span class="cb-atk pills">' + _cdPill + '</span></div></div>';
const _xFight = '<div class="cx-fight">' + _xFightHead + '<div class="cx-grid">' + _xFightRow('') + _xFightRow('gone') + '</div>' +
  '<div class="ui-bar foot cb-foot"><span class="cb-xp"><span class="w">Умеренный</span></span><span class="cb-fsp"></span>' + _xB({ kind: 'tertiary', icon: 'dup', label: 'Копия' }) + '</div></div>';

// The Bestiary's list: its toolbar bar, its table.
const _xBeast = (rows = ['', 'sel', 'open']) => '<div class="cx-surf flat cx-wide"><div class="ui-bar head sm-ltb"><button class="ui-tick" aria-label="Все"></button><span class="cnt">12 существ</span>' +
  '<span class="cx-sp"></span>' + _xB({ kind: 'link', label: 'Ещё фильтры' }) + '</div><table class="bs-t"><thead><tr><th class="ui-cell head tick"></th><th class="ui-cell head sort">Имя</th><th class="ui-cell head sort lit">Размер</th>' +
  '<th class="ui-cell head">Источник</th></tr></thead><tbody>' + rows.map((c) => '<tr class="' + c + '"><td class="ui-cell tick"><span class="ui-tick' + (c === 'sel' ? ' on' : '') + '"></span></td><td class="ui-cell nm">' +
    { '': 'Гоблин', sel: 'Огр', open: 'Вампир' }[c] + (c === 'open' ? '<span class="ui-status on bs-new">Новое</span>' : '') + '</td><td class="ui-cell">Средний</td><td class="ui-cell dim">MM 2024</td></tr>').join('') + '</tbody></table></div>';

// A list row's menu, open beside the row that called it (libraryList.js, shapeMenu.js).
const _xMenu = '<div class="ui-menu cx-m">' + uiMenuRowHtml({ label: 'Переименовать', key: 'Ctrl+R' }) + uiMenuRowHtml({ label: 'В группу', keyHtml: _xI('next', 12) }) +
  uiMenuRowHtml({ label: 'Копия', icon: 'dup' }) + '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }) + '</div>';
const _xMenuBy = '<div class="cx-pair">' + _xMusic(_xLibRows.replace('peek lib-more', 'peek lib-more open')) + _xMenu + '</div>';
// The toast stack at the bottom of the screen.
const _xToasts = (more = '') => '<div class="cx-toasts">' + more + '<div class="ui-toast sm-toast">' + _xI('trash', 16) + '<span class="m">Карта «Склеп» в корзине</span>' +
  _xB({ kind: 'accent', label: 'Вернуть', cls: 'undo-btn' }) + _xB({ kind: 'icon', icon: 'x', cls: 'undo-x' }) + '<i class="timer cx-timer"></i></div></div>';
// The toolbar under the map.
const _xTool = (k, cls = '') => '<button type="button" class="ui-tool tool-btn ' + cls + '">' + _xI(k, 18) + '</button>';
const _xToolbar = '<div class="cx-toolbar">' + _xTool('select', 'active') + _xTool('brush') +
  '<span class="tb-grp"><span class="tb-shape-wrap"><button class="ui-tool labeled tool-btn tb-labeled"><span class="tb-shape-glyph">' + _xI('polygon', 18) + '</span><span class="tb-shape-label">Комната</span></button></span>' +
  '<button class="ui-tool chev tb-chev">' + _xI('chev', 12) + '</button></span><i class="ui-sep v"></i>' +
  '<button class="ui-tool tb-toggle">' + _xI('snap', 16) + '</button><button class="ui-tool tb-toggle on">' + _xI('straight', 16) + '</button></div>';
// The rail at the dock's edge.
const _xRail = '<div class="dk-rail cx-rail-frame">' + [['map', 'Карта', 'active'], ['notes', 'Заметки', 'win'], ['music', 'Музыка', ''], ['fight', 'Бои', 'free']].map(([k, n, c]) =>
  '<button class="ui-rail rail-btn ' + c + '"><span class="rail-ind">' + _xI(k, 18) + '</span><span class="rail-lbl">' + n + '</span></button>').join('') + '</div>';
// Pictures: the gallery grid, one picture on the TV.
const _xTile = (cls, name, inner = '') => '<div class="ui-tile ui-pic ga-th cx-gth ' + cls + '">' + inner + '<span class="ga-name">' + name + '</span></div>';
const _xGallery = (edit) => '<div class="cx-surf flat cx-gal"><div class="ga-grid">' + _xTile('live', 'Портрет', '<span class="ui-status live over">TV</span>') +
  _xTile('', edit ? '' : 'Письмо', edit ? '<input class="ga-name-edit" value="Письмо">' : '') +
  _xTile('st-hover', 'Карта', '<span class="lib-more">' + _xB({ kind: 'icon', over: true, dense: true, icon: 'more' }) + '</span>') + '</div></div>';
// A monster's page: its reading text with spells, a use, an attack pill.
const _xPage = '<div class="cx-surf flat cx-read"><div class="ui-stitle">Действия</div><p><span class="ui-thing-ctl lead"><span>1/день</span></span><b>Дыхание огнём.</b> ' +
  'Конус 15 футов, спасбросок Ловкости СЛ 13. ' + uiThingHtml({ kind: 'recharge', label: '5–6' }) + '</p><p><b>Колдовство.</b> По желанию: ' + uiThingHtml({ kind: 'text', label: 'Огненный шар' }) + ' ' +
  uiThingHtml({ kind: 'text', done: true, label: 'Щит' }) + ' ' + uiThingHtml({ kind: 'text miss', label: 'Свет' }) + '</p></div>';
// The minimap with its buttons over the map.
const _xMini = _cdG('dark pic cx-mini', _xB({ over: true, cls: 'faint', icon: 'cell', label: 'Клетка 1″' }) + _xB({ kind: 'icon', over: true, cls: 'faint onair', icon: 'gear' }));
// The notes window: a header with tools, the note's title field, a tree.
const _xNotes = _xWin('w-m', '<div class="ui-whead nw-head">' + _xB({ kind: 'icon', icon: 'collapse' }) + '<div class="nw-crumbs"><span class="nw-crumb">Кампания</span><span class="nw-sep">' + _xI('chev', 12) +
  '</span><span class="nw-crumb last">Баровия</span></div><span class="sm-sp"></span>' + _xB({ kind: 'icon', icon: 'x' }) + '</div>',
  '<div class="sm-wbody ui-wbody cx-stack"><input class="ui-field title" value="Баровия"><span class="ui-note">Связано с 3 картами.</span></div>');

const _xStage = (...parts) => parts.join('');
// Each item's context. A key returns the markup the item page shows on top.
const CAT_EXAMPLES = {
  'Primary button': () => _xStage(_xAsk('Показать «Склеп» на телевизоре?', 'Игроки увидят открытые комнаты.', { kind: 'primary', label: 'Показать на ТВ' }), _xFight),
  'Secondary button': () => _xStage(_xScene(_xWeather), _xAsk('Удалить группу?', 'Карты останутся в библиотеке.', { kind: 'primary', label: 'Удалить группу' })),
  'Tertiary button': () => _xScene(_xGrid),
  'Destructive button': () => _xStage(_xAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' }),
    _xWin('w-s', _xHead('Корзина'), '<div class="sm-wbody ui-wbody">' + uiRowHtml({ two: true, html: '<span class="nm">Склеп</span>' }) + '</div>', uiFootHtml([{ kind: 'danger', icon: 'trash', label: 'Очистить' }]))),
  'Icon button': () => _xStage(_xMusic(), _xWin('w-s', _xHead('Текст модуля', '24'), '<div class="sm-wbody ui-wbody"><span class="ui-note">Найдено 24 записи.</span></div>')),
  'Link': () => _xBeast(),
  'Tool': () => _xToolbar,
  'Well': () => _xScene(_xGrid),
  'Well item': () => _xScene(_xWeather),
  'Switch': () => _xScene(_xRooms),
  'Checkbox': () => _xBeast(),
  'Field': () => _xStage(_xScene(_xWeather), _xNotes),
  'Number stepper': () => _xScene(_xGrid),
  'Colour swatch': () => _xScene(_xGrid),
  'Slider': () => _xScene(_xGrid),
  'List row': () => _xMusic(),
  'List group heading': () => _xMusic(),
  'Table cell': () => _xBeast(),
  'Table row': () => _xStage(_xBeast(), _xFight),
  'List under a block': () => _xMusic(),
  'Scrollbar': () => '<div class="sm-win w-s cx-exwin">' + _xHead('Корзина') + '<div class="sm-wbody ui-wbody cx-scrolled">' +
    ['Склеп', 'Деревня', 'Замок', 'Мельница', 'Храм', 'Таверна'].map((n) => uiRowHtml({ two: true, html: '<span class="nm">' + n + '</span>' })).join('') + '</div></div>',
  'Menu': () => _xMenuBy,
  'Menu row': () => _xMenuBy,
  'Menu divider': () => _xStage(_xMenuBy, _xToolbar),
  'Popover': () => '<div class="cx-pair">' + _xScene(_xGrid) + '<div class="dk-pop cx-pop"><div class="ui-pop"><div class="cp-adv-head"><span class="cp-adv-title">Цвет сетки</span>' +
    _xB({ kind: 'icon', icon: 'x' }) + '</div><div class="cp-adv-body">' + _xSwatches + _xB({ label: 'Сбросить' }) + '</div></div></div></div>',
  'Toast': () => _xToasts('<div class="ui-toast sm-toast solo">' + _xI('info', 16) + '<span class="m">Нечего отменять</span></div>'),
  'Free window': () => _xNotes,
  'Window header': () => _xStage(_xNotes, _xWin('w-s', _xHead('Текст модуля', '24'), '')),
  'Window title': () => _xStage(_xWin('w-s', _xHead('Корзина'), ''), _xAsk('Удалить бой «Засада в лесу у старой мельницы»?', 'Бой уйдёт в корзину.', { kind: 'danger', solid: true, label: 'Удалить' })),
  'Window footer': () => _xAsk('Показать «Склеп» на телевизоре?', 'Игроки увидят открытые комнаты.', { kind: 'primary', label: 'Показать на ТВ' }),
  'Window body': () => _xAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' }),
  'Section title': () => _xScene(_xGrid + _xRooms),
  'Sub-header': () => _xScene(_xGrid),
  'Note': () => _xStage(_xNotes, '<div class="cx-surf flat cx-card"><div class="ui-empty"><b>Музыки пока нет</b><span class="ui-note">Добавьте файлы или ссылку.</span>' + _xB({ icon: 'plus', label: 'Добавить', cls: 'dk-addb' }) + '</div></div>'),
  'Labelled': () => _xScene(_xWeather),
  'Header row': () => _xScene(_xGrid + _xWeather),
  'Switch row': () => _xScene(_xRooms),
  'Switch row label': () => _xScene(_xRooms),
  'Dock section': () => _xScene(_xGrid + _xRooms),
  'Bar': () => _xStage(_xBeast(), _xFight),
  'Split': () => _xScene('<div class="cp-group"><div class="dk-secbody">' + _xBlk('План этажа', '<div class="dk-card"><div class="dk-card-head"><span class="ic">' + _xI('file', 12) +
    '</span><span class="dk-card-txt"><span class="nm">Склеп.dd2vtt</span><span class="mt">12 комнат</span></span>' + _xB({ kind: 'icon', dense: true, cls: 'danger', icon: 'trash' }) + '</div>' +
    '<div class="ui-split dk-card-acts">' + _xB({ kind: 'tertiary', cls: 'on-field', icon: 'polygon', label: 'Комнаты' }) + _xB({ kind: 'tertiary', cls: 'on-field', icon: 'day', label: 'Свет' }) + '</div></div>') + '</div></div>'),
  'Message': () => _xWin('w-s', '', '<div class="sm-wbody ui-wbody cx-msgpad"><div class="ui-message"><div class="ui-wtitle two">Компьютер не может рисовать карту</div><p>Обновите драйвер видеокарты и перезапустите Evermist.</p>' +
    _xB({ kind: 'primary', label: 'Закрыть' }) + '</div></div>'),
  'Empty state': () => _xDock('Музыка', '', '<div class="ui-empty"><b>Музыки пока нет</b><span class="ui-note">Добавьте файлы или ссылку.</span>' + _xB({ icon: 'plus', label: 'Добавить', cls: 'dk-addb' }) + '</div>'),
  'Rail square': () => _xRail,
  'Add': () => _xMusic(),
  'Thing': () => _xStage(_xFight, _xPage),
  'Pill': () => _xFight,
  'Thing control': () => _xPage,
  'Status word': () => _xStage(_xBeast(), _xGallery()),
  'Key': () => _xMenuBy,
  'Picture tile': () => _xGallery(),
  'Over a picture': () => _xStage(_xGallery(), _xMini),
  'Rename in place': () => _xGallery(true),
};

// A tile's drawing: the item at rest, small. An atom's first variant, else these.
const CAT_TILES = {
  'Table row': () => '<table class="cx-tab bs-t"><tbody><tr><td class="ui-cell tick"><span class="ui-tick on"></span></td><td class="ui-cell nm">Огр</td><td class="ui-cell">Средний</td></tr></tbody></table>',
  'Window body': () => '<span class="cx-say">Поля 16 со всех сторон</span>',
  'List under a block': () => _cdSurf(uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Катакомбы', meta: '4:00' }), 'edge'),
  'Dock section': () => _cdSurf('<div class="ui-hrow"><span class="ui-stitle">Сетка</span>' + _xSw(true) + '</div>', 'section'),
  'Over a picture': () => _cdG('dark', _xB({ over: true, icon: 'focus', label: 'Мой вид' })),
  'Split': () => '<div class="cx-surf flat cx-card"><div class="ui-split">' + _xB({ kind: 'tertiary', cls: 'on-field', icon: 'plan', label: 'Комнаты' }) + '</div></div>',
  'Bar': () => '<div class="cx-surf flat"><div class="ui-bar foot"><span class="cb-xp"><span class="w">Умеренный</span></span></div></div>',
  'Menu divider': () => '<div class="ui-menu cx-m">' + uiMenuRowHtml({ label: 'Копировать' }) + '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger' }) + '</div>',
  'Pill': () => _cdPill,
  'Add': () => _xB({ icon: 'plus', label: 'Добавить' }),
  'Empty state': () => '<div class="ui-empty lined">Существ пока нет.</div>',
  'Message': () => '<span class="cx-say">Заголовок, текст, одна кнопка</span>',
  'Rename in place': () => CAT_DRAW_MOLECULES['Rename in place'](),
};

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_EXAMPLES, CAT_TILES };
