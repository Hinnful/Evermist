'use strict';

// changelog.js — the What's new panel: every release, newest first, from changelogData.js.
//
// DM only; the Player carries no UI. The list is GENERATED at release time, so nothing here
// knows how to write an entry — see tools/build-changelog.js.

let _clRoot = null;
let _clVersion = '';
let _clFrom = null;   // the button it opened from, which it leaves back to

function _clBuild() {
  if (_clRoot) return;

  _clRoot = document.createElement('div');
  _clRoot.id = 'cl-anchor';
  _clRoot.style.display = 'none';
  _clRoot.innerHTML =
    '<div id="cl-backdrop"></div>' +
    '<div id="cl-modal" class="sm-win w-m" tabindex="-1">' +
      '<div class="ui-whead sm-whead">' +
        '<span class="ui-wtitle sm-wtitle">What\'s new</span><span class="sm-sp"></span>' +
        uiButtonHtml({ kind: 'icon', icon: 'x', title: 'Close', attrs: { id: 'cl-close', 'aria-label': 'Close' } }) +
      '</div>' +
      '<div id="cl-body" class="sm-wbody ui-wbody" data-no-i18n></div>' +
    '</div>';
  document.body.appendChild(_clRoot);

  document.getElementById('cl-backdrop').addEventListener('click', closeChangelog);
  document.getElementById('cl-close').addEventListener('click', closeChangelog);
}

// ⚠ CAPTURE, AT THE DOCUMENT. The map shortcuts hang off a document keydown with no idea a panel
// is up, so Delete pressed while the DM reads would take out the room they had selected.
function _clKeys(e) {
  e.stopPropagation();
  if (e.code === 'Escape') closeChangelog();
}

// A body of "* " points under an intro reads as both, in order, and a major's "### " lines head its sections; an
// older one, one point a line, as a list; older still, wrapped mid-sentence, as prose.
function _clBodyEl(body) {
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.some(l => l.startsWith('* '))) {
    const box = document.createElement('div');
    let ul = null;
    for (const l of lines) {
      if (l.startsWith('* ')) {
        if (!ul) ul = box.appendChild(document.createElement('ul'));
        ul.appendChild(document.createElement('li')).textContent = l.slice(2);
        continue;
      }
      const head = l.startsWith('### ');
      const el = box.appendChild(document.createElement('div'));
      el.className = head ? 'ui-stitle cl-sub' : 'cl-text';
      el.textContent = head ? l.slice(4) : l;
      ul = null;
    }
    return box;
  }
  if (lines.some(l => /^[a-z]/.test(l))) {
    const text = document.createElement('div');
    text.className = 'cl-text';
    text.textContent = body;
    return text;
  }
  const ul = document.createElement('ul');
  for (const l of lines) { const li = document.createElement('li'); li.textContent = l; ul.appendChild(li); }
  return ul;
}

function _clFill() {
  const body = document.getElementById('cl-body');
  body.innerHTML = '';
  const day = new Intl.DateTimeFormat(I18N_LANG, { day: 'numeric', month: 'short' });

  for (const entry of (typeof CHANGELOG !== 'undefined' ? CHANGELOG : [])) {
    const row = document.createElement('div');
    row.className = 'cl-entry';

    // The whole row is the control: a chevron alone is a 10px target in a list of 68 rows.
    const head = uiRow({ tag: 'button', cls: 'cl-row', html: '<span class="tx v"></span><span class="nm n"></span>', attrs: { 'aria-expanded': 'false' } });
    head.querySelector('.v').textContent = entry.version;
    head.querySelector('.n').textContent = entry.note;
    if (entry.version === _clVersion) {
      const chip = document.createElement('span');
      chip.className = 'ui-status on';
      chip.textContent = t('Installed');
      head.appendChild(chip);
    }
    const date = document.createElement('span');
    date.classList.add('tx', 'd');
    const when = new Date(entry.date + 'T00:00:00');
    date.textContent = isNaN(when) ? entry.date : day.format(when);
    head.appendChild(date);

    const full = document.createElement('div');
    full.className = 'cl-body';
    full.hidden = true;
    if (entry.body) full.appendChild(_clBodyEl(entry.body));

    // Only a tagged version has a page to open; the rest released nothing.
    if (entry.tag && window.electronAPI && window.electronAPI.openReleasePage) {
      const link = uiButton({ icon: 'external', label: t('View on GitHub'), onClick: () => window.electronAPI.openReleasePage(entry.tag) });
      full.appendChild(link);
    }

    // A chevron on a release with nothing under it opens an empty box, so a bare entry gets none.
    if (full.childElementCount) {
      head.insertAdjacentHTML('beforeend', '<span class="sm-chev"></span>');
      head.addEventListener('click', () => {
        full.hidden = !full.hidden;
        head.setAttribute('aria-expanded', full.hidden ? 'false' : 'true');
        row.classList.toggle('cl-open', !full.hidden);
        head.classList.toggle('open', !full.hidden);
      });
    } else {
      head.classList.add('still', 'bare');
    }

    row.append(head, full);
    body.appendChild(row);
  }
}

// The installed version marks its own entry, and is read once on the first open. `from` is the button that opened
// it; a toast's action passes none, and it comes from Help, where What's new lives.
function openChangelog(from) {
  const api = window.electronAPI, open = () => _clOpen(from && from.nodeType === 1 ? from : document.getElementById('btn-help'));
  if (_clVersion || !api || !api.getAppVersion) { open(); return; }
  api.getAppVersion().then(v => { _clVersion = v || ''; open(); }).catch(open);
}

function _clOpen(from) {
  _clFrom = from;
  _clBuild();
  _clFill();
  const root = _clRoot;
  motionShow(document.getElementById('cl-modal'), 'window', { from,
    veil: document.getElementById('cl-backdrop'), reveal: () => { root.style.display = ''; } });
  document.getElementById('cl-body').scrollTop = 0;
  document.getElementById('cl-modal').focus();
  document.addEventListener('keydown', _clKeys, true);
}

function closeChangelog() {
  document.removeEventListener('keydown', _clKeys, true);
  const root = _clRoot;
  if (root) {
    motionHide(document.getElementById('cl-modal'), 'window', { from: _clFrom, glow: true,
      veil: document.getElementById('cl-backdrop'), done: () => { root.style.display = 'none'; } });
  }
}
