'use strict';
// marks.js — what the DM's hand sees over the map: a tool's preview, a shape's outline with its corners, handles and box, a door, a
// name on its plate, a measure, the fitting square with its loupe. A screen says which mark and where, in the map view's own px, and
// a tone where a mark has one: a fog state, 'place', 'light', a repair ('join', 'trim', 'split'), an effect's (kit.effects.tone) or the thing's own '#rrggbb'. Every
// drawing starts with `kit.marks.clear`; each mark leaves the layer's settings as it found them.

const _markOn = () => _mapLayer('marks').c;
const MARK_LINE = 1.5, MARK_WASH = 0.09, MARK_TYPE = 12, MARK_TAU = Math.PI * 2;

// A shape at rest, by its tone: how strong its wash, its soft inner edge and its line are, and how wide. Reveal carries no wash and no
// edge, since it has nothing left to clear. An effect draws its own area, so a wash would make the DM's another colour than the TV's.
const MARK_LOOKS = {
  shroud: { wash: 0.11, soft: 0.12, softW: 3, line: 0.40, lineW: 1.3 },
  half: { wash: 0.07, soft: 0.10, softW: 3, line: 0.42, lineW: 1.3 },
  reveal: { wash: 0, soft: 0, softW: 0, line: 0.55, lineW: 1.3 },
  place: { wash: 0, soft: 0, softW: 0, line: 1, lineW: 2 },
  light: { wash: 0.16, soft: 0.28, softW: 6, line: 0.50, lineW: 1.3 },
  own: { wash: 0, soft: 0, softW: 0, line: 1, lineW: 1.3 },
};
const MARK_FOG = ['reveal', 'half', 'shroud'], MARK_REPAIR = ['join', 'trim', 'split'];
const _markOwn = tone => tone[0] === '#' || tone.startsWith('fx-');
const _markTone = tone => (tone && (_markOwn(tone) || MARK_LOOKS[tone] || MARK_REPAIR.includes(tone)) ? tone : 'shroud');

// A corner, by what it is: `round` one that can be pulled, else a square; `ring`: larger, in a white ring; `line`: a line round it.
const MARK_CORNERS = {
  bare: { tone: 'edit', round: true }, picked: { tone: 'part', round: true, ring: true }, first: { tone: 'held', round: true, ring: true },
  laid: { tone: 'edit' }, box: { tone: 'edit', line: 'held' }, boxPart: { tone: 'edit', line: 'part' },
};

// ── How a mark is put down ──
function _markPath(c, points, open) {
  c.beginPath();
  points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  if (!open) c.closePath();
}
function _markStroke(c, colour, width) { c.strokeStyle = colour; c.lineWidth = width; c.stroke(); }
function _markFill(c, colour, rule) { c.fillStyle = colour; c.fill(rule || 'nonzero'); }
function _markDot(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, MARK_TAU); }
// What a mark does to the layer's settings ends with it.
function _markHold(draw) { const c = _markOn(); c.save(); draw(c); c.restore(); }
// The seat turns the whole layer, so words turn back about (x, y) and read upright.
function _markUpright(c, x, y) {
  if (!_map.turn) return;
  c.translate(x, y);
  c.rotate(-_map.turn * Math.PI / 180);
  c.translate(-x, -y);
}

// ── Words on a plate ──
// The one skin of a name on the map or on the Campaign (--plate-…): padding and radius are fractions of the type, so a plate keeps
// its shape at every size.
let _markSkin = null;
function _markPlate() {
  if (_markSkin) return _markSkin;
  const v = n => _mapValue('--plate-' + n), num = n => parseFloat(v(n));
  return (_markSkin = { padX: num('pad-x'), padY: num('pad-y'), radius: num('radius'), bg: _mapValue('--g-bg'), line: v('line'), text: _mapValue('--g-text'),
    face: _mapValue('--t-face'), weight: v('weight'), shadow: v('shadow-color'), shadowY: num('shadow-y'), shadowBlur: num('shadow-blur') });
}
const _markFont = px => _markPlate().weight + ' ' + px + 'px ' + _markPlate().face;

// Its left edge and its middle: the words stand one padding in.
function _markNamePlate(c, p, px, size) {
  const k = _markPlate(), top = p.y - size.h / 2, r = px * k.radius;
  c.beginPath();
  c.roundRect(p.x, top, p.w, size.h, r);
  c.shadowColor = k.shadow;
  c.shadowBlur = k.shadowBlur;
  c.shadowOffsetY = k.shadowY;
  _markFill(c, k.bg);
  c.shadowColor = 'transparent';
  c.beginPath();
  c.roundRect(p.x + 0.5, top + 0.5, p.w - 1, size.h - 1, Math.max(0, r - 0.5));
  _markStroke(c, k.line, 1);
  c.fillStyle = k.text;
  c.fillText(p.words, p.x + size.pad, p.y);
}

// What the hand is sizing: centred on (x, y), or `beside` it, up and to the right. `icon`: 'cornerAll' or 'cornerOne' before the words.
const MARK_ICONS = {
  cornerAll: ['M2 6V4.5A2.5 2.5 0 014.5 2H6M10 2h1.5A2.5 2.5 0 0114 4.5V6M14 10v1.5a2.5 2.5 0 01-2.5 2.5H10M6 14H4.5A2.5 2.5 0 012 11.5V10', () => _mapValue('--g-dim')],
  cornerOne: ['M2.5 14V6.5A4 4 0 016.5 2.5H14', () => _mapInk('part')],
};
function _markMeasure(c, words, x, y, o = {}) {
  const k = _markPlate(), icon = MARK_ICONS[o.icon], iw = icon ? 17 : 0;
  c.save();
  c.font = _markFont(MARK_TYPE);
  const w = c.measureText(words).width + 16 + iw, left = o.beside ? x + 8 : x - w / 2, top = o.beside ? y - 22 : y - 11;
  _markUpright(c, x, y);
  c.beginPath();
  c.roundRect(left, top, w, 22, 6);
  _markFill(c, k.bg);
  c.beginPath();
  c.roundRect(left + 0.5, top + 0.5, w - 1, 21, 5.5);
  _markStroke(c, k.line, 1);
  c.fillStyle = k.text;
  c.textAlign = o.beside ? 'left' : 'center';
  c.textBaseline = 'middle';
  c.fillText(words, o.beside ? left + 8 : x + iw / 2, top + 11.5);
  if (icon) {
    c.translate(left + 8, y - 6.5);
    c.scale(13 / 16, 13 / 16);
    c.strokeStyle = icon[1]();
    c.lineWidth = 1.3 * 16 / 13;
    c.lineCap = 'round';
    c.stroke(new Path2D(icon[0]));
  }
  c.restore();
}

// ── A shape ──
function _markOutline(path, o) {
  const tone = _markTone(o.tone), own = tone === 'light' || _markOwn(tone), look = MARK_LOOKS[own && tone !== 'light' ? 'own' : tone];
  let { wash, soft, softW, line, lineW } = look, lineTone = tone;
  if (o.dim) { wash *= 0.5; line = 0.12; soft = 0; }
  // Picked, a room goes gold whatever its fog, and an effect or a light keeps its own colour.
  if (o.held) { lineTone = own ? tone : 'held'; line = 1; lineW = o.first ? 3 : MARK_LINE; soft = 0.16; softW = 4; }
  if (o.open) lineTone = 'edit';
  if (o.gap) { wash *= 0.5; line *= 0.5; soft *= 0.5; }
  _markHold(c => {
    const trace = () => { c.beginPath(); buildRoundedPolyPath(c, path.outer, path.radius, path.radii, path.holes, path.handles); };
    // Even-odd, so every hole is cut from the wash and reads only as a gap.
    if (wash > 0) { trace(); _markFill(c, _mapInk(tone, wash), 'evenodd'); }
    // The soft inner edge: a blurred line, clipped to the same path, so the blur falls inside the shape alone.
    if (soft > 0) {
      c.save();
      trace();
      c.clip('evenodd');
      c.filter = 'blur(' + _mapValue('--mark-soft') + ')';
      _markStroke(c, _mapInk(lineTone, soft), softW);
      c.restore();
    }
    // Never dashed: a dash says "not made yet".
    trace();
    _markStroke(c, _mapInk(lineTone, line), lineW);
  });
}

// A picked hole: a hatch, never a fill, so it does not read as a second room, and its ring.
const MARK_HATCH = 7;
function _markGap(ring) {
  if (ring.length < 3) return;
  _markHold(c => {
    c.save();
    _markPath(c, ring);
    c.clip();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of ring) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, half = Math.hypot(maxX - minX, maxY - minY) / 2 + MARK_HATCH, d = Math.SQRT1_2;
    c.beginPath();
    for (let off = -half * 2; off < half * 2; off += MARK_HATCH) {
      const ox = cx + d * off, oy = cy - d * off;
      c.moveTo(ox - d * half, oy - d * half);
      c.lineTo(ox + d * half, oy + d * half);
    }
    _markStroke(c, _mapInk('part', 0.5), 1);
    c.restore();
    _markPath(c, ring);
    _markStroke(c, _mapInk('part'), MARK_LINE);
  });
}

function _markCorner(x, y, kind) {
  const k = MARK_CORNERS[kind], line = k.ring ? 'edit' : k.line;
  _markHold(c => {
    if (k.round) _markDot(c, x, y, k.ring ? 7 : 5); else { c.beginPath(); c.roundRect(x - 5, y - 5, 10, 10, 4); }
    _markFill(c, _mapInk(k.tone));
    if (line) _markStroke(c, _mapInk(line), MARK_LINE);
  });
}

// ── The fitting square ──
function _markFitPoint(c, x, y, r, fill, line) {
  _markDot(c, x, y, r);
  c.shadowColor = line;
  c.shadowBlur = 10;
  _markFill(c, fill);
  c.shadowBlur = 0;
  _markStroke(c, line, 2);
}
function _markFitting(o) {
  // The thin blue of everything that points and is not pressed.
  const blue = a => _mapInk(_mapValue('--b-icon'), a), { x, y, w, h } = o.box;
  _markHold(c => {
    c.fillStyle = blue(0.12);
    if (o.hexes) {
      _markPath(c, o.hexes.outer);
      c.fill();
      c.save();
      c.clip();
      c.beginPath();
      for (const hex of o.hexes.inner) { hex.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); }
      _markStroke(c, blue(0.5), 1);
      c.restore();
    } else {
      c.fillRect(x, y, w, h);
      if (o.cells > 1) {
        c.beginPath();
        for (let i = 1; i < o.cells; i++) {
          const at = i / o.cells;
          c.moveTo(x + w * at, y); c.lineTo(x + w * at, y + h);
          c.moveTo(x, y + h * at); c.lineTo(x + w, y + h * at);
        }
        _markStroke(c, blue(0.5), 1);
      }
    }
    c.strokeStyle = blue(0.9);
    c.lineWidth = MARK_LINE;
    c.setLineDash([6, 4]);
    if (o.hexes) { _markPath(c, o.hexes.outer); c.stroke(); } else c.strokeRect(x, y, w, h);
    c.setLineDash([]);
    if (o.words) _markMeasure(c, o.words, x + w, y, { beside: true });
    _markFitPoint(c, o.from.x, o.from.y, 5, _mapInk('edit'), blue());
    _markFitPoint(c, o.to.x, o.to.y, 5, _mapInk('end'), _mapInk('end-line'));
    if (o.correct) _markFitPoint(c, o.correct.x, o.correct.y, 6, _mapInk('correct'), _mapInk('correct-line'));
  });
}

const MARK_LOUPE = 70;
// `picture`: the map's, or none where there is only its film. `at`: the point aimed at in map px, on a map `at.wide` px wide, drawn
// `at.scale` screen px to each.
function _markLoupe(x, y, picture, at) {
  const held = _map.held, src = held && !picture ? held.still : picture || mapVideo, wide = src && (src.width || src.videoWidth);
  if (!wide) return;
  // An animated map's frame is the film's size, not the map's.
  const ratio = wide / at.wide, half = MARK_LOUPE / at.scale, R = MARK_LOUPE;
  _markHold(c => {
    c.save();
    _markDot(c, x, y, R);
    c.clip();
    c.fillStyle = _mapInk('loupe');
    c.fillRect(x - R, y - R, R * 2, R * 2);
    c.drawImage(src, (at.x - half) * ratio, (at.y - half) * ratio, half * 2 * ratio, half * 2 * ratio, x - R, y - R, R * 2, R * 2);
    // A dot, not crossed lines: lines cover the crossing the DM is aiming at.
    _markDot(c, x, y, 2.5);
    _markFill(c, _mapInk('aim', 0.95));
    _markStroke(c, _mapInk('edit', 0.8), 1);
    c.restore();
    _markDot(c, x, y, R);
    _markStroke(c, _mapInk('edit', 0.85), 2);
  });
}

// What a road being drawn would stick to: { card } a map's print, { pin } it from afar, { area } a group, { end } a road's own end.
function _markReach(o) {
  _markHold(c => {
    const blue = _mapInk('reach');
    if (o.area) { _markPath(c, o.area); _markFill(c, _mapInk('reach', 0.10)); _markStroke(c, blue, 3); return; }
    if (o.end) { _markDot(c, o.end.x, o.end.y, 10); _markStroke(c, blue, 2); return; }
    c.shadowColor = blue;
    c.shadowBlur = 8;
    if (o.pin) _markDot(c, o.pin.x, o.pin.y, 14); else { c.beginPath(); c.roundRect(o.card.x - 4, o.card.y - 4, o.card.w + 8, o.card.h + 8, 6); }
    _markStroke(c, blue, 2.5);
  });
}

kit.marks = {
  // A new drawing on a clean layer, turned so many degrees for the DM's seat.
  clear(turn = 0) { const { el, c } = _mapLayer('marks'); _map.turn = turn; c.clearRect(0, 0, el.width, el.height); },
  size() { const { el } = _mapLayer('marks'); return { w: el.width, h: el.height }; },

  // ── A tool in hand ──
  // The brush: its ring, and the dot where it paints.
  brush(x, y, r, tone) { kit.marks.draft({ round: [x, y, r] }, tone, { dot: [x, y, 2] }); },
  // What a tool is about to make, dashed: { box: [x, y, w, h] }, { round: [x, y, r] } or { rings: [[{ x, y }]] }. `wash`: its area is
  // tinted too; `dot`: where it is drawn from. A fog's line is a little sheer; a repair's and an effect's is whole.
  draft(shape, tone, o = {}) {
    const as = _markTone(tone);
    _markHold(c => {
      c.beginPath();
      if (shape.round) c.arc(...shape.round, 0, MARK_TAU);
      for (const ring of shape.rings || []) { ring.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); }
      if (o.wash) _markFill(c, _mapInk(as, MARK_WASH), 'evenodd');
      c.strokeStyle = _mapInk(as, MARK_FOG.includes(as) ? 0.8 : 1);
      c.lineWidth = MARK_LINE;
      c.setLineDash([4, 3]);
      if (shape.box) c.strokeRect(...shape.box); else c.stroke();
      if (o.dot) { _markDot(c, ...o.dot); _markFill(c, _mapInk('edit', 0.6)); }
    });
  },
  // An outline being clicked out: the walls laid, the next one dashed to `tip`, and round the first corner a ring as wide as `closes`,
  // where a press closes it.
  path(points, tone, o = {}) {
    const as = _markTone(tone);
    _markHold(c => {
      if (points.length >= 3) { _markPath(c, points); _markFill(c, _mapInk(as, MARK_WASH)); }
      if (points.length >= 2) { _markPath(c, points, true); _markStroke(c, _mapInk(as, 0.9), MARK_LINE); }
      if (o.tip) {
        c.setLineDash([4, 4]);
        _markPath(c, [points[points.length - 1], o.tip], true);
        _markStroke(c, _mapInk(as, 0.6), MARK_LINE);
        c.setLineDash([]);
      }
      if (o.closes) { _markDot(c, points[0].x, points[0].y, o.closes); _markStroke(c, _mapInk('held'), MARK_LINE); }
      points.forEach((p, i) => _markCorner(p.x, p.y, i ? 'laid' : 'first'));
    });
  },
  // A repair in force, said by the pointer.
  tag(x, y, words, tone) {
    _markHold(c => {
      c.font = _markFont(MARK_TYPE);
      const w = c.measureText(words).width + 16, ink = _mapInk(tone);
      c.beginPath();
      c.roundRect(x, y, w, 22, 5);
      _markFill(c, _mapInk('tag', 0.95));
      _markStroke(c, ink, 1);
      c.fillStyle = ink;
      c.textBaseline = 'middle';
      c.fillText(words, x + 8, y + 11.5);
    });
  },

  // ── A shape ──
  // path: { outer, holes, radius, radii, handles }. held: picked, `first` of several; open: its corners are being edited; dim: of the
  // list not worked on; gap: one of its holes is picked, so it steps back.
  outline: _markOutline,
  gap: _markGap,
  // A line with no inside, picked or `open` for editing.
  line(points, open) { _markHold(c => { _markPath(c, points, true); _markStroke(c, _mapInk(open ? 'edit' : 'held'), MARK_LINE); }); },
  // kind: 'bare', 'picked', 'first' where an outline begins or lands, 'laid'.
  corner: _markCorner,
  // A curve's handle: its stem and a diamond, so it is never taken for a corner. onWay: a road's being drawn, whose joins are round.
  handle(from, to, onWay) {
    _markHold(c => {
      if (onWay) c.lineJoin = 'round';
      _markPath(c, [from, to], true);
      _markStroke(c, _mapInk('edit', 0.5), 1);
      const r = 5.5;
      _markPath(c, [{ x: to.x, y: to.y - r }, { x: to.x + r, y: to.y }, { x: to.x, y: to.y + r }, { x: to.x - r, y: to.y }]);
      _markFill(c, _mapInk('part'));
      _markStroke(c, _mapInk('edit'), MARK_LINE);
    });
  },
  // The box a picked thing is scaled and turned by; `part`: it is round a part of it.
  box(x, y, x2, y2, part) {
    _markHold(c => {
      c.strokeStyle = _mapInk(part ? 'part' : 'held', 0.30);
      c.lineWidth = 1;
      c.strokeRect(x, y, x2 - x, y2 - y);
      for (const [px, py] of [[x, y], [x2, y], [x2, y2], [x, y2]]) _markCorner(px, py, part ? 'boxPart' : 'box');
    });
  },
  // The circle a corner is rounded by; lit: 'all' corners go with it, 'one' this alone.
  rounder(x, y, lit) {
    _markHold(c => {
      _markDot(c, x, y, 4);
      _markFill(c, lit ? _mapInk(lit === 'one' ? 'part' : 'held') : _mapInk('round', 0.55));
      _markStroke(c, _mapInk(lit ? 'edit' : 'held'), MARK_LINE);
    });
  },
  measure(x, y, words, icon) { _markMeasure(_markOn(), words, x, y, { icon }); },

  // ── Doors ──
  // each(add): every door's four corners, add([{ x, y } × 4]). live: the tool is in hand; else they are there only to be seen.
  doors(each, live) { _markHold(c => { c.strokeStyle = _mapInk('edit', live ? 0.95 : 0.4); c.lineWidth = MARK_LINE; each(p => { _markPath(c, p); c.stroke(); }); }); },
  // The cells a wall is cut into: add(x, y, x2, y2). One line for them all, since a map may hold tens of thousands.
  ticks(each) { _markHold(c => { c.beginPath(); each((x, y, x2, y2) => { c.moveTo(x, y); c.lineTo(x2, y2); }); _markStroke(c, _mapInk('edit', 0.3), MARK_LINE); }); },
  // The door a press would make.
  doorGhost(points) { _markHold(c => { c.globalAlpha = 0.5; _markPath(c, points); _markFill(c, _mapInk('edit', 0.25)); _markStroke(c, _mapInk('edit', 0.95), MARK_LINE); }); },

  // ── Names ──
  width(words, px) { const c = _markOn(); c.save(); c.font = _markFont(px); const { width } = c.measureText(words); c.restore(); return width; },
  // How large a plate of type `px` is: its height and the padding at each end of the words.
  plate(px) { const k = _markPlate(); return { h: px + px * k.padY * 2, pad: px * k.padX }; },
  // list: { x (the left edge), y (the middle), w, words, about }, `about` the x it is turned upright round, its left edge without one.
  plates(list, px) {
    if (!list.length) return;
    const size = kit.marks.plate(px);
    _markHold(c => {
      c.font = _markFont(px);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const p of list) { c.save(); _markUpright(c, p.about === undefined ? p.x : p.about, p.y); _markNamePlate(c, p, px, size); c.restore(); }
    });
  },

  // ── The grid fitted by hand ──
  // { box, cells } or { box, hexes: { outer, inner } }, from, to, correct: its points, words: what a cell comes to.
  fitting: _markFitting,
  loupe: _markLoupe,
  loupeR: MARK_LOUPE,

  // ── A road and a group on the Campaign ──
  reach: _markReach,
  // The road so far, to the pointer.
  way(points) { _markHold(c => { c.lineJoin = 'round'; _markPath(c, points, true); _markStroke(c, _mapInk('reach'), MARK_LINE); }); },
  // A group or a road being drawn, not made yet.
  sketch(points, open) {
    _markHold(c => {
      c.setLineDash([6, 4]);
      _markPath(c, points, open);
      _markFill(c, _mapInk('held', 0.08));
      _markStroke(c, _mapInk('held'), MARK_LINE);
    });
  },
};
