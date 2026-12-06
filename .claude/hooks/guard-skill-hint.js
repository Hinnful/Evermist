#!/usr/bin/env node
'use strict';

/*
 * Skill trigger for the rule clusters that were moved out of CLAUDE.md.
 *
 * WHY: a pointer in CLAUDE.md is not a trigger - a link only fires if someone is
 * already reading that section, which is how ARCHITECTURE.md drifted seven modules
 * stale. Rules that left CLAUDE.md need something that fires on its own. This maps
 * the file about to be edited to the skill that owns its rules, and hands Claude a
 * line saying to load it.
 *
 * Non-blocking by design: `additionalContext` alone reaches the model on the next
 * request without denying the tool call, so a bad match costs one line, never a wedged
 * edit. Fires once per skill per session; the marker is keyed by session_id.
 *
 * NEVER add `permissionDecision` here. The only accepted values are allow/deny/ask;
 * anything else parks the tool call unrun and ends the turn mid-edit.
 *
 * Fail-open by design - any internal error exits 0 silently.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

// basename -> skill slug. fog.js is here for half-shroud, pdfText.js for the pdfjs
// asar resolution; neither is a DM-UI or module-text file by name.
const OWNERS = {
  'dock.js': 'dm-ui',
  'dock.css': 'dm-ui',
  'roompanel.js': 'dm-ui',
  'roomcard.js': 'dm-ui',
  'controlpanel.js': 'dm-ui',
  'colorpicker.js': 'dm-ui',
  'gridcalibrate.js': 'dm-ui',
  'toolbar.js': 'dm-ui',
  'shapemenu.js': 'dm-ui',
  'fogbar.js': 'dm-ui',
  'roomswitcher.js': 'dm-ui',
  'playersview.js': 'dm-ui',
  'editrow.js': 'dm-ui',
  'effectsrow.js': 'dm-ui',
  'effectpopup.js': 'dm-ui',
  'repairkeys.js': 'dm-ui',
  'toolpreset.js': 'dm-ui',
  'toolbar.css': 'dm-ui',
  'scenemanager.css': 'dm-ui',
  'roomcard.css': 'dm-ui',
  'music.css': 'dm-ui',
  'panes.css': 'dm-ui',
  'fog.js': 'dm-ui',
  'fogcontrols.js': 'dm-ui',
  'worldmap.js': 'dm-ui',
  'worldmapedit.js': 'dm-ui',
  'worldmist.js': 'dm-ui',
  'worldmap.css': 'dm-ui',
  'search.js': 'dm-ui',
  'search.css': 'dm-ui',
  'notespanel.js': 'dm-ui',
  'notestree.js': 'dm-ui',
  'noteseditor.js': 'dm-ui',
  'notesappears.js': 'dm-ui',
  'noteswindow.js': 'dm-ui',
  'noteswindow.css': 'dm-ui',
  'notestreedrag.js': 'dm-ui',
  'notesmapdrop.js': 'dm-ui',
  'librarylist.js': 'dm-ui',
  'moduletext.js': 'module-text',
  'moduletextpanel.js': 'module-text',
  'pdflayout.js': 'module-text',
  'pdfextract.js': 'module-text',
  'pdftext.js': 'module-text',
  'vttplan.js': 'floor-plan',
  'vttholes.js': 'floor-plan',
  'floorplan.js': 'floor-plan',
  'doorgeometry.js': 'floor-plan',
};

// Matched on PATH, not basename: a scenario file can be called anything.
const PATH_OWNERS = [{ re: /(^|\/)tools\/rig\//, slug: 'rig' }];

const BLURB = {
  rig: 'when to run the rig and when not to, how to write a scenario, and the traps that make one silently pass',
  'dm-ui':
    'room card layout and placement, room labels, half-shroud, and toolbar/control-panel button identity',
  'module-text':
    'module parsing, the heading/sub-location rules, PDF extraction, packaging traps, and the import panel',
  'floor-plan':
    'the UVTT coordinate convention, winding-not-area classification, and what the import refuses to do',
};

// The docs for a code path, read off the table in docs/DECISIONS.md. The longest matching
// path wins, so a file named in its own row beats the folder row that also holds it.
function docsFor(rel, decisionsText) {
  const docs = (cell) => [...cell.matchAll(/\]\(([^)]+)\)/g)].map((m) => path.posix.join('docs', m[1]));
  let best = null;
  for (const line of String(decisionsText).split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 5 || !cells[1].includes('`')) continue;
    for (const m of cells[1].matchAll(/`([^`]+)`/g)) {
      const p = m[1];
      const hit = p.endsWith('/') ? rel.startsWith(p) : rel === p;
      if (hit && (!best || p.length > best.len)) best = { len: p.length, how: docs(cells[2]), why: docs(cells[3]) };
    }
  }
  return best && { how: best.how, why: best.why };
}

function docsHint(fp, marker) {
  const root = path.join(__dirname, '..', '..');
  const rel = path.relative(root, path.resolve(String(fp))).replace(/\\/g, '/');
  if (rel.startsWith('..') || rel.startsWith('docs/') || rel.startsWith('.claude/')) return null;
  const found = docsFor(rel, fs.readFileSync(path.join(root, 'docs/DECISIONS.md'), 'utf8'));
  if (!found || !found.why.length) return null;
  const key = 'docs:' + found.why.join(',');
  if (alreadyFired(marker, key)) return null;
  markFired(marker, key);
  return 'DOCS HINT: ' + rel + ' is explained in ' + found.how.join(', ') + ' (how it works now) and ' +
    found.why.join(', ') + ' (what was settled and rejected). These files are long: list their headings ' +
    '(grep "^##") and read only the sections and live entries on what you are changing, never the History. ' +
    'File a new call there at /commit. If you have read them this session, ignore this.';
}

function readStdin() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    return raw && raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function markerPath(sessionId) {
  const safe = String(sessionId || 'nosession').replace(/[^A-Za-z0-9_-]/g, '');
  return path.join(os.tmpdir(), 'evermist-skill-hint-' + safe + '.json');
}

function alreadyFired(file, slug) {
  try {
    const fired = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(fired) && fired.indexOf(slug) !== -1;
  } catch {
    return false;
  }
}

function markFired(file, slug) {
  try {
    let fired = [];
    try {
      const prev = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(prev)) fired = prev;
    } catch {
      /* first hit this session */
    }
    fired.push(slug);
    fs.writeFileSync(file, JSON.stringify(fired));
  } catch {
    /* fail-open: worst case the hint repeats */
  }
}

function main() {
  const payload = readStdin();
  const fp = payload && payload.tool_input && payload.tool_input.file_path;
  if (!fp) process.exit(0);

  const marker = markerPath(payload.session_id);
  const messages = [];

  const posix = String(fp).replace(/\\/g, '/');
  const base = path.basename(posix).toLowerCase();
  const byPath = PATH_OWNERS.find((p) => p.re.test(posix));
  const slug = OWNERS[base] || (byPath && byPath.slug);
  if (slug && !alreadyFired(marker, slug)) {
    markFired(marker, slug);
    messages.push(
      'SKILL HINT: ' +
        path.basename(String(fp).replace(/\\/g, '/')) +
        ' is governed by rules that live in the `' +
        slug +
        '` skill, not in CLAUDE.md. Load it with the Skill tool before editing - it ' +
        'carries the binding rules for ' +
        (BLURB[slug] || 'this file') +
        '. If you have already read it this session, ignore this.'
    );
  }

  try {
    const docs = docsHint(fp, marker);
    if (docs) messages.push(docs);
  } catch {
    /* fail-open: no table, no hint */
  }

  if (messages.length === 0) process.exit(0);

  // stderr reaches the transcript on a non-blocking error path; stdout is what the
  // model actually sees. Only the JSON is authoritative.
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        additionalContext: messages.join('\n\n'),
      },
    })
  );
  process.exit(0);
}

if (require.main === module) {
  try {
    main();
  } catch {
    process.exit(0);
  }
}

module.exports = { OWNERS, PATH_OWNERS, docsFor };
