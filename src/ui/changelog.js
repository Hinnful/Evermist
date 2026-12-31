'use strict';

// changelog.js — the What's new panel: every release, newest first, from changelogData.js.
//
// DM only; the Player carries no UI. The list is GENERATED at release time, so nothing here
// knows how to write an entry — see tools/build-changelog.js.

let _clVersion = '';
const _clOpened = new Set();   // the releases unfolded

// A body of "* " points under an intro reads as both, in order, and a major's "### " lines head its sections; an
// older one, one point a line, as a list; older still, wrapped mid-sentence, as prose.
function _clBlocks(body) {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.some(l => l.startsWith('* '))) return [lines.some(l => /^[a-z]/.test(l)) ? { say: body } : { points: lines }];
  const out = [];
  for (const l of lines) {
    const last = out[out.length - 1];
    if (!l.startsWith('* ')) out.push(l.startsWith('### ') ? { head: l.slice(4) } : { say: l });
    else if (last && last.points) last.points.push(l.slice(2));
    else out.push({ points: [l.slice(2)] });
  }
  return out;
}

// A text with a tag's name in it comes in pieces (tools/build-changelog.js).
const _clText = said => [].concat(said || '').join('');

// Only a tagged version has a page to open; the rest released nothing. A release with nothing under it is no control: an
// arrow on it would open an empty box.
function _clRelease(entry, day) {
  const body = _clText(entry.body), page = entry.tag && window.electronAPI && window.electronAPI.openReleasePage, when = new Date(entry.date + 'T00:00:00');
  const told = [body && kit.prose(_clBlocks(body)), page && kit.press({ layer: true, icon: 'external', label: t('View on GitHub'), act: 'page', at: entry.tag })].filter(Boolean);
  return kit.foldCard({ key: entry.version, num: entry.version, label: _clText(entry.note), status: entry.version === _clVersion && { kind: 'on', say: t('Installed') },
    meta: isNaN(when) ? entry.date : day.format(when), open: _clOpened.has(entry.version), act: 'fold', at: entry.version }, told.length && told);
}

const _clWin = kit.window('cl-modal', { size: 'm', level: 'over',
  show: () => {
    const day = new Intl.DateTimeFormat(I18N_LANG, { day: 'numeric', month: 'short' });
    return { title: 'What\'s new', closeName: 'cl-close', under: kit.body((typeof CHANGELOG !== 'undefined' ? CHANGELOG : []).map(e => _clRelease(e, day)), { name: 'cl-body', fill: true, cards: true, own: true }) };
  },
  acts: {
    fold: version => { if (!_clOpened.delete(version)) _clOpened.add(version); _clWin.draw(); },
    page: tag => window.electronAPI.openReleasePage(tag),
  } });

// The installed version marks its own entry, and is read once on the first open. `from` is the button that opened
// it; a toast's action passes none, and it comes from Help, where What's new lives.
function openChangelog(from) {
  const api = window.electronAPI, open = () => { _clOpened.clear(); _clWin.open(from || 'btn-help'); kit.scrolled('cl-body', 0); };
  if (_clVersion || !api || !api.getAppVersion) { open(); return; }
  api.getAppVersion().then(v => { _clVersion = v || ''; open(); }).catch(open);
}
