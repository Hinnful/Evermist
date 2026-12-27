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
//      the editing, then closes the page, then shuts the window (esc.bestiary).
//   F. The Spell Book, the same (keys.backspace, esc.spells).
//   G. The fight table: Esc drops the picked row, and the table stays open (esc.fight).
//
// The ids are design-system.md's "Behaviour".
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

  // ── E, F. The Bestiary and the Spell Book ─────────────────────────────────
  const book = async (at, rail, p, rule) => {
    const win = '#' + p + '-panel', head = win + ' .bs-page-head', edited = head + '.editing', row = '#' + p + '-table tbody tr';
    const rows = () => page.evaluate(`[...document.querySelectorAll('${row}')].filter(e => e.getClientRects().length).length`);
    await u.click(rail);
    rig.check(await comes(win), at + ': the rail button did not open the window');
    await u.click(win + ' [data-a="new"]');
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
    if (!await page.evaluate(shown(edited))) { await u.click(win + ' [data-a="new"]'); await comes(edited); await u.click(edited + ' .bs-mode'); }
    await u.press('Escape');
    rig.check(await goes(edited) && await page.evaluate(shown(head)), at + ': ' + rule + ': the first Esc did not end the editing alone');
    await u.press('Escape');
    rig.check(await goes(head) && await page.evaluate(shown(win)), at + ': ' + rule + ': the second Esc did not close the page alone');
    await u.press('Escape');
    rig.check(await goes(win), at + ': ' + rule + ': Esc with nothing to step back from left the window open');
    if (await page.evaluate(shown(win))) { await u.click(win + ' [data-a="close"]'); await goes(win); }
  };
  await lib.step(rig, 'E: the Bestiary', () => book('E', '#btn-bestiary', 'bs', 'esc.bestiary'));
  await lib.step(rig, 'F: the Spell Book', () => book('F', '#btn-spells', 'sb', 'esc.spells'));

  // ── G. The fight table ────────────────────────────────────────────────────
  await lib.step(rig, 'G: the fight table', async () => {
    await u.click('#btn-combat');
    rig.check(await comes('#cb-fight'), 'G: Fights on the rail did not open the table');
    await u.click('#cb-search');
    await u.type('Гуль');
    await u.click('#cb-suggest [data-i]');
    await u.click('#cb-list .cb-row [data-f=ac]');
    // The picked row's actions stand in the table's foot while it is picked.
    rig.check(await comes('#cb-fpick [data-a="del"]'), 'G: a press on a row did not pick it');
    await u.press('Escape');
    rig.check(await goes('#cb-fpick [data-a="del"]'), 'G: esc.fight: Esc did not drop the picked row');
    await u.press('Escape');
    await lib.hold(400, 'long enough for the table to have shut');
    rig.check(await page.evaluate(shown('#cb-fight')), 'G: esc.fight: Esc shut the fight table');
  });
};
