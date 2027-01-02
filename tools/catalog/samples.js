'use strict';
// samples.js — the parts of the library as the catalog shows them: each sample calls the part itself with ordinary words, as a screen
// does, and each scene is a real place of the app put together from them. A sample is [what it shows, the call, the ground it lies on:
// classes of catalog.css]; the call takes `on` and `disabled`, by which catalog.js draws the part's states.

const _sH = (x) => (typeof x === 'string' ? x : _kh(x));
const _sIn = (cls, ...x) => '<div class="' + cls + '">' + x.map(_sH).join('') + '</div>';
const _sIcon = (k, n = 12) => uiIcon(k, n);
const _sRow = (o) => uiRowHtml(Object.assign({ icon: _sIcon('file'), label: 'Склеп', meta: '3:42' }, o));
const _sMenuRows = () => uiMenuRowHtml({ label: 'Переименовать', key: 'Ctrl+R' }) + uiMenuRowHtml({ label: 'В группу', keyHtml: _sIcon('next') }) +
  uiMenuRowHtml({ label: 'Разгруппировать', hint: 'Сначала выберите карту в группе', disabled: true }) + uiSepHtml() + uiMenuRowHtml({ label: 'Удалить', kind: 'danger', key: 'Del' });
const _sTimed = (html) => html.replace(/<\/div>$/, '<i class="timer cx-timer"></i></div>');
const _sPill = (name, hit, dmg, more = {}) => kit.pill({ parts: [more.bonus && { kind: 'mute', label: 'Бонус' }, { label: name, times: more.times }, { kind: 'lift', label: hit }, { kind: 'dmg', icon: 'dmgSlashing', label: dmg, tone: '#d98b5f' }].filter(Boolean) });
const _sFightRow = (gone) => _ctRowHtml({ key: 'ogre', side: 'enemy', struck: gone, cells: [{ key: 'init', kind: 'raised', centre: true, value: '14' }, { key: 'name', value: 'Огр', things: [{ label: 'Отравлен' }], add: { act: 'add' } },
  { key: 'hp', value: '-12' }, { key: 'ac', centre: true, value: '11' }, { key: 'attacks', pills: _sPill('Палица', '+6', '2к8+4') }] });
const _sBeastRow = (name, o) => _tbRowHtml({ key: name, cells: [{ kind: 'nm', x: name, status: o && o.open && 'Новое' }, { x: 'Средний' }, { kind: 'dim', x: 'MM 2024' }], ...o });
const _sBeasts = (rows) => _sIn('cx-surf flat cx-wide', '<table class="bs-t"><thead>' + _tbHeads([{ key: 'name', label: 'Имя' }, { key: 'size', label: 'Размер' }, { key: 'src', label: 'Источник' }], { key: 'name', up: true }) + '</thead><tbody>' + rows.join('') + '</tbody></table>');
const _sCell = (cell, head) => _sIn('cx-grid cx-one', uiTrowHtml({ kind: head && 'head', cls: head ? 'cells-head' : 'cells-row', html: cell }));
const _sCard = (o) => kit.loaded({ icon: 'file', label: 'Склеп.dd2vtt', sub: '12 комнат, 4 огня', remove: {}, ...o });
const _sPlayer = (now) => kit.player({ rest: !now, press: { sign: now ? 'pause' : 'play' }, now: { words: now || 'Ничего не играет' }, state: { words: now ? 'Играет' : 'Выберите трек ниже' }, vol: { value: 70 } });
const _sCrumbs = uiCrumbsHtml([{ label: 'Кампания', press: {} }, { kind: 'last', label: 'Баровия' }]);

const CAT_SAMPLES = {
  'press primary': [['Слово', (o) => kit.press({ kind: 'primary', label: 'Готово', ...o })], ['Большая 36: Показать на ТВ', (o) => kit.press({ kind: 'primary', large: true, label: 'Показать на ТВ', ...o })]],
  'press': [['Слово', (o) => kit.press({ label: 'Карта', ...o })], ['Иконка и слово', (o) => kit.press({ icon: 'plus', label: 'Новый', ...o })], ['Слово и стрелка', (o) => kit.press({ label: 'Ещё', chevron: true, ...o })],
    ['Только иконка', (o) => kit.press({ icon: 'dup', ...o })], ['Плотная 24', (o) => kit.press({ icon: 'plus', label: 'Новый', dense: true, ...o })],
    ['Слоем на строке под указателем', (o) => kit.press({ layer: true, icon: 'reset', label: 'Сбросить', ...o }), 'cx-g lit'],
    ['Поверх светлой картинки', (o) => kit.press({ over: true, icon: 'scrub', label: 'Синхр.', ...o }), 'cx-g snow'], ['Поверх тёмной картинки', (o) => kit.press({ over: true, icon: 'scrub', label: 'Синхр.', ...o }), 'cx-g dark'],
    ['Второе слово тусклым: колонки Кампании', (o) => kit.boardChip({ side: 'Слева', holds: 'Склеп', ...o }), 'cx-g dark']],
  'press tertiary': [['Слово', (o) => kit.press({ kind: 'tertiary', label: 'Сбросить', ...o })], ['Плотная 24', (o) => kit.press({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Сбросить', ...o })],
    ['Действие тоста, синее', (o) => kit.press({ kind: 'accent', label: 'Вернуть', ...o })]],
  'press danger': [['Слово', (o) => kit.press({ kind: 'danger', icon: 'trash', label: 'Удалить', ...o })], ['Красная: последняя кнопка вопроса об удалении', (o) => kit.press({ kind: 'danger', solid: true, label: 'Удалить', ...o })]],
  'press icon': [['28', (o) => kit.press({ kind: 'icon', icon: 'x', ...o })], ['Плотная 24', (o) => kit.press({ kind: 'icon', icon: 'more', dense: true, ...o })], ['Опасная: корзина', (o) => kit.press({ kind: 'icon', danger: true, icon: 'trash', ...o })],
    ['Поверх светлой картинки', (o) => kit.press({ kind: 'icon', over: true, icon: 'more', ...o }), 'cx-g snow'], ['Поверх тёмной картинки', (o) => kit.press({ kind: 'icon', over: true, icon: 'more', ...o }), 'cx-g dark']],
  'press link': [['Отдельно', (o) => kit.press({ kind: 'link', label: 'Ещё фильтры', ...o })], ['В предложении', (o) => kit.note(['Или ', kit.press({ kind: 'link', label: 'сбросьте их', ...o }), '.'])]],
  'uiToolHtml': [['Иконка', (o) => kit.tool({ icon: kit.icon('brush', 18), ...o })], ['Со словом', (o) => kit.tool({ kind: 'labeled', icon: kit.icon('plan', 18), label: 'Комната', ...o })],
    ['Со словом и стрелкой списка', (o) => kit.tool({ kind: 'labeled', icon: 'polygon', label: 'Комната', list: { act: 'shapes' }, ...o })]],

  'uiWellHtml': [['Слова', () => kit.well({ items: [{ label: 'Выкл', value: 0 }, { label: '2K', value: 1 }, { label: '4K', value: 2 }], value: 1 })], ['Иконки', () => kit.well({ items: ['plan', 'line', 'wall'].map((icon, value) => ({ icon, value })), value: 0 })],
    ['Режим в руке синим, со стрелкой списка', () => kit.well({ tint: true, snug: true, items: [{ icon: 'select', value: 0 }, { icon: 'polygon', value: 1, list: {} }], value: 1 })],
    ['Облака тумана в своих цветах', () => kit.well({ items: [['cloudOff', 'reveal'], ['cloudHalf', 'half'], ['cloudSolid', 'shroud']].map(([icon, cloud]) => ({ icon, cloud, value: cloud })), value: 'half' })],
    ['Плотный 24: сила состояния в меню', () => kit.well({ dense: true, items: [1, 2, 3, 4].map((n) => ({ label: String(n), value: n })), value: 2 })],
    ['Ждёт ответа', () => kit.well({ need: true, items: [{ label: '42', value: 1 }, { label: '55', value: 2 }, { label: 'Другой', value: 3 }] })]],
  'uiWellItemHtml': [['Слово', (o) => kit.well({ snug: true, items: [{ label: 'Авто', ...o }] })], ['Иконка', (o) => kit.well({ snug: true, items: [{ icon: 'plan', ...o }] })],
    ['Картинка в своём цвете: тема тумана', (o) => kit.well({ snug: true, items: [{ icon: 'flask', tone: 'rgb(140,255,70)', ...o }] })],
    ['Враг', (o) => kit.well({ snug: true, items: [{ label: 'Враг', side: 'enemy', ...o }] })], ['Союзник', (o) => kit.well({ snug: true, items: [{ label: 'Союзник', side: 'ally', ...o }] })]],
  'uiSwitchHtml': [['Выключен', (o) => kit.switch({ on: false, disabled: o.disabled })], ['Включён', (o) => kit.switch({ on: true, disabled: o.disabled })]],
  'uiTickHtml': [['Пустой', (o) => uiTickHtml({ on: false, disabled: o.disabled })], ['Отмечен', () => uiTickHtml({ on: true })], ['Отмечена часть', () => uiTickHtml({ on: 'part' })], ['Уже есть, второй раз не выбрать', () => uiTickHtml({ on: 'done' })],
    ['В строке меню', () => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ check: false, icon: uiTickHtml({ on: true, mark: true }), label: 'Дракон', key: '12' }) })]],

  'uiFieldHtml': [['Само поле ввода', () => kit.type({ value: 'Огонь' }), 'cx-w'], ['Пустое, с подсказкой', () => kit.type({ ph: 'Найти' }), 'cx-w'], ['Поиск', () => kit.search({ value: 'Гоблин' }), 'cx-w'],
    ['С приставкой и единицей', () => kit.toolNumber({ pre: 'Ш', value: '100', unit: '%' })], ['Число: вводят, тянут за стрелку, берут из списка', () => kit.sizeField({ value: '20', unit: 'фт' })],
    ['Выключено: вручную', (o) => kit.sizeField({ value: null, hand: 'Вручную', off: o.disabled || 'Размер берётся с карты' })], ['Поле выбора', () => kit.pick({ icon: kit.icon('plan'), value: 'Яд' })],
    ['Список', () => uiSelectHtml({ options: [['0', 'От 0'], ['1', '1/2']] }), 'cx-w'], ['Большое 36: поиск', () => kit.search({ kind: 'large', ph: 'Искать' })], ['Над картой, на своей тени', () => kit.type({ kind: 'float', value: '12', unit: 'фт' }), 'cx-w'],
    ['Число для одной части: один угол комнаты', () => kit.type({ kind: ['float', 'part'], icon: 'cornerOne', value: '12' }), 'cx-w'], ['Ждёт ответа', () => kit.type({ need: true }), 'cx-w'], ['Заголовок: имя заметки', () => kit.type({ kind: 'title', value: 'Склеп' })]],
  'uiTextHtml': [['На своей плашке, с подсказкой', () => kit.longText({ ph: 'Что здесь, что видит партия' }), 'cx-text'], ['Прямо в окне: плашка под указателем', () => kit.noteField({ ph: 'Что здесь, что видит партия' }), 'cx-text']],
  'uiEditHtml': [['Значение в строке', () => kit.line('Скорость', kit.field('speed', '30 футов')), 'cx-surf section'], ['Пустое, с подсказкой', () => kit.line('Размер', kit.field('size', '', 'Размер, тип')), 'cx-surf section'],
    ['Длинное: светится весь абзац', () => kit.para(kit.field('lore', 'Маленький и злой, живёт в пещерах и ворует кур.', '', { long: true })), 'cx-surf section']],
  'stepper': [['Значение с единицей', () => kit.stepper({ value: '70', unit: 'пикс' }), 'cx-step']],
  'uiSliderHtml': [['Линия', (o) => kit.slider({ value: 40, disabled: o.disabled }), 'cx-slider']],
  'uiSwatchHtml': [['Готовые цвета и любой цвет', () => _sSwatches()], ['Образец в поле', () => uiSwatchHtml({ sample: true, c: '#d9574a' })]],
  'uiPickerHtml': [['Целиком', () => kit.picker({ label: 'Цвет', value: '#ff7700', alpha: 60 }), 'cx-picker']],

  'uiRowHtml': [['Иконка, имя, мета', (o) => _sRow({ on: o.on, attrs: { 'aria-disabled': o.disabled && 'true', title: o.disabled } }), 'cx-surf'], ['Строка клавиш', () => _sRow({ cls: 'hot' }), 'cx-surf'], ['Отмечена', () => _sRow({ sel: true }), 'cx-surf'], ['Играет', () => _sRow({ play: true, icon: uiLevelHtml() }), 'cx-surf'],
    ['Во всю ширину панели, кнопка меню под указателем', () => _liRowHtml({ key: 'r', name: 'Дождь', icon: _sIcon('sound'), meta: '3:15' }), 'cx-surf edge'], ['На плашке: источник в поле', () => kit.fileLine({ icon: 'file', label: 'Храм', remove: {} }), 'cx-surf wide'],
    ['Ничего не загружено', () => _liBlankHtml(), 'cx-surf edge'], ['Ошибка', () => kit.workLine({ say: 'Не прочитано', why: 'Страница закрыта' }), 'cx-surf wide'], ['Строка-ссылка в разделе', () => kit.wayLine({ label: 'Корзина', value: '3' }), 'cx-surf wide'],
    ['Дерево Заметок', () => [['Баровия', 0, true], ['Деревня', 1], ['Замок', 1, false, true]].map(([name, level, kids, current]) => _liRowHtml({ key: name, name, level, kids, open: true, current, icon: _sIcon('file') })).join(''), 'cx-surf wide'],
    ['Две строки', () => kit.keptLine({ label: 'Склеп', sub: 'Осталось 12 дней', press: { label: 'Вернуть' } }), 'cx-surf wide'], ['Служба, к которой подключено приложение', () => kit.serviceLine({ mark: 'drive', label: 'Google Drive', state: { say: 'Подключено', live: true }, press: { label: 'Отключить' } }), 'cx-surf wide'],
    ['Без наведения, с номером и состоянием', () => kit.row({ kind: 'still', num: '12', label: 'Вход', status: { say: 'Пусто' } }), 'cx-surf wide'], ['Что-то не вышло', () => kit.row({ kind: ['still', 'warn'], icon: 'warn', label: '2 карты не прочитаны', end: kit.press({ kind: 'link', label: 'Ещё раз' }) }), 'cx-surf wide'],
    ['Найденное: имя, где лежит, слова из заметки, действие', () => kit.row({ kind: ['found', 'two', 'hot'], lines: true, pic: '', label: 'Склеп', status: { kind: 'live', say: 'На ТВ' }, meta: 'Баровия', sub: ['за алтарём спрятан ', kit.bold('склеп')], enterSays: 'Открыть карту' }), 'cx-surf cx-wide'],
    ['В отступе окна', () => _sRow({ ink: true }), 'cx-surf ink']],
  'uiRowHtml head': [['Заголовок над строками', () => _liSectionHtml({ key: 't', name: 'Таверна' }, _liRowHtml({ key: 'r', name: 'Дождь', icon: _sIcon('music'), meta: '2:10' })), 'cx-surf edge']],
  'uiCellHtml': [['Имя, значение, источник', () => _sBeasts([_sBeastRow('Огр')])], ['Найдена по тексту', () => _sBeasts([_sBeastRow('Огр', { found: { pre: '…бьёт ', hit: 'палиц', post: 'ей и ревёт…' } })])],
    ['Строка боя: инициатива, имя с состоянием, хиты, КД, атаки', () => _sIn('cx-grid', _sFightRow())], ['Счёт: от чего, строка, итог', () => _sCell(_ctCell({ key: 'hp', value: '-4 -9', calc: { from: ['22', ''], total: '9' } }))],
    ['Подсказка, что вводить', () => _sCell(_ctCell({ key: 'hp', value: '', ph: '-12 урон', sample: true }))], ['Заголовок, который сортирует', () => _sCell(_ctHead({ key: 'i', label: 'Иниц.', sort: true, fixed: true }, {}), true)],
    ['Строки не по порядку', () => _sCell(_ctHead({ key: 'i', label: 'Иниц.', sort: true, fixed: true }, { lit: true }), true)]],
  'uiTrowHtml': [['Бестиарий: в покое, отмечена, открыта', () => _sBeasts([_sBeastRow('Гоблин'), _sBeastRow('Огр', { on: true }), _sBeastRow('Вампир', { open: true })])], ['Бой: в строю и побеждён', () => _sIn('cx-grid', _sFightRow(), _sFightRow(true))]],
  'library': [['Целиком', () => catMusicPane(_sTracks())]],
  'scrollbar': [['Видна', () => _sIn('cx-scroll', '<div></div>')]],

  'uiMenuHtml': [['С клавишами, причиной и опасной строкой', () => uiMenuHtml({ cls: 'cx-m', rows: _sMenuRows() })],
    ['С галочками и иконками', () => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Многоугольник', icon: 'polygon', key: 'P', on: true }) + uiMenuRowHtml({ label: 'Прямоугольник', icon: 'rect', key: 'R', cls: 'hot' }) })],
    ['Шапка и подвал во всю ширину', () => uiMenuHtml({ kind: 'flush', cls: 'cx-m', head: uiSubHtml({ label: 'Размещено 31 из 88' }), rows: uiMenuRowHtml({ num: '1.', label: 'Зал' }) + uiMenuRowHtml({ num: '2.', label: 'Склеп', used: 'Уже на карте' }), foot: uiMenuRowHtml({ label: 'Заменить текст' }) })],
    ['Выбор синим, без галочек', () => uiMenuHtml({ kind: 'tint', cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Ливень', on: true }) + uiMenuRowHtml({ label: 'Снег' }) })]],
  'uiMenuRowHtml': [['Иконка и клавиша', { icon: 'cone', label: 'Конус', key: 'C' }], ['Две строки', { label: 'Из файла', hint: 'Экспорт или книга' }], ['Строка клавиш', { label: 'Огр', key: '3', cls: 'hot' }], ['Опасная', { label: 'Удалить', kind: 'danger', key: 'Del' }],
    ['Стрелка подменю', { label: 'В группу', keyHtml: _sIcon('next') }], ['Иконка в цвете эффекта', { kind: 'hue', label: 'Огонь', icon: '<span class="ui-ic" style="--c:#ff8a4c">' + _sIcon('flame', 16) + '</span>' }], ['Уже на карте', { num: '13.', label: 'Крипта', used: 'Уже на карте' }]]
    .map(([name, r]) => [name, (o) => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ ...r, on: o.on, hint: o.disabled || r.hint, disabled: !!o.disabled }) })]),
  'uiSepHtml': [['В меню', () => uiMenuHtml({ cls: 'cx-m', rows: uiMenuRowHtml({ label: 'Копировать' }) + _kh(kit.sep()) + uiMenuRowHtml({ label: 'Вставить' }) })], ['В полосе инструментов', () => _sToolbar()]],
  'uiTipHtml': [['Имя, вид и заметка', () => uiTipHtml({ title: 'Страд', kindWord: 'Монстр', label: 'Хозяин замка, знает о партии всё.' })], ['Правило целиком', () => uiTipHtml({ kind: 'rule', title: 'Отравленный', kindWord: 'Состояние', html: '<p>Помеха на броски атаки.</p><p>Помеха на проверки характеристик.</p>' })]],
  'uiPopHtml': [['260', () => _sPop()], ['Широкая 320', () => _sPop('wide')]],
  'uiToastHtml': [['Иконка, текст, действие, закрыть', () => _sTimed(uiToastHtml({ icon: 'trash', label: 'Карта «Склеп» в корзине', action: { label: 'Вернуть' }, close: {} }))], ['Одиночный', () => uiToastHtml({ kind: 'solo', icon: 'info', label: 'Нечего отменять' })],
    ['Заголовок и текст, без стрелки', () => uiToastHtml({ title: 'Карта без видеокарты', label: 'Всё будет работать медленно.', action: { label: 'Понятно' } })],
    ...[['above', 'Подсказка над тем, что назвала'], ['below', 'Под ним'], ['left', 'Слева от него'], ['right', 'Справа от него']].map(([kind, say]) => [say, () => uiToastHtml({ kind, title: 'Откройте комнату', label: 'Нарисуйте комнату и щёлкните облако.', action: { label: 'Понятно' } })])],

  'uiWinHtml': [['w-s', 'Вопрос, 360'], ['w-m', 'Список, 480'], ['w-l', 'Справка, 720']].map(([kind, say]) => [say, () => uiWinHtml({ kind, cls: 'cx-exwin', title: 'Текст модуля', close: {}, body: uiNoteHtml({ label: 'Текст ещё не загружен.' }), foot: { buttons: [{ label: 'Отмена' }, { kind: 'primary', label: 'Выбрать файл' }] } })]),
  'uiOverHtml': [['Затемнение', () => uiOverHtml({ html: '' }).replace(' hidden', ''), 'cx-veil']],
  'float': [['Шапка над страницей', () => _sNotes()]],
  'uiSideHtml': [['Рядом со страницей', () => _sSide()], ['Один во всё окно', () => _sSide('whole')]],
  'uiEdgeHtml': [['', 'Правый край списка'], ['left', 'Левый край дока'], ['in bottom', 'Низ окна'], ['in corner', 'Угол окна'], ['col', 'Столбец таблицы'], ['split', 'Между двумя картами']].map(([kind, say]) => [say, () => uiEdgeHtml({ kind, cls: 'drag' }), 'cx-surf flat cx-edge']),
  'uiHeadHtml': [['Окно', () => uiHeadHtml({ title: { html: 'Текст модуля<span class="mt">24</span>' }, close: {} }), 'cx-surf win'],
    ['С кнопками слева и крошками', () => uiHeadHtml({ html: _sH([kit.press({ kind: 'icon', icon: 'sidebar' }), kit.press({ kind: 'icon', icon: 'back' })]) + _sCrumbs + _sH(kit.press({ kind: 'icon', icon: 'x' })) }), 'cx-surf win'],
    ['В доке', () => uiHeadHtml({ kind: 'dock', title: 'Музыка', end: _sH(kit.press({ icon: 'plus', label: 'Добавить' })) }), 'cx-surf win'], ['Шапка списка рядом с окном', () => uiHeadHtml({ kind: 'list', title: 'Ваши бои', end: _sH(kit.press({ icon: 'plus', label: 'Новый бой' })) }), 'cx-surf win']],
  'uiTitleHtml': [['В шапке', () => kit.title('Корзина')], ['Вопрос в несколько строк', () => kit.title('Удалить бой «Засада в лесу у старой мельницы»?', { two: true }), 'cx-surf section']],
  'uiFootHtml': [['Подвал с линией', () => uiFootHtml([{ label: 'Отмена' }, { kind: 'primary', label: 'Готово' }]), 'cx-surf win'], ['Вопрос: без линии', () => uiFootHtml([{ label: 'Отмена' }, { kind: 'danger', solid: true, label: 'Удалить' }], { cls: 'dialog' }), 'cx-surf win']],
  'uiBodyHtml': [['Поля 16 со всех сторон', () => kit.body([kit.note('Первый блок.'), kit.note('Второй, в 16 под ним.')], { blocks: true }), 'cx-surf win']],
  'uiSectionHtml': [['Заголовок', () => uiSectionHtml({ label: 'Сетка' })], ['Со стрелкой и числом', () => uiSectionHtml({ tag: 'div', fold: true, label: 'Встречается в', count: 3 })], ['Среди строк списка', () => _sH(kit.rowsTitle('Карты')) + _sRow({}), 'cx-surf'],
    ['Враг в подвале боя', () => uiSectionHtml({ kind: 'side-enemy', label: 'Гоблин' })], ['Союзник в подвале боя', () => uiSectionHtml({ kind: 'side-ally', label: 'Страж' })]],
  'uiSubHtml': [['Тусклый', () => uiSubHtml({ label: 'Тип сетки' })], ['Со значением справа', () => uiSubHtml({ label: 'Прозрачность', value: '25%' })], ['Синий: ждёт ответа', () => kit.labelled('Какой экран — ТВ?', kit.well({ need: true, items: [{ label: 'Экран 1', value: 1 }, { label: 'Экран 2', value: 2 }] }), undefined, true)]],
  'uiNoteHtml': [['Пояснение', () => kit.note('Окно ТВ — на телевизоре.')], ['Сообщение, которое читают целиком', () => kit.note('Бой уйдёт в корзину на 30 дней.', { kind: 'read' })], ['Что пошло не так', () => kit.note('Этот файл не прочитать.', { kind: 'err' })],
    ['Одна строка среди кнопок', () => kit.note('Хранится 30 дней', { kind: 'line' })]],
  'uiLabelledHtml': [['Над колодцем', () => kit.labelled('Сжимать большие карты', kit.well({ items: [{ label: 'Выкл', value: 0 }, { label: '2K', value: 1 }], value: 0 })), 'cx-surf section'], ['Над полем', () => kit.labelled('Погода', kit.search({ value: 'Ливень' })), 'cx-surf section'],
    ['Над строками списка', () => kit.labelled('Показать карту на', kit.stacked(kit.row({ kind: 'plate', button: true, label: 'Экран 2', meta: 'Full HD' }))), 'cx-surf section']],
  'uiHrowHtml': [['Заголовок, кнопка, переключатель', () => uiHrowHtml({ title: 'Сетка', end: _sH([_sReset(), kit.switch({ on: true })]) }), 'cx-surf section']],
  'uiSwitchRowHtml': [['Включено', () => kit.switchRow({ label: 'Названия комнат', on: true }), 'cx-surf section'], ['Выключено', (o) => kit.switchRow({ label: 'Свет', disabled: o.disabled }), 'cx-surf section']],
  'uiDockHtml': [['Рельс и открытая панель', () => uiDockHtml({ kind: 'open', cls: 'cx-flex', rail: _sRail(), pane: _sH(kit.pane({ title: 'Карта' }, kit.part({ title: 'Сетка' }, kit.note('Раздел панели.')))) }), 'cx-surf flat']],
  'uiSecHtml': [['Целиком', () => _sGrid(), 'cx-surf flat']],
  'uiCardHtml': [['Со своими действиями', () => _sCard({ acts: [{ icon: 'polygon', label: 'Комнаты' }, { icon: 'day', label: 'Свет' }] }), 'cx-surf section'],
    ['Раскрывается: выпуск в «Что нового»', () => [kit.foldCard({ num: '6.16.3', label: 'Меню закрываются одинаково', meta: '24 дек.' }, 'Текст'), kit.foldCard({ num: '6.16.2', label: 'Надпись не закрывает миникарту', meta: '24 дек.', open: true }, kit.note('Надпись «На ТВ» стоит рядом с миникартой.', { kind: 'read' }))], 'cx-surf cx-wide']],
  'uiPlayerHtml': [['Играет', () => _sPlayer('Дождь над болотом'), 'cx-surf flat'], ['Ничего не выбрано', () => _sPlayer(''), 'cx-surf flat']],
  'uiToolsHtml': [['Панель инструментов', () => _sToolbar()], ['Ряд над ней', () => uiToolsHtml({ kind: 'over', html: _sH([kit.note('Обведите клетку карты', { kind: 'line' }), kit.press({ label: 'Готово' })]) })], ['Плотная, вокруг кнопок 24', () => uiToolsHtml({ kind: 'over dense', html: _sH([kit.press({ kind: 'icon', dense: true, icon: 'dash' }), kit.press({ kind: 'icon', dense: true, icon: 'plus' })]) })]],
  'uiCrumbsHtml': [['Середина свёрнута', () => uiCrumbsHtml([{ label: 'Кампания', press: {} }, { kind: 'more', label: '…', press: {} }, { label: 'Баровия', press: {} }, { kind: 'last', label: 'Склеп' }])]],
  'uiBarHtml': [['Над списком', () => _sFilters(), 'cx-surf flat cx-wide'], ['Отмечены строки', () => _sFilters(true), 'cx-surf flat cx-wide'], ['Слова над страницей', () => uiBarHtml({ kind: ['head', 'strip'], html: _sH(kit.strip(['Копия из боя. ', kit.bold('КД 15'), ', в записи 13.'], kit.press({ label: 'Сохранить в Бестиарий' }))) }), 'cx-surf flat cx-wide'],
    ['Внизу окна', () => kit.bar({ kind: 'foot' }, kit.keyNote(['Enter'], 'открыть')), 'cx-surf flat']],
  'uiMessageHtml': [['В окне', () => uiMessageHtml({ html: _sH([kit.title('Компьютер не может рисовать карту', { two: true }), kit.para('Обновите драйвер видеокарты.'), kit.press({ kind: 'primary', label: 'Закрыть' })]) }), 'cx-surf win pad'],
    ['Поверх картинки: ждёт телевизор', () => kit.miniWait('Жду телевизор…', kit.press({ label: 'Отмена' })), 'cx-onmap cx-box']],
  'uiEmptyHtml': [['С кнопкой Добавить', () => kit.empty({ title: 'Музыки пока нет', say: 'Добавьте файлы.', add: { label: 'Добавить' } }), 'cx-surf flat cx-card'], ['Строкой таблицы', () => kit.empty({ kind: 'lined', say: 'Существ пока нет.' }), 'cx-surf flat cx-card'],
    ['Поиск ничего не нашёл', () => kit.empty({ title: 'Ничего не найдено' }), 'cx-surf flat cx-card'], ['На Кампании', () => kit.empty({ kind: 'over', title: 'Добавьте карты', say: 'Любая картинка или видео карты.', add: { label: 'Добавить карты' } }), 'cx-onmap']],
  'uiProgressHtml': [['Известно, сколько осталось', () => kit.progress({ value: 60 }), 'cx-slider'], ['Конец неизвестен', () => kit.progress({ value: 'wait' }), 'cx-slider'], ['Линия по краю окна', () => kit.progress({ kind: 'line', value: 'wait' }), 'cx-slider']],
  'uiRailHtml': [['Вкладка', (o) => uiRailHtml({ icon: 'music', label: 'Музыка', cls: o.on ? 'active' : '', disabled: o.disabled }), 'cx-rail'], ['Окно открыто', () => uiRailHtml({ icon: 'notes', label: 'Заметки', cls: 'win' }), 'cx-rail']],
  'add': [['Плюс и слово', () => kit.add('Добавить')]],

  'uiPageHtml': [['Как читают', () => _sMonster(), 'cx-surf flat cx-read']],
  'uiPageHeadHtml': [['Чтение', () => _sHead(), 'cx-surf edge cx-read'], ['Правка', () => kit.editHead({ name: 'Огр', source: 'MM 2024' }), 'cx-surf edge cx-read']],
  'uiStatHtml': [['Класс доспеха, скорость, характеристика, слова', () => _sVitals(), 'cx-surf flat cx-read']],
  'uiHeadingHtml': [['Со стрелкой', () => uiHeadingHtml({ fold: true, label: 'Действия' }), 'cx-surf section'], ['Свёрнут, с числом', () => uiHeadingHtml({ fold: false, label: 'Упоминается в', count: 3 }), 'cx-surf section'], ['Внутри текста', () => kit.heading('Логово'), 'cx-surf section']],
  'uiGemsHtml': [['Один потрачен', () => uiGemsHtml({ n: 4, spent: 1 })], ['Все потрачены', () => uiGemsHtml({ n: 2, spent: 2 })]],

  'uiThingHtml': [['Вещь', { label: '1/4' }], ['Состояние', { kind: 'warn', label: 'Ослеплён' }], ['Попадание', { kind: 'lift', label: '+7' }], ['Бонусное действие', { kind: 'mute', label: 'Бонус' }], ['Урон в цвете вида', { kind: 'dmg', label: '2к6+3', attrs: { style: '--c:#d98b5f' } }],
    ['Перезарядка', { kind: 'recharge', label: '5–6' }], ['Признак Pathfinder', { kind: 'text', label: 'Нежить' }], ['Обрезано многоточием', { kind: 'warn', clip: true, label: 'Отравлен' }, 'cx-clip'], ['Квадрат добавления', { kind: 'add', tag: 'button', icon: 'plus' }]]
    .map(([name, x, on]) => [name, () => uiThingHtml(x), on]),
  'uiPillHtml': [['Атака', () => _sPill('Когти', '+5', '2к6+3', { times: 2 })], ['Бонусным действием', () => _sPill('Скрытный удар', '+5', '1к6+3', { bonus: true })], ['Три бонуса попадания Pathfinder', () => kit.pill({ parts: [{ label: 'Палица' }, { kind: 'lift', marks: ['+12', '7', '2'] }, { kind: 'dmg', label: '2к10+7', tone: '#e3dfd7' }, { kind: 'warn', label: 'Сбивание' }] })],
    ['Мультиатака', () => kit.pills([_sPill('Скимитар', '+4', '1к6+2'), _sPill('Укус', '+4', '1к4+2')], { times: 2 })], ['Не прочитана', () => kit.pill({ dashed: true, parts: [{ label: 'Дыхание' }] })], ['Не помещается в строку', () => _sPill('Двуручный меч', '+5', '2к6+3', { times: 3 }), 'cx-pf']],
  'uiCtlHtml': [['Ячейки уровня', () => _sCounter('3', 3, 1)], ['Без слов, в тексте', () => kit.para(['Панцирь держит ', _sCounter(undefined, 4, 1), ' попадания.']), 'cx-surf section'], ['Всё потрачено', () => _sCounter('5', 2, 2)]],
  'uiValueHtml': [['В ссылке и само в тексте', () => kit.para(_kn('Цель ' + uiMentionHtml({ label: 'Испуганный', tail: uiValueHtml(2), whole: {} }) + ', потом ' + uiValueHtml(1) + '.')), 'cx-surf section']],
  'doc': [['Страница', () => _sDoc(), 'cx-surf section']],
  'uiStatusHtml': [['Тусклое', () => uiStatusHtml({ label: 'Пусто' })], ['Синее', () => uiStatusHtml({ kind: 'on', label: 'Установлена' })], ['Зелёное: на ТВ', () => uiStatusHtml({ kind: 'live', label: 'На ТВ' })], ['На тёмной плашке поверх картинки', () => uiStatusHtml({ kind: 'live over', label: 'TV' }), 'cx-g dark']],
  'uiKeyHtml': [['Слово', () => kit.keycap('Ctrl')], ['Стрелка', () => kit.keycap({ icon: 'up' })]],
  'uiTileHtml': [['Плитка', (o) => uiTileHtml({ tag: 'button', cls: 'cx-tile', on: o.on })], ['На ТВ', () => uiTileHtml({ live: true, cls: 'cx-tile' })]],
  'uiPicHtml': [['Кнопки миникарты', () => uiPicHtml({ cls: 'cx-flex', html: _sH([kit.miniPress({ faint: true, icon: 'focus', label: 'Мой вид' }), kit.miniPress({ faint: true, bare: true, air: true, icon: 'gear' }), kit.miniPress({ faint: true, bare: true, open: true, icon: 'more' }), kit.miniPress({ faint: true, bare: true, lit: true, icon: 'more' })]) }), 'cx-g dark'],
    ['Одна из двух карт, выбрана правая', () => uiPicHtml({ kind: 'pick', cls: 'cx-print cx-half' }) + uiPicHtml({ kind: 'pick', cls: 'cx-print cx-half on' }), 'cx-prints']],
  'uiFieldHtml name': [['Имя в строке', () => _liNameHtml({ value: 'Катакомбы' }), 'cx-w'], ['Имя трека, который звучит', () => _liRowHtml({ key: 'r', name: 'Катакомбы', bars: true, playing: true, meta: '4:00' }, _liNameHtml({ value: 'Катакомбы' })), 'cx-surf edge wide']],
  'uiPlateHtml': [['Группа', () => uiPlateHtml({ label: 'Баровия', count: 4 }), 'cx-onmap'], ['Выбранная', () => uiPlateHtml({ kind: 'sel', label: 'Валлаки', count: 2 }), 'cx-onmap'], ['Дорога', () => uiPlateHtml({ label: 'Старый тракт' }), 'cx-onmap']],
  'uiMapCardHtml': [['Вблизи: карта, открытая, выбранная, ещё три', () => _sCards(false) + uiPrintHtml({ kind: 'more', cls: 'cx-print', label: '+3' }), 'cx-onmap cx-prints'], ['Издали', () => _sCards(true), 'cx-onmap cx-prints']],
  'uiInsertHtml': [['Куда встанет строка, и что несут', () => _sRow({ edge: true }) + _sIn('cx-insert', uiInsertHtml().replace(' hidden', '')) + _sRow({ edge: true, label: 'Мельница' }) + _sRow({ edge: true, cls: 'ui-ghost cx-ghost', label: 'Башня' }), 'cx-surf edge wide'],
    ['Между двумя рядом', () => uiTileHtml({ cls: 'cx-tile' }) + uiInsertHtml({ up: true, cls: 'cx-upline' }).replace(' hidden', '') + uiTileHtml({ cls: 'cx-tile' }), 'cx-between'], ['Рамка выбора', () => uiMarqueeHtml({ cls: 'cx-fill' }), 'cx-onmap cx-box']],
  'uiDropzoneHtml': [['Над панелью', () => uiDropzoneHtml({ cls: 'cx-zone', label: 'Отпустите, чтобы добавить' })], ['Над всем окном', () => uiDropzoneHtml({ kind: 'large', cls: 'cx-zone', label: 'Отпустите, чтобы загрузить' })], ['Стоит в окне и ждёт файл', () => kit.dropPlace('Перетащите сюда PDF', { icon: 'file', label: 'Выбрать файл' })]],
  'uiMentionHtml': [['Карта, существо и то, чего нет', () => kit.para(_kn('Письмо от ' + uiMentionHtml({ label: 'Баровия' }) + ' унёс ' + uiMentionHtml({ label: 'Страд', attrs: { 'data-kind': 'monster' } }) + ', а не ' + uiMentionHtml({ kind: 'miss', label: 'Гость' }) + '.')), 'cx-surf section'],
    ['Заклинания со своим счётом', () => _sSpells(), 'cx-surf section']],
  'minimap': [['tv-off', 'Телевизор найден, не показывает'], ['tv-live', 'Показывает']].map(([is, say]) => [say, () => _sIn('ui-screen cx-screen ' + is, '<div class="ui-screen-in"></div>'), 'cx-onmap']),
  // On a page of its own, since it draws over a whole TV (turns.html).
  'tv.turns': [['Пять ходов на экране', () => '<iframe class="cx-turns" src="catalog/turns.html" title="Очередь хода"></iframe>']],
  'uiFrameHtml': [['Вид игроков', () => uiFrameHtml({ cls: 'cx-frame', label: 'Вид игроков' }), 'cx-framed'], ['Что откроет «Открыть всё»', () => uiFrameHtml({ kind: 'glow', cls: 'cx-frame', attrs: { style: '--fp-c:var(--cloud-reveal);--fp-glow:var(--cloud-reveal-glow)' } }), 'cx-framed']],
};

// ── What the samples and the scenes share ──
const _sReset = () => kit.press({ kind: 'tertiary', dense: true, label: 'Сбросить' });
const _sSwatches = () => kit.swatches({ colours: ['#ffffff', '#000000', '#8a8f98', '#e8b23a', '#d9574a'].map((c) => [c]), value: '#ffffff', any: {} });
const _sWell = (icons, at) => kit.well({ items: icons.map((icon, value) => ({ icon, value })), value: at });
const _sGrid = () => kit.part({ title: 'Сетка', end: [_sReset(), kit.switch({ on: true })] }, [kit.block('Тип', _sWell(['gridSquare', 'gridHex'], 0)), kit.block('Размер клетки', kit.row2([kit.stepper({ value: '70', unit: 'пикс' }), kit.press({ icon: 'fit', label: 'По карте' })])),
  kit.block('Цвет', _sSwatches()), kit.block('Прозрачность', kit.slider({ value: 25 }), { value: '25%' })]);
const _sRail = () => [['map', 'Карта', 'active'], ['notes', 'Заметки', 'win'], ['music', 'Музыка', ''], ['fight', 'Бои', '']].map(([icon, label, cls]) => uiRailHtml({ icon, label, cls })).join('');
const _sToolbar = () => uiToolsHtml({ html: _sH([kit.tool({ icon: kit.icon('select', 18), on: true }), kit.tool({ icon: kit.icon('brush', 18) }), kit.tool({ kind: 'labeled', icon: 'polygon', label: 'Комната', list: { act: 'shapes' } }), kit.sep({ v: true }), kit.tool({ icon: kit.icon('plan', 18), on: true })]) });
const _sPop = (kind) => uiPopHtml({ kind, title: 'Цвет сетки', close: {}, body: uiBodyHtml({ html: _sH([_sSwatches(), kit.press({ label: 'Сбросить' })]), kind: 'blocks' }), attrs: { hidden: false } });
const _sTracks = (menu) => _liSectionHtml({ key: 't', name: 'Таверна' }, _liRowHtml({ key: 'a', name: 'Дождь над болотом', icon: _sIcon('music'), meta: '2:10' }) + _liRowHtml({ key: 'b', name: 'Бой в подземелье', icon: _sIcon('music'), meta: '4:00', current: true }).replace('lib-more peek', 'lib-more' + (menu ? ' open' : '')) +
  _liRowHtml({ key: 'c', name: 'Катакомбы', bars: true, playing: true, meta: '3:15' }));
const _sDocked = (x) => _sIn('ui-dock open cx-dock', _sIn('ui-dock-pane', _sIn('dk-sec', x)));
// A library's pane in the dock, `rows` in its list. The live example hangs its own there (stage.js).
const catMusicPane = (rows, over) => _sDocked(_kh(kit.library({ title: 'Музыка', add: { label: 'Добавить' }, find: { ph: 'Найти трек' }, over })).replace(/class="lib-list"[^>]*>/, (m) => m + rows));
const _sFilters = (ticked) => kit.tableBar({ tick: { on: ticked ? 'part' : false }, filters: [kit.filter({ label: 'Тип' }), kit.filter({ label: 'Размер', value: 'Средний' })], picks: ticked && { say: 'Выбрано 3', acts: [{ icon: 'dup', label: 'Копия' }] }, end: '12 существ' });
const _sSide = (cls) => _sIn('cx-surf flat cx-side', uiSideHtml({ cls, html: _sH(kit.sideList({ title: 'Ваши бои', group: { title: 'Новая группа' }, add: { label: 'Новый бой' }, find: { ph: 'Найти бой' }, list: { name: 'fights' } })).replace(/class="lib-list[^>]*>/, (m) => m + ['Засада', 'Склеп', 'Мельница'].map((name, i) => _liRowHtml({ key: name, name, on: !i })).join('')) + uiEdgeHtml({}) }));
const _sNotes = () => uiWinHtml({ kind: 'free', cls: 'cx-exwin', head: { html: _sH([kit.press({ kind: 'icon', icon: 'sidebar' }), kit.press({ kind: 'icon', icon: 'back' })]) + _sCrumbs + _sH(kit.press({ kind: 'icon', icon: 'x' })) }, body: { html: _sH([kit.type({ kind: 'title', value: 'Баровия' }), kit.noteField({ ph: 'Что здесь, что видит партия' })]) } });
const _sHead = () => kit.head({ name: 'Огр', sub: 'MM 2024', tools: kit.press({ kind: 'icon', icon: 'edit' }), shut: kit.press({ kind: 'icon', icon: 'collapse' }) });
const _sVitals = () => kit.cards([[{ label: 'Класс доспеха', value: '14', note: 'шкура' }, { kind: 'line', label: 'Скорость', value: '40 футов' }], [{ kind: 'cell', label: 'СИЛ', value: kit.signed('+4'), note: '19', foot: '+6', strong: true }, { kind: 'words', label: 'Обезвредить', value: 'Воровство СЛ 23' }]]);
const _sCounter = (label, n, spent) => _kn(uiCtlHtml({ label, what: 'Ячейки', gems: { n, spent } }));
const _sDoc = () => kit.page({ system: 'dnd' }, kit.doc(document.createElement('div'), { on: () => true, editing: () => false, key: () => '', names: () => ({ idx: new Map(), seen: new Set(), ruled: new Set() }), point: (r) => ({ kind: r.kind, name: r.name }), bold: (b) => pmNameEnd(b.t)[0], ph: () => '', label: () => 'Навыки', spent: () => ({}),
  get: () => [{ id: '1', k: 'line', t: 'Обман +5' }, { id: '2', k: 'h', t: 'Действия' }, { id: '3', k: 'act', t: 'Серп. Бьёт и накладывает {@spell Сон}{@counter 2 k}.' }, { id: '4', k: 'cast', t: 'Использование заклинаний' }, { id: '5', k: 'lv', t: '1 уровень {@counter 4 m}' }, { id: '6', k: 'p', t: '{@spell Приказ} {@spell Щит}' }, { id: '7', k: 'side', t: 'Её мельница стоит у реки.' }] }).part());
const _sSpells = () => kit.para(_kn([['Огненный шар', 1, 0], ['Полёт', 2, 1], ['Щит', 1, 1]].map(([label, n, spent]) => uiMentionHtml({ label, tail: uiGemsHtml({ n, spent }), whole: {} })).join(' ')));
const _sMonster = (ed) => kit.page({ editing: ed, system: 'dnd' }, [kit.meta('Большой великан, хаотично-злой'), _sVitals(), kit.lines([kit.line('Языки', ed ? kit.field('lang', 'Общий, Великаний') : 'Общий, Великаний')]),
  kit.section({ key: 'cat', title: 'Действия' }, [kit.para([kit.strong('Дыхание огнём '), _sCounter('1/день', 1, 0), ' Конус 15 футов, спасбросок Ловкости СЛ 13.']), kit.para([kit.strong('Укус. '), 'Попадание: ', kit.strong('1d8 + 3'), kit.dim(' колющего')])]), _sSpells()]);
const _sGallery = (typed) => _sIn('cx-surf flat cx-gal', _sIn('lib-tiles', ['Портрет', 'Письмо', 'Карта'].map((name, i) => _liTileHtml({ key: name, name, live: !i, status: !i && { kind: 'live over', label: 'TV' }, picture: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E' }, name === typed && _liNameHtml({ value: name }))).join('')));
const _sCards = (far) => [['Склеп', ''], ['Мельница', 'cur'], ['Башня', 'sel']].map(([label, is], i) => uiMapCardHtml({ far, cls: (far ? 'cx-far ' : 'cx-print ') + is, pic: { cls: far ? '' : 'cx-fill' }, col: i === 1 && 'L', name: { cls: far ? '' : 'cx-name', label } })).join('');
const _sAsk = (title, say, ok) => uiWinHtml({ kind: 'w-s', cls: 'cx-exwin', body: _sH(kit.stack([kit.title(title, { two: true }), kit.note(say, { kind: 'read' })])), foot: { buttons: [{ label: 'Отмена' }, ok], cls: 'dialog' } });

// ── The scenes: a real place, and the parts whose pages open with it ──
const CAT_SCENES = [
  [() => _sAsk('Показать «Склеп» на телевизоре?', 'Игроки увидят открытые комнаты.', { kind: 'primary', label: 'Показать на ТВ' }), 'press primary, uiFootHtml'],
  [() => _sAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' }), 'press danger, uiWinHtml, uiTitleHtml, uiBodyHtml'],
  [() => _sDocked(kit.pane({ title: 'Склеп', end: kit.press({ kind: 'tertiary', dense: true, icon: 'twoMaps', label: 'Две карты' }) }, [_sGrid(), kit.part({ title: 'Погода и туман', end: _sReset() }, [kit.block('Время суток', _sWell(['none', 'day', 'dusk', 'night'], 1)),
    kit.block('Погода', kit.pick({ icon: kit.weather('rain'), value: 'Ливень', wide: true })), kit.block('Вся карта', kit.beside([kit.press({ label: 'Открыть всё' }), kit.press({ label: 'Скрыть всё' })]))]),
  kit.part({ title: 'Комнаты и свет' }, [kit.switches([kit.switchRow({ label: 'Названия комнат', on: true }), kit.switchRow({ label: 'Свет', on: false })]), kit.block('План этажа', _sCard({ acts: [{ icon: 'polygon', label: 'Комнаты' }, { icon: 'day', label: 'Свет' }] }))])])),
  'press, press tertiary, uiWellHtml, uiWellItemHtml, uiSwitchHtml, uiFieldHtml, stepper, uiSliderHtml, uiSwatchHtml, uiSectionHtml, uiSubHtml, uiLabelledHtml, uiHrowHtml, uiSwitchRowHtml, uiSecHtml, uiCardHtml'],
  [() => catMusicPane(_sTracks(), _sPlayer('Дождь над болотом')), 'press icon, uiRowHtml, uiRowHtml head, library, uiDockHtml, uiPlayerHtml, add'],
  [() => _sIn('cx-pair', catMusicPane(_sTracks(true)), uiMenuHtml({ cls: 'cx-m', rows: _sMenuRows() })), 'uiMenuHtml, uiMenuRowHtml, uiSepHtml, uiKeyHtml'],
  [() => _sIn('cx-surf flat cx-wide', _sFilters(true), _sBeasts([_sBeastRow('Гоблин'), _sBeastRow('Огр', { on: true }), _sBeastRow('Вампир', { open: true })])), 'press link, uiTickHtml, uiCellHtml, uiTrowHtml, uiBarHtml, uiStatusHtml'],
  [() => _sIn('cx-fight', _sIn('cx-grid', _sFightRow(), _sFightRow(true))), 'uiTrowHtml, uiThingHtml, uiPillHtml'],
  [_sToolbar, 'uiToolHtml, uiToolsHtml'],
  [_sNotes, 'uiTextHtml, uiFieldHtml, float, uiHeadHtml, uiCrumbsHtml, uiNoteHtml, uiTipHtml'],
  [() => _sIn('cx-surf flat cx-read', _sHead(), _sMonster()), 'uiPageHtml, uiPageHeadHtml, uiStatHtml, uiHeadingHtml, uiGemsHtml, uiCtlHtml, uiMentionHtml, uiThingHtml'],
  [() => _sIn('cx-surf flat cx-read', kit.editHead({ name: 'Огр', source: 'MM 2024' }), _sMonster(true)), 'uiEditHtml, uiPageHeadHtml'],
  [() => _sPop(), 'uiPickerHtml, uiPopHtml'],
  [() => uiWinHtml({ kind: 'w-s', cls: 'cx-exwin', title: 'Корзина', close: {}, body: { cls: 'cx-scrolled', html: _sH(['Склеп', 'Деревня', 'Замок', 'Мельница'].map((label) => kit.keptLine({ label, sub: 'Осталось 12 дней', press: { label: 'Вернуть' } }))) } }), 'scrollbar, uiWinHtml'],
  [() => _sIn('ui-win cx-exwin w-s', kit.body(kit.stack([kit.title('Сохраняю карту…'), kit.progress({ value: 60 })], { loose: true }))), 'uiProgressHtml'],
  [() => _sDocked(kit.pane({ title: 'Музыка' }, kit.empty({ title: 'Музыки пока нет', say: 'Добавьте файлы или ссылку.', add: { label: 'Добавить' } }))), 'uiEmptyHtml'],
  [() => _sIn('cx-toasts', uiToastHtml({ kind: 'solo', icon: 'info', label: 'Нечего отменять' }), _sTimed(uiToastHtml({ icon: 'trash', label: 'Карта «Склеп» в корзине', action: { label: 'Вернуть' }, close: {} }))), 'uiToastHtml'],
  [() => _sIn('cx-veil wide', '<div class="ui-veil"></div>', _sAsk('Удалить бой «Засада»?', 'Бой уйдёт в корзину на 30 дней.', { kind: 'danger', solid: true, label: 'Удалить' })), 'uiOverHtml'],
  [() => _sSide(), 'uiSideHtml, uiEdgeHtml'],
  [() => _sIn('ui-dock open', _sIn('ui-dock-rail cx-rail-frame', _sRail())), 'uiRailHtml'],
  [() => _sGallery('Письмо'), 'uiFieldHtml name'],
  [() => _sGallery(), 'uiTileHtml, uiPicHtml, uiPlateHtml, uiStatusHtml'],
];
// The scenes a part's page opens with; the page of one that stands in none shows its samples alone.
const catScenesOf = (key) => CAT_SCENES.filter(([, keys]) => keys.split(', ').includes(key)).map(([draw]) => _sH(draw()));

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_SAMPLES, CAT_SCENES };
