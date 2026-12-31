'use strict';
// minimap.js — the players' screen drawn small in a corner of the DM's, its picture dragged and turned by the wheel, and the few buttons
// that lie over it. What of the map is on it, and what a drag means, the app reckons; here it is drawn, sized and heard.

const MINI_SHARP = 1.25;   // px of the picture to one of the page

// One map's part of the picture: the map and the fog over it, laid out in the map's own axes and turned about the middle of its place.
let _miniFog = null, _miniSoft = '';
function _miniDraw(el, c, m) {
  const { to, from } = m, sideways = m.turn % 180 !== 0, pw = sideways ? to.h : to.w, ph = sideways ? to.w : to.h;
  const put = () => {
    c.beginPath();
    c.rect(to.x, to.y, to.w, to.h);
    c.clip();
    c.translate(to.x + to.w / 2, to.y + to.h / 2);
    c.rotate(m.turn * Math.PI / 180);
    c.translate(-pw / 2, -ph / 2);
  };
  c.save();
  put();
  c.drawImage(m.picture, from.x, from.y, from.w, from.h, 0, 0, pw, ph);
  c.restore();
  if (!m.mask || !m.mask.width) return;
  // The mask is the map's own (kit.fog.mask); blurred and filled with the fog's colour it stays misty and is no flat block.
  if (!_miniFog) _miniFog = _mapDrawOn(_mapCanvas());
  const side = Math.max(el.width, el.height), f = _miniFog.c, k = FOG_SCALE;   // square, so a turned part still fits
  _mapFit(_miniFog.el, { w: side, h: side });
  // ⚠ Reset at EVERY use: it is left with source-atop and an alpha set, and the next mask would land tinted over the last.
  f.globalCompositeOperation = 'source-over';
  f.globalAlpha = 1;
  f.clearRect(0, 0, side, side);
  f.filter = _miniSoft || (_miniSoft = `blur(${_mapValue('--mini-fog-soft')})`);
  f.drawImage(m.mask, from.x / k, from.y / k, from.w / k, from.h / k, 0, 0, pw, ph);
  f.filter = 'none';
  f.globalCompositeOperation = 'source-in';
  f.fillStyle = m.base;
  f.fillRect(0, 0, pw, ph);
  // ⚠ source-atop: source-over ignores the mask and washes the tint over the whole picture, veiling the ground that is clear.
  f.globalCompositeOperation = 'source-atop';
  f.globalAlpha = 0.35;
  f.fillStyle = m.tint;
  f.fillRect(0, 0, pw, ph);
  c.save();
  put();
  c.globalAlpha = 0.92;
  c.drawImage(_miniFog.el, 0, 0, pw, ph, 0, 0, pw, ph);
  c.restore();
}

Object.assign(kit, {
  // `place`: the name of an empty place. o: { picture, over: what the picture and the place of the buttons over it are called on the page;
  // press(p) true takes the drag, move(p) while it lasts, lift(), wheel(p): as mapHands.js tells them; dragged(): whether the drag has
  // moved something, which Esc then takes back by cancel(); beside: names of things whose size it gives way to; resized() }.
  minimap(place, o) {
    const root = _kitEl(place), box = _uiNode(`<div class="ui-screen-in"><canvas id="${o.picture}" class="mini-picture"></canvas><div id="${o.over}" class="mini-over"></div></div>`);
    root.classList.add('ui-pic', 'ui-screen', 'mini');
    root.append(box);
    const { el, c } = _mapDrawOn(box.firstChild);
    let held = null;
    const hear = (type, fn) => el.addEventListener(type, fn);
    hear('pointerdown', e => { if (!o.press(_handsFact(e))) return; e.preventDefault(); held = e.pointerId; el.setPointerCapture(held); });
    hear('pointermove', e => { if (e.pointerId !== held) return; e.preventDefault(); o.move(_handsFact(e)); });
    for (const type of ['pointerup', 'pointercancel']) hear(type, e => { if (e.pointerId === held) { held = null; o.lift(); } });
    el.addEventListener('wheel', e => { e.preventDefault(); o.wheel({ ..._handsFact(e), deltaY: e.deltaY, deltaX: e.deltaX, deltaMode: e.deltaMode, timeStamp: e.timeStamp }); }, { passive: false });
    uiDragWire(() => held !== null && o.dragged(), () => { held = null; o.cancel(); });
    const sizes = new ResizeObserver(() => o.resized());
    sizes.observe(document.documentElement);
    for (const name of o.beside) { const b = _kitEl(name); if (b) sizes.observe(b); }
    return Object.freeze({
      // The players' screen w by h px of the page, `turn` of a quarter for the seat of the one who looks: its sides swap and the picture
      // turns in it, the buttons over it never.
      size(w, h, turn) {
        const side = turn % 180 !== 0;
        root.style.width = (side ? h : w) + 'px';
        root.style.height = (side ? w : h) + 'px';
        Object.assign(el.style, { width: w + 'px', height: h + 'px', transform: turn ? 'rotate(' + turn + 'deg)' : '' });
        _mapFit(el, { w: Math.round(w * MINI_SHARP), h: Math.round(h * MINI_SHARP) });
      },
      // The picture's own px, the px of the screen it covers, and its middle there. ⚠ NEVER ITS BOX, which is the turned one's.
      area() {
        const z = uiZoom(), r = root.getBoundingClientRect();
        return { w: el.width, h: el.height, across: (el.offsetWidth || 1) * z, down: (el.offsetHeight || 1) * z, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
      },
      // Its maps: [{ picture, mask, base, tint: the fog's two colours, from: the part of the map in its px, to: where that lies on the picture,
      // both { x, y, w, h }, turn }]; none, and it stands empty.
      draw(maps) {
        c.clearRect(0, 0, el.width, el.height);
        for (const m of maps) _miniDraw(el, c, m);
        root.classList.toggle('bare', !maps.length);
      },
      // Whether the map is on the players' screen now.
      live(on) { root.classList.toggle('tv-live', on); root.classList.toggle('tv-off', !on); },
    });
  },

  // ── What lies over it ──
  // A line of buttons along an edge: 'left' and 'right' its top corners, 'foot' its foot, 'middle' one under another in its middle.
  miniLine: (where, x, o = {}) => _kbox('mini-line ' + where, x, _ka(o)),
  // A button there: words in `label`, `bare` leaves its icon alone. `faint`: it comes up with the pointer; `air`: what it opens is live now; `lit`: a
  // window just flew into it, or stands open from it; `last`: it goes to the line's end. The large one: { kind: 'primary', large }.
  miniPress: o => _kn(uiButtonHtml({ kind: o.kind || (o.bare ? 'icon' : undefined), large: o.large, dense: o.dense, over: o.kind !== 'primary', title: o.title, noI18n: !!o.own,
    icon: o.icon && `<span class="ui-ic">${uiIcon(o.icon)}</span>`, label: o.bare ? undefined : o.label,
    cls: ['on-mini', o.faint && 'faint', o.air && 'onair', o.lit && 'hot', o.open && 'active', o.last && 'last', o.plain && 'plain'].filter(Boolean).join(' '), attrs: _ka({ ...o, shown: undefined }) })),
  // It waits: words, a turning mark, and what stops the wait.
  miniWait: (say, press) => _kn(uiMessageHtml({ kind: 'over', cls: 'mini-wait', html: '<span class="ui-spin"></span>' + _uiEsc(say) + _kh(press) })),
  miniSay: say => _kn(uiToastHtml({ kind: 'solo', cls: 'mini-say', label: say })),
  // Whether what stands in a thing is wider than it.
  crowded: name => { const el = _kitEl(name); return !!el && el.scrollWidth > el.clientWidth; },
});
