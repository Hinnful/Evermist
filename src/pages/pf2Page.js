'use strict';
// pf2Page.js — a Pathfinder 2e creature's page: the book's order, every trait a tag. Edit mode is the reading page typeable
// in place, its tags and plates turned back into lines of text; a value the page derives (its path starts "=") goes
// through pf2EditPlan.js. A hazard's page (hazardPage.js) is built from the same parts.

// Pathfinder's Russian names a size its own way (Крупный, Небольшой), so its sizes carry keys of their own.
const PF2_SIZE = { tiny: 'PF2 size: Tiny', small: 'PF2 size: Small', medium: 'PF2 size: Medium', large: 'PF2 size: Large', huge: 'PF2 size: Huge', gargantuan: 'PF2 size: Gargantuan' };
const PF2_RARITY = { uncommon: 'Uncommon', rare: 'Rare', unique: 'Unique' };
const PF2_MODS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'];
const PF2_SAVES = [['Fortitude', 'fort'], ['Reflex', 'ref'], ['Will', 'will']];
const PF2_SUB = /(^|(?<!&#?\w+)[.;]\s+)(Frequency|Trigger|Requirements?|Effect|Critical Success|Success|Critical Failure|Failure|Stage \d+|Saving Throw|Maximum Duration|Частота|Триггер|Условие|Требования|Эффект|Критический успех|Успех|Критический провал|Провал|Стадия \d+|Испытание|Максимальная длительность)(?=\s)/g;
const PF2_AT_WILL = /\s*\((?:at will|неограниченно)\)/i, PF2_TIMES = /\s*\([×x](\d+)\)/;
const PF2_SKILL_WORD = { Arcana: 'PF2 skill: Arcana', Crafting: 'PF2 skill: Crafting', Nature: 'PF2 skill: Nature',
  Occultism: 'PF2 skill: Occultism', Religion: 'PF2 skill: Religion', Society: 'PF2 skill: Society' };
// Short words, so the menu keeps the one menu width; the glyph beside each says the same.
const PF2_COST_WORDS = { '': 'No action', 1: '1 action', 2: '2 actions', 3: '3 actions', free: 'Free', reaction: 'Reaction',
  '1-2': '1–2 actions', '1-3': '1–3 actions', '2-3': '2–3 actions' };
// The lines each group's "Add line" offers, with the path each one types into.
const PF2_LINES = [[['senses', 'Senses'], ['languages', 'Languages'], ['skills', 'Skills'], ['items', 'Items']],
  [['=saves.note', 'Saving Throws'], ['immune', 'Immunities'], ['vuln', 'Weaknesses'], ['resist', 'Resistances']]];

// Pathfinder's own words where D&D's differ: pf2.ru's «Класс брони» and «Пункты здоровья».
const pf2Word = (k, v) => t(k, v).replace(/^PF2[\w ]*: /, '');
const pf2Num = v => kit.signed(v || '—');

function _pf2Words() {
  return { rarity: { uncommon: t('Uncommon'), rare: t('Rare'), unique: t('Unique') }, size: Object.fromEntries(Object.entries(PF2_SIZE).map(([k, v]) => [k, pf2Word(v)])),
    melee: t('Melee').toLowerCase(), ranged: t('Ranged').toLowerCase(), cantrips: t('Cantrips'), constant: t('Constant'),
    rank: n => t('{n} rank', { n }), slots: n => t('(slots: {n})', { n }), complex: pf2Word('PF2 hazard: Complex') };
}
const pf2Value = (b, path) => pf2EditValue(b, path, _pf2Words());
const pf2Field = (b, path, ph, o) => kit.field('=' + path, pf2Value(b, path), ph, o);

function pf2SavesOf(s) {
  const v = re => (String(s || '').match(re) || [])[1] || '—';
  return { fort: v(/Fort ([+\-−]?\d+)/), ref: v(/Ref ([+\-−]?\d+)/), will: v(/Will ([+\-−]?\d+)/), note: String(s || '').split(';').slice(1).join(';').trim() };
}

// ── Reading ──
const _pf2Text = (s, rc, n) => s && kit.entry(_p2Cap(s), rc, { key: n, bold: PF2_SUB });
const pf2Ability = (e, rc) => (e.h ? kit.heading(e.n) : kit.action({ name: e.n, cost: e.cost, tags: (e.traits || []).map(_p2Cap) }, _pf2Text(e.t, rc, e.n)));

// The multiple attack penalty: -5 and -10, an agile weapon's -4 and -8.
// «+12/7/2»: the plus only on the first bonus, a negative keeps its sign.
function _pf2Hits(s) {
  if (!/^[+\-−]?\d+$/.test(String(s.bonus || '').trim())) return [];
  const n = parseInt(String(s.bonus).replace('−', '-'), 10), ag = /agile|быстр/i.test((s.traits || []).join(' '));
  return [n, n - (ag ? 4 : 5), n - (ag ? 8 : 10)].map((v, i) => (v < 0 ? '−' : i ? '' : '+') + Math.abs(v));
}

// A hazard's strike that takes no multiple attack penalty (`noMap`) shows one bonus.
function pf2Strike(s, rc, noMap) {
  const [first, ...rest] = _pf2Hits(s), hit = s.damage || s.effect;
  return kit.action({ name: _p2Cap(s.n), cost: s.cost, hits: first && kit.hits(first, noMap ? [] : rest), tags: [t(s.kind === 'ranged' ? 'Ranged' : 'Melee'), ...(s.traits || []).map(_p2Cap)] },
    hit ? kit.para([kit.bold(t(s.damage ? 'Damage' : 'Effect')), ' ', hit]) : _pf2Text(s.bonus ? '' : s.t, rc));
}

// One block per way of casting, a list per rank from the highest, cantrips and constant spells last. A spell cast once per copy goes on into
// its own crystals; a spontaneous rank's slots and a focus pool are what the block shares. ⚠ A crystal's key counts the rank's place in the
// record, never in the sorted view.
function _pf2Spells(sp, rc) {
  const gems = (n, ...p) => ({ key: ['pf', sp.n, ...p].join('|'), n, spent: rc.spent });
  const bare = s => _p2Cap(s.replace(PF2_AT_WILL, '').replace(PF2_TIMES, '').trim()), noted = s => s.match(/^(.*?)\s*\((.+)\)$/) || [s, s, ''];
  const link = (s, g) => { const [, name, note] = noted(s); return kit.spell({ name, note, gems: g }); };
  const ranks = new Map(), pools = [];
  for (const r of sp.ranks) for (const x of r.spells) emSee(rc.seen, noted(bare(x))[1]);
  sp.ranks.forEach((r, ri) => {
    const cantrips = /^(?:Cantrips|Фокусы)/.test(r.rank), free = cantrips || /^(?:Constant|Постоянные)/.test(r.rank), n = (r.rank.match(/\d+/) || [''])[0];
    const label = free ? t(cantrips ? 'Cantrips' : 'Constant') : n && t('{n} rank', { n }), at = cantrips ? -1 : free ? -2 : +n, row = ranks.get(at) || [label, []];
    const once = x => !free && !sp.focus && !r.slots && !PF2_AT_WILL.test(x);
    if (r.slots && !free) pools.push([at, { what: label || t('Slots'), label: n || t('Slots'), gems: gems(+r.slots, ri) }]);
    row[1].push(...r.spells.map((x, si) => link(bare(x), once(x) && gems(+((x.match(PF2_TIMES) || [])[1] || 1), ri, si))));
    ranks.set(at, row);
  });
  const down = (a, b) => b[0] - a[0], stocks = pools.sort(down).map(([, o]) => kit.counter(o));
  if (+sp.focus > 0) stocks.push(kit.counter({ what: t('Focus points'), label: t('Focus points'), gems: gems(+sp.focus, 'fp') }));
  const dc = [sp.dc && t('DC {n}', { n: sp.dc }), sp.attack && t('attack {n}', { n: sp.attack })].filter(Boolean).join(', ');
  return kit.casting({ name: sp.n, lead: dc, word: pools.length > 0 && t('Slots'), stocks, lists: [...ranks].filter(([, [label, spells]]) => label || spells.length).sort(down).map(([, row]) => row) });
}

// «Recall Knowledge: DC 18, Humanoid (Society)», derived from the level, rarity and type (pf2Traits.js); no level, no line.
function _pf2Recall(b) {
  const rk = pf2RecallKnowledge(b);
  return rk && kit.line(t('Recall Knowledge'), [t('DC {n}', { n: rk.dc }), ...rk.types.map(x => `${pf2Word(pf2TraitLabel(x.type))} (${x.skills.map(k => pf2Word(PF2_SKILL_WORD[k])).join(', ')})`)].join(', '));
}

const pf2Sec = (key, title, list, fn) => list.length > 0 && kit.section({ key: 'pf-' + key, title }, list.map(fn));
const pf2Tags = (b, list) => kit.tags([t('Level {n}', { n: bsRank(b) }), ...list, ...(b.traits || [])].filter(Boolean).map(_p2Cap));
const pf2Rarity = b => PF2_RARITY[b.rarity] && t(PF2_RARITY[b.rarity]);

function pf2Body(b, rc, noNotes, ed) {
  if (ed) return _pf2Edit(b, rc, noNotes);
  const secs = Object.assign({ Top: [], Defense: [], Offense: [] }, b.secs), off = secs.Offense, sv = pf2SavesOf(b.saves);
  const cell = (k, v) => ({ kind: 'cell', label: t(k), value: pf2Num(v) }), line = (label, v) => kit.line(t(label), kit.linked(v, rc)), able = e => pf2Ability(e, rc);
  return [
    pf2Tags(b, [pf2Rarity(b), PF2_SIZE[b.size] && pf2Word(PF2_SIZE[b.size])]),
    kit.cards([[pageBig(pf2Word('PF2: Armor Class'), b.ac), pageBig(pf2Word('PF2: Hit Points'), b.hp)],
      [{ kind: 'line', label: t('Perception'), value: pf2Num(b.perception) }, { kind: 'line', label: t('Speed'), value: b.speed }]]),
    kit.lines([_pf2Recall(b), line('Senses', b.senses), line('Languages', b.languages), line('Skills', b.skills), line('Items', b.items)]),
    kit.labelled(t('Modifiers'), kit.cards([PF2_MODS.map((k, i) => cell(k, (b.abil || [])[i]))])),
    kit.labelled(t('Saving Throws'), kit.cards([PF2_SAVES.map(([k, s]) => cell(k, sv[s]))])),
    kit.lines([line('Saving Throws', sv.note), line('Immunities', b.immune), line('Weaknesses', b.vuln), line('Resistances', b.resist)]),
    pf2Sec('top', 'Traits', secs.Top, able), pf2Sec('def', 'Defense', secs.Defense, able),
    pf2Sec('str', 'Strikes', off.filter(pf2IsStrike), s => pf2Strike(s, rc)), pf2Sec('sp', 'Spells', off.filter(e => e.kind === 'spells'), e => _pf2Spells(e, rc)),
    pf2Sec('act', 'Actions', off.filter(e => !e.kind), able),
    pageLore(b), pageNotes(noNotes)];
}

// ── Edit mode ──
const _pf2LineOn = (b, k) => pageAdded.has(k) || !!String(k[0] === '=' ? pf2Value(b, k.slice(1)) : b[k] || '').trim();
function _pf2Lines(b, g) {
  const list = PF2_LINES[g].filter(([k]) => _pf2LineOn(b, k));
  return kit.linesIn(list.map(([k, label]) => kit.line(t(label), k[0] === '=' ? pf2Field(b, k.slice(1), '—') : kit.field(k, b[k] || '', '—'))),
    list.length < PF2_LINES[g].length && kit.add('Add line', 'addLine', g, true));
}

function _pf2Entry(b, p, rc) {
  const e = pf2EntryAt(b, p), traits = pf2Field(b, p + '.traits', 'traits', { look: 'small' }), act = o => Object.assign({ act: 'cost', at: p, cost: e.cost, tags: traits }, o);
  if (e.h) return kit.editHeading(p, e.n, 'Section');
  if (e.kind === 'spells') return kit.editEntry(p, _pf2EditSpells(b, e, p), true);
  if (pf2IsStrike(e)) return kit.editEntry(p, kit.editAction(act({ name: pf2Field(b, p + '.n', 'Entry name'), hits: kit.hits(pf2Field(b, p + '.bonus', '+0'), _pf2MoreHits(b, e), p + '.hits') }),
    kit.para([kit.bold(t(e.effect && !e.damage ? 'Effect' : 'Damage')), ' ', pf2Field(b, p + '.damage', '1d6 piercing')])), true);
  return kit.editEntry(p, kit.editAction(act({ name: kit.field(p + '.n', e.n, 'Entry name') }), kit.para(kit.rich(p + '.t', e.t, 'What it does', rc))), true);
}
const _pf2MoreHits = (b, e) => (b.noMap ? [] : _pf2Hits(e).slice(1));

function _pf2EditSpells(b, e, p) {
  const say = (label, f) => [t(label), ' ', pf2Field(b, `${p}.${f}`, '—')];
  return kit.ranks({ name: pf2Field(b, p + '.n', 'How it casts'), notes: [say('DC', 'dc'), say('attack', 'attack'), say('focus points', 'focus')],
    rows: [...e.ranks.map((r, j) => [pf2Field(b, `${p}.ranks.${j}.rank`, 'Rank'), pf2Field(b, `${p}.ranks.${j}.spells`, 'Spells, comma-separated', { long: true })]), ['', kit.add('Rank', 'addRank', p)]] });
}

const _pf2SecsOf = b => (b.kind === 'hazard' ? hazardSecs() : PF2_EDIT_SECS);
const _pf2SecOn = (b, k) => pageAdded.has('sec:' + k) || pf2SecPaths(b, k).length > 0;
function pf2EditSecs(b, rc) {
  const list = _pf2SecsOf(b), open = list.filter(([k]) => _pf2SecOn(b, k));
  return [open.map(([k, title]) => kit.section({ key: 'pf-' + k, title, remove: { act: 'delSec', at: k } }, [pf2SecPaths(b, k).map(p => _pf2Entry(b, p, rc)), kit.add('Add', 'addEntry', k)])),
    open.length < list.length && kit.add('Add section', 'addSec')];
}

const pf2EditMeta = (b, ph) => kit.meta(pf2Field(b, 'traits', ph), [t('Level'), ' ', pf2Field(b, 'level', '0')]);

function _pf2Edit(b, rc, noNotes) {
  const cell = (k, value) => ({ kind: 'cell', label: t(k), value }), big = (label, k) => ({ label, value: pf2Field(b, k + '.n', '—'), note: pf2Field(b, k + '.note', '') });
  return [
    pf2EditMeta(b, 'Rarity, size and traits, comma-separated'),
    kit.cards([[big(pf2Word('PF2: Armor Class'), 'ac'), big(pf2Word('PF2: Hit Points'), 'hp')],
      [{ kind: 'line', label: t('Perception'), value: kit.field('perception', b.perception, '+0') }, { kind: 'line', label: t('Speed'), value: kit.field('speed', b.speed, '—') }]]),
    kit.lines([_pf2Lines(b, 0)], { slot: 'lines0' }),
    kit.labelled(t('Modifiers'), kit.cards([PF2_MODS.map((k, i) => cell(k, kit.field('abil.' + i, (b.abil || [])[i], '+0')))])),
    kit.labelled(t('Saving Throws'), kit.cards([PF2_SAVES.map(([k, s]) => cell(k, pf2Field(b, 'saves.' + s, '+0')))])),
    kit.lines([_pf2Lines(b, 1)], { slot: 'lines1' }),
    pf2EditSecs(b, rc), pageLore(b, true), pageNotes(noNotes)];
}

// ── Typing ──
// A spell list's crystals are keyed by its name and its rows' places, so a change to it clears that list's spent ones.
function pf2ClearSpent(b, name) {
  const pre = ['pf', name, ''].join('|'), keep = s => Object.fromEntries(Object.entries(s || {}).filter(([k]) => !k.startsWith(pre)));
  const row = bcRow();
  if (row && row.sb === b) { const s = keep(row.spent); if (Object.keys(s).length) row.spent = s; else delete row.spent; return; }
  if (Object.keys(bpEntrySpent(b)).some(k => k.startsWith(pre))) entrySpentSet(b, keep(bpEntrySpent(b)));
}

function pf2Typed(el, ed, b, path, text) {
  const r = pf2EditSet(b, path, text), at = path.split('.').slice(0, 3).join('.');
  if (!r) return;
  if (r.spellsOf !== undefined) pf2ClearSpent(b, r.spellsOf);
  if (path.startsWith('secs.')) kit.redraw(el, at + '.hits', kit.moreHits(_pf2MoreHits(b, pf2EntryAt(b, at))));
  ed.edited(r.field);
  cbSaveSoon();
}

function pf2Left(el, ed, b, path, text) {
  if (path === '=level') return pf2Value(b, 'level');
  const g = PF2_LINES.findIndex(list => list.some(([k]) => k === path)), m = /^=(secs\..+)\.ranks\.(\d+)\./.exec(path);
  if (g >= 0 && !text.trim()) {
    pageAdded.delete(path);
    kit.afterPress(() => { if (ed.block() === b) kit.redraw(el, 'lines' + g, _pf2Lines(b, g)); });
  }
  // A spell rank left with nothing in it goes, as an emptied line does; the last one of its list stays.
  if (m) kit.afterPress(() => {
    const sp = ed.block() === b && pf2EntryAt(b, m[1]), r = sp && sp.ranks && sp.ranks[+m[2]];
    if (!r || sp.ranks.length < 2 || r.rank || r.slots || r.spells.length || kit.typing(el, `=${m[1]}.ranks.${m[2]}.`)) return;
    sp.ranks.splice(+m[2], 1);
    const at = kit.typing(el, '');
    ed.edited('secs');
    cbSaveSoon();
    ed.redraw();
    if (at) kit.focus(el, at);
  });
  return undefined;
}

function pf2Acts(el, ed) {
  const block = ed.block, changed = () => { ed.edited('secs'); cbSave(); ed.redraw(); };
  const add = k => { const b = block(), p = pf2SecAdd(b, k), plain = !pf2IsStrike(pf2EntryAt(b, p)) && k !== 'sp'; pageAdded.add('sec:' + k); changed(); kit.focus(el, (plain ? '' : '=') + p + '.n'); };
  return {
    addEntry: add,
    cost: (p, anchor) => { const b = block(), cur = pf2EntryAt(b, p).cost || ''; kit.editMenu(PF2_EDIT_COSTS.map(k => ({ on: k === cur, icon: kit.menuGlyphs(k), label: PF2_COST_WORDS[k],
      run: () => { if (pf2EditSet(b, p + '.cost', k)) changed(); } })), anchor); },
    delEntry: p => { const b = block(), old = pf2EntryAt(b, p); pf2EntryRemove(b, p); if (old && old.kind === 'spells') pf2ClearSpent(b, old.n); changed(); },
    delSec: k => { pf2SecRemove(block(), k); pageAdded.delete('sec:' + k); changed(); },
    addRank: p => { const sp = pf2EntryAt(block(), p); sp.ranks.push(pf2BlankRank()); changed(); kit.focus(el, `=${p}.ranks.${sp.ranks.length - 1}.rank`); },
    addSec: (_, anchor) => { const b = block(); kit.editMenu(_pf2SecsOf(b).filter(([k]) => !_pf2SecOn(b, k)).map(([k, label]) => ({ label, run: () => add(k) })), anchor); },
    addLine: (g, anchor) => { const b = block(); kit.editMenu(PF2_LINES[g].filter(([k]) => !_pf2LineOn(b, k)).map(([k, label]) => ({ label, run: () => { pageAdded.add(k); kit.redraw(el, 'lines' + g, _pf2Lines(b, +g), k); } })), anchor); },
  };
}
