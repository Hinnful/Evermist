'use strict';
// settingsPane.js — the dock's Settings pane: Interface, Campaign and Integrations. Each block's facts and acts are its owner's; this
// asks for them and says how they stand.

const _SG_SEATS = [{ value: 0, title: 'Below the TV', icon: 'seatBelow' }, { value: 180, title: 'Above the TV', icon: 'seatAbove' },
  { value: 270, title: 'Left of the TV', icon: 'seatLeft' }, { value: 90, title: 'Right of the TV', icon: 'seatRight' }];

let _sgView = null;

const _sgWords = list => list.map(([value, label]) => ({ value, label }));

const _sgInterface = () => kit.part({ name: 'cp-sec-interface', title: 'Interface' }, [
  kit.block('Language', [
    kit.well({ name: 'cp-lang-row', words: true, own: true, items: _sgWords(languageNames()), value: languagePicked(), act: 'language' }),
    languagePicked() !== I18N_LANG && kit.note('Applies after restart')], { name: 'settings-lang' }),
  // The laptop map's turn (mapTurn.js); the TV never changes.
  kit.block('Your seat at the TV', kit.well({ name: 'cp-seat-row', items: _SG_SEATS, value: seatTurn, act: 'seat' }), { name: 'cp-sec-seat-align' }),
  kit.switches([
    kit.switchRow({ name: 'settings-hints', on: hintsAreOn(), label: 'Hints', act: 'hints' }),
    kit.switchRow({ name: 'settings-companion', on: companionStoredOn(), label: 'Crystal companion', act: 'companion' })]),
]);

// A file with nothing loaded is its button, a loaded one its line.
function _sgModule() {
  const name = mtLoadedSourceName();
  return name ? kit.fileLine({ name: 'cp-module-card', icon: 'book', label: name, own: true, title: 'Open the module text', act: 'module', remove: { name: 'cp-module-clear', title: 'Remove the module text', act: 'removeModule' } })
    : kit.press({ name: 'cp-src-module', icon: 'book', label: 'Load module text…', title: 'Load the module text', act: 'module' });
}

function _sgBackground() {
  const name = worldBackgroundName();
  return [name ? kit.fileLine({ name: 'wm-bg-line', icon: 'picture', label: name, own: true, title: 'Replace the image', act: 'background', remove: { name: 'wm-bg-clear', title: 'Remove the image', act: 'removeBackground' } })
    : kit.press({ name: 'wm-bg-pick', icon: 'picture', label: 'Choose a picture…', title: 'Choose a picture for behind the groups. The TV never shows it.', act: 'background' }),
  kit.files({ name: 'wm-bg-file', accept: 'image/*', act: 'backgroundFile' })];
}

// Export wears what a press saves: the pick, or everything with none.
function _sgBackup() {
  const n = worldBackupPicked().length;
  return [kit.beside([
    kit.press({ name: 'wm-bk-export', icon: 'export', label: n ? t.plural(n, 'Export {n} map', 'Export {n} maps') : 'Export', disabled: !allScenes.length && 'Add a map first',
      title: 'Shift-click maps in the Campaign, or Shift-drag a box around them, to export only those.', act: 'exportMaps' }),
    kit.press({ name: 'wm-bk-restore', icon: 'download', label: 'Import', title: 'Pick an export .zip, or drop one on the Campaign screen.', act: 'importMaps' })]),
  kit.files({ name: 'wm-bk-file', accept: '.zip,application/zip', act: 'importFile' })];
}

function _sgCampaign() {
  const trash = trashLine();
  return kit.part({ name: 'wm-bg-group', title: 'Campaign' }, [
    // The rules the Bestiary, a new fight and the effect names follow.
    kit.block('Game system', kit.well({ name: 'sm-system', words: true, own: true, items: _sgWords([[GS_DND, 'D&D 5e'], [GS_PF2, 'Pathfinder 2e']]), value: gameSystemNow(), act: 'system' })),
    kit.block('Shrink big maps', kit.well({ name: 'sm-compress', words: true, items: MAP_COMPRESS_SIZES.map(({ value, label }) => ({ value, label })), value: compressSize().value, act: 'shrink',
      title: 'Animated maps bigger than the size picked here are re-encoded to fit it on import, and your pictures are shrunk to it. Improves performance on low-end machines.' })),
    kit.block('Module text', _sgModule()),
    kit.block('Background picture', _sgBackground()),
    kit.block('Backup', _sgBackup()),
    trash && kit.wayLine({ name: 'sy-trash-open', label: 'Trash', valueName: 'sy-trash-count', value: trash.value, disabled: trash.disabled, act: 'trash' }),
  ]);
}

// Google Drive stands only where sync has a Google client.
function _sgDrive() {
  const s = syncLine();
  return s && kit.serviceLine({ name: 'sy-group', mark: 'drive', label: 'Google Drive', state: { name: 'sy-line', say: s.say, live: s.live, title: s.title, more: s.more },
    press: s.signed ? { name: 'sy-disconnect', label: 'Disconnect', title: 'Stop syncing on this computer. Your maps stay here.', disabled: s.busy, act: 'driveOff' }
      : { name: 'sy-connect', label: 'Connect', title: 'Sign in to Google so this computer keeps your campaign in step with your other one.', disabled: s.busy, act: 'driveOn' } });
}

function _sgClaude() {
  const { on, busy } = claudeLine();
  return kit.serviceLine({ name: 'mcp-group', mark: 'claude', label: 'Claude', own: true, state: { name: 'mcp-line', say: t(on ? 'Connected' : 'Not connected'), live: on },
    press: on ? { name: 'mcp-disconnect', label: 'Disconnect', title: 'Evermist refuses every Claude call on this computer until you press Connect.', disabled: busy, act: 'claudeOff' }
      : { name: 'mcp-connect', label: 'Connect', title: 'Lets the Claude desktop app read your campaign and write prep into it. Claude asks before it installs anything.', disabled: busy, act: 'claudeOn' } });
}

const _sgIntegrations = () => kit.part({ name: 'cp-sec-integrations', title: 'Integrations' }, [_sgDrive(), _sgClaude(),
  kit.note('The AI assistant can change and delete your prep. It asks before each delete. Undo works until you close Evermist. After an update, press Connect to Claude again.', { name: 'mcp-rules' })]);

const _sgShow = () => kit.pane({ title: 'Settings' }, [_sgInterface(), _sgCampaign(), _sgIntegrations()]);

const _sgActs = {
  language: code => { languageSet(code); settingsDraw(); },
  seat: deg => { setSeatTurn(+deg); hintClose('seat'); },
  hints: () => { hintsSwitch(!hintsAreOn()); settingsDraw(); },
  companion: () => { companionSwitch(!companionStoredOn()); settingsDraw(); },
  system: id => gameSystemSet(id),
  shrink: size => { setCompressSize(size); settingsDraw(); },
  module: () => { openModuleTextModal(); },
  removeModule: () => kit.ask({
    title: 'Remove the module text?',
    message: t('The room names stop dropping down from “{name}”. Names already on rooms stay. Load it again any time.', { name: mtLoadedSourceName() }),
    confirmLabel: 'Remove', danger: true, onConfirm: mtClearStored,
  }),
  background: () => settingsPickBackground(),
  backgroundFile: (at, { value }) => { worldBackgroundSet(value[0]); },
  removeBackground: () => worldBackgroundAskRemove(),
  exportMaps: () => worldBackupExport(worldBackupPicked()),
  importMaps: () => kit.askFiles('wm-bk-file'),
  importFile: (at, { value }) => { if (value[0]) restorePickedZip(value[0]); },
  trash: (at, { from }) => trashOpen(from),
  driveOn: () => syncConnect(),
  driveOff: () => syncDisconnect(),
  claudeOn: () => { claudeConnect(); },
  claudeOff: () => { claudeDisconnect(); },
};

// The system's window for a picture behind the groups; asked for from the Campaign's menu too.
function settingsPickBackground() { kit.askFiles('wm-bg-file'); }

function initSettings() {
  _sgView = kit.view('dock-pane-settings', { show: _sgShow, acts: _sgActs });
  dockOnPane(pane => {
    if (pane !== 'settings') return;
    settingsDraw();
    trashPanelRefresh();
    syncSettingsShown();
    claudeRead();
  });
}

// The one redraw, called by whatever changed something the pane shows; shut, it is drawn as it opens.
function settingsDraw() { if (_sgView && dockActivePane() === 'settings') _sgView.draw(); }
