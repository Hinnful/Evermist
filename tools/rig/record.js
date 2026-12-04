#!/usr/bin/env node
'use strict';
// Records one README animation off-screen and encodes it into assets/<name>.webp.
//
//   node tools/rig/record.js <clip> [--encode]   clip: one of CLIPS below
//
// The recording is the `record` scenario (scenarios/record.js) run once in the rig, which parks every window
// off-screen. It films the DM and Player windows with CDP Page.startScreencast into the OS temp dir; this file then
// lays the frames on one timeline and lets ffmpeg composite and encode them. Never --visible, never a set.
// The maps are COPIED INTO the rig's throwaway profile by the app's own import (createNewScene) from the DM's
// source folder; the DM's library in %APPDATA%/Evermist is never opened.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const DESKTOP_MAPS = path.join(os.homedir(), 'OneDrive', 'Рабочий стол', 'D&D Maps');
const WIDTH = 1000;
let FPS = 25;    // set per clip: a tick is a whole number of milliseconds, so 20 or 25

// scen: the clip inside scenarios/record.js. layout: how the windows share the picture. fps and q: the frame rate and
// WebP quality that bring the file near 10 MB; a moving map under the windows needs fewer frames.
const CLIPS = {
  'reveal':      { scen: 'hero',    layout: 'inset', fps: 20, q: 70, dm: '1280x720', tv: '1280x720', loop: true },
  'draw-rooms':  { scen: 'rooms',   layout: 'dm',    fps: 20, q: 70, dm: '1280x720', loop: true },
  'fight':       { scen: 'fight',   layout: 'panel',   fps: 20, q: 55, dm: '1280x720', tv: '1280x720', loop: true },
  'effects':     { scen: 'effects', layout: 'dmtv',  fps: 20, q: 50, dm: '1280x720', tv: '1280x720', loop: true },
  'weather':     { scen: 'weather', layout: 'inset', fps: 20, q: 45, dm: '1280x720', tv: '1280x720', loop: true },
  'themes':      { scen: 'themes',  layout: 'tv',    fps: 20, q: 55, dm: '1280x720', tv: '1280x720', loop: true },
  'prep':        { scen: 'prep',    layout: 'dm',    fps: 20, q: 70, dm: '1280x720', loop: true },
  'two-maps':    { scen: 'twomaps', layout: 'tv',    fps: 25, q: 80, dm: '1280x720', tv: '1280x720', cuts: [[3.6, 6.4], [8.6, 10.6]] },
};

// Frames of one source dir (list.txt from the scenario) as [{ file, t }] in seconds.
function readFrames(dir) {
  const lines = fs.readFileSync(path.join(dir, 'list.txt'), 'utf8').split('\n');
  let t = Number(fs.readFileSync(path.join(dir, 'start.txt'), 'utf8'));
  const out = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    if (!lines[i].startsWith('file') || !lines[i + 1].startsWith('duration')) continue;
    out.push({ file: /'(.*)'/.exec(lines[i])[1], t });
    t += Number(lines[i + 1].slice(9));
  }
  return { frames: out, end: t };
}

// For each output tick, the index of the latest frame of the source at or before it.
function indexAt(src, t0, n) {
  const idx = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i / FPS;
    while (k + 1 < src.frames.length && src.frames[k + 1].t <= t) k++;
    idx.push(k);
  }
  return idx;
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed');
}

// An animated WebP from still WebP frames, each kept whole. ffmpeg's own animated encoder lets a block that barely
// changed keep its old pixels, which turns the drifting fog into smeared blocks.
function muxAnimated(files, durationsMs, w, h, dest) {
  const u24 = v => Buffer.from([v & 255, (v >> 8) & 255, (v >> 16) & 255]);
  const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v); return b; };
  const chunk = (id, body) => Buffer.concat([Buffer.from(id), u32(body.length), body, body.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]);
  const parts = [
    chunk('VP8X', Buffer.concat([Buffer.from([0x02, 0, 0, 0]), u24(w - 1), u24(h - 1)])),
    chunk('ANIM', Buffer.concat([Buffer.alloc(4), Buffer.from([0, 0])])),
  ];
  files.forEach((f, i) => {
    const still = fs.readFileSync(f);
    if (still.toString('latin1', 12, 16) !== 'VP8 ') throw new Error(f + ' is not a plain lossy frame');
    const head = Buffer.concat([u24(0), u24(0), u24(w - 1), u24(h - 1), u24(durationsMs[i]), Buffer.from([0x02])]);
    parts.push(chunk('ANMF', Buffer.concat([head, still.subarray(12)])));
  });
  const body = Buffer.concat(parts);
  fs.writeFileSync(dest, Buffer.concat([Buffer.from('RIFF'), u32(body.length + 4), Buffer.from('WEBP'), body]));
}

// An ffmpeg expression: 255 inside a rectangle with rounded corners at (x, y), edges anti-aliased, 0 outside.
function roundRect(x, y, w, h, r) {
  const dx = 'max(0\\,max(' + (x + r) + '-X\\,X-' + (x + w - 1 - r) + '))';
  const dy = 'max(0\\,max(' + (y + r) + '-Y\\,Y-' + (y + h - 1 - r) + '))';
  return '255*clip(' + (r + 0.5) + '-hypot(' + dx + '\\,' + dy + ')\\,0\\,1)';
}

// Two kinds of seam are faded rather than cut. A cut the scenario marks (cuts.json: a stretch it needs and a viewer
// does not, like a room taken away between two takes) fades SEAM_S seconds across it. A clip that plays on a loop must
// not jump where it starts again, since the drifting fog and the animated map never come back to the same frame: the
// first SEAM_S seconds are cut from the start and faded into the last SEAM_S.
const SEAM_S = 0.6;
function fadeSeams(files, ticks, dir, q, bounds, loop) {
  let per = [];
  files.forEach((f, i) => { for (let k = 0; k < ticks[i]; k++) per.push(f); });
  const K = Math.round(SEAM_S * FPS);
  let made = 0;
  const blend = (a, b, j) => {
    const wgt = ((j + 1) / (K + 1)).toFixed(4), dest = path.join(dir, 'seam-' + (made++) + '.webp');
    ffmpeg(['-i', a, '-i', b, '-filter_complex', "[0][1]blend=all_expr='A*(1-" + wgt + ")+B*" + wgt + "'",
            '-c:v', 'libwebp', '-q:v', q, '-compression_level', '6', dest]);
    return dest;
  };
  for (const at of bounds.slice().sort((x, y) => y - x)) {
    if (at < K || at + K > per.length) continue;
    const mid = [];
    for (let j = 0; j < K; j++) mid.push(blend(per[at - K + j], per[at + j], j));
    per = [...per.slice(0, at - K), ...mid, ...per.slice(at + K)];
  }
  if (loop) {
    const n = per.length, tail = [];
    for (let j = 0; j < K; j++) tail.push(blend(per[n - K + j], per[j], j));
    per = [...per.slice(K, n - K), ...tail];
  }
  const outFiles = [], lens = [];
  for (const f of per) {
    if (outFiles.length && outFiles[outFiles.length - 1] === f) lens[lens.length - 1]++;
    else { outFiles.push(f); lens.push(1); }
  }
  return { files: outFiles, lens };
}

function encode(name, layout, work) {
  FPS = Number(process.env.REC_FPS) || CLIPS[name].fps;
  const dm = layout !== 'tv' && fs.existsSync(path.join(work, 'dm', 'list.txt')) ? readFrames(path.join(work, 'dm')) : null;
  const tv = fs.existsSync(path.join(work, 'tv', 'list.txt')) ? readFrames(path.join(work, 'tv')) : null;
  const srcs = [dm, tv].filter(Boolean);
  const t0 = Math.min(...srcs.map(s => s.frames[0].t));
  const t1 = Math.max(...srcs.map(s => s.end - 0.5 + 0.3));
  const n = Math.round((t1 - t0) * FPS);
  const crop = JSON.parse(fs.readFileSync(path.join(work, 'crop.json'), 'utf8'));
  const idx = srcs.map(s => indexAt(s, t0, n));
  // Only the ticks where a window painted something new become frames; the rest stretch the one before.
  // `cuts` drops dead stretches (seconds from the start) the app needs and a viewer does not, like a window loading.
  const marked = fs.existsSync(path.join(work, 'cuts.json'))
    ? JSON.parse(fs.readFileSync(path.join(work, 'cuts.json'), 'utf8')).map(([a, b]) => [a - t0, b - t0]) : [];
  const cuts = [...(CLIPS[name].cuts || []), ...marked];
  const keep = [];
  for (let i = 0; i < n; i++) if (!cuts.some(([a, b]) => i / FPS >= a && i / FPS < b)) keep.push(i);
  const bounds = marked.map(([a]) => keep.filter(i => i / FPS < a).length);
  const starts = [];
  for (let j = 0; j < keep.length; j++) if (j === 0 || idx.some(a => a[keep[j]] !== a[keep[j - 1]])) starts.push(j);
  const ticks = starts.map((s, i) => (i + 1 < starts.length ? starts[i + 1] : keep.length) - s);
  const inputs = [], inputsExtra = [];
  for (const [id, s, ix] of [['dm', dm, dm && idx[0]], ['tv', tv, idx[srcs.length - 1]]]) {
    if (!s) continue;
    const lines = [];
    starts.forEach((st, i) => lines.push("file '" + s.frames[ix[keep[st]]].file + "'", 'duration ' + (ticks[i] / FPS).toFixed(5)));
    lines.push(lines[lines.length - 2]);
    const list = path.join(work, id + '-cfr.txt');
    fs.writeFileSync(list, lines.join('\n'));
    inputs.push('-f', 'concat', '-safe', '0', '-i', list);
  }
  const even = v => Math.round(v / 2) * 2;
  const cropDm = 'crop=' + crop.w + ':' + crop.h + ':' + crop.x + ':0';
  let graph;
  if (layout === 'dm') graph = '[0:v]' + cropDm + ',scale=' + WIDTH + ':-2[o]';
  else if (layout === 'tv') graph = '[0:v]scale=' + WIDTH + ':-2[o]';
  else {
    // The TV full frame, the DM window inset at the bottom right as a window: rounded corners, a thin light edge and
    // a soft shadow under it, both drawn once into a still that sits between the TV and the inset.
    // 'dmtv' swaps the two: the DM window full frame and the TV inset, for a clip whose picks are made on the laptop.
    // 'panel' keeps the DM window full frame and insets only a corner of the TV (tvcrop.json, TV pixels), from the
    // moment the scenario marked (switch.json, on the frames' clock); the cut it also marks there fades it in.
    const tvc = layout === 'panel' ? JSON.parse(fs.readFileSync(path.join(work, 'tvcrop.json'), 'utf8')) : null;
    const sw = tvc ? JSON.parse(fs.readFileSync(path.join(work, 'switch.json'), 'utf8')).at - t0 : null;
    const flip = layout !== 'inset', [tw, th] = (CLIPS[name].tv || '16x9').split('x').map(Number);
    const dw = even(WIDTH * (tvc ? 0.3 : 0.33));
    const dh = even(tvc ? tvc.h * dw / tvc.w : flip ? th * dw / tw : crop.h * dw / crop.w), R = 10, M = 16, S = 24;
    const backing = path.join(work, 'inset-backing.png');
    const size = (dw + 2 * S) + 'x' + (dh + 2 * S);
    ffmpeg(['-f', 'lavfi', '-i', 'color=c=black:s=' + size, '-f', 'lavfi', '-i', 'color=c=black:s=' + size, '-filter_complex',
      "[0]format=rgba,geq=r=0:g=0:b=0:a='0.55*" + roundRect(S, S + 6, dw, dh, R) + "',boxblur=12:2[sh];" +
      "[1]format=rgba,geq=r=96:g=99:b=108:a='" + roundRect(S - 1, S - 1, dw + 2, dh + 2, R + 1) + "'[fr];[sh][fr]overlay=0:0",
      '-frames:v', '1', backing]);
    inputsExtra.push('-i', backing);
    const small = !flip ? '[0:v]' + cropDm + ',' : '[1:v]' + (tvc ? 'crop=' + [tvc.w, tvc.h, tvc.x, tvc.y].join(':') + ',' : '');
    const big = flip ? '[0:v]' + cropDm + ',' : '[1:v]';
    const from = sw == null ? '' : ":enable='gte(t," + (keep.filter(i => i / FPS < sw).length / FPS).toFixed(3) + ")'";
    graph = small + 'scale=' + dw + ':' + dh + ",format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='" +
            roundRect(0, 0, dw, dh, R) + "'[dm];" + big + 'scale=' + WIDTH + ':-2[tv];[2:v]format=rgba[bk];' +
            '[tv][bk]overlay=W-' + (dw + M + S) + ':H-' + (dh + M + S) + from + '[t2];' +
            '[t2][dm]overlay=W-' + (dw + M) + ':H-' + (dh + M) + from + ',format=yuv420p[o]';
  }
  const frames = path.join(work, 'frames');
  fs.rmSync(frames, { recursive: true, force: true });
  fs.mkdirSync(frames);
  const q = process.env.REC_QUALITY || String(CLIPS[name].q);
  ffmpeg([...inputs, ...inputsExtra, '-filter_complex', graph, '-map', '[o]', '-fps_mode', 'passthrough', '-c:v', 'libwebp', '-q:v', q,
          '-compression_level', '6', '-preset', process.env.REC_PRESET || 'picture', path.join(frames, '%05d.webp')]);
  // The concat demuxer needs one closing file line to honour the last duration, which comes out as one extra frame.
  let files = fs.readdirSync(frames).sort().map(f => path.join(frames, f)).slice(0, starts.length);
  if (files.length !== starts.length) throw new Error('ffmpeg wrote ' + files.length + ' frames for ' + starts.length + ' changes');
  let lens = ticks;
  if (CLIPS[name].loop || bounds.length) ({ files, lens } = fadeSeams(files, ticks, frames, q, bounds, CLIPS[name].loop));
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', files[0]], { encoding: 'utf8' });
  const [w, h] = probe.stdout.trim().split(',').map(Number);
  const dest = path.join(ROOT, 'assets', name + '.webp');
  muxAnimated(files, lens.map(k => Math.round(k * 1000 / FPS)), w, h, dest);
  const mb = (fs.statSync(dest).size / 1e6).toFixed(1);
  console.log('wrote ' + dest + ' - ' + mb + ' MB, ' + (keep.length / FPS).toFixed(1) + ' s, ' + files.length + ' frames');
}

function main() {
  const name = process.argv[2];
  const clip = CLIPS[name];
  if (!clip) { console.error('usage: node tools/rig/record.js <' + Object.keys(CLIPS).join('|') + '>'); process.exit(2); }
  const out = path.join(os.tmpdir(), 'evermist-record', name);
  // --encode runs the encoder again on the frames of the last recording, to tune size and quality.
  if (process.argv[3] === '--encode') return encode(name, clip.layout, path.join(out, clip.scen));
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const maps = process.env.REC_MAPS || DESKTOP_MAPS;
  const env = { ...process.env, REC_CLIP: clip.scen, REC_OUT: out, REC_MAPS: maps };
  const args = [path.join(__dirname, 'run.js'), 'record', '--dm-size', clip.dm, '--out', path.join(out, 'rig')];
  if (clip.tv) args.push('--player-size', clip.tv);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, env, stdio: 'inherit' });
  if (r.status !== 0) { console.error('the recording run failed'); process.exit(r.status || 1); }
  // The scenario writes its frames to <out>/<scen>/{dm,tv}; the encoder wants them under one folder.
  encode(name, clip.layout, path.join(out, clip.scen));
}

if (require.main === module) main();
