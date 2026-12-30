'use strict';
// loadWindow.js — the two windows of an import: Load text, which takes a PDF or links to pages, and the question after a
// book was read, what of it to add. Both stand over a veil (ui/menu.js).

let _ldwLoad = null, _ldwAsk = null;

// ── Load text ───────────────────────────────────────────────────────────────

function _ldwBuild() {
  const drop = uiDropzoneHtml({ kind: 'still', html: uiNoteHtml({ label: t('Drop a PDF of a book or an adventure here') }) + uiButtonHtml({ icon: 'file', label: 'Choose a file', attrs: { 'data-a': 'file' } }) });
  const links = uiLabelledHtml({ sub: { label: 'Or links to pages and lists, one per line' }, html: uiTextHtml({ tag: 'textarea', id: 'ld-links', ph: 'https://' }) + uiNoteHtml({ attrs: { id: 'ld-sites' } }) });
  const over = _uiNode(uiOverHtml({ id: 'ld-over', win: { kind: 'w-m', id: 'ld-window', title: 'Load text', close: { attrs: { 'data-a': 'close' } },
    body: { kind: 'blocks', html: drop + links + '<input type="file" id="ld-file" hidden>' },
    foot: { kind: 'dialog', buttons: [{ label: 'Cancel', attrs: { 'data-a': 'close' } }, { kind: 'primary', label: 'Load links', attrs: { 'data-a': 'go' } }] } } }));
  document.body.appendChild(over);
  const win = over.querySelector('#ld-window'), file = over.querySelector('#ld-file'), field = over.querySelector('#ld-links');
  const go = () => {
    const links = field.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!links.length) return;
    loadWindowClose();
    pageImport.links(links);
  };
  const take = f => { if (!f) return; loadWindowClose(); if (/\.json$/i.test(f.name)) bestiaryImportFile(f); else bookLoad(f); };
  win.addEventListener('click', e => {
    const a = e.target.closest('[data-a]');
    if (!a || uiIsDisabled(a)) return;
    if (a.dataset.a === 'close') loadWindowClose();
    if (a.dataset.a === 'file') { file.value = ''; file.click(); }
    if (a.dataset.a === 'go') go();
  });
  file.addEventListener('change', () => take(file.files[0]));
  // Over the veil a file dropped anywhere is this window's; the map takes none of it.
  const zone = over.querySelector('.ui-dropzone'), held = on => zone.classList.toggle('on', on);
  over.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); held([...e.dataTransfer.types].includes('Files')); });
  over.addEventListener('dragleave', e => { if (!over.contains(e.relatedTarget)) held(false); });
  over.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); held(false); take(e.dataTransfer.files[0]); });
  const sync = () => uiDisable(win.querySelector('[data-a="go"]'), !field.value.trim() && 'Paste a link first');
  field.addEventListener('input', sync);
  uiFieldWire(field, { keys: e => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (go(), true) });
  return { win, file, field, sync };
}

// `from`: the button it opens out of.
function loadWindowOpen(from) {
  if (!_ldwLoad) _ldwLoad = _ldwBuild();
  const pf = gameSystemNow() === GS_PF2;
  _ldwLoad.file.accept = '.pdf,.txt,.md,.json,application/pdf,application/json,text/plain';
  _ldwLoad.field.value = '';
  uiNoteSet(document.getElementById('ld-sites'), t(pf ? 'Reads Archives of Nethys and pf2.ru.' : 'Reads dnd.su, next.dnd.su and ttg.club.'));
  _ldwLoad.sync();
  uiVeilOpen(_ldwLoad.win, loadWindowClose, { from });
}
function loadWindowClose() { uiVeilShut(_ldwLoad.win); }

// ── What to add ─────────────────────────────────────────────────────────────

const LDW_PARTS = [
  { k: 'rooms', icon: 'room', name: 'Rooms', where: 'Offered in a room\'s name field' },
  { k: 'monsters', icon: 'beast', name: 'Monsters found', where: 'In the Bestiary' },
  { k: 'spells', icon: 'spell', name: 'Spells', where: 'In the Reference' },
  { k: 'articles', icon: 'book', name: 'Rules and chapters', where: 'In the Reference' },
];

// `o`: { source, found, fresh: counts by part, replaces: the module whose rooms go }. Resolves the ticked parts, or null.
function loadAsk(o) {
  const rows = LDW_PARTS.filter(p => o.found[p.k]), want = new Set(rows.filter(p => o.fresh[p.k]).map(p => p.k));
  const sub = p => (!o.fresh[p.k] ? t('All of them are already here') : p.k === 'rooms' && o.replaces ? t('Replaces the rooms of “{name}”', { name: o.replaces })
    : [t(p.where), o.found[p.k] > o.fresh[p.k] && t('already here: {n}', { n: o.found[p.k] - o.fresh[p.k] })].filter(Boolean).join(', '));
  const row = p => uiRowHtml({ ink: true, two: true, lines: true, icon: p.icon, label: t(p.name), meta: String(o.found[p.k]), sub: _uiEsc(sub(p)), noI18n: true,
    tick: { on: want.has(p.k), done: !o.fresh[p.k], attrs: { 'data-tick': p.k } }, attrs: { 'data-part': p.k } });
  if (_ldwAsk) _ldwAsk.remove();
  _ldwAsk = _uiNode(uiOverHtml({ id: 'ld-ask-over', win: { kind: 'w-m', id: 'ld-ask', title: t('Add everything from “{name}”?', { name: o.source }), body: { html: rows.map(row).join('') },
    foot: { kind: 'dialog', buttons: [{ label: 'Cancel', attrs: { 'data-a': 'no' } }, { kind: 'primary', label: 'Add everything', attrs: { 'data-a': 'yes' } }] } } }));
  document.body.appendChild(_ldwAsk);
  const win = _ldwAsk.querySelector('#ld-ask'), yes = win.querySelector('[data-a="yes"]');
  const sync = () => {
    yes.querySelector('span').textContent = t(want.size < rows.length ? 'Add the ticked' : 'Add everything');
    uiDisable(yes, !want.size && 'Tick something to add');
  };
  sync();
  return new Promise(done => {
    const answer = v => { uiVeilShut(win); done(v); };
    win.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'), part = e.target.closest('[data-part]');
      if (a && !uiIsDisabled(a)) { answer(a.dataset.a === 'yes' ? want : null); return; }
      if (!part || !o.fresh[part.dataset.part]) return;
      const k = part.dataset.part;
      if (want.has(k)) want.delete(k); else want.add(k);
      uiTickSet(part.querySelector('.ui-tick'), want.has(k));
      sync();
    });
    uiVeilOpen(win, () => answer(null), { kind: 'dialog' });
  });
}
