'use strict';
// chasm.js — the dark between the players' two maps: a gap in the page, embers drifting up through it, one fixed blue bleeding in over the
// edge of each map whatever its fog, and a faint seam of light. Its measures have no control over them.

const CHASM_REF_W = 1920, CHASM_WIDTH = 46;   // px of a screen that wide, and scaled from there
const CHASM_MOTES = 34;

// ⚠ THE GAP IS REAL, not painted over the pages: a band on top would cover map.
const _tvChasmWidth = () => Math.max(6, Math.round(CHASM_WIDTH * (innerWidth / CHASM_REF_W)));

// Drawn in `row` for as long as the page lives; share() answers the first page's part of the width.
function _tvChasm(row, share) {
  const { el, c } = _mapDrawOn(_mapCanvas()), ink = (tone, a) => _mapInk('chasm-' + tone, a);
  el.className = 'chasm';
  row.append(el);
  const motes = Array.from({ length: CHASM_MOTES }, () => ({ u: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.9, v: 0.012 + Math.random() * 0.03,
    a: 0.25 + Math.random() * 0.5, warm: Math.random() < 0.4 }));
  let last = 0;
  const draw = now => {
    requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000), dpr = Math.min(2, devicePixelRatio || 1);
    last = now;
    const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
    if (!w || !h) return;
    _mapFit(el, { w, h });
    const bw = _tvChasmWidth() * dpr, bx = Math.round(w * share() - bw / 2);
    c.clearRect(0, 0, w, h);

    const ground = c.createLinearGradient(bx - bw * 0.28, 0, bx + bw * 1.28, 0);
    for (const [at, tone, a] of [[0, 'glow', 0], [0.16, 'glow', 0.55], [0.40, 'deep', 1], [0.60, 'deep', 1], [0.84, 'glow', 0.55], [1, 'glow', 0]]) ground.addColorStop(at, ink(tone, a));
    c.fillStyle = ground;
    c.fillRect(bx - bw * 0.28, 0, bw * 1.56, h);
    c.fillStyle = ink('core', 1);
    c.fillRect(bx + bw * 0.30, 0, bw * 0.40, h);

    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      m.y -= m.v * dt;
      if (m.y < -0.04) { m.y = 1.04; m.u = Math.random(); }
      c.fillStyle = ink(m.warm ? 'ember' : 'dust', m.a * Math.min(1, Math.min(m.y, 1 - m.y) * 6));
      c.beginPath();
      c.arc(bx + m.u * bw, m.y * h, m.r * dpr, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = ink('seam', 0.34 + 0.22 * Math.sin(now / 2600));
    c.lineWidth = Math.max(1, bw * 0.045);
    c.beginPath();
    const cx = bx + bw / 2;
    for (let y = 0; y <= h; y += 6) {
      const x = cx + Math.sin(y / 90 + now / 3400) * bw * 0.13 + Math.sin(y / 31 - now / 5200) * bw * 0.05;
      if (y === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  };
  requestAnimationFrame(draw);
}
