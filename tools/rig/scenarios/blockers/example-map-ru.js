'use strict';

// example-map-ru.js — A NEW DM WHOSE EVERMIST SPEAKS RUSSIAN OPENS THE EXAMPLE MAP.
//
// THE CRITERIA ARE THIS HEADER. Each line has its checks beneath it, in the same order. The run's own app, restarted
// in Russian on a fresh, empty library; the journeys are example-map.js's, driven in Russian.
//
//  25. The DM's own fight, a creature typed into the default "Бой", stays as it was beside "Паучий зал".
//   6. The card reads "Открыть пример"; the rooms, the window, the lore, the fight, the Bestiary, the pictures, the music
//      and the credit are Russian; the allies read Воин, Жрица, Плут, Волшебник.
//  27. The click shows the loading window "Открытие примера…" for at least a second; it is gone before the map opens.
//   9. Караульная alone is revealed.
//  20. The first-map hint "Покажите комнату" (shown once every room is hidden) stays 8px or more inside the window.
//  11. A room pick opens the Notes window on the Russian room.
//
// Screenshots, in the scenario's folder: card-ru, ru-opened, ru-hint, ru-notes-auto, ru-bestiary-mimic,
// ru-fight-table, ru-pictures, ru-music, about-ru.

const path = require('path');
const lib = require('../../lib');
const { user } = require('../../user');
const em = require('./example-map');

const RU = em.RU;

module.exports = async function exampleMapRu(rig) {
  const dm = await lib.inRussian(rig);
  const u = user(dm);

  // ── 25. The DM's own fight, before the example ────────────────────────────
  await lib.step(rig, '25: a fight of the DM\'s own', async () => {
    await u.click('#btn-combat');
    await lib.settle(dm, 'cbIsOpen()', 8000);
    await u.click('#cb-search');
    await u.type(RU.own);
    await u.press('Enter');
    await lib.settle(dm, `[...document.querySelectorAll('#cb-list .cb-row [data-f=name]')].some(i => i.value === ${JSON.stringify(RU.own)})`, 5000);
    await em.shut(dm, '#btn-combat', 'cbIsOpen()');
  });

  // ── 6, 27, 9. The card, the open, the rooms ───────────────────────────────
  await lib.step(rig, '6: open the example in Russian', async () => {
    const t = await em.emptyCard(rig, dm, 'card-ru.png');
    rig.check(t.includes(RU.button) && t.includes(RU.add), '6: the Russian empty Campaign does not show "' + RU.button + '": ' + JSON.stringify(t));
    const open = await em.openExample(dm, RU);
    rig.check(open.opened, '6: "' + RU.button + '" did not open "' + RU.map + '"');
    rig.note('loading window ' + JSON.stringify(open.seen));
    em.loadingSeen(rig, open.seen, RU);
    await dm.screenshot(path.join(rig.outDir, 'ru-opened.png'));
    const rr = await dm.evaluate(em.ROOMS);
    const store = rr.find(x => x.name === RU.rooms.store);
    rig.check(rr.length === 9 && !!store && store.desc === RU.storeNote, '6: the rooms are not in Russian: ' + rr.map(x => x.name).join(', '));
    rig.check(rr.every(r => (r.name === RU.rooms.guard) === (r.mode === 'reveal')), '9: in Russian Караульная alone is not the revealed room: ' + rr.map(r => r.name + ':' + r.mode).join(', '));
  });

  // ── 20. Every room hidden by Hide all and the Show on TV hint put away with Got it, the hint shows beside a room
  // once its quiet minute has passed; at rest it keeps the window's margin.
  await lib.step(rig, '20: the first-map hint', async () => {
    await u.click('#tb-hide-all');
    if (await lib.settle(dm, `!!_hintCur && _hintCur.id === 'show-on-tv'`, 5000)) await u.click({ sel: '.hintcall .hintcall-ok', text: 'Понятно' });
    const hintSel = `[...document.querySelectorAll('.hintcall')].find(e => e.innerText.includes(${JSON.stringify(RU.hint)}))`;
    const up = await lib.settle(dm, `!!${hintSel}`, 80000);
    if (!up) {
      rig.check(false, '20: the hint "' + RU.hint + '" did not show once every room was hidden; hint up: ' + await dm.evaluate('_hintCur && _hintCur.id'));
      return;
    }
    await lib.settle(dm, `!${hintSel}.getAnimations().length`, 5000);
    await lib.hold(800, 'long enough for a repaint to have placed the toast again, then prove where it stands');
    const h = await dm.evaluate(`(() => { const r = ${hintSel}.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(innerWidth - r.right), b: Math.round(innerHeight - r.bottom) }; })()`);
    rig.check(Math.min(h.l, h.t, h.r, h.b) >= 8, '20: the hint stands less than 8px inside the window: ' + JSON.stringify(h));
    await dm.screenshot(path.join(rig.outDir, 'ru-hint.png'));
  });

  // ── 11. The pick opens the window on the Russian room ─────────────────────
  await lib.step(rig, '11: a room pick in Russian', async () => {
    await em.pickRoom(dm, RU.rooms.treasury);
    rig.check(await lib.settle(dm, 'nwIsOpen()', 8000), '11: in Russian a room pick did not open the Notes window');
    const b = await em.notesBox(dm);
    rig.check(b.name === RU.rooms.treasury && b.desc.startsWith('Груды золота') && !b.tree && b.cssW === 300, '11: in Russian the window does not show "' + RU.rooms.treasury + '" as it should: ' + JSON.stringify(b));
    await dm.screenshot(path.join(rig.outDir, 'ru-notes-auto.png'));
  });

  // ── 6, 25. The lore, the Bestiary, the fights ─────────────────────────────
  await lib.step(rig, '6: lore, Bestiary and fights in Russian', async () => {
    await em.loreAppears(rig, dm, RU);
    await em.bestiaryMimic(rig, dm, RU, 'ru-bestiary-mimic.png');
    await em.fightRows(rig, dm, RU, 'ru-fight-table.png', [RU.ownFight]);
    await u.click('#cb-fightpick');
    await u.click({ sel: '#cf-menu .nm', text: RU.ownFight });
    const ownRows = `[...document.querySelectorAll('#cb-list .cb-row [data-f=name]')].map(i => i.value)`;
    await lib.settle(dm, `${ownRows}.length === 1`, 5000);
    const kept = await dm.evaluate(ownRows);
    rig.check(JSON.stringify(kept) === JSON.stringify([RU.own]), '25: the DM\'s own fight "' + RU.ownFight + '" holds ' + JSON.stringify(kept) + ', not ' + JSON.stringify([RU.own]));
    await em.shut(dm, '#btn-combat', 'cbIsOpen()');
  });

  // ── 6. Pictures, music, the credit ────────────────────────────────────────
  await lib.step(rig, '6: pictures, music and the credit in Russian', async () => {
    await em.pictures(rig, dm, RU, 'ru-pictures.png');
    await em.music(rig, dm, RU, 'ru-music.png', null);
    await em.credit(rig, dm, RU);
  });
};
