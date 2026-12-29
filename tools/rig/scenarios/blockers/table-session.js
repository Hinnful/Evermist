'use strict';

// table-session.js — A TABLE SESSION, IN THE ORDER THE DM RUNS ONE.
//
// THE GOAL: a real evening works end to end. One walk-through. Runs in Russian, on two Russian-named animated
// 3110x2160 maps (the size of the DM's) with the three rooms the Dungeon Alchemist plan gives, prepared beforehand.
//
// ⚠ A STEP THAT FAILS IS A FAILED CHECK, AND THE WALK GOES ON (lib.step). A step that cannot reach its goal puts
// the app where the next step needs it by another way, so one fault is one line in the verdict and not eleven.
//
// ⚠ AFTER EVERY STEP, FROM THE FIRST ONE THE TV IS UP, THE TV SHOWS NO HIDDEN GROUND. Rooms 2 and 3 are never
// revealed on the first map, so the fog the TV holds there is read after each step (secrecy). This is the one
// criterion no step may break.
//
// THE CRITERIA ARE THIS HEADER. Each step has its checks beneath it, in the same order.
//
//   1. Open a map from its card on the Campaign.
//   2. Pan and zoom, then Show on TV. The TV follows the view and its fog stays aligned to the map. The TV's map is
//      animated and actually plays: its video frames keep coming.
//  2b. G turns the grid on, and the TV draws its lines on the map's own squares, at the DM's size and offset.
//   3. Play a music track and it is playing (its time advances). Play one soundboard sound.
//   4. Reveal a room. The TV shows ground there, and the neighbouring hidden room stays fogged.
//   5. One brush stroke reveals the ground it crosses on the TV.
//   6. Ctrl+Z brings the fog back on the TV, stroke first and then the room.
//   7. Place an effect, and it reaches the TV.
//   8. Show a gallery picture on the TV, then take it off.
//   9. Open a room's notes in the Notes window.
//  10. Search jumps to a room, and finds the other map.
//  11. Switch to the second map. The TV shows it, and the first map's reveals do not carry over. Switch the music track.
//  12. A fight: open the fight table, add two monsters from the bestiary through its search, change an HP.
//      (The fight table has no turn to advance, so "next turn" is left to the eye.)
//  13. In Manual, a reveal stays off the TV until Send, and Send shows it.
//  14. Two maps: the second map opens beside the first, and the TV shows both, each with its own fog. A tool put down by Esc in
//      a column goes off the bar.
//
// ⚠ NO TIMING CLAIMS AND NO PIXEL TOLERANCES. Every wait is a bounded state; the TV's fog is read as fogged
// (above 200) or clear (below 128), and the view as "the same place" to within a quarter of what the DM sees.

const fs = require('fs');
const path = require('path');

const lib = require('../../lib');
const { user } = require('../../user');

const MAP_1 = 'Склеп вампира', MAP_2 = 'Тронный зал';
const BRUSH = { x: 1500, y: 2090 };      // below every room, where only a brush reaches

// A 44-byte header plus 8-bit mono PCM, as music.js writes it.
function wav(seconds) {
  const rate = 8000, n = rate * seconds, buf = Buffer.alloc(44 + n);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34);
  buf.write('data', 36); buf.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) buf[44 + i] = 128 + Math.round(40 * Math.sin(i / 8));
  return buf;
}
const TRACKS = ['Битва в склепе [dQw4w9WgXcQ].wav', 'Тихий зал [aBcDeFgHiJk].wav'];
const TRACK_NAMES = ['Битва в склепе', 'Тихий зал'];

const PAGE = `
globalThis.__gaFile = (name, w, h) => new Promise(r => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#7a0f18'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9c9b8'; g.fillRect(w / 4, h / 4, w / 2, h / 2);
  c.toBlob(b => r(new File([b], name, { type: 'image/png' })), 'image/png');
});
globalThis.__gaPick = files => {
  const inp = document.getElementById('ga-input'), dt = new DataTransfer();
  files.forEach(f => dt.items.add(f));
  inp.files = dt.files; // setup: the native file picker hands these over, and nothing drives it
  inp.dispatchEvent(new Event('change', { bubbles: true })); // setup: as the picker does when it closes
  return 0;
};
globalThis.__gaTile = name => Array.from(document.querySelectorAll('#ga-grid .ga-tile'))
  .find(t => t.querySelector('.ga-name').textContent === name);
globalThis.__srUp = () => document.body.classList.contains('searching') && getComputedStyle(document.getElementById('sr-veil')).display !== 'none';
globalThis.__srRows = () => [...document.querySelectorAll('#sr-list .sr-row')].map(r => r.querySelector('.nm').textContent);
globalThis.__cbRow = name => [...document.querySelectorAll('#cb-list .cb-row')].find(r => r.querySelector('[data-f=name]').value === name);
0`;

// The TV's grid layer at the middle of its window: a line where the map's squares put one, nothing half a square on.
// Read off the layer the TV puts under its fog, at the TV's own zoom and pan.
const GRID_ON_TV = `(() => {
  if (!gridEnabled || !playerGridCanvas) return { on: gridEnabled };
  const c = playerGridCanvas, g = c.getContext('2d', { willReadFrequently: true });
  const kx = c.width / container.clientWidth, ky = c.height / container.clientHeight;
  const mx0 = (container.clientWidth / 2 - panX) / zoom, k = Math.round((mx0 - gridOffsetX) / gridSize), mx = gridOffsetX + k * gridSize;
  const y = Math.round(container.clientHeight / 2 * ky);
  const alpha = (x) => { let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, g.getImageData(Math.round(x) + d, y, 1, 1).data[3]); return m; };
  return { on: true, size: gridSize, ox: gridOffsetX, oy: gridOffsetY,
           line: alpha((mx * zoom + panX) * kx), mid: alpha(((mx + gridSize / 2) * zoom + panX) * kx) };
})()`;

// What a window is looking at, as a region of the map.
const REGION = `(() => { const s = getViewportSize(); return visibleMapRegion(panX, panY, zoom, mapWidth, mapHeight, s.w, s.h); })()`;

module.exports = async function tableSession(rig) {
  let dm = await lib.inRussian(rig);
  let player = null;
  let rooms = [];
  const ids = {};

  // ── The prep the evening starts from: two maps, each with its rooms from the floor plan ──
  await lib.step(rig, 'setup: the two prepared maps', async () => {
    ids.one = await lib.importWithPlan(rig, MAP_1);
    rooms = await lib.drawRooms(rig, 3);
    await dm.evaluate('doAutoSave()', 120000);
    ids.two = await lib.importWithPlan(rig, MAP_2);
    await lib.drawRooms(rig, 3);
    await dm.evaluate('doAutoSave()', 120000);
    await dm.evaluate(PAGE);
  });
  rig.check(rooms.length === 3 && !!ids.one && !!ids.two, 'setup: the prepared maps are not there, so the session below means nothing');
  if (rooms.length !== 3) return;
  const hiddenRooms = [rooms[1], rooms[2]];

  // The TV's fog over the rooms nobody opens, read after a step. Painted as well as sent, where the room is on the
  // TV's screen.
  const secrecy = async label => {
    if (!player) return;
    for (const r of hiddenRooms) {
      const sent = await lib.tvFog(player, r.cx, r.cy);
      // RED ON: HTMLCanvasElement.prototype.toDataURL answering a clear canvas for fogDataCanvas, so the TV is sent all ground — 2026-11-05
      rig.check(sent > 200, label + ': the TV holds clear ground inside a room that must stay hidden ("' + r.name + '", fog ' + sent + ')');
      const painted = await player.evaluate('__rigPainted(' + Math.round(r.cx) + ',' + Math.round(r.cy) + ')');
      rig.check(painted < 0 || painted > 128, label + ': the TV paints no fog over "' + r.name + '", a room that must stay hidden (' + painted + ')');
    }
  };
  const tvClear = (x, y) => lib.poll(async () => { const a = await lib.tvFog(player, x, y); return a < 128 ? { a } : null; }, 30000);
  const tvFogged = (x, y) => lib.poll(async () => { const a = await lib.tvFog(player, x, y); return a > 200 ? { a } : null; }, 30000);
  const u = user(dm);
  // A field typed into as the DM does: clicked, its text replaced, and left with Tab, which commits it.
  const typeInto = async (id, value) => {
    await u.click('#' + id);
    await u.selectAll();
    await u.type(value);
    await u.press('Tab');
  };
  // Rooms in hand, Select (V), and a click on the map inside the room.
  const pickRoom = async r => {
    if (await dm.evaluate('placeMode') !== 'rooms') await u.press('e');
    await u.press('v');
    await u.click(await u.map(Math.round(r.cx + 150), Math.round(r.cy + 300)));
    // A pick opens a shut Notes window (BACKLOG 288). Shut with its ×, it stays shut and leaves the map free, as before.
    await lib.settle(dm, 'selectedPolygonId !== null', 8000);
    if (!await dm.evaluate('_nwGeo.followShut') && await lib.settle(dm, 'nwIsOpen()', 2000)) {
      await u.click('#nw-x');
      await lib.settle(dm, '!nwIsOpen()', 8000);
    }
  };
  // The picked room's own Reveal cloud.
  const revealRoom = async r => {
    await pickRoom(r);
    await lib.settle(dm, 'selectedPolygonId === ' + r.id, 8000);
    await u.click('#room-fog .fx-dir[data-dir="reveal"]');
  };

  // ── 1. Open a map from its card on the Campaign ───────────────────────────
  await lib.step(rig, '1: open a map from the Campaign', async () => {
    await u.click('#btn-world');
    await lib.settle(dm, 'worldMapOpen && !_wmAnim', 30000);
    const card = '.wm-card[data-id="' + ids.one + '"]';
    await lib.settle(dm, '!!document.querySelector(' + JSON.stringify(card) + ')', 20000);
    // RED BY DESIGN: written against the feature, never re-proved
    await u.dblclick(card);
    const opened = await lib.settle(dm, 'currentScene && currentScene.id === ' + JSON.stringify(ids.one) + ' && !worldMapOpen && fogCoverT === 0', 120000);
    rig.check(opened, '1: a double-click on the map\'s card on the Campaign did not open it');
    if (!opened) {
      await dm.evaluate('worldMapHide(); switchScene(' + JSON.stringify(ids.one) + '); 0');
      await lib.settle(dm, 'currentScene && currentScene.id === ' + JSON.stringify(ids.one) + ' && fogCoverT === 0', 120000);
    }
    rig.check(await dm.evaluate('currentScene.name') === MAP_1 && await dm.evaluate('polygons.length') === 3,
              '1: the map opened without its three rooms');
    await dm.evaluate(PAGE);
  });

  // ── 2. Pan and zoom, then Show on TV ──────────────────────────────────────
  await lib.step(rig, '2: pan, zoom and Show on TV', async () => {
    const mid = { x: (rooms[0].cx + rooms[1].cx) / 2, y: (rooms[0].cy + rooms[1].cy) / 2 };
    const z0 = await dm.evaluate('zoom');
    // The wheel zooms about the pointer, one notch at a time, until the map is well past its fit.
    for (let i = 0; i < 14 && await dm.evaluate('zoom') < z0 * 2; i++) {
      await u.wheel(await u.map(mid.x, mid.y), -120);
      await lib.settle(dm, '!viewportDirty', 8000);
    }
    // A middle-button drag brings the point between rooms 1 and 2 to the middle of the window.
    const centre = await dm.evaluate('(() => { const r = container.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
    await u.drag(await u.map(mid.x, mid.y), centre, { button: 'middle' });
    await lib.settle(dm, '!viewportDirty', 8000);
    const zoomed = await dm.evaluate('zoom');
    rig.check(zoomed > z0, '2: the wheel did not zoom the map: ' + z0 + ' → ' + zoomed);

    // RED BY DESIGN: written against the feature, never re-proved
    player = await rig.player();
    await lib.installHelpers(player);
    const there = await lib.settle(player, '!!mapOffscreen && !!mapVideo && fogCoverT === 0 && !viewLerpActive', 120000);
    rig.check(there, '2: the TV never showed the map after Show on TV');
    const follows = async () => {
      await lib.settle(player, '!viewLerpActive', 20000);
      const a = await dm.evaluate(REGION), b = await player.evaluate(REGION);
      const ok = Math.abs(a.cx - b.cx) < a.w / 4 && Math.abs(a.cy - b.cy) < a.h / 4 && b.w < lib.DM_MAP.w * 0.8;
      return { ok, a, b };
    };
    const first = await lib.poll(async () => { const f = await follows(); return f.ok ? f : null; }, 20000, 500) || await follows();
    rig.check(first.ok, '2: the TV is not looking where the DM is looking: DM ' + JSON.stringify(first.a) + ', TV ' + JSON.stringify(first.b));

    // The DM moves again and presses My view: the TV goes along.
    await u.drag(centre, { x: centre.x - 170, y: centre.y - 110 }, { button: 'middle' });
    await lib.settle(dm, '!viewportDirty', 8000);
    await u.click({ sel: '#tv-ui .tv-ov', text: 'Мой вид - Показать на телевизоре то же место карты, что у меня' });
    const again = await lib.poll(async () => { const f = await follows(); return f.ok ? f : null; }, 20000, 500) || await follows();
    rig.check(again.ok, '2: My view did not take the TV to where the DM moved: DM ' + JSON.stringify(again.a) + ', TV ' + JSON.stringify(again.b));

    // The TV's map plays: video frames keep arriving. A looping clip's clock wraps, so frames are counted.
    const frames = () => player.evaluate('(mapVideo && mapVideo.getVideoPlaybackQuality) ? mapVideo.getVideoPlaybackQuality().totalVideoFrames : -1');
    const f0 = await frames();
    // RED BY DESIGN: written against the feature, never re-proved
    const moving = await lib.poll(async () => { const f = await frames(); return f > f0 ? { f } : null; }, 60000, 250);
    rig.check(f0 >= 0 && !!moving, '2: the TV\'s animated map is not playing: its video frames stopped at ' + f0);
  });
  await secrecy('2');

  // ── 2b. The grid on the TV ────────────────────────────────────────────────
  await lib.step(rig, '2b: the grid on the TV', async () => {
    if (!await dm.evaluate('gridEnabled')) await u.press('g');
    const mine = await dm.evaluate('({ on: gridEnabled, size: gridSize, ox: gridOffsetX, oy: gridOffsetY })');
    rig.check(mine.on, '2b: G did not turn the grid on');
    const read = () => player.evaluate(GRID_ON_TV);
    const drawn = g => g.on && g.size === mine.size && g.ox === mine.ox && g.oy === mine.oy && g.line > 0 && g.mid === 0;
    const tv = await lib.poll(async () => { const g = await read(); return drawn(g) ? g : null; }, 20000, 300) || await read();
    rig.check(drawn(tv), '2b: the TV does not draw the grid on the map\'s squares: DM ' + JSON.stringify(mine) + ', TV ' + JSON.stringify(tv));
  });
  await secrecy('2b');

  // ── 3. Music and one soundboard sound ─────────────────────────────────────
  await lib.step(rig, '3: music and a sound', async () => {
    const musicDir = path.join(rig.profileDir, 'music');
    fs.mkdirSync(musicDir, { recursive: true });
    for (const t of TRACKS) fs.writeFileSync(path.join(musicDir, t), wav(60));
    await lib.openPane(dm, 'music');
    await lib.settle(dm, '_muTracks.length === 2', 30000);
    await dm.evaluate('_muEnsureDecks(); _muDecks.forEach(d => { d.el.muted = true; }); 0');
    const at = await u.click({ sel: '#mu-list .mu-row-name', text: TRACK_NAMES[0] });
    const playing = await lib.settle(dm, '_muPlaying === ' + JSON.stringify(TRACKS[0]), 30000);
    rig.check(playing, '3: the clicked track did not become the playing one (' + await dm.evaluate('_muPlaying') + '); under the click now: ' +
      await dm.evaluate(`(() => { const e = document.elementFromPoint(${at.x}, ${at.y}); return e ? e.tagName + '.' + e.className : 'nothing'; })()`));
    const t0 = await dm.evaluate('_muDecks[_muActive].el.currentTime');
    // RED BY DESIGN: written against the feature, never re-proved
    const advanced = await lib.poll(async () => {
      const t = await dm.evaluate('_muDecks[_muActive].el.currentTime');
      return Math.abs(t - t0) > 0.05 ? { t } : null;
    }, 30000, 200);
    rig.check(!!advanced, '3: the track is named as playing but its time never advanced');

    await lib.openPane(dm, 'sounds');
    await lib.settle(dm, 'typeof _sbMaster !== "undefined" && !!_sbMaster', 30000);
    // Silent twice over: the run is muted, and the sounds go through a zero gain as well.
    await dm.evaluate(`(() => { _sbMaster.disconnect(); const z = _sbCtx.createGain(); z.gain.value = 0; // setup: a silent run
      _sbMaster.connect(z); z.connect(_sbCtx.destination); return 0; })()`);
    await u.click('#sb-cols [data-file="bell.mp3"]');
    // RED BY DESIGN: written against the feature, never re-proved
    const sounding = await lib.settle(dm, '(_sbPlaying["bell.mp3"] || []).length >= 1', 30000);
    rig.check(sounding, '3: a click on a soundboard sound started nothing');
    await lib.closePane(dm);
  });
  await secrecy('3');

  // ── 4. Reveal a room ──────────────────────────────────────────────────────
  await lib.step(rig, '4: reveal a room', async () => {
    // The whole map in the window (F), so every room and the ground below them are on screen.
    await u.press('f');
    await lib.settle(dm, '!viewportDirty', 8000);
    const r = rooms[0];
    await revealRoom(r);
    rig.check(await dm.evaluate('polygons.find(p => p.id === ' + r.id + ').mode') === 'reveal', '4: the Reveal button did not reveal the picked room on the DM');
    // RED ON: sendToPlayer = function () {} at the start of step 4, so no change reaches the TV — 2026-11-05
    const shown = await tvClear(r.cx, r.cy);
    rig.check(!!shown, '4: the TV still shows fog over the room the DM revealed (' + await lib.tvFog(player, r.cx, r.cy) + ')');
    rig.check(!!(await tvFogged(rooms[1].cx, rooms[1].cy)), '4: the room next to the revealed one is no longer fogged on the TV');
    // Painted through the TV's own view: the revealed room is clear and its neighbour is fogged where each is on screen.
    // The TV's own fade, never `fogTransRafId` or the dirty flags: those are the DM's clock, and the TV re-dirties its
    // fog every frame, so a wait on them ran its whole bound on every run.
    await lib.settle(player, '!pixiPlayerFogChanging()', 30000);
    const on = await lib.poll(async () => {
      const a = await player.evaluate('__rigPainted(' + Math.round(r.cx) + ',' + Math.round(r.cy) + ')');
      const b = await player.evaluate('__rigPainted(' + Math.round(rooms[1].cx) + ',' + Math.round(rooms[1].cy) + ')');
      return a >= 0 && a < 128 && b > 128 ? { a, b } : null;
    }, 30000, 300);
    // RED BY DESIGN: written against the feature, never re-proved
    rig.check(!!on, '4: the fog on the TV is not over the same ground as the map: the revealed room paints ' +
      await player.evaluate('__rigPainted(' + Math.round(r.cx) + ',' + Math.round(r.cy) + ')') + ', its neighbour ' +
      await player.evaluate('__rigPainted(' + Math.round(rooms[1].cx) + ',' + Math.round(rooms[1].cy) + ')') + ' (-1 is off the TV\'s screen)');
  });
  await secrecy('4');

  // ── 5. One brush stroke ───────────────────────────────────────────────────
  await lib.step(rig, '5: a brush stroke', async () => {
    // The strip below the rooms sits under the tool bar at a fit, so the map is dragged up clear of it.
    const centre = await dm.evaluate('(() => { const r = container.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
    await u.drag(centre, { x: centre.x, y: centre.y - 120 }, { button: 'middle' });
    await lib.settle(dm, '!viewportDirty', 8000);
    await u.press('v');
    await u.click(await u.map(BRUSH.x, BRUSH.y));
    await u.press('b');
    await u.click('#fx-switch .fx-dir[data-dir="reveal"]');
    await u.drag(await u.map(BRUSH.x - 200, BRUSH.y), await u.map(BRUSH.x + 200, BRUSH.y));
    await u.press('v');
    await dm.evaluate('scheduleRender(); 0');
    await lib.settle(dm, 'pendingBrushOps.length === 0', 30000);
    rig.check(await dm.evaluate('__rigFog(' + BRUSH.x + ',' + BRUSH.y + ')') < 128, '5: the brush stroke did not clear the ground it crossed on the DM');
    // RED BY DESIGN: written against the feature, never re-proved
    rig.check(!!(await tvClear(BRUSH.x, BRUSH.y)), '5: the ground the brush crossed is still fogged on the TV');
    await u.drag({ x: centre.x, y: centre.y - 120 }, centre, { button: 'middle' });
    await lib.settle(dm, '!viewportDirty', 8000);
  });
  await secrecy('5');

  // ── 6. Ctrl+Z ─────────────────────────────────────────────────────────────
  await lib.step(rig, '6: Ctrl+Z', async () => {
    await u.press('z', { ctrl: true });
    // RED BY DESIGN: written against the feature, never re-proved
    rig.check(!!(await tvFogged(BRUSH.x, BRUSH.y)), '6: Ctrl+Z took the brush stroke back on the DM but the TV still shows the ground');
    rig.check(await lib.tvFog(player, rooms[0].cx, rooms[0].cy) < 128, '6: Ctrl+Z after the brush stroke fogged the revealed room too');
    await u.press('z', { ctrl: true });
    rig.check(!!(await tvFogged(rooms[0].cx, rooms[0].cy)), '6: Ctrl+Z after revealing a room did not bring its fog back on the TV');
    await revealRoom(rooms[0]);
    rig.check(!!(await tvClear(rooms[0].cx, rooms[0].cy)), '6: the room could not be revealed again after the undo');
  });
  await secrecy('6');

  // ── 7. An effect ──────────────────────────────────────────────────────────
  await lib.step(rig, '7: an effect', async () => {
    const r = rooms[0];
    await u.press('e');
    await u.press('r');
    await u.drag(await u.map(Math.round(r.cx - 250), Math.round(r.cy - 450)), await u.map(Math.round(r.cx + 50), Math.round(r.cy - 150)));
    rig.check(await dm.evaluate('effects.length') === 1, '7: the effect was not placed on the DM');
    await u.press('e');
    await u.press('v');
    // RED BY DESIGN: written against the feature, never re-proved
    const arrived = await lib.settle(player, 'effects.length === 1 && !!effects[0].vertices', 30000);
    rig.check(arrived, '7: the effect never reached the TV: it holds ' + await player.evaluate('effects.length'));
  });
  await secrecy('7');

  // ── 8. A gallery picture on the TV, then off ──────────────────────────────
  await lib.step(rig, '8: a picture', async () => {
    await lib.openPane(dm, 'gallery');
    await dm.evaluate(`(async () => { __gaPick([await __gaFile('Письмо барона.png', 600, 800)]); return 0; })()`);
    const added = await lib.settle(dm, '_gaPics.length === 1', 30000);
    rig.check(added, '8: the picture was not added to the gallery');
    const up = () => player.evaluate(`(() => { const el = document.getElementById('tv-picture'); return !!el && el.classList.contains('up'); })()`);
    await u.click('#ga-grid .ga-tile .ga-th');
    // RED BY DESIGN: written against the feature, never re-proved
    rig.check(!!(await lib.poll(async () => (await up()) ? { up: true } : null, 30000)), '8: a click on a picture did not put it on the TV');
    await secrecy('8, picture up');
    await u.click('#ga-grid .ga-tile .ga-th');
    rig.check(!!(await lib.poll(async () => (await up()) ? null : { down: true }, 30000)), '8: a second click did not take the picture off the TV');
    await lib.closePane(dm);
  });
  await secrecy('8');

  // ── 9. A room's notes in the Notes window ─────────────────────────────────
  await lib.step(rig, '9: a room\'s notes', async () => {
    await pickRoom(rooms[0]);
    await lib.settle(dm, 'selectedPolygonId === ' + rooms[0].id, 8000);
    if (!await dm.evaluate('nwIsOpen()')) await u.click('#dock-tab-notes');
    // RED BY DESIGN: written against the feature, never re-proved
    const shown = await lib.settle(dm, 'nwIsOpen() && !!document.getElementById("rp-name") && document.getElementById("rp-name").offsetParent !== null', 15000);
    rig.check(shown, '9: the Notes window did not open on the picked room');
    await typeInto('rp-name', 'Зал стражи');
    await typeInto('rp-desc', 'Двое стражников у фонтана.');
    const kept = await lib.settle(dm, 'polygons.find(p => p.id === ' + rooms[0].id + ').name === "Зал стражи" && polygons.find(p => p.id === ' + rooms[0].id + ').desc === "Двое стражников у фонтана."', 8000);
    rig.check(kept, '9: a name and a note typed in the Notes window did not reach the room');
    await u.click('#nw-x');
    await lib.settle(dm, '!nwIsOpen()', 8000);
  });
  await secrecy('9');

  // ── 10. Search ────────────────────────────────────────────────────────────
  // ⚠ EVERY KEY IS WAITED ON UNTIL THE APP ANSWERS IT, and a key it never answered fails here. On a slow runner a
  // key the page had not handled yet let the next one land elsewhere, and a later check passed on stale state.
  const search = async q => {
    const t0 = Date.now();
    await u.press('f', { ctrl: true });
    const up = await lib.settle(dm, '__srUp()', 30000);
    console.log('  (Ctrl+F answered in ' + (Date.now() - t0) + ' ms)');
    rig.check(up, '10: Ctrl+F did not open the search: focus on ' + await dm.evaluate('(document.activeElement || {}).tagName + "#" + (document.activeElement || {}).id'));
    await lib.settle(dm, '_srProgress === null', 60000);
    await u.selectAll();
    await u.type(q);
    await lib.settle(dm, '(document.getElementById("sr-input") || {}).value === ' + JSON.stringify(q), 15000);
  };
  await lib.step(rig, '10: search', async () => {
    await u.press('v');
    await u.press('Escape');
    rig.check(await lib.settle(dm, 'selectedPolygonId === null', 30000), '10: precondition: Escape did not drop the picked room, so the jump below proves nothing');
    await search('Зал стражи');
    await u.press('Enter');
    // RED BY DESIGN: written against the feature, never re-proved
    const jumped = await lib.settle(dm, 'selectedPolygonId === ' + rooms[0].id, 20000);
    rig.check(jumped, '10: searching for a room by its name did not pick it');
    await u.press('Escape');
    // Gone from the screen, not only closing: the field keeps the keys until its exit ends.
    await lib.settle(dm, "getComputedStyle(document.getElementById('sr-veil')).display === 'none'", 8000);
    await search(MAP_2);
    const listed = await lib.settle(dm, '__srRows()[0] === ' + JSON.stringify(MAP_2), 20000);
    rig.check(listed, '10: searching for the other map by its name did not list it first: ' + JSON.stringify(await dm.evaluate(`({ rows: __srRows(), typed: (document.getElementById('sr-input') || {}).value, focus: document.activeElement && document.activeElement.id, up: __srUp() })`)));
  });
  await secrecy('10');

  // ── 11. Switch the map, and the music ─────────────────────────────────────
  await lib.step(rig, '11: switch the map and the music', async () => {
    await player.evaluate('globalThis.__rigWas = mapVideo; 0');
    // The search is still open on the second map: Enter opens it, and Auto asks before it does.
    await u.press('Enter');
    const asked = await lib.settle(dm, '_cdOpen', 10000);
    if (asked) await u.click('#cd-ok');
    // RED BY DESIGN: written against the feature, never re-proved
    let on = await lib.settle(dm, 'currentScene && currentScene.id === ' + JSON.stringify(ids.two) + ' && fogCoverT === 0', 120000);
    rig.check(on, '11: picking the other map in the search did not open it');
    if (!on) {
      await dm.evaluate('switchScene(' + JSON.stringify(ids.two) + '); 0');
      on = await lib.settle(dm, 'currentScene && currentScene.id === ' + JSON.stringify(ids.two) + ' && fogCoverT === 0', 120000);
    }
    // RED ON: sendToPlayer = function () {} at the start of step 11, so the second map never reaches the TV — 2026-11-05
    const tv = await lib.settle(player, '!!mapVideo && mapVideo !== globalThis.__rigWas && fogCoverT === 0 && !!mapOffscreen', 120000);
    rig.check(tv, '11: the TV did not show the second map');
    // RED BY DESIGN: written against the feature, never re-proved
    rig.check(!!(await tvFogged(rooms[0].cx, rooms[0].cy)), '11: the room revealed on the first map is clear on the second map\'s TV');
    rig.check(!!(await tvFogged(BRUSH.x, BRUSH.y)), '11: the ground brushed on the first map is clear on the second map\'s TV');
    rig.check(await dm.evaluate('__rigFog(' + Math.round(rooms[0].cx) + ',' + Math.round(rooms[0].cy) + ')') > 200 &&
              await dm.evaluate('polygons.every(p => p.mode === "shroud")'), '11: the first map\'s reveal carried over to the second map on the DM');

    await lib.openPane(dm, 'music');
    await lib.settle(dm, '_muTracks.length === 2', 30000);
    await u.click({ sel: '#mu-list .mu-row-name', text: TRACK_NAMES[1] });
    const swapped = await lib.settle(dm, '_muPlaying === ' + JSON.stringify(TRACKS[1]), 30000);
    rig.check(swapped, '11: picking the second track did not switch the music (' + await dm.evaluate('_muPlaying') + ')');
    const t0 = await dm.evaluate('_muDecks[_muActive].el.currentTime');
    const advanced = await lib.poll(async () => {
      const t = await dm.evaluate('_muDecks[_muActive].el.currentTime');
      return Math.abs(t - t0) > 0.05 ? { t } : null;
    }, 30000, 200);
    rig.check(!!advanced, '11: the second track is named as playing but its time never advanced');
    await lib.closePane(dm);
  });
  await secrecy('11');

  // ── 12. A fight ───────────────────────────────────────────────────────────
  await lib.step(rig, '12: a fight', async () => {
    await dm.evaluate(`(() => {
      for (const [n, ac, hp] of [['Гоблин', '15', '7 (2d6)'], ['Волк', '13', '11 (2d8 + 2)']]) {
        combatAddEntry(cbState.blocks, Object.assign(combatBlankBlock('', n), { meta: 'Small humanoid', ac, hp, cr: '1/4' }));
      }
      cbSave(); return 0; })()`);
    await u.click('#btn-combat');
    const open = await lib.settle(dm, '!document.getElementById("cb-fight").hidden', 15000);
    rig.check(open, '12: the Combat button did not open the fight table');
    // The bestiary search: typed, what it offers read, its first offer clicked.
    const pickTyped = async typed => {
      await u.click('#cb-search');
      await u.type(typed);
      await lib.settle(dm, '!!document.querySelector("#cb-suggest [data-i]")', 8000);
      const offer = await dm.evaluate(`[...document.querySelectorAll('#cb-suggest [data-i]:not(.new)')].map(d => d.firstChild.textContent)`);
      await u.click('#cb-suggest [data-i]');
      return offer;
    };
    const offered = await pickTyped('Гоб');
    await pickTyped('Вол');
    const rows = await dm.evaluate('cbState.rows.map(r => r.name)'), left = await dm.evaluate('document.getElementById("cb-search").value');
    rig.check(JSON.stringify(offered) === '["Гоблин"]' && rows.join() === 'Гоблин,Волк' && left === '',
              '12: two monsters picked in the search did not become two rows: offered ' + JSON.stringify(offered) + ', rows ' + JSON.stringify(rows) + ', search left ' + JSON.stringify(left));
    const row = await dm.evaluate(`[...document.querySelectorAll('#cb-list .cb-row')].indexOf(__cbRow('Гоблин'))`);
    await u.click({ sel: '#cb-list .cb-row [data-f=hp]', nth: row });
    await u.selectAll();
    await u.type('-3');
    await u.press('Tab');
    const readHp = () => dm.evaluate('({ typed: cbState.rows.find(r => r.name === "Гоблин").hp, sum: __cbRow("Гоблин").querySelector(".sum").textContent })');
    const hp = (await lib.poll(async () => { const h = await readHp(); return h.typed === '-3' && /^4$/.test(h.sum) ? h : null; }, 15000)) || await readHp();
    rig.check(hp.typed === '-3' && /^4$/.test(hp.sum), '12: an HP typed into a row was not kept and summed: ' + JSON.stringify(hp));
    rig.byEye('12: next turn - the fight table has no turn to advance, so there is nothing to automate');
    await u.click('#btn-combat');
    await lib.settle(dm, 'document.getElementById("cb-fight").hidden', 8000);
  });
  await secrecy('12');

  // ── 13. Manual, then Send ─────────────────────────────────────────────────
  // Updates is switched in TV setup, which Escape closes.
  const updates = async manual => {
    if (await dm.evaluate('autoSync') === !manual) return;
    await u.click({ sel: '#tv-ui [data-tv-gear]' });
    const tab = manual ? 'Вручную' : 'Сразу';
    const at = await u.click({ sel: '#tv-setup .cp-segtab', text: tab });
    // What stood under the tab and under the click right after it, and what was moving, so a red names why the click
    // did nothing.
    const seen = await dm.evaluate(`(() => { const t = [...document.querySelectorAll('#tv-setup .cp-segtab')].filter(e => e.textContent.trim() === ${JSON.stringify(tab)});
      const e = t[t.length - 1]; if (!e) return 'no tab'; const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const c = document.elementFromPoint(${at.x}, ${at.y}), row = document.getElementById('context-row');
      const name = n => n ? n.tagName + '#' + n.id + '.' + String(n.className).replace(/ +/g, '.') + ' "' + (n.textContent || '').trim().slice(0, 20) + '"' : 'nothing';
      return (e.classList.contains('active') ? 'tab picked' : 'tab not picked') + ', ' + t.length + ' tab(s), under it ' + name(h) +
        ', the click at ${Math.round(at.x)},${Math.round(at.y)} landed on ' + name(c) + ', the tab at ' + [r.left, r.top, r.right, r.bottom].map(Math.round) +
        ', setup windows ' + document.querySelectorAll('#tv-setup .ui-win').length + ', moving ' + document.getAnimations().length +
        ', mode ' + placeMode + ', row ' + row.style.visibility + (row._ctxLeaving ? ' leaving' : '') + ', frame ' + (typeof _mfShown === 'undefined' ? '-' : _mfShown) +
        ', autoSync ' + autoSync; })()`);
    await u.press('Escape');
    await lib.settle(dm, 'autoSync === ' + !manual, 5000);
    rig.check(await dm.evaluate('autoSync') === !manual, 'TV setup did not switch Updates to ' + (manual ? 'Manual' : 'Auto') + ' (' + seen + ')');
  };
  await lib.step(rig, '13: Manual, then Send', async () => {
    const r = rooms[0];
    await updates(true);
    await u.press('f');
    await lib.settle(dm, '!viewportDirty', 8000);
    await revealRoom(r);
    rig.check(await dm.evaluate('polygons.find(p => p.id === ' + r.id + ').mode') === 'reveal', '13: the room was not revealed on the DM in Manual');
    await lib.hold(3000, 'long enough for a reveal to reach the TV, had Manual let it through');
    rig.check(await lib.tvFog(player, r.cx, r.cy) > 200, '13: in Manual, a reveal reached the TV before Send');
    await u.click({ sel: '#tv-ui .tv-send', text: 'Отправить - Отправить изменения на телевизор' });
    rig.check(!!(await tvClear(r.cx, r.cy)), '13: Send did not show the revealed room on the TV');
    await updates(false);
  });
  await secrecy('13');

  // ── 14. Two maps ──────────────────────────────────────────────────────────
  await lib.step(rig, '14: two maps', async () => {
    // ⚠ A STEP WHOSE PRECONDITION FAILED STOPS AT ONCE. In Manual the TV is sent nothing, so each wait below would run
    // its whole two minutes and then fail for a reason step 13 already named.
    if (!rig.check(await dm.evaluate('autoSync') === true, '14: precondition: Updates is still on Manual after step 13, ' +
      'so the TV is sent no map and the two maps cannot be checked')) return;
    await lib.openPane(dm, 'scene');
    await u.click('#btn-two-maps');
    // The empty column picks the map once it is up: a pick made before it is ready is replaced by its saved one.
    await lib.settle(dm, 'panesActive && worldMapOpen && !_wmAnim && livePanes().length === 2 && livePanes().every(id => panes[id].ready)', 60000);
    await u.dblclick('.wm-card[data-id="' + ids.one + '"]');
    const both = await lib.settle(dm, "panesActive && livePanes().length === 2 && livePanes().every(id => panes[id].ready && panes[id].frame.contentWindow.eval('!!currentScene && fogCoverT === 0'))", 120000);
    rig.check(both, '14: picking the first map on the Campaign did not open it beside the second');
    const cols = await dm.evaluate("livePanes().map(id => panes[id].frame.contentWindow.eval('currentScene.id'))");
    rig.check(cols.slice().sort().join() === [ids.one, ids.two].sort().join(), '14: the two columns do not hold the two maps: ' + JSON.stringify(cols));
    // A half of the TV knows no map by name: it is shown when its map is up, out of the cover, with its fog.
    const halves = [];
    for (const id of await dm.evaluate('livePanes()')) halves.push(await rig.stageHalf(id));
    const up = [];
    for (const h of halves) up.push(await lib.settle(h, '!!mapOffscreen && fogCoverT === 0', 120000));
    rig.check(up.length === 2 && up.every(Boolean), '14: the TV does not show both maps: ' + JSON.stringify(up));
    for (const h of halves) {
      for (const r of hiddenRooms) {
        rig.check(await lib.tvFog(h, r.cx, r.cy) > 200, '14: a half of the TV shows ground inside "' + r.name + '", a room that must stay hidden');
      }
    }
    // esc.order with two maps: the column has the keys, and what its Esc puts down goes off the bar.
    await lib.closePane(dm);
    await u.click('#btn-select');
    await u.press('p');
    // The tool reaches the column by a message: an Esc sent before it lands puts down nothing.
    rig.check(await lib.settle(dm, "panes.A.frame.contentWindow.eval('shape') === 'poly'", 5000), '14: the polygon did not reach the column');
    const col = await dm.evaluate(`(() => { const r = document.querySelector('.pane-col[data-pane="A"]').getBoundingClientRect(); return { x: r.left + 60, y: r.top + 140 }; })()`);
    await u.click(col);
    await lib.settle(dm, 'document.activeElement === panes.A.frame', 5000);
    await u.press('Escape');
    await u.press('Escape');
    rig.check(await lib.settle(dm, "document.getElementById('btn-select').classList.contains('active')", 5000), '14: esc.order: a tool put down by Esc in a column is still lit on the bar');
    await lib.openPane(dm, 'scene');
    await u.click('#btn-two-maps');
    await lib.settle(dm, '!panesActive', 60000);
  });
};
