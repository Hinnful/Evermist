// g10-play.js - the visitor on the fogged page, round 10. Scrolling clears each section as it comes into view;
// a click clears a section early, a drag brushes the fog anywhere. Four potions of the app's fog themes hide in the
// fog beside the sections, where only the brush reaches: one found is poured at once, and the shelf keeps it.
function playSite10() {
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-room]').forEach(function (el, i) { if (!el.id) el.id = 'room-' + i; });
  var fog = window._fog = (window.FOG_FACTORY || pageFog10)();
  var roomEls = [].slice.call(document.querySelectorAll('[data-room]'));
  var dock = document.querySelector('.dock'), sw = dock.querySelector('.switch'), lbl = sw.querySelector('.lbl'), shelf = dock.querySelector('.shelf');
  // On a phone the dock folds under the chevron in the corner; its badge counts the potions found.
  var chev = dock.querySelector('.chev'), badge = chev.querySelector('i');
  dock.classList.add('shut');
  chev.onclick = function () { var open = dock.classList.toggle('shut') === false; chev.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  var ring = document.querySelector('.ring'), chip = document.querySelector('.chip'), bubble = document.querySelector('.bubble');
  var down = null, prev = null, drag = false, swallow = false, brushed = false, lastE = null, mx = -1e4, my = -1e4;
  // The Russian page reads its own words from here; the theme names are the app's own.
  var RU = document.documentElement.lang === 'ru';
  var KEY = 'evermist-site-potions', LABEL = RU ? { ice: 'Лёд', fire: 'Огонь', toxic: 'Яд', blood: 'Кровь' } : { ice: 'Ice', fire: 'Fire', toxic: 'Toxic', blood: 'Blood' };
  var got = {}, theme = 'default';
  try { got = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) {} }

  // ─── Scrolling clears a section once its top passes the lower third of the screen.
  function scrolled() {
    var line = innerHeight * .7;
    roomEls.forEach(function (el) { var b = el.getBoundingClientRect(); if (b.top < line && b.bottom > 0) { var o = fog.room(el.id); if (o && fog.fogged(o)) fog.reveal(o); } });
  }
  addEventListener('scroll', scrolled, { passive: true });
  setTimeout(scrolled, 400);

  function pt(e) { return [e.clientX + scrollX, e.clientY + scrollY]; }
  function onUI(e) { return e.target.closest && e.target.closest('.dock,.looks,.types,.opts,.bubble'); }
  function target(p) {
    var r = fog.roomAt(p[0], p[1]);
    if (r && fog.fogged(r)) return { room: r };
    return fog.fogAt(p[0], p[1]) > .45 ? { fog: true } : null;
  }
  function centre(el) { var b = el.getBoundingClientRect(); return [b.left + b.width / 2 + scrollX, b.top + b.height / 2 + scrollY]; }
  function clearAt(el) { var c = centre(el); return fog.fogAt(c[0], c[1]) < .5; }
  function lootAt(e) { var v = e.target.closest && e.target.closest('.vial'); return v && !v.hidden && clearAt(v) ? v : null; }

  // ─── The brush and the click
  var BR = 64;
  (function () { var d = Math.round(BR * 1.6); ring.style.width = ring.style.height = d + 'px'; ring.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px'; })();
  function show(e, t) {
    lastE = e; mx = e.clientX + scrollX; my = e.clientY + scrollY;
    var v = !t && lootAt(e), dragging = down && drag;
    ring.classList.toggle('on', !onUI(e)); ring.classList.toggle('brushing', !!dragging);
    ring.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
    document.documentElement.style.cursor = (v || (t && t.room)) && !dragging ? 'pointer' : '';
    var txt = dragging || onUI(e) ? '' : v ? (RU ? '<b>Клик</b> - выпить зелье' : '<b>Click</b> to drink the potion') : t && t.room ? (RU ? '<b>Клик</b> - открыть комнату' : '<b>Click</b> to clear it') : t ? (brushed ? '' : RU ? '<b>Потянуть</b> - стереть туман' : '<b>Drag</b> to brush the fog away') : '';
    if (txt) chip.innerHTML = txt;
    chip.classList.toggle('on', !!txt);
    chip.style.transform = 'translate(' + (e.clientX + BR * .9) + 'px,' + (e.clientY + 30) + 'px)';
  }
  addEventListener('dragstart', function (e) { e.preventDefault(); }, true);
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0 || onUI(e)) return;
    down = [e.clientX, e.clientY]; prev = pt(e); drag = false;
    if (target(prev)) e.preventDefault();
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var p = pt(e);
    if (down) { if (!drag && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { drag = true; brushed = true; } if (drag) { fog.stroke(prev, p, BR); prev = p; } }
    var t = down && drag ? null : target(p); fog.setHover(t && t.room || null); show(e, t);
  });
  addEventListener('pointerup', function (e) {
    if (!down) return; var p = pt(e);
    if (!drag) { var t = target(p); if (t && t.room) { fog.reveal(t.room); swallow = true; } else if (t) { fog.dab(p[0], p[1], BR * .8); swallow = true; } }
    else swallow = true;
    down = null; drag = false; show(e, target(p));
  });
  // On a phone a finger held still on the fog becomes the brush: it wipes where it rests and follows the finger
  // until it lifts, and the page does not scroll meanwhile. A finger that moves first scrolls the page as usual.
  // Held still, the clear circle keeps growing around the finger, with a buzz each time it grows a step.
  var hold = null, holdEnd = 0, root = document.documentElement;
  var GROW_MS = 2600, R0 = BR * .7, R1 = BR * 3.2, STEPS = 6;
  function buzz(ms) { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); }
  function grow() {
    if (!hold || !hold.on) return;
    var k = Math.min(1, (performance.now() - hold.still) / GROW_MS), r = R0 + (R1 - R0) * k * (2 - k), step = Math.floor(k * STEPS);
    var q = [hold.cx + scrollX, hold.cy + scrollY]; fog.dab(q[0], q[1], r);
    var d = Math.round(r * 2); ring.style.width = ring.style.height = d + 'px'; ring.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
    if (step > hold.step) { hold.step = step; buzz(28); }
    if (k < 1) hold.raf = requestAnimationFrame(grow);
  }
  function ringSize(r) { var d = Math.round(r * 2); ring.style.width = ring.style.height = d + 'px'; ring.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px'; }
  function holdOff() {
    if (!hold) return; clearTimeout(hold.timer); cancelAnimationFrame(hold.raf);
    if (hold.on) { holdEnd = performance.now(); root.classList.remove('brushing'); ring.classList.remove('on', 'brushing'); ringSize(BR * .8); }
    hold = null;
  }
  document.addEventListener('touchstart', function (e) {
    holdOff();
    if (e.touches.length !== 1 || onUI(e)) return;
    var t = e.touches[0], p = [t.clientX + scrollX, t.clientY + scrollY];
    if (!target(p)) return;
    hold = { x: t.clientX, y: t.clientY, cx: t.clientX, cy: t.clientY, on: false, timer: setTimeout(function () {
      if (!hold) return;
      hold.on = true; brushed = true; root.classList.add('brushing'); hideTouchHint();
      hold.p = [hold.cx + scrollX, hold.cy + scrollY]; hold.still = performance.now(); hold.step = 0;
      ring.style.transform = 'translate(' + hold.cx + 'px,' + hold.cy + 'px)'; ring.classList.add('on', 'brushing');
      buzz(45); grow();
    }, 380) };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!hold) return;
    var t = e.touches[0]; hold.cx = t.clientX; hold.cy = t.clientY;
    if (!hold.on) { if (Math.hypot(t.clientX - hold.x, t.clientY - hold.y) > 10) holdOff(); return; }
    e.preventDefault();
    var p = [t.clientX + scrollX, t.clientY + scrollY], moved = Math.hypot(p[0] - hold.p[0], p[1] - hold.p[1]);
    if (moved < 2) return;
    // A moving finger brushes; once it rests again the circle starts growing anew from the brush's size.
    cancelAnimationFrame(hold.raf); fog.stroke(hold.p, p, BR); hold.p = p; ringSize(BR * .8);
    hold.still = performance.now(); hold.step = 0; clearTimeout(hold.rest); hold.rest = setTimeout(function () { if (hold && hold.on) grow(); }, 180);
    ring.style.transform = 'translate(' + t.clientX + 'px,' + t.clientY + 'px)';
  }, { passive: false });
  document.addEventListener('touchend', holdOff); document.addEventListener('touchcancel', holdOff);
  document.addEventListener('contextmenu', function (e) { if (hold || performance.now() - holdEnd < 600) e.preventDefault(); });

  // On a touch screen a pill at the bottom says the fog clears under a held finger, until the first hold.
  var touchHint = null;
  function hideTouchHint() { if (touchHint) { touchHint.classList.remove('on'); } }
  if (matchMedia('(pointer:coarse)').matches) {
    touchHint = document.createElement('div'); touchHint.className = 'touchhint'; touchHint.setAttribute('aria-hidden', 'true');
    touchHint.innerHTML = RU ? '<b>Удержать палец</b> на тумане - развеять его' : '<b>Hold a finger</b> on the fog to clear it';
    document.body.appendChild(touchHint);
    var hintCheck = function () {
      if (brushed || fog.isClear()) { hideTouchHint(); return; }
      // Only while fog lies right under the pill, so it never sits on a cleared picture.
      var on = [.3, .5, .7].every(function (g) { return fog.fogAt(innerWidth * g + scrollX, innerHeight * .9 + scrollY) > .45; });
      touchHint.classList.toggle('on', on);
    };
    setTimeout(hintCheck, 1500); addEventListener('scroll', function () { if (!brushed) hintCheck(); }, { passive: true });
  }

  // A click in fog never reaches what is under it. On a phone, a tap clears a section or wipes a patch.
  document.addEventListener('click', function (e) {
    if (onUI(e)) return;
    if (performance.now() - holdEnd < 500) { e.preventDefault(); e.stopPropagation(); return; }
    if (swallow) { swallow = false; if (!lootAt(e)) { e.preventDefault(); e.stopPropagation(); return; } }
    var p = pt(e), t = target(p); if (!t) return;
    e.preventDefault(); e.stopPropagation(); if (t.room) fog.reveal(t.room); else fog.dab(p[0], p[1], BR);
  }, true);
  document.documentElement.addEventListener('mouseleave', function () { mx = my = -1e4; ring.classList.remove('on'); chip.classList.remove('on'); fog.setHover(null); });
  addEventListener('scroll', function () { chip.classList.remove('on'); });

  sw.onclick = function () { if (fog.isClear()) fog.hideAll(); else fog.revealAll(); sync(); };
  function sync() { var act = fog.isClear() ? 'hide' : 'reveal'; sw.dataset.act = act; lbl.textContent = act === 'hide' ? (RU ? 'Скрыть всё' : 'Hide all') : (RU ? 'Открыть всё' : 'Reveal all'); sw.setAttribute('aria-label', lbl.textContent); }
  sync();

  // ─── The bubble: what a found potion did, pointing at its new place on the shelf
  var bubbleTimer = 0, LINE = RU ? {
    ice: 'Туман покрывается инеем, как тема «Лёд» в приложении.', fire: 'Туман тлеет, как тема «Огонь» в приложении.',
    toxic: 'Туман становится ядовито-зелёным, как тема «Яд» в приложении.', blood: 'Туман наливается кровью, как тема «Кровь» в приложении.' } : {
    ice: 'The fog turns to frost, like the app\'s Ice theme.', fire: 'The fog smoulders, like the app\'s Fire theme.',
    toxic: 'The fog turns sickly green, like the app\'s Toxic theme.', blood: 'The fog runs red, like the app\'s Blood theme.' };
  function tell(k) {
    var n = Object.keys(got).length, slot = shelf.querySelector('[data-k=' + k + ']').getBoundingClientRect();
    bubble.querySelector('.pic').innerHTML = potionSVG(k);
    bubble.querySelector('b').textContent = RU ? 'Зелье «' + LABEL[k] + '»' : 'The ' + LABEL[k] + ' potion';
    bubble.querySelector('small').textContent = RU
      ? LINE[k] + ' Зелье стоит на полке, клик по нему выливает его снова. ' + (n < 4 ? 'Ещё ' + (4 - n) + (n === 3 ? ' прячется' : ' прячутся') + ' в тумане' : 'Все зелья найдены')
      : LINE[k] + ' It waits on your shelf: click it to pour it again. ' + (n < 4 ? (4 - n) + (n === 3 ? ' more hides' : ' more hide') + ' in the fog' : 'You found them all');
    var w = bubble.offsetWidth, right = Math.max(16, innerWidth - slot.right - 40), left = innerWidth - right - w;
    bubble.style.right = right + 'px';
    bubble.style.setProperty('--tx', Math.max(20, Math.min(w - 20, slot.left + slot.width / 2 - left)) + 'px');
    bubble.classList.add('on');
    clearTimeout(bubbleTimer); bubbleTimer = setTimeout(function () { bubble.classList.remove('on'); }, 6500);
  }
  bubble.querySelector('.x').onclick = function () { bubble.classList.remove('on'); };

  // ─── Potions: found, drunk at once, kept on the shelf to pour again
  var loots = [].slice.call(document.querySelectorAll('.vial'));
  loots.forEach(function (v) { v.innerHTML = potionSVG(v.dataset.vial); });
  shelf.querySelectorAll('button').forEach(function (b) { b.innerHTML = potionSVG(b.dataset.k); });
  // A pour spreads the new fog from where it was poured: the bottle found, or its place on the shelf. A theme still
  // building keeps its bottle on the shelf grey and dim, with colour rising in it, and pours from there once ready;
  // dimmed and still, it does not ask to be clicked.
  function pour(k, from) {
    var b = k === 'default' ? null : shelf.querySelector('[data-k=' + k + ']'), wait = b && !fog.themeReady(k), t0 = performance.now();
    theme = k;
    if (wait) brew(b, true);
    fog.setTheme(k, wait ? function () { return performance.now() - t0 > 900 && b.offsetWidth ? centre(b) : from; } : from, function () { if (wait) brew(b, false); refreshShelf(); });
    refreshShelf();
    if (k !== 'default') showTheme(k);
  }
  function brew(b, on) {
    var f = b.querySelector('.fill');
    if (on) {
      if (!f) { f = document.createElement('span'); f.className = 'fill'; f.innerHTML = b.querySelector('svg').outerHTML; b.appendChild(f); }
      b.classList.add('brew');
      return;
    }
    if (!b.classList.contains('brew')) return;
    b.classList.remove('brew'); b.classList.add('brewed');
    setTimeout(function () { b.classList.remove('brewed'); if (f) f.remove(); refreshShelf(); }, 400);
  }
  loots.forEach(function (v) {
    if (got[v.dataset.vial]) v.hidden = true;
    v.addEventListener('click', function (e) {
      if (!clearAt(v)) return;
      e.preventDefault(); e.stopPropagation();
      var k = v.dataset.vial; got[k] = true; save();
      var slot = shelf.querySelector('[data-k=' + k + ']');
      fly(v.querySelector('svg'), slot.offsetWidth ? slot : chev, function () { refreshShelf(); tell(k); });
      v.hidden = true; pour(k, centre(v));
    });
  });
  // Each potion sits where the fog stays deepest once every section is open, the nearest such spot beside its
  // section's text: off the reading line, so only the brush finds it, and never lost at the edge of a wide screen.
  function hide() {
    loots.forEach(function (v) {
      var sec = v.parentElement, sb = sec.getBoundingClientRect(), top = sb.top + scrollY, w = v.offsetWidth, h = v.offsetHeight;
      var right = v.dataset.side === 'right', best = null, tb = (sec.querySelector('[data-room]') || sec).getBoundingClientRect();
      var lo = 30 + w / 2, hi = innerWidth - 30 - w / 2;
      for (var y = top - 140; y <= top + sb.height + 140; y += 12) {
        // Outward from the text, the first spot in full fog is this row's best; on a phone every step lands on the
        // screen's edge, so a repeated spot is skipped, or the search stalls the page's start.
        for (var k = 0, px = null; k < 16; k++) {
          var x = Math.max(lo, Math.min(hi, right ? tb.right + w / 2 + k * 30 : tb.left - w / 2 - k * 30)), f = 1;
          if (x === px) continue; px = x;
          [[0, 0], [-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].forEach(function (d) { f = Math.min(f, fog.deepFog(x + d[0], y + d[1])); });
          var score = f * 10 - k * .01 - Math.abs(y - (top + sb.height / 2)) / 1e5;
          if (!best || score > best.s) best = { s: score, x: x, y: y };
          if (f >= 1) break;
        }
      }
      v.style.left = (best.x - w / 2 - sb.left) + 'px'; v.style.top = (best.y - h / 2 - top) + 'px'; v.style.right = v.style.bottom = 'auto';
      v.dataset.depth = (best.s / 10).toFixed(2);
    });
  }
  fog.onMeasure = hide; hide();
  function refreshShelf() {
    var n = Object.keys(got).length; badge.innerHTML = n ? '<span>' + n + '</span>' : '';
    shelf.querySelectorAll('button').forEach(function (b) {
      var k = b.dataset.k, has = !!got[k];
      b.classList.toggle('got', has); b.classList.toggle('on', has && theme === k);
      if (RU) {
        b.setAttribute('aria-label', 'Зелье «' + LABEL[k] + '»' + (has ? (theme === k ? ', вылито: клик возвращает обычный туман' : ': клик выливает его') : ', ещё не найдено'));
        b.title = has ? (theme === k ? 'Вернуть обычный туман' : 'Вылить зелье «' + LABEL[k] + '»') : 'Ещё не найдено. Оно прячется в тумане';
      } else {
        b.setAttribute('aria-label', LABEL[k] + ' potion' + (has ? (theme === k ? ', poured: click for the usual fog' : ': click to pour it') : ', not found yet'));
        b.title = has ? (theme === k ? 'Back to the usual fog' : 'Pour the ' + LABEL[k] + ' potion') : 'Not found yet. It hides in the fog';
      }
      if (b.classList.contains('brew')) { b.title = RU ? 'Зелье готовится' : 'The potion is brewing'; b.setAttribute('aria-label', (RU ? 'Зелье «' + LABEL[k] + '» готовится' : LABEL[k] + ' potion, brewing')); }
    });
  }
  shelf.querySelectorAll('button').forEach(function (b) { b.onclick = function () { var k = b.dataset.k; if (!got[k] || b.classList.contains('brew')) return; pour(theme === k ? 'default' : k, centre(b)); }; });
  refreshShelf();

  // ─── The fog themes row: the buttons switch its TV picture
  var swapImg = document.querySelector('.swap img'), themeBtns = [].slice.call(document.querySelectorAll('.themes button'));
  var NAME = RU ? { default: 'Стандартный', ice: 'Лёд', fire: 'Огонь', toxic: 'Яд', blood: 'Кровь' } : { default: 'Default', ice: 'Ice', fire: 'Fire', toxic: 'Toxic', blood: 'Blood' };
  function showTheme(k) {
    themeBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.theme === k ? 'true' : 'false'); });
    // The new picture fades in over the old one every time, cached or not: a cached picture loads within the
    // same frame, so dimming the old one and restoring it on load never painted.
    var url = 'img/r17/tv-' + k + '.jpg', my = ++swapSeq, alt = RU ? 'ТВ в теме тумана «' + NAME[k] + '»' : 'The TV in the ' + NAME[k] + ' fog theme';
    var top = new Image(); top.className = 'swap-next'; top.alt = ''; top.src = url;
    var ir = swapImg.getBoundingClientRect(), pr = swapImg.parentNode.getBoundingClientRect(), pc = swapImg.parentNode.clientLeft;
    top.style.cssText = 'left:' + (ir.left - pr.left - pc) + 'px;top:' + (ir.top - pr.top - swapImg.parentNode.clientTop) + 'px;width:' + ir.width + 'px;height:' + ir.height + 'px';
    (top.decode ? top.decode() : Promise.resolve()).catch(function () {}).then(function () {
      swapImg.parentNode.appendChild(top);
      top.getBoundingClientRect();
      top.classList.add('in');
      setTimeout(function () {
        if (my === swapSeq) {
          swapImg.src = url; swapImg.alt = alt;
          [].slice.call(swapImg.parentNode.querySelectorAll('.swap-next')).forEach(function (n) { n.remove(); });
        } else top.remove();
      }, 650);
    });
  }
  var swapSeq = 0;
  themeBtns.forEach(function (b) { b.addEventListener('click', function () { showTheme(b.dataset.theme); }); });
  // The other themes' pictures load once the row nears the screen, so a phone that never gets there never pays for them.
  var themeIO = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return; themeIO.disconnect();
    ['ice', 'fire', 'toxic', 'blood'].forEach(function (k) { new Image().src = 'img/r17/tv-' + k + '.jpg'; });
  }, { rootMargin: '800px 0px' });
  themeIO.observe(swapImg);

  // ─── A glint over a potion still in the fog, only while the pointer is within reach of it
  fog.onOverlay = function (g, now) {
    var drew = false, sx = scrollX, sy = scrollY;
    loots.forEach(function (v, i) {
      if (v.hidden) return;
      var c = centre(v), x = c[0] - sx, y = c[1] - sy;
      if (y < -80 || y > innerHeight + 80 || Math.hypot(mx - c[0], my - c[1]) > 170 || fog.fogAt(c[0], c[1]) < .3) return;
      drew = true;
      var ph = ((now / 1000 + i * .83) % 2.2) / .7;
      if (ph < 1 && !still) {
        var col = getComputedStyle(v).getPropertyValue('--glow') || 'rgba(242,196,109,.9)', k = Math.sin(ph * Math.PI), R = 13 * k;
        g.save(); g.translate(x, y); g.rotate(ph * .8); g.globalCompositeOperation = 'lighter'; g.fillStyle = col; g.globalAlpha = .8;
        g.beginPath(); g.moveTo(0, -R); g.lineTo(R * .18, -R * .18); g.lineTo(R, 0); g.lineTo(R * .18, R * .18); g.lineTo(0, R); g.lineTo(-R * .18, R * .18); g.lineTo(-R, 0); g.lineTo(-R * .18, -R * .18); g.closePath(); g.fill(); g.restore();
      }
    });
    return drew;
  };

  // ─── The feature showcase: a line and its picture are one choice. It steps on by itself while on screen,
  // stops for good once the visitor picks, and the gold marker slides to the line in use.
  var tabs = [].slice.call(document.querySelectorAll('.tab')), shots = [].slice.call(document.querySelectorAll('.frame img, .frame video'));
  var ind = document.querySelector('.ind'), cur = 0, auto = true, seen = false, t0 = 0, STEP = 6500;
  function place() { var t = tabs[cur]; ind.style.top = t.offsetTop + 'px'; ind.style.height = t.offsetHeight + 'px'; }
  function pick(i, byHand) {
    if (byHand) auto = false;
    cur = (i + tabs.length) % tabs.length; t0 = performance.now();
    tabs.forEach(function (t, j) { t.setAttribute('aria-selected', j === cur ? 'true' : 'false'); t.tabIndex = j === cur ? 0 : -1; t.querySelector('.prog i').style.width = '0'; });
    shots.forEach(function (im, j) { im.classList.toggle('on', j === cur); });
    place(); carousel();
  }
  // On a phone the lines give way to a carousel: the picked line's name above the picture, arrows on its sides,
  // dots under it, and a sideways swipe.
  var stage = document.querySelector('.stage'), ftitle = document.createElement('div'), fdots = document.createElement('div');
  ftitle.className = 'ftitle'; fdots.className = 'fdots';
  document.querySelector('.tabs').after(ftitle); stage.after(fdots);
  var ARROW = { prev: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6' };
  [['prev', -1, RU ? 'Предыдущая' : 'Previous'], ['next', 1, RU ? 'Следующая' : 'Next']].forEach(function (a) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'farrow ' + a[0]; b.setAttribute('aria-label', a[2]);
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + ARROW[a[0]] + '"/></svg>';
    b.onclick = function () { pick(cur + a[1], true); }; stage.appendChild(b);
  });
  tabs.forEach(function (t, i) {
    var d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', t.querySelector('b').textContent);
    d.onclick = function () { pick(i, true); }; fdots.appendChild(d);
  });
  function carousel() {
    var t = tabs[cur]; ftitle.innerHTML = '<span class="ic">' + t.querySelector('.ic').innerHTML + '</span><b></b>';
    ftitle.querySelector('b').textContent = t.querySelector('b').textContent;
    [].forEach.call(fdots.children, function (d, j) { d.setAttribute('aria-current', j === cur ? 'true' : 'false'); });
  }
  // The name keeps the height of the longest, which may take two lines, so the picture never shifts.
  function titleFit() {
    var keep = cur, h = 0; ftitle.style.minHeight = '';
    tabs.forEach(function (t, j) { cur = j; carousel(); h = Math.max(h, ftitle.getBoundingClientRect().height); });
    cur = keep; carousel(); ftitle.style.minHeight = h + 'px';
  }
  addEventListener('resize', titleFit); if (document.fonts) document.fonts.ready.then(titleFit);
  var swipe = null;
  stage.addEventListener('touchstart', function (e) { var t = e.touches[0]; swipe = e.touches.length === 1 ? [t.clientX, t.clientY] : null; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!swipe) return; var t = e.changedTouches[0], dx = t.clientX - swipe[0], dy = t.clientY - swipe[1]; swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) pick(cur + (dx < 0 ? 1 : -1), true);
  }, { passive: true });
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(i, true); });
    t.addEventListener('keydown', function (e) { var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pick(cur + d, true); tabs[cur].focus(); } });
  });
  // The marker follows the line as its text unfolds.
  new ResizeObserver(place).observe(document.querySelector('.tabs'));
  tabs.forEach(function (t) { new ResizeObserver(place).observe(t); });
  var showEl = document.querySelector('.show'), hovering = false;
  showEl.addEventListener('pointerenter', function () { hovering = true; }); showEl.addEventListener('pointerleave', function () { hovering = false; t0 = performance.now() - (parseFloat(tabs[cur].querySelector('.prog i').style.width) || 0) / 100 * STEP; });
  new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) t0 = performance.now(); }, { threshold: .4 }).observe(showEl);
  (function tick(now) {
    var bar = tabs[cur].querySelector('.prog i');
    if (!auto) bar.style.width = '100%';
    else if (seen && !hovering && !still) { var k = (now - t0) / STEP; bar.style.width = Math.min(100, k * 100) + '%'; if (k >= 1) pick(cur + 1); }
    requestAnimationFrame(tick);
  })(performance.now());
  pick(0); titleFit();
  window.showPick = pick; // a board drives the showcase from the scroll

  // ─── The questions fold open and shut, each on its own.
  function fold(q, on) { q.classList.toggle('open', on); q.querySelector('button').setAttribute('aria-expanded', on ? 'true' : 'false'); }
  document.querySelectorAll('.qa button').forEach(function (b) {
    b.addEventListener('click', function () { fold(b.parentElement, !b.parentElement.classList.contains('open')); });
  });
  // The whole card lights while a finger or the mouse presses it, and goes dark if the press turns into a scroll.
  document.querySelectorAll('.qa').forEach(function (q) {
    q.addEventListener('pointerdown', function () { q.classList.add('press'); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { q.addEventListener(t, function () { q.classList.remove('press'); }); });
  });
  // An open answer shuts on a click anywhere in it except a link.
  document.querySelectorAll('.qa .ans').forEach(function (a) {
    a.addEventListener('click', function (e) { if (a.parentElement.classList.contains('open') && !e.target.closest('a')) fold(a.parentElement, false); });
  });

  // The clip plays only while on screen.
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var p = e.target.play(); if (p) p.catch(function () {}); } else e.target.pause(); }); });
  document.querySelectorAll('video').forEach(function (v) { io.observe(v); });

  function fly(src, to, done) {
    var b = src.getBoundingClientRect(), r = to.getBoundingClientRect(), c = src.cloneNode(true);
    c.style.cssText = 'position:fixed;z-index:40;left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px;pointer-events:none;transition:transform .9s cubic-bezier(.5,-.3,.3,1),opacity .9s';
    document.body.appendChild(c);
    requestAnimationFrame(function () { requestAnimationFrame(function () { c.style.transform = 'translate(' + (r.left + r.width / 2 - b.left - b.width / 2) + 'px,' + (r.top + r.height / 2 - b.top - b.height / 2) + 'px) scale(.6)'; c.style.opacity = '.4'; }); });
    setTimeout(function () { c.remove(); shelf.classList.remove('pop'); void shelf.offsetWidth; shelf.classList.add('pop'); if (done) done(); }, 950);
  }
}
