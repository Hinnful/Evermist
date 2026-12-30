'use strict';
// examples.js — each item of the catalog in a real context from the app, composed from the app's own components and
// classes the way its screens build them today (index.html's dock, confirmDialog.js, combatHead.js, libraryList.js, …),
// and a small drawing for its tile. Containers that the app pins to the screen sit in a frame of catalog.css.

const _xB = (o) => uiButtonHtml(o);
const _xI = (k, n) => uiIcon(k, n);
const _xSw = (on) => uiSwitchHtml({ on });
const _xWin = (kind, title, body, foot, o = {}) => uiWinHtml(Object.assign({ kind, cls: 'cx-exwin', title, close: title === undefined ? undefined : { title: undefined }, body, foot: foot && { buttons: foot } }, o));
const _xCount = (title, n) => ({ html: title + '<span class="mt">' + n + '</span>' });
// A question: confirmDialog.js's window, its title, message and footer.
const _xAsk = (title, msg, ok) => uiWinHtml({ kind: 'w-s', cls: 'cx-exwin', body: '<div class="cd-body">' + uiTitleHtml({ kind: 'two', label: title }) + uiNoteHtml({ kind: 'read', label: msg }) + '</div>',
  foot: { buttons: [{ label: 'Отмена' }, ok], cls: 'dialog' } });
// The dock: a pane with its header, its sections; index.html's scene pane.
const _xDock = (title, right, groups, body) => '<div class="ui-dock open cx-dock" id="dock"><div class="ui-dock-pane"><section class="dk-sec">' + uiHeadHtml({ kind: 'dock', cls: 'dk-head', html: '<span class="dk-scene">' + uiTitleHtml({ label: title }) +
  '</span><div class="cp-row">' + right + '</div>' }) + (body || '<div class="dk-scroll">' + groups + '</div>') + '</section></div></div>';
const _xGroup = (title, right, body) => uiSecHtml({ title, end: right, body: '<div class="dk-secbody">' + body + '</div>' });
const _xBlk = (label, html, value) => uiLabelledHtml({ cls: 'dk-blk', sub: { label, value, cls: 'dk-sub' }, html });
const _xSwRow = (label, on) => uiSwitchRowHtml({ label, on });
const _xSeg = (icons, on = 0) => '<div class="ui-well cp-seg">' + icons.map((k, i) => '<button class="ui-well-item cp-iconbtn' + (i === on ? ' on' : '') + '">' + _xI(k) + '</button>').join('') + '</div>';
const _xStepper = '<div class="dk-cellrow"><div class="ui-stepper dk-stepper">' + _xB({ kind: 'icon', dense: true, cls: 'on-field', icon: 'dash' }) +
  '<span><input type="text" value="70"><span class="ui-unit u">пикс</span></span>' + _xB({ kind: 'icon', dense: true, cls: 'on-field', icon: 'plus' }) + '</div>' +
  _xB({ icon: 'fit', label: 'По карте' }) + '</div>';
const _xSwatches = _cdSwatches(['#ffffff', '#000000', '#8a8f98', '#e8b23a', '#d9574a'].map((c, i) => ({ c, on: i === 0 })).concat({ any: true }));
const _xSlider = (v) => uiSliderHtml({ value: v });
const _xGrid = _xGroup('Сетка', _xB({ kind: 'tertiary', dense: true, label: 'Сбросить' }) + _xSw(true),
  _xBlk('Тип', _xSeg(['gridSquare', 'gridHex'])) + _xBlk('Размер клетки', _xStepper) + _xBlk('Цвет', _xSwatches) + _xBlk('Прозрачность', _xSlider(25), '25%'));
const _xRooms = _xGroup('Комнаты и свет', '', '<div class="dk-swlist">' + _xSwRow('Названия комнат', true) + _xSwRow('Свет', false) + '</div>' +
  _xBlk('План этажа', _xB({ cls: 'dk-load', icon: 'file', label: 'Загрузить план…' })));
const _xWeather = _xGroup('Погода и туман', _xB({ kind: 'tertiary', dense: true, label: 'Сбросить' }),
  _xBlk('Время суток', _xSeg(['none', 'day', 'dusk', 'night'], 1)) +
  _xBlk('Погода', '<div class="ui-field pick"><button type="button" class="ui-field-value"><span class="ui-ic">' + uiWeatherIcon('rain') + '</span><span>Ливень</span></button><button type="button" class="ui-tool chev">' + _xI('chev', 12) + '</button></div>') +
  _xBlk('Вся карта', '<div class="cp-btnrow">' + _xB({ cls: 'cp-btn', label: 'Открыть всё' }) + _xB({ cls: 'cp-btn', label: 'Скрыть всё' }) + '</div>'));
const _xScene = (groups) => _xDock('Склеп', _xB({ kind: 'tertiary', dense: true, icon: 'twoMaps', label: 'Две карты' }), groups);

// A library pane: its search over the list (.ui-list), group headings, rows with «ещё» under the pointer.
const _xLibRows = uiRowHtml({ edge: true, head: true, fold: true, label: 'Таверна' }) +
  uiRowHtml({ edge: true, cls: 'mu-row', icon: _xI('music', 12), label: 'Дождь над болотом', meta: '2:10' }) +
  uiRowHtml({ edge: true, cls: 'mu-row lit', html: '<span class="ic">' + _xI('music', 12) + '</span><span class="nm">Бой в подземелье</span><span class="mt">4:00</span>' + _xB({ kind: 'icon', dense: true, cls: 'peek lib-more', icon: 'more' }) }) +
  uiRowHtml({ edge: true, play: true, cls: 'mu-row', icon: _xI('play', 12), label: 'Катакомбы', meta: '3:15' });
const _xCard = uiCardHtml({ row: { icon: _xI('file', 12), label: 'Склеп.dd2vtt', sub: '12 комнат, 4 огня', end: _xB({ kind: 'icon', dense: true, cls: 'danger', icon: 'trash' }) },
  acts: [{ icon: 'polygon', label: 'Комнаты' }, { icon: 'day', label: 'Свет' }] });
const _xMusic = (rows = _xLibRows) => _xDock('Музыка', _xB({ kind: 'tertiary', dense: true, icon: 'plus', label: 'Добавить', cls: 'dk-addb' }),
  '', '<div class="mu-toprow">' + uiSearchHtml({ ph: 'Найти трек', cls: 'mu-filterfield' }) + '</div><div class="dk-scroll ui-list"><div class="mu-list">' + rows + '</div></div>');

// The fight table: its header (combatHead.js), rows and the footer bar.
const _xFightHead = '<div class="ui-whead cb-head"><span class="cb-hl"><label class="ui-field sm-field">' + _xI('plus') + '<input placeholder="Добавить существо"></label></span>' +
  _xB({ kind: 'primary', icon: 'play', label: 'Начать бой' }) + _xB({ kind: 'icon', icon: 'x' }) + '</div>';
const _xFightRow = (g) => '<div class="ui-trow cb-row side-enemy ' + g + '"><div class="ui-cell field raised cb-cell num init"><input value="14"></div>' +
  '<div class="ui-cell field things cb-cell name"><input value="Огр" class="cx-num"><span class="cb-conds">' + uiThingHtml({ kind: 'warn', clip: true, label: 'Отравлен', cls: 'cb-chip' }) + '</span>' +
  '<button class="ui-thing add cb-addcond">' + _xI('plus', 12) + '</button></div><div class="ui-cell field cb-cell hp"><input value="-12"></div>' +
  '<div class="ui-cell field cb-cell num ac"><input value="11"></div><div class="ui-cell wrap cb-cell atk">' + uiPillsHtml(_cdPill, { cls: 'cb-atk' }) + '</div></div>';
const _xFight = '<div class="cx-fight">' + _xFightHead + '<div class="cx-grid">' + _xFightRow('') + _xFightRow('gone') + '</div>' +
  '<div class="ui-bar foot cb-foot"><span class="cb-xp"><span class="w">Умеренный</span></span><span class="cb-fsp"></span>' + _xB({ kind: 'tertiary', icon: 'dup', label: 'Копия' }) + '</div></div>';

// The Bestiary's list: its toolbar bar, its table.
const _xBeast = (rows = ['', 'sel', 'open']) => '<div class="cx-surf flat cx-wide">' + uiBarHtml({ kind: 'head', tick: { on: 'part' }, picked: true, count: 'Выбрано 1', html: _xB({ kind: 'link', label: 'Ещё фильтры' }), end: '12 существ' }) + '<table class="bs-t"><thead><tr><th class="ui-cell head tick"></th><th class="ui-cell head sort">Имя</th><th class="ui-cell head sort lit">Размер</th>' +
  '<th class="ui-cell head">Источник</th></tr></thead><tbody>' + rows.map((c) => '<tr class="' + c + '"><td class="ui-cell tick">' + uiTickHtml({ on: c === 'sel' }) + '</td>' +
    uiCellHtml({ tag: 'td', kind: 'nm', words: true, html: { '': 'Гоблин', sel: 'Огр', open: 'Вампир' }[c], status: c === 'open' && { kind: 'on', cls: 'bs-new', label: 'Новое' } }) + _cdTd('', 'Средний') + _cdTd('dim', 'MM 2024') + '</tr>').join('') + '</tbody></table></div>';

// A list row's menu, open beside the row that called it (libraryList.js, shapeMenu.js).
const _xMenu = '<div class="ui-menu cx-m">' + uiMenuRowHtml({ label: 'Переименовать', key: 'Ctrl+R' }) + uiMenuRowHtml({ label: 'В группу', keyHtml: _xI('next', 12) }) +
  uiMenuRowHtml({ label: 'Копия', icon: 'dup' }) + '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }) + '</div>';
const _xMenuBy = '<div class="cx-pair">' + _xMusic(_xLibRows.replace('peek lib-more', 'peek lib-more open')) + _xMenu + '</div>';
// The toast stack at the bottom of the screen.
const _xToasts = (more = '') => '<div class="cx-toasts">' + more + uiToastHtml({ cls: 'sm-toast', icon: 'trash', label: 'Карта «Склеп» в корзине', action: { label: 'Вернуть', cls: 'undo-btn' }, close: { cls: 'undo-x' } })
  .replace(/<\/div>$/, '<i class="timer cx-timer"></i></div>') + '</div>';
// The toolbar under the map.
const _xTool = (k, cls = '') => '<button type="button" class="ui-tool tool-btn ' + cls + '">' + _xI(k, 18) + '</button>';
const _xToolbar = uiToolsHtml({ html: _xTool('select', 'active') + _xTool('brush') + '<span class="tb-grp">' + uiToolHtml({ kind: 'labeled', cls: 'tool-btn tb-labeled', icon: _xI('polygon', 18), label: 'Комната', chevron: true }) + '</span>' + uiSepHtml({ v: true }) + uiToolHtml({ cls: 'tb-toggle', icon: _xI('snap', 16) }) + uiToolHtml({ cls: 'tb-toggle', on: true, icon: _xI('straight', 16) }) });
// The rail at the dock's edge.
const _xRail = '<div class="ui-dock open"><div class="ui-dock-rail cx-rail-frame">' + [['map', 'Карта', 'active'], ['notes', 'Заметки', 'win'], ['music', 'Музыка', ''], ['fight', 'Бои', '', true]].map(([icon, label, cls, free]) =>
  uiRailHtml({ icon, label, cls, free })).join('') + '</div></div>';
// Pictures: the gallery grid, one picture on the TV.
const _xTile = (cls, name, inner = '') => '<div class="ui-tile ui-pic ga-th cx-gth ' + cls + '">' + inner + uiPlateHtml({ tag: 'span', cls: 'ga-name', label: name }) + '</div>';
const _xGallery = (edit) => '<div class="cx-surf flat cx-gal"><div class="ga-grid">' + _xTile('live', 'Портрет', uiStatusHtml({ kind: 'live over', label: 'TV' })) +
  _xTile('', edit ? '' : 'Письмо', edit ? uiFieldHtml({ kind: 'name', value: 'Письмо' }) : '') +
  _xTile('st-hover', 'Карта', '<span class="lib-more">' + _xB({ kind: 'icon', over: true, dense: true, icon: 'more' }) + '</span>') + '</div></div>';
// A monster's page: its reading text with spells, a use, an attack pill.
const _xPageOf = (head, vitals, rest, ed) => '<div class="cx-surf flat cx-read">' + head + uiPageHtml({ cls: 'cx-stack' + (ed ? ' bp-ed' : ''), html: '<div class="cx-stats">' + vitals + '</div>' + rest }) + '</div>';
const _xPage = _xPageOf(uiPageHeadHtml({ name: 'Молодой дракон', sub: 'MM 2024', end: _xB({ kind: 'icon', icon: 'edit' }), shut: _xB({ kind: 'icon', icon: 'collapse' }) }),
  uiStatHtml({ label: 'Класс доспеха', value: '18', note: 'природный доспех' }) + uiStatHtml({ label: 'Хиты', value: '178', note: 'много' }) + uiStatHtml({ kind: 'line', label: 'Инициатива', value: '+4' }) + uiStatHtml({ kind: 'line', label: 'Скорость', value: '40 футов' }),
  uiKvHtml({ label: 'Языки', html: 'Общий, Драконий' }) + uiHeadingHtml({ fold: true, label: 'Действия' }) +
  '<p>' + uiCtlHtml({ kind: 'lead', label: '1/день', gems: { n: 1 } }) + '<b>Дыхание огнём.</b> Конус 15 футов, спасбросок Ловкости СЛ 13. ' + uiThingHtml({ kind: 'recharge', label: '5–6' }) + '</p><p><b>Колдовство.</b> По желанию: ' + uiThingHtml({ kind: 'text', label: 'Огненный шар' }) + ' ' +
  uiThingHtml({ kind: 'text', done: true, label: 'Щит' }) + ' ' + uiThingHtml({ kind: 'text miss', label: 'Свет' }) + '</p>');
// The minimap with its buttons over the map.
const _xMini = _cdG('dark pic cx-mini', _xB({ over: true, cls: 'faint', icon: 'cell', label: 'Клетка 1″' }) + _xB({ kind: 'icon', over: true, cls: 'faint onair', icon: 'gear' }));
// The notes window: a header with tools, the note's title field, a tree.
const _xNotes = _xWin('w-m', undefined, { cls: 'cx-stack', html: '<input class="ui-field title" value="Баровия">' + uiNoteHtml({ label: 'Связано с 3 картами.' }) }, null, { head: { html: _xB({ kind: 'icon', icon: 'collapse' }) +
  _cdCrumbs('Кампания', 'Баровия') + _xB({ kind: 'icon', icon: 'x' }) } });
// The fight list beside its table (combatFights.js).
const _xSide = '<div class="cx-surf flat cx-side">' + uiSideHtml({ head: { title: 'Ваши бои', end: _xB({ icon: 'plus', label: 'Новый бой', cls: 'dk-addb' }) }, find: uiSearchHtml({ ph: 'Найти бой' }),
  rows: '<div class="cx-siderows">' + uiRowHtml({ label: 'Засада', on: true }) + uiRowHtml({ label: 'Склеп' }) + uiRowHtml({ label: 'Мельница' }) + '</div>', edge: {} }) + '<div class="cx-sidepage"></div></div>';

// A monster's page being edited: a value in a line, on a card, and its lore.
const _xEdit = _xPageOf(uiPageHeadHtml({ editing: { word: 'Правка', hint: 'Нажмите на значение' }, name: uiEditHtml({ value: 'Гоблин' }), sub: uiEditHtml({ value: 'MM 2024' }), end: _xB({ kind: 'primary', icon: 'check', label: 'Готово' }) }),
  uiStatHtml({ label: 'Класс доспеха', value: uiEditHtml({ value: '15' }) }), uiKvHtml({ label: 'Скорость', html: uiEditHtml({ value: '30 футов' }) }) + '<p>' + uiEditHtml({ long: true, value: 'Живёт в пещерах и ворует кур.' }) + '</p>', true);

// The grid's colour in its pop-out, beside the dock.
const _xPop = (title, body, foot) => uiPopHtml({ title, close: {}, body: uiBodyHtml({ html: body }), foot, attrs: { hidden: false } });
const _xPicker = _xPop('Цвет сетки', _cdPicker().replace(' cx-picker', ''));

const _xStage = (...parts) => parts.join('');
// Each item's context. A key returns the markup the item page shows on top.
const CAT_EXAMPLES = {
  'Primary button': () => _xStage(_xAsk('Показать «Склеп» на телевизоре?', 'Игроки увидят открытые комнаты.', { kind: 'primary', label: 'Показать на ТВ' }), _xFight),
  'Secondary button': () => _xStage(_xScene(_xWeather), _xAsk('Удалить группу?', 'Карты останутся в библиотеке.', { kind: 'primary', label: 'Удалить группу' })),
  'Tertiary button': () => _xScene(_xGrid),
  'Destructive button': () => _xStage(_xAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' }),
    _xWin('w-s', 'Корзина', uiRowHtml({ two: true, html: '<span class="nm">Склеп</span>' }), [{ kind: 'danger', icon: 'trash', label: 'Очистить' }])),
  'Icon button': () => _xStage(_xMusic(), _xWin('w-s', _xCount('Текст модуля', 24), uiNoteHtml({ label: 'Найдено 24 записи.' }))),
  'Link': () => _xBeast(),
  'Tool': () => _xToolbar,
  'Well': () => _xScene(_xGrid),
  'Well item': () => _xScene(_xWeather),
  'Switch': () => _xScene(_xRooms),
  'Checkbox': () => _xBeast(),
  'Field': () => _xStage(_xScene(_xWeather), _xNotes),
  'Long text': () => _xWin('w-m', 'Заметки', { cls: 'cx-stack', html: '<input class="ui-field title" value="Баровия">' +
    uiTextHtml({ bare: true, attrs: { contenteditable: 'plaintext-only' } }).replace('></div>', '>Туман не пускает обратно.</div>') }),
  'Editable text': () => _xEdit,
  'Number stepper': () => _xScene(_xGrid),
  'Colour swatch': () => _xScene(_xGrid),
  'Slider': () => _xScene(_xGrid),
  'Colour picker': () => _xPicker,
  'Progress': () => _xWin('w-s', undefined, '<div class="mp-body"><div class="mp-top">' + uiTitleHtml({ label: 'Сохраняю карту…' }) + '</div>' + uiProgressHtml({ at: 60 }) + '</div>'),
  'List row': () => _xMusic(),
  'List group heading': () => _xMusic(),
  'Table cell': () => _xBeast(),
  'Table row': () => _xStage(_xBeast(), _xFight),
  'List under a block': () => _xMusic(),
  'Scrollbar': () => _xWin('w-s', 'Корзина', { cls: 'cx-scrolled', html: ['Склеп', 'Деревня', 'Замок', 'Мельница', 'Храм', 'Таверна'].map((n) => uiRowHtml({ two: true, html: '<span class="nm">' + n + '</span>' })).join('') }),
  'Menu': () => _xMenuBy,
  'Menu row': () => _xMenuBy,
  'Tooltip': () => _xStage(_xNotes, uiTipHtml({ title: 'Страд', kindWord: 'Монстр', label: 'Хозяин замка, знает о партии всё.' })),
  'Menu divider': () => _xStage(_xMenuBy, _xToolbar),
  'Popover': () => '<div class="cx-pair">' + _xScene(_xGrid) + '<div class="dk-pop cx-pop">' + _xPop('Цвет сетки', '<div class="cx-stack">' + _xSwatches + '<div>' + _xB({ label: 'Сбросить' }) + '</div></div>') + '</div></div>',
  'Toast': () => _xToasts(uiToastHtml({ kind: 'solo', cls: 'sm-toast', icon: 'info', label: 'Нечего отменять' })),
  'Free window': () => _xNotes,
  'Window': () => _xStage(_xWin('w-s', 'Текст модуля', uiNoteHtml({ label: 'Текст ещё не загружен.' }), [{ kind: 'primary', label: 'Выбрать файл' }]), _xAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' })),
  'Veil': () => '<div class="cx-veil wide"><div class="ui-veil"></div>' + _xAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' }) + '</div>',
  'Side list': () => _xSide,
  'Resize handle': () => _xSide,
  'Window header': () => _xStage(_xNotes, _xWin('w-s', _xCount('Текст модуля', 24))),
  'Window title': () => _xStage(_xWin('w-s', 'Корзина'), _xAsk('Удалить бой «Засада в лесу у старой мельницы»?', 'Бой уйдёт в корзину.', { kind: 'danger', solid: true, label: 'Удалить' })),
  'Window footer': () => _xAsk('Показать «Склеп» на телевизоре?', 'Игроки увидят открытые комнаты.', { kind: 'primary', label: 'Показать на ТВ' }),
  'Window body': () => _xAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' }),
  'Section title': () => _xScene(_xGrid + _xRooms),
  'Sub-header': () => _xScene(_xGrid),
  'Note': () => _xStage(_xNotes, '<div class="cx-surf flat cx-card">' + uiEmptyHtml({ title: 'Музыки пока нет', label: 'Добавьте файлы или ссылку.', action: { icon: 'plus', label: 'Добавить', cls: 'dk-addb' } }) + '</div>'),
  'Labelled': () => _xScene(_xWeather),
  'Header row': () => _xScene(_xGrid + _xWeather),
  'Switch row': () => _xScene(_xRooms),
  'Switch row label': () => _xScene(_xRooms),
  'Dock section': () => _xScene(_xGrid + _xRooms),
  'Bar': () => _xStage(_xBeast(), _xFight),
  'Split': () => _xScene(_xGroup('Комнаты и свет', '', _xBlk('План этажа', _xCard))),
  'Card': () => _xScene(_xGroup('Комнаты и свет', '', _xBlk('План этажа', _xCard))),
  'Dock': () => _xMusic(),
  'Floating bar': () => _xToolbar,
  'Breadcrumbs': () => _xNotes,
  'Player': () => _xDock('Музыка', '', '', uiPlayerHtml({ play: '<button type="button" class="ui-btn round play">' + _xI('pause', 16) + '</button>', now: 'Дождь над болотом', state: 'Играет', vol: { value: 70 } }) + '<div class="mu-toprow">' + uiSearchHtml({ ph: 'Найти трек', cls: 'mu-filterfield' }) + '</div><div class="ui-list"><div class="mu-list">' + _xLibRows + '</div></div>'),
  'Message': () => _xWin('w-s', undefined, { cls: 'cx-msgpad', html: '<div class="ui-message"><div class="ui-wtitle two">Компьютер не может рисовать карту</div><p>Обновите драйвер видеокарты и перезапустите Evermist.</p>' +
    _xB({ kind: 'primary', label: 'Закрыть' }) + '</div>' }),
  'Empty state': () => _xDock('Музыка', '', uiEmptyHtml({ title: 'Музыки пока нет', label: 'Добавьте файлы или ссылку.', action: { icon: 'plus', label: 'Добавить', cls: 'dk-addb' } })),
  'Rail square': () => _xRail,
  'Add': () => _xMusic(),
  'Thing': () => _xStage(_xFight, _xPage),
  'Pill': () => _xFight + _cdAttacks(),
  'Thing control': () => _xPage,
  'Name plate': () => _xStage(_xGallery(), CAT_DRAW_MOLECULES['Name plate']()),
  'Map print': () => CAT_DRAW_MOLECULES['Map print'](),
  'Drag': () => CAT_DRAW_MOLECULES['Drag'](),
  'Mention': () => CAT_DRAW_MOLECULES['Mention'](),
  'Screen': () => CAT_DRAW_MOLECULES['Screen'](),
  'Turn order': () => CAT_DRAW_MOLECULES['Turn order'](),
  'Screen frame': () => CAT_DRAW_MOLECULES['Screen frame'](),
  'Drop zone': () => CAT_DRAW_MOLECULES['Drop zone'](),
  'Reading page': () => _xPage,
  'Page head': () => _xStage(_xPage, _xEdit),
  'Stat': () => _xPage,
  'Heading': () => _xPage,
  'Crystals': () => _xPage,
  'Status word': () => _xStage(_xBeast(), _xGallery()) + _cdFoundRow(),
  'Key': () => _xMenuBy,
  'Picture tile': () => _xGallery(),
  'Over a picture': () => _xStage(_xGallery(), _xMini),
  'Rename in place': () => _xGallery(true) + _cdPlaying(),
};

// A tile's drawing: the item at rest, small. An atom's first variant, else these.
const CAT_TILES = {
  'Table row': () => '<table class="cx-tab bs-t"><tbody><tr><td class="ui-cell tick">' + uiTickHtml({ on: true }) + '</td><td class="ui-cell nm">Огр</td><td class="ui-cell">Средний</td></tr></tbody></table>',
  'Window body': () => '<span class="cx-say">Поля 16 со всех сторон</span>',
  'List under a block': () => _cdSurf(uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Катакомбы', meta: '4:00' }), 'edge'),
  'Dock section': () => _cdSurf('<div class="ui-hrow"><span class="ui-stitle">Сетка</span>' + _xSw(true) + '</div>', 'section'),
  'Over a picture': () => _cdG('dark', _xB({ over: true, icon: 'focus', label: 'Мой вид' })),
  'Split': () => '<div class="cx-surf flat cx-card"><div class="ui-split">' + _xB({ kind: 'tertiary', cls: 'on-field', icon: 'plan', label: 'Комнаты' }) + '</div></div>',
  'Bar': () => '<div class="cx-surf flat"><div class="ui-bar foot"><span class="cb-xp"><span class="w">Умеренный</span></span></div></div>',
  'Menu divider': () => '<div class="ui-menu cx-m">' + uiMenuRowHtml({ label: 'Копировать' }) + '<div class="ui-sep"></div>' + uiMenuRowHtml({ label: 'Удалить', kind: 'danger' }) + '</div>',
  'Pill': () => _cdPill,
  'Add': () => _xB({ icon: 'plus', label: 'Добавить' }),
  'Empty state': () => uiEmptyHtml({ kind: 'lined', label: 'Существ пока нет.' }),
  'Message': () => '<span class="cx-say">Заголовок, текст, одна кнопка</span>',
  'Rename in place': () => CAT_DRAW_MOLECULES['Rename in place'](),
};

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_EXAMPLES, CAT_TILES };
