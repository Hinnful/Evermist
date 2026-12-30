'use strict';

// coverage.js — EVERY SURFACE OF THE APP, OPENED, AND EVERY ELEMENT ON IT JUDGED: `npm run rig -- coverage`.
//
//   1. A bare painted box, a bare control and a field that takes no typing, planted on the page → each is named; a real
//      button and a real field beside them are not.
//   2. Every window, pane, mode, menu, pop-out, dialog, toast and empty state is opened and read (coverage/judge.js).
//   3. Nothing on them is a violation.
//   4. A word off its row's line, a pill's word off its neighbour's, a plate off its row and a dot of no whole size, planted, are
//      named and a right row is not; no row of any surface stands off its line (lines.js).
//   5. The app draws in the font board-check and behaviour-check draw in.
//
// What it read goes to coverage.json in the scenario's folder; `node tools/coverage.js <file>` reports it. The library
// is the example map and a second one, on the run's own profile. After each surface the walk presses what stands on it
// (`crawl`), so a menu nobody listed opens too.

const fs = require('fs');
const path = require('path');
const lib = require('../lib');
const { user } = require('../user');
const openings = require('../openings');
const { planted, fontDrawn, lineLog } = require('../lines');
const { desktopFont } = require('../host');
const { judgeSource, namesSource } = require('../../coverage/judge');
const { openers, ran } = require('../../coverage/surfaces');
const { merge } = require('../../coverage/report');

// Never pressed: what reaches past the run's own profile (another program, the web), and the map's own window.
const LEAVE = /mcp-connect|sy-connect|btn-player|btn-fullscreen|cd-ok|about-brand|btn-mu-updater|about-update/;

module.exports = async function coverage(rig) {
  const missed = [];
  const lines = lineLog();
  const all = { faults: {}, controls: {}, boxes: [], unmet: null, openers: [] };
  const list = openers(), opened = new Set(), pressed = new Set();
  let dm = rig.dm, hands = user(dm);
  // Between two steps a press that finds nothing is no fault of its own: the step after it says what it could not reach.
  let strict = 0;
  const u = Object.fromEntries(Object.keys(hands).map((k) => [k, async (...a) => {
    const f = hands[k];
    if (strict || k === 'map') return f(...a);
    try { return await f(...a); } catch (e) { missed.push('between steps: ' + e.message.split('\n')[0]); }
  }]));

  const watch = async (page) => {
    await page.send('Profiler.enable');
    // What ran while the page started, by function: precise counting begins only now.
    const { result } = await page.send('Profiler.getBestEffortCoverage');
    ran(list, result).forEach((i) => opened.add(i));
    await page.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
  };
  const ready = async (page) => { if (!await page.evaluate('!!globalThis.__coverage')) await page.evaluate('globalThis.__coverage = ' + judgeSource() + '; 0'); };
  // The page once it stands still, judged.
  const see = async (name, page = dm) => {
    await ready(page);
    await lib.settle(page, '!document.getAnimations().some((a) => a.playState === "running" && a.effect && a.effect.getComputedTiming().iterations !== Infinity)', 600);
    const r = await page.evaluate('__coverage()');
    merge(all, r, name);
    await lines.read(page, name);
    return r;
  };
  const tally = async (page = dm) => { const { result } = await page.send('Profiler.takePreciseCoverage'); ran(list, result).forEach((i) => opened.add(i)); };
  // A step the walk could not do leaves its surface unread, and says so.
  const step = async (name, fn) => { const t0 = Date.now(); strict++; try { await fn(); } catch (e) { missed.push(name + ': ' + e.message.split('\n')[0]); await dm.screenshot(path.join(rig.outDir, 'missed-' + missed.length + '.png')).catch(() => {}); }
    strict--;
    await see(name).catch((e) => missed.push(name + ', reading it: ' + e.message.split('\n')[0]));
    console.log('  (' + name + ': ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'); };
  const go = openings(() => ({ dm, u })), { has, pane, putAway } = go;

  // ── 1. The judge bites ─────────────────────────────────────────────────────
  await lib.step(rig, '1: the planted elements', async () => {
    await ready(dm);
    const r = await dm.evaluate(`(() => { const d = document.createElement('div'); d.id = 'planted'; d.style.cssText = 'position:fixed;left:200px;top:60px;z-index:9999';
      d.innerHTML = '<div class="pl-box" style="background:#833;width:40px;height:20px"></div><button class="pl-btn">x</button>' +
        '<div class="pl-chip" style="height:28px;background:var(--g-field);border-radius:var(--rad-control)">40 px</div><span class="ui-field pl-dead">40</span>' +
        '<button class="ui-btn pl-real"><span>Real</span></button><label class="ui-field pl-field"><input value="1"></label><div class="pl-lay"><i></i></div>';
      document.body.appendChild(d); const r = __coverage(); d.remove(); return r.faults.filter((f) => /planted/.test(f.kind)); })()`);
    const why = (c) => (r.find((f) => f.kind.includes('.' + c)) || { why: '' }).why;
    rig.check(why('pl-box') === 'painted with no component', '1: a bare painted box is not named: ' + why('pl-box'));
    rig.check(why('pl-btn') === 'control with no component', '1: a bare button is not named: ' + why('pl-btn'));
    rig.check(why('pl-chip').startsWith('fake control'), '1: a box that looks like a field and takes no typing is not named: ' + why('pl-chip'));
    rig.check(why('pl-dead').startsWith('fake control'), '1: a Field with nothing to type into is not named: ' + why('pl-dead'));
    rig.check(!why('pl-real') && !why('pl-field') && !why('pl-lay'), '1: a real button, a real field or a plain box is named: ' + JSON.stringify(r));
  });

  await lib.step(rig, '4: the planted rows', async () => {
    const read = await planted(dm);
    rig.check(read.word === 'base' && read.pill === 'pill' && read.plate === 'centre' && read.dot === 'round' && read.right === '', '4: the planted rows read ' + JSON.stringify(read));
  });

  await lib.step(rig, '5: the font', async () => {
    const drawn = await fontDrawn(dm), asked = desktopFont();
    rig.note('the app draws in ' + drawn);
    rig.check(!asked || String(drawn).startsWith(asked), '5: the app draws in ' + drawn + ' and the checks draw in another font, ' + asked + ' (host.desktopFont)');
  });

  // What stands inside `root` pressed once, each kind of control in turn: what opens is read and put away.
  const crawl = async (root, name, { max = 60, skip } = {}) => {
    for (let n = 0; n < max; n++) {
      if (!await has(root)) return;
      const next = await dm.evaluate(`((done, leave, skip) => { ${namesSource()}
        for (const e of document.querySelectorAll(${JSON.stringify(root)} + ' *')) {
          if (!takes(e) || e.closest('svg') || e.closest('[aria-disabled=true]') || e.disabled) continue;
          const k = keyOf(e); if (done.includes(k) || leave.test(k) || (skip && skip.test(k))) continue;
          e.scrollIntoView({ block: 'nearest' });
          const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 12), hit = document.elementFromPoint(x, y);
          if (!r.width || !hit || !e.contains(hit)) continue;
          return { k, x, y, typed: e.matches('input:not([type=range]), textarea, [contenteditable]') };
        } return null; })(${JSON.stringify([...pressed])}, ${LEAVE}, ${skip || null})`);
      if (!next) return;
      pressed.add(next.k);
      strict++;
      try {
        await u.click({ x: next.x, y: next.y });
        await lib.hold(120, 'what the press opened comes up');
        await see(name + ' › ' + next.k);
        await putAway();
      } catch (e) { missed.push('press ' + next.k + ': ' + e.message.split('\n')[0]); }
      strict--;
    }
  };
  // Notes with its tree, which a room picked on the map opens without.
  const notes = async () => { if (!await has('#notes-window')) await u.click('#dock-tab-notes'); await lib.hold(400, 'its window'); if (!await has('#nw-tl')) await u.click('#nw-tree-btn'); await lib.hold(200, 'its tree'); };

  // EVERMIST_COVERAGE_PART names one part to walk, the example map opened first; nothing walks them all. Each part starts
  // on the app opened again, so no window one part left stands over the next.
  const only = process.env.EVERMIST_COVERAGE_PART;
  const reopen = async (config) => {
    await tally();
    if (config) config();
    // The crawl presses the language too; every part reads the English words.
    await dm.evaluate('localStorage.setItem("evermist-lang", "en"); 0');
    dm = await rig.restart(); hands = user(dm);
    await watch(dm); await lib.installHelpers(dm);
    await lib.settle(dm, 'currentScene && mapWidth > 0 && fogCoverT === 0', 20000);
  };
  const part = async (name) => {
    if (only) return only === name;
    if (name !== 'empty' && name !== 'tools') await reopen();
    return true;
  };

  // ── 2. Nothing in the library ──────────────────────────────────────────────
  await watch(dm);
  await step('start: no map', () => lib.hold(400, 'the page is drawn'));
  if (await part('empty')) { for (const p of ['music', 'sounds', 'gallery', 'settings']) await step('empty: ' + p, () => pane(p));
    await lib.closePane(dm); }
  await step('empty: Campaign', () => go.campaign());
  if (await part('empty')) await step('empty: search', async () => { await u.press('f', { ctrl: true }); await lib.settle(dm, 'document.body.classList.contains("searching")', 5000); await see('search, nothing typed'); await u.type('zzz'); await lib.hold(400, 'the search answers'); });
  await u.press('Escape');

  // ── The example map: rooms, lights, effects, notes, a fight, pictures, music ──
  await step('example: opened', () => go.example(async () => { await lib.hold(500, 'the loading window stands'); await see('the loading window'); }));
  await go.hints((i) => see('hint ' + i));

  // ── The map's tools ────────────────────────────────────────────────────────
  if (await part('tools')) {
    await u.press('f');
    await lib.settle(dm, '!viewportDirty', 5000);
    for (const [k, name] of [['v', 'Select'], ['b', 'Brush'], ['r', 'Rectangle'], ['o', 'Circle'], ['p', 'Polygon'], ['g', 'grid']]) await step('tool: ' + name, () => u.press(k));
    await step('tool: the shapes list', async () => { await u.press('v'); await u.click('.tb-chev'); });
    await crawl('.ui-menu-pop', 'the shapes list');
    await u.press('Escape');
    await u.press('b');
    await step('tool: Brush again', () => lib.hold(200, 'its row'));
    await crawl('#context-row', 'the brush row');
    await u.press('v');
    for (const shape of ['Cone', 'Ring', 'Line']) await step('Effects', async () => { await u.press('e'); await lib.hold(250, 'its row comes up'); }).then(() => crawl('#context-row', 'the effects row')).then(() => u.press('e')).then(() => shape);
    await step('Effects: the material list', async () => { if (!await dm.evaluate('placeMode === "effects"')) await u.press('e'); await u.click('#mat-pick'); });
    await crawl('#mat-pal', 'the material list', { max: 6 });
    await u.press('Escape'); await u.press('Escape');
    if (await dm.evaluate('placeMode === "effects"')) await u.press('e');

    const inRoom = await go.inRoom();
    await step('a room picked', async () => { await u.press('v'); await u.click(await u.map(inRoom.x, inRoom.y)); await lib.settle(dm, 'selectedPolygonId !== null', 5000); await lib.hold(500, 'its switcher and notes'); });
    await step('the folded crumbs', async () => { if (await has('.ui-crumb.more')) await u.click('.ui-crumb.more'); });
    await putAway();
    await crawl('#room-fog', 'the room\'s switcher');
    if (await dm.evaluate('nwIsOpen()')) { await u.click('#nw-x'); await lib.settle(dm, '!nwIsOpen()', 3000); }
    await step('a corner\'s radius', () => go.corner(inRoom));
    await u.press('Escape');
    await step('the room\'s menu', async () => { await u.press('v'); await u.rightClick(await u.map(inRoom.x, inRoom.y)); });
    await u.press('Escape');
    await step('the Door tool', async () => { if (await has('#room-fog .rf-door')) await u.click('#room-fog .rf-door'); });
    await u.press('v');
    await step('a room edited', async () => { await u.dblclick(await u.map(inRoom.x, inRoom.y)); await lib.hold(500, 'its edit row'); });
    await crawl('#context-row', 'the edit row', { skip: /btn-edit-done|xor|split/ });
    await u.press('Escape'); await u.press('Escape'); await u.press('Escape');
    await step('an effect picked', async () => {
      const e = await go.onEffect();
      await u.press('e'); await u.press('v'); await u.click(await u.map(e.x, e.y)); await lib.hold(500, 'its popup'); });
    await crawl('#fx-pop', 'the effect\'s popup');
    await u.press('Escape'); await u.press('Escape');
    if (await dm.evaluate('placeMode === "effects"')) await u.press('e');
    await step('nothing to undo', async () => { for (let i = 0; i < 12; i++) await u.press('z', { ctrl: true }); });
  }

  // ── The dock's panes, full ─────────────────────────────────────────────────
  if (await part('dock')) {
    for (const p of ['scene', 'music', 'sounds', 'gallery', 'settings']) {
      await step('pane: ' + p, async () => { await pane(p); await lib.hold(500, 'its list'); });
      await crawl('#dock-pane-' + p, 'pane ' + p, { skip: /two-maps|calibrate|companion|dock-tab/ });
      await step('pane: ' + p + ' scrolled', async () => { await dm.evaluate(`document.querySelectorAll('#dock-pane-${p} .dk-scroll').forEach(e => { e.scrollTop = 1e5; }); 0`); });
      if (await has('#dock-pane-' + p + ' .lib-more, #dock-pane-' + p + ' .mu-row, #dock-pane-' + p + ' .ga-tile')) {
        await step('a row\'s menu: ' + p, async () => { await u.rightClick({ sel: '#dock-pane-' + p + ' [data-lib-key]' }); });
        await crawl('.ui-menu-pop', 'the row\'s menu in ' + p, { max: 12 });
        await putAway();
        await step('a group\'s menu: ' + p, async () => { await u.rightClick({ sel: '#dock-pane-' + p + ' .lib-gh' }); });
        await putAway();
        await step('a name typed: ' + p, async () => { await u.dblclick({ sel: '#dock-pane-' + p + ' [data-lib-key] .lib-name' }); });
        await u.press('Escape');
        await step('filtered to nothing: ' + p, async () => { await u.click('#dock-pane-' + p + ' .mu-filterfield input'); await u.type('zzzz'); await lib.hold(300, 'the list filters'); });
        await u.selectAll(); await u.press('Delete'); await u.press('Escape');
      }
    }
    await step('Pathfinder in hand', async () => { await pane('settings'); await u.click('#sm-system [data-system="pf2"]'); });
    await u.click('#sm-system [data-system="dnd"]');
    await step('the grid fitted', () => go.calibrate());
    await step('the grid square drawn', () => go.calibrateSquare());
    await crawl('#gridcal-hud', 'the grid\'s bar', { skip: /done/ });
    if (await has('#gridcal-done')) await u.click('#gridcal-done');
    await lib.closePane(dm);
  }

  // ── Help, What's new, Licences ─────────────────────────────────────────────
  if (await part('help')) {
    await step('Help', () => u.click('#btn-help'));
    await step('Licences', () => u.click('#about-licences'));
    await u.press('Escape');
    await step('What\'s new', async () => { await u.click('#about-whatsnew'); await lib.hold(500, 'the notes load'); });
    await u.press('Escape'); await u.press('Escape');
  }

  // ── Notes ──────────────────────────────────────────────────────────────────
  if (await part('notes')) {
    await step('Notes', async () => { await notes(); await lib.hold(300, 'its rows'); });
    await crawl('#notes-window', 'Notes', { max: 50, skip: /nw-x|nw-edge|nw-tree-btn/ });
    // A link in a note, or New's Monster, opened another window over this one.
    const alone = async () => {
      await dm.evaluate('if (bsIsOpen()) bestiarySetOpen(false); if (spellBookIsOpen()) spellBookSetOpen(false); if (cbIsOpen()) cbSetOpen(false); 0');
      await lib.hold(300, 'they leave');
      await notes();
    };
    await alone();
    await step('Notes: New', () => u.click('#nw-new'));
    await crawl('.ui-menu-pop', 'Notes: New', { max: 6 });
    await putAway();
    await alone();
    await step('Notes: a row\'s menu', () => u.rightClick({ sel: '#nw-tl .nw-row', nth: 2 }));
    await putAway();
    await step('Notes: a mention typed', async () => { await u.click('#nw-tl .nw-row .nw-tn'); await u.click(await has('#np-field') ? '#np-field' : '#rp-desc'); await u.press('End', { ctrl: true }); await u.type(' @'); await lib.hold(400, 'the picker'); await see('the @ picker'); await u.type('Gua'); await lib.hold(300, 'the picker narrows'); });
    await u.press('Enter');
    await step('Notes: a mention under the pointer', async () => { await lib.hold(300, 'the mention stands'); await u.hover('.ne .mn'); await lib.hold(900, 'its preview'); });
    await step('Notes: a link to nothing', async () => { if (await has('.ne .mn.miss')) await u.click('.ne .mn.miss'); });
    await putAway();
    if (await has('#nw-x')) await u.click('#nw-x');
  }

  // ── The Bestiary and the Reference ────────────────────────────────────────
  if (await part('books')) {
    for (const [rail, p] of [['#btn-bestiary', 'bs'], ['#btn-spells', 'sb']]) {
      const win = '#' + p + '-panel';
      await step(p + ': the list', async () => { await u.click(rail); await lib.hold(700, 'its rows'); });
      for (const name of ['Ember Lash', 'Frost Ward', 'Mirror Step']) {
        await u.click(win + ' [data-a="new"]');
        await lib.hold(250, 'the new page');
        await u.click(win + ' .bsw-page [data-p="name"]'); await u.selectAll(); await u.type(name);
        await u.press('Escape'); await u.press('Escape'); await lib.hold(200, 'the page leaves');
      }
      await step(p + ': the folded filters', async () => { if (await has('#' + p + '-fold')) await u.click('#' + p + '-fold'); });
      await step(p + ': a filter', () => u.click('.ui-menu-pop [data-filter], ' + win + ' [data-filter]'));
      await crawl('.ui-menu-pop', p + ' a filter', { max: 5 });
      await putAway();
      await step(p + ': rows ticked', async () => { await u.click({ sel: win + ' tbody tr .ui-tick', nth: 0 }); await u.click({ sel: win + ' tbody tr .ui-tick', nth: 1 }); });
      await step(p + ': a row\'s menu', () => u.rightClick({ sel: win + ' tbody tr', nth: 1 }));
      await putAway();
      await step(p + ': a page', async () => { await u.click({ sel: win + ' tbody tr td.nm', nth: p === 'bs' ? 2 : 0 }); await lib.hold(500, 'the page'); });
      await crawl(win + ' .bsw-page', p + ' page', { max: 25, skip: /data-a=(?:del|edit|unpage|dup)/ });
      await step(p + ': the page edited', async () => { if (!await has(win + ' .bs-page-head.editing')) await u.click({ sel: win + ' [data-a="edit"]' }); await lib.hold(400, 'its fields'); });
      await crawl(win + ' .bsw-page', p + ' edited', { max: 45, skip: /data-a=done/ });
      await step(p + ': the / list', async () => { const f = win + (p === 'bs' ? ' .bsw-page .em-ed' : ' .bsw-page [contenteditable]:not([contenteditable=false])'); if (await has(f)) { await u.click(f); await u.press('End', { ctrl: true }); await u.type(' /'); await lib.hold(300, 'the list'); } });
      await putAway();
      await crawl(win, p + ' window', { max: 30, skip: /data-a=(?:close|del)/ });
      await crawl(win + ' .bs-filters', p + ' filters', { max: 14 });
      await step(p + ': Load text', async () => { await u.click(win + ' [data-a="load"]'); await lib.hold(300, 'its window'); });
      await step(p + ': a link that fails', async () => { await u.click('#ld-links'); await u.type('https://example.invalid/x'); await u.click('#ld-window [data-a="go"]'); await lib.hold(1500, 'the read fails'); });
      await step(p + ': what of a book to add', async () => {
        // setup: a book of the run's own, read as the extraction answers it, in place of a file window.
        await dm.evaluate("bookOffer({ ok: true, text: '', articles: [{ name: 'Falling', kind: 'Rule', text: 'You fall.\\n| a | b |\\n| 1 | 2 |', page: 1 }] }, 'Book " + p + ".pdf'); 0");
        await lib.hold(400, 'the question'); await u.click('#ld-ask [data-a="yes"]'); await lib.hold(500, 'it is in');
      });
      for (let i = 0; i < 6 && await has(win); i++) await u.press('Escape');
    }
  }

  // ── The fight table ────────────────────────────────────────────────────────
  if (await part('pf2')) {
    await step('Pathfinder: Settings', async () => { await pane('settings'); await u.click('#sm-system [data-system="pf2"]'); });
    await lib.closePane(dm);
    for (const hazard of [false, true]) {
      await step('Pathfinder: a new ' + (hazard ? 'hazard' : 'creature'), async () => { await dm.evaluate('bestiarySetOpen(true); _bsNew(false, ' + hazard + '); 0'); await lib.hold(500, 'its page'); });
      await crawl('#bs-panel .bsw-page', 'Pathfinder page', { max: 45, skip: /data-a=(?:edit|del|unpage|dup)/ });
      await step('Pathfinder: read', async () => { if (await has('#bs-panel .bs-page-head.editing')) await u.click('#bs-panel .bs-page-head.editing [data-a="edit"]'); });
    }
    await dm.evaluate('bestiarySetOpen(false); 0');
    await step('Pathfinder: the fight', async () => { await u.click('#btn-combat'); await lib.hold(500, 'the table'); await u.click('#cf-new'); await lib.hold(300, 'its name'); await u.press('Enter'); await u.click('#cb-search'); await u.type('New'); await lib.hold(300, 'the suggestions'); await u.press('Enter'); await u.click('#cb-list .cb-row [data-f=ac]'); });
    await step('Pathfinder: conditions', async () => { await u.hover('#cb-list .cb-row [data-f=name]'); await u.click('#cb-list .cb-addcond'); });
    await crawl('.ui-menu-pop', 'Pathfinder conditions', { max: 6 });
    await putAway();
    await crawl('#cb-foot', 'Pathfinder foot', { max: 12, skip: /del/ });
    await dm.evaluate('cbSetOpen(false); 0');
    await pane('settings');
    await u.click('#sm-system [data-system="dnd"]');
    await lib.closePane(dm);
  }

  if (await part('fight')) {
    await step('fight: the table', async () => { await u.click('#btn-combat'); await lib.hold(500, 'its fights'); await u.click({ sel: '#cf-list .cf-row .lib-name', text: 'Spider Hall' }); await lib.hold(400, 'its rows'); });
    await step('fight: a creature typed', async () => { await u.click('#cb-search'); await u.type('Gho'); await lib.hold(400, 'the suggestions'); });
    await u.press('Enter');
    await step('fight: a row picked', () => u.click('#cb-list .cb-row [data-f=ac]'));
    await step('fight: conditions', async () => { await u.hover('#cb-list .cb-row [data-f=name]'); await lib.hold(150, 'the add square shows'); await u.click('#cb-list .cb-addcond'); });
    await crawl('.ui-menu-pop', 'conditions', { max: 4 });
    await putAway();
    await step('fight: Defeated', async () => { await u.click('#cb-list .cb-row [data-f=hp]'); await u.selectAll(); await u.type('-999'); await u.press('Enter'); await lib.hold(500, 'the row drops'); });
    await step('fight: a row\'s menu', () => u.rightClick('#cb-list .cb-row'));
    await putAway();
    await crawl('#cb-fight', 'the fight', { max: 60, skip: /cb-x|close/ });
    if (await dm.evaluate('cbIsOpen()')) await u.click('#btn-combat');
  }

  // ── A second map, the Campaign ─────────────────────────────────────────────
  if (await part('campaign')) {
    await step('a map imported', async () => { await lib.importWithPlan(rig, 'Second Map'); await lib.hold(600, 'the floor plan\'s notice'); });
    await step('Draw rooms asks', async () => { await lib.drawRooms(rig, 3); await pane('scene'); await u.click('#btn-floorplan'); await lib.hold(300, 'the question'); });
    await putAway();
    await lib.closePane(dm);
    // A press on the map's card or Esc may have left the Campaign.
    const there = async () => { if (!await dm.evaluate('worldMapOpen')) { await u.press('m'); await lib.hold(900, 'its cards'); } };
    await step('Campaign', async () => { await u.press('m'); await lib.settle(dm, 'worldMapOpen && !_wmAnim', 8000); await lib.hold(600, 'its cards'); });
    await crawl('#toolbar-bottom', 'the Campaign\'s bar', { max: 14, skip: /wm-add/ });
    await u.press('Escape');
    await there();
    await step('Campaign: a map picked', () => u.click('.wm-card'));
    await crawl('#wm', 'the Campaign', { max: 20, skip: /open|example/ });
    await there();
    await step('Campaign: a map\'s menu', () => u.rightClick('.wm-card'));
    await putAway();
    await there();
    await step('Campaign: two picked and grouped', async () => { const n = await dm.evaluate('document.querySelectorAll(".wm-card").length'); await u.press('1', { shift: true }); await lib.hold(900, 'it flies');
      for (let i = 0; i < n; i++) await u.click({ sel: '.wm-card', nth: i }, { shift: true }).catch(() => {}); await see('Campaign: maps picked'); await u.press('g', { ctrl: true }); await lib.hold(600, 'the group and its name'); });
    await u.type('North'); await u.press('Enter');
    await u.press('1', { shift: true });
    await there();
    await step('Campaign: a group\'s menu', async () => {
      const at = await dm.evaluate(`(() => { for (let y = 40; y < innerHeight - 120; y += 12) for (let x = 40; x < innerWidth - 120; x += 12) { const w = _wmToWorld(x, y);
        if (_wmWithCamera(() => findPolygonAt(w.x, w.y)) && !document.elementFromPoint(x, y).closest('.wm-card')) return { x, y }; } return null; })()`);
      if (!at) throw new Error('no group on screen');
      await u.rightClick(at); });
    await putAway();
    await there();
    await step('Campaign: zoomed out', async () => { await u.press('Escape'); await there(); await dm.evaluate('_wmCam.z = 0.12; _wmApplyCam(); _wmDraw(); 0'); await lib.hold(700, 'the fan of cards'); });
    await there();
    await step('Campaign: the ground\'s menu', () => u.rightClick({ x: 60, y: 60 }));
    await putAway();
    await there();
    await step('Campaign: a road', async () => { await u.click('#wm-road'); await u.click({ x: 120, y: 420 }); await u.click({ x: 260, y: 460 }); await u.dblclick({ x: 420, y: 430 }); await lib.hold(500, 'the road and its name'); });
    await u.type('Old road'); await u.press('Enter');
    await there();
    await step('Campaign: a road\'s menu', async () => { if (await has('#wm-rn > *')) await u.rightClick('#wm-rn > *'); });
    await putAway();
    await there();
    await step('Campaign: the marker', async () => { await u.rightClick({ x: 60, y: 200 }); await u.click({ sel: '.ui-menu-pop .ui-menu-row .nm', text: 'Put the marker here' }); await lib.hold(700, 'the marker'); await see('the marker on the Campaign'); await u.rightClick('.wp-here .wp-body'); });
    await putAway();
    await there();
    await step('Campaign: a map deleted', async () => { await u.press('1', { shift: true }); await lib.hold(900, 'it flies'); await u.press('Escape'); await u.click({ sel: '.wm-card', nth: 1 }); await u.press('Delete'); await lib.hold(500, 'the question or the toast'); });
    await see('the undo toast');
    if (await has('#cd-ok')) await u.click('#cd-ok');
    await lib.hold(400, 'the toast');
    await see('the undo toast');
    if (await has('.undo-btn')) await u.click('.undo-btn');
    await lib.hold(500, 'it comes back');
  }

  // ── Search with something to find ──────────────────────────────────────────
  if (await part('search')) {
    await step('search: results', async () => { await u.press('f', { ctrl: true }); await lib.settle(dm, 'document.body.classList.contains("searching")', 5000); await lib.settle(dm, '_srProgress === null', 20000); await u.type('gu'); await lib.hold(500, 'the rows'); });
    await u.press('Escape'); await u.press('Escape');
    if (await dm.evaluate('worldMapOpen')) await u.press('m');
    await lib.settle(dm, '!worldMapOpen', 8000);
  }

  // ── Windows whose files the native picker hands over ───────────────────────
  if (await part('windows')) {
    await step('module text: empty', async () => { await pane('settings'); await u.click('#cp-src-module'); await lib.hold(300, 'its window'); });
    await step('module text: loaded', async () => { await go.moduleText(); await lib.hold(400, 'its list'); });
    await putAway();
    if (await has('#btn-mt-close')) await u.click('#btn-mt-close');
    await lib.closePane(dm);
    await step('the module\'s names under a room\'s name', async () => { await notes(); await u.click({ sel: '#nw-tl .nw-row', text: 'Cell' }); await lib.hold(300, 'the room\'s note'); await u.click('#rp-name'); await lib.hold(300, 'the list'); });
    await u.press('Escape');
    if (await has('#nw-x')) await u.click('#nw-x');
    await step('a Campaign picture', async () => { await go.picture('wm-bg-file', 'Backdrop.png');
      await pane('settings'); await lib.hold(600, 'its line'); });
    await see('Settings with a module');
    await step('music from YouTube', async () => { await dm.evaluate('openMusicDownload(); 0'); await lib.hold(300, 'its window'); });
    await step('music from YouTube: the videos found', async () => {
      await go.videosFound(); await dm.evaluate('_muSpin(true); 0');
      await lib.hold(300, 'the rows'); });
    await dm.evaluate('_muSpin(false); 0');
    await step('music from YouTube: a list', async () => { await u.click('#mu-url'); await u.type('nonsense'); await lib.hold(1200, 'the link refused'); });
    if (await has('#btn-mu-close')) await u.click('#btn-mu-close');
    await lib.closePane(dm);
    await step('saving a big map', async () => { await dm.evaluate("showMapProgress('Saving animated map…'); updateMapProgress(40); 0"); await lib.hold(300, 'its window'); });
    await dm.evaluate('hideMapProgress(); 0');
    await step('the update toasts', async () => { await go.updateToast(); await lib.hold(300, 'the toast'); });
    await dm.evaluate('hideUpdateToast(); 0');
    await step('the software-drawing note', async () => { await dm.evaluate('gpuNoticeShow(); 0'); await lib.hold(300, 'the note'); });
    if (await has('#gpu-notice-ok')) await u.click('#gpu-notice-ok');
  }

  // ── The TV ─────────────────────────────────────────────────────────────────
  if (await part('tv')) {
    await step('the TV: off', () => u.hover('#minimap-panel'));
    await step('the TV: setup', async () => { await go.tvSetup(); await lib.hold(500, 'its window'); });
    await crawl('#tv-setup', 'TV setup', { max: 25, skip: /primary/ });
    await dm.evaluate('_tvSetupClose(); 0');
    await lib.hold(600, 'it leaves');
    for (const k of ['ask', 'help']) { await step('the TV: ' + k, async () => { await go.tvBox(k); await lib.hold(300, 'its box'); }); await u.press('Escape'); await lib.hold(200, 'it leaves'); }
    const player = await rig.player();
    await lib.settle(player, '!!mapOffscreen && fogCoverT === 0', 60000);
    await step('the TV: live', async () => { await lib.hold(800, 'its state'); await u.hover('#minimap-panel'); });
    await see('the Player', player);
    await crawl('#minimap-panel', 'the minimap', { max: 14, skip: /tv-go/ });
    await step('the turn order on the TV', async () => { await u.click('#btn-combat'); await lib.hold(500, 'the table'); await dm.evaluate('initiativeTvSet(true); 0'); await lib.hold(2500, 'the TV draws it'); await see('the Player: turn order', player); });
    await dm.evaluate('initiativeTvSet(false); 0');
    await u.click('#btn-combat');
    await step('the players\' view held', async () => { await u.keyDown('h'); await lib.hold(500, 'its frame'); await see('the players\' view'); await u.keyUp('h'); });
    await dm.evaluate('_tvSetupClose(); 0');
    await lib.hold(600, 'it leaves');
    await step('a picture on the TV', async () => { await pane('gallery'); await u.click('#ga-grid .ga-tile .ga-th'); await lib.hold(900, 'it is up'); await see('the Player: a picture', player); });
    await u.click('#ga-grid .ga-tile .ga-th');
  }

  // ── Two maps ───────────────────────────────────────────────────────────────
  if (await part('two')) {
    await step('two maps', () => go.twoMaps());
    await step('two maps: the Campaign', async () => { await lib.closePane(dm); await u.press('m'); await lib.hold(1200, 'its chips'); });
    await crawl('#wm-cols', 'the column chips', { max: 4 });
    await u.press('Escape'); if (await dm.evaluate('worldMapOpen')) await u.press('m');
    for (const id of await dm.evaluate('[...document.querySelectorAll(".pane-frame")].map(f => new URL(f.src).searchParams.get("pane"))')) {
      await lib.step(rig, 'column ' + id, async () => { const p = await rig.pane(id); await see('a column', p); });
    }
    await lib.step(rig, 'the two-map TV', async () => { for (const [, s] of Object.entries({ half: await rig.player('A').catch(() => null) })) if (s) await see('the TV\'s half', s); });
    await step('two maps: off', async () => { await pane('scene'); await u.click('#btn-two-maps'); await lib.hold(1500, 'one map again'); });
    await lib.closePane(dm);
  }

  // ── The splash, on a frame of its own: the app's window closes it before anyone can look ──
  if (await part('sync')) {
    await step('Google Drive', async () => {
      const drive = await rig.fakeDrive();
      await reopen(() => rig.writeSyncConfig(rig.profileDir, drive));
      await pane('settings'); await lib.hold(1500, 'its line'); await dm.evaluate("document.querySelector('#dock-pane-settings .dk-scroll').scrollTop = 1e5; 0"); });
    await step('the Trash', async () => { await u.click('#sy-trash-open'); await lib.hold(400, 'its list'); });
    await putAway();
    await step('Google Drive: Disconnect', async () => { if (await has('#sy-disconnect')) await u.click('#sy-disconnect'); await lib.hold(500, 'the question'); });
    await putAway();
    await lib.closePane(dm);
  }

  if (await part('splash')) {
    await lib.step(rig, 'the splash', async () => {
      await dm.evaluate("(() => { const f = document.createElement('iframe'); f.src = 'splash.html'; f.style.cssText = 'position:fixed;inset:0;width:440px;height:420px;z-index:99999;border:0'; f.id = 'rig-splash'; document.body.appendChild(f); return 0; })()");
      const s = await dm.frame('splash.html', 10000);
      await see('the splash', s);
      await s.evaluate("splashError({ title: 'Evermist cannot draw', text: 'The graphics driver refused.', button: 'Close' }); 0");
      await see('the splash: why it cannot start', s);
      await dm.evaluate("document.getElementById('rig-splash').remove(); 0");
    });
  }

  await tally();
  all.missed = missed;
  all.openers = [...opened].sort((a, b) => a - b);
  fs.writeFileSync(process.env.EVERMIST_COVERAGE_OUT || path.join(rig.outDir, 'coverage.json'), JSON.stringify(all, null, 1));
  rig.note('violations: ' + Object.keys(all.faults).length + ' kinds; surfaces opened: ' + opened.size + ' of ' + list.length);
  rig.check(!missed.length, '2: the walk could not do ' + missed.length + ' steps: ' + missed.join(' | '));
  const faults = Object.keys(all.faults).sort();
  rig.check(!faults.length, '3: ' + faults.length + ' kinds of element are no component: ' + faults.slice(0, 8).join(' | '));
  const { log } = lines, off = lines.faults();
  rig.note('rows read: ' + log.lines + ' of ' + Object.keys(log.kinds).length + ' kinds on ' + log.surfaces + ' surfaces in ' + (log.ms / 1000).toFixed(1) + ' s; unread: ' +
    log.unread + ' values not typed yet, long or picked from a list, ' + log.inflow + ' keys or icons in a sentence, ' + log.bare + ' words no component holds');
  for (const f of off) console.log('  LINE: ' + f);
  rig.check(!off.length, '4: rows off their line: ' + off.length + ' faults, each on a LINE: above');
};
