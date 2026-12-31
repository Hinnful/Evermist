'use strict';
// tvControl.js — Show on TV: what sits over the minimap's picture. The off, waiting and live
// states, the buttons, TV setup, the screen question and the help box for a machine with
// one screen.
// tvPick.js decides which screen; electron/displays.js moves the window; what a press does to the
// Player window is toolbar.js's.

const TV_SCREEN_KEY = 'evermist.tvScreen';   // the screen the DM picked last, for tvPick.js
const TV_WAIT_MS    = 15000;                 // how long a switch to a second screen is waited for
const TV_NOTE_MS    = 4000;

let _tvView = null;          // the controls over the picture (kit.view)
let _tvDisplays = [];        // every screen, as main reports them
let _tvDmId = null;          // the screen holding this window
let _tvCanPlace = true;      // false on Wayland: no screen is offered, and nothing fullscreens, which would fill the DM's screen
let _tvRoute = null;         // how the open Player was started: 'tv' (placed) or 'window'
let _tvScreenId = null;      // the screen the Player was placed on
let _tvWaitSince = 0;        // nonzero while waiting for a second screen to appear
let _tvNote = '';
let _tvFit = 0;              // the bottom row's words dropped: 0 none, 1 Fullscreen's, 2 Send's
let _tvToolIcon = false;     // 1″ grid and My view have dropped their words
let _tvGoFit = 0;            // Show on TV: 1 its icon gone, 2 small
let _tvKey = '';
let _tvSetupSeen = false;    // TV setup has opened once this launch; in memory, never saved
let _tvHot = false;          // the button TV setup flew into glows for a moment after it
let _tvScreenPick = null;    // before the map is live: a display id, 'window', or null for the default
let _tvWantFull = false;     // the window opens fullscreen: set in TV setup, or as Stop showing left it
let _tvFullAsk = false;      // a window just opened is to go fullscreen once it reports loaded

const _tvDo = press => { press(); tvRefresh(); };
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
  if (_tvLive() && _tvRoute === 'window' && !paneScope().playerIsFullscreen) _tvDo(tvFullscreen);
}

// ─── Actions ─────────────────────────────────────────────────────────────────

function _tvClose() { _tvAsk.shut(); _tvHelp.shut(); }

// Opens the Player if it is shut, then puts it on the screen. The rig's --offscreen answers
// `skipped`, and the Player then stays a window.
function _tvGoLive(display) {
  _tvWaitSince = 0;
  _tvSetupSeen = true;
  _tvClose();
  const wasOpen = _tvLive();
  if (!wasOpen) _tvDo(tvWindowToggle);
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
  if (_tvLive()) { if (_tvRoute === 'window' && _tvCanPlace) _tvWantFull = !!paneScope().playerIsFullscreen; _tvDo(tvWindowToggle); }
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
  if (sel.kind === 'none') _tvOpen(sel.pick.kind === 'ask' ? _tvAsk : _tvHelp);
  else _tvGoLive(sel.kind === 'win' ? null : sel.display);
}

// The first Show on TV of a launch opens TV setup; later ones go straight to the TV.
async function _tvShow() {
  if (_tvLive()) return;
  await _tvLoadDisplays();
  const sel = _tvSelected();
  if (sel.kind === 'none') _tvGoSelected(sel);
  else if (!_tvSetupSeen) _tvSetupOpen('tv-go');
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
    else if (pick.kind === 'ask') { _tvWaitSince = 0; _tvOpen(_tvAsk); }
    else if (Date.now() - _tvWaitSince > TV_WAIT_MS) { _tvWaitSince = 0; _tvOpen(_tvHelp); }
  }
  // A Player window can close without telling us.
  if (!_tvLive() && _tvRoute) { _tvRoute = null; _tvScreenId = null; }
  tvRefresh();
}

// ─── The screen question and the help box ────────────────────────────────────

const _tvOverMini = { of: 'minimap-panel', side: 'above', gap: 8 };
// Asked for again while it is up, it goes.
function _tvOpen(box) {
  const again = box.isOpen();
  _tvClose();
  if (!again) box.open('tv-go');
}

// Several screens and none remembered: which is the TV?
const _tvAsk = kit.popout('tv-ask', {
  onMap: _tvOverMini,
  show() {
    const row = (label, at, meta) => kit.row({ kind: 'plate', button: true, label, meta, title: at && label, own: !!at, act: 'go', at });
    return { body: kit.body([kit.title(t('Which screen is the TV?'), { two: true }), kit.labelled(t('Show the map on'),
      kit.plates(_tvPickNow().candidates.map(d => row(_tvScreenLabel(d), d.id, _tvRes(d))).concat(row(t('A window I place myself')))))], { blocks: true }) };
  },
  acts: { go: id => _tvGoLive(_tvPickNow().candidates.find(d => String(d.id) === id) || null) },
});

const _tvHelp = kit.popout('tv-help', {
  onMap: _tvOverMini, wide: true,
  show() {
    const os = _tvOs(), words = [t('If the TV is plugged in, it is copying this screen.') + ' '];
    if (os === 'win') words.push(t('Make it a second screen and the map goes there.'));
    if (os === 'mac') {
      words.push(t('Set the TV to') + ' ', kit.bold(t('Extended display')), ' ' + t('in System Settings › Displays, or press') + ' ', kit.keycap('⌘'), ' ', kit.keycap('F1'));
    }
    return { body: kit.body([
      kit.stack([kit.boxTitle(t('Evermist sees only this screen')), kit.note(words, { tag: 'div', kind: 'read' })]),
      kit.stack([
        kit.inline([os !== 'other' && kit.press({ kind: 'primary', label: os === 'mac' ? t('Open Display settings') : t('Use the TV as a second screen'), act: 'second' }),
          kit.press({ label: t('Not now'), act: 'later' })]),
        kit.stacked(kit.press({ kind: 'link', label: t('Open in a window instead'), act: 'window' }))]),
    ], { blocks: true }) };
  },
  acts: { second: () => _tvSwitch(), later: () => _tvClose(), window: () => _tvGoLive(null) },
});

// ─── TV setup ────────────────────────────────────────────────────────────────

const _tvSetup = kit.window('tv-setup', {
  size: 's', level: 'first', besideRail: true,
  show: () => _tvSetupShow(),
  acts: {
    screens: (_, how) => _tvScreenList(how.from),
    full: on => { if (_tvLive()) { if ((on === '1') !== !!paneScope().playerIsFullscreen) _tvDo(tvFullscreen); } else _tvWantFull = on === '1'; _tvSetupDraw(); },
    updates: manual => { if (autoSync === (manual === '1')) _tvDo(() => setAutoSync(manual !== '1')); _tvSetupDraw(); },
    turn: tile => {
      setSceneFit(+tile);
      _tvSetupDraw();
      // A column answers a message later; its state is read again once it has.
      if (panesActive) setTimeout(() => { if (_tvSetup.isOpen()) _tvSetupDraw(); }, 150);
    },
    size: at => tvSizePress(at),
    inches: (_, { value }) => tvSizeTyped(value),
    stop: () => _tvSetupClose(_tvStop),
    done: () => _tvSetupClose(tvOneInchDone),
    go: () => _tvSetupClose(() => _tvGoSelected(_tvSelected())),
  },
  esc: () => _tvSetupClose(),
  opened: () => _tvTurnPictures(),
});

// Opens out of what was pressed, by its name: Show on TV, the gear, the screen's name or 1″ grid. On its way into the gear, a press
// turns it back and it stays.
function _tvSetupOpen(from) {
  if (_tvSetup.isOpen()) return;
  _tvClose();
  _tvSetup.open(from);
  tvRefresh();
}

// Closing sends the window into the gear, or the screen's name while off, which glows for a moment.
function _tvSetupClose(then) {
  if (!_tvSetup.isOpen()) return;
  _tvSetupSeen = true;
  kit.menuShut();
  _tvSetup.shut(() => {
    if (then) then();
    tvOneInchClosed();
    _tvHot = true;
    tvRefresh();
    setTimeout(() => { _tvHot = false; tvRefresh(); }, 900);
  }, _tvLive() ? 'tv-gear' : 'tv-sub');
}

// The open map as the TV draws it with each turn, on the tiles that pick one, each turned for the DM's seat.
function _tvTurnPictures() {
  const s = paneScope(), map = s.mapOffscreen && s.mapWidth && s.mapHeight ? { picture: s.mapOffscreen, mask: s.fogMask, base: s.fogBaseColor, w: s.mapWidth, h: s.mapHeight } : null;
  kit.turnTilesDraw('tv-turn', map, seatTurn);
}
function _tvSetupDraw() {
  _tvSetup.draw();
  _tvTurnPictures();
}

// TV setup's screens, under their field and as wide.
function _tvScreenList(from) {
  const live = _tvLive(), sel = _tvSelected();
  const row = (on, label, key, own, go) => ({ on, label, key, own, run: () => { go(); _tvSetupDraw(); } });
  kit.menu(_tvPickNow().candidates.map(d => row(sel.kind === 'display' && sel.display.id === d.id, _tvScreenLabel(d), _tvRes(d), true, () => (live ? _tvGoLive(d) : (_tvScreenPick = d.id))))
    .concat(row(sel.kind === 'win', 'A window', '', false, () => (live ? _tvGoLive(null) : (_tvScreenPick = 'window')))), from, { gap: 4, asWide: true });
}

function _tvSetupShow() {
  const live = _tvLive(), sel = _tvSelected(), display = sel.kind === 'display' ? sel.display : null;
  const label = sel.kind === 'win' ? t('A window') : display ? _tvScreenLabel(display) : _tvPickNow().kind === 'ask' ? t('Pick a screen') : t('No TV found');
  const either = (a, b, on, act) => kit.well({ words: true, value: on ? '1' : '0', act, items: [{ value: '0', label: a }, { value: '1', label: b }] });
  const [before, after] = t('You can open this again with {more} on the minimap.').split('{more}');
  return {
    title: t('TV setup'), blocks: true,
    body: [
      kit.labelled(t('Screen'), _tvCanPlace ? kit.pressPicked({ name: 'tv-screen', label, own: !!display, meta: display && _tvRes(display), act: 'screens' })
        : kit.note(t('Drag the TV window to your TV, then press Fullscreen.'))),
      sel.kind === 'win' && (live || _tvCanPlace) && kit.labelled(t('Fullscreen'), either(t('Off'), t('On'), live ? !!paneScope().playerIsFullscreen : _tvWantFull, 'full')),
      kit.labelled(t('Updates'), [either(t('Auto'), t('Manual'), !autoSync, 'updates'), kit.note(t(autoSync ? 'Every change reaches the TV at once.' : 'Changes wait until you press Send.'))]),
      kit.labelled(t('Turn'), kit.turnTiles({ name: 'tv-turn', act: 'turn', turns: [0, 1, 2].map(i => fitForTile(i).turn), on: fitTile(paneScope().tvFit), sideways: seatSideways(seatTurn) })),
      tvSizeRow(),
      kit.note([before, kit.keycap({ icon: 'gear' }), after || ''], { tag: 'div' }),
    ],
    aside: live && kit.inline(kit.press({ label: t('Stop showing'), act: 'stop' })),
    foot: [live ? { kind: 'primary', label: t('Done'), act: 'done' } : { kind: 'primary', icon: 'tv', label: t('Show on TV'), act: 'go' }],
  };
}

// ─── The picture's controls ──────────────────────────────────────────────────

const _tvActs = {
  inch: () => tvOneInchPress(),
  view: () => _tvDo(tvSyncView),
  setup: (_, how) => _tvSetupOpen(how.from),
  show: () => _tvShow(),
  full: () => _tvDo(tvFullscreen),
  send: () => _tvDo(tvSend),
  cancel: () => { _tvWaitSince = 0; tvRefresh(); },
};

function _tvTools() {
  const tool = (name, icon, word, hint, act) => kit.miniPress({ name, icon, label: word, bare: _tvToolIcon, faint: true, title: word + ' - ' + hint, act });
  const screen = _tvRoute === 'tv' && _tvDisplays.find(d => d.id === _tvScreenId);
  return [
    kit.miniLine('left', [tool('tv-inch', 'cell', t('1″ grid'), t('Zoom the TV so each square is 1.1 inches, for minis'), 'inch'),
      tool('tv-view', 'focus', t('My view'), t('Match the TV to my view'), 'view')], { name: 'tv-tools' }),
    kit.miniLine('right', kit.miniPress({ name: 'tv-gear', icon: 'gear', bare: true, faint: true, air: true, lit: _tvHot, open: _tvSetup.isOpen(), act: 'setup',
      title: [t('TV setup'), t(_tvRoute === 'tv' ? 'Live on TV' : 'Live in a window'), screen ? _tvScreenLabel(screen) : ''].filter(Boolean).join(' - ') }), { name: 'tv-corner' }),
  ];
}

function _tvCaption(pick) {
  const sel = _tvSelected();
  if (sel.kind === 'win') return t('A window');
  if (sel.kind === 'display') return _tvScreenLabel(sel.display);
  return pick.kind === 'ask' ? t('Pick a screen') : t('No TV found');
}

// Off, the gear would lie under Show on TV, and the screen it will use, under that button, opens TV setup already. With no TV found the
// button stays solid blue: the line under it says so, and the press opens the help box.
function _tvCta(pick) {
  const cap = _tvCaption(pick);
  return kit.miniLine('middle', [
    kit.miniPress({ name: 'tv-go', kind: 'primary', large: _tvGoFit < 2, icon: _tvGoFit >= 1 ? undefined : 'tv', label: t('Show on TV'), act: 'show' }),   // the show-on-tv hint points at it
    kit.miniPress({ name: 'tv-sub', dense: true, lit: _tvHot, title: cap, label: cap, own: _tvSelected().kind === 'display', act: 'setup' })]);
}

// The bottom row while live: Fullscreen until the window fills its screen, and in Manual Send, solid blue while changes wait.
function _tvLiveRow() {
  const full = t('Fullscreen'), send = t('Send'), waits = tvUnsent();
  return kit.miniLine('foot', [
    _tvRoute !== 'tv' && !paneScope().playerIsFullscreen && kit.miniPress({ name: 'tv-full', icon: 'fullscreen', label: full, bare: _tvFit >= 1, plain: true, act: 'full',
      title: full + ' - ' + t('Fill the screen that window is on (F11 or a double-click on it)') }),
    !autoSync && kit.miniPress({ name: 'tv-send', icon: 'send', label: send, bare: _tvFit >= 2, plain: true, kind: waits ? 'primary' : undefined, faint: !waits, last: true, act: 'send',
      title: send + ' - ' + t('Send your changes to the TV') }),
  ], { name: 'tv-live' });
}

function _tvShown() {
  const live = _tvLive(), waits = _tvWaitSince && !live;
  return [
    waits ? kit.miniWait(t('Waiting for the TV…'), kit.miniPress({ label: t('Cancel'), plain: true, act: 'cancel' })) : live ? [_tvTools(), _tvLiveRow()] : _tvCta(_tvPickNow()),
    _tvNote && kit.miniSay(_tvNote),
  ];
}

// ─── Render ──────────────────────────────────────────────────────────────────

// Whether some words must go: the next step of a row that is too wide, taken, or false when each one fits. 1″ grid's and My view's go
// before they touch the gear, then Fullscreen's, Send's; off, Show on TV's icon, then its size.
function _tvNarrower(live) {
  const wide = name => { const b = kit.box(name); return b ? Math.round(b.width / kit.zoom()) : 0; };
  if (!live) {
    if (_tvGoFit >= 2 || wide('tv-go') <= wide('minimap-panel') - 24) return false;
    _tvGoFit++;
    return true;
  }
  const l = kit.box('tv-tools'), r = kit.box('tv-corner');
  if (!_tvToolIcon && l && r && l.right + 4 > r.left) { _tvToolIcon = true; return true; }
  if (_tvFit < 2 && kit.crowded('tv-live')) { _tvFit++; return true; }
  return false;
}

// Drawn only when something it shows has changed.
function tvRefresh() {
  if (!_tvView) return;
  const live = _tvLive();
  const pick = _tvPickNow();
  const sel = _tvSelected();
  minimapSetShape(live ? null : (sel.kind === 'display' ? { w: sel.display.size.width, h: sel.display.size.height } : null));
  if (live) hintClose('show-on-tv');
  minimapLive(live);
  const box = kit.box('minimap-panel');
  const base = [live, !!_tvWaitSince, _tvRoute, live ? '' : _tvCaption(pick), autoSync, paneScope().playerUnsent,
    live && !!paneScope().playerIsFullscreen, _tvNote, box && box.width, _tvScreenId, _tvDisplays.map(d => d.id).join(','),
    pick.kind, _tvSetup.isOpen(), _tvHot, I18N_LANG, seatTurn].join('|');
  if (base === _tvKey) return;
  _tvFit = 0; _tvToolIcon = false; _tvGoFit = 0;
  _tvKey = base;
  do _tvView.draw(); while (!(_tvWaitSince && !live) && _tvNarrower(live));
  if (_tvSetup.isOpen()) _tvSetupDraw();
}

function initTvControl() {
  if (_tvView) return;
  _tvView = kit.view('tv-ui', { show: _tvShown, acts: _tvActs });
  if (window.electronAPI && window.electronAPI.onDisplaysChanged) window.electronAPI.onDisplaysChanged(_tvOnDisplays);
  setInterval(_tvTick, 1000);
  _tvLoadDisplays().then(tvRefresh);
  tvRefresh();
}
