// g22-site.js - the main page's picks: cloudy picture edges, the line under the feature pills, the live version.
(function () {
  // Each picture's edge is a cloudy, uneven fade like the fog's own edge, one mask per picture. A picture with the
  // app's interface near its edge (panels, labels, the turn order) gets a thin edge, or the fade eats them.
  var UI = /f-maps|f-sounds|f-library|f-campaign|fight|prep/;
  // The masks are files baked by tools/bake-site-edges.js, for pictures 1-16.
  function hasUI(el) { var m = el.matches('img,video') ? el : el.querySelector('img,video'); return UI.test(m.getAttribute('src')); }
  document.querySelectorAll('.duo .tv,.swap,.shot,.hclip .tvb,.frame img,.frame video,.sphoto').forEach(function (el, i) { el.style.setProperty('--rough', 'url(img/edge/e' + (i + 1) + '-' + (hasUI(el) ? 1 : 0) + '.png)'); });

  // A click on any picture opens the whole of it over the page; on a phone the pictures show a large crop.
  var RU = document.documentElement.lang === 'ru';
  var X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  function zoom(src) {
    var z = document.createElement('div'); z.className = 'zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true');
    var m = /\.mp4$/.test(src) ? document.createElement('video') : new Image();
    if (m.tagName === 'VIDEO') { m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true; m.setAttribute('playsinline', ''); }
    m.src = src;
    z.innerHTML = '<button type="button" aria-label="' + (RU ? 'Закрыть' : 'Close') + '">' + X + '</button>'; z.appendChild(m);
    function close() { z.classList.remove('on'); setTimeout(function () { z.remove(); }, 260); removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    z.addEventListener('click', function (e) { if (e.target !== m) close(); });
    addEventListener('keydown', esc);
    document.body.appendChild(z); z.getBoundingClientRect(); z.classList.add('on'); z.querySelector('button').focus();
  }
  var PICS = '.duo .tv,.duo .lap .scr,.shot,.stage .frame,.swap,.sphoto';
  // A phone shows each picture whole with a mark in its corner saying a tap opens it large.
  var ZB = '<svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  document.querySelectorAll(PICS).forEach(function (el) { el.classList.add('zoomable'); var z = document.createElement('span'); z.className = 'zb'; z.innerHTML = ZB; el.appendChild(z); });
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var el = e.target.closest && e.target.closest(PICS); if (!el) return;
    var m = el.matches('.frame') ? el.querySelector('img.on,video.on') : el.querySelector('img,video');
    if (m) zoom(m.getAttribute('src'));
  });

  // Phone checks over USB only: ?live reloads the page when a new build lands, ?y=N scrolls there after load.
  var qs = location.search;
  if (/[?&]live/.test(qs)) { var seen = null, seenY = null; setInterval(function () { fetch('live.json?' + Date.now()).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (!j) return; if (seen === null) { seen = j.v; seenY = j.y; return; } if (j.v !== seen) { location.reload(); return; } if (j.y !== seenY) { seenY = j.y; scrollTo(0, j.y); } }).catch(function () {}); }, 1500); }
  if (/[?&]og\b/.test(qs)) document.documentElement.classList.add('og'); // the link-preview picture's capture: no controls
  var yq = /[?&]y=(\d+)/.exec(qs); if (yq) setTimeout(function () { scrollTo(0, +yq[1]); }, 1200);

  // The line under the pills says what the picked one shows.
  var show = document.querySelector('.show'), cap = document.createElement('p'); cap.className = 'fcap';
  show.insertBefore(cap, document.querySelector('.stage'));
  function capText() { var s = document.querySelector('.tab[aria-selected=true]'); if (s) cap.textContent = s.querySelector('.more span').textContent; }
  new MutationObserver(capText).observe(document.querySelector('.tabs'), { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  capText();
  // The line keeps the height of the longest, so the picture and its arrows stay put as the pick changes.
  function capFit() {
    var probe = cap.cloneNode(); probe.style.cssText = 'position:absolute;visibility:hidden;min-height:0;width:' + cap.clientWidth + 'px';
    show.appendChild(probe); var h = 0;
    document.querySelectorAll('.tab .more span').forEach(function (s) { probe.textContent = s.textContent; h = Math.max(h, probe.getBoundingClientRect().height); });
    probe.remove(); cap.style.minHeight = h + 'px';
  }
  capFit(); addEventListener('resize', capFit); if (document.fonts) document.fonts.ready.then(capFit);

  // The version on the buttons, and the button itself: the build writes the current version and the Mac and Linux files,
  // whose names never change; the page asks GitHub for the latest release and points the button at this system's own
  // installer. The Windows installer's name carries the version, so until GitHub answers its button opens the release.
  var ua = navigator.userAgent, os = /Mac/.test(ua) ? 'mac' : (/Linux|X11/.test(ua) && !/Android/.test(ua)) ? 'linux' : 'win';
  var PICK = { win: function (n) { return /\.exe$/i.test(n); }, mac: function (n) { return /\.dmg$/i.test(n); }, linux: function (n) { return /\.AppImage$/i.test(n); } };
  var LATEST = 'https://github.com/Hinnful/Evermist/releases/latest/download/';
  function point(url) { document.querySelectorAll('a.dl').forEach(function (a) { a.href = url; }); }
  if (os === 'mac') point(LATEST + 'Evermist.dmg'); else if (os === 'linux') point(LATEST + 'Evermist.AppImage');
  fetch('https://api.github.com/repos/Hinnful/Evermist/releases/latest').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j) return;
    var m = /(\d+)\.(\d+)/.exec(j.tag_name || '');
    if (m) document.querySelectorAll('[data-ver]').forEach(function (e) { e.textContent = m[1] + '.' + m[2]; });
    var file = (j.assets || []).filter(function (a) { return PICK[os](a.name); })[0];
    if (file) point(file.browser_download_url);
  }).catch(function () {});
})();
