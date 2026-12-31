'use strict';
// splash.js — the boot splash. The bar fills as the DM window reports its start-up steps (main.js forwards them): a finished step counts
// whole, a running one creeps toward its share from what a normal start takes it, so the bar never stands still.

const _SPL_STEPS = { map: [0.35, 700, []], effects: [0.15, 250, ['map']], clouds: [0.20, 800, []], tv: [0.30, 700, ['effects', 'clouds']] };
const _splDone = {}, _splFrom = performance.now();
let _splAt = 0, _splLast = _splFrom, _splAll = false, _splNote = '', _splWrong = null;

const _splView = kit.view('splash', {
  show: () => kit.startCard({ word: 'EVERMIST', line: 'PREPARE LESS, PLAY BETTER', bar: 'loader', at: _splAt * 100, note: _splNote,
    wrong: _splWrong && { title: _splWrong.title, say: _splWrong.text, press: { kind: 'primary', label: _splWrong.button, act: 'close' } } }),
  // The page cannot close its own window, so Close takes the name main.js watches for.
  acts: { close: () => kit.pageName('close') },
});

function splashProgress(m) {
  if (typeof m.line === 'string') { _splNote = m.line; _splView.draw(); }
  if (m.step === 'done') _splAll = true;
  else if (_SPL_STEPS[m.step] && !_splDone[m.step]) _splDone[m.step] = performance.now();
}
// Why the app cannot start, from main.js.
function splashError(m) { _splWrong = m; _splView.draw(); }

function _splFrame(now) {
  let target = 0;
  for (const [k, [w, ms, after]] of Object.entries(_SPL_STEPS)) {
    if (_splAll || _splDone[k]) { target += w; continue; }
    if (after.some(p => !_splDone[p])) continue;
    const from = Math.max(_splFrom, ...after.map(p => _splDone[p]));
    target += w * 0.92 * (1 - Math.exp(-1.4 * (now - from) / ms));
  }
  const dt = Math.min(now - _splLast, 34);
  _splLast = now;
  _splAt += (target - _splAt) * (1 - Math.exp(-dt / 60));
  kit.set('loader', { at: _splAt * 100 });
  kit.nextFrame(_splFrame);
}
kit.nextFrame(_splFrame);
