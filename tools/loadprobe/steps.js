'use strict';
// steps.js — the test library and the fixed step list. Each step adds one layer to what the previous ones left and
// returns what the TV was seen to get. Everything is done through the app's own page code: Claude's tools
// (_mcpAnswer, the same calls the Claude connection makes) for the library, and the DM's own functions for the rest.

const fs = require('fs');
const path = require('path');
const { writePng } = require('./images');

const J = JSON.stringify;
const MAPS_PER_GROUP = 20;   // a folder import takes at most 20 maps (electron/mapScan.js)
const GROUPS = 10;
const PICTURES = 20;
const ROOMS = [[[4, 4], [46, 4], [46, 46], [4, 46]], [[54, 4], [96, 4], [96, 46], [54, 46]],
  [[4, 54], [46, 54], [46, 96], [4, 96]], [[54, 54], [96, 54], [96, 96], [54, 96]]];
const EFFECTS = [['Fire', 25, 25], ['Thorns', 75, 25], ['Poison', 25, 75], ['Lightning', 75, 75], ['Web', 50, 50]];
const GOBLIN = ['Goblin', 'Small humanoid (goblinoid), neutral evil', 'Armor Class 15 (leather armor, shield)',
  'Hit Points 7 (2d6)', 'Speed 30 ft.', 'STR', '8 (-1)', 'DEX', '14 (+2)', 'CON', '10 (+0)', 'INT', '10 (+0)',
  'WIS', '8 (-1)', 'CHA', '8 (-1)', 'Skills Stealth +6', 'Senses darkvision 60 ft., passive Perception 9',
  'Languages Common, Goblin', 'Challenge 1/4 (50 XP)',
  'Nimble Escape. The goblin can take the Disengage or Hide action as a bonus action on each of its turns.', 'Actions',
  'Scimitar. Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.'].join('\n');
const VIDEO = { w: 3110, h: 2160, seconds: 3, fps: 30, bitrate: 8000000 };

// Every picture the steps import, written before the app starts.
function makeImages(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const f = { map4k: writePng(path.join(dir, 'map-4k.png'), 3840, 2160, 1), map8k: writePng(path.join(dir, 'map-8k.png'), 7680, 4320, 2) };
  f.backdrop = writePng(path.join(dir, 'backdrop.png'), 8000, 6000, 3);
  f.groups = [];
  for (let g = 0; g < GROUPS; g++) {
    const gd = path.join(dir, 'campaign-' + g);
    fs.mkdirSync(gd);
    for (let i = 0; i < MAPS_PER_GROUP; i++) writePng(path.join(gd, 'map-' + g + '-' + i + '.png'), 1600, 1000, 10 + g * MAPS_PER_GROUP + i);
    f.groups.push(gd);
  }
  f.pictures = path.join(dir, 'pictures');
  fs.mkdirSync(f.pictures);
  for (let i = 0; i < PICTURES; i++) writePng(path.join(f.pictures, 'picture-' + i + '.png'), 1200, 1600, 300 + i);
  return f;
}

// The animated map, recorded in the page from a canvas as the DM's own maps are videos. H.264 where the recorder has
// it, WebM otherwise; the report names which.
async function recordVideo(dm, dir) {
  const out = await dm.readBig(`(async () => {
    const mime = ['video/mp4;codecs=avc1.640033', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    const c = document.createElement('canvas'); c.width = ${VIDEO.w}; c.height = ${VIDEO.h};
    const x = c.getContext('2d'), stream = c.captureStream(${VIDEO.fps});
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: ${VIDEO.bitrate} });
    const chunks = []; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    rec.start(); const t0 = performance.now();
    await new Promise(done => { const frame = () => {
      const t = (performance.now() - t0) / 1000;
      for (let i = 0; i < 48; i++) { x.fillStyle = 'hsl(' + ((i * 37 + t * 20) % 360) + ',35%,' + (22 + (i % 5) * 4) + '%)';
        x.fillRect((i % 8) * c.width / 8, Math.floor(i / 8) * c.height / 6, c.width / 8, c.height / 6); }
      x.fillStyle = 'rgba(120,180,255,0.35)';
      for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(c.width * ((k / 6 + t / ${VIDEO.seconds}) % 1), c.height * (0.15 + k * 0.14), c.height * 0.06, 0, 7); x.fill(); }
      if (t >= ${VIDEO.seconds}) { done(); return; } requestAnimationFrame(frame); }; frame(); });
    rec.stop(); await stopped; stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    return mime + '|' + url;
  })()`);
  const mime = out.slice(0, out.indexOf('|'));
  const file = path.join(dir, 'animated.' + (mime.startsWith('video/mp4') ? 'mp4' : 'webm'));
  fs.writeFileSync(file, Buffer.from(out.slice(out.indexOf(',') + 1), 'base64'));
  return { file, mime };
}

async function openMap(ctx, name) {
  const id = await ctx.dm.evaluate(`(allScenes.find(s => s.name === ${J(name)}) || {}).id || null`);
  if (id == null) throw new Error('the map "' + name + '" was not made');
  await ctx.dm.evaluate(`(() => { if (worldMapOpen) worldMapHide(); switchScene(${J(id)}); return 0; })()`);
  await ctx.dm.waitFor(`currentScene && currentScene.id === ${J(id)} && (!!mapOffscreen || !!mapVideo)`, 240000, 'the map "' + name + '" to open');
  await ctx.settle('fogCoverT === 0', 30000);
  return id;
}

const roomCalls = name => ROOMS.map((outline, i) => ({ tool: 'create_room', args: { name, room: 'Room ' + (i + 1), outline, fog: 'hidden' } }));
const effectCalls = name => EFFECTS.map(([material, x, y]) => ({ tool: 'create_effect', args: { name, material, circle: { x, y, radius: 9 } } }));

// ⚠ THE WHOLE LIBRARY IS BUILT BEFORE STEP 1, while no TV is open and the app draws little: on a machine that draws in
// software, the same imports with the TV up took ten minutes a step. A step then only opens what is already there.
// Each task is one round trip that runs its calls in the page; a refusal is recorded and the run goes on.
function prepTasks(ctx) {
  const t = [
    ['the 4K and 8K maps', [{ tool: 'create_scene', args: { path: ctx.files.map4k, name: 'Probe 4K' } },
      { tool: 'create_scene', args: { path: ctx.files.map8k, name: 'Probe 8K' } }].concat(roomCalls('Probe 8K'))],
  ];
  if (ctx.files.video) {
    const name = 'Probe animated';
    t.push(['the animated map', [{ tool: 'create_scene', args: { path: ctx.files.video, name } }].concat(roomCalls(name),
      [{ tool: 'set_room_fog', args: { name, rooms: ['Room 1', 'Room 2'], fog: 'revealed' } },
        { tool: 'set_fog_look', args: { name, weather: 'storm' } }], effectCalls(name))]);
  }
  for (let g = 0; g < GROUPS; g++) {
    const place = 'Region ' + (g + 1);
    t.push(['Campaign group ' + (g + 1) + ' of ' + GROUPS, [{ tool: 'create_place', args: { name: place } },
      { tool: 'create_scene', args: { path: ctx.files.groups[g], place } }]]);
  }
  t.push(['the Campaign backdrop', [{ tool: 'set_backdrop', args: { path: ctx.files.backdrop } }]]);
  t.push(['the pictures', [{ tool: 'add_picture', args: { path: ctx.files.pictures } }]]);
  t.push(['the fight', [{ tool: 'add_monster', args: { text: GOBLIN } }, { tool: 'create_fight', args: { name: 'Probe fight',
    monsters: [{ name: 'Goblin', count: 8, side: 'enemy' }, { name: 'Goblin', count: 4, side: 'ally' }] } }]]);
  return t;
}

const sceneId = (ctx, name) => ctx.dm.evaluate(`(allScenes.find(s => s.name === ${J(name)}) || {}).id || null`);
const onTv = (ok, what) => (ok ? 'the TV got ' : 'NOT seen on the TV: ') + what;

const STEPS = [
  { name: 'No map open (library built)', run: async ctx => { await ctx.dm.evaluate('if (worldMapOpen) worldMapHide(); 0'); } },
  { name: '4K map', run: async ctx => { await openMap(ctx, 'Probe 4K'); } },
  { name: '8K map', run: async ctx => { ctx.ids.map8k = await openMap(ctx, 'Probe 8K'); } },
  { name: 'TV window', run: async ctx => {
    await ctx.dm.evaluate('document.getElementById("btn-player").click(); 0');
    const tv = await ctx.attach(t => t.url.includes('mode=player') && !/[?&]pane=/.test(t.url), 'TV');
    return onTv(await ctx.poll(tv, 'mapWidth === 7680', 60000), 'the 8K map');
  } },
  { name: 'Fog with reveals', run: async ctx => {
    await ctx.dm.evaluate('setPolygonsMode(polygons.slice(0, 2).map(p => p.id), "reveal"); 0');
    return onTv(await ctx.poll(ctx.windows.get('TV'), '!pixiPlayerFogChanging()', 30000), 'the reveal');
  } },
  { name: 'Weather (storm)', run: async ctx => {
    await ctx.dm.evaluate('applyWeatherChoice("storm"); sendToPlayerNow(); 0');
    return onTv(await ctx.poll(ctx.windows.get('TV'), 'weatherId === "storm"', 20000), 'the storm');
  } },
  { name: 'Five effects incl. Thorns', run: async ctx => {
    const failed = await ctx.tvTools(effectCalls('Probe 8K'));
    await ctx.dm.evaluate('sendToPlayerNow(); 0');
    if (failed.length) throw new Error(failed.join(' '));
    return onTv(await ctx.poll(ctx.windows.get('TV'), 'effects.length === 5', 30000), 'five effects');
  } },
  { name: 'Animated map', run: async ctx => {
    if (!ctx.files.video || await sceneId(ctx, 'Probe animated') == null) {
      throw new Error('skipped: ' + (ctx.files.videoWhy || 'the app did not take the test video'));
    }
    await openMap(ctx, 'Probe animated');
    return onTv(await ctx.poll(ctx.windows.get('TV'), '!!mapVideo && effects.length === 5', 60000), 'the animated map with its fog, storm and effects');
  } },
  { name: 'Two maps', run: async ctx => {
    await ctx.dm.evaluate('toggleTwoMaps()', 60000);
    const stage = await ctx.attach(t => t.url.includes('stage.html'), 'TV (two maps)');
    await ctx.dropGone();
    // ⚠ The empty column takes its map only once it has said hello; a load sent before that is lost.
    await ctx.poll(ctx.dm, 'panes.B.ready', 30000);
    const want = `panes.A.sceneId != null && panes.B.sceneId === ${J(ctx.ids.map8k)} && panes.B.mapW > 0`;
    let both = false;
    for (let i = 0; i < 2 && !both; i++) {
      // A load the column never got still records its map, and a second call for the same map does nothing.
      await ctx.dm.evaluate(`selectPane('B'); if (${i}) panes.B.sceneId = null; loadSceneIntoSelectedPane(${J(ctx.ids.map8k)}); 0`);
      both = await ctx.poll(ctx.dm, want, 30000);
    }
    await ctx.dm.evaluate('if (worldMapOpen) worldMapHide(); 0');
    const cols = await ctx.dm.evaluate('["A", "B"].map(k => k + ": " + (panes[k].sceneId != null ? "map, " + panes[k].mapW + " wide" : "empty")).join(", ")');
    return (both ? 'both columns hold a map' : 'NOT both columns loaded') + ' (' + cols + '); ' + onTv(!!stage, 'the two-map window');
  } },
  { name: 'Campaign: 200 maps, backdrop', run: async ctx => {
    await ctx.dm.evaluate('worldMapShow(); 0');
    return await ctx.dm.evaluate('allScenes.length') + ' maps in the library, the Campaign ' + (await ctx.dm.evaluate('worldMapOpen') ? 'open' : 'NOT open');
  } },
  { name: 'Pictures (20)', run: async ctx => {
    await ctx.dm.evaluate('if (_dockPane !== "gallery") document.getElementById("dock-tab-gallery").click(); 0');
    return 'Pictures pane ' + (await ctx.poll(ctx.dm, '_dockPane === "gallery"', 10000) ? 'open' : 'NOT open');
  } },
  { name: 'Fight, turn order on the TV', run: async ctx => {
    await ctx.dm.evaluate(`(() => {
      const f = cbState.fights.find(x => x.name === 'Probe fight');
      if (!f) throw new Error('the test fight was not made');
      if (!cbIsOpen()) cbSetOpen(true);
      cbShowFight(f.id);
      cbState.rows.forEach((r, i) => { r.init = String(20 - i); });
      cbRender(); cbSave();
      initiativeTvSet(true);
      return 0;
    })()`);
    return onTv(await ctx.poll(ctx.dm, '!!_itvSent && JSON.parse(_itvSent)[0].length > 0', 10000), 'the turn order');
  } },
];

module.exports = { STEPS, prepTasks, makeImages, recordVideo, VIDEO };
