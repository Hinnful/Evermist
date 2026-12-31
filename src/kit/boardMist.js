'use strict';
// boardMist.js — the mist over a board (board.js): a veil and two drifting wisp textures that thin out inside its regions, with the
// picture's own colour coming back there. One svg, built once so the drift is never restarted; a drawing only swaps the shapes inside
// its masks.

const _MIST_CLEAR = 0.9;         // how much of the mist a region clears
const _MIST_INNER = 0.7;         // how much of the picture's own colour returns inside one
const _MIST_SOFT = 20;           // the soft edge of a region, as a blur's deviation
const _MIST_REACH = 1500;        // how far past what lies on the board the mist runs
const _MIST_TILE = 256;
const _MIST_HOLE = 280;          // the soft circle the flag thins the mist in, in the board's units

// Wrapped value noise, three octaves, as wisps of the colour `ink` on a clear ground: the texture tiles with no seam.
function _mistTile(seed, ink) {
  const c = document.createElement('canvas');
  c.width = c.height = _MIST_TILE;
  const g = c.getContext('2d'), im = g.createImageData(_MIST_TILE, _MIST_TILE);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = [8, 16, 32].map(n => ({ n, v: Array.from({ length: n * n }, rnd) }));
  const smooth = x => x * x * (3 - 2 * x);
  for (let y = 0; y < _MIST_TILE; y++) {
    for (let x = 0; x < _MIST_TILE; x++) {
      let v = 0, w = 0, amp = 1;
      for (const o of oct) {
        const fx = x / _MIST_TILE * o.n, fy = y / _MIST_TILE * o.n, ix = Math.floor(fx), iy = Math.floor(fy);
        const tx = smooth(fx - ix), ty = smooth(fy - iy);
        const at = (a, b) => o.v[(b % o.n) * o.n + (a % o.n)];
        const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx;
        const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
        v += (top + (bottom - top) * ty) * amp;
        w += amp;
        amp *= 0.5;
      }
      const a = Math.max(0, Math.min(1, (v / w - 0.42) * 2.2));
      im.data.set([...ink, Math.round(a * 120)], (y * _MIST_TILE + x) * 4);
    }
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL();
}

const _mistWisp = (id, seed, ink, side, to, secs) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${side}" height="${side}"><image href="${_mistTile(seed, ink)}" width="${side}" height="${side}" preserveAspectRatio="none"/>`
  + `<animateTransform attributeName="patternTransform" type="translate" from="0 0" to="${to}" dur="${secs}s" repeatCount="indefinite"/></pattern>`;
// In a mask what is `.shown` lets the thing through and what is `.cut` keeps it out.
const _mistHtml = ink => '<defs>' + _mistWisp('board-wisp-a', 12345, ink, 1100, '1100 0', 80) + _mistWisp('board-wisp-b', 777, ink, 700, '-700 700', 110)
  + '<radialGradient id="board-hole"><stop class="cut" offset="0" stop-opacity=".8"/><stop class="cut" offset="1" stop-opacity="0"/></radialGradient>'
  + `<filter id="board-soft" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${_MIST_SOFT}"/></filter>`
  + '<mask id="board-inside" maskUnits="userSpaceOnUse"><g class="inside shown" filter="url(#board-soft)"></g></mask>'
  + `<mask id="board-outside" maskUnits="userSpaceOnUse"><rect class="all shown"/><g class="outside cut" filter="url(#board-soft)" fill-opacity="${_MIST_CLEAR}"></g><circle class="hole" r="${_MIST_HOLE}" fill="url(#board-hole)" display="none"/></mask></defs>`
  + '<image class="picture" mask="url(#board-inside)" preserveAspectRatio="none"/>'
  + '<g mask="url(#board-outside)"><rect class="veil all"/><rect class="all" fill="url(#board-wisp-a)"/><rect class="all" fill="url(#board-wisp-b)" opacity="0.8"/></g>';

const _mistPut = (el, b) => { for (const [k, v] of Object.entries({ x: b.x0, y: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0 })) el.setAttribute(k, v); };
const _mistGrow = (b, d) => ({ x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d });
function _mistSpan(points) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of points) { b.x0 = Math.min(b.x0, p.x); b.y0 = Math.min(b.y0, p.y); b.x1 = Math.max(b.x1, p.x); b.y1 = Math.max(b.y1, p.y); }
  return b;
}

function _boardMist(svg) {
  svg.innerHTML = _mistHtml(getComputedStyle(svg).color.match(/\d+/g).slice(0, 3).map(Number));
  const q = s => svg.querySelector(s), masks = svg.querySelectorAll('mask'), all = svg.querySelectorAll('.all');
  const inside = q('.inside'), outside = q('.outside'), hole = q('.hole'), picture = q('.picture'), soft = q('filter');
  let last = null, pic = null, cut = '';

  // rings: the regions' outlines; spots: where the rest lies. The mist covers the picture and nothing beyond it; with no picture it covers
  // what lies there with room to spare.
  function draw({ rings, spots }) {
    last = { rings, spots };
    const points = [].concat(...rings, spots);
    const shapes = rings.map(r => '<polygon points="' + r.map(v => Math.round(v.x) + ',' + Math.round(v.y)).join(' ') + '"/>').join('');
    if (shapes !== cut) inside.innerHTML = outside.innerHTML = cut = shapes;
    const big = pic ? { x0: pic.x, y0: pic.y, x1: pic.x + pic.w, y1: pic.y + pic.h } : _mistGrow(_mistSpan(points.length ? points : [{ x: 0, y: 0 }]), _MIST_REACH);
    for (const el of [...masks, ...all]) _mistPut(el, big);
    _mistPut(soft, _mistGrow(_mistSpan([].concat(...rings, [{ x: 0, y: 0 }])), _MIST_SOFT * 4));
  }
  return {
    draw,
    // The board's picture, laid over its greyed self and shown only inside the regions.
    picture(p) {
      pic = p;
      picture.style.display = p ? '' : 'none';
      if (p) for (const [k, v] of Object.entries({ href: p.url, x: p.x, y: p.y, width: p.w, height: p.h, opacity: p.alpha * _MIST_INNER })) picture.setAttribute(k, v);
      if (last) draw(last);
    },
    // The veil thins in a soft circle there; none without a point.
    hole(p) {
      hole.setAttribute('display', p ? '' : 'none');
      if (p) { hole.setAttribute('cx', p.x); hole.setAttribute('cy', p.y); }
    },
    // ⚠ A SMIL clock started while the board was hidden ticks but never repaints until it is set; setting it to its own time wakes it
    // without restarting the drift.
    wake() { svg.setCurrentTime(svg.getCurrentTime()); },
  };
}
