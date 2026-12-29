'use strict';
// tvControl.js — Show on TV: what sits over the minimap's picture. The off, waiting and live
// states, the buttons, TV setup, the screen question and the help box for a machine with
// one screen.
// tvPick.js decides which screen; electron/displays.js moves the window. The legacy buttons in
// #cp-legacy stay the back end: this clicks them, so toolbar.js and the rig keep working.
//
// ⚠ A SCREEN'S NAME COMES FROM THE TV ITSELF: it reaches the DOM as text, never as markup.

const TV_SCREEN_KEY = 'evermist.tvScreen';   // the screen the DM picked last, for tvPick.js
const TV_WAIT_MS    = 15000;                 // how long a switch to a second screen is waited for
const TV_NOTE_MS    = 4000;

let _tvInited = false;
let _tvSetupPress = false, _tvSetupStale = false;   // a press in TV setup holds its rebuild past the click, or the click is lost
let _tvDisplays = [];        // every screen, as main reports them
let _tvDmId = null;          // the screen holding this window
let _tvCanPlace = true;      // false on Wayland: no screen is offered, and nothing fullscreens, which would fill the DM's screen
let _tvRoute = null;         // how the open Player was started: 'tv' (placed) or 'window'
let _tvScreenId = null;      // the screen the Player was placed on
let _tvWaitSince = 0;        // nonzero while waiting for a second screen to appear
let _tvMenu = null;          // the open box in #tv-pop: 'ask' or 'help'
let _tvNote = '';
let _tvFit = 0;              // the bottom row's words dropped: 0 none, 1 Fullscreen's, 2 Send's
let _tvToolIcon = false;     // 1″ grid and My view have dropped their words
let _tvGoFit = 0;            // Show on TV: 1 its icon gone, 2 small
let _tvKey = '';
let _tvSetup = false;        // TV setup is open
let _tvSetupSeen = false;    // it has opened once this launch; in memory, never saved
let _tvSetupBusy = false;    // it is flying into the gear, or the screen caption while off
let _tvHot = false;          // the button it flew into glows for a moment after it
let _tvScreenPick = null;    // before the map is live: a display id, 'window', or null for the default
let _tvWantFull = false;     // the window opens fullscreen: set in TV setup, or as Stop showing left it
let _tvFullAsk = false;      // a window just opened is to go fullscreen once it reports loaded

const _tvEl = id => document.getElementById(id);
const _tvLegacy = id => { const b = _tvEl(id); if (b) b.click(); refreshPlayerControlUI(); };

function _tvMake(tag, cls, kids) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const k of kids || []) el.append(k);
  return el;
}
const _tvIcon = k => '<span class="tv-ic ui-ic">' + uiIcon(k) + '</span>';
// Every control here is a component (components.js); its click stops at the minimap.
function _tvWire(b, onClick) {
  b.addEventListener('click', e => { e.stopPropagation(); onClick(e); });
  return b;
}
const _tvB = (o, onClick) => _tvWire(uiButton(o), onClick);
function _tvBold(text) { const b = document.createElement('b'); b.textContent = text; return b; }
function _tvText(cls, text) { const s = _tvMake('span', cls); s.textContent = text; return s; }
// A screen's name as the DM reads it: the TV's own, or "Screen N" in their language.
function _tvScreenLabel(d) { return d.label && d.label.trim() ? d.name : t('Screen {n}', { n: d.number }); }

// ─── What is true now ────────────────────────────────────────────────────────

function _tvLive() {
  return panesActive ? stageIsOpen() : !!(playerWindow && !playerWindow.closed);
}

function _tvRemembered() {
  try { return JSON.parse(localStorage.getItem(TV_SCREEN_KEY)); } catch (_) { return null; }
}

function _tvPickNow() { return pickTv(_tvDisplays, _tvDmId, _tvRemembered(), _tvCanPlace); }

function _tvRes(d) { return d.size.width + '×' + d.size.height; }

function _tvOs() {
  const p = navigator.platform || '';
  return /^Win/i.test(p) ? 'win' : /^Mac/i.test(p) ? 'mac' : 'other';
}

async function _tvLoadDisplays() {
  const api = window.electronAPI;
  if (!api || !api.listDisplays) return;
  try {
    const r = await api.listDisplays();
    _tvDisplays = (r && r.displays) || [];
    _tvDmId = r ? r.dmDisplayId : null;
    _tvCanPlace = !r || r.canPlace !== false;
  } catch (_) {}
}

// The Player window reported loaded (toolbar.js PLAYER_READY, stageWindow.js halves bound): a window
// the DM wanted fullscreen is asked once, now.
function tvPlayerLoaded() {
  if (!_tvFullAsk) return;
  _tvFullAsk = false;
  if (_tvLive() && _tvRoute === 'window' && !paneScope().playerIsFullscreen) _tvLegacy('btn-fullscreen-player');
}

// ─── Actions ─────────────────────────────────────────────────────────────────

function _tvClose() { uiSurfaceClose(_tvEl('tv-pop')); }

// Opens the Player if it is shut, then puts it on the screen. The rig's --offscreen answers
// `skipped`, and the Player then stays a window.
function _tvGoLive(display) {
  _tvWaitSince = 0;
  _tvSetupSeen = true;
  _tvClose();
  const wasOpen = _tvLive();
  if (!wasOpen) _tvLegacy('btn-player');
  const api = window.electronAPI;
  const place = !!display && !!api && !!api.placePlayer;
  if (!place && !wasOpen && _tvWantFull && _tvCanPlace) _tvFullAsk = true;
  _tvRoute = place ? 'tv' : 'window';
  _tvScreenId = place ? display.id : null;
  if (place) {
    try { localStorage.setItem(TV_SCREEN_KEY, JSON.stringify(tvRemember(display))); } catch (_) {}
    api.placePlayer(playerWindowName(), display.id).then(r => {
      if (r && r.skipped) { _tvRoute = 'window'; _tvScreenId = null; }
      tvRefresh();
    });
  }
  tvRefresh();
}

function _tvStop() {
  if (_tvLive()) { if (_tvRoute === 'window' && _tvCanPlace) _tvWantFull = !!paneScope().playerIsFullscreen; _tvLegacy('btn-player'); }
  _tvRoute = null;
  _tvScreenId = null;
  tvRefresh();
}

// What the screen choice is now: where the map is, or before it is live, the pick or the default.
function _tvSelected() {
  const pick = _tvPickNow();
  if (_tvLive()) {
    if (_tvRoute !== 'tv') return { kind: 'win' };
    const d = _tvDisplays.find(x => x.id === _tvScreenId);
    return d ? { kind: 'display', display: d } : { kind: 'none', pick };
  }
  if (_tvScreenPick === 'window' || pick.kind === 'window') return { kind: 'win' };
  const chosen = pick.candidates.find(d => d.id === _tvScreenPick);
  if (chosen) return { kind: 'display', display: chosen };
  if (pick.kind === 'one') return { kind: 'display', display: pick.display };
  return { kind: 'none', pick };
}

function _tvGoSelected(sel) {
  if (sel.kind === 'none') _tvOpen(sel.pick.kind === 'ask' ? 'ask' : 'help');
  else _tvGoLive(sel.kind === 'win' ? null : sel.display);
}

// The first Show on TV of a launch opens TV setup; later ones go straight to the TV.
async function _tvShow() {
  if (_tvLive()) return;
  await _tvLoadDisplays();
  const sel = _tvSelected();
  if (sel.kind === 'none') _tvGoSelected(sel);
  else if (!_tvSetupSeen) _tvSetupOpen(_tvEl('tv-go'));
  else _tvGoSelected(sel);
}

async function _tvSwitch() {
  const r = await window.electronAPI.extendDisplay();
  if (!r || r.skipped) return;
  _tvClose();
  if (r.ok) _tvWaitSince = Date.now();
  tvRefresh();
}

// The TV left while the map was on it.
function _tvUnplugged() {
  _tvStop();
  _tvNote = t('The TV was disconnected. The map is off it.');
  tvRefresh();
  setTimeout(() => { _tvNote = ''; tvRefresh(); }, TV_NOTE_MS);
}

async function _tvOnDisplays(e) {
  await _tvLoadDisplays();
  if (e && e.kind === 'removed' && _tvLive() && _tvRoute === 'tv' && !_tvDisplays.some(d => d.id === _tvScreenId)) {
    _tvUnplugged();
    return;
  }
  _tvTick();
}

// Every second: the screen list is read again while the Player is not live, so a TV the OS was still
// configuring at launch is found without a plug event. While waiting for a second screen, the first
// candidate that shows up takes the map.
async function _tvTick() {
  if (_tvWaitSince || !_tvLive()) await _tvLoadDisplays();
  if (_tvWaitSince && _tvCanPlace) {
    const pick = _tvPickNow();
    if (pick.kind === 'one') _tvGoLive(pick.display);
    else if (pick.kind === 'ask') { _tvWaitSince = 0; _tvOpen('ask'); }
    else if (Date.now() - _tvWaitSince > TV_WAIT_MS) { _tvWaitSince = 0; _tvOpen('help'); }
  }
  // A Player window can close without telling us.
  if (!_tvLive() && _tvRoute) { _tvRoute = null; _tvScreenId = null; }
  tvRefresh();
}

// ─── The screen question and the help box ────────────────────────────────────

function _tvOpen(kind) {
  const again = _tvMenu === kind;
  _tvClose();
  if (again) return;
  _tvMenu = kind;
  const pop = _tvEl('tv-pop');
  pop.textContent = '';
  pop.classList.toggle('wide', kind === 'help');
  pop.append(kind === 'help' ? _tvHelp() : _tvAsk());
  const go = _tvEl('tv-go'), at = go && go.getBoundingClientRect();
  motionShow(pop, 'popup', { from: at, reveal: () => { pop.hidden = false; tvRefresh(); } });
  uiSurfaceOpen(pop, { owner: () => _tvEl('tv-go'), wheel: false, onClose: () => {
    _tvMenu = null;
    motionHide(pop, 'popup', { from: _tvEl('tv-go'), done: () => { pop.hidden = true; } });
    tvRefresh();
  } });
}

function _tvRow(o, onClick) { return _tvWire(uiRow(Object.assign({ tag: 'button', plate: true, cls: 'tv-row2' }, o)), onClick); }

// Several screens and none remembered: which is the TV?
function _tvAsk() {
  const pick = _tvPickNow();
  const menu = _uiNode(uiBodyHtml({ kind: 'blocks', html: uiTitleHtml({ kind: 'two', label: t('Which screen is the TV?') }) }));
  const rows = _tvMake('div', 'tv-rows');
  const blk = uiLabelled({ label: t('Show the map on') });
  blk.append(rows);
  for (const d of pick.candidates) {
    rows.append(_tvRow({ label: _tvScreenLabel(d), meta: _tvRes(d), noI18n: true, attrs: { title: _tvScreenLabel(d) } }, () => _tvGoLive(d)));
  }
  rows.append(_tvRow({ label: t('A window I place myself') }, () => _tvGoLive(null)));
  menu.append(blk);
  return menu;
}

function _tvHelp() {
  const os = _tvOs();
  const box = _uiNode(uiBodyHtml({ kind: 'blocks' }));
  const body = uiNote({ tag: 'div', kind: 'read' });
  body.append(document.createTextNode(t('If the TV is plugged in, it is copying this screen.') + ' '));
  if (os === 'win') body.append(document.createTextNode(t('Make it a second screen and the map goes there.')));
  if (os === 'mac') {
    body.append(document.createTextNode(t('Set the TV to') + ' '), _tvBold(t('Extended display')),
                document.createTextNode(' ' + t('in System Settings › Displays, or press') + ' '),
                uiKey({ label: '⌘' }), document.createTextNode(' '), uiKey({ label: 'F1' }));
  }
  box.append(_tvMake('div', 'tv-hd', [uiSection({ label: t('Evermist sees only this screen') }), body]));
  const act = _tvMake('div', 'tv-act');
  if (os !== 'other') {
    act.append(_tvB({ kind: 'primary', cls: 'tv-go small', label: os === 'mac' ? t('Open Display settings') : t('Use the TV as a second screen') }, _tvSwitch));
  }
  act.append(_tvB({ cls: 'tv-btn', label: t('Not now') }, _tvClose));
  box.append(_tvMake('div', 'tv-hd', [act, _tvMake('div', '', [_tvB({ kind: 'link', cls: 'tv-lnk', label: t('Open in a window instead') }, () => _tvGoLive(null))])]));
  return box;
}

// ─── TV setup ────────────────────────────────────────────────────────────────

// Opens out of what was pressed: Show on TV, the gear, the screen caption's ▼ or 1″ grid (a click, or the button itself).
function _tvSetupOpen(from) {
  const src = from && from.currentTarget ? from.currentTarget : from, at = src && src.isConnected ? src.getBoundingClientRect() : null;
  // On its way into the gear, a press turns it back and it stays.
  if (_tvSetupBusy) { _tvSetupBusy = false; uiVeilOpen(_tvWin(), () => _tvSetupClose()); tvRefresh(); return; }
  if (_tvSetup) return;
  _tvClose();
  _tvSetup = true;
  _tvSetupBusy = false;
  const over = _uiNode(uiOverHtml({ id: 'tv-setup', cls: 'tvs', win: { kind: 'w-s' } }));
  over.style.right = _tvEl('dock-rail').getBoundingClientRect().width + 'px';
  document.body.append(over);
  tvRefresh();
  _tvSetupRender();
  uiVeilOpen(_tvWin(), () => _tvSetupClose(), { from: at });
}
const _tvWin = () => document.querySelector('#tv-setup > .ui-win');

// Closing sends the window into the gear, or the screen caption while off, which glows for a moment.
function _tvSetupClose(then) {
  if (!_tvSetup || _tvSetupBusy) return;
  _tvSetupBusy = true;
  _tvSetupSeen = true;
  uiMenuClose();
  uiVeilShut(_tvWin(), { into: document.querySelector('#tv-ui [data-tv-gear]') || document.querySelector('#tv-ui .tv-sub'), done: () => {
    _tvEl('tv-setup').remove();
    _tvSetup = false;
    _tvSetupBusy = false;
    if (then) then();
    tvOneInchClosed();
    _tvHot = true;
    tvRefresh();
    setTimeout(() => { _tvHot = false; tvRefresh(); }, 900);
  } });
}

function _tvSetupGo() {
  _tvSetupClose(() => _tvGoSelected(_tvSelected()));
}

function _tvSeg(a, b, on, pick) {
  const seg = _uiNode(uiWellHtml([], { cls: 'cp-tabs' }));
  for (const [label, val] of [[a, false], [b, true]]) {
    seg.append(_tvWire(uiWellItem({ cls: 'cp-segtab' + (on === val ? ' active' : ''), label }), () => pick(val)));
  }
  return seg;
}

// A picture of the open map as the TV draws it with this turn. The tile is the TV's own 16:9 box and
// the seat turns it, so a side chair sees the TV the way it sits in the room.
function _tvTilePicture(scope, turn, w, h) {
  const c = document.createElement('canvas');
  c.width = w * 2; c.height = h * 2;
  c.className = 'tvp';
  c.style.rotate = seatTurn + 'deg';
  if (!scope.mapOffscreen || !scope.mapWidth || !scope.mapHeight) return c;
  const ctx = c.getContext('2d');
  const side = turn % 180 !== 0;
  const k = Math.min((side ? c.height : c.width) / scope.mapWidth, (side ? c.width : c.height) / scope.mapHeight);
  const mw = Math.max(1, Math.round(scope.mapWidth * k)), mh = Math.max(1, Math.round(scope.mapHeight * k));
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(turn * Math.PI / 180);
  ctx.drawImage(scope.mapOffscreen, -mw / 2, -mh / 2, mw, mh);
  if (scope.fogBlurCanvas && scope.fogBlurCanvas.width > 0) {
    const f = document.createElement('canvas');
    f.width = mw; f.height = mh;
    const fc = f.getContext('2d');
    fc.drawImage(scope.fogBlurCanvas, 0, 0, mw, mh);
    fc.globalCompositeOperation = 'source-in';
    fc.fillStyle = scope.fogBaseColor;
    fc.fillRect(0, 0, mw, mh);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(f, -mw / 2, -mh / 2);
  }
  return c;
}

function _tvTurnRow() {
  const s = paneScope();
  const cur = fitTile(s.tvFit);
  const sideSeat = seatTurn % 180 !== 0;
  const row = _tvMake('div', 'tv-turn' + (sideSeat ? ' side' : ''));
  for (let i = 0; i < 3; i++) {
    // A turn tile is a picture tile (.ui-tile) holding a picture of the TV.
    row.insertAdjacentHTML('beforeend', uiTileHtml({ tag: 'button', on: i === cur }));
    const b = _tvWire(row.lastChild, () => {
      setSceneFit(i);
      _tvSetupRender();
      // A column answers a message later; its state is read again once it has.
      if (panesActive) setTimeout(() => { if (_tvSetup) _tvSetupRender(); }, 150);
    });
    b.append(_tvTilePicture(s, fitForTile(i).turn, sideSeat ? 107 : 102, sideSeat ? 60 : 57));
    b.setAttribute('data-tv-turn', i);
  }
  return row;
}

// TV setup's screens, under their field and as wide.
function _tvScreenList() {
  const live = _tvLive(), sel = _tvSelected(), btn = () => document.querySelector('#tv-setup [data-tv-screen]');
  const row = (on, label, key, raw, go) => ({ on, label, key, raw, run: () => { go(); _tvSetupRender(); } });
  const menu = uiMenuOpen(btn, _tvPickNow().candidates.map(d => row(sel.kind === 'display' && sel.display.id === d.id, _tvScreenLabel(d), _tvRes(d), true,
    () => (live ? _tvGoLive(d) : (_tvScreenPick = d.id))))
    .concat(row(sel.kind === 'win', 'A window', '', false, () => (live ? _tvGoLive(null) : (_tvScreenPick = 'window')))), { gap: 4 });
  if (menu) menu.el.style.width = btn().offsetWidth + 'px';
}

function _tvSetupRender() {
  const win = _tvWin();
  if (!win) return;
  const live = _tvLive();
  const sel = _tvSelected();
  // Each group is a Labelled: its sub-header 6 over what it names; the body sets the 16 between groups.
  const field = (label, ...kids) => { const f = uiLabelled({ label }); f.append(...kids); return f; };
  const head = _uiNode(uiHeadHtml({ title: t('TV setup'), close: {} })), body = _uiNode(uiBodyHtml({ kind: 'blocks' }));
  _tvWire(head.lastChild, () => _tvSetupClose());
  const label = sel.kind === 'win' ? t('A window') : sel.kind === 'display' ? _tvScreenLabel(sel.display)
    : _tvPickNow().kind === 'ask' ? t('Pick a screen') : t('No TV found');
  const name = _tvText('', label);
  if (sel.kind === 'display') name.setAttribute('data-no-i18n', '');
  const kids = [name];
  if (sel.kind === 'display') kids.push(_tvText('mt', _tvRes(sel.display)));
  const trigger = _tvB({ cls: 'dd', label: '', chevron: true }, _tvScreenList);
  trigger.firstChild.replaceWith(...kids);
  trigger.setAttribute('data-tv-screen', '');
  body.append(field(t('Screen'), _tvCanPlace ? trigger : uiNote({ label: t('Drag the TV window to your TV, then press Fullscreen.') })));

  if (sel.kind === 'win' && (live || _tvCanPlace)) {
    const on = live ? !!paneScope().playerIsFullscreen : _tvWantFull;
    body.append(field(t('Fullscreen'), _tvSeg(t('Off'), t('On'), on, v => {
      if (live) { if (v !== on) _tvLegacy('btn-fullscreen-player'); } else _tvWantFull = v;
      _tvSetupRender();
    })));
  }

  body.append(field(t('Updates'), _tvSeg(t('Auto'), t('Manual'), !autoSync, v => {
    if (autoSync === v) _tvLegacy('btn-auto-sync');
    _tvSetupRender();
  }), uiNote({ label: t(autoSync ? 'Every change reaches the TV at once.' : 'Changes wait until you press Send.') })));

  body.append(field(t('Turn'), _tvTurnRow()), ...tvSizeRowEls());
  const note = uiNote({ tag: 'div' });
  const parts = t('You can open this again with {more} on the minimap.').split('{more}');
  note.append(document.createTextNode(parts[0]), uiKey({ icon: 'gear' }), document.createTextNode(parts[1] || ''));
  body.append(note);

  const go = fn => e => { e.stopPropagation(); fn(e); };
  const foot = uiFoot(live ? [{ cls: 'tv-stop', label: t('Stop showing'), onClick: go(() => _tvSetupClose(_tvStop)) }, { kind: 'primary', label: t('Done'), onClick: go(() => _tvSetupClose(tvOneInchDone)) }]
    : [{ kind: 'primary', icon: _tvIcon('tv'), label: t('Show on TV'), onClick: go(_tvSetupGo) }]);

  // A rebuild swaps the parts and keeps the window itself, so a window still flying in keeps flying.
  win.replaceChildren(head, body, foot);
}

// ─── The picture's controls ──────────────────────────────────────────────────

function _tvTools(live) {
  const tl = _tvMake('div', 'tv-row tl tv-tools');
  if (live) {
    const tool = (icon, word, hint, go) => _tvB({ kind: _tvToolIcon ? 'icon' : undefined, over: true, cls: 'faint tv-ov', title: word + ' - ' + hint,
      icon: _tvIcon(icon), label: _tvToolIcon ? undefined : word }, go);
    const inch = tool('cell', t('1″ grid'), t('Zoom the TV so each square is 1.1 inches, for minis'), tvOneInchPress);
    inch.setAttribute('data-tv-inch', '');
    tl.append(inch, tool('focus', t('My view'), t('Match the TV to my view'), () => _tvLegacy('btn-sync-view')));
  }
  // Off, the gear would lie under Show on TV, and the screen caption opens TV setup already.
  if (!live) return [tl];
  const tr = _tvMake('div', 'tv-row tr tv-tools');
  const screen = _tvRoute === 'tv' && _tvDisplays.find(d => d.id === _tvScreenId);
  const gear = _tvB({ kind: 'icon', over: true, cls: 'faint onair tv-ov' + (_tvHot ? ' hot' : '') + (_tvSetup ? ' active' : ''),
    title: [t('TV setup'), t(_tvRoute === 'tv' ? 'Live on TV' : 'Live in a window'), screen ? _tvScreenLabel(screen) : ''].filter(Boolean).join(' - '),
    icon: _tvIcon('gear') }, _tvSetupOpen);
  gear.setAttribute('data-tv-gear', '');
  tr.append(gear);
  return [tl, tr];
}

function _tvCaption(pick) {
  const sel = _tvSelected();
  if (sel.kind === 'win') return t('A window');
  if (sel.kind === 'display') return _tvScreenLabel(sel.display);
  return pick.kind === 'ask' ? t('Pick a screen') : t('No TV found');
}

function _tvCta(pick) {
  const cta = _tvMake('div', 'tv-cta');
  const cap = _tvCaption(pick);
  // The screen it will use, under Show on TV: a plate over the picture, its ▾ opening TV setup.
  const sub = _tvB({ over: true, dense: true, cls: 'tv-sub' + (_tvHot ? ' hot' : ''), title: cap, label: cap, noI18n: _tvSelected().kind === 'display' }, _tvSetupOpen);
  const go = _tvB({ kind: 'primary', large: _tvGoFit < 2, cls: 'tv-go' + (pick.kind === 'none' ? ' none' : '') + (_tvGoFit >= 2 ? ' small' : ''),
    icon: _tvGoFit >= 1 ? undefined : _tvIcon('tv'), label: t('Show on TV') }, _tvShow);
  go.id = 'tv-go';   // the show-on-tv hint points at it
  cta.append(go, sub);
  return cta;
}

// The bottom row while live: Fullscreen until the window fills its screen, and in Manual Send, solid blue while changes wait.
function _tvLiveRow() {
  const row = _tvMake('div', 'tv-row bl');
  if (_tvRoute !== 'tv' && !paneScope().playerIsFullscreen) {
    const word = t('Fullscreen');
    row.append(_tvB({ over: true, cls: 'tv-ov', title: word + ' - ' + t('Fill the screen that window is on (F11 or a double-click on it)'),
      icon: _tvIcon('fullscreen'), label: _tvFit >= 1 ? undefined : word }, () => _tvLegacy('btn-fullscreen-player')));
  }
  if (!autoSync) {
    const word = t('Send'), waits = tvUnsent();
    row.append(_tvB({ kind: waits ? 'primary' : undefined, over: !waits, cls: 'tv-ov tv-send' + (waits ? '' : ' faint'), title: word + ' - ' + t('Send your changes to the TV'),
      icon: _tvIcon('send'), label: _tvFit >= 2 ? undefined : word }, () => _tvLegacy('btn-send')));
  }
  return row;
}

function _tvWait() {
  const w = _uiNode(uiMessageHtml({ kind: 'over', cls: 'tv-wait', html: '<span class="ui-spin"></span>' + _uiEsc(t('Waiting for the TV…')) }));
  w.append(_tvB({ cls: 'tv-btn', label: t('Cancel') }, () => { _tvWaitSince = 0; tvRefresh(); }));
  return w;
}

// ─── Render ──────────────────────────────────────────────────────────────────

function _tvTooWide() {
  const row = document.querySelector('#tv-ui .tv-row.bl');
  return !!row && row.scrollWidth > row.clientWidth;
}

// Rebuilds only when something it shows has changed, so a button is never replaced between the
// press and the release of a click. The words drop in steps until each row fits: 1″ grid's and My view's
// before they touch the gear, Fullscreen's, Send's, then Show on TV's icon, its size.
function tvRefresh() {
  if (!_tvInited) return;
  const panel = _tvEl('minimap-panel');
  const live = _tvLive();
  const pick = _tvPickNow();
  const sel = _tvSelected();
  minimapSetShape(live ? null : (sel.kind === 'display' ? { w: sel.display.size.width, h: sel.display.size.height } : null));
  if (live) hintClose('show-on-tv');
  panel.classList.toggle('tv-live', live);
  panel.classList.toggle('tv-off', !live);
  const base = [live, !!_tvWaitSince, _tvRoute, live ? '' : _tvCaption(pick), autoSync, paneScope().playerUnsent,
    live && !!paneScope().playerIsFullscreen, _tvNote, _tvMenu, panel.offsetWidth, _tvScreenId, _tvDisplays.map(d => d.id).join(','),
    pick.kind, _tvSetup, _tvHot, I18N_LANG, seatTurn].join('|');
  if (base === _tvKey) return;
  _tvFit = 0; _tvToolIcon = false; _tvGoFit = 0;
  _tvKey = base;
  const ui = _tvEl('tv-ui');
  for (;;) {
    ui.textContent = '';
    if (_tvWaitSince && !live) ui.append(_tvWait());
    else if (live) ui.append(..._tvTools(true), _tvLiveRow());
    else ui.append(..._tvTools(false), _tvCta(pick));
    if (_tvNote) ui.append(_uiNode(uiToastHtml({ kind: 'solo', cls: 'tv-note', label: _tvNote })));
    if (_tvWaitSince && !live) break;
    if (!live) {
      const go = ui.querySelector('.tv-go');
      if (go && _tvGoFit < 2 && go.offsetWidth > panel.offsetWidth - 24) { _tvGoFit++; continue; }
      break;
    }
    const l = ui.querySelector('.tv-row.tl').getBoundingClientRect(), r = ui.querySelector('.tv-row.tr').getBoundingClientRect();
    if (!_tvToolIcon && l.right + 4 > r.left) { _tvToolIcon = true; continue; }
    if (_tvTooWide() && _tvFit < 2) { _tvFit++; continue; }
    break;
  }
  if (_tvSetup && !_tvSetupBusy) { if (_tvSetupPress) _tvSetupStale = true; else _tvSetupRender(); }
}

function initTvControl() {
  if (_tvInited) return;
  _tvInited = true;
  document.addEventListener('pointerdown', e => { _tvSetupPress = !!e.target.closest('#tv-setup'); }, true);
  for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => { if (_tvSetupPress && _tvSetupStale) setTimeout(() => { _tvSetupStale = false; if (_tvSetup && !_tvSetupBusy) _tvSetupRender(); }); _tvSetupPress = false; }, true);
  new ResizeObserver(tvRefresh).observe(_tvEl('minimap-panel'));
  if (window.electronAPI && window.electronAPI.onDisplaysChanged) window.electronAPI.onDisplaysChanged(_tvOnDisplays);
  setInterval(_tvTick, 1000);
  _tvLoadDisplays().then(tvRefresh);
  tvRefresh();
}
