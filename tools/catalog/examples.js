'use strict';
// examples.js — each item of the catalog in a real context from the app, put together of the kit's parts the way its screens are today
// (src/pages/mapSettingsPane.js, the libraries, the fight table, …), and a small drawing for its tile. What the app pins to the window
// sits in a frame of catalog.css.

const _xB = (o) => uiButtonHtml(o);
const _xI = (k, n) => uiIcon(k, n);
const _xWin = (kind, title, body, foot, o = {}) => uiWinHtml(Object.assign({ kind, cls: 'cx-exwin', title, close: title === undefined ? undefined : { title: undefined }, body, foot: foot && { buttons: foot } }, o));
const _xCount = (title, n) => ({ html: title + '<span class="mt">' + n + '</span>' });
// A question: confirmDialog.js's window, its title, message and footer.
const _xAsk = (title, msg, ok) => uiWinHtml({ kind: 'w-s', cls: 'cx-exwin', body: '<div class="ui-stack">' + uiTitleHtml({ kind: 'two', label: title }) + uiNoteHtml({ kind: 'read', label: msg }) + '</div>',
  foot: { buttons: [{ label: 'Отмена' }, ok], cls: 'dialog' } });
// The dock: a pane of it with its header and its blocks (mapSettingsPane.js, musicPane.js).
const _xDocked = (html) => '<div class="ui-dock open cx-dock"><div class="ui-dock-pane"><div class="dk-sec">' + html + '</div></div></div>';
const _xReset = kit.press({ kind: 'tertiary', dense: true, label: 'Сбросить' });
const _xSwatches = kit.swatches({ colours: ['#ffffff', '#000000', '#8a8f98', '#e8b23a', '#d9574a'].map((c) => [c]), value: '#ffffff', any: {} });
const _xWell = (icons, at = 0) => kit.well({ items: icons.map((icon, value) => ({ icon, value })), value: at });
const _xGrid = kit.part({ title: 'Сетка', end: [_xReset, kit.switch({ on: true })] }, [kit.block('Тип', _xWell(['gridSquare', 'gridHex'])),
  kit.block('Размер клетки', kit.row2([kit.stepper({ value: '70', unit: 'пикс' }), kit.press({ icon: 'fit', label: 'По карте' })])), kit.block('Цвет', _xSwatches), kit.block('Прозрачность', kit.slider({ value: 25 }), { value: '25%' })]);
const _xRooms = kit.part({ title: 'Комнаты и свет' }, [kit.switches([kit.switchRow({ label: 'Названия комнат', on: true }), kit.switchRow({ label: 'Свет', on: false })]),
  kit.block('План этажа', kit.press({ icon: 'file', label: 'Загрузить план…' }))]);
const _xWeather = kit.part({ title: 'Погода и туман', end: _xReset }, [kit.block('Время суток', _xWell(['none', 'day', 'dusk', 'night'], 1)), kit.block('Погода', kit.pick({ icon: kit.weather('rain'), value: 'Ливень', wide: true })),
  kit.block('Вся карта', kit.beside([kit.press({ label: 'Открыть всё' }), kit.press({ label: 'Скрыть всё' })]))]);
const _xScene = (groups) => _xDocked(_kh(kit.pane({ title: 'Склеп', end: kit.press({ kind: 'tertiary', dense: true, icon: 'twoMaps', label: 'Две карты' }) }, groups)));

// A library pane: its search over the list (.ui-list), group headings, rows with «ещё» under the pointer.
const _xLibRows = uiRowHtml({ edge: true, head: true, fold: true, label: 'Таверна' }) +
  uiRowHtml({ edge: true, cls: 'lib-row', icon: _xI('music', 12), label: 'Дождь над болотом', meta: '2:10' }) +
  uiRowHtml({ edge: true, cls: 'lib-row lit', html: '<span class="ic">' + _xI('music', 12) + '</span><span class="nm">Бой в подземелье</span><span class="mt">4:00</span>' + _xB({ kind: 'icon', dense: true, cls: 'peek lib-more', icon: 'more' }) }) +
  uiRowHtml({ edge: true, play: true, cls: 'lib-row', icon: _xI('play', 12), label: 'Катакомбы', meta: '3:15' });
const _xCard = kit.loaded({ icon: 'file', label: 'Склеп.dd2vtt', sub: '12 комнат, 4 огня', remove: {}, acts: [{ icon: 'polygon', label: 'Комнаты' }, { icon: 'day', label: 'Свет' }] });
const _xMusic = (rows = _xLibRows, over = '') => _xDocked(uiHeadHtml({ kind: 'dock', cls: 'dk-head', title: 'Музыка', end: _xB({ kind: 'tertiary', dense: true, icon: 'plus', label: 'Добавить' }) }) + over +
  '<div class="lib-find">' + uiSearchHtml({ ph: 'Найти трек' }) + '</div><div class="dk-scroll ui-list"><div class="lib-list">' + rows + '</div></div>');

// The fight table: its header, its rows and the bar under them.
const _xFight = '<div class="cx-fight">' + uiHeadHtml({ html: uiFieldHtml({ icon: 'plus', ph: 'Добавить существо', cls: 'cx-grow' }) + _xB({ kind: 'primary', icon: 'play', label: 'Начать бой' }) + _xB({ kind: 'icon', icon: 'x' }) }) +
  '<div class="cx-grid">' + _cdFightRow() + _cdFightRow(true) + '</div>' + uiBarHtml({ kind: 'foot', html: '<span class="w">Умеренный</span><span class="cx-grow"></span>' + _xB({ kind: 'tertiary', icon: 'dup', label: 'Копия' }) }) + '</div>';

// The Bestiary's list: its toolbar bar, its table.
const _xBeast = (rows = ['', 'sel', 'open']) => '<div class="cx-surf flat cx-wide">' + uiBarHtml({ kind: 'head', tick: { on: 'part' }, picked: true, count: 'Выбрано 1', html: _xB({ kind: 'link', label: 'Ещё фильтры' }), end: '12 существ' }) + '<table class="bs-t"><thead><tr>' + _cdHeads + '</tr></thead><tbody>' + rows.map((c) => '<tr class="' + c + '">' + uiCellHtml({ tag: 'td', kind: 'tick', html: uiTickHtml({ on: c === 'sel' }) }) +
    uiCellHtml({ tag: 'td', kind: 'nm', words: true, html: { '': 'Гоблин', sel: 'Огр', open: 'Вампир' }[c], status: c === 'open' && { kind: 'on', cls: 'bs-new', label: 'Новое' } }) + _cdTd('', 'Средний') + _cdTd('dim', 'MM 2024') + '</tr>').join('') + '</tbody></table></div>';

// A list row's menu, open beside the row that called it (libraryList.js, shapeMenu.js).
const _xMenu = uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Переименовать', key: 'Ctrl+R' }) + uiMenuRowHtml({ label: 'В группу', keyHtml: _xI('next', 12) }) +
  uiMenuRowHtml({ label: 'Копия', icon: 'dup' }) + uiSepHtml() + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' }) });
const _xMenuBy = '<div class="cx-pair">' + _xMusic(_xLibRows.replace('peek lib-more', 'peek lib-more open')) + _xMenu + '</div>';
// The toast stack at the bottom of the screen.
const _xToasts = (more = '') => '<div class="cx-toasts">' + more + uiToastHtml({ cls: 'sm-toast', icon: 'trash', label: 'Карта «Склеп» в корзине', action: { label: 'Вернуть', cls: 'undo-btn' }, close: { cls: 'undo-x' } })
  .replace(/<\/div>$/, '<i class="timer cx-timer"></i></div>') + '</div>';
// The toolbar under the map.
const _xTool = (icon, on) => kit.tool({ icon: kit.icon(icon, 18), on });
const _xToolbar = uiToolsHtml({ html: _kh([_xTool('select', true), _xTool('brush'), kit.tool({ kind: 'labeled', icon: kit.icon('polygon', 18), label: 'Комната', chevron: true }), kit.sep({ v: true }), _xTool('plan', true)]) });
// The rail at the dock's edge.
const _xRail = '<div class="ui-dock open"><div class="ui-dock-rail cx-rail-frame">' + [['map', 'Карта', 'active'], ['notes', 'Заметки', 'win'], ['music', 'Музыка', ''], ['fight', 'Бои', '', true]].map(([icon, label, cls, free]) =>
  uiRailHtml({ icon, label, cls, free })).join('') + '</div></div>';
// Pictures: the gallery grid, one picture on the TV.
const _xTile = (cls, name, inner = '') => uiTileHtml({ pic: true, live: cls === 'live', cls: 'lib-pic cx-gth ' + cls, html: inner + uiPlateHtml({ tag: 'span', cls: 'lib-name', label: name }) });
const _xGallery = (edit) => '<div class="cx-surf flat cx-gal"><div class="lib-tiles">' + _xTile('live', 'Портрет', uiStatusHtml({ kind: 'live over', label: 'TV' })) +
  _xTile('', edit ? '' : 'Письмо', edit ? uiFieldHtml({ kind: 'name', value: 'Письмо' }) : '') +
  _xTile('st-hover', 'Карта', '<span class="lib-more">' + _xB({ kind: 'icon', over: true, dense: true, icon: 'more' }) + '</span>') + '</div></div>';
// A monster's page: its reading text with spells, a use, an attack pill.
const _xPageOf = (head, vitals, rest, ed) => '<div class="cx-surf flat cx-read">' + head + uiPageHtml({ cls: 'cx-stack' + (ed ? ' bp-ed' : ''), html: '<div class="cx-stats">' + vitals + '</div>' + rest }) + '</div>';
const _xPage = _xPageOf(uiPageHeadHtml({ name: 'Молодой дракон', sub: 'MM 2024', end: _xB({ kind: 'icon', icon: 'edit' }), shut: _xB({ kind: 'icon', icon: 'collapse' }) }),
  uiStatHtml({ label: 'Класс доспеха', value: '18', note: 'природный доспех' }) + uiStatHtml({ label: 'Хиты', value: '178', note: 'много' }) + uiStatHtml({ kind: 'line', label: 'Инициатива', value: '+4' }) + uiStatHtml({ kind: 'line', label: 'Скорость', value: '40 футов' }),
  uiKvHtml({ label: 'Языки', html: 'Общий, Драконий' }) + uiHeadingHtml({ fold: true, label: 'Действия' }) +
  '<p><b>Дыхание огнём</b> ' + uiCtlHtml({ what: 'Дыхание огнём', label: '1/день', gems: { n: 1 } }) + ' Конус 15 футов, спасбросок Ловкости СЛ 13. ' + uiThingHtml({ kind: 'recharge', label: '5–6' }) + '</p><p><b>Колдовство.</b> По желанию: ' + uiMentionHtml({ label: 'Огненный шар' }) + ' ' +
  uiMentionHtml({ label: 'Щит' }) + ' ' + uiMentionHtml({ kind: 'miss', label: 'Свет' }) + '</p>');
// The minimap with its buttons over the map.
const _xMini = _cdG('dark pic cx-mini', _xB({ over: true, cls: 'faint', icon: 'cell', label: 'Клетка 1″' }) + _xB({ kind: 'icon', over: true, cls: 'faint onair', icon: 'gear' }));
// The notes window: a header with tools, the note's title field, a tree.
const _xNotes = _xWin('w-m', undefined, { cls: 'cx-stack', html: uiFieldHtml({ kind: 'title', value: 'Баровия' }) + uiNoteHtml({ label: 'Связано с 3 картами.' }) }, null, { head: { html: _xB({ kind: 'icon', icon: 'collapse' }) +
  _cdCrumbs('Кампания', 'Баровия') + _xB({ kind: 'icon', icon: 'x' }) } });
// The fight list beside its table (combatFights.js).
const _xSide = '<div class="cx-surf flat cx-side">' + uiSideHtml({ head: { title: 'Ваши бои', end: _xB({ icon: 'plus', label: 'Новый бой' }) }, find: uiSearchHtml({ ph: 'Найти бой' }),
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
  'Long text': () => _xWin('w-m', 'Заметки', { cls: 'cx-stack', html: uiFieldHtml({ kind: 'title', value: 'Баровия' }) +
    uiTextHtml({ bare: true, attrs: { contenteditable: 'plaintext-only' } }).replace('></div>', '>Туман не пускает обратно.</div>') }),
  'Editable text': () => _xEdit,
  'Number stepper': () => _xScene(_xGrid),
  'Colour swatch': () => _xScene(_xGrid),
  'Slider': () => _xScene(_xGrid),
  'Colour picker': () => _xPicker,
  'Progress': () => _xWin('w-s', undefined, '<div class="ui-stack loose">' + uiTitleHtml({ label: 'Сохраняю карту…' }) + uiProgressHtml({ at: 60 }) + '</div>'),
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
  'Popover': () => '<div class="cx-pair">' + _xScene(_xGrid) + '<div class="dk-pop cx-pop">' + _xPop('Цвет сетки', '<div class="cx-stack">' + _kh(_xSwatches) + '<div>' + _xB({ label: 'Сбросить' }) + '</div></div>') + '</div></div>',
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
  'Section title': () => _xScene([_xGrid, _xRooms]),
  'Sub-header': () => _xScene(_xGrid),
  'Note': () => _xStage(_xNotes, '<div class="cx-surf flat cx-card">' + _kh(kit.empty({ title: 'Музыки пока нет', say: 'Добавьте файлы или ссылку.', add: { label: 'Добавить' } })) + '</div>'),
  'Labelled': () => _xScene(_xWeather),
  'Header row': () => _xScene([_xGrid, _xWeather]),
  'Switch row': () => _xScene(_xRooms),
  'Switch row label': () => _xScene(_xRooms),
  'Dock section': () => _xScene([_xGrid, _xRooms]),
  'Bar': () => _xStage(_xBeast(), _xFight),
  'Split': () => _xScene(kit.part({ title: 'Комнаты и свет' }, kit.block('План этажа', _xCard))),
  'Card': () => _xScene(kit.part({ title: 'Комнаты и свет' }, kit.block('План этажа', _xCard))),
  'Dock': () => _xMusic(),
  'Floating bar': () => _xToolbar,
  'Breadcrumbs': () => _xNotes,
  'Player': () => _xMusic(_xLibRows, uiPlayerHtml({ play: _cdRound('pause'), now: 'Дождь над болотом', state: 'Играет', vol: { value: 70 } })),
  'Message': () => _xWin('w-s', undefined, { cls: 'cx-msgpad', html: uiMessageHtml({ html: uiTitleHtml({ kind: 'two', tag: 'div', label: 'Компьютер не может рисовать карту' }) + '<p>Обновите драйвер видеокарты и перезапустите Evermist.</p>' +
    _xB({ kind: 'primary', label: 'Закрыть' }) }) }),
  'Empty state': () => _xDocked(_kh(kit.pane({ title: 'Музыка' }, kit.empty({ title: 'Музыки пока нет', say: 'Добавьте файлы или ссылку.', add: { label: 'Добавить' } })))),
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
  'Table row': () => _cdTab('rest', uiCellHtml({ tag: 'td', kind: 'tick', html: uiTickHtml({ on: true }) }) + _cdTd('nm', 'Огр') + _cdTd('', 'Средний')),
  'Window body': () => '<span class="cx-say">Поля 16 со всех сторон</span>',
  'List under a block': () => _cdSurf(uiRowHtml({ edge: true, icon: _cdSv('music'), label: 'Катакомбы', meta: '4:00' }), 'edge'),
  'Dock section': () => _cdSurf(uiHrowHtml({ title: 'Сетка', end: _cdSw(true) }), 'section'),
  'Over a picture': () => _cdG('dark', _xB({ over: true, icon: 'focus', label: 'Мой вид' })),
  'Split': () => CAT_DRAW_MOLECULES['Split'](),
  'Bar': () => '<div class="cx-surf flat">' + uiBarHtml({ kind: 'foot', html: '<span class="w">Умеренный</span>' }) + '</div>',
  'Menu divider': () => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Копировать' }) + uiSepHtml() + uiMenuRowHtml({ label: 'Удалить', kind: 'danger' }) }),
  'Pill': () => _cdPill,
  'Add': () => _xB({ icon: 'plus', label: 'Добавить' }),
  'Empty state': () => uiEmptyHtml({ kind: 'lined', label: 'Существ пока нет.' }),
  'Message': () => '<span class="cx-say">Заголовок, текст, одна кнопка</span>',
  'Rename in place': () => CAT_DRAW_MOLECULES['Rename in place'](),
};

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_EXAMPLES, CAT_TILES };
