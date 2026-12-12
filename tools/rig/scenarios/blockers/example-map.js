'use strict';

// example-map.js — A NEW DM OPENS THE EXAMPLE MAP THAT SHIPS INSIDE THE APP.
//
// THE CRITERIA ARE THIS HEADER. Each line has its checks beneath it, in the same order. A fresh, empty library, in
// English. The gate keeps what only the packaged app can break: the example's files read from inside the build and
// turned into a map, its rooms, the Bestiary, the fight, the pictures and the music.
//
//   1. The empty Campaign shows "Open the example" beside "Add maps".
//  27. The click shows the loading window "Opening the example…" for at least a second; it is gone before the map
//      opens.
//   2. The animated Example Map opens with its 9 rooms, Guard Hall revealed, and the map plays.
//   5. The floor plan's doors and lights and the example's 6 effects are on the map.
//  16. The Bestiary lists Giant Spider and Mimic.
//  24. The fight table opens on "Spider Hall", the only fight, lit in the fight column, with the party as allies before
//      two Giant Spiders.
//  18. Pictures holds the group "Example Map" with its 3 pictures.
//  22. Music holds the group "Example Map" with its 3 loops; a click plays the first.
//
// Screenshots, in the scenario's folder: card-en, en-opened, fight-table, en-pictures, en-music.

const path = require('path');
const lib = require('../../lib');
const { user } = require('../../user');

const PARTY = [[18, 28], [18, 24], [14, 21], [12, 17]];   // each ally's AC and max HP
const EN = { loading: 'Opening the example…', button: 'Open the example', add: 'Add maps', map: 'Example Map', fight: 'Spider Hall', spider: 'Giant Spider',
  mimic: 'Mimic', party: ['Fighter', 'Cleric', 'Rogue', 'Wizard'], group: 'Example Map', pictures: ['Master Ortwin', "The Apprentice's Diary", 'Giant Spider'],
  music: ['Catacombs (@bardify)', 'Battle Below (@bardify)', 'Lava Cave (@MichaelGhelfiStudios)'], guard: 'Guard Hall' };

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

// The fight table opened from the rail: on the example's fight, lit in the fight column, the column's list, then the
// fight clicked there: the party as allies, then two spiders. `others` are the names the list holds besides it.
async function fightRows(rig, dm, words, shot, others) {
  const u = user(dm);
  await u.click('#btn-combat');
  await lib.settle(dm, 'cbIsOpen()', 8000);
  // RED ON: before the party, the example's fight was added unopened beside the empty default
  const title = await dm.evaluate(`document.getElementById('cf-title').textContent.trim()`);
  rig.check(title === words.fight, '24: the fight table opened on "' + title + '", not "' + words.fight + '"');
  // The column read once the table has come to rest, as the DM's eye waits for it.
  await lib.settle(dm, `!document.getElementById('cb-fight').getAnimations({ subtree: true }).length`, 3000);
  const col = await dm.evaluate(`({ list: [...document.querySelectorAll('#cf-list .cf-row .lib-name')].filter(e => e.checkVisibility()).map(e => e.textContent.trim()),
    lit: [...document.querySelectorAll('#cf-list .cf-row.on .lib-name')].map(e => e.textContent.trim()) })`);
  const want = others.concat(words.fight);
  rig.check(JSON.stringify(col.list) === JSON.stringify(want), '24: the fight column lists ' + JSON.stringify(col.list) + ', not ' + JSON.stringify(want));
  rig.check(JSON.stringify(col.lit) === JSON.stringify([words.fight]), '24: the fight column lights ' + JSON.stringify(col.lit) + ', not "' + words.fight + '"');
  await u.click({ sel: '#cf-list .cf-row .lib-name', text: words.fight });
  const read = `[...document.querySelectorAll('#cb-list .cb-row')].map(r => ({ id: r.dataset.id, name: r.querySelector('[data-f=name]').value,
    ally: r.classList.contains('side-ally'), ac: r.querySelector('[data-f=ac]').value, max: (r.querySelector('.cb-cell.hp .max') || {}).textContent || '' }))`;
  await lib.settle(dm, `${read}.length === 6`, 8000);
  const rows = await dm.evaluate(read);
  const party = rows.slice(0, 4).map(r => [r.name, r.ally, r.ac, r.max]);
  const wantParty = words.party.map((n, i) => [n, true, String(PARTY[i][0]), String(PARTY[i][1])]);
  rig.check(JSON.stringify(party) === JSON.stringify(wantParty), '24: the fight "' + words.fight + '" does not open with the party ' + JSON.stringify(wantParty) + ': ' + JSON.stringify(party));
  const spiders = rows.slice(4);
  rig.check(rows.length === 6 && spiders.every(r => r.name.startsWith(words.spider) && !r.ally), '24: the fight "' + words.fight + '" is not the party and two ' + words.spider + 's: ' + JSON.stringify(rows));
  if (shot) await dm.screenshot(path.join(rig.outDir, shot));
}

// A library pane from the rail: the group by its name and the names in it, once all `n` are listed.
async function libGroup(dm, pane, nameSel, group, n) {
  await lib.openPane(dm, pane);
  const read = `[...document.querySelectorAll('#dock-pane-${pane} [data-lib-group]')].map(s => ({ g: (s.querySelector('.lib-gh .lib-name') || {}).textContent || '',
    items: [...s.querySelectorAll('${nameSel}')].filter(e => e.offsetParent).map(e => e.textContent) }))`;
  await lib.settle(dm, `${read}.some(s => s.g === ${JSON.stringify(group)} && s.items.length === ${n})`, 15000);
  const groups = await dm.evaluate(read);
  return { g: groups.find(s => s.g === group), groups };
}

module.exports = async function exampleMap(rig) {
  const dm = rig.dm;
  const u = user(dm);
  let rooms = [];

  // ── 1. The empty Campaign shows both buttons ──────────────────────────────
  await lib.step(rig, '1: the empty Campaign', async () => {
    const t = await emptyCard(rig, dm, 'card-en.png');
    rig.check(t.includes(EN.add) && t.includes(EN.button), '1: the empty Campaign does not show "' + EN.button + '" beside "' + EN.add + '": ' + JSON.stringify(t));
  });

  // ── 27, 2, 5. The open: the loading window, the map, its rooms, doors, lights and effects ──
  await lib.step(rig, '2: open the example', async () => {
    const { opened, seen } = await openExample(dm, EN);
    rig.note('loading window ' + JSON.stringify(seen));
    loadingSeen(rig, seen, EN);
    rig.check(opened, '2: a click on "' + EN.button + '" did not open "' + EN.map + '"');
    rooms = await dm.evaluate(ROOMS);
    rig.check(rooms.length === 9, '2: the example has ' + rooms.length + ' rooms, not 9: ' + rooms.map(r => r.name).join(', '));
    rig.check(rooms.every(r => (r.name === EN.guard) === (r.mode === 'reveal')), '2: Guard Hall alone is not the revealed room: ' + rooms.map(r => r.name + ':' + r.mode).join(', '));
    rig.check(await dm.evaluate('!!mapVideo'), '2: the example is not an animated map');
    const frames = () => dm.evaluate('(mapVideo && mapVideo.getVideoPlaybackQuality) ? mapVideo.getVideoPlaybackQuality().totalVideoFrames : -1');
    const f0 = await frames();
    const moving = await lib.poll(async () => { const f = await frames(); return f > f0 ? { f } : null; }, 30000, 250);
    rig.check(f0 >= 0 && !!moving, '2: the example map is not playing: its frames stopped at ' + f0);
    await dm.screenshot(path.join(rig.outDir, 'en-opened.png'));
    const doors = rooms.reduce((n, r) => n + r.doors, 0);
    const lights = await dm.evaluate('({ n: lightShapes.length, hidden: lightsHidden, fx: effects.length })');
    rig.check(doors > 0, '5: the example has no doors');
    rig.check(lights.n > 0 && !lights.hidden, '5: the example has no lights on: ' + JSON.stringify(lights));
    rig.check(lights.fx === 6, '5: the example has ' + lights.fx + ' effects, not 6');
  });
  if (rooms.length < 2) return;

  // ── 16. The Bestiary ──────────────────────────────────────────────────────
  await lib.step(rig, '16: Giant Spider and Mimic', async () => {
    await u.click('#btn-bestiary');
    await lib.settle(dm, 'bsIsOpen()', 8000);
    const list = `[...document.querySelectorAll('#bs-table td.nm')].filter(e => e.offsetParent).map(e => e.firstChild ? e.firstChild.textContent : '')`;
    if (!await lib.settle(dm, `${list}.length > 0`, 3000)) await u.click('#bs-list-btn');
    const listed = await dm.evaluate(list);
    rig.check(listed.includes(EN.spider) && listed.includes(EN.mimic), '16: the Bestiary does not list "' + EN.spider + '" and "' + EN.mimic + '": ' + JSON.stringify(listed));
    await u.click('#btn-bestiary');
    await lib.settle(dm, '!bsIsOpen()', 8000);
  });

  // ── 24. The fight ─────────────────────────────────────────────────────────
  await lib.step(rig, '24: the fight', async () => {
    await fightRows(rig, dm, EN, 'fight-table.png', []);
    await u.click('#btn-combat');
    await lib.settle(dm, '!cbIsOpen()', 8000);
  });

  // ── 18. Pictures ──────────────────────────────────────────────────────────
  await lib.step(rig, '18: the pictures', async () => {
    const { g, groups } = await libGroup(dm, 'gallery', '.ga-name', EN.group, EN.pictures.length);
    rig.check(!!g && EN.pictures.every(n => g.items.includes(n)) && g.items.length === EN.pictures.length,
      '18: Pictures has no group "' + EN.group + '" with ' + JSON.stringify(EN.pictures) + ': ' + JSON.stringify(groups));
    await dm.screenshot(path.join(rig.outDir, 'en-pictures.png'));
    await lib.closePane(dm);
  });

  // ── 22. Music ─────────────────────────────────────────────────────────────
  await lib.step(rig, '22: the music', async () => {
    const { g, groups } = await libGroup(dm, 'music', '.mu-row-name', EN.group, 3);
    rig.check(!!g && JSON.stringify(g.items) === JSON.stringify(EN.music), '22: Music has no group "' + EN.group + '" with ' + JSON.stringify(EN.music) + ': ' + JSON.stringify(groups));
    await dm.screenshot(path.join(rig.outDir, 'en-music.png'));
    await dm.evaluate('_muEnsureDecks(); _muDecks.forEach(d => { d.el.muted = true; }); 0'); // setup: a silent run
    await u.click({ sel: '#dock-pane-music .mu-row-name', text: EN.music[0] });
    const playing = await lib.settle(dm, '!!_muPlaying && musicLabel(_muPlaying) === ' + JSON.stringify(EN.music[0]), 15000);
    rig.check(playing, '22: a click on "' + EN.music[0] + '" did not play it: playing ' + await dm.evaluate('_muPlaying'));
    const t0 = await dm.evaluate('_muDecks[_muActive].el.currentTime');
    const moved = await lib.poll(async () => { const t = await dm.evaluate('_muDecks[_muActive].el.currentTime'); return t - t0 > 0.2 ? { t } : null; }, 20000, 200);
    rig.check(!!moved, '22: "' + EN.music[0] + '" is named as playing but its time never advanced');
    await u.click('#btn-mu-pause');
    await lib.closePane(dm);
  });
};
