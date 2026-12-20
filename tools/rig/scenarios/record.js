'use strict';
// Records the README clips off-screen: `npm run rig -- record`. Never part of a regression run.
// REC_OUT names the output folder, REC_MAPS the DM's map folder, REC_CLIP the clip to record.
const fs = require('fs');
const path = require('path');
const lib = require('../lib');
const cdp = require('../cdp');
const OUT = process.env.REC_OUT;
const MAPS = process.env.REC_MAPS;

// Every painted frame of one window, with its time, until stop() is called.
function screencast(session, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const frames = [];
  const prev = session._onEvent.bind(session);
  session._onEvent = (method, p) => {
    if (method !== 'Page.screencastFrame') return prev(method, p);
    const file = path.join(dir, String(frames.length).padStart(5, '0') + '.jpg');
    fs.writeFileSync(file, Buffer.from(p.data, 'base64'));
    frames.push({ file, t: p.metadata.timestamp });
    session.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
  };
  const start = () => session.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  // The time of the last frame painted, on the frames' own clock: where a marked cut starts or ends.
  const mark = () => (frames.length ? frames[frames.length - 1].t : 0);
  const stop = async () => {
    await session.send('Page.stopScreencast');
    session._onEvent = prev;
    const lines = [];
    frames.forEach((f, i) => {
      const next = frames[i + 1] ? frames[i + 1].t : f.t + 0.5;
      lines.push("file '" + f.file.replace(/\\/g, '/') + "'", 'duration ' + Math.max(0.001, next - f.t).toFixed(4));
    });
    if (frames.length) lines.push("file '" + frames[frames.length - 1].file.replace(/\\/g, '/') + "'");
    fs.writeFileSync(path.join(dir, 'list.txt'), lines.join('\n'));
    fs.writeFileSync(path.join(dir, 'start.txt'), String(frames.length ? frames[0].t : 0));
    return frames.length;
  };
  return { start, stop, mark };
}

// A drawn pointer, since a screencast carries none: it glides to a point and dips on a click. A move bows slightly to
// one side, starts and stops softly (the minimum-jerk curve of a hand), and takes longer the farther it goes.
const POINTER = `
globalThis.__cur = (() => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:0;top:0;width:39px;height:39px;z-index:2147483647;pointer-events:none;transform:translate(-200px,-200px)';
  d.innerHTML = '<svg width="39" height="39" viewBox="0 0 24 24" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))"><path d="M4 2 L4 19.5 L8.6 15.2 L11.8 22.4 L14.9 21 L11.7 13.9 L18 13.9 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  document.body.appendChild(d);
  return { el: d, x: -200, y: -200, seed: 7 };
})();
globalThis.__curSet = (x, y) => { __cur.x = x; __cur.y = y; __cur.el.style.transform = 'translate(' + (x - 6.5) + 'px,' + (y - 3.25) + 'px)'; };
globalThis.__curRand = () => (__cur.seed = __cur.seed * 16807 % 2147483647) / 2147483647;
// Plans a move from where the pointer is; returns its length in ms.
globalThis.__curPlan = (x, y) => {
  const x0 = __cur.x, y0 = __cur.y, d = Math.hypot(x - x0, y - y0), side = __curRand() < 0.5 ? -1 : 1, bow = 0.06 * side;
  const ms = Math.max(280, Math.min(850, 180 + 120 * Math.log2(1 + d / 40))) * (0.92 + __curRand() * 0.16);
  __cur.plan = { x0, y0, x, y, cx: (x0 + x) / 2 - (y - y0) * bow, cy: (y0 + y) / 2 + (x - x0) * bow, ms };
  return ms;
};
// Puts the pointer at fraction k of the planned move.
globalThis.__curAt = k => {
  const p = __cur.plan, e = k * k * k * (10 - 15 * k + 6 * k * k), u = 1 - e;
  __curSet(u * u * p.x0 + 2 * u * e * p.cx + e * e * p.x, u * u * p.y0 + 2 * u * e * p.cy + e * e * p.y);
  return { x: __cur.x, y: __cur.y };
};
globalThis.__curTo = (x, y) => new Promise(res => {
  const ms = __curPlan(x, y), t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / ms); __curAt(k); if (k < 1) requestAnimationFrame(step); else res(); };
  requestAnimationFrame(step);
});
globalThis.__goEl = sel => { const r = document.querySelector(sel).getBoundingClientRect(); return __curTo(r.x + r.width / 2, r.y + r.height / 2); };
globalThis.__goMap = (x, y) => { const p = __mapPt(x, y); return __curTo(p.x, p.y); };
globalThis.__clickEl = sel => { __curDip(); document.querySelector(sel).click(); return 0; };
globalThis.__curDip = () => __cur.el.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82)' }, { transform: 'scale(1)' }], { duration: 240, transformOrigin: '6.5px 3.25px' });
globalThis.__mapPt = (mx, my) => { const r = container.getBoundingClientRect(); return { x: mx * zoom + panX + r.left, y: my * zoom + panY + r.top }; };
globalThis.__elPt = id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
// A press, a drag and a release on the map, the pointer travelling with the events frame by frame.
globalThis.__mapDrag = (x1, y1, x2, y2, ms, mods) => new Promise(res => {
  const o = { mods: mods || {} }, t0 = performance.now();
  __rigMouse('mousedown', x1, y1, o); __curDip();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), e = (1 - Math.cos(Math.PI * k)) / 2;
    const x = x1 + (x2 - x1) * e, y = y1 + (y2 - y1) * e, p = __mapPt(x, y);
    __curSet(p.x, p.y); __rigMouse('mousemove', x, y, o);
    if (k < 1) requestAnimationFrame(step); else { __rigMouse('mouseup', x2, y2, { mods: o.mods }); res(); }
  };
  requestAnimationFrame(step);
});
// The pointer glides to a map point with map mousemoves under it, so hover states follow.
globalThis.__mapHover = (x, y) => new Promise(res => {
  const b = __mapPt(x, y), ms = __curPlan(b.x, b.y), t0 = performance.now(), r = container.getBoundingClientRect();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), p = __curAt(k);
    __rigMouse('mousemove', (p.x - r.left - panX) / zoom, (p.y - r.top - panY) / zoom);
    if (k < 1) requestAnimationFrame(step); else res();
  };
  requestAnimationFrame(step);
});
// Typing into a field a key at a time, as a hand does.
globalThis.__typeInto = (el, text, ms) => new Promise(res => {
  el.focus(); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true }));
  let i = 0;
  const tick = () => {
    el.value += text[i++]; el.dispatchEvent(new Event('input', { bubbles: true }));
    if (typeof mtCloseDropdown === 'function') mtCloseDropdown();   // no module is loaded, so its list says only that
    if (i < text.length) setTimeout(tick, ms + Math.random() * ms * 0.6); else res();
  };
  setTimeout(tick, ms);
});
// The map view closed on a box of the map, centred between the left panel and the rail.
globalThis.__viewBox = (x0, y0, x1, y1, fill, left) => {
  const r = container.getBoundingClientRect(), L = (left || 0) - r.left,
        R = document.getElementById('dock-rail').getBoundingClientRect().left - r.left;
  zoom = Math.min((R - L) / (x1 - x0), (r.height - 150) / (y1 - y0)) * (fill || 0.9);
  panX = (L + R) / 2 - (x0 + x1) / 2 * zoom; panY = (r.height - 90) / 2 - (y0 + y1) / 2 * zoom;
  viewportDirty = gridDirty = fogDirty = cursorDirty = true; scheduleRender();
};
// A smooth zoom of the world map toward a zoom level, about the pointer, as a pinch gesture (a plain wheel here pans).
globalThis.__wmZoom = (zTo, ms) => new Promise(res => {
  const wm = document.getElementById('wm'), z0 = _wmCam.z, t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), e = (1 - Math.cos(Math.PI * k)) / 2, d = -Math.log(z0 * Math.pow(zTo / z0, e) / _wmCam.z) / 0.01;
    if (Math.abs(d) > 1e-6) wm.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: Math.max(-10, Math.min(10, d)), clientX: __cur.x, clientY: __cur.y, bubbles: true, cancelable: true }));
    if (k < 1) requestAnimationFrame(step); else res();
  };
  requestAnimationFrame(step);
});
// The Notes window opened and moved to a screen point (top left), then its right edge, so the map can sit beside it.
globalThis.__nwAt = (l, t, w, h) => {
  nwShow();
  const el = document.getElementById('notes-window'), z = _nwZoom();
  el.style.left = l / z + 'px'; el.style.top = t / z + 'px';
  if (w) el.style.width = w / z + 'px'; if (h) el.style.height = h / z + 'px';
  _nwPlace();
  return Math.round(el.getBoundingClientRect().right);
};
globalThis.__roomCentre = p => { const xs = p.vertices.map(v => v.x), ys = p.vertices.map(v => v.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; };
`;

// Real key events, a character at a time with a hand's uneven pace, at whatever holds focus.
async function typeKeys(session, text, ms) {
  for (const ch of text) {
    await session.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, unmodifiedText: ch, key: ch });
    await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
    await lib.hold(ms + Math.random() * ms * 0.6, 'the next key');
  }
}
async function pressEnter(session) {
  await session.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
}

module.exports = async function record(rig) {
  const dm = rig.dm;
  const clip = process.env.REC_CLIP || 'hero';
  // No first-use hint cards over the footage.
  await dm.evaluate("try { localStorage.setItem('evermist.hintsOff', '1'); } catch (_) {} hintClose(); 0");

  // The DM's animated map, imported under an English name, with its floor plan (when it has one) as rooms.
  const importAnim = async (name, rel, withPlan) => {
    const full = path.join(MAPS, rel);
    const expr = await rig.fixtures.asFileExpr(dm, { base64: fs.readFileSync(full).toString('base64'), name: name + '.webm', type: 'video/webm' });
    await dm.evaluate('createNewScene(' + expr + ')', 300000);
    await dm.waitFor('currentScene && currentScene.name === ' + JSON.stringify(name) + ' && fogCoverT === 0', 300000, 'the import of ' + name);
    const plan = full.replace(/\.webm$/i, '.dd2vtt');
    if (withPlan && fs.existsSync(plan)) {
      await dm.writeBig('__plan', fs.readFileSync(plan, 'utf8'));
      await dm.evaluate('(async () => { hideFloorPlanNotice(); await attachPlanText(__plan); applyPlanToScene(describePlan(__plan)); hideFloorPlanNotice(); return 0; })()', 60000);
    }
    return dm.evaluate('currentScene.id');
  };
  // A move's length follows its distance (POINTER), so the step names only where the pointer goes.
  const go = sel => dm.evaluate('__goEl(' + JSON.stringify(sel) + ')');
  const goMap = (x, y) => dm.evaluate('__goMap(' + x + ', ' + y + ')');
  // The pointer rests on a control a moment before it presses, so the eye finds it first.
  const DWELL = 240;
  const press = async sel => { await lib.hold(DWELL, 'on the control'); return dm.evaluate('__clickEl(' + JSON.stringify(sel) + ')'); };
  // The same planned move, made of real mouse events, for what draws only under a real pointer.
  // `pace` shortens the move, for a hand that knows a menu by heart.
  const glideReal = async (x, y, pace = 1) => {
    // The whole path is planned in one call, then walked on the clock: a round trip per step made every glide slow.
    const ms = pace * await dm.evaluate('__curPlan(' + x + ', ' + y + ')'), n = Math.max(6, Math.round(ms / 25));
    const pts = JSON.parse(await dm.evaluate('JSON.stringify((() => { const pts = []; for (let i = 1; i <= ' + n + '; i++) pts.push(__curAt(i / ' + n + ')); __curSet(__cur.plan.x0, __cur.plan.y0); return pts; })())'));
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await Promise.all([dm.evaluate('__curSet(' + pts[i].x + ', ' + pts[i].y + '); 0'),
        dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pts[i].x, y: pts[i].y })]);
      await lib.hold(Math.max(0, t0 + (i + 1) * ms / n - Date.now()), 'one step of the glide');
    }
  };
  const cropJson = (dir, json) => { fs.mkdirSync(path.join(OUT, dir), { recursive: true }); fs.writeFileSync(path.join(OUT, dir, 'crop.json'), json); };
  const RAIL_CROP = 'JSON.stringify({ x: 0, w: Math.round(document.getElementById("dock-rail").getBoundingClientRect().left) & ~1, h: innerHeight })';
  const bbox = () => dm.evaluate('JSON.stringify((() => { const xs = polygons.flatMap(p => p.vertices.map(v => v.x)), ys = polygons.flatMap(p => p.vertices.map(v => v.y)); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; })())').then(JSON.parse);


  if (clip === 'hero') {
    // The example adventure that ships with the app: three rooms picked and revealed from the popup above each, the TV
    // clearing as they go.
    await dm.evaluate('exampleMapOpen()', 300000);
    await dm.waitFor('!_exampleBusy && currentScene && polygons.length > 3 && fogCoverT === 0', 300000, 'the example opens');
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    // The DM window is inset in the picture, and its own minimap would be a minimap inside a minimap. A picked room's
    // notes window would cover the inset's map.
    await dm.evaluate("document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#minimap-panel, #notes-window { visibility: hidden !important; }' })); 0");
    await dm.evaluate('dockOpen(null); nwHide(); polygons.forEach(p => { p.mode = "shroud"; }); rebuildFogFromPolygons(); fogDirty = true; fitToScreen(); scheduleRender(); 0');
    const tv = await rig.player();
    await dm.evaluate('sendToPlayer(); 0');
    await lib.settle(tv, 'typeof fogCoverT === "undefined" || fogCoverT === 0', 30000);
    const [x0, y0, x1, y1] = await bbox();
    // Three rooms no wall apart.
    const PICKED = ['Storeroom', 'Altar Room', 'Treasury'];
    const pick = JSON.parse(await dm.evaluate(`JSON.stringify(polygons.map(p => {
      const xs = p.vertices.map(v => v.x), ys = p.vertices.map(v => v.y);
      return { id: p.id, name: p.name, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    }).filter(r => r.id != null))`)).filter(r => PICKED.includes(r.name));
    // The TV closes on the three rooms, up and to the left of the laptop inset in its corner.
    const rx0 = Math.min(...pick.map(r => r.x0)), rx1 = Math.max(...pick.map(r => r.x1)), ry0 = Math.min(...pick.map(r => r.y0)), ry1 = Math.max(...pick.map(r => r.y1));
    const rw = rx1 - rx0, rh = ry1 - ry0, cx = (rx0 + rx1) / 2, cy = (ry0 + ry1) / 2;
    await dm.evaluate('__viewBox(' + [x0, y0, x1, y1, 0.92].join(',') + ');' +
      ' minimapSetView({ mapCX: ' + (cx + rw * 0.04) + ', mapCY: ' + (cy + rh * 0.1) + ', zoom: Math.min(1280 / ' + rw + ', 720 / ' + rh + ') * 0.78 }); _postSnapThrottled(); 0');
    await lib.hold(2000, 'the TV settles on the building');
    cropJson('hero', await dm.evaluate(RAIL_CROP));
    const all = JSON.parse(await dm.evaluate('JSON.stringify(polygons.map(p => ({ id: p.id, name: p.name, c: __roomCentre(p) })))'));
    const rooms = PICKED.map(n => all.find(r => r.name === n));
    rig.note('rooms ' + rooms.length);
    const a = screencast(dm, path.join(OUT, 'hero', 'dm')), b = screencast(tv, path.join(OUT, 'hero', 'tv'));
    // The clip loops, and opens on the first room already picked with its popup up, so the TV changes within half
    // a second. The rooms open in turn, Hide all closes them together, and the first room is picked again at the end.
    const pickRoom = async (r) => {
      await lib.hold(DWELL, 'on the room');
      await dm.evaluate('__curDip(); __rigClick(' + r.c.x + ', ' + r.c.y + '); 0');
      await lib.settle(dm, 'document.getElementById("room-fog").style.display === "flex"', 5000);
    };
    await dm.evaluate('(p => __curSet(p.x, p.y))(__mapPt(' + rooms[0].c.x + ', ' + rooms[0].c.y + ')); 0');
    await pickRoom(rooms[0]);
    await lib.hold(600, 'the popup settles');
    await a.start(); await b.start();
    // Just past the loop's crossfade, which takes the first 0.6 s.
    await lib.hold(650, 'opening beat');
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      if (i) await pickRoom(r);
      await go('#room-fog .fx-dir[data-dir="reveal"]');
      await press('#room-fog .fx-dir[data-dir="reveal"]');
      // The pointer leaves for the next room while this one still clears on the TV, as a DM's hand does.
      const next = rooms[i + 1];
      await lib.hold(350, 'the room starts to clear');
      if (next) await goMap(next.c.x, next.c.y);
    }
    // Nothing picked, the pointer on to Hide all, pressed while the last room still clears. Then the first room is picked
    // again, as the clip began.
    await dm.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await dm.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await go('#tb-hide-all');
    await press('#tb-hide-all');
    await lib.settle(dm, '!fogTransRafId', 15000);
    await Promise.all([lib.settle(tv, '!fogTransRafId && !fogDirty && !pixiPlayerFogChanging()', 15000), goMap(rooms[0].c.x, rooms[0].c.y)]);
    await pickRoom(rooms[0]);
    await lib.hold(900, 'closing beat');
    rig.note('dm frames ' + await a.stop() + ', tv frames ' + await b.stop());
  }

  if (clip === 'rooms') {
    // The example adventure's map, bare: one room drawn by hand over the Treasury, its corners dragged onto the walls
    // and rounded; then, after a faded cut that takes the hand-drawn room away, Draw rooms in Map settings fills in every
    // room from the floor plan. The clip loops back to the bare map.
    const SAMPLE = path.join(__dirname, '..', '..', '..', 'sample');
    const planText = fs.readFileSync(path.join(SAMPLE, 'Example Map.dd2vtt'), 'utf8');
    const expr = await rig.fixtures.asFileExpr(dm, { base64: fs.readFileSync(path.join(SAMPLE, 'Example Map.mp4')).toString('base64'), name: 'Example Map.mp4', type: 'video/mp4' });
    await dm.evaluate('createNewScene(' + expr + ')', 300000);
    await dm.waitFor('currentScene && currentScene.name === "Example Map" && fogCoverT === 0', 300000, 'the import of the example map');
    await dm.writeBig('__plan', planText);
    // setup: the floor plan sits beside the map file on disk, which a map built in the page has no path to.
    await dm.evaluate('(async () => { hideFloorPlanNotice(); await attachPlanText(__plan, "Example Map.dd2vtt"); hideFloorPlanNotice(); return 0; })()', 60000);
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    await dm.evaluate("document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#notes-window { visibility: hidden !important; }' })); 0");
    // The Treasury's outline from the plan: the third room, as the example's own text numbers them.
    const T = JSON.parse(await dm.evaluate(`JSON.stringify((() => { const d = describePlan(__plan), v = vttScaleRooms(d.rooms, mapWidth, d.srcW)[2];
      const xs = v.map(p => p.x), ys = v.map(p => p.y); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), n: v.length }; })())`));
    rig.note('treasury ' + JSON.stringify(T));
    await dm.evaluate('dockOpen(null); nwHide(); __viewBox(0, 0, mapWidth, mapHeight, 0.96); scheduleRender(); 0');
    await lib.settle(dm, '!fogTransRafId && !fogDirty && !viewportDirty', 15000);
    await lib.hold(1500, 'the view settles');
    // The rail stays in frame: the pointer opens and closes Map settings from it.
    cropJson('rooms', await dm.evaluate('JSON.stringify({ x: 0, w: innerWidth & ~1, h: innerHeight })'));
    const W = T.x1 - T.x0, H = T.y1 - T.y0;
    const A = { x: T.x0 + W * 0.2, y: T.y0 + H * 0.2 }, B = { x: T.x1 - W * 0.2, y: T.y1 - H * 0.2 };
    const a = screencast(dm, path.join(OUT, 'rooms', 'dm'));
    // The clip opens with the room tool in hand and the pointer on the first corner, so the drawing starts at once.
    await dm.evaluate('setShapeOp("new"); setShape("rect"); document.getElementById("btn-reveal").click(); 0');
    await dm.evaluate('(p => __curSet(p.x, p.y))(__mapPt(' + A.x + ', ' + A.y + ')); 0');
    await dm.evaluate('__mapHover(' + A.x + ', ' + A.y + ', 50)');
    await lib.hold(400, 'the tool is in hand');
    await a.start();
    // Just past the loop's crossfade, which takes the first 0.6 s.
    await lib.hold(650, 'opening beat');
    const id = await dm.evaluate('nextPolygonId');
    await dm.evaluate('__mapDrag(' + A.x + ', ' + A.y + ', ' + B.x + ', ' + B.y + ', 900)');
    await dm.evaluate('setShape("select"); 0');
    await lib.hold(400, 'the room is drawn');
    const C = { x: (T.x0 + T.x1) / 2, y: (T.y0 + T.y1) / 2 };
    await goMap(C.x, C.y);
    await lib.hold(DWELL, 'on the room');
    await dm.evaluate('__curDip(); __rigClick(' + C.x + ', ' + C.y + '); enterShapeEditMode(' + id + '); 0');
    await lib.hold(350, 'the corners show');
    const corners = [[A, { x: T.x0, y: T.y0 }], [{ x: B.x, y: A.y }, { x: T.x1, y: T.y0 }],
                     [B, { x: T.x1, y: T.y1 }], [{ x: A.x, y: B.y }, { x: T.x0, y: T.y1 }]];
    for (const [from, to] of corners) {
      await goMap(from.x, from.y);
      await lib.hold(120, 'on the corner');
      await dm.evaluate('__mapDrag(' + from.x + ', ' + from.y + ', ' + to.x + ', ' + to.y + ', 380)');
    }
    await dm.evaluate('leaveShapeEditMode(); 0');
    // The corner circle over the room: one dragged rounds all four corners.
    const R = Math.min(W, H);
    // The circle shows once the pointer is over the room, so it heads for the corner first.
    await dm.evaluate('__mapHover(' + (T.x0 + R * 0.2) + ', ' + (T.y0 + R * 0.2) + ')');
    const c = JSON.parse(await dm.evaluate('JSON.stringify(cornerCircles(polygons.find(p => p.id === ' + id + '))[0] || null)'));
    rig.note('circle ' + (c ? 'found' : 'missing'));
    if (c) {
      await dm.evaluate('__mapHover(' + c.x + ', ' + c.y + ')');
      await lib.hold(150, 'on the circle');
      await dm.evaluate('__mapDrag(' + c.x + ', ' + c.y + ', ' + (c.x + c.dir.x * R * 0.3) + ', ' + (c.y + c.dir.y * R * 0.3) + ', 800)');
    }
    await lib.hold(400, 'the corners settle');
    // Straight on to Map settings, where the next step starts.
    await go('#dock-tab-scene');
    await lib.hold(700, 'the hand-drawn room shows');
    // A faded cut, the pointer resting on the tab: the hand-drawn room goes, so Draw rooms asks nothing.
    const cutA = a.mark();
    await dm.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
    await dm.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
    await lib.settle(dm, 'polygons.length === 0', 5000);
    // A deleted room leaves its ground revealed: the map goes back under fog, as it began.
    await dm.evaluate('hideAllMap(); 0');
    rig.note('rooms after the cut: ' + await dm.evaluate('polygons.length'));
    await lib.settle(dm, '!fogTransRafId && !fogDirty && !viewportDirty', 15000);
    await lib.hold(1200, 'the room is gone');
    const cutB = a.mark();
    fs.writeFileSync(path.join(OUT, 'rooms', 'cuts.json'), JSON.stringify([[cutA, cutB]]));
    await press('#dock-tab-scene');
    await lib.hold(250, 'the pane opens');
    // The Floor plan block sits low in the pane: the wheel scrolls it into view, as the DM would.
    await go('#dock-pane-scene .dk-scroll, .dk-pane.open .dk-scroll');
    for (let k = 0; k < 30; k++) {
      const pos = JSON.parse(await dm.evaluate('JSON.stringify((() => { const b = document.getElementById("btn-floorplan").getBoundingClientRect(), s = document.querySelector("#dock-pane-scene .dk-scroll, .dk-pane.open .dk-scroll"), r = s.getBoundingClientRect(); return { low: b.bottom > r.bottom - 40 && s.scrollTop + s.clientHeight < s.scrollHeight - 1, x: r.x + r.width / 2, y: r.y + r.height / 2 }; })())'));
      if (!pos.low) break;
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: pos.x, y: pos.y, deltaX: 0, deltaY: 160 });
      await lib.hold(30, 'one notch');
    }
    await go('#btn-floorplan');
    await lib.hold(DWELL, 'on the button');
    // A real press, held a moment, so the button visibly sinks and comes back.
    const fp = JSON.parse(await dm.evaluate('JSON.stringify((r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.getElementById("btn-floorplan").getBoundingClientRect()))'));
    await dm.evaluate('__curDip(); 0');
    await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: fp.x, y: fp.y });
    await dm.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fp.x, y: fp.y, button: 'left', clickCount: 1 });
    await lib.hold(110, 'the button is held');
    await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: fp.x, y: fp.y, button: 'left', clickCount: 1 });
    await lib.settle(dm, 'polygons.length > 3 && !fogDirty && !viewportDirty', 15000);
    await lib.hold(600, 'the rooms land');
    await go('#dock-tab-scene');
    await press('#dock-tab-scene');
    await lib.hold(400, 'the pane closes');
    // Each room it drew shows its label, Room 1 to Room 8: the DM's call over the real-names rule for this clip. The
    // pointer goes back to the corner the clip opened on, in real mouse movement, so the room under it lights.
    const A0 = JSON.parse(await dm.evaluate('JSON.stringify(__mapPt(' + A.x + ', ' + A.y + '))'));
    await glideReal(A0.x, A0.y);
    await lib.hold(900, 'every room shows');
    rig.note('rooms after Draw rooms: ' + await dm.evaluate('JSON.stringify(polygons.map(p => [p.name, p.mode]))') + ', dm frames ' + await a.stop());
  }

  if (clip === 'prep') {
    // Prep on the example adventure: the Cell, still nameless, takes its name and description from the module text; then
    // an @ link to Master Ortwin (the example's lore entry, by his name) is typed at the end and followed to his note.
    // Every press is a real mouse event.
    await dm.evaluate('exampleMapOpen()', 300000);
    await dm.waitFor('!_exampleBusy && currentScene && polygons.length > 3 && fogCoverT === 0', 300000, 'the example opens');
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    // A window parked off-screen never has the OS's focus, and a real press would first blur the name field.
    await dm.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    // The module text is the example's own room text, laid out as a book prints it: "5. Cell", then wrapped lines.
    const ex = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'sample', 'Example Map.json'), 'utf8'));
    const wrap = s => s.split(' ').reduce((ls, w) => { const l = ls[ls.length - 1]; if ((l + ' ' + w).length > 62) ls.push(w); else ls[ls.length - 1] = l ? l + ' ' + w : w; return ls; }, ['']);
    const book = ex.rooms.map(r => r.plan + '. ' + r.en.name + '\n' + wrap(r.en.notes.replace('@{lore}', 'Master Ortwin').replace('@{fight}', 'two giant spiders') + '.').join('\n')).join('\n\n');
    await dm.writeBig('__book', 'The Example Dungeon\n\n' + book);
    const CELL = ex.rooms.find(r => r.en.name === 'Cell').plan;
    await dm.evaluate(`(() => {
      _mtImport(__book, 'The Example Dungeon'); closeModuleTextModal();
      const c = polygons.find(p => p.id === ${CELL}); c.name = ''; c.desc = '';
      const lore = notesEntriesAll().find(e => e.name === ${JSON.stringify(ex.lore.en.name)}); notesEntryRename(lore.id, 'Master Ortwin');
      resetRoomLabelCache(); cursorDirty = fogDirty = true; scheduleRender(); dockOpen(null); return 0; })()`);
    for (let i = 0; i < 3; i++) await dm.evaluate('(b => { if (b && b.offsetParent !== null) b.click(); return 0; })(document.getElementById("cd-ok"))'); // setup: the import's report goes before the camera rolls
    const cell = JSON.parse(await dm.evaluate('JSON.stringify(__roomCentre(polygons.find(p => p.id === ' + CELL + ')))'));
    // A wide Notes window, its text the clip's subject; the map lies large behind it, the Cell just right of the window.
    const nwRight = await dm.evaluate('__nwAt(16, 24, 780, 650)');
    await dm.evaluate('ntGoKey("campaign"); 0');
    const [x0, y0, x1, y1] = await bbox();
    await dm.evaluate('__viewBox(' + [x0, y0, x1, y1, 1.05].join(',') + '); (r => { panX += ' + (nwRight + 130) + ' - (' + cell.x + ' * zoom + panX + r.left); viewportDirty = gridDirty = fogDirty = cursorDirty = true; scheduleRender(); })(container.getBoundingClientRect()); 0');
    await lib.settle(dm, '!fogTransRafId && !fogDirty && !viewportDirty', 15000);
    await lib.hold(1500, 'the view settles');
    cropJson('prep', await dm.evaluate(RAIL_CROP));
    // A real press where the drawn pointer stands: it rests on the target, dips, and the button goes down and up.
    // The mouse arrives first and rests: a list that lights the row under it redraws that row, and a press landing
    // mid-redraw goes down on one element and up on another, which is no click.
    const tapAt = async (x, y) => {
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await lib.hold(DWELL, 'on the target');
      await dm.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await dm.evaluate('__curDip(); 0');
      await lib.hold(90, 'the button is held');
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    const tapPt = async expr => { const p = JSON.parse(await dm.evaluate('JSON.stringify(' + expr + ')')); await dm.evaluate('__curTo(' + p.x + ', ' + p.y + ')'); await tapAt(p.x, p.y); };
    const centreOf = sel => '(r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect())';
    const a = screencast(dm, path.join(OUT, 'prep', 'dm'));
    await dm.evaluate('(p => __curSet(p.x, p.y))(__mapPt(' + cell.x + ', ' + cell.y + ')); 0');
    await lib.hold(400, 'the pointer is on the room');
    await a.start();
    // Just past the loop's crossfade, which takes the first 0.6 s.
    await lib.hold(650, 'opening beat');
    await tapPt('__mapPt(' + cell.x + ', ' + cell.y + ')');
    await lib.settle(dm, 'document.getElementById("nw-kind").textContent === "Room"', 5000);
    await lib.hold(450, 'the room opens in the window');
    await tapPt(centreOf('#rp-name'));
    await lib.hold(250, 'the field takes the caret');
    await typeKeys(dm, 'cell', 110);
    await lib.settle(dm, 'document.querySelectorAll("#rp-mt-list .rp-mt-opt").length > 0', 5000);
    rig.note('module rows: ' + await dm.evaluate('JSON.stringify([...document.querySelectorAll("#rp-mt-list .rp-mt-opt")].map(o => o.textContent.trim()))'));
    await lib.hold(500, 'the list of matches');
    await tapPt('(o => (r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(o.getBoundingClientRect()))([...document.querySelectorAll("#rp-mt-list .rp-mt-opt")].find(o => /(^|\\s|\\.)Cell\\b/.test(o.textContent) && !/Gas Cell/.test(o.textContent)))');
    await lib.settle(dm, '/Cell$/.test(polygons.find(p => p.id === ' + CELL + ').name)', 5000);
    await lib.hold(1800, 'the name and the description fill in');
    // The caret at the end of the description: a click after its last word, then Ctrl+End for good measure.
    await tapPt(`(() => { const f = document.getElementById('rp-desc'), r = document.createRange(); r.selectNodeContents(f); const b = [...r.getClientRects()].pop() || f.getBoundingClientRect();
      return { x: Math.min(b.right + 6, f.getBoundingClientRect().right - 8), y: b.top + b.height / 2 }; })()`);
    await dm.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 2 });
    await dm.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35, modifiers: 2 });
    await lib.hold(250, 'the caret is at the end');
    await typeKeys(dm, ' See @Ortw', 85);
    await lib.settle(dm, 'document.querySelector(".ne-pop")', 5000);
    rig.note('picker: ' + await dm.evaluate('(p => p ? p.textContent.replace(/\\s+/g, " ").trim() : "none")(document.querySelector(".ne-pop"))'));
    await lib.hold(550, 'the picker lists the match');
    await pressEnter(dm);
    await lib.settle(dm, 'document.querySelectorAll("#rp-desc .mn").length === 1', 5000);
    await lib.hold(700, 'the link reads as a link');
    await tapPt(centreOf('#rp-desc .mn'));
    await lib.settle(dm, 'document.getElementById("nw-kind").textContent !== "Room"', 6000);
    await lib.hold(2000, 'his note, with the room that mentions him');
    await goMap(cell.x, cell.y);
    await lib.hold(500, 'closing beat');
    rig.note('dm frames ' + await a.stop() + ', kind ' + await dm.evaluate('document.getElementById("nw-kind").textContent') +
      ', desc ' + await dm.evaluate('JSON.stringify(polygons.find(p => p.id === ' + CELL + ').desc)'));
  }

  if (clip === 'fight') {
    // The Spider Hall fight: damage typed into a spider's row and its stat block read down; then Start fight puts the turn
    // order on the TV, and a mimic added from the search shows there as a line of its own, which Sort moves to its place.
    // The laptop stays the full frame; from Start fight the TV's turn order, its bottom-left corner, sits beside it.
    await dm.evaluate('exampleMapOpen()', 300000);
    await dm.waitFor('!_exampleBusy && currentScene && polygons.length > 3 && fogCoverT === 0', 300000, 'the example opens');
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    await dm.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    // The party is in Spider Hall, everything on its way there revealed; everyone has rolled, the rows in turn order.
    await dm.evaluate(`(() => {
      const open = ['Guard Hall', 'Altar Room', 'Spider Hall'];
      polygons.forEach(p => { p.mode = open.includes(p.name) ? 'reveal' : 'shroud'; }); rebuildFogFromPolygons(); fogDirty = true;
      // The Wizard rolled lowest and sits last, so a monster added at the end shows as a line of its own on the TV.
      const inits = [18, 15, 13, 5, 9, 9]; cbState.rows.forEach((r, i) => { r.init = String(inits[i % inits.length]); });
      cbState.rows.push(cbState.rows.splice(3, 1)[0]); cbSave();
      dockOpen(null); nwHide(); fitToScreen(); scheduleRender(); return 0; })()`);
    const tv = await rig.player();
    await dm.evaluate('sendToPlayer(); 0');
    await lib.settle(tv, 'typeof fogCoverT === "undefined" || fogCoverT === 0', 30000);
    const hall = JSON.parse(await dm.evaluate('JSON.stringify((p => { const xs = p.vertices.map(v => v.x), ys = p.vertices.map(v => v.y); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; })(polygons.find(p => p.name === "Spider Hall")))'));
    const [x0, y0, x1, y1] = await bbox();
    // The laptop shows the dungeon large behind the fight table, which covers its top; the TV closes on Spider Hall.
    await dm.evaluate('cbSetOpen(true); 0'); // setup: the clip opens with the fight table already up
    await lib.hold(400, 'the table opens');
    await dm.evaluate('__viewBox(' + [x0, y0, x1, y1, 1.1].join(',') + '); 0');
    const hw = hall[2] - hall[0], hh = hall[3] - hall[1];
    await dm.evaluate('minimapSetView({ mapCX: ' + ((hall[0] + hall[2]) / 2) + ', mapCY: ' + ((hall[1] + hall[3]) / 2) + ', zoom: Math.min(1280 / ' + hw + ', 720 / ' + hh + ') * 0.8 }); _postSnapThrottled(); 0');
    await lib.settle(tv, '!fogTransRafId && !fogDirty && !pixiPlayerFogChanging()', 15000);
    await lib.hold(2000, 'the TV settles on the hall');
    // The whole window, so the laptop and the TV fill the same picture when the clip turns from one to the other.
    cropJson('fight', await dm.evaluate('JSON.stringify({ x: 0, w: innerWidth & ~1, h: innerHeight })'));
    // The mouse arrives first and rests: a list that lights the row under it redraws that row, and a press landing
    // mid-redraw goes down on one element and up on another, which is no click.
    const tapAt = async (x, y) => {
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await lib.hold(DWELL, 'on the target');
      await dm.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await dm.evaluate('__curDip(); 0');
      await lib.hold(90, 'the button is held');
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    const ptOf = sel => dm.evaluate('JSON.stringify((r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect()))').then(JSON.parse);
    // Real moves along the drawn path, so a row lights and shows its action bar under the pointer.
    const glideTo = async sel => { const p = await ptOf(sel); await glideReal(p.x, p.y); return p; };
    const tap = async sel => { const p = await glideTo(sel); await tapAt(p.x, p.y); };
    const spider = await dm.evaluate('cbState.rows.find(r => /Spider/.test(r.name)).id');
    const row = '.cb-row[data-id="' + spider + '"]';
    const a = screencast(dm, path.join(OUT, 'fight', 'dm')), b = screencast(tv, path.join(OUT, 'fight', 'tv'));
    const hp = await ptOf(row + ' input[data-f="hp"]');
    await dm.evaluate('__curSet(' + hp.x + ', ' + (hp.y + 60) + '); 0');
    await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hp.x, y: hp.y + 60 });
    // An animated map stalls a moment where it loops, every 30 s: both maps start over as the camera rolls, and the clip
    // ends before the next loop.
    await Promise.all([dm, tv].map(w => w.evaluate('mapVideo && (mapVideo.currentTime = 0); 0')));
    await a.start(); await b.start();
    await lib.hold(650, 'opening beat');
    await tap(row + ' input[data-f="hp"]');
    await lib.hold(200, 'the caret');
    // Down to half its hit points or below, the spider's row turns bloodied.
    await typeKeys(dm, '-14', 120);
    await pressEnter(dm);
    await lib.hold(900, 'the row turns bloodied');
    await tap(row + ' .cb-cell.atk');
    await tap('#cb-foot [data-a="stat"]');
    await lib.settle(dm, 'motionOpen(document.getElementById("bs-panel"))', 5000);
    await lib.hold(600, 'the stat block opens');
    // The wheel runs down the stat block to its actions and whatever follows them.
    const page = await ptOf('#bs-page');
    await glideReal(page.x, page.y + 60);
    for (let k = 0; k < 8; k++) {
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: page.x, y: page.y + 60, deltaX: 0, deltaY: 110 });
      await lib.hold(120, 'one notch');
    }
    await lib.hold(600, 'the actions read');
    await tap('#bs-head [data-a="close"]');
    await lib.hold(350, 'the stat block closes');
    await glideTo('#cb-tv');
    // The TV's corner joins the picture as Start fight is pressed.
    const at = a.mark();
    fs.writeFileSync(path.join(OUT, 'fight', 'switch.json'), JSON.stringify({ at }));
    fs.writeFileSync(path.join(OUT, 'fight', 'tvcrop.json'), JSON.stringify({ x: 0, y: 450, w: 340, h: 270 }));
    fs.writeFileSync(path.join(OUT, 'fight', 'cuts.json'), JSON.stringify([[at, at]]));
    await tap('#cb-tv');
    await lib.settle(dm, 'initiativeTvOn()', 3000);
    await lib.hold(1000, 'the turn order lands on the TV');
    // A mimic joins from the search, takes its roll, and Sort puts it in its place: a new line on the TV, second.
    await tap('#cb-search');
    await typeKeys(dm, 'Mimic', 90);
    await lib.settle(dm, 'document.querySelector("#cb-suggest [data-i]")', 3000);
    await lib.hold(300, 'the suggestion');
    await tap('#cb-suggest [data-i="0"]');
    await lib.settle(dm, 'cbState.rows.some(r => r.name === "Mimic")', 3000);
    const mimic = '.cb-row[data-id="' + await dm.evaluate('cbState.rows.find(r => r.name === "Mimic").id') + '"]';
    await lib.hold(200, 'the new row');
    await tap(mimic + ' input[data-f="init"]');
    await typeKeys(dm, '16', 120);
    await pressEnter(dm);
    await lib.hold(800, 'a new line on the TV');
    await tap('#cb-fight .cb-initsort');
    await lib.hold(1900, 'the mimic second on the TV');
    await glideReal(hp.x, hp.y + 60);
    await lib.hold(400, 'closing beat');
    rig.note('dm frames ' + await a.stop() + ', tv frames ' + await b.stop() + ', rows ' + await dm.evaluate('JSON.stringify(cbState.rows.map(r => [r.name, r.init, r.hp]))'));
  }

  if (clip === 'effects') {
    // A forest river for a passing fight: a cone of cold, then burning ground picked from the effect picker, go down on
    // the map. The laptop is the full frame, so each pick reads; the TV in its corner shows each effect land. Every press
    // is real. The floor plan gives the map its grid, so the sizes match its squares; it holds no rooms.
    await importAnim('Forest River', 'Побег/Evermist WEBM\\Побег.webm', true);
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    await dm.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await dm.evaluate('polygons = []; revealAllRooms(); fogDirty = true; resetRoomLabelCache(); dockOpen(null); nwHide(); scheduleRender(); 0');
    const tv = await rig.player();
    await dm.evaluate('sendToPlayer(); 0');
    await lib.settle(tv, 'typeof fogCoverT === "undefined" || fogCoverT === 0', 30000);
    // The middle of the map, where the river bends, is the stage.
    const [mw, mh] = JSON.parse(await dm.evaluate('JSON.stringify([mapWidth, mapHeight])'));
    const [hx0, hy0, hx1, hy1] = [mw * 0.3, mh * 0.27, mw * 0.7, mh * 0.73], hw = hx1 - hx0, hh = hy1 - hy0;
    // setup: the Effects mode on and a 30 ft cone of cold in hand, before the camera rolls
    await dm.evaluate('effectsToolEnter(); setMaterial("ice"); effectsSize = 30; effectsToolArm("cone"); 0');
    await dm.evaluate('__viewBox(' + [hx0, hy0, hx1, hy1, 1.0].join(',') + '); 0');
    await dm.evaluate('minimapSetView({ mapCX: ' + ((hx0 + hx1) / 2) + ', mapCY: ' + ((hy0 + hy1) / 2) + ', zoom: Math.min(1280 / ' + hw + ', 720 / ' + hh + ') * 0.8 }); _postSnapThrottled(); 0');
    await lib.settle(tv, '!fogTransRafId && !fogDirty && !pixiPlayerFogChanging()', 15000);
    await lib.hold(2000, 'the TV settles on the hall');
    cropJson('effects', await dm.evaluate('JSON.stringify({ x: 0, w: innerWidth & ~1, h: innerHeight })'));
    const ptOf = sel => dm.evaluate('JSON.stringify((r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect()))').then(JSON.parse);
    const mapPt = (fx, fy) => dm.evaluate('JSON.stringify(__mapPt(' + (hx0 + hw * fx) + ', ' + (hy0 + hh * fy) + '))').then(JSON.parse);
    // A press on the map and a drag that aims a cone, the preview following the real mouse.
    const place = async (fx, fy, aim) => {
      const p = await mapPt(fx, fy);
      await glideReal(p.x, p.y);
      await lib.hold(DWELL, 'aiming');
      await dm.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
      await dm.evaluate('__curDip(); 0');
      if (aim) {
        const q = await mapPt(aim[0], aim[1]);
        for (let k = 1; k <= 12; k++) {
          const x = p.x + (q.x - p.x) * k / 12, y = p.y + (q.y - p.y) * k / 12;
          await dm.evaluate('__curSet(' + x + ', ' + y + '); 0');
          await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
          await lib.hold(30, 'the cone turns');
        }
        await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: q.x, y: q.y, button: 'left', clickCount: 1 });
      } else {
        await lib.hold(90, 'the button is held');
        await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
      }
    };
    // In the picker and the shape list the hand moves quickly and barely rests: a DM who knows where things are.
    const quick = async sel => {
      const p = await ptOf(sel);
      await glideReal(p.x, p.y, 0.4);
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
      await lib.hold(110, 'on the target');
      await dm.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
      await dm.evaluate('__curDip(); 0');
      await lib.hold(60, 'the button is held');
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    };
    const pick = async (material, shapeId) => {
      await quick('#mat-pick .mt-btn');
      await lib.settle(dm, 'document.querySelector("#mat-grid [data-material=\\"' + material + '\\"]")', 3000);
      await quick('#mat-grid [data-material="' + material + '"]');
      await quick('#fx-shapes .fx-chev');
      await lib.settle(dm, 'document.querySelector("#tb-dd [data-dd=\\"' + shapeId + '\\"]")', 3000);
      await quick('#tb-dd [data-dd="' + shapeId + '"]');
    };
    // A size step from the keyboard, as the DM's [ and ] do while a shape is in hand.
    const sizeKey = async up => {
      const k = up ? { key: ']', code: 'BracketRight', windowsVirtualKeyCode: 221 } : { key: '[', code: 'BracketLeft', windowsVirtualKeyCode: 219 };
      await dm.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...k });
      await dm.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
      await lib.hold(150, 'the size steps');
    };
    const start = await mapPt(0.82, 0.18);
    const a = screencast(dm, path.join(OUT, 'effects', 'dm')), b = screencast(tv, path.join(OUT, 'effects', 'tv'));
    await dm.evaluate('__curSet(' + start.x + ', ' + start.y + '); 0');
    await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x, y: start.y });
    await a.start(); await b.start();
    await lib.hold(650, 'opening beat');
    await place(0.82, 0.18, [0.6, 0.45]);
    await lib.hold(1000, 'the cone lands');
    await pick('fire', 'btn-circle');
    await sizeKey(false);
    await sizeKey(false);
    await place(0.3, 0.75);
    await lib.hold(1600, 'the ground burns');
    await glideReal(start.x, start.y);
    await lib.hold(400, 'closing beat');
    rig.note('dm frames ' + await a.stop() + ', tv frames ' + await b.stop() + ', effects ' + await dm.evaluate('JSON.stringify(effects.map(e => e.material))'));
  }

  if (clip === 'weather') {
    // A forest road for a passing journey: Rain, then Snowfall, then Dusk from Map settings, the TV full frame and the
    // laptop in its corner. No rooms, so the weather and the light reach the whole map. Night is left out: a map with no
    // lights goes nearly black under it. The clip runs the weather's clocks fast (WX_FAST): a change fades in a quarter
    // of its time and the ground wets and whitens thirty times faster, so puddles and settled snow show in seconds.
    await importAnim('Forest Road', 'Холм Былого, Дорога/Evermist WebM 150 + VTT Full Walls/Холм Былого, Дорога.webm', false);
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    await dm.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await dm.evaluate('revealAllRooms(); fogDirty = true; fitToScreen(); scheduleRender(); 0');
    const tv = await rig.player();
    await dm.evaluate('sendToPlayer(); 0');
    await lib.settle(tv, 'typeof fogCoverT === "undefined" || fogCoverT === 0', 30000);
    // setup: Map settings open on its Weather and Fog section, before the camera rolls
    await dm.evaluate('dockOpen("scene"); 0');
    await lib.hold(400, 'the pane opens');
    await dm.evaluate('document.getElementById("cp-sec-fog").scrollIntoView({ block: "center" }); 0'); // setup: the section in view
    // The TV closes on the road, so the rain's streaks and the settling snow read at README size.
    await dm.evaluate('minimapSetView({ mapCX: mapWidth * 0.5, mapCY: mapHeight * 0.5, zoom: Math.min(1280 / mapWidth, 720 / mapHeight) * 2.6 }); _postSnapThrottled(); 0');
    const WX_FAST = `(() => { if (globalThis.__wxFast) return 0; globalThis.__wxFast = 1;
      const step = weatherStepGround; weatherStepGround = (l, dt, p, I) => step(l, dt * 30, p, I);
      let last = performance.now();
      const tick = t => { const d = t - last; last = t; _wxSwitchAt -= d * 3; _todAt -= d * 3; requestAnimationFrame(tick); };
      requestAnimationFrame(tick); return 0; })()`;
    await Promise.all([dm.evaluate(WX_FAST), tv.evaluate(WX_FAST)]);
    await lib.settle(tv, '!fogTransRafId && !fogDirty && !pixiPlayerFogChanging()', 15000);
    await lib.hold(2000, 'the TV settles');
    cropJson('weather', await dm.evaluate(RAIL_CROP.replace('document.getElementById("dock-rail").getBoundingClientRect().left', 'innerWidth')));
    const tapAt = async (x, y) => {
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await lib.hold(DWELL, 'on the target');
      await dm.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await dm.evaluate('__curDip(); 0');
      await lib.hold(90, 'the button is held');
      await dm.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    const ptOf = sel => dm.evaluate('JSON.stringify((r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))(document.querySelector(' + JSON.stringify(sel) + ').getBoundingClientRect()))').then(JSON.parse);
    const tap = async sel => { const p = await ptOf(sel); await glideReal(p.x, p.y); await tapAt(p.x, p.y); };
    const rest = await ptOf('#cp-wx-field');
    // Weather is a pick field: its list opens, then the row is tapped once the list stands.
    const pickWx = async id => { await tap('#cp-wx-field'); await lib.settle(dm, '!!document.querySelector("#cp-wx-menu [data-wx=' + id + ']") && !document.getAnimations().length', 3000); await tap('#cp-wx-menu [data-wx="' + id + '"]'); };
    const a = screencast(dm, path.join(OUT, 'weather', 'dm')), b = screencast(tv, path.join(OUT, 'weather', 'tv'));
    await dm.evaluate('__curSet(' + rest.x + ', ' + (rest.y + 40) + '); 0');
    await dm.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rest.x, y: rest.y + 40 });
    await a.start(); await b.start();
    await lib.hold(650, 'opening beat');
    await pickWx('rain');
    await lib.hold(3800, 'the rain sets in and the puddles fill');
    await pickWx('snowfall');
    await lib.hold(6500, 'the snow settles');
    await tap('#cp-tod-row [data-tod="dusk"]');
    await lib.hold(2800, 'dusk');
    await glideReal(rest.x, rest.y + 40);
    await lib.hold(400, 'closing beat');
    rig.note('dm frames ' + await a.stop() + ', tv frames ' + await b.stop() + ', weather ' + await dm.evaluate('JSON.stringify([currentScene.weather, currentScene.timeOfDay])'));
  }

  if (clip === 'themes') {
    // The TV alone, on an inn: under Ice a room clears, the fog turns to Blood and the next room clears, then to Fire and
    // a third. Each theme's own reveal is the subject, so the picks are made off camera.
    await importAnim('Inn', 'Постоялый Двор/Evermist WebM 150 + VTT/Постоялый Двор_01.webm', true);
    await dm.evaluate('polygons.forEach(p => { p.mode = "shroud"; }); rebuildFogFromPolygons(); fogDirty = true; setFogTheme("ice"); dockOpen(null); nwHide(); scheduleRender(); 0');
    const tv = await rig.player();
    await dm.evaluate('sendToPlayer(); 0');
    await lib.settle(tv, 'typeof fogCoverT === "undefined" || fogCoverT === 0', 30000);
    // The biggest room and the two big rooms nearest it, so all three are in the inn's main building, opened from the
    // left; the TV closes on them.
    const rooms = JSON.parse(await dm.evaluate(`JSON.stringify((() => {
      const all = polygons.map(p => { const xs = p.vertices.map(v => v.x), ys = p.vertices.map(v => v.y);
        const r = { id: p.id, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
        return Object.assign(r, { a: (r.x1 - r.x0) * (r.y1 - r.y0), cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2 }); }).sort((p, q) => q.a - p.a);
      const big = all.slice(0, 6), h = big[0], d = r => Math.hypot(r.cx - h.cx, r.cy - h.cy);
      return [h, ...big.slice(1).sort((p, q) => d(p) - d(q)).slice(0, 2)].sort((p, q) => p.x0 - q.x0); })())`));
    rig.note('rooms ' + rooms.length + ', fog after the first ' + await dm.evaluate('0'));
    const bx0 = Math.min(...rooms.map(r => r.x0)), bx1 = Math.max(...rooms.map(r => r.x1)), by0 = Math.min(...rooms.map(r => r.y0)), by1 = Math.max(...rooms.map(r => r.y1));
    await dm.evaluate('minimapSetView({ mapCX: ' + ((bx0 + bx1) / 2) + ', mapCY: ' + ((by0 + by1) / 2) + ', zoom: Math.min(1280 / ' + (bx1 - bx0) + ', 720 / ' + (by1 - by0) + ') * 0.75 }); _postSnapThrottled(); 0');
    await lib.settle(tv, '!fogTransRafId && !fogDirty && !pixiPlayerFogChanging()', 15000);
    // A first reveal under each theme stalls the TV while it gets ready, so each theme opens and closes a room off the
    // clip's three before the camera rolls.
    const spare = await dm.evaluate('polygons.map(p => p.id).filter(id => ![' + rooms.map(r => r.id).join(',') + '].includes(id))[0]');
    for (const theme of ['blood', 'fire', 'ice']) {
      await dm.evaluate('setFogTheme(' + JSON.stringify(theme) + '); setPolygonsMode([' + spare + '], "reveal"); 0');
      await lib.hold(500, 'the theme turns');
      await lib.settle(tv, '!pixiPlayerFogChanging()', 15000);
      await dm.evaluate('setPolygonsMode([' + spare + '], "shroud"); 0');
      await lib.hold(500, 'the room closes');
      await lib.settle(tv, '!pixiPlayerFogChanging()', 15000);
    }
    await lib.hold(2500, 'the TV settles on the inn');
    cropJson('themes', '{"x":0,"w":1280,"h":720}');
    const b = screencast(tv, path.join(OUT, 'themes', 'tv'));
    await b.start();
    await lib.hold(800, 'opening beat');
    const steps = [['ice', null], ['blood', 1600], ['fire', 1600]];
    for (let i = 0; i < steps.length; i++) {
      const [theme, settle] = steps[i];
      if (settle) { await dm.evaluate('setFogTheme(' + JSON.stringify(theme) + '); 0'); await lib.hold(settle, 'the fog turns to ' + theme); }
      await dm.evaluate('setPolygonsMode([' + rooms[i].id + '], "reveal"); 0');
      await lib.hold(2600, 'the room clears in ' + theme);
    }
    await lib.hold(1000, 'closing beat');
    rig.note('tv frames ' + await b.stop() + ', theme ' + await dm.evaluate('fogTheme'));
  }

  if (clip === 'twomaps') {
    // A fight moves upstairs at the Blue Water Inn: the TV splits to show both floors, neither one moving.
    // Two maps that look nothing alike, so the two halves read as two places at a glance.
    // Both ANIMATED: the moving map is what the clip is for. The bell tower is cut down to its building.
    const FLOORS = [['Mill Floor', path.join(MAPS, 'Костедробилка 2/Evermist WebM 150 + VTT Full Walls/Костедробилка 2.webm'), 'video/webm'],
                    ['Bell Tower', path.join(MAPS, 'Праздник/Evermist WebM 150 + VTT Full Walls/Праздник.webm'), 'video/webm']];
    const id = {};
    for (let i = 0; i < FLOORS.length; i++) {
      const [n, file, type] = FLOORS[i];
      const expr = await rig.fixtures.asFileExpr(dm, { base64: fs.readFileSync(file).toString('base64'), name: n + '.webm', type });
      await dm.evaluate('createNewScene(' + expr + ')', 300000);
      await dm.waitFor('currentScene && currentScene.name === ' + JSON.stringify(n) + ' && fogCoverT === 0', 300000, 'the import of ' + n);
      id[n] = await dm.evaluate('currentScene.id');
      await dm.evaluate('(async () => { revealAllFog(); fogDirty = true; scheduleRender(); await doAutoSave(); return 0; })()', 60000);
      await dm.evaluate('worldSceneSet(' + JSON.stringify(id[n]) + ', { group: "", worldPos: { x: ' + (i * 140) + ', y: 0 } }); 0');
    }
    await dm.evaluate('switchScene(' + JSON.stringify(id['Mill Floor']) + '); 0', 120000);
    await dm.waitFor('currentScene && currentScene.name === "Mill Floor" && fogCoverT === 0', 120000, 'the mill');
    await lib.installHelpers(dm);
    await dm.evaluate(POINTER);
    await dm.evaluate('dockOpen(null); nwHide(); 0');
    const tv = await rig.player();
    await dm.evaluate('sendToPlayer(); 0');
    await lib.settle(tv, 'typeof fogCoverT === "undefined" || fogCoverT === 0', 30000);
    await lib.hold(2000, 'the TV settles');
    fs.mkdirSync(path.join(OUT, 'twomaps'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'twomaps', 'crop.json'), await dm.evaluate('JSON.stringify({ x: 0, w: Math.round(document.getElementById("dock-rail").getBoundingClientRect().left) & ~1, h: innerHeight })'));
    const port = Number(/:(\d+)\//.exec(dm.ws.url)[1]);

    const a = screencast(dm, path.join(OUT, 'twomaps', 'dm')), b = screencast(tv, path.join(OUT, 'twomaps', 'tv1'));
    await dm.evaluate('__curSet(innerWidth * 0.5, innerHeight * 0.55); 0');
    await a.start(); await b.start();
    await lib.hold(1400, 'opening beat');
    // The Scene pane, and its Two maps button.
    await dm.evaluate('(async () => { const p = __elPt("dock-tab-scene"); await __curTo(p.x, p.y, 900); __curDip(); dockOpen("scene"); return 0; })()');
    await lib.hold(500, 'the pane opens');
    await dm.evaluate('(async () => { const p = __elPt("btn-two-maps"); await __curTo(p.x, p.y, 800); __curDip(); document.getElementById("btn-two-maps").click(); return 0; })()');
    await dm.waitFor('panesActive && worldMapOpen && !_wmAnim', 120000, 'two columns and the world map');
    // The TV window becomes the two-half screen: its own connection from here on.
    const shell = await cdp.waitForTarget(port, t => t.url.includes('stage.html'), 30000, 'the two-half TV screen');
    await b.stop();
    const st = await cdp.connect(shell.webSocketDebuggerUrl, 'stage');
    await st.send('Page.enable');
    const c = screencast(st, path.join(OUT, 'twomaps', 'tv2'));
    await c.start();
    await lib.hold(700, 'the map to pick from');
    // Close on the inn, then the upper floor into the second column.
    const inn = JSON.parse(await dm.evaluate('JSON.stringify((() => { const r = document.getElementById("wm").getBoundingClientRect(), v = _wmView(), s = allScenes.find(x => x.name === "Bell Tower").worldPos; return { x: r.left + v.w / 2 + (s.x - _wmCam.cx) * _wmCam.z, y: r.top + v.h / 2 + (s.y - _wmCam.cy) * _wmCam.z }; })())'));
    await dm.evaluate('__curTo(' + inn.x + ', ' + inn.y + ', 900)');
    await dm.evaluate('__wmZoom(1.15, 2600)');
    await lib.hold(500, 'the floors show');
    await dm.evaluate(`(async () => { const c = [...document.querySelectorAll('.wm-card')].find(c => c.querySelector('.wm-nm').textContent === 'Bell Tower').firstChild;
      const r = c.getBoundingClientRect(); await __curTo(r.x + r.width / 2, r.y + r.height / 2, 800); __curDip();
      await new Promise(f => setTimeout(f, 120)); __curDip(); c.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); return 0; })()`);
    await dm.waitFor('!worldMapOpen && panes.B.sceneId === ' + JSON.stringify(id['Bell Tower']), 60000, 'the bell tower in the second column');
    await dm.evaluate('dockOpen(null); 0');
    await dm.evaluate('(async () => { await __curTo(innerWidth * 0.62, innerHeight * 0.5, 900); return 0; })()');
    await lib.hold(2500, 'the cover lifts on both halves');
    await lib.hold(2200, 'both floors on the TV');
    rig.note('dm ' + await a.stop() + ', tv ' + (await c.stop()));
    // One TV list from the two windows' frames, in time order.
    const merged = ['tv1', 'tv2'].flatMap(d => {
      const t = fs.readFileSync(path.join(OUT, 'twomaps', d, 'list.txt'), 'utf8').split('\n');
      const out = [];
      for (let i = 0; i + 1 < t.length; i += 2) if (t[i].startsWith('file') && t[i + 1].startsWith('duration')) out.push(t[i], t[i + 1]);
      return out;
    });
    fs.mkdirSync(path.join(OUT, 'twomaps', 'tv'), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'twomaps', 'tv', 'list.txt'), merged.join('\n'));
    fs.copyFileSync(path.join(OUT, 'twomaps', 'tv1', 'start.txt'), path.join(OUT, 'twomaps', 'tv', 'start.txt'));
    st.close();
  }
};
