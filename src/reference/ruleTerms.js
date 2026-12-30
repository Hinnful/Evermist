'use strict';
// ruleTerms.js — pure: the rules a text names. An index of the Reference's conditions, actions and glossary terms by every
// form of their names, and the finds in a text: a word in another case or a short form («отравлена») is its rule too, and a
// condition with a number after it («испуганный 2») carries that value. Tested.

const _RTM = typeof module !== 'undefined' && module.exports ? { gsOf: require('../combat/gameSystemPlan.js').gsOf } : { gsOf };

const _rtFold = s => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
const _rtSet = s => new Set(s.split('; '));

// The kinds that are terms: a chapter, a feat or an item never links. Pathfinder's rules are parts of its chapters.
const RT_KINDS = _rtSet('состояние; condition; действие; action; правило; rule; область действия; area of effect; опасность; hazard; отношение; attitude');
const RT_KINDS_PF = _rtSet('состояние; condition; действие; action');
const RT_CONDITION = _rtSet('состояние; condition');

// Terms every stat block says in passing: a card under each would only be in the way.
const RT_COMMON = _rtSet('действие; атака; бросок атаки; бросок урона; атака оружием; атака заклинанием; бонусное действие; реакция; урон; типы урона; цель; существо; тип существа; '
  + 'монстр; союзник; враг; объект; хиты; скорость; размер; сцена; столкновение; приключение; кампания; оружие; заклинание; заговор; навык; сложность; спасбросок; в день; класс доспеха; класс защиты; '
  + 'состояние; опасность; отношение; ритуал; владение; магия; помощь; поиск; подготовка; использование; изучение; влияние; показатель опасности; персонаж игрока; персонаж мастера; '
  + 'неигровой персонаж; инициатива; проверка характеристики; тест к20; сопротивление; иммунитет; уязвимость; смерть; лечение; опыт; очки опыта; настройка; мировоззрение; досягаемость; линия; '
  + 'правила глоссария; определения правил; статблок; блок статистики; шаг; удар; '
  + 'action; attack; attack roll; damage roll; weapon attack; spell attack; bonus action; reaction; damage; damage types; target; creature; creature type; monster; ally; enemy; object; '
  + 'hit points; speed; size; encounter; adventure; campaign; weapon; spell; cantrip; skill; difficulty class; saving throw; per day; armor class; condition; hazard; attitude; ritual; '
  + 'proficiency; magic; help; search; ready; utilize; study; influence; challenge rating; player character; nonplayer character; initiative; ability check; d20 test; resistance; immunity; '
  + 'vulnerability; dead; healing; experience points; attunement; alignment; reach; line; glossary conventions; stat block; strike; step');

// What texts call a rule beside its name, where no ending gets from one to the other. A rule's own list is its `also`.
const RT_ALSO = {
  'лежащий ничком': 'ничком; сбит с ног', опрокинутый: 'ничком; сбит с ног; опрокинут', бессознательный: 'без сознания', 'без сознания': 'бессознательный', истощенный: 'истощение',
  истощение: 'истощенный', оглохший: 'оглох; оглушен', окаменевший: 'окаменел; окаменение', 'захвачен врасплох': 'застигнут врасплох', grappling: 'grapple', falling: 'falls',
  испуг: 'испуганный', распластанность: 'распластанный', слепота: 'ослепленный', замедление: 'замедленный', обездвиженность: 'обездвиженный', невидимость: 'невидимый', утомление: 'утомленный',
  паралич: 'парализованный', слабость: 'ослабленный', окаменение: 'окаменевший', глухота: 'оглохший', спрятанность: 'спрятанный', ранение: 'раненый', неуклюжесть: 'неуклюжий',
};

const _RT_ADJ = 'ый ий ой ая яя ое ее ые ие ого его ому ему ым им ом ем ых их ыми ими ую юю ей'.split(' ');
const _rtAll = (base, ends) => ends.map(e => base + e);

// Every form a name's word takes. Too many forms are harmless, a missing one is a rule not found.
function rtForms(word) {
  const w = _rtFold(word), out = [w], n = w.length;
  const add = (base, ends) => out.push(..._rtAll(base, ends.split(' ').map(e => (e === '-' ? '' : e))));
  if (/[a-z]/.test(w)) return n > 3 ? [w, w + 's', w + 'es'] : out;
  if (n < 4) return out;
  const adj = base => {
    out.push(..._rtAll(base, _RT_ADJ));
    if (/нн$/.test(base)) add(base.slice(0, -1), '- а о ы');
    else { add(base, '- а о ы'); if (/[^аеиоуыэюяьн]н$/.test(base)) add(base.slice(0, -1), 'ен'); }
  };
  if (/(ый|ий|ой|ая|ое)$/.test(w)) adj(w.slice(0, -2));
  else if (n > 5 && /[аяе]н$/.test(w)) { add(w, 'а о ы'); out.push(..._rtAll(w + 'н', _RT_ADJ)); }
  else if (/нут$/.test(w)) { add(w, 'а о ы'); out.push(..._rtAll(w, _RT_ADJ)); }
  else if (/ие$|ье$/.test(w)) add(w.slice(0, -1), 'е я ю ем и й ям ями ях');
  else if (/ия$/.test(w)) add(w.slice(0, -1), 'я и ю ей й ям ями ях');
  else if (/ь$/.test(w)) add(w.slice(0, -1), 'ь и ью ей ям ями ях я ю ем');
  else if (/а$/.test(w)) add(w.slice(0, -1), 'а ы и е у ой ей - ам ами ах');
  else if (/я$/.test(w)) add(w.slice(0, -1), 'я и е ю ей ям ями ях');
  else if (/о$/.test(w)) add(w.slice(0, -1), 'о а у ом е - ам ами ах');
  else if (/[ыи]$/.test(w)) add(w.slice(0, -1), 'ы и ов ей ам ами ах ям ями ях');
  else if (/[бвгджзклмнпрстфхцчшщ]$/.test(w)) {
    add(w, 'а у ом е ы и ов ам ами ах');
    if (/[оеё]к$/.test(w)) add(w.slice(0, -2) + 'к', 'а у ом е и ов ам ами ах');
  }
  return out;
}

const _RT_WORD = /[\p{L}\p{N}]+/gu;
const _rtWords = s => _rtFold(s).match(_RT_WORD) || [];

const rtIsTerm = r => (_RTM.gsOf(r) === 'pf2' ? RT_KINDS_PF : RT_KINDS).has(_rtFold(r.kind)) && !RT_COMMON.has(_rtFold(r.name)) && !RT_COMMON.has(_rtFold(r.nameEn));

// The terms among `articles`, by the first word of each of their names in every form. The first record of a name wins.
function rtIndex(articles) {
  const map = new Map(), had = new Set();
  for (const r of articles) {
    if (!rtIsTerm(r)) continue;
    const names = [r.name, r.nameEn, ...String(r.also || '').split(/[,;]/), ...[r.name, r.nameEn].flatMap(n => (RT_ALSO[_rtFold(n)] || '').split('; '))];
    for (const name of names) {
      const words = _rtWords(name), key = words.join(' ');
      if (!words.length || had.has(key)) continue;
      had.add(key);
      const term = { sets: words.map(w => new Set(rtForms(w))), uid: r.uid, cond: RT_CONDITION.has(_rtFold(r.kind)) };
      for (const f of term.sets[0]) { if (!map.has(f)) map.set(f, []); map.get(f).push(term); }
    }
  }
  for (const l of map.values()) l.sort((a, b) => b.sets.length - a.sets.length);
  return map;
}

// A number right after a condition is its value, unless it counts something: «испуган 1 раунд», "3d6".
const _RT_VALUE = /^(\s+)([1-9])(?![\d.,]*[\dкd%])(?!\s*(?:-|–|к\d|раунд|минут|час|дн|день|ход|фут|round|minute|hour|day|turn|f(?:oo|ee)?t))/i;

// The rules `text` names, in order, as { start, end, uid } and for a valued one { value, gap }. `seen` holds the rules the
// page has linked: each links once, a condition with a value every time.
function rtFind(text, idx, seen) {
  const s = String(text || ''), out = [];
  if (!idx || !idx.size) return out;
  const toks = [...s.matchAll(_RT_WORD)].map(m => ({ w: _rtFold(m[0]), start: m.index, end: m.index + m[0].length }));
  for (let i = 0; i < toks.length; i++) {
    const hit = (idx.get(toks[i].w) || []).find(c => c.sets.every((set, j) => toks[i + j] && set.has(toks[i + j].w)
      && (!j || /^[\s\u00a0]+$/.test(s.slice(toks[i + j - 1].end, toks[i + j].start)))));
    if (!hit) continue;
    const end = toks[i + hit.sets.length - 1].end, v = hit.cond && _RT_VALUE.exec(s.slice(end));
    i += hit.sets.length - 1;
    if (!v && seen.has(hit.uid)) continue;
    seen.add(hit.uid);
    out.push({ start: toks[i - hit.sets.length + 1].start, end: v ? end + v[0].length : end, uid: hit.uid, ...(v && { value: +v[2], gap: v[1], name: end }) });
  }
  return out;
}

// The rule a whole name says («Отравленный» in the fight table), or null.
function rtNamed(idx, name) {
  const words = _rtWords(name), hit = words.length && idx && (idx.get(words[0]) || []).find(c => c.sets.length === words.length && c.sets.every((set, j) => set.has(words[j])));
  return hit ? hit.uid : null;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { rtForms, rtIsTerm, rtIndex, rtFind, rtNamed };
