'use strict';
// sample.js — one step's readings: every second each Evermist process's memory and CPU (memMetrics, the same
// app.getAppMetrics() Task Manager reads) and the frames the app draws in every document that has a pixiApp: a
// window's own page and, in two-map mode, each column or TV half in its iframe. Once a step, each process's private
// memory from the OS, since summed working sets count pages shared between processes more than once.
//
// ⚠ FRAMES DRAWN, NOT requestAnimationFrame: rAF follows the display at 60 while the app's ticker is capped at 30
// (APP_MAX_FPS). The counter sits on the renderer's postrender runner, once per ticker tick that drew. The longest
// rAF gap is kept only as "page stall": how long the page's thread went without a frame at all.

const { spawnSync } = require('child_process');
const fs = require('fs');

const INSTALL = `(() => {
  if (globalThis.__lpRead) return 0;
  const hook = (w, name) => {
    let app = null;
    try { app = w.eval('typeof pixiApp !== "undefined" ? pixiApp : null'); } catch (_) { return; }
    if (!app || !app.renderer || (w.__lpDrawn && w.__lpDrawn.app === app)) return;
    const s = w.__lpDrawn = { app, name, n: 0, maxGap: 0, last: 0, tick: -1 };
    // A render into a texture (effects, the fog pass) fires postrender too, so one ticker tick counts once.
    const on = () => {
      if (app.ticker.lastTime === s.tick) return;
      s.tick = app.ticker.lastTime;
      const t = w.performance.now(); if (s.last) s.maxGap = Math.max(s.maxGap, t - s.last); s.last = t; s.n++;
    };
    if (app.renderer.runners && app.renderer.runners.postrender) app.renderer.runners.postrender.add({ postrender: on });
    else app.ticker.add(on, null, -100);
  };
  const docs = () => [[window, '']].concat([...document.querySelectorAll('iframe')].map(f => {
    let pane = ''; try { pane = new URL(f.src).searchParams.get('pane') || 'frame'; } catch (_) {}
    return [f.contentWindow, pane];
  }).filter(d => d[0]));
  const raf = { n: 0, max: 0, last: 0 };
  const tick = t => { if (raf.last) raf.max = Math.max(raf.max, t - raf.last); raf.last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  globalThis.__lpRead = () => {
    const out = { stallMs: Math.round(raf.max), docs: [] };
    raf.max = 0;
    for (const [w, name] of docs()) {
      hook(w, name);
      let s = null; try { s = w.__lpDrawn; } catch (_) {}
      if (!s) continue;
      const now = w.performance.now();
      out.docs.push({ name: s.name, n: s.n, gap: Math.round(Math.max(s.maxGap, s.last ? now - s.last : 0)) });
      s.n = 0; s.maxGap = 0;
    }
    return out;
  };
  globalThis.__lpRead();
  return 0;
})()`;
const READ = 'globalThis.__lpRead ? globalThis.__lpRead() : null';
const METRICS = 'window.electronAPI.memMetrics()';

const round = (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

function procLabel(m) {
  const t = m.type === 'Tab' ? 'Renderer' : m.type;
  return m.name && m.type !== 'Tab' ? t + ' (' + m.name + ')' : t;
}

// Memory per pid in MB from the OS, { pid: { priv, ws } }: Windows' private bytes and working set (one PowerShell call),
// Linux's private pages and resident set, the Mac's resident set only. memMetrics carries no private figure, and the
// probe changes nothing that ships.
function osMemory(pids) {
  const out = {};
  if (!pids.length) return out;
  const lines = (cmd, args) => String(spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000, windowsHide: true }).stdout || '')
    .split(/\r?\n/).map(l => l.trim().split(/\s+/).map(Number));
  if (process.platform === 'win32') {
    for (const [pid, priv, ws] of lines('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-Process -Id ' +
      pids.join(',') + ' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.PrivateMemorySize64) $($_.WorkingSet64)" }'])) {
      if (pid && ws >= 0) out[pid] = { priv: priv / 1048576, ws: ws / 1048576 };
    }
  } else if (process.platform === 'linux') {
    for (const pid of pids) {
      try {
        const t = fs.readFileSync('/proc/' + pid + '/smaps_rollup', 'utf8');
        const kb = k => Number((t.match(new RegExp('^' + k + ':\\s*(\\d+)', 'm')) || [])[1] || 0);
        out[pid] = { priv: (kb('Private_Clean') + kb('Private_Dirty')) / 1024, ws: kb('Rss') / 1024 };
      } catch (_) {}
    }
  } else {
    for (const [pid, rss] of lines('ps', ['-o', 'pid=,rss=', '-p', pids.join(',')])) if (pid && rss >= 0) out[pid] = { priv: null, ws: rss / 1024 };
  }
  return out;
}

// Every process memMetrics has named so far, so a step whose page is too busy to answer still gets its memory.
const known = new Map();

// `windows` maps a label ('DM', 'TV', 'TV (two maps)') to a CDP session; a window that closes drops out.
async function hold(dm, windows, seconds) {
  // On a page that draws a frame every few seconds each round trip costs that long, so the counter goes in once.
  for (const s of windows.values()) if (!s.lpInstalled) s.lpInstalled = await s.evaluate(INSTALL, 15000).then(() => true, () => false);
  const procs = new Map(), drawn = new Map(), stalls = new Map(), totals = { mem: [], cpu: [] };
  let lastList = [];
  // ⚠ BOUNDED BY THE CLOCK, NOT BY A COUNT OF READINGS: on a saturated machine one reading takes seconds, and each
  // document's rate is its frames over the time since its last reading.
  const started = Date.now();
  let lastRead = started, tick = 0;
  while (Date.now() - started < seconds * 1000) {
    tick++;
    await new Promise(r => setTimeout(r, Math.max(0, started + tick * 1000 - Date.now())));
    const [list, ...reads] = await Promise.all([dm.evaluate(METRICS, 15000).catch(() => null)]
      .concat([...windows.values()].map(s => s.evaluate(READ, 15000).catch(() => null))));
    const now = Date.now(), dt = (now - lastRead) / 1000;
    lastRead = now;
    let mem = 0, cpu = 0;
    for (const m of list || []) {
      if (!procs.has(m.pid)) procs.set(m.pid, { label: procLabel(m), mb: [], cpu: [] });
      known.set(m.pid, procLabel(m));
      const p = procs.get(m.pid);
      p.mb.push(m.workingSetKB / 1024);
      p.cpu.push(m.cpuPercent || 0);
      mem += m.workingSetKB / 1024;
      cpu += m.cpuPercent || 0;
    }
    if (list && list.length) { totals.mem.push(mem); totals.cpu.push(cpu); lastList = list; }
    [...windows.keys()].forEach((label, k) => {
      const r = reads[k];
      if (!r) return;
      stalls.set(label, Math.max(stalls.get(label) || 0, r.stallMs));
      for (const d of r.docs) {
        const key = d.name ? label + ' ' + d.name : label;
        if (!drawn.has(key)) drawn.set(key, { window: label, rates: [], frames: 0, gap: 0, secs: 0 });
        const f = drawn.get(key);
        f.rates.push(round(d.n / dt, 1)); f.frames += d.n; f.secs += dt; f.gap = Math.max(f.gap, d.gap);
      }
    });
  }
  const secs = (Date.now() - started) / 1000;
  const out = { seconds: round(secs, 1), readings: tick, drawn: {}, stallMs: Object.fromEntries(stalls), procs: [],
    memMB: null, privateMB: null, cpu: null, browserPid: null };
  for (const [key, f] of drawn) {
    out.drawn[key] = { window: f.window, avg: round(f.frames / Math.max(f.secs, 0.001), 1), worst: Math.min(...f.rates), worstGapMs: f.gap, perReading: f.rates };
  }
  // ⚠ NO READING FROM THE PAGE: memMetrics answers through the DM page, which a saturated machine can keep busy past
  // every reading of the step. The OS then gives one working set per process memMetrics named before.
  const os = osMemory(lastList.length ? lastList.map(m => m.pid) : [...known.keys()]);
  if (!lastList.length) {
    for (const [pid, m] of Object.entries(os)) {
      procs.set(Number(pid), { label: known.get(Number(pid)), mb: [m.ws], cpu: [] });
      totals.mem.push(m.ws);
    }
    if (totals.mem.length) { totals.mem = [totals.mem.reduce((a, b) => a + b, 0)]; out.memFromOs = true; }
  }
  const priv = Object.fromEntries(Object.entries(os).filter(e => e[1].priv != null).map(([pid, m]) => [pid, m.priv]));
  for (const [pid, p] of procs) {
    out.procs.push({ pid, label: p.label, mbAvg: round(avg(p.mb)), mbMax: round(Math.max(...p.mb)),
      privateMB: priv[pid] != null ? round(priv[pid]) : null, cpuAvg: p.cpu.length ? round(avg(p.cpu), 1) : null, cpuMax: p.cpu.length ? round(Math.max(...p.cpu), 1) : null });
    if (p.label === 'Browser') out.browserPid = pid;
  }
  out.procs.sort((a, b) => b.mbAvg - a.mbAvg);
  if (Object.keys(priv).length) out.privateMB = round(Object.values(priv).reduce((a, b) => a + b, 0));
  if (totals.mem.length) {
    out.memMB = { avg: round(avg(totals.mem)), max: round(Math.max(...totals.mem)) };
    if (totals.cpu.length) out.cpu = { avg: round(avg(totals.cpu), 1), max: round(Math.max(...totals.cpu), 1) };
  }
  return out;
}

module.exports = { hold };
