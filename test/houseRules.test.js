'use strict';

// The repo's house rules, checked the way CI sees them. Every limit is fixed. A file already past
// one sits in houseRules.allow.json and may shrink, never grow; once it is back under the limit
// its entry must go.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const lib = require('../.claude/hooks/guard-lib.js');
const ALLOW = require('./houseRules.allow.json');
// The axiom plugin's skill hint reads `skillHints` and the table in docs/ARCHITECTURE.md; CI cannot reach the plugin,
// so the table's reading (`docsFor` in its hooks/skill-hint.js) is copied here.
const SKILL_HINTS = require('../.claude/axiom.json').skillHints;
function docsFor(rel, text) {
  const topics = (cell) => [...String(cell || '').matchAll(/axiom:[\p{L}\p{N}_/-]+/gu)].map((m) => m[0]);
  const docs = (cell) => [...String(cell || '').matchAll(/\]\(([^)#\s]+)[^)]*\)/g)].map((m) => path.posix.join('docs', m[1]));
  let best = null;
  for (const line of String(text).split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 5 || !cells[1].includes('`')) continue;
    for (const m of cells[1].matchAll(/`([^`]+)`/g)) {
      const p = m[1].replace(/^\.\//, '');
      const hit = p.endsWith('/') ? rel.startsWith(p) : rel === p;
      if (hit && (!best || p.length > best.len)) best = { len: p.length, how: docs(cells[2]), why: topics(cells[3]) };
    }
  }
  return best && { how: best.how, why: best.why };
}

const ROOT = lib.ROOT;
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const MAX_COMMENT_PCT = 20;
const MAX_COMMENT_BLOCK = 8;
const MAX_FILE_LINES = 600;
// The Russian dictionary is data and grows with every label, so the line cap skips it.
const LINE_CAP_EXEMPT = new Set(Object.keys(ALLOW.noLineCap));

// History belongs in git and the brain. These markers have no present-tense use.
const HISTORY = /\b\d{4}-\d{2}-\d{2}\b|\ban earlier version\b|\b(?:was|were) (?:tried|rejected|reverted)\b|\b(?:in|since|until|before) v?\d+\.\d+\.\d+\b/i;

const shipped = lib.shippedJs().filter((rel) => rel !== 'src/ui/changelogData.js');

function measure() {
  const out = [];
  for (const rel of shipped) {
    const text = read(rel);
    const lines = text.split('\n');
    const kinds = lib.classifyLines(text);
    let run = 0;
    let longest = 0;
    const history = [];
    kinds.forEach((k, i) => {
      if (k === 'comment') {
        run++;
        longest = Math.max(longest, run);
        if (HISTORY.test(lines[i])) history.push(i + 1);
      } else {
        run = 0;
      }
    });
    out.push({ rel, lines: lines.length, longest, history });
  }
  return out;
}

// A figure per file, held against a fixed limit and the frozen exceptions.
function overLimit(figures, limit, allowed) {
  const faults = [];
  for (const [rel, n] of figures) {
    const cap = allowed[rel];
    if (n > limit && cap === undefined) faults.push(rel + ' is ' + n + ', over the limit of ' + limit);
    else if (cap !== undefined && n > cap) faults.push(rel + ' grew to ' + n + ' past its allowance of ' + cap);
    else if (cap !== undefined && n <= limit) faults.push(rel + ' is back under the limit: delete its entry in test/houseRules.allow.json');
  }
  for (const rel of Object.keys(allowed)) {
    if (!figures.some(([r]) => r === rel)) faults.push(rel + ' no longer exists: delete its entry in test/houseRules.allow.json');
  }
  return faults;
}

describe('house rules: shipped code', () => {
  const files = measure();

  it('keeps comments to at most ' + MAX_COMMENT_PCT + '% of shipped JavaScript', () => {
    const pct = lib.commentStats(shipped).pct;
    assert.ok(pct <= MAX_COMMENT_PCT,
      'comments are ' + pct.toFixed(1) + '% of shipped JavaScript. Keep the rule, one clause of why, ' +
      'and any warning about a real trap; cut restatements of the code.');
  });

  it('keeps change history out of comments', () => {
    const faults = overLimit(files.map((f) => [f.rel, f.history.length]), 0, ALLOW.historyComments);
    assert.deepEqual(faults, [], 'a comment tells the story of a change; that belongs in git or the brain');
  });

  it('keeps comment blocks to ' + MAX_COMMENT_BLOCK + ' lines', () => {
    const faults = overLimit(files.map((f) => [f.rel, f.longest]), MAX_COMMENT_BLOCK, ALLOW.commentBlocks);
    assert.deepEqual(faults, [], 'a long explanation belongs in docs/ARCHITECTURE.md, with a pointer here');
  });

  it('keeps every file to ' + MAX_FILE_LINES + ' lines', () => {
    const faults = overLimit(files.filter((f) => !LINE_CAP_EXEMPT.has(f.rel)).map((f) => [f.rel, f.lines]), MAX_FILE_LINES, ALLOW.fileLines);
    assert.deepEqual(faults, [], 'a file this long holds more than one concern; split one out into its own module');
  });
});

// Phrases that report a person's words. A decision is written as a decision.
const REPORTED_SPEECH = /\b(?:the user (?:said|asked)|the DM (?:said|ruled)|(?:he|she) ruled|I recommended)\b/gi;

function markdownIn(dir, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir + '/' + e.name;
    if (!e.isDirectory()) { if (e.name.endsWith('.md')) out.push(rel); } else if (rel !== '.claude/private' && rel !== '.claude/worktrees') markdownIn(rel, out);
  }
  return out;
}

// Reported speech in a text, found across a hard wrap.
const reportedSpeech = (text) => Array.from(text.replace(/\s*\r?\n\s*/g, ' ').matchAll(REPORTED_SPEECH), (m) => m[0]);

describe('house rules: docs and maps', () => {
  it('lists every module in both module maps, and nothing that is gone', () => {
    const namesIn = (text) => new Set([...text.matchAll(/`([A-Za-z0-9_./-]+\.js)`/g)].map((m) => m[1].split('/').pop().toLowerCase()));
    const modules = new Set();
    const take = (dir) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        if (e.isFile() && e.name.endsWith('.js')) modules.add(e.name.toLowerCase());
        if (e.isDirectory() && dir === 'src' && e.name !== 'css') take('src/' + e.name);
      }
    };
    take('src');
    take('electron');
    const everyJs = new Set();
    const walkAll = (dir) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name.startsWith('.git')) continue;
        if (e.isDirectory()) walkAll(dir + '/' + e.name);
        else if (e.name.endsWith('.js')) everyJs.add(e.name.toLowerCase());
      }
    };
    walkAll('.');
    const faults = [];
    for (const doc of ['docs/architecture/module-map.md', '.claude/rules/modules.md']) {
      const named = namesIn(read(doc));
      for (const m of modules) if (!named.has(m)) faults.push(doc + ' has no row for ' + m);
      for (const n of named) if (!everyJs.has(n)) faults.push(doc + ' names ' + n + ', which no longer exists');
    }
    assert.deepEqual(faults, []);
  });

  it('links only to files that exist', () => {
    const faults = [];
    for (const rel of ['CLAUDE.md', 'README.md', ...markdownIn('docs'), ...markdownIn('.claude')]) {
      const text = read(rel).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
      for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        const target = m[1].split('#')[0];
        if (!target || /^[a-z]+:/i.test(target)) continue;
        const file = path.resolve(ROOT, path.dirname(rel), decodeURI(target));
        // A link that climbs out of the repo is a GitHub page, such as the README's releases link.
        if (file.startsWith(ROOT + path.sep) && !fs.existsSync(file)) faults.push(rel + ' links to ' + m[1]);
      }
    }
    assert.deepEqual(faults, [], 'point the link at the file as it is now');
  });

  it('maps every code folder to its docs and its topic in ARCHITECTURE.md', () => {
    const table = read('docs/ARCHITECTURE.md');
    const faults = [];
    const folders = fs.readdirSync(path.join(ROOT, 'src'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => 'src/' + e.name + '/x.js');
    for (const rel of [...folders, 'electron/x.js', 'main.js', 'tools/rig/x.js', '.github/workflows/x.yml', 'site/x.html']) {
      const found = docsFor(rel, table);
      if (!found || !found.why.length || !found.how.length) faults.push(rel + ' has no row in the table');
    }
    assert.deepEqual(faults, [], 'add the row to "Where to read before changing code" in docs/ARCHITECTURE.md');
  });

  it('gives a file named in its own row that row, over its folder\'s', () => {
    const table = '| Code | How | Why |\n|---|---|---|\n| `src/render/` | [fog.md](architecture/fog.md) | `axiom:evermist/rendering-and-fog` |\n' +
      '| `src/render/effects.js` | [rooms.md](architecture/rooms.md) | `axiom:evermist/map-effects` |\n';
    assert.deepEqual(docsFor('src/render/effects.js', table).why, ['axiom:evermist/map-effects']);
    assert.deepEqual(docsFor('src/render/grid.js', table).why, ['axiom:evermist/rendering-and-fog']);
    assert.equal(docsFor('src/rendering/x.js', table), null);
  });

  it('points at a decision by its address, never at a document that moved to the brain', () => {
    const faults = [];
    for (const rel of ['CLAUDE.md', 'README.md', 'CONTRIBUTING.md', ...markdownIn('docs'), ...markdownIn('.claude')]) {
      for (const m of read(rel).matchAll(/\bdocs\/decisions\b|\b(?:DECISIONS|PRODUCT|BACKLOG)\.md\b/g)) faults.push(rel + ' names ' + m[0]);
    }
    assert.deepEqual(faults, [], 'write axiom:evermist/<topic> instead');
  });

  it('points no code comment at a document that is gone: the reason stands in the comment', () => {
    const code = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? code(dir + '/' + e.name) : /\.(?:js|css|html)$/.test(e.name) ? [dir + '/' + e.name] : []));
    // Release notes of old versions quote what they said then.
    const quoted = ['src/ui/changelogData.js', 'tools/build-changelog.js'], faults = [];
    for (const rel of ['main.js', 'preload.js', 'index.html', 'stage.html', 'splash.html', ...code('src'), ...code('electron'), ...code('tools')]) {
      if (quoted.includes(rel)) continue;
      read(rel).split('\n').forEach((l, i) => { if (/\bdocs\/(?:decisions|DECISIONS|PRODUCT)\b|\b(?:PRODUCT|BACKLOG)\.md\b|\bDECISIONS\b/.test(l)) faults.push(rel + ':' + (i + 1)); });
    }
    assert.deepEqual(faults, [], 'write the reason itself; no address of a decision goes into code');
  });

  it('keeps the load order in modules.md the same as index.html', () => {
    const block = read('.claude/rules/modules.md').split('## Load order')[1].split('```')[1];
    const doc = block.split(/→|\n/).map((s) => s.trim()).filter((s) => s.endsWith('.js'));
    const page = [...read('index.html').matchAll(/<script[^>]*\ssrc="([^"]+\.js)"/g)].map((m) => m[1].replace(/^src\//, ''));
    assert.deepEqual(doc, page, 'copy the <script src> order from index.html into the Load order block');
  });

  it('maps every file a skill claims to that skill, and only files that exist', () => {
    const faults = [];
    const present = new Set();
    for (const dir of ['', 'src', 'electron', ...fs.readdirSync(path.join(ROOT, 'src')).map((d) => 'src/' + d)]) {
      try {
        for (const f of fs.readdirSync(path.join(ROOT, dir))) present.add(f.toLowerCase());
      } catch { /* not a folder */ }
    }
    const owners = {};
    for (const [glob, slug] of Object.entries(SKILL_HINTS)) {
      if (!fs.existsSync(path.join(ROOT, '.claude/skills', slug, 'SKILL.md'))) faults.push(glob + ' maps to a missing skill ' + slug);
      if (!glob.startsWith('**/')) continue;
      const base = glob.slice(3).toLowerCase();
      owners[base] = slug;
      if (!present.has(base)) faults.push('axiom.json skillHints maps ' + glob + ', which no longer exists');
    }
    for (const slug of fs.readdirSync(path.join(ROOT, '.claude/skills'))) {
      const head = read('.claude/skills/' + slug + '/SKILL.md').split('\n').find((l) => l.startsWith('description:')) || '';
      const claimed = head.split(/Also load/)[0].match(/(?:src|electron)\/[\w/.-]+\.(?:js|css)/g) || [];
      for (const rel of claimed) {
        const base = rel.split('/').pop().toLowerCase();
        if (owners[base] !== slug) faults.push(slug + ' claims ' + rel + ', but axiom.json skillHints does not map it there');
      }
    }
    assert.deepEqual(faults, []);
  });

  // What a screen looks like or is set to on this computer: losing one loses none of the DM's work.
  const VIEW_KEYS = ['SEAT_TURN_KEY', 'NW_KEY', 'MU_VOL_KEY', 'SB_VOL_KEY', 'HC_OPENS_KEY', 'DOCK_PANE_KEY', 'DOCK_WIDTH_KEY', 'viewKey', 'c.shutKey',
    'GALLERY_MIGRATED_KEY', 'UP_MOVE_KEY', 'UP_SEEN_KEY', "'evermist-current-scene-id'", 'DOOR_SIZE_KEY', 'SR_RECENT_KEY', 'LAST_RUN_KEY', "'evermist.straightWalls'",
    "'evermist-auto-sync'", 'FX_ARMS_KEY', 'SLK_ASIDE_KEY', 'CB_COLS_KEY', 'CB_POS_KEY', 'MAP_COMPRESS_KEY', 'I18N_KEY', 'TOLD_KEY', 'TV_SCREEN_KEY', 'TV_SIZES_KEY',
    'COMPANION_OFF_KEY', 'HINTS_SEEN_KEY', 'HINTS_OFF_KEY',
    'NOTES_CAMPAIGN_AT_KEY',   // the time beside a text already saved
    'MT_KEY'];                 // module text: mtStore answers the failure, and the import panel shows it
  // The first `catch` after each write, whole.
  function savesUnreported(rel, text) {
    const faults = [];
    for (const m of text.matchAll(/localStorage\.setItem\(([^,]+),/g)) {
      if (VIEW_KEYS.includes(m[1])) continue;
      const at = text.indexOf('catch', m.index), open = text.indexOf('{', at);
      let depth = 0, end = open;
      for (; at >= 0 && end < text.length; end++) if (text[end] === '{') depth++; else if (text[end] === '}' && --depth === 0) break;
      if (at < 0 || !text.slice(open, end).includes('uiSaveFailed(')) faults.push(rel + ': the save of ' + m[1]);
    }
    return faults;
  }
  it('reports a failed save of the DM\'s data, in every writer', () => {
    assert.equal(savesUnreported('x.js', 'try { localStorage.setItem(NEW_KEY, v); } catch (_) {}').length, 1);
    const faults = shipped.filter((rel) => /^src\/(?!mcp|dev)/.test(rel)).flatMap((rel) => savesUnreported(rel, read(rel)));
    assert.deepEqual(faults, [], 'a failed save must reach the DM: call uiSaveFailed(kind, err) in its catch, or name the key in VIEW_KEYS');
    const stores = [['src/reference/recordStore.js', 'uiSaveFailed(o.failed'], ['src/spells/spellStore.js', "failed: 'spells'"],
      ['src/reference/articleStore.js', "failed: 'articles'"], ['src/scenes/sceneStore.js', "uiSaveFailed('maps'"]];
    assert.deepEqual(stores.filter(([rel, call]) => !read(rel).includes(call)), [], 'the maps, the spells and the articles report theirs from the store');
  });

  // Both load into every session and every agent; past 200 lines a memory file is followed less reliably.
  it('keeps CLAUDE.md and the process rules under 200 lines each', () => {
    for (const rel of ['CLAUDE.md', '.claude/rules/process.md']) {
      const lines = read(rel).split('\n').length;
      assert.ok(lines <= 200, rel + ' runs ' + lines + ' lines. Tighten a rule, or move one to the skill or doc that owns it.');
    }
  });

  it('reports nobody\'s words in the docs', () => {
    const faults = [];
    for (const rel of ['CLAUDE.md', ...markdownIn('docs'), ...markdownIn('.claude')]) {
      for (const h of reportedSpeech(read(rel))) faults.push(rel + ': "' + h + '"');
    }
    assert.deepEqual(faults, [], 'write the decision ("rejected on product grounds: ..."), not who said it');
  });

  it('catches reported speech and passes a decision', () => {
    assert.deepEqual(reportedSpeech('The DM said\nthey are not needed'), ['The DM said']);
    assert.deepEqual(reportedSpeech('He ruled it out. I recommended it.'), ['He ruled', 'I recommended']);
    assert.deepEqual(reportedSpeech('Rejected on product grounds: not needed.'), []);
  });

  it('names nobody in the public docs', () => {
    const prose = ['CLAUDE.md', 'README.md', 'docs/ARCHITECTURE.md', '.claude/rules/process.md',
      ...fs.readdirSync(path.join(ROOT, 'docs/architecture')).map((f) => 'docs/architecture/' + f)];
    const faults = [];
    for (const rel of prose) {
      for (const h of lib.findPersonRefsInText(read(rel))) faults.push(rel + ':' + h.line + ' ' + h.text);
    }
    for (const h of lib.findNarrative(read('.claude/rules/process.md'), [])) faults.push('.claude/rules/process.md:' + h.line + ' tells a story: ' + h.text);
    assert.deepEqual(faults, [], 'these files are public. Call the person "the DM" and state the step, not who said it');
  });
});
