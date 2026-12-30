'use strict';
// names.js — the catalog's words: a Russian name and use for every value, icon and motion kind, and the screen each source file
// draws; test/catalog.test.js holds them to values.json, the registry and icons.js. A component's own words, its section and its
// samples stand in its record (docs/design-system/components.json) and are only read here. Shown text never carries a code name:
// those sit in keys and data- attributes.

// Every role of docs/design-system/values.json: [name, use, group]; what it holds is written there alone. A group places it in its section (catalog.js, CAT_GROUPS).
const CAT_TOKENS = {
  '--ui-zoom': ['Масштаб интерфейса', 'во сколько раз окна и панели крупнее своих размеров', 'zoom'],
  '--icon-12': ['Иконка 12', 'строка списка, дерево Заметок, клавиша, в тексте', 'icon'],
  '--icon-14': ['Иконка 14', 'кнопка, поле, пункт колодца', 'icon'],
  '--icon-16': ['Иконка 16', 'большая кнопка или поле, инструмент со словом, строка меню, тост', 'icon'],
  '--icon-18': ['Иконка 18', 'панель инструментов и рельс', 'icon'],
  '--icon-stroke': ['Толщина линии иконки', 'каждая линия каждой иконки на любом размере', 'line'],
  '--sp-xxs': ['Отступ 2', 'колодец вокруг своих пунктов', 'space'],
  '--sp-xs': ['Отступ 4', 'иконка до подписи в маленькой вещи', 'space'],
  '--sp-s': ['Отступ 6', 'подзаголовок до того, что он называет; иконка до подписи; части внутри элемента', 'space'],
  '--sp-m': ['Отступ 8', 'элементы в ряд, всегда; карточки в сетке', 'space'],
  '--sp-l': ['Отступ 12', 'заголовок раздела до содержимого, группы в ряд, бок кнопки', 'space'],
  '--sp-xl': ['Отступ 16', 'блоки одного раздела, поля окна', 'space'],
  '--sp-xxl': ['Отступ 24', 'блоки страницы, пустое сообщение сверху и снизу', 'space'],
  '--h-small': ['Высота 20', 'мелкая вещь: опасность, состояние', 'height'],
  '--h-dense': ['Высота 24', 'плотный элемент: иконка в строке, пункт колодца, вещь в тексте', 'height'],
  '--h-control': ['Высота 28', 'обычный элемент: кнопка, поле, колодец, строка меню; подсветка кнопки рельса', 'height'],
  '--h-row': ['Высота 32', 'строка таблицы или списка, и дерева Заметок', 'height'],
  '--h-large': ['Высота 36', 'одна большая основная кнопка на экране: Показать на ТВ', 'height'],
  '--h-bar': ['Высота 40', 'шапка окна и дока, полоса, тост', 'height'],
  '--rad-small': ['Скругление 4', 'флажок, клавиша, пункт маленького колодца', 'radius'],
  '--rad-control': ['Скругление 6', 'каждое действие и поле, строка меню, пункт колодца', 'radius'],
  '--rad-frame': ['Скругление 8', 'всё, что держит в себе другое: окно, панель, док, меню, тост, колодец', 'radius'],
  '--rad-pill': ['Пилюля', 'то, что нарисовано пилюлей; индикатор, круглая кнопка', 'radius'],
  '--fog-base': ['Туман до загрузки', 'экран ТВ, пока туман ещё не нарисован', 'fog'],
  '--g-bg': ['Фон окна', 'окно, панель, меню', 'grey'],
  '--g-field': ['Серый плашки', 'плашка, поле, колодец, плитка; каждая линия и разделитель', 'grey'],
  '--g-hover': ['Серый наведения', 'наведение на плашку или строку', 'grey'],
  '--g-pick': ['Серый нажатия', 'нажато, выбранное в колодце, рамка группы', 'grey'],
  '--g-raised': ['Приподнятый серый', 'тост, подсказка, полоса сообщения, плашка строки', 'grey'],
  '--g-lay-raised': ['Слой «приподнятый»', 'плашка в строке, которая светится; над фоном окна равен приподнятому серому', 'layer'],
  '--g-lay-field': ['Слой «плашка»', 'плашка в строке, которая светится; над фоном окна равен серому плашки', 'layer'],
  '--g-lay-pick': ['Слой «нажатие»', 'нажатая плашка в строке; над фоном окна равен серому нажатия', 'layer'],
  '--g-text': ['Основной текст', 'всё, что читают: имя, число, блок характеристик, заметки, сообщение', 'ink'],
  '--g-dim': ['Тусклый текст', 'подпись, мета, подсказка в поле, иконка в покое', 'ink'],
  '--g-mute': ['Приглушённый', 'только недоступное, потраченное и разделители', 'ink'],
  '--b-solid': ['Синяя заливка', 'основная кнопка, и только заливка', 'blue'],
  '--b-solid-h': ['Синяя заливка, наведение', 'основная кнопка под указателем', 'blue'],
  '--b-solid-p': ['Синяя заливка, нажата', 'основная кнопка нажата', 'blue'],
  '--b-tint': ['Синий оттенок', 'выбрано, включено, режим в руке', 'blue'],
  '--b-tint-h': ['Синий оттенок, наведение', 'выбранное под указателем', 'blue'],
  '--b-icon': ['Синий текст', 'текст и иконка на синем оттенке; кольцо фокуса, линии вставки', 'blue'],
  '--r-text': ['Красный текст', 'опасное под указателем, ошибка', 'red'],
  '--r-tint': ['Красный оттенок', 'опасная кнопка под указателем', 'red'],
  '--r-tint-p': ['Красный оттенок, нажата', 'опасная кнопка нажата', 'red'],
  '--r-solid': ['Красная заливка', 'последняя кнопка вопроса об удалении', 'red'],
  '--r-solid-h': ['Красная заливка, наведение', 'она же под указателем', 'red'],
  '--r-solid-p': ['Красная заливка, нажата', 'она же нажата', 'red'],
  '--y-text': ['Жёлтый текст', 'предупреждение, состояние существа, перезарядка', 'yg'],
  '--y-tint': ['Жёлтый оттенок', 'плашка предупреждения и состояния', 'yg'],
  '--live': ['Зелёный «на ТВ»', 'сейчас на ТВ, подключено', 'yg'],
  '--veil': ['Вуаль', 'затемнение под диалогом', 'shadow'],
  '--win-shadow': ['Тень окна', 'под окном', 'shadow'],
  '--pop-shadow': ['Тень всплывающего', 'меню, тост, подсказка, полоса действий строки, панели над картой', 'shadow'],
  '--m-enter': ['Кривая открытия', 'всё, что открывается: начинает сразу, мягко садится', 'curve'],
  '--m-move': ['Кривая ухода и переезда', 'всё, что закрывается или едет по экрану: строка, полоса загрузки', 'curve'],
  '--m-menu-in': ['Меню, открытие', 'время открытия меню', 'motion'],
  '--m-menu-out': ['Меню, закрытие', 'время закрытия меню', 'motion'],
  '--m-popup-in': ['Всплывающее, открытие', 'время открытия всплывающего окошка', 'motion'],
  '--m-popup-out': ['Всплывающее, закрытие', 'время закрытия всплывающего окошка', 'motion'],
  '--m-window-in': ['Окно, открытие', 'время открытия окна', 'motion'],
  '--m-window-out': ['Окно, закрытие', 'время закрытия окна', 'motion'],
  '--m-pane-in': ['Панель дока, открытие', 'время открытия панели', 'motion'],
  '--m-pane-out': ['Панель дока, закрытие', 'время закрытия панели', 'motion'],
  '--m-pane-switch': ['Смена панели', 'содержимое панели проявляется', 'motion'],
  '--m-dialog-in': ['Диалог, открытие', 'время открытия диалога', 'motion'],
  '--m-dialog-out': ['Диалог, закрытие', 'время закрытия диалога', 'motion'],
  '--m-layer-in': ['Слой Кампании, открытие', 'Кампания поверх карты', 'motion'],
  '--m-layer-out': ['Слой Кампании, закрытие', 'Кампания уходит', 'motion'],
  '--m-bar-in': ['Ряд над панелью, открытие', 'ряд кисти, эффектов, двери, правки', 'motion'],
  '--m-bar-out': ['Ряд над панелью, закрытие', 'ряд уходит в панель', 'motion'],
  '--m-toast-in': ['Тост, открытие', 'тост поднимается снизу', 'motion'],
  '--m-toast-out': ['Тост, закрытие', 'тост уходит вниз', 'motion'],
  '--m-list': ['Переезд строки', 'строка едет на новое место', 'motion'],
  '--m-hover': ['Смена цвета под указателем', 'цвет и фон меняются под указателем', 'motion'],
  '--m-scale': ['Начальный масштаб', 'окно, меню, диалог вырастают из этого размера', 'motion'],
  '--m-window-shift': ['Сдвиг окна', 'окно приезжает от своей кнопки', 'motion'],
  '--m-pane-shift': ['Сдвиг панели', 'панель приезжает от рельса', 'motion'],
  '--m-popup-shift': ['Сдвиг всплывающего', 'всплывающее приезжает от того, что его открыло', 'motion'],
  '--m-bar-shift': ['Сдвиг ряда', 'ряд поднимается из панели инструментов', 'motion'],
  '--m-toast-shift': ['Сдвиг тоста', 'тост поднимается снизу', 'motion'],
  '--m-press-in': ['Нажатие, сжатие', 'кнопка сжимается под указателем', 'motion'],
  '--m-press-out': ['Нажатие, возврат', 'кнопка возвращается', 'motion'],
  '--m-press-scale': ['Сжатие кнопки', 'кнопки со словом при нажатии', 'motion'],
  '--m-press-scale-small': ['Сжатие маленькой кнопки', 'кнопки-иконки, пункты колодца, инструменты при нажатии', 'motion'],
  '--t-face': ['Шрифт интерфейса', 'системный шрифт каждого стиля текста', 'face'],
  '--t-rail': ['Подпись рельса', 'имена под иконками рельса', 'text'],
  '--t-meta': ['Мета', 'число, клавиша, значок, тусклый подзаголовок над элементом', 'text'],
  '--t-meta-strong': ['Мета, выделенная', 'попадание в атаке', 'text'],
  '--t-sample': ['Пример', 'образец того, что вводить, внутри пустого поля', 'text'],
  '--t-control': ['Элемент', 'кнопка, колодец, поле, строка списка, подпись переключателя', 'text'],
  '--t-plain': ['Простой текст', 'меню, тост, текст окна, введённое значение, заметка', 'text'],
  '--t-strong': ['Выделенный', 'выделение в строке: имя существа, число блока, макс. хиты', 'text'],
  '--t-reading': ['Чтение', 'блок характеристик, заметки', 'text'],
  '--t-reading-strong': ['Чтение, выделенное', 'имя или подпись в тексте для чтения', 'text'],
  '--t-section': ['Заголовок раздела', 'заголовок раздела дока, группы в окне, заметки; Показать на ТВ', 'text'],
  '--t-field-large': ['Большое поле', 'текст в поле 36: поиск', 'text'],
  '--t-wtitle': ['Заголовок окна', 'шапка окна, панели дока, всплывающего', 'text'],
  '--t-heading': ['Заголовок части', 'Действия, Особенности; значение маленькой карточки', 'text'],
  '--t-page': ['Заголовок страницы', 'имя чудовища, слово пустого экрана', 'text'],
  '--t-number': ['Число', 'КД, хиты, характеристики', 'text'],
  '--enemy': ['Враг', 'имя врага в таблице боя', 'fight'],
  '--enemy-tint': ['Враг, оттенок', 'выбранный «Враг»', 'fight'],
  '--enemy-tint-h': ['Враг, оттенок под указателем', 'он же под указателем', 'fight'],
  '--ally': ['Союзник', 'имя союзника в таблице боя', 'fight'],
  '--ally-tint': ['Союзник, оттенок', 'выбранный «Союзник»', 'fight'],
  '--cloud-reveal': ['Облако «Открыть»', 'зелёное облако и контур комнаты', 'fog'],
  '--cloud-reveal-tint': ['Облако «Открыть», оттенок', 'выбранное зелёное облако', 'fog'],
  '--cloud-reveal-glow': ['Облако «Открыть», свечение', 'свечение зелёного облака', 'fog'],
  '--cloud-half': ['Облако «Полутень»', 'бирюзовое облако и контур комнаты', 'fog'],
  '--cloud-half-tint': ['Облако «Полутень», оттенок', 'выбранное бирюзовое облако', 'fog'],
  '--cloud-hide': ['Облако «Скрыть»', 'фиолетовое облако и контур комнаты', 'fog'],
  '--cloud-hide-tint': ['Облако «Скрыть», оттенок', 'выбранное фиолетовое облако', 'fog'],
  '--cloud-hide-glow': ['Облако «Скрыть», свечение', 'свечение фиолетового облака', 'fog'],
  '--frame-fx': ['Рамка эффектов', 'пурпурная рамка ряда эффектов', 'frame'],
  '--frame-edit': ['Рамка правки', 'синяя рамка ряда правки', 'frame'],
  '--crystal': ['Кристалл ячейки', 'кристалл ячейки заклинаний', 'crystal'],
  '--crystal-top': ['Кристалл, блик', 'верх кристалла', 'crystal'],
  '--crystal-off': ['Кристалл потрачен', 'потраченная ячейка', 'crystal'],
  '--recharge': ['Перезарядка', 'вещь «перезарядка»', 'crystal'],
  '--hues': ['Все оттенки', 'полоса оттенка и образец «любой цвет»', 'picker'],
  '--shades': ['От белого к чёрному', 'поверх одного оттенка в квадрате выбора', 'picker'],
  '--brand-word-font': ['Знак, шрифт слова', 'слово на заставке', 'brand'],
  '--brand-word-track': ['Знак, разрядка слова', 'расстояние между буквами слова', 'brand'],
  '--brand-tag-track': ['Знак, разрядка строки', 'расстояние между буквами строки под словом', 'brand'],
  '--plate-weight': ['Табличка, толщина', 'толщина имени на табличке', 'plate'],
  '--plate-leading': ['Табличка, высота строки', 'строка имени на табличке', 'plate'],
  '--plate-line': ['Табличка, линия', 'тонкая линия вокруг таблички', 'plate'],
  '--plate-pad-y': ['Табличка, поле сверху и снизу', 'от имени до края таблички', 'plate'],
  '--plate-pad-x': ['Табличка, поле сбоку', 'от имени до края таблички', 'plate'],
  '--plate-radius': ['Табличка, скругление', 'углы таблички', 'plate'],
  '--plate-shadow-color': ['Табличка, цвет тени', 'тень под табличкой', 'plate'],
  '--plate-shadow-y': ['Табличка, сдвиг тени', 'тень под табличкой', 'plate'],
  '--plate-shadow-blur': ['Табличка, размытие тени', 'тень под табличкой', 'plate'],
  '--plate-sel-bg': ['Табличка выбрана, фон', 'выбранное имя', 'plate'],
  '--plate-sel-line': ['Табличка выбрана, линия', 'выбранное имя', 'plate'],
  '--plate-edit-select': ['Переименование, выделение', 'выделенные буквы вводимого имени', 'plate'],
  '--chev': ['Стрелка списка', 'рисунок стрелки, которая открывает список', 'chev'],
};

// The foundation sections («Основа») and the role tables each shows, in order.
const CAT_GROUPS = [
  ['colors', 'Цвета', [['grey', 'Серые и поверхности'], ['ink', 'Текст'], ['blue', 'Синий'], ['red', 'Красный'], ['yg', 'Жёлтый и зелёный'],
    ['layer', 'Слои на строке, которая светится'], ['shadow', 'Тени и вуаль'], ['plate', 'Табличка имени'],
    ['fight', 'Бой: враг и союзник'], ['fog', 'Туман и облака'], ['frame', 'Рамки рядов'], ['crystal', 'Ячейки заклинаний и перезарядка'], ['picker', 'Выбор цвета'], ['brand', 'Знак']]],
  ['text', 'Текст', [['face', 'Шрифт'], ['text', 'Стили текста']]],
  ['sizes', 'Размеры', [['space', 'Отступы'], ['height', 'Высоты'], ['zoom', 'Масштаб'], ['radius', 'Скругления'], ['icon', 'Размеры иконок'], ['line', 'Линия'], ['chev', 'Стрелка списка']]],
  ['icons', 'Иконки', []],
  ['motion', 'Движение', [['motion', 'Времена и сдвиги'], ['curve', 'Кривые']]],
];

// The sections of the components, by task. A record says which one it stands in (`section`), in the records' order, or right
// after the one its `after` names.
const CAT_SECTIONS = [
  ['actions', 'Действия', 'То, что нажимают: от самой важной кнопки к самой тихой.'],
  ['choice', 'Выбор', 'Выбрать один вариант из нескольких или сказать да и нет.'],
  ['input', 'Ввод', 'То, во что вводят число, слово или цвет.'],
  ['lists', 'Списки и таблицы', 'Строки списков, таблицы и то, что их прокручивает.'],
  ['menus', 'Меню и всплывающее', 'То, что открывается поверх: меню, панель рядом с кнопкой, сообщение внизу.'],
  ['windows', 'Окна и панели', 'Из чего собраны окна, панели дока и их разделы.'],
  ['page', 'Страница', 'Из чего собраны страницы существа, опасности и заклинания.'],
  ['marks', 'Метки', 'Маленькие пилюли и таблички: состояния, клавиши, имена, ТВ.'],
];

// The Russian name of every icon of icons.js.
const CAT_ICONS = {
  x: 'Закрыть', trash: 'Корзина', plus: 'Плюс', slash: 'Косая черта', download: 'Скачать', export: 'Экспорт', file: 'Файл',
  filter: 'Фильтр', search: 'Поиск', link: 'Ссылка', external: 'Открыть снаружи', info: 'Сведения', plan: 'План',
  collapse: 'Свернуть', undo: 'Отменить', reset: 'Сбросить', dup: 'Копия', brush: 'Кисть', sky: 'Небо', cloud: 'Облако',
  door: 'Дверь', cloudOff: 'Облако открыто', cloudHalf: 'Облако наполовину', cloudSolid: 'Облако закрыто',
  cloudOutside: 'Облако снаружи', pen: 'Перо', bend: 'Изгиб', intersect: 'Пересечение', exclude: 'Исключение',
  chev: 'Стрелка вниз', next: 'Дальше', check: 'Галочка', dash: 'Минус', blank: 'Прочерк', equals: 'Равно', scrub: 'Перетаскивание',
  line: 'Линия', wall: 'Стена', open: 'Открыть', more: 'Ещё', play: 'Играть', stop: 'Стоп', 
  broom: 'Метла', shield: 'Щит', book: 'Книга', tv: 'Телевизор', folderPlus: 'Новая папка',
  select: 'Выбор', snap: 'Привязка', straight: 'Выпрямить', polygon: 'Многоугольник', rect: 'Прямоугольник', circle: 'Круг',
  cone: 'Конус', ring: 'Кольцо', flame: 'Пламя', merge: 'Объединить', cutout: 'Вырезать', split: 'Разрезать',
  roadDraw: 'Рисовать дорогу', marker: 'Метка', cornerAll: 'Все углы', cornerOne: 'Один угол',
  campaign: 'Кампания', notes: 'Заметки', beast: 'Чудовище', spell: 'Заклинание', sliders: 'Настройки сцены',
  music: 'Музыка', sound: 'Звук', picture: 'Картинка', fight: 'Бой', gear: 'Шестерёнка', help: 'Справка', room: 'Комната',
  pin: 'Булавка', road: 'Дорога', map: 'Карта', folder: 'Папка', faction: 'Фракция', lore: 'Описание', paragraph: 'Абзац',
  list: 'Список', table: 'Таблица', heading: 'Заголовок', boxed: 'Врезка', bold: 'Жирный', italic: 'Курсив', grip: 'Ручка', warn: 'Предупреждение', sidebar: 'Боковая панель',
  back: 'Назад', up: 'Вверх', down: 'Вниз', edit: 'Править', swap: 'Поменять', twoMaps: 'Две карты', pause: 'Пауза',
  volume: 'Громкость', gridSquare: 'Сетка квадратов', gridHex: 'Сетка шестиугольников', fit: 'Вписать', none: 'Ничего',
  day: 'День', dusk: 'Сумерки', night: 'Ночь', drops: 'Капли', flask: 'Колба', icicles: 'Сосульки', fire: 'Огонь',
  seatBelow: 'Место снизу', seatAbove: 'Место сверху', seatLeft: 'Место слева', seatRight: 'Место справа',
  cell: 'Клетка', focus: 'Кадр с центром', send: 'Отправить', fullscreen: 'Во весь экран', exitFull: 'Из полного экрана',
  dmgSlashing: 'Рубящий урон', dmgPiercing: 'Колющий урон', dmgBludgeoning: 'Дробящий урон', dmgAcid: 'Урон кислотой',
  dmgCold: 'Урон холодом', dmgFire: 'Урон огнём', dmgForce: 'Урон силовым полем', dmgLightning: 'Урон молнией',
  dmgNecrotic: 'Некротический урон', dmgPoison: 'Урон ядом', dmgPsychic: 'Психический урон', dmgRadiant: 'Урон излучением',
  dmgThunder: 'Урон звуком',
};

// Each form a button takes, in each size: the rows of every button tier's table.
const CAT_FORMS = [['word', 'Слово'], ['icon', 'Иконка и слово'], ['chev', 'Слово и стрелка'], ['iconchev', 'Иконка, слово и стрелка'], ['only', 'Только иконка']];
const _cnForms = () => Object.assign(Object.fromEntries(CAT_FORMS.flatMap(([k, n]) => [[k, n + ', 28'], [k + '-d', n + ', плотная 24']])), { open: 'Меню открыто' });

// ── The components, out of their records ──
// Read as the page reads the app's sources (catalog.js, catSources), or from the disk under Node.
const _cnRecords = (() => {
  const file = 'docs/design-system/components.json';
  if (typeof XMLHttpRequest === 'undefined') return require('../../' + file).components;
  const x = new XMLHttpRequest();
  x.open('GET', '../' + file, false);
  x.send();
  return JSON.parse(x.responseText).components;
})();
const _cnMade = (r) => Object.values(r.builder).map(([fn]) => fn);

// Every atom: its name, its use, its selectors and the old classes that name it (usage.js counts its places by them, by its
// `builders` and by a button's `kinds`), and its samples, one table row each.
const CAT_ATOMS = Object.fromEntries(_cnRecords.filter((r) => r.kind === 'atom').map((r) => { const c = r.catalog;
  return [r.name, { ru: c.ru, use: c.use, sel: r.selectors, hooks: r.hooks, kinds: c.kinds, builders: c.calls || (c.kinds ? [] : _cnMade(r)), variants: Object.assign(c.forms ? _cnForms() : {}, c.samples) }]; }));

// Every molecule, an atom taken whole included, with the marks its creation sites carry.
const CAT_MOLECULES = Object.fromEntries(_cnRecords.filter((r) => r.kind === 'molecule' || r.whole).map((r) => { const c = r.catalog, m = r.whole || c;
  return [r.name, { ru: c.ru, use: m.use, marks: m.marks || r.selectors, builders: m.calls || c.calls || _cnMade(r) }]; }));

// The names of one section, in the order its tiles show.
function _cnPlaced(sec) {
  const own = _cnRecords.filter((r) => r.catalog.section === sec), out = own.filter((r) => !r.catalog.after).map((r) => r.name);
  for (let left = own.filter((r) => r.catalog.after), n = -1; left.length && left.length !== n;) {
    n = left.length;
    left = left.filter((r) => { const at = out.indexOf(r.catalog.after); if (at >= 0) out.splice(at + 1, 0, r.name); return at < 0; });
  }
  return out;
}
for (const s of CAT_SECTIONS) s.push(_cnPlaced(s[0]));

// Every item in its section's order: an atom, a molecule, or both under one name.
function catItems() {
  return CAT_SECTIONS.flatMap(([sec, , , keys]) => keys.map((key) => {
    const atom = CAT_ATOMS[key], mol = CAT_MOLECULES[key], own = atom || mol || {};
    return { key, sec, ru: own.ru, use: own.use, atom, mol };
  }));
}

// The Motion table's kinds; the values are their tokens.
const CAT_MOTION = {
  menu: ['Меню', 'растёт от того, что нажали'], popup: ['Всплывающее', 'приезжает от того, к чему привязано'],
  window: ['Окно', 'приезжает от своей кнопки'], pane: ['Панель дока', 'выезжает от рельса'],
  'pane-switch': ['Смена панели', 'содержимое проявляется, панель не двигается'], dialog: ['Диалог', 'растёт из центра, фон темнеет'],
  toast: ['Тост', 'поднимается снизу'], layer: ['Кампания', 'слой на весь экран проявляется поверх карты'],
  bar: ['Ряд над панелью', 'поднимается из панели инструментов'], list: ['Строка', 'едет на новое место'],
  hover: ['Наведение', 'цвет меняется под указателем'], press: ['Нажатие', 'кнопка сжимается под указателем'],
  still: ['Неподвижное', 'то, что не открывается: рельс, полосы, миникарта'],
};
// The Curve table's fourth row, which is no token.
const CAT_OPACITY = ['Прозрачность', 'отдельно: при открытии прямая, при закрытии по кривой ухода'];
// The Loop table's keyframes.
const CAT_LOOPS = { uiSpin: 'Вертушка', tvPulse: 'Пульс точки «на ТВ»', tvBreathe: 'Дыхание миникарты',
  wpBob: 'Покачивание метки отряда', plBar: 'Полоски громкости', srSlide: 'Полоса поиска', hintcallBlink: 'Мигание подсказки', headBlink: 'Мигание столбца' };

// The screen each source file draws: a file's own name first, then its folder's. components.css and components.js
// are the atoms themselves (usage.js names the atom).
const CAT_SCREEN_DIRS = {
  'src/combat/': 'Бои', 'src/spells/': 'Справочник', 'src/reference/': 'Справочник', 'src/notes/': 'Заметки', 'src/world/': 'Кампания', 'src/gallery/': 'Картинки',
  'src/player/': 'Телевизор и миникарта', 'src/render/': 'Карта', 'src/fog/': 'Туман', 'src/shapes/': 'Комнаты и инструменты',
  'src/rooms/': 'Комнаты', 'src/scenes/': 'Карты и библиотека', 'src/search/': 'Поиск', 'src/mcp/': 'Связь с Claude', 'src/cursor/': 'Указатель',
  'src/i18n/': 'Язык', 'src/content/': 'Текст модуля', 'src/dev/': 'Проверки разработчика', 'src/ui/': 'Интерфейс', 'src/css/': 'Интерфейс', 'src/': 'Общее',
};
const CAT_SCREEN_FILES = {
  'index.html': 'Главное окно', 'stage.html': 'Окно двух карт', 'splash.html': 'Заставка',
  'src/css/base.css': 'Общие правила', 'src/css/components.css': 'Иконки и общие части', 'src/ui/components.js': 'Компоненты', 'src/ui/controls.js': 'Компоненты', 'src/ui/pageParts.js': 'Компоненты', 'src/css/controlPanel.css': 'Настройки сцены', 'src/css/toolbar.css': 'Панель инструментов',
  'src/css/roomCard.css': 'Комнаты', 'src/css/playerPane.css': 'Две карты', 'src/css/legend.css': 'Подсказка клавиш',
  'src/css/sceneManager.css': 'Окна и диалоги', 'src/css/about.css': 'Справка', 'src/css/music.css': 'Музыка и Звуки', 'src/css/gallery.css': 'Картинки',
  'src/css/panes.css': 'Две карты', 'src/css/combat.css': 'Бои и Бестиарий', 'src/css/dock.css': 'Док', 'src/css/notesWindow.css': 'Заметки',
  'src/css/worldMap.css': 'Кампания', 'src/css/search.css': 'Поиск', 'src/css/hints.css': 'Подсказки', 'src/css/overlays.css': 'Поверх карты',
  'src/ui/dock.js': 'Док', 'src/ui/toolbar.js': 'Панель инструментов', 'src/ui/controlPanel.js': 'Настройки сцены', 'src/ui/colorPicker.js': 'Настройки сцены',
  'src/ui/hints.js': 'Подсказки', 'src/ui/hintsCues.js': 'Подсказки', 'src/ui/hintsFirstMap.js': 'Подсказки', 'src/ui/hintsPlan.js': 'Подсказки', 'src/ui/gpuNotice.js': 'Подсказки',
  'src/ui/about.js': 'Справка', 'src/ui/changelog.js': 'Справка', 'src/ui/changelogData.js': 'Справка', 'src/ui/updater.js': 'Обновление',
  'src/ui/confirmDialog.js': 'Окна и диалоги', 'src/ui/freeWindow.js': 'Окна и диалоги', 'src/ui/catalogue.js': 'Бестиарий и Справочник', 'src/ui/catalogueMenus.js': 'Бестиарий и Книга заклинаний', 'src/ui/place.js': 'Окна и диалоги', 'src/ui/menu.js': 'Окна и диалоги', 'src/ui/placePlan.js': 'Окна и диалоги',
  'src/ui/effectPickerPlan.js': 'Эффекты', 'src/ui/effectPopup.js': 'Эффекты', 'src/ui/effectsRow.js': 'Эффекты', 'src/ui/effectsTool.js': 'Эффекты', 'src/ui/sizeField.js': 'Эффекты',
  'src/ui/editRow.js': 'Правка комнаты', 'src/ui/editRowPane.js': 'Правка комнаты', 'src/ui/modeFrame.js': 'Ряд над панелью инструментов', 'src/ui/fogBar.js': 'Туман',
  'src/ui/libraryList.js': 'Списки библиотек', 'src/ui/libraryPane.js': 'Списки библиотек', 'src/ui/libraryPlan.js': 'Списки библиотек',
  'src/ui/music.js': 'Музыка', 'src/ui/musicDownload.js': 'Музыка', 'src/ui/musicGroups.js': 'Музыка', 'src/ui/musicPlan.js': 'Музыка',
  'src/ui/soundboard.js': 'Звуки', 'src/ui/soundList.js': 'Звуки', 'src/ui/icons.js': 'Иконки', 'src/ui/motion.js': 'Движение', 'src/ui/motionPlan.js': 'Движение',
  'src/ui/seatAlignment.js': 'Настройки', 'src/ui/wheelPlan.js': 'Карта', 'src/ui/input.js': 'Карта',
  'src/combat/bestiary.js': 'Бестиарий', 'src/combat/bestiaryCopy.js': 'Бестиарий', 'src/combat/bestiaryPage.js': 'Бестиарий', 'src/combat/bestiaryPlan.js': 'Бестиарий',
  'src/combat/bestiaryWindow.js': 'Бестиарий', 'src/combat/entryDrag.js': 'Бестиарий', 'src/combat/entryEditor.js': 'Бестиарий',
  'src/combat/entryMarks.js': 'Бестиарий', 'src/combat/pf2Edit.js': 'Бестиарий', 'src/combat/pf2EditPlan.js': 'Бестиарий', 'src/combat/pf2HazardPage.js': 'Бестиарий',
  'src/combat/statBlockImport.js': 'Бестиарий', 'src/combat/statBlockList.js': 'Бестиарий', 'src/combat/statBlockBook.js': 'Бестиарий',
  'src/combat/statBlockParse.js': 'Бестиарий', 'src/combat/pf2Parse.js': 'Бестиарий', 'src/combat/pf2Book.js': 'Бестиарий', 'src/combat/pf2Hazard.js': 'Бестиарий',
  'src/combat/spellcasting.js': 'Бестиарий', 'src/combat/limitedUses.js': 'Бестиарий', 'src/combat/gameSystem.js': 'Настройки', 'src/combat/gameSystemPlan.js': 'Настройки',
  'src/player/stage.js': 'Две карты', 'src/player/stageWindow.js': 'Две карты', 'src/player/panes.js': 'Две карты', 'src/player/paneRuntime.js': 'Две карты', 'src/player/twoMaps.js': 'Две карты',
  'src/player/initiativePanel.js': 'Очередь хода на ТВ', 'src/shapes/effectArmPlan.js': 'Эффекты', 'src/shapes/toolPreset.js': 'Эффекты',
  'src/render/effects.js': 'Эффекты', 'src/render/weather.js': 'Погода и время суток', 'src/render/weatherPlan.js': 'Погода и время суток', 'src/render/timeOfDay.js': 'Погода и время суток',
  'src/scenes/sync.js': 'Синхронизация', 'src/scenes/syncSettings.js': 'Синхронизация', 'src/scenes/trashPanel.js': 'Корзина', 'src/scenes/sceneTrash.js': 'Корзина',
  'src/scenes/backup.js': 'Резервная копия', 'src/scenes/transferImport.js': 'Резервная копия', 'src/world/worldBackup.js': 'Резервная копия',
  'src/state.js': 'Общее', 'src/undo.js': 'Отмена',
};
// The screen a source file draws, by its path from the repo root.
function catScreenOf(file) {
  if (CAT_SCREEN_FILES[file]) return CAT_SCREEN_FILES[file];
  const dir = Object.keys(CAT_SCREEN_DIRS).filter((d) => file.startsWith(d)).sort((a, b) => b.length - a.length)[0];
  if (/^src\/ui\/effect/.test(file) || /^src\/render\/effect/.test(file)) return 'Эффекты';
  return dir ? CAT_SCREEN_DIRS[dir] : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CAT_TOKENS, CAT_GROUPS, CAT_SECTIONS, CAT_ICONS, CAT_FORMS, CAT_ATOMS, CAT_MOLECULES, CAT_MOTION, CAT_OPACITY, CAT_LOOPS, catScreenOf, catItems };
}
