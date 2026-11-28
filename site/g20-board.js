// g20-board.js - the round 13 board's switch: hero, background and illustrations, each A, B or C, kept per viewer.
(function () {
  var KEY = 'ev-board-20', st = { h: 'A', b: 'A', i: 'A' };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  // The main page has no switch: it takes its fixed picks from window.SITE_LOOK.
  var html = document.documentElement, panel = document.querySelector('.opts'), why = panel && panel.querySelector('.why');
  if (!panel) st = window.SITE_LOOK || st;
  var WHY = {
    h: { A: 'Hero A: the TV clip beside the words, as Encounter+ and Table Slayer show the product first.', B: 'Hero B: centred words, the clip filling the lower half of the first screen, like Encounter+\'s big device frame.', C: 'Hero C: the clip fills the screen behind the words, as Arkenforge\'s video does. The most atmosphere, the least clear.' },
    b: { A: 'Background A: a faint battle grid, one square per inch, so the page reads as a battle map.', B: 'Background B: faint contour lines, like an old map.', C: 'Background C: a dim night sky with a few stars.' },
    i: { A: 'Illustrations A: the app\'s own crystal companion beside each section, blinking and bobbing. A character carries the brand, as 6 of 13 rivals do.', B: 'Illustrations B: small ink drawings in navy and gold.', C: 'Illustrations C: round views into a real map, framed in gold.' }
  };

  // ─── Backgrounds B and C: one tile each, drawn once
  function tile(kind) {
    var S = kind === 'b' ? 640 : 512, c = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d');
    if (kind === 'b') {
      var N = 64, grid = [], r = []; for (var k = 0; k < 4; k++) { var a = []; var n = [5, 9, 17, 33][k]; for (var q = 0; q < n * n; q++) a.push(Math.random()); r.push({ a: a, n: n }); }
      function nz(x, y) { var v = 0, w = .5; r.forEach(function (L) { var X = x * L.n, Y = y * L.n, x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        var A = function (i, j) { return L.a[((j % L.n) + L.n) % L.n * L.n + ((i % L.n) + L.n) % L.n]; };
        v += w * ((A(x0, y0) * (1 - fx) + A(x0 + 1, y0) * fx) * (1 - fy) + (A(x0, y0 + 1) * (1 - fx) + A(x0 + 1, y0 + 1) * fx) * fy); w *= .5; }); return v; }
      for (var y = 0; y <= N; y++) { grid.push([]); for (var x = 0; x <= N; x++) grid[y].push(nz(x / N, y / N)); }
      var cell = S / N;
      [.3, .36, .42, .48, .54, .6, .66].forEach(function (lv, li) {
        g.strokeStyle = li % 3 === 0 ? 'rgba(233,194,122,.10)' : 'rgba(140,175,235,.07)'; g.lineWidth = li % 3 === 0 ? 1.3 : 1; g.beginPath();
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          var a = grid[y][x], b = grid[y][x + 1], c2 = grid[y + 1][x + 1], d = grid[y + 1][x], pts = [];
          function e(p, q, P, Q) { var t = (lv - p) / (q - p); pts.push([(P[0] + (Q[0] - P[0]) * t) * cell, (P[1] + (Q[1] - P[1]) * t) * cell]); }
          if ((a < lv) !== (b < lv)) e(a, b, [x, y], [x + 1, y]); if ((b < lv) !== (c2 < lv)) e(b, c2, [x + 1, y], [x + 1, y + 1]);
          if ((c2 < lv) !== (d < lv)) e(c2, d, [x + 1, y + 1], [x, y + 1]); if ((d < lv) !== (a < lv)) e(d, a, [x, y + 1], [x, y]);
          if (pts.length >= 2) { g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); }
          if (pts.length === 4) { g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); }
        }
        g.stroke();
      });
    } else {
      for (var s = 0; s < 140; s++) { var x = Math.random() * S, y = Math.random() * S, rr = Math.random() < .08 ? 1.4 : .7;
        g.fillStyle = 'rgba(220,230,255,' + (.15 + Math.random() * .35) + ')'; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
      // Stars only: lines in a repeating tile show the repeat.
    }
    return { url: 'url(' + c.toDataURL() + ')', size: S + 'px ' + S + 'px' };
  }
  var tiles = {};

  // ─── Illustrations
  var INK = {
    setup: '<svg viewBox="0 0 120 120"><defs><radialGradient id="lg"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".6" stop-color="#e98a2a" stop-opacity=".35"/><stop offset="1" stop-color="#13234a" stop-opacity="0"/></radialGradient></defs><circle cx="60" cy="66" r="42" fill="url(#lg)" opacity=".35"/><g fill="#13234a" stroke="#e9c27a" stroke-width="1.6" stroke-linejoin="round"><circle cx="60" cy="14" r="6" fill="none"/><path d="M44 30L60 20L76 30Z"/><rect x="40" y="30" width="40" height="7" rx="2"/><path d="M42 37H78L74 88H46Z" fill="url(#lg)"/><path d="M60 37V88M51 37L53 88M69 37L67 88" fill="none" stroke-width="1.1"/><rect x="38" y="88" width="44" height="8" rx="2"/><path d="M44 96L48 104H72L76 96" fill="none"/></g><path d="M60 52C55 60 55 68 60 72C65 68 65 60 60 52Z" fill="#fff1c4"/><path d="M48 25l6-3M66 22l6 3" stroke="#e9c27a" stroke-width="1" opacity=".6"/></svg>',
    prep: '<svg viewBox="0 0 120 120"><g fill="#13234a" stroke="#e9c27a" stroke-width="1.6" stroke-linejoin="round"><path d="M26 30H90V88Q90 96 82 96H26Z"/><rect x="20" y="24" width="76" height="10" rx="5"/><rect x="20" y="90" width="20" height="10" rx="5"/></g><path d="M34 46h42M34 54h38M34 62h42M34 70h28M34 78h34" stroke="#e9c27a" stroke-width="1" opacity=".55"/><g stroke="#e9c27a" stroke-width="1.5" stroke-linejoin="round" fill="#1d3263"><path d="M70 104L77 88C86 62 97 38 110 18C103 42 94 64 82 90Z"/></g><path d="M78 86L106 24M84 72l-7-3M89 60l-7-3M94 48l-7-3M99 36l-6-3M88 76l6 0M93 64l6 0M98 52l5 0" stroke="#e9c27a" stroke-width=".9" opacity=".7"/><path d="M70 104l-3 8" stroke="#e9c27a" stroke-width="1.6"/></svg>',
    fight: '<svg viewBox="0 0 120 120"><g fill="#1d3263" stroke="#e9c27a" stroke-width="1.5" stroke-linejoin="round"><path d="M26 102L96 22L100 26L30 106Z"/><path d="M94 102L24 22L20 26L90 106Z"/><path d="M18 94L34 110M102 94L86 110" stroke-width="3" stroke-linecap="round"/></g><g fill="#13234a" stroke="#e9c27a" stroke-width="1.6" stroke-linejoin="round"><path d="M60 30L88 40V64C88 82 74 94 60 100C46 94 32 82 32 64V40Z"/><path d="M60 38L82 46V64C82 78 72 87 60 92C48 87 38 78 38 64V46Z" fill="none" stroke-width="1" opacity=".6"/></g><path d="M60 50L70 56V68L60 76L50 68V56Z" fill="#3a6ad0" stroke="#cfe0ff" stroke-width="1.2"/><path d="M60 50V76M50 56L70 68" stroke="#cfe0ff" stroke-width=".8" opacity=".6"/></svg>',
    more: '<svg viewBox="0 0 120 120"><g fill="#13234a" stroke="#e9c27a" stroke-width="1.6" stroke-linejoin="round"><path d="M14 34L42 26L74 34L104 26V86L74 94L42 86L14 94Z"/></g><path d="M42 26V86M74 34V94" stroke="#e9c27a" stroke-width="1.1" opacity=".7"/><path d="M24 80C34 70 40 74 48 64S62 48 70 52S84 46 90 40" fill="none" stroke="#e9c27a" stroke-width="1.4" stroke-dasharray=".1 5" stroke-linecap="round"/><path d="M86 36l8 8M94 36l-8 8" stroke="#f0907a" stroke-width="2" stroke-linecap="round"/><g transform="translate(30 50)"><circle r="13" fill="#0d1a38" stroke="#e9c27a" stroke-width="1.4"/><path d="M0 -10L3 0L0 10L-3 0Z" fill="#e9c27a"/><path d="M0 -10L3 0L-3 0Z" fill="#f0907a"/></g></svg>',
    faq: '<svg viewBox="0 0 120 120"><g fill="#13234a" stroke="#e9c27a" stroke-width="1.6" stroke-linejoin="round"><path d="M60 12L102 36V84L60 108L18 84V36Z"/></g><g fill="none" stroke="#e9c27a" stroke-width="1.2" stroke-linejoin="round" opacity=".85"><path d="M60 34L84 76H36Z"/><path d="M60 34L60 12M60 34L18 36M60 34L102 36M84 76L102 36M84 76L102 84M84 76L60 108M36 76L18 36M36 76L18 84M36 76L60 108"/></g><path d="M60 34L84 76H36Z" fill="#1d3263"/><text x="60" y="66" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-weight="600" font-size="17" fill="#f3dcae">20</text></svg>'
  };
  var VIEW = { setup: 'dining', prep: 'parlour', fight: 'path', more: 'garden', faq: 'kitchen' };
  var crystals = [];
  function fill() {
    crystals = [];
    document.querySelectorAll('.ill').forEach(function (el) {
      var s = el.dataset.s; el.innerHTML = '';
      if (st.i === 'B') el.innerHTML = INK[s];
      else if (st.i === 'C') el.innerHTML = '<img src="img/r12/v-' + VIEW[s] + '.png" alt="">';
      else {
        var c = document.createElement('canvas'); el.appendChild(c); var d = Math.min(2, devicePixelRatio || 1);
        c.width = c.height = Math.round(el.offsetWidth * d) || 300;
        var cs = cmpCreate(); cmpEnter(cs); crystals.push({ c: c, g: c.getContext('2d'), s: cs, el: el, t: Math.random() * 10 });
      }
    });
  }
  // The crystal is the app's own (g-companion.js): it settles in place, blinks, and leans toward the pointer.
  var mx = innerWidth / 2, my = innerHeight / 2, last = performance.now();
  addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; });
  (function tick(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    crystals.forEach(function (k) {
      var b = k.el.getBoundingClientRect(); if (b.bottom < -50 || b.top > innerHeight + 50) return;
      var dx = (mx - (b.left + b.width / 2)) / innerWidth, dy = (my - (b.top + b.height / 2)) / innerHeight;
      cmpStep(k.s, dt, { cx: 48 + dx * 10, cy: 48 + dy * 10, kind: 'arrow', w: 96, h: 96, still: false });
      var W = k.c.width, sc = W / 22;
      k.g.setTransform(1, 0, 0, 1, 0, 0); k.g.clearRect(0, 0, W, W);
      k.g.setTransform(sc, 0, 0, sc, W / 2 - k.s.x * sc, W / 2 - k.s.y * sc);
      _cmpDraw(k.g, k.s);
    });
    requestAnimationFrame(tick);
  })(last);

  function apply() {
    ['h', 'b', 'i'].forEach(function (g) { ['A', 'B', 'C'].forEach(function (v) { html.classList.toggle(g + v, st[g] === v); }); });
    if (st.b !== 'A') { var k = st.b === 'B' ? 'b' : 'c'; tiles[k] = tiles[k] || tile(k); html.style.setProperty('--tile', tiles[k].url); html.style.setProperty('--tile-size', tiles[k].size); }
    fill();
    if (!panel) return;
    panel.querySelectorAll('[data-g]').forEach(function (b) { b.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', st[b.dataset.g] === x.dataset.v); }); });
    why.textContent = WHY.h[st.h] + ' ' + WHY.b[st.b] + ' ' + WHY.i[st.i];
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }
  if (!panel) { apply(); return; }
  panel.querySelectorAll('[data-g] button').forEach(function (x) { x.addEventListener('click', function () { st[x.parentElement.dataset.g] = x.dataset.v; apply(); }); });
  panel.querySelector('.hide').addEventListener('click', function () { panel.classList.toggle('min'); this.textContent = panel.classList.contains('min') ? '+' : '–'; });
  apply();
})();
