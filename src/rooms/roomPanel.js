'use strict';
// roomPanel.js — the room-name labels on the DM map, and the pure geometry that places
// them. A room is a polygon; `polygon` stays the word in code.
//
// The card itself is roomCard.js. Layout rules are the dm-ui skill's.


const ROOM_NAME_MAX = 60;     // cap so a pasted essay can't wreck the card header
// Truncation is SILENT, so the cap sits in the gap between a real room (thousands of characters)
// and the failure it guards against: a parse that found no headings, at hundreds of thousands.
const ROOM_DESC_MAX = 20000;

// ─── Pure helpers (unit-tested — keep DOM-free) ───────────────────────────────

// Backfill `name` on polygons from scenes saved before rooms had names; `nameFor(id)` words it.
// ADDITIVE SPREAD ONLY — a fixed key list would silently drop cornerRadii from every scene.
function normalizeRoomFields(polys, nameFor) {
  if (!Array.isArray(polys)) return [];
  return polys.map(p => ({
    ...p,
    name: p.name ?? nameFor(p.id),
  }));
}

// Newlines collapse to spaces: a label on the map is one line, where a pasted multi-line name
// renders as a control glyph.
function sanitizeRoomName(raw, fallback) {
  const v = String(raw == null ? '' : raw)
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, ROOM_NAME_MAX);
  return v || fallback;
}

// Internal newlines are kept — they are how the DM structures prose they read aloud. No
// fallback: an empty description is a valid, common state.
function sanitizeRoomDesc(raw) {
  return String(raw == null ? '' : raw).slice(0, ROOM_DESC_MAX).trim();
}

// Fit `text` into maxPx, ellipsising from the end; '' when not even the ellipsis fits. A string
// already narrower is returned untouched. measureFn is injected, which keeps this pure.
function ellipsizeToWidth(text, maxPx, measureFn) {
  const s = String(text == null ? '' : text);
  if (!s) return '';
  if (measureFn(s) <= maxPx) return s;
  const ell = '…';
  if (measureFn(ell) > maxPx) return '';
  // Longest prefix that still fits once the ellipsis is appended.
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measureFn(s.slice(0, mid) + ell) <= maxPx) lo = mid; else hi = mid - 1;
  }
  return lo > 0 ? s.slice(0, lo) + ell : ell;
}

// ─── Label geometry (pure — unit-tested) ──────────────────────────────────────

// Label size in SCREEN px for a surface at zoom z under interface zoom uz: the app's own type size
// (12px, or 11px for a name inside a picture) growing gently with zoom, up to 2.5x. One rule for every plate.
function roomLabelFontPx(zoomLevel, uiZoom, small) {
  const uz = uiZoom > 0 ? uiZoom : 1;
  const z = zoomLevel > 0 ? zoomLevel : 1;
  return Math.round((small ? 11 : 12) * uz * Math.max(1, Math.min(2.5, Math.pow(z, 0.4))));
}

// Horizontal spans of a polygon's interior at height y. Even-odd scanline: each pair of edge
// crossings bounds one inside run, and a concave shape yields more than one.
// EVERY ring's crossings, sorted into one list: the even-odd pairing then skips a hole for free.
function polygonRowSpans(src, y) {
  const rings = Array.isArray(src) ? [src] : polyRings(src);
  const xs = [];
  for (const verts of rings) {
    for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      const a = verts[j], b = verts[i];
      if ((a.y > y) === (b.y > y)) continue;        // edge doesn't straddle this row
      xs.push(a.x + (y - a.y) / (b.y - a.y) * (b.x - a.x));
    }
  }
  xs.sort((p, q) => p - q);
  const spans = [];
  for (let i = 0; i + 1 < xs.length; i += 2) spans.push({ x0: xs[i], x1: xs[i + 1] });
  return spans;
}

// How far a circular corner of radius r cuts in, d below the top edge. Keeps a label inside a
// heavily rounded room, where the vertices say "sharp corner" and the drawn path does not.
function cornerInsetAt(r, d) {
  if (!(r > 0) || d >= r || d < 0) return 0;
  return r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d)));
}

// Top-left-ish anchor for a label inside any room shape. Samples rows downward asking whether the
// label fits fully inside, so no shape needs a special case.
//
// Returns the FIRST (highest) row that fits the whole label, or the roomiest row so the caller can
// ellipsise into it. MAP units, so the result is pan-independent and safe to cache.
function fitLabelBox(poly, textW, textH, pad, cornerR, rows) {
  const outer = Array.isArray(poly) ? poly : (poly && poly.vertices);
  if (!outer || outer.length < 3) return null;
  const bb = shapeBBox(Array.isArray(poly) ? outer : poly);
  const n = rows || 14;
  const first = bb.minY + pad + textH / 2;
  const last  = bb.maxY - pad - textH / 2;
  if (last < first) return null;

  let best = null;
  for (let i = 0; i <= n; i++) {
    const y = first + (last - first) * (i / n);
    // Test the label's top AND bottom edges, not its centre: on a shape that narrows upward a
    // centre-only test lets the top corners poke outside the outline.
    const top = polygonRowSpans(poly, y - textH / 2);
    const bot = polygonRowSpans(poly, y + textH / 2);
    const inset = cornerInsetAt(cornerR, (y - textH / 2) - bb.minY);

    let row = null;
    for (const t of top) {
      for (const b of bot) {
        const x0 = Math.max(t.x0, b.x0) + pad + inset;
        const x1 = Math.min(t.x1, b.x1) - pad - inset;
        if (x1 <= x0) continue;
        if (!row || x0 < row.x) row = { x: x0, y, avail: x1 - x0 };
      }
    }
    if (!row) continue;
    if (row.avail >= textW) return row;               // fits whole — take the highest row
    if (!best || row.avail > best.avail) best = row;   // otherwise remember the roomiest
  }
  return best;
}

// Label text metrics by polygon id: drawCursor() runs on every mouse move, so no text is measured
// per room per frame.
const _rpLabelCache = new Map();

function _rpInvalidateLabel(id) { _rpLabelCache.delete(id); }

// Polygon ids restart per scene, so stale entries are meaningless and would accumulate.
function resetRoomLabelCache() { _rpLabelCache.clear(); }

// ─── Room labels on the DM map ────────────────────────────────────────────────
// Names are drawn on the map so the DM can read the dungeon at a glance. DM-only: they are
// marks, which the Player's screen never shows.
//
// Placement is TOP-LEFT INSIDE the room. The bounding-box corner is outside the shape on a circle
// or a heavily rounded rectangle, so the anchor comes from fitLabelBox().

// Gap between the PLATE and the room's outline, one number for both axes. ⚠ The fit sizes the
// whole plate, never the text: fitting the text makes the draw step subtract the padding back out and
// collapses the left gap. Screen px, ÷ zoom on the way into the fit.
const RP_LABEL_GAP = 10;

// Several effects picked: the main wears the room's "1" plate, centred inside its top, since an effect has no label.
function _rpEffectMainPlate() {
  if (worldMapOpen || !pickedExtras().length) return;
  const poly = findActiveShape();
  if (!poly || !poly.vertices || poly.vertices.length < 3) return;
  const fontPx = roomLabelFontPx(zoom, kit.zoom()), plate = kit.marks.plate(fontPx);
  const bb = shapeBBox(seatTurn ? turnShape(poly, seatTurn) : poly);
  const at = viewPoint(turnVec((bb.minX + bb.maxX) / 2, bb.minY + (RP_LABEL_GAP + plate.h / 2) / zoom, unturn(seatTurn)));
  const w = kit.marks.width('1', fontPx) + plate.pad * 2;
  kit.marks.plates([{ x: at.x - w / 2, y: at.y, w, words: '1', about: at.x }], fontPx);
}

function drawRoomLabels() {
  if (isPlayer) return;
  // A room name over a fire the DM is drawing is chrome for a shape they cannot touch.
  if (placeMode !== 'rooms') { _rpEffectMainPlate(); return; }
  if (!showRoomLabels || !polygons.length) return;

  const fontPx = roomLabelFontPx(zoom, kit.zoom());
  const { w: vw, h: vh } = kit.marks.size();
  const measure = words => kit.marks.width(words, fontPx);
  const { h: textH, pad: padX } = kit.marks.plate(fontPx);   // screen px
  const plates = [];

  // With several picked, the first wears a "1" where its name sat. ⚠ Ids are numbered per list, so only a room pick counts.
  const roomPick = !worldMapOpen;
  const mainPlate = roomPick && pickedExtras().length > 0;
  // One label a room, its head's name on its largest piece.
  for (const [head, room] of roomGroups(polygons)) {
    const isMain = roomPick && room.some(p => p.id === selectedPolygonId);
    if (isMain && !mainPlate) continue;         // its name is already in the card
    const poly = room.length > 1 ? largestPiece(room) : head;
    if (!poly.vertices || poly.vertices.length < 3) continue;

    const name = isMain ? '1' : head.name != null ? head.name : t('Room {n}', { n: head.id });
    if (!name) continue;

    // Neither the measure nor the row scan may run per room per frame. The fit is in MAP units, so
    // the cached anchor is pan-independent.
    // ⚠ The zoom is in the key, in 2% steps: below 100% fontPx stops changing while the fit, made in
    // map units, still does.
    const bb  = shapeBBox(poly);
    const key = name + '|' + fontPx + '|' + Math.round(Math.log(zoom) * 50) + '|' + flatVertexCount(poly) + '|' +
                Math.round(bb.minX) + ',' + Math.round(bb.minY) + ',' +
                Math.round(bb.maxX) + ',' + Math.round(bb.maxY) + '|' +
                (poly.cornerRadius || 0) + '|' + (poly.cornerRadii ? poly.cornerRadii.join(',') : '') +
                '|' + seatTurn;

    let entry = _rpLabelCache.get(poly.id);
    if (!entry || entry.key !== key) {
      // The widest radius in play, since it is the one that could push the label outside.
      let cornerR = poly.cornerRadius || 0;
      if (poly.cornerRadii) {
        for (const r of poly.cornerRadii) if (r != null && r > cornerR) cornerR = r;
      }
      // Fit the PLATE, not the text — see RP_LABEL_GAP.
      // A turned seat fits the plate against the room as the screen shows it, so it reads upright.
      const box = fitLabelBox(
        seatTurn ? turnShape(poly, seatTurn) : poly,
        (measure(name) + padX * 2) / zoom,   // map units — screen plate width ÷ zoom
        textH / zoom,
        RP_LABEL_GAP / zoom,
        cornerR,
      );
      if (!box) { _rpLabelCache.set(poly.id, { key, text: '' }); continue; }
      const text = ellipsizeToWidth(name, box.avail * zoom - padX * 2, measure);
      // Auto-hide: a truncation leaving under two real characters names nothing and is dropped.
      // Only truncated text is judged, so a room genuinely called "A" keeps its label.
      const truncated = text !== name;
      const tooShort  = truncated && text.replace('…', '').trim().length < 2;
      const at = turnVec(box.x, box.y, unturn(seatTurn));
      entry = (text && !tooShort)
        ? { key, text, w: measure(text), mx: at.x, my: at.y }
        : { key, text: '' };
      _rpLabelCache.set(poly.id, entry);
    }
    if (!entry.text) continue;

    // sx/sy is the plate's left edge and vertical centre; the glyphs start one PAD_X in.
    const { sx, sy } = toScreen(entry.mx, entry.my);
    const bw = entry.w + padX * 2;
    if (seatTurn ? (sx < -bw || sy < -bw || sx > vw + bw || sy > vh + bw)
                 : (sx < -bw || sy < -textH || sx > vw || sy > vh + textH)) continue;

    plates.push({ x: sx, y: sy, w: bw, words: entry.text });
  }
  kit.marks.plates(plates, fontPx);
}

function toggleRoomLabels() {
  if (!panesActive) undoSettingsPush();   // with two maps the history is a column's
  showRoomLabels = !showRoomLabels;
  mapSettingsDraw();
  paneBroadcast('room-labels', { on: showRoomLabels });
  drawCursor(lastScreenX, lastScreenY);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeRoomFields, sanitizeRoomName, sanitizeRoomDesc,
    ellipsizeToWidth,
    roomLabelFontPx, polygonRowSpans, cornerInsetAt, fitLabelBox,
    ROOM_NAME_MAX, ROOM_DESC_MAX,
  };
}
