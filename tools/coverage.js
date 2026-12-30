#!/usr/bin/env node
'use strict';

// coverage.js — what the coverage walk found, told in full:
//
//   npm run rig -- coverage                               reads every surface, writes coverage.json (its path is in the log)
//   EVERMIST_RIG_CONTROLS=<log> npm run rig -- controls   operates every control and writes down which
//   node tools/coverage.js <coverage.json> [log …]        violations, surfaces nobody opened, reuse, controls nobody operates
//
// An audit's tool, run by hand; no gate runs it.
//
// A log is what EVERMIST_RIG_CONTROLS=<file> had a scenario or tools/behaviour-check.js write, named after it.

const fs = require('fs');
const path = require('path');
const controls = require('./rig/scenarios/controls');
const { reuse, operated, surfaces } = require('./coverage/report');

function report(all, logs) {
  const out = [], say = (s = '') => out.push(s);
  const faults = Object.values(all.faults), by = {};
  for (const f of faults) (by[f.why] = by[f.why] || []).push(f);
  say('# Violations: ' + faults.length + ' kinds, ' + faults.reduce((n, f) => n + f.n, 0) + ' elements');
  for (const [why, list] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    say('\n## ' + why + ': ' + list.length);
    for (const f of list) say(['- ' + f.kind, f.as && '[' + f.as + ']', 'x' + f.n, f.rule, 'on ' + f.surface, '"' + f.text + '"'].filter(Boolean).join(' · '));
  }
  const s = surfaces(all), n = (l) => l.filter((x) => x.open).length + ' of ' + l.length;
  say('\n# Surfaces opened: ' + n(s.opens) + ' made by a script, ' + n(s.boxes) + ' blocks of the page, ' + n(s.texts) + ' texts of a dialog, a notice or a hint');
  for (const o of [...s.opens, ...s.boxes, ...s.texts].filter((x) => !x.open)) say('- not opened: ' + o.file + ':' + o.line + ' ' + (o.id || o.call + ' in ' + o.by));
  for (const m of all.missed || []) say('- the walk could not: ' + m);
  say('\n# Painting rules no element on screen met: ' + s.unmet.length);
  for (const r of s.unmet) say('- ' + r.file + ' ' + r.sel + (r.pseudo ? '::' + r.pseudo : ''));
  say('\n# Reuse: places in the code that use each component');
  for (const r of reuse()) say('- ' + r.name + ' (' + r.kind + '): ' + r.places + (r.only ? ', only in ' + r.only + ' (why: registry.md, "One place")' : ' in ' + r.files + ' files'));
  const c = operated(all, logs, controls), done = (l) => l.filter((x) => x.by.length), open = c.filter((x) => !x.by.length && !x.left), on = {};
  for (const x of c) (on[x.surface] = on[x.surface] || []).push(x);
  say('\n# Controls whose result a check saw: ' + done(c).length + ' of ' + c.length + '; left with a reason ' + c.filter((x) => !x.by.length && x.left).length + '; nobody operates ' + open.length);
  for (const [surface, l] of Object.entries(on).sort()) {
    const bare = l.filter((x) => open.includes(x));
    say('- ' + surface + ': ' + done(l).length + ' of ' + l.length + (bare.length ? ', nobody operates ' + bare.length : ''));
    for (const x of bare) say('  - NO · ' + x.key + (x.title || x.text ? ' "' + (x.title || x.text).replace(/\s+/g, ' ').slice(0, 50) + '"' : '') + (x.byKey ? ' · only its key ' + x.byKey : x.onStage ? ' · only its twin on the catalog\'s stage' : ''));
  }
  say('\n# Left out of the controls\' check, and why (tools/rig/scenarios/controls.js, LEFT)');
  for (const x of c.filter((y) => !y.by.length && y.left)) say('- ' + x.surface + ' · ' + x.key + ': ' + x.left);
  return out.join('\n') + '\n';
}

if (require.main === module) {
  const [file, ...rest] = process.argv.slice(2);
  if (!file) { console.error('coverage: name the coverage.json of a walk (npm run rig -- coverage)'); process.exit(2); }
  process.stdout.write(report(JSON.parse(fs.readFileSync(file, 'utf8')), rest.map((f) => [path.basename(f).replace(/\.\w+$/, ''), fs.readFileSync(f, 'utf8')])));
}
