'use strict';
// mapProgress.js — the window of a long job on maps (an import, an export, shrinking, saving): what it does, how far it is, which file of
// how many, and Cancel for a job that can be stopped.

// A batch import sets the count ("3 of 10") and the file, and every stage that follows shows them,
// so the DM can see where the run is without the loop having to hold the overlay up across ten
// maps — each map still raises and lowers its own, which is what keeps the overlay from ever
// sitting above a dialog.
let _mapRun = { count: '', file: '' };
function setMapProgressRun(count, file) { _mapRun = { count: count || '', file: file || '' }; }

// A long job the DM can stop. `ask` is the question Cancel puts first; the job reads `stopped`
// between its own steps and undoes what it must.
let _mapJob = null, _mapProgressUp = false, _mapProgressAsking = false;
function mapJobStart(ask, onStop) {
  _mapJob = { stopped: false, ask, onStop };
  _mapProgressPaint();
  return _mapJob;
}
function mapJobEnd(job) {
  if (_mapJob === job) _mapJob = null;
  _mapProgressPaint();
}
function mapJobStopped() { return !!(_mapJob && _mapJob.stopped); }

const _mapStoppable = () => !!(_mapJob && !_mapJob.stopped);

// What the window says now. It waits for the work, so neither Esc nor a press beside it does anything.
let _mapSaid = { label: '', count: '', file: '', at: 0 };
const _mapProgressWin = kit.window('map-progress', { size: 's', level: 'wait', waits: true,
  show: () => ({ body: kit.stack([kit.headline(kit.title(_mapSaid.label, { name: 'map-progress-label' }), kit.note(_mapSaid.count, { name: 'map-progress-count' })),
    kit.progress({ name: 'map-progress-bar', value: _mapSaid.at }), kit.note(_mapSaid.file, { name: 'map-progress-file', kind: 'line', own: true })], { loose: true }),
  foot: _mapStoppable() && [{ name: 'map-progress-stop', label: 'Cancel', act: 'stop' }] }),
  acts: { stop: () => _mapProgressAsk() } });

// ⚠ The window stands above every dialog, so it steps aside while the question is up.
function _mapProgressPaint() {
  const up = _mapProgressUp && !_mapProgressAsking;
  if (up === _mapProgressWin.isOpen()) _mapProgressWin.draw(); else if (up) _mapProgressWin.open(); else _mapProgressWin.shut();
}

function _mapProgressAsk() {
  const job = _mapJob;
  if (!job || job.stopped) return;
  _mapProgressAsking = true;
  _mapProgressPaint();
  const back = () => { _mapProgressAsking = false; _mapProgressPaint(); };
  kit.ask({
    title: job.ask.title, message: job.ask.message, confirmLabel: 'Stop', cancelLabel: 'Keep going',
    onConfirm: () => {
      if (_mapJob === job) {
        job.stopped = true;
        _mapSaid.label = t('Stopping…');
        if (job.onStop) job.onStop();
      }
      back();
    },
    onCancel: back,
  });
}

// A job of several steps holds the overlay up across them, at least `minMs` from the hold: a step's own show keeps the
// held title and bar, and its hide leaves the overlay up until the job lets go.
let _mapProgressHeld = null;
function mapProgressHold(label) {
  showMapProgress(label);
  _mapProgressHeld = { at: performance.now() };
}
async function mapProgressRelease(minMs) {
  const held = _mapProgressHeld;
  if (!held) return;
  const left = minMs - (performance.now() - held.at);
  if (left > 0) await new Promise(r => setTimeout(r, left));
  if (_mapProgressHeld !== held) return;
  _mapProgressHeld = null;
  hideMapProgress();
}

function showMapProgress(label) {
  if (_mapProgressHeld) return;
  _mapSaid = { ..._mapRun, label: t(mapJobStopped() ? 'Stopping…' : label || 'Saving…'), at: 0 };
  _mapProgressUp = true;
  _mapProgressPaint();
  companionBusy('map', true);
}
function updateMapProgress(pct) {
  _mapSaid.at = Math.max(0, Math.min(100, +pct || 0));
  _mapProgressWin.draw();
}
function hideMapProgress() {
  if (_mapProgressHeld) return;
  _mapProgressUp = false;
  _mapProgressPaint();
  companionBusy('map', false);
}
