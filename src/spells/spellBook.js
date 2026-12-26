'use strict';
// spellBook.js — the Spell Book: every spell the DM keeps, in a window shaped like the Bestiary's (ui/freeWindow.js).
// A table of the picked game system's spells with a search by Russian, English and old names, filters, several picked
// at once, imports from links (spellImport.js), and the picked spell's page beside the table (spellPage.js). The spells
// live in their own store (spellStore.js); this window holds a copy, read again whenever the store changes.

const SBK_COLS = {
  dnd: [['level', 'Spell level', 'num'], ['name', 'Name'], ['school', 'School'], ['source', 'Source']],
  pf2: [['level', 'Rank', 'num'], ['name', 'Name'], ['tradition', 'Traditions'], ['source', 'Source']],
};
const SBK_FILTER_WORD = { school: 'School', tradition: 'Tradition', trait: 'Spell traits', source: 'Source' };
// In the window's own px, as the Bestiary's: Pathfinder's filter row holds one filter more.
const SBK_WIDE = 860, SBK_WIDE_PF2 = 970;

// `open` is the spell whose page shows; `draft` the record its edit mode types into, kept over a reload until saved.
const sbk = { f: spellNoFilter(), sort: { k: 'name', d: 1 }, picked: new Set(), anchor: null, open: null, editing: false,
  importing: false, fresh: new Set(), pop: null, all: [], byUid: new Map(), names: new Map(), stale: true, draft: null,
  links: null, ready: false };

const _sbkWin = new FreeWindow({ p: 'sb', key: 'evermist.spellBookWin', rail: 'btn-spells', setOpen: on => spellBookSetOpen(on),
  saveAside: s => slkSaveAside(s),
  wideAt: () => (sbk.f.system === 'pf2' ? SBK_WIDE_PF2 : SBK_WIDE) });

const _sbkEl = id => document.getElementById(id);
const _sbkW = k => t(k);
function spellBookIsOpen() { return _sbkWin.isOpen(); }
// Its keys are its own only while the focus is inside it, or in one of its lists.
function sbkHasFocus() {
  const a = document.activeElement;
  return spellBookIsOpen() && !!a && (_sbkEl('sb-panel').contains(a) || (!!sbk.pop && sbk.pop.contains(a)));
}
const _sbkAll = () => sbk.all.filter(r => gsOf(r) === gameSystemNow());
function _sbkFilterSystem() { if (sbk.f.system !== gameSystemNow()) sbk.f = Object.assign(spellNoFilter(gameSystemNow()), { q: sbk.f.q }); }
function _sbkShown() { _sbkFilterSystem(); return spellSorted(_sbkAll().filter(r => spellMatches(r, sbk.f, sbk.names)), sbk.sort.k, sbk.sort.d); }
const _sbkPaged = () => !!sbk.open;
const _sbkSpell = uid => sbk.byUid.get(uid) || null;

async function _sbkLoad() {
  sbk.stale = false;
  const all = await spellStore.all();
  if (sbk.draft) { const at = all.findIndex(r => r.uid === sbk.draft.uid); if (at >= 0) all[at] = sbk.draft; }
  sbk.all = all;
  sbk.byUid = new Map(all.map(r => [r.uid, r]));
  sbk.names = spellSearchNames(all);
  sbk.links = spellLinkIndex(all, sbk.names);
  sbk.ready = true;
}

// The spells for a reader outside the window (a creature's spell, the search, a mention): null until the store has been
// read once, and a stale copy starts a read whose landing marks them again (slkIndexed).
let _sbkIndexing = null;
function spellBookIndex() {
  if (sbk.stale && !_sbkIndexing) {
    _sbkIndexing = _sbkLoad().catch(err => console.error('[spells] the spells were not read', err)).finally(() => { _sbkIndexing = null; slkIndexed(); });
  }
  return sbk.ready ? sbk.all : null;
}
// The same, read from the store now: for a reader that cannot wait for the landing (Claude's mentions).
async function spellBookReadNow() { await _sbkLoad(); return sbk.all; }

// ─── The list ────────────────────────────────────────────────────────────────

const _sbkFilterLabel = F => _sbkW(F.k === 'level' ? (sbk.f.system === 'pf2' ? 'Rank' : 'Spell level') : SBK_FILTER_WORD[F.k]);
const _sbkValue = (F, v) => (F.k === 'level' && v === '0' && sbk.f.system !== 'pf2' ? t('Cantrip') : v);

function _sbkFilterButton(F) {
  const vals = sbk.f[F.k], val = vals.length === 1 ? _sbkValue(F, vals[0]) : vals.length ? String(vals.length) : '';
  return `<button class="ui-btn bs-f${val ? ' on' : ''}" data-filter="${F.k}"><span class="lb">${_cbEsc(_sbkFilterLabel(F))}${val ? ` <span class="v" data-no-i18n>${_cbEsc(val)}</span>` : ''}</span><span class="ui-chev"></span></button>`;
}
const _sbkFilterRow = () => spellFilters(sbk.f.system).map(_sbkFilterButton).join('')
  + (spellFiltered(sbk.f) ? `<button class="ui-btn link" data-a="clear"><span>${t('Clear all')}</span></button>` : '');

const _sbkQRow = (html, err) => uiRowHtml({ plate: true, still: true, two: err, err, none: !err, cls: 'bs-q', html });
function _sbkQueueHtml() {
  return sbiQueue.map(q => (q.state === 'failed'
    ? _sbkQRow(`<span class="nm">${_cbEsc(q.name ? q.name + ' · ' + q.url : q.url)}<span class="why">${_cbEsc(t(q.why))}</span></span>
        <button class="ui-btn link" data-q="retry" data-qid="${q.id}"><span>${t('Retry')}</span></button><button class="ui-btn link" data-q="drop" data-qid="${q.id}"><span>${t('Remove')}</span></button>`, true)
    : _sbkQRow(`<span class="ui-spin ${q.state === 'waiting' ? 'idle' : ''}"></span>
        <span class="nm">${t(q.state === 'waiting' ? 'Waiting: {host}…' : 'Reading {host}…', { host: _cbEsc(q.host) })}</span><button class="ui-btn link" data-q="drop" data-qid="${q.id}"><span>${t('Cancel')}</span></button>`))).join('');
}

// While a list is read, Import (label and icon forms) shows a spinner and the count.
function _sbkImportButtons() {
  const job = sbiJob && !sbiJob.stop ? sbiJob : null, panel = _sbkEl('sb-panel'), spin = job || sbiBookReading;
  const say = job ? t('Import {at} of {total}', { at: job.at, total: job.total }) : t('Import'), lb = panel.querySelector('.bsw-lb[data-a="import"]');
  if (lb.dataset.say === say + !!spin) return;
  lb.dataset.say = say + !!spin;
  lb.innerHTML = `${spin ? '<span class="ui-spin"></span>' : ''}<span>${_cbEsc(say)}</span><span class="ui-chev"></span>`;
  const ic = panel.querySelector('.bsw-ic[data-a="import"]');
  ic.innerHTML = spin ? '<span class="ui-spin"></span>' : uiIcon('download');
  ic.title = say;
}

function _sbkCols() {
  const cols = SBK_COLS[sbk.f.system];
  // Beside a page the long Traditions column steps aside, as the Bestiary's Size does, so Source still fits.
  if (_sbkWin.mode() === 'wide') return _sbkPaged() ? cols.filter(c => c[0] !== 'tradition') : cols;
  return cols.filter(c => c[0] === 'level' || c[0] === 'name');
}

function _sbkCell(r, k) {
  if (k === 'level') return `<td class="ui-cell num">${uiThingHtml({ cls: 'bs-crb', label: r.level == null ? '—' : String(r.level) })}</td>`;
  if (k === 'name') return `<td class="ui-cell nm">${_cbEsc(r.name)}${sbk.fresh.has(r.uid) ? '<span class="ui-status on bs-new">' + _spgW('Spell: New') + '</span>' : ''}</td>`;
  if (k === 'school') return `<td class="ui-cell">${_cbEsc(_spgCap(r.school))}</td>`;
  if (k === 'tradition') return `<td class="ui-cell">${_cbEsc(_spgList(r.traditions).join(', '))}</td>`;
  return `<td class="ui-cell dim src">${_cbEsc(r.source || '')}</td>`;
}

function _sbkTableHtml(list) {
  const system = gsLabel(gameSystemNow());
  if (!list.length) {
    const any = _sbkAll().length, q = sbk.f.q.trim();
    const say = q ? `${_cbEsc(t('This spell is not in the Book. Import it from a link to its page.'))}</span><button class="ui-btn primary bk-empty-imp" data-a="import-links"><span>${_cbEsc(t('Import'))}</span></button><span>`
      : any ? `${_cbEsc(t('Loosen a filter, or'))} <button class="ui-btn link" data-a="clear"><span>${_cbEsc(t('clear them all'))}</span></button>.`
        : _cbEsc(t('Import from a link, or add a new one.'));
    return `<div class="ui-empty bs-empty" data-no-i18n><b>${_cbEsc(any || q ? t('Nothing matches') : t('No {system} spells yet', { system }))}</b><span>${say}</span></div>`;
  }
  const cols = _sbkCols();
  const arrow = k => (sbk.sort.k === k ? `<span class="ar${sbk.sort.d > 0 ? '' : ' dn'}">${uiIcon('open', 12)}</span>` : '');
  return `<table class="bs-t"><thead data-no-i18n><tr><th class="ui-cell head tick cbc"></th>${cols.map(([k, l, c]) => `<th class="ui-cell head sort${c ? ' ' + c : ''}" data-sort="${k}">${_cbEsc(_sbkW(l))}${arrow(k)}</th>`).join('')}</tr></thead>
    <tbody data-no-i18n>${list.map(r => `<tr class="${sbk.picked.has(r.uid) ? 'sel' : ''} ${sbk.open === r.uid ? 'open' : ''}" data-id="${_cbEsc(r.uid)}">
      <td class="ui-cell tick cbc"><span class="bs-cb ${sbk.picked.has(r.uid) ? 'on' : ''}" data-tick></span></td>${cols.map(([k]) => _sbkCell(r, k)).join('')}</tr>`).join('')}</tbody></table>`;
}

function spellBookRender() {
  if (!spellBookIsOpen()) return;
  _sbkFilterSystem();
  for (const set of [sbk.picked, sbk.fresh]) for (const uid of set) if (!sbk.byUid.has(uid)) set.delete(uid);
  const panel = _sbkEl('sb-panel'), list = _sbkShown();
  panel.classList.toggle('selecting', sbk.picked.size > 0);
  panel.classList.toggle('paged', _sbkPaged());
  _sbkWin.widths(_sbkPaged(), spellFiltered(sbk.f));
  bpFitHead(_sbkEl('sb-page'));
  panel.querySelector('.bs-picked').textContent = t('{n} selected', { n: sbk.picked.size });
  const tick = _sbkEl('sb-tickall'), all = list.length && list.every(r => sbk.picked.has(r.uid));
  tick.className = 'sm-tick' + (all ? ' on' : sbk.picked.size ? ' part' : '');
  tick.title = sbk.picked.size ? t('Clear the selection') : t('Select all');
  panel.querySelector('.bs-importbar').style.display = sbk.importing ? '' : 'none';
  panel.querySelector('.bs-fbtns').innerHTML = _sbkFilterRow();
  panel.querySelector('.bs-shown').textContent = t('{shown} of {all} {system} spells', { shown: list.length, all: _sbkAll().length, system: gsLabel(gameSystemNow()) });
  const queue = _sbkEl('sb-queue');
  queue.innerHTML = _sbkQueueHtml();
  queue.style.display = sbiQueue.length ? '' : 'none';
  _sbkWin.queueFit();
  _sbkImportButtons();
  const table = _sbkEl('sb-table'), top = table.scrollTop;
  table.innerHTML = _sbkTableHtml(list);
  table.scrollTop = top;
}

// The page redraws only when what it shows changes, or typing in it would lose the caret.
function _sbkRenderPage() {
  if (!spellBookIsOpen()) return;
  const page = _sbkEl('sb-page'), r = _sbkSpell(sbk.open);
  if (!r) { sbk.open = null; sbk.editing = false; }
  const key = r ? r.uid + (sbk.editing ? ':e' : '') : '', body = page.querySelector('.bs-page-body');
  const top = key && key === page.dataset.key && body ? body.scrollTop : 0;
  page.innerHTML = r ? spgHtml(r, sbk.editing) : '';
  if (r) spgMount(page, r);
  page.dataset.key = key;
  if (top) page.querySelector('.bs-page-body').scrollTop = top;
  page.style.display = r ? '' : 'none';
  _sbkWin.crumbs([t('Spell Book')].concat(r ? [r.name] : []));
  spellBookRender();
}

// ─── Saving ──────────────────────────────────────────────────────────────────

let _sbkSaveSoon = 0;
function _sbkFlush() {
  clearTimeout(_sbkSaveSoon);
  const d = sbk.draft;
  if (!d || !d._dirty) return Promise.resolve();
  delete d._dirty;
  return spellStore.save([d]).catch(err => console.error('[spells] the spell was not saved', err));
}
// Done, another page or the window shut: what was typed is saved and the store's copy is shown again.
function _sbkEndEdit() {
  const p = _sbkFlush();
  sbk.draft = null;
  return p;
}

// ─── Actions ─────────────────────────────────────────────────────────────────

function _sbkShow(uid, editing) {
  if (sbk.draft && sbk.draft.uid !== uid) _sbkEndEdit();
  sbk.open = uid;
  sbk.editing = !!editing;
  if (sbk.editing) sbk.draft = _sbkSpell(uid);
  searchRecentAdd('spell:' + uid);
  _sbkWin.record('p:' + uid);
  _sbkRenderPage();
}

const _sbkUnique = (name, system) => {
  const taken = new Set(sbk.all.filter(r => gsOf(r) === system).map(r => r.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(name + ' ' + n)) n++;
  return name + ' ' + n;
};

async function _sbkNew() {
  const system = gameSystemNow();
  const [r] = await spellStore.save([{ name: _sbkUnique(t('New spell'), system), system, level: system === 'pf2' ? 1 : 0, source: '', text: '' }]);
  await _sbkLoad();
  sbk.fresh.add(r.uid);
  if (!spellBookOpenOn(r.uid, true)) return;
  const name = _sbkEl('sb-page').querySelector('.bs-page-head [data-p="name"]');
  if (!name) return;
  name.focus();
  document.getSelection().selectAllChildren(name);
}

// A copy is the DM's own spell: no site's link or other versions, its name told apart from the original's.
async function _sbkDuplicate(list) {
  if (!list.length) return;
  const copies = list.map(r => { const c = Object.assign({}, r, { name: _sbkUnique(r.name, gsOf(r)) }); delete c.uid; delete c.url; delete c.aliases; return c; });
  const saved = await spellStore.save(copies);
  await _sbkLoad();
  sbk.picked.clear();
  saved.forEach(r => sbk.fresh.add(r.uid));
  if (saved.length === 1) { _sbkShow(saved[0].uid); return; }
  saved.forEach(r => sbk.picked.add(r.uid));
  spellBookRender();
}

// No question: the spells go to Recently deleted, under one toast whose Undo brings them back.
async function _sbkDelete(uids) {
  const list = uids.map(_sbkSpell).filter(Boolean);
  if (!list.length) return;
  if (sbk.draft && uids.includes(sbk.draft.uid)) { await _sbkEndEdit(); sbk.editing = false; }
  let gone;
  try { gone = await spellStore.remove(list.map(r => r.uid)); } catch (err) { console.error('[trash] spells', err); return; }
  sbk.picked.clear();
  await _sbkLoad();
  _sbkRenderPage();
  const undo = async () => {
    hideUndoToast();
    for (const uid of gone) await spellStore.restore(uid);
    if (syncIndex.isOn()) syncEngine.now().catch(() => {});
  };
  showUndoToast(list.length === 1 ? t('"{name}" moved to Trash', { name: list[0].name })
    : t.plural(list.length, '{n} spell moved to Trash', '{n} spells moved to Trash'), undo);
}

function _sbkTargets() {
  if (sbk.picked.size) return [...sbk.picked].map(_sbkSpell).filter(Boolean);
  return sbk.open && _sbkSpell(sbk.open) ? [_sbkSpell(sbk.open)] : [];
}

// An imported spell is marked NEW, and a single link's opens so the DM sees what was read, unless another page is open;
// a link to a spell already in opens it. A book's come as a list of uids.
function _sbkImported(uid, fromList, had) {
  const go = async () => {
    await _sbkLoad();
    if (uid && !had) [].concat(uid).forEach(u => sbk.fresh.add(u));
    if (typeof uid === 'string' && !fromList && (had || !sbk.open) && _sbkSpell(uid)) _sbkShow(uid); else spellBookRender();
  };
  go();
}

function _sbkStartImport() {
  const field = _sbkEl('sb-links'), links = field.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!links.length) return;
  field.value = '';
  sbk.importing = false;
  sbiLinks(links, _sbkImported);
}

function _sbkPick(uid, e) {
  const ids = [..._sbkEl('sb-table').querySelectorAll('tbody tr')].map(r => r.dataset.id);
  if (e.shiftKey && sbk.anchor && ids.includes(sbk.anchor)) {
    const [a, b] = [ids.indexOf(sbk.anchor), ids.indexOf(uid)].sort((x, y) => x - y);
    ids.slice(a, b + 1).forEach(x => sbk.picked.add(x));
  } else if (e.ctrlKey || e.metaKey || e.target.closest('[data-tick]') || sbk.picked.size) {
    if (sbk.picked.has(uid)) sbk.picked.delete(uid); else sbk.picked.add(uid);
    sbk.anchor = uid;
  } else {
    sbk.anchor = uid;
    sbk.fresh.delete(uid);
    if (sbk.open === uid) { _sbkEndEdit(); sbk.open = null; sbk.editing = false; _sbkRenderPage(); } else _sbkShow(uid);
    return;
  }
  spellBookRender();
}

// ─── Open and shut ───────────────────────────────────────────────────────────

// Answers whether it is open. `place()` opens it beside another window (spellLinks.js), on the page it was given.
function spellBookSetOpen(open, place) {
  if (!!open === spellBookIsOpen()) return !!open;
  if (open && !_sbkWin.show(!!place, place)) return false;
  sbkClosePop();
  if (!open) {
    _sbkWin.hide();
    _sbkEndEdit();
    sbk.picked.clear();
    sbk.editing = false;
  }
  _sbkEl('btn-spells').classList.toggle('active', !!open);
  dockRefreshRail();
  if (!open) return false;
  const shown = () => {
    // Opened with no page, it shows the list's first spell rather than an empty half.
    if (!sbk.open && !place) { const first = _sbkShown()[0]; if (first) { sbk.open = first.uid; _sbkWin.record('p:' + first.uid); } }
    _sbkRenderPage();
    const search = _sbkEl('sb-search');
    (search.offsetParent ? search : _sbkEl('sb-panel')).focus();
  };
  if (sbk.stale) _sbkLoad().then(shown); else shown();
  return true;
}

// Opens the window straight on `uid`'s page.
function spellBookOpenOn(uid, editing) {
  if (!spellBookIsOpen()) sbk.open = uid;
  if (!spellBookSetOpen(true)) return false;
  _sbkShow(uid, editing);
  return true;
}

function spellBookHoldForCalibration(on) { _sbkWin.holdForCalibration(on); }

// The DM picked another game system: the list follows it, and another system's page closes with its picks.
function spellBookGameSystem() {
  sbkClosePop();
  _sbkFilterSystem();
  for (const uid of [...sbk.picked]) if (_sbkSpell(uid) && gsOf(_sbkSpell(uid)) !== gameSystemNow()) sbk.picked.delete(uid);
  const r = _sbkSpell(sbk.open);
  if (r && gsOf(r) !== gameSystemNow()) { _sbkEndEdit(); sbk.open = null; sbk.editing = false; _sbkRenderPage(); } else spellBookRender();
}

// Spells an import added to the system not picked: the DM is told where they went.
function spellBookSaid(system, n) {
  if (n > 0 && gameSystemNow() !== gsClean(system)) noticeToast(t('Added to {system}: {n}', { system: gsLabel(system), n }));
}

// The store changed (an import, sync, a restore): the list reads it again; a page being typed in is left alone.
async function _sbkStoreChanged() {
  if (!spellBookIsOpen()) { sbk.stale = true; slkStale(); return; }
  await _sbkLoad();
  slkIndexed();
  if (sbk.editing || _sbkEl('sb-page').contains(document.activeElement)) { spellBookRender(); return; }
  _sbkRenderPage();
}

// ─── Menus ───────────────────────────────────────────────────────────────────

// The button whose menu is open holds its open look until the menu goes.
function sbkClosePop() {
  if (sbk.pop) { const p = sbk.pop; p._from.classList.remove('open'); motionHide(p, 'menu', { done: () => p.remove() }); sbk.pop = null; }
}

function _sbkPlace(el, anchor) {
  // A click on a row keeps the focus in the menu, so Escape still reaches it.
  el.tabIndex = -1;
  document.body.appendChild(el);
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { sbkClosePop(); _sbkEl('sb-panel').focus(); } });
  placeSurface(el, anchor, { side: 'below', gap: 6 });
  sbk.pop = Object.assign(el, { _from: anchor });
  anchor.classList.add('open');
  motionShow(el, 'menu', { from: anchor });
}

// A filter's values, each ticked or not with its count; Traits narrow to the spells with every ticked one, and search.
function _sbkFilterPop(anchor, k) {
  const same = sbk.pop && sbk.pop.dataset.k === k;
  sbkClosePop();
  if (same) return;
  const F = spellFilters(sbk.f.system).find(x => x.k === k), el = document.createElement('div');
  el.className = 'ui-menu flush bs-pop' + (F.search ? ' bs-pop-tall' : '');
  el.dataset.k = k;
  let query = '';
  el.innerHTML = (F.search
    ? `<div class="top"><label class="ui-field sm-field bs-pfind">${uiIcon('search')}<input placeholder="${_cbEsc(t('Find a trait'))}" spellcheck="false" autocomplete="off"></label>`
    : `<div class="top"><button class="ui-btn" data-p="all"><span>${t('Select all')}</span></button>`)
    + `<button class="ui-btn tertiary dense" data-p="none">${uiIcon('reset')}<span>${t('Clear')}</span></button></div>`
    + (F.all ? `<div class="ui-labelled bs-andgrp"><div class="ui-sub bs-and">${t('Spells with every ticked trait')}</div><div class="opts" data-no-i18n></div></div>`
      : '<div class="opts" data-no-i18n></div>');
  const list = () => spellOptions(_sbkAll(), sbk.f, k, sbk.names);
  const draw = () => {
    el.querySelector('.opts').innerHTML = list().filter(o => !query || String(_sbkValue(F, o.value)).toLowerCase().includes(query)).map(o => uiMenuRowHtml({ tag: 'div', check: false, cls: 'o',
      icon: `<span class="bs-cb ${sbk.f[k].includes(o.value) ? 'on' : ''}"></span>`, label: _sbkValue(F, o.value), keyHtml: String(o.count),
      attrs: { 'data-v': o.value } })).join('');
  };
  draw();
  el.addEventListener('input', e => { if (e.target.closest('.bs-pfind')) { query = e.target.value.trim().toLowerCase(); draw(); } });
  el.addEventListener('click', e => {
    const o = e.target.closest('[data-v]');
    if (e.target.closest('[data-p="none"]')) { sbk.f[k] = []; spellBookRender(); sbkClosePop(); return; }
    if (e.target.closest('[data-p="all"]')) sbk.f[k] = list().map(x => x.value);
    else if (o) sbk.f[k] = sbk.f[k].includes(o.dataset.v) ? sbk.f[k].filter(v => v !== o.dataset.v) : sbk.f[k].concat(o.dataset.v);
    else return;
    draw();
    spellBookRender();
  });
  _sbkPlace(el, anchor);
  const find = el.querySelector('.bs-pfind input');
  if (find) find.focus();
}

// Medium's folded filters: the same buttons and Clear all in one list under the button.
function _sbkFoldPop(anchor) {
  const same = sbk.pop && sbk.pop.dataset.k === 'fold';
  sbkClosePop();
  if (same) return;
  const el = document.createElement('div');
  el.className = 'bs-pop bs-fold';
  el.dataset.k = 'fold';
  el.innerHTML = _sbkFilterRow();
  el.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]'), a = e.target.closest('[data-a="clear"]');
    if (f) { _sbkFilterPop(anchor, f.dataset.filter); return; }
    if (!a) return;
    sbk.f = Object.assign(spellNoFilter(sbk.f.system), { q: sbk.f.q });
    el.innerHTML = _sbkFilterRow();
    spellBookRender();
  });
  _sbkPlace(el, anchor);
}

function _sbkImportMenu(anchor) {
  const same = sbk.pop && sbk.pop.classList.contains('bs-menu');
  sbkClosePop();
  if (same) return;
  const el = document.createElement('div');
  el.className = 'ui-menu bs-pop bs-menu';
  el.innerHTML = uiMenuRowHtml({ tag: 'div', cls: 'it', label: t('Paste links'), hint: t('One or many spell pages, or a list of them'), attrs: { 'data-m': 'links' } }) +
    uiMenuRowHtml({ tag: 'div', cls: 'it', label: t('From a PDF book'), hint: t('Player\'s Handbook, Player Core or another book with spells'), attrs: { 'data-m': 'book' } }) +
    (sbiJob && !sbiJob.stop ? '<div class="ui-sep sm-msep"></div>' + uiMenuRowHtml({ tag: 'div', check: false, cls: 'it', label: t('Stop import'), attrs: { 'data-m': 'stop' } }) : '');
  el.addEventListener('click', e => {
    const m = e.target.closest('[data-m]');
    if (!m) return;
    sbkClosePop();
    if (m.dataset.m === 'stop') { sbiStop(() => spellBookRender()); return; }
    if (m.dataset.m === 'book') { _sbkEl('sb-file').value = ''; _sbkEl('sb-file').click(); return; }
    _sbkOpenLinks();
  });
  _sbkPlace(el, anchor);
}

function _sbkOpenLinks() {
  sbk.importing = true;
  spellBookRender();
  _sbkEl('sb-links').focus();
}

// ─── Keys and clicks ─────────────────────────────────────────────────────────

// Escape steps back one thing per press: a list, the picks, editing, the page, the window.
function _sbkEscape() {
  if (sbk.pop) sbkClosePop();
  else if (sbk.importing) { sbk.importing = false; spellBookRender(); }
  else if (sbk.picked.size) { sbk.picked.clear(); spellBookRender(); }
  else if (sbk.editing) { _sbkEndEdit(); sbk.editing = false; _sbkRenderPage(); }
  else if (_sbkPaged() && !_sbkWin.listHidden()) { sbk.open = null; _sbkRenderPage(); }
  else spellBookSetOpen(false);
}

function _sbkKey(e) {
  if (e.key === 'Escape' && nePickerOpen()) return;
  if (e.key === 'Escape') { e.preventDefault(); _sbkEscape(); return; }
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.code === 'KeyA') { e.preventDefault(); _sbkShown().forEach(r => sbk.picked.add(r.uid)); spellBookRender(); }
  else if (mod && e.code === 'KeyD') { e.preventDefault(); _sbkDuplicate(_sbkTargets()); }
  else if (e.code === 'Delete' || e.code === 'Backspace') _sbkDelete(_sbkTargets().map(r => r.uid));
}

function _sbkClick(e) {
  const tg = e.target, a = tg.closest('[data-a]'), act = a && a.dataset.a;
  if (act === 'close') return spellBookSetOpen(false);
  if (act === 'new') { sbkClosePop(); return _sbkNew(); }
  if (act === 'import') return _sbkImportMenu(a);
  if (act === 'import-links') return _sbkOpenLinks();
  if (act === 'go') return _sbkStartImport();
  if (act === 'no-import') { sbk.importing = false; return spellBookRender(); }
  if (tg.closest('#sb-tickall')) {
    if (sbk.picked.size) sbk.picked.clear(); else _sbkShown().forEach(r => sbk.picked.add(r.uid));
    return spellBookRender();
  }
  if (act === 'dup' || act === 'dup-open') return _sbkDuplicate(act === 'dup' ? [...sbk.picked].map(_sbkSpell).filter(Boolean) : [_sbkSpell(sbk.open)].filter(Boolean));
  if (act === 'del' || act === 'del-open') return _sbkDelete(act === 'del' ? [...sbk.picked] : [sbk.open]);
  if (act === 'edit') {
    if (sbk.editing) { _sbkEndEdit(); sbk.editing = false; } else { sbk.editing = true; sbk.draft = _sbkSpell(sbk.open); }
    return _sbkRenderPage();
  }
  if (act === 'unpage') { _sbkEndEdit(); sbk.open = null; sbk.editing = false; return _sbkRenderPage(); }
  if (act === 'clear') { sbk.f = spellNoFilter(sbk.f.system); _sbkEl('sb-search').value = ''; return spellBookRender(); }
  const q = tg.closest('[data-q]');
  if (q) {
    if (q.dataset.q === 'retry') sbiRetry(+q.dataset.qid, _sbkImported);
    else { sbiDrop(+q.dataset.qid); spellBookRender(); }
    return;
  }
  const f = tg.closest('#sb-panel .bs-fbtns [data-filter]');
  if (f) return _sbkFilterPop(f, f.dataset.filter);
  const th = tg.closest('[data-sort]');
  if (th) {
    const k = th.dataset.sort;
    sbk.sort = { k, d: sbk.sort.k === k ? -sbk.sort.d : 1 };
    return spellBookRender();
  }
  const row = tg.closest('#sb-table tbody tr');
  if (row) _sbkPick(row.dataset.id, e);
}

function _sbkGo(key) {
  const uid = key.slice(2);
  if (!_sbkSpell(uid)) return false;
  _sbkShow(uid);
  return true;
}

function _sbkToggleList() {
  const shown = _sbkWin.mode() !== 'narrow';
  if (shown) sbk.picked.clear();
  _sbkWin.toggleList(_sbkWin.mode(), shown);
  spellBookRender();
}

function initSpellBook() {
  const btn = _sbkEl('btn-spells');
  if (!btn) return;
  const panel = document.createElement('div');
  panel.id = 'sb-panel';
  panel.className = 'bsw';
  panel.tabIndex = -1;
  panel.hidden = true;
  const ib = (a, icon, title) => `<button class="ui-btn icon bsw-ic" data-a="${a}" title="${title}">${uiIcon(icon)}</button>`;
  panel.innerHTML = _sbkWin.html(`<span class="bsw-hslot" id="sb-hslot"></span>
      <button class="ui-btn bsw-lb" data-a="new">${uiIcon('plus')}<span>New spell</span></button>
      <button class="ui-btn primary bsw-lb" data-a="import"><span>Import</span><span class="ui-chev"></span></button>
      ${ib('new', 'plus', 'New spell')}${ib('import', 'download', 'Import')}`,
  `<div class="bs-importbar">
      <textarea id="sb-links" spellcheck="false" placeholder="Paste spell page links or a spell list link, one per line"></textarea>
      <div class="col"><button class="ui-btn primary" data-a="go"><span>Import</span></button><button class="ui-btn" data-a="no-import"><span>Cancel</span></button></div>
    </div>
    <div class="bsw-top" id="sb-top">
    <div class="ui-bar head sm-ltb bs-filters">
      <span class="sm-tick" id="sb-tickall"></span>
      <span class="bs-fbtns"></span>
      <span class="bs-acts"><span class="cnt on bs-picked"></span>
        <button class="ui-btn" data-a="dup" title="Duplicate">${uiIcon('dup')}<span>Duplicate</span></button>
        <button class="ui-btn danger" data-a="del" title="Delete">${uiIcon('trash')}<span>Delete</span></button></span>
      <span class="end bs-shown"></span>
    </div>
    <div id="sb-queue" class="bs-queue" style="display:none"></div></div><input type="file" id="sb-file" accept=".pdf,application/pdf" hidden>`,
  `<div class="bsw-ltop" id="sb-ltop"><label class="ui-field sm-field">${uiIcon('search')}<input id="sb-search" placeholder="Search by name" spellcheck="false" autocomplete="off"></label>
      <button class="ui-btn icon" id="sb-fold" title="Filters">${uiIcon('filter')}</button></div>
    <div id="sb-table" class="bsw-table"></div>`,
  '<div id="sb-page" class="bsw-page" style="display:none"></div>');
  document.body.appendChild(panel);

  spgWire(_sbkEl('sb-page'), {
    spell: () => (sbk.editing ? sbk.draft : _sbkSpell(sbk.open)),
    // The crumbs and the table follow a rename without redrawing the page being typed in.
    edited: field => {
      const d = sbk.editing ? sbk.draft : _sbkSpell(sbk.open);
      if (!d) return;
      if (!sbk.draft) sbk.draft = d;
      d._dirty = true;
      clearTimeout(_sbkSaveSoon);
      _sbkSaveSoon = setTimeout(_sbkFlush, 400);
      if (field === 'name') _sbkWin.crumbs([t('Spell Book'), d.name]);
      if (field !== 'notes') spellBookRender();
    },
  });
  _sbkWin.init(_sbkGo, () => { const changed = _sbkWin.widths(_sbkPaged(), spellFiltered(sbk.f)); return changed; }, spellBookRender);
  _sbkEl('sb-list-btn').addEventListener('click', _sbkToggleList);
  _sbkEl('sb-fold').addEventListener('click', e => _sbkFoldPop(e.currentTarget));

  btn.addEventListener('click', () => spellBookSetOpen(!spellBookIsOpen()));
  panel.addEventListener('mousedown', e => {
    // The map's own handlers listen on the document; nothing pressed in here is theirs.
    e.stopPropagation();
    if (e.shiftKey && e.target.closest('tbody tr')) e.preventDefault();
    if (!e.target.closest('input, textarea, select, button, [contenteditable]')) setTimeout(() => panel.focus());
  });
  document.addEventListener('mousedown', e => {
    if (sbk.pop && !sbk.pop.contains(e.target) && !e.target.closest('#sb-panel [data-filter], #sb-panel [data-a="import"], #sb-fold')) sbkClosePop();
  }, true);
  // Only from inside the window: a key on the map or anywhere else is never the Book's.
  panel.addEventListener('keydown', e => { _sbkKey(e); e.stopPropagation(); });
  panel.addEventListener('click', _sbkClick);
  _sbkEl('sb-search').addEventListener('input', e => { sbk.f.q = e.target.value; spellBookRender(); });
  _sbkEl('sb-links').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) _sbkStartImport(); });
  _sbkEl('sb-file').addEventListener('change', e => {
    if (!e.target.files[0]) return;
    if (sbiBookReading) noticeToast(t('A book is already being read. Try again when it is done.')); else sbiImportBook(e.target.files[0], _sbkImported);
  });
  spellStore.onChange(_sbkStoreChanged);
}
