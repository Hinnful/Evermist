'use strict';

// surfaces.js — every place in the code that puts something on screen, read from the source, so a surface nobody opened
// is itself reported. Two kinds: an opener (a call of the shared part that shows a window, a menu, a pop-out, a dialog, a
// toast, a hint or an empty state) and a block of index.html that starts hidden or stands in a pane. The walk
// (rig/scenarios/coverage.js) says which ran: V8's own block coverage for a call, a visible box for a block.

const fs = require('fs');
const path = require('path');
const { ROOT } = require('./registry');

// The shared parts that show a surface. A dialog, a notice and a hint are one drawn thing filled with words, so their
// calls are listed as texts of it (`text`), apart from the surfaces.
const OPENERS = {
  motionShow: 'opens', uiMenuOpen: 'menu', uiMenuShow: 'menu', uiSurfaceOpen: 'pop-out', libEmptyState: 'empty state',
  showToast: 'toast', toastEl: 'toast', showUndoToast: 'toast', upToast: 'toast',
  confirmDialog: 'text', messageDialog: 'text', noticeToast: 'text', _hintShow: 'text',
};
const HOMES = new Set(['src/ui/motion.js', 'src/ui/menu.js']);

function scripts(root = ROOT) {
  const out = [];
  const walk = (rel) => { for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const r = rel + '/' + e.name;
    if (e.isDirectory()) walk(r); else if (e.name.endsWith('.js') && !/changelogData|\/dev\//.test(r)) out.push([r, fs.readFileSync(path.join(root, r), 'utf8')]);
  } };
  walk('src');
  return out;
}
const lineOf = (text, at) => text.slice(0, at).split('\n').length;
// Comments blanked with their length kept, so an offset still names the same place.
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[\s;{}(),])\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));

function openers(files = scripts()) {
  const out = [];
  for (const [file, raw] of files) {
    const text = code(raw);
    for (const m of text.matchAll(/(?<![\w$.'"])([A-Za-z_$][\w$]*)\s*\(/g)) {
      const kind = Object.hasOwn(OPENERS, m[1]) && OPENERS[m[1]];
      if (!kind || HOMES.has(file) || /function\s+$/.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
      const before = [...text.slice(0, m.index).matchAll(/(?:^|\n)\s*(?:async\s+)?(?:function\s+([\w$]+)|(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\(|[\w$]+\s*=>)|([\w$]+)\s*\([^)\n]*\)\s*\{)/g)]
        .filter((x) => !/^(?:if|for|while|switch|catch|return)$/.test(x[1] || x[2] || x[3])).pop();
      out.push({ file, line: lineOf(raw, m.index), at: m.index, call: m[1], kind, by: before ? before[1] || before[2] || before[3] : '' });
    }
  }
  return out;
}

// The blocks of a page that are shown and hidden: hidden at first, a pane, a section, a row of tools, a window.
function blocks(html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) {
  const out = [];
  const text = html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  for (const m of text.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const [, tag, attrs, id] = m;
    if (/^(?:script|canvas|svg|input)$/.test(tag) || /tb-backend/.test(attrs)) continue;
    if (!/(?<=="[^"]*"\s|^\s)hidden(?=[\s>]|$)|display:\s*none|data-pane=|\b(?:dk-sec|ui-sec|tb-group|ui-pop|ui-win|ui-over|ui-bar|ui-tools|ui-whead|ui-field|ui-pic|ui-empty|ui-toast)\b/.test(attrs)) continue;
    out.push({ file: 'index.html', line: lineOf(html, m.index), id });
  }
  return out;
}

// Which openers ran: `coverage` is Profiler.takePreciseCoverage's result, by the smallest range round the call.
function ran(list, coverage) {
  const byFile = new Map();
  for (const s of coverage) { const f = /\/(src\/[^?#]+\.js)/.exec(decodeURIComponent(s.url)); if (f) { if (!byFile.has(f[1])) byFile.set(f[1], []); byFile.get(f[1]).push(s); } }
  const out = new Set();
  list.forEach((o, i) => {
    for (const s of byFile.get(o.file) || []) {
      let best = null;
      for (const fn of s.functions) for (const r of fn.ranges) if (r.startOffset <= o.at && o.at < r.endOffset && (!best || r.endOffset - r.startOffset < best.endOffset - best.startOffset)) best = r;
      if (best && best.count > 0) out.add(i);
    }
  });
  return out;
}

module.exports = { openers, blocks, ran, scripts, code, lineOf, OPENERS };
