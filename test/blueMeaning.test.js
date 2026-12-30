'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { scripts, code } = require('../tools/coverage/surfaces');

// Solid blue means "press this"; the blue tint means "picked". A fill of solid blue anywhere else
// reads as a pick, so every selector that may wear it is named here, and every button that does, however it is made.
const ALLOWED = [
  // The primary button (components.css): each area's main action, Show on TV, the edit row's Done, the Campaign's Open.
  /^\.ui-btn\.primary(:hover|:active|\.on|\.active)?(:not\([^)]*\))*$/,
  /^\.ui-progress::before$/,                // progress fill
  /^.ui-frame > span$/,                        // the Player-view label
];

// Each solid blue button, by its file and its id, else its label, else as a button whose name is given elsewhere.
const BUTTONS = [
  'index.html: #btn-edit-done', 'index.html: #btn-mu-get', 'index.html: #gridcal-done', 'index.html: #wm-empty-example',
  'splash.html: a button',                                                              // the splash's error
  'src/combat/combatHead.js: #cb-clean', 'src/combat/initiativeTv.js: #cb-tv',
  'src/combat/initiativeTv.js: a button',                                               // Start fight again, after End fight
  'src/content/moduleTextPanel.js: a button',                                           // Choose file, until one is chosen
  'src/player/tvControl.js: Done', 'src/player/tvControl.js: Open Display settings',
  'src/player/tvControl.js: Show on TV', 'src/player/tvControl.js: Show on TV',         // the minimap's and the TV setup's
  'src/player/tvControl.js: a button',                                                  // Send, while a change waits
  'src/reference/loadWindow.js: Add everything', 'src/reference/loadWindow.js: Load links',
  'src/ui/catalogue.js: Done', 'src/ui/catalogue.js: Load text', 'src/ui/catalogue.js: a button',   // the window's, and an empty one's
  'src/ui/confirmDialog.js: #cd-ok', 'src/ui/confirmDialog.js: a button',               // a message's, and a question's
  'src/ui/updater.js: Move and restart', 'src/ui/updater.js: Open releases page', 'src/ui/updater.js: Restart to update',
  'src/world/worldMapOpenBar.js: Open',
];

const SOLID = /background(?:-color)?\s*:[^;}]*(var\(\s*--b-solid|#0a72bf|#0a76c4|#0868ad)/i;

function offenders(dir) {
  const bad = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css))) {
      if (!SOLID.test(m[2])) continue;
      for (const sel of m[1].split(',').map((s) => s.replace(/\s+/g, ' ').trim())) {
        if (!ALLOWED.some((a) => a.test(sel))) bad.push(`${file}: ${sel}`);
      }
    }
  }
  return bad;
}

test('solid blue fills only the things to press', () => {
  assert.deepStrictEqual(offenders(path.join(__dirname, '..', 'src', 'css')), []);
});

test('the scan sees a solid fill on a pick', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'blue-'));
  fs.writeFileSync(path.join(dir, 'x.css'), '.tool-btn.active { background: var(--b-solid); }\n.ui-btn.primary { background: var(--b-solid); }');
  assert.deepStrictEqual(offenders(dir), ['x.css: .tool-btn.active']);
});

// The option's braces or the tag round a place in the text.
function around(text, at) {
  const tag = text.lastIndexOf('<', at);
  if (tag > text.lastIndexOf('>', at) && /^<[a-z]/.test(text.slice(tag, tag + 2))) return text.slice(tag, text.indexOf('>', at) + 1);
  let depth = 0, from = at, to = at;
  for (; from > 0; from--) if (text[from] === '}') depth++; else if (text[from] === '{' && !depth--) break;
  for (depth = 0, to = from; to < text.length; to++) if (text[to] === '{') depth++; else if (text[to] === '}' && !--depth) break;
  return text[from] === '{' ? text.slice(from, to + 1) : '';
}

// Every place that makes a button primary, by name: the word in a class list, a builder's kind, a class put on or a table of
// kinds. Only a question about it (`=== 'primary'`) makes none.
function blueButtons(files) {
  const out = [];
  for (const [file, raw] of files) {
    const text = file.endsWith('.js') ? code(raw) : raw.replace(/<!--[\s\S]*?-->/g, '');
    for (const m of text.matchAll(/(?<![\w-])primary(?![\w-])/g)) {
      if (/[!=]==?\s*['"]$/.test(text.slice(Math.max(0, m.index - 8), m.index))) continue;
      const box = around(text, m.index), own = /;/.test(box) ? '' : box, id = /\bid(?:=|:\s*)["']([^"']+)/.exec(own), label = /\blabel:\s*'([^']+)'/.exec(own) || /\blabel:[^,}]*?\bt\('([^']+)'/.exec(own);
      out.push(file + ': ' + (id ? '#' + id[1] : label ? label[1] : 'a button'));
    }
  }
  return out.sort();
}
const root = path.join(__dirname, '..'), page = (name) => [name, fs.readFileSync(path.join(root, name), 'utf8')];

test('every solid blue button is on the list', () => {
  assert.deepStrictEqual(blueButtons([...['index.html', 'stage.html', 'splash.html'].map(page), ...scripts(root)]), BUTTONS.slice().sort(),
    'solid blue is the one action a window or a row exists for: make a second button secondary, or name it in BUTTONS here; a button that is gone leaves the list');
});

test('the list sees a blue button by its class, by a builder and by a class put on, not a question about one', () => {
  const js = "uiButtonHtml({ label: 'Stop', kind: 'primary', attrs: { 'data-a': 'x' } }); uiButton({ kind: on ? 'primary' : '', attrs: { id: 'go' } });\n" +
    "el.classList.add('primary');\nif (b.kind === 'primary') { } // kind: 'primary'\nconst isPrimary = 'btn-primary';";
  assert.deepStrictEqual(blueButtons([['a.js', js], ['p.html', '<button class="ui-btn primary" id="done"></button><!-- primary --><button class="ui-btn"></button>']]),
    ['a.js: #go', 'a.js: Stop', 'a.js: a button', 'p.html: #done']);
});
