'use strict';
// statBlockFetch.js — a monster or spell page or a site's list of them for the import, read once the page's own
// scripts have drawn it, a list that loads in parts loaded whole first. The renderer cannot fetch it: file:// is
// refused by every site's CORS.

const { ipcMain, BrowserWindow } = require('electron');
const { pageDrawn, ruleDrawn, pageListOf, pageTimedOut, pageRetry } = require('./pageKind.js');

const LIMIT_MS = 20000;
// One poll's pause was too short: a slow machine sees a site stop between two stages of drawing.
const STILL_MS = 1500;
// A list that loads in parts is read whole: it is taken once its count has stopped growing this long.
const LIST_LIMIT_MS = 120000;
const LIST_STILL_MS = 3000;

// A list page's facts in the hidden window, as { n, loading } or ttg.club's { tilesAt }, or null; pageKind.js reads
// them. Archives of Nethys draws its results inside the search element's shadow root behind «Load remaining N»; ttg.club
// draws its first tiles and adds more only as a shown list scrolls, and one entry's link there opens the list with the
// entry beside it. dnd.su draws its filter first and its tiles after; its spell list rides in the page as `window.LIST`.
const LIST_JS = `(() => {
  const ns = document.querySelector('nethys-search:not([no-ui])');
  if (ns && ns.shadowRoot) {
    const sr = ns.shadowRoot, rest = [...sr.querySelectorAll('button')].find(b => /^Load remaining\\b/.test(b.textContent.trim()));
    if (rest) rest.click();
    const shown = (sr.textContent.match(/Showing ([\\d,]+) of ([\\d,]+) result/) || []);
    const n = Math.max(sr.querySelectorAll('tr, article').length, sr.querySelectorAll('a[href*=".aspx?ID="]').length);
    return { n, loading: !!rest || !shown[0] || shown[1] !== shown[2] };
  }
  if (window.LIST && Array.isArray(window.LIST.cards) && window.LIST.cards.length) return { n: window.LIST.cards.length, loading: false };
  const beasts = document.querySelectorAll('.list-item__beast').length;
  const tables = document.querySelectorAll('pf2-table').length;
  if (beasts || tables || document.querySelector('input.filter[name="source"]')) return { n: beasts || tables, loading: !beasts && !tables };
  const tiles = [...document.querySelectorAll('.lazy-render-tile')].map(t => t.closest('a')).filter(Boolean);
  const at = location.pathname.replace(/\\/+$/, ''), detail = new URLSearchParams(location.search).has('detail');
  if (!tiles.length && !detail) return null;
  return { tilesAt: { at, detail, count: tiles.length, under: tiles.every(a => new URL(a.href).pathname.startsWith(at + '/')) } };
})()`;

// ttg.club's whole list, asked of its own API: the 2014 site's (its tile is the link) takes a POST with the page's
// filter, each URL parameter but `detail` (`book=MM`); the 2024 site's takes a GET, which keeps no filter in its address.
// Written into the page for statBlockList.js and spellList.js as { url, name, en, book } each; the count, or -1 when the
// site gave none.
const TILES_JS = `(async () => {
  try {
    const list = location.pathname.replace(/\\/+$/, ''), params = new URL(location.href).searchParams;
    params.delete('detail');
    let all;
    if (document.querySelector('a.lazy-render-tile')) {
      const filter = {};
      for (const [k, v] of params) if (v) filter[k] = v.split(',');
      all = await (await fetch('/api/v1' + list, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ page: 0, size: 100000, filter }) })).json();
    } else {
      params.set('page', '0');
      params.set('size', '100000');
      all = await (await fetch('/api/v2' + list + '/search?' + params)).json();
    }
    if (!Array.isArray(all) || !all.length) return -1;
    const book = s => !s ? '' : typeof s.name === 'string' ? s.name : (s.name && s.name.rus) || '';
    const items = all.map(r => ({ url: String(r.url || '').startsWith('/') ? r.url : list + '/' + r.url,
      name: (r.name && (r.name.rus || r.name.eng)) || '', en: (r.name && r.name.eng) || '', book: book(r.source) }));
    const s = document.createElement('script');
    s.type = 'application/json';
    s.id = 'evermist-list';
    s.textContent = JSON.stringify(items).replace(/</g, '\\\\u003c');
    document.body.appendChild(s);
    return items.length;
  } catch (_) { return -1; }
})()`;

// A term of ttg.club's 2024 glossary, whose own page shows the list alone: asked of the site's API and written into the page
// for reference/rulePage.js. True once it is there.
const RULE_JS = path => `(async () => {
  try {
    const r = await fetch('/api/v2' + ${JSON.stringify(path)});
    const d = r.ok ? await r.json() : null;
    if (!d || !Array.isArray(d.description)) return false;
    const s = document.createElement('script');
    s.type = 'application/json';
    s.id = 'evermist-rule';
    s.textContent = JSON.stringify(d).replace(/</g, '\\\\u003c');
    document.body.appendChild(s);
    return true;
  } catch (_) { return false; }
})()`;
const TTG_TERM = /(^|\.)ttg\.club$/;

// The page as drawn; an Archives of Nethys list with its results written inside the search element, since a shadow
// root is left out of outerHTML.
const PAGE_JS = `(() => {
  let html = document.documentElement.outerHTML;
  const ns = document.querySelector('nethys-search:not([no-ui])');
  if (ns && ns.shadowRoot) {
    const host = ns.outerHTML, at = html.indexOf(host);
    if (at >= 0) html = html.slice(0, at) + '<nethys-search data-shadow>' + ns.shadowRoot.innerHTML + '</nethys-search>' + html.slice(at + host.length);
  }
  return html;
})()`;

function register() {}

function readPage(url) {
  const want = new URL(url).pathname.replace(/\/+$/, ''), ownDetail = new URL(url).searchParams.has('detail'),
    term = TTG_TERM.test(new URL(url).hostname) && /^\/glossary\/[^/]+$/.test(want);
  // ⚠ NEVER SHOWN: nothing may put a window on the DM's screen. Its own in-memory session keeps
  // the site's cookies out of the app's.
  const win = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, images: false,
      backgroundThrottling: false, partition: 'statblock' },
  });
  // A site's ad scripts open WebRTC sockets, and a listening socket raises the Windows firewall prompt.
  win.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, answer) => answer(false));
  win.webContents.session.setPermissionCheckHandler(() => false);
  win.webContents.setAudioMuted(true);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const started = Date.now();
  return new Promise((resolve) => {
    let done = false, busy = false, lastLength = -1, changedAt = Date.now(), listing = false, lastCount = -1, countAt = Date.now(),
      asked = false, committed = false, termAsked = false;
    const finish = (r) => {
      if (done) return;
      done = true;
      clearInterval(poll);
      clearTimeout(cutoff);
      session.removeListener('will-download', onDownload);
      if (!win.isDestroyed()) win.destroy();
      resolve(r);
    };
    // ⚠ A PAGE THAT NEVER STOPS LOADING holds executeJavaScript, so the poll's own time check is never reached.
    let cutoff = setTimeout(() => finish({ ok: false, error: 'The page did not load in 20 seconds.', late: !committed }), LIMIT_MS + 5000);
    // A link to a file starts a download, and an unhandled one opens a Save dialog on the DM's screen.
    // Cancelled, it comes back as a page with no stat block on it.
    const session = win.webContents.session, wc = win.webContents;
    const onDownload = (_e, item, from) => { if (from === wc) { item.cancel(); finish({ ok: true, text: '' }); } };
    session.on('will-download', onDownload);
    const run = (js) => win.webContents.executeJavaScript(js);
    const poll = setInterval(async () => {
      if (busy || done) return;
      busy = true;
      try {
        const text = await run('document.body ? document.body.innerText : ""');
        if (term && !termAsked && committed) {
          termAsked = true;
          if (await run(RULE_JS(want))) return finish({ ok: true, text: await run(PAGE_JS) });
        }
        const list = pageListOf(await run(LIST_JS), text, want, ownDetail), drawn = pageDrawn(text) || ruleDrawn(want, text);
        const late = Date.now() - started > (listing ? LIST_LIMIT_MS : LIMIT_MS);
        // ⚠ A SITE CAN DRAW ITS HEADER FIRST: ttg.club serves every action name with no text or dice
        // and fills them in after, so the page is taken only once its text has also held still.
        // A page with no stat block still comes back once the time is up, so the import can say so.
        if (text.length !== lastLength) { lastLength = text.length; changedAt = Date.now(); }
        const still = Date.now() - changedAt >= STILL_MS;
        if (list && !listing) {
          listing = true;
          clearTimeout(cutoff);
          cutoff = setTimeout(() => finish({ ok: false, error: 'The list did not load in 2 minutes.' }), LIST_LIMIT_MS + 5000);
        }
        if (list && list.tiles && !asked) {
          asked = true;
          // ⚠ NEVER HALF A LIST: the 60 tiles drawn are not the list.
          if ((await run(TILES_JS)) < 0) return finish({ ok: false, error: 'The site did not give its whole list.' });
        }
        if (list) {
          if (list.n !== lastCount) { lastCount = list.n; countAt = Date.now(); }
          // ⚠ NEVER HALF A LIST: one still loading when the time is up fails whole rather than imports a part.
          if (!list.loading && still && Date.now() - countAt >= LIST_STILL_MS) finish({ ok: true, text: await run(PAGE_JS) });
          else if (late) finish({ ok: false, error: 'The list did not load in 2 minutes.' });
        } else if ((drawn && still) || late) finish({ ok: true, text: await run(PAGE_JS), late: !drawn && !committed });
      } catch (err) {
        if (Date.now() - started > (listing ? LIST_LIMIT_MS : LIMIT_MS)) finish({ ok: false, error: listing ? 'The list did not load in 2 minutes.' : 'The page did not load in 20 seconds.', late: !listing && !committed });
      }
      busy = false;
    }, 500);
    // Only a page whose answer never came is read again; one that answered without a spell or stat block is not.
    win.webContents.on('did-navigate', () => { committed = true; });
    // -3 is a load the page itself cut short by redirecting.
    win.webContents.on('did-fail-load', (_e, code, desc, _url, isMain) => {
      if (isMain && code !== -3) finish({ ok: false, error: `The page could not be opened (${desc}).`, late: pageTimedOut(code) });
    });
    win.loadURL(url).catch(() => {});
  });
}

// Any web page; never a file: or other scheme.
ipcMain.handle('fetch-stat-page', async (_event, link) => {
  try {
    const u = new URL(link);
    if (!/^https?:$/.test(u.protocol)) return { ok: false, error: 'That is not a web link.' };
    let r = await readPage(u.href);
    // A connection left hanging would be reused by the second read, so the hidden window's own are closed first.
    for (let tries = 0; pageRetry(r, tries); tries++) {
      await require('electron').session.fromPartition('statblock').closeAllConnections();
      r = await readPage(u.href);
    }
    return r;
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
});

module.exports = { register };
