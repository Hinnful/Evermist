'use strict';
// behaviour.js — the rules a component keeps when it is used, per catalog page: what to do in the live example (stage.js)
// and what then happens. The page lists them, tools/behaviour-check.js performs each, and test/catalog.test.js holds their
// ids, `<page>.<rule>`, to design-system.md's "Behaviour".

const CAT_BEHAVIOUR = {
  'Menu': { id: 'menu', rules: [
    { id: 'out', do: 'Нажать на карту мимо меню', see: 'Закроется только меню. Выбранная комната останется выбранной.' },
    { id: 'esc', do: 'Нажать Esc', see: 'Закроется только меню.' },
    { id: 'wheel', do: 'Покрутить колесо мимо меню', see: 'Меню закроется, и то же движение прокрутит то, что под ним.' },
    { id: 'again', do: 'Нажать на ту же кнопку ещё раз', see: 'Меню закроется и не откроется снова.' },
    { id: 'keys', do: 'Нажать Delete или букву', see: 'Ничего не удалится, меню останется.' },
    { id: 'pick', do: 'Выбрать строку', see: 'Меню закроется, действие выполнится.' },
  ] },
  'Free window': { id: 'window', rules: [
    { id: 'front', do: 'Нажать на окно, которое сзади', see: 'Оно выйдет вперёд.' },
    { id: 'edge', do: 'Утащить окно за край', see: 'Оно остановится в 8 от края.' },
    { id: 'raise', do: 'Нажать кнопку окна, когда оно прикрыто', see: 'Окно выйдет вперёд.' },
    { id: 'shut', do: 'Нажать кнопку окна, когда его видно целиком', see: 'Окно закроется.' },
    { id: 'open', do: 'Нажать кнопку закрытого окна', see: 'Окно откроется там, где стояло, поверх остальных.' },
    { id: 'back', do: 'Нажать на окно, потом Alt и стрелку влево', see: 'Откроется то, что смотрели до этого.' },
    { id: 'forward', do: 'После шага назад нажать Alt и стрелку вправо', see: 'Откроется то, с чего ушли.' },
  ] },
  'Rail square': { id: 'rail', rules: [
    { id: 'raise', do: 'Нажать кнопку окна, когда оно прикрыто', see: 'Окно выйдет вперёд.' },
    { id: 'shut', do: 'Нажать кнопку окна, когда его видно целиком', see: 'Окно закроется.' },
    { id: 'open', do: 'Нажать кнопку закрытого окна', see: 'Окно откроется там, где стояло, поверх остальных.' },
  ] },
  'List row': { id: 'row', rules: [
    { id: 'enter', do: 'Дважды нажать на имя, написать новое, нажать Enter', see: 'Новое имя останется.' },
    { id: 'elsewhere', do: 'Написать новое имя и нажать мимо', see: 'Новое имя останется.' },
    { id: 'esc', do: 'Написать новое имя и нажать Esc', see: 'Вернётся старое имя.' },
    { id: 'delete', do: 'Нажать Delete, пока имя пишется', see: 'Сотрётся только текст. Ни строка, ни комната не удалится.' },
  ] },
};

if (typeof module !== 'undefined' && module.exports) module.exports = { CAT_BEHAVIOUR };
