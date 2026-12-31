'use strict';
// creaturePage.js — a creature's page in the Bestiary, on an entry and on a fight row's copy: AC and HP, the abilities, the
// lines, its traits and actions with a caster's spells as lists under their levels, then its lore and the DM's notes. Edit keeps the
// same page and makes each value typeable in place. Pathfinder's are pf2Page.js and hazardPage.js; the typing is wired here.
const BP_LINES = [['skills', 'Skills'], ['vuln', 'Vulnerabilities'], ['resist', 'Resistances'], ['immune', 'Immunities'],
  ['senses', 'Senses'], ['languages', 'Languages']];

// Every line edit mode can show, in the order "Add line" offers the missing ones.
const BP_EDIT_LINES = [['saves', 'Saving Throws'], ...BP_LINES, ['cr', 'Challenge'], ['quick', 'Table line']];

// The lines and sections "Add" put on the page while it is edited; a fresh Edit, or another page, starts with none.
const pageAdded = new Set();
let _pgAddedOf = null;

// ── Spells by level, and counters ──
const _pgLevel = g => (g.label.replace(/^l/, '1').match(/\d/) || [''])[0];
function _pgListLabel(g) {
  const says = g.kind === 'will' ? t(/заговор|cantrip/i.test(g.label) ? 'Cantrips' : 'At will') : g.kind === 'slots' ? t('Level {n} spells', { n: _pgLevel(g) }) : t('{n}/day', { n: g.n });
  return g.qual ? says + ' ' + g.qual : says;
}

function _pgSpells(e, r, rc) {
  for (const g of r.groups) for (const sp of g.spells) emSee(rc.seen, sp.name);
  const keys = spellKeys(e.n, r.groups), gems = (key, n) => ({ key, n, spent: rc.spent });
  const shared = r.groups.map((g, gi) => [g, keys[gi].key]).filter(([g]) => g.kind === 'slots' || g.kind === 'day');
  return kit.casting({ name: e.n, lead: r.lead && kit.dice(r.lead), tail: r.tail && kit.dice(r.tail), word: shared.some(([g]) => g.kind === 'slots') && t('Slots'),
    stocks: shared.map(([g, key]) => kit.counter({ what: _pgListLabel(g), label: g.kind === 'slots' ? _pgLevel(g) : t('{n}/day', { n: g.n }), gems: gems(key, g.n) })),
    lists: r.groups.map((g, gi) => [_pgListLabel(g), g.spells.map((sp, si) => kit.spell({ name: sp.name, en: sp.en, note: sp.note, gems: g.kind === 'dayEach' && gems(keys[gi].spells[si], g.n) }))]) });
}

const PG_USE_LABEL = { day: '{n}/day', shortRest: '{n}/short rest', longRest: '{n}/long rest', round: '{n}/round' };
const _pgCounter = (key, n, kind, what, rc) => kit.counter({ what, label: t(PG_USE_LABEL[kind], { n }), gems: { key, n, spent: rc.spent } });

// Every counter on the page with its key, so a repeated name keys the same on every drawing.
function _pgCounters(b, secs) {
  const found = [];
  for (const s of secs) for (const e of b.secs[s]) {
    const u = !e.h && !spellcastingRead(e.n, e.t) && usesFromName(e.n);
    if (u) found.push([e, u]);
  }
  const keys = usesKeys(found.map(([, u]) => u.name));
  return new Map(found.map(([e, u], i) => [e, { u, key: keys[i] }]));
}

// The legendary pool stands in its heading; the count is read from the section's opening sentence.
function _pgPool(b, rc) {
  const intro = (b.secs['Legendary actions'] || [])[0], n = intro && !intro.n && legendaryPool(intro.t);
  return n ? _pgCounter(LU_POOL_KEY, n, 'round', t('Legendary actions'), rc) : null;
}

// ── The page ──
function _pgEntry(e, rc, ctr) {
  if (e.h) return kit.heading(e.n);
  const r = spellcastingRead(e.n, e.t);
  if (r) return _pgSpells(e, r, rc);
  return kit.entry(e.t, rc, { key: e.n, name: ctr ? ctr.u.name : e.n, counter: ctr && _pgCounter(ctr.key, ctr.u.n, ctr.u.kind, e.n, rc) });
}

// Editing, a caster's spells are its text again, so the rows come back from what was typed.
function _pgEditEntry(e, p, rc) {
  if (e.h) return kit.editHeading(p, e.n, 'Section');
  return kit.editEntry(p, kit.editName(kit.field(p + '.n', e.n, 'Entry name'), kit.rich(p + '.t', e.t, 'What it does', rc)));
}

// AC and HP are the numbers reached for mid-fight: large, the armour or the dice under them. Editing, the number and the
// note are two values that combatJoinBig puts back into one line.
function pageBig(label, v) {
  const m = String(v || '').match(/^\s*(\d+)\s*(.*)$/);
  return { label, value: m ? m[1] : v || '—', note: m && m[2] ? kit.dice(m[2].replace(/^\((.*)\)$/, '$1')) : undefined };
}
function _pgEditBig(label, v, key) {
  const p = combatSplitBig(v);
  return { label, value: kit.field(key + '.n', p.n, '—'), note: kit.field(key + '.note', p.note, '') };
}

const _pgMod = (b, i) => kit.signed(combatAbilityMod(b.abil[i]));
const _pgInit = b => kit.signed(combatInitMod(b));
function _pgAbilities(b, ed) {
  return kit.labelled(t('Abilities'), kit.cards([CB_ABILITIES.map((k, i) => {
    const s = bsSave(b, i);
    return { kind: 'cell', slot: 'abil.' + i, label: t(k), value: _pgMod(b, i), note: ed ? kit.field('abil.' + i, b.abil[i], '10') : b.abil[i], foot: kit.signed(s.value), strong: s.listed };
  })]), [t('Modifier'), t('Score'), t('Save')]);
}

// A score typed in edit mode moves its modifier, its save and Initiative at once.
function _pgAbilitySync(el, b, i) {
  kit.redraw(el, 'abil.' + i, _pgMod(b, i));
  kit.redraw(el, `abil.${i}.foot`, kit.signed(bsSave(b, i).value));
  if (+i === 1) kit.redraw(el, 'init', _pgInit(b));
}

// Every line the page shows editing: one with a value, or one "Add line" just put there.
const _pgHasLine = (b, k) => pageAdded.has(k) || (k === 'quick' ? b.quick !== undefined : !!String(b[k] || '').trim());
function _pgEditLines(b) {
  const lines = BP_EDIT_LINES.filter(([k]) => _pgHasLine(b, k));
  return kit.linesIn(lines.map(([k, label]) => kit.line(t(label), kit.field(k, b[k] === undefined ? '' : b[k], k === 'quick' ? combatAttackLine(b) || '—' : '—'))),
    lines.length < BP_EDIT_LINES.length && kit.add('Add line', 'addLine', 0, true));
}

function _pgEditSecs(b, rc) {
  const secs = CB_SECTIONS.filter(s => b.secs[s]);
  return [secs.map(s => kit.section({ key: s, title: s, sec: s, remove: { act: 'delSec', at: s } },
    [b.secs[s].map((e, i) => _pgEditEntry(e, `secs.${s}.${i}`, rc)), kit.add('Add', 'addEntry', s)])),
  secs.length < CB_SECTIONS.length && kit.add('Add section', 'addSec')];
}

function _pgRead(b, rc, noNotes, ed) {
  const secs = CB_SECTIONS.filter(s => b.secs[s] && b.secs[s].length), ctrs = !ed && _pgCounters(b, secs);
  const big = (label, k) => (ed ? _pgEditBig(t(label), b[k], k) : pageBig(t(label), b[k]));
  return [
    ed ? kit.meta(kit.field('meta', b.meta, 'Size, type, alignment')) : b.meta && kit.meta(b.meta),
    kit.cards([[big('Armor Class', 'ac'), big('Hit Points', 'hp')],
      [{ kind: 'line', slot: 'init', label: t('Initiative'), value: _pgInit(b) }, { kind: 'line', label: t('Speed'), value: ed ? kit.field('speed', b.speed, '—') : b.speed }]]),
    _pgAbilities(b, ed),
    ed ? kit.lines([_pgEditLines(b)], { slot: 'lines' })
      : kit.lines([...BP_LINES.map(([k, label]) => kit.line(t(label), kit.linked(b[k], rc))), kit.line(t('Challenge'), kit.strong(b.cr || '—'))]),
    ed ? _pgEditSecs(b, rc) : secs.map(s => kit.section({ key: s, title: s, counter: s === 'Legendary actions' && _pgPool(b, rc) }, b.secs[s].map(e => _pgEntry(e, rc, ctrs.get(e))))),
    pageLore(b, ed), pageNotes(noNotes)];
}

// What the monster is, on both systems' pages: its paragraphs, or the field while editing.
function pageLore(b, ed) {
  if (ed) return kit.section({ key: 'lore', title: 'Lore' }, kit.para(kit.field('lore', b.lore, 'What the monster is, where it lives, how it fights', { long: true, lines: true })));
  const lore = kit.paras(b.lore);
  return lore.length > 0 && kit.section({ key: 'lore', title: 'Lore' }, lore);
}
const pageNotes = none => !none && kit.notes('Tactics, where it lives in your campaign, what it knows');

// `noNotes` for a fight's copy with no entry behind it: the notes are an entry's, and it has none. `spent` is whose
// crystals the page shows: the entry's on this computer, or the fight row's.
function creaturePage(b, editing, noNotes, spent) {
  if (!editing || _pgAddedOf !== b) { pageAdded.clear(); _pgAddedOf = editing ? b : null; }
  const rc = pageNames(b, spent), draw = gsOf(b) !== GS_PF2 ? _pgRead : b.kind === 'hazard' ? hazardBody : pf2Body;
  return kit.page({ system: gsOf(b), edition: spellEditionOf(b), editing }, draw(b, rc, noNotes, editing));
}

// The notes are the entry's, on a fight row's copy too.
function creatureNotes(page, b) {
  const about = 'monster:' + b.id;
  kit.mountNotes(page, { about, notes: b.notes, ...notesNamedIn(() => mxRefOf({ tg: { kind: 'monster', id: b.id }, block: b }), about) });
}

// ── Typing ──
// AC and max HP take no letters: such a number is not saved, and the value goes back as it is left.
const _pgBadBig = (path, text) => /^=?(?:ac|hp)\.n$/.test(path) && /\p{L}/u.test(text);

// A plain value into the record; one a Pathfinder page derives (its path starts "=") is pf2Page.js's.
function _pgTyped(el, ed, path, text) {
  const b = ed.block(), parts = path.split('.');
  if (_pgBadBig(path, text)) return;
  if (path[0] === '=') { pf2Typed(el, ed, b, path.slice(1), text); return; }
  // AC and HP are a number and a note on the page and one line in the record.
  if (parts[0] === 'ac' || parts[0] === 'hp') b[parts[0]] = combatJoinBig(kit.value(el, parts[0] + '.n'), kit.value(el, parts[0] + '.note'));
  else {
    let o = b;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
    o[parts[parts.length - 1]] = text;
  }
  // An emptied Table line is no line of the DM's own, so the pills come back.
  if (path === 'quick' && !b.quick.trim()) delete b.quick;
  if (parts[0] === 'abil' && gsOf(b) !== GS_PF2) _pgAbilitySync(el, b, parts[1]);
  ed.edited(parts[0]);
  cbSaveSoon();
}

// A value left: a refused number goes back, and a line emptied goes once the focus has landed wherever it was going.
function _pgLeft(el, ed, path, text) {
  const b = ed.block();
  if (_pgBadBig(path, text)) return combatFirstNum(b[path.replace(/^=|\.n$/g, '')]);
  if (gsOf(b) === GS_PF2) return pf2Left(el, ed, b, path, text);
  if (!text.trim() && BP_EDIT_LINES.some(([k]) => k === path)) {
    pageAdded.delete(path);
    kit.afterPress(() => { if (ed.block() === b) kit.redraw(el, 'lines', _pgEditLines(b)); });
  }
  return undefined;
}

function _pgActs(el, ed) {
  const block = ed.block, changed = () => { ed.edited('secs'); cbSave(); ed.redraw(); };
  const add = s => { const b = block(); (b.secs[s] = b.secs[s] || []).push({ n: '', t: '' }); changed(); kit.focus(el, `secs.${s}.${b.secs[s].length - 1}.n`); };
  return {
    delSec: s => { delete block().secs[s]; changed(); },
    delEntry: p => { const [, s, i] = p.split('.'); block().secs[s].splice(+i, 1); changed(); },
    addEntry: add,
    addSec: (_, anchor) => kit.editMenu(CB_SECTIONS.filter(s => !block().secs[s]).map(s => ({ label: s, run: () => add(s) })), anchor),
    addLine: (_, anchor) => { const b = block(); kit.editMenu(BP_EDIT_LINES.filter(([k]) => !_pgHasLine(b, k)).map(([k, label]) => ({ label, run: () => {
      pageAdded.add(k);
      kit.redraw(el, 'lines', _pgEditLines(b), k);
    } })), anchor); },
  };
}

// What a link on a creature's page opens: a spell and a rule in the Reference beside it, a creature here.
function _pgLink(ref) {
  if (ref.kind === 'spell') slkOpen(ref);
  else if (ref.kind === 'article') slkOpenOn(ref.id);
  else if (ref.id) bestiaryOpenOn(ref.id);
}

// The page's typing and presses, wherever it sits. `ed.block()` is what it edits, `ed.edited(field)` hears every change,
// `ed.redraw()` draws the page again; own: { entry() whose notes stand under it, spent() and spend(map), acts of its own }.
function creatureWire(el, ed, own) {
  const dnd = _pgActs(el, ed), pf2 = pf2Acts(el, ed), by = k => (at, anchor) => (gsOf(ed.block()) === GS_PF2 && pf2[k] || dnd[k])(at, anchor);
  kit.wire(el, {
    on: () => !!ed.block(), rich: entryRich(ed), link: _pgLink,
    typed: (path, text) => _pgTyped(el, ed, path, text), left: (path, text) => _pgLeft(el, ed, path, text),
    noted: () => (own.entry() || {}).notes || '',
    notes: text => { const e = own.entry(); if (e) { e.notes = notesNamed(text); mxBump(); cbSaveSoon(); } },
    spend: (key, n, on) => { const s = spellToggle(own.spent(), key, n, on); own.spend(s); return s; },
    acts: Object.assign(Object.fromEntries(Object.keys({ ...dnd, ...pf2 }).map(k => [k, by(k)])), own.acts),
  });
}
