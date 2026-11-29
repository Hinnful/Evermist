'use strict';

// example-map.js — A NEW DM OPENS THE EXAMPLE MAP THAT SHIPS INSIDE THE APP.
//
// THE CRITERIA ARE THIS HEADER. Each line has its checks beneath it, in the same order. English, on a fresh, empty
// library; the Russian half is example-map-ru.js, a file of its own so each half has the per-scenario time limit.
//
//   1. The empty Campaign shows "Open the example" beside "Add maps".
//   2. A click on it opens the animated Example Map with its 9 rooms, and the map plays.
//   9. Guard Hall is revealed on the DM's map and on the TV; the other 8 rooms stay under fog.
//  10. The Map settings pane is shut after the open: the whole map is free.
//  17. Web lies in Spider Hall as 3-4 irregular pieces, Poison cloud fills Gas Cell and sits over the shaft.
//   5. The floor plan's doors and lights are on the map.
//  11. A click on a room while Notes is shut opens the window top-left, 300 wide, without the tree, the note whole.
//   4. That window shows the room's name and note.
//   3. Show on TV, then reveal one room: the TV shows that room and keeps the rest under fog.
//  13. Closed with its ×, a click on another room leaves it shut; opened from the rail, it follows the pick again.
//  14. The lore entry "The Alchemist" lists Cell, Altar Room and Lava Cave under Appears in.
//  16. The Bestiary holds Giant Spider and Mimic, the Mimic page with its full stat block.
//  21. The Mimic page shows Initiative +3, as printed (its Dex alone is +1); a DEX typed in edit mode moves it and
//      keeps the +2 on top. A Giant Spider row's initiative hint is +3, and so is a Mimic row's added from the search.
//  15. The fight "Spider Hall" holds two Giant Spiders, each opening its full stat block.
//  24. The fight table opens on "Spider Hall", the only fight in its list (no empty "Fight"), with Fighter, Cleric,
//      Rogue and Wizard as allies, each with its AC and max HP, before the two Giant Spiders.
//  27. The click shows the import's loading window, "Opening the example…", for at least a second; it is gone before
//      the map opens.
//  26. Spider Hall's note links its fight in the enemy's red: a click on "Spider Hall" opens the fight table on it.
//  28. Deleted from the Notes tree, "The Alchemist" leaves a dashed grey link in Altar Room's note, as tall as a live
//      link and in the same place on its line.
//  18. Pictures holds the group "Example Map" with its 3 pictures.
//  19. Settings > About credits SRD 5.2.1 (CC-BY 4.0, Wizards of the Coast).
//  22. Music holds the group "Example Map" with Catacombs, Battle Below and Lava Cave, each with its author; a click
//      plays one, and at its end it starts again.
//  23. A track the DM already had under the name of one of the loops is left as it was, and still listed.
//  12. Moved, then the app restarted, a room pick opens the window where it was left.
//
// Screenshots, in the scenario's folder: card-en, en-opened, en-notes-auto, spider-hall-web, fight-table,
// fight-mimic-row, fight-link, gone-link, tv-one-room, en-bestiary-mimic, en-pictures, en-music, about-en.

const fs = require('fs');
const path = require('path');
const lib = require('../../lib');
const { user } = require('../../user');

const PARTY = [[18, 28], [18, 24], [14, 21], [12, 17]];   // each ally's AC and max HP
const EN = { loading: 'Opening the example…', button: 'Open the example', add: 'Add maps', map: 'Example Map', lore: 'The Alchemist', fight: 'Spider Hall', spider: 'Giant Spider',
  party: ['Fighter', 'Cleric', 'Rogue', 'Wizard'],
  mimic: 'Mimic', mimicHp: '9d8 + 18', group: 'Example Map', pictures: ['Master Ortwin', "The Apprentice's Diary", 'Giant Spider'],
  credit: 'Uses SRD 5.2.1 by Wizards of the Coast LLC, CC-BY 4.0', mimicHas: ['Adhesive (Object Form Only)', 'Pseudopod', 'Shape-Shift'],
  spiderHas: ['Spider Climb', 'Web Walker', 'Bite', 'Web (Recharge 5–6)'],
  music: ['Catacombs (@bardify)', 'Battle Below (@bardify)', 'Lava Cave (@MichaelGhelfiStudios)'],
  rooms: { store: 'Storeroom', shaft: "Alchemist's Shaft", treasury: 'Treasury', gas: 'Gas Cell', cell: 'Cell', guard: 'Guard Hall', altar: 'Altar Room', spider: 'Spider Hall', lava: 'Lava Cave' } };
const RU = { loading: 'Открытие примера…', button: 'Открыть пример', add: 'Добавить карты', map: 'Пример карты', lore: 'Алхимик', fight: 'Паучий зал', spider: 'Гигантский паук',
  party: ['Воин', 'Жрица', 'Плут', 'Волшебник'], ownFight: 'Бой', own: 'Гоблин',
  mimic: 'Мимик', mimicHp: '9к8 + 18', group: 'Пример карты', pictures: ['Мастер Ортвин', 'Дневник ученика', 'Гигантский паук'],
  credit: 'Использует SRD 5.2.1 от Wizards of the Coast LLC, CC-BY 4.0', mimicHas: ['Липкий (только в облике предмета)', 'Ложноножка', 'Смена облика'],
  spiderHas: ['Паучье лазание', 'Укус'],
  music: ['Катакомбы (@bardify)', 'Бой в подземелье (@bardify)', 'Лавовая пещера (@MichaelGhelfiStudios)'],
  rooms: { store: 'Кладовая', shaft: 'Шахта алхимика', treasury: 'Сокровищница', gas: 'Камера с газом', cell: 'Камера', guard: 'Караульная', altar: 'Алтарный зал', spider: 'Паучий зал', lava: 'Лавовая пещера' },
  storeNote: 'Ящики, бочки и мешки, всё прогрызено крысами. В одном ящике зелье лечения. Внимательность Сл 11 - на дне бочки с мукой медный ключ. Ключ не подходит ни к одному замку в подземелье',
  hint: 'Покажите комнату' };

// Each room with a point inside it that no other room holds, in map units, and what it holds.
const ROOMS = `polygons.filter(p => !p.light).map(p => {
  const xs = p.vertices.map(v => v.x), ys = p.vertices.map(v => v.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const ok = [];
  for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
    const x = x0 + (x1 - x0) * i / 24, y = y0 + (y1 - y0) * j / 24;
    if (pointInShape(x, y, p) && !polygons.some(q => q !== p && pointInShape(x, y, q))) ok.push({ x, y });
  }
  const at = ok[Math.floor(ok.length / 2)] || { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  return { id: p.id, name: p.name, desc: p.desc || '', mode: p.mode, doors: (p.doors || []).length, x: at.x, y: at.y };
})`;

// A point of the named room the DM can click now: inside it alone, on the map's own element, nothing on top.
const ROOM_AT = (name) => `(() => {
  const p = polygons.find(q => q.name === ${JSON.stringify(name)});
  if (!p) return null;
  const r = container.getBoundingClientRect(), on = document.getElementById('canvas-container');
  const xs = p.vertices.map(v => v.x), ys = p.vertices.map(v => v.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), ok = [];
  for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
    const x = x0 + (x1 - x0) * i / 20, y = y0 + (y1 - y0) * j / 20;
    if (!pointInShape(x, y, p) || polygons.some(q => q !== p && pointInShape(x, y, q))) continue;
    const cx = x * zoom + panX + r.left, cy = y * zoom + panY + r.top;
    const hit = document.elementFromPoint(cx, cy);
    if (hit && on.contains(hit)) ok.push({ x: Math.round(x), y: Math.round(y) });
  }
  return ok.length ? Object.assign(ok[Math.floor(ok.length / 2)], { id: p.id }) : null;
})()`;

// What the DM sees of the Notes window: its box against the map's, its width, the tree, the note whole or not.
const NOTES_BOX = `(() => {
  const w = document.getElementById('notes-window'), b = w.getBoundingClientRect(), c = document.getElementById('canvas-container').getBoundingClientRect();
  const body = document.getElementById('np-body').getBoundingClientRect(), d = document.getElementById('rp-desc');
  return { open: nwIsOpen(), left: Math.round(b.left - c.left), top: Math.round(b.top - c.top), x: Math.round(b.left), y: Math.round(b.top),
    w: Math.round(b.width), h: Math.round(b.height), cssW: w.offsetWidth, tree: document.getElementById('nw-tree').offsetParent !== null,
    whole: d.getBoundingClientRect().bottom <= body.bottom + 1 && d.scrollHeight <= d.clientHeight + 1,
    capped: Math.round(b.bottom) >= Math.round(placeFloor() - 8 - 2), under: Math.round(b.bottom) <= Math.round(placeFloor() - 8 + 1),
    name: document.getElementById('rp-name').value, desc: d.innerText.trim() };
})()`;
const NOTES_STILL = `nwIsOpen() && !document.getElementById('notes-window').getAnimations().length`;

// The empty Campaign, opened from its rail button as the DM does, its card photographed. Answers its buttons' words.
async function emptyCard(rig, dm, shot) {
  const u = user(dm);
  if (!await dm.evaluate('worldMapOpen')) await u.click('#btn-world');
  await lib.settle(dm, 'worldMapOpen && !_wmAnim && !document.getElementById("wm-empty").hidden', 30000);
  const r = await dm.evaluate(`(() => { const b = document.getElementById('wm-empty').getBoundingClientRect();
    const t = [...document.querySelectorAll('#wm-empty button')].filter(e => e.offsetParent).map(e => e.innerText.trim());
    return { x: b.left - 16, y: b.top - 16, width: b.width + 32, height: b.height + 32, t }; })()`);
  await dm.screenshot(path.join(rig.outDir, shot), { x: r.x, y: r.y, width: r.width, height: r.height });
  return r.t;
}

// The button clicked, the loading window watched as the DM's eye does; the map open on the DM, Select in hand in rooms
// mode. Answers whether it opened and what the window showed: its title, how long it stood, whether the map opened under it.
async function openExample(dm, words) {
  const u = user(dm);
  // The window watched from inside the page every 20 ms, as the DM's eye would: a poll over the debug port reads it
  // seconds apart on a slow runner and can miss a window up for one second.
  await dm.evaluate(`(() => { const s = globalThis.__rigLoading = { labels: [], first: 0, last: 0, under: false };
    s.timer = setInterval(() => {
      const up = getComputedStyle(document.getElementById('map-progress')).display !== 'none';
      if (!up) return;
      const now = performance.now(), label = document.getElementById('map-progress-label').textContent;
      if (!s.first) s.first = now;
      s.last = now;
      if (!s.labels.includes(label)) s.labels.push(label);
      if (!worldMapOpen && currentScene && currentScene.name === ${JSON.stringify(words.map)}) s.under = true;
    }, 20); return 0; })()`);
  // RED ON: no Open the example button before BACKLOG 288 — the click finds nothing
  await u.click({ sel: '#wm-empty button', text: words.button });
  const opened = await lib.settle(dm, 'currentScene && currentScene.name === ' + JSON.stringify(words.map) + ' && !worldMapOpen && mapWidth > 0 && fogCoverT === 0', 180000);
  // RED ON: before 288 round 6 the window was the video save's own, "Saving animated map…", up for a moment
  const seen = await dm.evaluate(`(() => { const s = globalThis.__rigLoading; clearInterval(s.timer);
    return { labels: s.labels, ms: Math.round(s.last - s.first), under: s.under, seen: s.first > 0 }; })()`);
  await lib.installHelpers(dm);
  await lib.settle(dm, '!document.getElementById("dock").classList.contains("open")', 3000);
  return { opened, seen };
}

// The loading window as the DM saw it on the open.
function loadingSeen(rig, seen, words) {
  rig.check(JSON.stringify(seen.labels) === JSON.stringify([words.loading]), '27: the loading window read ' + JSON.stringify(seen.labels) + ', not only "' + words.loading + '"');
  rig.check(seen.ms >= 950, '27: the loading window stood ' + seen.ms + ' ms, under a second');
  rig.check(!seen.under, '27: the map opened while the loading window was still up');
}

// The room clicked where the DM can reach it, with Select in hand. Answers its id.
async function pickRoom(dm, name) {
  const u = user(dm);
  if (await dm.evaluate('placeMode') !== 'rooms') await u.press('e');
  if (await dm.evaluate('shape') !== 'select') await u.click('#btn-select');
  const pt = await dm.evaluate(ROOM_AT(name));
  if (!pt) throw new Error('no point of "' + name + '" is on screen to click');
  await u.click(await u.map(pt.x, pt.y));
  await lib.settle(dm, 'selectedPolygonId === ' + pt.id, 8000);
  return pt.id;
}

// The Notes window, read once its motion has ended.
async function notesBox(dm) {
  await lib.settle(dm, NOTES_STILL, 8000);
  return dm.evaluate(NOTES_BOX);
}

// The DM's own fog at a room's point: 255 is fully shrouded.
const dmFog = (dm, r) => dm.evaluate('__rigFog(' + Math.round(r.x) + ',' + Math.round(r.y) + ')');

// A free window shut from its rail button when it is open.
async function shut(dm, btn, openExpr) {
  if (await dm.evaluate(openExpr)) { await user(dm).click(btn); await lib.settle(dm, '!(' + openExpr + ')', 8000); }
}

// The Bestiary from the rail: both creatures listed, the Mimic's page whole.
async function bestiaryMimic(rig, dm, words, shot) {
  const u = user(dm);
  await shut(dm, '#btn-bestiary', 'bsIsOpen()');
  await u.click('#btn-bestiary');
  await lib.settle(dm, 'bsIsOpen()', 8000);
  const ids = await dm.evaluate(`(() => { const by = n => (Object.values(cbState.blocks).find(b => b.name === n) || {}).id;
    return { spider: by(${JSON.stringify(words.spider)}), mimic: by(${JSON.stringify(words.mimic)}) }; })()`);
  const cell = id => '#bs-table tr[data-id="' + id + '"] td.nm';
  if (!await lib.settle(dm, `!!document.querySelector('${cell(ids.mimic)}') && document.querySelector('${cell(ids.mimic)}').offsetParent !== null`, 3000)) {
    await u.click('#bs-list-btn');
  }
  const listed = await dm.evaluate(`[...document.querySelectorAll('#bs-table td.nm')].filter(e => e.offsetParent).map(e => e.firstChild ? e.firstChild.textContent : '')`);
  rig.check(listed.includes(words.spider) && listed.includes(words.mimic), '16: the Bestiary does not list "' + words.spider + '" and "' + words.mimic + '": ' + JSON.stringify(listed));
  await u.click(cell(ids.mimic));
  const page = `(() => { const p = document.getElementById('bs-page'); return p && p.offsetParent ? p.innerText : ''; })()`;
  await lib.settle(dm, `${page}.includes(${JSON.stringify(words.mimicHas[2])})`, 8000);
  const text = await dm.evaluate(page);
  const missing = [words.mimic, '58', words.mimicHp, ...words.mimicHas].filter(s => !text.includes(s));
  rig.check(!missing.length, '16: the ' + words.mimic + ' page lacks ' + JSON.stringify(missing) + ': ' + text.slice(0, 300));
  const init = `(() => { const e = document.querySelector('#bs-page [data-init]'); return e && e.offsetParent ? e.innerText.replace(/\\s/g, '').replace('−', '-') : ''; })()`;
  const shown = await dm.evaluate(init);
  rig.check(shown === '+3', '21: the ' + words.mimic + ' page shows Initiative ' + JSON.stringify(shown) + ', not +3');
  await dm.screenshot(path.join(rig.outDir, shot));
  if (words === EN) {
    // Edit mode: DEX 12 typed as 16 is +3 from Dex and +2 printed on top; typed back, the page is as it was.
    await u.click('#bs-page [data-a="edit"]');
    const dex = '#bs-page [data-p="abil.1"]';
    for (const [score, want] of [['16', '+5'], ['12', '+3']]) {
      await u.click(dex);
      await u.selectAll();
      await u.type(score);
      await lib.settle(dm, `${init} === '${want}'`, 3000);
      const now = await dm.evaluate(init);
      rig.check(now === want, '21: DEX typed as ' + score + ' shows Initiative ' + JSON.stringify(now) + ', not ' + want);
    }
    await u.click('#bs-page [data-a="edit"]');
    await lib.settle(dm, `!document.querySelector('#bs-page [data-p]')`, 3000);
  }
  await shut(dm, '#btn-bestiary', 'bsIsOpen()');
}

// Pictures from the rail: the group by its name with its three pictures.
async function pictures(rig, dm, words, shot) {
  await lib.openPane(dm, 'gallery');
  const read = `[...document.querySelectorAll('#dock-pane-gallery [data-lib-group]')].map(s => ({ g: (s.querySelector('.lib-gh .lib-name') || {}).textContent || '',
    items: [...s.querySelectorAll('.ga-name')].filter(e => e.offsetParent).map(e => e.textContent) }))`;
  await lib.settle(dm, `${read}.some(s => s.g === ${JSON.stringify(words.group)} && s.items.length === ${words.pictures.length})`, 8000);
  const groups = await dm.evaluate(read);
  const g = groups.find(s => s.g === words.group);
  rig.check(!!g && words.pictures.every(n => g.items.includes(n)) && g.items.length === words.pictures.length,
    '18: Pictures has no group "' + words.group + '" with ' + JSON.stringify(words.pictures) + ': ' + JSON.stringify(groups));
  await dm.screenshot(path.join(rig.outDir, shot));
}

// Music from the rail: the group by its name with the three loops in order; the first one clicked plays, and from its
// last second it starts again. `own` is the DM's own track named like a loop, which must stay as it was.
async function music(rig, dm, words, shot, own) {
  const u = user(dm);
  await lib.openPane(dm, 'music');
  const read = `[...document.querySelectorAll('#dock-pane-music [data-lib-group]')].map(s => ({ g: (s.querySelector('.lib-gh .lib-name') || {}).textContent || '',
    items: [...s.querySelectorAll('.mu-row-name')].filter(e => e.offsetParent).map(e => e.textContent) }))`;
  await lib.settle(dm, `${read}.some(s => s.g === ${JSON.stringify(words.group)} && s.items.length === 3)`, 15000);
  const groups = await dm.evaluate(read);
  const g = groups.find(s => s.g === words.group);
  // RED ON: Open the example added no music before round 3 — no group
  rig.check(!!g && JSON.stringify(g.items) === JSON.stringify(words.music),
    '22: Music has no group "' + words.group + '" with ' + JSON.stringify(words.music) + ': ' + JSON.stringify(groups));
  await dm.screenshot(path.join(rig.outDir, shot));
  if (own) {
    rig.check(fs.readFileSync(own.file).equals(own.bytes), '23: the DM\'s own "' + path.basename(own.file) + '" was written over');
    rig.check(groups.some(s => s.g !== words.group && s.items.includes(own.shown)),
      '23: the DM\'s own track "' + own.shown + '" is no longer listed outside the group: ' + JSON.stringify(groups));
  }
  await dm.evaluate('_muEnsureDecks(); _muDecks.forEach(d => { d.el.muted = true; }); 0'); // setup: a silent run
  await u.click({ sel: '#dock-pane-music .mu-row-name', text: words.music[0] });
  const playing = await lib.settle(dm, '!!_muPlaying && musicLabel(_muPlaying) === ' + JSON.stringify(words.music[0]), 15000);
  rig.check(playing, '22: a click on "' + words.music[0] + '" did not play it: playing ' + await dm.evaluate('_muPlaying'));
  const t0 = await dm.evaluate('_muDecks[_muActive].el.currentTime');
  const moved = await lib.poll(async () => { const t = await dm.evaluate('_muDecks[_muActive].el.currentTime'); return t - t0 > 0.2 ? { t } : null; }, 20000, 200);
  rig.check(!!moved, '22: "' + words.music[0] + '" is named as playing but its time never advanced');
  // The DM would wait four minutes for the end; the deck is moved to its last second instead.
  const len = await dm.evaluate('(() => { const el = _muDecks[_muActive].el; el.currentTime = Math.max(0, el.duration - 1); return el.duration; })()'); // setup: four minutes skipped
  rig.note('22: "' + words.music[0] + '" lasts ' + Math.round(len) + ' s');
  const again = await lib.poll(async () => {
    const r = await dm.evaluate('(() => { const el = _muDecks[_muActive].el; return { t: el.currentTime, paused: el.paused, ended: el.ended, name: _muPlaying }; })()');
    return r.t < 3 && !r.paused && !r.ended ? r : null;
  }, 15000, 100);
  rig.check(!!again && len > 200, '22: "' + words.music[0] + '" did not start again at its end (length ' + len + ' s): ' +
    JSON.stringify(await dm.evaluate('(() => { const el = _muDecks[_muActive].el; return { t: el.currentTime, paused: el.paused, ended: el.ended }; })()')));
  // Stopped from the pill as the DM does, so nothing plays on into the next step.
  await u.click('#btn-mu-pause');
  await lib.closePane(dm);
}

// Settings from the rail, About's credit line brought into view.
async function credit(rig, dm, words) {
  const u = user(dm);
  // A Mac copy run from outside Applications asks to be moved there in a toast over the pane's foot; the DM closes it.
  if (await dm.evaluate(`(() => { const t = document.getElementById('up-toast'); return !!t && motionOpen(t); })()`)) {
    await u.click('#up-toast .ui-btn.icon');
    await lib.settle(dm, `!motionOpen(document.getElementById('up-toast')) && getComputedStyle(document.getElementById('up-toast')).display === 'none'`, 5000);
  }
  await lib.openPane(dm, 'settings');
  // The DM scrolls the pane down to About.
  const mid = await dm.evaluate(`(() => { const r = document.querySelector('#dock-pane-settings .dk-scroll').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
  for (let i = 0; i < 4; i++) await u.wheel(mid, 400);
  await u.hover('#about-srd');
  const t = await dm.evaluate(`(() => { const e = document.getElementById('about-srd'), r = e.getBoundingClientRect();
    const sc = e.closest('.dk-scroll'), s = sc ? sc.getBoundingClientRect() : null;
    const last = document.elementFromPoint(r.left + 4, r.bottom - 3);
    return { text: e.innerText.trim(), seen: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && !!last && e.contains(last),
      r: [Math.round(r.top), Math.round(r.bottom)], inner: innerHeight, scroller: s && [Math.round(s.top), Math.round(s.bottom)], at: last && last.className }; })()`);
  rig.check(t.text === words.credit && t.seen, '19: About does not show the SRD credit "' + words.credit + '": ' + JSON.stringify(t));
  await dm.screenshot(path.join(rig.outDir, 'about-' + (words === RU ? 'ru' : 'en') + '.png'));
  await lib.closePane(dm);
}

// The lore entry opened from the tree, its Appears in read.
async function loreAppears(rig, dm, words) {
  const u = user(dm);
  if (!await dm.evaluate('nwIsOpen()')) await u.click('#dock-tab-notes');
  await lib.settle(dm, NOTES_STILL, 8000);
  if (!await dm.evaluate('document.getElementById("nw-tree").offsetParent !== null')) await u.click('#nw-tree-btn');
  await u.click({ sel: '#nw-tl .nw-tn', text: words.lore });
  const rows = `[...document.querySelectorAll('#nw-appears .ap .nm')].map(e => e.textContent)`;
  const want = [words.rooms.cell, words.rooms.altar, words.rooms.lava];
  await lib.settle(dm, `(() => { const r = ${rows}; return ${JSON.stringify(want)}.every(n => r.includes(n)); })()`, 20000);
  const got = await dm.evaluate(rows);
  rig.check(want.every(n => got.includes(n)) && got.length === 3, '14: Appears in of "' + words.lore + '" is not ' + JSON.stringify(want) + ': ' + JSON.stringify(got));
}

// The fight table opened from the rail: on the example's fight, its list, then the fight picked from that list: the
// party as allies, then two spiders. `others` are the names the list holds besides it. Answers the spider rows.
async function fightRows(rig, dm, words, shot, others) {
  const u = user(dm);
  await shut(dm, '#btn-combat', 'cbIsOpen()');
  await u.click('#btn-combat');
  await lib.settle(dm, 'cbIsOpen()', 8000);
  // RED ON: before the party, the example's fight was added unopened beside the empty default
  const title = await dm.evaluate(`document.querySelector('#cb-fightpick .nm').textContent.trim()`);
  rig.check(title === words.fight, '24: the fight table opened on "' + title + '", not "' + words.fight + '"');
  // The picker pressed once the table has come to rest, as the DM's eye waits for it.
  await lib.settle(dm, `!document.getElementById('cb-fight').getAnimations({ subtree: true }).length`, 3000);
  await u.click('#cb-fightpick');
  await lib.settle(dm, `!!document.querySelector('#cf-menu .cf-item')`, 5000);
  const list = await dm.evaluate(`[...document.querySelectorAll('#cf-menu .cf-item .nm')].map(e => e.textContent.trim())`);
  const want = others.concat(words.fight);
  rig.check(JSON.stringify(list) === JSON.stringify(want), '24: the fight list is ' + JSON.stringify(list) + ', not ' + JSON.stringify(want));
  await u.click({ sel: '#cf-menu .nm', text: words.fight });
  const read = `[...document.querySelectorAll('#cb-list .cb-row')].map(r => ({ id: r.dataset.id, name: r.querySelector('[data-f=name]').value,
    ally: r.classList.contains('side-ally'), ac: r.querySelector('[data-f=ac]').value, max: (r.querySelector('.cb-cell.hp .max') || {}).textContent || '' }))`;
  await lib.settle(dm, `${read}.length === 6`, 8000);
  const rows = await dm.evaluate(read);
  const party = rows.slice(0, 4).map(r => [r.name, r.ally, r.ac, r.max]);
  const wantParty = words.party.map((n, i) => [n, true, String(PARTY[i][0]), String(PARTY[i][1])]);
  rig.check(JSON.stringify(party) === JSON.stringify(wantParty), '24: the fight "' + words.fight + '" does not open with the party ' + JSON.stringify(wantParty) + ': ' + JSON.stringify(party));
  const spiders = rows.slice(4);
  rig.check(rows.length === 6 && spiders.every(r => r.name.startsWith(words.spider) && !r.ally), '15: the fight "' + words.fight + '" is not the party and two ' + words.spider + 's: ' + JSON.stringify(rows));
  if (shot) await dm.screenshot(path.join(rig.outDir, shot));
  return spiders;
}

module.exports = async function exampleMap(rig) {
  let dm = rig.dm;
  let u = user(dm);
  let rooms = [];
  let liveLabelH = 0;
  const R = EN.rooms;
  const byName = n => rooms.find(r => r.name === n);

  // ── 1. The empty Campaign shows both buttons ──────────────────────────────
  await lib.step(rig, '1: the empty Campaign', async () => {
    const t = await emptyCard(rig, dm, 'card-en.png');
    rig.check(t.includes(EN.add) && t.includes(EN.button), '1: the empty Campaign does not show "' + EN.button + '" beside "' + EN.add + '": ' + JSON.stringify(t));
  });

  // ── 2, 9, 10, 17, 5. The open: the map, the entrance, the free map, the effects, doors and lights ──
  // 23. The DM already has a track in the music folder under the name of the first loop.
  const own = { file: path.join(rig.profileDir, 'music', 'catacombs.opus'), bytes: lib.wav(3), shown: 'catacombs' };
  fs.mkdirSync(path.dirname(own.file), { recursive: true });
  fs.writeFileSync(own.file, own.bytes); // setup: a file the DM put in the folder earlier

  await lib.step(rig, '2: open the example', async () => {
    const { opened, seen } = await openExample(dm, EN);
    rig.note('loading window ' + JSON.stringify(seen));
    loadingSeen(rig, seen, EN);
    rig.check(opened, '2: a click on "' + EN.button + '" did not open "' + EN.map + '"');
    rooms = await dm.evaluate(ROOMS);
    rig.check(rooms.length === 9, '2: the example has ' + rooms.length + ' rooms, not 9: ' + rooms.map(r => r.name).join(', '));
    rig.check(Object.values(R).every(n => !!byName(n)), '2: the rooms are not the example\'s: ' + rooms.map(r => r.name).join(', '));
    rig.check(await dm.evaluate('!!mapVideo'), '2: the example is not an animated map');
    const frames = () => dm.evaluate('(mapVideo && mapVideo.getVideoPlaybackQuality) ? mapVideo.getVideoPlaybackQuality().totalVideoFrames : -1');
    const f0 = await frames();
    const moving = await lib.poll(async () => { const f = await frames(); return f > f0 ? { f } : null; }, 30000, 250);
    rig.check(f0 >= 0 && !!moving, '2: the example map is not playing: its frames stopped at ' + f0);
    await dm.screenshot(path.join(rig.outDir, 'en-opened.png'));

    // RED ON: round 1 hid every room, Guard Hall included
    const guard = byName(R.guard);
    rig.check(!!guard && guard.mode === 'reveal' && await dmFog(dm, guard) < 128, '9: Guard Hall is not revealed on the DM map: ' + (guard && guard.mode) + ', fog ' + (guard && await dmFog(dm, guard)));
    const fogged = [];
    for (const r of rooms.filter(x => x.name !== R.guard)) { const a = await dmFog(dm, r); if (r.mode !== 'shroud' || !(a > 200)) fogged.push(r.name + ':' + r.mode + ':' + a); }
    rig.check(!fogged.length, '9: rooms other than Guard Hall are not under fog on the DM map: ' + fogged.join(', '));

    // RED ON: round 1 left Map settings open as the Campaign closed
    const pane = await dm.evaluate(`({ pane: _dockPane, open: document.getElementById('dock').classList.contains('open'), w: Math.round(document.getElementById('dock').getBoundingClientRect().width) })`);
    rig.check(!pane.pane && !pane.open, '10: the Map settings pane is open after the example opened: ' + JSON.stringify(pane));

    // RED ON: round 1 placed no effects
    const fx = await dm.evaluate(`(() => {
      const room = n => polygons.find(p => p.name === n);
      const mid = e => ({ x: e.vertices.reduce((s, v) => s + v.x, 0) / e.vertices.length, y: e.vertices.reduce((s, v) => s + v.y, 0) / e.vertices.length });
      const inR = (e, n) => { const c = mid(e), r = room(n); return !!r && pointInShape(c.x, c.y, r); };
      const area = vs => Math.abs(vs.reduce((s, v, i) => { const w = vs[(i + 1) % vs.length]; return s + v.x * w.y - w.x * v.y; }, 0)) / 2;
      const webs = effects.filter(e => e.material === 'web' && inR(e, ${JSON.stringify(R.spider)}));
      const gas = effects.filter(e => e.material === 'poisoncloud' && inR(e, ${JSON.stringify(R.gas)}));
      const shaft = effects.filter(e => e.material === 'poisoncloud' && inR(e, ${JSON.stringify(R.shaft)}));
      return { webs: webs.length, corners: webs.map(e => e.vertices.length), gas: gas.length, gasFill: gas[0] ? +(area(gas[0].vertices) / area(room(${JSON.stringify(R.gas)}).vertices)).toFixed(2) : 0, shaft: shaft.length, all: effects.length };
    })()`);
    rig.check(fx.webs >= 3 && fx.webs <= 4 && fx.corners.every(n => n >= 6), '17: Spider Hall does not hold 3-4 irregular Web pieces: ' + JSON.stringify(fx));
    rig.check(fx.gas === 1 && fx.gasFill >= 0.8, '17: Poison cloud does not fill Gas Cell: ' + JSON.stringify(fx));
    rig.check(fx.shaft === 1, '17: no Poison cloud sits over the shaft in Alchemist\'s Shaft: ' + JSON.stringify(fx));

    const doors = rooms.reduce((n, r) => n + r.doors, 0);
    const lights = await dm.evaluate('({ n: lightShapes.length, hidden: lightsHidden })');
    rig.check(doors > 0, '5: the example has no doors');
    rig.check(lights.n > 0 && !lights.hidden, '5: the example has no lights on: ' + JSON.stringify(lights));
    rig.note('map ' + await dm.evaluate('mapWidth + "x" + mapHeight') + ', doors ' + doors + ', lights ' + JSON.stringify(lights) + ', effects ' + JSON.stringify(fx));
  });
  if (rooms.length < 2) return;

  // ── 17. The DM looks at Spider Hall ───────────────────────────────────────
  await lib.step(rig, '17: Spider Hall up close', async () => {
    const s = await dm.evaluate(ROOM_AT(R.spider));
    for (let i = 0; i < 3; i++) await u.wheel(await u.map(s.x, s.y), -120);
    await lib.settle(dm, '!viewportDirty', 8000);
    await dm.screenshot(path.join(rig.outDir, 'spider-hall-web.png'));
    rig.byEye('17: the Web reads as 3-4 scattered irregular pieces in Spider Hall (spider-hall-web.png)');
    await u.press('f');
    await lib.settle(dm, '!viewportDirty', 8000);
  });

  // ── 11, 4. The first room pick opens Notes top-left ──────────────────────
  await lib.step(rig, '11: a room pick opens Notes', async () => {
    rig.check(!await dm.evaluate('nwIsOpen()'), '11: precondition: the Notes window is already open before any pick');
    await pickRoom(dm, R.treasury);
    // RED ON: round 1 left the window shut on a pick
    const opened = await lib.settle(dm, 'nwIsOpen()', 8000);
    rig.check(opened, '11: a click on "' + R.treasury + '" with Notes shut did not open the Notes window');
    if (!opened) return;
    const b = await notesBox(dm);
    rig.note('notes window ' + JSON.stringify(b));
    rig.check(b.left >= 4 && b.left <= 20 && b.top >= 4 && b.top <= 20, '11: the window did not open in the map\'s top-left corner: ' + JSON.stringify(b));
    rig.check(b.cssW === 300, '11: the window is ' + b.cssW + ' wide, not 300');
    rig.check(!b.tree, '11: the window opened with the tree showing');
    rig.check((b.whole || b.capped) && b.under, '11: the note is not whole, nor the window as tall as the space above the bars allows: ' + JSON.stringify(b));
    const treasury = byName(R.treasury);
    rig.check(b.name === R.treasury && b.desc === treasury.desc && treasury.desc.length > 0, '4: the window does not show "' + R.treasury + '" and its note: ' + JSON.stringify([b.name, b.desc.slice(0, 80)]));
    await dm.screenshot(path.join(rig.outDir, 'en-notes-auto.png'));
  });

  // ── 3, 9. The TV: Guard Hall open, then one room more ─────────────────────
  await lib.step(rig, '3: one room revealed on the TV', async () => {
    const player = await rig.player();
    await lib.installHelpers(player);
    await lib.settle(player, '!!mapOffscreen && fogCoverT === 0', 120000);
    const guard = byName(R.guard);
    const g = await lib.poll(async () => { const a = await lib.tvFog(player, guard.x, guard.y); return a < 128 ? { a } : null; }, 30000);
    rig.check(!!g, '9: the TV shows fog over Guard Hall (' + await lib.tvFog(player, guard.x, guard.y) + ')');
    const r = byName(R.treasury);
    if (await dm.evaluate('selectedPolygonId') !== r.id) await pickRoom(dm, R.treasury);
    await u.click('#room-fog .fx-dir[data-dir="reveal"]');
    rig.check(await dm.evaluate('polygons.find(p => p.id === ' + r.id + ').mode') === 'reveal', '3: the Reveal cloud did not reveal "' + r.name + '"');
    const clear = await lib.poll(async () => { const a = await lib.tvFog(player, r.x, r.y); return a < 128 ? { a } : null; }, 30000);
    rig.check(!!clear, '3: the TV still shows fog over "' + r.name + '" (' + await lib.tvFog(player, r.x, r.y) + ')');
    const shown = [];
    for (const o of rooms.filter(x => x.id !== r.id && x.name !== R.guard)) { const a = await lib.tvFog(player, o.x, o.y); if (!(a > 200)) shown.push(o.name + ':' + a); }
    rig.check(!shown.length, '3, 9: rooms nobody revealed are clear on the TV: ' + shown.join(', '));
    await player.screenshot(path.join(rig.outDir, 'tv-one-room.png'));
  });

  // ── 13. × keeps it shut; the rail brings the following back ───────────────
  await lib.step(rig, '13: shut with ×, opened from the rail', async () => {
    if (!await dm.evaluate('nwIsOpen()')) await u.click('#dock-tab-notes');
    await lib.settle(dm, NOTES_STILL, 8000);
    await u.click('#nw-x');
    await lib.settle(dm, '!nwIsOpen()', 8000);
    await pickRoom(dm, R.spider);
    await lib.hold(1500, 'long enough for the window to have opened on the pick, then prove it did not');
    rig.check(!await dm.evaluate('nwIsOpen()'), '13: after × a click on "' + R.spider + '" opened the Notes window again');
    await u.click('#dock-tab-notes');
    await lib.settle(dm, NOTES_STILL, 8000);
    await u.click('#nw-x');
    await lib.settle(dm, '!nwIsOpen()', 8000);
    await u.click('#dock-tab-notes');
    await lib.settle(dm, NOTES_STILL, 8000);
    await pickRoom(dm, R.lava);
    const follows = await lib.settle(dm, `document.getElementById('rp-name').value === ${JSON.stringify(R.lava)}`, 8000);
    rig.check(follows, '13: opened from the rail, the window does not follow a pick of "' + R.lava + '": ' + await dm.evaluate('document.getElementById("rp-name").value'));
    // The rail reopened it, so a pick with it shut opens it again.
    await u.click('#dock-tab-notes');
    await lib.settle(dm, '!nwIsOpen()', 8000);
    await pickRoom(dm, R.altar);
    rig.check(await lib.settle(dm, 'nwIsOpen()', 8000), '13: after Notes was opened from the rail, a pick with it shut did not open it');
  });

  // ── 14. The lore entry's Appears in ───────────────────────────────────────
  await lib.step(rig, '14: The Alchemist appears in', async () => loreAppears(rig, dm, EN));

  // ── 16. The Bestiary ──────────────────────────────────────────────────────
  await lib.step(rig, '16: Giant Spider and Mimic', async () => bestiaryMimic(rig, dm, EN, 'en-bestiary-mimic.png'));

  // ── 15. The fight and its stat blocks ─────────────────────────────────────
  await lib.step(rig, '15: the fight of two spiders', async () => {
    const rows = await fightRows(rig, dm, EN, 'fight-table.png', []);
    for (const row of rows) {
      await u.hover('#cb-list .cb-row[data-id="' + row.id + '"] [data-f=name]');
      await u.click('#cb-list .cb-row[data-id="' + row.id + '"] [data-b=stat]');
      const page = `(() => { const p = document.getElementById('bs-page'); return bsIsOpen() && p && p.offsetParent ? p.innerText : ''; })()`;
      await lib.settle(dm, `${page}.includes('Web Walker')`, 8000);
      const text = await dm.evaluate(page);
      const missing = [EN.spider, '26', '4d10 + 4', ...EN.spiderHas].filter(s => !text.includes(s));
      rig.check(!missing.length, '15: "' + row.name + '"\'s stat block lacks ' + JSON.stringify(missing) + ': ' + text.slice(0, 200));
      await shut(dm, '#btn-bestiary', 'bsIsOpen()');
    }
    // An empty initiative cell shows its hint in place of a value.
    const hints = `[...document.querySelectorAll('#cb-list .cb-row')].map(r => { const i = r.querySelector('[data-f=init]'); return { name: r.querySelector('[data-f=name]').value, hint: i.value ? '' : i.placeholder }; })`;
    const spiders = (await dm.evaluate(hints)).filter(r => r.name.startsWith(EN.spider));
    rig.check(spiders.length === 2 && spiders.every(r => r.hint === '+3'), '21: a Giant Spider row\'s initiative hint is not +3: ' + JSON.stringify(spiders));
    await u.click('#cb-search');
    await u.type(EN.mimic);
    await u.press('Enter');
    await lib.settle(dm, `${hints}.some(r => r.name.startsWith(${JSON.stringify(EN.mimic)}))`, 5000);
    const mimicRow = (await dm.evaluate(hints)).find(r => r.name.startsWith(EN.mimic));
    rig.check(mimicRow && mimicRow.hint === '+3', '21: a Mimic row added from the search hints initiative ' + JSON.stringify(mimicRow) + ', not +3');
    await dm.screenshot(path.join(rig.outDir, 'fight-mimic-row.png'));
    await shut(dm, '#btn-bestiary', 'bsIsOpen()');
    await shut(dm, '#btn-combat', 'cbIsOpen()');
  });

  // ── 26. The fight link in Spider Hall's note ──────────────────────────────
  await lib.step(rig, '26: the note links the fight', async () => {
    if (!await dm.evaluate('nwIsOpen()')) await u.click('#dock-tab-notes');
    await lib.settle(dm, NOTES_STILL, 8000);
    await pickRoom(dm, R.spider);
    await lib.settle(dm, `document.getElementById('rp-name').value === ${JSON.stringify(R.spider)}`, 8000);
    const link = '#rp-desc .mn[data-kind="fight"]';
    const words = await dm.evaluate(`(() => { const l = document.querySelector('${link}'); return l ? { text: l.textContent, miss: l.classList.contains('miss') } : null; })()`);
    rig.check(words && words.text === EN.fight && !words.miss, '26: Spider Hall\'s note shows no live link to the fight "' + EN.fight + '": ' + JSON.stringify(words));
    if (!words) return;
    const paint = await dm.evaluate(`(() => { const l = document.querySelector('${link}'), cs = getComputedStyle(l);
      const probe = document.createElement('i'); probe.style.color = 'var(--enemy)'; document.body.appendChild(probe); const enemy = getComputedStyle(probe).color; probe.remove();
      return { color: cs.color, enemy, h: l.getClientRects()[0].height }; })()`);
    liveLabelH = paint.h;
    // RED ON: before 288 round 7 every live link was blue
    rig.check(paint.color === paint.enemy && paint.enemy !== '', '26: the fight link is ' + paint.color + ', not the enemy\'s ' + paint.enemy);
    const box = await dm.evaluate(`(() => { const b = document.querySelector('#rp-desc').getBoundingClientRect(); return { x: b.left - 8, y: b.top - 8, width: b.width + 16, height: b.height + 16 }; })()`);
    await dm.screenshot(path.join(rig.outDir, 'fight-link.png'), box);
    await u.click(link);
    await lib.settle(dm, 'cbIsOpen()', 8000);
    const title = await dm.evaluate(`cbIsOpen() ? document.querySelector('#cb-fightpick .nm').textContent.trim() : ''`);
    rig.check(title === EN.fight, '26: a click on the link opened ' + JSON.stringify(title) + ', not the fight table on "' + EN.fight + '"');
    await shut(dm, '#btn-combat', 'cbIsOpen()');
  });

  // ── 18, 19. Pictures and the credit ───────────────────────────────────────
  await lib.step(rig, '18: the pictures', async () => pictures(rig, dm, EN, 'en-pictures.png'));
  await lib.step(rig, '22, 23: the music', async () => music(rig, dm, EN, 'en-music.png', own));
  await lib.step(rig, '19: the SRD credit', async () => credit(rig, dm, EN));

  // ── 28. A deleted entry's link turns dashed ──────────────────────────────
  await lib.step(rig, '28: a deleted link is dashed', async () => {
    if (!await dm.evaluate('nwIsOpen()')) await u.click('#dock-tab-notes');
    await lib.settle(dm, NOTES_STILL, 8000);
    if (!await dm.evaluate('document.getElementById("nw-tree").offsetParent !== null')) await u.click('#nw-tree-btn');
    await u.rightClick({ sel: '#nw-tl .nw-tn', text: EN.lore });
    await u.click({ sel: '.ui-menu .ui-menu-row', text: 'Delete' });
    await lib.settle(dm, '_cdOpen', 5000);
    await u.click('#cd-ok');
    await lib.settle(dm, `!notesEntriesAll().some(e => e.name === ${JSON.stringify(EN.lore)})`, 5000);
    await u.click('#nw-tree-btn');
    await pickRoom(dm, R.altar);
    await lib.settle(dm, `document.getElementById('rp-name').value === ${JSON.stringify(R.altar)}`, 8000);
    const link = await dm.evaluate(`(() => { const l = document.querySelector('#rp-desc .mn'); if (!l) return null;
      const cs = getComputedStyle(l), r = l.getClientRects()[0];
      const probe = document.createElement('i'); probe.style.color = 'var(--g-dim)'; document.body.appendChild(probe); const dim = getComputedStyle(probe).color; probe.remove();
      // The text beside it on its line: a live label's fill covers the same band.
      const range = document.createRange(); range.selectNodeContents(l); const t = range.getClientRects()[0];
      return { text: l.textContent, miss: l.classList.contains('miss'), outline: cs.outlineStyle + ' ' + cs.outlineWidth, offset: cs.outlineOffset,
        bg: cs.backgroundColor, color: cs.color, dim, h: r.height, top: r.top, textTop: t && t.top, textH: t && t.height }; })()`);
    rig.note('dashed link ' + JSON.stringify(link) + ', live height ' + liveLabelH);
    // RED ON: before 288 round 7 a deleted entry's link was a red pill
    rig.check(link && link.miss && link.text === EN.lore, '28: Altar Room\'s note has no gone link to "' + EN.lore + '": ' + JSON.stringify(link));
    if (!link) return;
    // One CSS pixel reads smaller under the interface's zoom; the frame is inside the label's box when its offset is its width.
    const w = parseFloat(link.outline.split(' ')[1]);
    rig.check(link.outline.startsWith('dashed ') && w > 0 && parseFloat(link.offset) === -w && /rgba\(0, 0, 0, 0\)|transparent/.test(link.bg) && link.color === link.dim, '28: the gone link is not a grey dashed frame: ' + JSON.stringify(link));
    rig.check(Math.abs(link.h - liveLabelH) < 0.5, '28: the gone link is ' + link.h + 'px tall, a live one ' + liveLabelH + 'px');
    rig.check(Math.abs(link.top - link.textTop) < 0.5, '28: the gone link\'s frame stands off its text\'s line: ' + JSON.stringify(link));
    const r = await dm.evaluate(`(() => { const b = document.querySelector('#rp-desc').getBoundingClientRect(); return { x: b.left - 8, y: b.top - 8, width: b.width + 16, height: b.height + 16 }; })()`);
    await dm.screenshot(path.join(rig.outDir, 'gone-link.png'), r);
  });

  // ── 12. Moved, restarted, picked: where it was left ───────────────────────
  await lib.step(rig, '12: the window keeps its place', async () => {
    if (!await dm.evaluate('nwIsOpen()')) await u.click('#dock-tab-notes');
    await lib.settle(dm, NOTES_STILL, 8000);
    const x = await dm.evaluate(`(() => { const r = document.getElementById('nw-x').getBoundingClientRect(); return { x: Math.round(r.left - 24), y: Math.round(r.top + r.height / 2) }; })()`);
    await u.drag(x, { x: x.x + 70, y: x.y + 50 });
    const before = await notesBox(dm);
    dm = await rig.restart();
    u = user(dm);
    await lib.installHelpers(dm);
    await lib.settle(dm, 'currentScene && fogCoverT === 0 && mapWidth > 0 && !worldMapOpen', 120000);
    rig.check(!await dm.evaluate('nwIsOpen()'), '12: precondition: the Notes window is open at launch, so the pick below asks nothing');
    await pickRoom(dm, R.spider);
    rig.check(await lib.settle(dm, 'nwIsOpen()', 8000), '12: after a restart a room pick did not open the Notes window');
    const after = await notesBox(dm);
    const same = ['x', 'y', 'w', 'h'].every(k => Math.abs(after[k] - before[k]) <= 2);
    rig.check(same, '12: the window opened at ' + JSON.stringify([after.x, after.y, after.w, after.h]) + ', not where it was left ' + JSON.stringify([before.x, before.y, before.w, before.h]));
  });
};

// The Russian half (example-map-ru.js) drives the same journeys through these.
Object.assign(module.exports, { RU, ROOMS, emptyCard, openExample, loadingSeen, pickRoom, notesBox, shut, loreAppears, bestiaryMimic, fightRows,
  pictures, music, credit });
