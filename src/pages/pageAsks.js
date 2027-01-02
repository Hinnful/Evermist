'use strict';
// pageAsks.js — what a creature's page says and offers as blocks (kit.doc): the words its headings, lines and empty blocks wear in the
// interface's language, what «/» puts on it on each system, what a block can become, and what its links lead to. The blocks are pageBlocks.js's.

const PA_LINES = { saves: 'Saving Throws', skills: 'Skills', vuln: 'Vulnerabilities', resist: 'Resistances', immune: 'Immunities', senses: 'Senses', languages: 'Languages', cr: 'Challenge', quick: 'Line for the fight',
  items: 'Items', stealth: 'PF2 hazard: Notice', disable: 'PF2 hazard: Disable', hp2: 'PF2 hazard: Also', speed: 'Speed', reset: 'PF2 hazard: Reset' };
const paLine = (b, f) => pf2Word(f === 'vuln' && pbKind(b) !== 'dnd' ? 'Weaknesses' : PA_LINES[f] || f);

// The ready words of a page, as pageBlocks.js takes them.
function paWords() {
  return { ...Object.fromEntries(PB_SECS.map(s => [s, t(s)])), lore: t('Lore'), [PB_ROLE.top]: t('Traits'), Defense: t('Defense'), str: t('Strikes'), sp: t('Spells'), act: t('Actions'), hzAct: t('Reactions and actions'), rt: pf2Word('PF2 hazard: Routine'),
    melee: t('Melee'), ranged: t('Ranged'), damage: t('Damage').toLowerCase(), effect: t('Effect').toLowerCase(), dc: t('DC {n}', { n: '' }).trim(), attack: t('attack {n}', { n: '' }).trim(), focus: t('Focus points').toLowerCase(),
    cantrips: t('Cantrips'), constant: t('Constant'), rank: n => t('{n} rank', { n }), creature: t('Creature'), hazard: t('Hazard'), complex: pf2Word('PF2 hazard: Complex').toLowerCase(),
    rarity: Object.fromEntries(Object.entries(PF2_RARITY).map(([k, v]) => [k, t(v).toLowerCase()])), size: Object.fromEntries(Object.entries(PF2_SIZE).map(([k, v]) => [k, pf2Word(v).toLowerCase()])) };
}

const PA_EMPTY = { p: 'Write, or press / to put in a block', h: 'Section name', cast: 'Section name', sub: 'Sub-heading', tags: 'Level, rarity, size and traits, comma-separated', act: 'Name. What it does', lv: 'Spell level', li: 'List item', side: 'Sidebar text',
  read: 'What to read to the players', line: 'Value' };

// ── «/» ──
const _paText = (k, more) => ({ make: () => [[{ k, t: '', c: k === 'h' || k === 'act' ? undefined : 1, ...more }]] });
const _paReady = (sec, d, more) => ({ g: 'Blocks', label: d, icon: 'heading', key: 'section', ready: 1, make: () => [[pbHeading(sec, d, more), { k: sec === PB_LORE || (more && more.rt) ? 'p' : 'act', t: '' }], 1] });

// The next level of the caster the page is at: the one named, or one past the last.
function _paLevel(b, n, before) {
  let last = 0;
  for (let i = before.length - 1; i >= 0 && !['act', 'h', 'cast'].includes(before[i].k); i--) if (before[i].k === 'lv') last = Math.max(last, parseInt(pmPlain(before[i].t), 10) || 0);
  const at = Math.min(n || last + 1, gsOf(b) === GS_PF2 ? 10 : 9);
  return gsOf(b) === GS_PF2 ? t('{n} rank', { n: at }) : pbRu(t('Level')) ? `${at} уровень` : `${_pfeOrd(at)} level`;
}

// Everything «/» puts on this page. A card or a line it has already is not offered.
function paAsks(b, blocks) {
  const kind = pbKind(b), pf = kind !== 'dnd', W = paWords(), line = { g: 'In the line' }, block = { g: 'Blocks' }, has = (k, f) => blocks.some(x => x.k === k && (f === undefined || x.f === f));
  const card = (k, label, icon, alt, v) => !has(k) && { g: 'Numbers', label: pf2Word(label), icon, alt, make: () => [[{ k, v }]] };
  const strike = (word, icon) => ({ ...block, label: word, icon, make: () => [[{ k: 'act', t: `${word} {@as 1}. ` }]] });
  return [
    { ...line, label: t('Link'), icon: 'link', key: '@', link: 1 },
    { ...line, label: t('Counter'), gem: 1, n: 1, key: '1–20', count: 'n', alt: t('crystals slots uses focus') },
    { ...line, label: t('State counter'), num: 1, n: 1, key: '1–20', count: 'val', alt: t('number value') },
    ...(pf ? EM_GLYPHS.map(k => ({ ...line, label: t(PF2_COST_WORDS[k]), glyph: k, put: k, alt: t({ 1: 'one', 2: 'two', 3: 'three' }[k] || '') })) : []),
    { ...block, label: t('Action'), icon: 'fight', alt: t('ability attack trait'), ..._paText('act') },
    ...(pf ? [strike(W.melee, 'dmgSlashing'), strike(W.ranged, 'dmgPiercing')] : []),
    { ...block, label: t('Section'), icon: 'heading', alt: t('heading block'), ..._paText('h') },
    { ...block, label: t('Sub-heading'), icon: 'heading', alt: t('heading block'), ..._paText('sub') },
    { ...block, label: t('Level of spells'), icon: 'spell', n: 1, key: '1–9', alt: t('rank cantrips'), says: n => (n ? _paLevel(b, n, []) : ''), make: (n, before) => [[{ k: 'lv', c: 1, lk: 'slots', t: _paLevel(b, n, before) }]] },
    { ...block, label: t('Text'), icon: 'paragraph', ..._paText('p') }, { ...block, label: t('List'), icon: 'list', ..._paText('li') },
    { ...block, label: t('Table'), icon: 'table', make: () => [[{ k: 'tb', c: 1, rows: [['', '', ''], ['', '', '']] }]] },
    { ...block, label: t('Sidebar'), icon: 'boxed', ..._paText('side') }, { ...block, label: t('Read to the players'), icon: 'volume', ..._paText('read') },
    ...(kind === 'dnd' ? PB_SECS.map(s => _paReady(s, W[s])) : kind === 'pf2' ? [_paReady(PB_ROLE.top, W.Top), _paReady(PB_ROLE.defense, W.Defense), _paReady(PB_ROLE.offense, W.str), _paReady(PB_ROLE.offense, W.act)]
      : [_paReady(PB_ROLE.offense, W.str), _paReady(PB_ROLE.offense, W.hzAct), _paReady(PB_ROLE.offense, W.rt, { rt: 1 })]),
    ...(kind === 'hazard' ? [] : [{ ...block, label: t('Spellcasting'), icon: 'heading', key: 'section', ready: 1, make: () => [[{ k: 'cast', t: t('Spellcasting') }, { k: 'p', c: 1, t: '' }], 1] }]),
    !has('h') || !blocks.some(x => x.sec === PB_LORE) ? _paReady(PB_LORE, W.lore) : null,
    pf && !has('tags') && { g: 'Numbers', label: t('Level and traits'), icon: 'filter', alt: t('rarity size'), make: () => [[{ k: 'tags', t: '' }]] },
    card('big', 'Armor Class and Hit Points', 'shield', t('ac hp initiative perception speed'), Object.fromEntries(PB_BIG[kind].map(f => [f, '']))),
    kind !== 'hazard' && card('abil', 'Abilities', 'sliders', t('strength dexterity constitution intelligence wisdom charisma'), { abil: Array(6).fill('') }),
    pf && card('saves', 'Saving Throws', 'sliders', t('fortitude reflex will'), { saves: '' }),
    ...PB_LINES[kind].filter(f => !has('line', f)).map(f => ({ g: 'Numbers', label: paLine(b, f), icon: 'line', make: () => [[{ k: 'line', f, t: '' }]] })),
    kind === 'pf2' && !has('recall') && { g: 'Numbers', label: t('Recall Knowledge'), icon: 'line', make: () => [[{ k: 'recall' }]] },
  ].filter(Boolean);
}

// ── A block changed ──
const PA_TURNS = [['Text', 'p', 'paragraph'], ['Action', 'act', 'fight'], ['Section', 'h', 'heading'], ['Sub-heading', 'sub', 'heading'], ['Level of spells', 'lv', 'spell'], ['List', 'li', 'list'], ['Sidebar', 'side', 'boxed'], ['Read to the players', 'read', 'volume']];
function paTurn(b, x, k) {
  if (x.k === 'line') x.t = `${paLine(b, x.f)}: ${x.t}`;
  for (const f of ['f', 'sec', 'd', 'rt', 'nm', 'per', 'pn', 'pr', 'lk', 'rk', 'rl', 'was', 'au']) delete x[f];
  x.k = k;
}
const PA_NEXT = { h: 'act', act: 'act', li: 'li' };
const paNext = (x, more) => (x.k === 'li' ? 'li' : more || (x.k === 'h' && (x.sec === PB_LORE || x.rt)) ? 'p' : PA_NEXT[x.k] || 'p');

// ── Links ──
// A link as its page is now: one picked with «@» by its id, a caster's spell by its name; `gone` where there is no such page.
function paPoint(b, r) {
  if (r.k === 'mn') { const x = pageMention(r); return { ...x, gone: x.gone || (r.kind === 'spell' && !!spellBookIndex() && !slkRecord({ ...x, system: gsOf(b), edition: spellEditionOf(b) })) }; }
  if (r.kind === 'spell') return { kind: 'spell', name: r.name, en: r.en, gone: !!spellBookIndex() && !slkRecord({ name: r.name, en: r.en || '', system: gsOf(b), edition: spellEditionOf(b) }) };
  const x = entryOffers(b).find(c => c.kind === r.kind && uiFold(c.name) === uiFold(r.name));
  return { kind: r.kind, name: r.name, id: x ? x.key.split(':')[1] : '', gone: !x };
}
function paNamed(b, kind, name) {
  const all = entryOffers(b).filter(c => uiFold(c.name) === uiFold(name)), c = all.find(x => x.kind === kind) || all[0], id = c && c.id();
  return id ? { kind: c.kind, id, name: c.name } : null;
}
