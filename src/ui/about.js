'use strict';
// about.js — Help: the keys, and a footer that says what the app is, how its update stands (updater.js), What's new and the Licences
// pop-out over it.

const _AB_KEYS = [
  [['Tools', [['Select', 'V'], ['Rectangle', 'R'], ['Circle', 'O'], ['Polygon', 'P'], ['Effects, on and off', 'E'], ['Cone, in Effects', 'C'], ['Brush, in Fog', 'B'], ['Brush or effect size', '[', ']'], ['Snap to grid', 'N']]]],
  [['Edit', [['Undo', 'Ctrl', 'Z'], ['Redo', 'Ctrl', 'Y'], ['Copy, cut, paste', 'Ctrl', 'C', 'X', 'V'], ['Duplicate', 'Ctrl', 'D'], ['Delete room or point', 'Del', 'Backspace'], ['Add a point on an edge', 'Double-click'],
    ['Finish a drawn shape', 'Enter'], ['Drop the selection, then close the window', 'Esc']]],
  ['While drawing', [['Merge', 'Shift'], ['Cut out', 'Alt'], ['Split', 'Ctrl']]]],
  [['Map', [['Scroll with two fingers - pan'], ['Pinch - zoom'], ['Pan with a mouse', 'Middle-drag', 'Alt-drag'], ['Fit to screen', 'F'], ['Grid', 'G'], ['Room fog', 'T'], ['Room names', 'L']]],
    ['TV', [['Send to the TV', 'Space', 'Shift+S'], ['Ping a point', 'Ctrl', 'Middle-click'], ['Ping a point', 'Q'], ['Players\' view - hold', 'H']]],
    ['Campaign', [['Open or close', 'M'], ['Open a map', 'Double-click'], ['Pick more maps', 'Shift', 'Click'], ['Pick with a box', 'Shift', 'Drag'], ['Find', 'Ctrl', 'F'], ['Finish a road', 'Enter'],
      ['Group the picked maps', 'Ctrl', 'G'], ['Ungroup', 'Ctrl', 'Shift', 'G'], ['Zoom to fit', 'Shift', '1'], ['Zoom to group', 'Shift', '2']]]],
];

// ⚠ The SRD credit is word for word: CC-BY 4.0 asks for it.
const _AB_CREDITS = [
  { label: 'Evermist', own: true, licence: 'MIT' },
  { label: 'Rules and creatures', credit: 'Uses SRD 5.2.1 by Wizards of the Coast LLC, CC-BY 4.0', licence: 'CC-BY 4.0' },
  { label: 'Built-in sounds, Freesound', licence: 'CC0' },
  { label: 'Font Alegreya', licence: 'SIL OFL 1.1' },
  { label: 'PixiJS, Electron', own: true, licence: 'MIT' },
  { label: 'pdf.js', own: true, licence: 'Apache 2.0' },
];

let _abWin = null, _abLicences = null, _abVersion = '';

const _abShow = () => ({ title: 'Help', closeName: 'legend-close', body: kit.keyColumns(_AB_KEYS),
  aside: kit.inline([kit.inline([kit.brandMark(), kit.note(`Evermist${_abVersion ? ' ' + _abVersion : ''} · github.com/Hinnful/Evermist`, { kind: 'line', name: 'about-meta', own: true })], { name: 'about-brand' }),
    updateLine()]),
  foot: [{ name: 'about-licences', label: 'Licences', act: 'licences' }, { name: 'about-whatsnew', label: 'What\'s new', act: 'whatsNew' }] });

// ⚠ Made from the start: the update proofs (tools/*-update-proof.js) press its update button with Help shut.
function initAbout() {
  _abLicences = kit.popout('about-licences-pop', { wide: true, over: { side: 'above', gap: 8, align: 'end' }, show: () => ({ title: 'Licences', closeName: 'about-licences-close', body: kit.credits(_AB_CREDITS) }) });
  _abWin = kit.window('legend-win', { size: 'l', level: 'page', made: true, show: _abShow, again: (key, e) => e.code === 'Slash' && e.shiftKey,
    acts: { licences: (at, { from }) => _abLicences.open(from), whatsNew: (at, { from }) => openChangelog(from), update: () => updateLineRun() },
    shut: () => _abLicences.shut() });
  // ⚠ The version comes from package.json through main, never a literal here, which goes stale on the next bump.
  if (window.electronAPI && window.electronAPI.getAppVersion) window.electronAPI.getAppVersion().then(v => { if (v) { _abVersion = v; aboutDraw(); } }).catch(() => {});
}

function aboutDraw() { if (_abWin) _abWin.draw(); }

// Help. `?` closes it too, and the Licences pop-out never outlives it.
function toggleLegend() { if (_abWin.isOpen()) _abWin.shut(); else _abWin.open('btn-help'); }
