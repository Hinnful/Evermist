// sf-splash.js - the splash over the home page until its fog draws: a still frame of the page's own fog with the logo
// and a loading bar, then the still fog melts away in patches onto the live page. A finished page looked better than
// one whose fog arrived seconds after its text on a weak laptop. The bar follows the fog's start marks (sf-app.js)
// and holds short of its end until the first frame; the 8-second fallback that shows the page without fog ends it
// too. The melt is 2D canvas over a coarse noise field: a second WebGL context would cost a weak laptop its set-up.
(function () {
  var sp = document.getElementById('splash'); if (!sp) return;
  var bar = sp.querySelector('.bar i'), mid = sp.querySelector('.mid'), cv = sp.querySelector('canvas'), html = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, MELT = 1800, SRC = 'img/bg/fog-still.jpg';
  var STEPS = { 'early-context': .2, script: .35, context: .4, compiling: .45, clouds: .55 }, p = .06, last = performance.now(), from = 0, at = 0;
  function seen(n) { return !!(performance.getEntriesByName && performance.getEntriesByName('fog:' + n).length); }
  function mark(n) { if (performance.mark) performance.mark('splash:' + n); }
  // The bar moves eight times a second, by a transform the compositor eases: a frame drawn for it every 16 ms took
  // processor time from the fog's own build on a machine that draws in software. A browser without WebGL never gets
  // a fog, so the page is shown as soon as the head's early context says so.
  function tick() {
    var t = performance.now(), dt = Math.min(.25, Math.max(0, t - last) / 1000), floor = p; last = t;
    var nogl = window.FOG_GL && !window.FOG_GL[1];
    if (nogl) html.classList.remove('fog-boot');
    var ready = !html.classList.contains('fog-boot');
    for (var k in STEPS) if (seen(k)) floor = Math.max(floor, STEPS[k]);
    // Once the fog draws, the bar runs out in 150 ms of real time: a weak laptop draws few frames right then.
    if (ready && !at) { at = t; from = p; }
    p = at ? from + (1 - from) * Math.min(1, (t - at) / 150) : Math.max(floor, p + (.9 - p) * dt * .35);
    bar.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    if (at && t - at >= 150) { setTimeout(melt, 150); return; }
    setTimeout(tick, at ? 50 : 125);
  }
  function done() { sp.remove(); mark('gone'); }
  function fade(ms) { sp.style.transition = 'opacity ' + ms + 'ms'; sp.style.opacity = 0; setTimeout(done, ms + 20); }

  // The melt field, one value per coarse cell: where the fog thins first. The hash is wrapped to small whole numbers
  // like the page fog's own, so it is the same on every machine.
  function fr(v) { return v - Math.floor(v); }
  function h(x, y) { x = ((x % 64) + 64) % 64; y = ((y % 64) + 64) % 64;
    var a = fr(x * .1031), b = fr(y * .1031), c = a, d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += d; b += d; c += d; return fr((a + b) * c); }
  function n(x, y) { var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fy) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fy; }
  function fb(x, y) { var s = 0, a = .5; for (var i = 0; i < 5; i++) { s += a * n(x, y); var nx = 1.6 * x - 1.2 * y, ny = 1.2 * x + 1.6 * y; x = nx; y = ny; a *= .5; } return s; }

  function melt() {
    mid.style.opacity = 0;
    var g = cv.getContext('2d'), img = new Image();
    if (still || !g) { fade(still ? 300 : 600); return; }
    var FW = 320, FH = Math.max(1, Math.round(FW * innerHeight / innerWidth)), asp = innerWidth / innerHeight, f = new Float32Array(FW * FH);
    for (var y = 0; y < FH; y++) for (var x = 0; x < FW; x++) { var u = (x + .5) / FW * asp, v = (y + .5) / FH;
      f[y * FW + x] = fb(u * 2.6, v * 2.6) * .75 + fb(u * 7 + 3, v * 7 + 3) * .25; }
    var m = document.createElement('canvas'); m.width = FW; m.height = FH; var mg = m.getContext('2d'), md = mg.createImageData(FW, FH), t0 = 0;
    function frame(t) {
      t0 = t0 || t;
      var k = Math.min(1, (t - t0) / MELT), e = 1 - (1 - k) * (1 - k), th = e * 1.2 - .1, w = .12;
      for (var i = 0; i < f.length; i++) { var a = (f[i] - th + w) / (2 * w); a = a < 0 ? 0 : a > 1 ? 1 : a * a * (3 - 2 * a); md.data[i * 4 + 3] = a * 255; }
      mg.putImageData(md, 0, 0);
      var dpr = Math.min(devicePixelRatio || 1, 1.5), cw = Math.round(innerWidth * dpr), ch = Math.round(innerHeight * dpr);
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      // The still frame drawn as the CSS background was (cover, centred), then cut by the field.
      var s = Math.max(cw / img.width, ch / img.height);
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cw, ch);
      g.drawImage(img, (cw - img.width * s) / 2, (ch - img.height * s) / 2, img.width * s, img.height * s);
      g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true; g.drawImage(m, 0, 0, cw, ch);
      sp.classList.add('melt');
      if (k >= 1) { done(); return; }
      requestAnimationFrame(frame);
    }
    img.onload = function () { requestAnimationFrame(frame); };
    img.onerror = function () { fade(600); };
    img.src = SRC;
  }
  tick();
})();
