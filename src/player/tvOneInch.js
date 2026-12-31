'use strict';
// tvOneInch.js — 1″ grid: the minimap button's press, TV setup's TV size row under Turn, and the size
// kept per TV on this computer. tvInch.js does the sums; tvControl.js places the button and the row.
// The size lives in evermist.tvSizes, which the previous release never reads.

const TV_SIZES_KEY = 'evermist.tvSizes';

let _tviReported = {};   // per TV: the inches it reported, 0 when it reported none, null while asking
let _tviOther = false;   // Other is picked and its field is still empty
let _tviMark = false;    // 1″ grid was pressed with no size: the row is marked until a size is set
let _tviWant = false;    // TV setup was opened by 1″ grid, so Done zooms

// The TV the size belongs to: the screen the open Player says it is on; else the screen the map will go
// to; for a window, the one other screen, else the DM's own. ⚠ On Wayland main cannot see where a
// window is and takes the main screen for the DM's, so only the Player's report is trustworthy there.
function tvInchDisplay() {
  const seen = _tvLive() ? tvInchMatchScreen(_tvDisplays, paneScope().playerScreenInfo) : null;
  if (seen) return seen;
  const sel = _tvSelected();
  if (sel.kind === 'display') return sel.display;
  const others = _tvDisplays.filter(d => d.id !== _tvDmId);
  return (others.length === 1 ? others[0] : null) || _tvDisplays.find(d => d.id === _tvDmId) || _tvDisplays[0] || null;
}

function _tviAll() {
  let text = null;
  try { text = localStorage.getItem(TV_SIZES_KEY); } catch (_) {}
  return tvSizesRead(text);
}

function tvSizeStored(display) {
  return display ? _tviAll()[tvSizeKey(display)] || null : null;
}

function _tviStore(display, inches) {
  const all = _tviAll();
  all[tvSizeKey(display)] = inches;
  try { localStorage.setItem(TV_SIZES_KEY, JSON.stringify(all)); } catch (_) {}
  _tviOther = false;
  _tviMark = false;
}

// The press: the TV zooms about its centre so a square is 1.1 inches, by the wheel's own path, so
// Manual, two maps and the Player's view-snap treat it as a wheel step. No size yet opens TV setup.
function tvOneInchPress() {
  const display = tvInchDisplay();
  const inches = tvSizeStored(display);
  if (!inches) {
    _tviWant = true;
    _tviMark = true;
    _tvSetupOpen('tv-inch');
    return;
  }
  const z = tvInchZoom(inches, display, tvInchCellPx(paneScope().gridConfig));
  if (z) minimapSetZoom(z);
}

// TV setup's Done.
function tvOneInchDone() {
  if (_tviWant && tvSizeStored(tvInchDisplay())) tvOneInchPress();
}

function tvOneInchClosed() {
  _tviWant = false;
  _tviMark = false;
  _tviOther = false;
}

// The first look at a TV this launch asks it for its size; with nothing stored, a believable answer
// is stored and starts picked.
async function _tviAsk(display) {
  const key = tvSizeKey(display);
  if (key in _tviReported) return;
  _tviReported[key] = null;
  await Promise.resolve();   // never inside the render that asked
  const api = window.electronAPI;
  let r = null;
  try { r = api && api.tvReportedSize ? await api.tvReportedSize(display.id) : null; } catch (_) {}
  _tviReported[key] = r && tvSizeValid(r.inches) ? r.inches : 0;
  if (_tviReported[key] && !tvSizeStored(display)) _tviStore(display, _tviReported[key]);
  if (_tvSetup.isOpen()) _tvSetupDraw();
}

const _tviNumber = text => (/^\d+$/.test(text) ? Number(text) : NaN);

// A size picked, or Other, whose field then waits for its number.
function tvSizePress(at) {
  if (at === 'other') _tviOther = true;
  else _tviStore(tvInchDisplay(), +at);
  _tvSetupDraw();
}

// Other's number, as it is typed: kept once it is a size.
function tvSizeTyped(text) {
  const n = _tviNumber(text);
  if (tvSizeValid(n)) _tviStore(tvInchDisplay(), n);
  _tvSetupDraw();
}

// The TV size row: the label, the picker, Other's field, and where the size came from.
function tvSizeRow() {
  const display = tvInchDisplay();
  if (!display) return null;
  _tviAsk(display);
  const stored = tvSizeStored(display), typing = kit.keysIn('tv-size-other');   // a number typed that is one of the picker's leaves the field alone till it is left
  const pick = _tviOther || typing ? 'other' : tvSizePick(stored), asks = _tviMark && !stored;
  const text = typing ? kit.typed('tv-size-other') : stored && !TV_INCH_SIZES.includes(stored) ? String(stored) : '';
  const said = _tviReported[tvSizeKey(display)];
  return kit.labelled(t('TV size'), [
    kit.well({ name: 'tv-size', byWords: true, need: asks, value: pick, act: 'size', items: TV_INCH_SIZES.concat('other').map(v => ({ value: v, label: v === 'other' ? t('Other') : String(v) })) }),
    pick === 'other' && kit.endField({ name: 'tv-size-other', number: true, max: 3, value: text, need: !tvSizeValid(_tviNumber(text)), does: { type: 'inches' } }, t('inches')),
    said ? kit.note(t.plural(said, 'Your TV says it is {n} inch.', 'Your TV says it is {n} inches.', { n: said }))
      : said === 0 && kit.note(t("Your TV doesn't say its size. Pick it from the TV's box.")),
  ], undefined, asks);
}
