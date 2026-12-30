'use strict';

// controls.js — EVERY CONTROL PRESSED, DRAGGED OR FILLED BY REAL INPUT, AND ITS RESULT SEEN: `npm run rig -- controls`.
//
//   1. Each row of the table: the control, the input, what the DM then sees. The sight must not hold before the input, so a
//      row whose control does nothing fails, and names the control.
//   2. No row asks for a file window.
//
// EVERMIST_CONTROLS_PART names the parts to run, with commas (the names in PARTS), the example map
// opened first; nothing runs them all, in about seven minutes. An audit's tool, run by hand: no
// gate runs it, and whoever runs the audit gives a row to each control tools/coverage.js says nobody presses.
//
// A ROW is [control, sees, input]. `control`: what user.js aims at, a selector or { sel, text, nth }. `sees`: one sight or a
// list of them: '+sel' it comes up, '-sel' it goes, '≠ expr' any change, '↑ expr' '↓ expr' a number up or down, '= expr' no
// change, [expr, value] what it comes to; an expression reads the page through EYES. `input`: a click when left out, else one
// of the hands or a function of (k, control). An entry that is a bare selector is a click on the way to the next row, and a
// function alone any other step on the way: nothing counts those.
// A row stands for every control of its name (coverage/judge.js, keyOf); a set told apart by its data (the palette's tiles)
// takes two rows and a line in `family`. What no row can press is in `left`, with the reason.
// tools/coverage.js reads what a run pressed (EVERMIST_RIG_CONTROLS), `family` and `left`.

const path = require('path');
const lib = require('../lib');
const { user } = require('../user');
const openings = require('../openings');

// What the DM's eye reads off the page: shown, words, the one lit in its row, a switch, a slider's knob, a canvas's picture.
const EYES = `(() => {
  const all = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })), one = (s) => all(s)[0];
  const look = (e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.color, c.outlineStyle === 'none' ? '' : c.outlineColor, c.boxShadow].join('|'); };
  Object.assign(globalThis, {
    up: (s) => !!one(s), many: (s) => all(s).length, seen: (s) => { const e = one(s); return e ? look(e) : null; },
    txt: (s) => { const e = one(s); return e ? ('value' in e && e.tagName !== 'BUTTON' ? e.value : e.innerText).trim().replace(/\\s+/g, ' ') : null; },
    lit: (s) => { const e = one(s), on = (x) => { const c = getComputedStyle(x), a = c.backgroundColor.match(/[\\d.]+/g); return x.matches('.ui-swatch') ? c.outlineStyle === 'solid' : a.length < 4 || +a[3] > 0.02; };
      return !!e && on(e) && ![...e.parentElement.children].some((x) => x !== e && x.tagName === e.tagName && on(x)); },
    knob: (s) => { const e = one(s); return !!e && parseFloat(getComputedStyle(e, '::after').left) > 8; },
    slid: (s) => { const e = one(s); return e ? Math.round(parseFloat(getComputedStyle(e, '::after').left)) : null; },
    ink: (s) => { const c = s.getContext ? s : document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 7 + d[i + 1] * 5 + d[i + 2] * 3 + d[i + 3]) | 0; return h; },
    wide: (s) => { const e = one(s); return e ? Math.round(e.getBoundingClientRect().width) : null; },
  });
  return 0; })()`;

// ── The hands ──
const type = (text, key) => async (k, at) => { await k.u.click(at); await k.u.selectAll(); await k.u.type(text); if (key) await k.u.press(key); };
const drag = (dx, dy = 0) => async (k, at) => { const p = await k.u.at(at); await k.u.drag(at, { x: p.x + dx, y: p.y + dy }); };
// A press as long as a finger's: a control redrawn under it loses the click, which a press of no length never shows.
const held = async (k, at) => { const p = await k.u.at(at); await k.u.drag(p, p, { steps: 1, during: () => lib.hold(120, 'the finger is down') }); };
const wheel = (dy) => (k, at) => k.u.wheel(at, dy);
const pane = (p) => (k) => k.go.pane(p), press = (...keys) => async (k) => { for (const x of keys) await k.u.press(x); }, away = (k) => k.go.putAway(true);
const undo = (k) => k.u.press('z', { ctrl: true });

// ── The table ──
const GRID = "≠ ink('#grid-canvas')", LINES = "≠ ink('#cursor-canvas')", MINI = "≠ ink('#minimap-canvas')", FOGS = '≠ ink(fogDataCanvas)', PHOTO = 'photo()', LOOKS = '≠ ' + PHOTO;
const DIALOG = '+#cd-modal', LIST = '+.ui-menu-pop', ROW = (id) => `.ui-menu-pop [data-id="${id}"]`, MENU = (nth) => ({ sel: '.ui-menu-pop .ui-menu-row', nth }), FIRST = (sel) => ({ sel, nth: 0 });
const words = (s, v) => (v === undefined ? `≠ txt('${s}')` : [`txt('${s}')`, v]), knob = (s) => `≠ knob('${s}')`, seen = (s) => `≠ seen('${s}')`, lit = (s) => [`lit('${s}')`, true], slid = (s) => `≠ slid('${s}')`;
const well = (row, data, ...more) => { const at = `#${row} [data-${data}]`; return [at, [lit(at), ...more]]; };
const FOG = (at, on) => [`__rigFog(${at}.x, ${at}.y) > 128`, on], WORN = (b) => `≠ document.querySelector('${b} svg').innerHTML`;
// What a field holds after Esc, and that it let the keys go (esc.field: the text stays, the field is left).
const KEPT = (f, v) => [`txt('${f}') + document.querySelector('${f}').matches(':focus')`, v + 'false'];
// Two maps: a value of the picked column's own page, or a canvas in it.
const COL = 'panes[panesSelected].frame.', INCOL = (x, v) => [COL + `contentWindow.eval('${x}')`, v], COLINK = (s) => `≠ ink(${COL}contentDocument.querySelector('${s}'))`;
const TVSEG = (text) => [{ sel: '#tv-setup .cp-segtab', text }, words('#tv-setup .ui-wbody')], LIVE = '[data-tv-gear]';

// A room the pointer reaches, and ground outside every room: IN and OUT on the page.
const mapPoints = async (k) => { k.room = await k.go.inRoom(); await k.ev(`globalThis.IN = ${JSON.stringify(k.room)}; globalThis.OUT = (() => { for (let x = 40; x < mapWidth; x += 20) for (let y = 40; y < mapHeight; y += 20)
  if (![...polygons, ...effects].some((r) => pointInShape(x, y, r))) return { x, y }; })(); 0`); };
const onRoom = (hand, m) => async (k) => k.u[hand](await k.u.map(k.room.x, k.room.y), m);
// The room and its copy, both picked: each pressed where nothing else lies.
const pair = async (k) => {
  await press('Escape', 'Escape', 'v')(k); await onRoom('click')(k); await k.u.press('d', { ctrl: true });
  const [a, b] = await k.ev(`[IN.id, selectedPolygonId].map((id) => { const s = polygons.find((p) => p.id === id), xs = s.vertices.map((v) => v.x), ys = s.vertices.map((v) => v.y), fit = [];
    for (let x = Math.min(...xs) + 4; x < Math.max(...xs); x += 4) for (let y = Math.min(...ys) + 4; y < Math.max(...ys); y += 4)
      if (pointInShape(x, y, s) && !polygons.some((p) => p !== s && pointInShape(x, y, p)) && container.contains(document.elementFromPoint(x * zoom + panX, y * zoom + panY))) fit.push({ x, y });
    return fit[fit.length >> 1]; })`);
  await k.u.press('Escape'); await k.u.click(await k.u.map(a.x, a.y)); await k.u.click(await k.u.map(b.x, b.y), { shift: true });
};
// One of the lists, in the dock or a window: a new group named, folded, its menu; a search; an item's menu, its new name, its Trash and Undo.
const list = (open, at, l, find, item, { fold = 1, n = 0 } = {}) => {
  const names = `[...document.querySelectorAll('${l} .lib-name')].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim())`, has = (n, v) => [names + `.includes('${n}')`, v];
  // A toast leaves by itself in four seconds, which would pass for the press on it.
  const gone = async (k) => { await k.u.click('.ui-menu-pop .danger'); await lib.settle(k.dm, "up('#scene-undo-toast')", 4000); await k.ev('clearTimeout(smUndoTimer); 0'); };
  const field = l + ' input.ui-field.name', head = { sel: l + ' .lib-gh', nth: fold }, items = `many('${l} ${item}')`, menu = (k) => k.u.rightClick({ sel: l + ' .lib-name', text: 'Bbb' });
  return [
    ...open, [at + ' .lib-newgroup', '+' + field], [field, ['-' + field, has('Aaa', true)], type('Aaa', 'Enter')], [head, '≠ ' + names], [head, '≠ ' + names],
    (k) => k.u.hover(FIRST(l + ' .lib-gh:has(.lib-more)')), [FIRST(l + ' .lib-gh .lib-more'), LIST], press('Escape'),
    [find, [[items, 0]], type('zzzz')], [find, '↑ ' + items, async (k) => { await k.u.click(find); await k.u.selectAll(); await k.u.press('Delete'); }],
    (k) => k.u.hover({ sel: `${l} ${item}`, nth: n }), [FIRST(`${l} ${item} .lib-more`), LIST], { sel: '.ui-menu-pop .ui-menu-row .nm', text: 'Rename' },
    [field, [has('Bbb', true), '-' + field], type('Bbb', 'Escape')], menu, gone, ['.undo-btn', [has('Bbb', true)]],
    menu, ['.ui-menu-pop .danger', [has('Bbb', false), '+#scene-undo-toast'], gone], ['.undo-x', '-#scene-undo-toast'],
  ];
};
// A free window's frame: moved by its header, resized by its corner, its list shown, hidden and widened, its history walked.
const at0 = (sel) => `Math.round(document.querySelector('${sel}').getBoundingClientRect().left)`;
const frame = (win, p, head, side) => [
  [`#${p}-edge`, `↑ wide('${side}')`, drag(40)], [win + ' .ui-edge.corner', `↓ wide('${win}')`, drag(-60, -30)], [head, `↑ ${at0(win)}`, drag(40, 10)],
];
// A value on a page: typed, left with Esc, and still there once the page is drawn anew from what was saved.
const value = (draw, sel, v) => [sel, [[`txt('${sel}')`, v]], async (k, at) => { await type(v, 'Escape')(k, at); await k.ev(draw + '; 0'); }];
// An entry's list and table, made from the / menu: Enter adds an item, Enter on an empty one leaves the list, Tab goes to the
// next cell and past the last one adds a row. Each is read off the page drawn anew from what was saved.
const ENTRY = '#bs-page .em-ed', typed = (...steps) => async (k, at) => { await k.u.click(at); await k.u.press('End', { ctrl: true }); for (const s of steps) await (/^(Enter|Tab)$/.test(s) ? k.u.press(s) : k.u.type(s)); await k.ev('_bsCat.renderPage(); 0'); };
const BLOCKS = [
  [ENTRY, [["txt('#bs-page .em-ul')", 'one two'], ["many('#bs-page .em-li')", 2]], typed('one /list', 'Enter', 'Enter', 'two', 'Enter', 'Enter', 'after')],
  [{ sel: ENTRY + ' .em-li', nth: 1 }, [["txt('#bs-page .em-tb')", 'a b c d e'], ["many('#bs-page .em-td')", 6]], typed('Enter', '/table', 'Enter', 'a', 'Tab', 'b', 'Tab', 'c', 'Tab', 'd', 'Tab', 'e')],
];
// A spell's texts are typed as an entry is: a sidebar from the / menu, a word made bold by its key, one taken out.
const REF_ED = '#sb-page [data-fold="sp-text"] .em-ed', REF_TEXT = [
  ...['text', 'higher'].map((k) => [`#sb-page [data-fold="sp-${k}"] [data-addentry]`, `↑ many('#sb-page [data-fold="sp-${k}"] .em-ed')`]),
  [`#sb-page [data-fold="sp-higher"] .em-ed`, [["txt('#sb-page [data-fold=\"sp-higher\"] .em-ed')", 'More']], async (k, at) => { await k.u.click(at); await k.u.type('More'); }],
  [REF_ED, [["txt('#sb-page .em-box .em-bl')", 'aside']], async (k, at) => { await k.u.click(at); await k.u.type('It glows'); await k.u.press('Enter'); await k.u.type('/sidebar'); await k.u.press('Enter'); await k.u.type('aside'); await k.ev('_sbkCat.renderPage(); 0'); }],
  [{ sel: '#sb-page .em-box .em-bl' }, '+#sb-page .em-box b', async (k, at) => { await k.u.dblclick(at); await k.u.press('b', { ctrl: true }); }],
  // Its cross shows under the pointer.
  (k) => k.u.hover(FIRST('#sb-page [data-fold="sp-higher"] .em-ed')),
  [FIRST('#sb-page [data-fold="sp-higher"] [data-delentry]'), `↓ many('#sb-page [data-fold="sp-higher"] .em-ed')`],
];
// RED ON: the menu whose row under the pointer stayed lit beside the one the keys were on - 2026-12-28
const ONE_LIT = [ENTRY, [["[...document.querySelectorAll('.ui-menu-pop .ui-menu-row')].filter((e) => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').map((e) => e.innerText.trim()).join()", 'Table']],
  async (k, at) => { await k.u.click(at); await k.u.press('End', { ctrl: true }); await k.u.type(' /'); await k.u.hover({ sel: '.ui-menu-pop .ui-menu-row', text: 'List' }); await k.u.press('ArrowDown'); }];
const PAGE = ([f, v]) => value('_bsCat.renderPage()', `#bs-page [data-p="${f}"]`, v);
// The lines of a monster's page and its entries, on a page of its own: the values change what the filters above find.
const ENTRIES = "many('#bs-page .bp-ent')", overEntry = (k) => k.u.hover(FIRST('#bs-page .bp-ent'));
const SHEET = [
  '#btn-bestiary', '#bs-head [data-a=new]', ...[['skills', 'Skills', 'Stealth +6'], ['senses', 'Senses', 'Darkvision 60 ft.'], ['languages', 'Languages', 'Common'], ['cr', 'Challenge', '2']]
    .flatMap(([f, line, v]) => ['#bs-page [data-addline]', { sel: '.ui-menu-pop .ui-menu-row .nm', text: line }, PAGE([f, v])]),
  '#bs-page [data-addsec]', MENU(0), [FIRST('#bs-page [data-addentry]'), '↑ ' + ENTRIES], overEntry, [FIRST('#bs-page [data-grip]'), LIST], press('Escape'),
  overEntry, [FIRST('#bs-page [data-delentry]'), '↓ ' + ENTRIES], '#bs-page .primary[data-a=edit]', '#bs-head [data-a=close]',
];
// One of the two books: a page made, typed, copied and deleted; the list searched, sorted, ticked and filtered; links pasted.
const book = (p, cat, rail, vals, rank, tags, more = []) => {
  const [win, head, page, table] = ['panel', 'head', 'page', 'table'].map((s) => `#${p}-${s}`), bar = win + ' .bs-acts ', rows = `many('${table} [data-id]')`, said = `${win} .bs-picked`;
  const names = `[...document.querySelectorAll('${table} .nm')].map((e) => e.textContent).join()`, item = (v) => `.ui-menu-pop [data-v="${v}"]`, pop = (f) => `.bs-fold [data-filter=${f}]`;
  return [
    rail, ...['Aaa', 'Zzz'].flatMap((name) => [...(p === 'sb' ? [[head + ' [data-a=new]', LIST], [MENU(name === 'Aaa' ? 0 : 1), `↑ ${rows}`]] : [[head + ' [data-a=new]', `↑ ${rows}`]]), [`${page} [data-p=name]`, [[`${names}.includes('${name}')`, true]], type(name, 'Escape')]]),
    ...vals.map(([f, v]) => value(cat + '.renderPage()', `${page} [data-p="${f}"]`, v)), value(cat + '.renderPage()', page + ' [data-notes]', 'Sleeps by day'), ...more,
    [page + ' .primary[data-a=edit]', ['-' + page + ' .editing', `+${page} .bs-tools`]], [page + ' [data-a=edit]', '+' + page + ' .editing'], page + ' .primary[data-a=edit]',
    [page + ' .ui-heading', `≠ many('${page} .bp-sec-b')`], [page + ' .ui-heading', `≠ many('${page} .bp-sec-b')`],
    [page + ' [data-a=dup-open]', `↑ ${rows}`], [page + ' [data-a=del-open]', [`↓ ${rows}`, '+#scene-undo-toast']], [FIRST(table + ' [data-id]'), '+' + page], [page + ' [data-a=unpage]', '-' + page],
    FIRST(table + ' [data-id]'), ...frame(win, p, head, `#${p}-list`), { sel: table + ' [data-id]', nth: 1 }, [`#${p}-back`, words(page + ' h2')], [`#${p}-fwd`, words(page + ' h2')],
    [`#${p}-list-btn`, `-#${p}-list`], [`#${p}-list-btn`, `+#${p}-list`],
    [`#${p}-search`, [[rows, 0]], type('qqqq')], async (k) => { await k.u.selectAll(); await k.u.press('Delete'); }, ...(p === 'sb' ? [rank, 'name'] : ['name', rank]).map((c) => [`${table} [data-sort=${c}]`, '≠ ' + names]),
    [FIRST(table + ' [data-tick]'), [words(said, '1 selected')]], [bar + '[data-a=dup]', ['↑ ' + rows, '-' + said]], FIRST(table + ' [data-tick]'), [bar + '[data-a=del]', '↓ ' + rows],
    // RED ON: the keys that left the window with the hidden Delete button: Ctrl+Z went to the map - 2026-12-30
    [win, '↑ ' + rows, undo], FIRST(table + ' [data-tick]'), [bar + '[data-a=del]', '↓ ' + rows], [`#${p}-tickall`, '+' + said], [`#${p}-tickall`, '-' + said],
    [`#${p}-fold`, '+.bs-fold'], ...(p === 'bs' ? [['.bs-fold [data-a=more]', "↑ many('.bs-fold [data-filter]')"],
      [pop('cr'), '+.bs-pop select'], ['.bs-pop select', '↓ ' + rows, async (k, at) => { await k.u.click(at); await press('ArrowDown', 'ArrowDown', 'Enter')(k); }], ['.ui-menu-pop [data-p=none]', '↑ ' + rows], `#${p}-fold`] : []),
    ...tags.flatMap(([f, v]) => [[pop(f), '+' + item(v)], ['.ui-menu-pop [data-p=all]', "↑ many('.bs-pop [data-v] .on')"], ['.ui-menu-pop [data-p=none]', '-' + item(v)],
      `#${p}-fold`, pop(f), [item(v), '↓ ' + rows], ['.ui-menu-pop [data-p=none]', '↑ ' + rows], `#${p}-fold`]), press('Escape'),
    ...['.ui-whead [data-a=close]', '.ui-wfoot [data-a=close]'].flatMap((x) => [[head + ' [data-a=load]', '+#ld-window'], ['#ld-window ' + x, '-#ld-window']]), ...[
      ['#ld-links', async (k, at) => { await type('nonsense')(k, at); await k.u.press('Enter', { ctrl: true }); }], ['#ld-window [data-a=go]', undefined, (k) => type('nonsense')(k, '#ld-links')]].flatMap(([at, input, before]) => [
      head + ' [data-a=load]', ...(before ? [before] : []), [at, ['-#ld-window', `↑ many('#${p}-queue .ui-row')`], input]]),
    [head + ' [data-a=close]', '-' + win],
  ];
};
const WINDOWS = { '#btn-world': '#wm', '#dock-tab-notes': '#notes-window', '#btn-bestiary': '#bs-panel', '#btn-spells': '#sb-panel', '#btn-combat': '#cb-fight',
  ...Object.fromEntries(['scene', 'music', 'sounds', 'gallery', 'settings'].map((p) => ['#dock-tab-' + p, '#dock-pane-' + p])) };

const LANG = (lang) => [`#settings-lang [data-lang=${lang}]`, [words('#dock-pane-settings .ui-wtitle', { ru: 'Настройки', en: 'Settings' }[lang])], async (k, at) => { await k.u.click(at); await k.restart(); }];
const BELL = { sel: '#sb-cols .lib-name', text: 'Bell' };   // the longest sound, eight seconds: a shorter one ends by itself under the press on Stop

const SCROLLED = "document.querySelector('#dock-pane-settings .dk-scroll').scrollTop", FIGHTERS = "many('#cb-list .cb-row')", ORDER = "[...document.querySelectorAll('#cb-list [data-f=name]')].map((e) => e.value).join()";

const CAMPAIGN = async (k) => { await k.u.click('#btn-world'); await lib.settle(k.dm, 'worldMapOpen && !_wmAnim', 8000); };
const FAR = async (k) => { for (let i = 0; i < 6; i++) await k.u.wheel({ x: 120, y: 400 }, 240); await lib.settle(k.dm, "up('.wm-dot') && !_wmAnim", 5000); };
const ROWS = "many('#nw-tl .nw-row')", NAMED = "[...document.querySelectorAll('#nw-tl .nw-row')].map((e) => e.innerText.trim()).filter((n) => n && !/^(?:Treasury|Vault)$/.test(n)).join('|')", ROOM = (text) => ({ sel: '#nw-tl .nw-tn', text }), TREE = (v, on = true) => [[`[...document.querySelectorAll('#nw-tl .nw-row')].some((e) => e.innerText.trim() === '${v}')`, on]];

// In the order they run: the search and Notes want the example map's rooms as they came, which `scene` draws anew.
const PARTS = {
  // The library still empty: what stands there leaves with the first map, and only its short bar leaves the pane room to widen here.
  empty: [pane('music'), ['.hintcall-ok', '-.hintcall-music'], ['#mu-list .dk-addb', LIST], press('Escape'), ['#dock-edge', "↑ wide('#dock-pane')", drag(-60)], (k) => lib.closePane(k.dm)],
  find: [
    '#tb-find', ['#sr-x', '-#sr-box'], '#tb-find', (k) => k.u.type('key hangs'), ['#sr-list .sr-row.two', ['-#sr-box', '+#rp-name', ["txt('#rp-name')", 'Cell']]],
    '#btn-world', ['#wm-find', '+#sr-box'], (k) => k.u.type('Example'), [FIRST('#sr-list .sr-row:not(.two)'), ['-#sr-box', '-#wm']],
  ],
  notes: [
    '#dock-tab-notes', async (k) => { if (!await k.go.has('#nw-tree')) await k.u.click('#nw-tree-btn'); }, ['#nw-tree-btn', '-#nw-tree'], ['#nw-tree-btn', '+#nw-tree'], ...frame('#notes-window', 'nw', '#nw-head', '#nw-tree'),
    [ROOM('Cell'), '+#rp-name'], ['#nw-back', '-#rp-name'], ['#nw-fwd', '+#rp-name'], ['#nw-crumbs [data-go^=map]', '+#nw-title'], ['#nw-crumbs [data-go=campaign]', words('#nw-title')], ROOM('Cell'),
    ['#rp-name', TREE('Cellar'), type('Cellar', 'Escape')], ['#nw-appears .aph', "≠ txt('#nw-appears')"], ['#nw-appears .aph', "≠ txt('#nw-appears')"],
    ['#nw-tree .lib-newgroup', '+#nw-tl input.name'], ['#nw-tl input.name', TREE('Wing'), type('Wing', 'Enter')], ...['Move to group', 'Wing'].flatMap((nm, i) => [...(i ? [] : [(k) => k.u.rightClick(ROOM('Lava Cave'))]), { sel: '.ui-menu-pop .nm', text: nm }]),
    ['#nw-tl [data-key^=ng]', `≠ ${ROWS}`], ['#nw-tl [data-key^=ng]', `≠ ${ROWS}`],
    // RED ON: the arrows and Ctrl+Z of a name being typed went to the tree, which took back the last move - 2026-12-28
    ROOM('Treasury'), (k) => k.u.press('r', { ctrl: true }),
    ['#nw-tl input.name', [TREE('Vault')[0], '= ' + NAMED], async (k, at) => { await type('Vaul')(k, at); await press('ArrowUp', 'ArrowDown', 'ArrowLeft')(k); await undo(k); await type('Vault', 'Escape')(k, at); }],
    // RED ON: a tabindex on the window: a press on a blank part of it took the keys from the map - 2026-12-28
    ['#nw-kind', [lit('#btn-brush')], async (k, at) => { await k.u.click(at); await k.u.press('b'); }], press('v'),
    ROOM('Gas Cell'), ['#rp-delete', TREE('Gas Cell', false)], (k) => k.u.hover(FIRST('#nw-tl .nw-row')), [FIRST('#nw-tl .lib-more'), LIST], press('Escape'), ['#nw-find', [[ROWS, 0]], type('zzzz')], async (k) => { await k.u.selectAll(); await k.u.press('Delete'); },
    // A mention picked from the list under the caret, then pressed.
    ROOM('Example Map'), async (k) => { await k.u.click('#np-field'); await k.u.type('See @Gua'); }, ['.ne-pop .ui-menu-row', ['-.ne-pop', '+#np-field .mn']], ['#np-field .mn', ['-#np-field', [`txt('#rp-name')`, 'Guard Hall']]],
    ROOM('Altar Room'), ['#rp-desc [data-kind=entry]', ['-#rp-desc', ["txt('#nw-title')", 'The Alchemist']]], ['#nw-title', TREE('The Old Alchemist'), type('The Old Alchemist', 'Escape')],
    ROOM('Cellar'), ['#nw-new', LIST], press('Escape'), (k) => k.go.moduleText(), away,
    // The module's own names under a room's name.
    ['#rp-name', '+#rp-mt-dd'], ['#rp-mt-load', ['-#rp-mt-dd', '+#mt-modal']], '#btn-mt-close', '#rp-name', ['#rp-mt-list [data-idx="1"]', ['-#rp-mt-dd', ["txt('#rp-name')", '2. Guard Hall']]], away,
    // RED ON: the note's height that stayed as the window narrowed: its end was cut off - 2026-12-28
    ['#notes-window .ui-edge.corner', ['+#nw-crumbs .more', "= document.getElementById('rp-desc').scrollHeight <= document.getElementById('rp-desc').clientHeight + 1"], drag(-300, 0)], ['#nw-crumbs .more', LIST], press('Escape'), '#dock-tab-notes', pane('settings'), '#cp-module-clear', '#cd-ok',
  ],
  bar: [
    press('f'), mapPoints,
    ['#btn-brush', [lit('#btn-brush'), '+#panel-brush-bottom']], ['#brush-size', words('#brush-size-num'), drag(40)], ['#brush-size-num', slid('#panel-brush-bottom .ui-slider'), type('80', 'Enter')],
    well('fx-switch', 'dir=shroud'), well('fx-switch', 'dir=reveal'), ['#btn-shape', '+#fx-switch [data-dir=half]'], well('fx-switch', 'dir=half'),
    ['#btn-snap', seen('#btn-snap')], ['#btn-axislock', seen('#btn-axislock')],
    ['.tb-chev', '+' + ROW('btn-poly')], [ROW('btn-circle'), WORN('#btn-shape')], '.tb-chev', [ROW('btn-rect'), WORN('#btn-shape')], '.tb-chev', [ROW('btn-poly'), WORN('#btn-shape')],
    ['#btn-select', [lit('#btn-select'), '-#fx-switch']],
    ['#tb-reveal-all', DIALOG], ['#cd-ok', [FOG('IN', false), FOG('OUT', false)]], ['#tb-hide-all', [FOG('IN', true), FOG('OUT', true)]], ['#tb-reveal-outside', DIALOG], ['#cd-ok', [FOG('OUT', false), '= ' + FOG('IN')[0]]],
    ['#tb-find', '+#sr-box'], press('Escape'),
    ['#btn-effects', ['+#mat-pick', seen('#btn-effects')]], ['#fx-shapes .fx-shape', [lit('#fx-shapes .fx-shape')]], ['#fx-shapes [data-fxshape=select]', [lit('#fx-shapes [data-fxshape=select]')]],
    ['#fx-shapes .ui-chev', '+' + ROW('btn-cone')], [ROW('btn-cone'), WORN('.fx-shape')], ...['ring', 'wall', 'line'].flatMap((t) => ['#fx-shapes .ui-chev', [ROW('btn-' + t), WORN('.fx-shape')]]),
    ['#mat-pick .mt-btn', '+#mat-pal'], ...[['clouds', '-', 'fire'], ['terrain', '+', 'web'], ['damage', '+', 'fire']].map(([t, way, m]) => [`#mat-tabs [data-tab=${t}]`, `${way}#mat-grid [data-material=${m}]`]),
    ['#mat-find', [["many('#mat-grid [data-material]')", 1], words('#mat-grid')], type('web')], ['#mat-grid [data-material=web]', ['-#mat-pal', words('#mat-pick', 'Web')]],
    '#mat-pick .mt-btn', '#mat-tabs [data-tab=damage]', ['#mat-grid [data-material=ice]', ['-#mat-pal', words('#mat-pick', 'Cold')]], ['#mat-pick .chev', '+#mat-pal'], ['#mat-pick .chev', '-#mat-pal'],
    ['#fx-sizes .ui-scrub', words('#fx-sizes input'), drag(-40)], ['#fx-sizes input', LINES, type('20', 'Enter')], ['#fx-sizes .sz-chev', '+' + ROW('60')], [ROW('60'), [words('#fx-sizes input', '60')]],
    '#fx-shapes .ui-chev', ROW('btn-circle'), '#fx-sizes .sz-chev', [ROW('hand'), ['+#fx-sizes .sz-hand', '-#fx-sizes input']], ['#btn-effects', '-#mat-pick'],
  ],
  // A room picked, its own controls, its menu, a corner's radius, its edit row; a second one picked for the booleans; an effect.
  room: [
    press('f'), mapPoints, onRoom('click'),
    // A picked room opens Notes unless the DM shut it (notesWindow.js, followShut), as the part before may have.
    async (k) => { await lib.hold(400, 'the note comes up beside the room'); if (await k.go.has('#nw-x')) await k.u.click('#nw-x'); },
    ...['half', 'shroud', 'reveal'].map((d) => well('room-fog', 'dir=' + d, '≠ __rigFog(IN.x, IN.y)')), ['.rf-sky', seen('.rf-sky')], ['.rf-door', [seen('.rf-door'), '+#door-width-num']],
    ['#door-width-num', FOGS, type('200', 'Enter')], ['#door-depth-num', FOGS, type('60', 'Enter')], press('Escape'),
    ...[[2, '↑'], [1, '↓'], [3, '↓']].flatMap(([n, way]) => [onRoom('rightClick'), [MENU(n), way + ' polygons.length'], undo]),
    (k) => k.go.corner(k.room), ['#corner-field-num', [LINES, '-#corner-field-num'], type('40', 'Enter')],
    onRoom('dblclick'), ...['pen', 'bend', 'select'].map((d) => well('er-well', 'etool=' + d)), ['#edit-row [data-op=split]', '-#edit-row'],
    press('Escape', 'v'), onRoom('click'), onRoom('dblclick'), ['#btn-edit-done', '-#edit-row'],
    ...['union', 'difference', 'intersect', 'xor'].flatMap((op) => [pair, [`#edit-row [data-op=${op}]`, ['≠ polygons.length', LINES]], undo, undo]),
    // A circle placed, which has a size, and stays picked.
    press('Escape', 'Escape', 'e'), '#fx-shapes .fx-shape', onRoom('click'),
    ['#fxp-mat .mt-btn', '+#mat-pal'], ['#mat-grid [data-material=poison]', ['-#mat-pal', words('#fxp-mat', 'Poison ground')]], ['#fxp-mat .chev', '+#mat-pal'], press('Escape'),
    ['#fxp-size .ui-scrub', [words('#fxp-size input'), LINES], drag(40)], ['#fxp-size input', LINES, type('10', 'Enter')], ['#fxp-size .sz-chev', '+' + ROW('30')], [ROW('30'), [words('#fxp-size input', '30'), LINES]],
  ],
  scene: [
    pane('scene'), ['#cp-grid-switch', [knob('#cp-grid-switch'), GRID]], ...['hex-pointy', 'square'].map((t) => well('cp-gridtype-row', 'gtype=' + t, GRID, words('#cp-grid-count'))),
    ['#cp-grid-inc', ["↑ txt('#grid-size-num')", GRID]], ['#cp-grid-dec', ["↓ txt('#grid-size-num')", GRID]], ['#grid-size-num', [GRID, words('#cp-grid-count')], type('120', 'Enter')],
    ...['dashed', 'dotted', 'solid'].map((t) => well('cp-gridline-row', 'lstyle=' + t, GRID)), ...['2', '4', '1'].map((t) => well('cp-gridwidth-row', `lw="${t}"`, GRID)),
    ...['#000000', '#d9574a'].map((t) => well('cp-grid-swatches', `color="${t}"`, GRID)), ['#cp-grid-opacity', [GRID, words('#cp-grid-opacity-val')], drag(80)],
    ['#cp-grid-custom', '+#cp-pop-grid'], ['.ui-picker-area', [GRID, words('.ui-picker-code input')], drag(30, 30)], ['#cp-grid-picker .hue input', [GRID, words('.ui-picker-code input')], drag(60)],
    ['.ui-picker-code input', [GRID, seen('#cp-grid-picker .ui-swatch')], type('3377ff', 'Enter')], ['#grid-opacity', [GRID, words('#grid-opacity-num')], drag(-60)],
    ['#grid-opacity-num', [GRID, words('#cp-grid-opacity-val', '90%')], type('90', 'Enter')], ['#cp-pop-grid [data-pop-close]', '-#cp-pop-grid'],
    ['#cp-grid-reset', DIALOG], ['#cd-cancel', '-#cd-modal'], '#cp-grid-reset', ['#cd-ok', ['-#cd-modal', words('#grid-size-num'), words('#cp-grid-opacity-val')]],
    ...['dusk', 'day', 'night', 'none'].map((t) => well('cp-tod-row', 'tod=' + t, LOOKS)),
    ['#cp-wx-chev', LIST], [ROW('blizzard'), [words('#cp-wx-value', 'Blizzard'), LOOKS]], ['#cp-wx-value', LIST], [ROW('none'), [words('#cp-wx-value', 'No weather'), LOOKS]],
    (k) => lib.closePane(k.dm), '#tb-hide-all', pane('scene'), ...['blood', 'ice'].map((t) => well('cp-fogtheme-row', 'fogtheme=' + t, LOOKS)), ['#cp-fog-reset', DIALOG], ['#cd-ok', [lit('#cp-fogtheme-row [data-fogtheme=default]')]],
    ...['#cp-labels-row', '#cp-labels-switch'].map((at) => [at, [knob('#cp-labels-switch'), LINES]]),
    press('e'), ...['#cp-lights-row', '#cp-lights-switch'].map((at) => [at, [knob('#cp-lights-switch'), LINES]]),   // a light's outline is drawn in Effects alone
    (k) => k.ev('lightShapes.length = 1; lightsChanged(); 0'),   // setup: lights the plan has and the map lost
    ['#btn-lights-redraw', DIALOG], ['#cd-ok', LINES], press('e'), ['#btn-floorplan', DIALOG], ['#cd-ok', LINES], ['#cp-plan-remove', DIALOG], ['#cd-ok', '+#cp-src-plan'],
    ['#cp-grid-calibrate', ['+#gridcal-hud', '-#dock-pane-scene']], (k) => k.go.calibrateSquare(),
    ['#gridcal-count-inc', ["↑ txt('#gridcal-count')", LINES]], ['#gridcal-count-dec', ["↓ txt('#gridcal-count')", LINES]], ['#gridcal-count', LINES, type('5', 'Enter')], 
    // RED ON: the field given the size as it is, 60.15037593984967 - 2026-12-28
    ['#gridcal-done', ['-#gridcal-hud', '+#dock-pane-scene', '= gridSize', ["gridSize % 1 > 0 && txt('#grid-size-num') === String(Math.round(gridSize))", true]]],
  ],
  lists: [
    ...list([pane('music')], '#dock-pane-music', '#mu-list', '#mu-filter', '.mu-row'), [FIRST('#mu-list .mu-row'), [words('#mu-pill-name'), words('#mu-state', 'Playing')]], ['#btn-mu-pause', [words('#mu-state', 'Paused')]],
    ['#mu-vol', [words('#mu-vol-pct'), slid('#music-bubble .ui-slider')], drag(50)],
    ...list([pane('sounds')], '#dock-pane-sounds', '#sb-cols', '#sb-filter', '.mu-row'), [BELL, words('#sb-now')], BELL, ['#btn-sb-stop', words('#sb-now')], ['#sb-vol', [words('#sb-vol-pct'), slid('#sb-card .ui-slider')], drag(50)],
    ...list([pane('gallery')], '#dock-pane-gallery', '#ga-grid', '#ga-filter', '.ga-tile'), [FIRST('#ga-grid .ga-th'), [words('#ga-grid .ui-status', 'TV')]], ['#ga-grid .ga-th.live', '-#ga-grid .ui-status'],
  ],
  settings: [
    // RED ON: the seat hint placed anew beside every window: the pane went back to its section - 2026-12-28
    (k) => k.ev('localStorage.removeItem(HINTS_SEEN_KEY); 0'), pane('settings'), (k) => lib.settle(k.dm, "up('.hintcall-seat')", 3000), (k) => k.u.hover('#mcp-rules'),
    ['#cp-src-module', ['+#mt-modal', '= ' + SCROLLED]], '#btn-mt-close',
    // The language is read at the start.
    LANG('ru'),
    // RED ON: the letters of Help translated as the words Left, Right and Depth - 2026-12-28
    ['#btn-help', [["[...document.querySelectorAll('#legend-win .ui-key')].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim()).filter((s) => s.length === 1).join('')", 'VROPECB[]NZYCXVDFGTLQHMFGG12']]], '#legend-close', LANG('en'),
    ...['180', '0'].map((t) => well('cp-seat-row', `seat="${t}"`, LINES)), ...['hints', 'companion'].flatMap((t) => ['.ui-swrow', '.ui-switch'].map((at) => [`#settings-${t} ${at}`, knob(`#settings-${t} .ui-switch`)])),
    ...['pf2', 'dnd'].map((t) => well('sm-system', 'system=' + t)), ...['1080', '0'].flatMap((t) => [well('sm-compress', `size="${t}"`), away]),
    ['#cp-src-module', '+#mt-modal'], ['#btn-mt-close', '-#mt-modal'], (k) => k.go.moduleText(), ['#cp-module-card', '+#mt-modal'], ['#btn-mt-remove', DIALOG], away, '#btn-mt-close',
    ['#cp-module-clear', DIALOG], ['#cd-ok', ['-#cp-module-card', '+#cp-src-module']], (k) => k.go.picture('wm-bg-file', 'Backdrop.png'), ['#wm-bg-clear', DIALOG], ['#cd-ok', ['-#wm-bg-line', '+#wm-bg-pick']],
    // Two pictures of the run's own library, in the Trash.
    async (k) => { await k.go.pane('gallery'); for (let i = 0; i < 2; i++) { await k.u.rightClick(FIRST('#ga-grid .ga-tile')); await k.u.click('.ui-menu-pop .danger'); await k.u.click('.undo-x'); } await k.go.pane('settings'); },
    ['#sy-trash-open', '+#sy-trash-pop'], ['#sy-trash-pop [data-pop-close]', '-#sy-trash-pop'], '#sy-trash-open',
    [FIRST('#sy-trash [data-restore]'), ["↓ many('#sy-trash [data-restore]')", "↓ txt('#sy-trash-count')"]], ['#sy-empty', DIALOG], ['#cd-ok', [words('#sy-trash-count', 'Empty')]],
  ],
  monsters: book('bs', '_bsCat', '#btn-bestiary', [['source', 'My notes'], ['meta', 'Large Beast'], ['ac.n', '15'], ['speed', '40 ft.'], ['lore', 'It waits.']], 'cr', [['size', 'Large'], ['type', 'Beast'], ['source', 'SRD 5.2.1']], ['addline', 'addsec'].flatMap((a) => [[`#bs-page [data-${a}]`, LIST, held], [MENU(0), "≠ txt('#bs-page')"]]).concat([ONE_LIT, press('Escape'), async (k) => { for (const x of ['Backspace', 'Backspace']) await k.u.press(x); }], BLOCKS)).concat(SHEET),
  spells: book('sb', '_sbkCat', '#btn-spells', [['source', 'My notes'], ['level', '3'], ['school', 'Illusion'], ['castTime', '1 action'], ['range', '30 ft.'], ['components', 'V, S'], ['duration', '1 hour'],
    ['material', 'a feather'], ['classes', 'Wizard']], 'level', [['level', '3'], ['kind', 'spell']], REF_TEXT.concat(
    // RED ON: the last heading that kept the level the page was drawn with - 2026-12-28
    [['0', 'Cantrip upgrade'], ['3', 'At higher levels']].map(([v, title]) => ['#sb-page [data-p=level]', [["txt('#sb-page [data-fold=sp-higher] .ui-heading .nm')", title]], type(v)]))),
  fights: [
    '#btn-combat', ['#cf-new', ["↑ many('.cf-row')", '+#cf-list input.name']], press('Enter'), ...list([], '#cf-col', '#cf-list', '#cf-find', '.cf-row', { fold: 0, n: 1 }), { sel: '#cf-list .lib-name', text: 'Spider Hall' },
    ['#cf-list-btn', '-#cf-list'], ['#cf-list-btn', '+#cf-list'], ['#cb-fight .cb-head', "↑ document.querySelector('#cb-fight').getBoundingClientRect().top", async (k) => { const p = await k.u.at('#cf-list-btn'); await k.u.drag({ x: p.x + 30, y: p.y }, { x: p.x + 30, y: p.y + 20 }); }],
    // RED ON: the Init title that took a press on its edge for one on itself: the rows were sorted anew - 2026-12-28
    (k) => type('30', 'Enter')(k, { sel: '#cb-list [data-f=init]', nth: 2 }), ['#cb-fight [data-col=init]', '= ' + ORDER],
    ...['init', 'name', 'hp', 'ac'].map((c) => [`#cb-fight [data-col=${c}]`, ["≠ [...document.querySelectorAll('#cb-fight .ui-cell.head')].map((e) => e.offsetWidth)", '= ' + ORDER], drag(-15)]),
    // RED ON: the list's edge before it minded the table's header: the table went 7px under the rail - 2026-12-28
    ['#cf-edge', ["↑ wide('#cf-col')", "= document.querySelector('#cb-fight').getBoundingClientRect().right <= dockFreeRight()"], drag(60)],
    // RED ON: the header that took the window over the rail as Clean up came into it, and the row's Delete off the screen - 2026-12-28
    [{ sel: '#cb-list [data-f=hp]', nth: 4 }, ['+#cb-clean', "= Math.round(document.querySelector('#cb-fight').getBoundingClientRect().right) <= dockFreeRight() - 8", "= (document.querySelector('#cb-fpick [data-a=del]') || document.querySelector('#cb-close')).getBoundingClientRect().right < dockFreeRight()"], type('-999', 'Enter')],
    async (k) => { await k.u.click({ sel: '#cb-list [data-f=hp]', nth: 4 }); await k.u.selectAll(); await press('Delete', 'Enter')(k); },
    // With its list shown the table already stands at its widest here.
    '#cf-list-btn', ...[['right', 'offsetWidth'], ['bottom', 'offsetHeight'], ['corner', 'offsetWidth']].map(([e, size]) => [`#cb-fight [data-rs=${e}]`, `↑ document.querySelector('#cb-fight').${size}`, drag(20, 20)]), '#cf-list-btn',
    ['#cb-search', '+#cb-suggest', type('Gho')], ['#cb-suggest .new', ['-#cb-suggest', `↑ ${FIGHTERS}`]],
    value('cbRender()', '#cb-list .cb-row:nth-child(3) [data-f=init]', '4'), ['#cb-fight .cb-initsort', '≠ ' + ORDER], value('cbRender()', '#cb-list [data-f=name]', 'Bron'), ['#cb-list [data-f=hp]', words('#cb-list .cb-row'), type('-9', 'Enter')], value('cbRender()', '#cb-list [data-f=ac]', '11'),
    (k) => k.u.hover(FIRST('#cb-list [data-f=name]')), [FIRST('#cb-list .cb-addcond'), LIST], [MENU(0), words('#cb-list .cb-row')], press('Escape'), ['#cb-list .cb-chip[data-cond]', LIST], press('Escape'),
    // RED ON: the table drawn anew between the press and its release, as a cell was left: no footer button answered - 2026-12-28
    ...['enemy', 'ally'].flatMap((s) => ['#cb-list [data-f=ac]', [...well('cb-fpick', 'side=' + s, seen('#cb-list [data-f=name]')), held]]),
    ['#cb-fpick [data-a=dup]', '↑ ' + FIGHTERS], ['#cb-fpick [data-a=del]', '↓ ' + FIGHTERS],
    ['#cb-foot [data-p=level]', words('#cb-fxp'), async (k, at) => { await type('4', 'Enter')(k, '#cb-foot [data-p=count]'); await type('2', 'Enter')(k, at); }], ['#cb-foot [data-p=count]', words('#cb-fxp'), type('1', 'Enter')],
    ['#cb-tv', [words('#cb-tv', 'End fight')]], ['#cb-tv', [words('#cb-tv', 'Start fight')]],
    // A row's own copy of its stat block, in the Bestiary.
    { sel: '#cb-list [data-f=ac]', nth: 4 }, ['#cb-fpick [data-a=stat]', '+#bs-page .bc-strip'], ['#bs-page [data-c=edit]', '+#bs-page .editing'], value('_bsCat.renderPage()', '#bs-page [data-p="ac.n"]', '19'),
    '#bs-page .primary[data-c=edit]', ['#bs-page [data-save]', [words('#bs-page [data-save]', 'Saved')]], ['#bs-page [data-c=book]', ['-#bs-page .bc-strip', '+#bs-page [data-a=edit]']], '#bs-head [data-a=close]', ['#cb-close', '-#cb-fight'],
    // RED ON: Esc in the table with Notes open: Notes shut in its place - 2026-12-28
    '#dock-tab-notes', '#btn-combat', ['#cb-list [data-f=ac]', ['-#cb-fight', "= up('#notes-window')"], async (k, at) => { await k.u.click(at); await press('Escape', 'Escape', 'Escape')(k); }], '#nw-x',
  ],
  // The other game system: its creature and its hazard, and the conditions that carry a value.
  pf2: [
    pane('settings'), '#sm-system [data-system=pf2]', (k) => lib.closePane(k.dm), '#btn-bestiary', '#bs-head [data-a=new]', ['.ui-menu-pop .two', '+#bs-page .editing'],
    ...[['name', 'Ooze'], ['perception', '+7'], ['speed', '25 feet'], ['=ac.n', '18']].map(PAGE), ...['addline', 'addsec'].flatMap((a) => [[`#bs-page [data-pfe=${a}]`, LIST], [MENU(0), "≠ txt('#bs-page')"]]),
    '#bs-page .primary[data-a=edit]', '#bs-head [data-a=new]', MENU(1),
    ...[['stealth', 'DC 18'], ['stealthNote', 'trained'], ['disable', 'Thievery DC 20'], ['hardness', '5'], ['bt', '20'], ['immune', 'poison'], ['vuln', 'cold 5'], ['resist', 'fire 5'], ['reset', 'One hour']].map(PAGE),
    '#bs-page .primary[data-a=edit]', '#bs-head [data-a=close]', '#btn-combat', '#cf-new', press('Enter'), '#cb-search', (k) => k.u.type('Ooze'), press('Enter'), (k) => k.u.hover('#cb-list [data-f=name]'), '#cb-list .cb-addcond',
    ['.cb-pfmenu input', "↓ many('.cb-pfrow')", type('Clum')], ['.cb-pfrow[data-c=Clumsy]', words('#cb-list .cb-row')], async (k) => { await k.u.click('.cb-pfmenu input'); await k.u.selectAll(); await k.u.press('Delete'); }, ['.cb-pfrow[data-c=Doomed]', words('#cb-list .cb-row')], press('Escape'),
    '#cb-close', pane('settings'), '#sm-system [data-system=dnd]',
  ],
  campaign: [
    (k) => lib.importWithPlan(k.rig, 'Second Map'), '#fp-notice-x', CAMPAIGN, ['#wm-road', seen('#wm-road')], ['#wm-marker', seen('#wm-marker')], '#btn-select',
    '.wm-card', ['.wm-bar-more', LIST], press('Escape'), ['.wm-bar-open', '-#wm'], CAMPAIGN,
    '.wm-card', (k) => k.u.press('g', { ctrl: true }), press('Escape'),
    // Far off, a group is its name and a hand of cards, and a map alone is a point.
    FAR, ['.wm-hl', '+.wm-hl.editing', (k, at) => k.u.dblclick(at)], press('Escape'), ['.wm-fc', "↑ wide('.wm-card')"], FAR, ['.wm-dot', '-#wm', (k, at) => k.u.dblclick(at)],
  ],
  // Signed in to a stand-in for the Drive on this machine (fakeDrive.js).
  sync: [
    // What the parts before put in the Trash goes first.
    pane('settings'), async (k) => { if (await k.go.has('#sy-trash-open:not([aria-disabled])')) for (const at of ['#sy-trash-open', '#sy-empty', '#cd-ok']) await k.u.click(at); await lib.settle(k.dm, "txt('#sy-trash-count') === 'Empty'", 8000); },
    async (k) => { k.drive = await k.rig.fakeDrive(); k.rig.writeSyncConfig(k.rig.profileDir, k.drive); await k.restart(); await k.go.pane('settings'); },
    // With nothing here and the Drive out of reach the Trash says so, in either language.
    ...[['en', 'Offline'], ['ru', 'Нет сети']].flatMap(([lang, says]) => [...(lang === 'ru' ? [pane('settings'), LANG('ru')] : []), async (k) => { await k.drive.down(); await k.restart(); await lib.closePane(k.dm); }, ['#dock-tab-settings', [["txt('#sy-trash-count')", says]]]]),
    async (k) => { await k.drive.up(); await k.restart(); await k.go.pane('settings'); }, LANG('en'), pane('settings'),
    ['#sy-disconnect', ['-#sy-disconnect', '+#sy-connect']],
  ],
  windows: [
    ...Object.entries(WINDOWS).flatMap(([tab, win]) => [[tab, '+' + win], (k) => lib.settle(k.dm, '!_wmAnim', 5000), [tab, '-' + win]]),
    ['#btn-help', '+#legend-win'], ['#about-licences', '+#about-licences-pop'], ['#about-licences-close', '-#about-licences-pop'], ['#about-whatsnew', '+#cl-modal'], [FIRST('#cl-body .cl-row'), words('#cl-body')], ['#cl-close', '-#cl-modal'],
    ['#legend-close', '-#legend-win'],
    (k) => k.go.musicWindow(), pane('music'), ['#btn-mu-add', LIST], [MENU(1), '+#mu-modal'], ['#mu-url', words('#mu-status'), type('nonsense')], (k) => k.go.videosFound(),
    [FIRST('#mu-picklist .mu-pick'), [words('#mu-getlabel', 'Download 0')]], ['#mu-picklist [data-tick=aaaaaaaaaaa]', [words('#mu-getlabel', 'Download 1')]], ['#mu-tickall', [words('#mu-getlabel', 'Download 0')]], ['#btn-mu-close', '-#mu-modal'],
    (k) => k.go.updateToast(), ['#up-toast .accent', ['-#up-toast', ['globalThis.RESTARTED', true]]], (k) => k.go.updateToast(), ['#up-toast .icon', '-#up-toast'], (k) => lib.closePane(k.dm),
    (k) => lib.importWithPlan(k.rig, 'Second Map'), ['#fp-notice-cta', ['↑ polygons.length', '-#fp-notice']], (k) => lib.importWithPlan(k.rig, 'Third Map'),
    // RED ON: the stack of toasts before it minded a window over a veil: "is covered by div#fp-notice" - 2026-12-28
    ['#tv-go', ['+#tv-setup', "= up('#fp-notice')"]], ['#tv-setup .ui-btn.primary', ['-#tv-setup', "= up('#fp-notice')"]], ['#fp-notice-x', '-#fp-notice'],
  ],
  // The TV is a window of the run's own hidden screen.
  tv: [
    ['#tv-go', '+#tv-setup'], ['#tv-setup .ui-whead .ui-btn', '-#tv-setup'], ['.tv-sub', '+#tv-setup'], TVSEG('Manual'), TVSEG('Auto'),
    ...[1, 0].map((n) => [`#tv-setup [data-tv-turn="${n}"]`, seen(`#tv-setup [data-tv-turn="${n}"]`)]), ...['55', '43'].map((n) => [`#tv-setup [data-tv-size="${n}"]`, [lit(`#tv-setup [data-tv-size="${n}"]`)]]),
    ['#tv-setup [data-tv-size=other]', '+#tv-size-other'],
    ['#tv-size-other', [KEPT('#tv-size-other', 47), "= up('#tv-setup')"], async (k, at) => { await type('47', 'Escape')(k, at); await lib.hold(400, 'long enough for the window to have shut under the field'); }],
    ['#tv-setup .ui-whead .ui-btn', '-#tv-setup'],
    (k) => k.go.tvBox('help'), [{ sel: '#tv-pop .ui-btn', text: 'Not now' }, '-#tv-pop'], (k) => k.go.tvBox('help'), ['#tv-pop .tv-lnk', ['-#tv-pop', '+' + LIVE]],
    async (k) => { await lib.settle(await k.rig.player(), '!!mapOffscreen && fogCoverT === 0', 60000); },
    ['#minimap-canvas', MINI, wheel(-240)], ['#minimap-canvas', MINI, drag(25, 10)], ['[data-tv-inch]', MINI], ['[data-tv-inch] + .tv-ov', MINI],
    [LIVE, '+#tv-setup'], TVSEG('Manual'), ['#tv-setup .ui-btn.primary', '-#tv-setup'], '#tb-hide-all', '#tb-reveal-all', (k) => lib.settle(k.dm, "up('.tv-send.primary')", 3000), ['.tv-send', seen('.tv-send')], LIVE, ['#tv-setup .tv-stop', ['-#tv-setup', '-' + LIVE]],
    (k) => k.go.tvBox('ask'), ['#tv-pop .tv-row2', ['-#tv-pop', '+' + LIVE]],
  ],
  // The common controls act on the column picked: a switch, a step, a field (Enter, then Esc), a slider, a swatch, a segment, a menu.
  two: [
    (k) => lib.importWithPlan(k.rig, 'Second Map'), pane('scene'), ['#btn-two-maps', ['+.pane-frame', '+#wm-cols']],
    (k) => lib.settle(k.dm, 'panesActive && worldMapOpen && !_wmAnim && livePanes().length === 2 && livePanes().every((id) => panes[id].ready)', 60000),
    ...['A', 'B'].map((c) => [`#wm-cols [data-pane=${c}]`, seen(`#wm-cols [data-pane=${c}]`)]),
    async (k) => { await k.u.dblclick('.wm-card'); await lib.settle(k.dm, "!worldMapOpen && livePanes().every((id) => panes[id].ready && panes[id].frame.contentWindow.eval('!!currentScene && fogCoverT === 0'))", 120000); }, pane('scene'),
    ['#cp-grid-switch', [knob('#cp-grid-switch'), COLINK('#grid-canvas')]], async (k) => { if (!await k.ev("knob('#cp-grid-switch')")) await k.u.click('#cp-grid-switch'); },
    ['#cp-grid-inc', ["↑ txt('#grid-size-num')", COLINK('#grid-canvas')]], ['#grid-size-num', COLINK('#grid-canvas'), type('140', 'Enter')],
    ['#grid-size-num', [KEPT('#grid-size-num', 90), "= up('#dock-pane-scene')", COLINK('#grid-canvas')], type('90', 'Escape')], ['#cp-grid-opacity', [words('#cp-grid-opacity-val'), COLINK('#grid-canvas')], drag(80)],
    well('cp-grid-swatches', 'color="#d9574a"', COLINK('#grid-canvas')), well('cp-gridtype-row', 'gtype=hex-pointy', COLINK('#grid-canvas')), ['#cp-labels-switch', [knob('#cp-labels-switch'), COLINK('#cursor-canvas')]],
    // RED ON: the app before setFogTheme painted the pane itself: the column took the theme and the pane kept showing Default - 2026-12-28
    well('cp-fogtheme-row', 'fogtheme=blood', INCOL('fogTheme', 'blood')), '#cp-wx-chev', [ROW('rain'), [words('#cp-wx-value', 'Rain'), INCOL('weatherId', 'rain')]],
    (k) => lib.closePane(k.dm), press('b'), ['#brush-size-num', [slid('#panel-brush-bottom .ui-slider'), KEPT('#brush-size-num', 90), INCOL('brushSize', 90)], type('90', 'Escape')],
    ['#panes-divider', "↑ wide('.pane-col[data-pane=A]')", drag(80)],
    // RED ON: any button but the left left both maps dead to the mouse - 2026-12-28
    ['#panes-divider', "≠ panes.A.frame.contentWindow.eval('zoom')", async (k, at) => { const p = await k.u.rightClick(at); await k.u.wheel({ x: p.x - 200, y: p.y }, -240); }],
    // RED ON: the right column's close under the rail, where no press reached it - 2026-12-28. Two maps itself is put out by table-session.
    ['.pane-col[data-pane=B] > .pane-close', '-.pane-frame'],
  ],
};

module.exports = async function controls(rig) {
  let dm = rig.dm, u = user(dm);
  const k = { rig, get dm() { return dm; }, get u() { return u; }, ev: (s) => dm.evaluate(s),
    restart: async () => { dm = await rig.restart(); u = user(dm); await lib.installHelpers(dm); await lib.settle(dm, 'currentScene && mapWidth > 0 && fogCoverT === 0', 20000); await dm.evaluate(EYES); } };
  const go = k.go = openings(() => ({ dm, u }));
  const only = (process.env.EVERMIST_CONTROLS_PART || '').split(',').filter(Boolean), wanted = (part) => !only.length || only.includes(part);
  const J = JSON.stringify, name = (c) => (typeof c === 'string' ? c : J(c));

  // The map as drawn, in blocks of its mean light over three frames, since the map and its fog move: weather, time of day and the fog's theme show nowhere else.
  const photo = async () => { const l = [await frame(), await frame(), await frame()]; return l[0].map((v, i) => (v + l[1][i] + l[2][i]) / 3); };
  const frame = async () => {
    const file = path.join(rig.outDir, 'photo.png');
    await dm.screenshot(file);
    await dm.writeBig('__photo', require('fs').readFileSync(file).toString('base64'));
    return dm.evaluate(`(async () => { const i = new Image(); i.src = 'data:image/png;base64,' + __photo; await i.decode(); const c = document.createElement('canvas'); c.width = 8; c.height = 6;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, i.width * 0.1, i.height * 0.15, i.width * 0.5, i.height * 0.45, 0, 0, 8, 6); return [...g.getImageData(0, 0, 8, 6).data]; })()`);
  };
  const apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

  // A fade the row before started runs out first; what is left is how much the map moves by itself.
  const calm = async (was, i) => { let d = 0; await lib.poll(async () => { const now = await photo(); d = apart(was[i], now); was[i] = now; return d < 3; }, 10000, 300); return d; };

  // A sight as { x: the expression, w: what it must come to }.
  const sight = (v) => (Array.isArray(v) ? { x: v[0], w: v[1] } : /^[+-]/.test(v) ? { x: `up(${J(v.slice(1))})`, w: v[0] === '+' } : { x: v.slice(2), way: v[0] });
  const ALONE = "!document.getAnimations().some((a) => (a.playState === 'running' || a.pending) && a.effect && a.effect.getTiming().duration < 1000 && a.effect.getTiming().iterations !== Infinity)";

  async function row(part, [at, sees, input]) {
    const l = (Array.isArray(sees) ? sees : [sees]).map(sight), xs = l.map((s) => s.x), pic = xs.indexOf(PHOTO), fail = (why) => tell(`${part}: ${name(at)}: ${why}`);
    await dm.evaluate(EYES);
    // A look is read with the pointer off the control: its hover would pass for the press.
    const off = () => /\b(?:lit|seen)\(/.test(xs.join()) && u.hover({ x: 2, y: 2 });
    const read = async () => { const out = await dm.evaluate('[' + xs.map((x) => (x === PHOTO ? 0 : x)).join(', ') + ']'); if (pic >= 0) out[pic] = await photo(); return out; };
    await u.at(at);
    await off();
    // What the step before opened comes to rest first: a sight that moves by itself would pass for a change.
    await lib.settle(dm, ALONE, 1000);
    let was = await read(), still = 0;
    if (pic >= 0) still = await calm(was, pic);
    else if (!await lib.poll(async () => { const before = J(was); was = await read(); return J(was) === before; }, 4000)) await fail('it changes by itself: ' + J(was));
    const met = (v, i) => { const { x, w, way } = l[i], a = was[i]; return x === PHOTO ? apart(v, a) > Math.max(3, 2 * still) : way === '≠' ? J(v) !== J(a) : way === '=' ? J(v) === J(a) : way === '↑' ? +v > +a : way === '↓' ? +v < +a : J(v) === J(w); };
    const held0 = () => l.filter((s, i) => !s.way && met(was[i], i));
    // A window still on its way in, or a menu on its way out, gets there first.
    if (pic < 0 && held0().length) await lib.poll(async () => { was = await read(); return !held0().length; }, 3000);
    const early = held0();
    if (early.length) await fail('so before the press: ' + early.map((s) => s.x).join(', '));
    await (input || ((q, c) => q.u.click(c)))(k, at);
    if (early.length) return;
    await off();
    let now;
    // The weather and the light fade in over seconds. Seen twice, the second time at rest: a hover or a menu still fading out is no result.
    await lib.poll(async () => { now = await read(); if (!now.every(met)) return false; await lib.settle(dm, ALONE, 1000); now = await read(); return now.every(met); }, pic < 0 ? 5000 : 12000);
    const wrong = l.map((s, i) => !met(now[i], i) && (s.x === PHOTO ? `the map looks as it did (${apart(now[i], was[i]).toFixed(1)}, ${still.toFixed(1)} by itself)` : `${s.x} was ${J(was[i])}, is ${J(now[i])}, not ${s.way || J(s.w)}`)).filter(Boolean);
    if (wrong.length) await fail(wrong.join('; ')); else rig.check(true);
  }
  // Told at once and with a picture: a run cut short prints no verdict.
  let shots = 0;
  const tell = async (why) => { console.log('  FAIL ' + (++shots) + ' ' + why); rig.check(false, why); await dm.screenshot(path.join(rig.outDir, 'control-' + shots + '.png')).catch(() => {}); };

  const run = async (part, rows) => {
    await dm.evaluate(EYES);
    for (const r of rows) {
      try { if (Array.isArray(r)) await row(part, r); else if (typeof r === 'function') await r(k); else await u.click(r); } catch (e) {
        await tell(`${part}: ${Array.isArray(r) ? name(r[0]) : typeof r === 'function' ? r : name(r)}: ${e.message.split('\n')[0]}`);
      }
    }
    rig.check(!dm.fileChoosers, `2: ${part}: a press asked for a file window`);
  };
  if (wanted('empty')) await run('empty', PARTS.empty);
  if (only.join() === 'empty') return;
  await go.campaign();
  await go.example();
  await go.hints();
  let first = true;
  for (const [part, rows] of Object.entries(PARTS)) {
    if (part === 'empty' || !wanted(part)) continue;
    // The pane the part before left open comes back with the app, and stands over what the next one presses.
    if (!first) { await k.restart(); await lib.closePane(dm); }
    first = false;
    await run(part, rows);
  }
};

// Sets whose controls differ only by what they hold: any two that a row pressed stand for all of them.
module.exports.family = [
  /^#mat-grid .*\[data-material/, /^#cp-tod-row /, /^#cp-gridline-row /, /^#cp-fogtheme-row /, /^button\.ui-menu-row\[data-id=(?!btn-|hand)/, /^#mat-tabs /, /^div\.ui-menu-row\.o\[data-v/, /^div\.ui-menu-row\.cb-pfrow/,
];
// What no row can press, and why.
module.exports.left = [
  [/^#(?:cp-src-plan|cp-plan-head|wm-bg-pick|wm-bg-line|wm-bk-restore|btn-mt-file|ld-window .*data-a="?file"?.*|btn-sb-add|btn-ga-add|wm-add|wm-empty-add)$|^#ga-grid .*dk-addb$/, 'a native file window'],
  [/^#wm-bk-export$|^#bs-list .*data-a=export/, 'a native save window'],
  [/^#(?:mcp|sy)-connect$/, 'another program or the browser'],
  [/^#btn-mu-get$/, 'the network'],
  [/^#tv-ui button\.ui-btn\.over\.tv-ov$/, 'Fullscreen: a run keeps every window as it stands'],
  [/^#card /, 'the message of an app that cannot start, whose button ends it'],
  [/^#(?:mat-pick|fxp-mat|cp-wx-field)$/, 'the box round two buttons that fill it, and both have a row'],
];
