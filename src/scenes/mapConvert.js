'use strict';

// mapConvert.js — re-encoding an oversized animated map at import so it fits the size the DM
// picked. A Dungeon Alchemist WebM export runs 13-20 megapixels and TWO decoders hold one at
// once, which is the app's largest single memory cost.
//
// Loaded after mapLoader.js and before mapImport.js, its only caller.

// ─── The box fit (pure) ──────────────────────────────────────────────────────
// Fits srcW×srcH inside boxW×boxH, preserving aspect. changed:false lets the caller skip the
// re-encode, which would cost a generation of quality for nothing.
//
// ⚠ Dimensions are forced EVEN: H.264's chroma planes are half-resolution in both axes, so an odd
// dimension is rejected or silently padded.
function fitInsideBox(srcW, srcH, boxW, boxH) {
  var sw = Number(srcW), sh = Number(srcH);
  if (!isFinite(sw) || !isFinite(sh) || sw <= 0 || sh <= 0) {
    return { w: 0, h: 0, changed: false };
  }
  var bw = Number(boxW), bh = Number(boxH);
  if (!isFinite(bw) || !isFinite(bh) || bw <= 0 || bh <= 0) {
    return { w: sw, h: sh, changed: false };
  }

  // Never upscale: a small map stays exactly as it is.
  var scale = Math.min(bw / sw, bh / sh);
  if (scale >= 1) return { w: sw, h: sh, changed: false };

  var w = Math.max(2, Math.round(sw * scale));
  var h = Math.max(2, Math.round(sh * scale));
  // Round DOWN to even, so rounding can never push a side back outside the box.
  w -= w % 2;
  h -= h % 2;

  return { w: w, h: h, changed: w !== sw || h !== sh };
}

// ─── The setting ─────────────────────────────────────────────────────────────
// A SETTING, NOT A QUESTION. An answer the app remembers is a setting however it was asked for, so
// this is the state in one place, applied to every import with no confirmation.
//
// OFF by default: re-encoding is a one-way door and the playback hardware is unpredictable.
// ⚠ 4K keeps the stored '1' the on/off switch wrote, so an older build rolled back to still reads
// 4K as on and every other size as off.
var MAP_COMPRESS_KEY = 'evermist.compressBigVideos';
var MAP_COMPRESS_SIZES = [
  { value: '0', label: 'Off' },
  { value: '1080', label: '1080p', w: 1920, h: 1080 },
  { value: '1440', label: '2K', w: 2560, h: 1440 },
  // ⚠ The largest box: the H.264 level the encoder runs at stops at 4096 wide, and so does
  // hardware decode on integrated graphics.
  { value: '1', label: '4K', w: 3840, h: 2160 },
];

function compressSize() {
  var v = '0';
  try { v = localStorage.getItem(MAP_COMPRESS_KEY) || '0'; } catch (_) {}
  return MAP_COMPRESS_SIZES.find(function(s) { return s.value === v; }) || MAP_COMPRESS_SIZES[0];
}

// The box an import shrinks to, or null while compression is off.
function compressBox() {
  var s = compressSize();
  return s.w ? { w: s.w, h: s.h } : null;
}

// Explained ONCE PER APP RUN, on the way on: a silent setting still has to say what it does, as a
// statement rather than a question. Per run, not per install — it is a reminder.
var _compressExplained = false;

function setCompressSize(value) {
  var wasOff = !compressBox();
  try { localStorage.setItem(MAP_COMPRESS_KEY, value); } catch (_) {}
  var box = compressBox();
  if (box && wasOff && !_compressExplained && true) {
    _compressExplained = true;
    kit.say({
      title: 'Compression',
      message: t('Animated maps bigger than {w}×{h} will be re-encoded to fit ' +
        'that size on import, and your pictures are shrunk to it. This improves performance on low-end PCs and laptops.\n\n' +
        'Leave it off if your machine can handle full-size maps.', box),
      buttonLabel: 'Got it',
    });
  }
}

// ─── The conversion ──────────────────────────────────────────────────────────
// ⚠ NEVER rejects: on any failure it resolves with the original file and converted:false. A map that imports at full size is a memory
// problem; one that does not import is a broken app. A RESULT OBJECT, not a bare File: the caller needs srcW to correct the floor
// plan's coordinates, which are in the original export's px. onStart fires only once a shrink is certain, so a map that already fits
// never flashes a bar.
function convertVideoForImport(file, hooks) {
  return kit.film.shrink(file, { ...hooks, fit: (w, h) => fitInsideBox(w, h, hooks.box.w, hooks.box.h), bitrate: MAP_CONVERT_BITRATE });
}

// ─── Export guard (Node require for tests; no-op in browser) ─────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fitInsideBox };
}
