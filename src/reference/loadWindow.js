'use strict';
// loadWindow.js — the two windows of an import: Load text, which takes a PDF or links to pages, and the question after a
// book was read, what of it to add.

// ── Load text ───────────────────────────────────────────────────────────────

let _ldwLinks = '';
const _LDW_TAKES = '.pdf,.txt,.md,.json,application/pdf,application/json,text/plain';

function _ldwTake(f) {
  if (!f) return;
  loadWindowClose();
  if (/\.json$/i.test(f.name)) bestiaryImportFile(f); else bookLoad(f);
}
function _ldwGo() {
  const links = _ldwLinks.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!links.length) return;
  loadWindowClose();
  pageImport.links(links);
}

const _ldwLoad = kit.window('ld-window', { size: 'm',
  show: () => ({ title: 'Load text', blocks: true, body: [
    kit.dropPlace(t('Drop a PDF of a book or an adventure here'), { icon: 'file', label: 'Choose a file', act: 'choose' }),
    kit.labelled('Or links to pages and lists, one per line', [kit.longText({ name: 'ld-links', ph: 'https://', does: { type: 'typed', key: 'key' } }),
      kit.note(t(gameSystemNow() === GS_PF2 ? 'Reads Archives of Nethys and pf2.ru.' : 'Reads dnd.su, next.dnd.su and ttg.club.'), { name: 'ld-sites' })]),
    kit.files({ name: 'ld-file', accept: _LDW_TAKES, act: 'file' })],
  foot: [{ label: 'Cancel', act: 'cancel' }, { kind: 'primary', label: 'Load links', act: 'go', disabled: !_ldwLinks.trim() && 'Paste a link first' }] }),
  acts: {
    choose: () => kit.askFiles('ld-file'),
    file: (at, { value }) => _ldwTake(value[0]),
    typed: (at, { value }) => { _ldwLinks = value; _ldwLoad.draw(); },
    key: (at, { key, ctrl }) => { if (key !== 'Enter' || !ctrl) return false; _ldwGo(); return true; },
    cancel: () => loadWindowClose(),
    go: () => _ldwGo(),
  },
  drop: files => _ldwTake(files[0]) });

// `from`: the button it opens out of.
function loadWindowOpen(from) {
  _ldwLinks = '';
  _ldwLoad.open(from);
  kit.set('ld-links', { value: '' });
}
function loadWindowClose() { _ldwLoad.shut(); }

// ── What to add ─────────────────────────────────────────────────────────────

const LDW_PARTS = [
  { k: 'rooms', icon: 'room', name: 'Rooms', where: 'Offered in a room\'s name field' },
  { k: 'monsters', icon: 'beast', name: 'Monsters found', where: 'In the Bestiary' },
  { k: 'spells', icon: 'spell', name: 'Spells', where: 'In the Reference' },
  { k: 'articles', icon: 'book', name: 'Rules and chapters', where: 'In the Reference' },
];

let _ldwAsked = null;   // { o, rows, want, done } while the question is up

function _ldwRow(p) {
  const { o, want } = _ldwAsked, found = o.found[p.k], fresh = o.fresh[p.k];
  const sub = !fresh ? t('All of them are already here') : p.k === 'rooms' && o.replaces ? t('Replaces the rooms of “{name}”', { name: o.replaces })
    : [t(p.where), found > fresh && t('already here: {n}', { n: found - fresh })].filter(Boolean).join(', ');
  return kit.row({ kind: ['ink', 'two'], lines: true, icon: p.icon, label: t(p.name), own: true, meta: String(found), sub, tick: { on: want.has(p.k), at: p.k }, act: 'part', at: p.k });
}
const _ldwAsk = kit.window('ld-ask', { size: 'm', grows: true,
  show: () => {
    const { o, rows, want } = _ldwAsked;
    return { title: t('Add everything from “{name}”?', { name: o.source }), noClose: true, body: rows.map(_ldwRow),
      foot: [{ label: 'Cancel', act: 'no' }, { kind: 'primary', label: t(want.size < rows.length ? 'Add the ticked' : 'Add everything'), act: 'yes', disabled: !want.size && 'Tick something to add' }] };
  },
  acts: {
    part: k => {
      const { o, want } = _ldwAsked;
      if (!o.fresh[k]) return;
      if (!want.delete(k)) want.add(k);
      _ldwAsk.draw();
    },
    yes: () => _ldwAnswer(_ldwAsked.want),
    no: () => _ldwAnswer(null),
  },
  esc: () => _ldwAnswer(null) });

function _ldwAnswer(parts) { _ldwAsk.shut(); _ldwAsked.done(parts); }

// `o`: { source, found, fresh: counts by part, replaces: the module whose rooms go }. Resolves the ticked parts, or null.
function loadAsk(o) {
  const rows = LDW_PARTS.filter(p => o.found[p.k]);
  return new Promise(done => {
    _ldwAsked = { o, rows, want: new Set(rows.filter(p => o.fresh[p.k]).map(p => p.k)), done };
    _ldwAsk.open();
  });
}
