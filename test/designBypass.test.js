'use strict';

// The ways round the design system (.claude/rules/design-method.md): what draws or answers a press past the shared part
// and so past every scan of test/designSystem.test.js. One scan a way, each seen biting on a fixture. A place that is
// right as it is stands in a short closed list with its reason; a new one there is a decision.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { tally, trees, find, above, isFn, textOf, nameOf, isCall, stringOf } = require('../tools/coverage/scan');
const { scripts, lineOf } = require('../tools/coverage/surfaces');
const { JOBS } = require('../tools/coverage/registry');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const PAGES = ['index.html', 'stage.html', 'splash.html'].map((f) => [f, read(f)]);
const CODE = scripts().concat(PAGES), TREES = trees(CODE);
const SHEETS = fs.readdirSync(path.join(ROOT, 'src/css')).filter((f) => f.endsWith('.css')).map((f) => ['src/css/' + f, read('src/css/' + f)]).concat(PAGES);

const js = (text, file = 'src/ui/x.js') => trees([[file, text]]);
const faults = ({ where }) => Object.values(where).flatMap((list) => list);
// One scan's hits as "file:line what".
const scan = (rule, look) => { const { found, where, hit } = tally(rule); look((file, raw, at, what) => hit(file, file + ':' + lineOf(raw, at) + ' ' + what)); return { found, where }; };
const line = (tree, n) => textOf(tree, n).replace(/\s+/g, ' ').slice(0, 90);

// ─── 1. A drag by hand ───────────────────────────────────────────────────────

// uiPull itself, and the map on the TV, which has no controls: Esc there leaves full screen.
const DRAG_OWNERS = { 'src/ui/controls.js': 'uiPull itself', 'src/player/player.js': 'the TV\'s own map, where Esc leaves full screen' };
const MOVES = /^(?:on)?(?:mousemove|pointermove|touchmove)$/, ENDS = /^(?:on)?(?:mouseup|pointerup|touchend|lostpointercapture)$/;
// A listener for what goes on under a held button, with one for its release in the same top-level function (or, when no
// function has both, in the same file), and fewer uiDragWire calls there than moves. A hover has no release.
function dragScan(list) {
  return scan('drags', (hit) => { for (const tree of list) {
    if (DRAG_OWNERS[tree.file]) continue;
    const events = (re) => find(tree.ast, (n) => (n.type === 'Literal' && re.test(n.value) && !above(n, (p) => isCall(p, 'removeEventListener'))) ||
      (n.type === 'AssignmentExpression' && re.test(nameOf(n.left)) && nameOf(n.left).startsWith('on')));
    const top = (n) => { let at = n; while (at.parent && at.parent.type !== 'Program') at = at.parent; return at; };
    const moves = events(MOVES), ends = events(ENDS), wires = find(tree.ast, (n) => isCall(n, 'uiDragWire'));
    const both = moves.some((m) => ends.some((e) => top(e) === top(m)));
    for (const home of new Set(moves.map((m) => both ? top(m) : tree.ast))) {
      const here = (l) => both ? l.filter((n) => top(n) === home) : l;
      if (here(ends).length && here(moves).length > here(wires).length) hit(tree.file, tree.raw, here(moves)[0].range[0], 'a drag of its own');
    }
    for (const n of events(/^(?:on)?dragstart$/)) hit(tree.file, tree.raw, n.range[0], 'a browser drag');
  } });
}

// ─── 2. A shortcut with no typing guard ──────────────────────────────────────

const KEY_OWNERS = { 'src/ui/components.js': 'the guard that keeps a disabled control from its Enter and Space' };
const FREE = '(?:Escape|F\\d+|Shift|Alt|Control|Meta)';
const FREE_KEYS = new RegExp('\\.(?:key|code)\\s*[!=]==?\\s*([\'"])' + FREE + '\\1|/\\^\\(?' + FREE + '(?:\\|' + FREE + ')*\\)?\\$/\\.test\\(\\s*[\\w$]+\\.(?:key|code)\\s*\\)', 'g');
// A keydown on the page, the window or the body whose handler asks for a key a field could take, and neither it nor a
// function it hands the event to asks uiTyping.
function keyScan(list) {
  const fns = new Map();
  for (const tree of list) for (const n of find(tree.ast, (x) => (x.type === 'FunctionDeclaration' && x.id) || (x.type === 'VariableDeclarator' && isFn(x.init)))) fns.set(n.id.name, { tree, fn: n.init || n });
  // Followed only where the event goes: a function called without it cannot answer for the press.
  const reach = (at, seen = new Set()) => {
    if (!at || !at.fn.params.length || seen.has(at.fn)) return '';
    seen.add(at.fn);
    const e = nameOf(at.fn.params[0]), given = (a) => textOf(at.tree, a) === e || textOf(at.tree, a) === e + '.target';
    return textOf(at.tree, at.fn) + find(at.fn.body, (n) => n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.arguments.some(given))
      .map((n) => reach(fns.get(n.callee.name), seen)).join('\n');
  };
  return scan('keys', (hit) => { for (const tree of list) {
    if (KEY_OWNERS[tree.file]) continue;
    const page = (n) => /^(?:document|window|globalThis|document\.(?:body|documentElement)|window\.document)$/.test(textOf(tree, n));
    for (const n of find(tree.ast, (x) => (isCall(x, 'addEventListener') && /^key(?:down|up|press)$/.test(stringOf(x.arguments[0])) && (x.callee.type === 'Identifier' || page(x.callee.object))) ||
      (x.type === 'AssignmentExpression' && x.left.type === 'MemberExpression' && /^onkey(?:down|up|press)$/.test(nameOf(x.left)) && page(x.left.object)))) {
      // A release only lets go of what its press took.
      if (/up$/.test(n.right ? nameOf(n.left) : stringOf(n.arguments[0]))) continue;
      const h = n.right || n.arguments[1], text = reach(isFn(h) ? { tree, fn: h } : fns.get(nameOf(h)));
      if (/\buiTyping\s*\(/.test(text) || !/\.(?:key|code|keyCode|which)\b/.test(text.replace(FREE_KEYS, ''))) continue;
      hit(tree.file, tree.raw, n.range[0], line(tree, n));
    }
  } });
}

// ─── 4. A surface shown or hidden by a style ─────────────────────────────────

// Shown and hidden by a style and no surface that opens, where the code alone does not say so: by file, what is written there.
const STYLE_OWNERS = {
  'src/ui/confirmDialog.js': { el: 'what showToast and hideToast do inside the toast\'s own motion' },
  'src/ui/modeFrame.js': { cv: 'the mode frame\'s canvas', '_mf.cv': 'the mode frame\'s canvas' },
  'src/ui/input.js': { el: 'the groups of the row over the toolbar, which itself moves by motion' },
  'src/ui/toolbar.js': { el: 'a tool of the toolbar that the mode has no use for' },
  'src/ui/fogBar.js': { b: 'a cloud the brush has no use for' },
  'src/ui/catalogue.js': { queue: 'a strip inside a window', page: 'the open page\'s column inside a window' },
  'src/ui/musicDownload.js': { list: 'the found tracks inside a window' },
  'src/i18n/i18n.js': { note: 'a line of Help' },
  'src/content/moduleTextPanel.js': { dd: 'the list built hidden; motion.js opens and shuts it' },
  'src/player/tvPicture.js': { i: 'the picture on the TV', 'i._cv': 'the picture on the TV' },
  'src/render/dmFogLayer.js': { _dmShadeEl: 'the grey laid on an animated map' },
  'src/world/worldMapPick.js': { _wmMarquee: 'the box drawn under the pointer' },
  'src/world/worldMist.js': { img: 'the Campaign\'s picture' },
};
const PAGE = PAGES.map(([, p]) => p).join('\n');
// The kinds of the Motion table that open and close; a bar and the empty screen of the map never move.
const SURFACE = /(?:^|\s)(?:ui-(?:win|over|veil|pop|menu|menu-pop|toast|tip|dock-pane|sec|side|picker)|dk-sec)(?=\s|$)/;
const MOTION = /^(?:motion(?:Show|Hide|Settle|Rows)|showToast|hideToast)$/;
// A write of display or visibility outside a motion call, on what the code shows to be a surface or does not show to be anything else.
function styleScan(list, page = PAGE) {
  return scan('styles', (hit) => { for (const tree of list) {
    const X = [];
    for (const n of find(tree.ast, () => true)) {
      const st = (o) => o && o.type === 'MemberExpression' && nameOf(o) === 'style' && o.object;
      if (n.type === 'AssignmentExpression' && /^(?:display|visibility)$/.test(nameOf(n.left)) && st(n.left.object)) X.push([n, n.left.object.object]);
      else if (isCall(n, 'setProperty') && /^(?:display|visibility)$/.test(stringOf(n.arguments[0])) && st(n.callee.object)) X.push([n, n.callee.object.object]);
      else if (isCall(n, 'assign') && st(n.arguments[0]) && n.arguments.slice(1).some((o) => o.type === 'ObjectExpression' && o.properties.some((p) => p.key && /^(?:display|visibility)$/.test(p.key.name || p.key.value)))) X.push([n, n.arguments[0].object]);
    }
    for (const [n, el] of X) {
      if (above(n, (p) => isCall(p, MOTION))) continue;
      const name = textOf(tree, el), fn = above(n, isFn);
      if (fn && find(fn, (c) => isCall(c, MOTION) && c.arguments[0] && textOf(tree, c.arguments[0]) === name).length) continue;
      const what = drawnBy(tree, el, list, page);
      if (what ? !what.surface : (STYLE_OWNERS[tree.file] || {})[name]) continue;
      hit(tree.file, tree.raw, n.range[0], line(tree, n) + (what ? ' (a surface)' : ''));
    }
  } });
}
// What an element is, read back to where it is found or made: { surface }, or null where the code does not say.
function drawnBy(tree, n, list, page, seen = new Set()) {
  if (!n || seen.has(n)) return null;
  seen.add(n);
  const next = (x, t = tree) => drawnBy(t, x, list, page, seen);
  if (n.type === 'LogicalExpression') return next(n.right) || next(n.left);
  if (n.type === 'AssignmentExpression') return next(n.right);
  const said = n.type === 'CallExpression' && stringOf(n.arguments[0]);
  if (said && isCall(n, 'createElement')) return /^(?:canvas|img|video|svg|path)$/.test(said) ? { surface: false } : null;
  if (said && isCall(n, /^(?:getElementById|_[a-z]+El)$/)) {
    const tag = new RegExp('<[a-z]+[^>]*\\sid="' + said + '"[^>]*>').exec(page);
    return tag && { surface: SURFACE.test((/class="([^"]*)"/.exec(tag[0]) || [])[1] || '') };
  }
  if (said && isCall(n, 'querySelector')) { const last = said.split(/[\s>]+/).pop(); return /^[.#]/.test(last) ? { surface: SURFACE.test(last.replace(/[.#]/g, ' ')) } : null; }
  if (n.type !== 'Identifier') return null;
  for (let f = above(n, isFn); f; f = above(f, isFn)) {
    if (f.params.some((p) => find(p, (x) => x.type === 'Identifier' && x.name === n.name).length)) return null;
    const own = find(f.body, (x) => x.type === 'VariableDeclarator' && x.id.name === n.name && above(x, isFn) === f)[0];
    if (own) return next(own.init);
  }
  for (const t of list) for (const x of find(t.ast, (y) => (y.type === 'VariableDeclarator' && y.id.name === n.name && !above(y, isFn) && y.init) || (y.type === 'AssignmentExpression' && y.left.type === 'Identifier' && y.left.name === n.name))) {
    const w = next(x.init || x.right, t);
    if (w) return w;
  }
  return null;
}


// ─── 3. A failure told past the shared function ──────────────────────────────

// A message that is no failure: Evermist did what it was asked, or will not do it and says why. By file and title.
const REFUSED = 'a refusal: nothing was tried', TOLD = 'what came of it, not something that could not be done';
const NOTICES = {
  'src/combat/statBlockImport.js': { 'No stat blocks in that book': TOLD }, 'src/spells/spellImport.js': { 'No spells in that book': TOLD },
  'src/notes/notesMapDrop.js': { 'Nothing changed': REFUSED }, 'src/shapes/shapeCommit.js': { 'Nothing changed': REFUSED }, 'src/world/worldMapStore.js': { 'Nothing changed': REFUSED },
  'src/player/panes.js': { 'That map is already open': REFUSED }, 'src/player/twoMaps.js': { 'Open a map first': REFUSED },
  'src/scenes/sceneDelete.js': { 'That map is open in a column': REFUSED }, 'src/world/worldMapMenu.js': { 'Close this map first': REFUSED },
  'src/scenes/mapImport.js': { 'Import the file on its own': REFUSED },
  'src/scenes/backup.js': { 'Import needs the desktop app': REFUSED, 'Module text kept': TOLD, 'One map is not in the export': TOLD },
  'src/scenes/transferImport.js': { 'Import finished': TOLD, 'Nothing in this file': TOLD, 'One map came back without its image': TOLD },
  'src/scenes/importJournal.js': { 'The last import was interrupted': TOLD }, 'src/scenes/mapConvert.js': { Compression: 'what a setting does, told once' },
};
// Every message, by a dialog or by the `say` that stands in for one, that is no notice of the list.
function messageScan(list) {
  return scan('messages', (hit) => { for (const tree of list) {
    if (tree.file === 'src/ui/confirmDialog.js') continue;
    for (const n of find(tree.ast, (x) => isCall(x, /^(?:messageDialog|say)$/) && x.callee.type === 'Identifier')) {
      const o = n.arguments[0], title = o && o.type === 'ObjectExpression' && o.properties.find((p) => p.key && p.key.name === 'title');
      if (nameOf(n.callee) === 'say' && !title) continue;
      const said = title && stringOf(title.value);
      if (!said || !(NOTICES[tree.file] || {})[said]) hit(tree.file, tree.raw, n.range[0], said || line(tree, n));
    }
  } });
}

// ─── 5. A glyph written as text ──────────────────────────────────────────────

const ARROW = '✓✔✕✗✖›‹→←↑↓▸▾▴▲▼►◄', SIGN = new RegExp('^[' + ARROW + '×+·•]$');
const unescape = (s) => s.replace(/\\u\{?([0-9a-f]{4,5})\}?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&(times|rarr|larr|uarr|darr|middot|bull|rsaquo|lsaquo|check|plus);/g, (_, n) => ({ times: '×', rarr: '→', larr: '←', uarr: '↑', darr: '↓', middot: '·', bull: '•', rsaquo: '›', lsaquo: '‹', check: '✓', plus: '+' })[n])
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, d) => String.fromCodePoint(parseInt(d, x ? 16 : 10)));
// What stands between the tags of an element: a sign alone, or a word with an arrow or a tick at its end. A sign inside a
// text (2×3, "Map › Room") is its words.
const drawnSign = (s) => { const v = unescape(s).trim(); return SIGN.test(v) || (v && (ARROW.includes(v[0]) || ARROW.includes(v[v.length - 1]))); };
const SIGN_OWNERS = { 'src/mcp/mcpEntriesPlan.js': 'the path of a room as Claude reads it, never on screen', 'src/render/videoDiag.js': 'a line of the frame-rate log, joined of words' };
function glyphScan(sheets, list, markup) {
  return scan('glyphs', (hit) => {
    for (const [file, raw] of sheets) {
      const css = raw.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
      for (const m of css.matchAll(/(?<![\w-])content\s*:\s*([^;}]+)/g)) for (const [, , said] of m[1].matchAll(/(["'])((?:\\.|(?!\1).)*)\1/g)) {
        const v = said.replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).trim();
        if (v && !/[\p{L}\p{N}]/u.test(v)) hit(file, raw, m.index, m[0].trim());
      }
    }
    for (const [file, raw] of markup) for (const m of raw.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' ')).matchAll(/<[a-z][^<>]*>([^<>]+)(?=<)/g)) if (drawnSign(m[1])) hit(file, raw, m.index, m[0]);
    for (const tree of list) {
      if (SIGN_OWNERS[tree.file]) continue;
      for (const n of find(tree.ast, (x) => (x.type === 'Literal' && typeof x.value === 'string') || x.type === 'TemplateElement')) {
        const v = n.type === 'Literal' ? n.value : n.value.cooked || '', say = () => hit(tree.file, tree.raw, n.range[0], JSON.stringify(v.slice(0, 80)));
        const whole = n.type === 'Literal' && v.trim();
        if ([...v.matchAll(/<[a-z][^<>]*>([^<>]+)(?=<)/g)].some((m) => drawnSign(m[1]))) say();
        else if (whole && [...whole].length === 1 && ARROW.includes(whole)) say();
        // × + · alone are a count's or a sum's own: only one set as a whole text is a glyph.
        else if (whole && SIGN.test(whole) && ((n.parent.type === 'AssignmentExpression' && /^(?:textContent|innerText|innerHTML)$/.test(nameOf(n.parent.left))) || isCall(n.parent, 'createTextNode') || (n.parent.type === 'Property' && n.parent.key.name === 'label'))) say();
      }
    }
  });
}

// ─── 6. A component's class on a block that cannot be it ─────────────────────

// A pressed component is a <button>, or no Tab and no key reaches it; a slider holds its range input. A sample swatch only shows a colour.
function blockScan(pages) {
  return scan('blocks', (hit) => { for (const [file, raw] of pages) {
    const page = raw.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '));
    for (const m of page.matchAll(/<([a-z][\w-]*)\b([^>]*)>/g)) {
      const cls = ((/(?:^|\s)class\s*=\s*["']([^"']*)/.exec(m[2]) || [])[1] || '').split(/\s+/), name = cls.find((c) => /^(?:press|slide)$/.test(JOBS[c]));
      if (!name || cls.includes('sample')) continue;
      let end = page.length, depth = 0;
      for (const t of page.slice(m.index).matchAll(new RegExp('<(/?)' + m[1] + '(?=[\\s>])', 'g'))) { depth += t[1] ? -1 : 1; if (!depth) { end = m.index + t.index; break; } }
      const inside = page.slice(m.index, end);
      const ok = JOBS[name] === 'press' ? m[1] === 'button' : /<input[^>]*type="range"/.test(inside);
      if (!ok) hit(file, raw, m.index, m[0]);
    }
  } });
}

// ─── 7. A style block made by a script ───────────────────────────────────────

function sheetScan(list) {
  return scan('sheets', (hit) => { for (const tree of list) for (const n of find(tree.ast, (x) => (isCall(x, /^createElement(?:NS)?$/) && x.arguments.some((a) => /^(?:style|link)$/i.test(stringOf(a)))) ||
    isCall(x, /^(?:insertRule|addRule|replaceSync)$/) || (x.type === 'NewExpression' && nameOf(x.callee) === 'CSSStyleSheet') || (x.type === 'MemberExpression' && nameOf(x) === 'adoptedStyleSheets') ||
    (x.type === 'Literal' && /<(?:style|link)\b/i.test(x.value)) || (x.type === 'TemplateElement' && /<(?:style|link)\b/i.test(x.value.raw)))) hit(tree.file, tree.raw, n.range[0], line(tree, n)); });
}

// ─── 8. A new canvas ─────────────────────────────────────────────────────────

// Every canvas there is, by file and the name the code gives it: a control drawn on one is read by no scan and reached by no Tab.
const MAP = 'the map and what is drawn over it', TV = 'on the TV, which has no controls', SIZE = 'off screen: measures or prepares, never shown';
const CANVASES = {
  'index.html': { 'map-canvas': MAP, 'fog-canvas': MAP, 'grid-canvas': MAP, 'cursor-canvas': MAP, 'minimap-canvas': 'the minimap', 'landing-fog': 'the fog of the empty screen' },
  'src/render/dmFogLayer.js': { _dmShadeCvs: MAP }, 'src/render/ping.js': { _pingCanvas: MAP }, 'src/render/gridCalibrate.js': { canvas: MAP },
  'src/cursor/companion.js': { canvas: 'the crystal companion' }, 'src/ui/modeFrame.js': { cv: 'the mode frame' },
  'src/player/initiativePanel.js': { canvas: 'the turn order, a molecule' }, 'src/player/stage.js': { _stageCanvas: TV }, 'src/player/tvPicture.js': { cv: TV },
  'src/combat/combatRows.js': { _cbMeasure: SIZE }, 'src/world/worldMap.js': { _wmMeasure: SIZE }, 'src/world/worldMist.js': { c: SIZE },
  'src/ui/hintsFirstMap.js': { c: SIZE }, 'src/ui/controls.js': { ruler: SIZE }, 'src/gallery/pictureDecode.js': { cv: SIZE },
};
const SCREENS = /^src\/(?:ui|combat|notes|spells|search|content|gallery|world|rooms|i18n)\//;
// A canvas put on a page or listened to; in a folder that draws no map, any canvas at all. A name of the list stands for one.
function canvasScan(list, pages, left = structuredClone(CANVASES)) {
  return scan('canvases', (tell) => {
    const hit = (file, raw, at, name) => { if (left[file] && left[file][name]) delete left[file][name]; else tell(file, raw, at, name); };
    for (const [file, raw] of pages) for (const m of raw.replace(/<!--[\s\S]*?-->/g, (x) => x.replace(/[^\n]/g, ' ')).matchAll(/<canvas\b[^>]*>/g)) hit(file, raw, m.index, (/id="([^"]+)"/.exec(m[0]) || [, m[0]])[1]);
    // Where a name means this canvas: the function that declares it, else the file.
    const home = (n, name) => { let f = n; while ((f = above(f, isFn))) if (find(f.body, (x) => x.type === 'VariableDeclarator' && x.id.name === name).length) return f; while (n.parent) n = n.parent; return n; };
    for (const tree of list) {
      for (const n of find(tree.ast, (x) => (x.type === 'Literal' || x.type === 'TemplateElement') && /<canvas\b/.test(x.type === 'Literal' ? x.value : x.value.raw))) hit(tree.file, tree.raw, n.range[0], line(tree, n));
      for (const n of find(tree.ast, (x) => isCall(x, /^createElement(?:NS)?$/) && x.arguments.some((a) => stringOf(a) === 'canvas'))) {
        const to = above(n, (p) => /^(?:VariableDeclarator|AssignmentExpression|Property|ExpressionStatement|ReturnStatement)$/.test(p.type)) || n;
        const name = nameOf(to.id || to.left || to.key), put = /^(?:append|appendChild|prepend|insertBefore|before|after|replaceWith|replaceChildren|insertAdjacentElement)$/;
        const shown = above(n, (p) => isCall(p, put)) || (name && find(home(n, name), (c) => (isCall(c, put) && c.arguments.some((a) => nameOf(a) === name)) || (isCall(c, 'addEventListener') && nameOf(c.callee.object) === name)).length);
        if (shown || SCREENS.test(tree.file)) hit(tree.file, tree.raw, n.range[0], name || line(tree, n));
      }
    }
  });
}

// ─── What holds ──────────────────────────────────────────────────────────────

// Each entry of a list still names something the scan meets, or it has outlived its place.
const holds = (list) => Object.keys(list).filter((f) => !fs.existsSync(path.join(ROOT, f)));

describe('design system: no way round it', () => {
  it('drags only through uiPull', () => {
    assert.deepEqual(faults(dragScan(TREES)), [], 'a drag goes through uiPull (src/ui/controls.js), a handle that resizes through fwEdge; one that must listen for itself says how Esc takes it back with uiDragWire');
  });
  it('keeps every shortcut off while a field is typed in', () => {
    assert.deepEqual(faults(keyScan(TREES)), [], 'the handler starts with `if (uiTyping(e.target)) return;` (src/ui/field.js), or the letter typed in a field runs the shortcut');
  });
  it('tells a failure only through uiFailed or uiSaveFailed', () => {
    assert.deepEqual(faults(messageScan(TREES)), [], 'what could not be done is told by uiFailed(title, err, todo), a refused save by uiSaveFailed(kind, err) (src/ui/confirmDialog.js); a message that is no failure is a decision: name it in NOTICES with its reason');
  });
  it('shows and hides a surface only by its motion', () => {
    assert.deepEqual(faults(styleScan(TREES)), [], 'open it with motionShow(el, kind, { reveal }) and shut it with motionHide(el, kind, { done }) (src/ui/motion.js); a part inside a surface that is no surface itself is named in STYLE_OWNERS with its reason');
  });
  it('writes no glyph as text', () => {
    assert.deepEqual(faults(glyphScan(SHEETS, TREES, PAGES)), [], 'an arrow, a tick, a cross, a plus or a dot is an icon: uiIcon(\'chevright\') in a script, <i data-icon="…"> in a page (src/ui/icons.js), never a character or CSS content');
  });
  it('puts a pressed component on a button', () => {
    assert.deepEqual(faults(blockScan(PAGES)), [], 'write what the component\'s function makes: <button type="button" class="ui-btn">…; a block takes no focus and no key');
  });
  it('makes no stylesheet from a script', () => {
    assert.deepEqual(faults(sheetScan(TREES)), [], 'the rule goes in a stylesheet of src/css, where the scans read it; a value the DM picks goes through a custom property (style.setProperty(\'--c\', …))');
  });
  it('draws on no canvas that is not on the list', () => {
    const left = structuredClone(CANVASES);
    assert.deepEqual(faults(canvasScan(TREES, PAGES, left)), [], 'a control is a component, never a drawing; a canvas that is right is a decision for design-evermist.md, "What is drawn on a canvas", and a line of CANVASES');
    assert.deepEqual(Object.values(left).flatMap(Object.keys), [], 'the list names a canvas that is gone');
  });
  it('names in its lists only files that are there', () => {
    assert.deepEqual([DRAG_OWNERS, KEY_OWNERS, STYLE_OWNERS, NOTICES, SIGN_OWNERS, CANVASES].flatMap(holds), []);
  });
});

describe('design system: the ways round are seen', () => {
  const count = (r) => faults(r).length;
  it('sees a drag by hand, not a hover, a release alone or a drag told to uiDragWire', () => {
    const both = 'window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up);';
    assert.equal(count(dragScan(js('function f() { el.addEventListener("mousedown", () => { ' + both + ' }); }'))), 1);
    assert.equal(count(dragScan(js('window.onpointermove = mv; window.onpointerup = up;'))), 1);
    assert.equal(count(dragScan(js('function a() { window.addEventListener("mousemove", mv); } function b() { window.addEventListener("mouseup", up); }'))), 1);
    assert.equal(count(dragScan(js('row.addEventListener("dragstart", go);'))), 1);
    assert.equal(count(dragScan(js('function f() { ' + both + ' uiDragWire(on, back); } function g() { ' + both + ' }'))), 1);
    for (const ok of ['el.addEventListener("mousemove", light);', 'window.addEventListener("mouseup", up);', 'function f() { ' + both + ' uiDragWire(on, back); }',
      'function f() { ' + both + ' uiDragWire(on, back); } function g() { el.addEventListener("mousemove", light); }', 'uiPull(e, move, done);']) assert.equal(count(dragScan(js(ok))), 0, ok);
  });
  it('sees a shortcut that fires while typing, not one that asks, a modifier, Esc, or a key inside one element', () => {
    for (const bad of ['document.addEventListener("keydown", e => { if (e.key === "s") stop(); });', 'window.addEventListener("keydown", keys, true); function keys(e) { if (e.code === "KeyS") stop(); }',
      'document.onkeydown = e => { if (e.keyCode === 83) stop(); };', 'document.addEventListener("keydown", e => { if (e.key === "s") stop(); }); function stop() { return uiTyping(at); }',
      'document.addEventListener("keydown", e => { if (/^(Shift|s)$/.test(e.key)) stop(); });']) assert.equal(count(keyScan(js(bad))), 1, bad);
    for (const ok of ['document.addEventListener("keydown", e => { if (uiTyping(e.target)) return; if (e.key === "s") stop(); });', 'document.addEventListener("keydown", e => { if (mine(e) && e.key === "s") stop(); }); const mine = e => !uiTyping(e.target);',
      'document.addEventListener("keydown", e => { if (e.key === "Escape" || /^(Shift|Alt)$/.test(e.key)) stop(); });', 'document.addEventListener("keydown", stop);', 'area.addEventListener("keydown", e => { if (e.key === "s") stop(); });']) assert.equal(count(keyScan(js(ok))), 0, ok);
  });
  it('sees a message past uiFailed, not uiFailed, a notice of the list or a function handed on', () => {
    for (const bad of ['messageDialog({ title: t("Nothing matches"), message: "x" });', 'messageDialog(o);', 'say({ title: "A map could not be opened" });', 'messageDialog({ title: "Nothing changed" });']) assert.equal(count(messageScan(js(bad))), 1, bad);
    for (const ok of ['uiFailed("The map could not be opened", err);', 'uiFailed("The map could not be opened", err, "", say || messageDialog);', 'say(3);']) assert.equal(count(messageScan(js(ok))), 0, ok);
    assert.equal(count(messageScan(js('messageDialog({ title: "Nothing changed", message: m });', 'src/shapes/shapeCommit.js'))), 0);
  });
  it('sees a surface shown by a style, not a motion call, a part inside one or a canvas', () => {
    const page = '<div class="ui-pop" id="pop"></div><button class="ui-btn" id="b"></button>', at = (text) => count(styleScan(js(text), page));
    for (const bad of ['el.style.display = "none";', 'document.getElementById("pop").style.display = "";', 'const el = _xEl("pop"); el.style.setProperty("display", "none");', '_xEl("pop").style.visibility = "hidden";',
      'Object.assign(el.style, { display: "block" });', 'function f() { el.style.display = "none"; } function g() { motionHide(el, "popup"); }']) assert.equal(at(bad), 1, bad);
    for (const ok of ['motionHide(el, "popup", { done: () => { el.style.display = "none"; } });', 'function f() { el.style.display = "flex"; motionShow(el, "popup"); }', 'const b = document.getElementById("b"); b.style.display = "none";',
      'const c = document.createElement("canvas"); c.style.display = "none";', 'el.style.left = "4px";', 'if (el.style.display === "none") go();']) assert.equal(at(ok), 0, ok);
  });
  it('sees a glyph in CSS, in markup and set by a script, not a count, a path of words or an icon', () => {
    const css = (text) => count(glyphScan([['x.css', text]], [], [])), code = (text) => count(glyphScan([], js(text), [])), page = (text) => count(glyphScan([], [], [['x.html', text]]));
    for (const bad of [".x::after { content: '›'; }", '.x::after { content: "\\203a"; }', '.x::before{content:"+"}']) assert.equal(css(bad), 1, bad);
    for (const ok of [".x::after { content: ''; }", '.x::before { content: attr(data-ph); }', '.x { justify-content: center; }', '/* content: "›" */']) assert.equal(css(ok), 0, ok);
    for (const bad of ['b.insertAdjacentHTML("beforeend", \'<span class="nm">›</span>\');', 'const h = `<b>${n}</b><i class="x">✓</i>`;', 'b.textContent = "+";', 'uiButton({ label: "×" });', 'say("→");', 'const h = "<span>Next ›</span>";']) assert.equal(code(bad), 1, bad);
    for (const ok of ['b.textContent = "×" + n;', 'list.join("  ·  ");', 't("{s} × {s} ft");', 'const h = `<b>${n}×</b>`;', 't("System Settings › Displays");', '// ›', 'uiIcon("chevright");']) assert.equal(code(ok), 0, ok);
    assert.equal(page('<span class="nm">&rsaquo;</span>'), 1);
    assert.equal(page('<!-- <b>›</b> --><b>Map › Room</b><i data-icon="chevright"></i><script>a > "›"</script>'), 0);
  });
  it('sees a pressed component on a block and a slider with no range, not a button, a sample or another component', () => {
    const at = (html) => count(blockScan([['x.html', html]]));
    for (const bad of ['<div class="ui-btn" id="x"><span>Add</span></div>', '<span id="x" class="a ui-tool chev"></span>', "<i class='ui-switch'></i>", '<span class="ui-slider"><b></b></span>']) assert.equal(at(bad), 1, bad);
    for (const ok of ['<button type="button" class="ui-btn"><span>Add</span></button>', '<span class="ui-slider"><input type="range"></span>', '<span class="ui-swatch sample"></span>', '<div class="ui-row"></div>', '<!-- <div class="ui-btn"></div> -->']) assert.equal(at(ok), 0, ok);
  });
  it('sees a stylesheet made by a script, not a style set on an element', () => {
    for (const bad of ['const st = document.createElement("style");', 'document.styleSheets[0].insertRule(".x{}");', 'document.adoptedStyleSheets = [s];', 'new CSSStyleSheet();', 'el.innerHTML = "<style>.x{}</style>";', 'el.innerHTML = `<style>${css}</style>`;']) assert.equal(count(sheetScan(js(bad))), 1, bad);
    for (const ok of ['el.style.setProperty("--c", c);', 'document.createElement("span");']) assert.equal(count(sheetScan(js(ok))), 0, ok);
  });
  it('sees a new canvas on a page, one listened to and any in a screen\'s folder, not a map\'s buffer or one of the list', () => {
    const at = (text, file) => count(canvasScan(js(text, file), []));
    for (const bad of ['function f() { const cv = document.createElement("canvas"); cv.addEventListener("click", go); }', 'function f() { const cv = document.createElement("canvas"); box.appendChild(cv); }', 'box.append(document.createElement("canvas"));', 'box.innerHTML = "<canvas></canvas>";']) {
      assert.equal(at(bad, 'src/render/x.js'), 1, bad);
    }
    assert.equal(at('const c = document.createElement("canvas");', 'src/ui/x.js'), 1);
    assert.equal(at('function f() { const c = document.createElement("canvas"); g.drawImage(c, 0, 0); } function g() { const c = 1; box.append(c); }', 'src/render/x.js'), 0);
    const frame = 'function f() { const cv = document.createElement("canvas"); row.prepend(cv); }';
    assert.equal(at(frame, 'src/ui/modeFrame.js'), 0);
    assert.equal(at(frame + frame.replace('f()', 'g()'), 'src/ui/modeFrame.js'), 1);
    assert.equal(count(canvasScan([], [['index.html', '<canvas id="new"></canvas>']])), 1);
  });
});
