'use strict';

// changelog.js — the What's new panel: every release, newest first, from changelogData.js.
//
// DM only; the Player carries no UI. The list is GENERATED at release time, so nothing here
// knows how to write an entry — see tools/build-changelog.js.

let _clRoot = null;
let _clVersion = '';

function _clBuild() {
  if (_clRoot) return;

  _clRoot = _uiNode(uiOverHtml({ id: 'cl-anchor', win: { id: 'cl-modal', kind: 'w-m', title: 'What\'s new', close: { attrs: { id: 'cl-close', 'aria-label': 'Close' } },
    body: { id: 'cl-body', attrs: { 'data-no-i18n': true } } } }));
  document.body.appendChild(_clRoot);
  document.getElementById('cl-close').addEventListener('click', closeChangelog);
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
      box.appendChild(head ? uiSection({ tag: 'div', label: l.slice(4) }) : uiNote({ tag: 'div', kind: 'read', label: l }));
      ul = null;
    }
    return box;
  }
  if (lines.some(l => /^[a-z]/.test(l))) {
    return uiNote({ tag: 'div', kind: 'read', label: body });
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
    const row = _uiNode(uiCardHtml({ kind: 'fold', html: '' }));

    const full = document.createElement('div');
    full.className = 'cl-body';
    full.hidden = true;
    if (entry.body) full.appendChild(_clBodyEl(entry.body));

    // Only a tagged version has a page to open; the rest released nothing.
    if (entry.tag && window.electronAPI && window.electronAPI.openReleasePage) {
      const link = uiButton({ layer: true, icon: 'external', label: t('View on GitHub'), onClick: () => window.electronAPI.openReleasePage(entry.tag) });
      full.appendChild(link);
    }

    // The whole row is the control: an arrow alone is a 10px target in a list of 68 rows. An arrow on a release with
    // nothing under it opens an empty box, so a bare entry gets none.
    const when = new Date(entry.date + 'T00:00:00'), more = full.childElementCount > 0;
    const head = uiRow({ tag: 'button', cls: 'cl-row', num: entry.version, numCls: 'strong', label: entry.note, nmCls: 'n', fold: more ? false : undefined, foldEnd: true,
      status: entry.version === _clVersion && { kind: 'on', label: t('Installed') }, meta: isNaN(when) ? entry.date : day.format(when) });
    if (more) {
      head.addEventListener('click', () => {
        full.hidden = !full.hidden;
        head.setAttribute('aria-expanded', full.hidden ? 'false' : 'true');
        row.classList.toggle('open', !full.hidden);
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
  _clBuild();
  _clFill();
  uiVeilOpen(document.getElementById('cl-modal'), closeChangelog, { from });
  document.getElementById('cl-body').scrollTop = 0;
}

function closeChangelog() { if (_clRoot) uiVeilShut(document.getElementById('cl-modal')); }
