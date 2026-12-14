'use strict';
// images.js — the probe's test pictures, written as palette PNGs: a tiled map pattern compresses to a small file while
// the app still decodes every pixel to RGBA, which is what costs memory. Node built-ins only (the zip carries no npm).

const fs = require('fs');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf, crc = 0) {
  let c = ~crc >>> 0;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// Index 0 is the grid line, 1..199 the floor tiles; `seed` shifts every colour, so two files never match byte for byte.
function palette(seed) {
  const p = Buffer.alloc(256 * 3);
  for (let i = 0; i < 256; i++) {
    const h = Math.imul(i * 2654435761 + seed * 40503, 1) >>> 0;
    p[i * 3] = 40 + (h & 0x7f);
    p[i * 3 + 1] = 40 + ((h >>> 8) & 0x7f);
    p[i * 3 + 2] = 30 + ((h >>> 16) & 0x5f);
  }
  p[0] = p[1] = p[2] = 18;
  return p;
}

// The pixel rows, deflated once per size and reused by every file of that size.
const _idat = new Map();
function idatFor(w, h) {
  const key = w + 'x' + h;
  if (_idat.has(key)) return _idat.get(key);
  const TILE = 140;
  const rows = [];
  const tileRow = (ty, line) => {
    const r = Buffer.alloc(w + 1);
    for (let x = 0; x < w; x++) {
      const tx = Math.floor(x / TILE);
      r[x + 1] = line || x % TILE === 0 ? 0 : 1 + ((tx * 7 + ty * 13 + ((tx * ty) % 5)) % 199);
    }
    return r;
  };
  const cache = new Map();
  for (let y = 0; y < h; y++) {
    const ty = Math.floor(y / TILE), line = y % TILE === 0;
    const k = ty + (line ? 'L' : '');
    if (!cache.has(k)) cache.set(k, tileRow(ty, line));
    rows.push(cache.get(k));
  }
  const data = zlib.deflateSync(Buffer.concat(rows), { level: 6 });
  _idat.set(key, data);
  return data;
}

function writePng(file, w, h, seed) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('PLTE', palette(seed || 0)), chunk('IDAT', idatFor(w, h)), chunk('IEND', Buffer.alloc(0)),
  ]));
  return file;
}

module.exports = { writePng, crc32 };
