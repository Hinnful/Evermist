'use strict';

// openings.js — how the app's surfaces are reached, for the two scenarios that go over all of them: coverage.js (what is
// drawn) and controls.js (what each control does). `at()` answers { dm, u }, the page and the hands of now: a restart
// makes both new.

const lib = require('./lib');

module.exports = (at) => {
  const ev = (s) => at().dm.evaluate(s);
  const has = (sel) => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.getClientRects().length > 0)`);
  const o = {
    has,
    pane: async (p) => { await lib.openPane(at().dm, p); await lib.hold(200, 'the pane is drawn'); },
    // Menus, pop-outs and dialogs shut, the window under them left open.
    async putAway(keep) {
      const { u } = at();
      for (let i = 0; i < 4; i++) {
        const top = await ev(`_cdOpen ? 'dialog' : document.body.classList.contains('searching') ? 'search' : _uiSurfaces.length ? 'menu' : /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable ? 'field'
          : ${JSON.stringify(!keep)} && [...document.querySelectorAll('.ui-over > .ui-win')].some((e) => e.id !== 'sr-box' && !e.closest('#tv-setup, #map-progress, #cd-modal') && e.checkVisibility()) ? 'window' : ''`);
        if (!top) return;
        if (top === 'window') await u.click(await ev(`(() => { const w = [...document.querySelectorAll('.ui-over > .ui-win')].filter((e) => e.id !== 'sr-box' && !e.closest('#tv-setup, #map-progress, #cd-modal') && e.checkVisibility()).pop();
          const r = w.querySelector('.ui-whead .ui-btn:last-child').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`));
        else if (top === 'dialog') await u.click(await has('#cd-cancel') ? '#cd-cancel' : '#cd-ok');
        else if (top === 'field') await ev('document.activeElement.blur(); 0'); // setup: a field left with nothing typed
        else await u.press('Escape');
        await lib.hold(150, 'it leaves');
      }
    },
    // The empty library's Campaign, then the example map from it: rooms, lights, effects, notes, a fight, pictures, music.
    async campaign() { await at().u.click('#btn-world'); await lib.settle(at().dm, 'worldMapOpen && !_wmAnim', 8000); },
    async example(loading) {
      await at().u.click('#wm-empty-example');
      if (loading) await loading();
      await lib.settle(at().dm, 'currentScene && !worldMapOpen && mapWidth > 0 && fogCoverT === 0', 180000);
      await lib.installHelpers(at().dm);
      await lib.hold(1500, 'the first hint comes up');
    },
    async hints(each) { for (let i = 0; i < 5; i++) { if (each) await each(i); if (await has('.hintcall-ok')) await at().u.click('.hintcall-ok').catch(() => {}); else if (!each) return; await lib.hold(400, 'the next hint'); } },
    // A point of a room, or of an effect, that the pointer reaches on the map: { x, y, id } in map units.
    inRoom: () => ev(`(() => { for (const r of polygons.filter(p => !p.light)) { const xs = r.vertices.map(v => v.x), ys = r.vertices.map(v => v.y);
      for (let i = 3; i < 21; i++) for (let j = 3; j < 21; j++) { const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 24, y = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * j / 24;
        const b = container.getBoundingClientRect(), hit = document.elementFromPoint(x * zoom + panX + b.left, y * zoom + panY + b.top);
        if (pointInShape(x, y, r) && !effects.some(e => pointInShape(x, y, e)) && container.contains(hit)) return { x, y, id: r.id }; } } return null; })()`),
    onEffect: () => ev(`(() => { const b = container.getBoundingClientRect(); for (const f of effects) { const v = f.vertices, x = v.reduce((s, p) => s + p.x, 0) / v.length, y = v.reduce((s, p) => s + p.y, 0) / v.length;
      if (container.contains(document.elementFromPoint(x * zoom + panX + b.left, y * zoom + panY + b.top))) return { x, y, id: f.id }; } return null; })()`),
    // A picked room's corner circle, double-clicked: its radius field.
    async corner(room) {
      const { u } = at();
      await u.press('v'); await u.click(await u.map(room.x, room.y)); await u.hover(await u.map(room.x + 5, room.y + 5)); await lib.hold(200, 'the corners\' circles');
      const c = await ev('(() => { const p = polygons.find(q => q.id === ' + room.id + '), l = p ? cornerCircles(p) : [], b = container.getBoundingClientRect(); const c = l.find(q => container.contains(document.elementFromPoint(q.x * zoom + panX + b.left, q.y * zoom + panY + b.top))); return c ? { x: c.x, y: c.y } : null; })()');
      if (!c) throw new Error('no circle to press');
      await u.dblclick(await u.map(c.x, c.y)); await lib.hold(200, 'its field');
    },
    async calibrate() { await o.pane('scene'); await at().u.click('#cp-grid-calibrate'); await lib.hold(400, 'its bar'); },
    async calibrateSquare() { const c = await ev('({ x: innerWidth * 0.35, y: innerHeight * 0.4 })'); await at().u.drag(c, { x: c.x + 120, y: c.y + 120 }); },
    // ── What a native picker or the web would hand over ──
    moduleText: () => ev("mtImportText('The Example Dungeon\\n\\n1. Cell\\nA cold cell with a bench.\\n\\n2. Guard Hall\\nTwo guards by the fire.\\n\\n3. Treasury\\nA chest.', 'Example.txt'); _mtRenderModal(); 0"),
    // A picture into a file input: the Campaign's backdrop, or Pictures.
    picture: (input, name) => ev(`(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; c.getContext('2d').fillRect(0, 0, 400, 300);
      const f = new File([await new Promise(r => c.toBlob(r))], ${JSON.stringify(name)}, { type: 'image/png' }), d = new DataTransfer(); d.items.add(f); const i = document.getElementById('${input}'); i.files = d.files; // setup: the native picker hands it over
      i.dispatchEvent(new Event('change', { bubbles: true })); return 0; })()`), // setup: as the picker does
    // The window's own question of the web, how new the downloader is, is left out.
    musicWindow: () => ev('_muCheckDownloaderVersion = () => {}; 0'),
    // No newer version is there to offer: the notice's own Restart only says it was pressed.
    updateToast: () => ev("upToast('Version 9.9.9 is ready', 'Restart', () => { globalThis.RESTARTED = true; }); 0"),
    videosFound: () => ev("_muLookup = { title: 'A playlist', entries: [{ id: 'aaaaaaaaaaa', title: 'Crypt loop', duration: 65, channel: 'One' }, { id: 'bbbbbbbbbbb', title: 'Kept already', duration: 70, channel: 'Two', have: true }] }; _muPicked.add('aaaaaaaaaaa'); _muRenderLookup(); _muRenderActionBar(); 0"), // setup: a lookup needs the web
    tvSetup: () => ev('_tvSetupOpen(document.getElementById("tv-go")); 0'),
    tvBox: (k) => ev('_tvOpen("' + k + '"); 0'),
    // The rail's Two maps, and the columns' own pages.
    async twoMaps() { await o.pane('scene'); await at().u.click('#btn-two-maps'); await lib.hold(4000, 'the two columns load'); },
  };
  return o;
};
