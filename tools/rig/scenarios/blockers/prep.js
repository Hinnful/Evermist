'use strict';

// prep.js — PREPARING A MAP: A DUNGEON ALCHEMIST MAP IS IMPORTED AND ITS ROOMS ARE DRAWN FROM THE FLOOR PLAN.
//
// Runs in Russian on a Russian-named map, because the DM's library is Russian. The map is an animated
// 3110x2160, the size of theirs. Rooms in prep come from the plan, almost never by hand.
//
// THE CRITERIA ARE THIS HEADER. Each line has its check beneath it.
//
//   A. The app comes up in Russian.
//   B. A map with a floor plan imports, and offers Draw Rooms.
//   C. Draw Rooms draws the plan's three rooms on the map, each one shrouded.
//   D. Notes: Esc leaves the note being typed in, then shuts the window (esc.notes).
//   E. The Bestiary: Backspace and Delete off the text of the page being edited delete nothing (keys.backspace); Esc ends
//      the editing, then shuts the window (esc.bestiary).
//   F. The Reference, the same (keys.backspace, esc.spells).
//   G. The fight table: Esc leaves the cell and keeps what was typed, then drops the picked row, then shuts the table; from the
//      map it shuts the table too, once nothing on the map is picked (esc.fight, esc.window).
//   H. Letters typed in a field reach no shortcut, and the shortcuts work right after a slider was dragged (keys.typing). Esc
//      puts away the @ list alone (keys.lists).
//   I. What's new over Help, and the search: Esc closes only What's new (esc.veil), and the search whole (esc.search).
//
//   J. Esc on the map drops a line half drawn, then the tool; the door, then the picked room (esc.order). On the Campaign it drops
//      a group half drawn, then the tool, then the pick, then goes back to the map (esc.campaign).
//
// The ids are of design-method.md, "Behaviour", and design-evermist.md, "Behaviour".
//
// ⚠ THE DISK LOOKUP FOR THE .dd2vtt IS STUBBED, AND NOTHING ELSE IS (lib.importWithPlan): a File built in
// the page has no path on disk, so the app can never find a plan beside it.

const lib = require('../../lib');
const { user } = require('../../user');

const NAME = 'Склеп вампира';

module.exports = async function prep(rig) {
  // ── A. Russian ────────────────────────────────────────────────────────────
  // RED BY DESIGN: written against the feature, never re-proved
  const dm = await lib.inRussian(rig);
  rig.check(await dm.evaluate('document.documentElement.lang') === 'ru', 'A: the app did not come up in Russian');

  // ── B. A map with a floor plan ────────────────────────────────────────────
  await lib.step(rig, 'B: the import', () => lib.importWithPlan(rig, NAME));
  const imported = await dm.evaluate(`({ name: currentScene && currentScene.name, type: currentScene && currentScene.mapType,
    w: mapWidth, h: mapHeight, planBtn: document.getElementById('btn-floorplan').getAttribute('aria-disabled') !== 'true' })`);
  rig.note('the map: ' + imported.w + 'x' + imported.h + ' ' + imported.type);
  rig.check(imported.name === NAME && imported.type === 'video', 'B: the animated map did not import under its Russian name: ' + JSON.stringify(imported));
  // RED BY DESIGN: written against the feature, never re-proved
  rig.check(imported.planBtn, 'B: Draw Rooms is not offered for a map that came with a floor plan');

  // ── C. Draw Rooms ─────────────────────────────────────────────────────────
  // RED ON: btn-floorplan replaced by a copy with no listeners, so Draw Rooms does nothing — 2026-11-05
  const rooms = await lib.drawRooms(rig, 3);
  rig.note('rooms drawn: ' + rooms.length);
  rig.check(rooms.length === 3, "C: Draw Rooms did not draw the plan's three rooms: " + rooms.length);
  rig.check(rooms.length > 0 && rooms.every(r => r.mode === 'shroud'), 'C: a room from the plan did not arrive shrouded');
  rig.check(rooms.length > 0 && rooms.every(r => r.cx > 0 && r.cx < lib.DM_MAP.w && r.cy > 0 && r.cy < lib.DM_MAP.h),
            'C: a room landed outside the map: ' + JSON.stringify(rooms));
  await lib.settle(rig.dm, '!viewportDirty', 15000);
  for (const r of rooms) {
    rig.check(await rig.dm.evaluate('__rigFog(' + Math.round(r.cx) + ',' + Math.round(r.cy) + ')') > 200,
              'C: the ground inside "' + r.name + '" is not fogged after its rooms were drawn');
  }

  // ── D. Notes ──────────────────────────────────────────────────────────────
  const page = rig.dm, u = user(page);
  const shown = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0; })()`;
  const comes = (sel) => lib.settle(page, shown(sel), 8000), goes = (sel) => lib.settle(page, '!' + shown(sel), 8000);
  await lib.step(rig, 'D: Notes', async () => {
    await u.click('#dock-tab-notes');
    rig.check(await comes('#notes-window'), 'D: Notes on the rail did not open the window');
    await u.click('#np-field');
    await u.type('Дверь заперта');
    await u.press('Escape');
    await lib.hold(400, 'long enough for the window to have shut under the note');
    rig.check(await page.evaluate(shown('#notes-window')), 'D: esc.notes: Esc in the note shut the window with it');
    await u.press('Escape');
    rig.check(await goes('#notes-window'), 'D: esc.notes: Esc with nothing to step back from left Notes open');
    if (await page.evaluate(shown('#notes-window'))) { await u.click('#nw-x'); await goes('#notes-window'); }
  });

  // ── E, F. The Bestiary and the Reference ──────────────────────────────────
  const book = async (at, rail, p, rule) => {
    const win = '#' + p + '-panel', head = win + ' .bs-page-head', edited = head + '.editing', row = '#' + p + '-table tbody tr';
    const rows = () => page.evaluate(`[...document.querySelectorAll('${row}')].filter(e => e.getClientRects().length).length`);
    await u.click(rail);
    rig.check(await comes(win), at + ': the rail button did not open the window');
    // The Reference makes two kinds of page, and a narrow window's New opens their list.
    const anew = async () => { await u.click(win + ' [data-act="new"]'); if (await page.evaluate(shown('.ui-menu-pop'))) await u.click({ sel: '.ui-menu-pop .ui-menu-row', nth: 0 }); };
    await anew();
    rig.check(await comes(edited), at + ': New did not open a page to edit');
    // Beside the text: a press there takes the keys off every field, and the window has them.
    await u.click(edited + ' .bs-mode');
    await lib.settle(page, `document.activeElement === document.querySelector('${win}')`, 3000);
    const was = await rows();
    await u.press('Backspace');
    await u.press('Delete');
    await lib.hold(600, 'long enough for the entry to have gone to the Trash');
    rig.check(was > 0 && await rows() === was && await page.evaluate(shown(edited)),
              at + ': keys.backspace: Backspace off the text of the page being edited deleted it (rows ' + was + ', then ' + await rows() + ')');
    if (!await page.evaluate(shown(edited))) { await anew(); await comes(edited); await u.click(edited + ' .bs-mode'); }
    await u.press('Escape');
    rig.check(await goes(edited) && await page.evaluate(shown(head)), at + ': ' + rule + ': the first Esc did not end the editing alone');
    // A pick in a menu first: the window keeps the keys (menu.pick). A narrow window folds the filters under one button.
    const filter = win + ' .bs-fbtns [data-filter]', folded = !await page.evaluate(shown(filter));
    await u.click(folded ? '#' + p + '-fold' : { sel: filter, nth: 0 });
    if (folded) await u.click({ sel: '.ui-menu-pop [data-filter]', nth: 0 });
    await u.click('.ui-menu-pop [data-act="none"]');
    await goes('.ui-menu-pop');
    await u.press('Escape');
    rig.check(await goes(win), at + ': ' + rule + ', menu.pick: Esc after a pick in a menu left the window open');
    if (await page.evaluate(shown(win))) { await u.click(win + ' [data-act="_shut"]'); await goes(win); }
  };
  await lib.step(rig, 'E: the Bestiary', () => book('E', '#btn-bestiary', 'bs', 'esc.bestiary'));
  await lib.step(rig, 'F: the Reference', () => book('F', '#btn-spells', 'sb', 'esc.spells'));

  // ── G. The fight table ────────────────────────────────────────────────────
  await lib.step(rig, 'G: the fight table', async () => {
    await u.click('#btn-combat');
    rig.check(await comes('#cb-fight'), 'G: Fights on the rail did not open the table');
    await u.click('#cb-search');
    await u.type('Гуль');
    await u.click('#cb-suggest [data-i]');
    await u.click('#cb-list .cells-row [data-f=ac]');
    // The picked row's actions stand in the table's foot while it is picked.
    rig.check(await comes('#cb-fpick [data-act="remove"]'), 'G: a press on a row did not pick it');
    // RED ON: the app before the fields were one: Esc on the map dropped the pick, and never shut the table - 2026-12-27
    await u.type('7');
    const inCell = `!!document.activeElement && document.activeElement.matches('#cb-list input')`;
    await u.press('Escape');
    rig.check(await lib.settle(page, '!(' + inCell + ')', 3000) && await page.evaluate(shown('#cb-fpick [data-act="remove"]')), 'G: esc.fight: the first Esc did not leave the cell alone');
    rig.check(/7/.test(await page.evaluate(`document.querySelector('#cb-list .cells-row [data-f=ac]').value`)), 'G: esc.fight: Esc lost what was typed in the cell');
    await u.press('Escape');
    rig.check(await goes('#cb-fpick [data-act="remove"]') && await page.evaluate(shown('#cb-fight')), 'G: esc.fight: the second Esc did not drop the picked row alone');
    await u.press('Escape');
    rig.check(await goes('#cb-fight'), 'G: esc.fight: Esc with nothing to step back from left the table open');
    await u.click('#btn-combat');
    await comes('#cb-fight');
    // Where the map shows round the table.
    const map = await page.evaluate(`(() => { for (let y = innerHeight - 20; y > 20; y -= 15) for (let x = 20; x < innerWidth - 20; x += 25)
      if (container.contains(document.elementFromPoint(x, y))) return { x, y }; return null; })()`);
    rig.check(!!map, 'G: no map shows round the table, so the check below asks nothing');
    await u.click('#cb-list .cells-row [data-f=ac]');
    await u.click(map);
    await u.press('Escape');
    await u.press('Escape');
    rig.check(await goes('#cb-fight'), 'G: esc.window: Esc on the map with nothing picked left the table open');
    if (await page.evaluate(shown('#cb-fight'))) { await u.click('#cb-close'); await goes('#cb-fight'); }
  });

  // ── H. Typing and the shortcuts ───────────────────────────────────────────
  await lib.step(rig, 'H: typing', async () => {
    await lib.openPane(page, 'sounds');
    const held = () => page.evaluate('shape + " " + placeMode'), was = await held();
    await u.click('#sb-filter');
    for (const k of ['b', 'e', 'r']) await u.press(k);
    rig.check(await held() === was && await page.evaluate(`document.getElementById('sb-filter').value`) === 'ber', 'H: keys.typing: a letter typed in a field picked a tool: ' + was + ', then ' + await held());
    await u.press('Escape');
    const s = await page.evaluate(`(() => { const r = document.getElementById('sb-vol').getBoundingClientRect(); return { l: r.left, w: r.width, y: r.top + r.height / 2 }; })()`);
    await u.drag({ x: s.l + s.w / 2, y: s.y }, { x: s.l + s.w * 0.8, y: s.y });
    await u.press('b');
    rig.check(await lib.settle(page, `shape === 'brush'`, 3000), 'H: keys.typing: B right after the volume was dragged did nothing');
    await u.press('v');
    await lib.closePane(page);
    await u.click('#dock-tab-notes');
    await comes('#np-field');
    await u.click('#np-field');
    await u.type(' @');
    rig.check(await comes('.pick-pop'), 'H: @ in a note opened no list');
    await u.press('Escape');
    rig.check(await goes('.pick-pop') && await page.evaluate(`document.activeElement === document.getElementById('np-field')`), 'H: keys.lists: Esc did not put away the list alone');
    await u.press('Escape');
    if (await page.evaluate(shown('#notes-window'))) { await u.click('#nw-x'); await goes('#notes-window'); }
  });

  // ── I. One closing order ──────────────────────────────────────────────────
  await lib.step(rig, 'I: over a veil', async () => {
    await u.click('#btn-help');
    await comes('#about-whatsnew');
    await u.click('#about-whatsnew');
    rig.check(await comes('#cl-modal'), 'I: What\'s new did not open');
    await u.press('Escape');
    rig.check(await goes('#cl-modal') && await page.evaluate(shown('#legend-win')), 'I: esc.veil: Esc did not close What\'s new alone');
    await u.press('Escape');
    await goes('#legend-win');
    await u.press('f', { ctrl: true });
    rig.check(await comes('#sr-box'), 'I: Ctrl+F opened no search');
    await u.type('склеп');
    await u.press('Escape');
    rig.check(await goes('#sr-box'), 'I: esc.search: one Esc did not close the search with its field');
  });

  await lib.step(rig, 'J: one order for Esc', () => module.exports.escOrder(rig, 'J'));
};

// ── J. What Esc puts down ───────────────────────────────────────────────────
// Told by what is on screen: the ink of a half-drawn line, the lit tool, the picked room's popup, the picked map's Open bar.
module.exports.escOrder = async (rig, at) => {
  const page = rig.dm, u = user(page), ev = (s) => page.evaluate(s);
  const up = (sel) => `(() => { const e = document.querySelector('${sel}'); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; })()`;
  const ok = async (expr, what) => rig.check(await lib.settle(page, expr, 5000), at + ': ' + what);
  const lit = (id) => `document.getElementById('${id}').classList.contains('on')`;
  // How much the overlay has drawn round a place: a line may snap to the grid, and a room's outline may already run there.
  const ink = (g) => `(() => { const c = document.getElementById('cursor-canvas'), r = c.getBoundingClientRect(), k = c.width / r.width; let n = 0;
    const d = c.getContext('2d').getImageData(Math.round((${g.x} - 40 - r.left) * k), Math.round((${g.y} - 90 - r.top) * k), Math.round(200 * k), Math.round(130 * k)).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++; return n; })()`;
  // Bare ground of the map or the Campaign, `w` by `h`, that nothing stands on.
  const ground = (host, w, h) => ev(`(() => { const host = ${host}, free = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (e === host || host.id !== 'wm' && host.contains(e)); };
    for (let y = innerHeight - 140; y > 40; y -= 12) for (let x = 30; x < innerWidth - ${w} - 30; x += 15) { let good = true;
      for (let i = 0; i <= 4 && good; i++) for (let j = 0; j <= 4 && good; j++) good = free(x + ${w} * i / 4, y - ${h} * j / 4); if (good) return { x, y }; } return null; })()`);
  // A line begun there, seen, and dropped by one Esc with the tool still in hand.
  const line = async (g, rule) => {
    await u.hover({ x: g.x + 90, y: g.y - 50 });
    await lib.hold(200, 'the tool\'s own mark by the pointer is drawn');
    const bare = await ev(ink(g));
    await u.click({ x: g.x + 10, y: g.y - 10 }); await u.click({ x: g.x + 90, y: g.y - 10 }); await u.hover({ x: g.x + 90, y: g.y - 50 });
    await ok(ink(g) + ' > ' + (bare + 60), rule + ': the line begun does not show');
    const drawn = await ev(ink(g));
    await u.press('Escape');
    await ok(ink(g) + ' < ' + (bare + (drawn - bare) / 3) + ' && !' + lit('btn-select'), rule + ': the first Esc did not drop the line alone');
  };

  // A first-time hint may stand over what is pressed next: its Got it, as the DM puts it away.
  const hush = async () => { for (let i = 0; i < 4 && await ev(`(() => { const e = document.querySelector('.ui-toast.afloat .ui-btn'), r = e && e.getBoundingClientRect(); return !!r && r.width > 0 && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })()`); i++) { await u.click('.ui-toast.afloat .ui-btn'); await lib.hold(300, 'the hint leaves'); } };

  const g = await ground('container', 100, 60);
  rig.check(!!g, at + ': no bare map to draw on');
  await u.press('v'); await u.press('p');
  await lib.hold(400, 'a hint of the tool comes');
  await hush();
  await line(g, 'esc.order');
  await u.press('Escape');
  await ok(lit('btn-select'), 'esc.order: the second Esc did not put the tool down');
  const room = await ev(`(() => { const v = container.getBoundingClientRect(); for (const p of polygons) { const n = p.vertices.length, x = p.vertices.reduce((s, q) => s + q.x, 0) / n, y = p.vertices.reduce((s, q) => s + q.y, 0) / n, s = toScreen(x, y);
    const at = { x: s.sx + v.left, y: s.sy + v.top }; if (pointInShape(x, y, p) && container.contains(document.elementFromPoint(at.x, at.y))) return at; } return null; })()`);
  rig.check(!!room, at + ': no room of the map can be reached');
  await u.click(room);
  await ok(up('#room-fog'), 'a click on a room did not pick it');
  await lib.hold(400, 'the room\'s note and a hint of the pick come');
  if (await ev(up('#notes-window'))) await u.click('#nw-x');   // it opens on a picked room, over the popup when the room is near it
  await ok('!' + up('#notes-window'), 'Notes did not shut by its cross');
  await hush();
  await u.click('#rf-door');
  await ok('!' + lit('btn-select'), 'the door did not arm');
  await u.press('Escape');
  await ok(lit('btn-select') + ' && ' + up('#room-fog'), 'esc.order: Esc did not end the door alone');
  await u.press('Escape');
  await ok('!' + up('#room-fog'), 'esc.order: the next Esc did not drop the room');

  await u.press('m');
  await ok('worldMapOpen && !_wmAnim', 'the Campaign did not open');
  await lib.hold(400, 'a hint of the Campaign comes');
  await hush();
  const w = await ground("document.getElementById('wm')", 100, 60);
  rig.check(!!w, at + ': no bare ground on the Campaign to draw on');
  await u.press('p');
  await line(w, 'esc.campaign');
  await u.press('Escape');
  await ok(lit('btn-select') + ' && worldMapOpen', 'esc.campaign: the second Esc did not put the tool down alone');
  await u.press('1', { shift: true });
  await ok('!_wmAnim', 'the Campaign did not come to rest');
  await u.click(await ev(`(() => { for (const e of document.querySelectorAll('#wm .board-map, #wm .board-pin > .ui-pin')) { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.7; if (e.contains(document.elementFromPoint(x, y))) return { x, y }; } return null; })()`));
  await ok(up('#wm-bar'), 'a click on a map did not pick it');
  await u.press('Escape');
  await ok('!' + up('#wm-bar') + ' && worldMapOpen', 'esc.campaign: Esc did not drop the pick alone');
  await u.press('Escape');
  await ok('!worldMapOpen', 'esc.campaign: Esc with nothing to put down did not go back to the map');
};
