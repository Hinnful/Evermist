'use strict';
// report.js — what the machine is, how loaded it was before the probe, and the one plain-text report: a table per
// step first, the raw JSON after. ⚠ NO USER NAME AND NO PATH: nothing path-shaped is collected, and the finished
// text is scrubbed of the user's name, home folder and computer name as a backstop.

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');

function sh(cmd, args) {
  try {
    const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000, windowsHide: true });
    return r.status === 0 ? String(r.stdout || '').trim() : '';
  } catch (_) { return ''; }
}

// One OS call per platform: physical cores, mains or battery, and the OS's own name.
function osFacts() {
  if (process.platform === 'win32') {
    const ps = '$c=(Get-CimInstance Win32_Processor | Measure-Object NumberOfCores -Sum).Sum;' +
      '$b=Get-CimInstance Win32_Battery | Select-Object -First 1;$o=(Get-CimInstance Win32_OperatingSystem).Caption;' +
      '[pscustomobject]@{cores=$c;battery=[bool]$b;status=$b.BatteryStatus;charge=$b.EstimatedChargeRemaining;os=$o} | ConvertTo-Json -Compress';
    let j = {};
    try { j = JSON.parse(sh('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps]) || '{}'); } catch (_) {}
    const power = !j.battery ? 'mains (no battery)' : (j.status === 1 ? 'battery' : 'mains') + ', battery ' + j.charge + '%';
    return { cores: j.cores || null, power, osName: j.os || '' };
  }
  if (process.platform === 'darwin') {
    const batt = sh('pmset', ['-g', 'batt']);
    const pct = (batt.match(/(\d+)%/) || [])[1];
    const power = /AC Power/.test(batt) ? 'mains' + (pct ? ', battery ' + pct + '%' : '') : pct ? 'battery, ' + pct + '%' : 'unknown';
    return { cores: Number(sh('sysctl', ['-n', 'hw.physicalcpu'])) || null, power, osName: 'macOS ' + sh('sw_vers', ['-productVersion']) };
  }
  const pairs = new Set();
  let phys = '';
  try {
    for (const line of fs.readFileSync('/proc/cpuinfo', 'utf8').split('\n')) {
      const m = line.match(/^(physical id|core id)\s*:\s*(\d+)/);
      if (m && m[1] === 'physical id') phys = m[2];
      else if (m) pairs.add(phys + ':' + m[2]);
    }
  } catch (_) {}
  let power = 'mains (no battery)';
  try {
    const base = '/sys/class/power_supply';
    const read = (d, f) => { try { return fs.readFileSync(base + '/' + d + '/' + f, 'utf8').trim(); } catch (_) { return ''; } };
    const all = fs.readdirSync(base);
    // A wireless mouse's battery reports scope Device; only the machine's own counts.
    const bat = all.find(d => read(d, 'type') === 'Battery' && read(d, 'scope') !== 'Device');
    const ac = all.find(d => read(d, 'type') === 'Mains');
    if (bat) power = (ac && read(ac, 'online') === '1' ? 'mains' : 'battery') + ', battery ' + read(bat, 'capacity') + '%';
  } catch (_) {}
  let osName = '';
  try { osName = (fs.readFileSync('/etc/os-release', 'utf8').match(/^PRETTY_NAME="?([^"\n]*)/m) || [])[1] || ''; } catch (_) {}
  return { cores: pairs.size || null, power, osName };
}

function memAvailable() {
  if (process.platform === 'linux') {
    try { return Number(fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s*(\d+)/)[1]) * 1024; } catch (_) {}
  }
  return os.freemem();
}

// How busy the machine is with everything else, over `ms`, before the probe's own Evermist starts.
async function machineLoad(ms) {
  const snap = () => os.cpus().reduce((a, c) => {
    const t = c.times;
    a.idle += t.idle; a.total += t.user + t.nice + t.sys + t.idle + t.irq;
    return a;
  }, { idle: 0, total: 0 });
  const a = snap();
  await new Promise(r => setTimeout(r, ms));
  const b = snap();
  const busy = 1 - (b.idle - a.idle) / Math.max(1, b.total - a.total);
  return { cpuBusyPct: Math.round(busy * 1000) / 10, memUsedMB: Math.round((os.totalmem() - memAvailable()) / 1048576) };
}

function hardware() {
  const f = osFacts();
  const cpus = os.cpus();
  return {
    os: [f.osName, os.type() + ' ' + os.release(), os.arch()].filter(Boolean).join(', '),
    cpu: cpus[0] ? cpus[0].model.trim() : 'unknown',
    cpuMHz: cpus[0] ? cpus[0].speed : null,
    coresPhysical: f.cores,
    threads: cpus.length,
    threadsUsable: typeof os.availableParallelism === 'function' ? os.availableParallelism() : cpus.length,
    ramMB: Math.round(os.totalmem() / 1048576),
    power: f.power,
  };
}

function scrub(text) {
  let out = text;
  const secrets = [];
  try { secrets.push(os.homedir()); } catch (_) {}
  try { secrets.push(os.userInfo().username); } catch (_) {}
  try { secrets.push(os.hostname()); } catch (_) {}
  for (const s of secrets.filter(x => x && x.length > 2).sort((a, b) => b.length - a.length)) {
    out = out.split(s).join('<hidden>');
    out = out.split(s.replace(/\\/g, '/')).join('<hidden>');
  }
  return out.replace(/(?<![A-Za-z])[A-Za-z]:[\\/][^\s"')]*|(?:\/(?:home|Users|tmp|var|private)\/)[^\s"')]*/g, '<path>');
}

const pad = (s, n) => { const t = String(s); return t.length < n ? t.padEnd(n) : t + '  '; };
// One window's documents: its own page, or in two-map mode a column or TV half each ("A 29.8/41", ...).
function drawnCell(step, isWindow) {
  const docs = Object.entries(step.drawn || {}).filter(([, d]) => isWindow(d.window));
  if (!docs.length) return '-';
  return docs.map(([key, d]) => {
    const part = key.split(' ').pop();
    return (/^[A-Z]$/.test(part) ? part + ' ' : '') + d.avg + '/' + d.worstGapMs;
  }).join('  ');
}

function write(file, data) {
  const L = [];
  L.push('Evermist load probe report', '');
  const h = data.hardware;
  L.push('Evermist        ' + (data.app.version || 'unknown') + (data.app.packaged === false ? ' (development copy)' : ''));
  L.push('OS              ' + h.os);
  L.push('CPU             ' + h.cpu + ', ' + (h.coresPhysical || '?') + ' cores, ' + h.threads + ' threads' +
    (h.threadsUsable !== h.threads ? ' (' + h.threadsUsable + ' usable)' : '') + (h.cpuMHz ? ', ' + h.cpuMHz + ' MHz' : ''));
  L.push('RAM             ' + (h.ramMB / 1024).toFixed(1) + ' GB');
  L.push('GPU             ' + (data.app.gpu || 'unknown') + (data.app.softwareDrawing ? '  [software drawing]' : ''));
  L.push('Screens         ' + (data.app.screens || 'unknown'));
  L.push('Power           ' + h.power);
  L.push('Before start    other programs used ' + data.before.cpuBusyPct + '% CPU and ' + data.before.memUsedMB + ' MB of memory');
  if (data.sandbox) L.push('Sandbox         ' + data.sandbox);
  L.push('Update check    ' + (data.app.update || 'unknown'));
  L.push('Run             ' + data.started + ', ' + data.steps.length + ' steps, ' + data.holdS + ' s each' +
    (data.totalMin != null ? ', ' + data.totalMin + ' minutes in all' : ''));
  for (const p of data.prep || []) L.push('Prepared        ' + p.what + ' in ' + p.s + ' s' + (p.failed ? ': FAILED, ' + p.failed : ''));
  L.push('');
  L.push('drawn fps: frames the app actually drew per second, average / longest gap between two frames in ms. The app');
  L.push('draws at most 30 a second (the TV 60 while its fog changes). In two-map mode each column and each TV half is its own entry (A, B).');
  L.push('working set: all Evermist processes summed, average / max; pages two processes share are counted twice. "(OS)":' +
    ' the app was too busy to answer, so one reading from the OS at the end of the step.');
  L.push('private: memory no other process shares, summed, one reading at the end of the step (from the OS).');
  L.push('CPU: Electron\'s own figure, the share of the whole processor, every thread counted (100 = all busy).');
  L.push('');
  L.push(pad('#', 3) + pad('step', 30) + pad('DM drawn fps', 22) + pad('TV drawn fps', 22) + pad('working set MB', 16) +
    pad('private MB', 12) + pad('CPU % avg/max', 15) + 'setup s');
  for (const s of data.steps) {
    L.push(pad(s.n, 3) + pad(s.name, 30) + pad(drawnCell(s, w => w === 'DM'), 22) + pad(drawnCell(s, w => w !== 'DM'), 22) +
      pad(s.memMB ? (s.memFromOs ? s.memMB.avg + ' (OS)' : s.memMB.avg + ' / ' + s.memMB.max) : '-', 16) + pad(s.privateMB != null ? s.privateMB : '-', 12) +
      pad(s.cpu ? s.cpu.avg + ' / ' + s.cpu.max : '-', 15) + s.setupS);
  }
  L.push('');
  for (const s of data.steps) {
    L.push('Step ' + s.n + ': ' + s.name + (s.error ? '   SETUP FAILED: ' + s.error : '') + (s.check ? '   (' + s.check + ')' : ''));
    const stalls = Object.entries(s.stallMs || {}).map(([w, ms]) => w + ' ' + ms + ' ms').join(', ');
    if (stalls) L.push('  longest page stall (no frame at all): ' + stalls);
    for (const p of s.procs) {
      L.push('  ' + pad(p.label, 26) + pad('working set ' + p.mbAvg + ' MB (max ' + p.mbMax + ')', 34) +
        pad(p.privateMB != null ? 'private ' + p.privateMB + ' MB' : '', 18) + (p.cpuAvg != null ? 'CPU ' + p.cpuAvg + '% (max ' + p.cpuMax + ')' : 'CPU not read'));
    }
  }
  if (data.notes.length) { L.push('', 'Notes'); for (const n of data.notes) L.push('  ' + n); }
  L.push('', 'Raw data (JSON)', JSON.stringify(data, null, 1));
  fs.writeFileSync(file, scrub(L.join('\n')) + '\n');
  return file;
}

module.exports = { hardware, machineLoad, write, scrub };
