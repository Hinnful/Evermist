// bake-site-edges.js - the home page pictures' cloudy edge masks as files, so the page does not work them out on load
// (it held a weak laptop's page for seconds). One mask per picture number (seed 1-16) and edge width (0 wide, 1 thin,
// for a picture with the app's interface near its edge). site/g22-site.js picks img/edge/e<seed>-<thin>.png.
// Run again only when the masks' shape changes: node tools/bake-site-edges.js site/img/edge
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const W = 480, H = 300, SEEDS = 16;

function rough(seed, thin) {
  const a = new Uint8Array(W * H);
  function h(x, y) { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); }
  function vn(x, y) { const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy; }
  function fbm(x, y) { return vn(x, y) * .5 + vn(x * 2.1, y * 2.1) * .27 + vn(x * 4.3, y * 4.3) * .15 + vn(x * 9, y * 9) * .08; }
  // The distance in from a rounded rectangle, so no corner of the fade points outwards; a narrow band, so the
  // picture's own edges stay readable.
  const R = .16 * H, hx = W / 2, hy = H / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const qx = Math.abs(x + .5 - hx) - (hx - R), qy = Math.abs(y + .5 - hy) - (hy - R);
    const e = (R - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0)) / H; let v = 1;
    if (e < .1) { const n = fbm(x / 70, y / 70) - .5; v = thin ? (e + n * .03 - .008) / .022 : (e + n * .07 - .016) / .04; v = v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v); }
    a[y * W + x] = Math.round(v * 255);
  }
  return a;
}

// A grey-and-alpha PNG: white everywhere, the mask in alpha. Rows are Sub-filtered, which suits a smooth fade.
function png(alpha) {
  const raw = Buffer.alloc(H * (1 + W * 2));
  for (let y = 0; y < H; y++) {
    const o = y * (1 + W * 2); raw[o] = 1;
    for (let x = 0; x < W; x++) { const v = alpha[y * W + x], p = x ? alpha[y * W + x - 1] : 0; raw[o + 1 + x * 2] = x ? 0 : 255; raw[o + 2 + x * 2] = (v - p) & 255; }
  }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 4;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
for (let s = 1; s <= SEEDS; s++) for (const t of [0, 1]) fs.writeFileSync(path.join(out, `e${s}-${t}.png`), png(rough(s, t)));
console.log('edges', SEEDS * 2, out);
