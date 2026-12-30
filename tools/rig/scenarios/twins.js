'use strict';

// twins.js — CONTROLS THAT LOOK ALIKE ANSWER THE SAME PRESS THE SAME WAY: `npm run rig -- twins --dm-size 1600x900`,
// wide enough for a book's window to wear its buttons in words.
//
//   1. Every member of a group is given the group's presses by real input, and each comes to the group's one answer.
//   2. A member that answers otherwise stands in `apart` with its reason, or it is a fault.
//
// EVERMIST_TWINS_PART names the groups to run, with commas. An audit's tool, run by hand: no gate runs it. Whoever runs the
// audit puts a new control in the group of what the DM does to it (opens a list, takes a tool, opens a window, stands in a
// list), never a group of its own screen.

const lib = require('../lib');
const { user } = require('../user');
const openings = require('../openings');

module.exports = async function twins(rig) {
  const dm = rig.dm, u = user(dm), go = openings(() => ({ dm, u })), ev = (s) => dm.evaluate(s), rest = (ms = 350) => lib.hold(ms, 'it answers');
  await go.campaign(); await go.example(); await go.hints();
  await ev("localStorage.setItem('evermist-auto-sync', '0'); 0");

  // Back to the bare map with Select in hand, whatever the member before left.
  const bare = async () => {
    for (let i = 0; i < 4 && await ev('!!uiVeilWin()'); i++) { await u.press('Escape'); await rest(); }
    await go.putAway(true).catch(() => {});
    await ev(`(() => { if (document.activeElement) document.activeElement.blur(); uiSurfacesClose(); libPickClear(_ntLl);
      if (worldMapOpen) worldMapToggle(); bestiarySetOpen(false); spellBookSetOpen(false); if (cbIsOpen()) cbSetOpen(false); if (nwIsOpen()) nwHide(); if (_dockPane) dockOpen(null);
      clearShapeSelection(); if (placeMode === 'effects') effectsToolLeave(); if (gridCalArmed) armGridCalibration(false); setShape('select'); hideUndoToast(); return 0; })()`); // setup: what stood open before
    await lib.settle(dm, '!worldMapOpen && !_wmAnim', 8000); await rest(300);
    if (await ev('!!mapOffscreen')) await u.press('f');
  };
  const press = (sel, m) => async () => { await u.click(sel, m); await rest(); }, pane = (p) => () => go.pane(p);
  const camp = async () => { await u.press('m'); await lib.settle(dm, 'worldMapOpen && !_wmAnim', 8000); await rest(); };
  const fx = async () => { await press('#btn-effects')(); await u.press('o'); await u.press('v'); await rest(150); }, fight = async () => { await press('#btn-combat')(); if (await go.has('#cf-list')) await u.click({ sel: '#cf-list .cf-row .lib-name', text: 'Spider Hall' }).catch(() => {}); await rest(); };
  const picked = async () => { await fx(); await u.click('#fx-sizes .sz-chev'); await u.click('.ui-menu-pop [data-id="20"]'); const p = await go.inRoom(); await u.click(await u.map(p.x, p.y)); await rest(); };
  // A picked room opens Notes unless the DM shut it (notesWindow.js, followShut), and the window lies over the room's own tools.
  const roomUp = async () => { const p = await go.inRoom(); await u.click(await u.map(p.x, p.y)); await rest(500); if (await go.has('#nw-x')) { await u.click('#nw-x'); await rest(); } };
  // As wide as the app lets it be, where its buttons wear their words.
  const wide = async () => { await press('#btn-bestiary')(); await ev('_bsCat.win.size(0, 0, 2000, 600); 0'); await rest(); }; // setup: as a drag of its corner leaves it
  const page = async () => { await press('#btn-bestiary')(); await press('#bs-panel [data-a=edit]')(); };
  const many = (sel) => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => e.getClientRects().length).length`);
  const is = async (want, x, why) => { const got = await lib.poll(async () => { const v = await ev(x); return JSON.stringify(v) === JSON.stringify(want) ? { v } : null; }, 2500); if (!got) throw new Error(`${why}: ${JSON.stringify(await ev(x))}, not ${JSON.stringify(want)}`); };
  const LIST = "!!document.querySelector('.ui-menu-pop') || motionOpen(document.getElementById('mat-pal')) || !!document.querySelector('select:open')", TOOL = "worldMapOpen ? _wmTool : shape + '/' + placeMode";

  // The lists of things: how each is reached, its rows, the name in one, which row to press.
  const LISTS = {
    Music: { before: pane('music'), row: '#mu-list .mu-row', name: '.lib-name' }, Sounds: { before: pane('sounds'), row: '#sb-cols .mu-row', name: '.lib-name' },
    Pictures: { before: pane('gallery'), row: '#ga-grid .ga-tile', name: '.lib-name' }, Fights: { before: press('#btn-combat'), row: '#cf-list .cf-row', name: '.lib-name' },
    Notes: { before: async () => { await press('#dock-tab-notes')(); if (!await go.has('#nw-tl')) await press('#nw-tree-btn')(); }, row: '#nw-tl .nw-row', name: '.nw-tn', nth: 3 },
    Bestiary: { before: wide, row: '#bs-panel tbody tr', name: 'td.nm' }, 'Fight table': { before: fight, row: '#cb-list .cb-row', name: '[data-f=ac]' },
    Campaign: { before: camp, row: '.wm-card', name: '.wm-nm' },
  };
  const at = (l, i = 0) => ({ sel: `${l.row} ${l.name}`, nth: (l.nth || 0) + i }), lists = (f) => Object.fromEntries(Object.entries(LISTS).map(([k, l]) => [k, (x) => f(l, x)]));
  const WINDOWS = { Notes: '#dock-tab-notes', Bestiary: '#btn-bestiary', Spells: '#btn-spells', Fights: '#btn-combat', Music: '#dock-tab-music', Sounds: '#dock-tab-sounds', Pictures: '#dock-tab-gallery', Settings: '#dock-tab-settings', 'Map settings': '#dock-tab-scene' };
  const OPEN = '_fwUsed.filter(motionOpen).length';

  const chevron = ([before, box, chev]) => async () => {
    await before();
    await u.rightClick(box); await is(true, LIST, 'a right press opens its list');
    await u.press('Escape'); await is(false, LIST, 'Esc closes the list');
    await u.click(chev); await is(true, LIST, 'the chevron opens it');
    await u.click(chev).catch(() => {}); await is(false, LIST, 'the chevron again closes it');
    await is(true, `(() => { const c = document.querySelector(${JSON.stringify(chev)}), b = c.closest('button:not(.chev), .ui-field'), r = b.getBoundingClientRect(), q = c.getBoundingClientRect(); return q.right <= r.right && q.left >= r.left; })()`, 'the chevron stands inside its control');
  };
  const map = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));

  const GROUPS = {
    // twins.lists. A control with a chevron: a right press anywhere on it is a press on the chevron.
    lists: map({
      Room: [async () => {}, '#btn-shape .tb-shape-label', '#btn-shape .ui-chev'], 'Room in Effects': [fx, '#btn-shape .tb-shape-label', '#btn-shape .ui-chev'], 'Group on the Campaign': [camp, '#btn-shape .tb-shape-label', '#btn-shape .ui-chev'],
      'Effect shape': [fx, '#fx-shapes .fx-shape svg', '#fx-shapes .fx-shape .ui-chev'], 'Effect material': [fx, '#mat-pick .mt-btn', '#mat-pick .chev'], 'Effect size': [fx, '#fx-sizes input', '#fx-sizes .sz-chev'],
      'A picked effect: material': [picked, '#fxp-mat .mt-btn', '#fxp-mat .chev'], 'A picked effect: size': [picked, '#fx-pop .sz-field input', '#fx-pop .sz-chev'],
      Weather: [pane('scene'), '#cp-wx-value', '#cp-wx-chev'], 'Bestiary filter': [wide, '#bs-panel .bs-fbtns [data-filter] span', '#bs-panel .bs-fbtns [data-filter] .ui-chev'],
      'Bestiary import': [wide, '#bs-panel .bsw-lb[data-a=import] span', '#bs-panel .bsw-lb[data-a=import] .ui-chev'], 'Add line': [page, '#bs-page .bp-addline span', '#bs-page .bp-addline .ui-chev'],
    }, chevron),
    // twins.tools. A tool: one press takes it, a second puts it down; from Effects one press is enough.
    tools: map({ Brush: ['#btn-brush', 'brush/rooms'], Room: ['#btn-shape .tb-shape-glyph', null], Effects: ['#btn-effects', 'select/effects'], Group: ['#btn-shape .tb-shape-glyph', null, camp], Road: ['#wm-road', 'road', camp], Marker: ['#wm-marker', 'marker', camp],
      Door: ['#room-fog .rf-door', 'door/rooms', roomUp] }, ([sel, tool, before]) => async () => {
      if (before) await before();
      const none = await ev(TOOL);
      await u.click(sel); await rest();
      if (tool) await is(tool, TOOL, 'a press takes it'); else await is(false, `(${TOOL}).startsWith('select')`, 'a press takes it');
      await u.click(sel); await is(none, TOOL, 'a second press puts it down');
      if (before || sel === '#btn-effects') return;
      await fx(); await u.click(sel); await is(true, `placeMode === 'rooms' && shape !== 'select'`, 'one press takes it out of Effects');
    }),
    // twins.windows. A window or a pane: it opens with the keys left to the map, its close names Esc, and Esc from the map closes it.
    windows: map(WINDOWS, (rail) => async () => {
      await u.click(rail); await rest(); await is(1, OPEN, 'its rail button opens it');
      await is(false, 'uiTyping(document.activeElement)', 'no caret in a search it did not ask for');
      await u.press('b'); await is('brush', 'shape', 'B still takes the Brush'); await u.press('v');
      await is([], `[...document.querySelectorAll('.ui-whead button')].filter((b) => b.getClientRects().length && b.querySelector('.i-x') && !/Esc/.test(b.title)).map((b) => b.id || b.title)`, 'its close names Esc');
      await u.press('Escape'); await is(0, OPEN, 'Esc closes it');
    }),
    // The window opened or pressed last goes first; a pick on the map goes before any.
    order: {
      'Music, Bestiary, Notes': async () => {
        await press(WINDOWS.Music)(); await press(WINDOWS.Bestiary)(); await ev('_bsCat.win.size(0, 0, 480, 400); 0'); await press(WINDOWS.Notes)(); // setup: a window clear of the pane
        await is(3, OPEN, 'three open');
        await u.click('#dock-pane-music .ui-wtitle'); await u.press('Escape'); await is([null, true, true], '[_dockPane, bsIsOpen(), nwIsOpen()]', 'the pane was pressed last');
        await u.press('Escape'); await is([true, false], '[bsIsOpen(), nwIsOpen()]', 'then the window opened last'); await u.press('Escape'); await is(0, OPEN, 'then the other');
      },
      'a picked room first': async () => { await press(WINDOWS.Music)(); const p = await go.inRoom(); await u.click(await u.map(p.x, p.y)); await rest(); await u.press('Escape'); await is([null, 'music'], '[selectedPolygonId, _dockPane]', 'the pick goes first'); },
      'the Campaign last': async () => { await camp(); await press(WINDOWS.Bestiary)(); await u.press('Escape'); await is([false, true], '[bsIsOpen(), worldMapOpen]', 'the window goes first'); await u.press('Escape'); await is(false, 'worldMapOpen', 'then the Campaign'); },
    },
    // twins.keys. The key that opened it closes it.
    keys: map({ Find: [['f', { ctrl: true }], "motionOpen(document.getElementById('sr-box'))"], Help: [['?', { shift: true }], "motionOpen(document.getElementById('legend-win'))"], Campaign: [['m'], 'worldMapOpen'], Effects: [['e'], "placeMode === 'effects'"] },
      ([key, on]) => async () => { await u.press(...key); await is(true, on, 'the key opens it'); await lib.settle(dm, '!_wmAnim', 8000); await rest(600); await u.press(...key); await is(false, on, 'the key again closes it'); }),
    // twins.menus.
    menus: lists(async (l) => {
      await l.before(); await u.rightClick(at(l)); await is(true, "!!document.querySelector('.ui-menu-pop')", 'a right press opens its menu');
      await is(true, "(() => { const r = [...document.querySelectorAll('.ui-menu-pop > .ui-menu-row')].pop(); return r.matches('.danger') && r.querySelector('.ky').textContent === t('Del'); })()", 'Delete stands last and names its key');
    }),
    // twins.picks.
    picks: { apart: { 'Fight table': 'its bar acts on one creature' }, ...lists(async (l) => {
      await l.before(); await u.click(at(l), { ctrl: true }); if (await many(l.row) > (l.nth || 0) + 1) await u.click(at(l, 1), { ctrl: true });
      const n = Math.min(2, await many(l.row) - (l.nth || 0));
      await is(n, `document.querySelectorAll('${l.row}:is(.lib-pick, .sel), .lib-pick > ${l.row.split(' ').pop()}').length`, 'Ctrl+click picks several');
    }) },
    // twins.renames.
    renames: { apart: { Bestiary: 'a name is typed on its page, in edit mode', 'Fight table': 'the name is a field in the row' }, ...lists(async (l) => {
      await l.before(); await u.hover(at(l)); await rest(); await u.press('r', { ctrl: true }); await is(true, 'uiTyping(document.activeElement)', 'Ctrl+R opens the name'); await u.press('Escape');
    }) },
    // twins.numbers.
    numbers: { apart: { 'Fight HP': 'it takes a sum: -12, +5' }, ...map({
      'Brush size': [press('#btn-brush'), '#brush-size-num'], 'Effect size': [async () => { await fx(); await u.click('#fx-shapes .fx-shape svg'); await rest(); }, '#fx-sizes input'], 'Grid size': [pane('scene'), '#grid-size-num'],
      'Fight initiative': [fight, '#cb-list .cb-row [data-f=init]'], 'Fight AC': [fight, '#cb-list .cb-row [data-f=ac]'], 'Party level': [fight, '#cb-foot [data-p=level]'], 'Fight HP': [],
      'Door width': [async () => { await roomUp(); await press('#room-fog .rf-door')(); }, '#door-width-num'], 'Grid opacity': [async () => { await pane('scene')(); await press('#cp-grid-custom')(); }, '#grid-opacity-num'],
      'Grid fit': [async () => { await go.calibrate(); await go.calibrateSquare(); await rest(); }, '#gridcal-count'], 'A picked effect: size': [picked, '#fxp-size input'], 'Party size': [fight, '#cb-foot [data-p=count]'],
    }, ([before, sel]) => async () => {
      await before(); const v = `document.querySelector('${sel}').value`, was = await ev(v);
      await u.click(sel); await u.selectAll(); await u.type('abc'); await u.press('Enter'); await is(was, v, 'letters are refused and the number stays');
    }) },
    // twins.deletes. The pick deleted by the key: no question, and Ctrl+Z brings it back.
    deletes: lists(async (l, name) => {
      await l.before(); const n = await many(l.row), names = `[...document.querySelectorAll('${l.row}')].map((e) => e.innerText).join()`, was = await ev(names);
      if (name === 'Bestiary') await u.click(l.row + ' .ui-tick'); else await u.click(at(l), { ctrl: !['Fight table', 'Campaign'].includes(name) });
      if (name === 'Fight table') await u.press('Escape');
      await rest(); await u.press('Delete'); await rest(600);
      await is(false, '!!_cdOpen', 'no question'); if (await ev(names) === was) throw new Error('Delete took nothing away');
      await u.press('z', { ctrl: true });
      if (!await lib.poll(async () => (await many(l.row) === n ? { n } : null), 5000)) throw new Error(`it came back: ${await many(l.row)}, not ${n}`);
    }),
  };

  // twins.drags. Esc takes a drag back and does nothing else: what was carried, the window and the pick stay.
  const far = async () => { const q = await ev("(() => { for (let y = innerHeight - 90; y > 60; y -= 30) for (let x = 30; x < innerWidth - 90; x += 40) if (container.contains(document.elementFromPoint(x, y))) return { x, y }; return null; })()"); if (!q) throw new Error('no bare map to drop on'); return q; };
  const order = (sel) => `[...document.querySelectorAll('${sel}')].map((e) => (e.querySelector('[data-f=name]') || {}).value || e.innerText).join('|')`;
  const boxOf = (sel) => `(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)].join(); })()`;
  const entries = async () => { await page(); if (await many('#bs-page [data-grip]') < 2) throw new Error('no two entries to drag'); };
  const roomAt = "JSON.stringify(polygons.map((p) => p.vertices))", points = async () => { const p = await go.inRoom(); await u.click(await u.map(p.x, p.y)); await rest(500); if (await go.has('#nw-x')) await u.click('#nw-x'); await rest(); await u.press('Enter'); await rest(); return p; };
  const corner = async (of) => { const v = await ev(of); if (!v) throw new Error('no corner in reach'); return v; };
  const BARE = "(() => { const c = document.getElementById('minimap-canvas'), r = c.getBoundingClientRect(); for (let y = r.top + 8; y < r.bottom; y += 8) for (let x = r.left + 8; x < r.right; x += 8) if (document.elementFromPoint(x, y) === c) return { x, y }; return null; })()";
  // Each: how it is reached, where it is taken, what must stand, what must stay open; `live` for one whose value goes with the pointer.
  const CARRIED = {
    'Music row': [pane('music'), () => u.at({ sel: '#mu-list .mu-row .lib-name', nth: 0 }), order('#mu-list .mu-row'), "_dockPane === 'music'"],
    'Notes row': [LISTS.Notes.before, () => u.at({ sel: '#nw-tl .nw-tn', nth: 3 }), order('#nw-tl .nw-row'), 'nwIsOpen()'],
    'Fight row': [fight, () => u.at({ sel: '#cb-list .cb-row .cb-cell.atk', nth: 0 }), order('#cb-list .cb-row'), 'cbIsOpen()'],
    'Monster entry': [entries, async () => { await u.hover({ sel: '#bs-page .bp-ent[data-ent]', nth: 0 }); await rest(150); return u.at({ sel: '#bs-page [data-grip]', nth: 0 }); }, "JSON.stringify(cbState.blocks[bs.open].secs)", 'bsIsOpen() && bs.editing'],
    Window: [press('#dock-tab-notes'), () => u.at('#nw-crumbs'), boxOf('#notes-window'), 'nwIsOpen()'],
    Room: [async () => {}, async () => { const p = await go.inRoom(); return u.map(p.x, p.y); }, roomAt, 'true'],
    'Campaign map': [camp, () => u.at('.wm-card .wm-nm').then((q) => ({ x: q.x, y: q.y + 40 })), 'JSON.stringify(allScenes.map((s) => s.worldPos))', 'worldMapOpen'],
    // The TV's view goes as the pointer does; the pane and the picked room beside it are what an Esc would put down next.
    Minimap: [async () => { await pane('music')(); await roomUp(); }, () => corner(BARE), 'JSON.stringify(minimapView)', "_dockPane === 'music' && selectedPolygonId !== null", true],
  };
  GROUPS.drags = map(CARRIED, ([before, from, was, open, live], name) => async () => {
    await before(); await is(true, open, 'it is there to lose'); const a = await from(), held = await ev(was), steps = await ev(name === 'Room' ? 'undoStack.length' : '0');
    await u.drag(a, { x: a.x + 60, y: a.y + 70 }, { steps: 8, during: async () => { await rest(150); if (live) await is(false, `(${was}) === ${JSON.stringify(held)}`, 'it goes with the pointer'); await u.press('Escape'); await rest(150); } });
    await rest(500); await is(held, was, 'what was carried stands where it stood'); await is(true, open, 'nothing closed');
    if (live) { await u.click('#btn-brush'); await is('brush', 'shape', 'the next press lands'); }
    if (name === 'Room') await is(steps, 'undoStack.length', 'no step is left behind');
  });
  // twins.outside. A drop outside the list changes nothing.
  GROUPS.outside = map({ 'Music row': 1, 'Notes row': 1, 'Fight row': 1, 'Monster entry': 1 }, (_, name) => async () => {
    const [before, from, was, open] = CARRIED[name]; await before(); const a = await from(), held = await ev(was), to = await far();
    await u.drag(a, to, { steps: 10 }); await rest(600); await is(held, was, 'the order stands'); await is(true, open, 'nothing closed');
  });
  // twins.finish. Enter finishes a shape drawn point by point, and so does a double-click.
  const line = async (pts) => { for (const q of pts) { await u.click(q); await rest(120); } }, AT = [{ x: 60, y: 70 }, { x: 200, y: 66 }, { x: 190, y: 170 }];
  const drawn = (before, key, count, end) => async () => { await before(); const n = await ev(count); await u.press(key); await rest(); await line(AT); await end(); await rest(500); await is(n + 1, count, 'the shape is made'); await u.press('z', { ctrl: true }); };
  const byKey = () => u.press('Enter'), byDbl = () => u.dblclick({ x: 70, y: 180 });
  GROUPS.finish = { 'Room, Enter': drawn(async () => {}, 'p', 'polygons.length', byKey), 'Room, double-click': drawn(async () => {}, 'p', 'polygons.length', byDbl), 'Effect, Enter': drawn(fx, 'p', 'effects.length', byKey),
    'Campaign group, Enter': drawn(camp, 'p', 'worldPlaceRecords().length', byKey), 'Campaign group, double-click': drawn(camp, 'p', 'worldPlaceRecords().length', byDbl) };
  // twins.arrows. Down lights the first row of a menu, Enter presses it.
  GROUPS.arrows = map({ 'Room list': [async () => {}, () => u.click('#btn-shape .ui-chev')], 'Size list': [fx, () => u.click('#fx-sizes .sz-chev')], Materials: [fx, () => u.click('#mat-pick .mt-btn')], Weather: [pane('scene'), () => u.click('#cp-wx-chev')], 'Row menu': [pane('music'), () => u.rightClick({ sel: '#mu-list .lib-name', nth: 0 })] },
    ([before, open]) => async () => { await before(); await open(); await rest(); await u.press('ArrowDown'); await is(1, "document.querySelectorAll('.ui-menu .hot').length", 'Down lights a row'); await u.press('Enter'); await is(false, LIST, 'Enter picks it'); });
  // twins.reach. Ctrl+F and ? work with the keys in any window.
  GROUPS.reach = map({ Notes: '#nw-title', Bestiary: '#bs-crumbs', Spells: '#sb-crumbs', Fights: '#cf-title' }, (sel, name) => async () => {
    await u.click(WINDOWS[name]); await rest(); await u.click(sel); if (name === 'Notes') await u.press('Escape');
    await u.press('f', { ctrl: true }); await is(true, "motionOpen(document.getElementById('sr-box'))", 'Ctrl+F opens the search'); await u.press('Escape'); await rest(); await u.click(sel); if (name === 'Notes') await u.press('Escape');
    await u.press('?', { shift: true }); await is(true, "motionOpen(document.getElementById('legend-win'))", '? opens Help');
  });
  // twins.pages. A press on a row opens its page and drops the ticks; the same row again leaves it open.
  GROUPS.pages = { Bestiary: async () => {
    await wide(); const at0 = { sel: '#bs-panel tbody tr td.nm', nth: 1 }; await u.dblclick(at0); await rest(); await is(true, '!!bs.open', 'a double press leaves the page open');
    await u.click({ sel: '#bs-panel tbody tr .ui-tick', nth: 0 }); await is(1, 'bs.picked.size', 'a tick'); await u.click(at0); await is(0, 'bs.picked.size', 'a plain press drops the ticks');
  }, 'Spells: copy': async () => { await press(WINDOWS.Spells)(); await u.click('#sb-panel [data-a=new]'); await rest(600); await u.press('Escape'); await u.press('Escape'); await rest(); const n = await ev('sbk.all.length'); await u.click('#sb-crumbs'); await u.press('c', { ctrl: true }); await u.press('v', { ctrl: true }); await is(n + 1, 'sbk.all.length', 'Ctrl+V adds a copy'); } };
  // twins.undo. Ctrl+Z takes back every setting of the map.
  GROUPS.undo = map({ Night: ['#cp-tod-row [data-tod=night]', 'timeOfDayId'], 'Room names': ['#cp-labels-row', 'showRoomLabels'], Grid: ['#cp-grid-switch', 'gridEnabled'], Weather: ['.ui-menu-pop [data-id=rain]', 'weatherId', '#cp-wx-chev'] }, ([sel, x, first]) => async () => {
    await pane('scene')(); const was = await ev(x); if (first) await u.click(first); await u.click(sel); await is(false, `(${x}) === ${JSON.stringify(was)}`, 'it changes'); await rest(900); await u.press('z', { ctrl: true }); await is(was, x, 'Ctrl+Z takes it back'); });
  // twins.points. A right press on a point of an open shape offers to delete it.
  const POINT = "(() => { const p = findActiveShape(); const b = container.getBoundingClientRect(); for (const v of p.vertices) { const x = v.x * zoom + panX + b.left, y = v.y * zoom + panY + b.top; if (container.contains(document.elementFromPoint(x, y))) return { x, y }; } return null; })()";
  GROUPS.points = { Room: async () => { await points(); const n = await ev('findActiveShape().vertices.length'); await u.rightClick(await corner(POINT)); await u.click('.ui-menu-pop .danger'); await is(n - 1, 'findActiveShape().vertices.length', 'the point goes'); await u.press('z', { ctrl: true }); },
    Road: async () => { await camp(); await u.press('l'); await line(AT); await u.press('Enter'); await rest(500); await is(true, 'shapeEditMode', 'a new road is open'); await u.press('Enter'); await is(false, 'shapeEditMode', 'Enter shuts its points'); await u.press('Enter');
      await is(true, 'shapeEditMode', 'Enter opens the points');
      await u.rightClick(AT[1]); await is(true, "[...document.querySelectorAll('.ui-menu-pop .ui-menu-row')].length === 1", 'the menu is the point\'s'); await u.click('.ui-menu-pop .danger'); await is(2, 'findActiveShape().vertices.length', 'the point goes'); } };
  // twins.rest. What stands alone on its screen and still answers as the rest do.
  GROUPS.rest = {
    'F on the Campaign': async () => { await camp(); await ev('_wmCam.z = 3; _wmApplyCam(); 0'); await u.press('f'); await lib.settle(dm, '!_wmAnim', 4000); await is(true, '_wmCam.z < 2.9', 'F frames it all'); },
    '] on a placed effect': async () => { await picked(); await is(true, '!!_fxpPreset(_fxpRec())', 'a placed effect is picked'); const v = await ev('_fxpPreset(_fxpRec()).s'); await u.press(']'); await is(true, `_fxpPreset(_fxpRec()).s > ${v}`, 'it grows'); },
    'Effects shape': async () => { await fx(); await u.click('#fx-shapes .fx-shape svg'); await is(false, "shape === 'select'", 'a press takes it'); await u.click('#fx-shapes .fx-shape svg'); await is('select', 'shape', 'a second puts it down'); },
    'Party marker': async () => { await camp(); await u.click('#wm-marker'); await u.click({ x: 90, y: 120 }); await rest(600); await u.click('.wp-body'); await is(true, '!!worldMapSel.party', 'a press picks it'); await u.press('Delete'); await is(false, "!!document.querySelector('.wp-here')", 'Delete takes it'); await u.press('z', { ctrl: true }); await is(true, "!!document.querySelector('.wp-here')", 'Ctrl+Z brings it back'); },
    'Notes stays shut': async () => { await press(WINDOWS.Notes)(); await u.press('Escape'); await rest(); const p = await go.inRoom(); await u.click(await u.map(p.x, p.y)); await rest(600); await is(false, 'nwIsOpen()', 'a picked room leaves it shut'); },
    'TV setup': async () => { await u.click('.tv-sub'); await rest(); await is(1, "document.querySelectorAll('#tv-setup .ui-wfoot .ui-btn').length", 'no Cancel'); },
    'Tool keys': async () => { for (const k of ['b', 'r', 'o', 'p']) { await u.press(k); await is(false, "shape === 'select'", k + ' takes the tool'); await u.press(k); await is('select', 'shape', k + ' again puts it down'); } },
  };

  const only = (process.env.EVERMIST_TWINS_PART || '').split(',').filter(Boolean);
  // Last: the Campaign's only map goes and comes back, and no map is open after it.
  const { deletes, ...others } = GROUPS;
  for (const [group, { apart = {}, ...of }] of Object.entries({ ...others, deletes })) {
    if (only.length && !only.includes(group)) continue;
    for (const [name, ask] of Object.entries(of)) {
      if (apart[name]) { rig.note(`${group}: ${name} stands apart: ${apart[name]}`); continue; }
      let why = '';
      try { await bare(); await ask(name); } catch (e) { why = e.message.split('\n')[0]; console.log(`  FAIL ${group}: ${name}: ${why}`); }
      rig.check(!why, `1: ${group}: ${name}: ${why}`);
    }
  }
};
