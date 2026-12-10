// combatFights.js — the fight picker on the fight table's title: the list of fights, and new,
// rename, duplicate, delete to the Trash and switch; a fight or monster another computer deleted, to this Trash. The
// list itself is plain data in fightPlan.js.

let _cfMenu = null;

function _cfOpen() { return cbState.fights.find(f => f.id === cbState.openId); }

// The names fightPlan.js gives a fight nobody has named yet are the app's words, not the DM's.
const _cfName = f => combatFightLabel(f.name, t);

function _cfCount(f) {
  const rows = combatFightRows(cbState, f), en = rows.filter(r => r.side === 'enemy').length, al = rows.length - en;
  if (!rows.length) return t('empty');
  return [en ? t.plural(en, '{n} enemy', '{n} enemies') : '', al ? t.plural(al, '{n} ally', '{n} allies') : ''].filter(Boolean).join(', ');
}

function cbFightsTitle() {
  const t = document.querySelector('#cb-fightpick .nm');
  if (t) t.textContent = _cfName(_cfOpen());
  if (_cfMenu) _cfDraw();
  initiativeTvButton();
}

function _cfSwitch(id) {
  searchRecentAdd('fight:' + id);
  bcClose();
  cbCloseMenu();
  combatOpenFight(cbState, id);
  cbSave();
  cbRender();
  cbFightsTitle();
}

function _cfDraw() {
  _cfMenu.innerHTML = `<div class="cf-list">${cbState.fights.map(f => `
    <div class="ui-menu-row cf-item${f.id === cbState.openId ? ' on' : ''}" data-id="${_cbEsc(f.id)}">
      <span class="ui-mk ck">${uiIcon('check', 12, 2)}</span><span class="nm" data-no-i18n>${_cbEsc(_cfName(f))}</span>${f.id === initiativeTvFight() ? '<span class="ui-status live cf-tv">On TV</span>' : ''}<span class="ky meta">${_cfCount(f)}</span>
    </div>`).join('')}</div><div class="sm-msep"></div>
    <button type="button" class="ui-menu-row cf-new" data-new><span class="ui-mk"></span>${uiIcon('plus')}<span class="nm">New fight</span></button>`;
}

function cbCloseFights() {
  if (_cfMenu) { const m = _cfMenu; motionHide(m, 'menu', { done: () => m.remove() }); }
  _cfMenu = null;
  const b = document.getElementById('cb-fightpick');
  if (b) b.classList.remove('open');
  document.removeEventListener('mousedown', _cfOutside, true);
  document.removeEventListener('keydown', _cfKey, true);
}
function _cfOutside(e) {
  if (!e.target.closest('#cf-menu, #cb-fightpick, #cb-menu')) cbCloseFights();
}
function _cfKey(e) {
  if (e.key !== 'Escape' || (_cfMenu && _cfMenu.querySelector('.editing')) || document.getElementById('cb-menu')) return;
  e.stopPropagation();
  cbCloseFights();
}

// Double-click renames, the way Figma renames a layer: Enter keeps it, Escape drops it.
function _cfRename(el, f) {
  el.contentEditable = 'plaintext-only';
  el.classList.add('editing');
  el.focus();
  getSelection().selectAllChildren(el);
  const done = keep => {
    el.removeEventListener('keydown', key);
    el.removeEventListener('blur', blur);
    el.contentEditable = 'false';
    el.classList.remove('editing');
    if (keep) { combatRenameFight(cbState, f.id, el.textContent, t); cbSave(); }
    el.textContent = _cfName(f);
    cbFightsTitle();
  };
  const key = e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); done(true); }
    if (e.key === 'Escape') { e.preventDefault(); done(false); }
  };
  const blur = () => done(true);
  el.addEventListener('keydown', key);
  el.addEventListener('blur', blur);
}

// No question: the whole fight goes to the Trash first, then leaves the list. A started fight leaves the TV with it
// (initiativeTv.js), and the last one gives way to an empty "Fight".
async function _cfDelete(f) {
  cbCloseFights();
  const name = _cfName(f), rec = { id: f.id, name: f.name, rows: combatFightRows(cbState, f) };
  let ids;
  try { ids = await sceneTrash.putItems([{ kind: 'fight', key: f.id, name, rec, place: cbState.fights.indexOf(f) }], Date.now()); }
  catch (err) { console.error('[trash]', err); return; }
  if (!cbState.fights.some(x => x.id === f.id)) return;
  if (f.id === cbState.openId) bcClose();
  combatDeleteFight(cbState, f.id, combatFightId);
  cbSave();
  cbRender();
  cbFightsTitle();
  showItemsUndo(ids, t('"{name}" moved to Trash', { name }));
}

// Back from the Trash at its old place, not opened and not started; the save stamps it an edit now.
sceneTrash.itemKind('fight', (rec, place) => {
  if (!combatRestoreFight(cbState, rec, place)) return false;
  cbSave();
  cbRender();
  cbFightsTitle();
  return true;
});

// What another computer deleted goes to this Trash at its deletion time (just after the merge), and what came back leaves.
function cbTrashMoves(m) {
  const items = m.fights.map(f => ({ kind: 'fight', key: f.rec.id, name: combatFightLabel(f.rec.name, t), rec: f.rec, place: f.place, at: f.at }))
    .concat(m.blocks.map(b => ({ kind: 'monster', key: b.rec.uid, name: b.rec.name, rec: b.rec, at: b.at })));
  const back = m.back.fights.map(id => 'fight:' + id).concat(m.back.uids.map(u => 'monster:' + u));
  sceneTrash.putItems(items, Date.now()).then(() => sceneTrash.dropItems(back)).catch(err => console.error('[trash]', err));
}

function _cfToggle() {
  if (_cfMenu) { cbCloseFights(); return; }
  const head = document.querySelector('#cb-fight .cb-head'), z = cbZoom();
  _cfMenu = document.createElement('div');
  _cfMenu.id = 'cf-menu';
  _cfMenu.className = 'ui-menu';
  document.body.appendChild(_cfMenu);
  _cfDraw();
  placeSurface(_cfMenu, () => { const r = head.getBoundingClientRect(); return { left: r.left + 6 * z, top: r.top, right: r.right, bottom: r.bottom }; },
    { side: 'below', gap: 2 * z });
  document.getElementById('cb-fightpick').classList.add('open');
  motionShow(_cfMenu, 'menu', { from: document.getElementById('cb-fightpick') });
  _cfMenu.addEventListener('mousedown', e => e.stopPropagation());
  _cfMenu.addEventListener('keydown', e => e.stopPropagation());
  _cfMenu.addEventListener('click', e => {
    if (e.target.closest('[data-new]')) {
      bcClose();
      combatAddFight(cbState, combatFightId);
      cbSave();
      cbRender();
      cbFightsTitle();
      _cfRename(_cfMenu.querySelector(`[data-id="${cbState.openId}"] .nm`), _cfOpen());
      return;
    }
    const item = e.target.closest('.cf-item');
    if (!item || e.target.closest('.editing')) return;
    if (item.dataset.id !== cbState.openId) _cfSwitch(item.dataset.id);
    cbCloseFights();
  });
  _cfMenu.addEventListener('dblclick', e => {
    const item = e.target.closest('.cf-item');
    if (item) _cfRename(item.querySelector('.nm'), cbState.fights.find(f => f.id === item.dataset.id));
  });
  _cfMenu.addEventListener('contextmenu', e => {
    e.preventDefault();
    const item = e.target.closest('.cf-item'), f = item && cbState.fights.find(x => x.id === item.dataset.id);
    if (!f) return;
    cbMenu([
      { label: 'Rename', pick: () => _cfRename(item.querySelector('.nm'), f) },
      { label: 'Duplicate', pick: () => { combatDuplicateFight(cbState, f.id, combatFightId); cbSave(); _cfDraw(); } },
      { sep: true },
      { label: 'Delete', danger: true, pick: () => _cfDelete(f) },
    ], { left: e.clientX, top: e.clientY, bottom: e.clientY });
  });
  const menu = _cfMenu;
  setTimeout(() => {
    if (!menu.isConnected) return;
    document.addEventListener('mousedown', _cfOutside, true);
    document.addEventListener('keydown', _cfKey, true);
  });
}

function initCombatFights() {
  const b = uiButton({ label: '', noI18n: true, chevron: true, title: 'Your fights', attrs: { id: 'cb-fightpick' } });
  b.firstChild.className = 'nm';
  document.getElementById('cb-fightslot').appendChild(b);
  b.addEventListener('click', _cfToggle);
  b.addEventListener('dblclick', e => { e.preventDefault(); cbCloseFights(); _cfRename(b.querySelector('.nm'), _cfOpen()); });
  cbFightsTitle();
}
