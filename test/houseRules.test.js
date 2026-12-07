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
// The harness plugin's skill hint reads `skillHints` and the DECISIONS.md table; CI cannot reach the plugin, so the
// table's reading (`docsFor` in its hooks/skill-hint.js) is copied here.
const SKILL_HINTS = require('../.claude/harness.json').skillHints;
function docsFor(rel, text) {
  const docs = (cell) => [...String(cell || '').matchAll(/\]\(([^)#\s]+)[^)]*\)/g)].map((m) => path.posix.join('docs', m[1]));
  let best = null;
  for (const line of String(text).split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 5 || !cells[1].includes('`')) continue;
    for (const m of cells[1].matchAll(/`([^`]+)`/g)) {
      const p = m[1].replace(/^\.\//, '');
      const hit = p.endsWith('/') ? rel.startsWith(p) : rel === p;
      if (hit && (!best || p.length > best.len)) best = { len: p.length, how: docs(cells[2]), why: docs(cells[3]) };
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
const LINE_CAP_EXEMPT = new Set(['src/i18n/ru.js']);
const MAX_BACKLOG_BYTES = 30000;
const MAX_LEDGER_ENTRY_LINES = 14;
const LEDGER_TAGS = ['SETTLED', 'REJECTED', 'REVERTED', 'PARKED', "WON'T FIX", 'SHIPPED', 'REOPENED'];

// History belongs in git and the decisions ledger. These markers have no present-tense use.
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
    assert.deepEqual(faults, [], 'a comment tells the story of a change; that belongs in git or docs/DECISIONS.md');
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

  it('maps every code folder to its docs in DECISIONS.md, and lists every decisions file', () => {
    const table = read('docs/DECISIONS.md');
    const faults = [];
    const folders = fs.readdirSync(path.join(ROOT, 'src'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => 'src/' + e.name + '/x.js');
    for (const rel of [...folders, 'electron/x.js', 'main.js', 'tools/rig/x.js', '.github/workflows/x.yml', 'site/x.html']) {
      const found = docsFor(rel, table);
      if (!found || !found.why.length || !found.how.length) faults.push(rel + ' has no row in the DECISIONS.md table');
    }
    for (const f of fs.readdirSync(path.join(ROOT, 'docs/decisions'))) if (!table.includes('](decisions/' + f + ')')) faults.push('docs/DECISIONS.md does not list decisions/' + f);
    assert.deepEqual(faults, [], 'add the row or the link to docs/DECISIONS.md');
  });

  it('gives a file named in its own row that row, over its folder\'s', () => {
    const table = '| Code | How | Why |\n|---|---|---|\n| `src/render/` | [fog.md](architecture/fog.md) | [rendering-and-fog.md](decisions/rendering-and-fog.md) |\n' +
      '| `src/render/effects.js` | [rooms.md](architecture/rooms.md) | [map-effects.md](decisions/map-effects.md) |\n';
    assert.deepEqual(docsFor('src/render/effects.js', table).why, ['docs/decisions/map-effects.md']);
    assert.deepEqual(docsFor('src/render/grid.js', table).why, ['docs/decisions/rendering-and-fog.md']);
    assert.equal(docsFor('src/rendering/x.js', table), null);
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
      if (!present.has(base)) faults.push('harness.json skillHints maps ' + glob + ', which no longer exists');
    }
    for (const slug of fs.readdirSync(path.join(ROOT, '.claude/skills'))) {
      const head = read('.claude/skills/' + slug + '/SKILL.md').split('\n').find((l) => l.startsWith('description:')) || '';
      const claimed = head.split(/Also load/)[0].match(/(?:src|electron)\/[\w/.-]+\.(?:js|css)/g) || [];
      for (const rel of claimed) {
        const base = rel.split('/').pop().toLowerCase();
        if (owners[base] !== slug) faults.push(slug + ' claims ' + rel + ', but harness.json skillHints does not map it there');
      }
    }
    assert.deepEqual(faults, []);
  });

  it('reports a failed save of campaign data, in every writer', () => {
    const writers = {
      'src/notes/notesPanel.js': ['NOTES_CAMPAIGN_KEY', 'NOTES_PLACES_KEY', 'NOTES_ROADS_KEY'],
      'src/notes/notesEntries.js': ['NOTES_ENTRIES_KEY'],
      'src/world/worldPlaces.js': ['WM_SHAPES_KEY'],
      'src/world/worldRoads.js': ['WR_KEY'],
      'src/world/worldParty.js': ['WPT_KEY'],
      'src/scenes/sceneGroups.js': ['SM_GROUPS_KEY'],
    };
    const faults = [];
    for (const [rel, keys] of Object.entries(writers)) {
      const text = read(rel);
      for (const key of keys) {
        const at = [];
        for (let i = text.indexOf('localStorage.setItem(' + key); i >= 0; i = text.indexOf('localStorage.setItem(' + key, i + 1)) at.push({ index: i });
        if (!at.length) faults.push(rel + ' no longer writes ' + key + ' - update this list');
        for (const m of at) {
          const c = text.indexOf('catch', m.index);
          const open = c < 0 ? -1 : text.indexOf('{', c);
          let depth = 0, end = open;
          for (; end >= 0 && end < text.length; end++) {
            if (text[end] === '{') depth++;
            else if (text[end] === '}' && --depth === 0) break;
          }
          const body = open < 0 ? '' : text.slice(open, end);
          if (!body.includes('notesSaveFailed(')) faults.push(rel + ': the save of ' + key + ' is not followed by a catch that calls notesSaveFailed');
        }
      }
    }
    assert.deepEqual(faults, [], 'a failed save of campaign data must reach the DM: call notesSaveFailed(kind, err)');
  });

  it('keeps the backlog under ' + MAX_BACKLOG_BYTES / 1000 + ' KB', () => {
    const bytes = Buffer.byteLength(read('docs/BACKLOG.md'));
    assert.ok(bytes <= MAX_BACKLOG_BYTES,
      'docs/BACKLOG.md is ' + bytes + ' bytes. It holds open items only; closed work goes to the decisions ledger or nowhere.');
  });

  // Both load into every session and every agent; past 200 lines a memory file is followed less reliably.
  it('keeps CLAUDE.md and the process rules under 200 lines each', () => {
    for (const rel of ['CLAUDE.md', '.claude/rules/process.md']) {
      const lines = read(rel).split('\n').length;
      assert.ok(lines <= 200, rel + ' runs ' + lines + ' lines. Tighten a rule, or move one to the skill or doc that owns it.');
    }
  });

  it('keeps every ledger entry tagged and short', () => {
    const ledgers = ['docs/DECISIONS.md', 'docs/PRODUCT.md',
      ...fs.readdirSync(path.join(ROOT, 'docs/decisions')).map((f) => 'docs/decisions/' + f)];
    const faults = [];
    for (const rel of ledgers) {
      const { entries } = lib.analyze(read(rel));
      for (const e of lib.findUntagged(entries, LEDGER_TAGS)) faults.push(rel + ':' + e.line + ' has no status tag');
      for (const e of entries) {
        if (e.lines > MAX_LEDGER_ENTRY_LINES && !ALLOW.longLedgerEntries.includes(e.name)) {
          faults.push(rel + ':' + e.line + ' runs ' + e.lines + ' lines, over ' + MAX_LEDGER_ENTRY_LINES);
        }
      }
    }
    assert.deepEqual(faults, []);
  });

  it('reports nobody\'s words in the docs', () => {
    const files = ['CLAUDE.md', ...markdownIn('docs'), ...markdownIn('.claude')];
    const ledger = /^docs\/(?:DECISIONS|PRODUCT)\.md$|^docs\/decisions\//;
    const faults = [];
    for (const rel of files) {
      let text = read(rel);
      // A ledger's preamble quotes the banned phrasing to rule it out, so only its entries are read.
      if (ledger.test(rel)) text = lib.analyze(text).entries.map((e) => [e.heading, ...e.body.map((l) => l.text)].join('\n')).join('\n');
      for (const h of reportedSpeech(text)) faults.push(rel + ': "' + h + '"');
    }
    assert.deepEqual(faults, [], 'write the decision ("rejected on product grounds: ..."), not who said it');
  });

  it('catches reported speech and passes a decision', () => {
    assert.deepEqual(reportedSpeech('The DM said\nthey are not needed'), ['The DM said']);
    assert.deepEqual(reportedSpeech('He ruled it out. I recommended it.'), ['He ruled', 'I recommended']);
    assert.deepEqual(reportedSpeech('Rejected on product grounds: not needed.'), []);
  });

  it('names nobody in the public docs', () => {
    const prose = ['CLAUDE.md', 'README.md', 'docs/ARCHITECTURE.md', '.claude/rules/process.md', 'docs/BACKLOG.md',
      ...fs.readdirSync(path.join(ROOT, 'docs/architecture')).map((f) => 'docs/architecture/' + f)];
    // A ledger's preamble quotes the banned phrasing to rule it out, so only its entries are read.
    const ledgers = ['docs/DECISIONS.md', 'docs/PRODUCT.md',
      ...fs.readdirSync(path.join(ROOT, 'docs/decisions')).map((f) => 'docs/decisions/' + f)];
    const faults = [];
    for (const rel of prose) {
      for (const h of lib.findPersonRefsInText(read(rel))) faults.push(rel + ':' + h.line + ' ' + h.text);
    }
    for (const rel of ledgers) {
      for (const h of lib.findPersonRefs(lib.analyze(read(rel)).entries)) faults.push(rel + ':' + h.line + ' ' + h.text);
    }
    for (const h of lib.findNarrative(read('.claude/rules/process.md'), [])) faults.push('.claude/rules/process.md:' + h.line + ' tells a story: ' + h.text);
    assert.deepEqual(faults, [], 'these files are public. Call the person "the DM" and state the step, not who said it');
  });
});
