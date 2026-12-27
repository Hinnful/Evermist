#!/usr/bin/env node
'use strict';

// behaviour-check.js — every rule of the catalog's live examples (tools/catalog/behaviour.js), performed with real mouse,
// wheel and keys inside the example (rig/user.js), on a page loaded afresh for each. What the reader sees on the stage is
// read here, never taken from the stage's word; then the rule must have its tick, and a rule not performed none.
//
//   node tools/behaviour-check.js [rule …]      a rule by its id (menu.out), or all of them
//
// Exit 0 clean, 1 with one line per failed rule, 3 when the check could not run. The window never shows: headless.js.

const path = require('path');
const { relaunch, inElectron } = require('./headless');
const { CAT_BEHAVIOUR } = require('./catalog/behaviour');

const WIDTH = 1280;
const CATALOG = path.join(__dirname, 'catalog.html');

const need = (ok, what) => { if (!ok) throw new Error(what); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// What is drawn on the stage with the map and the library: the menus on screen, the rooms and which is drawn picked, the
// names of the rows, the name being typed, how far the map and the list are scrolled.
const LIBRARY = `(() => {
  const blue = getComputedStyle(document.documentElement).getPropertyValue('--b-icon').trim();
  const probe = document.body.appendChild(document.createElement('i')); probe.style.color = blue;
  const picked = getComputedStyle(probe).color; probe.remove();
  const shown = (e) => e.getClientRects().length > 0, field = document.querySelector('.lib-edit');
  const rooms = [...document.querySelectorAll('.sg-room')].filter(shown);
  return { menus: [...document.querySelectorAll('.ui-menu-pop')].filter(shown).length, rooms: rooms.length,
    picked: rooms.findIndex((r) => getComputedStyle(r).borderTopColor === picked),
    names: [...document.querySelectorAll('.mu-row')].filter(shown).map((r) => (r.querySelector('.lib-name') || { textContent: null }).textContent),
    field: field ? field.value : null, map: Math.round(document.querySelector('.sg-ground').getBoundingClientRect().top) };
})()`;
// The two windows as drawn: where each stands, what its page is titled, and which one lies on top where they overlap.
const WINDOWS = `(() => {
  const rail = document.querySelector('.dk-rail').getBoundingClientRect().left, out = { right: rail, bottom: innerHeight, front: null };
  const box = (p) => { const e = document.getElementById(p + '-panel'), r = e.getBoundingClientRect();
    return e.getClientRects().length ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, title: e.querySelector('.ui-wbody .ui-stitle').textContent } : null; };
  const a = out.sn = box('sn'), b = out.sb = box('sb');
  if (!a || !b) return out;
  const x = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2, y = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;
  const on = document.elementFromPoint(x, y), win = on && on.closest('.bsw');
  out.front = win ? win.id.slice(0, 2) : null;
  return out;
})()`;

const MORE = '.mu-row > .lib-more:not(.peek)', ROOM = { sel: '.sg-room', nth: 1 }, NAME = { sel: '.lib-name', nth: 2 };
const place = (w) => w && [w.left, w.top, w.right, w.bottom].map(Math.round);

// `u` the hands, `see(what)` the stage read once, `until(what, ok, why)` read until it holds, `hold(ms)` time for a
// thing that must not happen.
async function menuOpen(c) {
  await c.u.click(MORE);
  return c.until(LIBRARY, (s) => s.menus === 1, 'the button opened no menu');
}
async function typeName(c, text) {
  await c.u.dblclick(NAME);
  const s = await c.until(LIBRARY, (x) => x.field !== null, 'a double click on a name opened no field');
  await c.u.type(text);
  await c.until(LIBRARY, (x) => x.field === text, 'the field did not take the new name');
  return s;
}
const nameIs = (c, name, why) => c.until(LIBRARY, (s) => s.field === null && s.names[2] === name, why);
const windowsUp = (c) => c.until(WINDOWS, (s) => s.sn && s.sb && s.front === 'sb', 'the two windows did not come up, the second in front');

async function railRaise(c) {
  const was = await windowsUp(c);
  await c.u.click('#sg-rail-sn');
  await c.hold(300);
  const now = await c.see(WINDOWS);
  need(now.sn, 'the button of a covered window shut it');
  need(now.front === 'sn', 'the button of a covered window did not bring it to the front');
  need(same(place(now.sn), place(was.sn)), 'the window moved as it came to the front');
}
async function railShut(c) {
  await windowsUp(c);
  await c.u.click('#sg-rail-sb');
  await c.until(WINDOWS, (s) => !s.sb, 'the button of a window in full view did not shut it');
  need((await c.see(WINDOWS)).sn, 'the other window shut too');
}
async function railOpen(c) {
  // Moved first, so it stands where nothing but its own memory would put it back.
  await windowsUp(c);
  const at = await c.u.at('#sb-head .nw-crumbs');
  await c.u.drag(at, { x: at.x + 40, y: at.y + 24 });
  await c.hold(400);
  const stood = place((await c.see(WINDOWS)).sb);
  await c.u.click('#sg-rail-sb');
  await c.until(WINDOWS, (s) => !s.sb, 'the window did not shut');
  // The other window pressed last, so the shut one has to come up over it.
  await c.u.click('#sn-page .ui-stitle');
  await c.u.click('#sg-rail-sb');
  await c.until(WINDOWS, (s) => s.sb, 'the button of a shut window did not open it');
  await c.hold(300);
  const now = await c.see(WINDOWS);
  need(same(place(now.sb), stood), 'the window opened at ' + place(now.sb) + ', it stood at ' + stood);
  need(now.front === 'sb', 'the window opened under the other one');
}

// Each rule by its id: what is done and what must be seen. `also` names the rules its own steps prove on the way.
const PERFORM = {
  'menu.out': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.click(ROOM);
    const now = await c.until(LIBRARY, (s) => s.menus === 0, 'a press on the map left the menu open');
    await c.hold(200);
    need(was.picked === 0 && same((await c.see(LIBRARY)).picked, was.picked) && now.rooms === was.rooms, 'the press that closed the menu changed the picked room');
  } },
  'menu.esc': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.press('Escape');
    await c.until(LIBRARY, (s) => s.menus === 0, 'Esc left the menu open');
    need((await c.see(LIBRARY)).picked === was.picked, 'Esc closed the menu and dropped the picked room too');
  } },
  'menu.wheel': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.wheel(ROOM, 60);
    await c.until(LIBRARY, (s) => s.menus === 0, 'the wheel outside left the menu open');
    await c.until(LIBRARY, (s) => s.map !== was.map, 'the wheel that closed the menu scrolled nothing under it');
  } },
  'menu.again': { run: async (c) => {
    await menuOpen(c);
    await c.u.click(MORE);
    await c.hold(400);
    need((await c.see(LIBRARY)).menus === 0, 'a second press on the button left a menu open');
  } },
  'menu.keys': { run: async (c) => {
    const was = await menuOpen(c);
    for (const k of ['Delete', 'Backspace', 'r']) await c.u.press(k);
    await c.hold(300);
    const now = await c.see(LIBRARY);
    need(now.rooms === was.rooms && same(now.names, was.names), 'a key pressed under an open menu deleted something');
    need(now.menus === 1, 'a key closed the menu');
  } },
  'menu.pick': { run: async (c) => {
    const was = await menuOpen(c);
    await c.u.click({ sel: '.ui-menu-row.danger' });
    await c.until(LIBRARY, (s) => s.menus === 0, 'a picked row left the menu open');
    const now = await c.see(LIBRARY);
    need(now.names.length === was.names.length - 1 && !now.names.includes(was.names[1]), 'the picked row did nothing');
  } },

  'window.front': { run: async (c) => {
    await windowsUp(c);
    await c.u.click('#sn-page .ui-stitle');
    await c.until(WINDOWS, (s) => s.front === 'sn', 'a press on the window behind did not bring it to the front');
  } },
  'window.edge': { run: async (c) => {
    await windowsUp(c);
    // Every edge in turn, the pointer well past it.
    for (const [dx, dy, edge] of [[-400, 0, 'left'], [0, -400, 'top'], [900, 0, 'right'], [0, 900, 'bottom']]) {
      const at = await c.u.at('#sb-head .nw-crumbs');
      await c.u.drag(at, { x: at.x + dx, y: at.y + dy });
      const s = await c.see(WINDOWS), gap = { left: s.sb.left, top: s.sb.top, right: s.right - s.sb.right, bottom: s.bottom - s.sb.bottom }[edge];
      need(Math.abs(gap - 8) <= 1, 'dragged past the ' + edge + ' edge, the window stands ' + Math.round(gap) + ' from it, not 8');
    }
  } },
  'window.raise': { run: railRaise },
  'window.shut': { run: railShut },
  'window.open': { also: ['window.shut'], run: railOpen },
  'window.back': { run: async (c) => {
    await windowsUp(c);
    await c.u.click('#sb-page .ui-btn.link');
    await c.until(WINDOWS, (s) => s.sb.title === 'Вампир', 'the link did not open the next page');
    await c.u.press('ArrowLeft', { alt: true });
    await c.until(WINDOWS, (s) => s.sb.title === 'Огр', 'Alt+Left did not open the page looked at before');
    need((await c.see(WINDOWS)).sn.title === 'Таверна', 'Alt+Left turned the page of the other window too');
  } },
  'window.forward': { also: ['window.back'], run: async (c) => {
    await windowsUp(c);
    // By the header, where the press starts a drag and gives no focus by itself.
    await c.u.click('#sb-head .nw-crumbs');
    await c.hold(200);
    await c.u.press('ArrowLeft', { alt: true });
    await c.until(WINDOWS, (s) => s.sb.title === 'Гоблин', 'Alt+Left did not open the page looked at before');
    await c.hold(200);   // a person's pace: a key on its heels is handled ahead of the stage's own look
    await c.u.press('ArrowRight', { alt: true });
    await c.until(WINDOWS, (s) => s.sb.title === 'Огр', 'Alt+Right did not return to the page left');
  } },

  'rail.raise': { run: railRaise },
  'rail.shut': { run: railShut },
  'rail.open': { also: ['rail.shut'], run: railOpen },

  'row.enter': { run: async (c) => {
    await typeName(c, 'Склеп');
    await c.u.press('Enter');
    await nameIs(c, 'Склеп', 'Enter did not keep the new name');
  } },
  'row.elsewhere': { run: async (c) => {
    await typeName(c, 'Склеп');
    await c.u.click(ROOM);
    await nameIs(c, 'Склеп', 'a press elsewhere did not keep the new name');
  } },
  'row.esc': { run: async (c) => {
    const was = (await c.see(LIBRARY)).names[2], picked = (await c.see(LIBRARY)).picked;
    await typeName(c, 'Склеп');
    await c.u.press('Escape');
    await nameIs(c, was, 'Esc did not put the old name back');
    need((await c.see(LIBRARY)).picked === picked, 'Esc in the field dropped the picked room too');
  } },
  'row.delete': { run: async (c) => {
    const was = await c.see(LIBRARY);
    await c.u.dblclick(NAME);
    await c.until(LIBRARY, (s) => s.field === was.names[2], 'a double click on a name opened no field with it');
    await c.u.press('Delete');
    await c.hold(200);
    const now = await c.see(LIBRARY);
    need(now.field === '', 'Delete did not erase the text picked in the field: ' + JSON.stringify(now.field));
    need(now.rooms === was.rooms && now.names.length === was.names.length, 'Delete in the field deleted a room or a row');
  } },
};

// One rule on a page loaded afresh. Answers why it failed, or nothing.
async function perform(id, { win, session, thrown }) {
  const { user } = require('./rig/user');
  const [key] = Object.entries(CAT_BEHAVIOUR).find(([, p]) => p.id === id.split('.')[0]);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (read, ok, why, ms = 3000) => {
    for (const end = Date.now() + ms; ;) {
      const s = await read();
      if (ok(s)) return s;
      if (Date.now() > end) throw new Error(why);
      await wait(40);
    }
  };
  thrown.length = 0;
  // A query of its own: the same address with another hash would not load again.
  await win.loadFile(CATALOG, { query: { rule: id }, hash: 'i-' + key.replace(/[^\w-]+/g, '-') });
  const stage = await until(async () => win.webContents.mainFrame.frames.find((f) => /stage\.html/.test(f.url)), Boolean, 'the page has no live example');
  const inStage = (code) => stage.executeJavaScript(code);
  await until(() => inStage("document.readyState === 'complete' && !document.getAnimations().length"), Boolean, 'the live example never came to rest');
  const ticks = () => session.evaluate("[...document.querySelectorAll('.rl.done')].map((r) => r.dataset.rule)");
  need(!(await ticks()).length, 'a rule has its tick before anything was done');
  // The hands work in the stage's own coordinates; its frame's place is added on the way to the page.
  const u = user({ evaluate: inStage, send: async (method, params) => {
    if (method !== 'Input.dispatchMouseEvent') return session.send(method, params);
    const at = await session.evaluate("(() => { const r = document.querySelector('.bh-stage > iframe').getBoundingClientRect(); return { x: r.left, y: r.top }; })()");
    return session.send(method, { ...params, x: params.x + at.x, y: params.y + at.y });
  } });
  const see = (what) => inStage(what), rule = PERFORM[id];
  await rule.run({ u, see, until: (what, ok, why) => until(() => see(what), ok, why), hold: wait });
  const want = [id, ...(rule.also || [])].sort();
  await until(ticks, (t) => t.includes(id), 'it happened, and the rule has no tick');
  await wait(400);
  const got = (await ticks()).sort();
  need(same(got, want), 'ticked: ' + got.join(', ') + '; only ' + want.join(', ') + ' was done');
  need(!thrown.length, 'the page logged an error: ' + thrown[0]);
}

async function check(page, only) {
  // ⚠ A HIDDEN WINDOW STANDS 1px WIDE UNTIL ITS SIZE CHANGES. An emulated size lays the page out right, but the wheel is
  // still aimed by the window's own, so it scrolls the catalog in place of the example.
  await page.win.loadURL('about:blank');
  page.win.setContentSize(WIDTH, 901);
  need(await page.session.evaluate('new Promise((r) => { const at = () => (innerWidth === ' + WIDTH + ' ? r(true) : setTimeout(at, 40)); setTimeout(() => r(false), 5000); at(); })'), 'the hidden window never took its size');
  const faults = [], ids = Object.values(CAT_BEHAVIOUR).flatMap((p) => p.rules.map((r) => p.id + '.' + r.id)).filter((id) => !only.length || only.includes(id));
  for (const id of ids) {
    try { await perform(id, page); } catch (e) { faults.push(id + ': ' + String(e.message).split('\n')[0]); }
  }
  return { clean: ids.length > 0 && !faults.length, text: 'behaviour-check: ' + ids.length + ' rules performed, ' + faults.length + ' failed\n' + faults.map((f) => '  ' + f + '\n').join('') };
}

if (process.versions.electron) {
  const only = process.argv[process.argv.length - 1].split(',').filter((a) => PERFORM[a]);
  inElectron(__filename, WIDTH, (page) => check(page, only));
} else if (require.main === module) {
  const wrong = process.argv.slice(2).filter((a) => !PERFORM[a]);
  if (wrong.length) { console.error('behaviour-check: no such rule: ' + wrong.join(', ')); process.exit(3); }
  relaunch(__filename, process.argv.slice(2).join(',') || 'all');
}

module.exports = { PERFORM };
